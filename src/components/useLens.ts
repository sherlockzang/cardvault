import { useLayoutEffect, useRef } from 'react';

// Integrate a damped spring between input events. A new destination preserves
// the current velocity, including when a second tap reverses the motion.
export function useLens(host: { current: HTMLElement | null }, left: number, width: number, dragging: boolean) {
  const state = useRef({ x: 0, v: 0, w: 0, stretch: 0, light: 0, lastDrag: 0 });
  useLayoutEffect(() => {
    const el = host.current?.querySelector<HTMLElement>('.lg-active-droplet');
    if (!el || !width) { state.current.w = 0; return; }
    const s = state.current;
    const goal = left + width / 2;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = performance.now();
    if (!dragging) s.lastDrag = 0;
    function paint(node: HTMLElement) {
      const expand = s.stretch * s.w;
      node.style.width = (s.w + expand) + 'px';
      node.style.transform = `translate3d(${s.x - (s.w + expand) / 2}px,0,0) scaleY(${1 - s.stretch * 0.33})`;
      node.style.setProperty('--shine', (s.light * 32) + '%');
      node.style.setProperty('--glow', String(Math.abs(s.light)));
    }
    function advance(now: number) {
      if (!el) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (dragging) {
        s.v *= Math.exp(-dt * 18);
      } else {
        // Exact solution for x'' + 36x' + 549(x - goal) = 0.
        const a = s.x - goal;
        const b = (s.v + 18 * a) / 15;
        const decay = Math.exp(-18 * dt);
        const cos = Math.cos(15 * dt);
        const sin = Math.sin(15 * dt);
        const offset = decay * (a * cos + b * sin);
        s.x = goal + offset;
        s.v = decay * 15 * (b * cos - a * sin) - 18 * offset;
      }
      s.w += (width - s.w) * (1 - Math.exp(-dt * 26));
      const speed = Math.tanh(s.v / 850);
      s.light += (speed - s.light) * (1 - Math.exp(-dt * 24));
      s.stretch += (Math.abs(speed) * 0.52 - s.stretch) * (1 - Math.exp(-dt * 32));
      if (reduced.matches || (Math.abs(goal - s.x) < 0.08 && Math.abs(s.v) < 2 &&
          Math.abs(width - s.w) < 0.08 && s.stretch < 0.002 && Math.abs(s.light) < 0.004)) {
        Object.assign(s, { x: goal, v: 0, w: width, stretch: 0, light: 0 });
      } else {
        frame = requestAnimationFrame(advance);
      }
      paint(el);
    }
    if (!s.w || reduced.matches || host.current?.classList.contains('is-minimized')) {
      Object.assign(s, { x: goal, v: 0, w: width, stretch: 0, light: 0 });
      paint(el);
    } else {
      if (dragging) {
        // Sample in seconds so a 120 Hz screen gets the same response as 60 Hz.
        const elapsed = s.lastDrag ? Math.max(0.006, (last - s.lastDrag) / 1000) : 1 / 60;
        const velocity = Math.max(-950, Math.min(950, (goal - s.x) / elapsed));
        s.lastDrag = last;
        s.v += (velocity - s.v) * (1 - Math.exp(-elapsed * 85));
        s.x = goal;
        s.light = Math.tanh(s.v / 700);
        s.stretch = Math.abs(s.light) * 0.3;
      }
      advance(last);
    }
    return () => cancelAnimationFrame(frame);
  }, [host, left, width, dragging]);
}
