// A planet and its moons, painted along lines of sight as the stars are. One painter for all; `kind` picks the hand.
//
// TRUE     shape, lean, which side is turned to the Sun, every shadow, the edges of the rings and how thick each is, and
//          how much light the moons give back. And, from real maps or lists of places (tools/bake_faces.py says which):
//            Earth    coasts, lakes, deserts, ice, and by night its cities
//            Mars     its light and dark ground and its polar caps
//            Mercury  every named crater and plain. Pluto: its heart, its dark belt, its named craters
//          Jupiter's two great belts lie at 7 to 17 north and 7 to 20 south, and its Red Spot at 22 south, 16,500 km long.
// PAINTED  all colours. The clouds of Earth: nobody can say from here what today's are. The forests, by latitude. Jupiter's smaller belts, white
//          ovals and wavering edges, and where round Jupiter the Red Spot is, because it drifts. The bands of Saturn and
//          its fine ringlets: the true rings have thousands, but our source lists only the great ones. The faint markings of Venus,
//          Uranus and Neptune, which in truth are plainer still. Small craters.
// BENT     Jupiter's and Neptune's rings of dust are drawn brighter than an eye would see them, most of all looking towards
//          the Sun, which is how they were found. The glow of air along a world's edge is thicker than it is.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';
import { RAY_VERTEX } from './cells.js';

const MOONS = 8, ACROSS = 2048;
const KINDS = ['saturn', 'jupiter', 'uranus', 'neptune', 'cloud', 'earth', 'mars', 'bare', 'pluto'];
/** The kinds whose faces come from a map. */
const MAPS = { earth: 'earth', mars: 'mars', bare: 'mercury', pluto: 'pluto' };
/** The colour of its air along the edge, and how many of its radii it reaches. Pluto's haze truly is blue. */
const GLOW = { earth: [0.5, 0.75, 1, 0.022], cloud: [1, 0.94, 0.76, 0.02], mars: [0.95, 0.72, 0.55, 0.01], pluto: [0.45, 0.62, 0.9, 0.014], uranus: [0.7, 0.95, 0.98, 0.01], neptune: [0.45, 0.7, 1, 0.01] };
/** Moons that are not simply grey. */
const TONES = { Titan: [0.95, 0.68, 0.3], Io: [0.98, 0.86, 0.42], Europa: [0.98, 0.93, 0.84], Ganymede: [0.82, 0.76, 0.68], Callisto: [0.72, 0.66, 0.6], Triton: [0.96, 0.86, 0.82], Charon: [0.8, 0.76, 0.74], Phobos: [0.8, 0.7, 0.62], Deimos: [0.85, 0.75, 0.66] };
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** What the cabin and the sparks need to know of its colours: the names of src/space/star-look.js. */
export const PAINTS = {
  Mercury: { hot: [1, 0.96, 0.9], body: [0.66, 0.61, 0.56], limb: [0.45, 0.4, 0.38], deep: [0.2, 0.17, 0.18], cast: [0.5, 0.45, 0.42], veil: 0 },
  Venus: { hot: [1, 0.98, 0.9], body: [0.97, 0.89, 0.68], limb: [0.8, 0.64, 0.42], deep: [0.4, 0.28, 0.2], cast: [0.85, 0.72, 0.48], veil: 0 },
  Earth: { hot: [1, 1, 1], body: [0.62, 0.78, 0.92], limb: [0.3, 0.5, 0.75], deep: [0.08, 0.16, 0.32], cast: [0.36, 0.52, 0.72], veil: 0 },
  Mars: { hot: [1, 0.9, 0.78], body: [0.86, 0.56, 0.36], limb: [0.6, 0.33, 0.22], deep: [0.25, 0.13, 0.12], cast: [0.66, 0.38, 0.26], veil: 0 },
  Jupiter: { hot: [1, 0.97, 0.9], body: [0.92, 0.8, 0.64], limb: [0.68, 0.45, 0.32], deep: [0.28, 0.17, 0.16], cast: [0.76, 0.58, 0.44], veil: 0 },
  Saturn: { hot: [1, 0.97, 0.88], body: [0.93, 0.8, 0.56], limb: [0.72, 0.5, 0.3], deep: [0.3, 0.2, 0.2], cast: [0.78, 0.6, 0.38], veil: 0 },
  Uranus: { hot: [1, 1, 1], body: [0.67, 0.88, 0.89], limb: [0.4, 0.64, 0.7], deep: [0.12, 0.25, 0.32], cast: [0.45, 0.68, 0.72], veil: 0 },
  Neptune: { hot: [0.95, 0.98, 1], body: [0.42, 0.64, 0.9], limb: [0.24, 0.4, 0.68], deep: [0.07, 0.13, 0.3], cast: [0.3, 0.46, 0.72], veil: 0 },
  Pluto: { hot: [1, 0.97, 0.9], body: [0.84, 0.74, 0.62], limb: [0.55, 0.42, 0.34], deep: [0.2, 0.13, 0.13], cast: [0.62, 0.52, 0.42], veil: 0 },
};
export const ICE = { hot: [1, 1, 1], body: [0.86, 0.9, 0.96], limb: [0.6, 0.68, 0.8], deep: [0.3, 0.36, 0.5], veil: 0 };

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vRay;
uniform vec3 uCentre, uPole, uSun, uAcross, uTone[${MOONS}];
uniform vec4 uGlow;
uniform int uKind;
uniform vec4 uMoon[${MOONS}];
uniform float uEquator, uPoles, uPixel, uInner, uOuter, uAlbedo[${MOONS}];
uniform float uSoot;
uniform sampler2D uRings, uMap;
${NOISE}
vec3 squash(vec3 v) { float a = dot(v, uPole); return (v - uPole * a) / uEquator + uPole * a / uPoles; }
/** Optical depth of the rings at r radii out. */
vec2 sheet(float r, float blur) { return r < uInner || r > uOuter ? vec2(0.) : textureLod(uRings, vec2((r - uInner) / (uOuter - uInner), .5), blur).rg; }
float ice(float r, float blur) { return sheet(r, blur).r * 3.; }
float stipple() { return fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 4375.5) - .5; }

