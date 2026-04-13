import type {
  ActionLogEntry,
  ActionType,
  AuditSnapshot,
  PaymentLogEntry,
  RevenueLogEntry,
  ServiceEarnings,
  SessionOutcome,
} from "../types.js";

const state: {
  payments: PaymentLogEntry[];
  actions: ActionLogEntry[];
  revenues: RevenueLogEntry[];
  outcome: SessionOutcome | null;
} = {
  payments: [],
  actions: [],
  revenues: [],
  outcome: null,
};

function now(): string {
  return new Date().toISOString();
}

function asFixedAmount(value: string | number | undefined | null): string {
  const parsed = typeof value === "number" ? value : Number.parseFloat(value ?? "0");
  return Number.isFinite(parsed) ? parsed.toFixed(4) : "0.0000";
}

export function logPayment(input: {
  agent: string;
  endpoint: string;
  amount: string | number;
  txRef?: string | null;
}): PaymentLogEntry {
  const entry: PaymentLogEntry = {
    id: state.payments.length + 1,
    at: now(),
    agent: input.agent,
    endpoint: input.endpoint,
    amount: asFixedAmount(input.amount),
    txRef: input.txRef ?? null,
  };

  state.payments.push(entry);
  console.log(
    `[PAYMENT] ${entry.at} | ${entry.agent} -> ${entry.endpoint} | ${entry.amount} USDC${entry.txRef ? ` | ${entry.txRef}` : ""}`,
  );
  return entry;
}

export function logAction(input: {
  agent: string;
  type: ActionType;
  summary: string;
  data?: unknown;
}): ActionLogEntry {
  const entry: ActionLogEntry = {
    id: state.actions.length + 1,
    at: now(),
    agent: input.agent,
    type: input.type,
    summary: input.summary,
    data: input.data ?? null,
  };

  state.actions.push(entry);
  console.log(`[ACTION] ${entry.at} | ${entry.agent} | ${entry.type.toUpperCase()} | ${entry.summary}`);
  return entry;
}

export function logRevenue(input: {
  service: string;
  sourceAgent: string;
  endpoint: string;
  amount: string | number;
}): RevenueLogEntry {
  const entry: RevenueLogEntry = {
    id: state.revenues.length + 1,
    at: now(),
    service: input.service,
    sourceAgent: input.sourceAgent,
    endpoint: input.endpoint,
    amount: asFixedAmount(input.amount),
  };

  state.revenues.push(entry);
  console.log(
    `[REVENUE] ${entry.at} | ${entry.service} <- ${entry.sourceAgent} | ${entry.amount} USDC | ${entry.endpoint}`,
  );
  return entry;
}

export function getServiceEarnings(): ServiceEarnings[] {
  const totals = new Map<string, number>();

  for (const revenue of state.revenues) {
    totals.set(revenue.service, (totals.get(revenue.service) ?? 0) + Number.parseFloat(revenue.amount));
  }

  return [...totals.entries()].map(([service, totalEarned]) => ({
    service,
    totalEarned: totalEarned.toFixed(4),
  }));
}

export function setOutcome(outcome: SessionOutcome): void {
  state.outcome = outcome;
  console.log(`[OUTCOME] ${now()} | ${JSON.stringify(outcome)}`);
}

export function getSnapshot(): AuditSnapshot {
  const totalSpent = state.payments.reduce((sum, item) => sum + Number.parseFloat(item.amount), 0);

  return {
    payments: [...state.payments],
    actions: [...state.actions],
    revenues: [...state.revenues],
    serviceEarnings: getServiceEarnings(),
    outcome: state.outcome,
    totalSpent: totalSpent.toFixed(4),
  };
}

export function resetLogs(): void {
  state.payments = [];
  state.actions = [];
  state.revenues = [];
  state.outcome = null;
}
