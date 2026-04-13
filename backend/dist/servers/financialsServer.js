import "dotenv/config";
import cors from "cors";
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { analyzeWithGemini, financialsAgentPrompt, financialsAnalysisSchema, } from "../utils/aiClient.js";
import { fallbackFinancialsAnalysis } from "../utils/localAnalysis.js";
import { createFacilitatorClient } from "../utils/facilitator.js";
const app = express();
const NETWORK = (process.env.NETWORK ?? "stellar:testnet");
const PORT = Number.parseInt(process.env.FINANCIALS_SERVER_PORT ?? "3003", 10);
const PAY_TO = process.env.FINANCIALS_AGENT_ADDRESS;
if (!PAY_TO) {
    throw new Error("Missing FINANCIALS_AGENT_ADDRESS");
}
function buildFundamentals(symbol) {
    const upper = symbol.toUpperCase();
    if (upper === "BTC") {
        return {
            symbol: upper,
            marketCapUsd: 1335000000000,
            activeAddresses24h: 892341,
            transactionVolumeUsd24h: 19300000000,
            nvtRatio: 47.2,
            developerActivityScore: 83,
            developerCommits30d: 412,
            treasuryRisk: "low",
            summary: "Large-cap asset with deep liquidity and resilient network usage.",
        };
    }
    return {
        symbol: upper,
        marketCapUsd: 25000000000,
        activeAddresses24h: 142210,
        transactionVolumeUsd24h: 540000000,
        nvtRatio: 31.8,
        developerActivityScore: 68,
        developerCommits30d: 117,
        treasuryRisk: "medium",
        summary: "Mid-cap profile with acceptable fundamentals but lower liquidity depth than BTC.",
    };
}
app.use(cors());
app.use(express.json());
app.use(paymentMiddlewareFromConfig({
    "GET /financials/:symbol": {
        accepts: {
            scheme: "exact",
            price: "$0.012",
            network: NETWORK,
            payTo: PAY_TO,
        },
    },
}, createFacilitatorClient(), [{ network: NETWORK, server: new ExactStellarScheme() }]));
app.get("/financials/:symbol", async (req, res, next) => {
    try {
        const symbol = String(req.params.symbol ?? "BTC");
        const rawData = buildFundamentals(symbol);
        const analysis = await analyzeWithGemini({
            systemPrompt: financialsAgentPrompt,
            userContent: `Analyze these paid fundamentals for ${symbol.toUpperCase()}:\n${JSON.stringify(rawData, null, 2)}`,
            schema: financialsAnalysisSchema,
            fallback: () => fallbackFinancialsAnalysis(rawData),
        });
        const response = {
            network: "testnet",
            paid: true,
            price_usd: "0.012",
            data: analysis,
            rawData,
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
app.get("/", (_req, res) => {
    res.json({
        ok: true,
        service: "financials-server",
        network: NETWORK,
        port: PORT,
    });
});
app.use((error, _req, res, _next) => {
    res.status(500).json({ ok: false, error: error.message });
});
export function startFinancialsServer() {
    return app.listen(PORT, () => {
        console.log(`Financials x402 server listening on http://localhost:${PORT}`);
    });
}
export { app as financialsApp };
