// One star, painted along each line of sight: its face, its edge, the light round it, the gas you
// fly through and its flare. Lengths are in the star's own radii, with the eye at the origin, so it
// is right through any window whichever way that window faces.
import { NOISE } from '../look/noise.glsl.js';

export const STAR_FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform samplerCube uCells;
uniform mat3 uSpin[3];
uniform vec3 uCentre, uHot, uBody, uLimb, uDeep, uGlow, uInk, uFlareAt, uRayU, uRayV, uCellWeight, uHalo[3], uHaze;
uniform float uTime, uBoil, uLevel, uLimbDark, uSpots, uReach, uVeil, uRays, uRayLength, uRound, uShow, uCosExtent;
uniform float uGasDepth, uShimmer, uFlare, uFlash, uGrain, uIslands, uWash;
${NOISE}

float cut(float at, float x) { float w = fwidth(x) * .75 + .003; return smoothstep(at - w, at + w, x); }

// Flat paints, 0 the deepest to 3 the brightest, with edges that break up like sprayed gouache.
vec3 paint(float level) {
  float w = fwidth(level) * .7 + .004;
  vec3 c = mix(uDeep, uLimb, smoothstep(.5 - w, .5 + w, level));
  c = mix(c, uBody, smoothstep(1.5 - w, 1.5 + w, level));
  return mix(c, uHot, smoothstep(2.5 - w, 2.5 + w, level));
}

// Cells boil: three copies of the pattern take turns, each one's seams opening and closing.
vec4 cells(vec3 p) {
  vec4 a = textureCube(uCells, uSpin[0] * p), b = textureCube(uCells, uSpin[1] * p), c = textureCube(uCells, uSpin[2] * p);
  vec3 turn = vec3(0., 2.094, 4.189);
  vec3 big = .5 - .5 * cos(uTime * uBoil * .05 + turn), mid = .5 - .5 * cos(uTime * uBoil * .11 + turn + 1.), fine = .5 - .5 * cos(uTime * uBoil * .23 + turn + 2.);
  vec4 m;
  m.r = min(min(a.r + big.x * .5, b.r + big.y * .5), c.r + big.z * .5);
  m.g = min(min(a.g + mid.x * .5, b.g + mid.y * .5), c.g + mid.z * .5);
  m.b = min(min(a.b + fine.x * .5, b.b + fine.y * .5), c.b + fine.z * .5);
  m.a = dot(vec3(a.a, b.a, c.a), 1. - big) / dot(1. - big, vec3(1.));
  return m;
}

// One thin sheet of gas at a height above the face. Seen from outside it lies over the star; from
// beneath it is overhead.
vec4 sheet(vec4 colour, int k, float height, float pace, vec3 d, float tc, float b, float D, float tHit, float speck) {
  float rs = 1. + uGasDepth * height;
  float half_ = sqrt(max(rs * rs - b * b, 0.));
  float t = D > rs ? tc - half_ : tc + half_;
  float seen = step(b, rs) * (D > rs ? step(0., tc) : step(t, tHit));
  vec3 p = normalize(d * t - uCentre);
  float wind = uTime * pace + float(k) * 2.;
  p.xz = mat2(cos(wind), -sin(wind), sin(wind), cos(wind)) * p.xz;
  vec4 g = textureCube(uCells, uSpin[k] * p.zxy);
  float wisp = cut(.56 + .02 * float(k), g.a + (g.g - .3) * .22 + speck * .02);
  float thin = D > rs ? 1. : smoothstep(0., .5, (rs - D) / (uGasDepth * .3)); // none of it in your face
  return mix(colour, vec4(mix(uGlow, uHot, .35), 1.), seen * wisp * (.2 - .04 * float(k)) * thin);
}