// What a face has besides its colour: lights by night, and how its ground leans to the Sun.
vec3 gLamps; float gLean;

vec3 saturn(float turn, float up) {
  // Bands waver a little along their length, and finer from close to.
  vec3 q = vec3(cos(turn), sin(turn), 0.) * 2.4 + vec3(0., 0., up * 9.);
  float wave = fbm3(q) - .5, fine = fbm3(q * vec3(5., 5., 4.)) - .5;
  float lat = asin(clamp(up, -1., 1.)) * 57.3 + wave * 2.6 + fine * 1.2;
  vec3 pale = vec3(.985, .93, .76), cream = vec3(.94, .83, .6), sand = vec3(.87, .71, .46), rust = vec3(.75, .56, .36), slate = vec3(.62, .6, .5);
  float a = abs(lat);
  vec3 c = a < 7. ? pale : a < 11. ? cream : a < 19. ? sand : a < 24. ? rust : a < 31. ? cream : a < 38. ? sand : a < 47. ? cream : a < 53. ? rust : a < 62. ? sand : a < 74. ? slate : slate * .82;
  // Thin threads of cloud between them.
  float thread = abs(fract(lat * .21 + fine * .5) - .5);
  c = mix(c, c * .86, step(thread, .055 + .05 * wave));
  c = mix(c, pale, .55 * step(.27, fine + .1 * wave) * step(a, 60.));
  return c;
}

/** 1 between two latitudes, with an edge as sharp as the brush. */
float band(float lat, float from, float to) { return smoothstep(-.35, .35, lat - from) * smoothstep(.35, -.35, lat - to); }

/** Streaks of cloud, seen only from low over it: without them nothing would show how fast she goes. */
vec3 streaked(vec3 c, float turn, float lat, float near) {
  if (near <= 0.) return c;
  vec3 q = vec3(cos(turn), sin(turn), 0.) * 9. + vec3(0., 0., lat * .9);
  float stir = noise3(q) * 1.6, fine = fbm3(q * vec3(2., 2., 1.6) + stir), thread = abs(fract(lat * .55 + fine * 1.7) - .5);
  c = mix(c, c * .93, near * step(.52, fine));
  c = mix(c, min(c * 1.07, vec3(1.)), near * step(fine, .38));
  return mix(c, c * .86, near * step(thread, .035));
}
/** Bowls a ship sees only from close by: round holes one part in many of a radius across. Returns how the ground leans, and in y how deep. */
vec2 pits(vec3 at, vec3 sun, float many) {
  vec3 q = at * many, cell = floor(q), lie = q - cell - .5 - (vec3(hash3(cell), hash3(cell + 7.), hash3(cell + 13.)) - .5) * .5;
  float wide = .1 + .16 * hash3(cell + 29.), far = length(lie - at * dot(lie, at)), x = far / wide;
  if (hash3(cell + 41.) < .35 || abs(dot(lie, at)) > .2) return vec2(0.);
  float slope = smoothstep(.55, .95, x) * smoothstep(1.12, .98, x) - .6 * smoothstep(.98, 1.1, x) * smoothstep(1.45, 1.15, x);
  return vec2(-slope * dot((lie - at * dot(lie, at)) / max(far, 1e-3), sun), smoothstep(1., .9, x));
}

