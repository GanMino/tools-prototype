// Sakuga VFX Modded Component Suite for Toolbox
// Requires sakuga/core.js (window.SakugaFX) loaded first.
// Components: <sakuga-button>, <sakuga-input>, <sakuga-checkbox>, <sakuga-select>, <sakuga-tabs>, <sakuga-toast>
(() => {
'use strict';
const fx = window.SakugaFX;
if (!fx) { console.error('SakugaFX core not loaded'); return; }
const {
  Spring, rnd, later, at, esc, squashy,
  puff, burst, shards, slash, lines, ticks, donut, wob, kira, sfx, hollow, dotted,
  Base, define
} = fx;

/* ============================================================================
 * 1. <sakuga-button>
 *    - variant: "primary" (default, impact + burst + ドン!) | "secondary" (squash + corner ticks)
 *    - size: "sm" | "md" (default "md")
 *    - tone: "default" | "blue" | "gold" | "danger"
 *    - el.done(holdSec) works on both primary & secondary
 * ========================================================================== */
class SakugaButton extends Base {
  static delegates = true;
  static observedAttributes = ['disabled', 'variant', 'tone', 'size'];
  static css = `
    :host { display: inline-block; }
    .btn {
      position: relative;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 12px 24px;
      border: var(--sk-bw) solid var(--sk-btn-line);
      border-radius: var(--sk-r);
      background: var(--sk-btn-bg, var(--sk-card));
      color: var(--sk-btn-ink, var(--sk-ink));
      font: 800 16px/1.15 "Avenir Next", "Nunito", -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      letter-spacing: -.01em;
      box-shadow: var(--sk-btn-sh);
      cursor: pointer; user-select: none; -webkit-user-select: none;
      touch-action: manipulation; will-change: transform;
      white-space: nowrap;
    }
    .btn.sm {
      padding: 8px 15px;
      font-size: 13.5px;
      border-width: var(--sk-bw-sm, 2.6px);
      border-radius: var(--sk-r-sm, 11px);
      box-shadow: var(--sk-sh-sm, 4px 4px 0 var(--sk-soft));
    }
    .btn.alt {
      border-color: var(--sk-alt-line);
      box-shadow: var(--sk-alt-sh);
    }
    .btn.sm.alt {
      box-shadow: var(--sk-sh-sm, 4px 4px 0 var(--sk-soft));
    }
    /* Semantic tones */
    .btn.tone-primary {
      background: var(--sk-pri);
      color: var(--sk-on-pri);
    }
    .btn.tone-blue {
      background: var(--sk-tone-blue-bg, #eef2ff);
      color: var(--sk-tone-blue-ink, var(--sk-ink));
    }
    .btn.tone-gold {
      background: var(--sk-tone-gold-bg, #fff7db);
      color: var(--sk-tone-gold-ink, var(--sk-ink));
    }
    .btn.tone-danger {
      background: var(--sk-tone-danger-bg, #ffe9f2);
      color: var(--sk-tone-danger-ink, #b5175c);
      border-color: var(--sk-tone-danger-line, var(--sk-ink));
    }
    .btn:hover:not(:disabled) {
      filter: brightness(1.03);
    }
    .btn.inv {
      background: var(--sk-ink) !important;
      color: var(--sk-card) !important;
      box-shadow: none !important;
    }
    .btn:disabled { opacity: .45; cursor: not-allowed; }
    .ok {
      display: inline-block;
      width: calc(var(--ok, 0) * 18px);
      height: 15px;
      margin-left: calc(var(--ok, 0) * 3px);
      overflow: visible; fill: none;
      stroke: var(--sk-acc); stroke-width: 4.2;
      stroke-linecap: round; stroke-linejoin: round;
      transform: scale(var(--ok, 0));
    }
    .btn.tone-primary .ok { stroke: #fff; }
  `;

  get primary() { return this.getAttribute('variant') !== 'secondary'; }
  get small() { return this.getAttribute('size') === 'sm'; }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(v) { this.toggleAttribute('disabled', !!v); }

  _cls() {
    const tone = this.getAttribute('tone') || (this.primary ? 'primary' : 'default');
    return 'btn'
      + (this.primary ? '' : ' alt')
      + (this.small ? ' sm' : '')
      + (tone && tone !== 'default' ? ' tone-' + tone : '');
  }

  attributeChangedCallback(name) {
    if (!this.b) return;
    if (name === 'disabled') this.b.disabled = this.disabled;
    else this.b.className = this._cls();
  }

  render() {
    return `<button class="${this._cls()}" type="button" part="button"${this.disabled ? ' disabled' : ''}>`
      + `<slot></slot>`
      + `<svg class="ok" viewBox="0 0 24 18" aria-hidden="true"><path d="M3 9.5l6 6L21 2.5"/></svg>`
      + `</button>`;
  }

  setup() {
    const b = this.b = this.$('.btn');
    this.ok = new Spring(0, 420, 14);
    this.seq = 0;
    if (!this.primary) {
      this.sq = squashy(b, { low: 0.76, wide: 0.28 });
      b.addEventListener('click', () => {
        if (b.disabled) return;
        this.sq.s.x = Math.min(this.sq.s.x, 0.82);
        this.sq.s.v += 4;
        const c = at(b, 1, 0);
        ticks(c.x - 6, c.y - 3, { dir: -1.05, n: 3, r: 4, len: this.small ? 13 : 17, fan: 0.36, life: 0.45 });
      });
    } else {
      this.sq = squashy(b, { low: 0.56, wide: 0.24 });
      this.back = this.backLayer();
      b.addEventListener('pointerdown', () => {
        if (b.disabled) return;
        const c = at(b);
        ticks(c.x, c.y - c.h / 2 - 5, { dir: -Math.PI / 2, n: 3, r: 4, len: this.small ? 11 : 14, fan: 0.5 });
        wob(c.x - c.w / 2 - 5, c.y, { dir: -1, r: 9, life: 0.28 });
        wob(c.x + c.w / 2 + 5, c.y, { dir: 1, r: 9, life: 0.28 });
        lines(c.x, c.y + c.h / 2 + 8, { n: 3, dir: 0, len: 14, spread: 0.1, life: 0.22 });
      });
      b.addEventListener('click', () => { if (!b.disabled) this.impact(); });
    }
    b.addEventListener('click', () => {
      if (this.getAttribute('type') === 'submit') this.closest('form')?.requestSubmit();
    });
  }

  impact() {
    const b = this.b, sq = this.sq, c = at(b), n = ++this.seq, sm = this.small;
    this.ok.to = 0; this.ok.x = 0;
    sq.s.x = Math.min(sq.s.x, 0.65); sq.pop.x = sm ? 1.18 : 1.24; sq.tilt.x = -4.5;
    b.classList.add('inv'); later(160, () => b.classList.remove('inv'));
    burst(c.x, c.y, { r: sm ? 66 : 96, spikes: 15, life: 0.45, layer: this.back });
    shards(c.x, c.y, { n: sm ? 8 : 11, speed: sm ? 210 : 260, size: sm ? 6.5 : 9, life: 0.85, arc: 6.28, grav: 300 });
    for (const [dx, dy] of [[-1, -0.5], [1, -1], [-1, 0.9], [1, 1]]) {
      puff(c.x + dx * (c.w / 2 + 4), c.y + dy * (sm ? 16 : 24), {
        size: rnd(sm ? 8 : 12, sm ? 11 : 16), n: 4, vx: dx * 38, vy: dy * 24 - 5, life: rnd(0.65, 0.95)
      });
    }
    const wordY = Math.max(44, c.y - (sm ? 54 : 82));
    sfx('don', c.x + 8, wordY, { size: sm ? 116 : 168, rot: -0.12, life: 0.95 });
    ticks(c.x - (sm ? 62 : 96), wordY + 10, { dir: -2.4, n: 2, r: 4, len: 18, life: 0.4 });
    ticks(c.x + (sm ? 72 : 110), wordY + 14, { dir: -0.7, n: 2, r: 4, len: 18, life: 0.4 });
    later(190, () => {
      if (n !== this.seq) return;
      sq.s.x = 1.18;
      wob(c.x - c.w / 2 - 6, c.y, { dir: -1, r: 12 });
      wob(c.x + c.w / 2 + 6, c.y, { dir: 1, r: 12 });
      donut(c.x + 6, Math.max(32, c.y - 34), { r: sm ? 20 : 28, vx: 18, vy: -44, life: 1.1 });
      later(85, () => donut(c.x + 40, Math.max(32, c.y - 40), { r: sm ? 12 : 17, vx: 28, vy: -34, life: 0.95 }));
    });
  }

  done(hold = 1.6) {
    if (!this.b) return;
    const n = ++this.seq;
    this.ok.to = 1;
    const q = at(this.b, 1, 0);
    kira(q.x - 10, q.y + 2, { r: 13, life: 0.9 });
    ticks(q.x - 2, q.y - 8, { dir: -0.8, n: 2, r: 5, len: 10 });
    if (hold > 0) later(hold * 1000, () => { if (n === this.seq) this.ok.to = 0; });
  }

  frame(dt) {
    this.sq.step(dt);
    this.b.style.setProperty('--ok', Math.max(0, this.ok.step(dt)).toFixed(3));
  }
}
define('sakuga-button', SakugaButton);

/* ============================================================================
 * 2. <sakuga-input>
 *    - Full width by default (--sk-input-width: 100%)
 *    - Supports readonly, inputmode, spellcheck, type, placeholder, value, disabled
 *    - Caret dust + shard on typing (when editable), corner ticks on focus
 * ========================================================================== */
class SakugaInput extends Base {
  static delegates = true;
  static formAssociated = true;
  static observedAttributes = ['value', 'placeholder', 'disabled', 'readonly', 'label', 'inputmode'];
  static css = `
    :host { display: block; width: var(--sk-input-width, 100%); }
    input {
      width: 100%; max-width: 100%;
      padding: 9px 13px;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink);
      border-radius: var(--sk-r-sm, 11px);
      background: var(--sk-input-bg, var(--sk-card));
      color: var(--sk-ink);
      box-shadow: var(--sk-sh-sm, 4px 4px 0 var(--sk-soft));
      font: 600 14px/1.4 "Avenir Next", "Nunito", -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      outline: none; caret-color: var(--sk-acc);
      will-change: transform;
      transition: border-color .14s;
    }
    input:focus { border-color: var(--sk-acc); }
    input::placeholder { color: var(--sk-dim); font-weight: 500; }
    input:disabled { opacity: .5; cursor: not-allowed; }
    input[readonly] {
      background: var(--sk-readonly-bg, var(--sk-chip, #f4f3fc));
      color: var(--sk-ink);
    }
  `;
  static TYPES = ['text', 'email', 'search', 'url', 'tel', 'password', 'number'];

  get value() { return this.inp ? this.inp.value : (this.getAttribute('value') || ''); }
  set value(v) {
    const s = v == null ? '' : String(v);
    if (this.inp) { this.inp.value = s; this.internals.setFormValue(s); }
    else this.setAttribute('value', s);
  }
  get placeholder() { return this.getAttribute('placeholder') || ''; }
  set placeholder(v) { this.setAttribute('placeholder', v == null ? '' : String(v)); }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(v) { this.toggleAttribute('disabled', !!v); }
  get readOnly() { return this.hasAttribute('readonly'); }
  set readOnly(v) { this.toggleAttribute('readonly', !!v); }

  attributeChangedCallback(name, _, v) {
    if (!this.inp) return;
    if (name === 'value') this.value = v ?? '';
    else if (name === 'disabled') this.inp.disabled = this.disabled;
    else if (name === 'readonly') this.inp.readOnly = this.readOnly;
    else if (name === 'inputmode') { if (v) this.inp.setAttribute('inputmode', v); else this.inp.removeAttribute('inputmode'); }
    else if (name === 'label') this.inp.setAttribute('aria-label', v || 'Text');
    else if (name === 'placeholder') this.inp.placeholder = v ?? '';
  }

  render() {
    const a = (n, d = '') => esc(this.getAttribute(n) ?? d);
    const t = this.getAttribute('type');
    const type = SakugaInput.TYPES.includes(t) ? t : 'text';
    const im = this.getAttribute('inputmode');
    return `<input part="input" type="${type}" value="${a('value')}" placeholder="${a('placeholder')}" aria-label="${a('label', a('placeholder', 'Text'))}" autocomplete="${a('autocomplete', 'off')}" spellcheck="false"${im ? ` inputmode="${esc(im)}"` : ''}${this.readOnly ? ' readonly' : ''}${this.disabled ? ' disabled' : ''}>`;
  }

  setup() {
    const inp = this.inp = this.$('input');
    const m = document.createElement('canvas').getContext('2d');
    this.s = new Spring(1, 700, 16);
    this.internals.setFormValue(inp.value);

    inp.addEventListener('focus', () => {
      const c = at(inp, 1, 0);
      this.s.x = 1.025;
      ticks(c.x - 6, c.y - 3, { dir: -1.05, n: 3, r: 4, len: 13, fan: 0.36, life: 0.42 });
    });

    inp.addEventListener('input', () => {
      this.internals.setFormValue(inp.value);
      if (inp.readOnly) return;
      const cs = getComputedStyle(inp);
      m.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const pos = inp.selectionStart ?? inp.value.length;
      const shown = inp.type === 'password' ? '•'.repeat(pos) : inp.value.slice(0, pos);
      const c = at(inp, 0, 0.5);
      const x = c.x + 14 + Math.min(c.w - 30, m.measureText(shown).width);
      this.s.x = 0.988;
      puff(x, c.y + 8, { size: rnd(3.5, 5.5), n: 2, vy: -20, vx: rnd(-10, 10), life: 0.36 });
      if (Math.random() < 0.32) shards(x, c.y + 4, { n: 2, speed: 100, size: 2.8, life: 0.45 });
    });

    inp.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true })));
  }

  frame(dt) {
    const y = this.s.step(dt);
    this.inp.style.transform = Math.abs(y - 1) < 0.0006 ? '' : `scale(${y})`;
  }
}
define('sakuga-input', SakugaInput);

