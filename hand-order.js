(() => {
  'use strict';

  const cardSelector = 'button[data-card]';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const slides = new WeakMap();

  function stopSlide(card) {
    const animation = slides.get(card);
    if (!animation) return;
    slides.delete(card);
    animation.cancel();
  }

  function slideFrom(card, from, resize = false) {
    if (reducedMotion.matches || !card.animate || !from.width) return;
    stopSlide(card);
    const to = card.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    if (Math.hypot(x, y) < 1 && !resize) return;
    const animation = card.animate([
      { translate: `${x}px ${y}px`, scale: resize ? from.width / to.width : 1 },
      { translate: '0px 0px', scale: 1 },
    ], { duration: resize ? 180 : 160, easing: 'cubic-bezier(.2,.75,.25,1)' });
    slides.set(card, animation);
    const clear = () => { if (slides.get(card) === animation) slides.delete(card); };
    animation.finished.then(clear, clear);
  }

  function start(row, source) {
    const cards = [...row.children];
    const from = cards.indexOf(source);
    if (from < 0 || cards.length < 2) return null;
    cards.forEach(stopSlide);
    const origin = row.getBoundingClientRect();
    const slots = cards.map(card => {
      const box = card.getBoundingClientRect();
      return box.left + box.width / 2 - origin.left;
    });
    let position = from;

    function move(index) {
      if (position === index || index < 0 || index >= cards.length || source.parentElement !== row) return;
      const neighbors = [...row.children].filter(card => card !== source);
      const previous = neighbors.map(card => card.getBoundingClientRect());
      const before = neighbors[index] || null;
      if (row.moveBefore) row.moveBefore(source, before);
      else row.insertBefore(source, before);
      neighbors.forEach((card, slot) => slideFrom(card, previous[slot]));
      position = index;
    }

    function preview(x, y) {
      const { left, right, top, bottom } = row.getBoundingClientRect();
      if (x < left || x > right || y < top - 15 || y > bottom + 8) return null;
      let nearest = 0;
      for (let index = 1; index < slots.length; index++) {
        if (Math.abs(x - left - slots[index]) < Math.abs(x - left - slots[nearest])) nearest = index;
      }
      move(nearest);
      return nearest;
    }

    return { move, preview, restore: () => move(from) };
  }

  function land(card, box) {
    slideFrom(card, box, true);
  }

  function create({ hand, enabled, onStart, move }) {
    let drag = null;
    let suppressClick = null;

    function makeGhost(source) {
      const box = source.getBoundingClientRect();
      const node = source.cloneNode(true);
      node.classList.remove('suggested');
      node.classList.add('hand-drag-ghost');
      node.removeAttribute('data-card');
      node.setAttribute('aria-hidden', 'true');
      node.inert = true;
      Object.assign(node.style, { left: '0px', top: '0px', width: `${box.width}px`, height: `${box.height}px` });
      document.body.append(node);
      const origin = node.getBoundingClientRect();
      return {
        node,
        x: origin.left + (origin.width - box.width) / 2,
        y: origin.top + (origin.height - box.height) / 2,
        width: box.width,
        height: box.height,
      };
    }

    function positionGhost(current, event) {
      const { node, x, y, width, height } = current.ghost;
      node.style.left = `${event.clientX - x - current.grabX * width}px`;
      node.style.top = `${event.clientY - y - current.grabY * height}px`;
    }

    function finish(event) {
      const current = drag;
      drag = null;
      if (!current?.ghost) return;
      suppressClick = current.id;
      const { source, reorder, ghost: { node, width, height } } = current;
      const index = event && enabled() && source.isConnected
        ? reorder.preview(event.clientX, event.clientY) : null;
      if (Number.isInteger(index)) positionGhost(current, event);
      const box = node.getBoundingClientRect();
      node.remove();
      delete hand.dataset.reordering;
      delete source.dataset.orderDragging;
      if (hand.hasPointerCapture(current.id)) hand.releasePointerCapture(current.id);
      if (!Number.isInteger(index) || (index !== current.from && !move(source, index, true))) reorder.restore();
      if (Number.isInteger(index) && source.isConnected) {
        land(source, { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height });
      }
      if (current.focused && source.isConnected && document.activeElement === document.body) source.focus({ preventScroll: true });
    }

    const cancel = () => finish();

    hand.addEventListener('pointerdown', event => {
      if (event.isPrimary === false || event.button !== 0 || drag || !enabled()) return;
      const source = event.target.closest(cardSelector);
      if (!source || source.disabled || hand.children.length < 2) return;
      const box = source.getBoundingClientRect();
      drag = {
        source, id: event.pointerId, x: event.clientX, y: event.clientY,
        grabX: (event.clientX - box.left) / box.width,
        grabY: (event.clientY - box.top) / box.height,
      };
    });

    hand.addEventListener('dragstart', event => {
      if (event.target.closest(cardSelector)) event.preventDefault();
    });

    window.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.source.isConnected) return cancel();
      if (!drag.ghost) {
        const threshold = event.pointerType === 'touch' ? 9 : 6;
        if (Math.abs(event.clientX - drag.x) < threshold) return;
        if (!enabled()) return cancel();
        onStart();
        drag.reorder = start(hand, drag.source);
        if (!drag.reorder) return cancel();
        drag.from = [...hand.children].indexOf(drag.source);
        drag.focused = document.activeElement === drag.source;
        drag.ghost = makeGhost(drag.source);
        drag.source.dataset.orderDragging = '';
        hand.dataset.reordering = '';
        try { hand.setPointerCapture(event.pointerId); } catch {}
      }
      if (event.cancelable) event.preventDefault();
      positionGhost(drag, event);
      drag.reorder.preview(event.clientX, event.clientY);
    }, { passive: false });

    window.addEventListener('pointerup', event => {
      if (drag?.id === event.pointerId) finish(event);
    });
    window.addEventListener('pointercancel', event => {
      if (drag?.id === event.pointerId) cancel();
    });
    hand.addEventListener('lostpointercapture', event => {
      if (event.target === hand && drag?.id === event.pointerId) cancel();
    });
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    window.visualViewport?.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });

    window.addEventListener('pointerdown', event => {
      if (event.isPrimary !== false) suppressClick = null;
    }, true);
    window.addEventListener('click', event => {
      if (suppressClick === null || (!event.detail && !event.pointerType)) return;
      if (event.pointerId > 0 && event.pointerId !== suppressClick) return;
      suppressClick = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !drag?.ghost) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    }, true);

    hand.addEventListener('keydown', event => {
      if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || drag || !enabled()) return;
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      const source = event.target.closest(cardSelector);
      if (!direction || !source) return;
      event.preventDefault();
      const index = [...hand.children].indexOf(source) + direction;
      if (index >= 0 && index < hand.children.length) move(source, index);
    });

    return { active: () => Boolean(drag?.ghost), cancel };
  }

  globalThis.BurrowCardReorder = Object.freeze({ start, land });
  globalThis.BurrowHandOrder = Object.freeze({ create });
})();
