// Geometry for equipment. Units are roughly 10 cm. Parts face +Z, towards the seat.
import * as THREE from 'three';

/**
 * Which rows of a table of whole numbers are alike: `of` has a number for each row, the same for rows that are alike, counted up as new ones are
 * met; `first` has the row each number was first met at. (Every part of the cabin goes through here as you sit down, so it makes no text of them.)
 */
function alike(table, wide) {
  const n = table.length / wide, of = new Uint32Array(n), first = [], slots = new Int32Array(2 ** Math.ceil(Math.log2(n * 2 + 2))).fill(-1), last = slots.length - 1;
  for (let i = 0; i < n; i++) {
    let hash = 0;
    for (let k = 0; k < wide; k++) hash = Math.imul(hash ^ table[i * wide + k], 0x9e3779b1) ^ (hash >>> 13);
    let at = (hash ^ (hash >>> 16)) & last;
    for (; slots[at] >= 0; at = (at + 1) & last) { // taken: by one like this, or by another?
      const other = first[slots[at]];
      let k = 0;
      while (k < wide && table[other * wide + k] === table[i * wide + k]) k++;
      if (k === wide) break;
    }
    if (slots[at] < 0) { slots[at] = first.length; first.push(i); }
    of[i] = slots[at];
  }
  return { of, first };
}

/** Smooths normals except across edges sharper than `degrees`, so creases stay crisp and get inked. */
export function creased(geometry, degrees = 32) {
  if (!geometry.attributes.uv) throw new Error('creased() expects uvs');
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const p = g.attributes.position, n = p.count, limit = Math.cos((degrees * Math.PI) / 180);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const places = new Int32Array(n * 3);
  for (let i = 0; i < n * 3; i++) places[i] = Math.round(p.array[i] * 2e3);
  const { of, first } = alike(places, 3), corners = first.map(() => []); // the faces that meet at each corner
  const weighted = new Float64Array(n), unit = new Float64Array(n); // each face's normal, three numbers to a face: as long as its area, and as long as 1
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    b.sub(a).cross(c.sub(a));
    weighted[i] = b.x; weighted[i + 1] = b.y; weighted[i + 2] = b.z;
    b.normalize();
    unit[i] = b.x; unit[i + 1] = b.y; unit[i + 2] = b.z;
    for (let k = 0; k < 3; k++) corners[of[i + k]].push(i);
  }
  const normals = new Float32Array(n * 3), sum = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const own = i - (i % 3), ux = unit[own], uy = unit[own + 1], uz = unit[own + 2];
    let x = 0, y = 0, z = 0;
    for (const f of corners[of[i]]) if (unit[f] * ux + unit[f + 1] * uy + unit[f + 2] * uz > limit) { x += weighted[f]; y += weighted[f + 1]; z += weighted[f + 2]; }
    if (sum.set(x, y, z).lengthSq()) sum.normalize(); else sum.set(ux, uy, uz);
    normals[i * 3] = sum.x; normals[i * 3 + 1] = sum.y; normals[i * 3 + 2] = sum.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return indexed(g);
}

