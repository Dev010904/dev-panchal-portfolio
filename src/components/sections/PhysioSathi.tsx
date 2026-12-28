'use client';

import { useEffect, useRef, useState } from 'react';

import { primaryLink, projectById, projects } from '@/data/projects';
import { ScrollTrigger, useGsap } from '@/lib/gsap';
import { reportSurface } from '@/lib/surface';
import { useTicker } from '@/lib/useTicker';
import { SectionTag, useCursorTarget } from '@/components/ui/primitives';
import { useSectionLabel } from '@/components/useSectionLabel';
import { useScene } from '@/store/scene';

/**
 * PHYSIOSATHI — the second project, and the opposite of the first.
 *
 * After the film: daylight, round corners, one calm thing. The visitor does what
 * the app is for. Scrolling lifts and lowers the figure, and every time he comes
 * back down the number goes up, in both of the app's languages. The line on him is
 * the angle the app's camera reads for this exercise (shoulder, hip, knee).
 *
 * The movement is 24 frames of the app's own clip in one picture, drawn to a small
 * canvas only when the frame changes. A video would have to be sought backwards on
 * every scroll, which stutters.
 */

const project = projectById('physiosathi');

/** The app's own plan for this exercise: eight repetitions. */
const REPS = 8;
/** Viewports of scroll before the first lift, and for all of them. */
const LEAD = 0.14;
const SPAN = 1.9;

const SPRITE = { src: '/work/physiosathi/lift.webp', frames: 24, cols: 4, w: 720, h: 345 };

const WORDS = [
  ['Ready', 'तैयार'],
  ['One', 'एक'],
  ['Two', 'दो'],
  ['Three', 'तीन'],
  ['Four', 'चार'],
  ['Five', 'पाँच'],
  ['Six', 'छह'],
  ['Seven', 'सात'],
  ['Eight', 'आठ'],
] as const;

/**
 * Shoulder, hip and knee in the picture (720 × 345), read off five of its frames.
 * In between they are interpolated.
 */
const JOINTS: { f: number; p: readonly [number, number][] }[] = [
  { f: 0, p: [[202, 220], [405, 222], [519, 91]] },
  { f: 6.3, p: [[197, 219], [394, 206], [545, 74]] },
  { f: 12.5, p: [[192, 217], [368, 172], [553, 77]] },
  { f: 18.8, p: [[187, 216], [350, 139], [546, 71]] },
  { f: 23, p: [[186, 216], [348, 132], [541, 70]] },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

function jointsAt(frame: number): [number, number][] {
  const i = Math.max(1, JOINTS.findIndex((k) => k.f >= frame));
  const a = JOINTS[i - 1];
  const b = JOINTS[i];
  const t = clamp((frame - a.f) / (b.f - a.f));
  return a.p.map(([x, y], k) => [x + (b.p[k][0] - x) * t, y + (b.p[k][1] - y) * t]);
}

function angle([s, h, k]: [number, number][]): number {
  const a = [s[0] - h[0], s[1] - h[1]];
  const b = [k[0] - h[0], k[1] - h[1]];
  const c = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]));
  return Math.round((Math.acos(c) * 180) / Math.PI);
}

const SCREENS = [
  { n: 0, alt: 'The app asks which part of the body the plan is for' },
  { n: 1, alt: 'The plan for today, with the days of this week' },
  { n: 2, alt: 'An exercise with its video, the timer and a large stop button' },
] as const;

const FACTS = [
  ['22 exercises', 'Each with a short video, simple steps and when to stop.'],
  ['Counts with the camera', 'For some exercises, on the phone itself. No picture is saved or sent.'],
  ['Works offline', 'No account and no ads.'],
  ['English and Hindi', 'Large letters, large buttons, plain words.'],
] as const;

const MINT = '#cfe9dd';
const PALE = '#f1f8f5';

