// Saves articles to the site's GitHub repository. Each publish or delete is one commit,
// so an article and its images always go live together.
import { mediaOf } from '../blog/render.js';

export const REPO = 'morangaoe/emmanuel-moranga-portfolio';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}`;

const postPath = (slug) => `content/posts/${slug}.json`;
const mediaPath = (src) => `public${src}`;
/** Published images are read from GitHub, so they show before Cloudflare has finished. */
export const mediaUrl = (src) => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/public${src}`;

const fail = (message, status) => Object.assign(new Error(message), { status });

async function call(token, path, { method = 'GET', body, raw } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw fail('GitHub could not be reached. Check your connection and try again.', 0);
  }
  if (res.ok) return res.json();
  if (res.status === 401) throw fail('GitHub did not accept this key. It may have expired. Sign out and use a new one.', 401);
  if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw fail('GitHub is limiting requests. Try again in a few minutes.', 403);
  if (res.status === 403) throw fail('This key cannot change the repository. It needs Contents set to "Read and write".', 403);
  throw fail(`GitHub returned an error (${res.status}). Nothing was changed.`, res.status);
}

const head = async (token) => (await call(token, `/git/ref/heads/${BRANCH}`)).object.sha;

/** Every file path in a commit. */
async function listFiles(token, sha) {
  return new Set((await call(token, `/git/trees/${sha}?recursive=1`)).tree.filter((t) => t.type === 'blob').map((t) => t.path));
}

async function snapshot(token) {
  const sha = await head(token);
  const files = await listFiles(token, sha);
  const paths = [...files].filter((f) => /^content\/posts\/[a-z0-9-]+\.json$/.test(f));
  const posts = await Promise.all(paths.map(async (path) => ({ ...(await call(token, `/contents/${path}?ref=${sha}`, { raw: true })), slug: path.slice(14, -5) })));
  return { sha, files, posts };
}

export const loadPosts = async (token) => (await snapshot(token)).posts;

const toBase64 = async (blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

async function commit(token, sha, tree, message) {
  const base = await call(token, `/git/commits/${sha}`);
  const made = await call(token, '/git/trees', { method: 'POST', body: { base_tree: base.tree.sha, tree: tree.map((t) => ({ mode: '100644', type: 'blob', ...t })) } });
  const next = await call(token, '/git/commits', { method: 'POST', body: { message, tree: made.sha, parents: [sha] } });
  // Not forced: if the repository moved on meanwhile, GitHub refuses and nothing is lost.
  await call(token, `/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: next.sha } }).catch((error) => {
    throw error.status === 422 || error.status === 409 ? fail('The site changed while this was being saved. Press the button again.', 409) : error;
  });
}

/** Uploaded images that no remaining article uses. */
const orphans = (old, remaining, files) => {
  const used = new Set(remaining.flatMap(mediaOf));
  return (old ? mediaOf(old) : []).filter((src) => !used.has(src) && files.has(mediaPath(src))).map((src) => ({ path: mediaPath(src), sha: null }));
};

/**
 * @param post the article, with its slug
 * @param media images added since the last publish, as { '/blog/media/name.webp': Blob }
 * @param base the `updated` value of the published version being edited, or null for a new article
 */
export async function publish(token, { post, media, base }) {
  const { sha, files, posts } = await snapshot(token);
  const old = posts.find((p) => p.slug === post.slug);
  if (!base && old) throw fail('Another article already uses this web address. Change the address.', 409);
  if (base && !old) throw fail('This article was deleted from the site. Copy your text into a new article.', 409);
  if (base && old.updated !== base) throw fail('This article was changed on another device. Copy your edits, discard this draft and open it again.', 409);

  const used = mediaOf(post);
  if (used.some((src) => !media[src] && !files.has(mediaPath(src)))) throw fail('One image is missing. Remove it and add it again.', 400);

  const images = await Promise.all(used.filter((src) => media[src] && !files.has(mediaPath(src))).map(async (src) => ({
    path: mediaPath(src),
    sha: (await call(token, '/git/blobs', { method: 'POST', body: { content: await toBase64(media[src]), encoding: 'base64' } })).sha,
  })));
  const rest = posts.filter((p) => p !== old);
  await commit(token, sha, [
    { path: postPath(post.slug), content: `${JSON.stringify(post, null, 2)}\n` },
    ...images,
    ...orphans(old, [...rest, post], files),
  ], `${old ? 'Update' : 'Publish'} article: ${post.title}`);
}

export async function remove(token, slug) {
  const { sha, files, posts } = await snapshot(token);
  const old = posts.find((p) => p.slug === slug);
  if (!old) return;
  await commit(token, sha, [{ path: postPath(slug), sha: null }, ...orphans(old, posts.filter((p) => p !== old), files)], `Delete article: ${old.title}`);
}
