// Простой линейный график на SVG, без внешних библиотек.
import { svg, h, fmtNum, fmtShort, fmtDate } from './util.js';

// points: [{ x: 'YYYY-MM-DD', y: число }] по возрастанию даты
export function lineChart(points, { unit = '', height = 190, monthly = false, inspectLabel = '', measurementDates = false } = {}) {
  if (!points.length) return h('div', { class: 'empty small' }, 'Пока нет данных для графика');
  let W = 340;
  const H = height, L = 38, R = measurementDates ? 24 : 12, T = 14, B = 26;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const padY = (max - min) * 0.12;
  min -= padY; max += padY;
  if (min < 0 && Math.min(...ys) >= 0) min = 0;
  const dateLabel = monthly
    ? value => new Date(value + 'T12:00:00').toLocaleDateString('ru-RU', { month: 'short', year: 'numeric' })
    : fmtShort;
  const times = points.map((p) => Date.parse(p.x));
  const t0 = times[0], t1 = times[times.length - 1];
  const positions = [0];
  if (measurementDates && t1 > t0) {
    for (let i = 1; i < times.length; i++) {
      const gap = times[i] - times[i - 1];
      positions.push(positions[i - 1] + (gap ? Math.max(50, gap / (t1 - t0) * (340 - L - R)) : 0));
    }
    W = Math.max(W, L + positions.at(-1) + R);
  }
  const px = i => {
    if (t0 === t1) return (L + W - R) / 2;
    return L + (measurementDates ? positions[i] : (times[i] - t0) / (t1 - t0) * (W - L - R));
  };
  const py = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);

  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'График' });
  // горизонтальные линии и подписи
  for (let i = 0; i < 4; i++) {
    const v = min + ((max - min) * i) / 3;
    const y = py(v);
    el.append(svg('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid' }));
    el.append(svg('text', { x: L - 6, y: y + 4, class: 'lbl', 'text-anchor': 'end' }, fmtNum(Math.round(v * 10) / 10)));
  }
  if (measurementDates) {
    if (W > 341) el.style.minWidth = Math.ceil(W) + 'px';
    points.forEach((point, i) => {
      if (i && point.x === points[i - 1].x) return;
      el.append(svg('text', { x: px(i), y: H - 6, class: 'lbl date-tick', 'text-anchor': 'middle' }, dateLabel(point.x)));
    });
  } else {
    el.append(svg('text', { x: L, y: H - 6, class: 'lbl', 'text-anchor': 'start' }, dateLabel(points[0].x)));
    if (points.length > 1) el.append(svg('text', { x: W - R, y: H - 6, class: 'lbl', 'text-anchor': 'end' }, dateLabel(points[points.length - 1].x)));
  }

  const d = points.map((p, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
  if (points.length > 1) {
    const area = `${d} L${px(points.length - 1).toFixed(1)} ${H - B} L${px(0).toFixed(1)} ${H - B} Z`;
    el.append(svg('path', { d: area, class: 'area' }));
    el.append(svg('path', { d, class: 'line' }));
  }
  const pointLabel = i => `${measurementDates ? fmtDate(points[i].x) : dateLabel(points[i].x)} · ${fmtNum(points[i].y)} ${unit}`.trim();
  points.forEach((p, i) => {
    el.append(svg('circle', { cx: px(i).toFixed(1), cy: py(p.y).toFixed(1), r: i === points.length - 1 ? 4.5 : 3, class: i === points.length - 1 ? 'dot last' : 'dot' },
      svg('title', null, pointLabel(i))));
  });
  if (!inspectLabel) return el;

  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', inspectLabel + '. Выберите точку касанием или стрелками.');
  const announcement = h('span', { class: 'chart-status', role: 'status' });
  const overlay = svg('g', { class: 'chart-selection', 'aria-hidden': 'true' });
  el.append(overlay);
  let selected = -1;

  function select(index) {
    selected = index;
    overlay.replaceChildren();
    announcement.textContent = index < 0 ? '' : pointLabel(index);
    if (index < 0) return;
    const x = px(index), y = py(points[index].y);
    const text = svg('text', { class: 'chart-tip-text', 'text-anchor': 'middle' }, pointLabel(index));
    overlay.append(text);
    const width = Math.min(W - 4, text.getComputedTextLength() + 18);
    const scroller = measurementDates ? el.parentElement : null;
    const scale = el.getBoundingClientRect().width / W;
    const start = scroller ? scroller.scrollLeft / scale : 0;
    const end = scroller ? start + scroller.clientWidth / scale : W;
    const left = Math.max(start + 2, Math.min(x - width / 2, end - 2 - width));
    const top = y < 38 ? y + 10 : y - 34;
    text.setAttribute('x', left + width / 2);
    text.setAttribute('y', top + 16);
    overlay.prepend(svg('circle', { cx: x, cy: y, r: 6, class: 'chart-ring' }),
      svg('rect', { x: left, y: top, width, height: 24, rx: 7, class: 'chart-tip' }));
  }

  el.addEventListener('click', event => {
    const matrix = el.getScreenCTM();
    if (!matrix) return;
    const tap = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    let nearest = -1;
    let distance = 24 / Math.hypot(matrix.a, matrix.b);
    points.forEach((point, i) => {
      const gap = Math.hypot(px(i) - tap.x, py(point.y) - tap.y);
      if (gap <= distance) { nearest = i; distance = gap; }
    });
    el.focus({ preventScroll: true });
    select(nearest === selected ? -1 : nearest);
  });
  el.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowRight': select(Math.min(points.length - 1, selected + 1)); break;
      case 'ArrowLeft': select(selected < 0 ? points.length - 1 : Math.max(0, selected - 1)); break;
      case 'Enter': case ' ': select(selected < 0 ? 0 : -1); break;
      case 'Escape': select(-1); break;
      default: return;
    }
    event.preventDefault();
  });
  el.addEventListener('blur', () => select(-1));
  const chart = h('div', { class: 'interactive-chart' + (measurementDates ? ' measurement-chart' : '') }, el, announcement);
  if (measurementDates) chart.addEventListener('scroll', () => select(-1), { passive: true });
  return chart;
}

