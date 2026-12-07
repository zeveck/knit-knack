// gus.js — the Central Park Pigeon crossover (zeveck/central-park-pigeon #58).
//
// The two games are on different sites (knitknack.synapticnoise.com, centralparkpigeon.synapticnoise.com), so they
// talk through two small cookies on the parent domain (host-only on localhost, where cookies are shared across ports):
//
//   cpp_player=1        written by Central Park Pigeon when this browser plays it. Read here: the free pattern
//                       "A Scarf for Gus" (patterns.js EXTRAS) appears in the book's For Gus tab.
//   kk_gus_scarf=<v>    written here when a Scarf for Gus is finished (the latest one), and rewritten every time the
//                       game opens (Safari keeps a script-written cookie only 7 days). Central Park Pigeon reads it and
//                       Gus wears that scarf, stitch for stitch in the yarns you knit it in.
//
// kk_gus_scarf value (URI-encoded):  1.<W>.<H>.<yarns>.<cells>
//   W, H     the chart's width (stitches) and height (rows), 4..40 and 2..200, W*H <= 3000
//   yarns    each colour slot's yarn A, B, C… as 6-digit hex without '#', joined by '-' (1..8)
//   cells    W*H slot letters, the cast-on (bottom) row first, each row left to right as seen from the front
// The full contract: design/CHANGE_5.md.

import * as S from './state.js';
import { recordChart } from './render.js';

export const GUS_PATTERN = 'gus-scarf';
const PLAYER_COOKIE = 'cpp_player', SCARF_COOKIE = 'kk_gus_scarf';
const PARENT = 'synapticnoise.com';
const YEAR = 365 * 24 * 3600;

function cookieAttrs() {
  const h = location.hostname;
  const dom = h === PARENT || h.endsWith('.' + PARENT) ? `; Domain=${PARENT}` : '';
  return `${dom}; Path=/; Max-Age=${2 * YEAR}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}
function readCookie(name) {
  try {
    for (const part of (document.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
    }
  } catch { /* cookies off */ }
  return null;
}

/** This browser plays Central Park Pigeon. */
export const cppPlayer = () => readCookie(PLAYER_COOKIE) === '1';

/** Offer the pattern: a Central Park Pigeon player, or anyone who already started or knit one (so it never strands). */
export function gusOffered() {
  const s = S.get();
  return cppPlayer() || !!s.pieces[S.pieceId(GUS_PATTERN)] || s.finishedPatterns.includes(GUS_PATTERN);
}

const hex6 = (c) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
  if (m) return m[1].toLowerCase();
  const m3 = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(c || '').trim());
  return m3 ? (m3[1] + m3[1] + m3[2] + m3[2] + m3[3] + m3[3]).toLowerCase() : 'efe4cf';
};
const rgb = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];

/** A finished Scarf for Gus (a gallery record) → the cookie value, from the stitches as knit (every yarn change). */
export function encodeScarf(gal, pattern) {
  const chart = recordChart(gal, pattern);
  const W = chart.width, H = chart.height;
  if (!(W >= 4 && W <= 40 && H >= 2 && H <= 200 && W * H <= 3000)) return null;
  const yarns = [], cells = [];
  for (let r = 1; r <= H; r++) {
    for (let c = 0; c < W; c++) {
      const i = chart.indexOf(r, c);
      const y = i >= 0 ? gal.yarns[i] : null;
      const h = hex6(y ? y.color : gal.castOn && gal.castOn.color);
      let k = yarns.indexOf(h);
      if (k < 0) {
        if (yarns.length < 8) { yarns.push(h); k = yarns.length - 1; }
        else {   // more than 8 colours: the nearest of the first 8
          const [r0, g0, b0] = rgb(h);
          let best = 0, bd = Infinity;
          yarns.forEach((q, j) => { const [r1, g1, b1] = rgb(q); const d = (r1 - r0) ** 2 + (g1 - g0) ** 2 + (b1 - b0) ** 2; if (d < bd) { bd = d; best = j; } });
          k = best;
        }
      }
      cells.push(String.fromCharCode(65 + k));
    }
  }
  return `1.${W}.${H}.${yarns.join('-')}.${cells.join('')}`;
}

/** The latest finished Scarf for Gus in this save (or null). */
export function latestGusScarf() {
  const list = S.get().gallery.filter((g) => g.pattern === GUS_PATTERN);
  return list.length ? list.reduce((a, b) => (b.finished > a.finished ? b : a)) : null;
}

/** Write (or renew) kk_gus_scarf from the latest finished Scarf for Gus. Returns the value written, or null.
 *  A save with none (a fresh start, "Start over") clears the cookie: Gus only gets a scarf this save has. */
export function sendGusScarf() {
  const gal = latestGusScarf();
  const p = gal && S.patternById(GUS_PATTERN);
  if (!p) { if (readCookie(SCARF_COOKIE) != null) try { document.cookie = `${SCARF_COOKIE}=${cookieAttrs().replace(/Max-Age=\d+/, 'Max-Age=0')}`; } catch { /* cookies off */ } return null; }
  let v = null;
  try { v = encodeScarf(gal, p); } catch (e) { console.warn('gus scarf', e); return null; }
  if (!v) return null;
  try { document.cookie = `${SCARF_COOKIE}=${encodeURIComponent(v)}${cookieAttrs()}`; } catch { return null; }
  return v;
}

/** The cookie as it stands (the finish screen promises Gus the scarf only if it was written). */
export const gusScarfSent = () => readCookie(SCARF_COOKIE) != null;

/** Debug: what the crossover sees. */
export const gusDebug = () => ({ player: readCookie(PLAYER_COOKIE), scarf: readCookie(SCARF_COOKIE), offered: gusOffered() });
