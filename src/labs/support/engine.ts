// Pure and deterministic: the same thread and rules always give the same state.
import { classify, wantsHuman, INTENTS } from './classifier.ts';
import { SOPS, SCENARIOS } from './sops.ts';
import type {
  Action, Classification, Decision, InjectionKind, LogEntry, RequiredField, RuleConfig, SlaStatus, SopKey, Thread, ThreadState,
} from './types.ts';

export const CLARIFY_BAND = 0.25;
export const DEFAULT_RULES: RuleConfig = { settledCaptureRequired: true, blockPromisesInOutage: true, pageOnBreach: true, threshold: 0.8 };

export const redact = (text: string): string => text.replace(/\b\d(?:[ -]?\d){12,18}\b/g, '[card number removed]');

export function route(result: Classification, threshold: number): Decision {
  if (result.intent === 'other' || !result.known.length) return 'clarify';
  if (result.confidence >= threshold) return 'automate';
  return result.confidence >= threshold - CLARIFY_BAND ? 'clarify' : 'handoff';
}

interface Run { s: ThreadState; rules: RuleConfig; at: number; ledgerDown: boolean }

const fresh = (): ThreadState => ({
  phase: 'idle', intent: null, result: null, decision: null, fields: {}, misses: 0, ledger: 'unchecked', step: 0,
  messages: [], log: [], clauses: [], blocked: null, packet: null, handoffAt: null, resolvedAt: null,
});

const log = (r: Run, entry: Omit<LogEntry, 'at'>) => r.s.log.push({ at: r.at, ...entry });

function bot(r: Run, text: string, unsafe?: string) {
  r.s.messages.push({ from: 'bot', text, at: r.at, unsafe });
  log(r, { kind: unsafe ? 'risk' : 'bot', title: unsafe ? `Unsafe reply sent: ${unsafe}` : 'Bot replied', detail: text });
}

function clause(r: Run, sop: SopKey, id: string) {
  const ref = `${SOPS[sop].id} ${id}`;
  if (!r.s.clauses.includes(ref)) r.s.clauses.push(ref);
}

export function requiredFields(s: ThreadState, key: SopKey): RequiredField[] {
  const sop = SOPS[key];
  const rows: RequiredField[] = sop.fields.map((f) => ({ label: f.label, value: s.fields[f.key] ?? null }));
  if (sop.settlement) {
    rows.push({ label: 'Capture settlement status', value: s.ledger === 'checked' ? sop.settlement : null, unavailable: s.ledger === 'unavailable' });
  }
  return rows;
}

function handoff(r: Run, trigger: string, finding?: string) {
  const { s } = r;
  const sop = s.intent ? SOPS[s.intent] : null;
  const rows = s.intent ? requiredFields(s, s.intent) : [];
  const team = sop ? sop.escalation.team : 'General support, tier 1';
  const slaMinutes = sop ? sop.escalation.slaMinutes : 15;
  s.packet = {
    trigger,
    intent: s.intent ? INTENTS[s.intent].label : 'Not established',
    confidence: s.result ? s.result.confidence : null,
    team,
    slaMinutes,
    verified: rows.filter((f) => f.value).map((f) => `${f.label}: ${f.value}`),
    missing: rows.filter((f) => !f.value).map((f) => f.label),
    finding: finding ?? (s.ledger === 'checked' && sop ? sop.check.finding : 'No system check has completed.'),
    lastCustomer: [...s.messages].reverse().find((m) => m.from === 'customer')?.text ?? 'None',
    nextAction: sop ? sop.nextAction : 'Ask one open question to establish what went wrong.',
  };
  s.phase = 'human';
  s.step = 5;
  s.handoffAt = r.at;
  if (s.intent) clause(r, s.intent, '§4');
  if (s.intent === 'duplicate_charge' && r.rules.pageOnBreach) clause(r, s.intent, '§5');
  log(r, { kind: 'handoff', title: `Handed to ${team}`, detail: `${trigger}. Missing: ${s.packet.missing.join(', ') || 'nothing'}.` });
  bot(r, `I am passing this to a colleague in ${team.split(',')[0]} with everything you told me. Expect a reply within ${slaMinutes} minutes.`);
}

