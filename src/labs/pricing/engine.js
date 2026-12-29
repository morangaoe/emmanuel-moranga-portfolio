import { seeded, gaussian } from '../../lib/random.js';

export const SIGNALS = [
  { key: 'margin', label: 'Target margin', hint: 'Pulls toward the price that earns the target margin' },
  { key: 'competitor', label: 'Competitor index', hint: 'Pulls toward 1% under the competitor' },
  { key: 'age', label: 'Inventory age', hint: 'Pulls down as stock passes 60 days' },
  { key: 'risk', label: 'Payment risk', hint: 'Pulls up to recover expected dispute cost' },
];

export const DEFAULT_WEIGHTS = { margin: 35, competitor: 30, age: 20, risk: 15 };

export const DEFAULT_SETTINGS = {
  targetMargin: 0.35,
  floorMargin: 0.12,
  cap: 0.08,
  disputes: true,
};

// Synthetic catalogue. `sensitivity` sets how sharply shoppers react to a gap
// with the competitor; the regression never sees it and has to estimate it.
export const SKUS = [
  { id: 'HL-204', name: 'Trail headlamp', cost: 21, price: 38, competitor: 36.5, ageDays: 48, traffic: 420, disputeRate: 0.012, sensitivity: 7 },
  { id: 'BT-118', name: 'Bluetooth speaker', cost: 34, price: 59, competitor: 52, ageDays: 132, traffic: 310, disputeRate: 0.058, sensitivity: 8 },
  { id: 'KT-077', name: 'Pour-over kettle', cost: 26, price: 49, competitor: 54, ageDays: 35, traffic: 260, disputeRate: 0.009, sensitivity: 5 },
  { id: 'PD-331', name: 'Standing desk mat', cost: 31, price: 44, competitor: 39, ageDays: 214, traffic: 180, disputeRate: 0.021, sensitivity: 6 },
  { id: 'SW-560', name: 'Fitness band', cost: 47, price: 72, competitor: 69, ageDays: 88, traffic: 520, disputeRate: 0.071, sensitivity: 9 },
  { id: 'LN-902', name: 'Linen throw', cost: 18, price: 42, competitor: 45, ageDays: 171, traffic: 140, disputeRate: 0.006, sensitivity: 4 },
];

export const CARD_RATE = 0.029;
export const CARD_FIXED = 0.3;
const DISPUTE_FEE = 25; // bank fee plus handling time
const DISPUTE_LOSS_SHARE = 0.6; // share of disputes that end in a full refund

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Set one weight and scale the others so the total is always exactly 100. */
export function rebalance(weights, key, value) {
  const next = Math.round(clamp(value, 0, 100));
  const others = Object.keys(weights).filter((k) => k !== key);
  const remaining = 100 - next;
  const sum = others.reduce((t, k) => t + weights[k], 0);
  const raw = others.map((k) => (sum > 0 ? (weights[k] / sum) * remaining : remaining / others.length));
  const whole = raw.map(Math.floor);
  let left = remaining - whole.reduce((t, v) => t + v, 0);
  raw
    .map((v, i) => [v - whole[i], i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        whole[i] += 1;
        left -= 1;
      }
    });
  const out = { ...weights, [key]: next };
  others.forEach((k, i) => (out[k] = whole[i]));
  return out;
}

export const disputeCost = (sku, price) =>
  sku.disputeRate * (DISPUTE_FEE + DISPUTE_LOSS_SHARE * price);

export function unitMargin(sku, price, disputes) {
  const beforeDisputes = price - sku.cost - price * CARD_RATE - CARD_FIXED;
  return disputes ? beforeDisputes - disputeCost(sku, price) : beforeDisputes;
}

/** Lowest price that still keeps `floorMargin` after fees (and disputes). */
export function floorPrice(sku, { floorMargin, disputes }) {
  const d = disputes ? sku.disputeRate : 0;
  return (sku.cost + CARD_FIXED + d * DISPUTE_FEE) / (1 - CARD_RATE - d * DISPUTE_LOSS_SHARE - floorMargin);
}

export const winRate = (sku, price) =>
  1 / (1 + Math.exp(sku.sensitivity * (price / sku.competitor - 1)));

export const weeklyUnits = (sku, price) => sku.traffic * winRate(sku, price);

export const weeklyProfit = (sku, price, disputes) =>
  weeklyUnits(sku, price) * unitMargin(sku, price, disputes);

/** The price each signal would choose if it were the only one that mattered. */
export function signalTargets(sku, settings) {
  const age = clamp((sku.ageDays - 60) / 180, 0, 1);
  return {
    margin: sku.cost / (1 - settings.targetMargin),
    competitor: sku.competitor * 0.99,
    age: sku.price * (1 - 0.3 * age),
    risk: sku.price + (settings.disputes ? disputeCost(sku, sku.price) : 0),
  };
}

