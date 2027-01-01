import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Figure, Note, Prototype, Stat } from './nodes';
import { prepareImage, resolveMedia, showMedia } from './images';
import { deleteDraft, saveDraft } from './drafts';
import { TOPICS, mediaOf, plain, safeLink, slugify } from '../blog/render.js';
import { articleHtml } from '../blog/template.js';

const pictures = (list) => [...(list ?? [])].filter((f) => f.type.startsWith('image/'));

/** One-paragraph text that grows with its content. */
function Lines({ value, onChange, className = '', ...props }) {
  const ref = useRef(null);
  const fit = () => {
    ref.current.style.height = 'auto';
    ref.current.style.height = `${ref.current.scrollHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    addEventListener('resize', fit);
    document.fonts?.ready.then(() => ref.current && fit());
    return () => removeEventListener('resize', fit);
  }, []);
  return <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} className={`bare w-full resize-none overflow-hidden ${className}`} {...props} />;
}

function PickImage({ onFiles, children, multiple, className = 'tool' }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current.click()}>{children}</button>
      <input ref={ref} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { onFiles(pictures(e.target.files)); e.target.value = ''; }} />
    </>
  );
}

function Toolbar({ editor, addImages }) {
  const [link, setLink] = useState(null);
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), bold: e.isActive('bold'), italic: e.isActive('italic'),
      link: e.isActive('link'), ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), quote: e.isActive('blockquote'), note: e.isActive('note'),
      href: e.getAttributes('link').href ?? '', empty: e.state.selection.empty,
    }),
  });
  const go = () => editor.chain().focus();
  const B = ({ id, run, children }) => <button type="button" className="tool" aria-pressed={id ? on[id] : undefined} onMouseDown={(e) => e.preventDefault()} onClick={run}>{children}</button>;
  const applyLink = (e) => {
    e.preventDefault();
    const typed = link.trim();
    const url = safeLink(typed) ?? (/^\S+@\S+\.\S+$/.test(typed) ? `mailto:${typed}` : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(typed) ? `https://${typed}` : null);
    if (typed && !url) return;
    if (!typed) go().extendMarkRange('link').unsetLink().run();
    else if (on.empty && !on.link) go().insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    else go().extendMarkRange('link').setLink({ href: url }).run();
    setLink(null);
  };
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {B({ id: 'h2', run: () => go().toggleHeading({ level: 2 }).run(), children: 'Heading' })}
      {B({ id: 'h3', run: () => go().toggleHeading({ level: 3 }).run(), children: 'Subheading' })}
      {B({ id: 'bold', run: () => go().toggleBold().run(), children: 'Bold' })}
      {B({ id: 'italic', run: () => go().toggleItalic().run(), children: 'Italic' })}
      {B({ id: 'link', run: () => setLink(link === null ? on.href : null), children: 'Link' })}
      {B({ id: 'ul', run: () => go().toggleBulletList().run(), children: 'List' })}
      {B({ id: 'ol', run: () => go().toggleOrderedList().run(), children: 'Numbered' })}
      <span className="mx-1 h-5 w-px bg-[var(--hair)]" aria-hidden="true" />
      <PickImage multiple onFiles={addImages}>Image</PickImage>
      {B({ id: 'quote', run: () => go().toggleBlockquote().run(), children: 'Quote' })}
      {B({ id: 'note', run: () => go().toggleWrap('note').run(), children: 'Note' })}
      {B({ run: () => go().insertContent({ type: 'stat' }).run(), children: 'Big number' })}
      {B({ run: () => go().insertContent({ type: 'prototype' }).run(), children: 'Prototype' })}
      {B({ run: () => go().setHorizontalRule().run(), children: 'Line' })}
      {link !== null && (
        <form onSubmit={applyLink} className="flex w-full gap-2 py-1">
          <input autoFocus className="field h-10 min-w-0 flex-1 px-3 text-sm" aria-label="Link address" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setLink(null)} />
          <button className="key">{link.trim() || !on.link ? 'Add link' : 'Remove link'}</button>
        </form>
      )}
    </div>
  );
}

