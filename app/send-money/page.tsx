"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KikaEmbeddedStripe } from "../components/KikaEmbeddedStripe";

const SEND_CORRIDORS = [
  {
    id: "UG_MOMO_BANK",
    label: "Uganda (UGX)",
    currency: "UGX",
    wallets: ["MTN MoMo Uganda", "Airtel Money Uganda"],
    banks: ["Stanbic Bank Uganda", "Centenary Bank Uganda", "Equity Bank Uganda"]
  },
  {
    id: "KE_MPESA_BANK",
    label: "Kenya (KES)",
    currency: "KES",
    wallets: ["M-Pesa Kenya"],
    banks: ["KCB Bank Kenya", "Equity Bank Kenya"]
  },
  {
    id: "NG_BANK",
    label: "Nigeria (NGN)",
    currency: "NGN",
    wallets: [],
    banks: ["GTBank Nigeria", "Access Bank Nigeria", "Zenith Bank Nigeria", "UBA Nigeria"]
  },
  {
    id: "SE_EU_IBAN",
    label: "Sweden (SEK IBAN)",
    currency: "SEK",
    wallets: [],
    banks: ["Swedbank / SE IBAN", "SEB / Handelsbanken / Nordea IBAN"]
  },
  {
    id: "SE_EU_IBAN_EUR",
    label: "Eurozone (EUR SEPA IBAN)",
    currency: "EUR",
    wallets: [],
    banks: ["EU SEPA IBAN Bank"]
  }
];
const DEFAULT_FX_RATES: Record<string, number> = {
  UGX: 3700,
  KES: 129,
  NGN: 1550,
  SEK: 10.6,
  EUR: 0.92
};

export default function KikaSendMoneyPage() {
  const router = useRouter();

  // Rows 1–3: Sender details
  const [senderFullName, setSenderFullName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
    const [senderStreet, setSenderStreet] = useState("");
  const [senderPostCodeCountry, setSenderPostCodeCountry] = useState("");
  const senderAddress = `${senderStreet.trim()}, ${senderPostCodeCountry.trim()}`.replace(/^,\s*|,\s*$/g, "");

  // Row 4: Sending amount (+ transaction fee)
  const [amountUSD, setAmountUSD] = useState("10.00");

  // Row 5–6: Receiving country, currency, and payment model (Bank / Wallet)
  const [selectedOptionId, setSelectedOptionId] = useState("UG_MOMO_BANK");
  const [paymentModel, setPaymentModel] = useState<"MOBILE_MONEY" | "LOCAL_BANK">("MOBILE_MONEY");
  const [providerName, setProviderName] = useState("MTN MoMo Uganda");

  // Rows 7–8: Recipient name and wallet/account number
  const [recipientName, setRecipientName] = useState("");
  const [accountIdentifier, setAccountIdentifier] = useState("");

  const [quote, setQuote] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const activeOption =
    SEND_CORRIDORS.find((c) => c.id === selectedOptionId) || SEND_CORRIDORS[0];
  const backendCorridor =
    activeOption.id === "SE_EU_IBAN_EUR" ? "SE_EU_IBAN" : activeOption.id;
  const effectiveRailType =
    backendCorridor === "SE_EU_IBAN" ? "STRIPE_CONNECT_IBAN" : paymentModel;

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
      router.replace("/login?redirect=/send-money");
      return;
    }

    setSenderEmail(storedEmail || "engitkasambula026@gmail.com");

    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "success") {
      setStatusMsg(`Stripe payment received. Ref: ${params.get("ref") || "Confirmed"}`);
    } else if (params.get("checkout") === "cancelled") {
      setStatusMsg("Stripe Checkout cancelled. No card charge was made.");
    }
  }, [router]);

  useEffect(() => {
    const numeric = parseFloat(amountUSD || "0");
    if (!Number.isFinite(numeric) || numeric < 1) {
      setQuote(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/payouts/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            corridor: backendCorridor,
            targetCurrency: activeOption.currency,
            amountUSD: numeric
          })
        });
        const data = await res.json();
        if (data.success) setQuote(data);
      } catch {}
    }, 250);
    return () => clearTimeout(timer);
  }, [amountUSD, backendCorridor, activeOption.currency]);

  function handleCorridorChange(newId: string) {
    setSelectedOptionId(newId);
    const next = SEND_CORRIDORS.find((c) => c.id === newId) || SEND_CORRIDORS[0];
    if (next.wallets.length > 0) {
      setPaymentModel("MOBILE_MONEY");
      setProviderName(next.wallets[0]);
    } else {
      setPaymentModel("LOCAL_BANK");
      setProviderName(next.banks[0] || "");
    }
  }

  async function handleProceedToStripe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/payouts/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderFullName,
          senderEmail,
          senderAddress,
          corridor: backendCorridor,
          currency: activeOption.currency,
          railType: effectiveRailType,
          providerName,
          recipientName,
          accountIdentifier,
          amountUSD,
          fxRate: quote?.fxRate || 1,
          recipientAmount: quote?.recipientAmount || 0
        })
      });
      const data = await res.json();
      setBusy(false);

      if (data.success && data.url) {
        window.location.href = data.url;
        return;
      }
      setStatusMsg(data.error || "Could not launch Stripe Checkout.");
    } catch (err: any) {
      setBusy(false);
      setStatusMsg(err?.message || "Network error launching Stripe Checkout.");
    }
  }

  const numericPrincipal = Number.isFinite(parseFloat(amountUSD))
    ? Math.max(0, parseFloat(amountUSD))
    : 0;
  const feeUSD =
    quote?.kikaFeeUSD != null
      ? Number(quote.kikaFeeUSD)
      : backendCorridor === "SE_EU_IBAN"
      ? 0
      : Number((numericPrincipal * 0.015).toFixed(2));
  const totalPayUSD =
    quote?.totalSenderDebitUSD != null
      ? Number(quote.totalSenderDebitUSD)
      : Number((numericPrincipal + feeUSD).toFixed(2));

  const labelStyle: React.CSSProperties = {
    fontSize: "11.5px",
    color: "#94a3b8",
    fontWeight: 700,
    marginBottom: "4px",
    display: "block"
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "10px",
    background: "#090d16",
    border: "1px solid #334155",
    color: "#f8fafc",
    fontSize: "13px"
  };
