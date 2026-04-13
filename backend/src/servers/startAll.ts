import { startFinancialsServer } from "./financialsServer.js";
import { startMarketDataServer } from "./marketDataServer.js";
import { startOpportunityServer } from "./opportunityServer.js";
import { startPaperTradeServer } from "./paperTradeServer.js";
import { startRiskServer } from "./riskServer.js";
import { startStrategyServer } from "./strategyServer.js";

startMarketDataServer();
startFinancialsServer();
startRiskServer();
startOpportunityServer();
startStrategyServer();
startPaperTradeServer();
