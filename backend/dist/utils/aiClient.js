import { generateText } from "ai";
import { groq } from "@ai-sdk/groq";
function getClient() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
        throw new Error("Missing GROQ_API_KEY");
    }
    return groq(process.env.GROQ_MODEL || "llama-3.3-70b-versatile");
}
function stripCodeFences(text) {
    return text.replace(/```json|```/gi, "").trim();
}
function extractJsonObject(text) {
    const normalized = stripCodeFences(text);
    const start = normalized.indexOf("{");
    const end = normalized.lastIndexOf("}");
    if (start >= 0 && end >= start) {
        return normalized.slice(start, end + 1);
    }
    return normalized;
}
export async function analyzeWithGemini(input) {
    try {
        const model = getClient();
        // Add JSON schema hint to the prompt
        const schemaHint = `You must respond ONLY with valid JSON matching this schema:\n${JSON.stringify(input.schema, null, 2)}\n\nRespond ONLY with the JSON object, no markdown or explanation.`;
        const result = await generateText({
            model,
            system: `${input.systemPrompt}\n\n${schemaHint}`,
            prompt: input.userContent,
            temperature: 0.2,
        });
        const jsonText = extractJsonObject(result.text);
        return JSON.parse(jsonText);
    }
    catch (error) {
        if (input.fallback) {
            console.warn(`[AI FALLBACK] ${error instanceof Error ? error.message : "unknown error"} | Falling back to local deterministic analysis.`);
            return input.fallback();
        }
        throw error;
    }
}
const JSON_ONLY_SUFFIX = "Respond ONLY with a valid JSON object. No markdown, no explanation.";
export const priceAgentPrompt = [
    "You are a professional crypto technical analyst.",
    "Analyze the provided price quote data and return a structured assessment.",
    "Focus on price momentum, trend direction, and whether conditions favor buying, holding, or avoiding.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const candlesAgentPrompt = [
    "You are a crypto chart pattern analyst.",
    "Analyze the provided OHLCV candle data and identify key patterns, support/resistance levels, and trend strength.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const newsAgentPrompt = [
    "You are a crypto news sentiment analyst.",
    "Analyze the provided headlines and articles for market sentiment signals relevant to crypto assets.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const financialsAgentPrompt = [
    "You are a crypto fundamentals analyst.",
    "Analyze the provided on-chain and market fundamentals data and assess the asset's fundamental health.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const marketIntelligencePrompt = [
    "You are a market intelligence agent in an agent-to-agent financial network.",
    "Combine specialized price, candle, news, and fundamentals analysis into one tradeable market view.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const riskAgentPrompt = [
    "You are a risk agent selling downside protection analysis to other financial agents.",
    "Assess volatility, drawdown, liquidation, and sizing risk for a busy retail worker with stated goals and risk tolerance.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const opportunityAgentPrompt = [
    "You are an opportunity-ranking agent in an autonomous financial network.",
    "Given user goals and paid market intelligence, rank the best opportunities across crypto, rwa, futures, and stable-yield exposures.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const strategyAgentPrompt = [
    "You are the strategy agent in an autonomous financial agent network on Stellar.",
    "Synthesize paid market intelligence, paid risk analysis, and paid opportunity ranking into one clear capital plan.",
    "The user is busy, non-technical, and needs an actionable plan with transparent reasoning.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const paperTradePrompt = [
    "You are a paper-trade execution agent.",
    "Convert the chosen strategy into a simulated execution plan with entry, stop loss, take profit, and projected PnL.",
    "This is a demo plan only, not a guarantee of returns.",
    JSON_ONLY_SUFFIX,
].join(" ");
export const priceAnalysisSchema = {
    type: "object",
    properties: {
        trend: { type: "string", enum: ["bullish", "bearish", "neutral"] },
        momentum: { type: "string", enum: ["strong", "moderate", "weak"] },
        currentPrice: { type: "number" },
        priceChange24h: { type: "number" },
        summary: { type: "string" },
        bullishSignals: { type: "array", items: { type: "string" } },
        bearishSignals: { type: "array", items: { type: "string" } },
    },
    required: ["trend", "momentum", "currentPrice", "priceChange24h", "summary", "bullishSignals", "bearishSignals"],
};
export const candlesAnalysisSchema = {
    type: "object",
    properties: {
        trend: { type: "string", enum: ["uptrend", "downtrend", "sideways"] },
        strength: { type: "string", enum: ["strong", "moderate", "weak"] },
        pattern: { type: "string" },
        support: { type: "number" },
        resistance: { type: "number" },
        summary: { type: "string" },
        bullishSignals: { type: "array", items: { type: "string" } },
        bearishSignals: { type: "array", items: { type: "string" } },
    },
    required: ["trend", "strength", "pattern", "support", "resistance", "summary", "bullishSignals", "bearishSignals"],
};
export const newsAnalysisSchema = {
    type: "object",
    properties: {
        sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
        score: { type: "number" },
        keyThemes: { type: "array", items: { type: "string" } },
        marketImpact: { type: "string", enum: ["high", "medium", "low"] },
        summary: { type: "string" },
        bullishSignals: { type: "array", items: { type: "string" } },
        bearishSignals: { type: "array", items: { type: "string" } },
    },
    required: ["sentiment", "score", "keyThemes", "marketImpact", "summary", "bullishSignals", "bearishSignals"],
};
export const financialsAnalysisSchema = {
    type: "object",
    properties: {
        fundamentalStrength: { type: "string", enum: ["strong", "moderate", "weak"] },
        nvtSignal: { type: "string", enum: ["undervalued", "fairly valued", "overvalued"] },
        networkHealth: { type: "string", enum: ["healthy", "moderate", "declining"] },
        summary: { type: "string" },
        bullishSignals: { type: "array", items: { type: "string" } },
        bearishSignals: { type: "array", items: { type: "string" } },
    },
    required: ["fundamentalStrength", "nvtSignal", "networkHealth", "summary", "bullishSignals", "bearishSignals"],
};
export const marketIntelligenceSchema = {
    type: "object",
    properties: {
        symbol: { type: "string" },
        marketBias: { type: "string", enum: ["bullish", "bearish", "neutral"] },
        confidence: { type: "number" },
        summary: { type: "string" },
    },
    required: ["symbol", "marketBias", "confidence", "summary"],
};
export const riskAssessmentSchema = {
    type: "object",
    properties: {
        overallRisk: { type: "string", enum: ["low", "medium", "high"] },
        volatilityRisk: { type: "string", enum: ["low", "medium", "high"] },
        liquidationRisk: { type: "string", enum: ["low", "medium", "high"] },
        drawdownRisk: { type: "string", enum: ["low", "medium", "high"] },
        sizingGuidance: { type: "string" },
        safeAllocationRange: { type: "string" },
        summary: { type: "string" },
        warnings: { type: "array", items: { type: "string" } },
    },
    required: [
        "overallRisk",
        "volatilityRisk",
        "liquidationRisk",
        "drawdownRisk",
        "sizingGuidance",
        "safeAllocationRange",
        "summary",
        "warnings",
    ],
};
export const opportunityReportSchema = {
    type: "object",
    properties: {
        bestMarket: { type: "string", enum: ["crypto", "rwa", "futures", "stable-yield"] },
        summary: { type: "string" },
        opportunities: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    symbol: { type: "string" },
                    market: { type: "string", enum: ["crypto", "rwa", "futures", "stable-yield"] },
                    setup: { type: "string", enum: ["spot-long", "futures-long", "futures-short", "yield", "wait"] },
                    conviction: { type: "number" },
                    reason: { type: "string" },
                },
                required: ["symbol", "market", "setup", "conviction", "reason"],
            },
        },
    },
    required: ["bestMarket", "summary", "opportunities"],
};
export const strategyDecisionSchema = {
    type: "object",
    properties: {
        action: { type: "string", enum: ["BUY", "HOLD", "AVOID"] },
        confidence: { type: "number" },
        suggestedAllocation: { type: "string" },
        expectedROI: { type: "string" },
        reasoning: { type: "string" },
        keyFactors: { type: "array", items: { type: "string" } },
        risks: { type: "array", items: { type: "string" } },
        bullishSignals: { type: "array", items: { type: "string" } },
        bearishSignals: { type: "array", items: { type: "string" } },
        recommendedMarket: { type: "string", enum: ["crypto", "rwa", "futures", "stable-yield"] },
        allocationPlan: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    sleeve: { type: "string" },
                    weight: { type: "string" },
                    rationale: { type: "string" },
                },
                required: ["sleeve", "weight", "rationale"],
            },
        },
    },
    required: [
        "action",
        "confidence",
        "suggestedAllocation",
        "expectedROI",
        "reasoning",
        "keyFactors",
        "risks",
        "bullishSignals",
        "bearishSignals",
        "recommendedMarket",
        "allocationPlan",
    ],
};
export const paperTradeSchema = {
    type: "object",
    properties: {
        mode: { type: "string", enum: ["paper-trade"] },
        instrument: { type: "string" },
        marketType: { type: "string", enum: ["spot", "perpetual", "rwa", "yield"] },
        action: { type: "string", enum: ["LONG", "SHORT", "BUY", "WAIT"] },
        entry: { type: "string" },
        stopLoss: { type: "string" },
        takeProfit: { type: "string" },
        positionSize: { type: "string" },
        projectedPnl: { type: "string" },
        thesis: { type: "string" },
        exitCriteria: { type: "array", items: { type: "string" } },
    },
    required: [
        "mode",
        "instrument",
        "marketType",
        "action",
        "entry",
        "stopLoss",
        "takeProfit",
        "positionSize",
        "projectedPnl",
        "thesis",
        "exitCriteria",
    ],
};
