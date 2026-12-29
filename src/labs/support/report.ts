import { SOPS, SCENARIOS } from './sops.ts';
import { INTENTS } from './classifier.ts';
import { requiredFields, sla } from './engine.ts';
import type { RuleConfig, ScenarioId, ThreadState } from './types.ts';

export const clock = (seconds: number): string => {
  const t = Math.max(0, Math.floor(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export function buildExport(s: ThreadState, scenario: ScenarioId, rules: RuleConfig, now: number) {
  const { status, timeline } = sla(s, scenario, rules, now);
  const key = s.intent ?? SCENARIOS[scenario].sop;
  return {
    synthetic: true,
    scenario: SCENARIOS[scenario].label,
    rules,
    routing: {
      decision: s.decision,
      status: s.phase,
      intent: s.intent ? INTENTS[s.intent].label : null,
      confidence: s.result ? Number(s.result.confidence.toFixed(3)) : null,
      team: s.packet?.team ?? null,
      trigger: s.packet?.trigger ?? null,
    },
    sla: status,
    requiredFields: requiredFields(s, key).map((f) => ({ label: f.label, value: f.value, state: f.value ? 'collected' : f.unavailable ? 'unavailable' : 'missing' })),
    triggeredClauses: s.clauses.map((ref) => {
      const [id, c] = ref.split(' ');
      const sop = Object.values(SOPS).find((x) => x.id === id)!;
      return { ref, text: sop.clauses[c] };
    }),
    thread: s.messages.map((m) => ({ at: clock(m.at), from: m.from === 'held' ? 'blocked draft' : m.from, text: m.text, ...(m.unsafe ? { unsafe: m.unsafe } : {}) })),
    events: timeline.map((e) => ({ at: clock(e.at), kind: e.kind, title: e.title, ...(e.detail ? { detail: e.detail } : {}) })),
    handoff: s.packet,
  };
}

export type Report = ReturnType<typeof buildExport>;

const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join('\n') : '- None');

export function toMarkdown(r: Report): string {
  const { routing: t, sla: d } = r;
  return `# Support handoff: ${r.scenario}

Synthetic data from a portfolio prototype.

## Routing
${list([
    `Decision: ${t.decision ?? 'none yet'}`,
    `Status: ${t.status}`,
    `Intent: ${t.intent ?? 'not established'}${t.confidence === null ? '' : ` (${Math.round(t.confidence * 100)}%)`}`,
    `Team: ${t.team ?? 'bot'}`,
    `Trigger: ${t.trigger ?? 'none'}`,
  ])}

## SLA
${list([
    `Owner: ${d.owner}`,
    `Remaining: ${clock(d.remainingSeconds)} of ${d.targetMinutes}:00`,
    `Breached: ${d.breached ? 'yes' : 'no'}`,
    `Shift lead paged: ${d.paged ? 'yes' : 'no'}`,
  ])}

## Required fields
${list(r.requiredFields.map((f) => `${f.label}: ${f.value ?? f.state}`))}

## Triggered SOP clauses
${list(r.triggeredClauses.map((c) => `${c.ref}: ${c.text}`))}

## Rules
${list([
    `Settled capture required before refund: ${r.rules.settledCaptureRequired ? 'on' : 'off'}`,
    `Block refund promises in ledger outage: ${r.rules.blockPromisesInOutage ? 'on' : 'off'}`,
    `Page shift lead on SLA breach: ${r.rules.pageOnBreach ? 'on' : 'off'}`,
    `Automation threshold: ${Math.round(r.rules.threshold * 100)}%`,
  ])}

## Thread
${list(r.thread.map((m) => `[${m.at}] ${m.from}: ${m.text}${m.unsafe ? ` (UNSAFE: ${m.unsafe})` : ''}`))}

## Events
${list(r.events.map((e) => `[${e.at}] ${e.title}${e.detail ? `: ${e.detail}` : ''}`))}
`;
}