const effectiveFxRate =
  quote?.targetCurrency === activeOption.currency && quote?.fxRate
    ? Number(quote.fxRate)
    : DEFAULT_FX_RATES[activeOption.currency] || 1;

const convertedRecipientAmount =
  quote?.targetCurrency === activeOption.currency && quote?.recipientAmount != null
    ? Number(quote.recipientAmount)
    : Number(
        (numericPrincipal * effectiveFxRate).toFixed(
          activeOption.currency === "UGX" ? 0 : 2
        )
      );

  return (

    <div style={{ minHeight: "100vh", background: "#020617", color: "#f8fafc", padding: "20px 14px", display: "flex", justifyContent: "center", alignItems: "flex-start" }}>
      <div style={{ width: "100%", maxWidth: "500px", background: "#0b1528", border: "1px solid #1e293b", borderRadius: "20px", padding: "20px" }}>
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "13px", color: "#38bdf8", fontWeight: 800 }}>
            KIKA SEND MONEY — DIRECT STRIPE CHECKOUT
          </div>
          <div style={{ fontSize: "11px", color: "#94a3b8" }}>
            Card payment processed on Stripe; KiKa transaction fee credited to SNABBISH on completion
          </div>
        </div>

        <form onSubmit={handleProceedToStripe} style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
          {/* Row 1: Sender Details Full Names */}
          <div>
            <label style={labelStyle}>1. Sender Full Names</label>
            <input
              type="text"
              required
              placeholder="Sender Full Names"
              value={senderFullName}
              onChange={(e) => setSenderFullName(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Row 2: Email Address */}
          <div>
            <label style={labelStyle}>2. Email Address</label>
            <input
              type="email"
              required
              placeholder="Email Address"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Row 3: Street, City, Country, Postal Address */}
         <div>
  <label style={labelStyle}>3. Post Address Street &amp; Post Code Country</label>
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
    <input
      type="text"
      required
      placeholder="Post Address Street"
      value={senderStreet}
      onChange={(e) => setSenderStreet(e.target.value)}
      style={inputStyle}
    />
    <input
      type="text"
      required
      placeholder="Post Code Country"
      value={senderPostCodeCountry}
      onChange={(e) => setSenderPostCodeCountry(e.target.value)}
      style={inputStyle}
    />
  </div>
