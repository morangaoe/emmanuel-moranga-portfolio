import React, { memo } from 'react';
import { Panel, Choices, Figure, money, pct } from '../../components/ui';

const int = (v) => Math.round(v).toLocaleString('en-US');
const VIEWS = [{ value: 'weighted', label: 'Weighted' }, { value: 'raw', label: 'Unweighted' }];
const HEAD = ['Segment', 'Raw count', 'Weight per order', 'Normalized weight', 'Effective weight', 'Dispute rate', 'Part of price change'];

export default memo(function SampleTable({ results, view, onView, weights, onWeight }) {
  const { sample, delta } = results[view];
  const weighted = view === 'weighted';
  const price = (r) => (r.after.price === null ? 'no valid price' : money(r.after.price));
  const parts = sample.rows.map((r) => Math.abs(r.contribution ?? 0));
  const max = Math.max(...parts, 1e-9);
  return (
    <div id="samples" className="scroll-mt-20">
    <Panel
      className="mt-6"
      title="Weighted samples"
      note="The sample has too many orders from high-dispute channels. Weights bring each segment back to its share of real sales before the dispute rate is estimated."
      action={<Choices label="Sample view" options={VIEWS} value={view} onChange={onView} />}
    >
      <div className="mb-6 grid grid-cols-2 gap-6 md:grid-cols-4">
        <Figure label="Orders in sample" value={int(sample.n)} />
        <Figure label="Effective sample size" value={int(sample.nEff)} note={`${pct(sample.nEff / sample.n)} of the orders. Uneven weights cost precision.`} />
        <Figure label="Dispute rate" value={sample.rate === null ? 'Unknown' : pct(sample.rate, 1)} note={weighted ? 'Weighted' : 'Raw count'} />
        <Figure label="Best price after disputes" value={price(results[view])} note={weighted ? `Unweighted: ${price(results.raw)}` : `Weighted: ${price(results.weighted)}`} />
      </div>
      <table className="stack-table w-full text-sm">
        <thead><tr>{HEAD.map((h, i) => <th key={h} scope="col" className={i ? 'num' : ''}>{h}</th>)}</tr></thead>
        <tbody>
          {sample.rows.map((r, i) => (
            <tr key={r.id}>
              <th scope="row">{r.name} <span className="font-normal text-neutral-400">{r.id}</span></th>
              <td data-label={HEAD[1]}>{int(r.count)}</td>
              <td data-label={HEAD[2]} className="wide">
                <span className="flex items-center gap-3">
                  <input type="range" min={0} max={3} step={0.05} value={weights[i]} disabled={!weighted} aria-label={`Weight per order, ${r.name}`}
                    className="min-w-[90px] disabled:cursor-not-allowed disabled:opacity-40" style={{ '--fill': `${(weights[i] / 3) * 100}%` }} onChange={(e) => onWeight(i, Number(e.target.value))} />
                  <span className="w-9 shrink-0 text-right">{weighted ? weights[i].toFixed(2) : '1.00'}</span>
                </span>
              </td>
              <td data-label={HEAD[3]}>{pct(r.share, 1)}</td>
              <td data-label={HEAD[4]}>{r.effective.toFixed(2)}×</td>
              <td data-label={HEAD[5]}>{pct(r.rate, 1)}</td>
              <td data-label={HEAD[6]}>
                {r.contribution === null ? 'None' : `${r.contribution > 0 ? '+' : ''}${money(r.contribution)}`}
                <span aria-hidden="true" className="mt-1 block h-1 bg-white/[0.06]"><span className="ml-auto block h-full" style={{ width: pct(parts[i] / max, 1), background: 'var(--s2)' }} /></span>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td data-label={HEAD[1]}>{int(sample.n)}</td>
            <td className="skip" />
            <td data-label={HEAD[3]}>{pct(sample.rows.reduce((t, r) => t + r.share, 0), 1)}</td>
            <td data-label="Average effective weight">{sample.nEff ? '1.00×' : '0.00×'}</td>
            <td data-label={HEAD[5]}>{sample.rate === null ? 'Unknown' : pct(sample.rate, 1)}</td>
            <td data-label={HEAD[6]}>{delta === null ? 'None' : `${delta > 0 ? '+' : ''}${money(delta)}`}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-5 max-w-[75ch] text-sm leading-relaxed text-neutral-400">
        Segments differ only in dispute rate and share the same demand curve, so weights never move the price before disputes. Each part of the price change is that segment’s share of expected disputes. Effective sample size is (Σw)² ÷ Σw² across all orders.
      </p>
    </Panel>
    </div>
  );
});
