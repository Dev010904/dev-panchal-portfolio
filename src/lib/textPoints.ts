/**
 * Text -> point cloud, by rasterising to an offscreen canvas and sampling the
 * lit pixels.
 *
 * The alternative is loading a font as geometry (troika / TextGeometry) and
 * sampling its triangles. That pulls a font parser and a typeface file into
 * the bundle to produce, in the end, a list of xy positions. This does the
 * same job with the 2D canvas that is already there, weighs nothing, and
 * automatically inherits whatever font the page has loaded.
 *
 * THE POINTS COME OUT ORDERED LEFT TO RIGHT. The lit pixels are listed column
 * by column, a uniform random draw is taken from that list, and the draw is
 * sorted. Point number n therefore sits at about the same fraction of the way
 * along ANY string, which is what lets the Lab turn one name into another:
 * every point has a short way to go, and the letters flow into each other
 * instead of the whole cloud crossing over itself.
 */

export interface TextPointsOptions {
  /** Raster size for one line. A second line adds the same height again. */
  width?: number;
  height?: number;
  /** Break at a space, onto two lines, if there is one. For tall screens. */
  wrap?: boolean;
  /** Moves the whole text up, world units. */
  lift?: number;
  /** World units across the full canvas width. */
  scale?: number;
  fontFamily?: string;
  fontWeight?: number | string;
  letterSpacing?: number;
}

export function textToPoints(
  text: string,
  count: number,
  opts: TextPointsOptions = {},
): Float32Array {
  const {
    width = 1100,
    height: lineHeight = 400,
    wrap = false,
    lift = 0,
    scale = 4.2,
    fontFamily = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif",
    fontWeight = 700,
    letterSpacing = -0.02,
  } = opts;

  const out = new Float32Array(count * 3);
  const lines = wrap ? twoLines(text) : [text];
  const height = lineHeight * lines.length;

  // SSR / no-canvas fallback: a flat slab, so the Lab still renders something
  // coherent rather than collapsing every point onto the origin.
  const slab = () => {
    for (let i = 0; i < count; i++) {
      out[i * 3] = ((i + Math.random()) / count - 0.5) * scale;
      out[i * 3 + 1] = (Math.random() - 0.5) * scale * 0.16 + lift;
      out[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
    }
    return out;
  };
  if (typeof document === 'undefined') return slab();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return slab();

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Fit the string to the canvas: to its width, and to its height as well.
  // Width alone was enough while the string was always DEV PANCHAL; a visitor
  // can type "HP", and two letters set to the full width are taller than the
  // canvas they are drawn on.
  const probe = 100;
  ctx.font = `${fontWeight} ${probe}px ${fontFamily}`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${letterSpacing}em`;
  }
  let widest = 0;
  let tallest = 0;
  for (const line of lines) {
    const m = ctx.measureText(line);
    widest = Math.max(widest, m.width);
    tallest = Math.max(tallest, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  }
  let size = probe;
  if (widest > 0 && tallest > 0) {
    size = probe * Math.min((width * 0.94) / widest, (lineHeight * 0.5) / tallest);
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  }
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * size * 0.98);
  });

  const data = ctx.getImageData(0, 0, width, height).data;

  // Every lit pixel, column by column.
  const lit = new Uint32Array(width * height);
  let n = 0;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const p = y * width + x;
      if (data[p * 4 + 3] >= 128) lit[n++] = p;
    }
  }
  if (n === 0) return slab();

  const draw = new Uint32Array(count);
  for (let i = 0; i < count; i++) draw[i] = Math.floor(Math.random() * n);
  draw.sort();

  const aspect = height / width;
  const halfW = scale / 2;
  const halfH = (scale * aspect) / 2;

  for (let i = 0; i < count; i++) {
    const p = lit[draw[i]];
    // Jitter within the pixel so the cloud is not visibly gridded at the
    // densities we run at.
    const jx = (p % width) + Math.random();
    const jy = Math.floor(p / width) + Math.random();

    out[i * 3 + 0] = (jx / width) * scale - halfW;
    out[i * 3 + 1] = halfH - (jy / height) * scale * aspect + lift;
    // Slight depth so the field has volume under the rim light rather than
    // reading as a decal floating in space.
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
  }

  return out;
}

/**
 * Split at the space nearest the middle, so the two lines come out even. A name
 * short enough to be read on one line stays there: "L & T" is not two lines.
 */
function twoLines(text: string): string[] {
  if (text.length < 8) return [text];
  const middle = text.length / 2;
  let at = -1;
  for (let i = text.indexOf(' '); i !== -1; i = text.indexOf(' ', i + 1)) {
    if (at === -1 || Math.abs(i - middle) < Math.abs(at - middle)) at = i;
  }
  return at === -1 ? [text] : [text.slice(0, at), text.slice(at + 1)];
}
