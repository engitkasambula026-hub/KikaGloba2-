import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import {
  resolveZone,
  resolveZoneByDialNumber,
  calculateCallUnitsBurn
} from "@/lib/voip-matrix";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const callSid = String(form.get("CallSid") || "").trim();
    const callStatus = String(
      form.get("DialCallStatus") || form.get("CallStatus") || ""
    )
      .toLowerCase()
      .trim();
    const answeredSeconds = Number(
      form.get("DialCallDuration") || form.get("CallDuration") || 0
    );
    const dialedTo = String(form.get("To") || form.get("Called") || "").trim();

    const { searchParams } = new URL(request.url);
    const memberEmail = String(searchParams.get("email") || "")
      .toLowerCase()
      .trim();
    const zoneParam = searchParams.get("zone");
    const zone = zoneParam
      ? resolveZone(zoneParam)
      : resolveZoneByDialNumber(dialedTo);

    if (callStatus !== "completed" || !callSid || !memberEmail) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const burn = calculateCallUnitsBurn({
      answeredSeconds,
      zone
    });

    if (burn.unitsBurned <= 0) {
      return NextResponse.json({ ok: true, zoneId: zone.id, ...burn });
    }

    const sql = neon(process.env.DATABASE_URL || "");

    const dup = await sql`
      SELECT id FROM sacco_ledger WHERE tx_reference = ${callSid} LIMIT 1;
    `;
    if (dup.length) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    const updated = await sql`
      UPDATE sacco_members
      SET voip_units_balance = GREATEST(0, COALESCE(voip_units_balance, 0) - ${burn.unitsBurned})
      WHERE LOWER(TRIM(email)) = ${memberEmail}
      RETURNING voip_units_balance AS remaining_units;
    `;

    await sql`
      INSERT INTO sacco_ledger (
        member_email, tx_type, amount_sek, balance_snapshot_sek, tx_reference
      )
      VALUES (
        ${memberEmail},
        ${`VOIP_CALL_${zone.id}_${burn.billedHalfBlocks}HB`},
        ${burn.unitsBurned},
        ${Number(updated[0]?.remaining_units || 0)},
        ${callSid}
      );
    `;

    return NextResponse.json({ ok: true, zoneId: zone.id, ...burn });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message || "Call unit billing failed." },
      { status: 500 }
    );
  }
}
