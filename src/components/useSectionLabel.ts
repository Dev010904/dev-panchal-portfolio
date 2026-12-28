'use client';

import { ScrollTrigger, useGsap } from '@/lib/gsap';
import { useScene } from '@/store/scene';

/**
 * Names a section in the side readout without asking the camera for anything.
 * For the chapters that lie over the room: the room is not drawn behind them, so
 * a shot change there would be a flight nobody sees, still easing when they end.
 */
export function useSectionLabel(
  ref: React.RefObject<HTMLElement | null>,
  label: string,
  start: string,
  end: string,
  /** What the label goes back to when the section is left upwards. */
  before?: string,
) {
  useGsap(
    () => {
      if (!ref.current) return;
      const set = (name: string) => {
        const s = useScene.getState();
        if (s.activeSection !== name) s.setSection(name);
      };
      ScrollTrigger.create({
        trigger: ref.current,
        start,
        end,
        onEnter: () => set(label),
        onEnterBack: () => set(label),
        onLeaveBack: () => before && set(before),
      });
    },
    [label, start, end, before],
    ref,
  );
}
