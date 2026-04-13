import "dotenv/config";
import axios from "axios";
import cors from "cors";
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { createFacilitatorClient } from "../utils/facilitator.js";
const app = express();
const NETWORK = (process.env.NETWORK ?? "stellar:testnet");
const PORT = Number.parseInt(process.env.MARKET_DATA_SERVER_PORT ?? "3002", 10);
const PAY_TO = process.env.MARKET_DATA_AGENT_ADDRESS ?? process.env.FINANCIALS_AGENT_ADDRESS;
const COINGECKO_API_BASE = process.env.COINGECKO_API_BASE ?? "https://api.coingecko.com/api/v3";
const COINDESK_RSS_URL = process.env.CRYPTO_NEWS_RSS_URL ?? "https://www.coindesk.com/arc/outboundfeeds/rss/";
if (!PAY_TO) {
    throw new Error("Missing MARKET_DATA_AGENT_ADDRESS or FINANCIALS_AGENT_ADDRESS");
}
function getCoinGeckoId(symbol) {
    switch (symbol.toUpperCase()) {
        case "BTC":
            return "bitcoin";
        case "ETH":
            return "ethereum";
        case "SOL":
            return "solana";
        case "XLM":
            return "stellar";
        case "USDC":
            return "usd-coin";
        default:
            return "bitcoin";
    }
}
function buildQuote(symbol) {
    const base = symbol === "BTC" ? 64520 : symbol === "XLM" ? 0.124 : symbol === "ETH" ? 3180 : 112.5;
    const change = symbol === "BTC" ? 2.3 : symbol === "XLM" ? 1.1 : symbol === "ETH" ? 1.7 : 0.8;
    return {
        symbol: `${symbol}-USD`,
        price: base,
        change24hPercent: change,
        volume24h: symbol === "BTC" ? 38400000000 : symbol === "ETH" ? 17400000000 : 240000000,
        source: "zerixs-market-data-fallback",
    };
}
function buildCandles(symbol, limit) {
    const base = symbol === "BTC" ? 63800 : symbol === "XLM" ? 0.118 : 110;
    const candles = Array.from({ length: limit }, (_, index) => {
        const drift = index * (symbol === "BTC" ? 18 : 0.0012);
        const noise = (index % 4) * (symbol === "BTC" ? 12 : 0.0004);
        const open = base + drift;
        const close = open + noise + (index % 2 === 0 ? 8 : -3);
        const high = Math.max(open, close) + (symbol === "BTC" ? 16 : 0.0006);
        const low = Math.min(open, close) - (symbol === "BTC" ? 14 : 0.0005);
        return {
            open: Number(open.toFixed(symbol === "BTC" ? 2 : 6)),
            close: Number(close.toFixed(symbol === "BTC" ? 2 : 6)),
            high: Number(high.toFixed(symbol === "BTC" ? 2 : 6)),
            low: Number(low.toFixed(symbol === "BTC" ? 2 : 6)),
            volume: 1000 + index * 75,
        };
    });
    return {
        symbol: `${symbol}-USD`,
        interval: "1h",
        candles,
        source: "zerixs-market-data-fallback",
    };
}
function buildNews(topic) {
    return {
        topic,
        articles: [
            {
                title: "Institutional demand remains concentrated in liquid crypto majors",
                summary: "Large-cap names continue to attract cautious inflows despite macro uncertainty.",
            },
            {
                title: "Tokenized finance tooling keeps expanding across payment and settlement flows",
                summary: "Stablecoin and payment infrastructure improvements are supporting the broader market narrative.",
            },
            {
                title: "Short-duration traders stay selective as leverage conditions tighten",
                summary: "Risk appetite is constructive but still disciplined.",
            },
        ],
        source: "zerixs-market-data-fallback",
    };
}
async function fetchLiveQuote(symbol) {
    const coinId = getCoinGeckoId(symbol);
    const response = await axios.get(`${COINGECKO_API_BASE}/simple/price`, {
        params: {
            ids: coinId,
            vs_currencies: "usd",
            include_24hr_change: true,
            include_24hr_vol: true,
        },
        timeout: 9000,
        headers: {
            accept: "application/json",
        },
    });
    const row = response.data?.[coinId];
    if (!row?.usd) {
        throw new Error(`CoinGecko quote missing data for ${symbol}`);
    }
    return {
        symbol: `${symbol}-USD`,
        price: Number(row.usd),
        change24hPercent: Number((row.usd_24h_change ?? 0).toFixed?.(2) ?? row.usd_24h_change ?? 0),
        volume24h: Number(row.usd_24h_vol ?? 0),
        source: "coingecko",
    };
}
async function fetchLiveCandles(symbol, limit) {
    const coinId = getCoinGeckoId(symbol);
    const response = await axios.get(`${COINGECKO_API_BASE}/coins/${coinId}/market_chart`, {
        params: {
            vs_currency: "usd",
            days: 2,
            interval: "hourly",
        },
        timeout: 9000,
        headers: {
            accept: "application/json",
        },
    });
    const prices = Array.isArray(response.data?.prices) ? response.data.prices : [];
    const volumes = Array.isArray(response.data?.total_volumes) ? response.data.total_volumes : [];
    if (prices.length < 4) {
        throw new Error(`CoinGecko candles missing data for ${symbol}`);
    }
    const sliced = prices.slice(-Math.max(12, Math.min(limit, 48)));
    const candles = sliced.map((pricePoint, index, array) => {
        const previous = array[Math.max(0, index - 1)]?.[1] ?? pricePoint[1];
        const next = array[Math.min(array.length - 1, index + 1)]?.[1] ?? pricePoint[1];
        const open = previous;
        const close = pricePoint[1];
        const high = Math.max(open, close, next);
        const low = Math.min(open, close, next);
        return {
            open: Number(open.toFixed(6)),
            close: Number(close.toFixed(6)),
            high: Number(high.toFixed(6)),
            low: Number(low.toFixed(6)),
            volume: Number((volumes[prices.length - sliced.length + index]?.[1] ?? 0).toFixed(2)),
        };
    });
    return {
        symbol: `${symbol}-USD`,
        interval: "1h",
        candles,
        source: "coingecko",
    };
}
function stripXml(value) {
    return value
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
async function fetchLiveNews(topic) {
    const response = await axios.get(COINDESK_RSS_URL, {
        timeout: 9000,
        responseType: "text",
        headers: {
            accept: "application/rss+xml, application/xml, text/xml",
        },
    });
    const xml = String(response.data ?? "");
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8);
    if (matches.length === 0) {
        throw new Error("RSS feed returned no items");
    }
    const articles = matches.map((match) => {
        const block = match[1];
        const title = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "Market headline";
        const summary = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ??
            block.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/i)?.[1] ??
            "No summary available.";
        return {
            title: stripXml(title),
            summary: stripXml(summary).slice(0, 280),
        };
    });
    return {
        topic,
        articles,
        source: "coindesk-rss",
    };
}
app.use(cors());
app.use(express.json());
app.use(paymentMiddlewareFromConfig({
    "GET /market/quote/:symbol": {
        accepts: { scheme: "exact", price: "$0.010", network: NETWORK, payTo: PAY_TO },
    },
    "GET /market/candles/:symbol": {
        accepts: { scheme: "exact", price: "$0.010", network: NETWORK, payTo: PAY_TO },
    },
    "GET /market/news/:topic": {
        accepts: { scheme: "exact", price: "$0.010", network: NETWORK, payTo: PAY_TO },
    },
}, createFacilitatorClient(), [{ network: NETWORK, server: new ExactStellarScheme() }]));
app.get("/market/quote/:symbol", async (req, res) => {
    const symbol = String(req.params.symbol ?? "BTC").toUpperCase();
    try {
        const data = await fetchLiveQuote(symbol);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data });
    }
    catch (error) {
        console.warn(`[MARKET DATA] Quote fallback for ${symbol}: ${error instanceof Error ? error.message : "unknown error"}`);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data: buildQuote(symbol) });
    }
});
app.get("/market/candles/:symbol", async (req, res) => {
    const symbol = String(req.params.symbol ?? "BTC").toUpperCase();
    const limit = Number.parseInt(String(req.query.limit ?? "48"), 10);
    try {
        const data = await fetchLiveCandles(symbol, limit);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data });
    }
    catch (error) {
        console.warn(`[MARKET DATA] Candles fallback for ${symbol}: ${error instanceof Error ? error.message : "unknown error"}`);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data: buildCandles(symbol, Math.max(12, Math.min(limit, 48))) });
    }
});
app.get("/market/news/:topic", async (req, res) => {
    const topic = String(req.params.topic ?? "blockchain").toLowerCase();
    try {
        const data = await fetchLiveNews(topic);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data });
    }
    catch (error) {
        console.warn(`[MARKET DATA] News fallback for ${topic}: ${error instanceof Error ? error.message : "unknown error"}`);
        res.json({ network: "testnet", paid: true, price_usd: "0.010", data: buildNews(topic) });
    }
});
app.get("/", (_req, res) => {
    res.json({ ok: true, service: "market-data-server", network: NETWORK, port: PORT });
});
export function startMarketDataServer() {
    return app.listen(PORT, () => {
        console.log(`Market data x402 server listening on http://localhost:${PORT}`);
    });
}
