// gamepad.js — reading a controller, whether it's what the player is using, and its buttons' names and
// shapes. What each button does on each screen is padplay.js. This file imports nothing from the game.
//
// Standard layout: 0 bottom face button (✕ / A), 1 right (○ / B), 2 left (□ / X), 3 top (△ / Y), 4 to 7
// L1 R1 L2 R2, 8 Create / View, 9 Options / Menu, 10 and 11 the sticks pressed, 12 to 15 the d-pad.
const DPAD = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const PUSH = 0.5, LET_GO = 0.35;        // how far counts as a stick pushed, and as let go
const REPEAT_WAIT = 350, REPEAT = 120;  // ms, moving through menus with a direction held

function stickDir(x, y, was) {
  const ax = Math.abs(x), ay = Math.abs(y), len = Math.hypot(x, y);
  if (len < (was ? LET_GO : PUSH)) return null;
  const d = ax > ay ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
  // near a diagonal, keep the direction already pushed, so one push is one move
  if (was && d !== was && (len < PUSH || Math.max(ax, ay) < 1.7 * Math.min(ax, ay))) return was;
  return d;
}
// the triggers are analog: a finger resting on one is not a press (it knits), so it takes a real squeeze
const isDown = (b, i, was) => (i === 6 || i === 7 ? (b.value ?? (b.pressed ? 1 : 0)) >= (was ? 0.2 : 0.4) : b.pressed);

// The controller in use: the last one with a button down or a stick moved, not the first listed. Some
// computers list one controller twice, and only one of the two ever changes.
let padIndex = null;
const lastAxes = {};
function activePad() {
  let pads = [];
  try { pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected); } catch { /* not allowed here */ }
  // A stick counts when it moves, not where it rests (one can rest off-center).
  const used = pads.find((p) => p.buttons.some((b) => b.pressed)
    || p.axes.some((a, i) => Math.abs(a - (lastAxes[p.index]?.[i] ?? a)) > 0.5));
  for (const p of pads) if (!lastAxes[p.index] || p === used) lastAxes[p.index] = [...p.axes];
  if (used) padIndex = used.index;
  return pads.find((p) => p.index === padIndex) || pads[0] || null;
}

export const pad = {
  id: '', family: 'xbox', standard: true, connected: false, seen: false,
  rx: 0, ry: 0, held: [], stick: null, nextRepeat: 0, waitLetGo: false,
  setId(id) {
    this.id = id;
    // Xbox first: "Xbox Wireless Controller" also has PlayStation's "wireless controller" in it
    this.family = /045e|xbox|xinput/i.test(id) ? 'xbox'
      : /057e|pro controller|joy-con/i.test(id) ? 'nintendo'
      : /054c|dualsense|dualshock|playstation|wireless controller/i.test(id) ? 'ps' : 'xbox';
  },
  // once a frame. What's new: buttons pressed and released, a direction to move (from), whether it was used
  // at all, and whether the controller has just gone
  poll(ms) {
    const out = { pressed: [], released: [], dir: null, dpad: false, used: false, lost: false };
    const p = activePad();
    if (!p) {
      out.lost = this.connected;
      this.held.forEach((h, i) => { if (h) out.released.push(i); });
      this.connected = false; this.held = []; this.stick = null; this.rx = this.ry = 0;
      return out;
    }
    const fresh = !this.connected;
    this.connected = this.seen = true;
    if (p.id !== this.id) this.setId(p.id);
    this.standard = p.mapping === 'standard';
    const held = Array.from(p.buttons, (b, i) => isDown(b, i, this.held[i]));
    const stick = stickDir(p.axes[0] || 0, p.axes[1] || 0, fresh ? null : this.stick);
    const rx = p.axes[2] || 0, ry = p.axes[3] || 0, r = Math.hypot(rx, ry) > 0.35;
    this.rx = r ? rx : 0; this.ry = r ? ry : 0;
    const di = [12, 13, 14, 15].find((i) => held[i]);
    const down = di ? DPAD[di] : stick;
    if (!down) this.waitLetGo = false;
    // the press that shows the browser a controller only says "I'm here": it presses nothing
    if (fresh) { out.used = held.some(Boolean); this.waitLetGo = !!down; } else {
      let dir = null;
      held.forEach((h, i) => {
        if (!h && this.held[i]) out.released.push(i);
        if (!h || this.held[i]) return;
        out.used = true;
        if (DPAD[i]) { dir = DPAD[i]; out.dpad = true; } else out.pressed.push(i);
      });
      if (!dir && stick && stick !== this.stick) dir = stick;
      if (stick || r) out.used = true;
      if (dir) this.nextRepeat = ms + REPEAT_WAIT;
      else if (down && ms >= this.nextRepeat) { dir = down; out.dpad = !!di; this.nextRepeat = ms + REPEAT; }
      if (!this.waitLetGo) out.dir = dir;
    }
    this.held = held; this.stick = stick;
    return out;
  },
};

