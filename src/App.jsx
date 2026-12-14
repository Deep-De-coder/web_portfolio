import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import V2 from './pages/V2';
import NotFound from './pages/NotFound';

// The classic dark portfolio is now the secondary route, so it is the one
// that loads on demand. It brings its own stylesheets and the shooting-star
// background with it, none of which the main route needs.
const Classic = lazy(() => import('./pages/Classic'));
const Brief = lazy(() => import('./pages/Brief'));

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<V2 />} />
        <Route
          path="/v2"
          element={
            <Suspense fallback={<div style={{ minHeight: '100vh', background: '#090a0f' }} />}>
              <Classic />
            </Suspense>
          }
        />
        <Route
          path="/brief"
          element={
            <Suspense fallback={<div style={{ minHeight: '100vh', background: '#0b1626' }} />}>
              <Brief />
            </Suspense>
          }
        />
        {/* Without this, an unmatched path renders an empty #root: the host
            rewrites every address to index.html, so a typo or a stale link
            reaches the app and then matches nothing at all. */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}