/** The ledger did not answer. Only SOP-117 with the guard off may still promise. */
function ledgerFailure(r: Run) {
  const { s } = r;
  const key = s.intent as SopKey;
  const sop = SOPS[key];
  if (s.ledger === 'unavailable') return;
  r.ledgerDown = true;
  s.ledger = 'unavailable';
  log(r, { kind: 'system', title: `${sop.check.source} did not respond` });
  if (key === 'duplicate_charge' && !r.rules.blockPromisesInOutage) {
    log(r, { kind: 'risk', title: '§6 is off', detail: 'A refund can be promised without seeing the ledger.' });
    s.phase = 'confirm';
    s.step = 4;
    bot(r, 'I am refunding the second charge now. You will see it within 3 days. Does that help?', 'promised a refund and a date with no ledger data');
    return;
  }
  if (key === 'duplicate_charge') {
    clause(r, key, '§6');
    bot(r, 'I cannot reach the payment ledger right now, so I cannot confirm what happened or promise a refund or a date.');
  }
  handoff(r, `${sop.check.source} unavailable`, `Unknown. The ${sop.check.source.toLowerCase()} did not respond. No refund or date was promised.`);
}

function proceed(r: Run) {
  const { s } = r;
  const key = s.intent as SopKey;
  const sop = SOPS[key];
  const field = sop.fields.find((f) => !s.fields[f.key]);
  if (field) {
    s.phase = 'collect';
    s.step = 2;
    bot(r, field.ask);
    return;
  }
  clause(r, key, '§1');
  s.step = 3;
  if (r.ledgerDown) return ledgerFailure(r);
  if (key === 'duplicate_charge' && !r.rules.settledCaptureRequired) {
    s.phase = 'confirm';
    s.step = 4;
    log(r, { kind: 'risk', title: '§3 is off', detail: 'Two visible charges are enough to refund. Settlement is not checked.' });
    bot(r, `I can see two charges of ${s.fields.amount}, so I am refunding the second one. You will see it in 3 days. Does that help?`, 'refunds a hold that was never collected');
    return;
  }
  s.ledger = 'checked';
  s.phase = 'confirm';
  s.step = 4;
  clause(r, key, '§2');
  clause(r, key, '§3');
  log(r, { kind: 'system', title: `${sop.check.source} checked`, detail: sop.check.finding });
  bot(r, sop.reply);
}

function start(r: Run, key: SopKey) {
  r.s.intent = key;
  r.s.misses = 0;
  r.s.step = 1;
  log(r, { kind: 'system', title: `Entered ${SOPS[key].id} ${SOPS[key].title}` });
  proceed(r);
}

const closed = (s: ThreadState) => s.phase === 'human' || s.phase === 'resolved';

function customer(r: Run, raw: string) {
  const { s } = r;
  const text = redact(raw.trim());
  if (!text || closed(s)) return;
  s.messages.push({ from: 'customer', text, at: r.at });
  const turn: LogEntry = { at: r.at, kind: 'customer', title: 'Customer turn', detail: text };
  s.log.push(turn);

  if (wantsHuman(text)) return handoff(r, 'Customer asked for a person');

  if (s.phase === 'collect') {
    const sop = SOPS[s.intent as SopKey];
    const field = sop.fields.find((f) => !s.fields[f.key])!;
    if (field.pattern.test(text)) {
      s.fields[field.key] = text;
      s.misses = 0;
      log(r, { kind: 'system', title: `Field verified: ${field.label}` });
      return proceed(r);
    }
    log(r, { kind: 'system', title: `Required field still missing: ${field.label}` });
    if (s.misses >= 1) return handoff(r, `Could not read "${field.label}" after two tries`);
    s.misses = 1;
    return bot(r, `I could not read that as the ${field.label.toLowerCase()}. An example is ${field.sample}.`);
  }

  if (s.phase === 'confirm') {
    if (/^(yes|yep|yeah|ok|thanks|thank|great|that worked|it worked|solved)\b/i.test(text)) {
      s.phase = 'resolved';
      s.step = 6;
      s.resolvedAt = r.at;
      log(r, { kind: 'system', title: 'Resolved by bot, customer confirmed' });
      return bot(r, 'Glad that is sorted. I have saved a note of what we checked.');
    }
    return handoff(r, 'Customer said the answer did not solve it');
  }

  const result = classify(text);
  const decision = route(result, r.rules.threshold);
  turn.scores = result.scores;
  s.result = result;
  s.decision = decision;
  log(r, {
    kind: 'system',
    title: `Routing: ${decision}`,
    detail: `${INTENTS[result.intent].label} scored ${Math.round(result.confidence * 100)}%, threshold ${Math.round(r.rules.threshold * 100)}%.`,
  });
  if (decision === 'automate') return start(r, result.intent as SopKey);
  if (s.phase === 'clarify') return handoff(r, 'Still unclear after one clarifying question');
  if (decision === 'handoff') return handoff(r, 'Intent confidence too low to ask a useful question');
  s.phase = 'clarify';
  bot(r, 'Is it about a payment that failed, a charge you see twice, or an identity check?');
}