/* ============================================================================
 * 3. <sakuga-checkbox>
 *    - Compact 24px Sakuga box for tool option rows
 *    - Twin slash crescents, speed lines, crystal shards, kira glint, dotted ズザッ
 * ========================================================================== */
class SakugaCheckbox extends Base {
  static delegates = true;
  static formAssociated = true;
  static observedAttributes = ['checked', 'disabled'];
  static css = `
    label {
      display: inline-flex; align-items: center; gap: 8px;
      cursor: pointer; user-select: none; -webkit-user-select: none;
      font-size: 13.5px; font-weight: 600; color: var(--sk-ink);
    }
    input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; }
    .box {
      display: grid; place-items: center; flex: none;
      width: 24px; height: 24px;
      border: 2.5px solid var(--sk-ink);
      border-radius: 7px;
      background: var(--sk-card);
      box-shadow: 3px 3px 0 var(--sk-soft);
      will-change: transform;
    }
    svg {
      width: 16px; height: 16px; fill: none;
      stroke: var(--sk-acc); stroke-width: 4.5;
      stroke-linecap: round; stroke-linejoin: round;
      stroke-dasharray: 30; stroke-dashoffset: 30;
      transition: stroke-dashoffset .22s cubic-bezier(.2, .9, .3, 1) .06s;
    }
    input:checked + .box svg { stroke-dashoffset: 0; }
    input:focus-visible + .box { outline: 2.5px solid var(--sk-acc); outline-offset: 3px; }
    :host([disabled]) label { opacity: .5; cursor: not-allowed; }
  `;

