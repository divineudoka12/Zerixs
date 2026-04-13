import { decodePaymentResponseHeader } from "@x402/fetch";
function findReference(value) {
    if (!value || typeof value !== "object") {
        return null;
    }
    const record = value;
    const candidateKeys = [
        "txHash",
        "transactionHash",
        "hash",
        "id",
        "paymentId",
        "reference",
        "settlementId",
        "tx",
    ];
    for (const key of candidateKeys) {
        const candidate = record[key];
        if (typeof candidate === "string" && candidate.trim().length > 0) {
            return candidate;
        }
    }
    for (const nested of Object.values(record)) {
        const found = findReference(nested);
        if (found) {
            return found;
        }
    }
    return null;
}
function compactJson(value) {
    try {
        const serialized = JSON.stringify(value);
        if (!serialized)
            return null;
        return serialized.length > 180 ? `${serialized.slice(0, 177)}...` : serialized;
    }
    catch {
        return null;
    }
}
export function extractPaymentReference(response) {
    const direct = response.headers.get("PAYMENT-RESPONSE") ??
        response.headers.get("payment-response") ??
        response.headers.get("X-PAYMENT-RESPONSE") ??
        response.headers.get("x-payment-response") ??
        response.headers.get("X-PAYMENT") ??
        response.headers.get("x-payment");
    if (!direct) {
        return null;
    }
    try {
        const decoded = decodePaymentResponseHeader(direct);
        return findReference(decoded) ?? compactJson(decoded) ?? direct;
    }
    catch {
        return direct;
    }
}
