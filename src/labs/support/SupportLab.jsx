import React, { useEffect, useRef, useState } from 'react';
import { Panel, Slider, Status, Choices, Artifact, CopyButton, pct } from '../../components/ui';
import { SOPS } from './sops';
import { INTENTS } from './classifier';
import { initialState, customerSays, inject, nextField, packetText, CLARIFY_BAND } from './engine';
import { REDLINE, redlineMarkdown } from '../../artifacts/escalation-sop';

const PHASES = {
  idle: ['idle', 'Waiting for the customer'],
  clarify: ['warn', 'Unsure, asked one question'],
  collect: ['good', 'Bot is collecting details'],
  confirm: ['good', 'Bot answered, waiting for confirmation'],
  human: ['warn', 'Handed to a person'],
  resolved: ['good', 'Resolved by the bot'],
};

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function SupportLab() {
  const [scenario, setScenario] = useState('duplicate_charge');
  const [threshold, setThreshold] = useState(0.8);
  const [state, setState] = useState(() => initialState(0.8));
  const [text, setText] = useState('');
  const [left, setLeft] = useState(null);
  const thread = useRef(null);

  const started = state.messages.length > 0;
  const human = state.phase === 'human';
  const done = human || state.phase === 'resolved';
  const sop = SOPS[state.intent || scenario];
  const target = human ? state.packet.slaMinutes : sop.slaMinutes;
  const deadlineKey = !started ? 'off' : state.phase === 'resolved' ? 'done' : human ? 'human' : `bot-${target}`;

  useEffect(() => {
    if (deadlineKey === 'off') return setLeft(null);
    if (deadlineKey === 'done') return undefined;
    const end = Date.now() + target * 60000;
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadlineKey, target]);

  useEffect(() => {
    thread.current.scrollTop = started ? thread.current.scrollHeight : 0;
  }, [state.messages.length, started]);

  const reset = (next = scenario, th = threshold) => {
    setScenario(next);
    setState(initialState(th));
    setText('');
  };
  const send = (value) => {
    setState((s) => customerSays(s, value));
    setText('');
  };

  const field = state.phase === 'collect' ? nextField(state) : null;
  const suggestions = done
    ? []
    : field
      ? [field.sample, 'I do not know']
      : state.phase === 'confirm'
        ? ['Yes, that worked', 'No, still not fixed']
        : [SOPS[scenario].opener, state.phase === 'clarify' ? 'It is just broken' : 'Something about my card'];

  const [tone, phaseLabel] = PHASES[state.phase];

  return (
    <>
      <div className="mb-6">
        <Choices label="Scenario" value={scenario} onChange={(v) => reset(v)} options={Object.entries(INTENTS).filter(([k]) => SOPS[k]).map(([value, i]) => ({ value, label: i.label }))} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Customer thread"
          note="You are the customer. Use a suggestion or type anything."
          action={<button type="button" className="key" onClick={() => reset()} disabled={!started}>Start over</button>}
        >
          <div ref={thread} role="log" aria-live="polite" aria-label="Conversation" tabIndex={0} className="well flex h-[400px] flex-col gap-3 overflow-y-auto p-4">
            {!started && <p className="m-auto max-w-[30ch] text-center text-sm text-neutral-400">No messages yet. Send one to see how it gets scored and routed.</p>}
            {state.messages.map((m) => <Bubble key={m.id} m={m} />)}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {suggestions.map((s) => <button key={s} type="button" className="key py-2 text-left" onClick={() => send(s)}>{s}</button>)}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input aria-label="Message as the customer" value={text} onChange={(e) => setText(e.target.value)} disabled={done} maxLength={300}
              placeholder={done ? 'Conversation closed. Start over to try again.' : 'Type as the customer'} className="well h-11 min-w-0 flex-1 px-3 text-base text-white placeholder:text-neutral-400" />
            <button className="key key-solid h-11" disabled={done || !text.trim()}>Send</button>
          </form>
          <div className="mt-6 border-t border-white/10 pt-5">
            <h3 className="font-medium">Break it</h3>
            <p className="mt-1 text-sm text-neutral-400">Works at any point before the conversation closes.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="key" disabled={done} onClick={() => setState((s) => inject(s, 'hallucination', scenario))}>Simulate a false answer</button>
              <button type="button" className="key" disabled={done} onClick={() => setState((s) => inject(s, 'webhook', scenario))}>Drop the ledger event</button>
              <button type="button" className="key" disabled={done} onClick={() => send('I want to talk to a person')}>Ask for a person</button>
            </div>
          </div>
        </Panel>

        <Panel title="Routing inspector" action={<Status tone={tone}>{phaseLabel}</Status>}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-400">{human ? 'Time left for a person to reply' : 'Time left to resolve'}</p>
              <p className="mt-1 text-4xl font-light tabular-nums tracking-[-0.03em]" role="timer" aria-live="off">{clock(left ?? target * 60)}</p>
            </div>
            <p className="text-sm text-neutral-400">{left === 0 ? 'Deadline missed, shift lead paged' : `Target ${target} minutes`}</p>
          </div>

          <h3 className="mb-3 mt-7 font-medium">Intent score</h3>
          <div className="space-y-2.5">
            {Object.entries(INTENTS).map(([key, i]) => {
              const score = state.result?.scores.find((s) => s.key === key)?.score ?? 0;
              return (
                <div key={key} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 text-sm">
                  <span className="text-neutral-200">{i.label}</span>
                  <span className="relative h-3 rounded-r bg-white/[0.06]">
                    <span className="absolute inset-y-0 left-0 rounded-r transition-[width] duration-300" style={{ width: pct(score, 1), background: 'var(--s1)' }} />
                    <span className="absolute -inset-y-1 border-l-2 border-dashed border-neutral-300" style={{ left: pct(threshold) }} aria-hidden="true" />
                  </span>
                  <span className="text-right tabular-nums">{state.result ? pct(score) : '0%'}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-5">
            <Slider label="Confidence needed to automate" min={50} max={95} value={Math.round(threshold * 100)} format={(v) => `${v}%`}
              onChange={(v) => { setThreshold(v / 100); setState((s) => ({ ...s, threshold: v / 100 })); }}
              hint={`From ${pct(Math.max(0, threshold - CLARIFY_BAND))} up to the line, the bot asks one question. Below that, a person takes over. Applies to the next message scored.`} />
          </div>

          {state.blocked && (
            <div className="well mt-6 p-4 text-sm leading-relaxed">
              <Status tone="bad">Draft blocked before sending</Status>
              <p className="mt-2 text-neutral-300">{state.blocked.contradiction}</p>
            </div>
          )}

          <h3 className="mb-2 mt-7 font-medium">Audit note</h3>
          {state.audit.length ? (
            <ol className="space-y-1.5 text-sm leading-relaxed text-neutral-300">{state.audit.map((a, i) => <li key={i}>{a}</li>)}</ol>
          ) : <p className="text-sm text-neutral-400">Fills in as the conversation runs.</p>}
        </Panel>
      </div>

      {human && <Packet packet={state.packet} />}
      <SopCard sop={sop} state={state} live={Boolean(state.intent)} />

      <Artifact title="Redlined escalation SOP" note={REDLINE.title} name="escalation-sop-redline.md" text={redlineMarkdown}>
        <ol className="space-y-5">
          {REDLINE.lines.map((l, i) => (
            <li key={i} className="grid gap-1 md:grid-cols-[1.5fr_1fr] md:gap-8">
              <p className="leading-relaxed">
                {l.parts.map((p, j) => typeof p === 'string' ? <span key={j}>{p}</span>
                  : p.del ? <del key={j} className="mr-1 text-neutral-400 decoration-[var(--bad)] decoration-2">{p.del}</del>
                    : <ins key={j} className="decoration-[var(--good)] decoration-2 underline-offset-4">{p.ins}</ins>)}
              </p>
              <p className="text-sm leading-relaxed text-neutral-400">{l.why}</p>
            </li>
          ))}
        </ol>
      </Artifact>
    </>
  );
}

function Bubble({ m }) {
  if (m.from === 'held') {
    return (
      <div className="max-w-[88%] self-start rounded-xl border border-dashed border-neutral-500 px-4 py-3 text-sm">
        <Status tone="bad">Never sent to the customer</Status>
        <p className="mt-1.5 text-neutral-400 line-through">{m.text}</p>
      </div>
    );
  }
  const mine = m.from === 'customer';
  return (
    <div className={`max-w-[88%] rounded-xl px-4 py-2.5 text-[15px] leading-relaxed ${mine ? 'self-end bg-[#e8e8ec] text-black' : 'self-start bg-[#1e1e21] text-neutral-100'}`}>
      <span className="sr-only">{mine ? 'Customer: ' : 'Bot: '}</span>{m.text}
    </div>
  );
}

function Packet({ packet: p }) {
  const rows = [
    ['Why it was handed over', p.trigger],
    ['Goes to', `${p.team}, reply within ${p.slaMinutes} minutes`],
    ['Issue', `${p.intent}${p.confidence === null ? '' : `, scored ${pct(p.confidence)}`}`],
    ['Customer already gave', p.verified.join(', ') || 'Nothing yet'],
    ['Still needed', p.missing.join(', ') || 'Nothing'],
    ['What the system says', p.finding],
    ['Customer last said', `“${p.lastCustomer}”`],
    ['Do this next', p.nextAction],
  ];
  return (
    <Panel className="mt-6" title="Handoff summary" note="What the person sees before they type a word." action={<CopyButton text={packetText(p)} label="Copy summary" />}>
      <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {rows.map(([k, v]) => <div key={k}><dt className="text-sm text-neutral-400">{k}</dt><dd className="mt-1 leading-relaxed">{v}</dd></div>)}
      </dl>
    </Panel>
  );
}

function SopCard({ sop, state, live }) {
  const steps = [
    ['Entry criteria', sop.entry],
    ['Collect these fields', null],
    [`Check the ${sop.check.source.toLowerCase()}`, sop.rule],
    ['Answer and confirm', 'State what the record shows, then ask if it solved the problem.'],
    ['Escalate if needed', `${sop.escalation.when}. Goes to ${sop.escalation.team}, reply within ${sop.escalation.slaMinutes} minutes.`],
    ['Write the audit note', sop.audit],
  ];
  return (
    <Panel className="mt-6" title={`${sop.id} ${sop.title}`} note="The bot reads its questions, checks and deadlines from this record. Change the SOP and the bot changes with it.">
      <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map(([title, body], i) => {
          const current = live && state.step === i + 1;
          return (
            <li key={title} aria-current={current ? 'step' : undefined} className={`border-t-2 pt-3 ${current ? 'border-white' : 'border-white/10'}`}>
              <p className="font-medium">{i + 1}. {title}{current && <span className="ml-2 text-sm font-normal text-neutral-300">(now)</span>}</p>
              {body && <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">{body}</p>}
              {i === 1 && (
                <ul className="mt-2 space-y-1.5">
                  {sop.fields.map((f) => <li key={f.key}><Status tone={live && state.fields[f.key] ? 'good' : 'idle'}>{f.label}: {live && state.fields[f.key] ? state.fields[f.key] : 'required'}</Status></li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
