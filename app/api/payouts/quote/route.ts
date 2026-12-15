import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const WISE_API = "https://api.wise.com";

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
      return NextResponse.json({ success: false, error: "Enter at least $1.00 USD." }, { status: 400 });
    }

    const kikaFeeUSD = corridor === "SE_EU_IBAN" ? 0 : Number((principalUSD * 0.015).toFixed(2));
    const totalSenderDebitUSD = Number((principalUSD + kikaFeeUSD).toFixed(2));

    let fxRate = FALLBACK_RATES[targetCurrency] || 1;
    let providerFeeUSD = 0;
    let recipientAmount = Number((principalUSD * fxRate).toFixed(targetCurrency === "UGX" ? 0 : 2));
    let quoteSource: "WISE_LIVE" | "ESTIMATE" = "ESTIMATE";

    const token = (process.env.WISE_API_TOKEN || "").trim();
    if (token) {
      try {
        const rateRes = await fetch(
          `${WISE_API}/v1/rates?source=USD&target=${encodeURIComponent(targetCurrency)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store"
          }
        );
        if (rateRes.ok) {
          const rateArr = await rateRes.json();
          if (Array.isArray(rateArr) && rateArr[0]?.rate) {
            fxRate = Number(rateArr[0].rate);
            recipientAmount = Number((principalUSD * fxRate).toFixed(targetCurrency === "UGX" ? 0 : 2));
            quoteSource = "WISE_LIVE";
          }
        }
      } catch {}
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
    return NextResponse.json({ success: false, error: err.message || "Quote failed." }, { status: 500 });
  }
}
