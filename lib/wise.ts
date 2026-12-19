const WISE_API = (process.env.WISE_API_BASE_URL || "https://wise.com")
  .trim()
  .replace(/\/$/, "");

async function wiseRequest(path: string, options: RequestInit = {}) {
  const token = (process.env.WISE_API_TOKEN || "").trim();
  if (!token) throw new Error("WISE_API_TOKEN is not configured.");

  const res = await fetch(`${WISE_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.errors?.[0]?.message ||
      data?.message ||
      data?.error_description ||
      `Wise API Error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function getWiseBusinessProfileId(): Promise<number> {
  const profiles = await wiseRequest("/v2/profiles");
  const biz = profiles.find((p: any) => p.type === "BUSINESS") || profiles[0];
  if (!biz?.id) throw new Error("No Wise Business profile found.");
  return Number(biz.id);
}

export async function createWiseRecipient(params: {
  beneficiaryName: string;
  corridor: string;
  currency: string;
  railType: string;
  providerName: string;
  accountIdentifier: string;
}): Promise<number> {
  const profileId = await getWiseBusinessProfileId();
  const cleanName = params.beneficiaryName.trim();
  const cleanAccount = params.accountIdentifier.replace(/\s+/g, "");
  const digitsOnly = cleanAccount.replace(/\D/g, "");
  const targetCurrency = params.currency.toUpperCase();

  if (params.corridor === "SE_EU_IBAN") {
    const created = await wiseRequest("/v1/accounts", {
      method: "POST",
      body: JSON.stringify({
        profile: profileId,
        accountHolderName: cleanName,
        currency: targetCurrency,
        ownedByCustomer: false,
        type: "iban",
        details: {
          legalType: "PRIVATE",
          iban: cleanAccount.toUpperCase()
        }
      })
    });
    if (!created?.id) throw new Error("Wise did not return a recipient ID.");
    return Number(created.id);
  }

  const reqs = await wiseRequest(
    `/v1/account-requirements?source=SEK&target=${encodeURIComponent(targetCurrency)}&sourceAmount=250`
  );
  const spec = Array.isArray(reqs) ? reqs[0] : null;
  if (!spec?.type) {
    throw new Error(`Wise returned no bank schema for ${targetCurrency}.`);
  }

  const details: Record<string, any> = {
    legalType: "PRIVATE",
    accountNumber: digitsOnly
  };

  const bankQuery = params.providerName.toLowerCase().replace(/bank|uganda|kenya|nigeria/g, "").trim();

  for (const field of spec.fields || []) {
    for (const group of field.group || []) {
      const key = String(group.key || "");
      const opts = Array.isArray(group.valuesAllowed)
        ? group.valuesAllowed.filter((v: any) => String(v.key || "").trim() !== "")
        : [];

      if (key === "bankCode" && opts.length > 0) {
        const match = opts.find((v: any) =>
          `${v.key} ${v.name}`.toLowerCase().includes(bankQuery)
        );
        if (!match) {
          throw new Error(
            `${params.providerName} is not in Wise's ${targetCurrency} bank list. Available: ${opts
              .slice(0, 8)
              .map((v: any) => v.name)
              .join(", ")}`
          );
        }
        details.bankCode = String(match.key);
      }
    }
  }

  if (targetCurrency === "UGX") {
    details.address = {
      country: "UG",
      city: "Kampala",
      firstLine: "Kampala Road 1",
      postCode: "00256"
    };
  }

  const created = await wiseRequest("/v1/accounts", {
    method: "POST",
    body: JSON.stringify({
      profile: profileId,
      accountHolderName: cleanName,
      currency: targetCurrency,
      ownedByCustomer: false,
      type: spec.type,
      details
    })
  });

  if (!created?.id) throw new Error("Wise did not return a recipient ID.");
  return Number(created.id);
}

export async function executeWisePayout(params: {
  wiseRecipientId: number;
  targetCurrency: string;
  sourceAmountSEK: number;
  payoutRef: string;
}) {
  const profileId = await getWiseBusinessProfileId();

  const quote = await wiseRequest(`/v3/profiles/${profileId}/quotes`, {
    method: "POST",
    body: JSON.stringify({
      sourceCurrency: "SEK",
      targetCurrency: params.targetCurrency.toUpperCase(),
      sourceAmount: params.sourceAmountSEK,
      targetAmount: null,
      payOut: "BANK_TRANSFER"
    })
  });

  const transfer = await wiseRequest("/v1/transfers", {
    method: "POST",
    body: JSON.stringify({
      targetAccount: params.wiseRecipientId,
      quoteUuid: quote.id,
      customerTransactionId: crypto.randomUUID(),
      details: {
        reference: params.payoutRef.slice(0, 18)
      }
    })
  });

  const payment = await wiseRequest(
    `/v3/profiles/${profileId}/transfers/${transfer.id}/payments`,
    {
      method: "POST",
      body: JSON.stringify({ type: "BALANCE" })
    }
  );

  return {
    wiseTransferId: Number(transfer.id),
    quoteId: quote.id,
    fxRate: quote.rate,
    paymentStatus: payment?.status || "COMPLETED"
  };
}
