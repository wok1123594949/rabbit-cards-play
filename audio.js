(() => {
  'use strict';

  const preferenceKey = 'lantern-burrow-audio';
  const assetPath = 'assets/audio/';
  const musicLevel = 0.62;
  const effectLevel = 0.91;
  const stemNames = ['bed', 'lead', 'rail'];
  const sceneLevels = {
    title: [0.83, 0.83, 0.20],
    table: [1.00, 0.62, 0.50],
    market: [0.84, 0.76, 0.26],
    pack: [0.69, 0.32, 0.17],
    boss: [1.00, 0.70, 0.93],
  };
  const cueFiles = new Set([
    'click', 'select', 'deselect', 'deal', 'discard', 'land', 'reorder', 'score', 'factor', 'set', 'coin',
    'bell', 'finish', 'clear', 'loss', 'buy', 'sell', 'reroll', 'pack', 'claim', 'tarot', 'planet',
    'seal', 'charge', 'burst',
  ]);
  const cueAliases = { item: 'tarot', wax: 'seal', ember: 'charge', shears: 'discard', lantern: 'planet' };
  const ducking = {
    charge: [0.83, 210], burst: [0.51, 410], bell: [0.75, 320], clear: [0.69, 330],
    loss: [0.65, 380], pack: [0.78, 220],
  };
  const portrait = globalThis.matchMedia?.('(orientation: portrait)');
  const MediaAudio = globalThis.Audio;
  const requests = new Map();
  const activeEffects = new Set();

  let preference = {};
  try { preference = JSON.parse(localStorage.getItem(preferenceKey)) || {}; } catch {}
  let enabled = preference.enabled === true;
  let volume = Number.isFinite(preference.volume) ? clamp(preference.volume) : 0.8;
  let currentScene = 'title';
  let explicitlyBlocked = false;
  let context;
  let master;
  let musicBus;
  let effectsBus;
  let resumeRequest;
  let sleepTimer;
  let bufferedStems;
  let stemsStarted = false;
  let mediaStems;
  let mediaStart;
  let mediaFrame;
  let duckTimer;
  let duckGain = 1;
  let duckUntil = 0;
  let duckDepth = 1;
  let generation = 0;
  let previousCue = '';
  let previousTime = -Infinity;

  function clamp(value) { return Math.max(0, Math.min(1, value)); }

  function save() {
    try { localStorage.setItem(preferenceKey, JSON.stringify({ enabled, volume })); } catch {}
  }

  function audible() {
    return enabled && volume > 0 && !explicitlyBlocked && !portrait?.matches && !globalThis.document?.hidden;
  }

  function musicFile(name) { return `music-${name}.flac`; }
  function effectFile(name) { return `fx-${name}.wav`; }

  function loadBuffer(file) {
    if (!requests.has(file)) {
      const load = fetch(assetPath + file).then(response => {
        if (!response.ok) return null;
        return response.arrayBuffer();
      }).then(bytes => bytes && context.decodeAudioData(bytes)).catch(() => null);
      requests.set(file, load);
    }
    return requests.get(file);
  }

  function initializeBuffers() {
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      context = new AudioContext({ sampleRate: 32000 });
    } catch {
      try { context = new AudioContext(); } catch { return false; }
    }
    master = context.createGain();
    musicBus = context.createGain();
    effectsBus = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 4;
    master.gain.value = 0;
    musicBus.gain.value = musicLevel;
    effectsBus.gain.value = effectLevel;
    musicBus.connect(master);
    effectsBus.connect(master);
    master.connect(limiter);
    limiter.connect(context.destination);

    const gains = stemNames.map(() => {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(musicBus);
      return gain;
    });
    Promise.all(stemNames.map(name => loadBuffer(musicFile(name)))).then(buffers => {
      if (buffers.some(buffer => !buffer)) return;
      bufferedStems = buffers.map((buffer, index) => ({ buffer, gain: gains[index] }));
      startBufferedMusic();
    });
    for (const name of cueFiles) loadBuffer(effectFile(name));
    return true;
  }

  function startBufferedMusic() {
    if (!bufferedStems || stemsStarted || !audible() || context.state !== 'running') return;
    const start = context.currentTime + 0.045;
    const loopEnd = Math.min(...bufferedStems.map(stem => stem.buffer.duration));
    bufferedStems.forEach(({ buffer, gain }, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopEnd = loopEnd;
      gain.gain.setValueAtTime(sceneLevels[currentScene][index], start);
      source.connect(gain);
      source.start(start);
    });
    stemsStarted = true;
  }

  function ramp(parameter, value, time, smoothing) {
    parameter.cancelScheduledValues(time);
    parameter.setTargetAtTime(value, time, smoothing);
  }

  function syncBufferedAudio(retry = false) {
    clearTimeout(sleepTimer);
    const active = audible();
    ramp(master.gain, active ? volume : 0, context.currentTime, active ? 0.045 : 0.015);
    if (active) {
      if (context.state === 'running') startBufferedMusic();
      else if ((!resumeRequest || retry) && context.state !== 'closed') {
        const attempt = context.resume().then(() => { startBufferedMusic(); }, () => {});
        resumeRequest = attempt;
        attempt.then(() => {
          if (resumeRequest === attempt) resumeRequest = null;
          if (!audible()) syncBufferedAudio();
        });
      }
    } else if (context.state === 'running') {
      sleepTimer = setTimeout(() => {
        if (audible() || context.state !== 'running') return;
        context.suspend().then(() => { if (audible()) syncBufferedAudio(); }, () => {});
      }, 85);
    }
  }

  function initializeMedia() {
    if (!MediaAudio) return false;
    mediaStems = stemNames.map(name => {
      const track = new MediaAudio(assetPath + musicFile(name));
      track.preload = 'auto';
      track.loop = true;
      track.volume = 0;
      return track;
    });
    // A browser that delegates media volume to the device cannot mix several media elements reliably.
    if (mediaStems[0].volume !== 0) mediaStems = mediaStems.slice(0, 1);
    return true;
  }

  function fadeMedia(levels) {
    if (!mediaStems) return;
    cancelAnimationFrame(mediaFrame);
    const from = mediaStems.map(track => track.volume);
    const start = performance.now();
    function step(now) {
      const progress = clamp((now - start) / 420);
      const blend = 1 - (1 - progress) ** 3;
      mediaStems.forEach((track, index) => { track.volume = clamp(from[index] + (levels[index] - from[index]) * blend); });
      if (progress < 1 && audible()) mediaFrame = requestAnimationFrame(step);
    }
    mediaFrame = requestAnimationFrame(step);
  }

  function updateMediaLevels() {
    if (mediaStart) return;
    fadeMedia(sceneLevels[currentScene].map(level => level * musicLevel * volume * duckGain));
  }

  function syncMediaAudio() {
    if (!audible()) {
      mediaStart = null;
      cancelAnimationFrame(mediaFrame);
      mediaStems.forEach(track => { track.pause(); track.muted = true; track.volume = 0; });
      return;
    }
    if (mediaStart) return;
    const position = mediaStems[0].currentTime;
    const pending = [];
    for (const track of mediaStems) {
      track.muted = false;
      if (!track.paused) continue;
      if (track.readyState && Math.abs(track.currentTime - position) > 0.05) track.currentTime = position;
      pending.push(track.play().catch(() => {}));
    }
    if (!pending.length) {
      updateMediaLevels();
      return;
    }
    const attempt = Promise.all(pending);
    mediaStart = attempt;
    attempt.then(() => {
      if (mediaStart !== attempt) return;
      mediaStart = null;
      const phase = mediaStems[0].currentTime;
      for (const track of mediaStems.slice(1)) {
        if (!track.paused && track.readyState && Math.abs(track.currentTime - phase) > 0.05) track.currentTime = phase;
      }
      updateMediaLevels();
    });
  }

  function stopEffect(voice) {
    if (!activeEffects.delete(voice)) return;
    voice.stop();
  }

  function updatePlayback() {
    if (!audible()) {
      generation++;
      for (const voice of activeEffects) stopEffect(voice);
      clearTimeout(duckTimer);
      duckGain = 1;
      duckUntil = 0;
      duckDepth = 1;
      if (context) ramp(musicBus.gain, musicLevel, context.currentTime, 0.045);
    }
    if (context) syncBufferedAudio();
    else if (mediaStems) syncMediaAudio();
  }

  function unlock() {
    const activation = globalThis.navigator?.userActivation;
    if (!audible() || activation?.hasBeenActive === false) return;
    if (!context && !mediaStems) {
      const local = globalThis.location?.protocol === 'file:';
      if ((local || !initializeBuffers()) && !initializeMedia()) return;
    }
    if (context) syncBufferedAudio(activation?.isActive === true);
    else syncMediaAudio();
  }

  function scene(name) {
    if (!Object.hasOwn(sceneLevels, name)) return false;
    if (currentScene === name) return true;
    currentScene = name;
    if (stemsStarted) bufferedStems.forEach(({ gain }, index) => {
      ramp(gain.gain, sceneLevels[name][index], context.currentTime, 0.22);
    });
    if (mediaStems && audible()) updateMediaLevels();
    return true;
  }

  function duck(name) {
    const dip = ducking[name];
    if (!dip) return;
    const [depth, duration] = dip;
    if (context) {
      const now = context.currentTime;
      duckDepth = now < duckUntil ? Math.min(duckDepth, depth) : depth;
      duckUntil = Math.max(duckUntil, now + duration / 1000);
      ramp(musicBus.gain, musicLevel * duckDepth, now, 0.021);
      musicBus.gain.setTargetAtTime(musicLevel, duckUntil, 0.17);
    } else {
      duckGain = Math.min(duckGain, depth);
      clearTimeout(duckTimer);
      updateMediaLevels();
      duckTimer = setTimeout(() => { duckGain = 1; updateMediaLevels(); }, duration);
    }
  }

  function trackEffect(voice) {
    const maximum = 12;
    if (activeEffects.size >= maximum) stopEffect(activeEffects.values().next().value);
    activeEffects.add(voice);
  }

  function playBufferedCue(buffer, name, rate, level) {
    if (!buffer || context.state !== 'running') return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    source.connect(gain).connect(effectsBus);
    const voice = { stop: () => { try { source.stop(); } catch {} } };
    source.onended = () => { activeEffects.delete(voice); source.disconnect(); gain.disconnect(); };
    trackEffect(voice);
    duck(name);
    source.start();
  }

  function playMediaCue(name, rate, level) {
    const track = new MediaAudio(assetPath + effectFile(name));
    track.volume = clamp(level * effectLevel * volume);
    track.preservesPitch = false;
    track.playbackRate = rate;
    const voice = { stop: () => track.pause(), setVolume: value => { track.volume = clamp(level * effectLevel * value); } };
    track.addEventListener('ended', () => activeEffects.delete(voice), { once: true });
    trackEffect(voice);
    track.play().then(() => { if (activeEffects.has(voice)) duck(name); }, () => activeEffects.delete(voice));
  }

  function play(name, index = 0) {
    const cue = Object.hasOwn(cueAliases, name) ? cueAliases[name] : name;
    if (!audible() || !cueFiles.has(cue) || (!context && !mediaStems)) return;
    const now = performance.now();
    if (cue === previousCue && now - previousTime < 32) return;
    previousCue = cue;
    previousTime = now;
    const step = Math.min(7, Math.max(0, Math.trunc(index) || 0));
    const rate = cue === 'score' ? 0.94 + step * 0.026 : cue === 'land' ? 0.98 + step * 0.011 : 1;
    const level = cue === 'score' ? 0.76 + step * 0.018 : 1;
    if (!context) {
      playMediaCue(cue, rate, level);
      return;
    }
    const started = generation;
    Promise.all([loadBuffer(effectFile(cue)), resumeRequest]).then(([buffer]) => {
      if (generation === started && audible() && performance.now() - now < 240) playBufferedCue(buffer, cue, rate, level);
    });
  }

  globalThis.document?.addEventListener('visibilitychange', updatePlayback);
  if (portrait?.addEventListener) portrait.addEventListener('change', updatePlayback);
  else portrait?.addListener?.(updatePlayback);

  globalThis.BurrowAudio = Object.freeze({
    unlock,
    play,
    scene,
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
      for (const voice of activeEffects) voice.setVolume?.(volume);
      save();
      updatePlayback();
    },
    setBlocked(value) {
      const blocked = Boolean(value);
      if (blocked === explicitlyBlocked) return;
      explicitlyBlocked = blocked;
      updatePlayback();
    },
  });
})();
