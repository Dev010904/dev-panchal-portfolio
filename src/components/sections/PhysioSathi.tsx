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
 * After the film: daylight, round corners, one calm thing. Six exercises of the
 * app, one for each part of the body, all the same size and on the same floor.
 * They move together and are counted to three in both of the app's languages.
 *
 * They move by themselves and not with the scroll: six figures tied to a wheel
 * jump whenever somebody scrolls quickly, and a count that has to be scrolled for
 * holds the page up.
 *
 * Every movement is 25 frames of the app's own pictures on one sheet, drawn to a
 * small canvas only when the frame changes.
 */

const project = projectById('physiosathi');

const SHEET = { frames: 25, cols: 5, w: 288, h: 360 };
const LAST = SHEET.frames - 1;

const REPS = 3;
/** Seconds: up, held, down, rest. Before the first one, and after the last. */
const UP = 1.35;
const HOLD = 0.5;
const REST = 0.4;
const REP = UP * 2 + HOLD + REST;
const READY = 0.9;
const DONE = 2.6;
/** The ring empties over the end of the pause, before the next set. */
const EMPTY = 0.7;

const WORDS = [
  ['Ready', 'तैयार'],
  ['One', 'एक'],
  ['Two', 'दो'],
  ['Three', 'तीन'],
] as const;

type Pose = readonly [readonly [number, number], readonly [number, number], readonly [number, number]];

/** The frames the joints below were read off. In between they are interpolated. */
const KEYS = [0, 6, 12, 18, 24];

