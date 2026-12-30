import React from 'react';
import { Artifact } from './ui';
import { parseCard, inline } from '../lib/markdown';

const Text = ({ children }) => inline(children).map((p, i) => {
  if (p.bold) return <strong key={i} className="font-medium text-white">{p.bold}</strong>;
  if (p.href) return <a key={i} className="textlink [overflow-wrap:anywhere]" href={p.href} target="_blank" rel="noreferrer">{p.href.replace('https://', '')}</a>;
  return <React.Fragment key={i}>{p.plain}</React.Fragment>;
});

function Block({ block: b }) {
  if (b.type === 'table') {
    return (
      <div className="overflow-x-auto">
        <table className={`flat-table w-full text-sm ${b.head.length > 3 ? 'lead-rows' : ''}`}>
          <thead><tr>{b.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{b.rows.map((r) => (
            <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c.replace(/^-(?=\d)/, '−')}</td> : <th key={i} scope="row">{c}</th>))}</tr>
          ))}</tbody>
        </table>
      </div>
    );
  }
  if (b.type === 'list') {
    return (
      <ul className="border-b border-[var(--hair)] text-sm leading-relaxed text-neutral-300">
        {b.items.map((item) => <li key={item} className="border-t border-[var(--hair)] py-2.5"><Text>{item}</Text></li>)}
      </ul>
    );
  }
  return <p className="text-sm leading-relaxed text-neutral-300"><Text>{b.text}</Text></p>;
}

/** Shows a Markdown model card as a page. Copy and Download still give the Markdown file. */
export default function ModelCard({ name, text }) {
  const card = parseCard(text);
  return (
    <Artifact title="Model card" note={card.title.replace(/^Model card: ./, (m) => m.at(-1).toUpperCase())} name={name} text={text}>
      <dl>
        {card.intro.map((b) => (
          <div key={b.label ?? b.text} className="grid gap-x-8 gap-y-1.5 border-t border-[var(--hair)] py-4 sm:grid-cols-[120px_minmax(0,1fr)]">
            <dt className="mono-label sm:pt-1">{b.label}</dt>
            <dd className="max-w-[75ch] text-sm leading-relaxed text-neutral-200"><Text>{b.text}</Text></dd>
          </div>
        ))}
      </dl>
      <div className="-mb-10 gap-x-12 border-t border-[var(--hair)] pt-8 lg:columns-2">
        {card.sections.map((s) => (
          <section key={s.title} className="break-inside-avoid pb-10">
            <h3 className="mb-4 font-medium">{s.title}</h3>
            <div className="space-y-4">{s.blocks.map((b, i) => <Block key={i} block={b} />)}</div>
          </section>
        ))}
      </div>
    </Artifact>
  );
}
