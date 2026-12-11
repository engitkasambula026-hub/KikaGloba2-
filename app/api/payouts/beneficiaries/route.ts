import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cleanEmail = (searchParams.get("email") || "").toLowerCase().trim();
    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: "Email required." }, { status: 400 });
    }

    const sql = neon(process.env.DATABASE_URL || "");
    const beneficiaries = await sql`
      SELECT *
      FROM member_beneficiaries
      WHERE LOWER(TRIM(member_email)) = ${cleanEmail}
      ORDER BY created_at DESC;
    `;

    const payouts = await sql`
      SELECT *
      FROM payout_requests
      WHERE LOWER(TRIM(member_email)) = ${cleanEmail}
      ORDER BY created_at DESC
      LIMIT 15;
    `;

    return NextResponse.json({ success: true, beneficiaries, payouts });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      memberEmail,
      beneficiaryName,
      corridor, // 'SE_EU_IBAN' | 'UG_MOMO_BANK' | 'KE_MPESA_BANK' | 'NG_BANK'
      currency, // 'SEK' | 'EUR' | 'UGX' | 'KES' | 'NGN'
      railType, // 'STRIPE_CONNECT_IBAN' | 'MOBILE_MONEY' | 'LOCAL_BANK'
      providerName,
      accountIdentifier
    } = body;

    const cleanEmail = (memberEmail || "").toLowerCase().trim();
    if (!cleanEmail || !beneficiaryName || !corridor || !providerName || !accountIdentifier) {
      return NextResponse.json({ success: false, error: "All beneficiary fields are required." }, { status: 400 });
    }

    const sql = neon(process.env.DATABASE_URL || "");
    const inserted = await sql`
      INSERT INTO member_beneficiaries (
        member_email, beneficiary_name, corridor, currency, rail_type, provider_name, account_identifier, is_verified
      )
      VALUES (
        ${cleanEmail},
        ${beneficiaryName.trim()},
        ${corridor},
        ${currency || "USD"},
        ${railType || "LOCAL_BANK"},
        ${providerName.trim()},
        ${accountIdentifier.trim()},
        TRUE
      )
      RETURNING *;
    `;

    return NextResponse.json({ success: true, beneficiary: inserted[0] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
