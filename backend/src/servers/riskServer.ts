import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import {
  analyzeWithGemini,
  riskAgentPrompt,
  riskAssessmentSchema,
} from "../utils/aiClient.js";
import { fallbackRiskAssessment } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
import type { AgentResult, MarketIntelligence, RiskAssessment, X402Envelope } from "../types.js";

const app = express();
type StellarNetworkId = `${string}:${string}`;

const NETWORK = (process.env.NETWORK ?? "stellar:testnet") as StellarNetworkId;
const PORT = Number.parseInt(process.env.RISK_SERVER_PORT ?? "3005", 10);
const PAY_TO = process.env.RISK_AGENT_ADDRESS;

if (!PAY_TO) {
  throw new Error("Missing RISK_AGENT_ADDRESS");
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(
  paymentMiddlewareFromConfig(
    {
      "POST /risk": {
        accepts: {
          scheme: "exact",
          price: "$0.010",
          network: NETWORK,
          payTo: PAY_TO,
        },
      },
    },
    createFacilitatorClient(),
    [{ network: NETWORK, server: new ExactStellarScheme() }],
  ),
);

app.post("/risk", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as {
      goal: string;
      capital: number;
      riskLevel: string;
      timeHorizon: string;
      preferredMarkets: string[];
      marketIntel: AgentResult<MarketIntelligence>;
    };

    const risk = await analyzeWithGemini<RiskAssessment>({
      systemPrompt: riskAgentPrompt,
      userContent: [
        `Goal: ${body.goal}`,
        `Capital: ${body.capital}`,
        `Risk level: ${body.riskLevel}`,
        `Time horizon: ${body.timeHorizon}`,
        `Preferred markets: ${body.preferredMarkets.join(", ")}`,
        `Market intelligence: ${JSON.stringify(body.marketIntel.data, null, 2)}`,
      ].join("\n\n"),
      schema: riskAssessmentSchema,
      fallback: () => fallbackRiskAssessment({ riskLevel: body.riskLevel, marketIntel: body.marketIntel.data, preferredMarkets: body.preferredMarkets }),
    });

    const response: X402Envelope<RiskAssessment> = {
      network: "testnet",
      paid: true,
      price_usd: "0.010",
      data: risk,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

app.get("/", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "risk-server", network: NETWORK, port: PORT });
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: error.message });
});

export function startRiskServer() {
  return app.listen(PORT, () => {
    console.log(`Risk x402 server listening on http://localhost:${PORT}`);
  });
}
