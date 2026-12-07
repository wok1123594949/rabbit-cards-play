(() => {
  'use strict';

  const openings = new WeakMap();
  const defaultCase = {
    playing: 'assets/final-pack-orbit.webp',
    workshop: 'assets/final-pack-fog.webp',
  };

  function decoration(document, css, parent) {
    const node = document.createElement('span');
    node.className = css;
    node.setAttribute('aria-hidden', 'true');
    parent.append(node);
    return node;
  }

  function makeStage(document, rack, caseArt, kind) {
    const stage = decoration(document, 'pack-opening-stage', rack);
    const wrapper = decoration(document, 'pack-opening-case', stage);
    const illustration = document.createElement('img');
    illustration.alt = '';
    illustration.draggable = false;
    illustration.addEventListener('error', () => illustration.remove(), { once: true });
    illustration.src = caseArt || defaultCase[kind];
    wrapper.append(illustration);
    if (kind === 'workshop') {
      decoration(document, 'pack-opening-clasp', wrapper);
      decoration(document, 'pack-opening-slip', stage);
    }
    const sparks = decoration(document, 'pack-opening-sparks', stage);
    for (let index = 0; index < 5; index++) sparks.append(document.createElement('i'));
    const ribbons = decoration(document, 'pack-opening-ribbons', stage);
    for (let index = 0; index < 3; index++) ribbons.append(document.createElement('i'));
    return stage;
  }

  function finish(shelf, ready) {
    const active = openings.get(shelf);
    if (!active) return;
    openings.delete(shelf);
    for (const timer of active.timers) clearTimeout(timer);
    active.media?.removeEventListener?.('change', active.preference);
    active.stage.remove();
    for (const { card, button, back, hit, disabled } of active.cards) {
      back.remove();
      hit.remove();
      card.style.removeProperty('--opening-delay');
      card.style.removeProperty('--opening-gather-x');
      card.style.removeProperty('--opening-gather-tilt');
      button.disabled = disabled;
    }
    delete shelf.dataset.packOpening;
    if (active.busy === null) shelf.removeAttribute('aria-busy');
    else shelf.setAttribute('aria-busy', active.busy);
    if (ready && shelf.isConnected && !shelf.closest('[hidden]')) active.onReady?.();
  }

  function reveal(shelf, { kind = shelf?.dataset.packFamily, caseArt, onLatch, onCard, onReady } = {}) {
    if (!shelf?.isConnected || shelf.closest('[hidden]')) return false;
    finish(shelf, false);
    const media = shelf.ownerDocument.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)');
    const rack = shelf.querySelector('.pack-reveal');
    const choices = [...(rack?.querySelectorAll('.pack-card') ?? [])].map(card => ({ card, button: card.querySelector('button.pack-inspect') }));
    if (media?.matches || !Object.hasOwn(defaultCase, kind) || !choices.length || choices.some(({ button }) => !button)) {
      onReady?.();
      return false;
    }

    const stagger = Math.min(102, 320 / Math.max(1, choices.length - 1));
    const center = (choices.length - 1) / 2;
    const cards = choices.map(({ card, button }, index) => {
      const displacement = center - index;
      card.style.setProperty('--opening-delay', `${Math.round(stagger * index)}ms`);
      card.style.setProperty('--opening-gather-x', `${displacement * 112}%`);
      card.style.setProperty('--opening-gather-tilt', `${displacement * -9}deg`);
      const back = decoration(shelf.ownerDocument, 'pack-opening-back', card);
      const hit = decoration(shelf.ownerDocument, 'pack-opening-hit', card);
      const disabled = button.disabled;
      button.disabled = true;
      return { card, button, back, hit, disabled };
    });
    const preference = event => { if (event.matches) finish(shelf, true); };
    const active = {
      cards, media, preference, onReady, timers: [], busy: shelf.getAttribute('aria-busy'),
      stage: makeStage(shelf.ownerDocument, rack, caseArt, kind),
    };
    openings.set(shelf, active);
    media?.addEventListener?.('change', preference);
    shelf.dataset.packOpening = kind;
    shelf.setAttribute('aria-busy', 'true');

    function later(delay, callback) {
      active.timers.push(setTimeout(() => {
        if (openings.get(shelf) !== active) return;
        if (!shelf.isConnected || shelf.closest('[hidden]')) finish(shelf, false);
        else callback();
      }, delay));
    }

    if (onLatch) later(185, onLatch);
    if (onCard) for (const index of cards.keys()) later(610 + stagger * index, () => onCard(index));
    later(780 + stagger * (cards.length - 1), () => finish(shelf, true));
    return true;
  }

  globalThis.BurrowPackMotion = Object.freeze({ reveal, cancel: shelf => finish(shelf, false) });
})();
