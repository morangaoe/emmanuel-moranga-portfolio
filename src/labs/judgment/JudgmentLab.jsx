import React, { useState } from 'react';
import { Panel, Slider, Figure, Status, Th, Td, money, pct } from '../../components/ui';
import { autoRefund, priceMatch, LABELS, TIE_BREAKERS, ITEMS, kappa } from './engine';

export default function JudgmentLab() {
  return (
    <div className="space-y-6">
      <AutoRefund />
      <PriceMatch />
      <Rubric />
    </div>
  );
}

function AutoRefund() {
  const [v, setV] = useState({ claims: 400, holdShare: 0.35, refund: 48, handling: 6 });
  const set = (k) => (n) => setV((s) => ({ ...s, [k]: n }));
  const r = autoRefund(v);
  const dead = v.holdShare > r.killAt;
  return (
    <Panel title="Rejected: refund every “charged twice” claim automatically" action={<Status tone={dead ? 'bad' : 'good'}>{dead ? 'Do not ship' : 'Worth a trial'}</Status>}
      note="It clears the queue overnight. But many second charges are bank holds that were never collected, so the refund pays out money that never came in.">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <Slider label="Claims that are only a hold" value={Math.round(v.holdShare * 100)} max={60} format={(n) => `${n}%`} onChange={(n) => set('holdShare')(n / 100)} />
          <Slider label="Claims per month" value={v.claims} min={50} max={2000} step={50} format={(n) => n.toLocaleString('en-US')} onChange={set('claims')} />
          <Slider label="Average refund" value={v.refund} min={10} max={200} format={(n) => money(n, 0)} onChange={set('refund')} />
          <Slider label="Cost to handle one claim by hand" value={v.handling} min={2} max={25} format={(n) => money(n, 0)} onChange={set('handling')} />
        </div>
        <div className="well grid grid-cols-2 content-center gap-6 p-6">
          <Figure label="Saved on handling" value={money(r.saved, 0)} note="per month" />
          <Figure label="Paid out in error" value={money(r.lost, 0)} note="per month" />
          <Figure label="Net result" value={money(r.net, 0)} note="per month" />
          <Figure label="Kill metric" value={pct(r.killAt, 1)} note="Highest share of holds it can survive" />
        </div>
      </div>
      <p className="mt-6 max-w-[70ch] leading-relaxed text-neutral-300">
        <strong className="font-medium text-white">What I would ship instead:</strong> refund automatically only when the ledger shows two settled captures for the same order. Everything else goes to a person.
      </p>
    </Panel>
  );
}

function PriceMatch() {
  const [floor, setFloor] = useState(25);
  const { rows, under } = priceMatch(floor / 100);
  return (
    <Panel title="Rejected: always match the competitor" action={<Status tone={under ? 'bad' : 'good'}>{under ? 'Do not ship' : 'Passes at this floor'}</Status>}
      note="Simple to explain and popular with sales. It also hands your margin decision to someone who does not know your costs or dispute rate.">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <Slider label="Margin you need to keep" value={floor} max={35} format={(n) => `${n}%`} onChange={setFloor} />
          <div className="mt-6"><Figure label="Kill metric: matches below the floor" value={`${under} of ${rows.length}`} note="One is enough. The rule has no way to stop itself." /></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><Th>Product</Th><Th right>Competitor</Th><Th right>Our floor</Th><Th>Match?</Th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.sku.id} className="border-t border-white/5"><Td>{r.sku.name}</Td><Td right>{money(r.sku.competitor)}</Td><Td right>{money(r.floor)}</Td><Td><Status tone={r.under ? 'bad' : 'good'}>{r.under ? 'Below floor' : 'Safe'}</Status></Td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      <p className="mt-6 max-w-[70ch] leading-relaxed text-neutral-300">
        <strong className="font-medium text-white">What I would ship instead:</strong> treat the competitor as one weighted signal behind a hard floor, as in the <a className="textlink" href="#/lab/pricing">pricing simulator</a>.
      </p>
    </Panel>
  );
}

function Rubric() {
  const [answers, setAnswers] = useState({});
  const done = Object.keys(answers).length;
  const complete = done === ITEMS.length;
  const gold = ITEMS.map((i) => i.gold);
  const before = kappa(ITEMS.map((i) => i.a), ITEMS.map((i) => i.b));
  const yours = complete ? kappa(ITEMS.map((_, i) => answers[i]), gold) : null;
  const right = ITEMS.filter((it, i) => answers[i] === it.gold).length;
  return (
    <Panel title="Ground-truth rubric: label these yourself" note="One label per message. Read the rules, then try the eight messages. Each answer shows the reasoning."
      action={done > 0 && <button type="button" className="key" onClick={() => setAnswers({})}>Clear answers</button>}>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <h3 className="font-medium">Labels</h3>
          <dl className="mt-3 space-y-3 text-sm leading-relaxed">{LABELS.map((l) => <div key={l.key}><dt className="text-neutral-100">{l.name}</dt><dd className="text-neutral-400">{l.rule}</dd></div>)}</dl>
        </div>
        <div>
          <h3 className="font-medium">Tie-breakers, in order</h3>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-neutral-300">{TIE_BREAKERS.map((t) => <li key={t}>{t}</li>)}</ol>
        </div>
      </div>

      <ol className="mt-8 grid gap-4 lg:grid-cols-2">
        {ITEMS.map((it, i) => {
          const picked = answers[i];
          const ok = picked === it.gold;
          return (
            <li key={it.text} className="well p-4">
              <p className="leading-relaxed">“{it.text}”</p>
              <div role="group" aria-label="Label" className="mt-3 flex flex-wrap gap-2">
                {LABELS.map((l) => <button key={l.key} type="button" className="key px-3 text-[13px]" aria-pressed={picked === l.key} disabled={Boolean(picked) && picked !== l.key} onClick={() => setAnswers((a) => (a[i] ? a : { ...a, [i]: l.key }))}>{l.name}</button>)}
              </div>
              <div aria-live="polite">
                {picked && <p className="mt-3 text-sm leading-relaxed text-neutral-300"><Status tone={ok ? 'good' : 'bad'}>{ok ? 'Matches' : `Ground truth: ${LABELS.find((l) => l.key === it.gold).name}`}</Status><span className="mt-1 block">{it.why}</span></p>}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 grid gap-8 border-t border-white/10 pt-6 sm:grid-cols-2">
        <Figure label="Two simulated labelers, before the tie-breakers" value={`Kappa ${before.toFixed(2)}`} note={`They agree on ${ITEMS.filter((i) => i.a === i.b).length} of 8, but some of that is luck. Kappa removes the luck.`} />
        <Figure label="You against ground truth" value={complete ? `Kappa ${yours.toFixed(2)}` : `${done} of 8 labeled`}
          note={complete ? `${right} of 8 match. I would want 0.80 or higher, on far more than eight messages, before training on these labels.` : 'Your score appears after the last message.'} />
      </div>
    </Panel>
  );
}
