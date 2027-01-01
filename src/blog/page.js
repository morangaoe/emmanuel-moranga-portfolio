// Extras for the published pages: the theme switch and the marker on the current section.
const root = document.documentElement;
const button = document.getElementById('theme');
const label = () => button.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'} mode`);

label();
button.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('theme', root.dataset.theme);
  } catch {
    // Private browsing can block storage. The switch still works for this visit.
  }
  label();
});

const links = [...document.querySelectorAll('.contents a')];
if (links.length) {
  const heads = links.map((a) => document.getElementById(a.hash.slice(1)));
  let queued = false;
  const mark = () => {
    queued = false;
    const now = heads.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.35);
    links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  addEventListener('scroll', () => {
    if (!queued) requestAnimationFrame(mark);
    queued = true;
  }, { passive: true });
  mark();
}
