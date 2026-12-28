import { useScene } from '@/store/scene';

/**
 * WHAT IS LYING OVER THE ROOM.
 *
 * Three chapters on the home page are opaque: the film, the app and the drawing
 * sheet. Each reports where its opaque parts are this frame, in viewport pixels,
 * and two answers come out of the sum of them:
 *
 *   - is the top bar over something light? (it changes ink)
 *   - is the 3D room covered completely?  (it stops drawing)
 *
 * It has to be the sum. Two of these chapters touch, so for a whole viewport of
 * scrolling neither of them covers the frame alone and both together do, and one
 * component writing "no" while its neighbour writes "yes" would switch the render
 * loop on and off sixty times a second.
 */
export interface Zone {
  top: number;
  bottom: number;
  /** The colour behind the top bar, for a light zone. Dark zones leave it out. */
  paper?: string;
}

const zones = new Map<string, Zone[]>();
let lastPaper: string | undefined;
let lastCovered = false;

/** Where the middle of the top bar is. */
const BAR = 36;

/** `null` when the chapter is nowhere near the screen. */
export function reportSurface(id: string, list: Zone[] | null) {
  if (list) zones.set(id, list);
  else if (!zones.delete(id)) return;

  const all = [...zones.values()].flat().sort((a, b) => a.top - b.top);

  let paper: string | undefined;
  let reach = 0;
  for (const z of all) {
    if (z.bottom <= z.top) continue;
    if (z.top <= BAR && z.bottom >= BAR) paper = z.paper;
    // Half a pixel of tolerance: neighbours meet on fractions.
    if (z.top <= reach + 0.5) reach = Math.max(reach, z.bottom);
  }
  const covered = all.length > 0 && reach >= window.innerHeight - 0.5;

  if (paper !== lastPaper) {
    lastPaper = paper;
    const root = document.documentElement;
    root.classList.toggle('on-light', paper !== undefined);
    if (paper) root.style.setProperty('--bar-paper', paper);
  }
  if (covered !== lastCovered) {
    lastCovered = covered;
    useScene.getState().setCovered(covered);
  }
}
