"use client";

import React, { useEffect, useState } from "react";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout
} from "@stripe/react-stripe-js";

const PUBLISHABLE_KEY = (
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ""
).trim();

export function KikaEmbeddedStripe({
  clientSecret,
  onClose,
  onComplete
}: {
  clientSecret: string;
  onClose?: () => void;
  onComplete?: () => void;
}) {
  const [stripeInstance, setStripeInstance] = useState<Stripe | null>(null);
  const [loadError, setLoadError] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!PUBLISHABLE_KEY) {
      setLoadError(
        "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is empty in this build."
      );
      return;
    }
    loadStripe(PUBLISHABLE_KEY)
      .then((instance) => {
        if (!active) return;
        if (!instance) {
          setLoadError("Stripe.js returned null. Check pk_live_ key value.");
        } else {
          setStripeInstance(instance);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setLoadError(err?.message || "Failed to load Stripe.js.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      style={{
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        marginTop: "12px",
        marginBottom: "14px",
        padding: "12px",
        borderRadius: "14px",
        background: "#ffffff",
        border: "1px solid #334155",
        minHeight: "440px",
        maxHeight: "80vh",
        overflowY: "auto",
        overflowX: "hidden"
      }}
    >
      {onClose && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
            paddingBottom: "8px",
            borderBottom: "1px solid #e2e8f0"
          }}
        >
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a" }}>
            Secure Stripe Checkout
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "4px 10px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              fontSize: "11.5px",
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            Close
          </button>
        </div>
      )}

      {loadError ? (
        <div style={{ padding: "12px", fontSize: "12px", color: "#b91c1c" }}>
          {loadError}
        </div>
      ) : !stripeInstance ? (
        <div style={{ padding: "12px", fontSize: "12px", color: "#475569" }}>
          Loading Stripe payment form...
        </div>
      ) : (
        <div style={{ width: "100%", minWidth: 0 }}>
          <EmbeddedCheckoutProvider
            stripe={stripeInstance}
            options={{ clientSecret, onComplete }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}
    </div>
  );
}