/** Cap first, floor second: a price below the floor never ships. */
export function applyGuardrails(sku, proposed, settings) {
  const lo = sku.price * (1 - settings.cap);
  const hi = sku.price * (1 + settings.cap);
  const floor = floorPrice(sku, settings);
  const capped = clamp(proposed, lo, hi);
  const price = Math.max(capped, floor);
  return {
    proposed,
    capped,
    floor,
    price,
    capBinds: Math.abs(capped - proposed) > 0.005,
    floorBinds: floor > capped + 0.005,
    // The floor needs a bigger jump than one cycle allows, so a person decides.
    needsApproval: floor > hi + 0.005,
  };
}

export function rulePrice(sku, weights, settings) {
  const targets = signalTargets(sku, settings);
  const blended = SIGNALS.reduce((t, s) => t + (weights[s.key] / 100) * targets[s.key], 0);
  return { targets, blended, ...applyGuardrails(sku, blended, settings) };
}

/** 40 weeks of noisy synthetic sales for one SKU. */
export function history(sku) {
  const seed = [...sku.id].reduce((t, c) => t * 31 + c.charCodeAt(0), 7);
  const rand = seeded(seed);
  return Array.from({ length: 40 }, () => {
    const price = sku.price * (0.82 + 0.36 * rand());
    return { price, units: weeklyUnits(sku, price) * Math.exp(0.12 * gaussian(rand)) };
  });
}

/** Ordinary least squares on ln(units) = a + b ln(price). b is elasticity. */
export function fitElasticity(rows) {
  const xs = rows.map((r) => Math.log(r.price));
  const ys = rows.map((r) => Math.log(r.units));
  const n = rows.length;
  const mx = xs.reduce((t, v) => t + v, 0) / n;
  const my = ys.reduce((t, v) => t + v, 0) / n;
  const sxx = xs.reduce((t, x) => t + (x - mx) ** 2, 0);
  const sxy = xs.reduce((t, x, i) => t + (x - mx) * (ys[i] - my), 0);
  const b = sxy / sxx;
  const a = my - b * mx;
  const sse = ys.reduce((t, y, i) => t + (y - a - b * xs[i]) ** 2, 0);
  const sst = ys.reduce((t, y) => t + (y - my) ** 2, 0);
  return { a, b, r2: 1 - sse / sst, se: Math.sqrt(sse / (n - 2) / sxx), n };
}

export const MODELS = Object.fromEntries(SKUS.map((s) => [s.id, fitElasticity(history(s))]));

/** Most profitable price under the fitted curve, inside the observed range. */
export function regressionPrice(sku, settings) {
  const model = MODELS[sku.id];
  const lo = sku.price * 0.82;
  const hi = sku.price * 1.18;
  let best = lo;
  let bestProfit = -Infinity;
  for (let i = 0; i <= 360; i += 1) {
    const p = lo + ((hi - lo) * i) / 360;
    const profit = Math.exp(model.a + model.b * Math.log(p)) * unitMargin(sku, p, settings.disputes);
    if (profit > bestProfit) [best, bestProfit] = [p, profit];
  }
  return { model, atEdge: best <= lo + 0.01 || best >= hi - 0.01, ...applyGuardrails(sku, best, settings) };
}

/** Price that maximises simulated weekly profit, for the chart markers. */
export function bestPrice(sku, disputes) {
  let best = sku.cost;
  for (let p = sku.cost; p <= sku.price * 1.6; p += 0.05) {
    if (weeklyProfit(sku, p, disputes) > weeklyProfit(sku, best, disputes)) best = p;
  }
  return best;
}

/** Replay both approaches over the catalogue against the simulated demand. */
export function shadowRun(weights, settings) {
  const rows = SKUS.map((sku) => {
    const rule = rulePrice(sku, weights, settings);
    const model = regressionPrice(sku, settings);
    const ruleProfit = weeklyProfit(sku, rule.price, settings.disputes);
    const modelProfit = weeklyProfit(sku, model.price, settings.disputes);
    const diff = modelProfit - ruleProfit;
    return { sku, rule, model, ruleProfit, modelProfit, diff, winner: Math.abs(diff) < 1 ? 'tie' : diff > 0 ? 'model' : 'rule' };
  });
  const wins = rows.filter((r) => r.winner === 'model').length;
  const approvals = rows.filter((r) => r.model.needsApproval).length;
  return { rows, wins, approvals, uplift: rows.reduce((t, r) => t + r.diff, 0), promote: wins >= 5 && approvals === 0 };
}
