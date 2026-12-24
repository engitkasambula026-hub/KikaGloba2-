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
  onClose
}: {
  clientSecret: string;
  onClose?: () => void;
}) {
  return (
    <div
      style={{
        marginTop: "14px",
        padding: "12px",
        borderRadius: "14px",
        background: "#ffffff",
        border: "1px solid #334155"
      }}
    >
      {onClose && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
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
            Edit Details
          </button>
        </div>
      )}
      <EmbeddedCheckoutProvider
        stripe={stripePromise}
        options={{ clientSecret }}
      >
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
