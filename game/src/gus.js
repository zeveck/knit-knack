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
// The seasonal hats (knit-knack #9, central-park-pigeon #71) go the same way, a cookie each: kk_gus_hat_<daisy|straw|acorn|santa>.
// kk_gus_hat_* value (URI-encoded):  2.<W>.<H>.<yarns>.<trim>.<rows>
//   W, H     stitches round the widest round and rounds knit (24..72, 6..40); no join or gather
//   yarns    as above
//   trim     the slot letter of the pom-pom (or the acorn, the daisies' petals)
//   rows     the rounds from the cast-on up, joined by '-': each a run-length list (A12B4…) of W stitches, a round narrower
//            than W stretched to it; '*' = the same as the round before. Kept under 900 characters: a hat with more colour
//            changes than that sends each round in its commonest yarn.
// The full contract: design/CHANGE_5.md, CHANGE_6.md.

import * as S from './state.js';
import { recordChart } from './render.js';
import { normYarn } from './yarn.js';

export const GUS_PATTERN = 'gus-scarf';
/** The hats' patterns, by the name Central Park Pigeon knows each by, and what each brings. */
export const GUS_HATS = { 'gus-hat-daisy': 'daisy', 'gus-hat-straw': 'straw', 'gus-hat-acorn': 'acorn', 'gus-hat-santa': 'santa' };
export const GUS_PATTERNS = [GUS_PATTERN, ...Object.keys(GUS_HATS)];
export const isGus = (id) => GUS_PATTERNS.includes(id);
const hatCookie = (id) => 'kk_gus_hat_' + GUS_HATS[id];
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
  return cppPlayer() || GUS_PATTERNS.some((id) => !!s.pieces[S.pieceId(id)] || s.finishedPatterns.includes(id));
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

/** A finished hat → its cookie value, from the stitches as knit. */
export function encodeHat(gal, pattern) {
  const chart = recordChart(gal, pattern), W = chart.width, steps = new Set((pattern.steps || []).map((s) => s.row));
  const yarns = [];
  const slot = (h) => {
    let k = yarns.indexOf(h);
    if (k < 0 && yarns.length < 8) { yarns.push(h); k = yarns.length - 1; }
    if (k < 0) { const a = rgb(h); let bd = Infinity; yarns.forEach((q, j) => { const b = rgb(q), d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < bd) { bd = d; k = j; } }); }
    return k;
  };
  // the pom-pom's (or acorn's, or petals') yarn: the piece's own for that slot; its place among the 8 comes first
  const t = pattern.touch?.slot || 'B', ty = gal.slots?.[t] || normYarn(pattern.slots[t]), trim = String.fromCharCode(65 + slot(hex6(ty.color)));
  const rows = [];
  for (let r = 1; r <= chart.height; r++) {
    if (steps.has(r)) continue;
    const st = [];
    for (let c = 0; c < W; c++) { const i = chart.indexOf(r, c), y = i >= 0 ? gal.yarns[i] : null; if (y) st.push(slot(hex6(y.color))); }
    if (st.length) rows.push(Array.from({ length: W }, (_, c) => st[Math.floor(((c + 0.5) * st.length) / W)]));
  }
  const H = rows.length;
  if (!(W >= 24 && W <= 72 && H >= 6 && H <= 40)) return null;
  const L = (k) => String.fromCharCode(65 + k);
  const code = (list) => { let prev = null; return list.map((row) => { let s = '', n = 0; row.forEach((k, i) => { n++; if (row[i + 1] !== k) { s += L(k) + (n > 1 ? n : ''); n = 0; } }); const out = s === prev ? '*' : s; prev = s; return out; }).join('-'); };
  let body = code(rows);
  if (body.length > 900) body = code(rows.map((row) => { const n = {}; for (const k of row) n[k] = (n[k] || 0) + 1; const k = +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return row.map(() => k); }));
  return `2.${W}.${H}.${yarns.join('-')}.${trim}.${body}`;
}

/** Write (or renew) every finished hat's cookie; a hat this save has none of is cleared. */
export function sendGusHats() {
  const out = {};
  for (const id of Object.keys(GUS_HATS)) {
    const gal = latestGus(id), p = gal && S.patternById(id), name = hatCookie(id);
    try {
      if (!p) { if (readCookie(name) != null) document.cookie = `${name}=${cookieAttrs().replace(/Max-Age=\d+/, 'Max-Age=0')}`; continue; }
      const v = encodeHat(gal, p);
      if (v) { document.cookie = `${name}=${encodeURIComponent(v)}${cookieAttrs()}`; out[GUS_HATS[id]] = v; }
    } catch (e) { console.warn('gus hat', id, e); }
  }
  return out;
}
/** Everything knit for the pigeons (at boot, and as one is finished). */
export function sendGus() { sendGusScarf(); sendGusHats(); }

/** The latest finished piece of a pattern in this save (or null). */
function latestGus(id) {
  const list = S.get().gallery.filter((g) => g.pattern === id);
  return list.length ? list.reduce((a, b) => (b.finished > a.finished ? b : a)) : null;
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
export const gusSent = (id) => readCookie(id === GUS_PATTERN ? SCARF_COOKIE : hatCookie(id)) != null;

/** Debug: what the crossover sees. */
export const gusDebug = () => ({ player: readCookie(PLAYER_COOKIE), scarf: readCookie(SCARF_COOKIE), hats: Object.fromEntries(Object.keys(GUS_HATS).map((id) => [GUS_HATS[id], readCookie(hatCookie(id))])), offered: gusOffered() });