  get checked() { return this.inp ? this.inp.checked : this.hasAttribute('checked'); }
  set checked(v) {
    if (this.inp) { this.inp.checked = !!v; this.form(); }
    else this.toggleAttribute('checked', !!v);
  }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(v) { this.toggleAttribute('disabled', !!v); }
  get value() { return this.getAttribute('value') || 'on'; }

  attributeChangedCallback(name) {
    if (!this.inp) return;
    if (name === 'checked') this.checked = this.hasAttribute('checked');
    else this.inp.disabled = this.disabled;
  }

  form() { this.internals.setFormValue(this.checked ? this.value : null); }

  render() {
    return `<label part="label"><input type="checkbox"${this.hasAttribute('checked') ? ' checked' : ''}${this.disabled ? ' disabled' : ''}>`
      + `<span class="box" part="box"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10.5l4.5 4.5 8.5-10"/></svg></span>`
      + `<slot></slot></label>`;
  }

  setup() {
    const inp = this.inp = this.$('input'), box = this.box = this.$('.box');
    this.s = new Spring(1, 600, 13);
    this.form();
    inp.addEventListener('change', () => {
      this.form();
      this.s.x = 0.68;
      const c = at(box);
      if (!inp.checked) {
        puff(c.x, c.y, { size: 6, n: 3, life: 0.36 });
      } else {
        slash(c.x + 6, c.y + 2, { len: 105, ang: -0.42, thick: 10, life: 0.45 });
        slash(c.x - 4, c.y + 9, { len: 78, ang: 2.72, thick: 6, life: 0.48 });
        lines(c.x - 24, c.y + 18, { n: 5, dir: 2.75, len: 44, spread: 10 });
        shards(c.x, c.y, { n: 5, speed: 160, size: 5, arc: 6.28, grav: 240 });
        later(320, () => kira(c.x + 18, c.y - 16, { r: 8 }));
        sfx('zuza', c.x + 24, Math.max(38, c.y - 44), { size: 88, rot: -0.12, ...dotted() });
      }
      this.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  frame(dt) {
    const y = this.s.step(dt);
    this.box.style.transform = Math.abs(y - 1) < 0.001 ? '' : `scale(${y}) rotate(${(1 - y) * 18}deg)`;
  }
}
define('sakuga-checkbox', SakugaCheckbox);

/* ============================================================================
 * 4. <sakuga-select>  (NEW component built on SakugaFX Base)
 *    - Drop-in replacement for <select> with <option> children
 *    - size="toolbar" for compact inline toolbar use; default 100% width for forms
 *    - Fixed-positioned spring popup (never clipped by pane/overflow)
 *    - Selection fires ticks + puff + hollow カチッ!
 * ========================================================================== */
class SakugaSelect extends Base {
  static fromChildren = true;
  static delegates = true;
  static formAssociated = true;
  static observedAttributes = ['value', 'disabled'];
  static css = `
    /* 不用 BASE_CSS 的 isolation:isolate：宿主一旦形成堆叠上下文，
       fixed 菜单的高 z-index 会被困在宿主内，被后续兄弟组件盖住。
       select 没有负 z-index 的 back 画布，无需隔离。 */
    :host { display: block; width: 100%; isolation: auto; }
    :host([size="toolbar"]) { display: inline-block; width: auto; }
    .trig {
      width: 100%;
      display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 9px 13px;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink);
      border-radius: var(--sk-r-sm, 11px);
      background: var(--sk-card);
      color: var(--sk-ink);
      box-shadow: var(--sk-sh-sm, 4px 4px 0 var(--sk-soft));
      font: 700 14px/1.3 "Avenir Next", "Nunito", -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      cursor: pointer; user-select: none; -webkit-user-select: none;
      text-align: left; will-change: transform;
    }
    :host([size="toolbar"]) .trig {
      width: auto; min-width: 126px;
      padding: 8px 13px; font-size: 13.5px;
      background: var(--sk-chip, #f4f3fc);
    }
    .trig[aria-expanded="true"] { border-color: var(--sk-acc); }
    .trig:disabled { opacity: .45; cursor: not-allowed; }
    .lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chev {
      flex: none; width: 14px; height: 14px; fill: none;
      stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round;
      transition: transform .18s cubic-bezier(.3, 1.5, .5, 1);
    }
    .trig[aria-expanded="true"] .chev { transform: rotate(180deg); stroke: var(--sk-acc); }
    .menu {
      position: fixed; z-index: 2147482000;
      min-width: 150px; max-height: 260px; overflow-y: auto;
      padding: 5px;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink);
      border-radius: var(--sk-r-sm, 11px);
      background: var(--sk-card);
      box-shadow: 6px 6px 0 var(--sk-soft);
      display: none; flex-direction: column; gap: 3px;
      transform-origin: top center;
      will-change: transform;
    }
    .menu.up { transform-origin: bottom center; }
    .menu.open { display: flex; }
    .opt {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      width: 100%; padding: 8px 11px;
      border: 2px solid transparent; border-radius: 8px;
      background: transparent; color: var(--sk-ink);
      font: 600 13.5px/1.25 inherit; text-align: left;
      cursor: pointer; white-space: nowrap;
    }
    .opt:hover, .opt.hi {
      background: var(--sk-chip, #f4f3fc);
      border-color: var(--sk-soft);
    }
    .opt[aria-selected="true"] {
      background: var(--sk-pri);
      color: var(--sk-on-pri);
      border-color: var(--sk-ink);
      font-weight: 800;
    }
    .opt .dot {
      width: 7px; height: 7px; border-radius: 50%;
      background: var(--sk-acc); opacity: 0; flex: none;
    }
    .opt[aria-selected="true"] .dot { opacity: 1; background: #fff; }
  `;

  get value() {
    if (this._val !== undefined) return this._val;
    const o = this.querySelector('option[selected]') || this.querySelector('option');
    return o ? (o.getAttribute('value') ?? o.textContent.trim()) : '';
  }
  set value(v) {
    const s = String(v ?? '');
    if (!this.opts) { this._val = s; return; }
    const idx = this.opts.findIndex((o) => o.v === s);
    if (idx >= 0) this._pick(idx, true);
  }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(v) { this.toggleAttribute('disabled', !!v); }

  attributeChangedCallback(name, _, v) {
    if (!this.trig) return;
    if (name === 'disabled') this.trig.disabled = this.disabled;
    else if (name === 'value' && v != null) this.value = v;
  }

  render() {
    const opts = [...this.querySelectorAll('option')].map((o) => ({
      v: o.hasAttribute('value') ? o.getAttribute('value') : o.textContent.trim(),
      t: o.textContent.trim(),
      sel: o.hasAttribute('selected')
    }));
    this.opts = opts;
    let initIdx = opts.findIndex((o) => o.sel);
    if (this._val !== undefined) {
      const m = opts.findIndex((o) => o.v === this._val);
      if (m >= 0) initIdx = m;
    }
    if (initIdx < 0) initIdx = 0;
    this._idx = initIdx;
    this._val = opts[initIdx] ? opts[initIdx].v : '';
    const label = opts[initIdx] ? opts[initIdx].t : '';
    return `<button class="trig" type="button" part="trigger" role="combobox" aria-haspopup="listbox" aria-expanded="false"${this.disabled ? ' disabled' : ''}>`
      + `<span class="lbl">${esc(label)}</span>`
      + `<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>`
      + `</button>`
      + `<div class="menu" role="listbox" part="menu">`
      + opts.map((o, i) => `<button class="opt" type="button" role="option" data-i="${i}" aria-selected="${i === initIdx}">${esc(o.t)}<span class="dot"></span></button>`).join('')
      + `</div>`;
  }

  setup() {
    this.trig = this.$('.trig');
    this.lbl = this.$('.lbl');
    this.menu = this.$('.menu');
    this.optEls = this.$$('.opt');
    this.sq = squashy(this.trig, { low: 0.84, wide: 0.16 });
    this.pop = new Spring(0, 480, 22);
    this._open = false;
    this._hi = this._idx;
    this.internals.setFormValue(this._val);

    this.trig.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.disabled) return;
      this._open ? this.close() : this.open();
    });

    this.trig.addEventListener('keydown', (e) => {
      if (this.disabled) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!this._open) this.open();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        this._highlight((this._hi + d + this.opts.length) % this.opts.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!this._open) this.open();
        else this._pick(this._hi, false);
      } else if (e.key === 'Escape' && this._open) {
        e.preventDefault();
        this.close();
      }
    });

    this.optEls.forEach((el, i) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this._pick(i, false);
      });
    });

    this._onDocClick = (e) => {
      if (this._open && !e.composedPath().includes(this)) this.close();
    };
    this._onScroll = () => { if (this._open) this._position(); };
    document.addEventListener('click', this._onDocClick);
    window.addEventListener('resize', this._onScroll);
    window.addEventListener('scroll', this._onScroll, true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('click', this._onDocClick);
    window.removeEventListener('resize', this._onScroll);
    window.removeEventListener('scroll', this._onScroll, true);
  }

  _highlight(i) {
    this._hi = i;
    this.optEls.forEach((el, n) => el.classList.toggle('hi', n === i));
  }

  _position() {
    const r = this.trig.getBoundingClientRect();
    const mw = Math.max(r.width, 150);
    this.menu.style.width = mw + 'px';
    this.menu.style.left = Math.min(Math.max(8, r.left), innerWidth - mw - 8) + 'px';
    const spaceBelow = innerHeight - r.bottom - 12;
    const estH = Math.min(260, this.opts.length * 38 + 14);
    if (spaceBelow < estH && r.top > estH) {
      this.menu.classList.add('up');
      this.menu.style.top = (r.top - estH - 6) + 'px';
    } else {
      this.menu.classList.remove('up');
      this.menu.style.top = (r.bottom + 6) + 'px';
    }
  }

  open() {
    if (this._open) return;
    this._open = true;
    this.trig.setAttribute('aria-expanded', 'true');
    this.menu.classList.add('open');
    this._position();
    this._highlight(this._idx);
    this.pop.x = 0.25; this.pop.v = 6; this.pop.to = 1;
    const c = at(this.trig, 1, 0);
    ticks(c.x - 6, c.y - 3, { dir: -0.9, n: 3, r: 4, len: 12, fan: 0.4, life: 0.4 });
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this.trig.setAttribute('aria-expanded', 'false');
    this.menu.classList.remove('open');
    this.pop.x = 0; this.pop.to = 0;
  }

  _pick(i, quiet) {
    const o = this.opts[i];
    if (!o) return;
    const changed = this._idx !== i;
    this._idx = i;
    this._val = o.v;
    this.lbl.textContent = o.t;
    this.optEls.forEach((el, n) => el.setAttribute('aria-selected', String(n === i)));
    this.internals.setFormValue(o.v);
    this.close();
    if (!quiet) {
      this.sq.s.x = 0.82;
      const c = at(this.trig);
      ticks(c.x + c.w / 2 - 4, c.y - c.h / 2 - 4, { dir: -0.9, n: 3, r: 4, len: 13, fan: 0.45, life: 0.42 });
      puff(c.x + c.w / 2 + 4, c.y, { size: 7, n: 3, vx: 16, vy: -8, life: 0.45 });
      sfx('kachi', c.x + c.w / 2 + 12, Math.max(36, c.y - 32), { size: 76, rot: -0.1, life: 0.65, ...hollow() });
      if (changed) this.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  frame(dt) {
    this.sq.step(dt);
    if (this._open) {
      const p = Math.max(0.05, this.pop.step(dt));
      this.menu.style.transform = Math.abs(p - 1) < 0.002 ? '' : `scaleY(${p}) scaleX(${1 + (1 - p) * 0.08})`;
    }
  }
}
define('sakuga-select', SakugaSelect);

/* ============================================================================
 * 5. <sakuga-tabs>
 *    - Compact tabs with sliding spring indicator, wedges, puff & speed lines
 *    - Supports get/set value and selected
 * ========================================================================== */
class SakugaTabs extends Base {
  static fromChildren = true;
  static observedAttributes = ['selected'];
  static css = `
    :host { display: inline-block; margin-top: 6px; max-width: 100%; }
    .tabs {
      position: relative; display: flex;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink);
      border-radius: 11px;
      background: var(--sk-card);
      box-shadow: var(--sk-sh-sm, 4px 4px 0 var(--sk-soft));
    }
    .ind {
      position: absolute; top: -8px; bottom: -1px; left: 0; width: 10px;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink); border-bottom: 0;
      border-radius: 11px 11px 0 0;
      background: var(--sk-card);
      margin: 0 0 0 calc(var(--sk-bw-sm, 2.6px) * -1);
      will-change: transform, width;
    }
    button {
      position: relative; padding: 7px 14px; border: 0;
      border-left: 2px solid var(--sk-ink); background: none;
      color: var(--sk-ink);
      font: 700 13.5px/1.2 "Avenir Next", "Nunito", -apple-system, "PingFang SC", system-ui, sans-serif;
      white-space: nowrap; cursor: pointer;
      transition: translate .18s cubic-bezier(.3, 1.6, .5, 1);
    }
    button:first-of-type { border-left-color: transparent; }
    button[aria-selected=true] { font-weight: 800; translate: 0 -4px; border-left-color: transparent; color: var(--sk-acc); }
    button[aria-selected=true] + button { border-left-color: transparent; }
  `;

  get selected() { return this.tabs ? this.tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') : +(this.getAttribute('selected') || 0); }
  set selected(i) { if (this.tabs) this.go(+i, true); else this.setAttribute('selected', i); }
  get value() { const t = this.tabs?.[this.selected]; return t ? t.dataset.value : ''; }
  set value(v) {
    if (!this.tabs) return;
    const idx = this.tabs.findIndex((t) => t.dataset.value === String(v));
    if (idx >= 0) this.go(idx, true);
  }
  attributeChangedCallback(_, __, v) { if (this.tabs && +v !== this.selected) this.go(+v || 0, true); }

  render() {
    const opts = [...this.querySelectorAll('option')].map((o, i) => ({
      v: o.hasAttribute('value') ? o.getAttribute('value') : String(i),
      t: o.textContent.trim()
    }));
    return `<div class="tabs" role="tablist" part="tabs" aria-label="${esc(this.getAttribute('label') || 'Tabs')}"><span class="ind" part="indicator"></span>`
      + opts.map((o) => `<button type="button" role="tab" part="tab" aria-selected="false" tabindex="-1" data-value="${esc(o.v)}">${esc(o.t)}</button>`).join('')
      + `</div>`;
  }

  go(i, quiet) {
    const tabs = this.tabs;
    i = Math.max(0, Math.min(tabs.length - 1, i));
    if (i === this.selected && !quiet) return;
    tabs.forEach((t, n) => { t.setAttribute('aria-selected', String(n === i)); t.tabIndex = n === i ? 0 : -1; });
    const t = tabs[i];
    this.dir = Math.sign(t.offsetLeft - this.sx.to) || 1;
    this.sx.to = t.offsetLeft; this.sw.to = t.offsetWidth;
    if (quiet) { this.sx.x = this.sx.to; this.sw.x = this.sw.to; this.sx.v = 0; }
    else {
      this.pending = true; this.up.x = -4;
      this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { index: i, value: t.dataset.value, label: t.textContent } }));
    }
  }

  setup() {
    this.ind = this.$('.ind'); this.tabs = this.$$('button[role=tab]');
    this.sx = new Spring(0, 320, 23); this.sw = new Spring(10, 320, 26); this.up = new Spring(0, 420, 13);
    this.pending = false; this.dir = 1;
    this.tabs.forEach((t, i) => {
      t.addEventListener('click', () => this.go(i));
      t.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key];
        if (!d) return;
        e.preventDefault();
        const n = Math.abs(d) > 1 ? (d < 0 ? 0 : this.tabs.length - 1) : (i + d + this.tabs.length) % this.tabs.length;
        this.go(n); this.tabs[n].focus();
      });
    });
    this.go(+(this.getAttribute('selected') || 0), true);
    new ResizeObserver(() => this.go(this.selected, true)).observe(this.$('.tabs'));
  }

  frame(dt) {
    const sx = this.sx, x = sx.step(dt), w = this.sw.step(dt) + Math.min(36, Math.abs(sx.v) * 0.05), u = this.up.step(dt);
    this.ind.style.transform = `translate(${x - (sx.v < 0 ? 0 : w - this.sw.x)}px, ${u}px)`;
    this.ind.style.width = w + 'px';
    if (this.pending && Math.abs(x - sx.to) < 3) {
      this.pending = false; this.up.x = -6;
      const c = at(this.tabs[this.selected]), dir = this.dir;
      ticks(c.x, c.y - c.h / 2 - 10, { dir: -Math.PI / 2, n: 3, r: 4, len: 13, fan: 0.5, life: 0.45 });
      puff(c.x - dir * (c.w / 2 + 10), c.y - 4, { size: 7.5, n: 4, vx: -dir * 18, vy: -10, life: 0.6 });
      lines(c.x - dir * c.w / 2, c.y, { n: 4, dir: dir > 0 ? Math.PI : 0, len: 28, spread: 8 });
    }
  }
}
define('sakuga-tabs', SakugaTabs);

