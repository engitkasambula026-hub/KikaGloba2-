import { NextResponse } from "next/server";
import Stripe from "stripe";
import {
  resolveZone,
  voucherUsdToUnits,
  unitsToMinutes
} from "@/lib/voip-matrix";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20" as any
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const memberEmail = String(body.memberEmail || "").toLowerCase().trim();
    const requestedUSD = Number(body.amountUSD ?? 10);
    const bundleUSD = requestedUSD === 5 ? 5 : 10;
    const zone = resolveZone(body.zoneId);

    if (!memberEmail) {
      return NextResponse.json(
        { success: false, error: "Valid member email is required." },
        { status: 400 }
      );
    }

    const grantedUnits = voucherUsdToUnits(bundleUSD);
    const zoneMinutes = unitsToMinutes(grantedUnits, zone);
    const voucherRef = `VCH-${zone.id}-${Date.now().toString(36).toUpperCase()}`;
    const origin =
      request.headers.get("origin") || "https://kika-ecosystem.com";

    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      mode: "payment",
      customer_email: memberEmail,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `KiKa ${zone.label} — ${zoneMinutes} Call Minutes ($${bundleUSD.toFixed(2)})`,
              description: `${grantedUnits.toLocaleString()} units | 50% half-minute increments after 5s grace | Ref: ${voucherRef}`
            },
            unit_amount: bundleUSD * 100
          },
          quantity: 1
        }
      ],
      metadata: {
        service_type: "VOIP_TOPUP",
        member_email: memberEmail,
        zone_id: zone.id,
        credit_usd: bundleUSD.toFixed(2),
        granted_units: String(grantedUnits),
        voucher_ref: voucherRef
      },
      return_url: `${origin}/voip-dialer?voucher=active&zone=${zone.id}&ref=${voucherRef}&session_id={CHECKOUT_SESSION_ID}`
    });

    return NextResponse.json({
      success: true,
      clientSecret: session.client_secret,
      voucherRef,
      zoneId: zone.id,
      grantedUnits,
      zoneMinutes
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Unable to create bundle checkout." },
      { status: 500 }
    );
  }
}
