import React, { useEffect, useRef } from 'react';

/**
 * The moving ground behind the hero.
 *
 * The design system calls itself a lab notebook: paper, hairlines doing the
 * structural work, burgundy for signal. So the motion here is a chart
 * recorder rather than particles or a gradient. Stacked hairlines drift and
 * interfere, flat at the edges and disturbed through the middle, with one
 * burgundy trace reading a little louder than the rest.
 *
 * Canvas rather than SVG: these are ~9 polylines redrawn every frame, which
 * is a few hundred lineTo calls, far cheaper than mutating that many DOM
 * nodes. It costs nothing when nobody is looking, because the loop stops
 * when the hero scrolls away or the tab is hidden.
 */

const LINES = 7;
const SEGMENTS = 110;
// The one line that carries the accent. Sits just under the middle, so it
// reads as the measurement and the greys read as the grid it is drawn on.
const SIGNAL = 3;

// The field lives in the lower half of the hero, under the name and around
// the buttons, where the layout leaves paper empty.
const BAND_TOP = 0.52;
const BAND_BOTTOM = 0.96;

export default function HeroBackdrop() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const host = canvas.parentElement;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let running = false;
    // Phase, not wall-clock: pausing and resuming must not jump the waves
    // forward by however long the hero was off screen.
    let phase = 0;
    let last = 0;

    // Read the palette off the element so this follows the theme tokens
    // instead of hard-coding the hex twice. --v2-line is the hairline used
    // between elements; against paper at this size it disappears, so the
    // field is drawn in the strong hairline instead.
    const styles = getComputedStyle(host);
    const line = styles.getPropertyValue('--v2-line-strong').trim() || '#c3b7b1';
    const accent = styles.getPropertyValue('--v2-accent').trim() || '#6e1f35';

    // Horizontal fade. The envelope already flattens each line towards the
    // edges, but a flat line is still a line: these take it to nothing, so
    // the field has no visible left and right boundary.
    let lineStroke = line;
    let accentStroke = accent;
    const buildStrokes = () => {
      const make = (color) => {
        const g = ctx.createLinearGradient(0, 0, width, 0);
        g.addColorStop(0, 'transparent');
        g.addColorStop(0.14, color);
        g.addColorStop(0.86, color);
        g.addColorStop(1, 'transparent');
        return g;
      };
      lineStroke = width > 1 ? make(line) : line;
      accentStroke = width > 1 ? make(accent) : accent;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      if (width < 2 || height < 2) return;

      const top = height * BAND_TOP;
      const gap = (height * (BAND_BOTTOM - BAND_TOP)) / (LINES - 1);

      for (let i = 0; i < LINES; i += 1) {
        const base = top + i * gap;
        const isSignal = i === SIGNAL;

        ctx.beginPath();
        for (let s = 0; s <= SEGMENTS; s += 1) {
          const t = s / SEGMENTS;
          const x = t * width;

          // Pinned at both ends and loudest in the middle, so the field has
          // somewhere to start and stop rather than being cropped by the
          // viewport edge.
          const envelope = Math.sin(Math.PI * t) ** 1.6;

          // Three incommensurate periods, so the pattern never visibly
          // repeats and no two lines are ever in step.
          const wave =
            Math.sin(t * 6.2 + phase * 0.9 + i * 0.55) * 1.0 +
            Math.sin(t * 11.3 - phase * 0.6 + i * 0.9) * 0.45 +
            Math.sin(t * 2.7 + phase * 0.35 - i * 0.4) * 0.7;

          const amp = (isSignal ? 13 : 8) * envelope;
          const y = base + wave * amp;

          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = isSignal ? accentStroke : lineStroke;
        ctx.globalAlpha = isSignal ? 0.38 : 0.7;
        ctx.lineWidth = isSignal ? 1.2 : 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    // Only the backing store is set here, never style.width: CSS owns the
    // element's box through width/height 100%. The observer below watches
    // the host for the same reason. Writing the width attribute changes the
    // canvas's intrinsic size, so a ResizeObserver on the canvas itself
    // feeds back into this and the element doubles every frame.
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(0, Math.round(rect.width));
      height = Math.max(0, Math.round(rect.height));
      // Cap the backing store: past 2x there is nothing left to see on a
      // hairline, and a 3x phone would be pushing four times the pixels.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStrokes();
      draw();
    };

    const tick = (now) => {
      // Advance by elapsed time so the drift is the same speed on a 60Hz and
      // a 144Hz display. Clamped, or a backgrounded tab resumes with a jump.
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      phase += dt * 0.42;
      draw();
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(frame);
      last = 0;
    };

    const start = () => {
      if (running || motionQuery.matches || !visible || document.hidden) return;
      running = true;
      frame = requestAnimationFrame(tick);
    };

    resize();

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      },
      { threshold: 0 }
    );
    observer.observe(host);

    const onVisibility = () => (document.hidden ? stop() : start());
    const onMotionChange = () => {
      stop();
      draw();
      start();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none',
        // Clear paper under the name, then the field fades up behind the
        // lower half of the hero and off at both edges. The headline never
        // competes with a line running through it.
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 38%, #000 60%, #000 88%, transparent 100%)',
        maskImage:
          'linear-gradient(to bottom, transparent 38%, #000 60%, #000 88%, transparent 100%)',
      }}
    />
  );
}
