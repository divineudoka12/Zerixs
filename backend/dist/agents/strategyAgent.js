import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
const PRICE_USDC = "0.024";
export async function strategyAgent(input) {
    const endpoint = `${input.baseUrl}/strategy`;
    logAction({
        agent: "Strategy Agent",
        type: "fetch",
        summary: `Calling paid strategy server and paying ${PRICE_USDC} USDC`,
    });
    const response = await input.payingFetch(endpoint, {
        method: "POST",
        headers: {
            "content-type": "application/json",
        },
        body: JSON.stringify(input.payload),
    });
    if (!response.ok) {
        throw new Error(`Strategy Agent failed with ${response.status} ${response.statusText}`);
    }
    const payload = (await response.json());
    logPayment({
        agent: "Strategy Agent",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
        txRef: extractPaymentReference(response),
    });
    logRevenue({
        service: "Strategy Service",
        sourceAgent: input.sourceAgent ?? "Orchestrator",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
    });
    logAction({
        agent: "Strategy Agent",
        type: "decide",
        summary: `Groq decision: ${payload.data.action} | Confidence: ${Math.round(payload.data.confidence * 100)}%`,
        data: payload.data,
    });
    return payload;
}
