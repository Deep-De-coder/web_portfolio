import React, { useEffect, useRef } from 'react';

// Falling snow on one fixed canvas behind the page. With reduced motion the
// flakes are drawn once and stay still.
export default function Snow() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flakes = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;

    const makeFlake = () => {
      // Squared so most flakes are small and far, a few big and near.
      const r = 0.6 + Math.random() ** 2 * 2.4;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r,
        vy: 0.3 + r * 0.35,
        phase: Math.random() * Math.PI * 2,
        a: 0.35 + r / 4,
      };
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      for (const f of flakes) {
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Top up or trim rather than reseed: mobile URL bars fire resize while
      // scrolling, and reseeding would make the whole snowfall jump.
      const count = Math.min(220, Math.round((w * h) / 9000));
      while (flakes.length < count) flakes.push(makeFlake());
      flakes.length = count;
      if (reduced) draw();
    };

    const tick = (t) => {
      // Scale by elapsed time so 120 Hz screens don't snow twice as fast.
      const dt = last ? Math.min((t - last) / 16.67, 3) : 1;
      last = t;
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += Math.sin(t / 1800 + f.phase) * 0.25 * f.r * dt;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = Math.random() * w;
        }
        if (f.x > w + 4) f.x = -4;
        else if (f.x < -4) f.x = w + 4;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize);
    if (!reduced) raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
    />
  );
}
