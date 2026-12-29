import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, Status, Choices, Artifact, CopyButton, pct } from '../../components/ui';
import { SOPS, SCENARIOS } from './sops.ts';
import { INTENTS } from './classifier.ts';
import { DEFAULT_RULES, requiredFields, run, say, sla } from './engine.ts';
import { buildExport, clock } from './report.ts';
import RulesPanel from './RulesPanel.tsx';
import AuditLog from './AuditLog.tsx';
import { REDLINE, redlineMarkdown } from '../../artifacts/escalation-sop.ts';
import type { Action, Message, Packet, Phase, RuleConfig, ScenarioId, Sop, ThreadState } from './types.ts';

const PHASES: Record<Phase, [tone: 'idle' | 'warn' | 'good', label: string]> = {
  idle: ['idle', 'Waiting'],
  clarify: ['warn', 'Clarifying'],
  collect: ['good', 'Collecting fields'],
  confirm: ['good', 'Waiting for confirmation'],
  human: ['warn', 'With a person'],
  resolved: ['good', 'Resolved'],
};

const SCENARIO_OPTIONS = (Object.keys(SCENARIOS) as ScenarioId[]).map((value) => ({ value, label: SCENARIOS[value].label }));

export default function SupportLab() {
  const [scenario, setScenario] = useState<ScenarioId>('duplicate_charge');
  const [actions, setActions] = useState<Action[]>([]);
  const [rules, setRules] = useState<RuleConfig>(DEFAULT_RULES);
  const [text, setText] = useState('');
  const [now, setNow] = useState(0);
  const startedAt = useRef(0);
  const skipped = useRef(0);
  const threadBox = useRef<HTMLDivElement>(null);

  const thread = useMemo(() => ({ scenario, actions }), [scenario, actions]);
  const state = useMemo(() => run(thread, rules), [thread, rules]);
  const published = useMemo(() => run(thread, DEFAULT_RULES), [thread]);

  const started = actions.length > 0;
  const done = state.phase === 'human' || state.phase === 'resolved';
  const { status, timeline } = sla(state, scenario, rules, now);
  const base = SCENARIOS[scenario];
  const sop = SOPS[state.intent ?? base.sop];
  const human = state.phase === 'human';

  const elapsed = () => (startedAt.current ? (Date.now() - startedAt.current) / 1000 + skipped.current : 0);

  useEffect(() => {
    if (!started || state.phase === 'resolved') return undefined;
    const id = setInterval(() => setNow(elapsed()), 1000);
    return () => clearInterval(id);
  }, [started, state.phase]);

  useEffect(() => {
    const el = threadBox.current;
    if (el) el.scrollTop = state.messages.length ? el.scrollHeight : 0;
  }, [state.messages.length]);

  const reset = (next: ScenarioId = scenario) => {
    setScenario(next);
    setActions([]);
    setText('');
    setNow(0);
    startedAt.current = 0;
    skipped.current = 0;
  };

  type NewAction = Action extends infer A ? (A extends Action ? Omit<A, 'at'> : never) : never;
  const act = (action: NewAction) => {
    if (!startedAt.current) startedAt.current = Date.now();
    if (action.type === 'advance') skipped.current += action.seconds;
    const at = elapsed();
    setNow(at);
    setActions((list) => [...list, { ...action, at } as Action]);
  };
  const send = (value: string) => {
    if (value.trim()) act(say(value, 0));
    setText('');
  };

  const field = state.phase === 'collect' && state.intent ? SOPS[state.intent].fields.find((f) => !state.fields[f.key]) : undefined;
  const suggestions = done ? []
    : field ? [field.sample, 'I do not know']
      : state.phase === 'confirm' ? ['Yes, that worked', 'No, still not fixed']
        : state.phase === 'clarify' ? [sop.opener, 'It is just broken']
          : [sop.opener, base.vague];

  const [tone, phaseLabel] = PHASES[state.phase];

  return (
    <>
      <div className="mb-6">
        <Choices label="Scenario" value={scenario} onChange={reset} options={SCENARIO_OPTIONS} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Customer thread" action={<button type="button" className="key" onClick={() => reset()} disabled={!started}>Start over</button>}>
          {base.ledgerDown && <p className="mb-3"><Status tone="bad">Payment ledger unavailable</Status></p>}
          <div ref={threadBox} role="log" aria-live="polite" aria-label="Conversation" tabIndex={0} className="flex h-[400px] flex-col gap-5 overflow-y-auto border-y border-[var(--hair)] py-4 pr-2">
            {!state.messages.length && <p className="m-auto text-sm text-neutral-400">You are the customer.</p>}
            {state.messages.map((m, i) => <Turn key={i} m={m} />)}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {suggestions.map((s) => <button key={s} type="button" className="key py-2 text-left" onClick={() => send(s)}>{s}</button>)}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input aria-label="Message as the customer" value={text} onChange={(e) => setText(e.target.value)} disabled={done} maxLength={300}
              placeholder={done ? 'Closed' : 'Type as the customer'} className="field h-11 min-w-0 flex-1 px-3 text-base text-white placeholder:text-neutral-400" />
            <button className="key key-solid h-11" disabled={done || !text.trim()}>Send</button>
          </form>
          <div className="mt-6 border-t border-white/10 pt-5">
            <h3 className="font-medium">Break it</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="key" disabled={done} onClick={() => act({ type: 'inject', kind: 'hallucination' })}>False answer</button>
              <button type="button" className="key" disabled={done || state.ledger === 'unavailable'} onClick={() => act({ type: 'inject', kind: 'webhook' })}>Drop ledger event</button>
              <button type="button" className="key" disabled={done} onClick={() => send('I want to talk to a person')}>Ask for a person</button>
            </div>
          </div>
        </Panel>

        <Panel title="Routing" action={<Status tone={tone}>{phaseLabel}</Status>}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-400">{status.owner === 'person' ? 'Person must reply in' : 'Resolve in'}</p>
              <p className="mt-1 text-4xl font-light tabular-nums tracking-[-0.03em]" role="timer" aria-live="off">{clock(status.remainingSeconds)}</p>
            </div>
            <button type="button" className="key" disabled={!started || state.phase === 'resolved' || status.breached} onClick={() => act({ type: 'advance', seconds: 1800 })}>Skip 30 min</button>
          </div>
          <p className="mt-2 min-h-[20px]" aria-live="polite">
            {status.breached && <Status tone={status.paged ? 'warn' : 'bad'}>{status.paged ? 'Deadline missed, shift lead paged' : 'Deadline missed, nobody paged'}</Status>}
          </p>

          <h3 className="mb-3 mt-5 font-medium">Intent score</h3>
          <Scores state={state} threshold={rules.threshold} />

          {state.blocked && (
            <div className="flag mt-6 text-sm leading-relaxed">
              <Status tone="bad">Draft blocked</Status>
              <p className="mt-2 text-neutral-300">{state.blocked}</p>
            </div>
          )}

          <h3 className="mb-2 mt-7 font-medium">Triggered clauses</h3>
          {state.clauses.length ? (
            <ul className="mono-num flex flex-wrap gap-x-5 gap-y-1">
              {state.clauses.map((ref) => <li key={ref}>{ref}</li>)}
            </ul>
          ) : <p className="text-sm text-neutral-400">None yet.</p>}
        </Panel>
      </div>

      <RulesPanel rules={rules} onChange={setRules} scenario={scenario} before={published} after={state} now={now} />
      <AuditLog timeline={timeline} fields={requiredFields(state, state.intent ?? base.sop)} report={() => buildExport(state, scenario, rules, now)} />
      {human && state.packet && <PacketCard packet={state.packet} />}
      <SopCard sop={sop} triggered={state.clauses} />

      <Artifact title="Redlined escalation SOP" note={REDLINE.title} name="escalation-sop-redline.md" text={redlineMarkdown}>
        <ol className="space-y-5">
          {REDLINE.lines.map((l, i) => (
            <li key={i} className="grid gap-1 md:grid-cols-[1.5fr_1fr] md:gap-8">
              <p className="leading-relaxed">
                {l.parts.map((p, j) => typeof p === 'string' ? <span key={j}>{p}</span>
                  : p.del ? <del key={j} className="mr-1 text-neutral-400 decoration-[var(--bad)]">{p.del}</del>
                    : <ins key={j} className="decoration-[var(--good)] underline-offset-4">{p.ins}</ins>)}
              </p>
              <p className="text-sm leading-relaxed text-neutral-400">{l.why}</p>
            </li>
          ))}
        </ol>
      </Artifact>
    </>
  );
}

