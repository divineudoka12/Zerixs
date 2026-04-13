import {
  analyzeWithGemini,
  priceAgentPrompt,
  priceAnalysisSchema,
} from "../utils/aiClient.js";
import { fallbackPriceAnalysis } from "../utils/localAnalysis.js";
import { logAction, logPayment } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { AgentResult, PriceAnalysis, X402Envelope } from "../types.js";

const PRICE_USDC = "0.01";

function fallbackQuote(symbol: string) {
  return {
    symbol,
    price: 64520,
    change_24h_percent: 2.3,
    volume_24h: 38400000000,
    source: "fallback-snapshot",
  };
}

export async function priceAgent(input: {
  symbol: string;
  baseUrl: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
}): Promise<AgentResult<PriceAnalysis>> {
  const marketSymbol = input.symbol.toUpperCase();
  const endpoint = `${input.baseUrl}/market/quote/${encodeURIComponent(marketSymbol)}`;

  logAction({
    agent: "Price Agent",
    type: "fetch",
    summary: `Calling paid market data service for ${marketSymbol}-USD quote and paying ${PRICE_USDC} USDC`,
  });

  const response = await input.payingFetch(endpoint);
  let rawData: Record<string, unknown>;
  let fallbackReason: string | undefined;
  let fallbackUsed = false;

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    fallbackReason = `quote endpoint failed with ${response.status} ${response.statusText}${body ? ` | ${body.slice(0, 240)}` : ""}`;
    fallbackUsed = true;
    rawData = fallbackQuote(marketSymbol) as Record<string, unknown>;

    logAction({
      agent: "Price Agent",
      type: "analyze",
      summary: "Live quote source failed, using fallback snapshot",
      data: { status: response.status, body: body.slice(0, 240) },
    });
  } else {
    const payload = (await response.json()) as X402Envelope<Record<string, unknown>>;
    rawData = payload.data;

    logPayment({
      agent: "Price Agent",
      endpoint,
      amount: payload.price_usd ?? PRICE_USDC,
      txRef: extractPaymentReference(response),
    });
  }

  const analysis = await analyzeWithGemini<PriceAnalysis>({
    systemPrompt: priceAgentPrompt,
    userContent: `Symbol: ${marketSymbol}-USD\nAnalyze this quote data:\n${JSON.stringify(rawData, null, 2)}`,
    schema: priceAnalysisSchema,
    fallback: () => fallbackPriceAnalysis(rawData),
  });

  logAction({
    agent: "Price Agent",
    type: "analyze",
    summary: `Groq: ${analysis.trend} trend, ${analysis.momentum} momentum`,
    data: analysis,
  });

  return {
    network: "testnet",
    paid: !fallbackUsed,
    price_usd: fallbackUsed ? "0.0000" : PRICE_USDC,
    data: analysis,
    rawData,
    meta: {
      fallbackUsed,
      fallbackReason,
      source: fallbackUsed ? "fallback-snapshot" : "market-data-service",
    },
  };
}
