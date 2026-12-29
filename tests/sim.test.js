import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/labs/pricing/sim.js';
import { SKUS, bestPrice, unitMargin } from '../src/labs/pricing/engine.js';

const base = S.PRESETS.baseline.params;
const open = { ...base, minPrice: 0, maxPrice: 500, marginFloor: 0, maxExposure: 500 };
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const rising = (xs) => xs.every((x, i) => !i || x >= xs[i - 1]) && xs.at(-1) > xs[0];
const after = (patch) => S.simulate({ ...open, ...patch }).after.price;

test('baseline preset gives $66.70, $68.60 and +$1.90, matching the original engine', () => {
  const r = S.simulate(base);
  const band = SKUS.find((s) => s.id === 'SW-560');
  assert.deepEqual([r.before.price, r.after.price, r.delta], [66.7, 68.6, 1.9]);
  near(r.before.price, bestPrice(band, false));
  near(r.after.price, bestPrice(band, true));
  near(r.sample.rate, band.disputeRate);
  assert.equal(r.after.status, 'ok');
});

test('unit ledger adds up and agrees with the original engine', () => {
  const band = SKUS.find((s) => s.id === 'SW-560');
  const l = S.unitLedger(base, 68.6, 0.071);
  near(l.price - l.unitCost - l.fees, l.contribution);
  near(l.contribution - l.refunds - l.handling, l.net);
  near(l.net, unitMargin(band, 68.6, true));
  near(l.contribution, unitMargin(band, 68.6, false));
});

test('optimum beats every price on a fine grid', () => {
  for (const objective of [{ revenue: 0, margin: 0, contribution: 100 }, { revenue: 40, margin: 30, contribution: 30 }, { revenue: 100, margin: 0, contribution: 0 }]) {
    for (const rate of [0, 0.071, 0.3]) for (const sensitivity of [2, 9, 15]) {
      const p = { ...open, objective, sensitivity };
      const best = S.freeOptimum(p, rate);
      const { alpha, beta } = S.objectiveLine(p, rate);
      const value = (x) => S.winAt(p, x) * (alpha * x - beta);
      for (let x = 1; x < 400; x += 0.05) assert.ok(value(best) >= value(Math.round(x * 100) / 100) - 1e-9);
    }
  }
});

test('monotonic: price rises with disputes, cost and competitor, falls with sensitivity and revenue weight', () => {
  assert.ok(rising([0, 0.5, 1, 2, 3].map((disputeLevel) => after({ disputeLevel }))));
  assert.ok(rising([0, 20, 40, 80].map((disputeFee) => after({ disputeFee }))));
  assert.ok(rising([30, 40, 50, 60].map((unitCost) => after({ unitCost }))));
  assert.ok(rising([50, 60, 70, 90].map((competitor) => after({ competitor }))));
  assert.ok(rising([15, 12, 9, 6, 3].map((sensitivity) => after({ sensitivity }))));
  assert.ok(rising([100, 60, 30, 0].map((revenue) => after({ objective: { revenue, margin: 0, contribution: 100 - revenue } }))));
});

test('guardrails hold for every reachable combination, and nothing is ever NaN', () => {
  let feasible = 0;
  let blocked = 0;
  for (const disputeLevel of [0, 1, 2.5, 4]) for (const marginFloor of [0, 0.2, 0.4]) for (const maxExposure of [0, 6, 30])
    for (const minPrice of [30, 70, 100]) for (const maxPrice of [60, 80, 120]) {
      const p = { ...base, disputeLevel, marginFloor, maxExposure, minPrice, maxPrice };
      const r = S.simulate(p).after;
      if (r.status === 'infeasible') {
        blocked += 1;
        assert.equal(r.price, null);
        assert.ok(r.limits.lo.price > r.limits.hi.price);
        continue;
      }
      feasible += 1;
      const l = S.unitLedger(p, r.price, r.rate);
      assert.ok(r.price >= minPrice - 1e-9 && r.price <= maxPrice + 1e-9);
      assert.ok(l.margin >= marginFloor - 1e-9);
      assert.ok(l.refunds + l.handling <= maxExposure + 1e-9);
      assert.equal(r.status === 'clamped', r.binding !== null);
    }
  assert.ok(feasible > 50 && blocked > 50, `${feasible} ${blocked}`);
});

test('presets: stress is held by the margin floor, conflict names both sides', () => {
  const stress = S.simulate(S.PRESETS.stress.params).after;
  assert.equal(stress.status, 'clamped');
  assert.equal(stress.binding, 'marginFloor');
  const c = S.simulate(S.PRESETS.conflict.params);
  assert.equal(c.after.status, 'infeasible');
  assert.deepEqual([c.after.limits.lo.key, c.after.limits.hi.key], ['marginFloor', 'maxPrice']);
  assert.equal(c.delta, null);
});

test('a margin floor no price can reach is infeasible, not NaN', () => {
  const r = S.simulate({ ...base, disputeLevel: 4, refundShare: 1, marginFloor: 0.9 }).after;
  assert.equal(r.status, 'infeasible');
  assert.equal(r.limits.lo.price, Infinity);
});

test('a guardrail that fails by itself is blamed by itself', () => {
  const blame = (patch) => S.simulate({ ...base, ...patch }).after.limits.conflict;
  assert.deepEqual(blame({ maxExposure: 0 }), ['maxExposure']);
  assert.deepEqual(blame({ marginFloor: 0.95 }), ['marginFloor']);
  assert.deepEqual(blame({ minPrice: 100 }), ['minPrice', 'maxPrice']);
  assert.deepEqual(blame({}), []);
});

test('n_eff: equal weights give n, one segment gives its count, uneven weights shrink it', () => {
  near(S.effectiveSampleSize([10, 20], [1, 1]), 30);
  near(S.effectiveSampleSize([10, 20], [3, 3]), 30);
  near(S.effectiveSampleSize([10, 20], [1, 0]), 10);
  near(S.effectiveSampleSize([1, 1], [3, 1]), 1.6);
  const s = S.sampleStats(base);
  assert.ok(s.nEff < s.n);
  assert.equal(S.sampleStats(base, false).nEff, s.n);
});

test('weights normalise to 1 and contributions add up to the delta', () => {
  for (const params of [base, S.PRESETS.stress.params, { ...base, weights: [0, 0, 1, 0, 2] }]) for (const weighted of [true, false]) {
    const r = S.simulate(params, weighted);
    near(r.sample.rows.reduce((t, x) => t + x.share, 0), 1);
    near(r.sample.rows.reduce((t, x) => t + x.contribution, 0), r.delta);
  }
});

test('zero weights: one zero drops out, all zero is reported', () => {
  const one = S.simulate({ ...open, weights: [0, 1, 1, 1, 1] });
  assert.equal(one.sample.rows[0].share, 0);
  assert.equal(one.sample.rows[0].contribution, 0);
  const all = S.simulate({ ...base, weights: [0, 0, 0, 0, 0] });
  assert.equal(all.after.status, 'no-weights');
  assert.equal(all.sample.nEff, 0);
  assert.equal(all.before.price, 66.7);
  assert.ok(!JSON.stringify(all).includes('NaN'));
});

test('invalid input is named, and results are deterministic', () => {
  assert.equal(S.optimise({ ...base, unitCost: NaN }, 0.1).field, 'unitCost');
  assert.equal(S.optimise({ ...base, competitor: 0 }, 0.1).status, 'invalid');
  assert.deepEqual(S.simulate(base), S.simulate(structuredClone(base)));
});
