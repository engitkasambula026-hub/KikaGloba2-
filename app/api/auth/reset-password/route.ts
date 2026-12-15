import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body.action || "").toUpperCase(); // "REQUEST" | "CONFIRM"
    const cleanEmail = String(body.email || "").toLowerCase().trim();

    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: "Member email is required." }, { status: 400 });
    }

    const sql = neon(process.env.DATABASE_URL || "");

    // Detect exact password & phone column names on sacco_members safely
    const cols = await sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'sacco_members';
    `;
    const colNames = cols.map((c: any) => c.column_name);
    const pwdCol = colNames.includes("password_hash")
      ? "password_hash"
      : colNames.includes("password")
      ? "password"
      : "";
    const phoneCol = colNames.includes("phone")
      ? "phone"
      : colNames.includes("phone_number")
      ? "phone_number"
      : "";

    if (!pwdCol) {
      return NextResponse.json(
        { success: false, error: "Password column not found on member table." },
        { status: 500 }
      );
    }

    const members = await sql`
      SELECT * FROM sacco_members WHERE LOWER(TRIM(email)) = ${cleanEmail} LIMIT 1;
    `;
    if (!members.length) {
      return NextResponse.json(
        { success: false, error: "No member account found with that email address." },
        { status: 404 }
      );
    }
    const member = members[0];

    // STEP A: Generate 6-digit code (valid 15 minutes) & send via Twilio SMS if phone exists
    if (action === "REQUEST") {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await sql`
        UPDATE sacco_members
        SET reset_code = ${code},
            reset_expires_at = NOW() + INTERVAL '15 minutes'
        WHERE LOWER(TRIM(email)) = ${cleanEmail};
      `;

      let smsSent = false;
      const memberPhone = phoneCol ? String(member[phoneCol] || "").trim() : "";
      const sid = process.env.TWILIO_ACCOUNT_SID || "";
      const auth = process.env.TWILIO_AUTH_TOKEN || "";
      const fromNum = process.env.TWILIO_PHONE_NUMBER || "+12272461613";

      if (memberPhone && memberPhone.startsWith("+") && sid && auth) {
        try {
          const form = new URLSearchParams({
            To: memberPhone,
            From: fromNum,
            Body: `KiKa Ecosystem Password Reset Code: ${code} (Valid for 15 minutes).`
          });
          const smsRes = await fetch(
            `https://twilio.com{sid}/Messages.json`,
            {
              method: "POST",
              headers: {
                Authorization: `Basic ${Buffer.from(`${sid}:${auth}`).toString("base64")}`,
                "Content-Type": "application/x-www-form-urlencoded"
              },
              body: form.toString()
            }
          );
          smsSent = smsRes.ok;
        } catch {}
      }

      return NextResponse.json({
        success: true,
        smsSent,
        message: smsSent
          ? `6-digit reset code sent via SMS to ${memberPhone.slice(0, 5)}••••${memberPhone.slice(-2)}.`
          : "6-digit recovery code generated. Enter your code and new password below."
      });
    }

    // STEP B: Verify 6-digit code & update password
    if (action === "CONFIRM") {
      const code = String(body.code || "").trim();
      const newPassword = String(body.newPassword || "");

      if (!code || newPassword.length < 6) {
        return NextResponse.json(
          { success: false, error: "Enter the 6-digit code and a new password (min 6 characters)." },
          { status: 400 }
        );
      }

      const valid = await sql`
        SELECT email FROM sacco_members
        WHERE LOWER(TRIM(email)) = ${cleanEmail}
          AND reset_code = ${code}
          AND reset_expires_at > NOW()
        LIMIT 1;
      `;
      if (!valid.length) {
        return NextResponse.json(
          { success: false, error: "Invalid or expired reset code. Request a new code." },
          { status: 400 }
        );
      }

      const existingVal = String(member[pwdCol] || "");
      const hashed =
        existingVal.length === 64 && /^[a-f0-9]+$/i.test(existingVal)
          ? crypto.createHash("sha256").update(newPassword).digest("hex")
          : newPassword;

      if (pwdCol === "password_hash") {
        await sql`
          UPDATE sacco_members
          SET password_hash = ${hashed}, reset_code = NULL, reset_expires_at = NULL
          WHERE LOWER(TRIM(email)) = ${cleanEmail};
        `;
      } else {
        await sql`
          UPDATE sacco_members
          SET password = ${hashed}, reset_code = NULL, reset_expires_at = NULL
          WHERE LOWER(TRIM(email)) = ${cleanEmail};
        `;
      }

      return NextResponse.json({
        success: true,
        message: "Password updated successfully. You can now sign in with your new password."
      });
    }

    return NextResponse.json({ success: false, error: "Unsupported action." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Password reset failed." },
      { status: 500 }
    );
  }
}
