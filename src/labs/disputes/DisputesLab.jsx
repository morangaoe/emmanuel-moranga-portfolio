import React, { useState } from 'react';
import { Panel, Choices, Figure, Artifact, pct } from '../../components/ui';
import { PAPER, FULL_TEST, ABLATION, COMPANY_RECALL, companyShare, missedPerThousand, view } from './results';
import card from '../../artifacts/dispute-model-card.md?raw';

const METRICS = [
  { value: 'accuracy', label: 'Accuracy' },
  { value: 'macroF1', label: 'Macro-F1' },
  { value: 'recall', label: 'Relief recall' },
];

export default function DisputesLab() {
  const [metric, setMetric] = useState('accuracy');
  const [company, setCompany] = useState('all');
  const rows = view(metric, company);
  const base = rows[0].value;
  const older = rows.find((r) => r.key === 'older').value;

  return (
    <div className="space-y-6">
      <Panel title={PAPER.title} note={`${PAPER.authors}. ${PAPER.venue}.`} action={<a className="key key-solid" href={PAPER.doi} target="_blank" rel="noreferrer">Read the paper</a>}>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <Figure label="Complaints studied" value="1,417,351" />
          <Figure label="Macro-F1" value={FULL_TEST.macroF1.toFixed(4)} />
          <Figure label="ROC-AUC" value={FULL_TEST.auc.toFixed(4)} />
          <Figure label="Brier score" value={FULL_TEST.brier.toFixed(4)} />
        </div>
      </Panel>

      <Panel title="Would you ship this model?">
        <div className="flex flex-wrap gap-x-10 gap-y-5">
          <div>
            <p className="mb-2 text-sm text-neutral-400">Measure</p>
            <Choices label="Measure" options={METRICS} value={metric} onChange={(m) => { setMetric(m); if (m !== 'recall') setCompany('all'); }} />
          </div>
          {metric === 'recall' && (
            <div>
              <p className="mb-2 text-sm text-neutral-400">Company</p>
              <Choices label="Company" options={[{ value: 'all', label: 'All' }, ...Object.keys(COMPANY_RECALL).map((c) => ({ value: c, label: c }))]} value={company} onChange={setCompany} />
            </div>
          )}
        </div>
        <div className="well mt-6 space-y-5 p-5">
          {rows.map((r) => (
            <Bar key={r.key} label={r.label} note={r.n && `${r.n.toLocaleString('en-US')} complaints`} width={r.value} mark={base} value={pct(r.value, 1)}
              side={metric === 'recall' ? `${missedPerThousand(r.value)} missed per 1,000` : null} />
          ))}
          <p className="text-[13px] text-neutral-400">Dashed line: no tag</p>
        </div>
        <p aria-live="polite" className="mt-5 max-w-[70ch] leading-relaxed text-neutral-200">
          {metric === 'accuracy' && 'Looks fair.'}
          {metric === 'macroF1' && 'A gap appears.'}
          {metric === 'recall' && company === 'all' && 'Misses half of the older Americans who got relief.'}
          {metric === 'recall' && company !== 'all' && `The gap remains at ${company}.`}
        </p>
      </Panel>

      <Panel title="What the model learned" note="ROC-AUC, starting at 0.5 (guessing)">
        <div className="well space-y-4 p-5">
          {ABLATION.map((a) => <Bar key={a.label} label={a.label} width={(a.auc - 0.5) / 0.5} value={a.auc.toFixed(3)} />)}
        </div>
        <p className="mt-5 max-w-[70ch] leading-relaxed text-neutral-200">
          Company name brings {pct(companyShare())} of the gain.
        </p>
      </Panel>

      <Artifact title="Model card" name="dispute-model-card.md" text={card} />
    </div>
  );
}

function Bar({ label, note, width, mark, value, side }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 md:grid-cols-[250px_1fr_56px_150px]">
      <span className="text-sm text-neutral-200">{label}{note && <span className="block text-[13px] text-neutral-400">{note}</span>}</span>
      <span className="relative order-last col-span-2 h-4 bg-white/[0.05] md:order-none md:col-span-1">
        <span className="absolute inset-y-0 left-0 rounded-r transition-[width] duration-500" style={{ width: pct(width, 2), background: 'var(--s1)' }} />
        {mark !== undefined && <span aria-hidden="true" className="absolute -inset-y-1.5 border-l-2 border-dashed border-neutral-300" style={{ left: pct(mark, 2) }} />}
      </span>
      <span className="text-right text-sm tabular-nums">{value}</span>
      {side && <span className="col-span-2 text-[13px] text-neutral-400 md:col-span-1">{side}</span>}
    </div>
  );
}
