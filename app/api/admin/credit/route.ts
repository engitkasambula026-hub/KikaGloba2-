import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      memberEmail,
      creditTarget, // "BOTH" | "WALLET" | "VOIP"
      amountUSD,
      reason
    } = body;

    const cleanEmail = (memberEmail || "").toLowerCase().trim();
    const numericAmount = parseFloat(amountUSD || "0");

    if (!cleanEmail || isNaN(numericAmount) || numericAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "Valid member email and positive USD amount are required." },
        { status: 400 }
      );
    }

    const sql = neon(process.env.DATABASE_URL || "");
    const walletAdd = creditTarget === "WALLET" || creditTarget === "BOTH" ? numericAmount : 0;
    const voipAdd = creditTarget === "VOIP" || creditTarget === "BOTH" ? numericAmount : 0;
    const txRef = `ADM-${Date.now().toString(36).toUpperCase()}`;

    const updated = await sql`
      UPDATE sacco_members
      SET
        savings_balance_sek = COALESCE(savings_balance_sek, 0) + ${walletAdd},
        voip_balance_sek = COALESCE(voip_balance_sek, 0) + ${voipAdd},
        account_status = 'ACTIVE'
      WHERE LOWER(TRIM(email)) = ${cleanEmail}
      RETURNING email, savings_balance_sek, voip_balance_sek;

    `;

    if (!updated.length) {
      return NextResponse.json(
        { success: false, error: `Member (${cleanEmail}) not found in registry.` },
        { status: 404 }
      );
    }

    const newWallet = parseFloat(updated[0].savings_balance_sek || "0");
    const newVoip = parseFloat(updated[0].voip_balance_sek || "0");

    // Log audit entry in sacco_ledger
    await sql`
      INSERT INTO sacco_ledger (member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference)
      VALUES (
        ${cleanEmail},
        ${`ADMIN_CREDIT_${creditTarget || "BOTH"}`},
        ${numericAmount},
        ${newWallet},
        ${txRef}
      );
    `;

    return NextResponse.json({
      success: true,
      txReference: txRef,
      email: cleanEmail,
      reason: reason || "Admin Treasury Credit",
      newWalletUSD: newWallet,
      newVoipUSD: newVoip
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Admin credit failed." },
      { status: 500 }
    );
  }
}