/** Names as the app has them. The joints are in the sheet's own pixels (288 × 360). */
const MOVES: { id: string; part: string; hi: string; name: string; alt: string; joints: Pose[] }[] = [
  {
    id: 'chin_tuck',
    part: 'Neck',
    hi: 'गर्दन',
    name: 'Chin tuck',
    alt: 'Sitting on a chair, he draws his chin straight back',
    joints: [
      [[102, 252], [102, 162], [118, 123]],
      [[102, 252], [102, 162], [117, 122]],
      [[102, 252], [102, 162], [115, 121]],
      [[102, 252], [103, 162], [109, 120]],
      [[102, 252], [103, 162], [107, 120]],
    ],
  },
  {
    id: 'wall_slide',
    part: 'Shoulder',
    hi: 'कंधा',
    name: 'Arms up the wall',
    alt: 'Standing at a wall, he slides his hand up',
    joints: [
      [[124, 91], [161, 128], [198, 113]],
      [[124, 91], [163, 126], [198, 111]],
      [[125, 90], [165, 109], [197, 82]],
      [[126, 90], [165, 85], [198, 50]],
      [[126, 90], [165, 80], [198, 45]],
    ],
  },
  {
    id: 'cat_cow',
    part: 'Back',
    hi: 'पीठ',
    name: 'Round and dip the back',
    alt: 'On hands and knees, he lets his back dip and then rounds it',
    joints: [
      [[72, 238], [115, 253], [155, 254]],
      [[71, 237], [119, 254], [160, 254]],
      [[67, 238], [118, 247], [161, 254]],
      [[71, 238], [116, 232], [163, 254]],
      [[79, 235], [116, 216], [158, 254]],
    ],
  },
  {
    id: 'glute_bridge',
    part: 'Hip',
    hi: 'कूल्हा',
    name: 'Hip lift (bridge)',
    alt: 'Lying on a mat with his knees bent, he lifts his hips',
    joints: [
      [[79, 321], [161, 322], [201, 267]],
      [[76, 321], [156, 311], [215, 262]],
      [[73, 322], [148, 297], [217, 260]],
      [[72, 322], [141, 284], [213, 258]],
      [[73, 321], [142, 282], [212, 257]],
    ],
  },
  {
    id: 'knee_extension',
    part: 'Knee',
    hi: 'घुटना',
    name: 'Sit and straighten knee',
    alt: 'Sitting on a chair, he straightens one knee',
    joints: [
      [[79, 253], [155, 247], [148, 315]],
      [[78, 253], [151, 251], [193, 314]],
      [[79, 252], [152, 250], [214, 288]],
      [[79, 252], [153, 242], [219, 255]],
      [[79, 252], [151, 237], [216, 234]],
    ],
  },
  {
    id: 'heel_raise',
    part: 'Ankle',
    hi: 'टखना',
    name: 'Heel raise',
    alt: 'Standing and holding a chair, he lifts his heels',
    joints: [
      [[87, 236], [84, 314], [115, 332]],
      [[87, 233], [81, 310], [107, 334]],
      [[89, 231], [81, 308], [104, 334]],
      [[91, 231], [82, 306], [105, 334]],
      [[91, 231], [83, 306], [104, 334]],
    ],
  },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

function jointsAt(joints: Pose[], frame: number): [number, number][] {
  const i = Math.max(1, KEYS.findIndex((k) => k >= frame));
  const t = (frame - KEYS[i - 1]) / (KEYS[i] - KEYS[i - 1]);
  return joints[i - 1].map(([x, y], k) => {
    const [x2, y2] = joints[i][k];
    return [x + (x2 - x) * t, y + (y2 - y) * t];
  });
}

/** Where the set is after `t` seconds: the step (4 is "done"), the lift and the ring. */
function setAt(t: number): { step: number; lift: number; run: number } {
  const u = t - READY;
  if (u < 0) return { step: 0, lift: 0, run: 0 };
  const over = u - REPS * REP;
  if (over >= 0) return { step: REPS + 1, lift: 0, run: 1 - ease(clamp((over - DONE + EMPTY) / EMPTY)) };
  const n = Math.floor(u / REP);
  const p = u - n * REP;
  const lift = p < UP + HOLD ? clamp(p / UP) : 1 - clamp((p - UP - HOLD) / UP);
  return { step: n + 1, lift: ease(lift), run: u / (REPS * REP) };
}

const SCREENS = [
  { n: 0, alt: 'The app asks which part of the body the plan is for' },
  { n: 1, alt: 'The plan for today, with the days of this week' },
  { n: 2, alt: 'An exercise with its video, the timer and a large stop button' },
] as const;

const FACTS = [
  ['26 exercises', 'Each with a short video, simple steps and when to stop.'],
  ['Counts with the camera', 'For some exercises, on the phone itself. No picture is saved or sent.'],
  ['Works offline', 'No account and no ads.'],
  ['English and Hindi', 'Large letters, large buttons, plain words.'],
] as const;

const MINT = '#cfe9dd';
const PALE = '#f1f8f5';

export function PhysioSathi() {
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const moves = useRef<HTMLUListElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const ring = useRef<SVGCircleElement>(null);

  const cta = useCursorTarget<HTMLAnchorElement>();

  const reducedMotion = useScene((s) => s.reducedMotion);
  const near = useRef(false);
  const sheets = useRef<(ImageBitmap | null)[]>([]);
  const shown = useRef<number[]>([]);
  const seen = useRef(false);
  const clock = useRef(0);

  const [close, setClose] = useState(false);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const count = Math.min(step, REPS);

  useSectionLabel(root, 'PHYSIOSATHI', 'top 50%', 'bottom 45%', 'BORÉAL');

  /** Draws one figure's frame, and the line over it. */
  const pose = useRef((k: number, frame: number) => {
    const sheet = sheets.current[k];
    const card = cards.current[k];
    if (!sheet || !card || shown.current[k] === frame) return;
    shown.current[k] = frame;
    const { cols, w, h } = SHEET;
    card
      .querySelector('canvas')
      ?.getContext('2d')
      ?.drawImage(sheet, (frame % cols) * w, Math.floor(frame / cols) * h, w, h, 0, 0, w, h);

    const j = jointsAt(MOVES[k].joints, frame);
    card
      .querySelector('polyline')
      ?.setAttribute('points', j.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '));
    card.querySelectorAll('circle').forEach((c, i) => {
      c.setAttribute('cx', j[i][0].toFixed(1));
      c.setAttribute('cy', j[i][1].toFixed(1));
    });
    card.dataset.on = '';
  });

  // The pictures load when the chapter is near, and are kept decoded: six large
  // sheets decoded again in the middle of a movement would show.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let gone = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setClose(true);
        void Promise.allSettled(
          MOVES.map(async (m, k) => {
            const res = await fetch(`/work/physiosathi/${m.id}.webp`);
            if (!res.ok) return;
            const sheet = await createImageBitmap(await res.blob());
            if (gone) {
              sheet.close();
              return;
            }
            sheets.current[k] = sheet;
            pose.current(k, useScene.getState().reducedMotion ? LAST : 0);
          }),
        ).then(() => {
          if (!gone) setReady(true);
        });
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
      sheets.current.forEach((b) => b?.close());
      sheets.current = [];
      shown.current = [];
    };
  }, []);

  // A set begins when the six are in view, and from the start when they come back.
  useEffect(() => {
    const el = moves.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        // A busy page reports "in" and "out" in one go; only the last one is true.
        const entry = entries[entries.length - 1];
        if (entry.intersectionRatio >= 0.3) seen.current = true;
        else if (!entry.isIntersecting) {
          seen.current = false;
          clock.current = 0;
        }
      },
      { threshold: [0, 0.3] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Reduced motion: no count, just the top of every movement.
  useEffect(() => {
    if (reducedMotion) MOVES.forEach((_, k) => pose.current(k, LAST));
  }, [reducedMotion]);

  useTicker((delta) => {
    if (!seen.current) return;
    // A tab that was in the background comes back with one very long frame.
    clock.current = (clock.current + Math.min(delta, 0.1)) % (READY + REPS * REP + DONE);
    const at = setAt(clock.current);
    MOVES.forEach((_, k) => pose.current(k, Math.round(at.lift * LAST)));
    if (ring.current) ring.current.style.strokeDashoffset = String(1 - at.run);
    if (at.step !== step) setStep(at.step);
  }, ready && !paused && !reducedMotion);

  useGsap(
    () => {
      const el = root.current;
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => {
          near.current = self.isActive;
          if (!self.isActive) reportSurface('physiosathi', null);
        },
      });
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
      <div className="physio-track">
        <div className="physio-frame">
          <div className="grid12 physio-rail">
            <div className="col-span-12 flex items-baseline justify-between gap-4">
              <SectionTag name="WORK" />
              <span className="t-mono text-[var(--color-fg-dim)]">
                02 / {String(projects.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          <div className="physio-stage">
            <div className="physio-words">
              <span className="physio-soon">Coming soon</span>
              <h2 className="physio-title">
                Physio<span>Sathi</span>
              </h2>
              <p className="max-w-[44ch] text-[clamp(1rem,1.25vw,1.2rem)] leading-[1.5]">
                {project.summary}
              </p>
            </div>

            {!reducedMotion && (
              <div className="physio-count">
                <div className="physio-ring" aria-hidden="true">
                  <svg viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="54" />
                    <circle ref={ring} cx="60" cy="60" r="54" pathLength={1} data-run />
                  </svg>
                  <span className="physio-number" key={count}>
                    {count}
                  </span>
                </div>
                <div className="physio-word" aria-hidden="true">
                  <span>
                    {WORDS[count][0]} · <span lang="hi">{WORDS[count][1]}</span>
                  </span>
                  <span className="t-label">{step > REPS ? 'ONE SET DONE' : 'SIX EXERCISES'}</span>
                </div>
                <button
                  type="button"
                  className="physio-pause"
                  aria-label={paused ? 'Play the exercises' : 'Pause the exercises'}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? 'Play' : 'Pause'}
                </button>
              </div>
            )}

            <ul ref={moves} className="physio-moves" aria-label="Six exercises of the app">
              {MOVES.map((m, k) => (
                <li key={m.id}>
                  <div
                    ref={(c) => {
                      cards.current[k] = c;
                    }}
                    className="physio-pic"
                    role="img"
                    aria-label={m.alt}
                  >
                    <canvas width={SHEET.w} height={SHEET.h} />
                    <svg viewBox={`0 0 ${SHEET.w} ${SHEET.h}`} aria-hidden="true">
                      <polyline />
                      <circle r="5" />
                      <circle r="5" />
                      <circle r="5" />
                    </svg>
                  </div>
                  <p>
                    <strong>{m.part}</strong>
                    <span lang="hi">{m.hi}</span>
                    <span>{m.name}</span>
                  </p>
                </li>
              ))}
            </ul>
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
