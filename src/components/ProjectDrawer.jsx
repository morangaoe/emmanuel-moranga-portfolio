import React, { useEffect } from 'react';
import { LABS } from '../data/labs';

export default function ProjectDrawer({ project, onClose, onPrev, onNext }) {
  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose, onPrev, onNext]);

  if (!project) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        className="glass relative z-10 flex h-full w-full max-w-xl flex-col justify-between gap-10 overflow-y-auto !rounded-none p-8 md:p-12"
        role="dialog"
        aria-modal="true"
        aria-label={project.title}
      >
        <div>
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-white/10 pb-6">
            <span className="text-xs uppercase tracking-[0.18em] text-neutral-400">
              {project.category}
            </span>
            <button
              onClick={onClose}
              className="text-xs uppercase tracking-[0.18em] text-neutral-400 transition-colors hover:text-white"
            >
              Close [Esc]
            </button>
          </div>

          {/* Content */}
          <div className="mt-10">
            <h2 className="text-3xl font-normal tracking-[-0.03em] text-white md:text-4xl">
              {project.title}
            </h2>
            <p className="mt-3 text-sm font-light text-neutral-400">
              {project.subtitle}
            </p>

            {/* Tools */}
            <div className="mt-8 flex flex-wrap gap-2">
              {project.tools.map((tool) => (
                <span
                  key={tool}
                  className="border border-white/10 px-3 py-1 text-xs tracking-wide text-neutral-300"
                >
                  {tool}
                </span>
              ))}
            </div>

            {project.lab && (
              <a href={`#/lab/${project.lab}`} onClick={onClose} className="key key-solid mt-8">
                Open the {LABS.find((l) => l.id === project.lab).title.toLowerCase()}
              </a>
            )}

            {/* Deliverables */}
            <div className="mt-12 border-t border-white/10 pt-8">
              <p className="mb-5 text-[11px] uppercase tracking-[0.18em] text-neutral-400">
                Key Deliverables
              </p>
              <ul className="space-y-4">
                {project.deliverables.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-4 text-sm font-light leading-relaxed text-neutral-300"
                  >
                    <span className="mt-2 h-px w-3 shrink-0 bg-neutral-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between border-t border-white/10 pt-6">
          <button
            onClick={onPrev}
            className="text-xs uppercase tracking-[0.15em] text-neutral-400 transition-colors hover:text-white"
          >
            ← Previous
          </button>
          <button
            onClick={onNext}
            className="text-xs uppercase tracking-[0.15em] text-neutral-400 transition-colors hover:text-white"
          >
            Next Project →
          </button>
        </div>
      </aside>
    </div>
  );
}
