import { HTTPFacilitatorClient } from "@x402/core/server";
export function createFacilitatorClient() {
    const url = process.env.FACILITATOR_URL ?? "https://channels.openzeppelin.com/x402/testnet";
    const apiKey = process.env.FACILITATOR_API_KEY;
    if (!apiKey) {
        throw new Error("Missing FACILITATOR_API_KEY");
    }
    return new HTTPFacilitatorClient({
        url,
        createAuthHeaders: async () => {
            const headers = { Authorization: `Bearer ${apiKey}` };
            return {
                verify: headers,
                settle: headers,
                supported: headers,
            };
        },
    });
}
