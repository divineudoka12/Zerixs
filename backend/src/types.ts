export type ActionType = "dispatch" | "fetch" | "analyze" | "decide" | "complete";

export interface PaymentLogEntry {
  id: number;
  at: string;
  agent: string;
  endpoint: string;
  amount: string;
  txRef: string | null;
}

export interface ActionLogEntry {
  id: number;
  at: string;
  agent: string;
  type: ActionType;
  summary: string;
  data: unknown;
}

export interface RevenueLogEntry {
  id: number;
  at: string;
  service: string;
  sourceAgent: string;
  endpoint: string;
  amount: string;
}

export interface ServiceEarnings {
  service: string;
  totalEarned: string;
}

export interface SessionOutcome {
  goal: string;
  capital: number;
  riskLevel: string;
  timeHorizon: string;
  preferredMarkets: string[];
  strategy: StrategyDecision | null;
  paperTrade: PaperTradePlan | null;
  estimatedReturn: number;
  estimatedROI: string;
  agentCost: string;
  netAfterAgentCost: number;
  elapsedSeconds: number;
  paymentsCount: number;
  serviceEarnings: ServiceEarnings[];
}

export interface AuditSnapshot {
  payments: PaymentLogEntry[];
  actions: ActionLogEntry[];
  revenues: RevenueLogEntry[];
  serviceEarnings: ServiceEarnings[];
  outcome: SessionOutcome | null;
  totalSpent: string;
}

export interface SessionRequest {
  goal: string;
  capital: number;
  riskLevel: "low" | "medium" | "high";
  timeHorizon: string;
  preferredMarkets: Array<"crypto" | "rwa" | "futures" | "stable-yield">;
  mode: "research" | "paper-trade";
  symbols: string[];
}

export interface X402Envelope<T = unknown> {
  network?: string;
  paid?: boolean;
  price_usd?: string;
  data: T;
}

export interface PriceAnalysis {
  trend: "bullish" | "bearish" | "neutral";
  momentum: "strong" | "moderate" | "weak";
  currentPrice: number;
  priceChange24h: number;
  summary: string;
  bullishSignals: string[];
  bearishSignals: string[];
}

export interface CandlesAnalysis {
  trend: "uptrend" | "downtrend" | "sideways";
  strength: "strong" | "moderate" | "weak";
  pattern: string;
  support: number;
  resistance: number;
  summary: string;
  bullishSignals: string[];
  bearishSignals: string[];
}

export interface NewsAnalysis {
  sentiment: "positive" | "negative" | "neutral";
  score: number;
  keyThemes: string[];
  marketImpact: "high" | "medium" | "low";
  summary: string;
  bullishSignals: string[];
  bearishSignals: string[];
}

export interface FinancialsAnalysis {
  fundamentalStrength: "strong" | "moderate" | "weak";
  nvtSignal: "undervalued" | "fairly valued" | "overvalued";
  networkHealth: "healthy" | "moderate" | "declining";
  summary: string;
  bullishSignals: string[];
  bearishSignals: string[];
}

export interface MarketIntelligence {
  symbol: string;
  price: PriceAnalysis;
  candles: CandlesAnalysis;
  news: NewsAnalysis;
  fundamentals: FinancialsAnalysis;
  marketBias: "bullish" | "bearish" | "neutral";
  confidence: number;
  summary: string;
}

export interface RiskAssessment {
  overallRisk: "low" | "medium" | "high";
  volatilityRisk: "low" | "medium" | "high";
  liquidationRisk: "low" | "medium" | "high";
  drawdownRisk: "low" | "medium" | "high";
  sizingGuidance: string;
  safeAllocationRange: string;
  summary: string;
  warnings: string[];
}

export interface OpportunityIdea {
  symbol: string;
  market: "crypto" | "rwa" | "futures" | "stable-yield";
  setup: "spot-long" | "futures-long" | "futures-short" | "yield" | "wait";
  conviction: number;
  reason: string;
}

export interface OpportunityReport {
  bestMarket: "crypto" | "rwa" | "futures" | "stable-yield";
  opportunities: OpportunityIdea[];
  summary: string;
}

export interface AgentResult<TAnalysis, TRaw = unknown> extends X402Envelope<TAnalysis> {
  rawData?: TRaw;
  meta?: {
    fallbackUsed?: boolean;
    fallbackReason?: string;
    source?: string;
  };
}

export interface StrategyDecision {
  action: "BUY" | "HOLD" | "AVOID";
  confidence: number;
  suggestedAllocation: string;
  expectedROI: string;
  reasoning: string;
  keyFactors: string[];
  risks: string[];
  bullishSignals: string[];
  bearishSignals: string[];
  allocationPlan: Array<{
    sleeve: string;
    weight: string;
    rationale: string;
  }>;
  recommendedMarket: "crypto" | "rwa" | "futures" | "stable-yield";
}

export interface PaperTradePlan {
  mode: "paper-trade";
  instrument: string;
  marketType: "spot" | "perpetual" | "rwa" | "yield";
  action: "LONG" | "SHORT" | "BUY" | "WAIT";
  entry: string;
  stopLoss: string;
  takeProfit: string;
  positionSize: string;
  projectedPnl: string;
  thesis: string;
  exitCriteria: string[];
}
