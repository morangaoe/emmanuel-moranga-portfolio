import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import '../blog/blog.css';
import './admin.css';
import ThemeToggle from '../components/ThemeToggle';
import Editor, { Confirm } from './Editor';
import { REPO, loadPosts, publish, remove } from './github';
import { allDrafts, deleteDraft } from './drafts';
import { showMedia } from './images';
import { order } from '../blog/template.js';
import { TOPICS, formatDate } from '../blog/render.js';

const KEY = 'blog-admin-key';
const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'Portfolio blog', description: 'Publishes articles from the blog admin page', expires_in: '366', contents: 'write' })}`;

const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const blank = () => ({ title: '', summary: '', topic: TOPICS[0], date: today(), slug: '', short: [], cover: null, body: { type: 'doc', content: [{ type: 'paragraph' }] } });

function SignIn({ onDone }) {
  const [key, setKey] = useState('');
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const posts = await loadPosts(key.trim());
      (keep ? localStorage : sessionStorage).setItem(KEY, key.trim());
      onDone(key.trim(), posts);
    } catch (err) {
      setError(err.status === 404 ? `This key cannot see ${REPO}. Choose that repository when you create it.` : err.message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-w-md">
      <h1 className="text-4xl font-light tracking-[-0.04em]">Blog admin</h1>
      <label className="mt-10 block"><span className="mono-label">GitHub key</span>
        <input type="password" required autoComplete="off" className="field mt-2 h-11 w-full px-3" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <label className="mt-4 flex items-center gap-3 text-sm text-neutral-300"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Stay signed in on this device</label>
      {error && <p role="alert" className="flag mt-6 text-sm">{error}</p>}
      <button className="key key-solid mt-6" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
      <div className="mt-12 border-t border-[var(--hair)] pt-6 text-sm leading-relaxed text-neutral-300">
        <p className="mono-label">First time</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li><a className="textlink" href={NEW_KEY} target="_blank" rel="noreferrer">Create a key on GitHub</a></li>
          <li>Under Repository access, choose Only select repositories, then emmanuel-moranga-portfolio</li>
          <li>Press Generate token, copy it and paste it above</li>
        </ol>
      </div>
    </form>
  );
}

const Row = ({ title, detail, children }) => (
  <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[var(--hair)] py-4">
    <div className="min-w-0"><p className="text-lg tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</p><p className="mt-1 text-sm text-neutral-400">{detail}</p></div>
    <div className="flex flex-wrap items-center gap-1">{children}</div>
  </li>
);

function App() {
  const [token, setToken] = useState(() => localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY));
  const [posts, setPosts] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const refreshDrafts = () => allDrafts().then(setDrafts, () => setError('This browser blocks storage, so drafts cannot be saved here.'));
  const load = (key = token) => {
    setError('');
    return loadPosts(key).then(setPosts, (e) => setError(e.message));
  };
  useEffect(() => {
    refreshDrafts();
    if (token) load();
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
  }, [draft]);

  // After a publish, watch the public page until Cloudflare serves the new version.
  useEffect(() => {
    if (notice?.state !== 'waiting') return undefined;
    let tries = 0;
    const timer = setInterval(async () => {
      const html = await fetch(`/blog/${notice.slug}/`, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '');
      if (html.includes(notice.version)) setNotice({ ...notice, state: 'live' });
      else if (++tries > 40) setNotice({ ...notice, state: 'slow' });
    }, 5000);
    return () => clearInterval(timer);
  }, [notice]);

  const signOut = () => {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    setToken(null);
    setPosts(null);
    setDraft(null);
    setError('');
  };
  const openDraft = (d) => {
    showMedia(d.media);
    setDraft(d);
  };
  const edit = (post) => {
    const { no, ...rest } = post;
    openDraft(drafts.find((d) => d.base && d.post.slug === post.slug) ?? { id: crypto.randomUUID(), base: post.updated, post: { ...blank(), ...rest }, media: {} });
  };
  const close = () => {
    setDraft(null);
    // The editor writes its last change as it closes, so read the list after that.
    setTimeout(refreshDrafts, 50);
  };
  const onPublish = async (d) => {
    await publish(token, d);
    await deleteDraft(d.id);
    setPosts((list) => [...(list ?? []).filter((p) => p.slug !== d.post.slug), d.post]);
    setNotice({ slug: d.post.slug, title: d.post.title, version: d.post.updated, state: 'waiting' });
    close();
  };
  const onDelete = async (post) => {
    setBusy(true);
    setError('');
    try {
      await remove(token, post.slug);
      for (const d of drafts) if (d.base && d.post.slug === post.slug) await deleteDraft(d.id);
      refreshDrafts();
      setPosts((list) => list.filter((p) => p.slug !== post.slug));
      setNotice({ state: 'deleted', title: post.title });
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  return (
    <>
      <header className="topbar sticky top-0 z-40 flex items-center justify-between gap-4 px-5 py-3 md:px-10">
        <a href="/" className="text-sm tracking-[-0.02em]">Emmanuel Moranga</a>
        <nav className="flex items-center gap-2 text-sm text-neutral-300">
          <a href="/blog/" target="_blank" rel="noreferrer" className="px-2 hover:text-white md:px-3">Blog</a>
          {token && <button type="button" className="key" onClick={signOut}>Sign out</button>}
          <ThemeToggle />
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-10">
        {!token ? <SignIn onDone={(key, list) => { setToken(key); setPosts(list); }} />
          : draft ? <Editor key={draft.id} draft={draft} onClose={close} onPublish={onPublish} />
            : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="text-4xl font-light tracking-[-0.04em]">Articles</h1>
                  <button type="button" className="key key-solid" onClick={() => openDraft({ id: crypto.randomUUID(), base: null, post: blank(), media: {} })}>New article</button>
                </div>
                {notice && (
                  <p role="status" className="mt-8 border-l-2 border-[var(--s1)] py-1 pl-4 text-sm">
                    {notice.state === 'waiting' && `"${notice.title}" is saved. It should be live in about a minute…`}
                    {notice.state === 'live' && <>“{notice.title}” is live. <a className="textlink" href={`/blog/${notice.slug}/`} target="_blank" rel="noreferrer">View it</a></>}
                    {notice.state === 'slow' && `"${notice.title}" is saved on GitHub but is not live yet. Check the latest deployment in Cloudflare Pages.`}
                    {notice.state === 'deleted' && `"${notice.title}" is deleted. It leaves the site in about a minute.`}
                  </p>
                )}
                {error && <p role="alert" className="flag mt-8 text-sm">{error} {!posts && <button type="button" className="textlink" onClick={() => load()}>Try again</button>}</p>}
                {drafts.length > 0 && (
                  <section className="mt-12">
                    <h2 className="mono-label mb-3">Drafts, only in this browser</h2>
                    <ul>{drafts.map((d) => (
                      <Row key={d.id} title={d.post.title || 'Untitled'} detail={d.base ? 'Unpublished changes' : 'Not published'}>
                        <button type="button" className="tool" aria-label={`Open draft ${d.post.title || 'Untitled'}`} onClick={() => openDraft(d)}>Open</button>
                        <Confirm label="Discard" name={d.post.title || 'Untitled'} ask="Discard it?" onYes={() => deleteDraft(d.id).then(refreshDrafts)} />
                      </Row>
                    ))}</ul>
                  </section>
                )}
                <section className="mt-12">
                  <h2 className="mono-label mb-3">Published</h2>
                  {!posts && !error && <p className="text-sm text-neutral-400">Loading…</p>}
                  {posts?.length === 0 && <p className="text-sm text-neutral-400">Nothing yet.</p>}
                  <ul>{posts && order(posts).map((p) => (
                    <Row key={p.slug} title={p.title} detail={`${p.topic}, ${formatDate(p.date)}`}>
                      <button type="button" className="tool" aria-label={`Edit ${p.title}`} onClick={() => edit(p)}>Edit</button>
                      <a className="tool" href={`/blog/${p.slug}/`} target="_blank" rel="noreferrer" aria-label={`View ${p.title}`}>View</a>
                      <Confirm label="Delete" name={p.title} ask="Delete from the site?" onYes={() => onDelete(p)} disabled={busy} />
                    </Row>
                  ))}</ul>
                </section>
              </div>
            )}
      </main>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
