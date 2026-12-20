export interface MobileWalletPayoutInput {
  payoutRef: string;
  currency: string;
  providerName: string;
  recipientPhone: string;
  amountLocal: number;
}

export async function executeMobileWalletPayout(input: MobileWalletPayoutInput) {
  const apiUrl = (process.env.MOMO_API_URL || "").trim().replace(/\/$/, "");
  const apiKey = (process.env.MOMO_API_KEY || "").trim();

  if (!apiUrl || !apiKey) {
    return {
      status: "PENDING_MOMO_SETTLEMENT" as const,
      providerTxId: null
    };
  }

  const res = await fetch(`${apiUrl}/payouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.payoutRef
    },
    body: JSON.stringify({
      reference: input.payoutRef,
      currency: input.currency.toUpperCase(),
      operator: input.providerName,
      msisdn: input.recipientPhone.replace(/\s+/g, ""),
      amount: input.amountLocal
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Mobile wallet payout failed (${res.status})`);
  }

  return {
    status: "SETTLED_MOMO" as const,
    providerTxId: String(data?.id || data?.transaction_id || input.payoutRef)
  };
}
