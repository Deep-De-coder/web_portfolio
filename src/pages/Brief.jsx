import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snow from './brief/Snow';
import WinterScene, { ChristmasLights } from './brief/WinterScene';
import {
  LuBox, LuBrainCircuit, LuFileText, LuGauge, LuGithub, LuHouse, LuLinkedin, LuMail, LuShirt,
  LuCompass, LuLayers, LuUserCheck, LuUsers, LuWorkflow,
} from 'react-icons/lu';
import { projects } from '../data/projects';
import { RESUME_URL } from './v2/NavBar';
import './v2/theme.css';
import './brief/brief.css';

// shortcut: only winter is built and the season ignores the southern hemisphere; add spring, summer and autumn here when they get their own palette and effect.
const WINTER_MONTHS = [11, 0, 1];

// Every figure below is also on the home page (src/data/experience.js); keep them in step.
const HOW = [
  {
    lead: 'Usage beats requirements',
    Icon: LuUsers,
    lights: 'tl',
    text: <>Customers show you what they need <strong>once they start using the product</strong></>,
  },
  {
    lead: 'Question the process before automating it',
    Icon: LuWorkflow,
    text: <>I break the work down step by step, <strong>automate what takes the most time</strong> and leave the rest alone</>,
  },
  {
    lead: 'Unclear specs are normal',
    Icon: LuCompass,
    text: <>I start from <strong>a customer and a vague problem</strong>, not a finished spec</>,
  },
  {
    lead: 'Measure before you ship',
    Icon: LuGauge,
    text: <>Every release runs against <strong>tests built from real documents</strong></>,
  },
  {
    lead: 'People approve what ships',
    Icon: LuUserCheck,
    text: <>AI drafts, <strong>a person approves</strong>, and <strong>every value links back to its source</strong></>,
  },
  {
    lead: 'Own it end to end',
    Icon: LuLayers,
    lights: 'br',
    text: <>I own <strong>the whole stack</strong>, from database to UI to the AI behind it</>,
  },
];

// Links taken from projects.js so they are the ones the home page shows. A
// renamed project drops off here rather than breaking the page.
const BUILT = [
  ['Dresser', 'Dresser', 'an AI outfit recommender', LuShirt],
  ['Agent Guard Memory', 'Agent Guard Memory', 'an MCP memory server for AI agents', LuBrainCircuit],
  ['2DGS SLAM (research)', '2DGS SLAM', 'my master’s research', LuBox],
]
  .map(([title, name, what, Icon]) => {
    const p = projects.find(x => x.title === title);
    return p && { name, what, Icon, href: p.demoLink, label: p.demoLabel || 'Live demo' };
  })
  .filter(Boolean);

const WHERE = [
  ['NILA', 'Founding Engineer · May 2026 to present'],
  ['Niti Pharma', 'AI Engineer, sole engineer · May 2025 to Apr 2026'],
  ['Bragr', 'AI Engineer · Aug 2024 to Jan 2025'],
];

const TAGLINE = ['Founding Engineer @ NILA', 'MS CS @ University at Buffalo'];

