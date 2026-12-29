import { SKUS, floorPrice, DEFAULT_SETTINGS } from '../pricing/engine.js';

/**
 * Auto-refund without a ledger check. It saves `handling` on every claim but
 * pays out in full on each claim that was only a bank hold.
 */
export function autoRefund({ claims, holdShare, refund, handling }) {
  const saved = claims * handling;
  const lost = claims * holdShare * refund;
  return { saved, lost, net: saved - lost, killAt: handling / refund };
}

/** Always matching the competitor: how often does that land under our floor? */
export function priceMatch(floorMargin) {
  const rows = SKUS.map((sku) => {
    const floor = floorPrice(sku, { ...DEFAULT_SETTINGS, floorMargin });
    return { sku, floor, under: sku.competitor < floor };
  });
  return { rows, under: rows.filter((r) => r.under).length };
}

export const LABELS = [
  { key: 'payment', name: 'Payment failed', rule: 'Money did not move. Includes declines and timeouts.' },
  { key: 'duplicate', name: 'Duplicate charge', rule: 'Two entries, same amount, same order.' },
  { key: 'dispute', name: 'Dispute', rule: 'Customer denies making or authorising the purchase.' },
  { key: 'identity', name: 'Identity check', rule: 'Verification blocks the customer, whatever they were trying to do.' },
];

export const TIE_BREAKERS = [
  'Label what blocks the customer now, not what they mention first.',
  'If the customer denies the purchase, choose Dispute even when a duplicate is visible.',
  'If two labels still fit, choose the one with the shorter escalation deadline and flag it.',
  'Never infer intent from tone. An angry message is not a dispute.',
];

// a and b are two simulated annotators working before the tie-breakers existed.
export const ITEMS = [
  { text: 'Checkout says declined, and I have tried two cards.', gold: 'payment', a: 'payment', b: 'payment', why: 'No money moved. A plain decline.' },
  { text: 'There are two $30 charges for order 5512.', gold: 'duplicate', a: 'duplicate', b: 'duplicate', why: 'Same amount, same order, two entries.' },
  { text: 'I never bought this, and you charged me twice for it!', gold: 'dispute', a: 'duplicate', b: 'dispute', why: 'Tie-breaker 2: denying the purchase outranks the duplicate.' },
  { text: 'My payment will not go through until I verify my ID, and the ID page is stuck.', gold: 'identity', a: 'payment', b: 'identity', why: 'Tie-breaker 1: the ID page is what blocks them now.' },
  { text: 'This is ridiculous. Payment error AGAIN. Fix your site.', gold: 'payment', a: 'payment', b: 'dispute', why: 'Tie-breaker 4: anger is not a dispute.' },
  { text: 'My passport photo keeps being rejected.', gold: 'identity', a: 'identity', b: 'identity', why: 'Verification is the blocker.' },
  { text: 'I do not recognise this charge from last Tuesday.', gold: 'dispute', a: 'dispute', b: 'dispute', why: 'Customer does not recognise the purchase.' },
  { text: 'The first try timed out, so I paid again and now I see both.', gold: 'duplicate', a: 'payment', b: 'duplicate', why: 'Tie-breaker 1: the timeout is history. Two entries is the live problem.' },
];

/** Cohen's kappa: agreement beyond what chance alone would produce. */
export function kappa(x, y) {
  const n = x.length;
  if (!n) return null;
  const observed = x.filter((v, i) => v === y[i]).length / n;
  const keys = new Set([...x, ...y]);
  let chance = 0;
  keys.forEach((k) => {
    chance += (x.filter((v) => v === k).length / n) * (y.filter((v) => v === k).length / n);
  });
  return chance === 1 ? 1 : (observed - chance) / (1 - chance);
}