vec3 jupiter(float turn, float lat) {
  float a = turn * 57.3;
  // Round the Red Spot the bands part, and stir behind it.
  vec2 spot = vec2(a, lat + 22.) / vec2(7.1, 4.7);
  float near = length(spot), behind = smoothstep(0., -14., a) * smoothstep(-75., -20., a) * band(lat, -21., -12.);
  float bent = lat + 5. * exp(-near * near * .45) * sign(lat + 22.2);
  vec3 q = vec3(cos(turn), sin(turn), 0.) * 3.2 + vec3(0., 0., lat * .17);
  float wave = fbm3(q) - .5, fine = fbm3(q * vec3(6., 6., 5.) + wave * 2.) - .5;
  float l = bent + wave * 3. + fine * (1.5 + 5. * behind);
  vec3 white = vec3(.98, .95, .87), cream = vec3(.93, .84, .69), tan_ = vec3(.83, .68, .5), rust = vec3(.7, .43, .29), dark = vec3(.52, .3, .22), grey = vec3(.66, .63, .6);
  vec3 c = mix(cream, white, band(l, -6., 6.) * .8);
  c = mix(c, white, max(band(l, 17.5, 21.), band(l, -26.5, -20.5)));
  float north = band(l, 7., 17.), south = band(l, -20., -7.);
  c = mix(c, rust, max(north, south));
  c = mix(c, dark, max(band(l, 7.6, 10.5) * north, band(l, -19., -16.) * south) * step(-.12, fine));
  c = mix(c, tan_, max(max(north, south) * step(.12, fine), band(l, 21.5, 27.) * .9));
  c = mix(c, rust * 1.12, max(band(l, 22.5, 24.), band(l, -33., -29.) * .75));
  c = mix(c, tan_, max(band(l, 34., 39.), band(l, -46., -41.)) * .7);
  c = mix(c, grey, smoothstep(47., 52., abs(l)));
  c = mix(c, grey * .84, step(.1, wave) * smoothstep(56., 62., abs(l)));
  // Blue-grey plumes trailing into the bright equator from the northern belt.
  float comb = fract(a / 27. + fine * .3 - (lat - 6.) * .05);
  c = mix(c, vec3(.55, .6, .66), .75 * step(comb, .2 + .12 * fine) * band(lat, 2.2, 7.2 + wave * 3.));
  c = mix(c, c * .87, step(abs(fract(l * .31 + fine * .7) - .5), .05) * step(1.4, near));
  // White ovals in the south.
  vec2 cell = vec2(fract(a / 40. + .2) - .5, lat + 40.) * vec2(40. * .76, 1.);
  c = mix(c, white, smoothstep(1.15, .95, length(cell / vec2(2.4, 1.7))));
  // The Spot: a pale collar, then brick red, stirred round and round.
  c = mix(c, white, smoothstep(1.5, 1.35, near + fine * .3));
  float swirl = fract(near * 2.6 + atan(spot.y, spot.x) / 6.283 + wave * .5);
  c = mix(c, mix(vec3(.8, .42, .27), vec3(.68, .3, .2), step(swirl, .3) * .45), smoothstep(1.04, .98, near));
  c = mix(c, vec3(.4, .18, .14), smoothstep(.09, .04, abs(near - 1.)) * .8);
  return c;
}

