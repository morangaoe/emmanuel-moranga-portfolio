export const LABS = [
  {
    id: 'disputes',
    index: '00 / STUDY',
    title: 'Credit dispute study',
    source: 'Published results',
    brief: {
      problem: 'More complaints than reviewers.',
      constraint: 'Outcomes are self-reported.',
      tradeoff: 'Company name predicts best, but scores the company.',
      verification: 'Recall by group, not accuracy alone.',
    },
  },
  {
    id: 'pricing',
    index: '01 / PRICING',
    title: 'Pricing simulator',
    brief: {
      problem: 'The best-selling price can lose money.',
      constraint: 'Margin floor and price caps.',
      tradeoff: 'Rules explain easily. Regression can earn more.',
      verification: 'Shadow mode until 5 of 6 wins.',
    },
  },
  {
    id: 'support',
    index: '02 / SUPPORT',
    title: 'Support bot workbench',
    brief: {
      problem: 'Bots fail when confidently wrong.',
      constraint: 'No money or identity claims without the record.',
      tradeoff: 'Higher threshold: fewer errors, more handoffs.',
      verification: 'Every failure ends with a person.',
    },
  },
  {
    id: 'inventory',
    index: '03 / OPS',
    title: 'Inventory reconciliation',
    brief: {
      problem: 'Three systems, three answers.',
      constraint: 'The physical count is the truth.',
      tradeoff: 'Excluding disputes avoids overbuying, but can delay reorders.',
      verification: 'Every gap traces to an event.',
    },
  },
  {
    id: 'judgment',
    index: '04 / DECISION RULE',
    title: 'Rejected ideas and labeling',
    brief: {
      problem: 'Hidden costs appear at volume.',
      constraint: 'Kill metric before build.',
      tradeoff: 'Strict rules slow labelers, but expose disagreement.',
      verification: 'Breakeven rate and kappa.',
    },
  },
];
