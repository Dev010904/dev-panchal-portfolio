precision highp float;

/**
 * THE FIREBALL, ONE BILLOW AT A TIME.
 *
 * A real fireball is not a lit disc. It is a cluster of rolling billows, each
 * white at its heart and cooling outward, the cooled edges turning to soot
 * while the core still burns — so the ball is bright inside and dark-rimmed,
 * and as a whole it goes white → yellow → red → dark smoke in about a
 * second while it lifts.
 *
 * Each pixel works out a TEMPERATURE — the billow's own heat (from the CPU),
 * hotter toward its centre and in its densest folds — and everything else
 * follows from that one number: the colour off a heat ramp, how much
 * light it gives, and how much soot it leaves.
 *
 * Output is premultiplied (blend ONE, ONE_MINUS_SRC_ALPHA): rgb is the light
 * the fire emits plus the soot's own colour, alpha is only how much the soot
 * occludes. So the hot part adds light like a flame does, and the cold part
 * darkens what is behind it like smoke does, in a single draw.
 *
 * Noise is three fetches from a small baked texture (lib/noiseTexture.ts),
 * one of them bending the other two — domain warp is what folds blobs into
 * billows. Per-pixel simplex fbm here would cost ~150 ALU an octave across
 * every overlapping billow; this costs three cached reads.
 */

uniform sampler2D uNoise;
uniform float uTime;  // seconds since the detonation
uniform float uEmit;  // light output
uniform float uSoot;  // smoke opacity once cold
uniform vec3 uAccent; // the one colour, linear

varying vec2 vUv;
varying float vHeat;
varying float vFade;
varying float vSeed;

out vec4 fragColor;

/**
 * Heat → linear radiance, in the colours a real fire has: white heat, a thin
 * clear yellow, then red down to the last glow. Red is the accent and the body
 * of the ball; the step from it to yellow is short, so orange is only what the
 * eye catches in passing and never the colour of the picture.
 *
 * The red steps stay low, because the billows overlap and add up: past the
 * clipping point a red has nowhere to go and the folds would melt into one
 * flat patch.
 */
vec3 heatRamp(float t) {
  vec3 c = vec3(0.0);
  c = mix(c, uAccent * 0.07, smoothstep(0.06, 0.18, t));         // last glow
  c = mix(c, uAccent * 0.32, smoothstep(0.16, 0.38, t));         // dark red
  c = mix(c, uAccent * 1.3, smoothstep(0.36, 0.64, t));          // red
  c = mix(c, vec3(3.0, 1.9, 0.12), smoothstep(0.66, 0.78, t));   // clear yellow
  c = mix(c, vec3(4.2, 4.1, 3.7), smoothstep(0.78, 0.96, t));    // white heat
  return c;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  // The quad's corners can never hold fire; dropping them saves the blend.
  if (r >= 1.0) discard;

  // Domain warp: one coarse fetch bends the coordinates of the next two. The
  // sample point also drifts inward over time, so the folds appear to roll
  // outward as the billow grows.
  vec2 q = vUv * 0.7 + vec2(vSeed * 7.13, vSeed * 3.71);
  vec2 warp = texture(uNoise, q + vec2(0.0, -uTime * 0.09)).rg - 0.5;
  vec2 q2 = q * 1.6 + warp * 0.62 - p * (0.16 * uTime);
  float n1 = texture(uNoise, q2).r;
  float n2 = texture(uNoise, q2 * 2.3 - warp * 0.5 + 0.37).g;
  float detail = n1 * 0.68 + n2 * 0.32;

  // A soft silhouette pushed in and out by the folds — never a clean disc.
  float edge = r + (0.5 - detail) * 0.8;
  float density = 1.0 - smoothstep(0.32, 0.92, edge);
  if (density < 0.003) discard;

  float t = vHeat * (1.15 - 0.6 * r) * (0.45 + detail * 1.1);

  vec3 emit = heatRamp(t) * uEmit;
  // Soot takes over where it has cooled. A little of the dying glow is left
  // in it, so the edge of the smoke is lit from inside for a moment.
  float soot = 1.0 - smoothstep(0.1, 0.42, t);
  float a = density * soot * uSoot * vFade;
  vec3 smoke = vec3(0.0062) + heatRamp(t * 1.6) * 0.04;

  fragColor = vec4(emit * density * vFade + smoke * a, a);
}
