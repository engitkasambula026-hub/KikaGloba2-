import { NextResponse } from "next/server";
import Stripe from "stripe";
import { neon } from "@neondatabase/serverless";
import { executeWisePayout } from "@/lib/wise";
import { executeMobileWalletPayout } from "@/lib/momo";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20" as any
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const sig = request.headers.get("stripe-signature") || "";
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

    const event = webhookSecret
      ? stripe.webhooks.constructEvent(rawBody, sig, webhookSecret)
      : (JSON.parse(rawBody) as Stripe.Event);
  
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const meta = session.metadata || {};
      if (meta.service_type === "SACCO_CAPITAL" && session.payment_status === "paid") {
  const sql = neon(process.env.DATABASE_URL || "");
  const dup = await sql`
    SELECT id FROM sacco_ledger WHERE tx_reference = ${meta.payout_ref} LIMIT 1;
  `;
  if (!dup.length) {
    const amountSEK = Number(meta.principal_sek);
    const updated = await sql`
      UPDATE sacco_members
      SET savings_balance_sek = COALESCE(savings_balance_sek, 0) + ${amountSEK}
      WHERE LOWER(TRIM(email)) = ${meta.member_email}
      RETURNING savings_balance_sek;
    `;
    await sql`
      INSERT INTO sacco_ledger (
        member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference
      )
      VALUES (
        ${meta.member_email},
        'SACCO_CAPITAL_DEPOSIT',
        ${amountSEK},
        ${parseFloat(updated[0]?.savings_balance_sek || String(amountSEK))},
        ${meta.payout_ref}
      );
    `;
  }
}

if (meta.service_type === "VOIP_TOPUP" && session.payment_status === "paid") {
  const sql = neon(process.env.DATABASE_URL || "");
  const memberEmail = String(
    meta.member_email || meta.sender_email || session.customer_email || ""
  )
    .toLowerCase()
    .trim();
  const voucherRef = String(meta.voucher_ref || session.id);
  const zoneId = String(meta.zone_id || "ZONE_3").toUpperCase();
  const creditUSD = Number(
    meta.credit_usd || ((session.amount_total || 1000) / 100).toFixed(2)
  );
  const grantedUnits = Math.floor(
    Number(meta.granted_units || Math.floor((creditUSD / 1.25 / 0.08) * 10_000))
  );

  if (!memberEmail || grantedUnits <= 0) {
    return NextResponse.json(
      { received: false, error: "Invalid VOIP_TOPUP payload." },
      { status: 400 }
    );
  }

  const dup = await sql`
    SELECT id FROM sacco_ledger WHERE tx_reference = ${voucherRef} LIMIT 1;
  `;
  if (dup.length) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const updated = await sql`
    UPDATE sacco_members
    SET voip_units_balance = COALESCE(voip_units_balance, 0) + ${grantedUnits}
    WHERE LOWER(TRIM(email)) = ${memberEmail}
    RETURNING voip_units_balance AS remaining_units;
  `;

  await sql`
    INSERT INTO sacco_ledger (
      member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference
    )
    VALUES (
      ${memberEmail},
      ${`VOIP_UNITS_TOPUP_${zoneId}`},
      ${grantedUnits},
      ${Number(updated[0]?.remaining_units || grantedUnits)},
      ${voucherRef}
    );
  `;
}


if (meta.service_type === "COMMERCIAL_BANK" && session.payment_status === "paid") {
  const sql = neon(process.env.DATABASE_URL || "");
  const dup = await sql`
    SELECT id FROM payout_requests WHERE payout_ref = ${meta.payout_ref} LIMIT 1;
  `;
  if (!dup.length) {
    const wiseRes = await executeWisePayout({
      wiseRecipientId: Number(meta.wise_recipient_id),
      targetCurrency: meta.currency,
      sourceAmountSEK: Number(meta.principal_sek),
      payoutRef: meta.payout_ref
    });
    await sql`
      INSERT INTO payout_requests (
        payout_ref, member_email, beneficiary_id, corridor, currency,
        provider_name, account_identifier, amount_usd, fee_usd,
        net_payout_usd, rail_type, stripe_transfer_id, wise_transfer_id, status
      )
      VALUES (
        ${meta.payout_ref},
        ${meta.member_email},
        ${Number(meta.beneficiary_id)},
        ${meta.corridor},
        ${meta.currency},
        ${meta.bank_name || "Wise Commercial Bank"},
        ${`Session ${session.id.slice(-6)}`},
        ${Number(meta.total_sek)},
        ${Number(meta.kika_fee_sek)},
        ${Number(meta.principal_sek)},
        'SACCO_WISE_BANK_SEK',
        ${session.id},
        ${wiseRes.wiseTransferId},
        'SETTLED_WISE'
      );
    `;
  }
}

                              
      if (
        meta.service_type === "DIRECT_SEND_MONEY" &&
        session.payment_status === "paid"
      ) {
        const sql = neon(process.env.DATABASE_URL || "");
        const existing = await sql`
          SELECT id FROM payout_requests WHERE payout_ref = ${meta.payout_ref} LIMIT 1;
        `;
        if (existing.length) {
          return NextResponse.json({ received: true, duplicate: true });
        }

          if (meta.rail_type === "MOBILE_MONEY") {
            const momoRes = await executeMobileWalletPayout({
              payoutRef: meta.payout_ref,
              currency: meta.currency,
              providerName: meta.provider_name || "Mobile Money",
              recipientPhone: meta.recipient_phone || "",
              amountLocal: Number(meta.recipient_amount || 0)
            });

            await sql`
              INSERT INTO payout_requests (
                payout_ref, member_email, beneficiary_id, corridor, currency,
                provider_name, account_identifier, amount_usd, fee_usd,
                net_payout_usd, rail_type, stripe_transfer_id, wise_transfer_id, status
              )
              VALUES (
                ${meta.payout_ref},
                ${meta.sender_email},
                ${Number(meta.beneficiary_id || 0)},
                ${meta.corridor},
                ${meta.currency},
                ${meta.provider_name || "Mobile Money"},
                ${`Session ${session.id.slice(-6)}`},
                ${Number(meta.total_usd)},
                ${Number(meta.kika_fee_usd)},
                ${Number(meta.principal_usd)},
                'MOBILE_MONEY',
                ${momoRes.providerTxId || session.id},
                ${null},
                ${momoRes.status}
              );
            `;
          } else {
            const wiseRes = await executeWisePayout({
              wiseRecipientId: Number(meta.wise_recipient_id),
              targetCurrency: meta.currency,
              sourceAmountSEK: Number(meta.principal_sek || meta.principal_usd),
              payoutRef: meta.payout_ref
            });

            await sql`
              INSERT INTO payout_requests (
                payout_ref, member_email, beneficiary_id, corridor, currency,
                provider_name, account_identifier, amount_usd, fee_usd,
                net_payout_usd, rail_type, stripe_transfer_id, wise_transfer_id, status
              )
              VALUES (
                ${meta.payout_ref},
                ${meta.sender_email},
                ${Number(meta.beneficiary_id)},
                ${meta.corridor},
                ${meta.currency},
                'Wise Direct Checkout',
                ${`Session ${session.id.slice(-6)}`},
                ${Number(meta.total_usd)},
                ${Number(meta.kika_fee_usd)},
                ${Number(meta.principal_usd)},
                'STRIPE_CHECKOUT_WISE',
                ${session.id},
                ${wiseRes.wiseTransferId},
                'SETTLED_WISE'
              );
            `;
          }

      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
