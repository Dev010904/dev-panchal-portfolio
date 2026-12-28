precision highp float;

out vec4 fragColor;

varying float vEnergy;
varying float vDepth;

uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uOpacity;
uniform vec2 uFog;      // depth at which a point starts to fade, and is gone

/**
 * Points are drawn as soft discs, not squares. The falloff is deliberately
 * tight — a wide glow at 46k points turns the whole field into fog and you
 * lose the letterforms entirely.
 *
 * Displaced particles shift to the accent. That is the only feedback the Lab
 * gives, and it is enough: you can see exactly what your cursor touched and
 * watch the heat drain out of the field as it settles.
 */
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;

  float disc = 1.0 - smoothstep(0.06, 0.25, d);

  // Fade with distance so the far side of the field reads as depth.
  // The range follows the camera: a phone's stands further back, and against a
  // fixed one the whole field was nine tenths faded there.
  float fog = 1.0 - smoothstep(uFog.x, uFog.y, vDepth);

  // Brighter in its own hue. Adding plain white here is what turned a red point
  // pink, and the step from grey is quick for the same reason.
  vec3 col = mix(uColor, uAccent * (1.0 + vEnergy), smoothstep(0.0, 0.5, vEnergy));

  float a = disc * uOpacity * fog * (0.55 + vEnergy * 0.9);
  fragColor = vec4(col, a);
}
