// Listed most recent first.
export const PROJECTS = [
  {
    id: 'support-leadership',
    lab: 'support',
    title: 'Customer Support Leadership',
    category: 'Support',
    tools: ['Zendesk', 'Queue Automation', 'SLA Analytics', 'Playbooks'],
    deliverables: [
      '40-person remote team',
      'Automated queue routing',
      'QA standards and shift handoffs',
    ],
  },
  {
    id: 'escalation-queue-design',
    lab: 'support',
    title: 'Escalation & Queue Design',
    category: 'Support',
    tools: ['SQL', 'Superset', 'SOP Design', 'Root Cause Analysis'],
    deliverables: [
      'Escalation gap analysis',
      'Support to Engineering handoffs',
      'Product feedback loops',
    ],
  },
  {
    id: 'idv-analytics',
    lab: 'support',
    title: 'Identity Verification Analytics',
    category: 'Data',
    tools: ['Apache Superset', 'PostgreSQL', 'SQL', 'Python'],
    deliverables: [
      'Queue monitoring in SQL',
      'Virtual dataset modeling',
      'Conversion and exception dashboards',
    ],
  },
  {
    id: 'credit-disputes',
    lab: 'disputes',
    title: 'Credit Dispute Outcome Prediction',
    category: 'Data',
    tools: ['Python', 'DistilBERT', 'XGBoost', 'SHAP'],
    deliverables: [
      '1,417,351 CFPB complaints',
      'Macro-F1 0.7983, ROC-AUC 0.8791',
      'Fairness audit',
    ],
  },
  {
    id: 'customer-clustering',
    title: 'Customer Clustering Framework',
    category: 'Data',
    tools: ['Python', 'Jupyter', 'Pandas', 'Scikit-learn'],
    deliverables: [
      'Multi-variable clustering',
      'Retention and pricing profiles',
      'Automated PDF and HTML reports',
    ],
  },
  {
    id: 'marginview',
    lab: 'inventory',
    title: 'marginview',
    category: 'Pricing',
    tools: ['Node.js', 'TypeScript', 'React', 'Vite', 'BrightData', 'Cron'],
    deliverables: [
      'API backend and React frontend',
      'Competitor price collection',
      'Validation and scheduled syncs',
    ],
  },
  {
    id: 'price-optimization',
    lab: 'pricing',
    title: 'Price Optimization',
    category: 'Pricing',
    tools: ['Python', 'SQL', 'Regression Modeling', 'Excel'],
    deliverables: [
      'Pricing engine for standing inventory',
      'Elasticity and margin tracking',
      'Repricing by SKU tier',
    ],
  },
];

export const CATEGORIES = ['All', 'Support', 'Data', 'Pricing'];
