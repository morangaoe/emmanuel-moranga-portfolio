// Reads the small part of Markdown the model cards use: headings, bold labels,
// paragraphs, tables and bullet lists. Anything else is kept as plain text.

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function block(text) {
  const lines = text.split('\n');
  if (lines[0].startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[1] ?? '')) {
    return { type: 'table', head: cells(lines[0]), rows: lines.slice(2).map(cells) };
  }
  if (lines[0].startsWith('- ')) {
    return { type: 'list', items: text.slice(2).split(/\n- /).map((item) => item.replace(/\s*\n\s*/g, ' ')) };
  }
  const flat = lines.join(' ');
  const fact = flat.match(/^\*\*([^*]+)\.\*\* (.+)$/);
  return fact ? { type: 'fact', label: fact[1], text: fact[2] } : { type: 'text', text: flat };
}

export function parseCard(source) {
  const card = { title: '', intro: [], sections: [] };
  for (const text of source.trim().split(/\n{2,}/)) {
    if (text.startsWith('# ')) card.title = text.slice(2);
    else if (text.startsWith('## ')) card.sections.push({ title: text.slice(3), blocks: [] });
    else (card.sections.at(-1)?.blocks ?? card.intro).push(block(text));
  }
  return card;
}

/** Splits text into plain, bold and link parts. */
export const inline = (text) =>
  text.split(/(\*\*[^*]+\*\*|https?:\/\/\S+)/).filter(Boolean).map((part) => {
    if (part.startsWith('**') && part.endsWith('**')) return { bold: part.slice(2, -2) };
    return /^https?:/.test(part) ? { href: part } : { plain: part };
  });
