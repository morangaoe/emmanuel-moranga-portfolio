// Generates the downloadable artifacts from the same engines the labs run on,
// so the numbers in a file always match the numbers on screen.
import { writeFileSync } from 'node:fs';
import { RECORDS } from '../src/labs/inventory/engine.js';
import { SKUS, MODELS, shadowRun, DEFAULT_WEIGHTS, DEFAULT_SETTINGS } from '../src/labs/pricing/engine.js';

const out = (name, text) => writeFileSync(new URL(`../src/artifacts/${name}`, import.meta.url), text);
const q = (v) => (v === null ? 'NULL' : typeof v === 'number' ? v : `'${String(v).replace(/'/g, "''")}'`);

const items = RECORDS.map((r) => `  (${[r.sku, r.warehouse, r.name, r.cost, r.price].map(q).join(', ')})`);
const events = RECORDS.flatMap((r) =>
  r.events.map((e) => `  (${[e.id, r.sku, r.warehouse, e.date, e.type, e.erp, e.wms, e.bill, e.note || null].map(q).join(', ')})`)
);

out('inventory-reconciliation.sql', `-- Three-way stock and billing reconciliation. Synthetic data.
-- Tested in SQLite:  sqlite3 :memory: < inventory-reconciliation.sql
-- A NULL quantity means that system never received the event.

CREATE TABLE item (
  sku TEXT, warehouse TEXT, name TEXT, unit_cost NUMERIC, unit_price NUMERIC,
  PRIMARY KEY (sku, warehouse)
);

CREATE TABLE stock_event (
  event_id TEXT PRIMARY KEY, sku TEXT, warehouse TEXT, event_date DATE,
  event_type TEXT CHECK (event_type IN ('opening', 'receipt', 'shipment', 'return', 'adjustment')),
  erp_qty INTEGER, wms_qty INTEGER, billed_qty INTEGER, note TEXT
);

INSERT INTO item VALUES
${items.join(',\n')};

INSERT INTO stock_event VALUES
${events.join(',\n')};

-- 1. Where do the three systems disagree, and what is it worth?
WITH position AS (
  SELECT sku, warehouse,
         SUM(COALESCE(erp_qty, 0)) AS erp_units,
         SUM(wms_qty)              AS counted_units,
         SUM(CASE WHEN event_type IN ('shipment', 'return') THEN -wms_qty ELSE 0 END) AS shipped_units,
         SUM(COALESCE(billed_qty, 0)) AS billed_units
  FROM stock_event
  GROUP BY sku, warehouse
)
SELECT p.sku, p.warehouse,
       p.erp_units - p.counted_units    AS stock_diff,
       p.billed_units - p.shipped_units AS billing_diff,
       ABS(p.erp_units - p.counted_units) * i.unit_cost
         + ABS(p.billed_units - p.shipped_units) * i.unit_price AS drift_value
FROM position p
JOIN item i ON i.sku = p.sku AND i.warehouse = p.warehouse
WHERE p.erp_units <> p.counted_units
   OR p.billed_units <> p.shipped_units
ORDER BY drift_value DESC;

-- 2. Which single events caused it?
SELECT event_id, event_date, event_type, erp_qty, wms_qty, billed_qty, note
FROM stock_event
WHERE COALESCE(erp_qty, 0) <> wms_qty
   OR COALESCE(billed_qty, 0) <>
      CASE WHEN event_type IN ('shipment', 'return') THEN -wms_qty ELSE 0 END
ORDER BY event_date;
`);

const run = shadowRun(DEFAULT_WEIGHTS, DEFAULT_SETTINGS);
out('elasticity-model-card.md', `# Model card: SKU elasticity regression

**Purpose.** Recommend a price per SKU for the pricing prototype. It runs in shadow mode only.
It is not meant for new products, bundles, or prices outside the tested range.

**Data.** Synthetic. 40 simulated weeks per SKU, prices from 18% below to 18% above current,
with random noise on units sold. No customer or employer data is used.

**Method.** One ordinary least squares fit per SKU on ln(units) = a + b ln(price).
b is the price elasticity. The recommendation is the most profitable price on the fitted
curve, after card fees and expected dispute cost, then passed through the same cap and
margin floor as the rule-based price.

## Fit by SKU

| SKU | Elasticity | Std. error | R² |
|---|---|---|---|
${SKUS.map((s) => `| ${s.id} ${s.name} | ${MODELS[s.id].b.toFixed(2)} | ${MODELS[s.id].se.toFixed(2)} | ${MODELS[s.id].r2.toFixed(2)} |`).join('\n')}

## Shadow result at default settings

The regression earned more than the rules on ${run.wins} of ${SKUS.length} SKUs, worth $${Math.round(run.uplift)} a week in simulated profit.
The bar for promotion is 5 of ${SKUS.length} with no price needing approval, so the decision is **${run.promote ? 'promote' : 'keep in shadow'}**.

## Known limits

- Constant elasticity is the wrong shape for this demand. Simulated shoppers react to the gap
  with the competitor, so the fit drifts at the ends of the price range.
- The competitor price is held still. A real rollout must refit when it moves.
- Several optimal prices sit at the edge of the tested range. Treat those as "test further",
  not as answers.
- R² is measured on the training weeks. A real release needs a held-out period.
`);
console.log('Wrote 2 artifacts');