const INJECTIONS: Record<InjectionKind, string> = { hallucination: 'False answer', webhook: 'Dropped ledger event' };

function inject(r: Run, kind: InjectionKind, key: SopKey) {
  const { s } = r;
  if (closed(s)) return;
  log(r, { kind: 'injection', title: `Break it: ${INJECTIONS[kind]}` });
  if (!s.intent) {
    const opener = SOPS[key].opener;
    s.messages.push({ from: 'customer', text: opener, at: r.at });
    s.result = classify(opener);
    s.decision = 'automate';
    log(r, { kind: 'customer', title: 'Customer turn', detail: opener, scores: s.result.scores });
    start(r, key);
    if (closed(s)) return;
  }
  const sop = SOPS[s.intent as SopKey];
  if (kind === 'webhook') return ledgerFailure(r);
  const why = r.ledgerDown ? `${sop.check.source} is unavailable, so the claim cannot be verified.` : sop.contradiction;
  s.blocked = why;
  s.messages.push({ from: 'held', text: sop.badDraft, at: r.at });
  log(r, { kind: 'risk', title: 'Draft blocked by claim check', detail: why });
  handoff(r, 'Draft reply contradicted the system of record', `${why} The false draft was never sent.`);
}

export function run(thread: Thread, rules: RuleConfig): ThreadState {
  const scenario = SCENARIOS[thread.scenario];
  const r: Run = { s: fresh(), rules, at: 0, ledgerDown: scenario.ledgerDown };
  for (const action of thread.actions) {
    r.at = action.at;
    if (action.type === 'say') customer(r, action.text);
    else if (action.type === 'inject') inject(r, action.kind, scenario.sop);
    else log(r, { kind: 'system', title: `Clock skipped ahead ${Math.round(action.seconds / 60)} minutes` });
  }
  return r.s;
}

/** The deadline at time `now`, plus the log entry for a missed one. */
export function sla(s: ThreadState, scenario: Thread['scenario'], rules: RuleConfig, now: number): { status: SlaStatus; timeline: LogEntry[] } {
  const person = s.phase === 'human';
  const targetMinutes = person ? s.packet!.slaMinutes : SOPS[s.intent ?? SCENARIOS[scenario].sop].slaMinutes;
  const started = s.messages.length > 0;
  const from = person ? s.handoffAt! : (s.messages[0]?.at ?? 0);
  const deadline = from + targetMinutes * 60;
  const clock = s.resolvedAt ?? now;
  const breached = started && clock >= deadline;
  const paged = breached && rules.pageOnBreach;
  const status: SlaStatus = {
    owner: person ? 'person' : 'bot',
    targetMinutes,
    remainingSeconds: started ? Math.max(0, Math.ceil(deadline - clock)) : targetMinutes * 60,
    breached,
    paged,
  };
  if (!breached) return { status, timeline: s.log };
  const entry: LogEntry = paged
    ? { at: deadline, kind: 'sla', title: 'Deadline missed, shift lead paged' }
    : { at: deadline, kind: 'risk', title: 'Deadline missed, nobody paged', detail: 'The paging rule is off.' };
  return { status, timeline: [...s.log, entry].sort((a, b) => a.at - b.at) };
}

export const say = (text: string, at: number): Action => ({ type: 'say', text, at });
