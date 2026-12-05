// Keep adjacent months ready so they can be revealed while dragging.
export function monthPager(view, { surface = view, panel, canStep, commit }) {
  const track = document.createElement('div');
  track.className = 'month-track';
  let drag, moving, revision = 0;
  let available = [false, false];

  function reset() {
    revision++;
    moving = false;
    drag = null;
    available = [canStep(-1), canStep(1)];
    track.replaceChildren(...[-1, 0, 1].map(step => {
      const wrapper = document.createElement('div');
      wrapper.className = 'month-panel';
      wrapper.inert = step !== 0;
      if (!step || available[Number(step > 0)]) wrapper.append(panel(step));
      return wrapper;
    }));
    track.style.transform = '';
    view.replaceChildren(track);
  }

  function translate(offset, width) {
    const scale = window.devicePixelRatio || 1;
    const x = Math.round((offset - width) * scale) / scale;
    track.style.transform = 'translateX(' + x + 'px)';
  }

  function step(direction, offset = 0) {
    if (moving || !track.isConnected || (direction && !available[Number(direction > 0)])) return;
    const width = view.getBoundingClientRect().width;
    const target = -direction * width;
    const finish = () => {
      moving = false;
      if (direction) {
        commit(direction);
        reset();
      } else {
        track.style.transform = '';
      }
    };
    if (!width || target === offset || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    moving = true;
    const currentRevision = revision;
    const duration = 110 + Math.min(Math.abs(target - offset) / width, 1) * 175;
    let start;
    function frame(time) {
      if (currentRevision !== revision || !track.isConnected) return;
      start ??= time;
      const progress = Math.min(1, (time - start) / duration);
      if (progress === 1) { finish(); return; }
      const eased = direction && offset ? 1 - (1 - progress) ** 3 : progress * progress * (3 - 2 * progress);
      translate(offset + (target - offset) * eased, width);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  surface.addEventListener('pointerdown', event => {
    if (!track.isConnected || moving || !event.isPrimary || event.button !== 0 || !view.clientWidth) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0,
      width: view.getBoundingClientRect().width, horizontal: false };
  });
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = Math.abs(event.clientY - drag.y);
    if (!drag.horizontal) {
      if (dy >= 8 && dy > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 6 || Math.abs(dx) < dy) return;
      drag.horizontal = true;
      surface.setPointerCapture(event.pointerId);
    }
    const { width } = drag;
    drag.offset = Math.max(available[1] ? -width : 0, Math.min(available[0] ? width : 0, dx));
    translate(drag.offset, width);
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === 'lostpointercapture' && event.target !== surface) return;
    const { offset, horizontal } = drag;
    drag = null;
    if (!horizontal) return;
    const commit = event.type === 'pointerup' && Math.abs(offset) >= 44;
    step(commit ? -Math.sign(offset) : 0, offset);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
    surface.addEventListener(type, endDrag);
  }
  return { reset, step };
}
