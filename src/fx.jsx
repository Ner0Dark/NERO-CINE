import React, { useEffect, useRef, useState } from 'react';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function useRotation(total) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || calm() || total < 2) return;
    const t = setTimeout(() => setI((i + 1) % total), 7000);
    return () => clearTimeout(t);
  }, [i, paused, total]);
  return { i: total ? i % total : 0, setI, setPaused };
}
export function Row({ title, children }) {
  const box = useRef(), track = useRef();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true));
    o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const move = d => track.current.scrollBy({ left: d * track.current.clientWidth * .8, behavior: calm() ? 'auto' : 'smooth' });
  return <section ref={box} className={seen ? 'row seen' : 'row'}>
    <div className="row-head"><h2>{title}</h2><div><button onClick={() => move(-1)} aria-label="Anterior">‹</button><button onClick={() => move(1)} aria-label="Próximo">›</button></div></div>
    <div className="track" ref={track}>{children}</div>
  </section>;
}
export function tilt(e) {
  if (calm() || e.pointerType !== 'mouse') return;
  const s = e.currentTarget.style, r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  s.setProperty('--rx', `${(.5 - y) * 10}deg`); s.setProperty('--ry', `${(x - .5) * 10}deg`);
  s.setProperty('--x', `${x * 100}%`); s.setProperty('--y', `${y * 100}%`);
}
export const untilt = e => ['--rx', '--ry'].forEach(p => e.currentTarget.style.removeProperty(p));
