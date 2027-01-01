import React, { useState, useMemo } from 'react';
import POSTS from 'virtual:posts';
import { PROJECTS, CATEGORIES } from './data/projects';
import ProjectDrawer from './components/ProjectDrawer';
import Prototypes from './components/Prototypes';
import ThemeToggle from './components/ThemeToggle';
import LabPage from './components/LabPage';
import { CONTACT } from './data/contact';
import { useHashRoute } from './lib/hooks';

const EARTH_IMAGE_URL =
  'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1800&q=85';

export default function App() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [copied, setCopied] = useState(false);
  const [brief, setBrief] = useState(false);
  const route = useHashRoute();
  const labId = route.startsWith('lab/') ? route.slice(4) : null;

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'All') return PROJECTS;
    return PROJECTS.filter((p) => p.category === activeCategory);
  }, [activeCategory]);

  const selectedProject =
    selectedIndex !== null ? filteredProjects[selectedIndex] : null;

  const handleOpenProject = (idx) => {
    setSelectedIndex(idx);
  };

  const handleCloseDrawer = () => {
    setSelectedIndex(null);
  };

  const handlePrev = () => {
    setSelectedIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + filteredProjects.length) % filteredProjects.length
    );
  };

  const handleNext = () => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev + 1) % filteredProjects.length
    );
  };

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
    setSelectedIndex(null);
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(CONTACT.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative min-h-screen text-white">
      {/* Minimal Fixed Header */}
      <header className="topbar fixed left-0 right-0 top-0 z-40 flex items-center justify-between gap-4 px-5 py-3 md:px-10">
        <a href="#" className="text-sm tracking-[-0.02em] text-white">
          Emmanuel Moranga
        </a>
        <nav className="flex items-center gap-2 text-sm text-neutral-300">
          <a href="#prototypes" className="hidden px-2 transition-colors hover:text-white sm:block md:px-3">
            Prototypes
          </a>
          <a href="#work" className="hidden px-2 transition-colors hover:text-white sm:block md:px-3">
            Work
          </a>
          <a href="/blog/" className="px-2 transition-colors hover:text-white md:px-3">
            Blog
          </a>
          <a href="#contact" className="hidden px-2 transition-colors hover:text-white sm:block md:px-3">
            Contact
          </a>
          <button
            type="button"
            className="key"
            aria-pressed={brief}
            onClick={() => {
              setBrief(!brief);
              if (!brief && labId === null) {
                requestAnimationFrame(() => document.getElementById('prototypes')?.scrollIntoView());
              }
            }}
          >
            Brief
          </button>
          <ThemeToggle />
        </nav>
      </header>

      {labId !== null ? (
        <LabPage id={labId} brief={brief} onOpen={() => setBrief(false)} />
      ) : (
        <>
      {/* Hero Section — Single Image of Earth at Night in Black Space */}
      <section className="relative flex min-h-screen flex-col items-center justify-center px-6 pt-20 text-center">
        <div className="relative mx-auto w-full max-w-[680px]">
          <img
            src={EARTH_IMAGE_URL}
            alt="Earth at night from space"
            className="earth-mask mx-auto aspect-[16/10] w-full object-cover"
          />
        </div>

        <h1 className="mt-8 max-w-2xl text-3xl font-light tracking-[-0.04em] text-white sm:text-5xl">
          Pricing, data, and customer support leadership.
        </h1>

        <a
          href="#prototypes"
          className="mt-10 text-xs uppercase tracking-[0.18em] text-neutral-400 transition-colors hover:text-white"
        >
          Explore Portfolio ↓
        </a>
      </section>

      <Prototypes brief={brief} onOpen={() => setBrief(false)} />

      {/* Hairline-Divided Portfolio Explorer (Zero Extra Images) */}
      <main id="work" className="relative mx-auto max-w-6xl scroll-mt-10 px-5 py-28 md:px-10">
        <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
          <h2 className="text-xs uppercase tracking-[0.2em] text-neutral-400">
            Selected Work
          </h2>
          <div className="flex flex-wrap gap-6 text-xs uppercase tracking-[0.15em]">
            {CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  onClick={() => handleCategoryChange(category)}
                  className={
                    isActive
                      ? 'border-b border-white pb-1 text-white'
                      : 'pb-1 text-neutral-400 transition-colors hover:text-neutral-200'
                  }
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/10 border-b border-white/10">
          {filteredProjects.map((project, index) => (
            <button
              key={project.id}
              onClick={() => handleOpenProject(index)}
              className="group flex w-full flex-col justify-between gap-3 py-8 text-left transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:px-2"
            >
              <div>
                <h3 className="text-xl font-normal tracking-[-0.02em] text-white transition-transform duration-200 group-hover:translate-x-1 md:text-2xl">
                  {project.title}
                </h3>
              </div>
              <div className="flex items-center gap-6">
                <span className="text-xs uppercase tracking-[0.16em] text-neutral-400">
                  {project.category}
                </span>
                <span className="text-sm text-neutral-400 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white">
                  →
                </span>
              </div>
            </button>
          ))}
        </div>
      </main>

      {POSTS.length > 0 && (
        <section id="blog" className="mx-auto max-w-6xl px-5 pb-28 md:px-10">
          <div className="flex items-end justify-between border-b border-white/10 pb-6 text-xs uppercase tracking-[0.2em] text-neutral-400">
            <h2>Blog</h2>
            <a href="/blog/" className="tracking-[0.15em] transition-colors hover:text-white">All articles</a>
          </div>
          <div className="divide-y divide-white/10 border-b border-white/10">
            {POSTS.slice(0, 3).map((p) => (
              <a key={p.slug} href={`/blog/${p.slug}/`} className="group flex flex-col justify-between gap-3 py-8 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:px-2">
                <h3 className="text-xl font-normal tracking-[-0.02em] transition-transform duration-200 group-hover:translate-x-1 md:text-2xl">{p.title}</h3>
                <span className="text-xs uppercase tracking-[0.16em] text-neutral-400">{p.topic}</span>
              </a>
            ))}
          </div>
        </section>
      )}
        </>
      )}

      {/* Minimal Contact Footer */}
      <footer
        id="contact"
        className="relative mx-auto max-w-6xl border-t border-white/10 px-5 py-16 md:px-10"
      >
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="text-sm font-light text-neutral-300">
              <a href={`mailto:${CONTACT.email}`} className="textlink">{CONTACT.email}</a>
            </span>
            <button
              onClick={handleCopyEmail}
              className="rounded border border-white/10 px-3 py-1 text-[11px] uppercase tracking-[0.15em] text-neutral-400 transition-colors hover:border-white hover:text-white"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex items-center gap-8 text-xs uppercase tracking-[0.15em] text-neutral-400">
            <a
              href={CONTACT.linkedin}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-white"
            >
              LinkedIn
            </a>
            <a
              href={CONTACT.github}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>

        <p className="mt-16 text-[11px] tracking-wide text-neutral-400">
          © {new Date().getFullYear()} Emmanuel Moranga
        </p>
      </footer>

      {/* Slide-Over Project Drawer */}
      <ProjectDrawer
        project={selectedProject}
        onClose={handleCloseDrawer}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
}
