import React, { memo, useCallback, useMemo, useState } from 'react';
import { Panel, Slider, Choices, Status, Figure, money, pct } from '../../components/ui';
import { useFrameValue } from '../../lib/hooks';
import { rebalance } from './engine';
import { PRESETS, GUARDRAILS, MAX_RATE, SEGMENTS, simulate, unitLedger } from './sim';
import OptimumChart from './OptimumChart';
import SampleTable from './SampleTable';

const signedMoney = (v) => `${v > 0 ? '+' : ''}${money(v)}`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const VIEWS = [{ value: 'weighted', label: 'Weighted' }, { value: 'raw', label: 'Unweighted' }];

export default function OptimizerView() {
  const [params, setParams] = useState(PRESETS.baseline.params);
  const [view, setView] = useState('weighted');
  const live = useFrameValue(params);
  const weighted = view === 'weighted';

  const set = useCallback((key, value) => setParams((p) => ({ ...p, [key]: value })), []);
  const setWeight = useCallback((i, value) => setParams((p) => ({ ...p, weights: p.weights.map((w, j) => (j === i ? value : w)) })), []);

  const results = useMemo(() => ({ weighted: simulate(live, true), raw: simulate(live, false) }), [live]);
  const result = results[view];
  const preset = Object.keys(PRESETS).find((k) => same(PRESETS[k].params, params));

  return (
    <>
      <Panel className="mb-6">
        <div className="flex flex-wrap gap-x-10 gap-y-5">
          <div>
            <p className="mb-2 text-sm text-neutral-400">Preset</p>
            <Choices label="Preset" value={preset} options={Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label }))}
              onChange={(k) => { setParams(PRESETS[k].params); setView('weighted'); }} />
          </div>
          <div>
            <p className="mb-2 text-sm text-neutral-400">Sample</p>
            <Choices label="Sample" options={VIEWS} value={view} onChange={setView} />
          </div>
        </div>
        <Summary result={result} weighted={weighted} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="order-last min-w-0 lg:order-none"><Controls params={params} set={set} /></div>
        <div className="min-w-0 space-y-6">
          <Panel title="Profit at every price" note="USD per unit offered: the value of one sale times the chance of making it.">
            <OptimumChart params={live} result={result} />
          </Panel>
          <Guardrails result={result} />
          <Ledger params={live} result={result} />
        </div>
      </div>

      <SampleTable results={results} view={view} onView={setView} weights={params.weights} onWeight={setWeight} />
    </>
  );
}