/* ============================================================================
 * 6. <sakuga-toast>
 *    - Supports el.show(text, 'ok' | 'error')
 *    - Auto-wraps long messages up to min(92vw, 460px)
 *    - Zero pointer interception when hidden
 * ========================================================================== */
class SakugaToast extends Base {
  static css = `
    :host {
      position: fixed; left: 22px; bottom: 22px; z-index: 90;
      pointer-events: none;
    }
    .toast {
      position: relative;
      display: flex; align-items: center; gap: 10px;
      min-width: 220px; max-width: min(92vw, 460px); width: max-content;
      padding: 11px 14px;
      border: var(--sk-bw-sm, 2.6px) solid var(--sk-ink);
      border-radius: var(--sk-r, 14px);
      background: var(--sk-card);
      color: var(--sk-ink);
      box-shadow: var(--sk-sh);
      font-weight: 700; font-size: 14px; line-height: 1.4;
      visibility: hidden; pointer-events: none;
      will-change: transform;
    }
    .toast.on { visibility: visible; pointer-events: auto; }
    .toast.err {
      border-color: var(--sk-err, #e63973);
      box-shadow: 5px 5px 0 var(--sk-err-soft, #ffc2d8);
    }
    .ic {
      display: grid; place-items: center; flex: none;
      width: 26px; height: 26px; border-radius: 50%;
      background: var(--sk-pri); border: 2.2px solid var(--sk-ink);
    }
    .toast.err .ic { background: var(--sk-err, #e63973); border-color: var(--sk-ink); }
    .ic svg { width: 14px; height: 14px; fill: none; stroke: #fff; stroke-width: 3.8; stroke-linecap: round; stroke-linejoin: round; }
    .msg { word-break: break-word; }
    .x {
      margin-left: auto; flex: none; width: 24px; height: 24px; padding: 0; border: 0;
      border-radius: 50%; background: none; color: var(--sk-dim);
      font-weight: 900; font-size: 14px; cursor: pointer;
    }
    .x:hover { color: var(--sk-ink); }
  `;

