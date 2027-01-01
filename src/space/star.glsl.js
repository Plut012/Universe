// One star, painted along each line of sight: its face, its edge, the light round it, the gas you
// fly through and its flare. Lengths are in the star's own radii, with the eye at the origin, so it
// is right through any window whichever way that window faces.
//
// Nothing here asks the graphics card for a slope (no fwidth, no automatic texture detail): edge
// widths are worked out from the size of a pixel instead. That lets each part be skipped outright
// where it is not seen, which is most of what keeps this cheap.
import { NOISE } from '../look/noise.glsl.js';

export const STAR_FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform samplerCube uCells;
uniform mat3 uSpin[2];
uniform vec3 uCentre, uHot, uBody, uLimb, uDeep, uGlow, uInk, uFlareAt, uRayU, uRayV, uCellWeight, uHalo[3], uHaze;
uniform vec2 uBands; // how far up, as shares of uReach, the two inner bands of its light end
uniform float uTime, uBoil, uLevel, uLimbDark, uSpots, uReach, uVeil, uRays, uRayLength, uRound, uShow, uCosExtent;
uniform float uGasDepth, uShimmer, uFlare, uFlash, uGrain, uIslands, uWash, uPixel, uInkEdge, uClose, uFlecks;
${NOISE}
const float TEXEL = .003068; // one texel of the cell cube, in radians

float cut(float at, float x, float w) { return smoothstep(at - w, at + w, x); }

// Flat paints, 0 the deepest to 3 the brightest.
vec3 paint(float level, float w) {
  vec3 c = mix(uDeep, uLimb, smoothstep(.5 - w, .5 + w, level));
  c = mix(c, uBody, smoothstep(1.5 - w, 1.5 + w, level));
  return mix(c, uHot, smoothstep(2.5 - w, 2.5 + w, level));
}

// Cells boil: two copies of the pattern take turns. Each stays a while, then its seams close and it
// is gone while the other holds; they drift apart meanwhile, so it never comes back the same.
vec4 cells(vec3 p, float detail) {
  vec4 a = textureLod(uCells, uSpin[0] * p, detail), b = textureLod(uCells, uSpin[1] * p, detail);
  vec3 phase = uTime * uBoil * vec3(.06, .13, .27) + vec3(0., 1., 2.);
  vec3 gone = .5 * smoothstep(.55, .95, .5 - .5 * cos(phase)), back = .5 * smoothstep(.55, .95, .5 + .5 * cos(phase));
  vec4 m;
  m.rgb = min(a.rgb + gone, b.rgb + back);
  m.a = mix(a.a, b.a, .5 - .5 * cos(phase.x));
  return m;
}

