import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snow from './brief/Snow';
import { projects } from '../data/projects';
import { RESUME_URL } from './v2/NavBar';
import './v2/theme.css';
import './brief/brief.css';

// shortcut: only winter is built and the season ignores the southern hemisphere; add spring, summer and autumn here when they get their own palette and effect.
const WINTER_MONTHS = [11, 0, 1];

// Every figure below is also on the home page (src/data/experience.js); keep them in step.
const OWNED = [
  {
    where: 'NILA',
    role: 'Founding Engineer · May 2026 to present',
    text: 'I own the full stack: frontend, backend, AI infrastructure and multi-tenant SaaS. Raised agent accuracy 22% and cut latency from 4.5s to 900ms, at under 1¢ a turn.',
  },
  {
    where: 'Niti Pharma',
    role: 'AI Engineer · May 2025 to Apr 2026',
    text: "The only engineer on the company's first AI platform. Cut daily manual work from 8 hours to under 2, and the error rate from 20% to 4%.",
  },
  {
    where: 'Bragr',
    role: 'AI Engineer · Aug 2024 to Jan 2025',
    text: 'A startup building AI chat for live sports. Cut response latency from 30s to 10s and set up monitoring, tracing and evals from scratch.',
  },
];

const HOW = [
  {
    lead: 'Evals before launch.',
    text: 'At NILA, 555 offline tests over 34 real documents catch regressions before customers see them. At Niti Pharma I compared 12 AI configurations before going live.',
  },
  {
    lead: 'People approve what ships.',
    text: 'Nothing at NILA exports until a CPA approves it, with the source highlighted on the original PDF.',
  },
  {
    lead: 'Cost and latency are features.',
    text: "Routing between Claude models (Haiku per turn, Sonnet for recovery) keeps NILA's agent under 1¢ a turn.",
  },
];

// Taken from projects.js so the links are the ones the home page shows. A
// renamed project drops off here rather than breaking the page.
const PROOF = ['Dresser', 'Agent Guard Memory', '2DGS SLAM (research)']
  .map(title => projects.find(p => p.title === title))
  .filter(Boolean);

const CONTACT = [
  { label: 'Email', href: 'mailto:esotericdeep@gmail.com' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/deep-shahane/' },
  { label: 'GitHub', href: 'https://github.com/Deep-De-coder' },
  { label: 'Resume', href: RESUME_URL },
];

const external = { target: '_blank', rel: 'noopener noreferrer' };

function Section({ title, children }) {
  return (
    <section style={{ marginTop: 'clamp(2.25rem, 5vh, 3rem)' }}>
      <h2 className="v2-eyebrow" style={{ margin: 0 }}>{title}</h2>
      <div style={{ marginTop: '0.875rem' }}>{children}</div>
    </section>
  );
}

// The page to read in the five minutes before a meeting with Deep.
export default function Brief() {
  const winter = WINTER_MONTHS.includes(new Date().getMonth());

  useEffect(() => {
    const prevTitle = document.title;
    document.title = '5-minute brief · Deep Shahane';
    if (!winter) return () => { document.title = prevTitle; };

    // index.css paints html/body paper-coloured, which shows as a cream band
    // when a dark page overscrolls.
    const { documentElement: html, body } = document;
    const prev = [html.style.background, body.style.background];
    html.style.background = body.style.background = '#0b1626';
    return () => {
      document.title = prevTitle;
      [html.style.background, body.style.background] = prev;
    };
  }, [winter]);

  return (
    <div className={winter ? 'v2 brief brief--winter' : 'v2 brief'} style={{ minHeight: '100vh', position: 'relative' }}>
      {winter && <Snow />}

      <main
        className="v2-container"
        style={{ position: 'relative', zIndex: 1, paddingBlock: 'clamp(4rem, 12vh, 7rem)' }}
      >
        <div style={{ maxWidth: '44rem' }}>
          <p className="v2-eyebrow">5-minute brief</p>

          <h1 className="v2-display" style={{ marginTop: '1rem' }}>
            Deep Shahane
          </h1>

          <p className="v2-lede">
            Production AI Engineer · Founding Engineer @ NILA · MS CS @ University at Buffalo
          </p>

          <hr className="v2-rule" style={{ marginTop: 'clamp(2rem, 5vh, 2.75rem)' }} />

          <Section title="In 30 seconds">
            <p className="v2-body">
              I build AI that holds up in production. Right now I&rsquo;m the founding engineer at
              NILA, an AI-native tax platform that real CPA firms run on. Before that I was the only
              engineer on Niti Pharma&rsquo;s first AI platform. What I care about most is AI output a
              customer can trust and check.
            </p>
          </Section>

          <Section title="What I've owned">
            <ul className="brief-list">
              {OWNED.map(o => (
                <li key={o.where}>
                  <p className="v2-h3" style={{ fontSize: '1.125rem' }}>{o.where}</p>
                  <p className="v2-meta" style={{ margin: '0.125rem 0 0.375rem' }}>{o.role}</p>
                  <p className="v2-body">{o.text}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="How I work">
            <ul className="brief-list">
              {HOW.map(h => (
                <li key={h.lead} className="v2-body">
                  <strong style={{ color: 'var(--v2-text)', fontWeight: 600 }}>{h.lead}</strong> {h.text}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="What I'm looking for">
            <p className="v2-body">
              A founding or early engineer role. Open to remote or on-site roles in the US.
            </p>
          </Section>

          <Section title="See it working">
            <ul className="brief-list">
              {PROOF.map(p => (
                <li key={p.title} className="v2-body">
                  <a className="brief-link" href={p.demoLink} {...external}>
                    {p.title} · {p.demoLabel || 'Live demo'}
                  </a>
                  <br />
                  {p.tagline}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Contact">
            <nav aria-label="Contact" style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
              {CONTACT.map(c => (
                <a
                  key={c.label}
                  className="v2-footer-link"
                  href={c.href}
                  {...(c.href.startsWith('mailto:') ? {} : external)}
                >
                  {c.label}
                </a>
              ))}
              <Link className="v2-footer-link" to="/">Full portfolio</Link>
            </nav>
          </Section>
        </div>
      </main>
    </div>
  );
}
