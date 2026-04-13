import type {
  CandlesAnalysis,
  FinancialsAnalysis,
  MarketIntelligence,
  NewsAnalysis,
  OpportunityReport,
  PaperTradePlan,
  PriceAnalysis,
  RiskAssessment,
  StrategyDecision,
} from "../types.js";

function toNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? fallback));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function fallbackPriceAnalysis(raw: Record<string, unknown>): PriceAnalysis {
  const currentPrice = toNumber(raw.price ?? raw.lastPrice, 64520);
  const priceChange24h = toNumber(raw.change24hPercent ?? raw.change_24h_percent ?? raw.priceChange24h, 1.8);
  const trend = priceChange24h > 1 ? "bullish" : priceChange24h < -1 ? "bearish" : "neutral";
  const momentum = Math.abs(priceChange24h) > 3 ? "strong" : Math.abs(priceChange24h) > 1 ? "moderate" : "weak";

  return {
    trend,
    momentum,
    currentPrice,
    priceChange24h,
    summary:
      trend === "bullish"
        ? "Price action remains constructive with buyers in control."
        : trend === "bearish"
          ? "Price momentum is weak and downside risk remains elevated."
          : "Price is range-bound with no decisive directional edge.",
    bullishSignals: trend === "bullish" ? ["Positive 24h momentum", "Price is holding directional structure"] : ["Potential stabilization after prior moves"],
    bearishSignals: trend === "bearish" ? ["Negative 24h momentum", "Short-term sellers remain active"] : ["No strong breakout confirmation"],
  };
}

export function fallbackCandlesAnalysis(raw: Record<string, unknown>): CandlesAnalysis {
  const candles = Array.isArray(raw.candles) ? raw.candles : [];
  const closes = candles.map((c) => toNumber((c as Record<string, unknown>).close, 0)).filter((v) => v > 0);
  const first = closes[0] ?? 64000;
  const last = closes[closes.length - 1] ?? first;
  const trend = last > first * 1.01 ? "uptrend" : last < first * 0.99 ? "downtrend" : "sideways";
  const strength = Math.abs((last - first) / first) > 0.04 ? "strong" : Math.abs((last - first) / first) > 0.015 ? "moderate" : "weak";
  const support = Math.min(...(closes.length ? closes : [first])) * 0.995;
  const resistance = Math.max(...(closes.length ? closes : [last])) * 1.005;

  return {
    trend,
    strength,
    pattern: trend === "uptrend" ? "ascending continuation" : trend === "downtrend" ? "distribution drift" : "compression range",
    support: Number(support.toFixed(2)),
    resistance: Number(resistance.toFixed(2)),
    summary:
      trend === "uptrend"
        ? "Recent candles suggest a constructive path with buyers defending pullbacks."
        : trend === "downtrend"
          ? "Recent candles reflect pressure and weaker directional control."
          : "Candles show consolidation without a convincing breakout.",
    bullishSignals: trend === "uptrend" ? ["Higher closes are forming", "Support remains intact"] : ["A base may be forming near support"],
    bearishSignals: trend === "downtrend" ? ["Resistance is capping rallies", "Momentum remains fragile"] : ["Range-bound action can stall upside follow-through"],
  };
}

export function fallbackNewsAnalysis(raw: Record<string, unknown>): NewsAnalysis {
  const articles = Array.isArray(raw.articles) ? raw.articles as Array<Record<string, unknown>> : [];
  const text = articles.map((article) => `${article.title ?? ""} ${article.summary ?? ""}`.toLowerCase()).join(" ");
  const positive = ["inflow", "growth", "adoption", "demand", "upgrade", "strong", "settlement"].filter((word) => text.includes(word)).length;
  const negative = ["selloff", "crackdown", "risk", "uncertain", "liquidation", "downturn"].filter((word) => text.includes(word)).length;
  const sentiment = positive > negative ? "positive" : negative > positive ? "negative" : "neutral";
  const scoreBase = sentiment === "positive" ? 0.68 : sentiment === "negative" ? 0.36 : 0.5;

  return {
    sentiment,
    score: Number(scoreBase.toFixed(2)),
    keyThemes: articles.slice(0, 3).map((article) => String(article.title ?? "market structure")),
    marketImpact: sentiment === "neutral" ? "low" : "medium",
    summary:
      sentiment === "positive"
        ? "Headline flow is supportive, though still vulnerable to macro reversals."
        : sentiment === "negative"
          ? "Headline flow is cautious and could pressure risk appetite."
          : "Headline flow is mixed and does not dominate the setup alone.",
    bullishSignals: sentiment === "positive" ? ["Narrative backdrop is constructive", "Liquidity and infrastructure themes remain supportive"] : ["No major negative catalyst dominates sentiment"],
    bearishSignals: sentiment === "negative" ? ["Risk headlines remain in play", "Confidence can fade quickly on negative macro news"] : ["Sentiment lacks a decisive upside catalyst"],
  };
}

