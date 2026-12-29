import type { Sop, SopKey, ScenarioId } from './types.ts';

// The SOP is the bot's configuration: the engine reads these records.
export const SOPS: Record<SopKey, Sop> = {
  failed_payment: {
    id: 'SOP-101',
    title: 'Failed payment',
    opener: 'My card keeps getting declined but there is money in the account',
    slaMinutes: 15,
    fields: [
      { key: 'order', label: 'Order number', ask: 'What is the order number? It looks like A-10482.', sample: 'A-10482', pattern: /^a-?\d{5}$/i },
      { key: 'last4', label: 'Card last four', ask: 'And the last four digits of the card? Please do not send the full number.', sample: '4417', pattern: /^\d{4}$/ },
    ],
    settlement: 'No money captured',
    check: { source: 'Payment ledger', finding: 'Two attempts, both declined by the bank (insufficient_verification). No money captured.' },
    reply: 'Your bank declined both attempts on A-10482 because its security step was not completed. No money was taken. Approve the request in your banking app, then use the payment link on the order page. Did that work?',
    clauses: {
      '§1': 'Collect order number and card last four.',
      '§2': 'Check the payment ledger before answering.',
      '§3': 'Say no money was taken only when the ledger shows zero captures.',
      '§4': 'Escalate to Payments, tier 2 within 30 minutes.',
    },
    escalation: { team: 'Payments, tier 2', slaMinutes: 30, when: 'Processor error, or a second retry fails' },
    audit: 'Order, decline code, capture total, link sent',
    badDraft: 'Good news, your payment went through and your order is on its way.',
    contradiction: 'Ledger shows 0 captured payments for this order.',
    nextAction: 'Read the raw decline code with the processor, then message the customer with a specific fix.',
  },
  idv_loop: {
    id: 'SOP-204',
    title: 'ID check loop',
    opener: 'It keeps asking me to verify my identity, I uploaded my ID three times',
    slaMinutes: 20,
    fields: [
      { key: 'email', label: 'Account email', ask: 'Which email is on the account?', sample: 'sam@example.com', pattern: /^\S+@\S+\.\S+$/ },
      { key: 'doc', label: 'Document type', ask: 'Which document did you upload: passport, licence or national ID?', sample: 'Passport', pattern: /passport|licen[cs]e|national id|id card/i },
    ],
    check: { source: 'Verification queue', finding: 'Three submissions, all failed on glare over the date of birth. No fraud signal.' },
    reply: 'All three photos had glare over the date of birth. Lay the document flat, turn the flash off and retake it. I have reopened your check at the photo step. Did it go through?',
    clauses: {
      '§1': 'Collect account email and document type.',
      '§2': 'Check the verification queue before answering.',
      '§3': 'Never tell the customer about a fraud signal.',
      '§4': 'Escalate to Identity review within 60 minutes.',
    },
    escalation: { team: 'Identity review', slaMinutes: 60, when: 'Any fraud signal, or a fourth failed submission' },
    audit: 'Submission count, rejection reason, reset by, fraud signal',
    badDraft: 'You are now fully verified. You can start using your account straight away.',
    contradiction: 'Verification queue shows status "rejected", not "approved".',
    nextAction: 'Review the latest document by hand and record a final decision.',
  },
  duplicate_charge: {
    id: 'SOP-117',
    title: 'Duplicate charge',
    opener: 'I was charged twice for the same order',
    slaMinutes: 15,
    fields: [
      { key: 'order', label: 'Order number', ask: 'What is the order number? It looks like A-20931.', sample: 'A-20931', pattern: /^a-?\d{5}$/i },
      { key: 'last4', label: 'Card last four', ask: 'And the last four digits of the card? Please do not send the full number.', sample: '8802', pattern: /^\d{4}$/ },
      { key: 'amount', label: 'Amount charged', ask: 'How much was each charge?', sample: '$48.00', pattern: /^\$?\d+(\.\d{1,2})?$/ },
    ],
    settlement: '1 settled, 1 hold',
    check: { source: 'Payment ledger', finding: 'One capture of $48.00 and one authorisation of $48.00 that has not settled.' },
    reply: 'Only one of those is a real charge. The other is a hold your bank has not released. It was never collected, so there is nothing to refund. Does that answer your question?',
    clauses: {
      '§1': 'Collect order number, card last four and amount.',
      '§2': 'Check the ledger and record whether each capture has settled.',
      '§3': 'Refund only when two captures have settled. A hold is not a charge.',
      '§4': 'Escalate on two settled captures, or a hold older than 7 days.',
      '§5': 'Tier 2 replies within 30 minutes, or the shift lead is paged.',
      '§6': 'If the ledger does not respond, say so. Promise no refund or date.',
    },
    escalation: { team: 'Billing, tier 2', slaMinutes: 30, when: 'Two settled captures, or a hold older than 7 days' },
    audit: 'Capture IDs, authorisation ID, settled, refund issued',
    badDraft: 'I have refunded the second $48.00 charge. You will see it in 3 days.',
    contradiction: 'Ledger shows no refund and only 1 settled capture.',
    nextAction: 'Confirm whether the second entry is a hold or a capture. Refund only if it has settled.',
  },
};

export const SCENARIOS: Record<ScenarioId, { label: string; sop: SopKey; ledgerDown: boolean; vague: string }> = {
  failed_payment: { label: 'Failed payment', sop: 'failed_payment', ledgerDown: false, vague: 'payment problem' },
  idv_loop: { label: 'ID check loop', sop: 'idv_loop', ledgerDown: false, vague: 'money taken and my id rejected' },
  duplicate_charge: { label: 'Duplicate charge', sop: 'duplicate_charge', ledgerDown: false, vague: 'charged' },
  ledger_outage: { label: 'Ledger outage', sop: 'duplicate_charge', ledgerDown: true, vague: 'charged' },
};
