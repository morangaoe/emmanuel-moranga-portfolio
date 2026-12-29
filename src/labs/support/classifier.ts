// A small naive Bayes intent model, trained on the phrases below when the page
// loads. It is deliberately tiny so its mistakes are easy to provoke.
import type { Intent, Score, Classification } from './types.ts';

export const INTENTS: Record<Intent, { label: string; examples: string[] }> = {
  failed_payment: {
    label: 'Failed payment',
    examples: [
      'my payment failed', 'card was declined at checkout', 'payment did not go through',
      'transaction failed but my card works', 'it says payment error when I try to pay',
      'my card keeps getting declined', 'cannot complete payment', 'the payment keeps failing',
      'checkout rejected my card', 'why was my card declined',
    ],
  },
  idv_loop: {
    label: 'ID check loop',
    examples: [
      'it keeps asking me to verify my identity', 'I uploaded my ID three times',
      'verification keeps failing', 'stuck on the identity check', 'my passport photo is rejected',
      'the selfie step sends me back to the start', 'verify my account again and again',
      'my document upload is stuck', 'id verification loop', 'still asking for my drivers license',
    ],
  },
  duplicate_charge: {
    label: 'Duplicate charge',
    examples: [
      'I was charged twice', 'there are two charges on my statement', 'double charged for one order',
      'duplicate charge on my card', 'you billed me two times', 'same amount taken twice',
      'I see the charge twice in my bank app', 'charged again for the same order',
      'billed twice this month', 'two identical payments left my account',
    ],
  },
  other: {
    label: 'Something else',
    examples: [
      'how do I change my email', 'where is my parcel', 'do you ship abroad', 'cancel my subscription',
      'what are your opening hours', 'I want to change my address', 'the app is slow',
      'can I get a student discount', 'how do I delete my account', 'hello', 'I need help', 'something is wrong',
    ],
  },
};

const STOP = new Set('a an the my i is was it to for on of in and me at do be are this that you your with but when'.split(' '));

export const tokenize = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w));

const model = (() => {
  const vocab = new Set<string>();
  const counts = {} as Record<Intent, Record<string, number>>;
  const totals = {} as Record<Intent, number>;
  for (const [key, { examples }] of Object.entries(INTENTS) as [Intent, { examples: string[] }][]) {
    counts[key] = {};
    totals[key] = 0;
    for (const word of examples.flatMap(tokenize)) {
      vocab.add(word);
      counts[key][word] = (counts[key][word] || 0) + 1;
      totals[key] += 1;
    }
  }
  return { vocab, counts, totals };
})();

export function classify(text: string): Classification {
  const words = tokenize(text).filter((w) => model.vocab.has(w));
  const logs = (Object.keys(INTENTS) as Intent[]).map((key): [Intent, number] => [
    key,
    words.reduce<number>(
      (t, w) => t + Math.log(((model.counts[key][w] || 0) + 0.5) / (model.totals[key] + 0.5 * model.vocab.size)),
      0
    ),
  ]);
  const max = Math.max(...logs.map(([, v]) => v));
  const exp = logs.map(([k, v]): [Intent, number] => [k, Math.exp(v - max)]);
  const sum = exp.reduce((t, [, v]) => t + v, 0);
  const scores: Score[] = exp.map(([key, v]) => ({ key, score: v / sum })).sort((a, b) => b.score - a.score);
  return { scores, intent: scores[0].key, confidence: scores[0].score, known: words };
}

export const wantsHuman = (text: string): boolean => /\b(human|agent|person|representative|manager|someone real)\b/i.test(text);