void main() {
  vec3 d = normalize(vRay);
  float D = length(uCentre);
  vec3 toCentre = uCentre / D;
  if (dot(d, toCentre) < uCosExtent) discard;
  vec3 grainAt = floor(d * uGrain);
  float speck = hash3(grainAt) - .5, dot_ = hash3(grainAt + 5.);

  // Heat shimmer: the air between you and the star is not still.
  if (uShimmer > 0.) {
    vec3 w = d * 34.;
    d = normalize(d + uShimmer * (vec3(noise3(w + vec3(0., uTime * 2.3, 0.)), noise3(w + vec3(7., uTime * 2.1, 3.)), noise3(w + vec3(uTime * 1.9, 4., 9.))) - .5));
  }

  float tc = dot(uCentre, d);              // how far along this line the star's centre is nearest
  vec3 close = d * tc - uCentre;
  float b = length(close), R = uRound;
  float edge = fwidth(b) + 1e-5;
  bool ahead = tc > 0.;
  float build = clamp(uFlare / .3, 0., 1.), strike = clamp((uFlare - .3) / .7, 0., 1.);

  // ---- The light round it -------------------------------------------------------------------
  // r: the nearest this line of sight comes to the star. Looking away from inside the glow, it thins.
  float r = (ahead ? b : D - tc * .8) / R;
  vec3 q = ahead ? close / max(b, 1e-5) : -toCentre;
  // Which way round the star this line passes, so that streamers and rays run straight out from it.
  vec3 flat_ = close - toCentre * dot(close, toCentre);
  vec3 side = ahead ? flat_ / max(length(flat_), 1e-5) : q;
  vec4 around = textureCube(uCells, uSpin[0] * side);
  float within = mix(.3, 1., smoothstep(1.4, 4., D)); // from inside, the glow lies in level layers
  float streamer = ((around.a - .47) * 3.2 + (around.r - .3) * .5) * within;
  float spike = pow(clamp(around.g * 1.6, 0., 1.), 5.) * uVeil * within; // long thin streamers, on fierce stars
  float swell = build * smoothstep(.8, .99, dot(q, uFlareAt)) * 2.5; // the corona lifts over a gathering flare
  float h = (r - 1.) / (uReach * (1. + swell)) + speck * .03;
  float inner = 1. - cut(.12 * (1. + .5 * streamer), h);
  float middle = 1. - cut(.36 * (1. + .8 * streamer), h);
  float outer = 1. - cut(.7 * (1. + .9 * streamer) + 1.3 * spike, h);
  // Beyond the bands the glare thins out as stipple, denser near the star.
  float haze = uVeil * exp(-(r - 1.) / (uReach * 1.9));
  vec3 glowColour = uHaze;
  float glow = step(dot_, haze * .4);
  // Drawn rays, for stars fierce enough to throw them: slim blades, a few of them very long.
  if (uRays > 0. && ahead) {
    float around_ = atan(dot(side, uRayV), dot(side, uRayU)) / 6.2831853 * uRays + uTime * .003;
    float which = floor(around_), across = abs(fract(around_) - .5) * 2.;
    float lot = hash3(vec3(which, 3., 7.));
    float longest = uRayLength * (.22 + .5 * lot * lot + .55 * step(.5, fract(which * .25 + .1)));
    longest *= 1. + .07 * sin(uTime * 1.1 + which * 12.9);
    float along = (r - 1.) / longest;
    float blade = (.07 + uVeil * (.1 + .3 * hash3(vec3(which, 9., 1.)))) * pow(max(1. - along, 0.), 1.4);
    float ray = (1. - cut(blade, across + speck * .05)) * step(along, 1.) * smoothstep(1.3, 3., D / R);
    ray *= step(dot_, 1.5 - along * 1.3); // their tips break up into dots
    glowColour = mix(glowColour, uGlow, ray);
    glow = max(glow, ray);
  }
  glowColour = mix(mix(mix(glowColour, uHalo[2], outer), uHalo[1], middle), uHalo[0], inner);
  glow = max(glow, outer);
  vec4 colour = vec4(glowColour, glow);

  // ---- Its face -----------------------------------------------------------------------------
  float tHit = 1e9;
  if (ahead && b < R + edge) {
    tHit = tc - sqrt(max(R * R - b * b, 0.));
    vec3 n = normalize(d * tHit - uCentre);
    float mu = clamp(dot(n, -d), 0., 1.);
    float level = uLevel - uLimbDark * mix(.6, 1., smoothstep(1.15, 3.5, D)) * pow(1. - mu, 1.45);
    if (R < 1.5) {
      vec4 m = cells(n);
      level += uCellWeight.x * (smoothstep(.05, .5, m.r) - .55) * 1.1;
      level -= uCellWeight.x * (1. - cut(.035, m.r)) * .9;
      level += uIslands * cut(.3, m.g + (m.b - .3) * .12);
      level -= uCellWeight.y * (1. - cut(.05, m.g)) * 1.1;
      level -= uCellWeight.z * (1. - cut(.06, m.b)) * 1.;
      float blotch = m.a + (m.g - .3) * .07;
      float spotAt = mix(.8, .58, uSpots);
      level -= step(.001, uSpots) * (cut(spotAt, blotch) * 1.1 + cut(spotAt + .035, blotch) * 1.6);
      // A flare gathers: a white knot, and rings closing on it faster and faster.
      float away = acos(clamp(dot(n, uFlareAt), -1., 1.));
      float knot = .02 + .07 * build + .22 * strike;
      float rings = step(fract(away * 16. + uTime * (1.2 + 5. * build)), .3) * (1. - smoothstep(.1 + .42 * build, .14 + .5 * build, away));
      level += step(.001, uFlare) * (rings * 1.1 * build + (1. - smoothstep(knot, knot * 1.15, away + speck * .01)) * 4.);
      level = mix(level, 3.2, uWash); // from far off a fierce star is too bright to see into
    } else level = 3.;
    vec3 face = paint(level + speck * .16);
    float ink = 1. - smoothstep(edge * 1.2, edge * 2.4 + .004 * R, R - b);
    face = mix(face, uInk, ink * .8);
    float inside = 1. - smoothstep(R - edge, R + edge, b);
    colour = mix(colour, vec4(face, 1.), inside);
  }

  // ---- Gas between you and it: thin sheets at three heights, drifting at their own paces -------
  if (uGasDepth > 0.) {
    colour = sheet(colour, 0, .16, .017, d, tc, b, D, tHit, speck);
    colour = sheet(colour, 1, .42, -.011, d, tc, b, D, tHit, speck);
    colour = sheet(colour, 2, .95, .017, d, tc, b, D, tHit, speck);
  }

  // ---- The flare strikes: a fan of fire thrown out from the knot, and everything whites out ------
  if (strike > 0.) {
    vec3 eye = -uCentre;
    float along = dot(d, uFlareAt), de = dot(d, eye), fe = dot(uFlareAt, eye), denom = max(1. - along * along, 1e-4);
    float t = (along * fe - de) / denom, s = (fe - along * de) / denom;
    float reach = 1. + (1.6 + 2.2 * uVeil) * pow(strike, .6);
    if (t > 0. && t < tHit && s > .98 && s < reach) {
      float out_ = (s - 1.) / (reach - 1.);
      float wide = (.035 + .3 * pow(s - 1., .75)) * (1. - out_ * out_ * .7) * (1. + streamer * .25);
      float off = length(eye + d * t - uFlareAt * s) / wide + speck * .12;
      float jet = 1. - cut(1., off);
      colour = mix(colour, vec4(mix(uGlow, uHot, .5), 1.), jet);
      colour = mix(colour, vec4(1.), (1. - cut(.5, off)) * jet);
    }
  }
  if (uFlash > 0.) {
    float towards = smoothstep(-.5, .9, dot(d, normalize(uCentre + uFlareAt)));
    float white = uFlash * (.35 + .65 * towards);
    colour = mix(colour, vec4(mix(uHot, vec3(1.), .7), 1.), clamp(white * .8, 0., 1.) * step(dot_ * .55, white));
  }

  colour.a *= uShow;
  if (colour.a < .004) discard;
  gl_FragColor = colour;
}`;
