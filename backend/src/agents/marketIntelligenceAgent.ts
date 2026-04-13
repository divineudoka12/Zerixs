import {
  analyzeWithGemini,
  marketIntelligencePrompt,
  marketIntelligenceSchema,
} from "../utils/aiClient.js";
import { fallbackMarketIntelligence } from "../utils/localAnalysis.js";
import { logAction } from "../utils/logger.js";
import type { AgentResult, FinancialsAnalysis, MarketIntelligence, NewsAnalysis, PriceAnalysis, CandlesAnalysis } from "../types.js";
import { candlesAgent } from "./candlesAgent.js";
import { financialsAgent } from "./financialsAgent.js";
import { newsAgent } from "./newsAgent.js";
import { priceAgent } from "./priceAgent.js";

export async function marketIntelligenceAgent(input: {
  symbol: string;
  marketDataBaseUrl: string;
  financialsBaseUrl: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
}): Promise<AgentResult<MarketIntelligence, {
  price: AgentResult<PriceAnalysis>;
  candles: AgentResult<CandlesAnalysis>;
  news: AgentResult<NewsAnalysis>;
  fundamentals: AgentResult<FinancialsAnalysis>;
}>> {
  logAction({
    agent: "Market Intelligence Agent",
    type: "dispatch",
    summary: `Coordinating specialist research for ${input.symbol}`,
  });

  const [price, candles, news, fundamentals] = await Promise.all([
    priceAgent({ symbol: input.symbol, baseUrl: input.marketDataBaseUrl, payingFetch: input.payingFetch }),
    candlesAgent({ symbol: input.symbol, baseUrl: input.marketDataBaseUrl, payingFetch: input.payingFetch }),
    newsAgent({ baseUrl: input.marketDataBaseUrl, payingFetch: input.payingFetch }),
    financialsAgent({ symbol: input.symbol, baseUrl: input.financialsBaseUrl, payingFetch: input.payingFetch }),
  ]);

  const fallbackWarnings = [price, candles, news, fundamentals]
    .filter((result) => result.meta?.fallbackUsed)
    .map((result) => result.meta?.fallbackReason ?? "Fallback data used");

  const synthesized = await analyzeWithGemini<{
    symbol: string;
    marketBias: "bullish" | "bearish" | "neutral";
    confidence: number;
    summary: string;
  }>({
    systemPrompt: marketIntelligencePrompt,
    userContent: [
      `Symbol: ${input.symbol}`,
      `Price Analysis: ${JSON.stringify(price.data, null, 2)}`,
      `Candles Analysis: ${JSON.stringify(candles.data, null, 2)}`,
      `News Analysis: ${JSON.stringify(news.data, null, 2)}`,
      `Fundamentals Analysis: ${JSON.stringify(fundamentals.data, null, 2)}`,
      fallbackWarnings.length > 0 ? `Fallback warnings: ${JSON.stringify(fallbackWarnings, null, 2)}` : "",
    ].join("\n\n"),
    schema: marketIntelligenceSchema,
    fallback: () =>
      fallbackMarketIntelligence({
        symbol: input.symbol,
        price: price.data,
        candles: candles.data,
        news: news.data,
        fundamentals: fundamentals.data,
      }),
  });

  const data: MarketIntelligence = {
    symbol: input.symbol,
    price: price.data,
    candles: candles.data,
    news: news.data,
    fundamentals: fundamentals.data,
    marketBias: synthesized.marketBias,
    confidence: synthesized.confidence,
    summary: synthesized.summary,
  };

  logAction({
    agent: "Market Intelligence Agent",
    type: "analyze",
    summary: `Combined market bias for ${input.symbol}: ${data.marketBias} (${Math.round(data.confidence * 100)}%)`,
    data: {
      ...data,
      fallbackWarnings,
    },
  });

  return {
    network: price.network,
    paid: true,
    price_usd: "0.0420",
    data,
    rawData: { price, candles, news, fundamentals },
    meta: {
      fallbackUsed: fallbackWarnings.length > 0,
      fallbackReason: fallbackWarnings.join(" | "),
    },
  };
}
