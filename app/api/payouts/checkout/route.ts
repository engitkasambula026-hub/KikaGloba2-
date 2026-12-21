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
    const senderFullName = String(body.senderFullName || "").trim();
    const senderEmail = String(body.senderEmail || "").toLowerCase().trim();
    const senderAddress = String(body.senderAddress || "").trim();
    const corridor = String(body.corridor || "UG_MOMO_BANK");
    const currency = String(body.currency || "UGX").toUpperCase();
    const railType = String(body.railType || "MOBILE_MONEY");
    const providerName = String(body.providerName || "").trim();
    const recipientName = String(body.recipientName || "").trim();
    const rawAccount = String(body.accountIdentifier || "").trim();
    const principalUSD = Number(parseFloat(body.amountUSD || "0").toFixed(2));
    const fxRate = Number(body.fxRate || 1);
    const recipientAmount = Number(body.recipientAmount || 0);

    if (
      !senderFullName ||
      !senderEmail ||
      !senderAddress ||
      !providerName ||
      !recipientName ||
      !rawAccount ||
      !Number.isFinite(principalUSD) ||
      principalUSD < 1
    ) {
      return NextResponse.json(
        { success: false, error: "Complete rows 1 through 8 before continuing to Stripe." },
        { status: 400 }
      );
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json(
        { success: false, error: "STRIPE_SECRET_KEY is not configured." },
        { status: 500 }
      );
    }

    const kikaFeeUSD =
      corridor === "SE_EU_IBAN" ? 0 : Number((principalUSD * 0.015).toFixed(2));
    const totalChargeUSD = Number((principalUSD + kikaFeeUSD).toFixed(2));
    const maskedIdentifier =
      rawAccount.length > 4 ? `•••• ${rawAccount.slice(-4)}` : `•••• ${rawAccount}`;
    const payoutRef = `PAY-${Date.now().toString(36).toUpperCase()}`;

       const wiseRecipientId =
        railType === "MOBILE_MONEY"
          ? null
          : await createWiseRecipient({
              beneficiaryName: recipientName,
              corridor,
              currency,
              railType,
              providerName,
              accountIdentifier: rawAccount
            });


    const sql = neon(process.env.DATABASE_URL || "");
    const inserted = await sql`
      INSERT INTO member_beneficiaries (
        member_email, beneficiary_name, corridor, currency, rail_type,
        provider_name, account_identifier, wise_recipient_id, is_verified
      )
      VALUES (
        ${senderEmail},
        ${recipientName},
        ${corridor},
        ${currency},
        ${railType},
        ${providerName},
        ${maskedIdentifier},
        ${wiseRecipientId},
        TRUE
      )
      RETURNING id;
    `;

    const beneficiaryId = inserted[0].id;
    const origin = request.headers.get("origin") || "https://kika-ecosystem.com";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: senderEmail,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
            name: `Recipient Receives ${recipientAmount.toLocaleString()} ${currency} — ${recipientName} (${providerName} ${maskedIdentifier})`,
            description: `Principal: $${principalUSD.toFixed(2)} USD @ 1 USD = ${fxRate} ${currency} | Ref: ${payoutRef}`
          },

            unit_amount: Math.round(principalUSD * 100)
          },
          quantity: 1
        },
        ...(kikaFeeUSD > 0
          ? [
              {
                price_data: {
                  currency: "usd",
                  product_data: {
                    name: "KiKa Transaction Service Fee (1.5%)"
                  },
                  unit_amount: Math.round(kikaFeeUSD * 100)
                },
                quantity: 1
              }
            ]
          : [])
      ],
      metadata: {
        service_type: "DIRECT_SEND_MONEY",
        payout_ref: payoutRef,
        sender_full_name: senderFullName.slice(0, 80),
        sender_email: senderEmail,
        sender_address: senderAddress.slice(0, 120),
        beneficiary_id: String(beneficiaryId),
                wise_recipient_id: wiseRecipientId ? String(wiseRecipientId) : "",
          rail_type: railType,
          provider_name: providerName,
          recipient_phone: railType === "MOBILE_MONEY" ? rawAccount : "",
          recipient_amount: String(recipientAmount),

        corridor,
        currency,
        principal_usd: principalUSD.toFixed(2),
        kika_fee_usd: kikaFeeUSD.toFixed(2),
        total_usd: totalChargeUSD.toFixed(2)
      },
      success_url: `${origin}/send-money?checkout=success&ref=${payoutRef}`,
      cancel_url: `${origin}/send-money?checkout=cancelled`
    });

    return NextResponse.json({
      success: true,
      url: session.url,
      payoutRef
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Stripe Checkout creation failed." },
      { status: 500 }
    );
  }
}
