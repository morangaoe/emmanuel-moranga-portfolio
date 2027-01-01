// The article blocks that a plain text editor does not have.
import React, { useEffect, useRef } from 'react';
import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes } from '@tiptap/react';
import { LABS } from '../data/labs';
import { resolveMedia } from './images';

/** Keeps its own text while typing, so the cursor never jumps. Follows undo when not focused. */
function Field({ value, onChange, className = '', ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current !== document.activeElement) ref.current.value = value ?? '';
  }, [value]);
  return <input ref={ref} defaultValue={value ?? ''} onChange={(e) => onChange(e.target.value)} className={`bare w-full ${className}`} {...props} />;
}

const attr = (name, fallback = '') => ({
  default: fallback,
  parseHTML: (el) => el.getAttribute(`data-${name}`) ?? fallback,
  renderHTML: (attrs) => ({ [`data-${name}`]: attrs[name] }),
});

const atom = (name, attributes, View) => Node.create({
  name,
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => attributes,
  parseHTML: () => [{ tag: `div[data-block="${name}"]` }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-block': name })],
  addNodeView: () => ReactNodeViewRenderer(View),
});

const Remove = ({ onClick, what }) => <button type="button" className="tool ml-auto" onClick={onClick} aria-label={`Remove ${what}`}>Remove</button>;

const SIZES = [['normal', 'Normal'], ['wide', 'Wide'], ['half', 'Half']];

function FigureView({ node, updateAttributes, deleteNode, selected }) {
  const { src, alt, caption, size } = node.attrs;
  return (
    <NodeViewWrapper className="block-edit" data-selected={selected}>
      <img src={resolveMedia(src)} alt={alt} data-drag-handle className={size === 'half' ? '!w-1/2' : ''} />
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {SIZES.map(([id, label]) => <button key={id} type="button" className="tool" aria-pressed={size === id} onClick={() => updateAttributes({ size: id })}>{label}</button>)}
        <Remove what="image" onClick={deleteNode} />
      </div>
      {size === 'half' && <p className="mt-1 text-[13px] text-neutral-400">Two half images in a row sit side by side.</p>}
      <Field value={caption} onChange={(v) => updateAttributes({ caption: v })} placeholder="Caption (optional)" aria-label="Caption" />
      <Field value={alt} onChange={(v) => updateAttributes({ alt: v })} placeholder="Describe the image for people who can't see it" aria-label="Image description" />
    </NodeViewWrapper>
  );
}

function StatView({ node, updateAttributes, deleteNode, selected }) {
  return (
    <NodeViewWrapper className="block-edit" data-selected={selected}>
      <div className="flex items-end gap-4">
        <Field value={node.attrs.value} onChange={(v) => updateAttributes({ value: v })} placeholder="42%" aria-label="Number" className="!text-5xl font-light tracking-[-0.045em]" />
        <Remove what="number" onClick={deleteNode} />
      </div>
      <Field value={node.attrs.label} onChange={(v) => updateAttributes({ label: v })} placeholder="What the number means" aria-label="What the number means" />
    </NodeViewWrapper>
  );
}

function PrototypeView({ node, updateAttributes, deleteNode, selected }) {
  return (
    <NodeViewWrapper className="block-edit" data-selected={selected}>
      <div className="flex items-center gap-4">
        <span className="mono-label whitespace-nowrap">Try it</span>
        <select className="field h-10 min-w-0 flex-1 px-3 text-sm" aria-label="Prototype" value={node.attrs.id} onChange={(e) => updateAttributes({ id: e.target.value })}>
          {LABS.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
        </select>
        <Remove what="prototype link" onClick={deleteNode} />
      </div>
    </NodeViewWrapper>
  );
}

export const Figure = atom('figure', { src: attr('src'), alt: attr('alt'), caption: attr('caption'), size: attr('size', 'normal') }, FigureView);
export const Stat = atom('stat', { value: attr('value'), label: attr('label') }, StatView);
export const Prototype = atom('prototype', { id: attr('id', LABS[0].id) }, PrototypeView);

export const Note = Node.create({
  name: 'note',
  group: 'block',
  content: 'paragraph+',
  defining: true,
  parseHTML: () => [{ tag: 'aside' }],
  renderHTML: ({ HTMLAttributes }) => ['aside', mergeAttributes(HTMLAttributes, { class: 'note' }), 0],
});