// ---------------------------------------------------------------- what the player touched last
let last = null; // 'keyboard' | 'mouse' | 'touch' | 'gamepad'
export const lastInput = () => last;
export const padOn = () => last === 'gamepad';
const changed = [];
export const onInputChange = (fn) => changed.push(fn);
export function usedInput(kind) {
  if (last === kind) return;
  const was = padOn();
  last = kind;
  if (was === padOn()) return;
  document.body.classList.toggle('pad-on', padOn());
  changed.forEach((f) => f(padOn()));
}
// (the controller's own pretend key and pointer events aren't trusted ones)
addEventListener('keydown', (e) => { if (e.isTrusted) usedInput('keyboard'); }, true);
addEventListener('pointerdown', (e) => { if (e.isTrusted) usedInput(e.pointerType === 'touch' ? 'touch' : 'mouse'); }, true);

// ---------------------------------------------------------------- button names and shapes
const NAMES = {
  ps: { l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'L3', r3: 'R3', create: 'Create', options: 'Options' },
  xbox: { bottom: 'A', right: 'B', left: 'X', top: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT', l3: 'LS', r3: 'RS', create: 'View', options: 'Menu' },
  nintendo: { bottom: 'B', right: 'A', left: 'Y', top: 'X', l1: 'L', r1: 'R', l2: 'ZL', r2: 'ZR', l3: 'LS', r3: 'RS', create: '−', options: '+' },
};
// PlayStation's symbols are drawn as shapes: fonts often lack them
const svg = (d) => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const SHAPES = {
  bottom: svg('<path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/>'), right: svg('<circle cx="10" cy="10" r="5.4"/>'),
  left: svg('<path d="M5.2 5.2h9.6v9.6H5.2z"/>'), top: svg('<path d="M10 4.2l6 10.4H4z"/>'),
};
const SAY = { bottom: 'Cross', right: 'Circle', left: 'Square', top: 'Triangle' };
// a button among words or in a corner: <i class="pad-b" data-b="bottom">, drawn by paintButtons
export function button(b, cls = '') {
  const i = document.createElement('i'); i.className = `pad-b ${cls}`; i.dataset.b = b;
  paint(i);
  return i;
}
function paint(i) {
  const b = i.dataset.b, f = pad.family;
  i.dataset.f = f;
  const n = NAMES[f][b];
  i.setAttribute('role', 'img'); i.setAttribute('aria-label', n || SAY[b] || b);
  i.classList.toggle('wide', !!n && n.length > 1);
  if (n) i.textContent = n; else i.innerHTML = SHAPES[b] || '';
}
// another controller: every button on the page takes its names
export function paintButtons() { for (const i of document.querySelectorAll('.pad-b')) if (i.dataset.f !== pad.family) paint(i); }
// words with {bottom}-style buttons in them, as nodes; plain words come back as they are
export function withButtons(text) {
  return String(text).split(/(\{[a-z0-9]+\})/).filter(Boolean).map((s) => (/^\{.*\}$/.test(s) ? button(s.slice(1, -1)) : document.createTextNode(s)));
}
// the words for the player's hands: the controller's, or everyone else's
export const words = (usual, padWords) => (padOn() ? padWords : usual);
