import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ received: true, status: "KiKa Wise Webhook Ready" }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    if (!rawBody) {
      return NextResponse.json({ received: true, test: true }, { status: 200 });
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload?.event_type || "";
    const transferId = Number(
      payload?.data?.resource?.id || payload?.data?.transfer_id || 0
    );
    const currentState = (payload?.data?.current_state || "").toUpperCase();

    if (!transferId) {
      return NextResponse.json({ received: true, note: "Test or non-transfer ping" }, { status: 200 });
    }

    const sql = neon(process.env.DATABASE_URL || "");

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

    return NextResponse.json({ received: true, transferId, currentState }, { status: 200 });
  } catch {
    return NextResponse.json({ received: true, note: "Ping acknowledged" }, { status: 200 });
  }
}
