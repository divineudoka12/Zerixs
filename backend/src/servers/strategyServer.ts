import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import {
  analyzeWithGemini,
  strategyAgentPrompt,
  strategyDecisionSchema,
} from "../utils/aiClient.js";
import { fallbackStrategyDecision } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
import type {
  AgentResult,
  MarketIntelligence,
  OpportunityReport,
  RiskAssessment,
  StrategyDecision,
  X402Envelope,
} from "../types.js";

const app = express();
type StellarNetworkId = `${string}:${string}`;

const NETWORK = (process.env.NETWORK ?? "stellar:testnet") as StellarNetworkId;
const PORT = Number.parseInt(process.env.STRATEGY_SERVER_PORT ?? "3004", 10);
const PAY_TO = process.env.STRATEGY_AGENT_ADDRESS;

if (!PAY_TO) {
  throw new Error("Missing STRATEGY_AGENT_ADDRESS");
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(
  paymentMiddlewareFromConfig(
    {
      "POST /strategy": {
        accepts: {
          scheme: "exact",
          price: "$0.024",
          network: NETWORK,
          payTo: PAY_TO,
        },
      },
    },
    createFacilitatorClient(),
    [{ network: NETWORK, server: new ExactStellarScheme() }],
  ),
);

app.post("/strategy", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as {
      goal: string;
      capital: number;
      riskLevel: string;
      timeHorizon: string;
      preferredMarkets: string[];
      marketIntel: AgentResult<MarketIntelligence>;
      risk: X402Envelope<RiskAssessment>;
      opportunities: X402Envelope<OpportunityReport>;
    };

    const decision = await analyzeWithGemini<StrategyDecision>({
      systemPrompt: strategyAgentPrompt,
      userContent: [
        `User goal: ${body.goal}`,
        `Capital: ${body.capital}`,
        `Risk level: ${body.riskLevel}`,
        `Time horizon: ${body.timeHorizon}`,
        `Preferred markets: ${body.preferredMarkets.join(", ")}`,
        `Market Intelligence: ${JSON.stringify(body.marketIntel.data, null, 2)}`,
        `Risk Analysis: ${JSON.stringify(body.risk.data, null, 2)}`,
        `Opportunity Ranking: ${JSON.stringify(body.opportunities.data, null, 2)}`,
      ].join("\n\n"),
      schema: strategyDecisionSchema,
      fallback: () => fallbackStrategyDecision({ capital: body.capital, marketIntel: body.marketIntel.data, opportunities: body.opportunities.data, risk: body.risk.data }),
    });

    const response: X402Envelope<StrategyDecision> = {
      network: "testnet",
      paid: true,
      price_usd: "0.024",
      data: decision,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

app.get("/", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "strategy-server",
    network: NETWORK,
    port: PORT,
  });
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: error.message });
});

export function startStrategyServer() {
  return app.listen(PORT, () => {
    console.log(`Strategy x402 server listening on http://localhost:${PORT}`);
  });
}

export { app as strategyApp };