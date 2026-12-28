// Puts a frame together: sky, window glass, inked cabin, lamp halos.
//
// Outlines are found from the cabin's surface buffer rather than drawn as swollen copies of each
// mesh, so creases and seams get a line as well as silhouettes, and all lines share one weight.
import * as THREE from 'three';
import { NOISE } from './noise.glsl.js';

const FRAGMENT = /* glsl */ `
uniform sampler2D uPaint, uSurface;
uniform vec2 uPixel;
uniform float uWeight;
uniform vec3 uInk;
varying vec2 vUv;
${NOISE}
vec4 surface(vec2 uv) { vec4 s = textureLod(uSurface, uv, 0.); if (s.z < .02) s.w = 60.; return s; }
void main() {
  vec4 paint = texture2D(uPaint, vUv);
  // Most of the cabin is flat paint. Four looks round say so, and nothing more need be asked of it.
  vec4 middle = surface(vUv);
  float busy = 0.;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.5707963 + .39;
    vec2 off = vec2(cos(a), sin(a)) * uPixel * uWeight * 1.45;
    vec4 one = surface(vUv + off), two = surface(vUv - off);
    busy += step(.004, abs(one.z - middle.z)) + step(.09, distance(one.xy, middle.xy)) + step(.01, abs(one.w + two.w - 2. * middle.w) / middle.w);
  }
  if (busy == 0.) { gl_FragColor = paint; return; }
  // The hand wavers a little.
  vec2 cell = gl_FragCoord.xy * uPixel.y * 26.;
  vec2 waver = (vec2(noise3(vec3(cell, 1.)), noise3(vec3(cell, 9.))) - .5) * uPixel * uWeight * .9;
  vec2 uv = vUv + waver;
  vec4 here = surface(uv);
  float outline = 0., crease = 0., step_ = 0.;
  vec4 ring[8];
  float bright = step(1., here.z), dull = 1. - bright;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7853982 + .39;
    ring[i] = surface(uv + vec2(cos(a), sin(a)) * uPixel * uWeight);
    float same = step(abs(ring[i].z - here.z), .004);
    outline += 1. - same;
    bright = max(bright, step(1., ring[i].z));
    dull = max(dull, 1. - step(1., ring[i].z));
    crease += smoothstep(.09, .2, distance(ring[i].xy, here.xy)) * same;
  }
  // A step in depth within one part. Comparing both sides ignores surfaces that merely slope.
  for (int i = 0; i < 4; i++) step_ = max(step_, smoothstep(.012, .03, abs(ring[i].w + ring[i + 4].w - 2. * here.w) / here.w));
  float line = max(smoothstep(.6, 3., outline), max(smoothstep(1.4, 3.8, crease) * .85, step_ * .9));
  float cover = max(paint.a, line);
  gl_FragColor = vec4(mix(paint.rgb, mix(uInk, vec3(1., .93, .68), bright * dull) * cover, line), cover);
}`;

export class Inker {
  constructor(renderer) {
    this.renderer = renderer;
    // No multisampling: ink covers nearly every edge, and extra pixels buy more than extra samples.
    this.target = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType });
    const [paint, surface] = this.target.textures;
    paint.type = THREE.UnsignedByteType;
    surface.minFilter = surface.magFilter = THREE.NearestFilter;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uPaint: { value: paint }, uSurface: { value: surface }, uPixel: { value: new THREE.Vector2() },
        uWeight: { value: 1.5 }, uInk: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: FRAGMENT,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    // Marks where the cabin hides the sky, so the sky is only painted where it shows.
    this.maskMaterial = new THREE.ShaderMaterial({
      uniforms: { uPaint: { value: paint } }, depthTest: false, depthWrite: true, colorWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, -1., 1.); }',
      fragmentShader: 'uniform sampler2D uPaint; varying vec2 vUv; void main(){ if (texture2D(uPaint, vUv).a < .999) discard; gl_FragColor = vec4(0.); }',
    });
    // The outside is painted smaller than the cabin and laid in behind it: it is most of the work, and
    // has no lettering or fine line to lose.
    this.outside = new THREE.WebGLRenderTarget(4, 4);
    this.skyScale = 1;
    this.copyMaterial = new THREE.ShaderMaterial({
      uniforms: { uFrom: { value: this.outside.texture } }, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D uFrom; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(uFrom, vUv).rgb, 1.); }',
    });
    this.scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.quad = quad;
    this.scene.add(quad);
    this.camera = new THREE.Camera();
  }

  setSize(width, height) {
    this.target.setSize(width, height);
    this.size = [width, height];
    this.setSkyScale(this.skyScale);
    this.material.uniforms.uPixel.value.set(1 / width, 1 / height);
    this.material.uniforms.uWeight.value = Math.max(1.1, (height / 720) * 1.35);
  }

  /** How finely the outside is painted, against the cabin: 1 the same, 0.5 half as many pixels each way. */
  setSkyScale(scale) {
    this.skyScale = scale;
    this.skySize = this.size.map((v) => Math.max(1, Math.round(v * scale)));
    this.outside.setSize(...(scale < 1 ? this.skySize : [4, 4]));
  }

  render(look, sky, camera) {
    const r = this.renderer;
    look.light(camera);
    r.setRenderTarget(this.target);
    r.clear();
    r.render(look.cabin, camera);
    const small = this.skyScale < 1;
    if (small) {
      r.setRenderTarget(this.outside);
      r.clear();
      this.pass(this.maskMaterial);
      sky.render(r);
    }
    r.setRenderTarget(null);
    r.clear();
    this.pass(this.maskMaterial);
    if (small) this.pass(this.copyMaterial); else sky.render(r);
    r.render(look.glass, camera);
    this.material.uniforms.uInk.value.copy(look.ink);
    this.pass(this.material);
    r.render(look.halo, camera);
  }

  pass(material) {
    this.quad.material = material;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.maskMaterial.dispose();
    this.outside.dispose();
    this.copyMaterial.dispose();
    this.quad.geometry.dispose();
  }
}
