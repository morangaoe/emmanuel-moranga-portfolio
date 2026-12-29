import { seeded } from '../../lib/random.js';

export const AS_OF = '2026-12-28';
export const WAREHOUSES = [
  { id: 'RNO', name: 'Reno', region: 'US West' },
  { id: 'MEM', name: 'Memphis', region: 'US South' },
  { id: 'RTM', name: 'Rotterdam', region: 'Europe' },
];
export const SAFETY_DAYS = 7;

const daysAgo = (n) => new Date(Date.parse(AS_OF) - n * 86400000).toISOString().slice(0, 10);
export const ageOf = (date) => Math.round((Date.parse(AS_OF) - Date.parse(date)) / 86400000);

// [sku, name, warehouse, unit cost, price, opening, units sold per 30 days,
//  days since last sale, lead time, disputed units, planted faults]
const SPECS = [
  ['HL-204', 'Trail headlamp', 'RNO', 21, 38, 640, 240, 1, 21, 6, []],
  ['HL-204', 'Trail headlamp', 'RTM', 21, 38, 300, 180, 2, 35, 4, ['short_receipt']],
  ['BT-118', 'Bluetooth speaker', 'RNO', 34, 59, 420, 150, 1, 28, 19, ['unbilled']],
  ['BT-118', 'Bluetooth speaker', 'MEM', 34, 59, 210, 165, 1, 28, 22, []],
  ['KT-077', 'Pour-over kettle', 'MEM', 26, 49, 520, 96, 3, 14, 1, []],
  ['KT-077', 'Pour-over kettle', 'RTM', 26, 49, 118, 84, 2, 30, 0, ['return_not_posted']],
  ['PD-331', 'Standing desk mat', 'RNO', 31, 44, 190, 0, 104, 21, 0, ['write_off']],
  ['PD-331', 'Standing desk mat', 'MEM', 31, 44, 145, 12, 9, 21, 1, []],
  ['SW-560', 'Fitness band', 'RNO', 47, 72, 560, 270, 1, 24, 41, ['double_bill']],
  ['SW-560', 'Fitness band', 'MEM', 47, 72, 240, 210, 1, 24, 28, []],
  ['SW-560', 'Fitness band', 'RTM', 47, 72, 480, 126, 2, 38, 12, []],
  ['LN-902', 'Linen throw', 'RTM', 18, 42, 260, 0, 192, 30, 0, []],
  ['LN-902', 'Linen throw', 'MEM', 18, 42, 175, 0, 71, 30, 0, []],
  ['CB-415', 'USB-C hub', 'RNO', 14, 32, 380, 300, 1, 18, 5, ['unbilled', 'short_receipt']],
  ['CB-415', 'USB-C hub', 'RTM', 14, 32, 900, 204, 2, 32, 3, []],
  ['DL-260', 'Desk lamp', 'MEM', 23, 46, 130, 0, 48, 20, 0, []],
  ['DL-260', 'Desk lamp', 'RNO', 23, 46, 310, 60, 6, 20, 2, ['return_not_posted']],
];

