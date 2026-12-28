'use client';

import { primaryLink, projects } from '@/data/projects';
import { ago, stateLine, useLive, useNow } from '@/lib/live';

/**
 * THE LIVE BOARD — first row of the sheet.
 *
 * Every portfolio says its projects are live. This one calls them while you
 * read, and prints what came back. Set as a schedule, because that is what the
 * rest of the sheet is made of; the bar is the measured time, on one scale for
 * all of them, so a slow one looks slow.
 *
 * `data-cap-row` and `data-cap-fade` put it on the sheet's own entrance (see
 * sections/Capabilities), so it needs no motion of its own.
 */
export function LiveBoard() {
  const report = useLive();
  const now = useNow();

  const rows = projects.flatMap((p) => {
    const link = primaryLink(p);
    return p.status === 'live' && p.id !== 'portfolio' && link
      ? [{ id: p.id, title: p.title, href: link.href, check: report?.checks.find((c) => c.id === p.id) }]
      : [];
  });
  const up = rows.filter((r) => r.check?.state === 'up').length;
  const slowest = Math.max(1, ...rows.map((r) => r.check?.ms ?? 0));

  return (
    <div
      id="live"
      data-cap-row
      className="col-span-12 grid grid-cols-12 gap-x-[clamp(0.75rem,1.6vw,1.75rem)] gap-y-10 border-t border-[var(--color-rule)] pt-[clamp(1.5rem,4vh,2.5rem)]"
    >
      <div className="col-span-12 flex flex-col items-start gap-5 md:col-span-5">
        <span data-cap-fade className="t-label flex items-center gap-4">
          <span className="flex items-center gap-2.5">
            <span className="live-dot" data-state={up ? 'up' : 'wait'} aria-hidden="true" />
            LIVE
          </span>
          <span className="h-px w-8 bg-[var(--color-rule)]" />
          <span className="tabular-nums">
            {report && now ? `CHECKED ${ago(report.at, now)}` : 'CALLING THEM NOW'}
          </span>
        </span>
        <h3
          data-cap-fade
          className="text-[clamp(2.2rem,4.4vw,4.2rem)] font-[600] leading-[0.98] tracking-[-0.035em]"
        >
          Running right now
        </h3>
        <p
          data-cap-fade
          className="max-w-[44ch] text-[clamp(1rem,1.15vw,1.15rem)] leading-[1.55] text-[var(--color-fg-dim)]"
        >
          Not screenshots. While you read, this page calls every public product I have shipped and
          times the answer. Open any of them.
        </p>
      </div>

      <div className="col-span-12 md:col-span-7">
        <ul className="live-board" aria-label="Products running now">
          {rows.map((r) => (
            <li key={r.id} data-cap-fade>
              <a href={r.href} target="_blank" rel="noopener noreferrer" className="live-row group">
                <span className="live-dot" data-state={r.check?.state ?? 'wait'} aria-hidden="true" />
                <span className="live-name">{r.title}</span>
                <span className="live-bar" aria-hidden="true">
                  <span
                    style={{ transform: `scaleX(${((r.check?.ms ?? 0) / slowest).toFixed(3)})` }}
                  />
                </span>
                <span className="t-mono live-state">{r.check ? stateLine(r.check) : '· · ·'}</span>
                <span aria-hidden="true" className="t-mono live-go">
                  ↗
                </span>
              </a>
            </li>
          ))}
        </ul>
        <div data-cap-fade className="mt-5 flex flex-wrap justify-between gap-x-8 gap-y-2">
          <span className="t-label">
            {report?.push && now
              ? `LAST PUBLIC PUSH · ${report.push.repo} · ${ago(report.push.at, now)}`
              : ''}
          </span>
          <span className="t-label">
            {report && report.from !== 'local' ? `CALLED FROM VERCEL · ${report.from}` : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
