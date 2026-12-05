import { h, dateToStr, todayStr, setSwitchIndex, slidingContent } from '../util.js';
import { monthPager } from '../month-pager.js';

const currentMonth = () => todayStr().slice(0, 7);
const firstMonth = '1900-01';
const monthLabel = key => new Date(key + '-01T12:00:00').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

export function shiftMonth(key, offset) {
  const [year, month] = key.split('-').map(Number);
  return dateToStr(new Date(year, month - 1 + offset, 1)).slice(0, 7);
}

export function withinPeriod(date, from, to) {
  const month = date.slice(0, 7);
  return month >= from && month <= to;
}

export function periodChart(title, state, draw, { swipe = false } = {}) {
  const latest = currentMonth();
  state.month ||= latest;
  state.from ||= state.month;
  state.to ||= state.month;
  const graph = h('div', { class: 'period-graph' });
  const label = h('b', { 'aria-live': 'polite' });
  const step = offset => {
    if (pager) { pager.step(offset); return; }
    state.month = shiftMonth(state.month, offset);
    update(offset);
  };
  const prev = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Предыдущий месяц', onclick: () => step(-1) }, '‹');
  const next = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Следующий месяц', onclick: () => step(1) }, '›');
  const nav = h('div', { class: 'period-nav' }, prev, label, next);

  const monthInput = value => h('input', {
    type: 'month', required: true, min: firstMonth, max: latest, value,
    placeholder: 'ГГГГ-ММ', pattern: '[0-9]{4}-(0[1-9]|1[0-2])',
  });
  const from = monthInput(state.from);
  const to = monthInput(state.to);
  const error = h('p', { class: 'field-error sub', role: 'status' });
  const form = h('form', { class: 'period-form', onsubmit: event => {
    event.preventDefault();
    if (from.value < firstMonth || to.value > latest || from.value > to.value) {
      error.textContent = 'Укажи месяцы по порядку, до текущего включительно.';
      return;
    }
    const direction = from.value.localeCompare(state.from) || to.value.localeCompare(state.to);
    state.from = from.value;
    state.to = to.value;
    error.textContent = '';
    update(direction);
  } },
  h('label', { class: 'field' }, h('span', null, 'С месяца'), from),
  h('label', { class: 'field' }, h('span', null, 'По месяц'), to),
  h('button', { class: 'btn small', type: 'submit' }, 'Показать'), error);

  const controls = h('div', { class: 'period-controls' }, nav, form);
  let resize;
  const monthView = h('div', { class: 'month-viewport' });
  const pager = swipe ? monthPager(monthView, {
    canStep: direction => direction < 0 ? state.month > firstMonth : state.month < latest,
    panel: direction => {
      const month = shiftMonth(state.month, direction);
      return draw(month, month);
    },
    commit: direction => {
      state.month = shiftMonth(state.month, direction);
      updateNav();
    },
  }) : null;
  const modeBar = h('div', {
    class: 'seg two sliding-switch period-mode', role: 'group', 'aria-label': 'Период графика',
  }, Object.entries({ month: 'Месяц', range: 'Диапазон' }).map(([mode, text]) =>
    h('button', { type: 'button', onclick: () => {
      if ((state.mode || 'month') === mode) return;
      state.mode = mode;
      const height = controls.getBoundingClientRect().height;
      resize?.cancel();
      update();
      const end = controls.getBoundingClientRect().height;
      if (height !== end && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        resize = controls.animate([{ height: height + 'px' }, { height: end + 'px' }], {
          duration: 300, easing: 'cubic-bezier(.25, .6, .3, 1)',
        });
      }
    } }, text)));
  function updateNav() {
    label.textContent = monthLabel(state.month);
    prev.disabled = state.month <= firstMonth;
    next.disabled = state.month >= latest;
  }

  function update(direction) {
    const useRange = state.mode === 'range';
    nav.hidden = useRange;
    form.hidden = !useRange;
    updateNav();
    setSwitchIndex(modeBar, Number(useRange));
    if (pager && !useRange) {
      pager.reset();
      graph.replaceChildren(monthView);
      return;
    }
    const content = draw(useRange ? state.from : state.month, useRange ? state.to : state.month);
    graph.replaceChildren(slidingContent(content, direction));
  }
  update();
  return h('div', { class: 'period-chart' }, title ? h('span', { class: 'muted period-title' }, title) : null,
    modeBar, controls, graph);
}
