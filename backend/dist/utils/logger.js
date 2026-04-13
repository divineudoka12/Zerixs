const state = {
    payments: [],
    actions: [],
    revenues: [],
    outcome: null,
};
function now() {
    return new Date().toISOString();
}
function asFixedAmount(value) {
    const parsed = typeof value === "number" ? value : Number.parseFloat(value ?? "0");
    return Number.isFinite(parsed) ? parsed.toFixed(4) : "0.0000";
}
export function logPayment(input) {
    const entry = {
        id: state.payments.length + 1,
        at: now(),
        agent: input.agent,
        endpoint: input.endpoint,
        amount: asFixedAmount(input.amount),
        txRef: input.txRef ?? null,
    };
    state.payments.push(entry);
    console.log(`[PAYMENT] ${entry.at} | ${entry.agent} -> ${entry.endpoint} | ${entry.amount} USDC${entry.txRef ? ` | ${entry.txRef}` : ""}`);
    return entry;
}
export function logAction(input) {
    const entry = {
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
export function logRevenue(input) {
    const entry = {
        id: state.revenues.length + 1,
        at: now(),
        service: input.service,
        sourceAgent: input.sourceAgent,
        endpoint: input.endpoint,
        amount: asFixedAmount(input.amount),
    };
    state.revenues.push(entry);
    console.log(`[REVENUE] ${entry.at} | ${entry.service} <- ${entry.sourceAgent} | ${entry.amount} USDC | ${entry.endpoint}`);
    return entry;
}
export function getServiceEarnings() {
    const totals = new Map();
    for (const revenue of state.revenues) {
        totals.set(revenue.service, (totals.get(revenue.service) ?? 0) + Number.parseFloat(revenue.amount));
    }
    return [...totals.entries()].map(([service, totalEarned]) => ({
        service,
        totalEarned: totalEarned.toFixed(4),
    }));
}
export function setOutcome(outcome) {
    state.outcome = outcome;
    console.log(`[OUTCOME] ${now()} | ${JSON.stringify(outcome)}`);
}
export function getSnapshot() {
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
export function resetLogs() {
    state.payments = [];
    state.actions = [];
    state.revenues = [];
    state.outcome = null;
}
