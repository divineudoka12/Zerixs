import {
  analyzeWithGemini,
  candlesAgentPrompt,
  candlesAnalysisSchema,
} from "../utils/aiClient.js";
import { fallbackCandlesAnalysis } from "../utils/localAnalysis.js";
import { logAction, logPayment } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { AgentResult, CandlesAnalysis, X402Envelope } from "../types.js";

const PRICE_USDC = "0.01";

function fallbackCandles(symbol: string) {
  const base = symbol === "BTC-USD" ? 64000 : 100;
  return {
    symbol,
    interval: "1h",
    candles: Array.from({ length: 12 }, (_, index) => ({
      close: Number((base + index * 85 - (index % 3) * 30).toFixed(2)),
      high: Number((base + index * 95).toFixed(2)),
      low: Number((base + index * 70 - 40).toFixed(2)),
      open: Number((base + index * 78 - 10).toFixed(2)),
      volume: 1000 + index * 73,
    })),
    source: "fallback-snapshot",
  };
}

export async function candlesAgent(input: {
  symbol: string;
  baseUrl: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
}): Promise<AgentResult<CandlesAnalysis>> {
  const marketSymbol = input.symbol.toUpperCase();

  logAction({
    agent: "Candles Agent",
    type: "fetch",
    summary: `Calling paid market data service for 48h candles and paying ${PRICE_USDC} USDC`,
  });

  const endpoint = `${input.baseUrl}/market/candles/${encodeURIComponent(marketSymbol)}?interval=1h&limit=48`;
  const response = await input.payingFetch(endpoint);
  let rawData: Record<string, unknown>;
  let fallbackReason: string | undefined;
  let fallbackUsed = false;

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    fallbackReason = `candles endpoint failed with ${response.status} ${response.statusText}${body ? ` | ${body.slice(0, 240)}` : ""}`;
    fallbackUsed = true;
    rawData = fallbackCandles(`${marketSymbol}-USD`) as Record<string, unknown>;

    logAction({
      agent: "Candles Agent",
      type: "analyze",
      summary: "Live candles source failed, using fallback snapshot",
      data: { status: response.status, body: body.slice(0, 240) },
    });
  } else {
    const payload = (await response.json()) as X402Envelope<Record<string, unknown>>;
    rawData = payload.data;
    logPayment({
      agent: "Candles Agent",
      endpoint,
      amount: payload.price_usd ?? PRICE_USDC,
      txRef: extractPaymentReference(response),
    });
  }

  const analysis = await analyzeWithGemini<CandlesAnalysis>({
    systemPrompt: candlesAgentPrompt,
    userContent: `Symbol: ${marketSymbol}-USD\nAnalyze this candle data:\n${JSON.stringify(rawData, null, 2)}`,
    schema: candlesAnalysisSchema,
    fallback: () => fallbackCandlesAnalysis(rawData),
  });

  logAction({
    agent: "Candles Agent",
    type: "analyze",
    summary: `Analysis ready: ${analysis.trend} with ${analysis.strength} strength`,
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
