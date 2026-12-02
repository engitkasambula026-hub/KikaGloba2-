import { NextResponse } from "next/server";
import twilio from "twilio";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const accountSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
    const apiKey = (process.env.TWILIO_API_KEY || process.env.TWILIO_API_KEY_SID || "").trim();
    const apiSecret = (process.env.TWILIO_API_SECRET || "").trim();
    const twimlAppSid = (process.env.TWILIO_TWIML_APP_SID || "").trim();
    const callerId = (process.env.TWILIO_CALLER_ID || "").trim();

    if (!accountSid || !apiKey || !apiSecret || !twimlAppSid) {
      return NextResponse.json(
        {
          success: false,
          mode: "MISSING_ENV",
          error: "Missing TWILIO_ACCOUNT_SID, TWILIO_API_KEY, TWILIO_API_SECRET, or TWILIO_TWIML_APP_SID."
        },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawIdentity = searchParams.get("identity") || "Kika_Sovereign_Diaspora_Node";
    const safeIdentity = rawIdentity.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);

    const AccessToken = twilio.jwt.AccessToken;
    const VoiceGrant = AccessToken.VoiceGrant;

    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: twimlAppSid,
      incomingAllow: false
    });

    const token = new AccessToken(accountSid, apiKey, apiSecret, {
      identity: safeIdentity,
      ttl: 3600
    });
    token.addGrant(voiceGrant);

    return NextResponse.json({
      success: true,
      mode: "LIVE_PRODUCTION",
      identity: safeIdentity,
      callerIdConfigured: Boolean(callerId),
      callerId: callerId || null,
      twimlAppSid,
      token: token.toJwt(),
      createdAt: new Date().toISOString()
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Live Twilio JWT signing failed." },
      { status: 500 }
    );
  }
}

export async function POST() {
  return NextResponse.json({ error: "Method Not Allowed on token distribution." }, { status: 405 });
}
