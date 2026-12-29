// Published figures only, copied from the paper. Table numbers are noted.
export const PAPER = {
  title: 'Predicting Consumer Credit Reporting Dispute Outcomes Using DistilBERT and XGBoost Ensemble Learning',
  authors: 'Emmanuel Obiri Moranga, Cynthia Ikamari, Andrew Omala',
  venue: 'Indian Journal of Computer Science and Technology, 5(3), 594–602, 2026',
  doi: 'https://doi.org/10.59256/indjcst.20260503075',
};

export const FULL_TEST = { n: 212543, accuracy: 0.8031, macroF1: 0.7983, auc: 0.8791, brier: 0.1396 }; // Table 3, section 4.2

// Table 6, full test set
export const GROUPS = [
  { key: 'none', label: 'No tag', n: 199761, macroF1: 0.8008, recall: 0.7757, accuracy: 0.8045 },
  { key: 'older', label: 'Older American', n: 1835, macroF1: 0.6978, recall: 0.5021, accuracy: 0.7766 },
  { key: 'both', label: 'Older American and servicemember', n: 703, macroF1: 0.7383, recall: 0.596, accuracy: 0.8222 },
  { key: 'service', label: 'Servicemember', n: 10244, macroF1: 0.739, recall: 0.6324, accuracy: 0.779 },
];

// Table 7: relief recall by company. The paper does not report the combined group here.
export const COMPANY_RECALL = {
  TransUnion: { none: 0.9665, older: 0.7951, service: 0.8967 },
  Equifax: { none: 0.8423, older: 0.7568, service: 0.7508 },
  Experian: { none: 0.1146, older: 0.037, service: 0.0727 },
};

// Table 5, plus the enriched model from Table 1. Development test set.
export const ABLATION = [
  { label: 'Text only', auc: 0.6931 },
  { label: 'Text + narrative length', auc: 0.6921 },
  { label: 'Text + state', auc: 0.6926 },
  { label: 'Text + product and issue', auc: 0.7058 },
  { label: 'Text + company', auc: 0.8381 },
  { label: 'All features', auc: 0.8742 },
];

export const companyShare = () => {
  const auc = (label) => ABLATION.find((a) => a.label === label).auc;
  return (auc('Text + company') - auc('Text only')) / (auc('All features') - auc('Text only'));
};

/** Of 1,000 complaints that did end in relief, how many the model fails to flag. */
export const missedPerThousand = (recall) => Math.round((1 - recall) * 1000);

export function view(metric, company) {
  if (company === 'all') return GROUPS.map((g) => ({ key: g.key, label: g.label, n: g.n, value: g[metric] }));
  return GROUPS.filter((g) => g.key in COMPANY_RECALL[company]).map((g) => ({ key: g.key, label: g.label, value: COMPANY_RECALL[company][g.key] }));
}
