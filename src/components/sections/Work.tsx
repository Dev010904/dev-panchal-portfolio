'use client';

import { useEffect, useRef } from 'react';

import { SCROLL, WORK } from '@/config/animation';
import { cards, primaryLink, projects } from '@/data/projects';
import { gsap, ScrollTrigger, useGsap } from '@/lib/gsap';
import { ArrowLink } from '@/components/ui/ArrowLink';
import { CornerMarks, RAIL_TOP, SectionTag, useRailFade } from '@/components/ui/primitives';
import { useCameraTravel } from '@/components/useCameraTravel';
import { stateLine, useLive } from '@/lib/live';
import { useTicker } from '@/lib/useTicker';
import { workHandle } from '@/scenes/handles';
import { useScene } from '@/store/scene';

/**
 * WORK.
 *
 * The panels live in the persistent scene — see scenes/WorkScene. This is the
 * frame around them: a pinned viewport whose scroll drives the ribbon, and the
 * copy for whichever card is currently at the apex.
 *
 * The section is pinned rather than scrolled past because the arc has to be
 * held still in the frame while it rotates. A ribbon that translates up the
 * page at the same time as it rotates reads as two unrelated motions, and the
 * apex — the whole organising idea — never stays in one place long enough to
 * be a place.
 *
 * `scrub: SCROLL.scrub` and never `true`: with Lenis already easing the scroll,
 * a hard-locked scrub is double-eased and feels rubbery. The scene damps the
 * value a second time, which is what carries the ribbon a beat past the last
 * wheel event instead of stopping dead on it.
 */
