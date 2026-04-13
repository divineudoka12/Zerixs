import "dotenv/config";
import cors from "cors";
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { analyzeWithGemini, paperTradePrompt, paperTradeSchema, } from "../utils/aiClient.js";
import { fallbackPaperTradePlan } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
const app = express();
const NETWORK = (process.env.NETWORK ?? "stellar:testnet");
const PORT = Number.parseInt(process.env.PAPER_TRADE_SERVER_PORT ?? "3007", 10);
const PAY_TO = process.env.PAPER_TRADE_AGENT_ADDRESS;
if (!PAY_TO) {
    throw new Error("Missing PAPER_TRADE_AGENT_ADDRESS");
}
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(paymentMiddlewareFromConfig({
    "POST /paper-trade": {
        accepts: {
            scheme: "exact",
            price: "$0.012",
            network: NETWORK,
            payTo: PAY_TO,
        },
    },
}, createFacilitatorClient(), [{ network: NETWORK, server: new ExactStellarScheme() }]));
app.post("/paper-trade", async (req, res, next) => {
    try {
        const body = req.body;
        const plan = await analyzeWithGemini({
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
        const response = {
            network: "testnet",
            paid: true,
            price_usd: "0.012",
            data: plan,
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
app.get("/", (_req, res) => {
    res.json({ ok: true, service: "paper-trade-server", network: NETWORK, port: PORT });
});
app.use((error, _req, res, _next) => {
    res.status(500).json({ ok: false, error: error.message });
});
export function startPaperTradeServer() {
    return app.listen(PORT, () => {
        console.log(`Paper trade x402 server listening on http://localhost:${PORT}`);
    });
}
