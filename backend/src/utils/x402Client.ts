import { x402Client, x402HTTPClient } from "@x402/fetch";
import { createEd25519Signer, getNetworkPassphrase } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import { Transaction, TransactionBuilder } from "@stellar/stellar-sdk";

type StellarNetworkId = `${string}:${string}`;

const DEFAULT_NETWORK = (process.env.NETWORK ?? "stellar:testnet") as StellarNetworkId;
const DEFAULT_RPC_URL = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";

export function createX402Client(privateKey: string, options?: { network?: StellarNetworkId; rpcUrl?: string }) {
  const network = options?.network ?? DEFAULT_NETWORK;
  const rpcUrl = options?.rpcUrl ?? DEFAULT_RPC_URL;

  const signer = createEd25519Signer(privateKey, network);
  const client = new x402Client().register("stellar:*", new ExactStellarScheme(signer, { url: rpcUrl }));
  const httpClient = new x402HTTPClient(client);

  async function payingFetch(url: string, requestOptions: RequestInit = {}): Promise<Response> {
    const firstTry = await fetch(url, requestOptions);
    if (firstTry.status !== 402) {
      return firstTry;
    }

    const paymentRequired = httpClient.getPaymentRequiredResponse((name) => firstTry.headers.get(name));
    let paymentPayload = await client.createPaymentPayload(paymentRequired);

    const networkPassphrase = getNetworkPassphrase(network);
    const tx = new Transaction(paymentPayload.payload.transaction as string, networkPassphrase);
    const sorobanData = tx.toEnvelope().v1()?.tx()?.ext()?.sorobanData();

    if (sorobanData) {
      paymentPayload = {
        ...paymentPayload,
        payload: {
          ...paymentPayload.payload,
          transaction: TransactionBuilder.cloneFrom(tx, {
            fee: "1",
            sorobanData,
            networkPassphrase,
          })
            .build()
            .toXDR(),
        },
      };
    }

    const paymentHeaders = httpClient.encodePaymentSignatureHeader(paymentPayload);
    return fetch(url, {
      ...requestOptions,
      headers: {
        ...(requestOptions.headers ?? {}),
        ...paymentHeaders,
      },
    });
  }

  return {
    payingFetch,
    signerAddress: signer.address,
  };
}
