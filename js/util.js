// Общие мелкие функции: создание элементов, даты, числа, окна, уведомления.

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

let choiceId = 0;
const choiceMotion = new WeakMap();

function setChoiceOpen(toggle, open) {
  const panel = toggle.nextElementSibling;
  const from = panel.getBoundingClientRect().height;
  choiceMotion.get(panel)?.cancel();
  toggle.setAttribute('aria-expanded', String(open));
  setRevealed(panel, open);
  const contentHeight = panel.firstElementChild.getBoundingClientRect().height;
  const to = open ? contentHeight : 0;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const duration = 180 + 165 * Math.abs(from - to) / Math.max(from, to, contentHeight);
  choiceMotion.set(panel, panel.animate([{ height: from + 'px' }, { height: to + 'px' }], {
    duration, easing: open ? 'cubic-bezier(.25, .6, .32, 1)' : 'cubic-bezier(.4, 0, .45, 1)',
  }));
}

export function setRevealed(panel, open) {
  panel.classList.toggle('is-revealed', open);
  panel.inert = !open;
}

export function setSwitchIndex(control, index) {
  control.dataset.selected = index;
  Array.from(control.children, (button, position) => {
    button.classList.toggle('on', position === index);
    button.setAttribute('aria-pressed', String(position === index));
  });
}

export function slidingContent(content, direction) {
  return h('div', { 'data-slide': direction ? (direction > 0 ? 'next' : 'previous') : null }, content);
}

// Keep form validation and change events on the select, with an in-page picker.
export function choiceField(label, select, { className = '' } = {}) {
  select.hidden = true;
  const id = 'choice-options-' + ++choiceId;
  const value = h('span');
  const toggle = h('button', {
    class: 'choice-option choice-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': id,
    onclick: () => {
      if (toggle.getAttribute('aria-expanded') === 'true') setChoiceOpen(toggle, false);
      else openPicker();
    },
  }, value, h('span', { class: 'choice-arrow', 'aria-hidden': 'true' }));
  const buttons = Array.from(select.options, option => option.disabled ? null : h('button', {
    class: 'choice-option', type: 'button', onclick: () => {
      const changed = select.value !== option.value;
      select.value = option.value;
      closePicker();
      if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
    },
  }, option.textContent));
  const options = h('div', { class: 'reveal', inert: true, id },
    h('div', { class: 'reveal-clip' },
      h('div', { class: 'choice-options', role: 'group', 'aria-label': label }, buttons)));
  const picker = h('div', { class: 'choice' }, toggle, options);

  function openPicker() {
    const previous = document.querySelector('.choice-toggle[aria-expanded="true"]');
    if (previous && previous !== toggle) setChoiceOpen(previous, false);
    setChoiceOpen(toggle, true);
  }

  function closePicker() {
    toggle.focus({ preventScroll: true });
    setChoiceOpen(toggle, false);
  }

  function refresh() {
    value.textContent = select.selectedOptions[0]?.textContent || 'Выберите вариант';
    toggle.setAttribute('aria-label', label + ': ' + value.textContent);
    buttons.forEach((button, index) => {
      button?.setAttribute('aria-pressed', String(index === select.selectedIndex));
    });
    toggle.disabled = !buttons.some((button, index) => button && index !== select.selectedIndex);
    if (toggle.disabled) setChoiceOpen(toggle, false);
  }
  select.addEventListener('change', refresh);
  select.addEventListener('choice-refresh', refresh);
  select.addEventListener('invalid', event => {
    event.preventDefault();
    openPicker();
    toggle.focus();
  });
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    event.stopPropagation();
    closePicker();
  });
  refresh();
  return h('div', { class: ('choice-field ' + className).trim() }, h('span', null, label), select, picker);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v !== null && v !== undefined) el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const pad = (n) => String(n).padStart(2, '0');