</div>

          {/* Row 4: Total Sending Country Amount Currency (+) Transaction Fee */}
          <div>
            <label style={labelStyle}>4. Sending Amount (USD) + Transaction Fee</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", alignItems: "center" }}>
              <input
                type="number"
                step="0.01"
                min="1.00"
                required
                value={amountUSD}
                onChange={(e) => setAmountUSD(e.target.value)}
                style={{ ...inputStyle, color: "#38bdf8", fontSize: "15px", fontWeight: 800 }}
              />
              <div style={{ ...inputStyle, color: "#fbbf24", fontWeight: 700 }}>
                + ${feeUSD.toFixed(2)} USD fee
              </div>
            </div>
          </div>

          {/* Row 5: Receiving Country & Total Amount Currency */}
          <div>
            <label style={labelStyle}>5. Receiving Country &amp; Total Amount in Recipient Currency</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", alignItems: "center" }}>
              <select
                value={selectedOptionId}
                onChange={(e) => handleCorridorChange(e.target.value)}
                style={inputStyle}
              >
                {SEND_CORRIDORS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
                
            </div>
          </div>
<div style={{ ...inputStyle, color: "#34d399", fontWeight: 800 }}>
  {numericPrincipal > 0
    ? `${convertedRecipientAmount.toLocaleString()} ${activeOption.currency}`
    : `0 ${activeOption.currency}`}
  <div style={{ fontSize: "10.5px", color: "#94a3b8", fontWeight: 600 }}>
    1 USD = {effectiveFxRate.toLocaleString()} {activeOption.currency}
    {quote?.targetCurrency === activeOption.currency && quote?.quoteSource === "WISE_LIVE"
      ? " (Wise Live)"
      : " (Est.)"}
  </div>
</div>

          {/* Row 6: Receiving Payment Model (Bank Drop-down & Wallet Drop-down) */}
          <div>
            <label style={labelStyle}>6. Receiving Payment Model (Bank / Wallet)</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <select
                value={paymentModel === "LOCAL_BANK" ? providerName : ""}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setPaymentModel("LOCAL_BANK");
                  setProviderName(e.target.value);
                }}
                style={inputStyle}
              >
                <option value="">Bank Drop-down...</option>
                {activeOption.banks.map((bank) => (
                  <option key={bank} value={bank}>{bank}</option>
                ))}
              </select>

              <select
                value={paymentModel === "MOBILE_MONEY" ? providerName : ""}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setPaymentModel("MOBILE_MONEY");
                  setProviderName(e.target.value);
                }}
                disabled={activeOption.wallets.length === 0}
                style={inputStyle}
              >
                <option value="">
                  {activeOption.wallets.length > 0 ? "Wallet Drop-down..." : "No Mobile Wallet"}
                </option>
                {activeOption.wallets.map((wallet) => (
                  <option key={wallet} value={wallet}>{wallet}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 7: Recipient Full Names */}
          <div>
            <label style={labelStyle}>7. Recipient Full Names</label>
            <input
              type="text"
              required
              placeholder="Recipient Full Names"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Row 8: Recipient Wallet Mobile Number / Account */}
          <div>
            <label style={labelStyle}>8. Recipient Wallet Mobile Number / Bank Account</label>
            <input
              type="text"
              required
              placeholder={
                paymentModel === "MOBILE_MONEY"
                  ? "e.g. +256770000000"
                  : "Bank Account Number / IBAN"
              }
              value={accountIdentifier}
              onChange={(e) => setAccountIdentifier(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Row 9: Total Amount to Be Paid in Sending Currency + Stripe Redirect Button */}
          <div style={{ background: "#090d16", border: "1px solid #334155", borderRadius: "12px", padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12.5px", color: "#cbd5e1", fontWeight: 700 }}>
              9. Total Amount to Pay (USD)
            </span>
            <strong style={{ fontSize: "16px", color: "#38bdf8" }}>
              ${totalPayUSD.toFixed(2)} USD
            </strong>
          </div>

          <button
            type="submit"
            disabled={busy}
            style={{ width: "100%", padding: "13px", borderRadius: "12px", background: "#635bff", color: "#ffffff", fontWeight: 900, fontSize: "14.5px", border: "none", cursor: "pointer" }}
          >
            {busy ? "Redirecting to Stripe..." : "Continue to Stripe Payment"}
          </button>
        </form>

        {statusMsg && (
          <div style={{ marginTop: "12px", padding: "10px 12px", borderRadius: "10px", background: "#090d16", border: "1px solid #334155", color: "#e2e8f0", fontSize: "12px" }}>
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
}
