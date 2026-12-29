# Model card: credit dispute outcome classifier

**Source.** Moranga, E. O., Ikamari, C., & Omala, A. (2026). Predicting Consumer Credit Reporting
Dispute Outcomes Using DistilBERT and XGBoost Ensemble Learning. Indian Journal of Computer
Science and Technology, 5(3), 594-602. https://doi.org/10.59256/indjcst.20260503075

**Purpose.** Predict at intake whether a credit reporting complaint will end in relief (corrective
action) or an explanation only. Use it to order a review queue. Do not use it to decide whether a
complaint has merit.

**Data.** 1,417,351 credit reporting complaints with public narratives, from the CFPB Consumer
Complaint Database, January 2020 to December 2024. 42.2% ended in relief. Split 70/15/15 with the
same class balance in each part.

**Model.** Frozen DistilBERT narrative embeddings (768 values), one-hot company, product, issue,
sub-issue and state (2,253 values) and narrative length, classified by XGBoost. Class imbalance is
handled with cost weighting instead of SMOTE, because synthetic rows would blend companies.
Tuned on a 75,000-record subset: 60 settings, 5-fold cross-validation.

## Results on the full test set (n = 212,543)

| Metric | Value |
|---|---|
| Accuracy | 0.8031 |
| Macro-F1 | 0.7983 |
| ROC-AUC | 0.8791 |
| Brier score | 0.1396 |

## Where the signal comes from (development test set)

| Features | ROC-AUC |
|---|---|
| Text only | 0.6931 |
| Text + company | 0.8381 |
| All features | 0.8742 |

## Fairness (full test set)

| Group | n | Accuracy | Relief recall |
|---|---|---|---|
| No tag | 199,761 | 0.8045 | 77.57% |
| Older American | 1,835 | 0.7766 | 50.21% |
| Older American and servicemember | 703 | 0.8222 | 59.60% |
| Servicemember | 10,244 | 0.7790 | 63.24% |

Both tags were withheld from training. The gap remains within each of the three large bureaus, and
the study could not identify its cause.

## Known limits

- The model mostly learns how each company closes complaints, not who is right.
- Outcomes are self-reported by companies, so real differences and reporting differences look alike.
- Calibration was checked overall, not for each group.
- No leave-one-company-out test and no test on later years.

## Conditions for use

- Show the text-only score beside the full score, so reviewers can see how much is company history.
- Give complaints with a protected-status tag extra human review.
- Monitor relief recall by group, not overall accuracy.
