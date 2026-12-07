(() => {
  'use strict';

  function create({ surface, selector = 'button[data-buy-id]', quote, buy, onStart }) {
    const document = surface.ownerDocument;
    const window = document.defaultView;
    const listeners = new window.AbortController();
    const { signal } = listeners;
    let drag = null;
    let suppressClick = null;

    function sourceAvailable(source) {
      return source.isConnected && surface.contains(source) && !source.disabled;
    }

    function makeGhost(source, action) {
      const size = source.getBoundingClientRect();
      const element = document.createElement('div');
      element.className = 'market-card purchase-ghost';
      element.setAttribute('aria-hidden', 'true');
      element.inert = true;
      const art = document.createElement('span');
      art.className = 'purchase-ghost-art';
      const front = source.querySelector('.prop-card-face, .pack-playing-face');
      const image = front ? null : source.querySelector('img');
      if (front) {
        art.append(front.cloneNode(true));
      } else if (image?.complete && image.naturalWidth) {
        const illustration = image.cloneNode(false);
        illustration.removeAttribute('id');
        illustration.alt = '';
        illustration.draggable = false;
        art.append(illustration);
      } else {
        art.textContent = source.querySelector('.glyph, .item-mark, .fortune-slot-glyph')?.textContent || '◇';
      }
      element.append(art);
      const priceText = Number.isFinite(action.price) ? String(action.price) : action.priceText || '';
      if (priceText) {
        const price = document.createElement('span');
        price.className = 'purchase-ghost-price';
        price.textContent = priceText;
        element.append(price);
      }
      Object.assign(element.style, { left: '0px', top: '0px', width: `${size.width}px`, height: `${size.height}px` });
      document.body.append(element);
      const frame = element.getBoundingClientRect();
      return { element, x: frame.left + frame.width / 2, y: frame.top + frame.height / 2 };
    }

    function dropTarget(current, event) {
      const target = current.targets?.targetAt(event.clientX, event.clientY);
      return target?.isConnected && !target.hidden ? target : null;
    }

    function highlight(current, target) {
      if (current.target === target) return;
      current.target?.removeAttribute('data-drop-ready');
      target?.setAttribute('data-drop-ready', '');
      current.target = target;
    }

    function finish(event) {
      const current = drag;
      drag = null;
      if (!current?.ghost) return;
      const { source, action, id } = current;
      let target;
      try {
        if (event && sourceAvailable(source)) target = dropTarget(current, event);
      } finally {
        suppressClick = id;
        delete source.dataset.buyDragging;
        highlight(current, null);
        current.ghost.element.remove();
        try {
          if (source.hasPointerCapture?.(id)) source.releasePointerCapture(id);
        } catch {}
        current.targets?.close();
      }
      if (!target || !sourceAvailable(source)) return;
      const latest = quote(source);
      if (latest && latest.id === action.id && latest.price === action.price) buy(action, target, { x: event.clientX, y: event.clientY });
    }

    function cancel() { finish(); }

    function destroy() {
      try { cancel(); }
      finally { listeners.abort(); }
    }

    surface.addEventListener('pointerdown', event => {
      if (event.isPrimary === false || event.button !== 0 || drag) return;
      const source = event.target.closest?.(selector);
      if (!source || !sourceAvailable(source) || !quote(source)) return;
      drag = { source, id: event.pointerId, x: event.clientX, y: event.clientY, action: null, ghost: null, targets: null, target: null };
    }, { signal });

    surface.addEventListener('dragstart', event => {
      if (event.target.closest?.(selector)) event.preventDefault();
    }, { signal });

    window.addEventListener('pointermove', event => {
      const current = drag;
      if (current?.id !== event.pointerId) return;
      if (!sourceAvailable(current.source)) return cancel();

      if (!current.ghost) {
        const threshold = event.pointerType === 'touch' ? 9 : 7;
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < threshold) return;
        const action = quote(current.source);
        if (!action) return cancel();
        current.action = action;
        current.ghost = makeGhost(current.source, action);
        current.source.dataset.buyDragging = '';
        try { current.source.setPointerCapture(event.pointerId); } catch {}
        let targets;
        try {
          targets = onStart(action);
        } catch (error) {
          cancel();
          throw error;
        }
        if (drag !== current) {
          targets?.close();
          return;
        }
        if (!targets) return cancel();
        current.targets = targets;
      }

      if (event.cancelable) event.preventDefault();
      const { element, x, y } = current.ghost;
      element.style.left = `${event.clientX - x}px`;
      element.style.top = `${event.clientY - y}px`;
      try {
        highlight(current, dropTarget(current, event));
      } catch (error) {
        cancel();
        throw error;
      }
    }, { passive: false, signal });

    window.addEventListener('pointerup', event => {
      if (drag?.id === event.pointerId) finish(event);
    }, { signal });

    window.addEventListener('pointercancel', event => {
      if (drag?.id === event.pointerId) cancel();
    }, { signal });

    surface.addEventListener('lostpointercapture', event => {
      if (event.target === drag?.source && event.pointerId === drag.id) cancel();
    }, { signal });

    window.addEventListener('pointerdown', event => {
      if (event.isPrimary !== false) suppressClick = null;
    }, { capture: true, signal });

    window.addEventListener('click', event => {
      if (suppressClick === null || (!event.detail && !event.pointerType)) return;
      if (event.pointerId > 0 && event.pointerId !== suppressClick) return;
      suppressClick = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true, signal });

    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !drag?.ghost) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    }, { capture: true, signal });

    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('resize', cancel, { signal });
    window.visualViewport?.addEventListener('resize', cancel, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); }, { signal });

    return { active: () => Boolean(drag?.ghost), cancel, destroy };
  }

  globalThis.BurrowMarketDrag = Object.freeze({ create });
})();