export function PhysioSathi() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bones = useRef<SVGPolylineElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const degrees = useRef<HTMLSpanElement>(null);
  const ring = useRef<SVGCircleElement>(null);

  const cta = useCursorTarget<HTMLAnchorElement>();

  const reducedMotion = useScene((s) => s.reducedMotion);
  const near = useRef(false);
  const sheet = useRef<HTMLImageElement | null>(null);
  const shown = useRef(-1);
  const frame = useRef(0);

  const [close, setClose] = useState(false);
  const [count, setCount] = useState(0);
  const [lang, setLang] = useState<'en' | 'hi'>('en');

  useSectionLabel(root, 'PHYSIOSATHI', 'top 50%', 'bottom 45%', 'BORÉAL');

  /** Draws the frame nearest `f`, and the line over it. */
  const pose = useRef((f: number) => {
    frame.current = f;
    const i = Math.round(f);
    const img = sheet.current;
    const c = canvas.current;
    if (!img || !c || i === shown.current) return;
    shown.current = i;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const { cols, w, h } = SPRITE;
    ctx.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h, w, h, 0, 0, w, h);

    const j = jointsAt(i);
    bones.current?.setAttribute('points', j.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '));
    j.forEach(([x, y], k) => {
      dots.current[k]?.setAttribute('cx', x.toFixed(1));
      dots.current[k]?.setAttribute('cy', y.toFixed(1));
    });
    if (degrees.current) degrees.current.textContent = `${angle(j)}°`;
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setClose(true);
        const img = new Image();
        img.src = SPRITE.src;
        img
          .decode()
          .then(() => {
            sheet.current = img;
            pose.current(frame.current);
          })
          .catch(() => {});
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useGsap(
    () => {
      const el = root.current;
      const trackEl = track.current;
      if (!el || !trackEl) return;

      const update = () => {
        // Reduced motion: no held frame and no lifts, just the top of the movement.
        const r = trackEl.getBoundingClientRect();
        const vh = window.innerHeight;
        const d = reducedMotion ? 0 : -r.top / vh - LEAD;
        const reps = clamp(d / SPAN) * REPS;
        const done = Math.min(REPS, Math.floor(reps + 1e-4));
        const phase = reps - done;
        const lift = reducedMotion ? 1 : ease(phase < 0.5 ? phase * 2 : (1 - phase) * 2);
        pose.current(lift * (SPRITE.frames - 1));
        setCount(done);
        if (ring.current) ring.current.style.strokeDashoffset = String(1 - reps / REPS);
      };

      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: update,
        onRefresh: update,
        onToggle: (self) => {
          near.current = self.isActive;
          if (!self.isActive) reportSurface('physiosathi', null);
        },
      });
      update();
      return () => reportSurface('physiosathi', null);
    },
    [reducedMotion],
    root,
  );

  useTicker(() => {
    if (!near.current || !root.current || !body.current) return;
    const r = root.current.getBoundingClientRect();
    const b = body.current.getBoundingClientRect();
    reportSurface('physiosathi', [
      { top: r.top, bottom: b.top, paper: MINT },
      { top: b.top, bottom: r.bottom, paper: PALE },
    ]);
  });

  const link = primaryLink(project)!;

  return (
    <section
      ref={root}
      id="physiosathi"
      aria-label="PhysioSathi"
      className={`physio relative z-[2] ${reducedMotion ? 'is-still' : ''}`}
    >
      <div ref={track} className="physio-track">
        <div className="physio-frame">
          <div className="grid12 physio-rail">
            <div className="col-span-12 flex items-baseline justify-between gap-4">
              <SectionTag name="WORK" />
              <span className="t-mono text-[var(--color-fg-dim)]">
                02 / {String(projects.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          <div className="grid12 physio-top">
            <div className="col-span-12 flex flex-col gap-[clamp(0.7rem,1.8vh,1.2rem)] md:col-span-7">
              <span className="physio-soon">Coming soon</span>
              <h2 className="physio-title">
                Physio<span>Sathi</span>
              </h2>
              <p className="max-w-[44ch] text-[clamp(1rem,1.25vw,1.2rem)] leading-[1.5]">
                {project.summary}
              </p>
            </div>
          </div>

          {/* The count, which the visitor's scroll is making. */}
          <div className="physio-count" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="54" />
              <circle ref={ring} cx="60" cy="60" r="54" pathLength={1} data-run />
            </svg>
            <span className="physio-number" key={count}>
              {count}
            </span>
            <span className="physio-word">
              {WORDS[count][0]} · <span lang="hi">{WORDS[count][1]}</span>
            </span>
          </div>

          <div className="physio-figure" role="img" aria-label="A man lying on a mat lifts and lowers his hips. A line from shoulder to hip to knee shows the angle the app reads.">
            <canvas ref={canvas} width={SPRITE.w} height={SPRITE.h} />
            <svg viewBox={`0 0 ${SPRITE.w} ${SPRITE.h}`} aria-hidden="true">
              <polyline ref={bones} points="202,220 405,222 519,91" />
              {[0, 1, 2].map((k) => (
                <circle
                  key={k}
                  ref={(c) => {
                    dots.current[k] = c;
                  }}
                  r="6"
                  cx={JOINTS[0].p[k][0]}
                  cy={JOINTS[0].p[k][1]}
                />
              ))}
            </svg>
          </div>

          <div className="physio-foot">
            <span className="t-label">
              {reducedMotion ? 'HIP LIFT' : count >= REPS ? 'ONE SET DONE' : 'SCROLL TO LIFT'}
            </span>
            <span className="t-label">
              HIP ANGLE <span ref={degrees} className="tabular-nums text-[var(--color-fg)]">129°</span>
            </span>
          </div>
        </div>
      </div>

      <div ref={body} className="physio-body">
        <div className="grid12 items-center gap-y-12">
          <div className="col-span-12 flex flex-col items-start gap-7 lg:col-span-5">
            <div className="physio-switch" role="group" aria-label="Language of the screens">
              {(['en', 'hi'] as const).map((l) => (
                <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
                  {l === 'en' ? 'English' : 'हिंदी'}
                </button>
              ))}
            </div>

            <dl className="physio-facts">
              {FACTS.map(([t, d]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-col items-start gap-4">
              <a ref={cta} href={link.href} target="_blank" rel="noopener noreferrer" className="physio-go">
                Visit the website
                <span aria-hidden="true">↗</span>
              </a>
              <span className="t-label max-w-[46ch] leading-[1.7]">{project.stack?.join('\u00a0· ')}</span>
              <p className="max-w-[46ch] text-[0.875rem] leading-[1.55] text-[var(--color-fg-dim)]">
                Not released yet: a physiotherapist has to check the exercises first. For general
                fitness, not for medical use.
              </p>
            </div>
          </div>

          <ul className="physio-phones" aria-label="Screens of the app">
            {SCREENS.map((s) => (
              // The frame keeps the picture's shape before it is there: a page that
              // grows later moves every scroll position below it.
              <li key={s.n}>
                <div className="physio-screen">
                {close && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={lang}
                    src={`/work/physiosathi/${lang}-${s.n}.webp`}
                    alt={s.alt}
                    width={540}
                    height={1140}
                    loading="lazy"
                    decoding="async"
                  />
                )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
