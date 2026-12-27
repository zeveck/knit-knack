// padplay.js — the whole game on a controller. On the knitting screens ✕ and the four shoulder buttons all
// knit (one press, one stitch, as with keys), so thumbs and fingers can take turns; everywhere else the
// stick or d-pad moves a bright highlight between the screen's own buttons and ✕ presses it. The buttons do
// what their keys and clicks already do: this file sends those, so the screens hardly know about it.
import { pad, padOn, usedInput, onInputChange, button, paintButtons, withButtons } from './gamepad.js';
import { el, currentScreen, openSheetName, closeSheet, go } from './ui.js';
import { openMenu } from './menu.js';
import { catHit } from './scene.js';
import { pet } from './pet.js';
import * as audio from './audio.js';
import * as room from './room.js';

const CONFIRM = 0, BACK = 1, RIP = 2, YARN = 3, L1 = 4, R1 = 5, L2 = 6, R2 = 7, CREATE = 8, OPTIONS = 9, L3 = 10, R3 = 11;
const KNIT = [CONFIRM, L1, R1, L2, R2];
const key = (k, type = 'keydown', code = '', at = document) => at.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true }));
const point = (at, type, x = 0, y = 0) => at.dispatchEvent(new PointerEvent(type, { pointerId: 9001, pointerType: 'mouse', clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
const shown = (e) => !!(e && e.isConnected && e.getClientRects().length);
const screenEl = () => document.querySelector('[data-screen]:not([hidden])');
const reportOpen = () => !!(window.gameReport && window.gameReport.isOpen());

// ---------------------------------------------------------------- where the player is
let osk = null;     // the on-screen keyboard: {box, input, caps}
let lost = null;    // the "Controller disconnected" card
let bar = false;    // on the knitting screens: the highlight is on the buttons
function scopeNow() {
  if (osk && !shown(osk.input)) closeOsk();
  if (osk) return { name: 'osk', root: osk.box };
  if (openSheetName()) return { name: `sheet:${openSheetName()}`, root: document.querySelector('#sheet-layer .sheet') };
  const root = screenEl(), sc = currentScreen();
  const how = root && root.querySelector('.howlong');
  if (how) return { name: 'how', root: how };
  return { name: sc, root };
}
const knitting = (s) => s.name === 'knit' || s.name === 'scarf';

// ---------------------------------------------------------------- the highlight
const FIRST = {
  book: ['.front-btns .btn'], caston: ['.caston-actions .primary'], bag: ['.bag-card.on', '.bag-card'],
  knit: ['.ybtn.active-free', '.ybtn.next', '.ybtn'], scarf: ['.ybtn'],
  gallery: ['.gal-actions .primary', '.peg:not([disabled])', '.bpiece', '.gal-tabs .tab.on'],
  dolls: ['.slot-btn', '.doll-cell'], dress: ['.slot-btn', '.doll-cell'], room: ['.ti', '.rt', '.gal-tabs .tab.on'],
  'sheet:menu': ['.primary'], 'sheet:picker': ['.sw.on', '.sw'], 'sheet:slot': ['.slot-piece.on', '.slot-piece'], 'sheet:stitch': ['.sp-card.on'],
  'sheet:piece': ['.acts .btn'], 'sheet:closer': ['.acts .btn'], 'sheet:tidy': ['.acts .btn'],
  osk: ['[data-k=q]'],
};
const CAN = 'button, input, a[href]';
let cur = null, mem = null;        // the highlighted thing, and how to find it again after a redraw
const memory = new Map();          // what was highlighted on each screen and sheet
const stops = (s) => [...s.root.querySelectorAll(CAN)].filter((e) => !e.disabled && shown(e) && !e.closest('.rbar, .carry, .toast, .chip') && getComputedStyle(e).visibility !== 'hidden');
const sigOf = (e) => { const d = e.dataset || {}; return `${e.tagName}|${[...e.classList].find((c) => !c.startsWith('pad-')) || ''}|${d.id || d.gid || d.key || d.tref || d.doll || d.slot || d.tab || (e.closest('[data-id]') || { dataset: {} }).dataset.id || e.getAttribute('aria-label') || e.textContent}`; };
function light(e, { scroll = true } = {}) {
  if (cur && cur !== e) cur.classList.remove('pad-focus');
  cur = e;
  if (!e) return;
  e.classList.add('pad-focus');
  mem = { sig: sigOf(e), r: e.getBoundingClientRect() };
  if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // in the room the highlight is the page's focus too: that brings up a thing's little bar
  if (currentScreen() === 'room' && !openSheetName()) { if (e.matches('.rt, .ti')) e.focus({ preventScroll: true }); else { room.padDeselect(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } }
}
function unlight() { if (cur) cur.classList.remove('pad-focus'); cur = null; }
// the highlighted thing in this scope: found again if the screen was redrawn, or the nearest of its kind
function focused(s) {
  if (cur && shown(cur) && !cur.disabled && s.root.contains(cur)) return cur;
  unlight();
  const all = stops(s);
  if (!all.length) return null;
  let e = mem && all.find((x) => sigOf(x) === mem.sig);
  if (!e && mem) { const mx = mem.r.x + mem.r.width / 2, my = mem.r.y + mem.r.height / 2; let bd = 220; const kind = mem.sig.split('|', 2).join('|'); for (const x of all) { if (!sigOf(x).startsWith(kind + '|')) continue; const r = x.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - mx, r.y + r.height / 2 - my); if (d < bd) { bd = d; e = x; } } }
  if (!e) for (const q of FIRST[s.name] || []) { e = all.find((x) => x.matches(q)); if (e) break; }
  if (!e) e = all.find((x) => !x.matches('.sheet-x, .icon-btn')) || all[0];
  light(e, { scroll: true });
  return e;
}
// the nearest thing that way: straight ahead first, then off to the side
function nextTo(s, from, dir) {
  const a = from.getBoundingClientRect(), h = dir === 'left' || dir === 'right', sg = dir === 'right' || dir === 'down' ? 1 : -1;
  const lo = (r) => (h ? r.left : r.top), hi = (r) => (h ? r.right : r.bottom), mid = (r) => (lo(r) + hi(r)) / 2;
  const clo = (r) => (h ? r.top : r.left), chi = (r) => (h ? r.bottom : r.right);
  let best = null, bs = Infinity;
  for (const e of stops(s)) {
    if (e === from || from.contains(e) || e.contains(from)) continue;
    const r = e.getBoundingClientRect();
    const ahead = (mid(r) - mid(a)) * sg;
    if (ahead <= 4) continue;
    const edge = sg > 0 ? lo(r) - hi(a) : lo(a) - hi(r);
    const size = Math.min(hi(a) - lo(a), hi(r) - lo(r));
    if (edge < -size * 0.6) continue; // beside it, not past it
    const gap = Math.max(0, clo(r) - chi(a), clo(a) - chi(r));
    const score = Math.max(0, edge) + gap * 2.5 + Math.abs((clo(r) + chi(r)) / 2 - (clo(a) + chi(a)) / 2) * 0.15;
    if (score < bs) { bs = score; best = e; }
  }
  return best;
}
// what scrolls here: around the highlight, else the sheet or screen, else a list in it
function scroller(s, from) {
  const can = (e) => e && e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY);
  for (let e = from || s.root; e && e !== document.body; e = e.parentElement) if (can(e)) return e;
  return [s.root, ...s.root.querySelectorAll('*')].find(can) || null;
}
function move(s, dir) {
  const was = cur && shown(cur) && s.root.contains(cur);
  const f = focused(s);
  if (!f) { const sc = scroller(s); if (sc && (dir === 'up' || dir === 'down')) sc.scrollBy(0, dir === 'up' ? -120 : 120); return; }
  if (!was) return; // it just appeared: that was the move
  if (f.type === 'range' && (dir === 'left' || dir === 'right')) {
    const big = (+f.max - +f.min) / 20;
    f.value = String(+f.value + (dir === 'right' ? big : -big));
    f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const n = nextTo(s, f, dir);
  if (n) light(n);
  else if (dir === 'up' || dir === 'down') { const sc = scroller(s, f); if (sc) sc.scrollBy({ top: dir === 'up' ? -140 : 140, behavior: 'smooth' }); }
}
function press(s, e) {
  if (!e) return;
  if (e.tagName === 'INPUT' && e.type === 'text') { openOsk(e); return; }
  if (e.tagName === 'INPUT') return;
  e.click();
}

// ---------------------------------------------------------------- an on-screen keyboard (a cat's name, a piece's name, RESET)
function openOsk(input) {
  const rows = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm-&!'];
  const box = el('div', { class: 'pad-osk' }, el('div', { class: 'osk-text' }));
  for (const r of rows) box.append(el('div', { class: 'osk-row' }, [...r].map((c) => el('button', { type: 'button', 'data-k': c, text: c, onclick: () => type(c) }))));
  const b = (pb, label, fn, cls = '') => el('button', { type: 'button', class: `wide ${cls}`, onclick: fn }, button(pb), label);
  box.append(el('div', { class: 'osk-row' }, b('l1', 'Shift', shift, 'shift'), b('top', 'Space', () => type(' ')), b('left', 'Delete', erase), b('options', 'Done', closeOsk)));
  osk = { box, input, caps: !input.value || input.placeholder ? (input.placeholder ? 2 : 1) : 0 };
  document.body.append(box);
  oskShow();
}
function oskShow() {
  if (!osk) return;
  osk.box.querySelector('.osk-text').textContent = osk.input.value || ' ';
  for (const k of osk.box.querySelectorAll('[data-k]')) k.textContent = osk.caps ? k.dataset.k.toUpperCase() : k.dataset.k;
  osk.box.querySelector('.shift').classList.toggle('on', !!osk.caps);
}
function setText(t) { osk.input.value = t; osk.input.dispatchEvent(new Event('input', { bubbles: true })); oskShow(); }
function type(c) {
  const { input } = osk;
  if (input.maxLength > 0 && input.value.length >= input.maxLength) return;
  const ch = osk.caps ? c.toUpperCase() : c;
  if (osk.caps === 1 && c !== ' ') osk.caps = 0;
  setText(input.value + ch);
}
function erase() { const t = osk.input.value.slice(0, -1); if (!t && !osk.caps) osk.caps = 1; setText(t); }
function shift() { osk.caps = osk.caps ? 0 : 2; oskShow(); }
function closeOsk() {
  if (!osk) return;
  const { box, input } = osk; osk = null;
  box.remove();
  if (input.isConnected) input.dispatchEvent(new Event('change', { bubbles: true }));
}

// ---------------------------------------------------------------- unplugged
function showLost() {
  if (lost) return;
  lost = el('div', { class: 'pad-lost', role: 'alertdialog', 'aria-label': 'Controller disconnected' },
    el('div', {}, el('h2', { text: 'Controller disconnected' }), el('p', { text: 'Plug it back in, or press any key or tap to carry on.' })));
  lost.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
  lost.addEventListener('click', hideLost);
  document.body.append(lost);
}
function hideLost() { if (lost) { lost.remove(); lost = null; } }
addEventListener('keydown', (e) => { if (lost && e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); hideLost(); } }, true);

// ---------------------------------------------------------------- what the buttons do
let ripping = null, spin = 0, lastPress = -1e9, zoomAt = 0;
const heldKnit = new Set();
function letGo(i) {
  if (heldKnit.delete(i)) key('k', 'keyup', `Pad${i}`);
  if (i === RIP && ripping) { point(ripping, 'pointerup'); ripping.classList.remove('pad-down'); ripping = null; }
}
// an unlock's "Use it" or "Look", or a yarn change's "Undo"
const popup = () => [...document.querySelectorAll('#toasts:not(.wait) .toast:not(.out) button, .chip button')].find(shown);
const click = (e) => { if (shown(e) && !e.disabled) { e.click(); return true; } return false; };
function tabs(s, d) {
  const all = [...s.root.querySelectorAll('.tab')], i = all.findIndex((t) => t.classList.contains('on'));
  if (all[i + d]) { unlight(); mem = null; all[i + d].click(); }
}
// pet the cat, wherever she is on this screen
function petCat() {
  const scr = screenEl(); if (!scr) return;
  for (const cv of scr.querySelectorAll('canvas')) {
    if (!shown(cv)) continue;
    const r = cv.getBoundingClientRect();
    if (cv._cat) { const k = r.width / cv.width; point(cv, 'pointerdown', r.left + (cv._cat.x + cv._cat.w / 2) * k, r.top + (cv._cat.y + cv._cat.h / 2) * k); return; }
    let x = 0, y = 0, n = 0;
    for (let i = 1; i < 32; i++) for (let j = 1; j < 32; j++) { const px = r.left + (r.width * i) / 32, py = r.top + (r.height * j) / 32; if (catHit(cv, px, py)) { x += px; y += py; n++; } }
    if (n) { pet(x / n, y / n); return; }
  }
}
function back(s) {
  if (s.name === 'osk') { closeOsk(); return; }
  if (s.name.startsWith('sheet:')) { closeSheet(); return; }
  if (s.name === 'book') { go('title'); return; } // (as the phone's own Back does)
  const b = [...s.root.querySelectorAll('[aria-label^="Back"]')].find(shown);
  if (b) b.click(); else if (s.name !== 'title') openMenu();
}

function buttons(s, pressed, t) {
  for (const i of pressed) {
    const quiet = t - lastPress > 700; lastPress = t;
    if (i === CREATE) { click(popup()); continue; }
    if ((i === L3 || i === R3) && !s.name.startsWith('sheet:') && s.name !== 'how') { petCat(); continue; }
    if (s.name === 'title') {
      const b = document.getElementById('tap-start');
      if ((i === CONFIRM || i === OPTIONS) && b && !screenEl().classList.contains('booting')) { const r = b.getBoundingClientRect(); point(b, 'pointerdown', r.left + r.width / 2, r.top + r.height / 2); }
      return;
    }
    if (s.name === 'osk') {
      if (i === CONFIRM) press(s, focused(s)); else if (i === BACK || i === OPTIONS) closeOsk(); else if (i === RIP) erase(); else if (i === YARN) type(' '); else if (i === L1 || i === R1) shift();
      return;
    }
    if (s.name === 'room' && roomButton(s, i)) return;
    if (i === OPTIONS) { if (s.name.startsWith('sheet:')) closeSheet(); else if (s.name === 'how') back(s); else if (s.name !== 'finished') openMenu(); return; }
    if (s.name === 'finished') {
      // the last stitches' drumming never picks: only a press after a pause, once the buttons show
      const bs = s.root.querySelector('.btns.show');
      if (!bs || !quiet) continue;
      if (i === CONFIRM) press(s, focused(s)); else if (i === BACK) key('Escape');
      return;
    }
    if (knitting(s)) {
      if (KNIT.includes(i) && !(bar && i === CONFIRM)) { heldKnit.add(i); key('k', 'keydown', `Pad${i}`); continue; }
      if (i === RIP) { const b = s.root.querySelector('.rip-btn'); if (b) { ripping = b; b.classList.add('pad-down'); point(b, 'pointerdown'); } continue; }
      if (i === YARN || (bar && i === BACK)) { bar = !bar; if (bar) { mem = null; focused(s); } else unlight(); continue; }
      if (bar && i === CONFIRM) {
        const e = focused(s);
        // a yarn picked, the next press knits; the zoom, mute and Rip back keep the highlight
        if (!e || !e.matches('.zoom button, .rip-btn, [aria-label^="Mute"], [aria-label^="Unmute"]')) { bar = false; unlight(); }
        press(s, e); return;
      }
      if (i === BACK) { openMenu(); return; }
      continue;
    }
    if (i === BACK) { back(s); return; }
    if (i === L1 || i === R1) { tabs(s, i === R1 ? 1 : -1); return; }
    if (i === L2 || i === R2) { click(s.root.querySelector(i === L2 ? '.wall-arrow.l' : '.wall-arrow.r')); return; }
    if (i === CONFIRM) {
      if (!cur && s.name === 'sheet:preview') { closeSheet(); return; }
      press(s, focused(s)); return;
    }
  }
}
// the room: the highlighted thing's little bar shows its buttons; a thing in hand moves as with the arrow keys
const BAR = { Move: 'bottom', 'Knit more': 'bottom', Turn: 'left', 'Look closer': 'top', 'Put away': 'r2' };
const BAR_BTN = { [CONFIRM]: 'bottom', [RIP]: 'left', [YARN]: 'top', [R2]: 'r2' };
function roomSync() { const a = document.activeElement; if (a && a.matches && a.matches('.rt, .ti')) light(a); else unlight(); }
function roomButton(s, i) {
  if (room.padHeld()) {
    const k = { [CONFIRM]: 'Enter', [BACK]: 'Escape', [R2]: 'Delete' }[i];
    if (k) { key(k); if (!room.padHeld()) { roomSync(); } }
    return true;
  }
  const f = cur && shown(cur) ? cur : null;
  if (!f) return false;
  if (f.matches('.ti') && i === CONFIRM) { key('Enter', 'keydown', 'Enter', f); if (room.padHeld()) unlight(); return true; }
  if (f.matches('.rt') && BAR_BTN[i]) {
    const b = [...document.querySelectorAll('.rbar .btn')].find((x) => BAR[labelOf(x)] === BAR_BTN[i]);
    if (!b) return true;
    if (labelOf(b) === 'Move') { f.focus({ preventScroll: true }); key('Enter'); if (room.padHeld()) unlight(); } else b.click();
    return true;
  }
  return false;
}
const labelOf = (b) => b.dataset.label || (b.dataset.label = b.textContent);

// ---------------------------------------------------------------- button names on the screen's own buttons
const CORNERS = [
  ['.rip-btn', 'left', 'low'], ['.yarnbar', 'top', 'end'], ['.sheet-x', 'right', 'low'],
  ['.topbar button[aria-label^="Menu"], .topline button[aria-label^="Menu"], .gal-top button[aria-label^="Menu"]', 'options', 'low end'],
  ['.topline button[aria-label^="Back"], .gal-top button[aria-label^="Back"], .how-top button[aria-label^="Back"]', 'right', 'low'],
  ['.tabs .tab:first-child, .gal-tabs .tab:first-child', 'l1', ''], ['.tabs .tab:last-child, .gal-tabs .tab:last-child', 'r1', 'end'],
  ['.wall-arrow.l', 'l2', 'low'], ['.wall-arrow.r', 'r2', 'low end'],
];
function dress() {
  paintButtons();
  for (const [q, b, cls] of CORNERS) for (const e of document.querySelectorAll(q)) {
    if (e.querySelector(':scope > .pad-b.corner')) continue;
    if (getComputedStyle(e).position === 'static') e.classList.add('pad-host');
    e.append(button(b, `corner ${cls}`));
  }
  for (const b of document.querySelectorAll('.toast button, .chip button')) if (!b.querySelector('.pad-b')) b.prepend(button('create', 'pad-only'));
  for (const b of document.querySelectorAll('.rbar .btn')) { const l = labelOf(b); if (BAR[l] && !b.querySelector('.pad-b')) { b.prepend(button(BAR[l], 'pad-only')); room.padBarMoved(); } }
}
let hint = null;
function roomHint(on) {
  if (!on) { if (hint) { hint.remove(); hint = null; } return; }
  if (hint) return;
  const st = document.querySelector('.room-stage'); if (!st) return;
  hint = el('div', { class: 'pad-hint' }, withButtons('{bottom} Put down   {right} Put back   {r2} Put away'));
  st.append(hint);
}

// ---------------------------------------------------------------- once a frame
let lastScope = '', lastT = 0, dressAt = 0, createDown = false;
export function tick(t) {
  const dt = Math.min(50, t - lastT); lastT = t;
  const r = pad.poll(t);
  if (pad.connected && lost) hideLost();
  r.released.forEach(letGo);
  const anyBtn = document.getElementById('pad-any'); if (anyBtn && pad.seen) anyBtn.hidden = true;
  if (r.lost && padOn()) { room.padPutBack(); if (currentScreen() !== 'title') showLost(); }
  if (!pad.connected || lost) { createDown = false; return; }
  const wasOn = padOn();
  if (r.used) { usedInput('gamepad'); audio.unlock(); }
  if (!padOn()) { createDown = false; return; }
  // Create acts as it's let go: held for a second, it reports a bug instead (vendor/report.js)
  if (r.pressed.includes(CREATE)) { r.pressed = r.pressed.filter((i) => i !== CREATE); createDown = true; }
  if (t > dressAt || !wasOn) { dressAt = t + 150; dress(); }
  if (reportOpen()) { createDown = false; if (r.pressed.includes(BACK)) window.gameReport.close(); return; }
  if (createDown && !pad.held[CREATE]) { createDown = false; r.pressed.push(CREATE); }
  // a card that any press closes
  const tip = document.querySelector('.room-tip:not(.out)');
  if (tip && r.pressed.length) { key('Unidentified'); return; }
  let s = scopeNow();
  if (!s.root) return;
  if (s.name !== lastScope) scopeChanged(s);
  // "Place it": what's in hand is the controller's now
  if (s.name === 'room' && room.padTakeUp()) unlight();
  buttons(s, wasOn || knitting(s) || s.name === 'title' ? r.pressed : r.pressed.filter((i) => i !== CONFIRM), t);
  s = scopeNow();
  if (!s.root) return;
  if (s.name !== lastScope) { scopeChanged(s); return; }
  const holding = s.name === 'room' && room.padHeld();
  roomHint(holding);
  if (r.dir) {
    if (holding) key({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[r.dir]);
    else if (s.name === 'title' || s.name === 'sheet:preview') { /* nothing to move between */ }
    else if (knitting(s) && !bar) { if (r.dpad) { bar = true; mem = null; focused(s); } } // (a bumped stick never does)
    else if (s.name !== 'finished' || s.root.querySelector('.btns.show')) move(s, r.dir);
  }
  if (!holding && !(knitting(s) && !bar) && !['title', 'sheet:preview'].includes(s.name) && !(s.name === 'finished' && !s.root.querySelector('.btns.show'))) focused(s);
  // the right stick: zoom the knitting, turn a piece in its close-up, scroll anything longer than the screen
  if (knitting(s)) { if (Math.abs(pad.ry) > 0.6) { if (t > zoomAt) { zoomAt = t + 260; key(pad.ry < 0 ? '+' : '-'); } } else zoomAt = 0; } else if (pad.rx || pad.ry) {
    const big = s.root.querySelector('.turnable');
    if (big && big._turn && Math.abs(pad.rx) > Math.abs(pad.ry)) { spin += (pad.rx * dt) / 3000; if (Math.abs(spin) > 0.01) { big._turn(-spin); spin = 0; } }
    else { const sc = scroller(s, cur && s.root.contains(cur) ? cur : null); if (sc) sc.scrollTop += pad.ry * dt * 0.9; }
  }
}
function scopeChanged(s) {
  // the stick that was held for the last screen moves nothing here until it's let go
  pad.waitLetGo = true;
  const prev = lastScope;
  if (cur) { memory.set(prev, mem); unlight(); }
  lastScope = s.name;
  const inside = /^(sheet:|osk|how)/;
  // back from a sheet (or from Cast on, to the book): where it was. Any other screen starts fresh
  mem = (inside.test(prev) && !inside.test(s.name)) || prev === 'osk' || (prev === 'caston' && s.name === 'book') ? memory.get(s.name) || null : null;
  if (!inside.test(s.name) && !inside.test(prev)) bar = false;
  [...heldKnit].forEach(letGo); letGo(RIP);
}
onInputChange((on) => { if (!on) { unlight(); closeOsk(); roomHint(false); bar = false; } dressAt = 0; });