vec3 iceGiant(float turn, float lat, float sunny) {
  vec3 q = vec3(cos(turn), sin(turn), 0.) * 1.6 + vec3(0., 0., lat * .12);
  float wave = fbm3(q) - .5, fine = fbm3(q * vec3(5., 5., 7.) + 7.) - .5, l = lat + wave * 5.;
  if (uKind == 2) {
    vec3 c = mix(vec3(.6, .84, .87), vec3(.67, .89, .9), step(18., abs(l)));
    c = mix(c, vec3(.76, .94, .93), step(43., l * sunny));             // the pale hood over the pole that has the summer
    c = mix(c, vec3(.83, .97, .96), step(62., l * sunny));
    return mix(c, c * .95, step(abs(fract(l * .09) - .5), .05));
  }
  vec3 c = mix(vec3(.36, .58, .88), vec3(.42, .66, .93), step(24., abs(l)));
  c = mix(c, vec3(.31, .5, .82), max(band(l, -62., -50.), band(l, 50., 60.)));
  c = mix(c, c * 1.1, step(68., abs(l)));
  c = mix(c, c * .92, step(abs(fract(l * .075) - .5), .06));
  // A few high wisps of white, along the lines of latitude.
  float wisp = fbm3(vec3(cos(turn) * 3., sin(turn) * 3., lat * .75)) + fine * .2;
  return mix(c, vec3(.95, .98, 1.), step(.66, wisp) * max(band(lat, -48., -26.), band(lat, 24., 42.)));
}

vec3 cloudy(float turn, float lat) {
  // Seen in the light we see by, Venus is all but blank. What there is leans back from the equator like a flattened Y.
  float swept = turn - abs(lat) * .022, a = abs(lat);
  vec3 q = vec3(cos(swept), sin(swept), 0.) * 1.3 + vec3(0., 0., lat * .05);
  float wave = fbm3(q), fine = fbm3(q * vec3(4., 4., 9.) + 3.) - .5;
  vec3 c = vec3(.98, .92, .75);
  c = mix(c, vec3(.93, .82, .6), smoothstep(.5, .53, wave + fine * .25 - a * .001));
  c = mix(c, vec3(.88, .74, .52), smoothstep(.6, .62, wave + fine * .35));
  return mix(c, vec3(1., .97, .87), smoothstep(56., 58., a + fine * 12.));
}

