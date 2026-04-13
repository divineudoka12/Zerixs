import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { OpportunityReport, RiskAssessment, MarketIntelligence, X402Envelope, AgentResult } from "../types.js";

const PRICE_USDC = "0.015";

export async function opportunityAgent(input: {
  baseUrl: string;
  sourceAgent?: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
  payload: {
    goal: string;
    capital: number;
    riskLevel: string;
    preferredMarkets: string[];
    symbols: string[];
    marketIntel: AgentResult<MarketIntelligence>;
    risk: X402Envelope<RiskAssessment>;
  };
}): Promise<X402Envelope<OpportunityReport>> {
  const endpoint = `${input.baseUrl}/opportunities`;

  logAction({
    agent: "Opportunity Agent",
    type: "fetch",
    summary: "Buying paid opportunity ranking",
  });

  const response = await input.payingFetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input.payload),
  });

  if (!response.ok) {
    throw new Error(`Opportunity Agent failed with ${response.status} ${response.statusText}`);
  }

  const payload = (await response.json()) as X402Envelope<OpportunityReport>;
  logPayment({
    agent: "Opportunity Agent",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
    txRef: extractPaymentReference(response),
  });
  logRevenue({
    service: "Opportunity Service",
    sourceAgent: input.sourceAgent ?? "Orchestrator",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
  });

  logAction({
    agent: "Opportunity Agent",
    type: "analyze",
    summary: `Top market: ${payload.data.bestMarket}`,
    data: payload.data,
  });

  return payload;
}