export default function Editor({ draft, onClose, onPublish }) {
  const [post, setPost] = useState(draft.post);
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const media = useRef(draft.media);
  const latest = useRef(draft);
  const timer = useRef();
  const addRef = useRef();
  const published = Boolean(draft.base);

  const store = async () => {
    clearTimeout(timer.current);
    timer.current = null;
    try {
      await saveDraft({ ...latest.current, media: media.current, touched: Date.now() });
      setSaved('Draft saved in this browser');
    } catch {
      setSaved('');
      setError('This browser could not save the draft. Publish it, or copy your text somewhere safe.');
    }
  };
  const change = (patch) => {
    latest.current = { ...latest.current, post: { ...latest.current.post, ...patch } };
    setPost(latest.current.post);
    setSaved('Saving…');
    clearTimeout(timer.current);
    timer.current = setTimeout(store, 400);
  };
  useEffect(() => {
    // Leaving with unsaved typing: write it out straight away.
    const flush = () => timer.current && store();
    addEventListener('pagehide', flush);
    return () => {
      removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const prepare = async (files) => {
    const done = [];
    setError('');
    for (const file of files) {
      try {
        const { src, blob } = await prepareImage(file);
        media.current = { ...media.current, [src]: blob };
        showMedia(media.current);
        done.push(src);
      } catch (e) {
        setError(e.message);
      }
    }
    return done;
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, strike: false, underline: false, link: { openOnClick: false, defaultProtocol: 'https' } }),
      Placeholder.configure({ placeholder: 'Write here. Drop or paste images anywhere.' }),
      Figure, Stat, Note, Prototype,
    ],
    content: draft.post.body,
    editorProps: {
      attributes: { class: 'prose', 'aria-label': 'Article text', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (_, e) => {
        const files = pictures(e.clipboardData?.files);
        // Word and Excel add a picture of the text next to the text itself. Keep the text.
        if (!files.length || e.clipboardData.getData('text/plain')) return false;
        addRef.current(files);
        return true;
      },
      handleDrop: (view, e, _slice, moved) => {
        const files = pictures(e.dataTransfer?.files);
        if (moved || !files.length) return false;
        e.preventDefault();
        addRef.current(files, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos);
        return true;
      },
    },
    onUpdate: ({ editor: e }) => change({ body: e.getJSON() }),
  });

  addRef.current = async (files, pos) => {
    const nodes = (await prepare(files)).map((src) => ({ type: 'figure', attrs: { src } }));
    if (nodes.length) editor.chain().focus().insertContentAt(pos ?? editor.state.selection.to, nodes).run();
  };

  const setCover = async (files) => {
    const [src] = await prepare(files.slice(0, 1));
    if (src) change({ cover: { src, alt: '' } });
  };

  const address = published ? post.slug : post.slug || slugify(post.title);
  const short = [0, 1, 2].map((i) => post.short?.[i] ?? '');

  const publish = async () => {
    setError('');
    if (!post.title.trim()) return setError('Add a title first.');
    if (!address) return setError('Add a web address using letters or numbers.');
    if (!post.date) return setError('Choose a date.');
    if (!plain(post.body).trim() && !mediaOf(post).length) return setError('The article is empty.');
    setBusy(true);
    try {
      if (timer.current) await store();
      await onPublish({
        ...latest.current,
        media: media.current,
        post: { ...latest.current.post, title: post.title.trim(), summary: post.summary.trim(), short: short.map((s) => s.trim()).filter(Boolean), slug: address, updated: new Date().toISOString() },
      });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  const discard = async () => {
    clearTimeout(timer.current);
    timer.current = null;
    await deleteDraft(draft.id);
    onClose();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="key" onClick={onClose} disabled={busy}>← Articles</button>
        <p className="text-sm text-neutral-400" role="status">{saved}</p>
        <div className="ml-auto flex gap-2">
          <button type="button" className="key" aria-pressed={preview} onClick={() => setPreview(!preview)}>Preview</button>
          <button type="button" className="key key-solid" onClick={publish} disabled={busy}>{busy ? 'Publishing…' : published ? 'Publish changes' : 'Publish'}</button>
        </div>
      </div>
      {error && <p role="alert" className="flag mt-6 text-sm">{error}</p>}

      {preview && <div className="mt-14" dangerouslySetInnerHTML={{ __html: articleHtml(post, { resolve: resolveMedia }) }} />}

      <div inert={busy ? '' : undefined} className={`mt-12 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)] ${preview ? 'hidden' : 'grid'}`}>
        <div className="min-w-0">
          <Lines value={post.title} onChange={(title) => change({ title })} placeholder="Title" aria-label="Title" className="!text-4xl font-light !leading-tight tracking-[-0.04em] sm:!text-5xl" />
          <Lines value={post.summary} onChange={(summary) => change({ summary })} placeholder="One-sentence summary" aria-label="Summary" className="mt-3 !text-lg text-neutral-400" />
          {editor && <Toolbar editor={editor} addImages={(f) => addRef.current(f)} />}
          <EditorContent editor={editor} className="mt-6" />
        </div>

        <aside className="space-y-8 border-t border-[var(--hair)] pt-8 text-sm lg:border-0 lg:pt-2" aria-label="Article details">
          <label className="block"><span className="mono-label">Topic</span>
            <select className="field mt-2 h-10 w-full px-3" value={post.topic} onChange={(e) => change({ topic: e.target.value })}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label className="block"><span className="mono-label">Date</span>
            <input type="date" className="field mt-2 h-10 w-full px-3" value={post.date} onChange={(e) => change({ date: e.target.value })} />
          </label>
          <div>
            <p className="mono-label">Cover image</p>
            {post.cover?.src ? (
              <>
                <img src={resolveMedia(post.cover.src)} alt={post.cover.alt} className="mt-2 aspect-[16/9] w-full rounded object-cover" />
                <input className="bare mt-2 w-full" value={post.cover.alt} onChange={(e) => change({ cover: { ...post.cover, alt: e.target.value } })} placeholder="Describe the image" aria-label="Cover description" />
                <div className="mt-2 flex gap-2"><PickImage className="key" onFiles={setCover}>Replace</PickImage><button type="button" className="key" onClick={() => change({ cover: null })}>Remove</button></div>
              </>
            ) : <div className="mt-2"><PickImage className="key" onFiles={setCover}>Add cover</PickImage></div>}
          </div>
          <div>
            <p className="mono-label">In short</p>
            {short.map((s, i) => <Lines key={i} value={s} onChange={(v) => change({ short: short.map((x, j) => (j === i ? v : x)) })} placeholder={`Key point ${i + 1} (optional)`} aria-label={`Key point ${i + 1}`} className="mt-2" />)}
          </div>
          <label className="block"><span className="mono-label">Web address</span>
            {published
              ? <span className="mt-2 block break-all text-neutral-300">/blog/{address}/</span>
              : <input className="bare mt-1 w-full" value={post.slug ?? ''} placeholder={address || 'from-the-title'} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 70) })} onBlur={(e) => change({ slug: slugify(e.target.value) })} />}
          </label>
          <Confirm label="Discard draft" ask={published ? 'Discard these changes?' : 'Discard this draft?'} onYes={discard} disabled={busy} />
        </aside>
      </div>
    </div>
  );
}

/** Asks once before something that cannot be undone here. */
export function Confirm({ label, ask, onYes, disabled, name }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="tool" disabled={disabled} aria-label={name && `${label} ${name}`} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">{ask}
      <button type="button" autoFocus className="tool !text-[var(--bad)]" disabled={disabled} onClick={() => { setAsking(false); onYes(); }}>Yes</button>
      <button type="button" className="tool" onClick={() => setAsking(false)}>No</button>
    </span>
  );
}
