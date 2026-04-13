import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
const PRICE_USDC = "0.010";
export async function riskAgent(input) {
    const endpoint = `${input.baseUrl}/risk`;
    logAction({
        agent: "Risk Agent",
        type: "fetch",
        summary: `Buying paid risk analysis for ${input.payload.marketIntel.data.symbol}`,
    });
    const response = await input.payingFetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input.payload),
    });
    if (!response.ok) {
        throw new Error(`Risk Agent failed with ${response.status} ${response.statusText}`);
    }
    const payload = (await response.json());
    logPayment({
        agent: "Risk Agent",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
        txRef: extractPaymentReference(response),
    });
    logRevenue({
        service: "Risk Service",
        sourceAgent: input.sourceAgent ?? "Orchestrator",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
    });
    logAction({
        agent: "Risk Agent",
        type: "analyze",
        summary: `Risk profile: ${payload.data.overallRisk} overall risk`,
        data: payload.data,
    });
    return payload;
}
