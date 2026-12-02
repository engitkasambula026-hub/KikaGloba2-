import { NextResponse } from "next/server";
import twilio from "twilio";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const toNumber = (formData.get("To") as string || "").trim();
   const callerId = (process.env.TWILIO_CALLER_ID || "+12272461613").trim();

    const VoiceResponse = twilio.twiml.VoiceResponse;
    const twiml = new VoiceResponse();

    if (!callerId) {
      twiml.say("KiKa Telecom Switch configuration error: Caller ID is not set.");
      return new NextResponse(twiml.toString(), {
        status: 200,
        headers: { "Content-Type": "text/xml" }
      });
    }

    if (!toNumber || !toNumber.startsWith("+")) {
      twiml.say("Invalid destination number. Please dial using international plus format.");
      return new NextResponse(twiml.toString(), {
        status: 200,
        headers: { "Content-Type": "text/xml" }
      });
    }

    const dial = twiml.dial({
      callerId,
      answerOnBridge: true,
      timeout: 30
    });
    dial.number(toNumber);

    return new NextResponse(twiml.toString(), {
      status: 200,
      headers: { "Content-Type": "text/xml" }
    });
  } catch (err) {
    const VoiceResponse = twilio.twiml.VoiceResponse;
    const twiml = new VoiceResponse();
    twiml.say("KiKa Telecom Switch encountered a routing error.");
    return new NextResponse(twiml.toString(), {
      status: 200,
      headers: { "Content-Type": "text/xml" }
    });
  }
}
