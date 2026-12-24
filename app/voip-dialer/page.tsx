"use client";

import React, { useEffect, useState } from "react";
import {
  VOIP_ZONES,
  ZoneId,
  voucherUsdToUnits,
  unitsToMinutes
} from "@/lib/voip-matrix";
import { KikaEmbeddedStripe } from "../components/KikaEmbeddedStripe";


interface ZoneBalanceSummary {
  label: string;
  loadedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
}

interface VoipBalancePayload {
  success: boolean;
  activeZoneId: ZoneId;
  activeZoneLabel: string;
  loadedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  byZone: Record<ZoneId, ZoneBalanceSummary>;
  latestVoucherRef: string | null;
}

const ZONE_LIST = Object.values(VOIP_ZONES);
const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "0", "#"];

export default function VoipDialerPage() {
  const [memberEmail, setMemberEmail] = useState("");
  const [selectedZone, setSelectedZone] = useState<ZoneId>("ZONE_3");
  const [dialNumber, setDialNumber] = useState("+256");
  const [balanceData, setBalanceData] = useState<VoipBalancePayload | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [busyBundle, setBusyBundle] = useState<5 | 10 | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  const activeZone = VOIP_ZONES[selectedZone];
  const zoneStats = balanceData?.byZone?.[selectedZone] || {
    label: activeZone.label,
    loadedMinutes: 0,
    usedMinutes: 0,
    remainingMinutes: 0
  };

  const fiveDollarMinutes = unitsToMinutes(voucherUsdToUnits(5), activeZone);
  const tenDollarMinutes = unitsToMinutes(voucherUsdToUnits(10), activeZone);

  async function refreshMinutes(email: string, zone: ZoneId) {
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    try {
      const res = await fetch(
        `/api/voip/balance?email=${encodeURIComponent(clean)}&zone=${zone}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.success) {
        setBalanceData(data);
      }
    } catch {
      // Leave current UI figures visible if offline
    }
  }

  useEffect(() => {
    const storedEmail =
      window.localStorage.getItem("kika_member_email") ||
      window.sessionStorage.getItem("kika_member_email") ||
      "";
    const params = new URLSearchParams(window.location.search);
    const paramZone = params.get("zone") as ZoneId | null;
    const initialZone =
      paramZone && VOIP_ZONES[paramZone] ? paramZone : "ZONE_3";

    setSelectedZone(initialZone);
    if (storedEmail) {
      setMemberEmail(storedEmail);
      refreshMinutes(storedEmail, initialZone);
    }
    if (params.get("voucher") === "active") {
      setStatusMsg(
        `Bundle active (${params.get("ref") || "confirmed"}). Minutes updated for ${VOIP_ZONES[initialZone].label}.`
      );
    }
  }, []);

  function handleZoneChange(nextZone: ZoneId) {
    setSelectedZone(nextZone);
    setClientSecret(null);
    const firstPrefix = VOIP_ZONES[nextZone].samplePrefixes[0];
    if (firstPrefix) {
      setDialNumber(firstPrefix);
    }
    if (memberEmail.trim()) {
      refreshMinutes(memberEmail, nextZone);
    }
  }

  async function handleBuyBundle(amountUSD: 5 | 10) {
    const clean = memberEmail.trim().toLowerCase();
    if (!clean) {
      setStatusMsg("Enter your registered KiKa member email first.");
      return;
    }
    window.localStorage.setItem("kika_member_email", clean);
    setBusyBundle(amountUSD);
    setStatusMsg("");
    try {
      const res = await fetch("/api/voip/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberEmail: clean,
          zoneId: selectedZone,
          amountUSD
        })
      });
      const data = await res.json();
      if (data.success && data.clientSecret) {
        setClientSecret(data.clientSecret);
        return;
      }
      setStatusMsg(data.error || "Unable to open Stripe bundle checkout.");
    } catch (err: any) {
      setStatusMsg(err?.message || "Network error starting checkout.");
    } finally {
      setBusyBundle(null);
    }
  }

  async function handlePlaceCall() {
    const clean = memberEmail.trim().toLowerCase();
    if (!clean) {
      setStatusMsg("Enter your member email to verify available call minutes.");
      return;
    }
    if (zoneStats.remainingMinutes <= 0) {
      setStatusMsg(
        `0.00 min remaining in ${activeZone.label}. Load a $5.00 or $10.00 bundle above.`
      );
      return;
    }
    setStatusMsg(
      `Ready to dial ${dialNumber} via Caller ID +12272461613 (${activeZone.label}, 50% half-minute blocks after 5s grace).`
    );
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "10px",
    background: "#090d16",
    border: "1px solid #334155",
    color: "#f8fafc",
    fontSize: "13px"
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#020617",
        color: "#f8fafc",
        padding: "24px 14px",
        display: "flex",
        justifyContent: "center"
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "500px",
          background: "#0b1528",
          border: "1px solid #1e293b",
          borderRadius: "18px",
          padding: "20px"
        }}
      >
        <h2 style={{ margin: "0 0 4px", fontSize: "18px", color: "#38bdf8" }}>
          KiKa-Telecom VoIP Dialer
        </h2>
        <p style={{ margin: "0 0 14px", fontSize: "12px", color: "#94a3b8" }}>
          Caller ID: +12272461613 • Billed in 50% half-minute increments after 5s answered
        </p>

        <div style={{ display: "grid", gap: "10px", marginBottom: "14px" }}>
          <input
            type="email"
            placeholder="Registered Member Email"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
            onBlur={() => refreshMinutes(memberEmail, selectedZone)}
            style={inputStyle}
          />

          <select
            aria-label="Destination Rate Zone"
            value={selectedZone}
            onChange={(e) => handleZoneChange(e.target.value as ZoneId)}
            style={inputStyle}
          >
            {ZONE_LIST.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label} ({zone.samplePrefixes.join(", ")})
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            background: "#090d16",
            border: "1px solid #1e293b",
            borderRadius: "14px",
            padding: "12px",
            marginBottom: "14px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "11px",
              color: "#38bdf8",
              fontWeight: 700,
              marginBottom: "8px"
            }}
          >
            <span>{activeZone.label}</span>
            <span>
              {balanceData?.latestVoucherRef
                ? `CARD: ${balanceData.latestVoucherRef}`
                : "NO ACTIVE BUNDLE"}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "8px",
              marginBottom: "10px"
            }}
          >
            <div>
              <div style={{ fontSize: "10.5px", color: "#94a3b8" }}>Loaded</div>
              <strong>{zoneStats.loadedMinutes.toFixed(2)} min</strong>
            </div>
            <div>
              <div style={{ fontSize: "10.5px", color: "#94a3b8" }}>Used</div>
              <strong style={{ color: "#fbbf24" }}>
                {zoneStats.usedMinutes.toFixed(2)} min
              </strong>
            </div>
            <div>
              <div style={{ fontSize: "10.5px", color: "#94a3b8" }}>Remaining</div>
              <strong style={{ color: "#34d399" }}>
                {zoneStats.remainingMinutes.toFixed(2)} min
              </strong>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "8px"
            }}
          >
            <button
              type="button"
              disabled={busyBundle !== null}
              onClick={() => handleBuyBundle(5)}
              style={{
                padding: "9px 10px",
                borderRadius: "8px",
                border: "none",
                background: "#10b981",
                color: "#020617",
                fontSize: "12px",
                fontWeight: 800,
                cursor: "pointer"
              }}
            >
              {busyBundle === 5
                ? "Loading..."
                : `$5.00 • ${fiveDollarMinutes} min`}
            </button>
            <button
              type="button"
              disabled={busyBundle !== null}
              onClick={() => handleBuyBundle(10)}
              style={{
                padding: "9px 10px",
                borderRadius: "8px",
                border: "none",
                background: "#38bdf8",
                color: "#020617",
                fontSize: "12px",
                fontWeight: 800,
                cursor: "pointer"
              }}
            >
              {busyBundle === 10
                ? "Loading..."
                : `$10.00 • ${tenDollarMinutes} min`}
            </button>
          </div>
        </div>

            {clientSecret && (
          <KikaEmbeddedStripe
            clientSecret={clientSecret}
            onClose={() => {
              setClientSecret(null);
              refreshMinutes(memberEmail, selectedZone);
            }}
            onComplete={() => {
              setClientSecret(null);
              setStatusMsg(
                `Payment complete. Refreshing call minutes for ${activeZone.label}...`
              );
              setTimeout(() => refreshMinutes(memberEmail, selectedZone), 1500);
            }}
          />
        )}

        {!clientSecret && (
          <div style={{ marginTop: "14px", display: "grid", gap: "10px" }}>
            {/* Keep your existing dialNumber input, KEYPAD_KEYS grid, and Call / Delete row here */}
          </div>
        )}

          <input
            type="tel"
            aria-label="Destination Phone Number"
            value={dialNumber}
            onChange={(e) => setDialNumber(e.target.value)}
            style={{
              ...inputStyle,
              textAlign: "center",
              fontSize: "16px",
              fontWeight: 700
            }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "8px"
            }}
          >
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setDialNumber((prev) => `${prev}${key}`)}
                style={{
                  padding: "12px",
                  borderRadius: "10px",
                  background: "#090d16",
                  border: "1px solid #1e293b",
                  color: "#f8fafc",
                  fontSize: "15px",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                {key}
              </button>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr",
              gap: "8px"
            }}
          >
            <button
              type="button"
              onClick={handlePlaceCall}
              style={{
                padding: "12px",
                borderRadius: "10px",
                border: "none",
                background: "#22c55e",
                color: "#020617",
                fontWeight: 800,
                cursor: "pointer"
              }}
            >
              Call ({zoneStats.remainingMinutes.toFixed(1)} min left)
            </button>

            <button
              type="button"
              onClick={() => setDialNumber((prev) => prev.slice(0, -1))}
              style={{
                padding: "12px",
                borderRadius: "10px",
                border: "1px solid #334155",
                background: "#090d16",
                color: "#cbd5e1",
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Delete
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            style={{
              marginTop: "12px",
              padding: "10px",
              borderRadius: "8px",
              background: "#090d16",
              border: "1px solid #334155",
              fontSize: "12px",
              color: "#fbbf24"
            }}
          >
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
}
