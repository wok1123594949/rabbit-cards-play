(() => {
  'use strict';

  const zones = { title: 'home', table: 'table-zone', boss: 'table-zone', market: 'market-host' };
  const pulses = {
    bank: { duration: 420, opacity: .38, priority: 1 },
    combo: { duration: 635, opacity: .61, priority: 2 },
    clear: { duration: 1000, opacity: .8, priority: 3 },
  };
  const mounted = new WeakMap();
  const dustPaths = [
    [71, 77, 3, 17, -8], [84, 35, 2, 21, -14], [33, 66, 2, 24, -3],
    [92, 57, 3, 20, -18], [59, 69, 2, 18, -5], [11, 78, 2, 26, -9],
    [77, 89, 2, 25, -12], [95, 19, 2, 19, -11], [53, 29, 2, 23, -1],
  ];

  function layer(className) {
    const node = document.createElement('span');
    node.className = className;
    return node;
  }

  function create(host) {
    if (!host) return null;
    if (mounted.has(host)) return mounted.get(host);

    const dust = layer('rail-atmosphere-dust');
    for (const [x, y, size, duration, delay] of dustPaths) {
      const mote = layer('rail-atmosphere-mote');
      mote.style.setProperty('--mote-x', `${x}%`);
      mote.style.setProperty('--mote-y', `${y}%`);
      mote.style.setProperty('--mote-size', `${size}px`);
      mote.style.setProperty('--mote-duration', `${duration}s`);
      mote.style.setProperty('--mote-delay', `${delay}s`);
      dust.append(mote);
    }
    host.setAttribute('aria-hidden', 'true');
    host.replaceChildren(layer('rail-atmosphere-lantern'), layer('rail-atmosphere-mist'), dust);

    const response = layer('rail-atmosphere-response');
    response.setAttribute('aria-hidden', 'true');
    response.hidden = true;
    document.body.append(response);
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const portrait = matchMedia('(orientation: portrait)');
    let activePulse;

    function clear() {
      activePulse?.animation.cancel();
      activePulse = null;
      response.hidden = true;
    }

    function pulse(kind, strength = 1) {
      if (!Object.hasOwn(pulses, kind) || !response.animate || document.hidden || reduceMotion.matches || portrait.matches) return;
      if (host.dataset.scene !== 'table' && host.dataset.scene !== 'boss') return;
      const { duration, opacity, priority } = pulses[kind];
      if (activePulse && activePulse.priority > priority) return;
      const intensity = Math.max(.35, Math.min(1.3, Number.isFinite(strength) ? strength : 1));
      const peak = Math.min(.85, opacity * intensity);
      const start = activePulse ? Math.min(peak, Number(getComputedStyle(response).opacity)) : 0;
      clear();
      response.dataset.pulse = kind;
      response.hidden = false;
      const animation = response.animate([
        { opacity: start, transform: 'translateX(0)', easing: 'ease-out' },
        { opacity: peak, transform: 'translateX(-1%)', offset: .22, easing: 'ease-out' },
        { opacity: 0, transform: 'translateX(-4%)' },
      ], { duration });
      activePulse = { animation, priority };
      animation.addEventListener('finish', () => {
        if (activePulse?.animation === animation) clear();
      }, { once: true });
    }

    function scene(name) {
      if (name === 'pack') name = 'market';
      if (!Object.hasOwn(zones, name)) return;
      const zone = document.getElementById(zones[name]);
      if (zone && host.parentNode !== zone) zone.prepend(host);
      if (host.dataset.scene !== name) {
        clear();
        host.dataset.scene = name;
      }
    }

    function syncVisibility() {
      host.toggleAttribute('data-paused', document.hidden);
      if (document.hidden) clear();
    }

    const controller = Object.freeze({ scene, pulse, clear });
    mounted.set(host, controller);
    document.addEventListener('visibilitychange', syncVisibility);
    for (const query of [reduceMotion, portrait]) {
      if (query.addEventListener) query.addEventListener('change', clear);
      else query.addListener(clear);
    }
    syncVisibility();
    scene(host.dataset.scene || 'title');
    return controller;
  }

  globalThis.BurrowRailAtmosphere = Object.freeze({ create });
})();
