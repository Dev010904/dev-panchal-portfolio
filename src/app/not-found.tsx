import type { Metadata } from 'next';

import { ArrowLink } from '@/components/ui/ArrowLink';
import { CornerMarks, SectionTag } from '@/components/ui/primitives';

export const metadata: Metadata = {
  title: 'Not here — Dev Panchal',
  robots: { index: false },
};

/** A wrong address still lands in the room, with the two ways out of it. */
export default function NotFound() {
  return (
    <section
      aria-label="Page not found"
      className="relative flex min-h-[100svh] flex-col justify-between pb-[clamp(1.5rem,5vh,3rem)] pt-[calc(var(--nav-h)+var(--nav-clear))]"
    >
      <CornerMarks />
      <div className="grid12 gap-y-4">
        <div className="col-span-12 flex items-baseline justify-between">
          <SectionTag name="404" />
          <span className="t-mono text-[var(--color-fg-dim)]">PART NOT FOUND</span>
        </div>
        <div className="col-span-12 h-px bg-[var(--color-rule)]" />
      </div>
      <div className="grid12 items-end gap-y-10">
        <h1 className="t-display col-span-12 lg:col-span-8">
          Nothing is
          <br />
          here.
        </h1>
        <div className="col-span-12 flex flex-col items-start gap-5 lg:col-span-4">
          <p className="t-body max-w-[34ch]">
            The address is wrong, or the page has moved. Everything else is where it was.
          </p>
          <ArrowLink label="BACK TO THE START" href="/" tone="accent" />
          <ArrowLink label="CREDENTIALS" href="/credentials" />
        </div>
      </div>
    </section>
  );
}
