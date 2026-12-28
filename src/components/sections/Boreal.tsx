'use client';

import { useEffect, useRef, useState } from 'react';

import { projectById, primaryLink, projects } from '@/data/projects';
import { ScrollTrigger, useGsap } from '@/lib/gsap';
import { stateLine, useLive } from '@/lib/live';
import { reportSurface } from '@/lib/surface';
import { useTicker } from '@/lib/useTicker';
import { SectionTag, useCursorTarget } from '@/components/ui/primitives';
import { useSectionLabel } from '@/components/useSectionLabel';
import { useScene } from '@/store/scene';

/**
 * BORÉAL — the first project, and the only one that gets the whole frame.
 *
 * The room goes dark, and all that is left is the name, cut in half by a line of
 * red light. Scrolling opens the cut: the halves part, the film is behind them,
 * and the line shrinks to exactly the tail lamp of the car in the picture. It was
 * the lamp all along. Then the car drives off.
 *
 * The loop is six moments of the film, two seconds each, cut in film order from
 * the tail lamp round. The ruler underneath is the whole film to scale, and says
 * where in it the picture is from; each mark on it is a button.
 *
 * It arrives late and light on purpose: nothing is fetched until the section is
 * close, a phone gets a smaller file, and a slow line or reduced motion gets
 * stills with the same ruler.
 */

const project = projectById('boreal');

/** The film, in seconds. */
const FILM = 94;
/** One moment in the loop, in seconds. */
const CUT = 2;

/** In film order. `at` is where the moment sits in the loop file. */
const MOMENTS = [
  { id: 'engine', film: 26, at: 6, line: 'Half built, already driving' },
  { id: 'body', film: 30, at: 8, line: 'The body closes around it' },
  { id: 'dials', film: 43, at: 10, line: 'Gears turn behind the dials' },
  { id: 'tail', film: 51, at: 0, line: 'One lamp, northern lights' },
  { id: 'tunnel', film: 68, at: 2, line: 'Tunnel light on the paint' },
  { id: 'doors', film: 89, at: 4, line: 'Both doors open' },
] as const;
const FIRST = 3;

/**
 * Where the tail lamp is in the first picture, as fractions of it, and the second
 * of the loop that picture is. Measured off the frame.
 */
