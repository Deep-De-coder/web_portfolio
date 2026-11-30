import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './v2/theme.css';

/**
 * Catch-all route.
 *
 * vercel.json rewrites every path to index.html so the client router can take
 * over, which means a typo or a stale link used to reach the app, match no
 * route, and render an empty #root: a blank paper-coloured page with no error
 * and no way back. This is the page that answers instead.
 *
 * It borrows the main route's design tokens rather than defining its own, so
 * it reads as part of the site rather than as a server error page.
 */
export default function NotFound() {
  const { pathname } = useLocation();

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Page not found · Deep Shahane';

    // The host answers every path with 200, so this is a soft 404. The meta
    // tag is the only signal a crawler gets that the address is not a page.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);

    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  return (
    <div
      className="v2"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        paddingBlock: 'clamp(4rem, 12vh, 7rem)',
      }}
    >
      <div className="v2-container">
        <p className="v2-eyebrow">404</p>

        <h1 className="v2-display" style={{ marginTop: '1rem' }}>
          Nothing at this address.
        </h1>

        <p className="v2-lede">
          Most likely a typo, or a link pointing somewhere this site no longer keeps.
        </p>

        <p className="v2-meta" style={{ marginTop: '1.25rem' }}>
          Requested: {pathname}
        </p>

        <hr className="v2-rule" style={{ marginBlock: 'clamp(2rem, 5vh, 2.75rem)' }} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <Link className="v2-btn v2-btn--primary" to="/">
            Back to the portfolio
          </Link>
          <Link className="v2-btn v2-btn--ghost" to="/v2">
            Classic version
          </Link>
        </div>
      </div>

      <div className="v2-grain" aria-hidden="true" />
    </div>
  );
}
