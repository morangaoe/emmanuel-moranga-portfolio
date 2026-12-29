import React, { memo, useId, useMemo, useState } from 'react';
import { useWidth } from '../../lib/hooks';
import { money, pct } from '../../components/ui';
import { GUARDRAILS, curve, demandGrid, objectiveLine, winAt } from './sim';

const H = 330;
const M = { t: 40, r: 14, b: 42, l: 52 };
const X0 = 20;
const X1 = 120;
const STEPS = 200;

const ticksFor = (lo, hi) => {
  const raw = (hi - lo) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k += 1) out.push(k * step);
  return { ticks: out, digits: step < 1 ? 2 : step % 1 ? 1 : 0 };
};

export default memo(function OptimumChart({ params, result }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const id = useId();
  const { before, after, sample } = result;

  // Demand only changes with two sliders, so cost and weight changes reuse it.
  const { competitor, sensitivity } = params;
  const lo = Math.max(X0, Math.min(params.unitCost, params.minPrice) - 4);
  const hi = Math.max(X1 * 0.8, Math.min(X1 * 1.25, Math.max(competitor * 1.35, params.maxPrice + 5, (after.price ?? 0) + 10, (after.free ?? 0) + 10)));
  const grid = useMemo(() => demandGrid({ competitor, sensitivity }, lo, hi, STEPS), [competitor, sensitivity, lo, hi]);
  const baseline = useMemo(() => curve(grid, params, 0), [grid, params]);
  const adjusted = useMemo(() => (sample.rate === null ? [] : curve(grid, params, sample.rate)), [grid, params, sample.rate]);

  const top = Math.max(0.5, ...baseline) * 1.1;
  const bottom = Math.max(-0.35 * top, Math.min(0, ...baseline, ...adjusted));
  const x = (p) => M.l + ((p - lo) / (hi - lo)) * (width - M.l - M.r);
  const y = (v) => M.t + ((top - v) / (top - bottom)) * (H - M.t - M.b);
  const path = (vs) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(grid[i].price).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const valueAt = (p, rate) => {
    const line = objectiveLine(params, rate);
    return winAt(params, p) * (line.alpha * p - line.beta);
  };

  const yAxis = ticksFor(bottom, top);
  const xAxis = ticksFor(lo, hi);
  const inside = (p) => Math.min(hi, Math.max(lo, p));
  const { limits } = after;
  const blocked = limits && (limits.feasible
    ? [[lo, inside(limits.lo.price), limits.lo.key], [inside(limits.hi.price), hi, limits.hi.key]]
    : [[lo, hi, null]]).filter(([a, b]) => b - a > 0.01);
  const optima = [
    { key: 'Before', r: before, rate: 0, color: 'var(--s1)', row: 14 },
    { key: 'After', r: after, rate: sample.rate, color: 'var(--s2)', row: 30 },
  ];
  const at = hover === null ? null : grid[hover];
  const plain = params.objective.contribution === 100;

  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = (e.clientX - box.left - M.l) / (width - M.l - M.r);
    setHover(Math.round(Math.min(1, Math.max(0, t)) * STEPS));
  };
  const describe = (r) => (r.price === null ? 'no valid price' : money(r.price));

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-300">
        <Key color="var(--s1)" text={plain ? 'Expected contribution, before disputes' : 'Objective, before disputes'} />
        <Key color="var(--s2)" text={plain ? 'Realized net value, after disputes' : 'Objective, after disputes'} />
        {blocked?.length > 0 && <Key block text="Blocked by guardrails after disputes" />}
        {(before.status === 'clamped' || after.status === 'clamped') && <Key hollow text="Best price without guardrails" />}
      </div>
      <div ref={ref} className="relative overflow-hidden">
        <svg width={width} height={H} className="block touch-pan-y" role="img" tabIndex={0}
          aria-label={`Value by price. Best price before disputes: ${describe(before)}. After disputes: ${describe(after)}. Use left and right arrows to read values.`}
          onPointerMove={move} onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
            if (!d) return;
            e.preventDefault();
            setHover((h) => Math.min(STEPS, Math.max(0, (h ?? STEPS / 2) + d)));
          }}>
          <defs>
            <pattern id={`${id}h`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="rgb(var(--ink)/.025)" /><line x1="0" x2="0" y1="0" y2="7" stroke="rgb(var(--ink)/.17)" strokeWidth="1.5" />
            </pattern>
            <clipPath id={`${id}c`}><rect x={M.l} y={M.t - 6} width={Math.max(0, width - M.l - M.r)} height={H - M.t - M.b + 6} /></clipPath>
          </defs>
          {yAxis.ticks.map((v) => (
            <g key={v}><line x1={M.l} x2={width - M.r} y1={y(v)} y2={y(v)} stroke="var(--hair)" strokeDasharray="3 4" /><text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--axis)">{money(v, yAxis.digits)}</text></g>
          ))}
          {xAxis.ticks.map((v) => <text key={v} x={x(v)} y={H - 23} textAnchor="middle" fontSize="12" fill="var(--axis)">{money(v, xAxis.digits)}</text>)}
          <text x={width - M.r} y={H - 6} textAnchor="end" fontSize="12" fill="var(--axis)">Price per unit</text>
          {blocked?.map(([a, b, key]) => <rect key={`${key}${a}`} x={x(a)} y={M.t} width={x(b) - x(a)} height={H - M.t - M.b} fill={`url(#${id}h)`} />)}
          <g clipPath={`url(#${id}c)`} fill="none" strokeWidth="2" strokeLinejoin="round">
            <path d={path(baseline)} stroke="var(--s1)" />
            <path d={path(adjusted)} stroke="var(--s2)" />
          </g>
          {at && <line x1={x(at.price)} x2={x(at.price)} y1={M.t} y2={H - M.b} stroke="var(--dot)" />}
          {optima.map(({ key, r, rate, color, row }) => {
            const shown = r.price ?? null;
            const ghost = r.free !== null && r.free !== shown && r.free >= lo && r.free <= hi;
            return (
              <g key={key}>
                {ghost && <circle cx={x(r.free)} cy={y(valueAt(r.free, rate))} r="5" fill="var(--surface)" stroke={color} strokeWidth="2" />}
                {shown !== null && shown >= lo && shown <= hi && (
                  <>
                    <line x1={x(shown)} x2={x(shown)} y1={row + 5} y2={y(Math.max(bottom, valueAt(shown, rate)))} stroke={color} strokeOpacity=".7" />
                    <circle cx={x(shown)} cy={y(Math.max(bottom, valueAt(shown, rate)))} r="6" fill={color} stroke="var(--surface)" strokeWidth="2" />
                    <text x={x(shown) + (x(shown) > width - 110 ? -6 : 6)} y={row} textAnchor={x(shown) > width - 110 ? 'end' : 'start'} fontSize="12" fill="var(--label)">{key} {money(shown)}</text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
        {at && (
          <div className="pop pointer-events-none absolute bottom-12 z-10 w-44 p-3 text-[13px]" style={{ left: x(at.price) > width / 2 ? x(at.price) - 188 : x(at.price) + 12 }}>
            <p className="mb-1 font-medium">{money(at.price)}</p>
            <Row k="Before" v={money(baseline[hover])} />
            {adjusted.length > 0 && <Row k="After" v={money(adjusted[hover])} />}
            <Row k="Win rate" v={pct(at.win)} />
            {limits && (at.price < limits.lo.price || at.price > limits.hi.price) && (
              <p className="mt-1.5 text-neutral-300">Blocked: {GUARDRAILS[at.price < limits.lo.price ? limits.lo.key : limits.hi.key].toLowerCase()}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

const Key = ({ color, text, block, hollow }) => (
  <span className="inline-flex items-center gap-2">
    <span aria-hidden="true" className={block ? 'h-3 w-4' : hollow ? 'h-2.5 w-2.5 rounded-full border-2 border-neutral-300' : 'h-0.5 w-4'}
      style={{ background: block ? 'repeating-linear-gradient(135deg,rgb(var(--ink)/.35) 0 1.5px,rgb(var(--ink)/.05) 1.5px 5px)' : hollow ? undefined : color }} />
    {text}
  </span>
);
const Row = ({ k, v }) => <p className="flex justify-between gap-3 text-neutral-300"><span>{k}</span><span className="tabular-nums text-white">{v}</span></p>;
