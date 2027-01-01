import test from 'node:test';
import assert from 'node:assert/strict';
import { mediaOf, renderBody, safeLink, slugify } from '../src/blog/render.js';
import { articleHtml, headTags, order, pages, sitemap } from '../src/blog/template.js';
import { readPosts } from '../scripts/blog-plugin.mjs';
import { loadPosts, publish, remove } from '../src/admin/github.js';

const text = (t, marks) => ({ type: 'text', text: t, marks });
const para = (...content) => ({ type: 'paragraph', content });
const doc = (...content) => ({ type: 'doc', content });
const fig = (src, size = 'normal') => ({ type: 'figure', attrs: { src, alt: '', caption: '', size } });
const post = (slug, over = {}) => ({ slug, title: slug, summary: '', topic: 'Notes', date: '2027-01-01', updated: 'v1', short: [], cover: null, body: doc(para(text('hi'))), ...over });

test('text, captions and links cannot inject markup', () => {
  const evil = '"><script>alert(1)</script>';
  const { html } = renderBody(doc(
    para(text(evil), text('x', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }])),
    { type: 'figure', attrs: { src: evil, alt: evil, caption: evil } },
    { type: 'stat', attrs: { value: evil, label: evil } },
    { type: 'iframe', attrs: { src: 'https://x.test' } },
  ));
  assert.doesNotMatch(html, /<script|javascript:|<iframe/);
  assert.doesNotMatch(headTags({ title: evil, description: evil, path: '/', post: post('a', { title: '</script><script>' }) }), /<script>/);
  assert.equal(safeLink('//evil.test'), null);
  assert.equal(safeLink('mailto:a@b.co'), 'mailto:a@b.co');
});

test('half images pair up, sizes come from the file name, headings get unique ids', () => {
  const { html, headings } = renderBody(doc(
    { type: 'heading', attrs: { level: 2 }, content: [text('Café & co')] },
    { type: 'heading', attrs: { level: 2 }, content: [text('Cafe co')] },
    fig('/blog/media/a-800x600.webp', 'half'), fig('/blog/media/b-800x600.webp', 'half'), fig('/blog/media/c-10x20.webp', 'half'),
  ));
  assert.equal(html.match(/class="pair"/g).length, 1);
  assert.match(html, /width="800" height="600"/);
  assert.deepEqual(headings.map((h) => h.id), ['cafe-co', 'cafe-co-2']);
  assert.equal(slugify("  It's 80%, really! "), 'its-80-really');
});

test('articles keep their number when a newer one is added', () => {
  const a = post('a', { date: '2026-01-01' });
  const b = post('b', { date: '2026-02-01' });
  assert.equal(order([a]).find((p) => p.slug === 'a').no, '01');
  assert.deepEqual(order([a, b]).map((p) => [p.slug, p.no]), [['b', '02'], ['a', '01']]);
  assert.match(articleHtml(b, { older: a }), /href="\/blog\/a\/"/);
});

test('every saved article builds a page and is in the sitemap', () => {
  const posts = readPosts();
  assert.equal(pages(posts).length, posts.length + 1);
  for (const p of posts) assert.ok(sitemap(posts).includes(`/blog/${p.slug}/`));
});

// A small stand-in for the GitHub endpoints the admin page uses.
function fakeGitHub(files) {
  const state = { files: new Map(Object.entries(files)), sha: 'c0', n: 0, messages: [], raceOnce: false };
  const blobs = new Map();
  const trees = new Map([['tree-c0', state.files]]);
  const commits = new Map([['c0', 'tree-c0']]);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  globalThis.fetch = async (url, { method = 'GET', body, headers }) => {
    const path = url.split('/emmanuel-moranga-portfolio')[1];
    const data = body && JSON.parse(body);
    if (headers.Authorization !== 'Bearer good') return reply({}, 401);
    if (path === '/git/ref/heads/main') return reply({ object: { sha: state.sha } });
    if (path.startsWith('/contents/')) return reply(JSON.parse(state.files.get(path.slice(10).split('?')[0])));
    if (path.startsWith('/git/commits/')) return reply({ tree: { sha: commits.get(path.slice(13)) } });
    if (method === 'GET' && path.startsWith('/git/trees/')) return reply({ tree: [...state.files.keys()].map((p) => ({ path: p, type: 'blob' })) });
    const id = `x${++state.n}`;
    if (path === '/git/blobs') return blobs.set(id, Buffer.from(data.content, 'base64').toString()), reply({ sha: id });
    if (path === '/git/trees') {
      const next = new Map(trees.get(data.base_tree));
      for (const t of data.tree) {
        if (t.sha === null) assert.ok(next.delete(t.path), 'GitHub rejects deleting a missing file');
        else next.set(t.path, t.content ?? blobs.get(t.sha));
      }
      trees.set(id, next);
      return reply({ sha: id });
    }
    if (path === '/git/commits') return commits.set(id, data.tree), state.messages.push(data.message), reply({ sha: id });
    if (path === '/git/refs/heads/main') {
      assert.ok(!data.force);
      if (state.raceOnce) return (state.raceOnce = false), reply({}, 422);
      state.sha = data.sha;
      state.files = trees.get(commits.get(data.sha));
      return reply({});
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return state;
}
const IMG = '/blog/media/pic-1x1.webp';

test('publishing saves the article and its image together, and deleting removes both', async () => {
  const gh = fakeGitHub({ 'README.md': 'keep' });
  const p = post('hello', { body: doc(fig(IMG)) });
  await publish('good', { post: p, media: { [IMG]: new Blob(['pixels']), '/blog/media/unused-1x1.webp': new Blob(['no']) }, base: null });
  assert.deepEqual([...gh.files.keys()].sort(), ['README.md', 'content/posts/hello.json', `public${IMG}`]);
  assert.equal(gh.files.get(`public${IMG}`), 'pixels');
  assert.equal(gh.messages.length, 1);
  assert.deepEqual(await loadPosts('good'), [p]);

  // An image another article still uses must survive.
  await publish('good', { post: post('two', { cover: { src: IMG, alt: '' } }), media: {}, base: null });
  await remove('good', 'hello');
  assert.ok(gh.files.has(`public${IMG}`));
  await publish('good', { post: post('two', { updated: 'v2' }), media: {}, base: 'v1' });
  assert.deepEqual([...gh.files.keys()].sort(), ['README.md', 'content/posts/two.json']);
});

test('publishing refuses anything that would overwrite or break an article', async () => {
  const gh = fakeGitHub({ 'content/posts/hello.json': JSON.stringify(post('hello')) });
  const before = gh.sha;
  await assert.rejects(publish('good', { post: post('hello'), media: {}, base: null }), /already uses/);
  await assert.rejects(publish('good', { post: post('hello'), media: {}, base: 'older' }), /another device/);
  await assert.rejects(publish('good', { post: post('gone'), media: {}, base: 'v1' }), /deleted/);
  await assert.rejects(publish('good', { post: post('new', { body: doc(fig(IMG)) }), media: {}, base: null }), /image is missing/);
  await assert.rejects(loadPosts('bad'), /did not accept/);
  gh.raceOnce = true;
  await assert.rejects(publish('good', { post: post('new'), media: {}, base: null }), /Press the button again/);
  assert.equal(gh.sha, before);
  assert.deepEqual(mediaOf(post('x')), []);
});