// One thin sheet of gas at a height above the face. Seen from outside it lies over the star; from
// beneath it is overhead.
vec4 sheet(vec4 colour, int k, float height, float pace, vec3 d, float tc, float b, float D, float tHit, float speck) {
  float rs = 1. + uGasDepth * height;
  if (b >= rs) return colour;
  float half_ = sqrt(rs * rs - b * b);
  float t = D > rs ? tc - half_ : tc + half_;
  if (D > rs ? tc < 0. : t > tHit) return colour;
  vec3 p = normalize(d * t - uCentre);
  float grazing = max(abs(dot(p, d)), .2), spread = uPixel * t / grazing;
  float wind = uTime * pace + float(k) * 2.;
  p.xz = mat2(cos(wind), -sin(wind), sin(wind), cos(wind)) * p.xz;
  vec4 g = textureLod(uCells, uSpin[1 - k] * p.zxy, log2(max(spread / TEXEL, 1.)));
  float wisp = cut(.56 + .02 * float(k), g.a + (g.g - .3) * .22 + speck * .02, spread * 4. + .004);
  float thin = D > rs ? 1. : smoothstep(0., .5, (rs - D) / (uGasDepth * .3)); // none of it in your face
  return mix(colour, vec4(mix(uGlow, uHot, .35), 1.), wisp * .2 * thin);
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
    vec3 w = d * 46. + sin(d.zxy * 19. + uTime * 1.7) * 1.3;
    d = normalize(d + uShimmer * sin(w + uTime * vec3(3.1, 2.3, 2.7)));
  }

  float tc = dot(uCentre, d);              // how far along this line the star's centre is nearest
  vec3 close = d * tc - uCentre;
  float b = length(close), R = uRound;
  bool ahead = tc > 0.;
  float edge = uPixel * max(tc, .05);      // one pixel, measured where the line passes the star
  float build = clamp(uFlare / .3, 0., 1.), strike = clamp((uFlare - .3) / .7, 0., 1.);
  vec4 colour = vec4(0.);
  float tHit = 1e9;
  float streamer = 0.;

  if (ahead && b < R - edge) {
    // ---- Its face ---------------------------------------------------------------------------
    tHit = tc - sqrt(R * R - b * b);
    vec3 n = normalize(d * tHit - uCentre);
    float mu = clamp(dot(n, -d), 0., 1.);
    float level = 3.;
    float spread = uPixel * tHit / max(sqrt(mu), .45); // how much of the star one pixel covers, near enough
    if (R < 1.5) {
      level = uLevel - uLimbDark * mix(.6, 1., smoothstep(1.15, 3.5, D)) * pow(1. - mu, 1.45);
      vec4 m = cells(n, log2(max(spread / TEXEL, 1.)));
      level += uCellWeight.x * (smoothstep(.05, .5, m.r) - .55) * 1.1;
      // Seams are drawn with a loose hand: heavy in one patch, missing in the next.
      float hand = clamp(.2 + (m.a - .3) * 3.2, 0., 1.6);
      level -= uCellWeight.x * (1. - cut(.035, m.r, spread * 5. + .004)) * 1.1 * uInkEdge; // no hard seams on a star too hot to boil
      level += uIslands * cut(.3, m.g + (m.b - .3) * .12, spread * 13. + .004);
      // From close to, a pebbled star is all bright cells: the thin seams that draw it from afar would be scratches.
      float seams = 1. - clamp(uIslands * 2. - 1., 0., 1.) * (1. - smoothstep(.0005, .002, spread));
      level -= uCellWeight.y * (1. - cut(.05 * hand, m.g, spread * 13. + .004)) * 1.1 * seams;
      level -= uCellWeight.z * (1. - cut(.06 * hand, m.b, spread * 36. + .004)) * 1. * seams;
      // Close to, the face is gritty: dots of brighter and darker paint that stream by underneath.
      if (spread < .0008) {
        vec3 grit = n * 420., cell = floor(grit);
        float lot = hash3(cell), size = .5 * fract(lot * 37.);
        float dot2 = 1. - smoothstep(size - spread * 420., size, length(grit - cell - .5));
        level += uFlecks * dot2 * (step(.9, lot) - step(lot, .1)) * (1. - smoothstep(.0004, .0008, spread));
      }
      if (uSpots > 0.) {
        float blotch = m.a + (m.g - .3) * .07, spotAt = mix(.8, .58, uSpots), w = spread * 4. + .004;
        level -= cut(spotAt, blotch, w) * 1.1 + cut(spotAt + .035, blotch, w) * 1.6;
      }
      if (uFlare > 0.) {
        // A flare gathers: a white knot, and rings closing on it faster and faster.
        float away = acos(clamp(dot(n, uFlareAt), -1., 1.));
        float knot = .02 + .07 * build + .22 * strike;
        float rings = step(fract(away * 16. + uTime * (1.2 + 5. * build)), .3) * (1. - smoothstep(.1 + .42 * build, .14 + .5 * build, away));
        level += rings * 1.1 * build + (1. - smoothstep(knot, knot * 1.15, away + speck * .01)) * 4.;
      }
      level = mix(level, 3.2, uWash); // from far off a fierce star is too bright to see into
    }
    vec3 face = paint(level + speck * .16, .012 + spread * 6.);
    float ink = 1. - smoothstep(edge * 1.2, edge * 2.4 + .004 * R, R - b);
    colour = vec4(mix(face, uInk, ink * uInkEdge), 1.);
  } else {
    // ---- The light round it -----------------------------------------------------------------
    // r: the nearest this line of sight comes to the star. Looking away from inside the glow, it thins.
    float r = (ahead ? b : sqrt(D * D + 4. * tc * tc)) / R;
    vec3 q = ahead ? close / max(b, 1e-5) : -toCentre;
    // Which way round the star this line passes, so that streamers and rays run straight out from it.
    // Taken from the line itself, not from its nearest point, which swaps sides as the line swings past
    // a right angle from the star: every ray would turn there into the one across from it.
    vec3 flat_ = d - toCentre * dot(d, toCentre);
    float out_ = length(flat_);
    vec3 side = flat_ / max(out_, 1e-5);
    float reach = uReach * uClose;
    float haze = uVeil * exp(-(r - 1.) / (reach * 1.9));
    vec3 glowColour = uHaze;
    float glow = step(dot_, haze * .3);
    float swell = max(build, strike) * smoothstep(.8, .99, dot(q, uFlareAt)) * 2.5; // the corona lifts over a flare
    float nearBy = 1. - smoothstep(2.5, 6., D); // close to a glaring star its light is a blaze with no shapes in it
    float h = (r - 1.) / (reach * (1. + swell)) + speck * .03 + (dot_ - .5) * .16 * uVeil * nearBy;
    if (h < 3.4) {
      vec4 around = textureLod(uCells, uSpin[0] * side, 1.5);
      float within = mix(.3, 1., smoothstep(1.4, 4., D)) * (1. - .85 * uVeil * nearBy); // from inside, the glow lies in level layers
      streamer = ((around.a - .47) * 3.2 + (around.r - .3) * .5) * within;
      float spike = pow(clamp(around.g * 1.6, 0., 1.), 5.) * uVeil * smoothstep(2.5, 5., D); // long thin streamers, on fierce stars seen from outside
      float w = edge / (R * reach) + .004;
      // What she is in she sees under her: no band is drawn higher than she is, or from inside it there would be nothing else.
      float under = .72 * (D - 1.) / reach;
      float inner = 1. - cut(min(uBands.x, under * .5) * (1. + .5 * streamer), h, w);
      float middle = 1. - cut(min(uBands.y, under * .75) * (1. + .8 * streamer), h, w);
      float outer = 1. - cut(min(.7, under) * (1. + .9 * streamer) + 1.3 * spike, h, w);
      glowColour = mix(mix(mix(glowColour, uHalo[2], outer), uHalo[1], middle), uHalo[0], inner);
      glow = max(glow, outer);
    }
    // Drawn rays, for stars fierce enough to throw them: slim blades, a few of them very long.
    // A ray is a beam that goes on past the ship, so from inside one it is seen to run on overhead.
    float beam = (ahead ? b : sqrt(D * D + tc * tc)) / R;
    if (uRays > 0. && glow < .99 && beam - 1. < uRayLength * 1.5) {
      float around_ = atan(dot(side, uRayV), dot(side, uRayU)) / 6.2831853 * uRays + uTime * .003;
      float which = floor(around_), across = abs(fract(around_) - .5) * 2.;
      float lot = hash3(vec3(which, 3., 7.));
      float longest = uRayLength * (.22 + .5 * lot * lot + .55 * step(.5, fract(which * .25 + .1)));
      longest *= 1. + .07 * sin(uTime * 1.1 + which * 12.9);
      float along = (beam - 1.) / longest;
      if (along < 1.) {
        float blade = (.07 + uVeil * (.1 + .3 * hash3(vec3(which, 9., 1.)))) * pow(1. - along, 1.4);
        float ray = 1. - cut(blade, across + speck * .05, uRays * .32 * uPixel / max(out_, 1e-4) + .003);
        ray *= step(dot_, 1.5 - along * 1.3); // their tips break up into dots
        glowColour = mix(glowColour, uGlow, ray);
        glow = max(glow, ray);
      }
    }
    colour = vec4(glowColour, glow);
    // The very edge of the disc, softened over a pixel and inked.
    if (ahead && b < R + edge) {
      float inside = 1. - smoothstep(R - edge, R + edge, b);
      colour = mix(colour, vec4(mix(uLimb, uInk, uInkEdge), 1.), inside);
    }
  }

  // ---- Gas between you and it: a thin sheet above the face, drifting at its own pace ------------
  if (uGasDepth > 0. && b < 1. + uGasDepth) {
    colour = sheet(colour, 1, .6, -.011, d, tc, b, D, tHit, speck);
  }

  // ---- The flare strikes: a fan of fire thrown out from the knot, and everything whites out ------
  if (strike > 0.) {
    vec3 eye = -uCentre;
    float along = dot(d, uFlareAt), de = dot(d, eye), fe = dot(uFlareAt, eye), denom = max(1. - along * along, 1e-4);
    float t = (along * fe - de) / denom, s = (fe - along * de) / denom;
    float reach = 1. + (1.6 + 2.2 * uVeil) * pow(strike, .6);
    if (t > 0. && t < tHit && s > .98 && s < reach) {
      float up = max(s - 1., 0.), out_ = up / (reach - 1.);
      // It goes up in gouts: lumps that run outwards along it, and a ragged tip.
      float gout = .7 + .3 * sin(up * 11. - uTime * 13.) + .18 * sin(up * 29. - uTime * 31. + 2.);
      float wide = (.03 + .26 * pow(up, .75)) * (1. - out_ * out_) * gout + .004;
      float off = length(eye + d * t - uFlareAt * s) / wide + speck * .12, w = uPixel * t / wide + .004;
      float jet = 1. - cut(1., off, w);
      colour = mix(colour, vec4(mix(uGlow, uHot, .5), 1.), jet);
      colour = mix(colour, vec4(1.), (1. - cut(.5, off, w)) * jet);
    }
  }
  if (uFlash > 0.) {
    float towards = smoothstep(-.5, .9, dot(d, normalize(uCentre + uFlareAt)));
    // One sheet of light with a hard, ragged edge: everything at the instant it strikes, then drawing back to
    // where it came from. Never a scatter of dots, which is what a broken picture looks like.
    float ragged = textureLod(uCells, uSpin[0] * d, 2.).a - .5;
    float sheet_ = step(1.15 - uFlash * 1.5, towards + ragged * .35);
    float rim = step(1.15 - uFlash * 1.5, towards + ragged * .35 + .09) - sheet_;
    colour = mix(colour, vec4(uGlow, 1.), rim);
    colour = mix(colour, vec4(mix(uHot, vec3(1.), .7), 1.), sheet_);
  }

  colour.a *= uShow;
  if (colour.a < .004) discard;
  gl_FragColor = colour;
}`;