  get open() { return this.state > 0 && this.state < 3; }

  render() {
    return `<div class="toast" part="toast">`
      + `<span class="ic" aria-hidden="true"><svg class="ic-ok" viewBox="0 0 20 20"><path d="M3.5 10.5l4.5 4.5 8.5-10"/></svg><svg class="ic-err" viewBox="0 0 20 20" style="display:none"><path d="M5 5l10 10M15 5L5 15"/></svg></span>`
      + `<span class="msg" role="status"></span>`
      + `<button class="x" type="button" part="close" aria-label="Dismiss">✕</button>`
      + `</div>`;
  }

  setup() {
    this.toast = this.$('.toast');
    this.msgEl = this.$('.msg');
    this.icOk = this.$('.ic-ok');
    this.icErr = this.$('.ic-err');
    this.sx = new Spring(-280, 280, 18);
    this.ss = new Spring(1, 420, 26);
    this.state = 0; this.at0 = 0; this.t = 0; this.kind = 'ok';
    this.$('.x').addEventListener('click', () => this.hide());
  }

  show(text, type = 'ok') {
    if (!this.toast) return;
    this.kind = type === 'error' ? 'error' : 'ok';
    this.msgEl.textContent = text ?? '';
    const isErr = this.kind === 'error';
    this.toast.classList.toggle('err', isErr);
    this.icOk.style.display = isErr ? 'none' : '';
    this.icErr.style.display = isErr ? '' : 'none';
    this.toast.classList.add('on');
    this.sx.x = -260; this.sx.v = 960; this.sx.to = 0;
    this.ss.x = 1; this.ss.to = 1; this.ss.k = 420;
    this.state = 1;
    if (fx.calm) { this.sx.x = 0; this.sx.v = 0; }
  }

