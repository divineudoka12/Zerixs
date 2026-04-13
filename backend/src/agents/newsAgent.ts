import {
  analyzeWithGemini,
  newsAgentPrompt,
  newsAnalysisSchema,
} from "../utils/aiClient.js";
import { fallbackNewsAnalysis } from "../utils/localAnalysis.js";
import { logAction, logPayment } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { AgentResult, NewsAnalysis, X402Envelope } from "../types.js";

const PRICE_USDC = "0.01";

function fallbackNews() {
  return {
    topic: "blockchain",
    articles: [
      {
        title: "Institutional crypto flows remain steady as traders rotate into large-cap assets",
        summary: "Risk appetite is selective but not broken, favoring quality and liquidity.",
      },
      {
        title: "Stablecoin settlement demand grows as onchain financial tooling matures",
        summary: "Payment rails and tokenized access continue to improve market infrastructure.",
      },
      {
        title: "Short-term macro uncertainty keeps leverage traders cautious",
        summary: "Traders are optimistic, but still sensitive to fast reversals.",
      },
    ],
    source: "fallback-snapshot",
  };
}

export async function newsAgent(input: {
  baseUrl: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
}): Promise<AgentResult<NewsAnalysis>> {
  const endpoint = `${input.baseUrl}/market/news/blockchain?limit=12`;

  logAction({
    agent: "News Agent",
    type: "fetch",
    summary: `Calling paid market data service for blockchain news and paying ${PRICE_USDC} USDC`,
  });

  const response = await input.payingFetch(endpoint);
  let rawData: Record<string, unknown>;
  let fallbackReason: string | undefined;
  let fallbackUsed = false;

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    fallbackReason = `news endpoint failed with ${response.status} ${response.statusText}${body ? ` | ${body.slice(0, 240)}` : ""}`;
    fallbackUsed = true;
    rawData = fallbackNews() as Record<string, unknown>;

    logAction({
      agent: "News Agent",
      type: "analyze",
      summary: "Live news source failed, using fallback snapshot",
      data: { status: response.status, body: body.slice(0, 240) },
    });
  } else {
    const payload = (await response.json()) as X402Envelope<Record<string, unknown>>;
    rawData = payload.data;

    logPayment({
      agent: "News Agent",
      endpoint,
      amount: payload.price_usd ?? PRICE_USDC,
      txRef: extractPaymentReference(response),
    });
  }

  const analysis = await analyzeWithGemini<NewsAnalysis>({
    systemPrompt: newsAgentPrompt,
    userContent: `Analyze these blockchain news items for crypto sentiment:\n${JSON.stringify(rawData, null, 2)}`,
    schema: newsAnalysisSchema,
    fallback: () => fallbackNewsAnalysis(rawData),
  });

  logAction({
    agent: "News Agent",
    type: "analyze",
    summary: `Groq: ${analysis.sentiment} sentiment (score: ${analysis.score})`,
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
      source: fallbackUsed ? "fallback-snapshot" : "blockchain",
    },
  };
}
