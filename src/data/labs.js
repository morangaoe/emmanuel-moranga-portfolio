export const LABS = [
  {
    id: 'disputes',
    title: 'Credit dispute study',
    line: 'My published model on 1.4 million complaints. It looks fair on accuracy. See what changes when you switch the measure.',
    source: 'All figures here are published results from the paper.',
    brief: {
      problem: 'Credit reporting complaints arrive faster than people can review them. Which should be read first?',
      constraint: 'Outcomes are self-reported by companies, so the model cannot tell who was right.',
      tradeoff: 'Company name brings most of the gain over text, but it scores the company more than the complaint.',
      verification: 'Relief recall by group, not accuracy alone. It fell from 78% to 50% for older Americans.',
    },
  },
  {
    id: 'pricing',
    title: 'Pricing simulator',
    line: 'Reweight the sample, hit the guardrails, and see how far disputes move the best price.',
    brief: {
      problem: 'The price that sells the most units can lose money once disputes and card fees are paid.',
      constraint: 'No price below the margin floor, and no change bigger than the cycle cap.',
      tradeoff: 'Weighted rules are easy to explain. A regression can earn more, but it is weaker outside tested prices.',
      verification: 'The model runs in shadow until it beats the rules on 5 of 6 SKUs with no price needing approval.',
    },
  },
  {
    id: 'support',
    title: 'Support bot workbench',
    line: 'Chat with a bot that runs on its SOP, then break it and read the handoff.',
    brief: {
      problem: 'Bots fail worst when they are confidently wrong, and the customer has to start over with a person.',
      constraint: 'No claim about money or identity unless the system of record agrees.',
      tradeoff: 'A higher confidence threshold sends more work to people, but fewer wrong answers to customers.',
      verification: 'Every injected failure must end with a person holding a complete summary.',
    },
  },
  {
    id: 'inventory',
    title: 'Inventory reconciliation',
    line: 'Find where ERP, the warehouse and billing disagree, down to the event that caused it.',
    brief: {
      problem: 'Three systems each look right alone. The errors only show when you compare them.',
      constraint: 'The physical count is treated as true. Disputes are shown beside drift, never netted against it.',
      tradeoff: 'Leaving disputed sales out of demand avoids overbuying, but it can delay a reorder that was needed.',
      verification: 'Each difference must trace to specific events. The SQL file reproduces the same totals.',
    },
  },
  {
    id: 'judgment',
    title: 'Rejected ideas and labeling',
    line: 'Two automations I would not ship, the number that kills each, and a rubric you can test yourself on.',
    brief: {
      problem: 'Good-looking automations and loose labels both hide their cost until volume arrives.',
      constraint: 'Every idea needs a kill metric before it is built, not after.',
      tradeoff: 'Strict tie-breakers slow labelers down, but they make disagreement measurable.',
      verification: 'Breakeven error rate for automations. Agreement beyond chance (kappa) for labels.',
    },
  },
];
