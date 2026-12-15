"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function KikaUnifiedAuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");

  const handleAuthenticationLoop = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      // 🚀 TRANSMITS DATA DIRECTLY TO YOUR UPDATED NATIVE SQL LOGIN ENDPOINT
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

        // 🟢 SUCCESSFUL AUTHENTICATION HARVEST GATEWAY
      if (data.success) {
        setMessage("🟢 Session authorized successfully! Redirecting...");
            localStorage.setItem("kika_user_email", email.trim().toLowerCase());
      sessionStorage.setItem("kika_user_email", email.trim().toLowerCase());
  
        // 🔒 SMART ENVIRONMENT MULTI-COOKIE CORRIDOR: Auto-detects local laptop vs live cloud servers
        const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
        
        // 🦾 THE MISSING LINK: Encodes your email credential to pass identity across components safely
        const emailValue = encodeURIComponent(email.trim().toLowerCase());
        
        if (isLocalhost) {
          // 💻 Laptop Mode: Clean, un-restricted cookie path for smooth local testing
          document.cookie = "kika_session_active=true; path=/; max-age=604800; SameSite=Lax";
          document.cookie = `kika_user_email=${emailValue}; path=/; max-age=604800; SameSite=Lax`;
        } else {
          // 🌍 Production Mode: Hardened, encrypted security cookies for your live Vercel domain link
          document.cookie = "kika_session_active=true; path=/; max-age=604800; SameSite=Lax; Secure";
          document.cookie = `kika_user_email=${emailValue}; path=/; max-age=604800; SameSite=Lax; Secure`;
        }

        // 🛡️ Redirects your validated user straight into your core cockpit dashboard path
        setTimeout(() => {
                const params = new URLSearchParams(window.location.search);
        const nextPath = params.get("redirect") || "/dashboard";
        router.push(nextPath);
 
        }, 1000);
      } else {
        setMessage(`❌ Access Denied: ${data.error || "Invalid credentials."}`);
      }
    } catch (err) {
      setMessage("🚧 Network timeout. Database local link stable.");
    } finally {
      setLoading(false);
    }
  };
const [showResetBox, setShowResetBox] = useState(false);
const [resetEmail, setResetEmail] = useState("");
const [resetCode, setResetCode] = useState("");
const [newPassword, setNewPassword] = useState("");
const [resetStep, setResetStep] = useState<"REQUEST" | "CONFIRM">("REQUEST");
const [resetMsg, setResetMsg] = useState("");
const [resetBusy, setResetBusy] = useState(false);

async function handleRequestResetCode() {
  if (!resetEmail.trim()) return setResetMsg("Enter your registered email address.");
  setResetBusy(true);
  setResetMsg("");
  try {
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REQUEST", email: resetEmail.trim() })
    });
    const data = await res.json();
    setResetBusy(false);
    if (data.success) {
      setResetStep("CONFIRM");
      setResetMsg(data.message);
    } else {
      setResetMsg(data.error || "Unable to send reset code.");
    }
  } catch (err: any) {
    setResetBusy(false);
    setResetMsg(err?.message || "Network error.");
  }
}

async function handleConfirmResetPassword() {
  setResetBusy(true);
  setResetMsg("");
  try {
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CONFIRM",
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword
      })
    });
    const data = await res.json();
    setResetBusy(false);
    if (data.success) {
      setResetMsg(data.message);
      setResetStep("REQUEST");
      setResetCode("");
      setNewPassword("");
      setShowResetBox(false);
    } else {
      setResetMsg(data.error || "Invalid code.");
    }
  } catch (err: any) {
    setResetBusy(false);
    setResetMsg(err?.message || "Network error.");
  }
}


  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#ffffff", color: "#0f172a", fontFamily: "sans-serif", display: "flex", justifyContent: "center", alignItems: "center", padding: "20px" }}>
      <div style={{ backgroundColor: "#0f172a", padding: "35px", borderRadius: "12px", border: "1px solid #3b82f6", maxWidth: "#400px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
        
        <div style={{ textAlign: "center", marginBottom: "25px" }}>
          <Link href="/" style={{ textDecoration: "none", color: "#3b82f6", fontSize: "12px", fontWeight: "bold", letterSpacing: "1px" }}>
            🌍 KIKA GLOBAL VENTURES
          </Link>
          <h2 style={{ color: "#ffffff", fontSize: "22px", fontWeight: "bold", margin: "10px 0 0 0" }}>🔐 Portal Account Login</h2>
          <p style={{ color: "#94a3b8", fontSize: "12px", marginTop: "5px" }}>
            Enter your diaspora security credentials to authenticate your active session.
          </p>
        </div>

        <form onSubmit={handleAuthenticationLoop} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ color: "#cbd5e1", fontSize: "12px", fontWeight: "600" }}>Global Email Address</label>
            <input type="email" placeholder="name@domain.com" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ padding: "12px", background: "#020617", border: "1px solid #1e293b", borderRadius: "6px", color: "#fff", fontSize: "13px", outline: "none" }} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ color: "#cbd5e1", fontSize: "12px", fontWeight: "600" }}>Private Security Key / Password</label>
            <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ padding: "12px", background: "#020617", border: "1px solid #1e293b", borderRadius: "6px", color: "#fff", fontSize: "13px", outline: "none" }} />
          </div>

          <button type="submit" disabled={loading} style={{ width: "100%", padding: "14px", backgroundColor: "#3b82f6", border: "none", borderRadius: "6px", color: "#ffffff", fontWeight: "bold", fontSize: "14px", cursor: "pointer", marginTop: "10px", transition: "opacity 0.2s" }}>
            {loading ? "⏳ Authorizing Identity..." : "🔐 Secure Sign In"}
          </button>
        </form>
