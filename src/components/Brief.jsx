import React from 'react';

const PARTS = [['problem', 'Problem'], ['constraint', 'Constraint'], ['tradeoff', 'Trade-off'], ['verification', 'Verification']];

export default function Brief({ brief }) {
  return (
    <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
      {PARTS.map(([key, label]) => (
        <div key={key}>
          <dt className="text-sm text-neutral-400">{label}</dt>
          <dd className="mt-1.5 max-w-[46ch] text-lg leading-snug text-neutral-100">{brief[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
