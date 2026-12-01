(() => {
  'use strict';

  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const slideEase = 'cubic-bezier(.19, .68, .24, 1)';
  const releaseEase = 'cubic-bezier(.3, .02, .5, .96)';
  const settleEase = 'cubic-bezier(.18, .76, .25, 1)';
  const CARD_CONTACT = 0.79;
  const MAX_TALLY_PAUSE = 1010;
  const RESULT_DWELL = 410;
  const beatKinds = new Set([
    'base', 'study', 'card', 'companion', 'seal', 'stage', 'bell', 'multiply', 'stageTotal', 'markBase', 'markCoins',
    'planetBase', 'planetFactor', 'finishBase', 'finishFactor', 'finishFinal', 'scoreFloor',
    'companionFactor', 'companionFinal', 'companionCoins',
    'setBase', 'setFactor', 'setFinal', 'setCoins',
  ]);
  const emphaticKinds = new Set(['bell', 'multiply', 'stageTotal']);
  const dealing = new Map();
  const discarding = new Map();
  const tapping = new Map();
  let settlement = null;

  function cardsIn(container) {
    return Array.from(container?.children ?? container ?? []).filter(node => node.dataset?.card);
  }

  function rect(node) {
    if (!node || node.isConnected === false) return null;
    const { left, top, width, height } = node.getBoundingClientRect();
    if (!width || !height) return null;
    const view = node.ownerDocument?.defaultView || globalThis;
    return { left, top, width, height, scrollX: view.scrollX || 0, scrollY: view.scrollY || 0 };
  }

  function capture(hand) {
    const boxes = new Map();
    for (const node of cardsIn(hand)) {
      const box = rect(node);
      if (box) boxes.set(node.dataset.card, box);
    }
    return boxes;
  }

  function visibleForLanding(node) {
    if (!rect(node)) return false;
    if (typeof node.checkVisibility === 'function') {
      return node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }
    const style = node.ownerDocument?.defaultView?.getComputedStyle?.(node);
    return !style || (style.visibility === 'visible' && Number(style.opacity) > 0);
  }

  function stopAnimations(animations) {
    for (const animation of animations.values()) animation.cancel();
    animations.clear();
  }

  function stopNode(animations, node) {
    const animation = animations.get(node);
    if (!animation) return;
    animations.delete(node);
    animation.cancel();
  }

  function animate(animations, node, keyframes, options, cleanup) {
    if (reducedMotion?.matches || typeof node?.animate !== 'function' || node.isConnected === false) return false;

    let animation;
    try {
      animation = node.animate(keyframes, options);
    } catch {
      return false;
    }
    stopNode(animations, node);
    animations.set(node, animation);
    function forget() {
      if (animations.get(node) !== animation) return;
      animations.delete(node);
      cleanup?.();
    }
    animation.finished.then(forget, forget);
    return true;
  }

  function displacement(from, to) {
    return {
      x: from.left + from.width / 2 - to.left - to.width / 2 + (from.scrollX ?? to.scrollX) - to.scrollX,
      y: from.top + from.height / 2 - to.top - to.height / 2 + (from.scrollY ?? to.scrollY) - to.scrollY,
    };
  }

  function point(x, y) {
    return `${x}px ${y}px`;
  }

  function flip(animations, node, from, to, { duration, delay = 0, turn = 0, path = 'slide' }) {
    const { x, y } = displacement(from, to);
    const scaleX = from.width / to.width;
    const scaleY = from.height / to.height;
    const start = { translate: point(x, y), rotate: `${turn}deg`, scale: `${scaleX} ${scaleY}` };
    const end = { translate: '0px 0px', rotate: '0deg', scale: '1' };
    if (path === 'slide') return animate(animations, node, [start, end], { duration, delay, fill: 'backwards', easing: slideEase });

    const fromDeck = path === 'draw';
    const arc = Math.min(20, Math.max(5, Math.hypot(x, y) * (fromDeck ? 0.09 : 0.065)));
    const overshootX = Math.max(-6, Math.min(6, -x * 0.037));
    const overshootY = Math.max(-6, Math.min(6, -y * 0.044));
    const flight = {
      translate: point(x * 0.38, y * 0.38 - arc), rotate: `${turn * 1.24}deg`,
      scale: `${0.98 + (scaleX - 1) * 0.38} ${1.02 + (scaleY - 1) * 0.38}`,
      opacity: 1, offset: 0.52, easing: settleEase,
    };
    const contact = {
      translate: point(overshootX, overshootY), rotate: `${-turn * 0.20}deg`, scale: '1.036 0.976',
      opacity: 1, offset: CARD_CONTACT, easing: settleEase,
    };
    return animate(animations, node, [
      { ...start, opacity: fromDeck ? 0 : 1, easing: releaseEase }, flight, contact, { ...end, opacity: 1 },
    ], { duration, delay, fill: 'backwards' });
  }

  function offsetBox(box, x, y, scale) {
    return { ...box, left: box.left + x, top: box.top + y, width: box.width * scale, height: box.height * scale };
  }

  function deal(oldBoxes, nodesInHand, deck, { incomingDelay = 0 } = {}) {
    stopAnimations(dealing);
    stopAnimations(tapping);
    if (reducedMotion?.matches) return;
    const deckBox = rect(deck?.querySelector?.('.deck-stack') || deck);
    const moves = cardsIn(nodesInHand).map(node => ({ node, from: oldBoxes?.get(node.dataset.card), to: rect(node) }));
    const startDelay = Number.isFinite(incomingDelay) ? Math.max(0, Math.min(800, incomingDelay)) : 0;
    let entering = 0;
    for (const { node, from, to } of moves) {
      if (!to) continue;
      if (from) {
        const { x, y } = displacement(from, to);
        const shift = Math.abs(x) + Math.abs(y);
        const resize = Math.abs(from.width - to.width) + Math.abs(from.height - to.height);
        if (shift + resize >= 0.8) flip(dealing, node, from, to, { duration: 210 });
      } else {
        const source = deckBox || offsetBox(to, 22, -20, 0.82);
        const direction = source.left > to.left ? 1 : -1;
        flip(dealing, node, source, to, { duration: 290, delay: startDelay + entering * 24, turn: direction * (9 + entering % 3), path: 'draw' });
        entering++;
      }
    }
  }

  function clearDiscard() {
    for (const clone of discarding.keys()) clone.remove();
    stopAnimations(discarding);
  }

  function discard(hand, ids, deck) {
    clearDiscard();
    if (reducedMotion?.matches) return;
    const selected = new Set(ids);
    const deckBox = rect(deck?.querySelector?.('.deck-stack') || deck);
    const flights = cardsIn(hand).filter(node => selected.has(node.dataset.card))
      .map(node => ({ node, box: rect(node) }));

    for (const [index, { node, box }] of flights.entries()) {
      if (!box || typeof node.animate !== 'function') continue;
      const clone = node.cloneNode(true);
      clone.classList.add('discard-echo');
      clone.removeAttribute('id');
      clone.removeAttribute('data-card');
      clone.removeAttribute('aria-label');
      clone.removeAttribute('aria-pressed');
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('inert', '');
      clone.tabIndex = -1;
      if (clone.tagName === 'BUTTON') clone.disabled = true;
      Object.assign(clone.style, {
        position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
        minHeight: '0', maxHeight: 'none', maxWidth: 'none', margin: '0', transform: 'none', zIndex: '20', pointerEvents: 'none',
      });
      node.ownerDocument.body.append(clone);

      const target = deckBox ? displacement(deckBox, box) : { x: 54, y: -92 };
      const length = Math.hypot(target.x, target.y) || 1;
      const x = target.x * (1 + 20 / length);
      const y = target.y * (1 + 20 / length);
      const spin = x < 0 ? -1 : 1;
      const lift = spin * (5 + index % 3 * 3);
      const started = animate(discarding, clone, [
        { translate: '0px 0px', transform: 'perspective(460px) rotateY(0deg) rotateZ(0deg)', scale: '1', opacity: 1, easing: releaseEase },
        {
          translate: point(x * 0.08 - lift, y * 0.08 - 11), transform: `perspective(460px) rotateY(${spin * 18}deg) rotateZ(${-spin * 7}deg)`,
          scale: '1.025', opacity: 1, offset: 0.23, easing: settleEase,
        },
        {
          translate: point(x * 0.75 + lift, y * 0.75 - 15), transform: `perspective(460px) rotateY(${spin * 49}deg) rotateZ(${spin * 21}deg)`,
          scale: '0.69', opacity: 0.80, offset: 0.71, easing: 'ease-in',
        },
        { translate: point(x, y), transform: `perspective(460px) rotateY(${spin * 80}deg) rotateZ(${spin * 30}deg)`, scale: '0.30', opacity: 0 },
      ], { duration: 326, delay: index * 24, fill: 'both' }, () => clone.remove());
      if (!started) clone.remove();
    }
  }

  function tap(card, selected, { from } = {}) {
    if (!card || reducedMotion?.matches) return;
    const moving = (dealing.has(card) || tapping.has(card)) ? rect(card) : null;
    stopNode(dealing, card);
    stopNode(tapping, card);
    const target = rect(card);
    if (!target) return;
    const origin = moving || from;
    const offset = origin ? displacement(origin, target) : { x: 0, y: 0 };
    const initialScale = origin ? Math.max(0.65, Math.min(1.16, origin.width / target.width)) : 1;
    animate(tapping, card, [
      { translate: point(offset.x, offset.y), scale: String(initialScale), rotate: '0deg', easing: settleEase },
      { translate: point(0, selected ? -5 : 3), scale: selected ? '1.048 1.02' : '0.98 0.963', rotate: selected ? '-1.4deg' : '0.8deg', offset: 0.43, easing: 'ease-out' },
      { translate: point(0, selected ? 1.5 : -1), scale: selected ? '0.993 0.99' : '1.01', rotate: '0deg', offset: 0.76, easing: 'ease-out' },
      { translate: '0px 0px', scale: '1', rotate: '0deg' },
    ], { duration: selected ? 216 : 184 });
  }

  function pulse(animations, node, emphasis, card = false) {
    animate(animations, node, [
      { translate: '0px 0px', scale: '1', filter: 'brightness(1)', easing: settleEase },
      {
        translate: point(0, card ? -5 : -2),
        scale: emphasis ? '1.069 1.042' : '1.036 1.018', filter: emphasis ? 'brightness(1.20)' : 'brightness(1.11)',
        offset: 0.35, easing: 'ease-out',
      },
      { translate: '0px 0px', scale: '1', filter: 'brightness(1)' },
    ], { duration: emphasis ? 202 : 160 });
  }

  function cancelSettlement() {
    const active = settlement;
    if (!active) return;
    settlement = null;
    for (const timer of active.timers) clearTimeout(timer);
    active.timers.clear();
    stopAnimations(active.animations);
  }

  function cancel() {
    cancelSettlement();
    stopAnimations(dealing);
    stopAnimations(tapping);
    clearDiscard();
  }

  function resetViewportTracks() {
    stopAnimations(dealing);
    stopAnimations(tapping);
    clearDiscard();
    if (settlement) {
      settlement.landingEnabled = false;
      stopAnimations(settlement.animations);
    }
  }

  function schedule(active, time, run) {
    const timer = setTimeout(() => {
      active.timers.delete(timer);
      if (settlement === active) run();
    }, time);
    active.timers.add(timer);
  }

  function pauseAfter(previous, next) {
    if (previous.kind === 'multiply') return 154;
    if (next.kind === 'stageTotal') return 136;
    if (next.kind === 'multiply') return 109;
    if (emphaticKinds.has(previous.kind)) return 111;
    if (previous.kind === 'base' || previous.kind === 'study') return 68;
    if (previous.kind === 'card' && next.kind === 'card') return 62;
    return 78;
  }

  function settle({ from, played, trace, targets, land, step, done }) {
    cancelSettlement();
    clearDiscard();
    const active = { animations: new Map(), timers: new Set(), landingEnabled: true };
    settlement = active;
    const cards = cardsIn(played);
    const beats = (trace ?? []).filter(entry => entry.status === 'applied' && beatKinds.has(entry.kind));
    let cardIndex = 0;

    function beat(entry, index, visual) {
      if (settlement !== active) return;
      const card = entry.kind === 'card' ? cards[cardIndex++] : null;
      let anchor = null;
      if (visual) {
        const target = targets?.(entry) || null;
        if (settlement !== active) return;
        anchor = card || target;
        if (card) pulse(active.animations, card, false, true);
        if (target && target !== card) pulse(active.animations, target, emphaticKinds.has(entry.kind));
      }
      step?.(entry, index, anchor);
    }

    function finish() {
      if (settlement !== active) return;
      settlement = null;
      stopAnimations(active.animations);
      done?.();
    }

    function announceFallbackLanding() {
      if (!land || settlement !== active || !active.landingEnabled) return;
      const index = cards.findIndex(visibleForLanding);
      if (index !== -1) land(index);
    }

    if (reducedMotion?.matches) {
      queueMicrotask(() => {
        announceFallbackLanding();
        for (const [index, entry] of beats.entries()) beat(entry, index, false);
        finish();
      });
      return 0;
    }

    const landings = cards.map(node => ({ node, to: rect(node), from: from?.get(node.dataset.card) }));
    let lastLanding = 0;
    for (const [index, { node, to, from: old }] of landings.entries()) {
      if (!to) continue;
      const source = old || offsetBox(to, 14, 20, 0.91);
      const { x, y } = displacement(source, to);
      const delay = index * 21;
      const duration = 310 + Math.min(26, Math.hypot(x, y) * 0.045);
      const turn = Math.abs(x) >= 5 ? (x > 0 ? 7 : -7) : (index % 2 ? 4 : -4);
      const started = flip(active.animations, node, source, to, {
        duration, delay, turn, path: 'play',
      });
      if (!started) continue;
      lastLanding = Math.max(lastLanding, delay + duration);
      if (land) {
        const flight = active.animations.get(node);
        const contactTime = delay + duration * CARD_CONTACT;
        const cue = () => {
          if (!active.landingEnabled || active.animations.get(node) !== flight || flight.playState === 'paused') return;
          const elapsed = flight.currentTime;
          if (Number.isFinite(elapsed) && elapsed < contactTime) {
            schedule(active, Math.max(8, contactTime - elapsed), cue);
          } else if (visibleForLanding(node)) {
            land(index);
          }
        };
        schedule(active, contactTime, cue);
      }
    }
    if (!lastLanding && land) queueMicrotask(announceFallbackLanding);

    const pauses = beats.slice(1).map((entry, index) => pauseAfter(beats[index], entry));
    const pace = Math.min(1, MAX_TALLY_PAUSE / (pauses.reduce((sum, gap) => sum + gap, 0) || 1));
    let time = lastLanding + 34;
    for (const [index, entry] of beats.entries()) {
      schedule(active, time, () => beat(entry, index, true));
      time += (pauses[index] || 0) * pace;
    }
    const duration = time + (beats.length ? RESULT_DWELL : 0);
    schedule(active, duration, finish);
    return duration;
  }

  globalThis.addEventListener?.('resize', resetViewportTracks, { passive: true });
  globalThis.addEventListener?.('scroll', clearDiscard, { passive: true });
  globalThis.visualViewport?.addEventListener('resize', resetViewportTracks, { passive: true });
  globalThis.visualViewport?.addEventListener('scroll', resetViewportTracks, { passive: true });
  globalThis.BurrowMotion = Object.freeze({ capture, deal, discard, tap, settle, cancel });
})();
