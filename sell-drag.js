(() => {
  'use strict';

  const cardSelector = '[data-sell-kind][data-sell-id][data-sell-slot]';
  const dropTargets = globalThis.BurrowDropTargets;

  function create({ surface, zone, title, name, refund, status, quote, sell, onOpen, onReorder, showUse, use }) {
    let pointer = null;
    let suppressClick = null;

    function showZone(action) {
      title.textContent = '拖到这里出售';
      name.textContent = action.name;
      refund.textContent = `+${action.price} 金币`;
      zone.hidden = false;
    }

    function hideZone() {
      zone.hidden = true;
      zone.removeAttribute('data-ready');
      dropTargets.reset(zone);
    }

    function markSaleTarget(ready) {
      if (zone.hasAttribute('data-ready') === ready) return;
      zone.toggleAttribute('data-ready', ready);
      title.textContent = ready ? '松手出售' : '拖到这里出售';
    }

    function announce(message) {
      status.textContent = message;
    }

    function positionGhost(current, x, y) {
      const { element, offsetX, offsetY } = current.ghost;
      element.style.left = `${x - offsetX}px`;
      element.style.top = `${y - offsetY}px`;
    }

    function available(source) {
      return source.isConnected && surface.contains(source) && !source.disabled;
    }

    function containsPoint(element, x, y) {
      if (!element?.isConnected || element.hidden) return false;
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    }

    function insideCrew(current, x, y) {
      return current.reorder && containsPoint(current.row, x, y);
    }

    function useTargetAt(current, x, y) {
      const target = current.useDrop?.targetAt(x, y);
      return target?.isConnected && !target.hidden ? target : null;
    }

    function markUseTarget(current, target) {
      if (current.useTarget === target) return;
      current.useTarget?.removeAttribute('data-drop-ready');
      current.useTarget = target;
      target?.setAttribute('data-drop-ready', '');
    }

    function closePointer(event) {
      const current = pointer;
      pointer = null;
      if (!current?.ghost) return;
      const { action, capture, ghost, id, reorder, source, useDrop } = current;
      let saleDrop = false;
      let index = null;
      let useTarget = null;
      let ghostBox;
      if (event && available(source)) {
        const { clientX: x, clientY: y } = event;
        if (insideCrew(current, x, y)) index = reorder.preview(x, y);
        else {
          useTarget = useTargetAt(current, x, y);
          saleDrop = !useTarget && action.canSell !== false && dropTargets.hit(zone, x, y);
        }
        if (Number.isInteger(index) && index !== current.from) {
          positionGhost(current, x, y);
          ghostBox = ghost.element.getBoundingClientRect();
        }
      }

      suppressClick = id;
      surface.removeAttribute('data-selling');
      source.removeAttribute('data-sale-dragging');
      ghost.element.remove();
      hideZone();
      markUseTarget(current, null);
      try {
        if (capture.hasPointerCapture?.(id)) capture.releasePointerCapture(id);
      } catch {}
      useDrop?.close();
      if (ghostBox) {
        announce('');
        let committed = false;
        try { committed = onReorder(source, index, ghostBox) === true; }
        finally {
          if (!committed) reorder.restore();
        }
        if (committed) {
          if (current.focused && document.activeElement === document.body) source.focus({ preventScroll: true });
          return;
        }
      } else {
        reorder?.restore();
      }
      if (saleDrop) {
        announce(sell(action) ? `已售出${action.name}` : '出售已取消');
        return;
      }
      if (useTarget) {
        announce('');
        use(action, useTarget, { x: event.clientX, y: event.clientY });
        return;
      }
      announce(reorder || useDrop ? '' : '出售已取消');
      if (current.focused && source.isConnected && document.activeElement === document.body) {
        source.focus({ preventScroll: true });
      }
    }

    function cancel() {
      closePointer();
    }

    function makeGhost(source, label, crewReorder) {
      const ghost = document.createElement('div');
      ghost.className = 'sale-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.inert = true;
      const art = document.createElement('span');
      art.className = 'sale-ghost-art';
      const front = source.querySelector('.prop-card-face');
      const image = front ? null : source.querySelector('img');
      if (front) {
        art.append(front.cloneNode(true));
      } else if (image?.complete && image.naturalWidth) {
        const illustration = image.cloneNode(false);
        illustration.removeAttribute('id');
        illustration.alt = '';
        illustration.draggable = false;
        art.append(illustration);
      } else art.textContent = '◇';
      const caption = document.createElement('span');
      caption.className = 'sale-ghost-name';
      caption.textContent = label;
      if (crewReorder) {
        const card = source.getBoundingClientRect();
        const nameplate = source.querySelector('.loadout-card-name')?.getBoundingClientRect();
        const innerHeight = card.height - (source.offsetHeight - source.clientHeight);
        const artHeight = (front || image)?.getBoundingClientRect().height || innerHeight - (nameplate?.height || 0);
        ghost.classList.add('crew-reorder-ghost');
        caption.hidden = !nameplate?.height;
        Object.assign(ghost.style, {
          width: `${card.width}px`,
          height: `${card.height}px`,
          gridTemplateRows: caption.hidden ? 'minmax(0, 1fr)' : `${Math.max(0, artHeight)}px minmax(0, 1fr)`,
        });
      }
      ghost.append(art, caption);
      ghost.style.left = ghost.style.top = '0px';
      document.body.append(ghost);
      const box = ghost.getBoundingClientRect();
      return { element: ghost, offsetX: box.left + box.width / 2, offsetY: box.top + box.height / 2 };
    }

    surface.addEventListener('pointerdown', event => {
      if (event.isPrimary === false || event.button !== 0 || pointer) return;
      const source = event.target.closest?.(cardSelector);
      if (!source || !available(source)) return;
      const action = quote(source);
      if (!action) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, source, action, ghost: null };
    });

    surface.addEventListener('dragstart', event => {
      if (event.target.closest(cardSelector)) event.preventDefault();
    });

    window.addEventListener('pointermove', event => {
      const current = pointer;
      if (current?.id !== event.pointerId) return;
      const { source, action } = current;
      if (!available(source)) return closePointer();
      if (!current.ghost) {
        const threshold = event.pointerType === 'touch' ? 9 : 7;
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < threshold) return;
        const parent = source.parentElement;
        const row = onReorder && source.dataset.sellKind === 'companion' && parent.id === 'crew' && parent.childElementCount > 1
          ? parent : null;
        current.row = row;
        current.from = Number(source.dataset.sellSlot);
        current.focused = document.activeElement === source;
        current.reorder = row && globalThis.BurrowCardReorder?.start(row, source);
        current.capture = current.reorder ? surface : source;
        current.ghost = makeGhost(source, action.name, Boolean(current.reorder));
        source.dataset.saleDragging = '';
        surface.dataset.selling = '';
        try { current.capture.setPointerCapture(event.pointerId); } catch {}
        onOpen();
        if (pointer !== current) return;
        const useDrop = use && showUse?.(action);
        if (pointer !== current) {
          useDrop?.close();
          return;
        }
        current.useDrop = useDrop;
        if (action.canSell !== false) {
          showZone(action);
          if (useDrop?.zone) dropTargets.place([zone, useDrop.zone], source);
          else dropTargets.place([zone], source, { side: Boolean(useDrop) });
        }
        announce('');
      }
      if (event.cancelable) event.preventDefault();
      const { clientX: x, clientY: y } = event;
      positionGhost(current, x, y);
      if (insideCrew(current, x, y)) {
        markSaleTarget(false);
        markUseTarget(current, null);
        current.reorder.preview(x, y);
        return;
      }
      const useTarget = useTargetAt(current, x, y);
      if (action.canSell !== false) markSaleTarget(!useTarget && dropTargets.hit(zone, x, y));
      markUseTarget(current, useTarget);
    }, { passive: false });

    window.addEventListener('pointerup', event => {
      if (pointer?.id !== event.pointerId) return;
      closePointer(event);
    });

    function cancelPointer(event) {
      if (pointer?.id === event.pointerId) closePointer();
    }

    window.addEventListener('pointercancel', cancelPointer);
    surface.addEventListener('lostpointercapture', event => {
      if (event.target === pointer?.capture) cancelPointer(event);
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
      if (event.key !== 'Escape' || !pointer?.ghost) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    }, true);

    return { active: () => Boolean(pointer?.ghost), cancel };
  }

  globalThis.BurrowSellDrag = Object.freeze({ create });
})();
