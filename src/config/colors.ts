/**
 * THE SITE'S COLOURS, for everything that is not CSS: the 3D scenes, the
 * shaders, the SVG mark and the brand script.
 *
 * The page itself reads the same values from the `@theme` block at the top of
 * app/globals.css. To change the accent, change `ACCENT` and `ACCENT_DEEP`
 * here and `--color-accent` and `--color-accent-deep` there, then run
 * `npm run brand` — it redraws the icons from these values and stops if the
 * two files disagree.
 *
 * Green and blue are EQUAL in the red on purpose. Bloom and overexposure push
 * a colour's lower channels up; while those two match, a red can only get
 * lighter, it can never drift toward orange or pink-violet.
 */

/** True red. 5.2:1 on the page's black. */
export const ACCENT = '#ff1a1a';

/** The same red for small type and thin lines on white. 5.1:1 on the paper. */
export const ACCENT_DEEP = '#d4000f';

export const WHITE = '#ffffff';
export const GREY = '#8a8a8a';
export const BLACK = '#08080a';