export function fallbackFinancialsAnalysis(raw: Record<string, unknown>): FinancialsAnalysis {
  const dev = toNumber(raw.developerActivityScore, 70);
  const nvt = toNumber(raw.nvtRatio, 45);
  const active = toNumber(raw.activeAddresses24h, 100000);

  return {
    fundamentalStrength: dev >= 75 && active >= 200000 ? "strong" : dev >= 60 ? "moderate" : "weak",
    nvtSignal: nvt < 35 ? "undervalued" : nvt <= 55 ? "fairly valued" : "overvalued",
    networkHealth: active >= 200000 ? "healthy" : active >= 80000 ? "moderate" : "declining",
    summary: "Fundamentals remain usable for decision-making, with network quality strongest in larger, more liquid assets.",
    bullishSignals: ["Developer activity remains present", "Network metrics are still supportive enough for risk-managed exposure"],
    bearishSignals: ["Valuation may not be deeply discounted", "Mid-cap assets remain more fragile than large-cap leaders"],
  };
}

export function fallbackMarketIntelligence(input: {
  symbol: string;
  price: PriceAnalysis;
  candles: CandlesAnalysis;
  news: NewsAnalysis;
  fundamentals: FinancialsAnalysis;
}): Pick<MarketIntelligence, "symbol" | "marketBias" | "confidence" | "summary"> {
  let score = 0;
  if (input.price.trend === "bullish") score += 1;
  if (input.candles.trend === "uptrend") score += 1;
  if (input.news.sentiment === "positive") score += 1;
  if (input.fundamentals.fundamentalStrength === "strong") score += 1;

  const marketBias = score >= 3 ? "bullish" : score <= 1 ? "bearish" : "neutral";
  const confidence = score >= 3 ? 0.72 : score <= 1 ? 0.38 : 0.56;

  return {
    symbol: input.symbol,
    marketBias,
    confidence,
    summary:
      marketBias === "bullish"
        ? `${input.symbol} has the clearest constructive setup across momentum, sentiment, and fundamentals.`
        : marketBias === "bearish"
          ? `${input.symbol} lacks enough positive alignment to justify aggressive positioning.`
          : `${input.symbol} has mixed inputs, so any exposure should stay selective and risk-aware.`,
  };
}

export function fallbackRiskAssessment(input: {
  riskLevel: string;
  marketIntel: MarketIntelligence;
  preferredMarkets: string[];
}): RiskAssessment {
  const base = input.riskLevel === "low" ? "low" : input.riskLevel === "high" ? "high" : "medium";
  const volatilityRisk = input.marketIntel.marketBias === "bullish" ? "medium" : "high";
  const liquidationRisk = input.preferredMarkets.includes("futures") ? "high" : base;
  const drawdownRisk = input.marketIntel.marketBias === "bearish" ? "high" : base;

  return {
    overallRisk: base,
    volatilityRisk,
    liquidationRisk,
    drawdownRisk,
    sizingGuidance: input.riskLevel === "low" ? "Favor smaller spot exposure and a larger defensive sleeve." : "Use moderate position sizing and avoid oversized leverage.",
    safeAllocationRange: input.riskLevel === "low" ? "10-20% tactical capital" : input.riskLevel === "high" ? "25-40% tactical capital" : "15-30% tactical capital",
    summary: "Risk should remain tightly managed, especially if the plan includes tactical futures exposure.",
    warnings: [
      "Avoid concentrated leverage in a short time horizon.",
      "Preserve some reserve capital for unexpected market reversal.",
    ],
  };
}

export function fallbackOpportunityReport(input: {
  preferredMarkets: string[];
  symbols: string[];
  marketIntel: MarketIntelligence;
  risk: RiskAssessment;
}): OpportunityReport {
  const opportunities = [
    {
      symbol: input.marketIntel.symbol,
      market: "crypto" as const,
      setup: "spot-long" as const,
      conviction: input.marketIntel.marketBias === "bullish" ? 0.74 : 0.52,
      reason: "Spot exposure offers the cleanest risk-adjusted expression of the current signal.",
    },
    {
      symbol: "USDC Yield",
      market: "stable-yield" as const,
      setup: "yield" as const,
      conviction: input.risk.overallRisk === "low" ? 0.72 : 0.61,
      reason: "A stable-yield sleeve helps preserve capital while still putting idle funds to work.",
    },
    {
      symbol: input.marketIntel.symbol,
      market: "futures" as const,
      setup: (input.marketIntel.marketBias === "bearish" ? "futures-short" : "futures-long") as "futures-short" | "futures-long",
      conviction: input.risk.liquidationRisk === "high" ? 0.44 : 0.58,
      reason: "Futures can add tactical upside, but should remain tightly sized and controlled.",
    },
  ].filter((item) => input.preferredMarkets.includes(item.market));

  const best = opportunities[0] ?? {
    symbol: input.symbols[0] ?? "BTC",
    market: "crypto" as const,
    setup: "wait" as const,
    conviction: 0.5,
    reason: "No preferred market offered a clearly superior tactical edge.",
  };

  return {
    bestMarket: best.market,
    opportunities: opportunities.length ? opportunities : [best],
    summary: `The best current fit is ${best.market}, led by ${best.symbol} with a ${best.setup} style setup.`,
  };
}

