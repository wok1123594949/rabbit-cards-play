(function (root) {
  'use strict';

  const particleLimit = 150;
  const pixelLimit = 3200000;
  const outline = '#102e36';
  const rail = ['#fff0c9', '#ffbd61', '#f47e68'];
  const echo = ['#e3f9de', '#82dab3', '#9ddff2'];
  const cash = ['#fff0c9', '#ffce68', '#f5a14f'];
  const ink = ['#fff0c9', '#82dab3', '#9cd77c'];
  const profiles = {
    pick: { marks: { glint: 2, stroke: 2 }, palette: echo, speed: [32, 75], life: .25, spread: .55, sideways: true, gravity: 80 },
    trail: { marks: { dash: 2 }, palette: echo, speed: [23, 38], life: .22, spread: .34, gravity: 24 },
    land: { marks: { steam: 3, stroke: 4 }, palette: rail, speed: [45, 124], life: .38, spread: .39, sideways: true, gravity: 150 },
    cardScore: { marks: { glint: 2, stroke: 1 }, palette: echo, speed: [22, 51], life: .30, spread: 1.18, gravity: 72 },
    replay: { marks: { curl: 2, glint: 5, stroke: 4 }, palette: echo, speed: [74, 132], life: .49, spread: 1.24, gravity: 70 },
    combo: { marks: { star: 5, stroke: 7, curl: 1 }, afterbeat: { star: .085 }, palette: rail, speed: [72, 155], life: .54, spread: 1.37, gravity: 102 },
    bank: { marks: { stroke: 5, glint: 4 }, palette: rail, speed: [49, 118], life: .42, spread: 1.08, gravity: 128 },
    arrive: { marks: { glint: 3, stroke: 4 }, palette: rail, speed: [30, 80], life: .33, spread: 1.48, gravity: 86 },
    clear: { marks: { star: 9, stroke: 12, glint: 7, steam: 3, curl: 2 }, afterbeat: { star: .13, glint: .19 }, palette: rail, speed: [85, 190], life: .68, spread: 1.48, gravity: 136 },
    coin: { marks: { coin: 4, glint: 4 }, palette: cash, speed: [45, 105], life: .49, spread: 1.14, gravity: 139 },
    stamp: { marks: { star: 3, glint: 4, curl: 2 }, palette: ink, speed: [62, 112], life: .48, spread: 1.48, gravity: 77 },
  };
  const sizes = { steam: [6, 9], curl: [7, 13], star: [4.8, 8.4], coin: [3.5, 5], stroke: [1.3, 2.5], glint: [2.8, 4.4], dash: [6, 10] };

  const nothing = () => {};
  const unavailable = Object.freeze({ emit: () => false, clear: nothing, destroy: nothing });
  const random = (low, high) => low + Math.random() * (high - low);

  function pointFor(anchor) {
    if (typeof anchor?.getBoundingClientRect !== 'function') return Number.isFinite(anchor?.x) && Number.isFinite(anchor?.y) ? anchor : null;
    if (anchor.isConnected === false) return null;
    const { left, top, width, height } = anchor.getBoundingClientRect();
    return width > 0 && height > 0 ? { x: left + width / 2, y: top + height / 2 } : null;
  }

  function drawStar(ctx, points, inner) {
    for (let point = 0; point < points * 2; point++) {
      const radius = point % 2 === 0 ? 1 : inner;
      const angle = -Math.PI / 2 + point * Math.PI / points;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawPuff(ctx) {
    ctx.moveTo(-.84, .34);
    ctx.bezierCurveTo(-1.45, .07, -1.13, -.58, -.55, -.54);
    ctx.bezierCurveTo(-.54, -1.32, .64, -1.25, .65, -.48);
    ctx.bezierCurveTo(1.43, -.63, 1.45, .32, .84, .43);
    ctx.bezierCurveTo(.51, .93, -.19, .74, -.39, .59);
    ctx.bezierCurveTo(-.71, .68, -.91, .52, -.84, .34);
    ctx.closePath();
  }

  function drawMark(ctx, mark) {
    const { type, x, y, size, vx, vy, life, age, color, rotation } = mark;
    const progress = age / life;
    const entry = Math.min(1, .24 + progress * 8);
    const exit = Math.min(1, (1 - progress) / .52);
    ctx.globalAlpha = entry * exit;
    ctx.fillStyle = color;
    ctx.strokeStyle = outline;
    ctx.beginPath();
    if (type === 'dash') {
      const length = size * (.85 + exit * .72);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.moveTo(length * .17, 0);
      ctx.quadraticCurveTo(-length * .35, -2.1, -length, -.35);
      ctx.quadraticCurveTo(-length * .24, 1.85, length * .17, 0);
      ctx.closePath();
      ctx.lineWidth = .8;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
      return;
    }
    if (type === 'stroke' || type === 'curl') {
      const weight = type === 'stroke' ? size * (.42 + exit * .6) : 1.7;
      if (type === 'stroke') {
        const trail = .029 + .028 * exit;
        ctx.moveTo(x - vx * trail, y - vy * trail);
        ctx.lineTo(x, y);
      } else {
        const radius = size + age * vx * (1 - progress * .45);
        const angle = rotation + progress * 1.65;
        ctx.ellipse(x, y, radius, radius * .52, rotation * .4, angle, angle + Math.PI * 1.26);
      }
      ctx.lineWidth = weight + 1.35;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.stroke();
      return;
    }

    const puff = type === 'steam';
    const reach = size * (puff ? .52 + Math.sqrt(progress) * 1.29 : .58 + entry * .53 - progress * .36);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation * (puff ? .35 : 1 + progress));
    ctx.scale(reach, reach * (puff ? .66 + progress * .2 : 1));
    if (puff) {
      ctx.globalAlpha *= .87;
      drawPuff(ctx);
    } else if (type === 'coin') {
      const flip = .24 + Math.abs(Math.cos(rotation + age * 15)) * .76;
      ctx.ellipse(0, 0, flip, 1, 0, 0, Math.PI * 2);
    } else {
      const jewel = type === 'star';
      drawStar(ctx, jewel ? 5 : 4, jewel ? .48 : .3);
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.35 / reach;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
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
      const resistance = Math.exp(-1.85 * dt);
      previousTime = time;
      ctx.clearRect(0, 0, width, height);
      for (let index = 0; index < count;) {
        const mark = pool[index];
        mark.age += dt;
        if (mark.age < 0) {
          index++;
          continue;
        }
        if (mark.age >= mark.life) {
          count--;
          pool[index] = pool[count];
          pool[count] = mark;
          continue;
        }
        if (mark.type !== 'curl') {
          mark.vx *= resistance;
          mark.vy = mark.vy * resistance + mark.gravity * dt;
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
      const trailing = kind === 'trail';
      const { dx, dy } = options ?? {};
      if (trailing && (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < .5)) return false;
      const heading = trailing ? Math.atan2(dy, dx) : 0;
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
      const palette = trailing && options?.tone === 'score' ? rail : profile.palette;
      const initialCount = count;
      for (const [type, base] of Object.entries(profile.marks)) {
        const limit = type === 'curl' || trailing ? base : Math.max(1, Math.round(base * strength));
        for (let index = 0; index < limit && count < particleLimit; index++) {
          const mark = pool[count++];
          const speed = random(...profile.speed) * distance * (.82 + .18 * strength);
          const side = index % 2 === 0 ? 1 : -1;
          const puff = type === 'steam';
          const curling = type === 'curl';
          const aim = trailing ? heading + Math.PI : profile.sideways ? (side > 0 ? -.18 : Math.PI + .18) : -Math.PI / 2;
          const angle = aim + random(-profile.spread, profile.spread);
          const diffusion = puff ? .46 : 1;
          mark.type = type;
          mark.x = x + (profile.sideways || curling ? side * random(3, 9) * distance : random(-3, 3));
          mark.y = y + random(-4, 2) * distance;
          if (trailing) {
            mark.x += (-Math.cos(heading) * 5 - Math.sin(heading) * side * 3) * distance;
            mark.y += (-Math.sin(heading) * 5 + Math.cos(heading) * side * 3) * distance;
          }
          mark.vx = curling ? speed * (.93 + index * .23) : Math.cos(angle) * speed * diffusion;
          mark.vy = Math.sin(angle) * speed * diffusion - (puff ? 12 : 0);
          const afterbeat = profile.afterbeat?.[type];
          // A negative age holds back part of the burst without scheduling another animation.
          mark.age = afterbeat && index >= Math.ceil(limit * .63) ? -afterbeat - random(0, .045) : 0;
          mark.life = profile.life * random(.79, 1.12);
          mark.gravity = puff ? -18 : profile.gravity;
          mark.size = random(...sizes[type]) * distance;
          mark.rotation = trailing ? heading + side * .13 : curling ? side * .5 - .6 : random(-1, 1);
          mark.color = (puff ? echo : palette)[index % 3];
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
