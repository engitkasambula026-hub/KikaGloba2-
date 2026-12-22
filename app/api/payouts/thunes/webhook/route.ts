import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { received: true, status: "KiKa Thunes Webhook Ready" },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (!raw) {
      return NextResponse.json({ received: true, test: true }, { status: 200 });
    }

    const payload = JSON.parse(raw);
    const externalId = String(payload?.external_id || "").trim();
    const stateMessage = String(payload?.status_class_message || payload?.status || "")
      .toUpperCase()
      .trim();

    if (!externalId) {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const sql = neon(process.env.DATABASE_URL || "");

    if (stateMessage.includes("COMPLETED")) {
      await sql`
        UPDATE payout_requests
        SET status = 'SETTLED_THUNES_CONFIRMED', updated_at = NOW()
        WHERE payout_ref = ${externalId};
      `;
    } else if (
      stateMessage.includes("DECLINED") ||
      stateMessage.includes("CANCELLED") ||
      stateMessage.includes("REJECTED")
    ) {
      await sql`
        UPDATE payout_requests
        SET status = 'THUNES_FAILED_REVIEW', updated_at = NOW()
        WHERE payout_ref = ${externalId};
      `;
    }

    return NextResponse.json(
      { received: true, externalId, stateMessage },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ received: true }, { status: 200 });
  }
}
