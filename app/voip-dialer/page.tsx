"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Device, Call } from "@twilio/voice-sdk";

const CORRIDORS = [
  { code: "+93", country: "Afghanistan", rateMin: 0.28 },
  { code: "+355", country: "Albania", rateMin: 0.24 },
  { code: "+213", country: "Algeria", rateMin: 0.38 },
  { code: "+244", country: "Angola", rateMin: 0.26 },
  { code: "+54", country: "Argentina", rateMin: 0.09 },
  { code: "+61", country: "Australia", rateMin: 0.05 },
  { code: "+43", country: "Austria", rateMin: 0.06 },
  { code: "+973", country: "Bahrain", rateMin: 0.14 },
  { code: "+880", country: "Bangladesh", rateMin: 0.08 },
  { code: "+32", country: "Belgium", rateMin: 0.06 },
  { code: "+229", country: "Benin", rateMin: 0.29 },
  { code: "+267", country: "Botswana", rateMin: 0.22 },
  { code: "+55", country: "Brazil", rateMin: 0.08 },
  { code: "+226", country: "Burkina Faso", rateMin: 0.28 },
  { code: "+257", country: "Burundi", rateMin: 0.34 },
  { code: "+237", country: "Cameroon", rateMin: 0.27 },
  { code: "+1", country: "Canada / USA", rateMin: 0.03 },
  { code: "+236", country: "Central African Republic", rateMin: 0.39 },
  { code: "+235", country: "Chad", rateMin: 0.38 },
  { code: "+86", country: "China", rateMin: 0.05 },
  { code: "+57", country: "Colombia", rateMin: 0.07 },
  { code: "+243", country: "Congo (DRC)", rateMin: 0.32 },
  { code: "+242", country: "Congo (Republic)", rateMin: 0.35 },
  { code: "+225", country: "Cote d'Ivoire", rateMin: 0.26 },
  { code: "+45", country: "Denmark", rateMin: 0.05 },
  { code: "+253", country: "Djibouti", rateMin: 0.34 },
  { code: "+20", country: "Egypt", rateMin: 0.16 },
  { code: "+291", country: "Eritrea", rateMin: 0.33 },
  { code: "+251", country: "Ethiopia", rateMin: 0.26 },
  { code: "+358", country: "Finland", rateMin: 0.06 },
  { code: "+33", country: "France", rateMin: 0.05 },
  { code: "+241", country: "Gabon", rateMin: 0.32 },
  { code: "+220", country: "Gambia", rateMin: 0.36 },
  { code: "+49", country: "Germany", rateMin: 0.05 },
  { code: "+233", country: "Ghana", rateMin: 0.19 },
  { code: "+30", country: "Greece", rateMin: 0.06 },
  { code: "+224", country: "Guinea", rateMin: 0.35 },
  { code: "+91", country: "India", rateMin: 0.04 },
  { code: "+62", country: "Indonesia", rateMin: 0.09 },
  { code: "+964", country: "Iraq", rateMin: 0.22 },
  { code: "+353", country: "Ireland", rateMin: 0.05 },
  { code: "+972", country: "Israel", rateMin: 0.06 },
  { code: "+39", country: "Italy", rateMin: 0.05 },
  { code: "+81", country: "Japan", rateMin: 0.07 },
  { code: "+962", country: "Jordan", rateMin: 0.18 },
  { code: "+254", country: "Kenya", rateMin: 0.18 },
  { code: "+965", country: "Kuwait", rateMin: 0.14 },
  { code: "+961", country: "Lebanon", rateMin: 0.19 },
  { code: "+266", country: "Lesotho", rateMin: 0.24 },
  { code: "+231", country: "Liberia", rateMin: 0.34 },
  { code: "+218", country: "Libya", rateMin: 0.29 },
  { code: "+261", country: "Madagascar", rateMin: 0.36 },
  { code: "+265", country: "Malawi", rateMin: 0.27 },
  { code: "+60", country: "Malaysia", rateMin: 0.06 },
  { code: "+223", country: "Mali", rateMin: 0.28 },
  { code: "+222", country: "Mauritania", rateMin: 0.36 },
  { code: "+230", country: "Mauritius", rateMin: 0.18 },
  { code: "+52", country: "Mexico", rateMin: 0.05 },
  { code: "+212", country: "Morocco", rateMin: 0.24 },
  { code: "+258", country: "Mozambique", rateMin: 0.25 },
  { code: "+264", country: "Namibia", rateMin: 0.18 },
  { code: "+31", country: "Netherlands", rateMin: 0.05 },
  { code: "+64", country: "New Zealand", rateMin: 0.06 },
  { code: "+227", country: "Niger", rateMin: 0.31 },
  { code: "+234", country: "Nigeria", rateMin: 0.15 },
  { code: "+47", country: "Norway", rateMin: 0.05 },
  { code: "+968", country: "Oman", rateMin: 0.17 },
  { code: "+92", country: "Pakistan", rateMin: 0.09 },
  { code: "+63", country: "Philippines", rateMin: 0.14 },
  { code: "+48", country: "Poland", rateMin: 0.05 },
  { code: "+351", country: "Portugal", rateMin: 0.05 },
  { code: "+974", country: "Qatar", rateMin: 0.16 },
  { code: "+250", country: "Rwanda", rateMin: 0.20 },
  { code: "+966", country: "Saudi Arabia", rateMin: 0.15 },
  { code: "+221", country: "Senegal", rateMin: 0.28 },
  { code: "+232", country: "Sierra Leone", rateMin: 0.36 },
  { code: "+65", country: "Singapore", rateMin: 0.04 },
  { code: "+252", country: "Somalia", rateMin: 0.34 },
  { code: "+27", country: "South Africa", rateMin: 0.09 },
  { code: "+82", country: "South Korea", rateMin: 0.05 },
  { code: "+211", country: "South Sudan", rateMin: 0.32 },
  { code: "+34", country: "Spain", rateMin: 0.05 },
  { code: "+249", country: "Sudan", rateMin: 0.25 },
  { code: "+46", country: "Sweden", rateMin: 0.04 },
  { code: "+41", country: "Switzerland", rateMin: 0.06 },
  { code: "+255", country: "Tanzania", rateMin: 0.22 },
  { code: "+66", country: "Thailand", rateMin: 0.06 },
  { code: "+228", country: "Togo", rateMin: 0.29 },
  { code: "+216", country: "Tunisia", rateMin: 0.35 },
  { code: "+90", country: "Turkey", rateMin: 0.09 },
  { code: "+256", country: "Uganda", rateMin: 0.24 },
  { code: "+971", country: "United Arab Emirates", rateMin: 0.16 },
  { code: "+44", country: "United Kingdom", rateMin: 0.04 },
  { code: "+260", country: "Zambia", rateMin: 0.24 },
  { code: "+263", country: "Zimbabwe", rateMin: 0.32 }
];


