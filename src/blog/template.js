// The published blog pages, as plain HTML. They need no JavaScript to read.
import { CONTACT } from '../data/contact.js';
import { esc, formatDate, image, readMinutes, renderBody } from './render.js';

export const SITE = 'https://emmanuel-moranga-portfolio.pages.dev';

const number = (n) => String(n).padStart(2, '0');

/** Newest first. Numbers count up from the oldest, so an article keeps its number. */
export function order(posts) {
  const sorted = [...posts].sort((a, b) => b.date.localeCompare(a.date) || (b.updated ?? '').localeCompare(a.updated ?? '') || a.slug.localeCompare(b.slug));
  return sorted.map((p, i) => ({ ...p, no: number(sorted.length - i) }));
}

const meta = (post) =>
  `<p class="mono-label meta"><span>${post.no ? `${post.no} / ` : ''}${esc(post.topic)}</span><time datetime="${esc(post.date)}">${formatDate(post.date)}</time><span>${readMinutes(post.body)} min read</span></p>`;

export function articleHtml(post, { older, resolve } = {}) {
  const { html, headings } = renderBody(post.body, { resolve });
  const short = (post.short ?? []).filter(Boolean);
  const reply = `mailto:${CONTACT.email}?subject=${encodeURIComponent(`Re: ${post.title}`)}`;
  return `<article class="article">
<header>
${meta(post)}
<h1>${esc(post.title)}</h1>
${post.summary ? `<p class="lede">${esc(post.summary)}</p>` : ''}
</header>
${post.cover?.src ? `<div class="cover">${image(post.cover, { resolve, eager: true })}</div>` : ''}
<div class="columns">
<div class="margin">
${short.length ? `<section class="short"><h2 class="mono-label">In short</h2><ol>${short.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>` : ''}
${headings.length > 1 ? `<nav class="contents" aria-label="Sections"><p class="mono-label">Sections</p>${headings.map((h) => `<a href="#${h.id}">${esc(h.text)}</a>`).join('')}</nav>` : ''}
</div>
<div class="prose">${html}</div>
</div>
<footer class="after">
<a class="textlink" href="${esc(reply)}">Reply by email</a>
${older ? `<a class="next" href="/blog/${older.slug}/"><span class="mono-label">Next</span><span>${esc(older.title)}</span></a>` : '<a class="textlink" href="/blog/">All articles</a>'}
</footer>
</article>`;
}

export function indexHtml(posts) {
  const [first, ...rest] = posts;
  return `<div class="article">
<header><h1>Blog</h1></header>
${first ? `<a class="panel lead${first.cover?.src ? ' has-cover' : ''}" href="/blog/${first.slug}/">
<div>${meta(first)}<h2>${esc(first.title)}</h2>${first.summary ? `<p>${esc(first.summary)}</p>` : ''}</div>
${first.cover?.src ? image(first.cover, { eager: true }) : ''}
</a>` : '<p class="lede">No articles yet.</p>'}
${rest.length ? `<div class="rows">${rest.map((p) => `<a href="/blog/${p.slug}/"><h2>${esc(p.title)}</h2>${meta(p)}</a>`).join('')}</div>` : ''}
</div>`;
}

export function headTags({ title, description, path, post }) {
  const url = SITE + path;
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${post ? 'article' : 'website'}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:title" content="${esc(post?.title ?? title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
  ];
  if (post) {
    tags.push(`<meta property="article:published_time" content="${esc(post.date)}">`, `<meta name="post-version" content="${esc(post.updated ?? post.date)}">`);
    if (post.cover?.src) tags.push(`<meta property="og:image" content="${SITE}${esc(post.cover.src)}">`, '<meta name="twitter:card" content="summary_large_image">');
    const data = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description, datePublished: post.date, dateModified: post.updated ?? post.date, url, author: { '@type': 'Person', name: 'Emmanuel Moranga', url: SITE } };
    if (post.cover?.src) data.image = SITE + post.cover.src;
    tags.push(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
  }
  return tags.join('\n    ');
}

/** Every blog page as { path, head, body }. */
export function pages(posts) {
  const list = order(posts);
  return [
    { path: '/blog/', body: indexHtml(list), head: headTags({ title: 'Blog — Emmanuel Moranga', description: 'Articles by Emmanuel Moranga on customer support, data and pricing.', path: '/blog/' }) },
    ...list.map((post, i) => ({
      path: `/blog/${post.slug}/`,
      body: articleHtml(post, { older: list[i + 1] }),
      head: headTags({ title: `${post.title} — Emmanuel Moranga`, description: post.summary || post.title, path: `/blog/${post.slug}/`, post }),
    })),
  ];
}

export const sitemap = (posts) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[['/'], ['/motion'], ['/blog/'], ...order(posts).map((p) => [`/blog/${p.slug}/`, (p.updated ?? p.date).slice(0, 10)])]
    .map(([path, mod]) => `  <url><loc>${SITE}${path}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
