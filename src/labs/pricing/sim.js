// Pure, deterministic price optimiser. No React, no randomness, no clock.
//
// Units: every amount is USD per unit.
//   "per unit sold"    = value once a sale happens
//   "per unit offered" = per unit sold x win rate, so prices can be compared
//
// The objective is always winRate(p) * (alpha * p - beta). Its slope changes
// sign once, so the optimum is found by bisection and clamping it to the
// guardrails is exact, not an approximation.
import { CARD_RATE, CARD_FIXED } from './engine.js';

export const TICK = 0.05;
export const MAX_RATE = 0.6;

export const SEGMENTS = [
  { id: 'S1', name: 'Returning customers', count: 500, weight: 1.6, rate: 0.03 },
  { id: 'S2', name: 'New, organic', count: 500, weight: 1, rate: 0.05 },
  { id: 'S3', name: 'New, paid social', count: 400, weight: 0.75, rate: 0.11 },
  { id: 'S4', name: 'Marketplace', count: 400, weight: 0.6, rate: 0.13 },
  { id: 'S5', name: 'Cross-border', count: 200, weight: 0.8, rate: 0.18 },
];

const BASE = {
  competitor: 69,
  sensitivity: 9,
  unitCost: 47,
  disputeLevel: 1, // multiplies every segment's dispute rate
  disputeFee: 25, // USD per dispute: bank fee plus handling
  refundShare: 0.6, // share of disputes that end in a full refund
  objective: { revenue: 0, margin: 0, contribution: 100 },
  minPrice: 50,
  maxPrice: 90,
  marginFloor: 0.12,
  maxExposure: 8, // USD of expected dispute cost per unit sold
  weights: SEGMENTS.map((s) => s.weight),
};
const STRESS = { ...BASE, disputeLevel: 2.5, disputeFee: 40, refundShare: 0.8, marginFloor: 0.2, maxExposure: 20 };

export const PRESETS = {
  baseline: { label: 'Fitness band', params: BASE },
  stress: { label: 'Stress test', params: STRESS },
  conflict: { label: 'Impossible guardrails', params: { ...STRESS, maxPrice: 80 } },
};

export const GUARDRAILS = {
  minPrice: 'Minimum price',
  marginFloor: 'Margin floor',
  maxPrice: 'Maximum price',
  maxExposure: 'Dispute exposure limit',
};

const sum = (xs) => xs.reduce((t, x) => t + x, 0);

/**
 * Kish effective sample size, (sum w)^2 / sum w^2, where every order in a
 * segment carries that segment's weight. Returns 0 when nothing has weight.
 */
export function effectiveSampleSize(counts, weights) {
  const total = sum(counts.map((n, i) => n * weights[i]));
  const squares = sum(counts.map((n, i) => n * weights[i] ** 2));
  return squares > 0 ? total ** 2 / squares : 0;
}

/** `rate` is null, never NaN, when no segment carries any weight. */
export function sampleStats(params, weighted = true) {
  const counts = SEGMENTS.map((s) => s.count);
  const raw = SEGMENTS.map((_, i) => (weighted ? params.weights[i] : 1));
  const n = sum(counts);
  const mass = sum(counts.map((c, i) => c * raw[i]));
  const rows = SEGMENTS.map((s, i) => ({
    ...s,
    rawShare: s.count / n,
    share: mass > 0 ? (s.count * raw[i]) / mass : 0,
    effective: mass > 0 ? (raw[i] * n) / mass : 0, // averages 1 across all orders
    rate: Math.min(MAX_RATE, s.rate * params.disputeLevel),
  }));
  return {
    rows,
    n,
    nEff: effectiveSampleSize(counts, raw),
    rate: mass > 0 ? sum(rows.map((r) => r.share * r.rate)) : null,
  };
}

export const winAt = (params, price) =>
  1 / (1 + Math.exp(params.sensitivity * (price / params.competitor - 1)));

/** Everything that happens to one sold unit, in USD per unit sold. */
export function unitLedger(params, price, rate) {
  const fees = price * CARD_RATE + CARD_FIXED;
  const contribution = price - params.unitCost - fees;
  const refunds = rate * params.refundShare * price;
  const handling = rate * params.disputeFee;
  const net = contribution - refunds - handling;
  const win = winAt(params, price);
  return { price, unitCost: params.unitCost, fees, contribution, refunds, handling, net, margin: net / price, win, offered: win * net };
}

/** Objective weights fold into one line, alpha * p - beta, per unit sold. */
export function objectiveLine(params, rate) {
  const t = sum(Object.values(params.objective));
  if (!(t > 0)) return null;
  const r = params.objective.revenue / t;
  const m = params.objective.margin / t;
  const c = params.objective.contribution / t;
  return {
    alpha: r + m + c * (1 - CARD_RATE - rate * params.refundShare),
    beta: m * params.unitCost + c * (params.unitCost + CARD_FIXED + rate * params.disputeFee),
  };
}

