import { NextResponse } from "next/server";
import Stripe from "stripe";
import     { neon } from "@neondatabase/serverless";
import { executeWisePayout } from "@/lib/wise";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20" as any
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const cleanEmail = (body.memberEmail || "").toLowerCase().trim();
    const beneficiaryId = Number(body.beneficiaryId || 0);
    const amountUSD = parseFloat(body.amountUSD || "0");

    if (!cleanEmail || !beneficiaryId || isNaN(amountUSD) || amountUSD < 1) {
      return NextResponse.json(
        { success: false, error: "Valid email, beneficiary, and minimum $1.00 USD amount are required." },
        { status: 400 }
      );
    }

    const sql = neon(process.env.DATABASE_URL || "");

    // 1. Load Beneficiary
    const benRows = await sql`
      SELECT *
      FROM member_beneficiaries
      WHERE id = ${beneficiaryId} AND LOWER(TRIM(member_email)) = ${cleanEmail}
      LIMIT 1;
    `;
    if (!benRows.length) {
      return NextResponse.json({ success: false, error: "Beneficiary not found." }, { status: 404 });
    }
    const ben = benRows[0];

    // 2. Additive Fee Math: Recipient gets 100% of principal; Sender approves Principal + 1.5% Fee
    const principalUSD = Number(amountUSD.toFixed(2));
    const feeUSD =
      ben.corridor === "SE_EU_IBAN"
        ? 0
        : Number((principalUSD * 0.015).toFixed(2));
    const totalSenderDebitUSD = Number((principalUSD + feeUSD).toFixed(2));
    const netPayoutUSD = principalUSD; // Recipient receives full principal intact
    const payoutRef = `PAY-${Date.now().toString(36).toUpperCase()}`;

    // 3. Atomic Debit of Total (Principal + Service Fee) from Member Wallet
    const debited = await sql`
      UPDATE sacco_members
      SET savings_balance_sek = savings_balance_sek - ${totalSenderDebitUSD}
      WHERE LOWER(TRIM(email)) = ${cleanEmail}
        AND COALESCE(savings_balance_sek, 0) >= ${totalSenderDebitUSD}
      RETURNING email, savings_balance_sek;
    `;

    if (!debited.length) {
      return NextResponse.json(
        {
          success: false,
          error: `Insufficient wallet balance. Total required (including $${feeUSD.toFixed(2)} service fee): $${totalSenderDebitUSD.toFixed(2)} USD.`
        },
        { status: 400 }
      );
    }

    const remainingBalance = parseFloat(debited[0].savings_balance_sek || "0");
    let stripeTransferId: string | null = null;
    let payoutStatus = "PENDING_SETTLEMENT";

    // 4. Execute Immediate Stripe Connect Transfer if Linked Express IBAN Account
    if (ben.stripe_connect_account_id && process.env.STRIPE_SECRET_KEY) {
      try {
        const transfer = await stripe.transfers.create({
          amount: Math.round(netPayoutUSD * 100),
          currency: "usd",
          destination: ben.stripe_connect_account_id,
          transfer_group: payoutRef,
          metadata: {
            kika_payout_ref: payoutRef,
            member_email: cleanEmail
          }
        });
        stripeTransferId = transfer.id;
        payoutStatus = "SETTLED_STRIPE";
      } catch (stripeErr: any) {
        // Automatic Rollback: Refund member wallet if Stripe Connect rejects transfer
        await sql`
          UPDATE sacco_members
          SET savings_balance_sek = savings_balance_sek + ${totalSenderDebitUSD}
          WHERE LOWER(TRIM(email)) = ${cleanEmail};
        `;
        return NextResponse.json(
          { success: false, error: `Stripe Connect Transfer Failed (Wallet Refunded): ${stripeErr.message}` },
          { status: 400 }
        );
      }
    }
    let wiseTransferId: number | null = null;

    if (ben.wise_recipient_id && process.env.WISE_API_TOKEN) {
      try {
        const wiseResult = await executeWisePayout({
          wiseRecipientId: Number(ben.wise_recipient_id),
          targetCurrency: ben.currency,
          sourceAmountUSD: netPayoutUSD,
          payoutRef
        });
        wiseTransferId = wiseResult.wiseTransferId;
        payoutStatus = "SETTLED_WISE";
      } catch (wiseErr: any) {
        // Automatic Rollback: Refund full principal + service fee back to member wallet
        await sql`
          UPDATE sacco_members
          SET savings_balance_sek = savings_balance_sek + ${totalSenderDebitUSD}
          WHERE LOWER(TRIM(email)) = ${cleanEmail};
        `;
        return NextResponse.json(
          {
            success: false,
            error: `Wise Transfer Failed (Wallet Refunded): ${wiseErr.message}`
          },
          { status: 400 }
        );
      }
    }

    // 5. Record Payout Request & Immutable Ledger Audit
    await sql`
      INSERT INTO payout_requests (
        payout_ref, member_email, beneficiary_id, corridor, currency, provider_name,
        account_identifier, amount_usd, fee_usd, net_payout_usd, rail_type, stripe_transfer_id, status
      )
      VALUES (
        ${payoutRef}, ${cleanEmail}, ${ben.id}, ${ben.corridor}, ${ben.currency}, ${ben.provider_name},
        ${ben.account_identifier},${totalSenderDebitUSD} ${amountUSD}, ${feeUSD}, ${netPayoutUSD}, ${ben.rail_type},
        ${stripeTransferId}, ${payoutStatus}
      );
    `;

    await sql`
      INSERT INTO sacco_ledger (member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference)
      VALUES (
        ${cleanEmail},
        ${`PAYOUT_${ben.corridor}`},
        ${-amountUSD},
        ${remainingBalance},
        ${payoutRef}
      );
    `;

    return NextResponse.json({
      success: true,
      payoutRef,
      status: payoutStatus,
      amountUSD,
      feeUSD,
      netPayoutUSD,
      remainingBalanceUSD: remainingBalance,
      stripeTransferId
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Payout processing error." },
      { status: 500 }
    );
  }
}
