import React, { useMemo, useState } from 'react';
import { Panel, Slider, Toggle, Figure, Status, Artifact, Th, Td, money, pct } from '../../components/ui';
import {
  SKUS, SIGNALS, DEFAULT_WEIGHTS, DEFAULT_SETTINGS, rebalance, rulePrice, regressionPrice, shadowRun,
  winRate, unitMargin, weeklyProfit,
} from './engine';
import ProfitChart from './ProfitChart';
import modelCard from '../../artifacts/elasticity-model-card.md?raw';

export default function RulesView() {
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [skuId, setSkuId] = useState('SW-560');
  const [shadow, setShadow] = useState(false);
  const set = (key) => (value) => setSettings((s) => ({ ...s, [key]: value }));

  const sku = SKUS.find((s) => s.id === skuId);
  const rule = rulePrice(sku, weights, settings);
  const model = regressionPrice(sku, settings);
  const run = useMemo(() => shadowRun(weights, settings), [weights, settings]);
  const margin = unitMargin(sku, rule.price, settings.disputes) / rule.price;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Panel
          className="self-start"
          title="Signal weights"
          note="Move one and the others rescale, so the total stays at 100."
          action={<button type="button" className="key" onClick={() => { setWeights(DEFAULT_WEIGHTS); setSettings(DEFAULT_SETTINGS); }}>Reset</button>}
        >
          <div className="space-y-4">
            {SIGNALS.map((s) => (
              <Slider key={s.key} label={s.label} hint={s.hint} value={weights[s.key]} format={(v) => `${v}%`} onChange={(v) => setWeights((w) => rebalance(w, s.key, v))} />
            ))}
          </div>
          <h3 className="mb-4 mt-8 text-lg font-medium">Guardrails</h3>
          <div className="space-y-4">
            <Slider label="Margin floor" value={settings.floorMargin * 100} min={0} max={35} format={(v) => `${Math.round(v)}%`} onChange={(v) => set('floorMargin')(v / 100)} />
            <Slider label="Largest change per cycle" value={settings.cap * 100} min={1} max={20} format={(v) => `±${Math.round(v)}%`} onChange={(v) => set('cap')(v / 100)} />
            <Slider label="Margin to aim for" hint="The goal behind the target margin signal" value={settings.targetMargin * 100} min={10} max={60} format={(v) => `${Math.round(v)}%`} onChange={(v) => set('targetMargin')(v / 100)} />
            <Toggle label="Count dispute cost" hint="$25 per dispute, plus a full refund on 60% of them" checked={settings.disputes} onChange={set('disputes')} />
            <Toggle label="Shadow mode" hint="Run the regression beside the rules without shipping its price" checked={shadow} onChange={setShadow} />
          </div>
        </Panel>

        <div className="min-w-0 space-y-6">
          <Panel>
            <label className="block text-sm text-neutral-400" htmlFor="sku">Product</label>
            <select id="sku" value={skuId} onChange={(e) => setSkuId(e.target.value)} className="well mt-2 h-11 w-full px-3 text-base text-white sm:w-80">
              {SKUS.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
            </select>
            <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
              <Figure label="Rule price" value={money(rule.price)} note={`Now ${money(sku.price)}`} />
              <Figure label="Net margin" value={pct(margin, 1)} note={`Floor ${pct(settings.floorMargin)}`} />
              <Figure label="Win rate" value={pct(winRate(sku, rule.price))} note={`Competitor ${money(sku.competitor)}`} />
              <Figure label="Weekly profit" value={money(weeklyProfit(sku, rule.price, settings.disputes), 0)} note={`Now ${money(weeklyProfit(sku, sku.price, settings.disputes), 0)}`} />
            </div>
          </Panel>

          <Panel title="Profit at every price">
            <ProfitChart sku={sku} disputes={settings.disputes} floor={rule.floor} rule={rule.price} model={shadow ? model.price : null} />
          </Panel>

          <Panel title="How the price was reached">
            <table className="w-full text-sm">
              <tbody>
                {SIGNALS.map((s) => (
                  <tr key={s.key} className="border-t border-white/5">
                    <Td>{s.label} <span className="text-neutral-400">at {weights[s.key]}%</span></Td>
                    <Td right>{money(rule.targets[s.key])}</Td>
                  </tr>
                ))}
                <Step label="Weighted blend" price={rule.blended} />
                <Step label="After change cap" price={rule.capped} tone={rule.capBinds ? 'warn' : 'good'} state={rule.capBinds ? 'Cap applied' : 'Within cap'} />
                <Step label="After margin floor" price={rule.price} tone={rule.needsApproval ? 'bad' : rule.floorBinds ? 'warn' : 'good'} state={rule.needsApproval ? 'Needs approval' : rule.floorBinds ? 'Raised to floor' : 'Above floor'} />
              </tbody>
            </table>
            {rule.needsApproval && (
              <p className="mt-4 text-sm leading-relaxed text-neutral-300">
                The floor is further away than one cycle allows. The floor wins, and a person approves the jump before it ships.
              </p>
            )}
          </Panel>
        </div>
      </div>

      {shadow && (
        <Panel
          className="mt-6"
          title="Shadow comparison"
          note="Both prices replayed against the simulated shoppers. Promotion needs 5 wins out of 6 and no price waiting for approval."
          action={<Status tone={run.promote ? 'good' : 'warn'}>{run.promote ? 'Ready to promote' : `Keep in shadow, ${run.wins} of 6 won`}</Status>}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr><Th>Product</Th><Th right>Rules</Th><Th right>Regression</Th><Th right>Elasticity</Th><Th right>Weekly difference</Th><Th>Result</Th></tr></thead>
              <tbody>
                {run.rows.map((r) => (
                  <tr key={r.sku.id} className="border-t border-white/5">
                    <Td>{r.sku.name}</Td>
                    <Td right>{money(r.rule.price)}</Td>
                    <Td right>{money(r.model.price)}</Td>
                    <Td right>{r.model.model.b.toFixed(2)}</Td>
                    <Td right>{money(r.diff, 0)}</Td>
                    <Td>
                      {{ model: 'Regression wins', rule: 'Rules win', tie: 'Tie' }[r.winner]}
                      {r.model.needsApproval && ', needs approval'}
                      {r.model.atEdge && <span className="text-neutral-400">, at edge of tested prices</span>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Artifact title="Model card" note="What the regression is for, how well it fits, and where it should not be trusted. Figures use the default settings." name="elasticity-model-card.md" text={modelCard} />
    </>
  );
}

function Step({ label, price, tone, state }) {
  return (
    <tr className="border-t border-white/15">
      <Td><span className="flex flex-wrap items-center gap-x-4 gap-y-1">{label}{state && <Status tone={tone}>{state}</Status>}</span></Td>
      <Td right className="text-base font-medium">{money(price)}</Td>
    </tr>
  );
}
