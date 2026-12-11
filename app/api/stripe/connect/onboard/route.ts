import { NextResponse } from "next/server";
import Stripe from "stripe";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20" as any
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const cleanEmail = (body.email || "").toLowerCase().trim();
    const country = (body.country || "SE").toUpperCase(); // SE, DE, NL, FI, DK, NO, etc.
    const fullName = (body.fullName || cleanEmail).trim();

    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: "Member email is required." }, { status: 400 });
    }
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ success: false, error: "STRIPE_SECRET_KEY is not configured." }, { status: 500 });
    }

    const sql = neon(process.env.DATABASE_URL || "");
    const existing = await sql`
      SELECT id, stripe_connect_account_id
      FROM member_beneficiaries
      WHERE LOWER(TRIM(member_email)) = ${cleanEmail}
        AND rail_type = 'STRIPE_CONNECT_IBAN'
      LIMIT 1;
    `;

    let connectAccountId = existing[0]?.stripe_connect_account_id || "";

    if (!connectAccountId) {
      const account = await stripe.accounts.create({
        type: "express",
        country,
        email: cleanEmail,
        capabilities: {
          transfers: { requested: true }
        },
        business_type: "individual",
        metadata: {
          kika_member_email: cleanEmail,
          platform: "KiKa Global Ventures"
        }
      });
      connectAccountId = account.id;

      await sql`
        INSERT INTO member_beneficiaries (
          member_email, beneficiary_name, corridor, currency, rail_type,
          provider_name, account_identifier, stripe_connect_account_id, is_verified
        )
        VALUES (
          ${cleanEmail},
          ${fullName},
          'SE_EU_IBAN',
          ${country === "SE" ? "SEK" : "EUR"},
          'STRIPE_CONNECT_IBAN',
          ${`Stripe Connect Bank (${country} IBAN)`},
          ${`Connected: ${connectAccountId}`},
          ${connectAccountId},
          TRUE
        );
      `;
    }

    const origin = request.headers.get("origin") || "https://kika-ecosystem.com";
    const accountLink = await stripe.accountLinks.create({
      account: connectAccountId,
      refresh_url: `${origin}/dashboard?connect=refresh`,
      return_url: `${origin}/dashboard?connect=complete`,
      type: "account_onboarding"
    });

    return NextResponse.json({
      success: true,
      url: accountLink.url,
      connectAccountId
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Stripe Connect onboarding failed." },
      { status: 500 }
    );
  }
}
