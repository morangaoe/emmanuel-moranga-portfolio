// Turns a saved article into HTML. Shared by the published pages and the admin preview.
// Only the node types below are known. Everything else is dropped, and all text is escaped.
import { LABS } from '../data/labs.js';

export const TOPICS = ['Support', 'Data', 'Pricing', 'Notes'];

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const slugify = (text) =>
  String(text).normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');

/** Web, email and same-site links only, so a pasted javascript: link never runs. */
export const safeLink = (href) => (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href ?? '') ? href : null);

export const plain = (node) => (node?.text ?? '') + (node?.content ?? []).map(plain).join(node?.type === 'doc' ? ' ' : '');

const walk = (node, fn) => {
  fn(node);
  node?.content?.forEach((n) => walk(n, fn));
};

export const readMinutes = (doc) => Math.max(1, Math.round(plain(doc).split(/\s+/).filter(Boolean).length / 220));

/** Every uploaded image an article uses, cover included. */
export function mediaOf(post) {
  const found = new Set();
  const add = (src) => src?.startsWith('/blog/media/') && found.add(src);
  add(post.cover?.src);
  walk(post.body, (n) => n?.type === 'figure' && add(n.attrs?.src));
  return [...found];
}

export const formatDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Uploads carry their size in the name (photo-ab12-1600x900.webp), so the page never jumps as images load.
export function image({ src, alt }, { resolve = (s) => s, eager = false } = {}) {
  const size = /-(\d+)x(\d+)\.\w+$/.exec(src ?? '');
  const dims = size ? ` width="${size[1]}" height="${size[2]}"` : '';
  return `<img src="${esc(resolve(src))}" alt="${esc(alt)}"${dims}${eager ? '' : ' loading="lazy"'} decoding="async">`;
}

const MARKS = {
  bold: (t) => `<strong>${t}</strong>`,
  italic: (t) => `<em>${t}</em>`,
  code: (t) => `<code>${t}</code>`,
  link: (t, { href }) => {
    const url = safeLink(href);
    if (!url) return t;
    return `<a class="textlink" href="${esc(url)}"${/^http/i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${t}</a>`;
  },
};

export function renderBody(doc, opts = {}) {
  const headings = [];
  const ids = new Set();
  let figures = 0;

  const kids = (n) => {
    const out = [];
    const list = n.content ?? [];
    for (let i = 0; i < list.length; i++) {
      const isHalf = (x) => x?.type === 'figure' && x.attrs?.size === 'half';
      if (isHalf(list[i]) && isHalf(list[i + 1])) {
        out.push(`<div class="pair">${one(list[i])}${one(list[++i])}</div>`);
      } else out.push(one(list[i]));
    }
    return out.join('');
  };

  const NODES = {
    paragraph: (n) => (n.content?.length ? `<p>${kids(n)}</p>` : ''),
    heading: (n) => {
      const text = plain(n).trim();
      if (!text) return '';
      const level = n.attrs?.level === 3 ? 3 : 2;
      const base = slugify(text) || 'section';
      let id = base;
      for (let i = 2; ids.has(id); i++) id = `${base}-${i}`;
      ids.add(id);
      if (level === 2) headings.push({ id, text });
      return `<h${level} id="${id}">${kids(n)}</h${level}>`;
    },
    bulletList: (n) => `<ul>${kids(n)}</ul>`,
    orderedList: (n) => `<ol>${kids(n)}</ol>`,
    listItem: (n) => `<li>${kids(n)}</li>`,
    blockquote: (n) => `<blockquote>${kids(n)}</blockquote>`,
    codeBlock: (n) => `<pre tabindex="0"><code>${esc(plain(n))}</code></pre>`,
    horizontalRule: () => '<hr>',
    hardBreak: () => '<br>',
    note: (n) => `<aside class="note">${kids(n)}</aside>`,
    stat: (n) => (n.attrs?.value ? `<p class="stat"><span>${esc(n.attrs.value)}</span>${n.attrs.label ? `<span>${esc(n.attrs.label)}</span>` : ''}</p>` : ''),
    figure: (n) => {
      const { src, alt, caption, size } = n.attrs ?? {};
      if (!src) return '';
      const label = caption ? `<figcaption><span class="mono-label">Fig. ${String(++figures).padStart(2, '0')}</span> ${esc(caption)}</figcaption>` : '';
      return `<figure data-size="${['wide', 'half'].includes(size) ? size : 'normal'}">${image({ src, alt }, opts)}${label}</figure>`;
    },
    prototype: (n) => {
      const lab = LABS.find((l) => l.id === n.attrs?.id);
      return lab ? `<a class="panel try" href="/#/lab/${lab.id}"><span class="mono-label">Try it</span><span>${esc(lab.title)}</span><span aria-hidden="true">→</span></a>` : '';
    },
    text: (n) => (n.marks ?? []).reduce((t, m) => (MARKS[m.type] ? MARKS[m.type](t, m.attrs ?? {}) : t), esc(n.text)),
  };
  const one = (n) => NODES[n.type]?.(n) ?? '';

  const html = kids(doc ?? {});
  return { html, headings };
}
