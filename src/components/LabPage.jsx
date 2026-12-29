import React, { Suspense, lazy } from 'react';
import { LABS } from '../data/labs';
import Brief from './Brief';

const VIEWS = {
  disputes: lazy(() => import('../labs/disputes/DisputesLab')),
  pricing: lazy(() => import('../labs/pricing/PricingLab')),
  support: lazy(() => import('../labs/support/SupportLab')),
  inventory: lazy(() => import('../labs/inventory/InventoryLab')),
  judgment: lazy(() => import('../labs/judgment/JudgmentLab')),
};

export default function LabPage({ id, brief, onOpen }) {
  const index = LABS.findIndex((l) => l.id === id);
  if (index < 0) {
    return (
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-36 md:px-10">
        <h1 className="text-3xl font-light">That prototype does not exist.</h1>
        <p className="mt-4"><a className="textlink" href="#prototypes">See all prototypes</a></p>
      </main>
    );
  }
  const lab = LABS[index];
  const next = LABS[(index + 1) % LABS.length];
  const View = VIEWS[id];
  return (
    <main className="relative mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-10 md:pt-32">
      <h1 className="text-3xl font-light tracking-[-0.035em] sm:text-5xl">{lab.title}</h1>
      <p className="mt-4 max-w-[60ch] text-lg font-light leading-relaxed text-neutral-300">{lab.line}</p>
      {!brief && <p className="mt-2 text-sm text-neutral-400">{lab.source || 'All data here is synthetic.'}</p>}
      <div className="mt-10">
        {brief ? (
          <section className="glass p-6 md:p-10"><Brief brief={lab.brief} />
            <button type="button" className="key key-solid mt-10" onClick={onOpen}>Open the prototype</button>
          </section>
        ) : (
          <Suspense fallback={<p className="text-neutral-400">Loading prototype</p>}><View /></Suspense>
        )}
      </div>
      <nav aria-label="Prototypes" className="mt-14 flex flex-wrap justify-between gap-4 text-base">
        <a className="textlink" href="#prototypes">All prototypes</a>
        <a className="textlink" href={`#/lab/${next.id}`}>Next: {next.title}</a>
      </nav>
    </main>
  );
}
