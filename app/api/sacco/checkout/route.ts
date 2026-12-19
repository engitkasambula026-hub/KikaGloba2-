import { NextResponse } from "next/server";
import Stripe from "stripe";
import { neon } from "@neondatabase/serverless";
import { createWiseRecipient } from "@/lib/wise";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20" as any
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = body.mode === "SACCO_CAPITAL" ? "SACCO_CAPITAL" : "COMMERCIAL_BANK";
    const memberEmail = String(body.memberEmail || "").toLowerCase().trim();
    const memberName = String(body.memberName || "").trim();
    const principalSEK = Number(parseFloat(body.amountSEK || "0").toFixed(2));
    const corridor = String(body.corridor || "UG_MOMO_BANK");
    const targetCurrency = String(body.currency || "UGX").toUpperCase();
    const bankName = String(body.bankName || "").trim();
    const recipientName = String(body.recipientName || "").trim();
    const accountNumber = String(body.accountNumber || "").trim();

    if (!memberEmail || !memberName || !Number.isFinite(principalSEK) || principalSEK < 20) {
      return NextResponse.json(
        { success: false, error: "Enter member name, email, and at least 20 SEK." },
        { status: 400 }
      );
    }

    if (mode === "COMMERCIAL_BANK" && (!bankName || !recipientName || !accountNumber)) {
      return NextResponse.json(
        { success: false, error: "Select a bank and enter recipient name and account number." },
        { status: 400 }
      );
    }

    const serviceFeeSEK =
      mode === "SACCO_CAPITAL"
        ? 0
        : Math.max(15, Number((principalSEK * 0.015).toFixed(2)));
    const totalChargeSEK = Number((principalSEK + serviceFeeSEK).toFixed(2));
    const txRef = `${mode === "SACCO_CAPITAL" ? "SAC" : "BNK"}-${Date.now()
      .toString(36)
      .toUpperCase()}`;

    let beneficiaryId = 0;
    let wiseRecipientId = 0;
    let maskedAccount = "";

    if (mode === "COMMERCIAL_BANK") {
      maskedAccount =
        accountNumber.length > 4
          ? `•••• ${accountNumber.slice(-4)}`
          : `•••• ${accountNumber}`;

      wiseRecipientId = await createWiseRecipient({
        beneficiaryName: recipientName,
        corridor,
        currency: targetCurrency,
        railType: corridor === "SE_EU_IBAN" ? "STRIPE_CONNECT_IBAN" : "LOCAL_BANK",
        providerName: bankName,
        accountIdentifier: accountNumber
      });

      const sql = neon(process.env.DATABASE_URL || "");
      const saved = await sql`
        INSERT INTO member_beneficiaries (
          member_email, beneficiary_name, corridor, currency, rail_type,
          provider_name, account_identifier, wise_recipient_id, is_verified
        )
        VALUES (
          ${memberEmail},
          ${recipientName},
          ${corridor},
          ${targetCurrency},
          ${corridor === "SE_EU_IBAN" ? "STRIPE_CONNECT_IBAN" : "LOCAL_BANK"},
          ${bankName},
          ${maskedAccount},
          ${wiseRecipientId},
          TRUE
        )
        RETURNING id;
      `;
      beneficiaryId = Number(saved[0].id);
    }

    const origin = request.headers.get("origin") || "https://kika-ecosystem.com";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: memberEmail,
      line_items: [
        {
          price_data: {
            currency: "sek",
            product_data: {
              name:
                mode === "SACCO_CAPITAL"
                  ? `Cooperative SACCO Capital Deposit (${txRef})`
                  : `Bank Remittance to ${recipientName} (${bankName} ${maskedAccount})`,
              description:
                mode === "SACCO_CAPITAL"
                  ? `Member: ${memberName}`
                  : `Target currency: ${targetCurrency} via Wise bank rail | Ref: ${txRef}`
            },
            unit_amount: Math.round(principalSEK * 100)
          },
          quantity: 1
        },
        ...(serviceFeeSEK > 0
          ? [
              {
                price_data: {
                  currency: "sek",
                  product_data: {
                    name: "KiKa Bank Remittance Service Fee (min 15 SEK or 1.5%)"
                  },
                  unit_amount: Math.round(serviceFeeSEK * 100)
                },
                quantity: 1
              }
            ]
          : [])
      ],
      metadata: {
        service_type: mode,
        payout_ref: txRef,
        member_email: memberEmail,
        member_name: memberName.slice(0, 80),
        corridor,
        currency: targetCurrency,
        bank_name: bankName,
        beneficiary_id: String(beneficiaryId),
        wise_recipient_id: String(wiseRecipientId),
        principal_sek: principalSEK.toFixed(2),
        kika_fee_sek: serviceFeeSEK.toFixed(2),
        total_sek: totalChargeSEK.toFixed(2)
      },
      success_url: `${origin}/sacco?checkout=success&ref=${txRef}`,
      cancel_url: `${origin}/sacco?checkout=cancelled`
    });

    return NextResponse.json({ success: true, url: session.url, txRef });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Checkout initialization failed." },
      { status: 500 }
    );
  }
}