vec3 mapped(float turn, float lat, vec3 at, vec3 n, float blur) {
  // Close to, the edges of things go on being ragged below what the map holds.
  float close = smoothstep(1.5, -1.5, blur);
  vec3 rough = vec3(fbm3(at * 34.), fbm3(at * 34. + 9.), 0.) - .5, crag = vec3(noise3(at * 210.), noise3(at * 210. + 5.), 0.) - .5;
  vec2 uv = vec2(turn / 6.28318 + .5, lat / 180. + .5) + (rough.xy * .0035 + crag.xy * .0012) * close;
  vec4 m = textureLod(uMap, uv, max(0., blur));
  float grain = noise3(at * 90.) - .5, fbm = fbm3(at * 6.) - .5;
  vec3 c;
  if (uKind == 5) {
    float land = smoothstep(.27, .31, m.r), shelf = textureLod(uMap, uv, max(4., blur)).r, a = abs(lat) + fbm * 14.;
    vec3 sea = mix(vec3(.07, .23, .45), vec3(.1, .32, .55), step(.03, shelf + fbm * .06));
    sea = mix(sea, vec3(.2, .5, .64), step(.2, shelf));
    vec3 ground = a < 13. ? vec3(.2, .43, .22) : a < 30. ? vec3(.5, .56, .29) : a < 48. ? vec3(.38, .53, .28) : a < 66. ? vec3(.26, .42, .28) : vec3(.52, .52, .42);
    ground = mix(ground, vec3(.86, .71, .44), smoothstep(.2, .25, m.g + grain * .1 + fbm * .1));
    ground = mix(ground, vec3(.76, .58, .36), smoothstep(.62, .66, m.g + grain * .3 + fbm * .5));
    c = mix(sea, ground, land);
    c = mix(c, c * .62, land * smoothstep(.48, .3, m.r) * close * .7);              // the coast, inked
    c = mix(c, vec3(.94, .97, .98), max(smoothstep(.4, .5, m.b), smoothstep(80., 81., lat + fbm * 16.)));  // and the frozen sea round the north pole
    // Clouds: wet along the equator, storms in the forties and fifties, dry between.
    vec3 w = at * 2.3 + vec3(fbm3(at * 3. + 4.), fbm3(at * 3. + 11.), 0.) * 1.5;
    float sky = fbm3(w * vec3(1., 1.5, 1.)) + .42 * (fbm3(at * 13. + w) - .47) + close * .2 * (fbm3(at * 95.) - .47), wet = .07 * exp(-lat * lat / 60.) + .09 * exp(-pow((abs(lat) - 53.) / 14., 2.)) - .05 * exp(-pow((abs(lat) - 24.) / 9., 2.));
    float cloud = smoothstep(.575, .59, sky + wet), thick = smoothstep(.65, .665, sky + wet);
    c = mix(c, c * .78, smoothstep(.55, .565, sky + wet) * (1. - cloud));
    c = mix(c, mix(vec3(.86, .91, .95), vec3(1.), thick), cloud * .94);
    float city = smoothstep(.62, .95, m.r + grain * .16);
    gLamps = vec3(1.1, .8, .4) * city * (1. - thick * .85) * land;
  } else if (uKind == 6) {
    float t = m.r + fbm * .12 + grain * .06;
    c = t < .2 ? vec3(.36, .24, .23) : t < .34 ? vec3(.49, .3, .24) : t < .5 ? vec3(.66, .39, .26) : t < .72 ? vec3(.79, .5, .31) : vec3(.89, .63, .41);
    c = mix(c, c * .86, step(abs(fract(t * 6.) - .5), .05) * close);
    c = mix(c, vec3(.97, .95, .92), smoothstep(.35, .45, m.b + grain * .2));
  } else {
    float lod = max(0., blur), d = exp2(lod) / 2048. * 1.2, k = max(.2, cos(lat / 57.3));
    float e = textureLod(uMap, uv + vec2(d / k, 0.), lod).g - textureLod(uMap, uv - vec2(d / k, 0.), lod).g, u = textureLod(uMap, uv + vec2(0., d * 2.), lod).g - textureLod(uMap, uv - vec2(0., d * 2.), lod).g;
    vec3 east = normalize(cross(uPole, n)), north = cross(n, east);
    gLean = -(e * dot(uSun, east) + u * dot(uSun, north)) * 1.5 + (uKind == 7 ? grain * .1 * close : 0.);
    vec3 sun = vec3(dot(uSun, uAcross), dot(uSun, cross(uPole, uAcross)), dot(uSun, uPole));
    if (close > 0. && !(uKind == 8 && (m.r > .9 || lat < -36.))) gLean += close * (pits(at, sun, 13.).x + pits(at, sun, 31.).x * .8) * .35;
    float t = m.r + fbm * .1 + grain * .05;
    if (uKind == 7) c = t < .4 ? vec3(.42, .37, .35) : t < .52 ? vec3(.54, .49, .46) : t < .64 ? vec3(.65, .6, .55) : t < .78 ? vec3(.77, .72, .66) : vec3(.92, .89, .83);
    else c = t < .24 ? vec3(.3, .17, .14) : t < .4 ? vec3(.45, .28, .21) : t < .55 ? vec3(.63, .45, .34) : t < .68 ? vec3(.77, .63, .5) : t < .86 ? vec3(.86, .76, .64) : vec3(.97, .92, .83);
    // Bowls: a dark line under the rim on the side away from the Sun, a pale one across from it.
    c *= gLean < -.05 ? .72 : gLean > .06 ? 1.13 : 1.;
  }
  return c;
}

vec3 face(vec3 at, vec3 n, float grazing) {
  float up = dot(at, uPole) / uPoles, lat = asin(clamp(up, -1., 1.)) * 57.3;
  vec3 flat_ = normalize(at - uPole * dot(at, uPole) + 1e-5);
  float turn = atan(dot(flat_, cross(uPole, uAcross)), dot(flat_, uAcross)); // longitude, growing eastward
  gLamps = vec3(0.); gLean = 0.;
  if (uKind == 0) return saturn(turn, up);
  if (uKind < 5) {
    vec3 c = uKind == 1 ? jupiter(turn, lat) : uKind == 4 ? cloudy(turn, lat) : iceGiant(turn, lat, sign(dot(uSun, uPole)));
    return streaked(c, turn, lat, smoothstep(1.3, .5, length(at + uCentre)));
  }
  // In the world's own axes, so that nothing painted here depends on how it leans.
  vec3 own = vec3(dot(at, uAcross), dot(at, cross(uPole, uAcross)), dot(at, uPole));
  return mapped(turn, lat, own, n, log2(max(1e-4, uPixel * length(at + uCentre) / max(.25, grazing) * 2048. / 6.283)));
}

