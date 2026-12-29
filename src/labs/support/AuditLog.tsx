import { useState } from 'react';
import { Panel, Status, CopyButton, pct } from '../../components/ui';
import { INTENTS } from './classifier.ts';
import { clock, toMarkdown, type Report } from './report.ts';
import type { LogEntry, LogKind, RequiredField } from './types.ts';

const KINDS: Record<LogKind, { label: string; tone: 'good' | 'warn' | 'bad' | 'idle' }> = {
  customer: { label: 'Customer', tone: 'idle' },
  bot: { label: 'Bot', tone: 'idle' },
  system: { label: 'System', tone: 'idle' },
  injection: { label: 'Injection', tone: 'warn' },
  risk: { label: 'Risk', tone: 'bad' },
  handoff: { label: 'Handoff', tone: 'warn' },
  sla: { label: 'SLA', tone: 'warn' },
};

interface Props { timeline: LogEntry[]; fields: RequiredField[]; report: () => Report }

export default function AuditLog({ timeline, fields, report }: Props) {
  const [preview, setPreview] = useState(false);
  const current = report();
  const json = JSON.stringify(current, null, 2);
  const empty = !timeline.length;
  return (
    <Panel
      className="mt-3"
      title="Audit and handoff"
      action={
        <div className="flex flex-wrap gap-2">
          {empty ? <span className="text-sm text-neutral-400">Nothing to export yet</span> : (
            <>
              <CopyButton text={toMarkdown(current)} label="Copy Markdown" />
              <CopyButton text={json} label="Copy JSON" />
            </>
          )}
        </div>
      }
    >
      <h3 className="mb-2 font-medium">Required fields</h3>
      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map((f) => (
          <li key={f.label} className="min-w-0 break-words border-t border-[var(--hair)] pt-3">
            <p className="text-[13px] text-neutral-400">{f.label}</p>
            <Status tone={f.value ? 'good' : f.unavailable ? 'bad' : 'warn'}>{f.value ?? (f.unavailable ? 'Unavailable' : 'Missing')}</Status>
          </li>
        ))}
      </ul>

      <h3 className="mb-2 mt-7 font-medium">Event log</h3>
      {empty ? <p className="text-sm text-neutral-400">No events yet.</p> : (
        <ol className="max-h-[460px] overflow-y-auto border-y border-[var(--hair)]" tabIndex={0} aria-label="Event log, oldest first">
          {timeline.map((e, i) => (
            <li key={i} className="grid grid-cols-[44px_minmax(0,1fr)] gap-3 border-t border-[var(--hair)] py-3 pr-2 text-sm first:border-t-0 sm:grid-cols-[44px_100px_minmax(0,1fr)]">
              <span className="tabular-nums text-neutral-400">{clock(e.at)}</span>
              <span className="col-start-2 sm:col-start-auto"><Status tone={KINDS[e.kind].tone}>{KINDS[e.kind].label}</Status></span>
              <div className="col-start-2 min-w-0 break-words sm:col-start-auto">
                <p className="first-letter:uppercase">{e.title}</p>
                {e.detail && <p className="mt-0.5 text-neutral-400">{e.detail}</p>}
                {e.scores && (
                  <ul className="mt-2 space-y-1">
                    {e.scores.map((s) => (
                      <li key={s.key} className="grid grid-cols-[112px_minmax(0,1fr)_34px] items-center gap-2 text-[13px] text-neutral-300">
                        <span>{INTENTS[s.key].label}</span>
                        <span className="h-1 bg-[var(--hair)]" aria-hidden="true"><span className="block h-full" style={{ width: pct(s.score, 1), background: 'var(--s1)' }} /></span>
                        <span className="text-right tabular-nums">{pct(s.score)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {!empty && (
        <details className="mt-4 text-sm" onToggle={(e) => setPreview(e.currentTarget.open)}>
          <summary className="cursor-pointer text-neutral-300">Preview JSON</summary>
          {preview && <pre tabIndex={0} aria-label="Handoff JSON" className="mt-3 max-h-72 overflow-auto border-t border-[var(--hair)] pt-3 text-[12px] text-neutral-300">{json}</pre>}
        </details>
      )}
    </Panel>
  );
}
