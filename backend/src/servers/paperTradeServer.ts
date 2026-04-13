import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import {
  analyzeWithGemini,
  paperTradePrompt,
  paperTradeSchema,
} from "../utils/aiClient.js";
import { fallbackPaperTradePlan } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
import type {
  AgentResult,
  MarketIntelligence,
  OpportunityReport,
  PaperTradePlan,
  RiskAssessment,
  StrategyDecision,
  X402Envelope,
} from "../types.js";

const app = express();
type StellarNetworkId = `${string}:${string}`;

const NETWORK = (process.env.NETWORK ?? "stellar:testnet") as StellarNetworkId;
const PORT = Number.parseInt(process.env.PAPER_TRADE_SERVER_PORT ?? "3007", 10);
const PAY_TO = process.env.PAPER_TRADE_AGENT_ADDRESS;

if (!PAY_TO) {
  throw new Error("Missing PAPER_TRADE_AGENT_ADDRESS");
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(
  paymentMiddlewareFromConfig(
    {
      "POST /paper-trade": {
        accepts: {
          scheme: "exact",
          price: "$0.012",
          network: NETWORK,
          payTo: PAY_TO,
        },
      },
    },
    createFacilitatorClient(),
    [{ network: NETWORK, server: new ExactStellarScheme() }],
  ),
);

app.post("/paper-trade", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as {
      goal: string;
      capital: number;
      riskLevel: string;
      timeHorizon: string;
      marketIntel: AgentResult<MarketIntelligence>;
      risk: X402Envelope<RiskAssessment>;
      opportunities: X402Envelope<OpportunityReport>;
      strategy: X402Envelope<StrategyDecision>;
    };

    const plan = await analyzeWithGemini<PaperTradePlan>({
      systemPrompt: paperTradePrompt,
      userContent: [
        `Goal: ${body.goal}`,
        `Capital: ${body.capital}`,
        `Risk level: ${body.riskLevel}`,
        `Time horizon: ${body.timeHorizon}`,
        `Market intelligence: ${JSON.stringify(body.marketIntel.data, null, 2)}`,
        `Risk analysis: ${JSON.stringify(body.risk.data, null, 2)}`,
        `Opportunity ranking: ${JSON.stringify(body.opportunities.data, null, 2)}`,
        `Chosen strategy: ${JSON.stringify(body.strategy.data, null, 2)}`,
      ].join("\n\n"),
      schema: paperTradeSchema,
      fallback: () => fallbackPaperTradePlan({ strategy: body.strategy.data, marketIntel: body.marketIntel.data, capital: body.capital }),
    });

    const response: X402Envelope<PaperTradePlan> = {
      network: "testnet",
      paid: true,
      price_usd: "0.012",
      data: plan,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

app.get("/", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "paper-trade-server", network: NETWORK, port: PORT });
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: error.message });
});

export function startPaperTradeServer() {
  return app.listen(PORT, () => {
    console.log(`Paper trade x402 server listening on http://localhost:${PORT}`);
  });
}