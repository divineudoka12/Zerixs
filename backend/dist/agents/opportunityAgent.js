import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
const PRICE_USDC = "0.015";
export async function opportunityAgent(input) {
    const endpoint = `${input.baseUrl}/opportunities`;
    logAction({
        agent: "Opportunity Agent",
        type: "fetch",
        summary: "Buying paid opportunity ranking",
    });
    const response = await input.payingFetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input.payload),
    });
    if (!response.ok) {
        throw new Error(`Opportunity Agent failed with ${response.status} ${response.statusText}`);
    }
    const payload = (await response.json());
    logPayment({
        agent: "Opportunity Agent",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
        txRef: extractPaymentReference(response),
    });
    logRevenue({
        service: "Opportunity Service",
        sourceAgent: input.sourceAgent ?? "Orchestrator",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
    });
    logAction({
        agent: "Opportunity Agent",
        type: "analyze",
        summary: `Top market: ${payload.data.bestMarket}`,
        data: payload.data,
    });
    return payload;
}
