import { logAction, logPayment, logRevenue } from "../utils/logger.js";
import { extractPaymentReference } from "../utils/paymentReference.js";
const PRICE_USDC = "0.012";
export async function financialsAgent(input) {
    const endpoint = `${input.baseUrl}/financials/${encodeURIComponent(input.symbol)}`;
    logAction({
        agent: "Financials Agent",
        type: "fetch",
        summary: `Calling paid financials server for ${input.symbol} and paying ${PRICE_USDC} USDC`,
    });
    const response = await input.payingFetch(endpoint);
    if (!response.ok) {
        throw new Error(`Financials Agent failed with ${response.status} ${response.statusText}`);
    }
    const payload = (await response.json());
    logPayment({
        agent: "Financials Agent",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
        txRef: extractPaymentReference(response),
    });
    logRevenue({
        service: "Financials Service",
        sourceAgent: input.sourceAgent ?? "Market Intelligence Agent",
        endpoint,
        amount: payload.price_usd ?? PRICE_USDC,
    });
    logAction({
        agent: "Financials Agent",
        type: "analyze",
        summary: `Groq: ${payload.data.fundamentalStrength} fundamentals, ${payload.data.networkHealth} network health`,
        data: payload.data,
    });
    return payload;
}
