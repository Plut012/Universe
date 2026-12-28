// The slow part of a star's face, painted once into a cube and shared by every star.
//   r, g, b  how far each point is from the nearest seam between cells, at three sizes of cell
//   a        a soft blotch, for spots, streamers and drifting gas
// Seams are stored as distances, so a hard edge cut from them stays crisp however close the ship comes.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';

export const RAY_VERTEX = /* glsl */ `
varying vec3 vRay;
void main() {
  vRay = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vRay, 1.);
  gl_Position.z = gl_Position.w * .998;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vRay;
${NOISE}
float seam(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 9., b = 9.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z), c = i + g;
    vec3 o = g + vec3(hash3(c), hash3(c + 17.3), hash3(c + 41.7)) - f;
    float d = dot(o, o);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(b) - sqrt(a);
}
void main() {
  vec3 d = normalize(vRay);
  gl_FragColor = vec4(seam(d * 3.1) * 1.3, seam(d * 8.3 + 5.) * 1.3, seam(d * 23. + 9.) * 1.3, fbm3(d * 2.7 + 3.));
}`;

export function bakeCells(renderer, size = 1024) {
  const scene = new THREE.Scene(), geometry = new THREE.BoxGeometry(2, 2, 2);
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: RAY_VERTEX, fragmentShader: FRAGMENT });
  scene.add(new THREE.Mesh(geometry, material));
  const target = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const keep = renderer.getRenderTarget();
  new THREE.CubeCamera(0.1, 10, target).update(renderer, scene);
  renderer.setRenderTarget(keep);
  geometry.dispose();
  material.dispose();
  return target;
}
