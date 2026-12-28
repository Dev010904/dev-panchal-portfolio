'use client';

import { useEffect } from 'react';

import { About } from '@/components/sections/About';
import { Boreal } from '@/components/sections/Boreal';
import { Capabilities } from '@/components/sections/Capabilities';
import { Constellation } from '@/components/sections/Constellation';
import { Contact } from '@/components/sections/Contact';
import { Deconstruction } from '@/components/sections/Deconstruction';
import { Hero } from '@/components/sections/Hero';
import { Lab } from '@/components/sections/Lab';
import { Manifesto } from '@/components/sections/Manifesto';
import { Marquee } from '@/components/sections/Marquee';
import { PhysioSathi } from '@/components/sections/PhysioSathi';
import { Work } from '@/components/sections/Work';
import { useScrollProgress } from '@/components/useSectionShot';
import { nameFromAddress } from '@/lib/nameplate';
import { useScene } from '@/store/scene';

/**
 * The spine. Every section composites over the same persistent canvas; the
 * order below is also the order the camera travels through the scene.
 */
export default function Page() {
  useScrollProgress();

  // /?for=Acme: the hero greets them and the Lab is already spelling it.
  useEffect(() => {
    const name = nameFromAddress();
    if (!name) return;
    const s = useScene.getState();
    s.setGreeting(name);
    s.setLabText(name);
  }, []);

  return (
    <>
      <Hero />
      <Deconstruction />
      <Marquee />
      {/* The two that are not cards. The film first, at full frame, then the app
          sliding over it in daylight; the arc carries on the count from three. */}
      <Boreal />
      <PhysioSathi />
      <Work />
      {/* The one light chapter: what I build, and the facts behind it, as a
          drawing sheet. Straight after the work on purpose — the evidence
          first, then what it is evidence of — and it carries the rank, the one
          claim on the page that is externally verifiable. */}
      <Capabilities />
      <Lab />
      {/* Between the Lab and About on purpose, and it is the same hand-off the
          old visitor-trace section was placed here to make — just pointed
          somewhere more useful. The Lab is the one section the visitor is
          invited to push around; this is the one that answers "what is all of
          that built out of", which is the question a reader has by the time
          they have watched 46,000 points obey a cursor. It is also the only
          region of the room that is not output, which is why the camera
          travels UP to reach it. */}
      <Constellation />
      <About />
      {/* Sits between About and Contact on purpose: the reader has just been
          told what I do, and this says how it actually gets made — which is
          the argument that has to land before a contact form is worth reading.
          Home page only; the interior pages are documentation, not opinion. */}
      <Manifesto />
      <Contact />
    </>
  );
}