/** Each event records what each system posted. null means it never arrived. */
function buildEvents(spec, i) {
  const [sku, , wh, , , opening, sold, lastSale, , disputed, faults] = spec;
  const rand = seeded(400 + i * 17);
  const events = [];
  let n = 0;
  const add = (age, type, erp, wms, bill, note = '') => {
    n += 1;
    events.push({ id: `${sku}-${wh}-${String(n).padStart(2, '0')}`, date: daysAgo(age), type, erp, wms, bill, disputed: 0, note });
  };
  add(240, 'opening', opening, opening, 0);
  if (sold > 0) {
    const ages = [26, 19, 12, lastSale];
    const shares = [0.24, 0.26, 0.22].map((s) => Math.round(sold * (s + (rand() - 0.5) * 0.04)));
    shares.push(sold - shares.reduce((t, v) => t + v, 0));
    shares.forEach((q, k) => {
      const missed = faults.includes('unbilled') && k === 2;
      const doubled = faults.includes('double_bill') && k === 1;
      add(ages[k], 'shipment', -q, -q, missed ? null : doubled ? q * 2 : q,
        missed ? 'Billing event never arrived' : doubled ? 'Retry billed the same shipment twice' : '');
    });
    events[events.length - 1].disputed = disputed;
    const back = Math.max(2, Math.round(sold * 0.03));
    const lost = faults.includes('return_not_posted');
    add(8, 'return', lost ? null : back, back, -back, lost ? 'Scanned back in at the warehouse, never posted to ERP' : '');
  } else {
    add(lastSale, 'shipment', -8, -8, 8);
  }
  if (faults.includes('short_receipt')) {
    add(15, 'receipt', 120, 108, 0, 'Supplier short-shipped 12, ERP booked the full order');
  }
  if (faults.includes('write_off')) {
    add(33, 'adjustment', null, -17, 0, 'Damaged units written off on the floor only');
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export const RECORDS = SPECS.map((spec, i) => {
  const [sku, name, warehouse, cost, price, , , , leadTime] = spec;
  return { key: `${sku}-${warehouse}`, sku, name, warehouse, cost, price, leadTime, events: buildEvents(spec, i) };
});

const sum = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
const isSale = (e) => e.type === 'shipment' || e.type === 'return';

/** Billing should mirror what physically left (or came back to) the warehouse. */
export const expectedBill = (e) => (isSale(e) ? -e.wms : 0);
export const eventDrifts = (e) => (e.erp ?? 0) !== e.wms || (e.bill ?? 0) !== expectedBill(e);

/**
 * Pending disputes may still reverse. Including them takes those units out of
 * demand and reports their value as exposure. They are never netted against the
 * billing difference: that would let a dispute hide a double bill.
 */
export function summarise(record, includeDisputes) {
  const { events } = record;
  const disputed = sum(events, (e) => e.disputed);
  const erp = sum(events, (e) => e.erp ?? 0);
  const wms = sum(events, (e) => e.wms);
  const shipped = sum(events, expectedBill);
  const billed = sum(events, (e) => e.bill ?? 0);
  const recent = events.filter((e) => e.type === 'shipment' && ageOf(e.date) <= 30);
  const sold30 = Math.max(0, sum(recent, (e) => -e.wms) - (includeDisputes ? disputed : 0));
  const velocity = sold30 / 30;
  const cover = velocity > 0 ? wms / velocity : null;
  const lastSale = Math.min(...events.filter((e) => e.type === 'shipment').map((e) => ageOf(e.date)));
  const spare = cover === null ? null : cover - record.leadTime - SAFETY_DAYS;
  const stockDiff = erp - wms;
  const billDiff = billed - shipped;
  const actions = [];
  if (spare !== null && spare < 0) actions.push('reorder');
  if (stockDiff !== 0) actions.push('count');
  if (billDiff !== 0) actions.push('billing');
  if (lastSale > 60) actions.push('markdown');
  return {
    ...record, disputed, erp, wms, shipped, billed, velocity, cover, lastSale, spare, stockDiff, billDiff, actions,
    stockValue: wms * record.cost,
    exposure: includeDisputes ? disputed * record.price : 0,
    driftValue: Math.abs(stockDiff) * record.cost + Math.abs(billDiff) * record.price,
  };
}

export const ACTIONS = {
  reorder: { label: 'Reorder now', detail: 'Stock runs out before a new order lands', value: (r) => Math.ceil(-r.spare * r.velocity) * r.cost },
  count: { label: 'Recount stock', detail: 'ERP and the warehouse disagree', value: (r) => Math.abs(r.stockDiff) * r.cost },
  billing: { label: 'Fix billing', detail: 'Billed units do not match shipped units', value: (r) => Math.abs(r.billDiff) * r.price },
  markdown: { label: 'Mark down', detail: 'No sale in more than 60 days', value: (r) => r.stockValue },
};

export const BUCKETS = [
  { label: '0–30', lo: 0, hi: 30 },
  { label: '31–60', lo: 31, hi: 60 },
  { label: '61–90', lo: 61, hi: 90 },
  { label: '91–180', lo: 91, hi: 180 },
  { label: '181+', lo: 181, hi: Infinity },
];
export const inBucket = (r, b) => r.lastSale >= b.lo && r.lastSale <= b.hi;