const KEYPAD = [
  { digit: "1", sub: "" },
  { digit: "2", sub: "ABC" },
  { digit: "3", sub: "DEF" },
  { digit: "4", sub: "GHI" },
  { digit: "5", sub: "JKL" },
  { digit: "6", sub: "MNO" },
  { digit: "7", sub: "PQRS" },
  { digit: "8", sub: "TUV" },
  { digit: "9", sub: "WXYZ" },
  { digit: "*", sub: "" },
  { digit: "0", sub: "+" },
  { digit: "#", sub: "" }
];

export default function KikaVoipDigitalDialerPage() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState("");
  const [voipBalance, setVoipBalance] = useState<number>(0);
  const [dialNumber, setDialNumber] = useState("+46");
  const [selectedCorridor, setSelectedCorridor] = useState(
    CORRIDORS.find((c) => c.code === "+46") || CORRIDORS[0]
  );
  const [directorySearch, setDirectorySearch] = useState("");
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [statusText, setStatusText] = useState("LIVE PRODUCTION TRUNK READY (+1 227-246-1613)");
  const [busy, setBusy] = useState(false);

  const deviceRef = useRef<Device | null>(null);
  const callRef = useRef<Call | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie
        .split("; ")
        .find((row) => row.startsWith(`${name}=`));
      return match ? decodeURIComponent(match.split("=")[1] || "") : "";
    };

    const storedEmail =
      getCookie("kika_user_email") ||
      sessionStorage.getItem("kika_user_email") ||
      sessionStorage.getItem("userEmail") ||
      localStorage.getItem("kika_user_email") ||
      localStorage.getItem("kika_member_email") ||
      localStorage.getItem("userEmail") ||
      "";

    const hasSessionCookie = document.cookie.includes("kika_session_active=true");

    if (!storedEmail && !hasSessionCookie) {
      router.replace("/login?redirect=/voip-dialer");
      return;
    }

    const activeEmail = storedEmail || "engitkasambula026@gmail.com";
    setUserEmail(activeEmail);
    refreshBalance(activeEmail);
  }, [router]);


  async function refreshBalance(email: string) {
    try {
      const res = await fetch(`/api/user/cockpit?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success && data.profile) {
        setVoipBalance(parseFloat(data.profile.voip_balance_sek || "0"));
      }
    } catch {}
  }

  function handleKeyPress(digit: string) {
    setDialNumber((prev) => (prev === "" && digit === "0" ? "+" : prev + digit));
  }

  function handleBackspace() {
    setDialNumber((prev) => prev.slice(0, -1));
  }

  async function startCall() {
    if (!dialNumber.startsWith("+") || dialNumber.length < 7) {
      return alert("Enter a valid international number starting with + (e.g. +256770000000).");
    }
    if (voipBalance <= 0.02) {
      return alert("Insufficient VoIP Calling Credit. Please top up in your Member Cockpit.");
    }

    try {
      setBusy(true);
      setStatusText("Authorizing Microphone & Live Switch...");
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      mic.getTracks().forEach((t) => t.stop());

      const tokRes = await fetch(`/api/voip/token?identity=${encodeURIComponent(userEmail)}`);
      const tokData = await tokRes.json();
      if (!tokData.success || !tokData.token) {
        setBusy(false);
        return alert(tokData.error || "Failed to acquire live Twilio JWT.");
      }

      if (deviceRef.current) deviceRef.current.destroy();
      const device = new Device(tokData.token, {
        logLevel: 1,
        codecPreferences: [Call.Codec.Opus, Call.Codec.PCMU]
      });
      deviceRef.current = device;

      setStatusText(`📞 Ringing ${dialNumber}... ($0.00 until answered)`);
      const call = await device.connect({ params: { To: dialNumber } });
      callRef.current = call;
      setCallActive(true);
      setCallSeconds(0);
      setBusy(false);

      call.on("accept", () => {
        setStatusText(`🔊 Connected Live to ${dialNumber}`);
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
          setCallSeconds((s) => s + 1);
        }, 1000);
      });

      call.on("cancel", () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setCallActive(false);
        setStatusText("Call Cancelled While Ringing — $0.00 Charged");
        callRef.current = null;
      });

      call.on("disconnect", () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setCallActive(false);
        callRef.current = null;
      });

      call.on("error", (err: any) => {
        if (timerRef.current) clearInterval(timerRef.current);
        setCallActive(false);
        setStatusText(`Trunk Notice: ${err?.message || "Disconnected"}`);
        callRef.current = null;
      });
    } catch (err: any) {
      setBusy(false);
      setCallActive(false);
      setStatusText("Microphone Permission Required");
      alert(err?.message || "Allow Microphone permission in your browser to place calls.");
    }
  }

  async function hangUpCall() {
    if (callRef.current) {
      callRef.current.disconnect();
      callRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setCallActive(false);

    if (callSeconds <= 0) {
      setStatusText("Call Cancelled While Ringing — $0.00 Charged");
      return;
    }

    const offset = Number(localStorage.getItem("kika_voip_seconds_offset") || "0");
    const billableSeconds = Math.max(0, callSeconds + offset);
    setCallSeconds(0);

    if (billableSeconds === 0) {
      setStatusText("Ended Within Grace Buffer — $0.00 Charged");
      return;
    }

    try {
      const res = await fetch("/api/voip/engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: userEmail,
          to: dialNumber,
          seconds: billableSeconds
        })
      });
      const data = await res.json();
      if (data.success) {
        setStatusText(`Settled ${billableSeconds}s (${offset >= 0 ? `+${offset}` : offset}s offset)`);
        await refreshBalance(userEmail);
      }
    } catch {}
  }

  const perSecRate = selectedCorridor.rateMin / 60;
  const liveCost = callSeconds * perSecRate;

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#f8fafc", padding: "20px 14px", display: "flex", justifyContent: "center", alignItems: "flex-start" }}>
      <div style={{ width: "100%", maxWidth: "420px", background: "#0b1528", border: "1px solid #1e293b", borderRadius: "20px", padding: "20px", boxShadow: "0 20px 50px rgba(0,0,0,0.6)" }}>
        {/* Header Bar */}
        {/* A–Z Global Country Calling Directory Search & Dropdown */}
<input
  type="text"
  value={directorySearch}
  onChange={(e) => setDirectorySearch(e.target.value)}
  placeholder="🔍 Search A–Z Country or Prefix (e.g. Uganda, Sweden, +256)..."
  style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", background: "#090d16", border: "1px solid #334155", color: "#e2e8f0", fontSize: "12.5px", marginBottom: "8px" }}
/>
<select
  value={`${selectedCorridor.country}-${selectedCorridor.code}`}
  onChange={(e) => {
    const found = CORRIDORS.find((c) => `${c.country}-${c.code}` === e.target.value) || CORRIDORS[0];
    setSelectedCorridor(found);
    setDialNumber(found.code);
  }}
  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px", marginBottom: "12px" }}
>
  {CORRIDORS.filter(
    (c) =>
      c.country.toLowerCase().includes(directorySearch.toLowerCase()) ||
      c.code.includes(directorySearch)
  ).map((c) => (
    <option key={`${c.country}-${c.code}`} value={`${c.country}-${c.code}`}>
      {c.country} ({c.code}) — ${c.rateMin.toFixed(2)}/min (${(c.rateMin / 60).toFixed(4)}/sec)
    </option>
  ))}
</select>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
          <div>
            <div style={{ fontSize: "12px", color: "#38bdf8", fontWeight: 800 }}>🎙 KIKA-VOIP DIGITAL DIALER</div>
            <div style={{ fontSize: "11px", color: "#94a3b8" }}>{userEmail}</div>
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            style={{ padding: "6px 12px", borderRadius: "8px", background: "#1e293b", color: "#e2e8f0", border: "1px solid #334155", fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
          >
            ← Cockpit
          </button>
        </div>

        {/* Live Balance & Pulse Banner */}
        <div style={{ background: "#064e3b", border: "1px solid #10b981", borderRadius: "12px", padding: "12px 14px", marginBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "11px", color: "#a7f3d0" }}>VoIP Calling Tank</div>
            <div style={{ fontSize: "20px", fontWeight: 900, color: "#ffffff" }}>${voipBalance.toFixed(2)} USD</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "11px", color: "#a7f3d0" }}>{selectedCorridor.country} Rate</div>
            <div style={{ fontSize: "13px", fontWeight: 800, color: "#34d399" }}>
              ${selectedCorridor.rateMin.toFixed(2)}/min (${perSecRate.toFixed(4)}/s)
            </div>
          </div>
        </div>

        {/* Corridor Quick Selector */}
        <select
          value={selectedCorridor.code}
          onChange={(e) => {
            const found = CORRIDORS.find((c) => c.code === e.target.value) || CORRIDORS[0];
            setSelectedCorridor(found);
            setDialNumber(found.code);
          }}
          style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px", marginBottom: "12px" }}
        >
          {CORRIDORS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.country} ({c.code}) — ${c.rateMin.toFixed(2)} USD/min
            </option>
          ))}
        </select>

        {/* Number Display Screen */}
        <div style={{ background: "#090d16", border: "1px solid #334155", borderRadius: "12px", padding: "12px", marginBottom: "12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <input
            type="tel"
            value={dialNumber}
            onChange={(e) => setDialNumber(e.target.value)}
            placeholder="+256770000000"
            style={{ width: "100%", background: "transparent", border: "none", outline: "none", color: "#38bdf8", fontSize: "22px", fontWeight: 800, letterSpacing: "1px" }}
          />
          <button
            type="button"
            onClick={handleBackspace}
            style={{ background: "#1e293b", color: "#f8fafc", border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: 800, cursor: "pointer" }}
          >
            ⌫
          </button>
        </div>

        {/* Status & Live Timer Pill */}
        <div style={{ textAlign: "center", fontSize: "11.5px", color: callActive ? "#fbbf24" : "#94a3b8", marginBottom: "14px", fontWeight: 700 }}>
          {statusText}
          {callActive && callSeconds > 0 && (
            <div style={{ color: "#34d399", marginTop: "4px", fontSize: "13px" }}>
              ⏱ {Math.floor(callSeconds / 60).toString().padStart(2, "0")}:{(callSeconds % 60).toString().padStart(2, "0")} • Est. ${liveCost.toFixed(4)} USD
            </div>
          )}
        </div>

        {/* 12-Key Digital Touch Keypad */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", marginBottom: "16px" }}>
          {KEYPAD.map((k) => (
            <button
              key={k.digit}
              type="button"
              onClick={() => handleKeyPress(k.digit)}
              style={{
                padding: "12px 0",
                borderRadius: "12px",
                background: "#13203b",
                border: "1px solid #1e293b",
                color: "#f8fafc",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center"
              }}
            >
              <span style={{ fontSize: "20px", fontWeight: 800 }}>{k.digit}</span>
              <span style={{ fontSize: "9px", color: "#64748b", letterSpacing: "1px" }}>{k.sub || "\u00A0"}</span>
            </button>
          ))}
        </div>

        {/* Call / Hang Up Action Button */}
        {!callActive ? (
          <button
            type="button"
            disabled={busy}
            onClick={startCall}
            style={{ width: "100%", padding: "14px", borderRadius: "14px", background: "#10b981", color: "#020617", fontWeight: 900, fontSize: "15px", border: "none", cursor: "pointer" }}
          >
            {busy ? "Connecting Switch..." : "📞 Place Live VoIP Call"}
          </button>
        ) : (
          <button
            type="button"
            onClick={hangUpCall}
            style={{ width: "100%", padding: "14px", borderRadius: "14px", background: "#ef4444", color: "#ffffff", fontWeight: 900, fontSize: "15px", border: "none", cursor: "pointer" }}
          >
            📵 Hang Up / End Call
          </button>
        )}
      </div>
    </div>
  );
}
