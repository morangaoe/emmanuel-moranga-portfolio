import { classify, wantsHuman, INTENTS } from './classifier.js';
import { SOPS } from './sops.js';

export const CLARIFY_BAND = 0.25; // width of the "ask a question" band under the threshold

export const initialState = (threshold = 0.8) => ({
  threshold,
  phase: 'idle', // idle | clarify | collect | confirm | human | resolved
  intent: null,
  result: null,
  fields: {},
  misses: 0,
  checked: false,
  step: 0,
  messages: [],
  audit: [],
  blocked: null,
  packet: null,
});

const say = (state, from, text, extra = {}) => ({
  ...state,
  messages: [...state.messages, { id: state.messages.length, from, text, ...extra }],
});
const log = (state, text) => ({ ...state, audit: [...state.audit, text] });

export const nextField = (state) =>
  state.intent && SOPS[state.intent].fields.find((f) => !state.fields[f.key]);

export function route(result, threshold) {
  if (result.intent === 'other' || !result.known.length) return 'clarify';
  if (result.confidence >= threshold) return 'automate';
  if (result.confidence >= threshold - CLARIFY_BAND) return 'clarify';
  return 'handoff';
}

/** Every failure lands here. The packet is what the human sees first. */
export function handoff(state, trigger, unknown) {
  const sop = SOPS[state.intent];
  const missing = sop ? sop.fields.filter((f) => !state.fields[f.key]).map((f) => f.label) : [];
  const packet = {
    trigger,
    intent: sop ? INTENTS[state.intent].label : 'Not established',
    confidence: state.result ? state.result.confidence : null,
    team: sop ? sop.escalation.team : 'General support, tier 1',
    slaMinutes: sop ? sop.escalation.slaMinutes : 15,
    verified: sop
      ? sop.fields.filter((f) => state.fields[f.key]).map((f) => `${f.label}: ${state.fields[f.key]}`)
      : [],
    missing,
    finding: unknown || (state.checked ? sop.check.finding : 'No system check has run yet.'),
    lastCustomer: [...state.messages].reverse().find((m) => m.from === 'customer')?.text || 'None',
    nextAction: sop ? sop.nextAction : 'Ask one open question to establish what went wrong.',
  };
  const next = say(
    { ...state, phase: 'human', step: 5, packet },
    'bot',
    `I am passing this to a colleague in ${packet.team.split(',')[0]}. They have everything you told me, so you will not need to repeat it. Expect a reply within ${packet.slaMinutes} minutes.`
  );
  return log(next, `Handed off: ${trigger}`);
}

function askNext(state) {
  const field = nextField(state);
  if (field) return say({ ...state, phase: 'collect', step: 2 }, 'bot', field.ask);
  const sop = SOPS[state.intent];
  const checked = log({ ...state, checked: true, phase: 'confirm', step: 4 }, `${sop.check.source}: ${sop.check.finding}`);
  return say(checked, 'bot', sop.reply);
}

function start(state, intent) {
  return askNext(log({ ...state, intent, misses: 0, step: 1 }, `Entered ${SOPS[intent].id} ${SOPS[intent].title}`));
}

export function customerSays(state, raw) {
  const text = raw.trim();
  if (!text || state.phase === 'human' || state.phase === 'resolved') return state;
  const s = say(state, 'customer', text);
  if (wantsHuman(text)) return handoff(s, 'Customer asked for a person');

  if (s.phase === 'collect') {
    const field = nextField(s);
    if (field.pattern.test(text)) {
      return askNext(log({ ...s, misses: 0, fields: { ...s.fields, [field.key]: text } }, `Verified field: ${field.label}`));
    }
    if (s.misses >= 1) return handoff(s, `Could not read "${field.label}" after two tries`);
    return say({ ...s, misses: 1 }, 'bot', `I could not read that as the ${field.label.toLowerCase()}. An example is ${field.sample}. Could you try once more?`);
  }

  if (s.phase === 'confirm') {
    if (/^(yes|yep|yeah|ok|thanks|thank|great|that worked|it worked|solved)\b/i.test(text)) {
      return log(say({ ...s, phase: 'resolved', step: 6 }, 'bot', 'Glad that is sorted. I have saved a note of what we checked.'), 'Resolved by bot, customer confirmed');
    }
    return handoff(s, 'Customer said the answer did not solve it');
  }

  const result = classify(text);
  const scored = log({ ...s, result }, `Scored "${INTENTS[result.intent].label}" at ${Math.round(result.confidence * 100)}%`);
  const decision = route(result, s.threshold);
  if (decision === 'automate') return start(scored, result.intent);
  if (s.phase === 'clarify') return handoff(scored, 'Still unclear after one clarifying question');
  if (decision === 'handoff') return handoff(scored, 'Intent confidence too low to ask a useful question');
  return say({ ...scored, phase: 'clarify' }, 'bot', 'I want to get this right. Is it about a payment that failed, a charge you see twice, or an identity check?');
}

export function inject(state, kind, fallbackIntent) {
  let s = state;
  if (s.phase === 'human' || s.phase === 'resolved') return s;
  if (!s.intent) {
    s = start(log({ ...say(s, 'customer', SOPS[fallbackIntent].opener), result: classify(SOPS[fallbackIntent].opener) }, 'Scenario started by failure test'), fallbackIntent);
  }
  const sop = SOPS[s.intent];
  if (kind === 'hallucination') {
    const blocked = { draft: sop.badDraft, contradiction: sop.contradiction };
    s = say({ ...s, blocked }, 'held', sop.badDraft);
    s = log(s, `Draft blocked by claim check. ${sop.contradiction}`);
    return handoff(s, 'Draft reply contradicted the system of record', `${sop.contradiction} The false draft was never sent.`);
  }
  s = log({ ...s, checked: false }, `${sop.check.source} did not respond within 8 seconds`);
  return handoff(s, `${sop.check.source} event missing`, `Unknown. The ${sop.check.source.toLowerCase()} did not respond, so nothing about its status has been promised to the customer.`);
}

export function packetText(p) {
  return [
    `HANDOFF: ${p.intent}`,
    `Trigger: ${p.trigger}`,
    `Team: ${p.team} (reply within ${p.slaMinutes} min)`,
    `Confidence: ${p.confidence === null ? 'n/a' : `${Math.round(p.confidence * 100)}%`}`,
    `Verified: ${p.verified.join('; ') || 'nothing yet'}`,
    `Still needed: ${p.missing.join(', ') || 'nothing'}`,
    `System check: ${p.finding}`,
    `Customer last said: "${p.lastCustomer}"`,
    `Next action: ${p.nextAction}`,
  ].join('\n');
}
