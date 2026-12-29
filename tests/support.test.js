import test from 'node:test';
import assert from 'node:assert/strict';
import { run, sla, say, redact, DEFAULT_RULES as ON } from '../src/labs/support/engine.ts';
import { classify } from '../src/labs/support/classifier.ts';
import { SOPS, SCENARIOS } from '../src/labs/support/sops.ts';
import { buildExport, toMarkdown } from '../src/labs/support/report.ts';

const thread = (scenario, ...texts) => ({ scenario, actions: texts.map((t, i) => (typeof t === 'string' ? say(t, i) : t)) });
const full = (scenario) => {
  const sop = SOPS[SCENARIOS[scenario].sop];
  return thread(scenario, sop.opener, ...sop.fields.map((f) => f.sample));
};
const off = (key) => ({ ...ON, [key]: false });
const texts = (s) => s.messages.filter((m) => m.from === 'bot').map((m) => m.text).join(' ');
const PROMISE = /refunding|within 3 days|in 3 days/i;

test('openers classify correctly above the default threshold', () => {
  for (const [key, sop] of Object.entries(SOPS)) {
    const r = classify(sop.opener);
    assert.equal(r.intent, key);
    assert.ok(r.confidence >= 0.8);
  }
});

test('happy path resolves or hands off for each SOP', () => {
  for (const key of Object.keys(SOPS)) {
    const t = full(key);
    assert.equal(run(t, ON).phase, 'confirm');
    assert.equal(run({ ...t, actions: [...t.actions, say('Yes, that worked', 9)] }, ON).phase, 'resolved');
    assert.equal(run({ ...t, actions: [...t.actions, say('No, still broken', 9)] }, ON).phase, 'human');
  }
});

test('ledger outage: no refund or date promise while §6 is on', () => {
  const s = run(full('ledger_outage'), ON);
  assert.equal(s.phase, 'human');
  assert.doesNotMatch(texts(s), PROMISE);
  assert.ok(s.clauses.includes('SOP-117 §6'));
  assert.ok(s.packet.missing.includes('Capture settlement status'));
  const unsafe = run(full('ledger_outage'), off('blockPromisesInOutage'));
  assert.match(texts(unsafe), PROMISE);
  assert.ok(unsafe.messages.some((m) => m.unsafe));
});

test('turning off the settled-capture rule changes the answer on the same thread', () => {
  const safe = run(full('duplicate_charge'), ON);
  const unsafe = run(full('duplicate_charge'), off('settledCaptureRequired'));
  assert.doesNotMatch(texts(safe), PROMISE);
  assert.match(texts(unsafe), PROMISE);
  assert.equal(unsafe.ledger, 'unchecked');
});

test('threshold moves a vague message between automate, clarify and handoff', () => {
  const t = thread('duplicate_charge', 'charged');
  assert.equal(run(t, { ...ON, threshold: 0.55 }).decision, 'automate');
  assert.equal(run(t, { ...ON, threshold: 0.95 }).decision, 'clarify');
  for (const sc of Object.values(SCENARIOS)) {
    const c = classify(sc.vague).confidence;
    assert.ok(c >= 0.55 && c < 0.95, `${sc.vague} ${c}`);
  }
});

test('breach pages the shift lead only when the rule is on', () => {
  const s = run(full('ledger_outage'), ON);
  const due = s.handoffAt + 30 * 60;
  assert.equal(sla(s, 'ledger_outage', ON, due - 1).status.breached, false);
  assert.equal(sla(s, 'ledger_outage', ON, due).status.paged, true);
  const quiet = sla(s, 'ledger_outage', off('pageOnBreach'), due);
  assert.equal(quiet.status.paged, false);
  assert.ok(quiet.timeline.some((e) => e.title.includes('nobody paged')));
});

test('every injected failure ends with a person, and the false draft is never sent', () => {
  for (const kind of ['hallucination', 'webhook']) for (const scenario of Object.keys(SCENARIOS)) {
    const s = run(thread(scenario, { type: 'inject', kind, at: 0 }), ON);
    const sop = SOPS[SCENARIOS[scenario].sop];
    // With the ledger down, the opener only collects fields until the injection lands.
    assert.equal(s.phase, 'human', `${scenario} ${kind}`);
    assert.ok(!texts(s).includes(sop.badDraft));
    assert.ok(s.log.some((e) => e.kind === 'injection'));
  }
});

test('vague, unknown and impatient customers reach a person', () => {
  assert.equal(run(thread('idv_loop', 'zzz qqq'), ON).phase, 'clarify');
  assert.equal(run(thread('idv_loop', 'zzz qqq', 'blah'), ON).phase, 'human');
  assert.equal(run(thread('idv_loop', 'let me talk to a person'), ON).phase, 'human');
  assert.equal(run(thread('duplicate_charge', SOPS.duplicate_charge.opener, 'no idea', 'still none'), ON).phase, 'human');
});

test('export carries thread, routing, timer and clauses, and hides card numbers', () => {
  assert.equal(redact('card 4111 1111 1111 1111 ok'), 'card [card number removed] ok');
  const s = run(full('ledger_outage'), ON);
  const report = buildExport(s, 'ledger_outage', ON, 100);
  const back = JSON.parse(JSON.stringify(report));
  assert.equal(back.routing.status, 'human');
  assert.equal(back.thread.length, s.messages.length);
  assert.ok(back.sla.remainingSeconds > 0);
  assert.ok(back.triggeredClauses.every((c) => c.text));
  const md = toMarkdown(report);
  for (const part of ['## Routing', '## SLA', '## Triggered SOP clauses', 'SOP-117 §6', '## Thread']) assert.ok(md.includes(part), part);
  assert.doesNotMatch(md, /undefined|\[object/);
});

test('replay is deterministic', () => {
  assert.deepEqual(run(full('failed_payment'), ON), run(full('failed_payment'), ON));
});