/** Shares identical corners between triangles, which a graphics card draws several times faster. */
function indexed(g) {
  const { position, normal, uv } = g.attributes, all = [position, normal, uv], wide = all.reduce((sum, a) => sum + a.itemSize, 0), table = new Int32Array(position.count * wide);
  let column = 0;
  for (const { array, itemSize } of all) for (let k = 0; k < itemSize; k++, column++) for (let i = 0; i < position.count; i++) table[i * wide + column] = Math.round(array[i * itemSize + k] * 1e4);
  const { of, first } = alike(table, wide);
  for (const [name, a] of Object.entries({ position, normal, uv })) {
    const data = new Float32Array(first.length * a.itemSize);
    first.forEach((from, to) => { for (let k = 0; k < a.itemSize; k++) data[to * a.itemSize + k] = a.array[from * a.itemSize + k]; });
    g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  g.setIndex(Array.from(of));
  g.clearGroups();
  return g;
}

/** Joins geometries, each already placed, into one draw. */
export function merged(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = flat.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const data = new Float32Array(total * size);
    let o = 0;
    for (const g of flat) { data.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  for (const g of new Set([...list, ...flat])) g.dispose();
  return out;
}

export function roundedRect(w, h, r, into = new THREE.Shape(), x = 0, y = 0) {
  const [l, b, R, t] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  into.moveTo(l + r, b).lineTo(R - r, b).absarc(R - r, b + r, r, -Math.PI / 2, 0)
    .lineTo(R, t - r).absarc(R - r, t - r, r, 0, Math.PI / 2)
    .lineTo(l + r, t).absarc(l + r, t - r, r, Math.PI / 2, Math.PI)
    .lineTo(l, b + r).absarc(l + r, b + r, r, Math.PI, Math.PI * 1.5);
  return into;
}
export const roundedHole = (w, h, r, x = 0, y = 0) => roundedRect(w, h, r, new THREE.Path(), x, y);
export const circleHole = (r, x = 0, y = 0) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2);

export function polygon(points) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** A flat part cut from a shape. Its back sits at z = 0 and its face at z = depth. */
export function cut(shape, depth, bevel = 0.04, curves = 14) {
  const b = Math.min(bevel, depth / 2.01);
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b,
    bevelThickness: b, bevelSegments: b > 0.09 ? 3 : 1, curveSegments: curves });
  g.translate(0, 0, b);
  return creased(g);
}
export const slab = (w, h, depth, r = 0.1, bevel = 0.04) => cut(roundedRect(w, h, r), depth, bevel, r > 0.4 ? 14 : 5);

/** A part turned on a lathe. `profile` is [radius, z] pairs from back to front. */
export function turned(profile, segments = 48) {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0), z)), segments);
  g.rotateX(Math.PI / 2);
  return creased(g, 28);
}
export const ring = (outer, inner, depth, bevel = 0.04, segments = 64) =>
  turned([[inner, 0], [outer, 0], [outer, depth - bevel], [outer - bevel, depth], [inner + bevel, depth], [inner, depth - bevel], [inner, 0]], segments);

/** A gripped knob body: a disc with scallops or teeth round its edge. */
export function gripped(radius, depth, count, bite = 0.06, bevel = 0.05) {
  const pts = [], per = 6;
  for (let i = 0; i < count * per; i++) {
    const t = i / (count * per), a = t * Math.PI * 2, w = Math.cos(t * count * Math.PI * 2);
    const r = radius - bite * (0.5 - 0.5 * Math.sign(w) * Math.pow(Math.abs(w), 0.5));
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return cut(new THREE.Shape(pts), depth, bevel, 1);
}

/** A flat printed face with rounded corners. Its texture covers it exactly. */
export function face(w, h, r = 0) {
  if (!r) return new THREE.PlaneGeometry(w, h);
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 12), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  return g;
}
export const discFace = (r, segments = 64) => new THREE.CircleGeometry(r, segments);

/** A bent bar or cable through points. */
export const bar = (points, r, segments = 32, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), segments, r, 10, closed);

/** A straight bar of round section between two points. */
export function rod(a, b, r, sides = 14) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r, r, d.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...from.add(to).multiplyScalar(0.5).toArray());
}

/** Slotted screw heads as one instanced mesh. `places` are [x, y, z] on parts facing +Z. */
export function screws(paint, places, r = 0.075) {
  const g = merged([turned([[r, 0], [r, r * 0.45], [r * 0.7, r * 0.75], [0, r * 0.8]], 14),
    new THREE.BoxGeometry(r * 1.5, r * 0.26, r * 0.3).translate(0, 0, r * 0.78)]);
  const mesh = new THREE.InstancedMesh(g, paint, places.length), m = new THREE.Matrix4();
  places.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeRotationZ((x * 7.3 + y * 3.1) % Math.PI).setPosition(x, y, z)));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
