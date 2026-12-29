import React from 'react';
import { LABS } from '../data/labs';
import Brief from './Brief';
import { PREVIEWS } from './Previews';

export default function Prototypes({ brief, onOpen }) {
  return (
    <section id="prototypes" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 md:px-10">
      <h2 className="text-3xl font-light tracking-[-0.035em] sm:text-4xl">{brief ? 'Decision brief' : 'Prototypes'}</h2>
      {!brief && <p className="mt-3 text-sm text-neutral-400">The study uses real data. The rest is synthetic.</p>}
      {brief ? (
        <div className="mt-10 space-y-3">
          {LABS.map((l) => (
            <article key={l.id} className="panel p-5 sm:p-7">
              <p className="mono-label">{l.index}</p>
              <h3 className="mb-7 mt-3 text-lg font-medium tracking-[-0.015em]"><a className="textlink" href={`#/lab/${l.id}`} onClick={onOpen}>{l.title}</a></h3>
              <Brief brief={l.brief} />
            </article>
          ))}
        </div>
      ) : (
        <div className="panels mt-10 grid gap-3 md:grid-cols-2">
          {LABS.map((l) => {
            const Preview = PREVIEWS[l.id];
            return (
              <a key={l.id} href={`#/lab/${l.id}`} className="panel group flex min-w-0 flex-col p-5 sm:p-7 md:first:col-span-2">
                <p className="mono-label flex justify-between"><span>{l.index}</span><span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span></p>
                <h3 className="mt-3 text-lg font-medium tracking-[-0.015em]">{l.title}</h3>
                <div className="mt-7"><Preview /></div>
              </a>
            );
          })}
          <a href="/motion.html" className="panel group p-5 sm:p-7 md:col-span-2">
            <p className="mono-label flex justify-between"><span>05 / MOTION</span><span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span></p>
            <h3 className="mt-3 text-lg font-medium tracking-[-0.015em]">Interface transitions</h3>
            <p className="mt-2 text-sm text-neutral-400">Ten small interactions, each with a replay</p>
          </a>
        </div>
      )}
    </section>
  );
}