export function Work() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  useRailFade(rail);

  const setWorkNear = useScene((s) => s.setWorkNear);
  const reducedMotion = useScene((s) => s.reducedMotion);

  const index = useScene((s) => s.workIndex);
  const project = cards[Math.min(index, cards.length - 1)];
  // What the project's own server answered a moment ago; see lib/live.
  const near = useScene((s) => s.workNear);
  const check = useLive(near)?.checks.find((c) => c.id === project.id);

  // The camera comes down from the mark to the work as this section rises
  // into view, and arrives exactly as the pin takes hold — see TRAVEL.
  useCameraTravel(root, 'toWork', 'top top');

  // Start loading the screenshots a full viewport before they are needed.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWorkNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [setWorkNear]);

  // Or sooner, while the visitor is still reading the hero: building this
  // section costs a few frames, and there they are frames in which nothing is
  // moving under the hand. Not on a connection that asked to be spared.
  const entered = useScene((s) => s.entered);
  useEffect(() => {
    if (!entered) return;
    const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (net?.saveData) return;
    const id = window.setTimeout(() => setWorkNear(true), 2400);
    return () => window.clearTimeout(id);
  }, [entered, setWorkNear]);

  useGsap(
    () => {
      const el = root.current;
      const pinEl = pin.current;
      if (!el || !pinEl) return;

      const enter = () => {
        const s = useScene.getState();
        if (s.shot !== 'work') s.setShot('work');
        if (s.activeSection !== 'WORK') s.setSection('WORK');
      };

      // Reduced motion: the same pin, but the arc is cut from one project to
      // the next and never moves between them. It used to park at the first and
      // stay there, which left seven of the eight to people using a screen
      // reader: anyone with animation switched off in Windows saw one project.
      if (reducedMotion) {
        const rest = (i: number) => {
          const { span } = WORK.arc.sweep;
          const { overscan } = WORK.arc;
          const along = (i + overscan) / (cards.length - 1 + overscan * 2);
          return span + along * (1 - span * 2);
        };
        workHandle.progress = rest(0);
        ScrollTrigger.create({ trigger: el, start: 'top 60%', onEnter: enter, onEnterBack: enter });
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: `+=${cards.length * WORK.scrollPerProject * 80}%`,
          pin: pinEl,
          pinSpacing: true,
          onUpdate: (self) => {
            const i = Math.min(cards.length - 1, Math.floor(self.progress * cards.length));
            workHandle.progress = rest(i);
          },
          onEnterBack: enter,
        });
        return;
      }

      const st = ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: `+=${cards.length * WORK.scrollPerProject * 100}%`,
        pin: pinEl,
        pinSpacing: true,
        scrub: SCROLL.scrub,
        anticipatePin: 1,
        onUpdate: (self) => {
          workHandle.progress = self.progress;
        },
        onEnter: enter,
        onEnterBack: enter,
        /**
         * On the way UP, only the label changes here. The camera is the travel
         * band's: it climbs back to the mark as the section scrolls down out of
         * view, and hands `hero` back at its own start. Setting `hero` here, on
         * the pin's first pixel, flew the camera back to the mark while the
         * section was still filling the screen.
         */
        onLeaveBack: () => {
          useScene.getState().setSection('PHYSIOSATHI');
        },
      });

      return () => st.kill();
    },
    [reducedMotion],
    root,
  );

  // The apex card's copy. Crossfaded on change rather than swapped: a hard cut
  // on type this large is the kind of jump that makes a scroll feel like it is
  // stepping through slides.
  const meta = useRef<HTMLDivElement>(null);

  /**
   * ...and absent until there is a card for it to describe.
   *
   * The pinned panel is on screen for a whole viewport before the pin takes
   * hold, and the copy used to ride in with it: KAAM KARO's title, summary and
   * links sat over the MARK, then over a black frame while the camera flew,
   * and only then did any work appear. Now it follows `workHandle.copy`, which
   * the scene derives from the ribbon itself — in with the first card at the
   * apex, out with the last. Written straight to the style, only on change.
   */
  const copyShown = useRef(-1);
  useTicker(() => {
    const el = meta.current;
    if (!el) return;
    const v = Math.round(workHandle.copy * 1000) / 1000;
    if (v === copyShown.current) return;
    copyShown.current = v;
    el.style.opacity = String(v);
    el.style.transform = v >= 1 ? '' : `translate3d(0, ${((1 - v) * 26).toFixed(1)}px, 0)`;
    el.style.visibility = v <= 0 ? 'hidden' : '';
  });
  useGsap(
    () => {
      const el = meta.current;
      if (!el || reducedMotion) return;
      gsap.fromTo(
        el.querySelectorAll('[data-meta]'),
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.045, ease: 'power3.out', overwrite: true },
      );
    },
    [index, reducedMotion],
    meta,
  );

  return (
    <section ref={root} id="projects" aria-label="More work">
      <div ref={pin} className="relative h-[100svh] w-full overflow-hidden">
        <CornerMarks />

        {/* Header rail. The pin already holds it in place, so it needs no
            sticky — only the same clearance token and the same fade as every
            other rail, for the moment the pin releases and it travels up. */}
        <div
          ref={rail}
          className={`grid12 absolute inset-x-0 ${RAIL_TOP} z-20`}
        >
          <div className="col-span-12 flex flex-wrap items-baseline justify-between gap-4">
            <SectionTag name="WORK" />
            <span className="t-mono text-[var(--color-fg-dim)]">
              {String(projects.length - cards.length + index + 1).padStart(2, '0')} /{' '}
              {String(projects.length).padStart(2, '0')}
            </span>
          </div>
          <div className="col-span-12 mt-4 h-px bg-[var(--color-rule)]" />
        </div>

        {/* The focused card's copy. Sits low-left; the ribbon is framed to the
            right of it — see SHOTS.work. */}
        <div
          ref={meta}
          className="grid12 pointer-events-none absolute inset-x-0 bottom-[clamp(2rem,7vh,4.5rem)] z-20 items-end"
          // Hidden until the scene says a card is at the apex; see above.
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <div className="pointer-events-auto col-span-12 flex flex-col gap-4 md:col-span-6 lg:col-span-5">
            {project.context && (
              <span data-meta className="t-label block leading-[1.6]">
                {project.context}
              </span>
            )}

            <h2 data-meta className="t-h2">
              {project.title}
            </h2>

            <p data-meta className="t-body max-w-[42ch]">
              {project.summary}
            </p>

            <div data-meta className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span className="t-mono text-[var(--color-accent)]">
                {check ? stateLine(check) : project.status.replace('-', ' ').toUpperCase()}
              </span>
              {project.role && (
                <span className="t-mono text-[var(--color-fg-dim)]">{project.role}</span>
              )}
              {project.year && (
                <span className="t-mono text-[var(--color-fg-dim)]">{project.year}</span>
              )}
            </div>

            {project.stack && (
              <span data-meta className="t-label block max-w-[46ch] leading-[1.7]">
                {project.stack.join('\u00a0· ')}
              </span>
            )}

            {/* Every destination, not just the primary. A project with a live
                app, a repository and a write-up has three peers. */}
            <div data-meta className="mt-1 flex flex-col gap-1">
              {project.links.length ? (
                project.links.map((l) => (
                  <ArrowLink
                    key={l.href}
                    label={l.label}
                    href={l.href}
                    external
                    tone={l.href === primaryLink(project)?.href ? 'accent' : 'default'}
                  />
                ))
              ) : (
                <span className="t-label leading-[1.6]">PRIVATE · THE CLIENT&apos;S OWN DATA, BEHIND A LOGIN</span>
              )}
            </div>
          </div>

          <div className="col-span-12 mt-6 flex items-end justify-between md:col-span-4 md:col-start-9 md:mt-0">
            <span className="t-label">SCROLL TO ROTATE</span>
            {/* The stack line above says the same on a phone, where there is
                no room to say it twice. */}
            <span className="t-mono hidden text-[var(--color-fg-dim)] md:inline">
              {project.tags.join(' · ')}
            </span>
          </div>
        </div>

        {/*
          KEYBOARD.

          The panels are raycast meshes in the canvas, which is `aria-hidden`
          and has nothing focusable in it. These are the same four destinations
          as real anchors: reachable by tab, announced properly, and off-screen
          rather than `display: none` so focus can actually land on them.
        */}
        <ul className="sr-only">
          {cards.map((p) => {
            const link = primaryLink(p);
            return (
              <li key={p.id}>
                {link ? (
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    {p.title} — {p.summary}
                  </a>
                ) : (
                  `${p.title} — ${p.summary} (private client software)`
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Closing rail, after the pin releases. */}
      <div className="grid12 gap-y-6 py-[clamp(4rem,12vh,9rem)]">
        <div className="col-span-12 h-px bg-[var(--color-rule)]" />
        <div className="col-span-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <p className="t-body max-w-[38ch]">
            More in progress. Open to full-time roles and freelance work.
          </p>
          {/* Plain ArrowLink, same as PageShell's "BACK TO INDEX" — wrapping it
              in a next/link would nest an anchor inside an anchor. */}
          <ArrowLink label="CREDENTIALS" href="/credentials" tone="accent" />
        </div>
      </div>
    </section>
  );
}
