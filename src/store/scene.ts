'use client';

import { create } from 'zustand';
import { LAB, type ShotName } from '@/config/animation';

/** The four states of the mark. Everything else is interpolation between them. */
export type MarkState = 'assembled' | 'exploded' | 'wireframe' | 'dissolved';

interface SceneStore {
  /** Real asset progress, 0..1. Driven by drei's useProgress. */
  progress: number;
  ready: boolean;
  /** Preloader has finished its exit; the site is interactive. */
  entered: boolean;

  /** Which shot the camera should rest at when not scrubbed. */
  shot: ShotName;
  /** Set by the Deconstruction scrub; -1 means "not scrubbing". */
  scrub: number;

  markState: MarkState;
  menuOpen: boolean;
  /**
   * True while the sheet transition (components/SheetTransition) covers the
   * page. Entrances gate on it, so a page's headline rises as the blades open
   * rather than behind them, where nobody would see it.
   */
  veiled: boolean;
  /**
   * The light sheet (sections/Capabilities) covers the whole frame. Nothing of
   * the scene can be seen, so it stops rendering until it can (CoverPause).
   */
  covered: boolean;

  /** Normalised pointer, -1..1, origin centre. */
  pointer: [number, number];
  /** Pointer in 0..1 UV space, for shaders. */
  pointerUv: [number, number];
  hovering: boolean;

  activeSection: string;
  scrollProgress: number;
  /**
   * The Work chapter is approaching. Gates loading of the project screenshot
   * so a below-the-fold texture never sits in the critical path.
   */
  workNear: boolean;
  /** Index of the project currently framed by the camera. */
  workIndex: number;
  /**
   * Which interior structure the camera is looking at, or null on the home
   * page. Routing sets this; the scene flies to it. Nothing unmounts.
   */
  structure: 'lattice' | 'stack' | 'helix' | 'archive' | null;
  /** The footer plate is in view and should be interactive. */
  footerNear: boolean;

  reducedMotion: boolean;
  isMobile: boolean;
  /** Scene is paused when the tab is hidden — no reason to burn a GPU. */
  visible: boolean;

  /**
   * How many points the Lab field is actually running, resolved from the tier
   * ladder at boot. The section header prints this, so it must be the live
   * number rather than a constant — it read "46K POINTS · GPU" while the GPU
   * path was running 350,464, which is the kind of caption that quietly makes
   * every other claim on the page suspect. Written once at mount.
   */
  labCount: number;

  /** What the Lab field spells: the visitor's name, or LAB.text. */
  labText: string;
  /** The name this visit was opened for (`/?for=Acme`), or ''. */
  greeting: string;

  /**
   * Index into `data/stack.ts` of the constellation node under the pointer, or
   * -1 for none. Written by the scene when the pick CHANGES, never per frame —
   * the DOM readout is the only consumer and it re-renders on every write.
   */
  constellationFocus: number;

  setProgress: (p: number) => void;
  setReady: (v: boolean) => void;
  setEntered: (v: boolean) => void;
  setShot: (s: ShotName) => void;
  setScrub: (v: number) => void;
  setMarkState: (s: MarkState) => void;
  toggleMenu: (v?: boolean) => void;
  setVeiled: (v: boolean) => void;
  setCovered: (v: boolean) => void;
  setPointer: (x: number, y: number, u: number, v: number) => void;
  setHovering: (v: boolean) => void;
  setSection: (s: string) => void;
  setScrollProgress: (v: number) => void;
  setWorkNear: (v: boolean) => void;
  setWorkIndex: (v: number) => void;
  setStructure: (v: 'lattice' | 'stack' | 'helix' | 'archive' | null) => void;
  setFooterNear: (v: boolean) => void;
  setLabCount: (n: number) => void;
  setLabText: (t: string) => void;
  setGreeting: (t: string) => void;
  setConstellationFocus: (v: number) => void;
  setEnv: (v: { reducedMotion?: boolean; isMobile?: boolean; visible?: boolean }) => void;
}

export const useScene = create<SceneStore>((set) => ({
  progress: 0,
  ready: false,
  entered: false,

  shot: 'hero',
  scrub: -1,

  markState: 'assembled',
  menuOpen: false,
  veiled: false,
  covered: false,

  pointer: [0, 0],
  pointerUv: [0.5, 0.5],
  hovering: false,

  activeSection: 'INDEX',
  scrollProgress: 0,
  workNear: false,
  workIndex: 0,
  structure: null,
  footerNear: false,

  reducedMotion: false,
  isMobile: false,
  visible: true,
  labCount: 0,
  labText: LAB.text,
  greeting: '',
  constellationFocus: -1,

  setProgress: (progress) => set({ progress }),
  setReady: (ready) => set({ ready }),
  setEntered: (entered) => set({ entered }),
  setShot: (shot) => set({ shot }),
  setScrub: (scrub) => set({ scrub }),
  setMarkState: (markState) => set({ markState }),
  toggleMenu: (v) => set((s) => ({ menuOpen: v ?? !s.menuOpen })),
  setVeiled: (veiled) => set({ veiled }),
  setCovered: (covered) => set({ covered }),
  setPointer: (x, y, u, v) => set({ pointer: [x, y], pointerUv: [u, v] }),
  setHovering: (hovering) => set({ hovering }),
  setSection: (activeSection) => set({ activeSection }),
  setScrollProgress: (scrollProgress) => set({ scrollProgress }),
  setWorkNear: (workNear) => set({ workNear }),
  setWorkIndex: (workIndex) => set({ workIndex }),
  setStructure: (structure) => set({ structure }),
  setFooterNear: (footerNear) => set({ footerNear }),
  setLabCount: (labCount) => set({ labCount }),
  setLabText: (labText) => set({ labText: labText || LAB.text }),
  setGreeting: (greeting) => set({ greeting }),
  setConstellationFocus: (constellationFocus) => set({ constellationFocus }),
  setEnv: (v) => set(v),
}));

/**
 * Non-reactive reads for the render loop. Subscribing a component that runs at
 * 60fps to the store would re-render React 60 times a second; useFrame reads
 * this instead.
 */
export const sceneState = () => useScene.getState();
