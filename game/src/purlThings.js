// purlThings.js — the cat's collar and bell, drawn in code at her neck (basket in scene.js, Doll Shelf in worn.js).
// g is already translated to the neck anchor (the chin line) and rotated; r is the anchor's size
// (62 sprite px at scale 1). The collar is a band seen from the front: it hugs the neck under the chin
// at full width, thins toward the sides as it wraps round out of sight, and has a gold ring at the front
// where the bell hangs.

const C = { hi: '#cf5468', mid: '#a8293d', lo: '#6e1726', edge: '#4a0e19', stitch: 'rgba(255,214,220,0.8)' };

// opts: {flat: 0..1 how much flatter the curve (a chin resting on the chest), fur: '#rrggbb' the coat
// just above the collar, for tufts that hang over its top edge so it sits under the cheeks}
export function drawPurlThings(g, r, things, opts = {}) {
  const collar = things.includes('collar'), bell = things.includes('bell');
  if (!collar && !bell) return;
  g.save();
  // the band's centerline is the lower half of an ellipse; its top and bottom edges are ellipses with the
  // same width and more or less depth, so the band is thickest at the front and thins at the sides
  const rx = r * 1.22, ry = r * 0.3 * (1 - (opts.flat || 0)), cy = r * 0.06 - ry; // front of the band just below the anchor
  const h = r * 0.3; // band depth at the front
  const a0 = Math.PI * 0.035, a1 = Math.PI - a0;
  const ringY = cy + ry + h * 0.5; // the band's bottom edge, at the front
  if (collar) {
    const band = () => {
      g.beginPath();
      g.ellipse(0, cy, rx, ry + h / 2, 0, a0, a1);         // bottom edge, left to right along the front
      g.ellipse(0, cy, rx, ry - h / 2, 0, a1, a0, true);  // top edge, back again
      g.closePath();
    };
    // a soft shadow on the fur under it
    g.save();
    g.shadowColor = 'rgba(60,20,30,0.35)'; g.shadowBlur = r * 0.12; g.shadowOffsetY = r * 0.05;
    g.fillStyle = C.lo; band(); g.fill();
    g.restore();
    // round: light on its top edge, dark on its bottom edge
    const gr = g.createLinearGradient(0, cy + ry - h / 2, 0, cy + ry + h / 2);
    gr.addColorStop(0, C.hi); gr.addColorStop(0.45, C.mid); gr.addColorStop(1, C.lo);
    g.fillStyle = gr; band(); g.fill();
    // darker where it turns away round the sides
    g.save(); band(); g.clip();
    const side = g.createLinearGradient(-rx, 0, rx, 0);
    side.addColorStop(0, 'rgba(40,6,14,0.75)'); side.addColorStop(0.28, 'rgba(40,6,14,0)');
    side.addColorStop(0.72, 'rgba(40,6,14,0)'); side.addColorStop(1, 'rgba(40,6,14,0.75)');
    g.fillStyle = side; g.fillRect(-rx, cy - ry - h, rx * 2, (ry + h) * 2);
    g.restore();
    // edge line
    g.strokeStyle = C.edge; g.lineWidth = Math.max(0.6, r * 0.025); band(); g.stroke();
    // a row of running stitches along the middle, across the front only
    g.save();
    g.strokeStyle = C.stitch; g.lineWidth = Math.max(0.6, r * 0.03); g.lineCap = 'round';
    g.setLineDash([r * 0.08, r * 0.07]);
    g.beginPath(); g.ellipse(0, cy, rx * 0.985, ry, 0, Math.PI * 0.16, Math.PI * 0.84); g.stroke();
    g.restore();
    // fur from the cheeks and chin hanging over its top edge
    if (opts.fur) {
      g.save();
      g.strokeStyle = opts.fur; g.lineCap = 'round';
      const n = 34;
      for (let i = 0; i < n; i++) {
        const j = ((i * 37) % 17) / 17; // a fixed scatter, so it doesn't flicker
        const t = a0 + (a1 - a0) * ((i + j) / n);
        const x = rx * Math.cos(t), y = cy + (ry - h / 2) * Math.sin(t); // a point on the top edge
        const len = h * (0.18 + j * 0.42) * (0.5 + 0.5 * Math.sin(t));
        const lean = (j - 0.5) * r * 0.06 + Math.cos(t) * r * 0.05;
        g.globalAlpha = 0.45 + j * 0.4;
        g.lineWidth = Math.max(0.6, r * (0.018 + j * 0.018));
        g.beginPath(); g.moveTo(x - lean * 0.5, y - len * 0.7); g.quadraticCurveTo(x, y, x + lean, y + len * 0.5); g.stroke();
      }
      g.restore();
    }
    // the gold ring at the front
    const rr = r * 0.11;
    g.save();
    g.lineWidth = Math.max(1, r * 0.055); g.strokeStyle = '#7a5410';
    g.beginPath(); g.arc(0, ringY, rr, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(0.6, r * 0.03); g.strokeStyle = '#f0c95a';
    g.beginPath(); g.arc(0, ringY, rr, Math.PI * 0.9, Math.PI * 2.1); g.stroke();
    g.restore();
  }
  if (bell) {
    const br = r * 0.2;
    const by = collar ? ringY + r * 0.11 + br * 0.8 : r * 0.18; // hangs from the ring
    const gr = g.createRadialGradient(-br * 0.35, by - br * 0.35, 0, 0, by, br);
    gr.addColorStop(0, '#fff3b8'); gr.addColorStop(0.5, '#e6b83e'); gr.addColorStop(1, '#8a6410');
    g.fillStyle = gr; g.beginPath(); g.arc(0, by, br, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5a3d08'; g.lineWidth = Math.max(1, br * 0.15);
    g.beginPath(); g.moveTo(-br * 0.5, by + br * 0.25); g.lineTo(br * 0.5, by + br * 0.25); g.stroke();
  }
  g.restore();
}

// the coat's color at (x, y) in an image's own pixels (the cat sprite, already in her coat), cached
const furCache = new WeakMap();
export function furAt(img, x, y) {
  if (!img) return null;
  const key = `${x},${y}`;
  let m = furCache.get(img);
  if (!m) { m = new Map(); furCache.set(img, m); }
  if (m.has(key)) return m.get(key);
  let col = null;
  try {
    const c = document.createElement('canvas'); c.width = 5; c.height = 5;
    const cg = c.getContext('2d', { willReadFrequently: true });
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (w && h) {
      cg.drawImage(img, x - 2, y - 2, 5, 5, 0, 0, 5, 5);
      const d = cg.getImageData(0, 0, 5, 5).data;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      if (n) col = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
    }
  } catch { col = null; }
  m.set(key, col);
  return col;
}
