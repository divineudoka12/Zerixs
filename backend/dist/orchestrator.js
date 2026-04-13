import "dotenv/config";
import cors from "cors";
import express from "express";
import { marketIntelligenceAgent } from "./agents/marketIntelligenceAgent.js";
import { opportunityAgent } from "./agents/opportunityAgent.js";
import { paperTradeAgent } from "./agents/paperTradeAgent.js";
import { riskAgent } from "./agents/riskAgent.js";
import { strategyAgent } from "./agents/strategyAgent.js";
import { getServiceEarnings, getSnapshot, logAction, resetLogs, setOutcome } from "./utils/logger.js";
import { createX402Client } from "./utils/x402Client.js";
const app = express();
const ORCHESTRATOR_PORT = Number.parseInt(process.env.ORCHESTRATOR_PORT ?? "3000", 10);
const FINANCIALS_SERVER_PORT = Number.parseInt(process.env.FINANCIALS_SERVER_PORT ?? "3003", 10);
const RISK_SERVER_PORT = Number.parseInt(process.env.RISK_SERVER_PORT ?? "3005", 10);
const OPPORTUNITY_SERVER_PORT = Number.parseInt(process.env.OPPORTUNITY_SERVER_PORT ?? "3006", 10);
const STRATEGY_SERVER_PORT = Number.parseInt(process.env.STRATEGY_SERVER_PORT ?? "3004", 10);
const PAPER_TRADE_SERVER_PORT = Number.parseInt(process.env.PAPER_TRADE_SERVER_PORT ?? "3007", 10);
const ORCHESTRATOR_PRIVATE_KEY = process.env.ORCHESTRATOR_PRIVATE_KEY;
const MARKET_DATA_SERVER_PORT = Number.parseInt(process.env.MARKET_DATA_SERVER_PORT ?? "3001", 10);
if (!ORCHESTRATOR_PRIVATE_KEY) {
    throw new Error("Missing ORCHESTRATOR_PRIVATE_KEY");
}
const { payingFetch, signerAddress } = createX402Client(ORCHESTRATOR_PRIVATE_KEY);
const marketDataBaseUrl = `http://localhost:${MARKET_DATA_SERVER_PORT}`;
const financialsBaseUrl = `http://localhost:${FINANCIALS_SERVER_PORT}`;
const riskBaseUrl = `http://localhost:${RISK_SERVER_PORT}`;
const opportunityBaseUrl = `http://localhost:${OPPORTUNITY_SERVER_PORT}`;
const strategyBaseUrl = `http://localhost:${STRATEGY_SERVER_PORT}`;
const paperTradeBaseUrl = `http://localhost:${PAPER_TRADE_SERVER_PORT}`;
app.use(cors());
app.use(express.json());
app.get("/", (_req, res) => {
    res.json({
        ok: true,
        app: "Zerixs",
        network: process.env.NETWORK ?? "stellar:testnet",
        signerAddress,
        aiProvider: "Groq",
        concept: "A2A financial agent network",
        services: {
            marketData: marketDataBaseUrl,
            financials: financialsBaseUrl,
            risk: riskBaseUrl,
            opportunity: opportunityBaseUrl,
            strategy: strategyBaseUrl,
            paperTrade: paperTradeBaseUrl,
        },
    });
});
app.get("/status", (_req, res) => {
    res.json(getSnapshot());
});
app.post("/reset", (_req, res) => {
    resetLogs();
    res.json({ ok: true, audit: getSnapshot() });
});
app.post("/run", async (req, res) => {
    const startedAt = Date.now();
    const body = (req.body ?? {});
    const goal = String(body.goal ?? "Grow my capital while I work a 9 to 5");
    const capital = Number.parseFloat(String(body.capital ?? 500));
    const normalizedRisk = String(body.riskLevel ?? "medium").toLowerCase();
    const riskLevel = (["low", "medium", "high"].includes(normalizedRisk) ? normalizedRisk : "medium");
    const timeHorizon = String(body.timeHorizon ?? "30d");
    const preferredMarkets = Array.isArray(body.preferredMarkets) && body.preferredMarkets.length > 0
        ? body.preferredMarkets
        : ["crypto", "rwa", "futures"];
    const mode = body.mode === "research" ? "research" : "paper-trade";
    const symbols = Array.isArray(body.symbols) && body.symbols.length > 0 ? body.symbols.map((value) => String(value).toUpperCase()) : ["BTC"];
    const primarySymbol = symbols[0] ?? "BTC";
    try {
        resetLogs();
        logAction({
            agent: "Orchestrator",
            type: "dispatch",
            summary: `New A2A session - Goal: ${goal} | ${riskLevel} risk | ${timeHorizon} horizon`,
            data: { goal, capital, riskLevel, timeHorizon, preferredMarkets, mode, symbols },
        });
        const marketIntel = await marketIntelligenceAgent({
            symbol: primarySymbol,
            marketDataBaseUrl,
            financialsBaseUrl,
            payingFetch,
        });
        const risk = await riskAgent({
            baseUrl: riskBaseUrl,
            payingFetch,
            payload: {
                goal,
                capital,
                riskLevel,
                timeHorizon,
                preferredMarkets,
                marketIntel,
            },
        });
        const opportunities = await opportunityAgent({
            baseUrl: opportunityBaseUrl,
            payingFetch,
            payload: {
                goal,
                capital,
                riskLevel,
                preferredMarkets,
                symbols,
                marketIntel,
                risk,
            },
        });
        const strategy = await strategyAgent({
            baseUrl: strategyBaseUrl,
            payingFetch,
            payload: {
                goal,
                capital,
                riskLevel,
                timeHorizon,
                preferredMarkets,
                marketIntel,
                risk,
                opportunities,
            },
        });
        const paperTrade = mode === "paper-trade"
            ? await paperTradeAgent({
                baseUrl: paperTradeBaseUrl,
                payingFetch,
                payload: {
                    goal,
                    capital,
                    riskLevel,
                    timeHorizon,
                    marketIntel,
                    risk,
                    opportunities,
                    strategy,
                },
            })
            : null;
        const audit = getSnapshot();
        const expectedRoiText = strategy.data.expectedROI;
        const roiNumeric = Number.parseFloat(expectedRoiText.replace(/[^\d.-]/g, "")) || 0;
        const estimatedReturn = Number(((capital * roiNumeric) / 100).toFixed(2));
        const totalSpent = Number.parseFloat(audit.totalSpent);
        const outcome = {
            goal,
            capital,
            riskLevel,
            timeHorizon,
            preferredMarkets,
            strategy: strategy.data,
            paperTrade: paperTrade?.data ?? null,
            estimatedReturn,
            estimatedROI: expectedRoiText,
            agentCost: audit.totalSpent,
            netAfterAgentCost: Number((capital + estimatedReturn - totalSpent).toFixed(4)),
            elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(2)),
            paymentsCount: audit.payments.length,
            serviceEarnings: getServiceEarnings(),
        };
        setOutcome(outcome);
        logAction({
            agent: "Orchestrator",
            type: "complete",
            summary: "A2A financial session complete",
            data: { outcome, marketIntel: marketIntel.data, risk: risk.data, opportunities: opportunities.data },
        });
        res.json({
            ok: true,
            mode,
            marketIntel: marketIntel.data,
            risk: risk.data,
            opportunities: opportunities.data,
            strategy: strategy.data,
            paperTrade: paperTrade?.data ?? null,
            outcome,
            audit: getSnapshot(),
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        logAction({
            agent: "Orchestrator",
            type: "complete",
            summary: `Session failed: ${message}`,
            data: error,
        });
        res.status(500).json({
            ok: false,
            error: message,
            audit: getSnapshot(),
        });
    }
});
app.listen(ORCHESTRATOR_PORT, () => {
    console.log(`Zerixs listening on http://localhost:${ORCHESTRATOR_PORT}`);
});