function Scores({ state, threshold }: { state: ThreadState; threshold: number }) {
  return (
    <div className="space-y-2.5">
      {(Object.keys(INTENTS) as (keyof typeof INTENTS)[]).map((key) => {
        const score = state.result?.scores.find((s) => s.key === key)?.score ?? 0;
        return (
          <div key={key} className="grid grid-cols-[112px_minmax(0,1fr)_40px] items-center gap-3 text-sm">
            <span className="text-neutral-200">{INTENTS[key].label}</span>
            <span className="relative h-1 bg-[var(--hair)]">
              <span className="absolute inset-y-0 left-0 transition-[width] duration-300" style={{ width: pct(score, 1), background: 'var(--s1)' }} />
              <span className="absolute -inset-y-1 border-l-2 border-dashed border-neutral-300" style={{ left: pct(threshold) }} aria-hidden="true" />
            </span>
            <span className="text-right tabular-nums">{pct(score)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Turn({ m }: { m: Message }) {
  const held = m.from === 'held';
  return (
    <div className={`shrink-0 break-words text-[15px] leading-relaxed ${held || m.unsafe ? 'flag' : 'border-l-2 border-transparent py-1 pl-4'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="mono-label">{m.from === 'customer' ? 'Customer' : 'Bot'}</p>
        {held && <p className="mono-num badge">Blocked · never sent</p>}
      </div>
      <p className={`mt-1 ${held ? 'flex gap-2 text-neutral-300' : ''}`}>
        {held && <span aria-hidden="true" className="text-[var(--bad)]">−</span>}{m.text}
      </p>
      {m.unsafe && <p className="mt-2"><Status tone="bad">Unsafe: {m.unsafe}</Status></p>}
    </div>
  );
}

function PacketCard({ packet: p }: { packet: Packet }) {
  const rows: [string, string][] = [
    ['Why', p.trigger],
    ['Goes to', `${p.team}, within ${p.slaMinutes} min`],
    ['Issue', `${p.intent}${p.confidence === null ? '' : `, ${pct(p.confidence)}`}`],
    ['Verified', p.verified.join(', ') || 'Nothing yet'],
    ['Missing', p.missing.join(', ') || 'Nothing'],
    ['System says', p.finding],
    ['Customer last said', `“${p.lastCustomer}”`],
    ['Do next', p.nextAction],
  ];
  const plain = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  return (
    <Panel className="mt-3" title="Handoff summary" action={<CopyButton text={plain} label="Copy summary" />}>
      <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {rows.map(([k, v]) => <div key={k} className="min-w-0 break-words"><dt className="text-sm text-neutral-400">{k}</dt><dd className="mt-1 leading-relaxed">{v}</dd></div>)}
      </dl>
    </Panel>
  );
}

function SopCard({ sop, triggered }: { sop: Sop; triggered: string[] }) {
  return (
    <Panel className="mt-3" title={`${sop.id} ${sop.title}`}>
      <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(sop.clauses).map(([id, body]) => {
          const hit = triggered.includes(`${sop.id} ${id}`);
          return (
            <li key={id} className={`border-t pt-3 ${hit ? 'border-white' : 'border-[var(--hair)]'}`}>
              <p className="font-medium">{id}{hit && <span className="ml-2 text-sm font-normal text-neutral-300">Triggered</span>}</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-300">{body}</p>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
