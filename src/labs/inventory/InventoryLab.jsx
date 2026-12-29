import React, { useState } from 'react';
import { Panel, Toggle, Status, Artifact, Th, Td, money, signed } from '../../components/ui';
import { useWidth } from '../../lib/hooks';
import { RECORDS, WAREHOUSES, ACTIONS, BUCKETS, SAFETY_DAYS, AS_OF, summarise, inBucket, eventDrifts, expectedBill } from './engine';
import sql from '../../artifacts/inventory-reconciliation.sql?raw';

const place = (id) => WAREHOUSES.find((w) => w.id === id).name;
const sum = (rows, f) => rows.reduce((t, r) => t + f(r), 0);

export default function InventoryLab() {
  const [warehouse, setWarehouse] = useState('all');
  const [disputes, setDisputes] = useState(false);
  const [action, setAction] = useState(null);
  const [bucket, setBucket] = useState(null);
  const [open, setOpen] = useState('SW-560-RNO');

  const scoped = RECORDS.filter((r) => warehouse === 'all' || r.warehouse === warehouse).map((r) => summarise(r, disputes));
  const shown = scoped
    .filter((r) => (!action || r.actions.includes(action)) && (bucket === null || inBucket(r, BUCKETS[bucket])))
    .sort((a, b) => b.driftValue - a.driftValue || a.key.localeCompare(b.key));
  const exposure = sum(scoped, (r) => r.exposure);

  return (
    <>
      <div className="glass flex flex-wrap items-end justify-between gap-6 p-5 md:p-6">
        <div>
          <label htmlFor="wh" className="block text-sm text-neutral-400">Warehouse</label>
          <select id="wh" value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="well mt-2 h-11 w-64 px-3 text-base text-white">
            <option value="all">All warehouses</option>
            {WAREHOUSES.map((w) => <option key={w.id} value={w.id}>{w.name}, {w.region}</option>)}
          </select>
        </div>
        <div className="w-full max-w-md">
          <Toggle label="Include pending disputes" checked={disputes} onChange={setDisputes}
            hint={disputes ? `${money(exposure, 0)} of sales could reverse. Those units no longer count as demand.` : 'Disputed sales currently count as real demand.'} />
        </div>
      </div>

      <div role="group" aria-label="Filter by action" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(ACTIONS).map(([key, a]) => {
          const rows = scoped.filter((r) => r.actions.includes(key));
          const on = action === key;
          return (
            <button key={key} type="button" aria-pressed={on} onClick={() => setAction(on ? null : key)} className={`glass flex flex-col justify-start p-5 text-left transition-[filter] hover:brightness-125 ${on ? 'outline outline-2 outline-white' : ''}`}>
              <span className="flex items-baseline justify-between gap-3"><span className="text-lg font-medium">{a.label}</span><span className="text-3xl font-light">{rows.length}</span></span>
              <span className="mt-2 block text-sm leading-snug text-neutral-400">{a.detail}</span>
              <span className="mt-auto block pt-3 text-sm text-neutral-200">{money(sum(rows, a.value), 0)} {key === 'reorder' ? 'to close the gap' : key === 'markdown' ? 'tied up' : 'at stake'}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <Panel title="Will it last until the next delivery?" note={`Days of stock left after the supplier lead time and a ${SAFETY_DAYS}-day buffer. Below zero, a new order arrives too late.`}>
          <SpareChart rows={scoped} open={open} onOpen={setOpen} />
        </Panel>
        <Panel title="Stock value by days since last sale" note="Select a bar to filter the table.">
          <Aging rows={scoped} bucket={bucket} onBucket={(i) => setBucket(bucket === i ? null : i)} />
        </Panel>
      </div>

      <Panel
        className="mt-6"
        title="Reconciliation"
        note="Differences are measured against the warehouse count. Select a product to see every event behind it."
        action={(action || bucket !== null) && <button type="button" className="key" onClick={() => { setAction(null); setBucket(null); }}>Clear filters</button>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr><Th>Product</Th><Th>Warehouse</Th><Th right>Counted</Th><Th right>ERP</Th><Th right>Difference</Th><Th right>Shipped</Th><Th right>Billed</Th><Th right>Difference</Th><Th right>Drift value</Th>{disputes && <Th right>In dispute</Th>}<Th right>Days to spare</Th></tr></thead>
            <tbody>
              {shown.map((r) => {
                const on = open === r.key;
                return (
                  <React.Fragment key={r.key}>
                    <tr className={`border-t border-white/5 ${on ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}>
                      <Td><button type="button" className="textlink text-left" aria-expanded={on} onClick={() => setOpen(on ? null : r.key)}>{r.name}</button> <span className="block text-neutral-400">{r.sku}</span></Td>
                      <Td>{place(r.warehouse)}</Td>
                      <Td right>{r.wms}</Td><Td right>{r.erp}</Td><Diff v={r.stockDiff} />
                      <Td right>{r.shipped}</Td><Td right>{r.billed}</Td><Diff v={r.billDiff} />
                      <Td right>{r.driftValue ? money(r.driftValue, 0) : '$0'}</Td>
                      {disputes && <Td right>{r.disputed}</Td>}
                      <Td right>{r.spare === null ? 'No sales' : signed(Math.round(r.spare))}</Td>
                    </tr>
                    {on && <tr><td colSpan={disputes ? 11 : 10} className="px-0 pb-5"><Trail r={r} /></td></tr>}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!shown.length && <p className="py-8 text-neutral-400">No products match these filters. Clear them to see everything.</p>}
      </Panel>

      <Artifact title="The SQL behind it" note="Schema, data and the two reconciliation queries. Runs as is in SQLite and gives the same differences as the table above." name="inventory-reconciliation.sql" text={sql} />
    </>
  );
}

const Diff = ({ v }) => <Td right>{v === 0 ? <span className="text-neutral-400">0</span> : <Status tone="bad"><span className="tabular-nums">{signed(v)}</span></Status>}</Td>;

function Trail({ r }) {
  const bad = r.events.filter(eventDrifts);
  return (
    <div className="well mx-1 p-4">
      <p className="mb-3 leading-relaxed">
        {bad.length
          ? <><strong className="font-medium">{bad.length === 1 ? 'One event explains' : `${bad.length} events explain`} the whole difference.</strong> {bad.map((e) => e.note).join('. ')}.</>
          : 'All three systems agree on every event.'}
      </p>
      <table className="w-full text-sm">
        <thead><tr><Th>Date</Th><Th>Event</Th><Th right>Warehouse</Th><Th right>ERP</Th><Th right>Billed</Th><Th>Finding</Th></tr></thead>
        <tbody>
          {r.events.map((e) => {
            const drift = eventDrifts(e);
            const erpBad = (e.erp ?? 0) !== e.wms;
            const billBad = (e.bill ?? 0) !== expectedBill(e);
            return (
              <tr key={e.id} className={`border-t border-white/5 ${drift ? '' : 'text-neutral-400'}`}>
                <Td className="whitespace-nowrap">{e.date}</Td>
                <Td className="capitalize">{e.type}</Td>
                <Td right>{signed(e.wms)}</Td>
                <Td right className={erpBad ? 'font-medium underline decoration-[var(--bad)] decoration-2 underline-offset-4' : ''}>{e.erp === null ? 'Missing' : signed(e.erp)}</Td>
                <Td right className={billBad ? 'font-medium underline decoration-[var(--bad)] decoration-2 underline-offset-4' : ''}>{e.bill === null ? 'Missing' : signed(e.bill)}</Td>
                <Td>{drift ? <Status tone="bad">{e.note}</Status> : 'Matches'}</Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SpareChart({ rows, open, onOpen }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const H = 320;
  const M = { t: 16, r: 18, b: 44, l: 46 };
  const CAP = 120;
  const pts = rows.filter((r) => r.spare !== null);
  const x = (v) => M.l + (v / 11) * (width - M.l - M.r);
  const y = (v) => M.t + ((CAP - Math.min(CAP, v)) / (CAP + 40)) * (H - M.t - M.b);
  const at = pts.find((r) => r.key === hover);
  const over = pts.filter((r) => r.spare > CAP).length;
  const idle = rows.length - pts.length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-5 text-[13px]"><Status tone="bad">Reorder now</Status><Status>Enough stock</Status></div>
      <div ref={ref} className="well relative">
        <svg width={width} height={H} className="block" role="group" aria-label="Days to spare against units sold per day">
          {[-40, 40, 80, 120].map((v) => (
            <g key={v}><line x1={M.l} x2={width - M.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" /><text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--axis)">{v < 0 ? `−${-v}` : v}{v === CAP ? '+' : ''}</text></g>
          ))}
          <line x1={M.l} x2={width - M.r} y1={y(0)} y2={y(0)} stroke="#b9b9c0" strokeWidth="1.5" strokeDasharray="6 4" />
          <text x={M.l - 8} y={y(0) + 4} textAnchor="end" fontSize="12" fill="#d4d4d9">0</text>
          {[0, 2, 4, 6, 8, 10].map((v) => <text key={v} x={x(v)} y={H - 24} textAnchor="middle" fontSize="12" fill="var(--axis)">{v}</text>)}
          <text x={width - M.r} y={H - 6} textAnchor="end" fontSize="12" fill="var(--axis)">Units sold per day</text>
          {pts.map((r) => (
            <g key={r.key} role="button" tabIndex={0} aria-label={`${r.name}, ${place(r.warehouse)}: ${Math.round(r.spare)} days to spare. Open audit trail.`} className="cursor-pointer"
              onPointerEnter={() => setHover(r.key)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(r.key)} onBlur={() => setHover(null)}
              onClick={() => onOpen(r.key)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r.key); } }}>
              <circle cx={x(r.velocity)} cy={y(r.spare)} r="15" fill="transparent" />
              <circle cx={x(r.velocity)} cy={y(r.spare)} r={hover === r.key || open === r.key ? 7 : 5} fill={r.spare < 0 ? 'var(--bad)' : '#8e8e96'} stroke={open === r.key ? '#fff' : 'var(--surface)'} strokeWidth="2" />
            </g>
          ))}
        </svg>
        {at && (
          <div className="glass pointer-events-none absolute z-10 w-52 p-3 text-[13px]" style={{ left: x(at.velocity) > width / 2 ? x(at.velocity) - 222 : x(at.velocity) + 14, top: Math.min(y(at.spare), H - 130) }}>
            <p className="font-medium">{at.name}, {place(at.warehouse)}</p>
            <p className="mt-1 text-neutral-300">{Math.round(at.cover)} days of cover, {at.leadTime}-day lead time</p>
            <p className="text-neutral-300">{at.velocity.toFixed(1)} sold per day</p>
          </div>
        )}
      </div>
      <p className="mt-3 text-sm text-neutral-400">
        {over > 0 && `${over} with more than ${CAP} days ${over === 1 ? 'sits' : 'sit'} on the top line. `}
        {idle > 0 && `${idle} with no recent sales ${idle === 1 ? 'is' : 'are'} not plotted.`}
      </p>
    </div>
  );
}

function Aging({ rows, bucket, onBucket }) {
  const values = BUCKETS.map((b) => sum(rows.filter((r) => inBucket(r, b)), (r) => r.stockValue));
  const max = Math.max(...values, 1);
  return (
    <div className="space-y-2">
      {BUCKETS.map((b, i) => (
        <button key={b.label} type="button" aria-pressed={bucket === i} disabled={!values[i]} onClick={() => onBucket(i)}
          className={`grid w-full grid-cols-[92px_1fr_64px] items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm enabled:hover:bg-white/5 ${bucket === i ? 'bg-white/10' : ''}`}>
          <span className="text-neutral-200">{b.label} days</span>
          <span className="h-5"><span className="block h-full rounded-r" style={{ width: `${(values[i] / max) * 100}%`, background: 'var(--s1)', opacity: bucket === null || bucket === i ? 1 : 0.35 }} /></span>
          <span className="text-right tabular-nums">{money(values[i], 0)}</span>
        </button>
      ))}
      <p className="px-2 pt-3 text-sm leading-relaxed text-neutral-400">Stock past 60 days ties up {money(values[2] + values[3] + values[4], 0)}. Snapshot of {AS_OF}, valued at unit cost.</p>
    </div>
  );
}
