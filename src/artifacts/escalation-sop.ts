// Redlined SOP. Each line is a list of parts: plain text, {del} or {ins}.
export type RedlinePart = string | { del: string; ins?: undefined } | { ins: string; del?: undefined };

export const REDLINE: { title: string; lines: { parts: RedlinePart[]; why: string }[] } = {
  title: 'SOP-117 Duplicate charge: escalation, version 2 to version 3',
  lines: [
    { parts: ['1. Confirm the order number, card last four and amount ', { del: 'if the customer has them' }, { ins: 'before opening any billing tool' }, '.'], why: 'Optional fields were skipped, so tier 2 had to ask again.' },
    { parts: ['2. ', { del: 'Check the payment in the admin panel.' }, { ins: 'Check the ledger. Record each capture ID and whether it has settled.' }], why: 'The admin panel shows holds and captures alike.' },
    { parts: ['3. ', { del: 'If two charges are visible, refund one.' }, { ins: 'Refund only when two captures have settled. A hold is not a charge.' }], why: 'Refunding a hold pays out money that was never collected.' },
    { parts: ['4. Escalate to tier 2 ', { del: 'when needed' }, { ins: 'when two captures have settled, or a hold is older than 7 days' }, '.'], why: '"When needed" cannot be audited.' },
    { parts: ['5. Tier 2 replies ', { del: 'as soon as possible' }, { ins: 'within 30 minutes. At 30 minutes the shift lead is paged' }, '.'], why: 'A deadline needs an owner for when it is missed.' },
    { parts: ['6. ', { ins: 'If the ledger does not respond, say so. Do not promise a refund or a date.' }], why: 'New step. Version 2 had no instruction for an outage.' },
  ],
};

export const redlineMarkdown = `# ${REDLINE.title}\n\nSample procedure. ~~Struck text~~ is removed, **bold text** is added.\n\n${REDLINE.lines
  .map((l) => `${l.parts.map((p) => (typeof p === 'string' ? p : p.del ? `~~${p.del}~~ ` : `**${p.ins}**`)).join('')}\n   Reason: ${l.why}`)
  .join('\n\n')}\n`;
