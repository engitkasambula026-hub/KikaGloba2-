"use client";
import React, { useState, useEffect } from "react";

export default function AdminConsoleDashboard() {
  const [members, setMembers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [tariffs, setTariffs] = useState<any[]>([]);
  const [editPrefix, setEditPrefix] = useState("+256");
  const [editDestName, setEditDestName] = useState("Uganda Mobile / Landline");
  const [editWholesaleMin, setEditWholesaleMin] = useState("1.4500");
  const [editRetailSec, setEditRetailSec] = useState("0.0300");
  const [decimalPrecision, setDecimalPrecision] = useState("4");

    const [creditEmail, setCreditEmail] = useState("engitkasambula026@gmail.com");
  const [creditTarget, setCreditTarget] = useState<"BOTH" | "WALLET" | "VOIP">("BOTH");
  const [creditAmount, setCreditAmount] = useState("5.00");
  const [creditReason, setCreditReason] = useState("Trial Node & VoIP Trunk Calibration");
  const [creditStatusMsg, setCreditStatusMsg] = useState("");
  const [creditLoading, setCreditLoading] = useState(false);
const [secondsOffset, setSecondsOffset] = useState<number>(0);
const [offsetSavedBanner, setOffsetSavedBanner] = useState("");

useEffect(() => {
  const stored = Number(localStorage.getItem("kika_voip_seconds_offset") || "0");
  if (!Number.isNaN(stored)) setSecondsOffset(stored);
}, []);

function updateSecondsOffset(delta: number) {
  const next = Math.max(-15, Math.min(15, secondsOffset + delta));
  setSecondsOffset(next);
  localStorage.setItem("kika_voip_seconds_offset", String(next));
  setOffsetSavedBanner(
    `✅ Switch Grace Offset set to ${next >= 0 ? `+${next}` : next} seconds (${
      next < 0
        ? `deducts ${Math.abs(next)}s packet-truncation buffer per answered call`
        : next > 0
        ? `adds +${next}s carrier bridge margin per answered call`
        : "exact 1:1 raw second pulse"
    }).`
  );
}

  async function handleAdminCreditSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreditLoading(true);
    setCreditStatusMsg("");
    try {
      const res = await fetch("/api/admin/credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberEmail: creditEmail,
          creditTarget,
          amountUSD: creditAmount,
          reason: creditReason
        })
      });
      const data = await res.json();
      setCreditLoading(false);
      if (data.success) {
        setCreditStatusMsg(
          `✅ Ref ${data.txReference}: Credited ${data.email}. New Wallet: $${data.newWalletUSD.toFixed(2)} USD | New VoIP Tank: $${data.newVoipUSD.toFixed(2)} USD`
        );
      } else {
        setCreditStatusMsg(`❌ ${data.error}`);
      }
    } catch (err: any) {
      setCreditLoading(false);
      setCreditStatusMsg(`❌ ${err.message || "Network error"}`);
    }
  }

   useEffect(() => {
    async function verifyAndFetchEcosystemMetrics() {
      try {
        // 1. Verify active browser session belongs strictly to Super-Admin
        const storedEmail =
          typeof window !== "undefined"
            ? (localStorage.getItem("kika_user_email") || sessionStorage.getItem("kika_user_email") || "").toLowerCase().trim()
            : "";

        if (storedEmail !== "engitkasambula026@gmail.com") {
          setAuthorized(false);
          setLoading(false);
          return;
        }

        // 2. Fetch telemetry payload protected by server-side cookie check
        const res = await fetch("/api/admin/moderation", { credentials: "include" });
        const data = await res.json();

        if (res.ok && data.success) {
          setMembers(data.members || []);
          setLogs(data.logs || []);
          setAuthorized(true);
                    const tariffRes = await fetch("/api/admin/tariffs", { credentials: "include" });
          const tariffData = await tariffRes.json();
          if (tariffData.success) setTariffs(tariffData.tariffs || []);

        } else {
          setAuthorized(false);
        }
      } catch (err) {
        console.error("Governance Telemetry Error Trace:", err);
        setAuthorized(false);
      } finally {
        setLoading(false);
      }
    }

    verifyAndFetchEcosystemMetrics();
  }, []);

  if (loading) return <div style={{ padding: "40px", backgroundColor: "#0f172a", color: "#ffffff", height: "100vh", fontFamily: "sans-serif" }}>⚡ Gathering KiKa Security Telemetry Matrix...</div>;

  if (authorized === false) {
    return (
      <div style={{ padding: "50px", backgroundColor: "#0f172a", color: "#ffffff", height: "100vh", textAlign: "center", fontFamily: "sans-serif" }}>
        <h2 style={{ color: "#ef4444" }}>🛑 ACCESS DENIED: Security Exception</h2>
        <p style={{ color: "#94a3b8" }}>Your digital signature does not possess Super-Admin governance permissions for the KiKa Core Matrix.</p>
        <a href="/" style={{ color: "#38bdf8", fontWeight: "bold", textDecoration: "none" }}>← Return to Public Corridor</a>
      </div>
    );
  }

  const totalAccounts = members.length;
  const pendingClearance = members.filter(m => m.account_status === "PENDING_ADMIN_APPROVAL").length;

  return (
    <div style={{ backgroundColor: "#0f172a", minHeight: "100vh", padding: "30px", color: "#ffffff", fontFamily: "sans-serif" }}>
      <div style={{ borderBottom: "1px solid #1e293b", paddingBottom: "20px", marginBottom: "30px" }}>
        <span style={{ fontSize: "11px", color: "#a855f7", fontWeight: "bold", fontFamily: "monospace" }}>[ PARENT GOVERNANCE MATRIX ]</span>
        <h1 style={{ margin: "4px 0 0 0", fontSize: "26px", fontWeight: "bold" }}>🌍 KiKa Ecosystem Admin Control Command Center</h1>
      </div>
<div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "14px", padding: "20px", marginBottom: "20px" }}>
  <h3 style={{ margin: "0 0 6px 0", color: "#38bdf8", fontSize: "16px" }}>
    💳 Admin Treasury Credit & VoIP Voucher Adjustment Desk
  </h3>
  <p style={{ margin: "0 0 14px 0", color: "#94a3b8", fontSize: "12.5px" }}>
    Credit member cash wallets, restore lost VoIP calling vouchers, and activate accounts with full ledger audit trails.
  </p>
  <form onSubmit={handleAdminCreditSubmit} style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
    <input
      type="email"
      required
      placeholder="Member Email (e.g. engitkasambula026@gmail.com)"
      value={creditEmail}
      onChange={(e) => setCreditEmail(e.target.value)}
      style={{ flex: 2, minWidth: "210px", padding: "10px 12px", borderRadius: "8px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
    />
    <select
      value={creditTarget}
      onChange={(e) => setCreditTarget(e.target.value as "BOTH" | "WALLET" | "VOIP")}
      style={{ flex: 1, minWidth: "180px", padding: "10px 12px", borderRadius: "8px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
    >
      <option value="BOTH">Wallet + VoIP Voucher (Both)</option>
      <option value="VOIP">VoIP Calling Credit Only</option>
      <option value="WALLET">SACCO / Cash Wallet Only</option>
    </select>
    <input
      type="number"
      step="0.01"
      min="0.50"
      required
      value={creditAmount}
      onChange={(e) => setCreditAmount(e.target.value)}
      placeholder="USD Amount"
      style={{ width: "110px", padding: "10px 12px", borderRadius: "8px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
    />
    <input
      type="text"
      placeholder="Audit Reason"
      value={creditReason}
      onChange={(e) => setCreditReason(e.target.value)}
      style={{ flex: 1, minWidth: "170px", padding: "10px 12px", borderRadius: "8px", background: "#090d16", border: "1px solid #334155", color: "#f8fafc", fontSize: "13px" }}
    />
    <button
      type="submit"
      disabled={creditLoading}
      style={{ padding: "10px 18px", borderRadius: "8px", background: "#10b981", color: "#020617", fontWeight: 800, fontSize: "13px", border: "none", cursor: "pointer" }}
    >
      {creditLoading ? "Crediting..." : "⚡ Credit Member Account"}
    </button>
  </form>
  {creditStatusMsg && (
    <div style={{ marginTop: "12px", padding: "10px 12px", borderRadius: "8px", background: "#064e3b", border: "1px solid #10b981", color: "#a7f3d0", fontSize: "12.5px", fontWeight: 600 }}>
      {creditStatusMsg}
    </div>
  )}
</div>

<div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "14px", padding: "18px 20px", marginBottom: "20px" }}>
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
    <div>
      <h3 style={{ margin: "0 0 4px 0", color: "#f59e0b", fontSize: "15px" }}>
        ⏱️ Switch Call-Seconds Grace & Carrier Packet-Truncation Offset (`-` / `+`)
      </h3>
      <p style={{ margin: 0, color: "#94a3b8", fontSize: "12.5px" }}>
        Adjust billable seconds per answered call to absorb SIP/RTP packet truncation or carrier bridge latency (Unanswered ring tones always bill $0.00).
      </p>
    </div>

    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
      <button
        type="button"
        onClick={() => updateSecondsOffset(-1)}
        style={{ width: "38px", height: "38px", borderRadius: "8px", background: "#1e293b", color: "#f8fafc", fontWeight: 800, fontSize: "18px", border: "1px solid #334155", cursor: "pointer" }}
      >
        −
      </button>
      <div style={{ minWidth: "90px", textAlign: "center", padding: "8px 12px", borderRadius: "8px", background: "#090d16", border: "1px solid #f59e0b", color: "#fbbf24", fontWeight: 800, fontSize: "15px" }}>
        {secondsOffset >= 0 ? `+${secondsOffset}s` : `${secondsOffset}s`}
      </div>
      <button
        type="button"
        onClick={() => updateSecondsOffset(1)}
        style={{ width: "38px", height: "38px", borderRadius: "8px", background: "#1e293b", color: "#f8fafc", fontWeight: 800, fontSize: "18px", border: "1px solid #334155", cursor: "pointer" }}
      >
        +
      </button>
      <button
        type="button"
        onClick={() => updateSecondsOffset(-secondsOffset)}
        style={{ padding: "8px 12px", borderRadius: "8px", background: "#334155", color: "#e2e8f0", fontSize: "12px", fontWeight: 700, border: "none", cursor: "pointer" }}
      >
        Reset 0s
      </button>
    </div>
  </div>
  {offsetSavedBanner && (
    <div style={{ marginTop: "10px", fontSize: "12px", color: "#fde68a" }}>
      {offsetSavedBanner}
    </div>
  )}
</div>

      <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
        <div style={{ flex: 1, padding: "20px", backgroundColor: "#1e293b", borderRadius: "8px", border: "1px solid #334155" }}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>Total Ecosystem Members Created</div>
          <div style={{ fontSize: "28px", fontWeight: "bold", color: "#ffffff", marginTop: "4px" }}>{totalAccounts} <span style={{ fontSize: "14px", fontWeight: "normal", color: "#64748b" }}>Registered Accounts</span></div>
        </div>
        <div style={{ flex: 1, padding: "20px", backgroundColor: "#1e293b", borderRadius: "8px", border: pendingClearance > 0 ? "1px solid #f59e0b" : "1px solid #334155" }}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>Pending Administrative Review Gate</div>
          <div style={{ fontSize: "28px", fontWeight: "bold", color: pendingClearance > 0 ? "#f59e0b" : "#10b981", marginTop: "4px" }}>{pendingClearance} <span style={{ fontSize: "14px", fontWeight: "normal", color: "#64748b" }}>Requires Inspection</span></div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
        <section style={{ backgroundColor: "#1e293b", padding: "24px", borderRadius: "12px", border: "1px solid #334155" }}>
          <h2 style={{ margin: "0 0 16px 0", fontSize: "18px", color: "#38bdf8" }}>👤 Demographic User Accounts Registry Ledger</h2>
                  <section style={{ backgroundColor: "#1e293b", padding: "24px", borderRadius: "12px", border: "1px solid #334155" }}>
          <h2 style={{ margin: "0 0 6px 0", fontSize: "18px", color: "#34d399" }}>🧮 Admin VoIP Tariff & Margin Calculation Engine (Private)</h2>
          <p style={{ margin: "0 0 16px 0", fontSize: "12px", color: "#94a3b8" }}>
            Calibrate Twilio wholesale per-minute costs against retail per-second customer rates to lower decimal units dynamically.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/admin/tariffs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  countryPrefix: editPrefix,
                  destinationName: editDestName,
                  wholesaleCostMinSEK: editWholesaleMin,
                  retailRatePerSecSEK: editRetailSec,
                  decimalPlaces: decimalPrecision
                })
              });
              const data = await res.json();
              alert(data.message || data.error);
              if (data.success) window.location.reload();
            }}
            style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px", marginBottom: "18px" }}
          >
            <input type="text" placeholder="Prefix (+256)" value={editPrefix} onChange={(e) => setEditPrefix(e.target.value)} required style={{ padding: "10px", backgroundColor: "#0f172a", color: "#fff", border: "1px solid #475569", borderRadius: "6px" }} />
            <input type="text" placeholder="Corridor Name" value={editDestName} onChange={(e) => setEditDestName(e.target.value)} required style={{ padding: "10px", backgroundColor: "#0f172a", color: "#fff", border: "1px solid #475569", borderRadius: "6px" }} />
            <input type="number" step="0.0001" placeholder="Twilio Wholesale (SEK/min)" value={editWholesaleMin} onChange={(e) => setEditWholesaleMin(e.target.value)} required style={{ padding: "10px", backgroundColor: "#0f172a", color: "#fff", border: "1px solid #475569", borderRadius: "6px" }} />
            <input type="number" step="0.000001" placeholder="Retail Rate (SEK/sec)" value={editRetailSec} onChange={(e) => setEditRetailSec(e.target.value)} required style={{ padding: "10px", backgroundColor: "#0f172a", color: "#fff", border: "1px solid #38bdf8", borderRadius: "6px" }} />
            <select value={decimalPrecision} onChange={(e) => setDecimalPrecision(e.target.value)} style={{ padding: "10px", backgroundColor: "#0f172a", color: "#fff", border: "1px solid #475569", borderRadius: "6px" }}>
              <option value="2">2 Decimals (0.01)</option>
              <option value="3">3 Decimals (0.001)</option>
              <option value="4">4 Decimals (0.0001)</option>
              <option value="5">5 Decimals (0.00001)</option>
              <option value="6">6 Decimals (0.000001)</option>
            </select>
            <button type="submit" style={{ padding: "10px", backgroundColor: "#10b981", color: "#022c22", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              ⚡ Recalculate & Publish
            </button>
          </form>

          {/* LIVE WHOLESALE VS RETAIL MARGIN PREVIEW */}
          <div style={{ padding: "12px", backgroundColor: "#0f172a", borderRadius: "8px", border: "1px dashed #34d399", fontSize: "12px", marginBottom: "16px", fontFamily: "monospace" }}>
            📊 <strong>Margin Simulator:</strong> Wholesale Cost = <strong>{parseFloat(editWholesaleMin || "0").toFixed(4)} SEK/min</strong> | Retail Yield = <strong>{(parseFloat(editRetailSec || "0") * 60).toFixed(4)} SEK/min</strong> ({parseFloat(editRetailSec || "0").toFixed(Number(decimalPrecision))} SEK/sec) | Net Spread ={" "}
            <span style={{ color: (parseFloat(editRetailSec || "0") * 60) - parseFloat(editWholesaleMin || "0") >= 0 ? "#34d399" : "#f87171" }}>
              {((parseFloat(editRetailSec || "0") * 60) - parseFloat(editWholesaleMin || "0")).toFixed(4)} SEK/min
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #334155", color: "#94a3b8" }}>
                  <th style={{ padding: "8px" }}>Prefix</th>
                  <th style={{ padding: "8px" }}>Destination</th>
                  <th style={{ padding: "8px" }}>Twilio Wholesale / Min</th>
                  <th style={{ padding: "8px" }}>Published Retail / Sec</th>
                  <th style={{ padding: "8px" }}>Retail Equivalent / Min</th>
                </tr>
              </thead>
              <tbody>
                {tariffs.map((t: any) => (
                  <tr
                    key={t.tariff_id}
                    onClick={() => {
                      setEditPrefix(t.country_prefix);
                      setEditDestName(t.destination_name);
                      setEditWholesaleMin(t.wholesale_cost_sek_min);
                      setEditRetailSec(parseFloat(t.retail_rate_sek_sec).toFixed(4));
                    }}
                    style={{ borderBottom: "1px solid #1e293b", cursor: "pointer" }}
                  >
                    <td style={{ padding: "8px", fontFamily: "monospace", color: "#38bdf8" }}>{t.country_prefix}</td>
                    <td style={{ padding: "8px" }}>{t.destination_name}</td>
                    <td style={{ padding: "8px", color: "#f59e0b" }}>{parseFloat(t.wholesale_cost_sek_min).toFixed(4)} SEK</td>
                    <td style={{ padding: "8px", color: "#34d399", fontWeight: "bold" }}>{parseFloat(t.retail_rate_sek_sec).toFixed(5)} SEK/s</td>
                    <td style={{ padding: "8px", color: "#cbd5e1" }}>{parseFloat(t.retail_rate_sek_min).toFixed(4)} SEK</td>
                  </tr>
                ))}
              </tbody>
            </table>      
          </div>
        </section>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #334155", color: "#94a3b8" }}>
                  <th style={{ padding: "10px" }}>Full Name</th>
                  <th style={{ padding: "10px" }}>Email Box String</th>
                  <th style={{ padding: "10px" }}>Savings</th>
                  <th style={{ padding: "10px" }}>Account State</th>
                  <th style={{ padding: "10px", textAlign: "right" }}>Governance Action Override Controls</th>
                </tr>
              </thead>
              <tbody>
                {members.map((user: any) => (
                  <tr key={user.member_id} style={{ borderBottom: "1px solid #334155", backgroundColor: user.account_status.includes("PENDING") ? "#291b00" : "transparent" }}>
                    <td style={{ padding: "12px", fontWeight: "bold" }}>{user.full_name}</td>
                    <td style={{ padding: "12px", color: "#cbd5e1" }}>{user.email}</td>
                    <td style={{ padding: "12px", color: "#10b981", fontWeight: "bold" }}>{parseFloat(user.savings_balance_sek).toFixed(2)} SEK</td>
                    <td style={{ padding: "12px" }}>
                      <span style={{ padding: "4px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold", backgroundColor: user.account_status === "ACTIVE" ? "#064e3b" : user.account_status.includes("PENDING") ? "#78350f" : "#7f1d1d", color: user.account_status === "ACTIVE" ? "#34d399" : user.account_status.includes("PENDING") ? "#fcd34d" : "#fca5a5" }}>
                        {user.account_status}
                      </span>
                    </td>
                    <td style={{ padding: "12px", textAlign: "right" }}>
                      {user.account_status !== "ACTIVE" && (
                        <button onClick={async () => {
                          const confirmAction = confirm(`Execute governance status switch to ACTIVE for ${user.full_name}?`);
                          if(!confirmAction) return;
                          const res = await fetch("/api/admin/moderation", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ targetEmail: user.email, newStatus: "ACTIVE", targetName: user.full_name })
                          });
                          const data = await res.json();
                          alert(data.message || data.error);
                          window.location.reload();
                        }} style={{ padding: "6px 12px", backgroundColor: "#16a34a", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "11px", fontWeight: "bold", cursor: "pointer", marginRight: "6px" }}>🔓 Approve & Trigger Email</button>
                      )}
                      {user.account_status !== "BLOCKED" && user.email !== "engitkasambula026@gmail.com" && (
                        <button onClick={async () => {
                          const confirmAction = confirm(`Execute governance status switch to BLOCKED for ${user.full_name}?`);
                          if(!confirmAction) return;
                          const res = await fetch("/api/admin/moderation", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ targetEmail: user.email, newStatus: "BLOCKED", targetName: user.full_name })
                          });
                          const data = await res.json();
                          alert(data.message || data.error);
                          window.location.reload();
                        }} style={{ padding: "6px 12px", backgroundColor: "#dc2626", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>🛑 Block</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section style={{ backgroundColor: "#1e293b", padding: "24px", borderRadius: "12px", border: "1px solid #334155" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <div>
              <h2 style={{ margin: "0", fontSize: "18px", color: "#fbbf24" }}>🔒 Real-Time System Access Logs & Login Inspection</h2>
              <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#94a3b8" }}>Auditing active connection sessions, device footprints, and origin IP maps across the corridor.</p>
            </div>
            <button onClick={() => window.location.reload()} style={{ padding: "6px 12px", backgroundColor: "#334155", color: "#ffffff", border: "1px solid #475569", borderRadius: "6px", fontSize: "11px", cursor: "pointer", fontWeight: "bold" }}>🔄 Refresh Telemetry</button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #334155", color: "#94a3b8" }}>
                  <th style={{ padding: "10px" }}>Connection Timestamp</th>
                  <th style={{ padding: "10px" }}>User Email Account</th>
                  <th style={{ padding: "10px" }}>Auth Event Type</th>
                  <th style={{ padding: "10px" }}>Network IP Location</th>
                  <th style={{ padding: "10px" }}>Device Platform</th>
                  <th style={{ padding: "10px", textAlign: "right" }}>Status Signature</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: "20px", color: "#64748b", textAlign: "center" }}>No active user logs detected inside this environment tracking window yet.</td>
                  </tr>
                ) : (
                  logs.map((log: any) => (
                    <tr key={log.log_id} style={{ borderBottom: "1px solid #334155", backgroundColor: log.event_type.includes("FAILED") ? "#451a03" : "transparent" }}>
                      <td style={{ padding: "12px", color: "#94a3b8", fontFamily: "monospace" }}>{new Date(log.timestamp).toLocaleString()}</td>
                      <td style={{ padding: "12px", fontWeight: "bold", color: "#ffffff" }}>{log.user_email}</td>
                      <td style={{ padding: "12px" }}>
                        <span style={{ fontFamily: "monospace", color: log.event_type.includes("SUCCESS") ? "#34d399" : log.event_type.includes("FAILED") ? "#f87171" : "#a855f7" }}>
                          {log.event_type}
                        </span>
                      </td>
                      <td style={{ padding: "12px", color: "#38bdf8", fontFamily: "monospace" }}>{log.ip_address || "0.0.0.0"}</td>
                      <td style={{ padding: "12px", color: "#cbd5e1" }}>
                        <span style={{ fontSize: "11px", backgroundColor: "#0f172a", padding: "4px 8px", borderRadius: "4px", border: "1px solid #1e293b" }}>
                          💻 {log.device_type || "Desktop"} ({log.platform_browser || "Chrome"})
                        </span>
                      </td>
                      <td style={{ padding: "12px", textAlign: "right" }}>
                        <span style={{ color: log.event_type.includes("SUCCESS") ? "#10b981" : "#f59e0b", fontWeight: "bold" }}>
                          {log.event_type.includes("SUCCESS") ? "✓ Secure Session" : "⚠️ Audit Review"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
