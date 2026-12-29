// Lettering and artwork printed on parts: canvas textures drawn in cabin units, origin top left.
import * as THREE from 'three';

const FONTS = {
  Jost: ['jost/Jost.ttf', { weight: '100 900' }],
  'Grand Hotel': ['grandhotel/GrandHotel-Regular.ttf'],
  'Courier Prime': ['courierprime/CourierPrime-Bold.ttf', { weight: '700' }],
  'Barlow Condensed': ['barlowcondensed/BarlowCondensed-Bold.ttf', { weight: '700' }],
  'Saira Stencil One': ['sairastencilone/SairaStencilOne-Regular.ttf'],
  Federo: ['federo/Federo-Regular.ttf'],
};

export async function loadFonts(base = new URL('../../vendor/fonts/', import.meta.url)) {
  await Promise.all(Object.entries(FONTS).map(async ([name, [file, how]]) => {
    const f = new FontFace(name, `url("${new URL(file, base)}")`, how);
    document.fonts.add(await f.load());
  }));
}

/**
 * A printed texture `w` by `h` units. `draw(pen, w, h)` gets a 2D context scaled to units, with
 * helpers. Call `redraw()` when what it shows has changed.
 */
export function printed(w, h, draw, { density = 190 } = {}) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(density, 4096 / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const pen = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.NoColorSpace;

  pen.text = (string, x, y, { size = 0.2, font = 'Jost', weight = '', align = 'center', base = 'middle', fill = null, spacing = 0, turn = 0, max = undefined } = {}) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    // Fonts are set large and scaled down, since browsers round tiny sizes.
    pen.scale(size / 100, size / 100);
    pen.font = `${weight} 100px "${font}"`;
    pen.letterSpacing = `${spacing * 100}px`;
    pen.textAlign = align;
    pen.textBaseline = base;
    if (fill) pen.fillStyle = fill;
    const shift = align === 'center' ? spacing * 50 : 0, most = max && (max / size) * 100;
    pen.fillText(string, shift, 0, most);
    // Where the ink went, so that a test can tell whether two words collide or one is cut off.
    const m = pen.measureText(string), t = pen.getTransform(), squeeze = most ? Math.min(1, most / m.width) : 1;
    texture.words.push({ text: string, left: (t.e + t.a * (shift - m.actualBoundingBoxLeft * squeeze)) / scale, right: (t.e + t.a * (shift + m.actualBoundingBoxRight * squeeze)) / scale,
      top: (t.f - t.d * m.actualBoundingBoxAscent) / scale, bottom: (t.f + t.d * m.actualBoundingBoxDescent) / scale });
    pen.restore();
  };
  pen.width = (string, { size = 0.2, font = 'Jost', weight = '', spacing = 0 } = {}) => {
    pen.save();
    pen.font = `${weight} 100px "${font}"`;
    pen.letterSpacing = `${spacing * 100}px`;
    const m = pen.measureText(string).width;
    pen.restore();
    return (m * size) / 100;
  };
  /** Splits text into lines no wider than `max`. */
  pen.wrap = (string, max, how) => {
    const lines = [''];
    for (const word of string.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (pen.width(next, how) > max && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
    }
    return lines;
  };
  pen.line = (points, width, stroke) => {
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.lineWidth = width;
    if (stroke) pen.strokeStyle = stroke;
    pen.stroke();
  };
  pen.disc = (x, y, r, fill) => {
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    if (fill) pen.fillStyle = fill;
    pen.fill();
  };

  texture.redraw = () => {
    texture.words = [];
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    draw(pen, w, h);
    texture.needsUpdate = true;
  };
  texture.redraw();
  return texture;
}

/** A repeatable scatter of numbers, so wear and grain land in the same place each time. */
export function scatter(seed) {
  let s = seed * 9301 + 49297;
  return (lo = 0, hi = 1) => {
    s = (s * 16807) % 2147483647;
    return lo + (s / 2147483647) * (hi - lo);
  };
}