const LAMP = { x0: 0.368, x1: 0.667, y: 0.4935, t: 0.5 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Boreal() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);
  const upper = useRef<HTMLSpanElement>(null);
  const lower = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const time = useRef<HTMLSpanElement>(null);

  const cta = useCursorTarget<HTMLAnchorElement>();

  const reducedMotion = useScene((s) => s.reducedMotion);
  const near = useRef(false);
  /** How far the cut is open, 0..1. */
  const open = useRef(0);
  const playhead = useRef<number>(MOMENTS[FIRST].film);

  const [moment, setMoment] = useState<number>(FIRST);
  /** The loop file for this screen and this connection; null means stills. */
  const [src, setSrc] = useState<string | null>(null);
  const [close, setClose] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [paused, setPaused] = useState(false);

  const check = useLive(close)?.checks.find((c) => c.id === project.id);

  useSectionLabel(root, 'BORÉAL', 'top 40%', 'bottom 150%', 'THE MARK');

  // Fetch when it is about a viewport and a half away, and not before.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setClose(true);
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!close || reducedMotion) {
      setSrc(null);
      setRolling(false);
      return;
    }
    const net = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    if (net?.saveData || /2g/.test(net?.effectiveType ?? '')) return;
    // On a middling line the first picture stands in until the loop is here.
    const small = net?.effectiveType === '3g' || window.matchMedia('(max-width: 767px)').matches;
    setSrc(`/work/boreal/loop-${small ? 540 : 720}.mp4`);
  }, [close, reducedMotion]);

  useGsap(
    () => {
      const el = root.current;
      const trackEl = track.current;
      if (!el || !trackEl) return;

      /** Film box, and the lamp inside it, in px. `object-fit: cover`, by hand. */
      const geo = { w: 0, h: 0, y: 0, x0: 0, x1: 0 };
      const measure = () => {
        const b = box.current;
        if (!b) return;
        geo.w = b.clientWidth;
        geo.h = b.clientHeight;
        const k = Math.max(geo.w / 16, geo.h / 9);
        const left = (geo.w - 16 * k) / 2;
        geo.x0 = left + LAMP.x0 * 16 * k;
        geo.x1 = left + LAMP.x1 * 16 * k;
        geo.y = (geo.h - 9 * k) / 2 + LAMP.y * 9 * k;
      };

      const draw = (e: number, words: number) => {
        open.current = e;
        const shut = 1 - e;
        if (picture.current) {
          picture.current.style.clipPath = `inset(${(geo.y * shut).toFixed(1)}px 0 ${((geo.h - geo.y) * shut).toFixed(1)}px 0)`;
        }
        // The line: the full width of the frame, then only the lamp, then the
        // lamp in the picture takes over from it.
        if (lamp.current) {
          const k = smooth(e / 0.3);
          const s = lamp.current.style;
          s.top = `${geo.y.toFixed(1)}px`;
          s.left = `${(geo.x0 * k).toFixed(1)}px`;
          s.right = `${((geo.w - geo.x1) * k).toFixed(1)}px`;
          s.opacity = (1 - smooth((e - 0.3) / 0.16)).toFixed(3);
        }
        const gone = (1 - smooth((e - 0.45) / 0.45)).toFixed(3);
        if (upper.current) {
          upper.current.style.top = `${geo.y.toFixed(1)}px`;
          upper.current.style.transform = `translate3d(-50%, calc(-50% - ${(geo.y * e).toFixed(1)}px), 0)`;
          upper.current.style.opacity = gone;
        }
        if (lower.current) {
          lower.current.style.top = `${geo.y.toFixed(1)}px`;
          lower.current.style.transform = `translate3d(-50%, calc(-50% + ${((geo.h - geo.y) * e).toFixed(1)}px), 0)`;
          lower.current.style.opacity = gone;
        }
        if (copy.current) {
          const s = copy.current.style;
          s.opacity = words.toFixed(3);
          s.transform = words >= 1 ? '' : `translate3d(0, ${((1 - words) * 34).toFixed(1)}px, 0)`;
          // Not `visibility`: the chapter has to stay there for a keyboard and for
          // a screen reader while the film is still shut.
          s.pointerEvents = words <= 0 ? 'none' : '';
        }
      };

      const update = () => {
        if (reducedMotion) {
          draw(1, 1);
          return;
        }
        // Viewports scrolled since the frame took hold.
        const d = -trackEl.getBoundingClientRect().top / window.innerHeight;
        draw(smooth(d / 0.7), smooth((d - 0.5) / 0.32));
      };

      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: update,
        onRefresh: () => {
          measure();
          update();
        },
        onToggle: (self) => {
          near.current = self.isActive;
          if (!self.isActive) reportSurface('boreal', null);
        },
      });
      measure();
      update();

      return () => reportSurface('boreal', null);
    },
    [reducedMotion],
    root,
  );

  useTicker((delta) => {
    if (!near.current) return;

    const t = track.current?.getBoundingClientRect();
    if (t) reportSurface('boreal', [{ top: t.top, bottom: t.bottom }]);

    const v = video.current;
    if (!v || !src) return;

    // Held on the picture the line belongs to until the line has become the lamp.
    const run = open.current > 0.4 && !paused && t !== undefined && t.bottom > 0;
    if (open.current < 0.05 && v.readyState > 0 && Math.abs(v.currentTime - LAMP.t) > 0.05 && !v.seeking) {
      v.currentTime = LAMP.t;
    }
    if (run && v.paused) void v.play().catch(() => {});
    else if (!run && !v.paused) v.pause();

    const i = MOMENTS.findIndex((m) => v.currentTime >= m.at && v.currentTime < m.at + CUT);
    if (i < 0) return;
    if (i !== moment) setMoment(i);
    const now = MOMENTS[i].film + v.currentTime - MOMENTS[i].at;
    // The mark glides to the next moment while the picture cuts to it.
    playhead.current += (now - playhead.current) * (1 - Math.exp(-9 * delta));
    if (head.current) head.current.style.left = `${((playhead.current / FILM) * 100).toFixed(2)}%`;
    if (time.current) {
      const text = clock(now);
      if (time.current.textContent !== text) time.current.textContent = text;
    }
  });

  const pick = (i: number) => {
    const m = MOMENTS[i];
    setMoment(i);
    if (video.current && src) {
      video.current.currentTime = m.at + 0.01;
      return;
    }
    playhead.current = m.film;
    if (head.current) head.current.style.left = `${(m.film / FILM) * 100}%`;
    if (time.current) time.current.textContent = clock(m.film);
  };

  const link = primaryLink(project)!;

  return (
    <section
      ref={root}
      id="boreal"
      aria-label="BORÉAL"
      className={`boreal relative z-[1] ${reducedMotion ? 'is-still' : ''}`}
    >
      {/* The lights go down. */}
      <div aria-hidden="true" className="boreal-dusk" />

      <div ref={track} className="boreal-track">
        {/* "Work" in the menu lands here: open, with the copy up. */}
        <span id="work" aria-hidden="true" className="boreal-land" />

        <div className="boreal-frame">
          <div ref={box} className="boreal-box">
            <div ref={picture} className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/work/boreal/tail.webp"
                srcSet="/work/boreal/tail-960.webp 960w, /work/boreal/tail.webp 1600w"
                sizes="100vw"
                alt="A blue hypercar from behind on a mountain road at night, its red tail lamp lit, northern lights above the snow"
                loading="lazy"
                decoding="async"
                width={1600}
                height={900}
              />
              {/* Stills for a slow line and for reduced motion, one at a time. */}
              {!src && close && moment !== FIRST && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={MOMENTS[moment].id}
                  src={`/work/boreal/${MOMENTS[moment].id}.webp`}
                  alt={MOMENTS[moment].line}
                  width={1280}
                  height={720}
                />
              )}
              {src && (
                <video
                  ref={video}
                  src={src}
                  muted
                  loop
                  playsInline
                  preload="auto"
                  aria-hidden="true"
                  tabIndex={-1}
                  onLoadedData={(e) => {
                    if (open.current < 0.4) e.currentTarget.currentTime = LAMP.t;
                    setRolling(true);
                  }}
                  style={{ opacity: rolling ? 1 : 0 }}
                />
              )}
              <div aria-hidden="true" className="boreal-shade" />
            </div>

            <span ref={lamp} aria-hidden="true" className="boreal-lamp" />
            <span ref={upper} aria-hidden="true" className="boreal-word" data-half="upper">
              BORÉAL
            </span>
            <span ref={lower} aria-hidden="true" className="boreal-word" data-half="lower">
              BORÉAL
            </span>
          </div>

          <div
            ref={copy}
            className="boreal-copy"
            style={{ opacity: 0, pointerEvents: 'none' }}
            // Tabbed into before the film is open: go to where it is.
            onFocus={() => {
              if (reducedMotion || open.current > 0.8) return;
              // After the browser's own scroll to the focused link.
              requestAnimationFrame(() => document.getElementById('work')?.scrollIntoView());
            }}
          >
            <div className="grid12 boreal-rail">
              <div className="col-span-12 flex items-baseline justify-between gap-4">
                <SectionTag name="WORK" />
                <span className="t-mono text-[var(--color-fg-dim)]">
                  01 / {String(projects.length).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="grid12 items-end gap-y-5">
              <div className="col-span-12 flex flex-col gap-[clamp(0.6rem,1.6vh,1rem)] md:col-span-7 lg:col-span-6">
                <span className="t-label">{project.context}</span>
                <h2 className="boreal-title">{project.title}</h2>
                <p className="t-body max-w-[50ch]">{project.summary}</p>
                <span className="t-label hidden max-w-[52ch] leading-[1.7] sm:block">
                  {project.stack?.join('\u00a0· ')}
                </span>
              </div>
              <div className="col-span-12 flex flex-col items-start gap-3 md:col-span-5 md:items-end lg:col-span-4 lg:col-start-9">
                <span className="t-mono text-[var(--color-accent)]">
                  {check ? stateLine(check) : 'LIVE'}
                </span>
                <a ref={cta} href={link.href} target="_blank" rel="noopener noreferrer" className="boreal-go">
                  Watch the film
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            {/* The film to scale. */}
            <div className="boreal-ruler">
              <div className="flex items-baseline justify-between gap-6">
                <span className="t-mono flex min-w-0 items-baseline gap-3">
                  <span ref={time} className="tabular-nums text-[var(--color-accent)]">
                    {clock(MOMENTS[FIRST].film)}
                  </span>
                  <span className="truncate">{MOMENTS[moment].line}</span>
                </span>
                {src ? (
                  <button
                    type="button"
                    className="t-label nameplate-do shrink-0"
                    onClick={() => setPaused((p) => !p)}
                  >
                    {paused ? 'PLAY' : 'PAUSE'}
                  </button>
                ) : (
                  <span className="t-label shrink-0">{clock(FILM)}</span>
                )}
              </div>
              <div className="boreal-scale">
                <span ref={head} aria-hidden="true" style={{ left: `${(MOMENTS[FIRST].film / FILM) * 100}%` }} />
                {MOMENTS.map((m, i) => (
                  <button
                    key={m.id}
                    type="button"
                    data-on={i === moment ? '1' : undefined}
                    aria-label={`${clock(m.film)}: ${m.line}`}
                    onClick={() => pick(i)}
                    style={{ left: `${(m.film / FILM) * 100}%` }}
                  >
                    <span>{clock(m.film)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
