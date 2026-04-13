import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
import type { PaperTradePlan, StrategyDecision, RiskAssessment, OpportunityReport, MarketIntelligence, X402Envelope, AgentResult } from "../types.js";

const PRICE_USDC = "0.012";

export async function paperTradeAgent(input: {
  baseUrl: string;
  sourceAgent?: string;
  payingFetch: (url: string, init?: RequestInit) => Promise<Response>;
  payload: {
    goal: string;
    capital: number;
    riskLevel: string;
    timeHorizon: string;
    marketIntel: AgentResult<MarketIntelligence>;
    risk: X402Envelope<RiskAssessment>;
    opportunities: X402Envelope<OpportunityReport>;
    strategy: X402Envelope<StrategyDecision>;
  };
}): Promise<X402Envelope<PaperTradePlan>> {
  const endpoint = `${input.baseUrl}/paper-trade`;

  logAction({
    agent: "Paper Trade Agent",
    type: "fetch",
    summary: "Buying paper-trade execution plan",
  });

  const response = await input.payingFetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input.payload),
  });

  if (!response.ok) {
    throw new Error(`Paper Trade Agent failed with ${response.status} ${response.statusText}`);
  }

  const payload = (await response.json()) as X402Envelope<PaperTradePlan>;
  logPayment({
    agent: "Paper Trade Agent",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
    txRef: extractPaymentReference(response),
  });
  logRevenue({
    service: "Paper Trade Service",
    sourceAgent: input.sourceAgent ?? "Orchestrator",
    endpoint,
    amount: payload.price_usd ?? PRICE_USDC,
  });

  logAction({
    agent: "Paper Trade Agent",
    type: "decide",
    summary: `Paper trade plan: ${payload.data.action} ${payload.data.instrument}`,
    data: payload.data,
  });

  return payload;
}
