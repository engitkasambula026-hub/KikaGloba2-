"use client";

import React from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ""
);

export function KikaEmbeddedStripe({
  clientSecret,
  onClose,
  onComplete
}: {
  clientSecret: string;
  onClose?: () => void;
  onComplete?: () => void;
}) {
  return (
    <div
      style={{
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        marginTop: "12px",
        marginBottom: "14px",
        padding: "10px",
        borderRadius: "14px",
        background: "#ffffff",
        border: "1px solid #334155",
        maxHeight: "75vh",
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
            marginBottom: "8px",
            paddingBottom: "6px",
            borderBottom: "1px solid #e2e8f0"
          }}
        >
          <span
            style={{
              fontSize: "11.5px",
              fontWeight: 700,
              color: "#334155"
            }}
          >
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
      <div style={{ width: "100%", minWidth: 0 }}>
        <EmbeddedCheckoutProvider
          stripe={stripePromise}
          options={{
            clientSecret,
            onComplete
          }}
        >
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    </div>
  );
}