const CONTACT = [
  { label: 'Email', href: 'mailto:esotericdeep@gmail.com', Icon: LuMail },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/deep-shahane/', Icon: LuLinkedin },
  { label: 'GitHub', href: 'https://github.com/Deep-De-coder', Icon: LuGithub },
  { label: 'Resume', href: RESUME_URL, Icon: LuFileText },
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

// The page to read in the three minutes before a meeting with Deep.
export default function Brief() {
  const winter = WINTER_MONTHS.includes(new Date().getMonth());

  useEffect(() => {
    const prevTitle = document.title;
    document.title = '3 Minute Brief · Deep Shahane';
    if (!winter) return () => { document.title = prevTitle; };

    // Morning at the top of the page, night at the end. index.css paints
    // html/body paper-coloured, so the overscroll band follows the sky too.
    const { documentElement: html, body } = document;
    const prev = [html.style.background, body.style.background];
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = html.scrollHeight - window.innerHeight;
      const night = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      html.style.setProperty('--night', night.toFixed(3));
      html.style.background = body.style.background =
        `color-mix(in srgb, #0b1626 ${Math.round(night * 100)}%, #7aa7d9)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      html.style.removeProperty('--night');
      document.title = prevTitle;
      [html.style.background, body.style.background] = prev;
    };
  }, [winter]);

  return (
    <div className={winter ? 'v2 brief brief--winter' : 'v2 brief'} style={{ minHeight: '100vh', position: 'relative' }}>
      {winter && <Snow />}

      <main className="v2-container brief-main" style={{ position: 'relative', zIndex: 2 }}>
        <div className="brief-card">
          <p className="v2-eyebrow">3 minute brief</p>

          <h1 className="v2-display" style={{ marginTop: '1rem', fontSize: 'clamp(2.5rem, 7vw, 4.5rem)' }}>
            Deep Shahane
          </h1>

          {/* Lines may break only between the phrases, never inside one. */}
          <p className="v2-lede" style={{ maxWidth: 'none' }}>
            {TAGLINE.map((phrase, i) => (
              <React.Fragment key={phrase}>
                {i > 0 && ' · '}
                <span style={{ whiteSpace: 'nowrap' }}>{phrase}</span>
              </React.Fragment>
            ))}
          </p>

          <hr className="v2-rule" style={{ marginTop: 'clamp(2rem, 5vh, 2.75rem)' }} />

          <Section title="What I do best">
            <p className="v2-body brief-intro">
              I build AI that <strong>makes someone&rsquo;s working day easier</strong>, and I learn
              what that means by <strong>staying close to the people using it</strong>. I&rsquo;m
              the <strong>founding engineer at NILA</strong>, an AI platform CPAs use to manage
              their clients and tax work. Before that I was the <strong>only engineer at Niti
              Pharma</strong>, where <strong>eight hours of daily manual work became under
              two</strong>.
            </p>
          </Section>

          <Section title="How I build">
            <ul className="brief-tiles brief-tiles--grid">
              {HOW.map(h => (
                <li key={h.lead} className="brief-tile">
                  <span className="brief-tile__app" aria-hidden="true"><h.Icon /></span>
                  <p className="brief-tile__title">{h.lead}</p>
                  <p className="v2-body" style={{ marginTop: '0.375rem' }}>{h.text}</p>
                  {winter && h.lights && <ChristmasLights corner={h.lights} />}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Built for real people">
            <p className="v2-body">
              Outside work I <strong>talk to people about problems they run into</strong>, build
              something for them and <strong>put it live</strong>.
            </p>
            <ul className="brief-tiles" style={{ marginTop: '1rem' }}>
              {BUILT.map(p => (
                <li key={p.name}>
                  <a className="brief-tile brief-tile--link brief-tile--row" href={p.href} {...external}>
                    <span className="brief-tile__app" aria-hidden="true"><p.Icon /></span>
                    <span>
                      <span className="brief-tile__title"><strong>{p.name}</strong>, {p.what}</span>
                      <span className="brief-tile__cta">
                        {p.label} <span aria-hidden="true">↗</span>
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Where">
            <ul className="brief-list brief-list--tight">
              {WHERE.map(([company, rest]) => (
                <li key={company} className="v2-body"><strong>{company}</strong> &middot; {rest}</li>
              ))}
            </ul>
            <a className="brief-more" href={RESUME_URL} {...external}>
              Full resume <span aria-hidden="true">↗</span>
            </a>
          </Section>

          <Section title="Contact">
            <nav aria-label="Contact" className="brief-pills">
              {CONTACT.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  className="brief-pill"
                  href={href}
                  {...(href.startsWith('mailto:') ? {} : external)}
                >
                  <Icon aria-hidden="true" /> {label}
                </a>
              ))}
              <Link className="brief-pill" to="/">
                <LuHouse aria-hidden="true" /> Full portfolio
              </Link>
            </nav>
          </Section>
        </div>
      </main>

      {/* After main so that on narrow screens, where it is in the flow, it ends the page. */}
      {winter && <WinterScene />}
    </div>
  );
}
