(function (root) {
  'use strict';

  const particleLimit = 150;
  const pixelLimit = 3200000;
  const rail = ['#fff1b8', '#ffc464', '#e37534'];
  const echo = ['#e1fff9', '#8ce0d7', '#509caa'];
  const cash = ['#fff3b5', '#e8bc55', '#d48635'];
  const ink = ['#fbf2cb', '#badb9f', '#6caa89'];
  const profiles = {
    land: { marks: { spark: 7, steam: 3, ring: 1 }, palette: rail, speed: [36, 126], life: .35, spread: .36, sideways: true, gravity: 150 },
    replay: { marks: { spark: 10, ember: 5, ring: 2 }, palette: echo, speed: [46, 122], life: .46, spread: 1.15, gravity: 70 },
    combo: { marks: { spark: 13, ember: 7 }, palette: rail, speed: [46, 152], life: .47, spread: 1.2, gravity: 92 },
    bank: { marks: { spark: 9, ember: 6, ring: 1 }, palette: rail, speed: [46, 125], life: .52, spread: 1.25, gravity: 150 },
    arrive: { marks: { spark: 5, ember: 5, ring: 1 }, palette: rail, speed: [27, 72], life: .32, spread: 1.42, gravity: 90 },
    clear: { marks: { spark: 29, ember: 13, steam: 7, ring: 2 }, palette: rail, speed: [62, 208], life: .7, spread: 1.57, gravity: 138 },
    coin: { marks: { spark: 6, coin: 4 }, palette: cash, speed: [38, 104], life: .48, spread: 1, gravity: 140 },
    stamp: { marks: { spark: 7, ember: 9, ring: 2 }, palette: ink, speed: [27, 104], life: .48, spread: 1.48, gravity: 77 },
  };

  const nothing = () => {};
  const unavailable = Object.freeze({ emit: () => false, clear: nothing, destroy: nothing });
  const random = (low, high) => low + Math.random() * (high - low);

  function pointFor(anchor) {
    if (typeof anchor?.getBoundingClientRect !== 'function') return Number.isFinite(anchor?.x) && Number.isFinite(anchor?.y) ? anchor : null;
    if (anchor.isConnected === false) return null;
    const { left, top, width, height } = anchor.getBoundingClientRect();
    return width > 0 && height > 0 ? { x: left + width / 2, y: top + height / 2 } : null;
  }

  function drawMark(ctx, mark) {
    const { type, x, y, size, vx, vy, life, age, color, rotation } = mark;
    const fade = 1 - age / life;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.globalAlpha = fade * fade;
    ctx.beginPath();
    if (type === 'spark') {
      ctx.lineWidth = size * fade + .4;
      ctx.moveTo(x - vx * .048, y - vy * .048);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (type === 'steam') {
      const radius = size * (1 + age * 4);
      ctx.globalAlpha *= .15;
      ctx.ellipse(x, y, radius, radius * .56, rotation, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'ring') {
      const radius = size + age * vx;
      ctx.globalAlpha *= .52;
      ctx.lineWidth = size * .24;
      ctx.ellipse(x, y, radius, radius * .42, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'coin') {
      const flip = .19 + Math.abs(Math.cos(rotation + age * 13)) * .81;
      ctx.ellipse(x, y, size * flip, size, rotation / 4, 0, Math.PI * 2);
      ctx.fill();
      if (flip > .5) {
        ctx.globalAlpha *= .75;
        ctx.strokeStyle = '#9d5a29';
        ctx.lineWidth = .7;
        ctx.stroke();
      }
    } else {
      const reach = size * (.6 + fade * .4);
      ctx.moveTo(x, y - reach);
      ctx.lineTo(x + reach * .55, y);
      ctx.lineTo(x, y + reach);
      ctx.lineTo(x - reach * .55, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function create(canvas) {
    const doc = canvas?.ownerDocument;
    const view = doc?.defaultView;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx || !view?.requestAnimationFrame) return unavailable;

    const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const pool = Array.from({ length: particleLimit }, () => ({}));
    let count = 0;
    let raf = null;
    let previousTime = null;
    let width = 0;
    let height = 0;
    let destroyed = false;

    function clear() {
      if (raf !== null) view.cancelAnimationFrame(raf);
      raf = null;
      count = 0;
      previousTime = null;
      ctx.clearRect(0, 0, width, height);
    }

    function hiddenOrReduced() {
      return destroyed || doc.hidden || reduced?.matches;
    }

    function syncCanvas(rect) {
      width = rect.width;
      height = rect.height;
      const scale = Math.min(view.devicePixelRatio || 1, 2, Math.sqrt(pixelLimit / (width * height)));
      const pixelsWide = Math.max(1, Math.floor(width * scale));
      const pixelsHigh = Math.max(1, Math.floor(height * scale));
      if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
      if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
      ctx.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
      ctx.lineCap = 'round';
    }

    function paint(time) {
      raf = null;
      if (hiddenOrReduced()) {
        clear();
        return;
      }
      const dt = previousTime === null ? 0 : Math.max(0, Math.min(.045, (time - previousTime) / 1000));
      previousTime = time;
      ctx.clearRect(0, 0, width, height);
      for (let index = 0; index < count;) {
        const mark = pool[index];
        mark.age += dt;
        if (mark.age >= mark.life) {
          count--;
          pool[index] = pool[count];
          pool[count] = mark;
          continue;
        }
        if (mark.type !== 'ring') {
          mark.vy += mark.gravity * dt;
          mark.x += mark.vx * dt;
          mark.y += mark.vy * dt;
        }
        drawMark(ctx, mark);
        index++;
      }
      ctx.globalAlpha = 1;
      if (count) raf = view.requestAnimationFrame(paint);
      else previousTime = null;
    }

    function emit(kind, anchor, options) {
      if (hiddenOrReduced() || !Object.hasOwn(profiles, kind)) return false;
      const point = pointFor(anchor);
      if (!point) return false;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const x = point.x - rect.left;
      const y = point.y - rect.top;
      if (x < 0 || x > rect.width || y < 0 || y > rect.height) return false;
      if (count && (width !== rect.width || height !== rect.height)) clear();
      syncCanvas(rect);
      const requested = options?.strength;
      const strength = Number.isFinite(requested) ? Math.max(.35, Math.min(2.4, requested)) : 1;
      const distance = Math.max(.62, Math.min(1, Math.min(width, height) / 500));
      const profile = profiles[kind];
      const initialCount = count;
      for (const [type, base] of Object.entries(profile.marks)) {
        const limit = type === 'ring' ? base : Math.max(1, Math.round(base * strength));
        for (let index = 0; index < limit && count < particleLimit; index++) {
          const mark = pool[count++];
          const speed = random(...profile.speed) * distance * (.82 + .18 * strength);
          const aim = profile.sideways && type !== 'steam' ? (index % 2 === 0 ? Math.PI : 0) : -Math.PI / 2;
          const angle = aim + random(-profile.spread, profile.spread);
          const diffusion = type === 'steam' ? .28 : 1;
          const size = type === 'steam' ? random(4, 8) : type === 'ring' ? (index + 1) * 4 : type === 'coin' ? random(2.4, 4.1) : random(1.2, 3.1);
          mark.type = type;
          mark.x = x;
          mark.y = y;
          mark.vx = type === 'ring' ? speed * (1.2 + index * .24) : Math.cos(angle) * speed * diffusion;
          mark.vy = Math.sin(angle) * speed * diffusion;
          mark.age = 0;
          mark.life = profile.life * random(.7, 1.12);
          mark.gravity = type === 'steam' ? -14 : profile.gravity;
          mark.size = size * distance;
          mark.rotation = random(-1, 1);
          mark.color = type === 'steam' ? '#b8d8d4' : profile.palette[index % profile.palette.length];
        }
      }
      if (count && raf === null) raf = view.requestAnimationFrame(paint);
      return count > initialCount;
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      clear();
      doc.removeEventListener('visibilitychange', clear);
      view.removeEventListener('resize', clear);
      if (reduced?.removeEventListener) reduced.removeEventListener('change', clear);
      else reduced?.removeListener?.(clear);
    }

    doc.addEventListener('visibilitychange', clear);
    view.addEventListener('resize', clear);
    if (reduced?.addEventListener) reduced.addEventListener('change', clear);
    else reduced?.addListener?.(clear);
    return Object.freeze({ emit, clear, destroy });
  }

  root.BurrowRailParticles = Object.freeze({ create });
  if (typeof module === 'object' && module.exports) module.exports = root.BurrowRailParticles;
})(globalThis);
