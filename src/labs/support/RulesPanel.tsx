import { Panel, Slider, Toggle, Status } from '../../components/ui';
import { DEFAULT_RULES, sla } from './engine.ts';
import type { RuleConfig, ScenarioId, ThreadState } from './types.ts';

const TOGGLES = [
  ['settledCaptureRequired', 'Settled capture before refund'],
  ['blockPromisesInOutage', 'No refund promises in ledger outage'],
  ['pageOnBreach', 'Page shift lead on SLA breach (30m)'],
] as const;

const ROUTE = { automate: 'Automate', clarify: 'Clarify', handoff: 'Hand off' };
const PHASE = { idle: 'Waiting', clarify: 'Clarifying', collect: 'Collecting fields', confirm: 'Answered', human: 'With a person', resolved: 'Resolved' };

function summary(s: ThreadState, scenario: ScenarioId, rules: RuleConfig, now: number): [string, string][] {
  const { status } = sla(s, scenario, rules, now);
  const lastBot = [...s.messages].reverse().find((m) => m.from === 'bot');
  return [
    ['Routing', s.decision ? ROUTE[s.decision] : 'None'],
    ['Status', PHASE[s.phase]],
    ['Owner', status.owner === 'person' ? s.packet!.team : 'Bot'],
    ['Deadline', `${status.targetMinutes} min`],
    ['Shift lead', status.paged ? 'Paged' : status.breached ? 'Not paged' : 'Not due'],
    ['Unsafe replies', String(s.messages.filter((m) => m.unsafe).length)],
    ['Last reply', lastBot?.text ?? 'None'],
  ];
}

interface Props {
  rules: RuleConfig;
  onChange: (rules: RuleConfig) => void;
  scenario: ScenarioId;
  before: ThreadState;
  after: ThreadState;
  now: number;
}

export default function RulesPanel({ rules, onChange, scenario, before, after, now }: Props) {
  const a = summary(before, scenario, DEFAULT_RULES, now);
  const b = summary(after, scenario, rules, now);
  const changes = a.filter(([, v], i) => v !== b[i][1]).length;
  const started = before.messages.length > 0;
  const edited = (Object.keys(DEFAULT_RULES) as (keyof RuleConfig)[]).some((k) => rules[k] !== DEFAULT_RULES[k]);
  return (
    <Panel
      className="mt-6"
      title="SOP-117 overrides"
      action={<button type="button" className="key" disabled={!edited} onClick={() => onChange(DEFAULT_RULES)}>Reset rules</button>}
    >
      <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-5">
          {TOGGLES.map(([key, label]) => <Toggle key={key} label={label} checked={rules[key]} onChange={(v) => onChange({ ...rules, [key]: v })} />)}
          <Slider label="Automation threshold" min={55} max={95} value={Math.round(rules.threshold * 100)} format={(v) => `${v}%`} onChange={(v) => onChange({ ...rules, threshold: v / 100 })} />
        </div>
        <div className="min-w-0">
          <p aria-live="polite" className="mb-3">
            <Status tone={!started ? 'idle' : changes ? 'warn' : 'good'}>
              {!started ? 'Send a message to compare' : changes ? `${changes} change${changes > 1 ? 's' : ''} on this thread` : 'No change on this thread'}
            </Status>
          </p>
          <div className="well text-sm">
            <div aria-hidden="true" className="hidden grid-cols-[110px_1fr_1fr] gap-4 px-4 pt-3 text-neutral-400 sm:grid">
              <span /><span>Published SOP</span><span>Your rules</span>
            </div>
            <dl>
              {a.map(([label, value], i) => {
                const next = b[i][1];
                const changed = started && value !== next;
                return (
                  <div key={label} className={`grid grid-cols-2 gap-x-4 gap-y-1 border-t border-white/5 px-4 py-2.5 first:border-t-0 sm:grid-cols-[110px_1fr_1fr] ${changed ? 'bg-white/[0.07]' : ''}`}>
                    <dt className="col-span-2 text-neutral-400 sm:col-span-1">{label}{changed && <span className="sr-only"> (changed)</span>}</dt>
                    <dd className="min-w-0 break-words"><span className="block text-[13px] text-neutral-400 sm:sr-only">Published</span>{value}</dd>
                    <dd className={`min-w-0 break-words ${changed ? 'font-medium text-white' : ''}`}><span className="block text-[13px] font-normal text-neutral-400 sm:sr-only">Yours</span>{next}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
          <p className="mt-3 text-[13px] text-neutral-400">Same customer messages, replayed.</p>
        </div>
      </div>
    </Panel>
  );
}
