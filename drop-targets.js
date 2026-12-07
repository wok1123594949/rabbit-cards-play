(() => {
  'use strict';

  const edge = 8;
  const gap = 12;
  const cardSelector = '.card, [data-target-card], .fortune-slot';

  const clamp = (value, lower, upper) => Math.max(lower, Math.min(value, upper));

  function viewportFor(source) {
    const document = source.ownerDocument;
    const root = document.documentElement;
    const window = document.defaultView;
    const visual = window.visualViewport;
    const width = Math.min(visual?.width || window.innerWidth, root.clientWidth);
    const height = Math.min(visual?.height || window.innerHeight, root.clientHeight);
    const visualLeft = visual?.offsetLeft || 0;
    const top = visual?.offsetTop || 0;
    const bounds = root.getBoundingClientRect?.();
    const left = Number.isFinite(bounds?.left) ? Math.max(visualLeft, bounds.left) : visualLeft;
    const right = Number.isFinite(bounds?.right) ? Math.min(visualLeft + width, bounds.right) : visualLeft + width;
    return { left: left + edge, top: top + edge, right: right - edge, bottom: top + height - edge };
  }

  function place(zones, source, { side = false, within } = {}) {
    if (!source?.isConnected || !zones.length) return;
    const anchor = source.getBoundingClientRect();
    if (!anchor.width || !anchor.height) return;
    const viewport = viewportFor(source);
    const centerX = anchor.left + anchor.width / 2;
    const centerY = anchor.top + anchor.height / 2;
    const panels = zones.map(zone => {
      zone.setAttribute('data-near-drop', '');
      zone.style.left = zone.style.top = '0px';
      const { left, top, width, height } = zone.getBoundingClientRect();
      return { zone, left, top, width, height };
    });

    function position(panel, left, top) {
      panel.zone.style.left = `${Math.round(left - panel.left)}px`;
      panel.zone.style.top = `${Math.round(top - panel.top)}px`;
    }

    if (side && panels.length === 1) {
      const panel = panels[0];
      const row = source.parentElement?.getBoundingClientRect() || anchor;
      const left = row.left - panel.width - gap;
      const right = row.right + gap;
      const available = [left, right].filter(x => x >= viewport.left && x + panel.width <= viewport.right);
      if (available.length) {
        const nearest = available.reduce((a, b) => Math.abs(a + panel.width / 2 - centerX) <= Math.abs(b + panel.width / 2 - centerX) ? a : b);
        position(panel, nearest, clamp(centerY - panel.height / 2, viewport.top, viewport.bottom - panel.height));
        return;
      }
    }

    const width = panels.reduce((sum, panel) => sum + panel.width, 0) + (panels.length - 1) * gap;
    const leftEdge = Math.max(viewport.left, within?.left ?? viewport.left);
    const rightEdge = Math.min(viewport.right, within?.right ?? viewport.right);
    const above = anchor.top - gap;
    const below = anchor.bottom + gap;
    if (width <= viewport.right - viewport.left) {
      const height = Math.max(...panels.map(panel => panel.height));
      const fitsAbove = above - height >= viewport.top;
      const fallsBelow = !side && below + height <= viewport.bottom;
      const useAbove = fitsAbove && !fallsBelow;
      const last = panels.at(-1);
      const fitsInside = rightEdge - leftEdge >= width;
      let left = clamp(centerX + last.width / 2 - width,
        fitsInside ? leftEdge : viewport.left, (fitsInside ? rightEdge : viewport.right) - width);
      for (const panel of panels) {
        const top = useAbove ? above - panel.height : below;
        position(panel, left, clamp(top, viewport.top, viewport.bottom - panel.height));
        left += panel.width + gap;
      }
      return;
    }

    const height = panels.reduce((sum, panel) => sum + panel.height, 0) + (panels.length - 1) * gap;
    const useAbove = above - height >= viewport.top && (side || below + height > viewport.bottom);
    let top = clamp(useAbove ? above - height : below, viewport.top, viewport.bottom - height);
    for (const panel of (useAbove ? panels : panels.reverse())) {
      const left = clamp(centerX - panel.width / 2, viewport.left, viewport.right - panel.width);
      position(panel, left, top);
      top += panel.height + gap;
    }
  }

  function reset(zone) {
    zone.removeAttribute('data-near-drop');
    zone.style.removeProperty('left');
    zone.style.removeProperty('top');
  }

  function hit(zone, x, y, slop = 5) {
    if (!zone?.isConnected || zone.hidden) return false;
    const box = zone.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && x >= box.left - slop && x <= box.right + slop &&
      y >= box.top - slop && y <= box.bottom + slop;
  }

  function cardAt(container, cards, x, y) {
    const underPointer = container.ownerDocument.elementFromPoint(x, y);
    if (!underPointer || !container.contains(underPointer)) return null;
    const exact = underPointer.closest(cardSelector);
    if (exact) return cards.includes(exact) ? exact : null;
    if (!hit(container, x, y, 0)) return null;

    let nearest = null;
    let distance = 5;
    let ambiguous = false;
    for (const card of container.querySelectorAll(cardSelector)) {
      const box = card.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const dx = Math.max(0, box.left - x, x - box.right);
      const dy = Math.max(0, box.top - y, y - box.bottom);
      const candidate = Math.hypot(dx, dy);
      if (candidate > 5) continue;
      if (!nearest || candidate < distance) {
        ambiguous = Boolean(nearest && distance - candidate < 1.5);
        nearest = card;
        distance = candidate;
      } else if (candidate - distance < 1.5) ambiguous = true;
    }
    return nearest && !ambiguous && cards.includes(nearest) ? nearest : null;
  }

  globalThis.BurrowDropTargets = Object.freeze({ place, reset, hit, cardAt });
})();
