import "dotenv/config";
import cors from "cors";
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { analyzeWithGemini, opportunityAgentPrompt, opportunityReportSchema, } from "../utils/aiClient.js";
import { fallbackOpportunityReport } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
const app = express();
const NETWORK = (process.env.NETWORK ?? "stellar:testnet");
const PORT = Number.parseInt(process.env.OPPORTUNITY_SERVER_PORT ?? "3006", 10);
const PAY_TO = process.env.OPPORTUNITY_AGENT_ADDRESS;
if (!PAY_TO) {
    throw new Error("Missing OPPORTUNITY_AGENT_ADDRESS");
}
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(paymentMiddlewareFromConfig({
    "POST /opportunities": {
        accepts: {
            scheme: "exact",
            price: "$0.015",
            network: NETWORK,
            payTo: PAY_TO,
        },
    },
}, createFacilitatorClient(), [{ network: NETWORK, server: new ExactStellarScheme() }]));
app.post("/opportunities", async (req, res, next) => {
    try {
        const body = req.body;
        const report = await analyzeWithGemini({
            systemPrompt: opportunityAgentPrompt,
            userContent: [
                `Goal: ${body.goal}`,
                `Capital: ${body.capital}`,
                `Risk level: ${body.riskLevel}`,
                `Preferred markets: ${body.preferredMarkets.join(", ")}`,
                `Candidate symbols: ${body.symbols.join(", ")}`,
                `Market intelligence: ${JSON.stringify(body.marketIntel.data, null, 2)}`,
                `Risk analysis: ${JSON.stringify(body.risk.data, null, 2)}`,
            ].join("\n\n"),
            schema: opportunityReportSchema,
            fallback: () => fallbackOpportunityReport({ preferredMarkets: body.preferredMarkets, symbols: body.symbols, marketIntel: body.marketIntel.data, risk: body.risk.data }),
        });
        const response = {
            network: "testnet",
            paid: true,
            price_usd: "0.015",
            data: report,
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
app.get("/", (_req, res) => {
    res.json({ ok: true, service: "opportunity-server", network: NETWORK, port: PORT });
});
app.use((error, _req, res, _next) => {
    res.status(500).json({ ok: false, error: error.message });
});
export function startOpportunityServer() {
    return app.listen(PORT, () => {
        console.log(`Opportunity x402 server listening on http://localhost:${PORT}`);
    });
}