  hide() {
    if (!this.open) return;
    this.state = 3; this.ss.to = 0; this.ss.k = 500;
    const c = at(this.toast);
    puff(c.x, c.y, { size: 8, n: 4, life: 0.45 });
  }

  frame(dt) {
    this.t += dt;
    if (!this.state) return;
    const x = this.sx.step(dt), sc = this.ss.step(dt);
    const st = 1 + Math.min(1.4, Math.abs(this.sx.v) * 0.0016);
    this.toast.style.transform = `translateX(${x}px) scale(${st * sc}, ${sc / Math.sqrt(st)})`;
    if (this.state === 1) {
      const c = at(this.toast);
      if (Math.random() < 0.75) lines(c.x - c.w / 2 - 6, c.y + rnd(-12, 12), { n: 1, dir: Math.PI, len: 70, spread: 2, life: 0.2 });
      if (x > -10) {
        this.state = 2; this.at0 = this.t;
        lines(c.x - c.w / 2 - 4, c.y, { n: 8, dir: Math.PI, len: 60, spread: 16, life: 0.36 });
        for (const u of [-0.46, -0.3, -0.15]) {
          puff(c.x + c.w * u, c.y + c.h / 2 + 3, { size: rnd(7, 10), n: 4, vx: -rnd(10, 26), vy: -7, life: rnd(0.6, 0.9) });
        }
        shards(c.x - c.w / 2, c.y + 10, { n: this.kind === 'error' ? 7 : 4, size: 4, dir: Math.PI + 0.5, arc: 1.8 });
        ticks(c.x + 28, c.y + c.h / 2 + 10, { dir: 0.5, n: 2, r: 4, len: 14 });
        if (this.kind === 'error') {
          wob(c.x - c.w / 2 - 6, c.y, { dir: -1, r: 14 });
          wob(c.x + c.w / 2 + 6, c.y, { dir: 1, r: 14 });
          sfx('don', c.x - 16, c.y - 46, { size: 92, rot: -0.08, life: 0.85, ...hollow() });
        } else {
          sfx('zuza', c.x - 24, c.y - 48, { size: 102, rot: -0.1, life: 0.85, ...dotted() });
          wob(c.x + c.w / 2 + 6, c.y, { dir: 1 });
        }
      }
    } else if (this.state === 2 && this.t - this.at0 > (+this.getAttribute('duration') || (this.kind === 'error' ? 3.8 : 2.6))) {
      this.hide();
    } else if (this.state === 3 && (sc < 0.03 || fx.calm)) {
      this.state = 0; this.toast.classList.remove('on'); this.toast.style.transform = '';
    }
  }
}
define('sakuga-toast', SakugaToast);

})();
