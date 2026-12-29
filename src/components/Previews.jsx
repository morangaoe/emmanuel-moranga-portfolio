import React from 'react';
import { money, signed } from './ui';
import { SKUS, bestPrice, weeklyProfit } from '../labs/pricing/engine';
import { RECORDS, summarise } from '../labs/inventory/engine';
import { SOPS } from '../labs/support/sops';
import { autoRefund } from '../labs/judgment/engine';
import { GROUPS } from '../labs/disputes/results';

// Each preview shows a real result from the lab it opens.

function Study() {
  const [untagged, older] = GROUPS;
  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {[['Accuracy', 'accuracy'], ['Relief recall', 'recall']].map(([label, key]) => (
        <div key={key}>
          <p className="mono-label">{label}</p>
          {[untagged, older].map((g) => (
            <div key={g.key} className="mt-3 text-sm">
              <p className="flex justify-between"><span className="text-neutral-300">{g.label}</span><span>{(g[key] * 100).toFixed(1)}%</span></p>
              <div className="mt-2 h-1" style={{ background: 'var(--hair)' }}><div className="h-full" style={{ width: `${g[key] * 100}%`, background: 'var(--slate)' }} /></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const band = SKUS.find((s) => s.id === 'SW-560');
const X = [52, 88];
const Y_MAX = 6000;
const left = (price) => ((price - X[0]) / (X[1] - X[0])) * 100;
const top = (profit) => 100 - (profit / Y_MAX) * 100;
const SERIES = [
  { disputes: false, color: 'var(--slate)' },
  { disputes: true, color: 'var(--terra)' },
].map((s) => {
  const peak = bestPrice(band, s.disputes);
  const path = Array.from({ length: 73 }, (_, i) => {
    const p = X[0] + i / 2;
    return `${i ? 'L' : 'M'}${left(p).toFixed(2)},${top(weeklyProfit(band, p, s.disputes)).toFixed(2)}`;
  }).join('');
  return { ...s, peak, path, y: top(weeklyProfit(band, peak, s.disputes)) };
});

// The lines stretch with the panel. Labels are HTML so they never stretch.
function Pricing() {
  const [before, after] = SERIES;
  return (
    <div>
      <p className="text-sm text-neutral-400">Weekly profit by price, before and after disputes</p>
      <div className="mono-num relative ml-8 mt-4 h-44">
        <div className="absolute inset-x-0 bottom-6 top-6">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-hidden" aria-hidden="true">
            {[2000, 4000, 6000].map((v) => <line key={v} x1="0" x2="100" y1={top(v)} y2={top(v)} stroke="var(--hair)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />)}
            {[60, 70, 80].map((p) => <line key={p} x1={left(p)} x2={left(p)} y1="0" y2="100" stroke="var(--hair)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />)}
            <line x1="0" x2="100" y1="100" y2="100" stroke="var(--axis)" vectorEffect="non-scaling-stroke" />
            {SERIES.map((s) => (
              <g key={s.color} fill="none" stroke={s.color} vectorEffect="non-scaling-stroke">
                <line x1={left(s.peak)} x2={left(s.peak)} y1="0" y2="100" vectorEffect="non-scaling-stroke" />
                <path d={s.path} strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {SERIES.map((s) => <span key={s.color} className="absolute -ml-1 -mt-1 h-2 w-2 rounded-full" style={{ left: `${left(s.peak)}%`, top: `${s.y}%`, background: s.color }} />)}
          {[0, 2000, 4000, 6000].map((v) => <span key={v} className="absolute right-full -translate-y-1/2 pr-2 text-neutral-400" style={{ top: `${top(v)}%` }}>{v ? `$${v / 1000}k` : '$0'}</span>)}
          {[60, 70, 80].map((p) => <span key={p} className="absolute top-full -translate-x-1/2 pt-1.5 text-neutral-400" style={{ left: `${left(p)}%` }}>${p}</span>)}
        </div>
        <span className="absolute top-0 whitespace-nowrap" style={{ right: `${100 - left(before.peak)}%`, color: before.color }}>Before {money(before.peak)}</span>
        <span className="absolute top-0 whitespace-nowrap" style={{ left: `${left(after.peak)}%`, color: after.color }}>{money(after.peak)} After</span>
      </div>
    </div>
  );
}

function Support() {
  const { opener, badDraft } = SOPS.duplicate_charge;
  return (
    <div className="text-sm leading-relaxed">
      <div className="border-l-2 border-transparent py-1 pl-4">
        <p className="mono-label">Customer</p>
        <p className="mt-1.5">{opener}</p>
      </div>
      <div className="mt-5 border-l-2 py-1 pl-4" style={{ borderColor: 'var(--bad-ink)' }}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="mono-label">Bot</p>
          <p className="mono-num rounded-sm border px-1.5 py-0.5" style={{ color: 'var(--bad-ink)', borderColor: 'currentColor' }}>BLOCKED · LEDGER_EMPTY</p>
        </div>
        <p className="mt-1.5 flex gap-2 text-neutral-300"><span aria-hidden="true" style={{ color: 'var(--bad-ink)' }}>−</span>{badDraft}</p>
      </div>
    </div>
  );
}

const drift = RECORDS.map((r) => summarise(r, false)).sort((a, b) => b.driftValue - a.driftValue).slice(0, 3);

function Inventory() {
  return (
    <table className="flat-table w-full text-sm">
      <thead><tr className="mono-label"><th scope="col">Product</th><th scope="col">Stock</th><th scope="col">Billing</th><th scope="col">Value</th></tr></thead>
      <tbody>
        {drift.map((r) => {
          const tone = r.billDiff > 0 ? 'var(--bad-ink)' : 'var(--warn-ink)';
          return (
            <tr key={r.key}>
              <th scope="row">{r.name}</th>
              <td>{signed(r.stockDiff)}</td>
              <td style={{ color: tone, background: `color-mix(in srgb, ${tone} 7%, transparent)` }}>{signed(r.billDiff)}</td>
              <td>{money(r.driftValue, 0)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot><tr><th scope="row" colSpan={3}>Top 3 total</th><td>{money(drift.reduce((t, r) => t + r.driftValue, 0), 0)}</td></tr></tfoot>
    </table>
  );
}

const killAt = autoRefund({ claims: 1, holdShare: 0, refund: 48, handling: 6 }).killAt * 100;
const SCALE_MAX = 25; // percent of claims shown on the bar

function Decision() {
  const limit = `${killAt.toFixed(1)}%`;
  const split = `${(killAt / SCALE_MAX) * 100}%`;
  return (
    <div>
      <p className="text-6xl font-light tracking-[-0.045em]">{limit}</p>
      <div className="mt-5 flex h-1 gap-0.5" aria-hidden="true">
        <div style={{ width: split, background: 'var(--good-ink)' }} />
        <div className="flex-1" style={{ background: 'var(--bad-ink)' }} />
      </div>
      <div className="mono-num mt-2 flex justify-between gap-4">
        <span style={{ color: 'var(--good-ink)' }}>&lt;{limit} Profitable</span>
        <span style={{ color: 'var(--bad-ink)' }}>Loss &gt;{limit}</span>
      </div>
      <p className="mt-5 text-sm text-neutral-400">Bank holds at which auto-refunds lose money</p>
    </div>
  );
}

export const PREVIEWS = { disputes: Study, pricing: Pricing, support: Support, inventory: Inventory, judgment: Decision };