export function fallbackStrategyDecision(input: {
  capital: number;
  marketIntel: MarketIntelligence;
  opportunities: OpportunityReport;
  risk: RiskAssessment;
}): StrategyDecision {
  const recommendedMarket = input.opportunities.bestMarket;
  const action = input.marketIntel.marketBias === "bullish" ? "BUY" : input.marketIntel.marketBias === "bearish" ? "AVOID" : "HOLD";
  const confidence = input.marketIntel.marketBias === "bullish" ? 0.73 : input.marketIntel.marketBias === "bearish" ? 0.42 : 0.58;
  const expectedROI = action === "BUY" ? "+8.5%" : action === "HOLD" ? "+3.0%" : "+0.5%";

  return {
    action,
    confidence,
    suggestedAllocation: action === "BUY" ? "Deploy 50-60% now and keep the remainder defensive." : "Stay selective and keep a large reserve until the signal improves.",
    expectedROI,
    reasoning: `${input.marketIntel.symbol} remains the strongest anchor for the plan, but risk controls matter more than aggressiveness for this setup.`,
    keyFactors: [
      `Market bias is ${input.marketIntel.marketBias}`,
      `Best market is ${recommendedMarket}`,
      `Overall risk profile is ${input.risk.overallRisk}`,
    ],
    risks: input.risk.warnings,
    bullishSignals: [
      ...input.marketIntel.price.bullishSignals.slice(0, 1),
      ...input.marketIntel.news.bullishSignals.slice(0, 1),
      ...input.marketIntel.fundamentals.bullishSignals.slice(0, 1),
    ],
    bearishSignals: [
      ...input.marketIntel.price.bearishSignals.slice(0, 1),
      ...input.marketIntel.news.bearishSignals.slice(0, 1),
    ],
    allocationPlan: [
      { sleeve: `${input.marketIntel.symbol} Core`, weight: input.risk.overallRisk === "low" ? "35%" : "45%", rationale: "Primary directional sleeve based on the strongest opportunity." },
      { sleeve: "Stable Yield", weight: input.risk.overallRisk === "low" ? "45%" : "30%", rationale: "Defensive reserve that still keeps idle capital productive." },
      { sleeve: "Tactical Cash / Futures", weight: input.risk.overallRisk === "low" ? "20%" : "25%", rationale: "Optional tactical sleeve with tighter controls." },
    ],
    recommendedMarket,
  };
}

export function fallbackPaperTradePlan(input: {
  strategy: StrategyDecision;
  marketIntel: MarketIntelligence;
  capital: number;
}): PaperTradePlan {
  const entry = input.marketIntel.price.currentPrice;
  const stopLoss = input.marketIntel.candles.support;
  const takeProfit = input.marketIntel.candles.resistance;
  const positionSize = Math.round(input.capital * 0.35);

  return {
    mode: "paper-trade",
    instrument: `${input.marketIntel.symbol}-USD`,
    marketType: input.strategy.recommendedMarket === "futures" ? "perpetual" : input.strategy.recommendedMarket === "rwa" ? "rwa" : input.strategy.recommendedMarket === "stable-yield" ? "yield" : "spot",
    action: input.strategy.action === "AVOID" ? "WAIT" : input.strategy.recommendedMarket === "futures" ? "LONG" : "BUY",
    entry: `Enter near ${entry.toLocaleString()}`,
    stopLoss: `${stopLoss.toLocaleString()}`,
    takeProfit: `${takeProfit.toLocaleString()}`,
    positionSize: `$${positionSize} notional`,
    projectedPnl: input.strategy.expectedROI,
    thesis: input.strategy.reasoning,
    exitCriteria: [
      "Reduce exposure if price loses structural support.",
      "Take partial profits near projected resistance or target.",
      "Stand down if the market intelligence turns sharply negative.",
    ],
  };
}