export function dateToStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr() {
  return dateToStr(new Date());
}
export function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function fmtDate(s) {
  return parseDate(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
export function fmtDay(s) {
  return parseDate(s).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
}
export function fmtShort(s) {
  return parseDate(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
export function isDateStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseDate(s).getTime());
}

export function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// "82,5" и "82.5" -> 82.5; пусто или мусор -> null
export function num(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
export function fmtNum(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  const r = Math.round(n * 100) / 100;
  return String(r).replace('.', ',');
}
export function fmtVolume(kg) {
  if (kg >= 10000) return fmtNum(Math.round(kg / 100) / 10) + ' т';
  return fmtNum(Math.round(kg)) + ' кг';
}

// ---------- уведомление ----------
let toastTimer;
export function toast(msg, { top = false } = {}) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.toggle('toast-top', top);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- окна ----------
let openSheets = 0;
let overlayId = 0;

function mountOverlay(box, center = false) {
  const shade = h('div', { class: 'sheet-shade', 'aria-hidden': 'true' });
  const bg = h('div', { class: center ? 'sheet-bg center' : 'sheet-bg' }, shade, box);
  const opener = document.activeElement;
  document.body.append(bg);
  openSheets++;
  document.body.classList.add('noscroll');

  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const away = center ? 'translateY(12px) scale(.98)' : 'translateY(101%)';
  let motion = [];
  if (!reduce()) {
    motion = [
      shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 270, easing: 'ease-out' }),
      box.animate([{ transform: away, opacity: center ? .35 : 1 }, { transform: 'none', opacity: 1 }], {
        duration: center ? 240 : 345, easing: 'cubic-bezier(.22, .7, .3, 1)',
      }),
    ];
  }
  // Focus the container first so opening a panel never requests the keyboard.
  box.focus({ preventScroll: true });

  return {
    bg,
    async dismiss() {
      const active = document.activeElement;
      if (box.contains(active)) active.blur();
      box.inert = true;
      const start = { transform: getComputedStyle(box).transform, opacity: getComputedStyle(box).opacity };
      const shadeOpacity = getComputedStyle(shade).opacity;
      motion.forEach(animation => animation.cancel());
      if (!reduce()) {
        motion = [
          shade.animate([{ opacity: shadeOpacity }, { opacity: 0 }], { duration: 220, fill: 'forwards' }),
          box.animate([start, { transform: away, opacity: center ? 0 : 1 }], {
            duration: center ? 185 : 260, easing: 'cubic-bezier(.45, 0, .62, 1)', fill: 'forwards',
          }),
        ];
        await Promise.allSettled(motion.map(animation => animation.finished));
      }
      bg.remove();
      if (!--openSheets) document.body.classList.remove('noscroll');
      if (document.activeElement === document.body && opener?.matches('button, a[href]') && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    },
  };
}

export function sheet({ title, full = false, beforeClose, onClose }) {
  const body = h('div', { class: 'sheet-body' });
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Закрыть' }, '✕');
  const heading = h('h2', { id: 'overlay-title-' + ++overlayId }, title || '');
  const head = h('div', { class: 'sheet-head' }, heading, closeBtn);
  const box = h('div', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-modal': 'true',
    'aria-labelledby': heading.id, tabindex: '-1' }, head, body);
  const overlay = mountOverlay(box);
  let closed = false;
  let contentMotion;
  const api = {
    body, head, box,
    setTitle(t) { heading.textContent = t; },
    replaceContent(...nodes) {
      const animate = body.childElementCount && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      contentMotion?.cancel();
      body.replaceChildren(...nodes);
      if (animate) contentMotion = body.animate([
        { opacity: .55, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' },
      ], { duration: 210, easing: 'ease-out' });
    },
    async close() {
      if (closed || beforeClose?.() === false) return false;
      closed = true;
      try {
        if (onClose && (await onClose()) === false) {
          closed = false;
          return false;
        }
      } catch (e) { console.error(e); }
      await overlay.dismiss();
      return true;
    },
  };
  closeBtn.addEventListener('click', () => api.close());
  overlay.bg.addEventListener('click', (e) => { if (e.target === overlay.bg && !full) api.close(); });
  box.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented) api.close(); });
  return api;
}

// Диалог с вопросом и кнопками. buttons: [{label, value, kind}], возвращает value выбранной кнопки (или null).
export function dialog(message, buttons, title) {
  return new Promise((resolve) => {
    const id = 'overlay-title-' + ++overlayId;
    let closing = false;
    async function close(value) {
      if (closing) return;
      closing = true;
      await overlay.dismiss();
      resolve(value);
    }
    const box = h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', tabindex: '-1',
      'aria-labelledby': id, 'aria-describedby': title ? id + '-message' : null },
      title ? h('h3', { id }, title) : null,
      h('p', { id: title ? id + '-message' : id }, message),
      h('div', { class: 'dialog-btns' },
        buttons.map((b) => h('button', {
          type: 'button', class: 'btn ' + (b.kind || ''),
          onclick: () => close(b.value),
        }, b.label))));
    const overlay = mountOverlay(box, true);
  });
}
export function confirmDialog(message, okLabel = 'Да', danger = false, title) {
  return dialog(message, [
    { label: 'Отмена', value: false, kind: 'ghost' },
    { label: okLabel, value: true, kind: danger ? 'danger' : 'primary' },
  ], title);
}

// Follow the system keyboard's visual viewport. Ease only large recovery jumps.
export function trackVisualViewport(root, viewport = window.visualViewport) {
  if (!viewport) return;
  let frame, recovery, visibility;
  let previousHeight = viewport.height;
  let keyboard = false;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function keepFieldVisible() {
    const field = document.activeElement;
    if (!field?.matches('input, textarea, [contenteditable="true"]')) return;
    const body = field.closest('.sheet-body');
    if (!body) return;
    const bounds = body.getBoundingClientRect();
    const input = field.getBoundingClientRect();
    const offset = input.bottom > bounds.bottom - 12 ? input.bottom - bounds.bottom + 12
      : Math.min(0, input.top - bounds.top - 12);
    if (offset) body.scrollBy({ top: offset, behavior: reduce() ? 'instant' : 'smooth' });
  }

  function update() {
    frame = null;
    const height = viewport.height;
    const delta = height - previousHeight;
    const nextKeyboard = root.clientHeight - height > 110;
    if (keyboard && delta > 80 && !reduce()) {
      root.classList.add('viewport-recovering');
      clearTimeout(recovery);
      recovery = setTimeout(() => root.classList.remove('viewport-recovering'), 260);
    } else if (delta < 0) {
      clearTimeout(recovery);
      root.classList.remove('viewport-recovering');
    }
    root.style.setProperty('--visible-height', height + 'px');
    root.style.setProperty('--visible-top', viewport.offsetTop + 'px');
    root.classList.toggle('keyboard-open', nextKeyboard);
    if (delta) {
      clearTimeout(visibility);
      if (nextKeyboard && delta < 0) visibility = setTimeout(keepFieldVisible, 55);
    }
    keyboard = nextKeyboard;
    previousHeight = height;
  }

  function schedule() {
    if (frame == null) frame = requestAnimationFrame(update);
  }
  update();
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
}
