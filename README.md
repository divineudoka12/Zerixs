# Zerixs

Goal-based autonomous financial agent network on Stellar.

Zerixs lets a user set a capital goal, risk profile, and time horizon, then coordinates a network of paid specialist agents that buy intelligence, sell analysis, and return a transparent financial plan. Payments between agents are handled through x402 on Stellar testnet.

## Quick Judge Links

- Demo video: `ADD_YOUR_VIDEO_LINK`
- Public repo: `ADD_YOUR_GITHUB_LINK`
- Frontend app: local demo at `http://localhost:3000`
- Backend API: local demo at `http://localhost:3001`
- Stellar proof: see [Stellar Testnet Interaction](#stellar-testnet-interaction)

## Submission Snapshot

- Track fit: agents that `buy`, `sell`, `coordinate`, and `earn`
- Core user story: a busy worker sets a money goal and Zerixs builds a plan
- Payment rail: x402 on Stellar testnet
- AI provider: Groq
- Trade execution: paper-trade / simulated execution plan
- Proof of spend from successful run: `0.0610 USDC` across `4` paid agent services

## The Problem

Most financial AI demos are just chat wrappers around data. They can explain markets, but they do not act economically.

Zerixs is built around a different idea: agents should be able to pay for useful services, coordinate specialized intelligence, and expose a visible payment trail to the user. That makes the system much closer to a real agent economy than a generic finance chatbot.

## What Zerixs Does

1. The user opens the dashboard and sets a goal.
2. Zerixs starts an agent session.
3. The orchestrator pays specialist services through x402 on Stellar testnet.
4. The user sees:
   - paid agent flow
   - total spend
   - payment count
   - settlement reference when available
   - final strategy
   - optional paper-trade plan

## Why This Fits The Hackathon

Zerixs directly maps to the hackathon theme:

- `Buy`: the orchestrator pays for market data, financials, risk analysis, opportunity ranking, and strategy synthesis.
- `Sell`: each specialist agent exposes a paid x402 endpoint.
- `Coordinate`: the orchestrator sequences the agent network and combines the outputs into one result.
- `Earn`: internal services record revenue earned from orchestrator requests.

This means Zerixs is not just an AI finance interface. It is an agent-to-agent financial service network.

## Architecture

### High-level flow

```text
User sets goal
    ↓
Orchestrator Agent
    ↓
Market Data Service + Financials Service
    ↓
Risk Service
    ↓
Opportunity Service
    ↓
Strategy Service
    ↓
Optional Paper Trade Service
    ↓
Final plan + audit trail + service earnings
```

### Services

- Market Data Service
- Financials Service
- Risk Service
- Opportunity Service
- Strategy Service
- Paper Trade Service
- Orchestrator

## Repo Structure

```text
zerixs/
├── README.md
├── backend/
└── frontend/
```

- [backend](./backend): x402 services, orchestrator, Stellar integration, Groq agent logic
- [frontend](./frontend): dashboard, goal intake flow, live agent flow, audit and results UI

## Stellar Testnet Interaction

Zerixs uses real x402 payment flows on Stellar testnet.

The orchestrator wallet signs payment payloads and pays local x402-protected services. Those services are configured with Stellar x402 middleware and a facilitator client, which verifies and settles the payment flow on Stellar testnet.

### What Zerixs does on Stellar

- submits Stellar testnet-backed x402 payment requests
- consumes the paid service response inside the app workflow
- records payment events in the audit log
- records service earnings for each paid call

### Successful run proof

From a successful run:

- total paid spend: `0.0610 USDC`
- paid services completed: `4`
- services paid:
  - Financials Service
  - Risk Service
  - Opportunity Service
  - Strategy Service

Example backend proof from the run:

```txt
[PAYMENT] Financials Agent -> http://localhost:3003/financials/BTC | 0.0120 USDC
[PAYMENT] Risk Agent -> http://localhost:3005/risk | 0.0100 USDC
[PAYMENT] Opportunity Agent -> http://localhost:3006/opportunities | 0.0150 USDC
[PAYMENT] Strategy Agent -> http://localhost:3004/strategy | 0.0240 USDC
```

Example app outcome from the same run:

```txt
agentCost: 0.0610
paymentsCount: 4
```

Note:

- the UI currently shows payment count and total spend reliably
- settlement references are captured when the response includes a usable payment response payload
- trade execution itself is still simulated

## What Is Real vs Simulated

### Real

- x402-protected services
- Stellar testnet payment flow
- paid agent-to-agent workflow
- Groq-based analysis
- local paid market-data service
- service earnings audit trail

### Simulated / MVP tradeoffs

- final trade execution is paper-traded, not live-traded
- market-data service uses live upstream sources where available, with graceful fallback when unavailable
- some agent reasoning paths fall back safely if provider quota or upstream availability becomes an issue

## Screenshots

Add your best screenshots here before submission.

Suggested screenshots:

1. Goal intake screen
2. Live agent flow while payments are happening
3. Completed dashboard showing:
   - total spent
   - payment count
   - recent payments
   - final strategy

## Demo Flow

The strongest 2-3 minute judge demo is:

1. Open Zerixs
2. Set a goal like:
   - “Grow my capital while I work a 9 to 5”
3. Submit the goal
4. Show the live agent flow
5. Point out:
   - x402 payment flow
   - Stellar testnet badge
   - spend increasing
   - paid specialist services
6. Show the final strategy and audit trail
7. Close by explaining:
   - Zerixs is an agent economy, not just a finance chatbot

## Tech Stack

- Next.js
- TypeScript
- Node.js
- Express
- Groq
- x402
- Stellar testnet
- OpenZeppelin facilitator

## Local Setup

### Backend

From `backend`:

```bash
npm install
npm run dev
```

### Frontend

From `frontend`:

```bash
npm install
npm run dev
```

### Open the app

```txt
http://localhost:3000
```

## Environment

The backend expects:

- Groq API key
- Stellar testnet payer secret
- agent recipient addresses
- facilitator URL and API key

Do not commit real secrets.

## Limitations

- Zerixs currently stops at planning and paper-trade output, not live execution
- settlement references depend on what the payment response exposes
- the current MVP is strongest as a demo of paid agent coordination on Stellar

## Why Zerixs Is Different

- It is goal-first, not ticker-first
- It is built as an agent network, not a single assistant
- Payments are part of the product logic
- The user sees both the financial result and the economic trail behind it

## Roadmap

- stronger settlement reference display
- richer upstream market-data providers
- real execution integrations
- stronger onchain policy controls and user safeguards

## License

Add your license here if you want one included in the repo.
