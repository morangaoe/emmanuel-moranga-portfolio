import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCard, inline } from '../src/lib/markdown.js';

const read = (name) => readFileSync(new URL(`../src/artifacts/${name}`, import.meta.url), 'utf8');

for (const [name, facts, sections, tables] of [['dispute-model-card.md', 4, 5, 3], ['elasticity-model-card.md', 3, 3, 1]]) {
  test(`${name} renders fully, with no Markdown symbols left`, () => {
    const card = parseCard(read(name));
    assert.ok(card.title.startsWith('Model card: '));
    assert.equal(card.intro.filter((b) => b.type === 'fact').length, facts);
    assert.equal(card.intro.length, facts);
    assert.equal(card.sections.length, sections);
    const blocks = card.sections.flatMap((s) => s.blocks);
    const found = blocks.filter((b) => b.type === 'table');
    assert.equal(found.length, tables);
    found.forEach((t) => t.rows.forEach((r) => assert.equal(r.length, t.head.length)));
    const shown = [...card.intro, ...blocks].flatMap((b) => [b.label, b.text, ...(b.items ?? []), ...(b.head ?? []), ...(b.rows ?? []).flat()]).filter(Boolean)
      .flatMap((t) => inline(t)).map((p) => p.plain ?? p.bold ?? p.href).join(' ');
    assert.doesNotMatch(shown, /\*\*|^#|\||---/m);
    // Every word in the file reaches the page.
    const words = (t) => t.replace(/[*#|]|^-\s|-{3,}/gm, ' ').split(/\s+/).filter(Boolean).sort();
    const all = `${card.title} ${card.sections.map((s) => s.title).join(' ')} ${card.intro.map((b) => `${b.label}. ${b.text}`).join(' ')} ${blocks.flatMap((b) => [b.text, ...(b.items ?? []), ...(b.head ?? []), ...(b.rows ?? []).flat()]).filter(Boolean).join(' ')}`;
    assert.deepEqual(words(all), words(read(name)));
  });
}