const Summary = memo(function Summary({ result, weighted }) {
  const { before, after, delta, sample } = result;
  return (
    <div className="mt-6 border-t border-white/10 pt-6">
      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
        <Figure label="Best price before disputes" value={before.price === null ? 'None' : money(before.price)} note={before.status === 'clamped' ? `Held by ${GUARDRAILS[before.binding].toLowerCase()}` : 'Dispute cost ignored'} />
        <Figure label="Best price after disputes" value={after.price === null ? 'None' : money(after.price)} note={after.status === 'clamped' ? `Held by ${GUARDRAILS[after.binding].toLowerCase()}` : 'Dispute cost included'} />
        <Figure label="Price change" value={delta === null ? 'None' : signedMoney(delta)} note="After minus before" />
        <Figure label="Dispute rate" value={sample.rate === null ? 'Unknown' : pct(sample.rate, 1)} note="Of units sold, in this sample" />
      </div>
      {delta !== null && (
        <div className="mt-6">
          <p className="text-sm text-neutral-400">
            Where the {signedMoney(delta)} comes from, by {weighted ? 'weighted' : 'unweighted'} segment.{' '}
            <button type="button" className="textlink" onClick={() => document.getElementById('samples').scrollIntoView()}>{weighted ? 'Change the weights' : 'See the samples'}</button>
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 md:grid-cols-5">
            {sample.rows.map((r) => (
              <li key={r.id} className="border-t border-white/15 pt-2 text-sm">
                <span className="block text-neutral-300">{r.name}</span>
                <span className="tabular-nums">{signedMoney(r.contribution)} <span className="text-neutral-400">at {pct(r.share)} weight</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div aria-live="polite"><Problem result={result} /></div>
    </div>
  );
});

/** Says exactly why there is no price, instead of leaving the last one up. */
function Problem({ result }) {
  const bad = [['before', result.before], ['after', result.after]].find(([, r]) => r.price === null);
  if (!bad) return null;
  const [when, r] = bad;
  let title = 'No price can be calculated';
  let body;
  if (r.status === 'no-weights') {
    body = 'Every segment has a weight of zero, so there is no sample left to estimate a dispute rate from. Raise at least one weight.';
  } else if (r.status === 'invalid') {
    body = `The value for "${r.field}" is not usable. Pick a preset to start again.`;
  } else {
    title = `No price ${when} disputes meets every guardrail`;
    const { lo, hi, conflict } = r.limits;
    const why = {
      marginFloor: 'Margin floor cannot be met at any price. Fees, refunds and the margin itself add up to the whole price. Lower the margin floor or the dispute rate.',
      maxExposure: 'Dispute exposure limit cannot be met at any price. Handling alone costs more per unit than the limit. Raise the limit, or lower the dispute rate or handling cost.',
    };
    body = conflict.length === 1 || !Number.isFinite(lo.price) || !Number.isFinite(hi.price)
      ? conflict.map((k) => why[k]).join(' ')
      : `${GUARDRAILS[lo.key]} needs at least ${money(lo.price)}, but ${GUARDRAILS[hi.key].toLowerCase()} allows at most ${money(hi.price)}. They are ${money(lo.price - hi.price)} apart. Loosen one of them.`;
  }
  return (
    <div role="status" className="well mt-6 p-4 leading-relaxed">
      <Status tone="bad"><strong className="font-medium">{title}</strong></Status>
      <p className="mt-1.5 text-neutral-300">{body}</p>
    </div>
  );
}

const OBJECTIVES = [
  ['contribution', 'Contribution', 'After card fees and disputes'],
  ['margin', 'Gross margin', 'Price minus unit cost'],
  ['revenue', 'Revenue', 'Price only'],
];
const usd = (v) => money(v);
const percent = (v) => `${Math.round(v)}%`;

const Controls = memo(function Controls({ params: p, set }) {
  const peak = Math.max(...SEGMENTS.map((s) => s.rate)) * p.disputeLevel;
  return (
    <Panel title="Objective" note="What the best price should maximise. The three always total 100%.">
      <div className="space-y-4">
        {OBJECTIVES.map(([key, label, hint]) => (
          <Slider key={key} label={label} hint={hint} value={p.objective[key]} format={percent} onChange={(v) => set('objective', rebalance(p.objective, key, v))} />
        ))}
      </div>
      <Group title="Demand">
        <Slider label="Competitor price" min={40} max={110} step={0.5} value={p.competitor} format={usd} onChange={(v) => set('competitor', v)} />
        <Slider label="Price sensitivity" min={2} max={15} step={0.5} value={p.sensitivity} hint="Higher means shoppers leave faster above the competitor price" onChange={(v) => set('sensitivity', v)} />
      </Group>
      <Group title="Costs">
        <Slider label="Unit cost" min={20} max={80} step={0.5} value={p.unitCost} format={usd} onChange={(v) => set('unitCost', v)} />
        <Slider label="Dispute level" min={0} max={4} step={0.1} value={p.disputeLevel} format={(v) => `${v.toFixed(1)}×`} hint={`Scales the rate in every segment${peak > MAX_RATE ? `, up to ${percent(MAX_RATE * 100)}` : ''}`} onChange={(v) => set('disputeLevel', v)} />
        <Slider label="Handling cost per dispute" min={0} max={80} value={p.disputeFee} format={usd} onChange={(v) => set('disputeFee', v)} />
        <Slider label="Disputes refunded in full" min={0} max={100} value={Math.round(p.refundShare * 100)} format={percent} onChange={(v) => set('refundShare', v / 100)} />
      </Group>
      <Group title="Guardrails">
        <Slider label="Minimum price" min={20} max={120} value={p.minPrice} format={usd} onChange={(v) => set('minPrice', v)} />
        <Slider label="Maximum price" min={20} max={120} value={p.maxPrice} format={usd} onChange={(v) => set('maxPrice', v)} />
        <Slider label="Margin floor" min={0} max={50} value={Math.round(p.marginFloor * 100)} format={percent} onChange={(v) => set('marginFloor', v / 100)} />
        <Slider label="Dispute exposure limit" min={0} max={30} step={0.5} value={p.maxExposure} format={usd} hint="Most expected dispute cost allowed per unit sold" onChange={(v) => set('maxExposure', v)} />
      </Group>
    </Panel>
  );
});

const Group = ({ title, children }) => (
  <><h3 className="mb-4 mt-8 text-lg font-medium">{title}</h3><div className="space-y-4">{children}</div></>
);

const limitText = (key, price) => {
  const side = key === 'minPrice' || key === 'marginFloor' ? 'At least' : 'At most';
  if (Number.isFinite(price)) return `${side} ${money(price)}`;
  return (key === 'maxExposure' && price > 0) ? 'No limit' : 'Fails at any price';
};

const Guardrails = memo(function Guardrails({ result }) {
  const { limits, binding, status } = result.after;
  if (!limits) return null;
  const clash = status === 'infeasible' ? limits.conflict : [];
  return (
    <Panel title="Guardrails after disputes" note="Each rule turned into the price limit it implies.">
      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {[...limits.lower, ...limits.upper].map((g) => (
          <li key={g.key}>
            <p className="text-sm text-neutral-400">{GUARDRAILS[g.key]}</p>
            <p className="mt-0.5 text-lg tabular-nums">{limitText(g.key, g.price)}</p>
            <Status tone={clash.includes(g.key) ? 'bad' : binding === g.key ? 'warn' : 'good'}>
              {clash.includes(g.key) ? (clash.length > 1 ? 'In conflict' : 'Cannot be met') : binding === g.key ? 'Setting the price' : 'Not limiting'}
            </Status>
          </li>
        ))}
      </ul>
    </Panel>
  );
});

const LINES = [
  ['price', 'Price', 1],
  ['unitCost', 'Unit cost', -1],
  ['fees', 'Card fees', -1],
  ['contribution', 'Expected contribution', 1, true],
  ['refunds', 'Refunds from disputes', -1],
  ['handling', 'Dispute handling', -1],
  ['net', 'Realized net value', 1, true],
];

const Ledger = memo(function Ledger({ params, result }) {
  const { before, after, sample } = result;
  if (before.price === null || after.price === null) return null;
  const a = unitLedger(params, before.price, sample.rate);
  const b = unitLedger(params, after.price, sample.rate);
  return (
    <Panel title="One unit, line by line" note="Disputes are charged in both columns, so this shows what each price really earns.">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="align-bottom text-neutral-400">
            <th scope="col" className="w-[44%] pb-2 text-left font-normal">USD per unit sold</th>
            <th scope="col" className="pb-2 text-right font-normal">Before-disputes price</th>
            <th scope="col" className="pb-2 pl-3 text-right font-normal">After-disputes price</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {LINES.map(([key, label, sign, total]) => (
            <tr key={key} className={`border-t ${total ? 'border-white/20 font-medium' : 'border-white/5'}`}>
              <th scope="row" className={`py-2.5 text-left ${total ? 'font-medium' : 'font-normal'}`}>{label}</th>
              <td className="text-right">{money(sign * a[key] || 0)}</td>
              <td className="text-right">{money(sign * b[key] || 0)}</td>
            </tr>
          ))}
          {[['Net margin', (l) => pct(l.margin, 1)], ['Win rate', (l) => pct(l.win, 1)], ['Net value per unit offered', (l) => money(l.offered)]].map(([label, f]) => (
            <tr key={label} className="border-t border-white/5 text-neutral-300">
              <th scope="row" className="py-2.5 text-left font-normal">{label}</th><td className="text-right">{f(a)}</td><td className="text-right">{f(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {b.net < 0 && <p className="mt-4"><Status tone="bad">Even the best allowed price loses money on each sale.</Status></p>}
    </Panel>
  );
});
