import { startFinancialsServer } from "./servers/financialsServer.js";
import { startMarketDataServer } from "./servers/marketDataServer.js";
import { startOpportunityServer } from "./servers/opportunityServer.js";
import { startPaperTradeServer } from "./servers/paperTradeServer.js";
import { startRiskServer } from "./servers/riskServer.js";
import { startStrategyServer } from "./servers/strategyServer.js";
import "./orchestrator.js";

startMarketDataServer();
startFinancialsServer();
startRiskServer();
startOpportunityServer();
startStrategyServer();
startPaperTradeServer();
