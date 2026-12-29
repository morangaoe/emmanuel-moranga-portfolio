import React, { useId } from 'react';
import { useCopy } from '../lib/hooks';

export const money = (v, digits = 2) =>
  `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const pct = (v, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0');

export function Panel({ title, note, action, children, className = '' }) {
  return (
    <section className={`glass min-w-0 p-5 md:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-prose">
            <h2 className="text-lg font-medium tracking-[-0.01em]">{title}</h2>
            {note && <p className="mt-1 text-sm leading-relaxed text-neutral-400">{note}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Slider({ label, hint, value, onChange, min = 0, max = 100, step = 1, format = (v) => v }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-neutral-200">{label}</label>
        <span className="text-sm tabular-nums text-white">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={String(format(value))}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` }}
      />
      {hint && <p className="text-[13px] leading-snug text-neutral-400">{hint}</p>}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-start justify-between gap-4 text-left">
      <span>
        <span className="block text-sm text-neutral-200">{label}</span>
        {hint && <span className="mt-1 block text-[13px] leading-snug text-neutral-400">{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors"
        style={{ background: checked ? 'var(--track-on)' : 'var(--track-off)', boxShadow: 'inset 0 1px 3px rgba(0,0,0,.3)' }}
      >
        <span
          className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-transform"
          style={{
            transform: checked ? 'translateX(20px)' : 'none',
            background: 'radial-gradient(circle at 35% 25%, #fff 0 10%, #5c5c64 36%, #0d0d0f 75%)',
          }}
        />
      </span>
    </button>
  );
}

export function Choices({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" className="key" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const TONES = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', idle: 'var(--idle)' };
export function Status({ tone = 'idle', children }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-neutral-100">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONES[tone] }} />
      <span>{children}</span>
    </span>
  );
}

export function Figure({ label, value, note }) {
  return (
    <div>
      <p className="text-sm text-neutral-400">{label}</p>
      <p className="mt-1 text-2xl font-medium tracking-[-0.02em]">{value}</p>
      {note && <p className="mt-1 text-[13px] leading-snug text-neutral-400">{note}</p>}
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }) {
  const [copied, copy] = useCopy();
  return (
    <button type="button" className="key" onClick={() => copy(text)}>
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  );
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Artifact({ title, note, name, text, children }) {
  return (
    <Panel
      title={title}
      note={note}
      className="mt-6"
      action={
        <div className="flex gap-2">
          <CopyButton text={text} />
          <button type="button" className="key" onClick={() => download(name, text)}>Download</button>
        </div>
      }
    >
      {children || (
        <pre tabIndex={0} aria-label={name} className="well max-h-[380px] overflow-auto p-4 font-mono text-[13px] leading-relaxed text-neutral-300">{text}</pre>
      )}
    </Panel>
  );
}

export const Th = ({ children, right }) => (
  <th scope="col" className={`whitespace-nowrap px-3 py-2 font-normal text-neutral-400 ${right ? 'text-right' : 'text-left'}`}>{children}</th>
);
export const Td = ({ children, right, className = '' }) => (
  <td className={`px-3 py-2.5 ${right ? 'whitespace-nowrap text-right tabular-nums' : ''} ${className}`}>{children}</td>
);