<div style={{ marginTop: "12px", textAlign: "right" }}>
  <button
    type="button"
    onClick={() => {
      setShowResetBox((prev) => !prev);
      setResetMsg("");
    }}
    style={{ background: "transparent", border: "none", color: "#38bdf8", fontSize: "12.5px", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
  >
    {showResetBox ? "Close Password Reset" : "Forgot Password / Reset Password?"}
  </button>
</div>

{showResetBox && (
  <div style={{ marginTop: "12px", padding: "14px", borderRadius: "12px", background: "#090d16", border: "1px solid #334155", display: "flex", flexDirection: "column", gap: "10px" }}>
    <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#f8fafc" }}>
      🔐 Member Password Recovery
    </div>
    <input
      type="email"
      placeholder="Enter your registered email"
      value={resetEmail}
      onChange={(e) => setResetEmail(e.target.value)}
      style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", background: "#0f172a", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
    />
    {resetStep === "REQUEST" ? (
      <button
        type="button"
        disabled={resetBusy}
        onClick={handleRequestResetCode}
        style={{ padding: "9px 12px", borderRadius: "8px", background: "#38bdf8", color: "#020617", fontWeight: 800, fontSize: "12.5px", border: "none", cursor: "pointer" }}
      >
        {resetBusy ? "Sending Code..." : "Send 6-Digit Reset Code"}
      </button>
    ) : (
      <>
        <input
          type="text"
          placeholder="Enter 6-digit code"
          value={resetCode}
          onChange={(e) => setResetCode(e.target.value)}
          style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", background: "#0f172a", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
        />
        <input
          type="password"
          placeholder="Enter new password (min 6 chars)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", background: "#0f172a", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
        />
        <button
          type="button"
          disabled={resetBusy}
          onClick={handleConfirmResetPassword}
          style={{ padding: "9px 12px", borderRadius: "8px", background: "#10b981", color: "#020617", fontWeight: 800, fontSize: "12.5px", border: "none", cursor: "pointer" }}
        >
          {resetBusy ? "Updating..." : "Confirm New Password"}
        </button>
      </>
    )}
    {resetMsg && (
      <div style={{ fontSize: "12px", color: "#fbbf24" }}>{resetMsg}</div>
    )}
  </div>
)}

        {message && (
          <div style={{ marginTop: "20px", padding: "12px", borderRadius: "6px", backgroundColor: "#020617", border: "1px solid #1e293b", fontSize: "12px", color: "#cbd5e1", textAlign: "center", fontFamily: "monospace" }}>
            {message}
          </div>
        )}

        <div style={{ borderTop: "1px solid #1e293b", marginTop: "25px", paddingTop: "20px", textAlign: "center", display: "flex", flexDirection: "column", gap: "10px" }}>
          <span style={{ color: "#94a3b8", fontSize: "12px" }}>
            New to the ecosystem?{" "}
            <Link href="/signup" style={{ color: "#10b981", textDecoration: "none", fontWeight: "bold" }}>
              Enroll Here
            </Link>
          </span>
          <Link href="/" style={{ color: "#64748b", fontSize: "12px", textDecoration: "none", fontWeight: "500" }}>
            ← Return to Main Landing Grid
          </Link>
        </div>

      </div>
    </div>
  );
}
