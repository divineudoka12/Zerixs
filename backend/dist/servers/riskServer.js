import "dotenv/config";
import cors from "cors";
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { analyzeWithGemini, riskAgentPrompt, riskAssessmentSchema, } from "../utils/aiClient.js";
import { fallbackRiskAssessment } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
const app = express();
const NETWORK = (process.env.NETWORK ?? "stellar:testnet");
const PORT = Number.parseInt(process.env.RISK_SERVER_PORT ?? "3005", 10);
const PAY_TO = process.env.RISK_AGENT_ADDRESS;
if (!PAY_TO) {
    throw new Error("Missing RISK_AGENT_ADDRESS");
}
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(paymentMiddlewareFromConfig({
    "POST /risk": {
        accepts: {
            scheme: "exact",
            price: "$0.010",
            network: NETWORK,
            payTo: PAY_TO,
        },
    },
}, createFacilitatorClient(), [{ network: NETWORK, server: new ExactStellarScheme() }]));
app.post("/risk", async (req, res, next) => {
    try {
        const body = req.body;
        const risk = await analyzeWithGemini({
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
        const response = {
            network: "testnet",
            paid: true,
            price_usd: "0.010",
            data: risk,
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
app.get("/", (_req, res) => {
    res.json({ ok: true, service: "risk-server", network: NETWORK, port: PORT });
});
app.use((error, _req, res, _next) => {
    res.status(500).json({ ok: false, error: error.message });
});
export function startRiskServer() {
    return app.listen(PORT, () => {
        console.log(`Risk x402 server listening on http://localhost:${PORT}`);
    });
}
