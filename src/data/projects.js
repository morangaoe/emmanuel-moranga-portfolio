// Listed most recent first.
export const PROJECTS = [
  {
    id: 'support-leadership',
    lab: 'support',
    title: 'Customer Support Leadership',
    category: 'Support',
    subtitle: 'Scaling & Directing a 40-Member Technical Support Team',
    tools: ['Zendesk', 'Queue Automation', 'SLA Analytics', 'Playbooks'],
    deliverables: [
      'Operational workflows for a 40-member remote team',
      'Manual application review and automated queue routing',
      'Quality assurance standards and shift handoff protocols',
    ],
  },
  {
    id: 'escalation-queue-design',
    lab: 'support',
    title: 'Escalation & Queue Design',
    category: 'Support',
    subtitle: 'Gap Analysis & Tiered Resolution Framework',
    tools: ['SQL', 'Superset', 'SOP Design', 'Root Cause Analysis'],
    deliverables: [
      'End-to-end escalation gap analysis across tiers',
      'Reduced handoff friction between Support and Engineering',
      'Structured feedback loops for product reliability',
    ],
  },
  {
    id: 'idv-analytics',
    lab: 'support',
    title: 'Identity Verification Analytics',
    category: 'Data',
    subtitle: 'SQL Lab Pipelines & Verification Funnel Reporting',
    tools: ['Apache Superset', 'PostgreSQL', 'SQL', 'Python'],
    deliverables: [
      'Sequential SQL scripts for IDV queue monitoring',
      'Virtual dataset modeling and metadata troubleshooting',
      'Executive conversion and exception dashboards',
    ],
  },
  {
    id: 'credit-disputes',
    lab: 'disputes',
    title: 'Credit Dispute Outcome Prediction',
    category: 'Data',
    subtitle: 'Published in the Indian Journal of Computer Science and Technology, 2026',
    tools: ['Python', 'DistilBERT', 'XGBoost', 'SHAP'],
    deliverables: [
      'Hybrid text and metadata classifier on 1,417,351 CFPB complaints',
      'Macro-F1 of 0.7983 and ROC-AUC of 0.8791 on 212,543 test complaints',
      'Fairness audit that found a recall gap hidden by overall accuracy',
    ],
  },
  {
    id: 'customer-clustering',
    title: 'Customer Clustering Framework',
    category: 'Data',
    subtitle: 'Behavioral Segmentation via Multiple Regression',
    tools: ['Python', 'Jupyter', 'Pandas', 'Scikit-learn'],
    deliverables: [
      'Multi-variable customer clustering architecture',
      'Segment-level retention and pricing propensity profiles',
      'Automated static PDF and HTML reporting exports',
    ],
  },
  {
    id: 'marginview',
    lab: 'inventory',
    title: 'marginview',
    category: 'Pricing',
    subtitle: 'E-commerce Price Optimization & Inventory Tracker',
    tools: ['Node.js', 'TypeScript', 'React', 'Vite', 'BrightData', 'Cron'],
    deliverables: [
      'Dual-workspace API backend and React Vite frontend',
      'Automated competitor pricing snapshot collectors',
      'Snapshot validation pipelines and scheduled syncs',
    ],
  },
  {
    id: 'price-optimization',
    lab: 'pricing',
    title: 'Price Optimization',
    category: 'Pricing',
    subtitle: 'Dynamic Pricing Models for Standing Inventory',
    tools: ['Python', 'SQL', 'Regression Modeling', 'Excel'],
    deliverables: [
      'Price optimization engine for standing inventory',
      'Elasticity and margin sensitivity tracking',
      'Automated repricing recommendations by SKU tier',
    ],
  },
];

export const CATEGORIES = ['All', 'Support', 'Data', 'Pricing'];
