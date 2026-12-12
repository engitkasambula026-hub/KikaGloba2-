import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const eventType = payload?.event_type || "";
    const transferId = Number(
      payload?.data?.resource?.id || payload?.data?.transfer_id || 0
    );
    const currentState = (payload?.data?.current_state || "").toUpperCase();

    if (!transferId) {
      return NextResponse.json({ received: true, note: "No transfer ID in payload" });
    }

    const sql = neon(process.env.DATABASE_URL || "");

    // 1. Transfer Completed & Delivered by Wise
    if (
      eventType === "transfers#state-change" &&
      currentState === "OUTGOING_PAYMENT_SENT"
    ) {
      await sql`
        UPDATE payout_requests
        SET status = 'SETTLED_WISE_CONFIRMED', updated_at = NOW()
        WHERE wise_transfer_id = ${transferId};
      `;
    }

    // 2. Transfer Bounced Back / Cancelled -> Auto-Refund Member Wallet
    if (
      eventType === "transfers#state-change" &&
      (currentState === "BOUNCED_BACK" || currentState === "CANCELLED")
    ) {
      const rows = await sql`
        SELECT * FROM payout_requests
        WHERE wise_transfer_id = ${transferId} AND status <> 'REFUNDED'
        LIMIT 1;
      `;
      if (rows.length) {
        const tx = rows[0];
        const refundTotal = Number(tx.amount_usd || 0);

        const credited = await sql`
          UPDATE sacco_members
          SET savings_balance_sek = COALESCE(savings_balance_sek, 0) + ${refundTotal}
          WHERE LOWER(TRIM(email)) = LOWER(TRIM(${tx.member_email}))
          RETURNING savings_balance_sek;
        `;

        await sql`
          UPDATE payout_requests
          SET status = 'REFUNDED', updated_at = NOW()
          WHERE wise_transfer_id = ${transferId};
        `;

        await sql`
          INSERT INTO sacco_ledger (member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference)
          VALUES (
            ${tx.member_email},
            'WISE_PAYOUT_REFUND',
            ${refundTotal},
            ${parseFloat(credited[0]?.savings_balance_sek || "0")},
            ${`${tx.payout_ref}-REV`}
          );
        `;
      }
    }

    return NextResponse.json({ received: true, transferId, currentState });
  } catch (err: any) {
    return NextResponse.json(
      { received: false, error: err.message },
      { status: 500 }
    );
  }
}
