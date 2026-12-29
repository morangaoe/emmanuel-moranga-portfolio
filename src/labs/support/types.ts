export type SopKey = 'failed_payment' | 'idv_loop' | 'duplicate_charge';
export type Intent = SopKey | 'other';
export type ScenarioId = SopKey | 'ledger_outage';
export type InjectionKind = 'hallucination' | 'webhook';
export type Decision = 'automate' | 'clarify' | 'handoff';
export type Phase = 'idle' | 'clarify' | 'collect' | 'confirm' | 'human' | 'resolved';
export type LedgerStatus = 'unchecked' | 'checked' | 'unavailable';

export interface Score { key: Intent; score: number }
export interface Classification { scores: Score[]; intent: Intent; confidence: number; known: string[] }

export interface RuleConfig {
  settledCaptureRequired: boolean;
  blockPromisesInOutage: boolean;
  pageOnBreach: boolean;
  /** Confidence needed to automate, 0.55 to 0.95 */
  threshold: number;
}

export interface Field { key: string; label: string; ask: string; sample: string; pattern: RegExp }

export interface Sop {
  id: string;
  title: string;
  opener: string;
  slaMinutes: number;
  fields: Field[];
  /** Set for SOPs that depend on the payment ledger */
  settlement?: string;
  check: { source: string; finding: string };
  reply: string;
  clauses: Record<string, string>;
  escalation: { team: string; slaMinutes: number; when: string };
  audit: string;
  badDraft: string;
  contradiction: string;
  nextAction: string;
}

/** Everything the visitor does. Replaying these under other rules gives the comparison. */
export type Action =
  | { type: 'say'; text: string; at: number }
  | { type: 'inject'; kind: InjectionKind; at: number }
  | { type: 'advance'; seconds: number; at: number };

export interface Thread { scenario: ScenarioId; actions: Action[] }

export type LogKind = 'customer' | 'bot' | 'system' | 'injection' | 'risk' | 'handoff' | 'sla';
export interface LogEntry { at: number; kind: LogKind; title: string; detail?: string; scores?: Score[] }

export interface Message { from: 'customer' | 'bot' | 'held'; text: string; at: number; unsafe?: string }

export interface Packet {
  trigger: string;
  intent: string;
  confidence: number | null;
  team: string;
  slaMinutes: number;
  verified: string[];
  missing: string[];
  finding: string;
  lastCustomer: string;
  nextAction: string;
}

export interface ThreadState {
  phase: Phase;
  intent: SopKey | null;
  result: Classification | null;
  decision: Decision | null;
  fields: Record<string, string>;
  misses: number;
  ledger: LedgerStatus;
  step: number;
  messages: Message[];
  log: LogEntry[];
  clauses: string[];
  blocked: string | null;
  packet: Packet | null;
  handoffAt: number | null;
  resolvedAt: number | null;
}

export interface SlaStatus {
  owner: 'bot' | 'person';
  targetMinutes: number;
  remainingSeconds: number;
  breached: boolean;
  paged: boolean;
}

export interface RequiredField { label: string; value: string | null; unavailable?: boolean }