/** Each guardrail as the price limit it implies. */
export function guardrailLimits(params, rate) {
  const room = 1 - CARD_RATE - rate * params.refundShare - params.marginFloor;
  const floor = room > 0 ? (params.unitCost + CARD_FIXED + rate * params.disputeFee) / room : Infinity;
  const slope = rate * params.refundShare;
  const spare = params.maxExposure - rate * params.disputeFee;
  const cap = spare < 0 ? -Infinity : slope > 0 ? spare / slope : Infinity;
  const lower = [{ key: 'minPrice', price: params.minPrice }, { key: 'marginFloor', price: floor }];
  const upper = [{ key: 'maxPrice', price: params.maxPrice }, { key: 'maxExposure', price: cap }];
  const lo = lower.reduce((a, b) => (b.price > a.price ? b : a));
  const hi = upper.reduce((a, b) => (b.price < a.price ? b : a));
  const feasible = lo.price <= hi.price;
  // A guardrail no price can meet is the whole problem; otherwise it is the pair.
  const alone = [lo, hi].filter((g) => g.price === (g === lo ? Infinity : -Infinity)).map((g) => g.key);
  const conflict = feasible ? [] : alone.length ? alone : [lo.key, hi.key];
  return { lower, upper, lo, hi, feasible, conflict };
}

const toTick = (k) => Math.round(k * TICK * 100) / 100;

/** Best price with no guardrails, on the $0.05 price grid. */
export function freeOptimum(params, rate) {
  const line = objectiveLine(params, rate);
  if (!line || line.alpha <= 0) return null;
  const { alpha, beta } = line;
  const slope = params.sensitivity / params.competitor;
  // Positive while raising the price still helps.
  const gain = (p) => alpha - (alpha * p - beta) * slope * (1 - winAt(params, p));
  let a = beta / alpha;
  let b = Math.max(a, params.competitor) + 1;
  while (gain(b) > 0) b *= 2;
  for (let i = 0; i < 60; i += 1) {
    const mid = (a + b) / 2;
    if (gain(mid) > 0) a = mid;
    else b = mid;
  }
  const value = (p) => winAt(params, p) * (alpha * p - beta);
  const down = toTick(Math.floor(a / TICK + 1e-9));
  const up = toTick(Math.ceil(a / TICK - 1e-9));
  return value(up) > value(down) ? up : down;
}

const NUMBERS = ['competitor', 'sensitivity', 'unitCost', 'disputeLevel', 'disputeFee', 'refundShare', 'minPrice', 'maxPrice', 'marginFloor', 'maxExposure'];

/**
 * One optimum. status is ok | clamped | infeasible | invalid | no-weights.
 * `price` is a number only for ok and clamped, otherwise null.
 */
export function optimise(params, rate) {
  const none = { price: null, free: null, limits: null, binding: null, rate };
  const bad = NUMBERS.find((k) => !Number.isFinite(params[k]) || params[k] < 0);
  if (bad || !(params.competitor > 0) || !(params.sensitivity > 0)) {
    return { ...none, status: 'invalid', field: bad || (params.competitor > 0 ? 'sensitivity' : 'competitor') };
  }
  if (rate === null) return { ...none, status: 'no-weights' };
  const limits = guardrailLimits(params, rate);
  const free = freeOptimum(params, rate);
  if (free === null) return { ...none, limits, status: 'invalid', field: 'objective' };
  if (!limits.feasible) return { ...none, limits, free, status: 'infeasible' };
  const { lo, hi } = limits;
  if (free < lo.price) {
    const snapped = toTick(Math.ceil(lo.price / TICK - 1e-9));
    return { ...none, limits, free, status: 'clamped', binding: lo.key, price: snapped <= hi.price ? snapped : lo.price };
  }
  if (free > hi.price) {
    const snapped = toTick(Math.floor(hi.price / TICK + 1e-9));
    return { ...none, limits, free, status: 'clamped', binding: hi.key, price: snapped >= lo.price ? snapped : hi.price };
  }
  return { ...none, limits, free, status: 'ok', price: free };
}

/**
 * Before and after disputes for one sample view. Segments differ only in
 * dispute rate, so each one's part of the price move is its share of expected
 * disputes (the Aumann-Shapley split). The parts always add up to the delta.
 */
export function simulate(params, weighted = true) {
  const sample = sampleStats(params, weighted);
  const before = optimise(params, 0);
  const after = optimise(params, sample.rate);
  const delta = before.price !== null && after.price !== null ? Math.round((after.price - before.price) * 100) / 100 : null;
  const rows = sample.rows.map((r) => ({
    ...r,
    contribution: delta === null ? null : sample.rate > 0 ? (delta * r.share * r.rate) / sample.rate : 0,
  }));
  return { sample: { ...sample, rows }, before, after, delta };
}

/** Win rates depend only on demand, so the UI caches this apart from costs. */
export function demandGrid({ competitor, sensitivity }, lo, hi, steps = 160) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const price = lo + ((hi - lo) * i) / steps;
    return { price, win: winAt({ competitor, sensitivity }, price) };
  });
}

export function curve(grid, params, rate) {
  const line = objectiveLine(params, rate);
  return line ? grid.map((g) => g.win * (line.alpha * g.price - line.beta)) : [];
}
