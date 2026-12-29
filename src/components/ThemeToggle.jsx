import React, { useState } from 'react';

const root = document.documentElement;

export default function ThemeToggle() {
  const [theme, setTheme] = useState(root.dataset.theme === 'light' ? 'light' : 'dark');
  const next = theme === 'light' ? 'dark' : 'light';
  const flip = () => {
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private browsing can block storage. The switch still works for this visit.
    }
    setTheme(next);
  };
  return (
    <button type="button" className="key w-10 !px-0" onClick={flip} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === 'light'
          ? <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
          : <><circle cx="12" cy="12" r="4" /><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" /></>}
      </svg>
    </button>
  );
}
