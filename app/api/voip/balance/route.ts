import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import {
  VOIP_ZONES,
  resolveZone,
  unitsToMinutes,
  ZoneId
} from "@/lib/voip-matrix";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const memberEmail = String(searchParams.get("email") || "")
      .toLowerCase()
      .trim();
    const activeZone = resolveZone(searchParams.get("zone"));

    if (!memberEmail) {
      return NextResponse.json(
        { success: false, error: "email query parameter is required." },
        { status: 400 }
      );
    }

    const sql = neon(process.env.DATABASE_URL || "");

    const memberRows = await sql`
      SELECT COALESCE(voip_units_balance, 0) AS remaining_units
      FROM sacco_members
      WHERE LOWER(TRIM(email)) = ${memberEmail}
      LIMIT 1;
    `;

    const topupRows = await sql`
      SELECT amount_sek AS units, tx_reference, tx_type
      FROM sacco_ledger
      WHERE LOWER(TRIM(member_email)) = ${memberEmail}
        AND tx_type LIKE 'VOIP_UNITS_TOPUP_%'
      ORDER BY id DESC;
    `;

    const loadedUnits = topupRows.reduce(
      (sum: number, row: any) => sum + Math.floor(Number(row.units || 0)),
      0
    );
    const remainingUnits = Math.max(
      0,
      Math.floor(Number(memberRows[0]?.remaining_units || 0))
    );
    const usedUnits = Math.max(0, loadedUnits - remainingUnits);

    const byZone = (Object.keys(VOIP_ZONES) as ZoneId[]).reduce(
      (acc, id) => {
        const z = VOIP_ZONES[id];
        acc[id] = {
          label: z.label,
          loadedMinutes: unitsToMinutes(loadedUnits, z),
          usedMinutes: unitsToMinutes(usedUnits, z),
          remainingMinutes: unitsToMinutes(remainingUnits, z)
        };
        return acc;
      },
      {} as Record<
        ZoneId,
        {
          label: string;
          loadedMinutes: number;
          usedMinutes: number;
          remainingMinutes: number;
        }
      >
    );

    return NextResponse.json({
      success: true,
      activeZoneId: activeZone.id,
      activeZoneLabel: activeZone.label,
      loadedMinutes: unitsToMinutes(loadedUnits, activeZone),
      usedMinutes: unitsToMinutes(usedUnits, activeZone),
      remainingMinutes: unitsToMinutes(remainingUnits, activeZone),
      byZone,
      latestVoucherRef: topupRows[0] ? String(topupRows[0].tx_reference) : null
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Unable to fetch minute balance." },
      { status: 500 }
    );
  }
}
