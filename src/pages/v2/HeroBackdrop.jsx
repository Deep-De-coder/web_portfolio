import React from 'react';

/**
 * The moving ground behind the hero.
 *
 * Deliberately edgeless. An earlier version drew hairline plotter traces
 * here, which read as lines crossing the page and pulled the eye away from
 * the name. Nothing here has a boundary: two very soft washes, one burgundy
 * and one warm ink, drifting slowly enough that the page looks still if you
 * watch it and only slightly different if you come back to it.
 *
 * Pure CSS on purpose. These are two composited transforms, so there is no
 * canvas, no requestAnimationFrame and no main-thread work at all. The
 * falloff is in the gradient rather than a filter: blur() over a 60vw box
 * would cost far more than the effect is worth.
 */

export default function HeroBackdrop() {
  return (
    <div className="hero-wash" aria-hidden="true">
      <span className="hero-wash__blot hero-wash__blot--accent" />
      <span className="hero-wash__blot hero-wash__blot--ink" />

      <style>{`
        .hero-wash {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          overflow: hidden;
          pointer-events: none;
          /* Clear paper under the name. The wash only lives in the lower
             part of the hero, where the layout leaves the page empty. */
          -webkit-mask-image: linear-gradient(to bottom, transparent 30%, #000 65%, #000 90%, transparent 100%);
          mask-image: linear-gradient(to bottom, transparent 30%, #000 65%, #000 90%, transparent 100%);
        }

        .hero-wash__blot {
          position: absolute;
          display: block;
          border-radius: 50%;
          /* The soft edge is the gradient's own falloff, so the element
             never needs a blur filter to look diffuse. */
          will-change: transform;
        }

        .hero-wash__blot--accent {
          width: 62vw;
          height: 62vw;
          max-width: 760px;
          max-height: 760px;
          right: -8vw;
          bottom: -26vw;
          background: radial-gradient(
            circle at 50% 50%,
            rgba(110, 31, 53, 0.10) 0%,
            rgba(110, 31, 53, 0.045) 42%,
            rgba(110, 31, 53, 0) 70%
          );
          animation: hero-wash-a 64s var(--v2-ease-soft, ease-in-out) infinite alternate;
        }

        .hero-wash__blot--ink {
          width: 54vw;
          height: 54vw;
          max-width: 660px;
          max-height: 660px;
          left: -10vw;
          bottom: -22vw;
          background: radial-gradient(
            circle at 50% 50%,
            rgba(26, 20, 22, 0.065) 0%,
            rgba(26, 20, 22, 0.03) 44%,
            rgba(26, 20, 22, 0) 70%
          );
          animation: hero-wash-b 82s var(--v2-ease-soft, ease-in-out) infinite alternate;
        }

        /* Two different periods and directions, so the pair never settles
           into a pattern you can read as a loop. */
        @keyframes hero-wash-a {
          from { transform: translate3d(0, 0, 0) scale(1); }
          to   { transform: translate3d(-7%, -5%, 0) scale(1.1); }
        }

        @keyframes hero-wash-b {
          from { transform: translate3d(0, 0, 0) scale(1.06); }
          to   { transform: translate3d(6%, -4%, 0) scale(1); }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-wash__blot {
            animation: none;
            will-change: auto;
          }
        }
      `}</style>
    </div>
  );
}
