import React from 'react';
import { LABS } from '../data/labs';
import Brief from './Brief';
import { money, signed } from './ui';
import { SKUS, bestPrice, weeklyProfit } from '../labs/pricing/engine';
import { RECORDS, summarise } from '../labs/inventory/engine';
import { SOPS } from '../labs/support/sops';
import { autoRefund } from '../labs/judgment/engine';
import { GROUPS } from '../labs/disputes/results';

// Each preview shows a real result from the lab it opens.
const band = SKUS.find((s) => s.id === 'SW-560');
const drift = RECORDS.map((r) => summarise(r, false)).sort((a, b) => b.driftValue - a.driftValue).slice(0, 3);
const curve = (disputes) =>
  Array.from({ length: 41 }, (_, i) => {
    const p = 56 + i;
    return `${i ? 'L' : 'M'}${i * 10},${(150 - weeklyProfit(band, p, disputes) / 48).toFixed(1)}`;
  }).join('');

const [untagged, older] = GROUPS;
const PREVIEWS = {
  disputes: (
    <div className="grid gap-8 sm:grid-cols-2">
      {[['Accuracy', 'accuracy', 'Looks fair'], ['Relief recall', 'recall', 'It is not']].map(([label, key, verdict]) => (
        <div key={key}>
          <p className="mb-4 text-lg">{label}: <span className="text-neutral-400">{verdict}</span></p>
          {[untagged, older].map((g) => (
            <div key={g.key} className="mb-3 text-sm">
              <p className="flex justify-between text-neutral-300"><span>{g.label}</span><span className="tabular-nums">{(g[key] * 100).toFixed(1)}%</span></p>
              <div className="mt-1.5 h-3 bg-white/[0.05]"><div className="h-full rounded-r" style={{ width: `${g[key] * 100}%`, background: 'var(--s1)' }} /></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
  pricing: (
    <div>
      <svg viewBox="0 0 400 150" className="h-36 w-full" preserveAspectRatio="none" aria-hidden="true">
        <path d={curve(false)} fill="none" stroke="var(--s1)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={curve(true)} fill="none" stroke="var(--s2)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-3 text-sm text-neutral-300">Best {band.name.toLowerCase()} price: {money(bestPrice(band, false))} before disputes (blue), {money(bestPrice(band, true))} after (orange).</p>
    </div>
  ),
  support: (
    <div className="flex h-full flex-col justify-end gap-2 text-sm">
      <p className="self-end rounded-xl bg-[#e8e8ec] px-3 py-2 text-black">{SOPS.duplicate_charge.opener}</p>
      <p className="self-start rounded-xl border border-dashed border-neutral-500 px-3 py-2 text-neutral-400 line-through">{SOPS.duplicate_charge.badDraft}</p>
      <p className="text-neutral-300">Blocked. The ledger shows nothing to refund.</p>
    </div>
  ),
  inventory: (
    <table className="w-full text-sm">
      <thead><tr className="text-left text-neutral-400"><th className="pb-2 font-normal">Product</th><th className="pb-2 text-right font-normal">Stock</th><th className="pb-2 text-right font-normal">Billing</th><th className="pb-2 text-right font-normal">Value</th></tr></thead>
      <tbody>{drift.map((r) => <tr key={r.key} className="border-t border-white/10"><td className="py-2">{r.name}</td><td className="text-right tabular-nums">{signed(r.stockDiff)}</td><td className="text-right tabular-nums">{signed(r.billDiff)}</td><td className="text-right tabular-nums">{money(r.driftValue, 0)}</td></tr>)}</tbody>
    </table>
  ),
  judgment: (
    <div>
      <p className="text-5xl font-light tracking-[-0.04em]">{(autoRefund({ claims: 1, holdShare: 0, refund: 48, handling: 6 }).killAt * 100).toFixed(1)}%</p>
      <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-neutral-300">The share of bank holds at which automatic refunds start losing money, at $6 to handle a claim and $48 to refund one.</p>
    </div>
  ),
};

export default function Prototypes({ brief, onOpen }) {
  return (
    <section id="prototypes" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:px-10">
      <h2 className="text-3xl font-light tracking-[-0.035em] sm:text-4xl">{brief ? 'Five decisions, about a minute' : 'Prototypes you can break'}</h2>
      <p className="mt-3 max-w-[58ch] text-lg font-light leading-relaxed text-neutral-300">
        {brief ? 'The reasoning behind each prototype, without the interface.' : 'One published study and four working models. The study uses real complaint data. The other four use synthetic data.'}
      </p>
      {brief ? (
        <div className="mt-10 space-y-6">
          {LABS.map((l) => (
            <article key={l.id} className="glass p-6 md:p-10">
              <h3 className="mb-6 text-xl font-medium"><a className="textlink" href={`#/lab/${l.id}`} onClick={onOpen}>{l.title}</a></h3>
              <Brief brief={l.brief} />
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {LABS.map((l) => (
            <a key={l.id} href={`#/lab/${l.id}`} className="glass group flex flex-col p-6 md:first:col-span-2 transition-[filter] hover:brightness-125">
              <h3 className="text-xl font-medium">{l.title} <span aria-hidden="true" className="inline-block text-neutral-400 transition-transform group-hover:translate-x-1">→</span></h3>
              <p className="mt-2 max-w-[46ch] leading-relaxed text-neutral-400">{l.line}</p>
              <div className="well mt-6 flex min-h-[216px] flex-1 flex-col justify-center p-5">{PREVIEWS[l.id]}</div>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
