// Builds the blog: one static page per file in content/posts, the list page and the sitemap.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { order, pages, sitemap } from '../src/blog/template.js';

const DIR = 'content/posts';
const VIRTUAL = 'virtual:posts';

export function readPosts(root = process.cwd()) {
  // Git drops empty folders, so deleting the last article removes this one.
  if (!existsSync(join(root, DIR))) return [];
  return readdirSync(join(root, DIR)).filter((f) => f.endsWith('.json')).map((file) => {
    const post = JSON.parse(readFileSync(join(root, DIR, file), 'utf8'));
    const slug = file.slice(0, -5);
    if (!/^[a-z0-9-]+$/.test(slug) || !post.title || !/^\d{4}-\d{2}-\d{2}$/.test(post.date) || !post.body) {
      throw new Error(`${DIR}/${file} is not a complete article (it needs a title, a date and a body)`);
    }
    return { ...post, slug };
  });
}

// Function replacements, so a "$&" typed in an article is not treated as a pattern.
const fill = (shell, page) => shell.replace('<!--head-->', () => page.head).replace('<!--body-->', () => page.body);

export default function blog() {
  let root;
  return {
    name: 'blog',
    enforce: 'post',
    configResolved(config) {
      root = config.root;
    },
    resolveId: (id) => (id === VIRTUAL ? `\0${VIRTUAL}` : null),
    // The home page only needs the list, not the article text.
    load(id) {
      if (id !== `\0${VIRTUAL}`) return null;
      return `export default ${JSON.stringify(order(readPosts(root)).map(({ slug, title, topic, date, no }) => ({ slug, title, topic, date, no })))}`;
    },
    configureServer(server) {
      server.watcher.add(join(root, DIR));
      server.watcher.on('all', (_, file) => {
        if (!file.includes(DIR)) return;
        const mod = server.moduleGraph.getModuleById(`\0${VIRTUAL}`);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        if (path === '/admin') req.url = '/admin.html';
        if (!/^\/blog(\/[a-z0-9-]*)?\/?$/.test(path)) return next();
        try {
          const page = pages(readPosts(root)).find((p) => p.path === path.replace(/\/?$/, '/'));
          if (!page) return next();
          const shell = await server.transformIndexHtml(req.url, readFileSync(join(root, 'blog.html'), 'utf8'));
          res.setHeader('Content-Type', 'text/html');
          res.end(fill(shell, page));
        } catch (error) {
          next(error);
        }
      });
    },
    generateBundle(_, bundle) {
      const posts = readPosts(root);
      const shell = bundle['blog.html'].source;
      delete bundle['blog.html'];
      for (const page of pages(posts)) this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}index.html`, source: fill(shell, page) });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(posts) });
    },
  };
}
