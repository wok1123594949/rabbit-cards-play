(() => {
  const preferenceKey = 'lantern-burrow-audio';
  const beat = 60 / 78;
  const progression = [
    [43, [55, 58, 62, 69]],
    [39, [55, 58, 62, 67]],
    [48, [55, 60, 63, 70]],
    [45, [57, 60, 65, 67]],
    [43, [55, 58, 62, 70]],
    [46, [53, 58, 62, 69]],
    [39, [55, 58, 63, 68]],
    [50, [54, 57, 60, 63]],
  ];
  const melody = [
    [[0.5, 74], [1.75, 72], [2.5, 70]],
    [[0.25, 67], [2.75, 65], [3.5, 67]],
    [[0.5, 70], [1.5, 67], [3, 63]],
    [[1.25, 65], [2, 69]],
    [[0, 70], [0.75, 74], [2.25, 77], [3.25, 74]],
    [[0.5, 72], [1.25, 69], [3, 65]],
    [[0.75, 67], [1.5, 68], [2.5, 70]],
    [[0.5, 66], [2.5, 69]],
  ];

  let preference = {};
  try {
    preference = JSON.parse(localStorage.getItem(preferenceKey)) ?? {};
  } catch {
    // The game also runs in browsers that block storage for local files.
  }
  let enabled = preference.enabled === true;
  let volume = Number.isFinite(preference.volume) ? clamp(preference.volume) : 0.8;
  let context;
  let master;
  let music;
  let effects;
  let paperNoise;
  let timer;
  let nextBar = 0;
  let bar = 0;
  let suspendedByPage = globalThis.document?.hidden === true;

  function clamp(value) {
    return Math.min(1, Math.max(0, value));
  }

  function save() {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({ enabled, volume }));
    } catch {
      // Audio remains usable without persisted preferences.
    }
  }

  function initialize() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      context = new Audio();
    } catch {
      return false;
    }

    master = context.createGain();
    music = context.createGain();
    effects = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -15;
    limiter.ratio.value = 3;
    master.gain.value = 0;
    music.gain.value = 0.32;
    effects.gain.value = 0.8;
    music.connect(master);
    effects.connect(master);
    master.connect(limiter);
    limiter.connect(context.destination);

    paperNoise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const waveform = paperNoise.getChannelData(0);
    let drift = 0;
    for (let i = 0; i < waveform.length; i += 1) {
      const grain = Math.random() * 2 - 1;
      drift = 0.92 * drift + 0.08 * grain;
      waveform[i] = 0.76 * grain + 0.24 * drift;
    }
    return true;
  }

  function frequency(note) {
    return 440 * 2 ** ((note - 69) / 12);
  }

  function voice(bus, pitch, when, length, level, waveform, endPitch = pitch, attack = 0.011) {
    const oscillator = context.createOscillator();
    const amplitude = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(pitch, when);
    oscillator.frequency.exponentialRampToValueAtTime(endPitch, when + length * 0.7);
    amplitude.gain.setValueAtTime(0.0001, when);
    amplitude.gain.linearRampToValueAtTime(level, when + attack);
    amplitude.gain.exponentialRampToValueAtTime(0.0001, when + length);
    oscillator.connect(amplitude);
    amplitude.connect(bus);
    oscillator.start(when);
    oscillator.stop(when + length + 0.014);
  }

  function notes(bus, note, when, length, level, brightness = 0.1) {
    const pitch = frequency(note);
    voice(bus, pitch, when, length, level, 'sine', pitch, 0.018);
    voice(bus, pitch * 2.003, when, length * 0.64, level * brightness, 'sine');
  }

  function brush(bus, when, length, level, tone, resonance = 1, endTone = tone * 0.62) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const amplitude = context.createGain();
    source.buffer = paperNoise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(tone, when);
    filter.frequency.exponentialRampToValueAtTime(endTone, when + length);
    filter.Q.value = resonance;
    amplitude.gain.setValueAtTime(0.0001, when);
    amplitude.gain.linearRampToValueAtTime(level, when + Math.min(0.022, length * 0.2));
    amplitude.gain.exponentialRampToValueAtTime(0.0001, when + length);
    source.connect(filter);
    filter.connect(amplitude);
    amplitude.connect(bus);
    source.start(when, Math.random() * 0.33);
    source.stop(when + length + 0.015);
  }

  function arrange(when, section) {
    const [bass, chord] = progression[section];
    voice(music, frequency(bass), when, beat * 1.9, 0.12, 'sine', frequency(bass), 0.065);
    voice(music, frequency(bass + 7), when + beat * 2.45, beat * 1.1, 0.066, 'sine');
    const rhythm = [0.2, 1.15, 1.83, 2.8, 3.45];
    rhythm.forEach((offset, i) => {
      const note = chord[[0, 2, 1, 3, 2][i]];
      notes(music, note, when + beat * offset, 0.85, i === 0 ? 0.075 : 0.05, 0.16);
    });
    melody[section].forEach(([offset, note]) => {
      notes(music, note, when + beat * offset, 0.96, 0.074);
      notes(music, note, when + beat * (offset + 0.625), 0.67, 0.014);
    });
    for (const offset of [0.9, 1.92, 2.97, 3.79]) {
      brush(music, when + beat * offset, 0.14, 0.017, 740, 0.8);
    }
  }

  function schedule() {
    const now = context.currentTime;
    nextBar = Math.max(nextBar, now + 0.018);
    if (nextBar > now + 0.22) return;
    arrange(nextBar, bar);
    bar = (bar + 1) % progression.length;
    nextBar += beat * 4;
  }

  function updatePlayback() {
    if (!context) return;
    const audible = enabled && !suspendedByPage && volume > 0;
    master.gain.setTargetAtTime(audible ? volume : 0, context.currentTime, 0.035);
    if (audible && context.state === 'running') {
      if (timer !== undefined) return;
      nextBar = Math.max(nextBar, context.currentTime + 0.12);
      schedule();
      timer = setInterval(schedule, 110);
    } else if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function unlock() {
    if (!enabled || suspendedByPage || (!context && !initialize())) return;
    if (context.state === 'running') {
      updatePlayback();
      return;
    }
    context.resume().then(updatePlayback, () => {});
  }

  function paper(when, length, level, tone, endTone) {
    brush(effects, when, length, level, tone, 0.8, endTone);
  }

  function felt(when, pitch, level, length = 0.086) {
    voice(effects, pitch, when, length, level, 'sine', pitch * 0.8, 0.005);
    brush(effects, when, length * 0.7, level * 0.4, 570, 0.65);
  }

  function wood(when, pitch, level) {
    voice(effects, pitch, when, 0.105, level, 'sine', pitch * 0.96, 0.003);
    voice(effects, pitch * 2.58, when, 0.046, level * 0.22, 'sine', pitch * 2.5, 0.002);
    brush(effects, when, 0.033, level * 0.36, 940, 0.75);
  }

  function brass(when, pitch, length, level) {
    voice(effects, pitch, when, length, level, 'sine', pitch * 0.994, 0.005);
    voice(effects, pitch * 1.54, when + 0.002, length * 0.72, level * 0.43, 'sine', pitch * 1.53, 0.004);
    voice(effects, pitch * 2.48, when + 0.004, length * 0.44, level * 0.18, 'sine', pitch * 2.46, 0.003);
  }

  function plucks(phrase, when, level, length) {
    phrase.forEach(([note, offset]) => notes(effects, note, when + offset, length, level));
  }

  function play(name, index = 0) {
    if (!context || !enabled || suspendedByPage || volume === 0) return;
    const now = context.currentTime + 0.018;
    const step = Math.max(0, Math.min(7, Math.trunc(index) || 0));

    switch (name) {
      case 'select':
        paper(now, 0.043, 0.13, 1530, 970);
        felt(now + 0.009, 222, 0.057, 0.05);
        break;
      case 'deselect':
        paper(now, 0.061, 0.085, 1040, 630);
        felt(now + 0.014, 158, 0.05, 0.058);
        break;
      case 'discard':
        paper(now, 0.145, 0.15, 1460, 670);
        if (step > 1) paper(now + 0.055, 0.115, 0.105, 1210, 660);
        felt(now + 0.104 + step * 0.008, 123, 0.089, 0.112);
        break;
      case 'deal':
        paper(now, 0.092, 0.11, 1220 + step * 38, 790);
        felt(now + 0.038, 149 + step * 4, 0.07, 0.064);
        break;
      case 'land':
        felt(now, 132, 0.097, 0.105);
        paper(now + 0.014, 0.083, 0.089, 890, 480);
        break;
      case 'reorder':
        paper(now, 0.078, 0.105, 790, 1110);
        paper(now + 0.047, 0.056, 0.087, 1340, 680);
        felt(now + 0.046, 160, 0.05, 0.06);
        break;
      case 'score':
        wood(now, 174 + step * 18, 0.14);
        break;
      case 'factor':
        wood(now, 234, 0.102);
        wood(now + 0.038, 318, 0.102);
        brass(now + 0.056, 402, 0.24, 0.071);
        break;
      case 'set':
        wood(now, 185, 0.105);
        brass(now + 0.032, 247, 0.36, 0.081);
        brass(now + 0.109, 369, 0.34, 0.063);
        break;
      case 'coin':
        brass(now, 521, 0.215, 0.111);
        brass(now + 0.033, 422, 0.143, 0.063);
        brush(effects, now, 0.033, 0.071, 1780, 1.4);
        break;
      case 'bell':
        wood(now, 137, 0.082);
        brass(now + 0.012, 218, 0.99, 0.14);
        voice(effects, 718, now + 0.013, 0.46, 0.079, 'sine', 715, 0.005);
        voice(effects, 1049, now + 0.015, 0.25, 0.032, 'sine', 1045, 0.005);
        break;
      case 'finish':
        wood(now, 157, 0.114);
        plucks([[55, 0.026], [62, 0.085], [67, 0.123]], now, 0.067, 0.36);
        break;
      case 'clear':
        felt(now, 108, 0.105, 0.145);
        plucks([[48, 0.032], [55, 0.085], [60, 0.145], [64, 0.235]], now, 0.088, 0.62);
        brass(now + 0.245, 263, 0.42, 0.064);
        break;
      case 'loss':
        paper(now, 0.2, 0.083, 850, 402);
        plucks([[57, 0.028], [52, 0.17], [48, 0.308]], now, 0.077, 0.53);
        felt(now + 0.301, 104, 0.076, 0.16);
        break;
      case 'buy':
        brass(now, 437, 0.24, 0.09);
        paper(now + 0.041, 0.135, 0.12, 1010, 1520);
        felt(now + 0.113, 148, 0.074);
        break;
      case 'sell':
        paper(now, 0.109, 0.12, 1280, 730);
        brass(now + 0.067, 485, 0.23, 0.105);
        brass(now + 0.113, 381, 0.17, 0.074);
        wood(now + 0.123, 154, 0.064);
        break;
      case 'reroll':
        [0, 0.048, 0.109].forEach((offset, i) => paper(now + offset, 0.119, 0.125 - i * 0.016, 1540 - i * 260, 630));
        wood(now + 0.147, 184, 0.103);
        break;
      case 'pack':
        paper(now, 0.15, 0.145, 970, 1730);
        paper(now + 0.085, 0.18, 0.128, 1550, 710);
        wood(now + 0.046, 130, 0.099);
        brass(now + 0.138, 294, 0.33, 0.073);
        break;
      case 'claim':
        paper(now, 0.098, 0.129, 1250, 760);
        felt(now + 0.038, 166, 0.081);
        brass(now + 0.068, 349, 0.26, 0.074);
        break;
      case 'item':
        paper(now, 0.109, 0.12, 730, 1030);
        wood(now + 0.055, 209, 0.117);
        break;
      case 'wax':
        felt(now, 139, 0.103, 0.115);
        paper(now + 0.033, 0.155, 0.098, 760, 390);
        voice(effects, 209, now + 0.034, 0.158, 0.054, 'sine', 191, 0.029);
        break;
      case 'ember':
        paper(now, 0.124, 0.104, 610, 925);
        paper(now + 0.071, 0.105, 0.091, 1100, 640);
        voice(effects, 139, now + 0.023, 0.22, 0.082, 'sine', 174, 0.037);
        break;
      case 'shears':
        paper(now, 0.053, 0.128, 1750, 1240);
        paper(now + 0.056, 0.07, 0.112, 1480, 740);
        wood(now + 0.057, 196, 0.071);
        break;
      case 'tarot':
        paper(now, 0.166, 0.134, 1250, 740);
        plucks([[55, 0.059], [63, 0.151]], now, 0.069, 0.38);
        break;
      case 'planet':
        felt(now, 154, 0.078);
        plucks([[57, 0.033], [64, 0.094], [69, 0.16]], now, 0.071, 0.49);
        break;
      case 'seal':
        felt(now, 117, 0.127, 0.116);
        wood(now + 0.014, 127, 0.103);
        paper(now + 0.083, 0.072, 0.061, 975, 570);
        break;
      case 'lantern':
        brass(now, 329, 0.252, 0.077);
        paper(now + 0.027, 0.17, 0.103, 685, 1060);
        voice(effects, 175, now + 0.032, 0.29, 0.083, 'sine', 221, 0.044);
        break;
      case 'click':
        wood(now, 207, 0.09);
        break;
    }
  }

  globalThis.document?.addEventListener('visibilitychange', () => {
    suspendedByPage = document.hidden;
    updatePlayback();
  });

  globalThis.BurrowAudio = Object.freeze({
    unlock,
    play,
    get enabled() { return enabled; },
    get volume() { return volume; },
    toggle() {
      enabled = !enabled;
      save();
      if (enabled) unlock();
      else updatePlayback();
      return enabled;
    },
    setVolume(value) {
      if (!Number.isFinite(value)) return;
      volume = clamp(value);
      save();
      updatePlayback();
    },
  });
})();
