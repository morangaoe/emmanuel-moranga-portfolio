import { useEffect, useRef, useState } from 'react';

const read = () => (window.location.hash.startsWith('#/') ? window.location.hash.slice(2) : '');

/** Hash routes (#/lab/pricing) need no server rewrites. Plain #work anchors stay on the home page. */
export function useHashRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    const anchor = !route && window.location.hash.length > 1 && document.getElementById(window.location.hash.slice(1));
    if (anchor) anchor.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route]);
  return route;
}

export function useWidth(fallback = 640) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return [copied, copy];
}

/**
 * Debounce to the next animation frame. Several slider events inside one frame
 * cause a single recalculation, and the chart still follows the thumb.
 */
export function useFrameValue(value) {
  const [frame, setFrame] = useState(value);
  useEffect(() => {
    const id = requestAnimationFrame(() => setFrame(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return frame;
}
