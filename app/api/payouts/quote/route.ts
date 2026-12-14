import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const WISE_API = (process.env.WISE_API_BASE_URL || "https://api.wise.com").replace(/\/$/, "");

const FALLBACK_RATES: Record<string, number> = {
  UGX: 3700,
  KES: 129,
  NGN: 1550,
  SEK: 10.6,
  EUR: 0.92
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const corridor = String(body.corridor || "UG_MOMO_BANK");
    const targetCurrency = String(body.targetCurrency || "UGX").toUpperCase();
    const principalUSD = Number(body.amountUSD || 0);

    if (!Number.isFinite(principalUSD) || principalUSD < 1) {
      return NextResponse.json(
        { success: false, error: "Enter at least $1.00 USD." },
        { status: 400 }
      );
    }

    const kikaFeeUSD =
      corridor === "SE_EU_IBAN" ? 0 : Number((principalUSD * 0.015).toFixed(2));
    const totalSenderDebitUSD = Number((principalUSD + kikaFeeUSD).toFixed(2));

    let fxRate = FALLBACK_RATES[targetCurrency] || 1;
    let providerFeeUSD = 0;
    let recipientAmount = Number((principalUSD * fxRate).toFixed(targetCurrency === "UGX" ? 0 : 2));
    let quoteSource: "WISE_LIVE" | "ESTIMATE" = "ESTIMATE";

    const token = (process.env.WISE_API_TOKEN || "").trim();
    if (token) {
      try {
        const profilesRes = await fetch(`${WISE_API}/v2/profiles`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const profiles = await profilesRes.json();
        const biz = Array.isArray(profiles)
          ? profiles.find((p: any) => p.type === "BUSINESS") || profiles[0]
          : null;

        if (biz?.id) {
          const qRes = await fetch(`${WISE_API}/v3/profiles/${biz.id}/quotes`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              sourceCurrency: "USD",
              targetCurrency,
              sourceAmount: principalUSD,
              targetAmount: null,
              payOut: "BANK_TRANSFER"
            })
          });

          if (qRes.ok) {
            const qData = await qRes.json();
            const opt =
              qData?.paymentOptions?.find((o: any) => o.payIn === "BALANCE") ||
              qData?.paymentOptions?.[0];
            if (qData?.rate) fxRate = Number(qData.rate);
            if (opt?.fee?.total != null) providerFeeUSD = Number(opt.fee.total);
            if (opt?.targetAmount != null) {
              recipientAmount = Number(opt.targetAmount);
              quoteSource = "WISE_LIVE";
            }
          }
        }
      } catch {
        // Keep fallback estimate when Wise quote API is unreachable
      }
    }

    return NextResponse.json({
      success: true,
      quoteSource,
      sourceCurrency: "USD",
      targetCurrency,
      principalUSD,
      kikaFeeUSD,
      providerFeeUSD,
      totalSenderDebitUSD,
      fxRate,
      recipientAmount
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Quote calculation failed." },
      { status: 500 }
    );
  }
}