void main() {
  vec3 d = normalize(vRay), c = uCentre;
  float far = length(c), pixel = uPixel;
  vec3 dd = squash(d), cc = squash(c);
  float k = dot(dd, dd), mid = dot(dd, cc) / k;
  vec3 off = cc - dd * mid;
  float miss = length(off), wide = pixel * max(mid, .02) * sqrt(k);
  float cover = mid > 0. || dot(cc, cc) < 1. ? clamp((1. - miss) / wide + .5, 0., 1.) : 0.;
  float hit = mid - sqrt(max(0., 1. - miss * miss) / k);
  vec3 colour = vec3(0.);
  float alpha = 0.;

  if (cover > 0.) {
    vec3 at = d * hit - c;
    float a = dot(at, uPole);
    vec3 n = normalize((at - uPole * a) / (uEquator * uEquator) + uPole * a / (uPoles * uPoles));
    float s = stipple();
    vec3 day = face(at, n, -dot(n, d));
    float light = dot(n, uSun), flat_ = light;
    light += gLean * smoothstep(.0, .12, light + .06);
    // Day, the soft edge of night in two flat steps, and night: lit a little by the rings.
    float lit = smoothstep(-.02, .02, light - .22 + s * .16) * .34 + smoothstep(-.02, .02, light - .04 + s * .09) * .66;
    // The shadow of the rings, as thick as the ice the sunlight came through.
    float to = -a / dot(uSun, uPole);
    if (to > 0. && light > 0. && uOuter > 0.) lit *= mix(1., exp(-ice(length(at + uSun * to), 1.) / max(.06, abs(dot(uSun, uPole)))), .88);
    vec3 night = vec3(.055, .06, .13) + day * .05;
    colour = mix(night, day, lit);
    colour += gLamps * smoothstep(.04, -.1, flat_);
    // The Sun, lying on the sea.
    if (uKind == 5 && day.r < .24) {
      float shine = dot(reflect(d, n), uSun), chop = noise3(at * 260.) * .6 + noise3(at * 70.) * .4;
      colour = mix(colour, vec3(1., .95, .8), .75 * smoothstep(.0, .06, (shine - .93) / .07 - .35 - chop * .9));
      colour *= 1. + .09 * step(.62, chop) * smoothstep(.9, .3, hit);
    }
    // Its edge: hazier by day, inked as everything here is.
    float rim = 1. - clamp(-dot(n, d), 0., 1.);
    if (uKind < 2) colour = mix(colour, colour * vec3(.86, .74, .62), smoothstep(.7, .95, rim) * .7);
    else colour = mix(colour, mix(colour * .8, uGlow.rgb, step(.001, uGlow.w) * .6), smoothstep(.62, .95, rim) * .75 * mix(.15, 1., lit));
    float ink = 1. - smoothstep(1.2, 2.4, (1. - miss) / wide);
    colour = mix(colour, vec3(.07, .04, .05), ink * .85 * step(6. * pixel, 1. / far));
    alpha = cover;
  }
  // Air along its edge, on the side the Sun is on.
  if (uGlow.w > 0. && cover < 1. && mid > 0. && miss < 1. + uGlow.w * 4.) {
    vec3 out_ = normalize(d * mid - c);
    float glow = exp(-max(0., miss - 1.) / uGlow.w) * smoothstep(-.25, .2, dot(out_, uSun)) * step(6. * pixel, 1. / far);
    glow = max(smoothstep(.12, .2, glow) * .28, smoothstep(.45, .55, glow) * .75);
    colour = mix(uGlow.rgb, colour, cover); alpha = max(alpha, glow * (1. - cover) + cover);
  }

  // Moons: small, and each as bright as it truly is.
  for (int i = 0; i < ${MOONS}; i++) {
    vec4 m = uMoon[i];
    if (m.w <= 0.) continue;
    float along = dot(m.xyz, d);
    if (along <= 0. || (alpha > 0. && along > hit)) continue;
    float least = pixel * along * 1.1, r = max(m.w, least), gap = length(m.xyz - d * along), in_ = clamp((r - gap) / (pixel * along) + .5, 0., 1.);
    if (in_ <= 0.) continue;
    vec3 n = normalize(d * along - m.xyz - d * sqrt(max(0., r * r - gap * gap)));
    float lit = m.w < least * 2. ? .85 : mix(.08, 1., step(.05, dot(n, uSun) + stipple() * .1));
    vec3 tone = uTone[i];
    colour = mix(colour, tone * lit * mix(.45, 1., sqrt(uAlbedo[i])), in_);
    alpha = max(alpha, in_);
  }

  // The rings, before or behind.
  float slant = dot(d, uPole), t = dot(c, uPole) / (abs(slant) < 1e-6 ? 1e-6 : slant);
  if (uOuter > 0. && t > 0. && (cover < .5 || t < hit)) {
    vec3 at = d * t - c;
    float r = length(at), blur = log2(max(1., pixel * t / max(.02, abs(slant)) * ${ACROSS}. / (uOuter - uInner)));
    vec2 found = sheet(r, blur);
    float thick = found.r * 3.;
    // Dust: nothing to feel, and hardly there but for the light that comes on through it.
    float dusty = found.g * (.03 + .2 * smoothstep(.3, 1., dot(d, uSun))) * step(4. * pixel, 1. / far);
    if (dusty > .004) { colour = mix(colour * alpha, vec3(.95, .8, .66), dusty) / max(.001, mix(alpha, 1., dusty)); alpha = mix(alpha, 1., dusty); }
    if (thick > .004) {
      float through = max(.05, abs(slant)), solid = 1. - exp(-thick / through), sun = abs(dot(uSun, uPole));
      // Seen from the side the Sun is on, thick ice is brightest. From the other, only what is thin enough lets light by.
      bool sunny = dot(uSun, uPole) * -dot(c, uPole) > 0.;
      float shine = sunny ? .42 + .58 * smoothstep(.05, 1.3, thick) : .12 + .75 * exp(-thick / max(.12, sun) * .22) * smoothstep(.0, .12, thick);
      vec3 tone = mix(mix(vec3(.62, .55, .5), vec3(.98, .9, .74), smoothstep(.1, 1.2, thick)), vec3(.5, .52, .56), uSoot);
      // The planet's own shadow lies across them.
      vec3 q = squash(at), w = squash(uSun);
      float b = dot(q, w), near = length(q - w * b / dot(w, w));
      float dark = b < 0. ? smoothstep(1.004, .996, near) : 0.;
      vec3 seen = mix(tone * shine, vec3(.05, .05, .1), dark * .93);
      // From close by, the sheet breaks up into ice.
      float grain = noise3(at * 260.) * .5 + noise3(at * 90.) * .5, close = smoothstep(.5, .05, t);
      seen *= 1. + (grain - .5) * .9 * close;
      solid = mix(solid, solid * smoothstep(.3, .62, grain + solid * .45), close);
      colour = mix(colour * alpha, seen, solid) / max(.001, mix(alpha, 1., solid));
      alpha = mix(alpha, 1., solid);
    }
  }
  if (alpha < .004) discard;
  gl_FragColor = vec4(colour, alpha);
}`;

/** The rings from the inner edge out: optical depth over 3 in the red, with ringlets painted in; and in the green, dust too thin to have any. */
function ringTexture({ rings }) {
  if (!rings.length) return new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const from = rings[0].from, to = rings.at(-1).to, data = new Uint8Array(ACROSS * 4);
  let state = 77, slow = 0, quick = 0;
  const roll = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296) - 0.5;
  for (let i = 0; i < ACROSS; i++) {
    // Some rings are narrower than one step of this: each step has its share of whatever lies in it.
    const wide = (to - from) / ACROSS, low = from + i * wide, share = (x) => Math.max(0, Math.min(x.to, low + wide) - Math.max(x.from, low)) / wide;
    const dense = rings.reduce((sum, x) => sum + x.thick * share(x), 0), dust = rings.reduce((most, x) => (x.thick > 0 && x.thick <= 1e-4 ? Math.max(most, share(x) * (1 + Math.log10(x.thick / 1e-4) / 4)) : most), 0);
    slow += (roll() * 3 - slow) * 0.03; quick += (roll() * 2 - quick) * 0.35;
    // The outer edge of C and the inner of B run into one another, as they do in every picture.
    const thick = dense * clamp(1 + slow * 1.1 + quick * 0.5, 0.25, 1.75);
    data.set([Math.round(clamp(thick / 3) * 255), Math.round(dust * 255), 0, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, ACROSS, 1, THREE.RGBAFormat);
  Object.assign(map, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return map;
}

export class Planet {
  constructor(facts, scene) {
    const v3 = (v) => ({ value: new THREE.Vector3(...(v ?? [0, 0, 0])) });
    this.facts = facts;
    this.look = PAINTS[facts.name];
    this.rings = ringTexture(facts);
    this.map = new THREE.DataTexture(new Uint8Array([140, 128, 0, 255]), 1, 1); // until the real one is here
    this.map.needsUpdate = true;
    /** Settles when its face is ready to be seen. */
    this.ready = MAPS[facts.kind] ? this.#fetch(MAPS[facts.kind]) : Promise.resolve();
    this.reach = Math.max(facts.equator, facts.rings.at(-1)?.to ?? 0);
    this.uniforms = { uCentre: v3(), uSun: v3(), uPole: v3(facts.pole), uAcross: v3(facts.meridian), uKind: { value: KINDS.indexOf(facts.kind) }, uMap: { value: this.map },
      uGlow: { value: new THREE.Vector4(...(GLOW[facts.kind] ?? [0, 0, 0, 0])) }, uSoot: { value: facts.kind === 'saturn' ? 0 : 1 }, uTone: { value: Array.from({ length: MOONS }, (_, i) => new THREE.Vector3(...(TONES[facts.moons[i]?.name] ?? [0.93, 0.93, 0.9]))) },
      uEquator: { value: facts.equator }, uPoles: { value: facts.poles }, uPixel: { value: 0.001 }, uInner: { value: facts.rings[0]?.from ?? 0 }, uOuter: { value: facts.rings.at(-1)?.to ?? 0 }, uRings: { value: this.rings },
      uMoon: { value: Array.from({ length: MOONS }, () => new THREE.Vector4()) }, uAlbedo: { value: Array.from({ length: MOONS }, (_, i) => facts.moons[i]?.albedo ?? 0) } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: RAY_VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); // far off
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), this.material); // among its moons
    for (const m of [this.card, this.dome]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  }

  async #fetch(name) {
    try {
      const map = await new THREE.TextureLoader().loadAsync(new URL(`../../data/faces/${name}.png`, import.meta.url).href);
      if (this.gone) return map.dispose();
      Object.assign(map, { wrapS: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
      this.map.dispose();
      this.uniforms.uMap.value = this.map = map;
    } catch { /* it stays plain, and can still be flown to */ }
  }

  /** Places it for this frame. `pixel` is the angle one pixel covers; `order` when it is painted. */
  place({ direction, distance, away, facts }, { pixel, order }) {
    const u = this.uniforms, near = distance < 60;
    if (facts !== this.facts) { this.facts = facts; u.uAcross.value.set(...facts.meridian); } // another day: it has turned, and its moons have moved
    // Never smaller than can be seen: from the Sun it would be a hundredth of a pixel, and in truth it is a bright point.
    const far = Math.min(distance, 1 / (pixel * 2.2));
    u.uCentre.value.set(...direction).multiplyScalar(far);
    u.uSun.value.set(...away);
    u.uPixel.value = pixel;
    this.facts.moons.forEach((m, i) => { if (i < MOONS) u.uMoon.value[i].set(m.at[0], m.at[1], m.at[2], near ? m.radius : 0).add(new THREE.Vector4(...u.uCentre.value.toArray(), 0)); });
    this.card.visible = !near;
    this.dome.visible = near;
    this.card.renderOrder = this.dome.renderOrder = order;
    if (!near) {
      this.card.position.set(...direction).multiplyScalar(10);
      this.card.lookAt(0, 0, 0);
      this.card.scale.setScalar(10 * Math.tan(Math.asin(Math.min(0.9, (this.reach * 1.1) / far))) * 1.05);
    }
  }

  hide() { this.card.visible = this.dome.visible = false; }
  dispose() { this.gone = true; for (const m of [this.card, this.dome]) { m.geometry.dispose(); m.removeFromParent(); } this.material.dispose(); this.rings.dispose(); this.map.dispose(); }
}
