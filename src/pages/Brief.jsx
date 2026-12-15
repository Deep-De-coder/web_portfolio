import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Snow from './brief/Snow';
import WinterScene, { ChristmasLights } from './brief/WinterScene';
import {
  LuBox, LuBrainCircuit, LuFileText, LuGithub, LuHouse, LuLinkedin, LuMail, LuShirt,
} from 'react-icons/lu';
import { projects } from '../data/projects';
import nilaLogo from '../assets/nila logo.svg';
import bragrLogo from '../assets/bragr logo.jpg';
import { RESUME_URL } from './v2/NavBar';
import './v2/theme.css';
import './brief/brief.css';

// shortcut: only winter is built and the season ignores the southern hemisphere; add spring, summer and autumn here when they get their own palette and effect.
const WINTER_MONTHS = [11, 0, 1];

// Every figure below is also on the home page (src/data/experience.js); keep them in step.
const OWNED = [
  {
    where: 'NILA',
    logo: nilaLogo,
    lights: 'tl',
    role: 'Founding Engineer · May 2026 to present',
    text: <>I own the <strong>full stack</strong>: frontend, backend, AI infrastructure and multi-tenant SaaS. Raised <strong>agent accuracy 22%</strong> and cut <strong>latency from 4.5s to 900ms</strong>, at <strong>under $0.01 a turn</strong>.</>,
  },
  {
    where: 'Niti Pharma',
    role: 'AI Engineer · May 2025 to Apr 2026',
    text: <>The <strong>only engineer</strong> on the company&rsquo;s <strong>first AI platform</strong>. Cut daily manual work from <strong>8 hours to under 2</strong>, and the <strong>error rate from 20% to 4%</strong>.</>,
  },
  {
    where: 'Bragr',
    logo: bragrLogo,
    lights: 'br',
    role: 'AI Engineer · Aug 2024 to Jan 2025',
    text: <>A startup building <strong>AI chat for live sports</strong>. Cut <strong>response latency from 30s to 10s</strong> and set up <strong>monitoring, tracing and evals</strong> from scratch.</>,
  },
];

const HOW = [
  {
    lead: 'Customers set the roadmap.',
    text: 'At NILA I turn objections from customer calls and live demos into shipped features. At Niti Pharma I shadowed the operators first, then automated the work I watched them do.',
  },
  {
    lead: 'Unclear specs are normal.',
    text: 'At NILA I built tax-software integrations from vendor sample files with no spec. At Niti Pharma I turned loose asks from 6 non-technical stakeholders into systems they run without me.',
  },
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
    text: "Routing between Claude models (Haiku per turn, Sonnet for recovery) keeps NILA's agent under $0.01 a turn.",
  },
];

// Taken from projects.js so the links are the ones the home page shows. A
// renamed project drops off here rather than breaking the page.
const PROOF = [
  ['Dresser', LuShirt],
  ['Agent Guard Memory', LuBrainCircuit],
  ['2DGS SLAM (research)', LuBox],
]
  .map(([title, Icon]) => {
    const p = projects.find(x => x.title === title);
    return p && { ...p, Icon };
  })
  .filter(Boolean);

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

// The page to read in the five minutes before a meeting with Deep.
export default function Brief() {
  const winter = WINTER_MONTHS.includes(new Date().getMonth());

  useEffect(() => {
    const prevTitle = document.title;
    document.title = '5-minute brief · Deep Shahane';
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
          <p className="v2-eyebrow">5-minute brief</p>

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

          <Section title="In 30 seconds">
            <p className="v2-body brief-intro">
              I build <strong>AI that holds up in production</strong>. Right now I&rsquo;m the{' '}
              <strong>founding engineer at NILA</strong>, an AI-native tax platform that{' '}
              <strong>real CPA firms</strong> run on. Before that I was the{' '}
              <strong>only engineer</strong> on Niti Pharma&rsquo;s first AI platform. What I care
              about most is <strong>AI output a customer can trust and check</strong>. I&rsquo;m used
              to starting from a customer and a vague problem, not a finished spec.
            </p>
          </Section>

          <Section title="What I've owned">
            <ul className="brief-tiles">
              {OWNED.map(o => (
                <li key={o.where} className="brief-tile">
                  <div className="brief-tile__head">
                    {/* The name sits right beside it, so the logo adds nothing to read aloud. */}
                    {o.logo
                      ? <img className="brief-tile__icon brief-tile__icon--logo" src={o.logo} alt="" />
                      : <span className="brief-tile__icon" aria-hidden="true">{o.where[0]}</span>}
                    <div>
                      <p className="brief-tile__title">{o.where}</p>
                      <p className="brief-tile__sub">{o.role}</p>
                    </div>
                  </div>
                  <p className="v2-body" style={{ marginTop: '0.75rem' }}>{o.text}</p>
                  {winter && o.lights && <ChristmasLights corner={o.lights} />}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="How I work">
            <ul className="brief-list">
              {HOW.map(h => (
                <li key={h.lead} className="v2-body">
                  <strong>{h.lead}</strong> {h.text}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="See it working">
            <ul className="brief-tiles brief-tiles--grid">
              {PROOF.map(p => (
                <li key={p.title}>
                  <a className="brief-tile brief-tile--link" href={p.demoLink} {...external}>
                    <span className="brief-tile__app" aria-hidden="true"><p.Icon /></span>
                    <p className="brief-tile__title">{p.title}</p>
                    <p className="brief-tile__sub">{p.tagline}</p>
                    <span className="brief-tile__cta">
                      {p.demoLabel || 'Live demo'} <span aria-hidden="true">↗</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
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
