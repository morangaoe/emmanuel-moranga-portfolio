# Model card: SKU elasticity regression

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
| HL-204 Trail headlamp | -3.97 | 0.16 | 0.94 |
| BT-118 Bluetooth speaker | -6.84 | 0.21 | 0.97 |
| KT-077 Pour-over kettle | -1.72 | 0.14 | 0.80 |
| PD-331 Standing desk mat | -4.52 | 0.28 | 0.87 |
| SW-560 Fitness band | -5.14 | 0.26 | 0.91 |
| LN-902 Linen throw | -1.44 | 0.18 | 0.62 |

## Shadow result at default settings

The regression earned more than the rules on 4 of 6 SKUs, worth $200 a week in simulated profit.
The bar for promotion is 5 of 6 with no price needing approval, so the decision is **keep in shadow**.

## Known limits

- Constant elasticity is the wrong shape for this demand. Simulated shoppers react to the gap
  with the competitor, so the fit drifts at the ends of the price range.
- The competitor price is held still. A real rollout must refit when it moves.
- Several optimal prices sit at the edge of the tested range. Treat those as "test further",
  not as answers.
- R² is measured on the training weeks. A real release needs a held-out period.
