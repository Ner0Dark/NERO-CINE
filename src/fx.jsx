import React, { useEffect, useRef, useState } from 'react';

// Some older Smart TV browsers do not expose matchMedia.
const calm = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useRotation(total, suspended=false) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const isWebOSTV = /web0s|webos|tizen|smart-tv|android tv|googletv|aftb/i.test(ua);
    if (suspended || paused || calm() || isWebOSTV || total < 2) return undefined;
    const t = setTimeout(() => setI(current => (current + 1) % total), 14000);
    return () => clearTimeout(t);
  }, [i, paused, total, suspended]);
  return { i: total ? i % total : 0, setI, setPaused };
}

export function Row({ title, children, className = '' }) {
  const box = useRef(null);
  const track = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    if (typeof window === 'undefined' || typeof window.IntersectionObserver !== 'function') {
      // Keep catalog rows visible on older TV browsers without IntersectionObserver.
      setSeen(true);
      return undefined;
    }
    const observer = new window.IntersectionObserver(entries => {
      if (entries[0] && entries[0].isIntersecting) setSeen(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const move = direction => {
    const element = track.current;
    if (!element) return;
    const first=element.firstElementChild;
    const step=first?.nextElementSibling?.offsetLeft-first?.offsetLeft;
    const distance = direction * (step>0 ? Math.max(1,Math.floor(element.clientWidth/step))*step : element.clientWidth*.8);
    // Assigning scrollLeft is the most compatible path for older TV browsers.
    element.scrollLeft = element.scrollLeft + distance;
  };

  return <section ref={box} className={`${seen ? 'row seen' : 'row'} ${className}`.trim()}>
    <div className="row-head"><h2>{title}</h2><div><button type="button" onClick={() => move(-1)} aria-label="Anterior">‹</button><button type="button" onClick={() => move(1)} aria-label="Próximo">›</button></div></div>
    <div className="track" ref={track}>{children}</div>
  </section>;
}

export function tilt(e) {
  if (calm() || !e || e.pointerType !== 'mouse') return;
  const element = e.currentTarget;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const style = element.style;
  style.setProperty('--rx', `${(.5 - y) * 10}deg`);
  style.setProperty('--ry', `${(x - .5) * 10}deg`);
  style.setProperty('--x', `${x * 100}%`);
  style.setProperty('--y', `${y * 100}%`);
}

export const untilt = e => {
  if (!e || !e.currentTarget) return;
  ['--rx', '--ry'].forEach(property => e.currentTarget.style.removeProperty(property));
};
