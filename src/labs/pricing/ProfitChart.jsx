import React, { useMemo, useState } from 'react';
import { useWidth } from '../../lib/hooks';
import { money, pct, Th, Td } from '../../components/ui';
import { weeklyProfit, winRate, bestPrice } from './engine';

const H = 300;
const M = { t: 34, r: 14, b: 40, l: 52 };

function niceStep(span) {
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
}

export default function ProfitChart({ sku, disputes, floor, rule, model }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const data = useMemo(() => {
    const lo = Math.min(sku.cost * 1.12, sku.price * 0.75);
    const hi = sku.price * 1.4;
    const points = Array.from({ length: 121 }, (_, i) => {
      const price = lo + ((hi - lo) * i) / 120;
      return { price, gross: weeklyProfit(sku, price, false), net: weeklyProfit(sku, price, true) };
    });
    return { lo, hi, points, bestGross: bestPrice(sku, false), bestNet: bestPrice(sku, true) };
  }, [sku]);

  const { lo, hi, points, bestGross, bestNet } = data;
  const top = Math.max(...points.map((p) => p.gross)) * 1.08;
  const bottom = Math.min(0, ...points.map((p) => (disputes ? p.net : p.gross)));
  const x = (p) => M.l + ((p - lo) / (hi - lo)) * (width - M.l - M.r);
  const y = (v) => M.t + ((top - v) / (top - bottom)) * (H - M.t - M.b);
  const path = (key) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.price).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
  const ticks = (a, b) => {
    const s = niceStep(b - a);
    const out = [];
    for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push(v);
    return out;
  };
  const line = (v, key) => weeklyProfit(sku, v, key === 'net');
  const active = disputes ? 'net' : 'gross';
  const markers = [
    { label: 'Rules', price: rule, color: '#fff' },
    ...(model ? [{ label: 'Regression', price: model, color: 'var(--s3)' }] : []),
  ];
  const at = hover === null ? null : points[hover];

  const move = (clientX, el) => {
    const r = el.getBoundingClientRect();
    const t = (clientX - r.left - M.l) / (width - M.l - M.r);
    setHover(Math.round(Math.min(1, Math.max(0, t)) * 120));
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-300">
        <Key color="var(--s1)" text="Weekly profit before disputes" />
        {disputes && <Key color="var(--s2)" text="Weekly profit after disputes" />}
        {markers.map((m) => <Key key={m.label} dot color={m.color} text={`${m.label} price`} />)}
      </div>
      <div ref={ref} className="well relative">
        <svg
          width={width}
          height={H}
          className="block touch-pan-y"
          role="img"
          tabIndex={0}
          aria-label={`Weekly profit by price for ${sku.name}. Best price is ${money(bestGross)} before disputes and ${money(bestNet)} after disputes. Use left and right arrows to read values.`}
          onPointerMove={(e) => move(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
            if (d) {
              e.preventDefault();
              setHover((h) => Math.min(120, Math.max(0, (h ?? 60) + d)));
            }
          }}
        >
          {ticks(bottom, top).map((v) => (
            <g key={v}>
              <line x1={M.l} x2={width - M.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" />
              <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--axis)">{money(v, 0)}</text>
            </g>
          ))}
          {ticks(lo, hi).map((v) => (
            <text key={v} x={x(v)} y={H - 20} textAnchor="middle" fontSize="12" fill="var(--axis)">{money(v, 0)}</text>
          ))}
          <text x={width - M.r} y={H - 5} textAnchor="end" fontSize="12" fill="var(--axis)">Price</text>
          {floor > lo && floor < hi && (
            <g>
              <line x1={x(floor)} x2={x(floor)} y1={M.t - 8} y2={H - M.b} stroke="#b9b9c0" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={x(floor)} y={M.t - 15} textAnchor={x(floor) > width * 0.7 ? 'end' : x(floor) < 110 ? 'start' : 'middle'} fontSize="12" fill="#d4d4d9">Margin floor {money(floor)}</text>
            </g>
          )}
          <path d={path('gross')} fill="none" stroke="var(--s1)" strokeWidth="2" strokeLinejoin="round" />
          {disputes && <path d={path('net')} fill="none" stroke="var(--s2)" strokeWidth="2" strokeLinejoin="round" />}
          {at && <line x1={x(at.price)} x2={x(at.price)} y1={M.t} y2={H - M.b} stroke="#77777f" />}
          {markers.map((m) => (
            <circle key={m.label} cx={x(m.price)} cy={y(line(m.price, active))} r="6" fill={m.color} stroke="var(--surface)" strokeWidth="2" />
          ))}
        </svg>
        {at && (
          <div
            className="glass pointer-events-none absolute top-3 z-10 w-48 p-3 text-[13px]"
            style={{ left: x(at.price) > width / 2 ? x(at.price) - 204 : x(at.price) + 12 }}
          >
            <p className="mb-1 font-medium">{money(at.price)}</p>
            <Row k="Before disputes" v={money(at.gross, 0)} />
            {disputes && <Row k="After disputes" v={money(at.net, 0)} />}
            <Row k="Win rate" v={pct(winRate(sku, at.price))} />
          </div>
        )}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-neutral-300">
        {disputes
          ? `Before disputes, ${money(bestGross)} looks like the best price. After disputes at ${pct(sku.disputeRate, 1)} of orders, it moves to ${money(bestNet)}. Every extra unit sold cheaply brings its share of disputes with it.`
          : `Ignoring disputes, ${money(bestGross)} looks like the best price. Turn dispute cost on to see it move.`}
      </p>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-neutral-300">Show these values as a table</summary>
        <table className="mt-2 w-full">
          <thead><tr><Th>Price</Th><Th right>Before disputes</Th><Th right>After disputes</Th><Th right>Win rate</Th></tr></thead>
          <tbody>
            {points.filter((_, i) => i % 12 === 0).map((p) => (
              <tr key={p.price} className="border-t border-white/5">
                <Td>{money(p.price)}</Td><Td right>{money(p.gross, 0)}</Td><Td right>{money(p.net, 0)}</Td><Td right>{pct(winRate(sku, p.price))}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

const Key = ({ color, text, dot }) => (
  <span className="inline-flex items-center gap-2">
    <span aria-hidden="true" className={dot ? 'h-2.5 w-2.5 rounded-full' : 'h-0.5 w-4'} style={{ background: color }} />
    {text}
  </span>
);
const Row = ({ k, v }) => (
  <p className="flex justify-between gap-3 text-neutral-300"><span>{k}</span><span className="tabular-nums text-white">{v}</span></p>
);
