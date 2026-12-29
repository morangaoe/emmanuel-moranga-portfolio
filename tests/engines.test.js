import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/labs/pricing/engine.js';
import * as S from '../src/labs/support/engine.js';
import { classify, INTENTS } from '../src/labs/support/classifier.js';
import { SOPS } from '../src/labs/support/sops.js';
import * as I from '../src/labs/inventory/engine.js';
import * as J from '../src/labs/judgment/engine.js';

const total = (w) => Object.values(w).reduce((t, v) => t + v, 0);

test('weights always total 100', () => {
  let w = P.DEFAULT_WEIGHTS;
  for (const [k, v] of [['age', 77], ['risk', 100], ['margin', 13], ['competitor', 0], ['age', 1], ['risk', 99.6]]) {
    w = P.rebalance(w, k, v);
    assert.equal(total(w), 100);
    assert.ok(Object.values(w).every((x) => x >= 0));
    assert.equal(w[k], Math.round(v));
  }
});

test('floor price earns exactly the floor margin and is never undercut', () => {
  for (const sku of P.SKUS) for (const disputes of [true, false]) for (const floorMargin of [0.05, 0.12, 0.3]) {
    const s = { ...P.DEFAULT_SETTINGS, disputes, floorMargin };
    const f = P.floorPrice(sku, s);
    assert.ok(Math.abs(P.unitMargin(sku, f, disputes) / f - floorMargin) < 1e-9);
    assert.ok(P.rulePrice(sku, P.DEFAULT_WEIGHTS, s).price >= f - 1e-9);
    assert.ok(P.regressionPrice(sku, s).price >= f - 1e-9);
  }
});

test('regression recovers a known elasticity', () => {
  const rows = [10, 12, 15, 20, 30].map((price) => ({ price, units: 5000 * price ** -2.5 }));
  const m = P.fitElasticity(rows);
  assert.ok(Math.abs(m.b + 2.5) < 1e-9 && m.r2 > 0.999999);
});

test('dispute cost raises the best price on every SKU', () => {
  for (const sku of P.SKUS) assert.ok(P.bestPrice(sku, true) >= P.bestPrice(sku, false));
});

test('scenario openers classify correctly above the default threshold', () => {
  for (const [k, sop] of Object.entries(SOPS)) {
    const r = classify(sop.opener);
    assert.equal(r.intent, k);
    assert.ok(r.confidence >= 0.8, `${k} ${r.confidence}`);
  }
});

test('happy path resolves for each SOP', () => {
  for (const sop of Object.values(SOPS)) {
    let s = S.customerSays(S.initialState(), sop.opener);
    for (const f of sop.fields) s = S.customerSays(s, f.sample);
    assert.equal(s.phase, 'confirm');
    assert.equal(S.customerSays(s, 'Yes, that worked').phase, 'resolved');
    assert.equal(S.customerSays(s, 'No, still broken').phase, 'human');
  }
});

test('every failure ends with a person and a full packet', () => {
  for (const kind of ['hallucination', 'webhook']) for (const k of Object.keys(SOPS)) {
    const s = S.inject(S.initialState(), kind, k);
    assert.equal(s.phase, 'human');
    assert.equal(s.packet.intent, INTENTS[k].label);
    assert.ok(!s.messages.some((m) => m.from === 'bot' && m.text === SOPS[k].badDraft));
    assert.ok(!/undefined|null/.test(S.packetText(s.packet)));
  }
});

test('vague, unknown and impatient customers are handled', () => {
  const vague = S.customerSays(S.initialState(), 'zzz qqq');
  assert.equal(vague.phase, 'clarify');
  assert.equal(S.customerSays(vague, 'blah blah').phase, 'human');
  assert.equal(S.customerSays(S.initialState(), 'let me talk to a person').phase, 'human');
  let s = S.customerSays(S.initialState(), SOPS.duplicate_charge.opener);
  s = S.customerSays(s, 'no idea');
  assert.equal(S.customerSays(s, 'still no idea').phase, 'human');
});

test('drift is fully explained by drifting events, and clean rows stay clean', () => {
  for (const rec of I.RECORDS) {
    const r = I.summarise(rec, false);
    const bad = rec.events.filter(I.eventDrifts);
    assert.equal(r.stockDiff !== 0 || r.billDiff !== 0, bad.length > 0, rec.key);
    assert.ok(bad.every((e) => e.note), rec.key);
    assert.ok(r.wms > 0, `${rec.key} ${r.wms}`);
  }
});

test('including disputes never lowers cover or hides billing drift', () => {
  for (const rec of I.RECORDS) {
    const off = I.summarise(rec, false);
    const on = I.summarise(rec, true);
    if (off.cover !== null) assert.ok(on.cover >= off.cover);
    assert.equal(on.billDiff, off.billDiff);
    assert.equal(on.exposure, rec.price * on.disputed);
  }
});

test('auto-refund breaks even exactly at the kill rate', () => {
  const r = J.autoRefund({ claims: 500, holdShare: 6 / 48, refund: 48, handling: 6 });
  assert.equal(r.killAt, 0.125);
  assert.ok(Math.abs(r.net) < 1e-9);
});

test('kappa matches a worked example', () => {
  const x = [...Array(25).fill('y'), ...Array(25).fill('n')];
  const y = [...Array(20).fill('y'), ...Array(5).fill('n'), ...Array(10).fill('y'), ...Array(15).fill('n')];
  assert.ok(Math.abs(J.kappa(x, y) - 0.4) < 1e-9);
});

test('dispute study figures are consistent with the published totals', async () => {
  const { readFileSync } = await import('node:fs');
  const D = await import('../src/labs/disputes/results.js');
  const card = readFileSync(new URL('../src/artifacts/dispute-model-card.md', import.meta.url), 'utf8');
  assert.equal(D.GROUPS.reduce((t, g) => t + g.n, 0), D.FULL_TEST.n);
  const weighted = D.GROUPS.reduce((t, g) => t + g.n * g.accuracy, 0) / D.FULL_TEST.n;
  assert.ok(Math.abs(weighted - D.FULL_TEST.accuracy) < 0.0002, String(weighted));
  for (const g of D.GROUPS) assert.ok(card.includes(`${g.accuracy.toFixed(4)} | ${(g.recall * 100).toFixed(2)}%`), g.label);
  for (const k of ['accuracy', 'macroF1', 'auc', 'brier']) assert.ok(card.includes(D.FULL_TEST[k].toFixed(4)));
  assert.equal(D.missedPerThousand(0.5021), 498);
});
