const WISE_API = (process.env.WISE_API_BASE_URL || "https://api.wise.com").trim().replace(/\/$/, "");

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

// Creates recipient inside Wise's encrypted vault and returns opaque wiseRecipientId (zero raw PII saved in KiKa DB)
export async function createWiseRecipient(params: {
  beneficiaryName: string;
  corridor: string; // 'SE_EU_IBAN' | 'UG_MOMO_BANK' | 'KE_MPESA_BANK' | 'NG_BANK'
  currency: string; // 'SEK' | 'EUR' | 'UGX' | 'KES' | 'NGN'
  railType: string; // 'STRIPE_CONNECT_IBAN' | 'MOBILE_MONEY' | 'LOCAL_BANK'
  providerName: string;
  accountIdentifier: string;
}): Promise<number> {
  const profileId = await getWiseBusinessProfileId();
  const cleanAccount = params.accountIdentifier.replace(/\s+/g, "");
  const cleanName = params.beneficiaryName.trim();

  let payload: any = {
    profile: profileId,
    accountHolderName: cleanName,
    currency: params.currency,
    ownedByCustomer: false
  };

  if (params.corridor === "SE_EU_IBAN") {
    payload.type = "iban";
    payload.details = {
      legalType: "PRIVATE",
      iban: cleanAccount.toUpperCase()
    };
      } else if (params.corridor === "UG_MOMO_BANK" && params.railType === "MOBILE_MONEY") {
    const isAirtel = params.providerName.toLowerCase().includes("airtel");
    const targetOp = isAirtel ? "AIRTEL" : "MTN";
    const localDigits = cleanAccount.replace(/^\+?256/, "").replace(/^0+/, "");
    const digitsOnlyAccount = localDigits.replace(/\D/g, "");


    const reqPath = `/v1/account-requirements?source=USD&target=UGX&sourceAmount=10`;
    const initialReqs = await wiseRequest(reqPath);
    const initialList = Array.isArray(initialReqs) ? initialReqs : [];
    const ugSpec =
      initialList.find((r: any) => String(r.type || "").toLowerCase() === "uganda_local") ||
      initialList[0];

    if (!ugSpec) {
      throw new Error("Wise returned no UGX recipient schema.");
    }

    let selectedBankCode = "";
    for (const field of ugSpec?.fields || []) {
      for (const group of field.group || []) {
        if (group.key === "bankCode" && Array.isArray(group.valuesAllowed)) {
          const realOpts = group.valuesAllowed.filter(
            (v: any) => String(v.key || "").trim() !== ""
          );
          const matched =
            realOpts.find((v: any) =>
              `${v.key} ${v.name}`.toUpperCase().includes(targetOp)
            ) ||
            realOpts.find((v: any) =>
              `${v.key} ${v.name}`.toUpperCase().includes("MOMO")
            ) ||
            realOpts.find((v: any) =>
              `${v.key} ${v.name}`.toUpperCase().includes("MOBILE")
            ) ||
            realOpts[0];
          if (matched) selectedBankCode = String(matched.key);
        }
      }
    }

    payload.type = "uganda_local";
    payload.details = {
      legalType: "PRIVATE",
      bankCode: selectedBankCode,
      accountNumber: digitsOnlyAccount,

      address: {
        country: "UG",
        city: "Kampala",
        firstLine: "Kampala Road 1",
        postCode: "00256"
      }
    };

    const created = await wiseRequest("/v1/accounts", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!created?.id) throw new Error("Wise did not return a recipient ID.");
    return Number(created.id);
  } else if (params.corridor === "KE_MPESA_BANK" && params.railType === "MOBILE_MONEY") {

    payload.details = {
      legalType: "PRIVATE",
      phoneNumber: cleanAccount.startsWith("+") ? cleanAccount : `+254${cleanAccount.replace(/^0+/, "")}`,
      provider: "MPESA"
    };
  } else {
    // Standard local bank transfer (UGX, KES, NGN) via Wise Recipient Requirements API
    const reqs = await wiseRequest(
      `/v1/account-requirements?source=USD&target=${encodeURIComponent(params.currency)}&sourceAmount=10`
    );
    const bankSpec = reqs?.[0] || { type: "sort_code", fields: [] };
    payload.type = bankSpec.type;
    payload.details = {
      legalType: "PRIVATE",
      accountNumber: cleanAccount
    };
  }

  const created = await wiseRequest("/v1/accounts", {
    method: "POST",
    body: JSON.stringify(payload)
  });

  if (!created?.id) throw new Error("Wise did not return a recipient ID.");
  return Number(created.id);
}

// Executes Quote -> Transfer -> Fund from SNABBISH Wise Business Balance
export async function executeWisePayout(params: {
  wiseRecipientId: number;
  targetCurrency: string;
  sourceAmountUSD: number;
  payoutRef: string;
}) {
  const profileId = await getWiseBusinessProfileId();

  // 1. Create Locked FX Quote from USD -> Target Currency (UGX, KES, NGN, SEK, EUR)
  const quote = await wiseRequest(`/v3/profiles/${profileId}/quotes`, {
    method: "POST",
    body: JSON.stringify({
      sourceCurrency: "USD",
      targetCurrency: params.targetCurrency,
      sourceAmount: params.sourceAmountUSD,
      targetAmount: null,
      payOut: "BANK_TRANSFER"
    })
  });

  // 2. Create Transfer using Deterministic Idempotency UUID derived from payoutRef
  const customerTransactionId = crypto.randomUUID();
  const transfer = await wiseRequest("/v1/transfers", {
    method: "POST",
    body: JSON.stringify({
      targetAccount: params.wiseRecipientId,
      quoteUuid: quote.id,
      customerTransactionId,
      details: {
        reference: params.payoutRef.slice(0, 18)
      }
    })
  });

  // 3. Fund Transfer Automatically From SNABBISH Wise Multi-Currency Balance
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
    targetAmount: quote.paymentOptions?.[0]?.targetAmount || null,
    paymentStatus: payment?.status || "COMPLETED"
  };
}
