import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { AgentResult, MarketIntelligence, RiskAssessment, X402Envelope } from "../types.js";

const PRICE_USDC = "0.010";

export async function riskAgent(input: {
  baseUrl: string;
  sourceAgent?: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
  payload: {
    goal: string;
    capital: number;
    riskLevel: string;
    timeHorizon: string;
    preferredMarkets: string[];
    marketIntel: AgentResult<MarketIntelligence>;
  };
}): Promise<X402Envelope<RiskAssessment>> {
  const endpoint = `${input.baseUrl}/risk`;

  logAction({
    agent: "Risk Agent",
    type: "fetch",
    summary: `Buying paid risk analysis for ${input.payload.marketIntel.data.symbol}`,
  });

  const response = await input.payingFetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input.payload),
  });

  if (!response.ok) {
    throw new Error(`Risk Agent failed with ${response.status} ${response.statusText}`);
  }

  const payload = (await response.json()) as X402Envelope<RiskAssessment>;
  logPayment({
    agent: "Risk Agent",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
    txRef: extractPaymentReference(response),
  });
  logRevenue({
    service: "Risk Service",
    sourceAgent: input.sourceAgent ?? "Orchestrator",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
  });

  logAction({
    agent: "Risk Agent",
    type: "analyze",
    summary: `Risk profile: ${payload.data.overallRisk} overall risk`,
    data: payload.data,
  });

  return payload;
}
