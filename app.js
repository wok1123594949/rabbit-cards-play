(() => {
  'use strict';

  const game = globalThis.Burrow;
  const sound = globalThis.BurrowAudio;
  const inspectors = globalThis.BurrowInspectors;
  const art = globalThis.BurrowArt;
  const tips = globalThis.BurrowTips;
  const motion = globalThis.BurrowMotion;
  const cardReorder = globalThis.BurrowCardReorder;
  const runSetup = globalThis.BurrowRunSetup;
  const i18n = globalThis.BurrowI18n;
  const cardTerms = globalThis.BurrowCardTerms;
  const propCards = globalThis.BurrowPropCards;
  const stationPayout = globalThis.BurrowStationPayout;
  const dropTargets = globalThis.BurrowDropTargets;
  const byId = id => document.getElementById(id);
  const atmosphere = globalThis.BurrowRailAtmosphere.create(byId('rail-atmosphere'));
  const particles = globalThis.BurrowRailParticles.create(byId('rail-particles'));
  const nodes = Object.fromEntries([
    'home', 'home-start', 'home-resume', 'home-language', 'menu-home', 'language',
    'stage-index', 'stage-title', 'blind-tip', 'bell-track', 'score', 'target', 'progress', 'progress-fill',
    'hands', 'swaps', 'coins', 'coin-wallet', 'coin-gain', 'coin-particles', 'crew', 'crew-count',
    'preview-kind', 'preview-cause', 'preview-total', 'played-cards', 'table-message', 'deck', 'deck-count', 'selected-count',
    'hand', 'hand-order-status', 'sort-hand', 'discard', 'repair-progress', 'play', 'record', 'help', 'audio', 'audio-label', 'restart', 'table-sparks',
    'modal', 'modal-title', 'modal-eyebrow', 'modal-content', 'modal-close', 'catalog', 'sets-open', 'hand-stats-open',
    'game-menu', 'menu-toggle', 'menu-settlement', 'tip-text', 'tip-suggest', 'effect-tip', 'score-beat', 'build-payoff',
    'score-meter', 'running-base', 'running-factor', 'running-product', 'motion-labels',
    'fortune-group', 'fortune-count', 'fortune-slots',
    'score-flame', 'market-host', 'market-content', 'market-title', 'market-mode', 'hand-zone',
    'sale-zone', 'sale-title', 'sale-name', 'sale-refund', 'sale-status', 'orientation-title',
    'purchase-zone', 'purchase-title', 'purchase-price', 'purchase-status',
    'use-zone', 'use-title', 'use-status', 'tarot-hint', 'deck-drop', 'deck-drop-title', 'deck-drop-cards',
  ].map(id => [id, byId(id)]));
  const table = document.querySelector('.table');
  const ticket = document.querySelector('.ticket');
  const ledger = document.querySelector('.ledger');
  const playArea = document.querySelector('.play-area');
  const gameSurfaces = [document.querySelector('.masthead'), document.querySelector('.game')];
  const loadout = document.querySelector('.loadout');
  const saleInventories = { companion: 'companions', fortune: 'fortunes' };
  const saveKey = 'lantern-burrow-run-v1';
  const recordKey = 'lantern-burrow-record-v3';
  const challengeKey = 'rabbit-cards-cleared-challenges-v1';
  const endlessRecordKey = 'rabbit-cards-endless-record-v3';
  const onboardingKey = 'rabbit-cards-coaching-v1';
  let number;
  let compactNumber;
  function refreshNumberFormats() {
    number = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 0 });
    compactNumber = new Intl.NumberFormat(i18n.locale, { notation: 'compact', maximumFractionDigits: 1 });
  }
  refreshNumberFormats();
  const baseBeats = new Set(['base','study','card','companion','seal','stage','bell','markBase','planetBase','setBase','skipBonus']);
  const factorBeats = new Set(['planetFactor','markFactor','finishTimes','companionFactor','setFactor','setTimes']);
  const finalBonusBeats = new Set(['companionFinal', 'setFinal']);
  const totalBeats = new Set(['multiply', ...finalBonusBeats, 'scoreFloor']);
  const coinBeats = new Set(['markCoins', 'companionCoins', 'setCoins']);
  const enhancementBeats = new Set(['seal', 'markBase', 'markFactor', 'markCoins', 'finishTimes', 'cardReplay']);
  const enchantments = new Set(['seal', 'mark', 'finish']);
  const fortuneTargetPrompts = {
    'copy-rank': ['先拖到要复制点数的牌上', '再拖到接收点数的牌上'],
    'move-enchantment': ['先拖到已附魔的牌上', '再拖到另一张未附魔牌上'],
    'twin-seal': ['先拖到未附魔的牌上', '再拖到同点数的未附魔牌上'],
    'fuse-rank': ['先拖到要复制点数的牌上', '再拖到不同点数的未附魔牌上'],
  };
  const scoreTransferMs = 320;
  const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
  const companionRecommendationText = { duo: '现有伙伴的套装搭档', archetype: '适合当前构筑', pivot: '可转三条构筑' };
  const sealUpgradeHint = '可换下拓本查验员。每张灯印只吃一位伙伴的复打。';
  const companionScoreSource = /^COMPANIONS\.([^.]+)\.(?:points|repeatCard|onScore|surge)$/;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');

  const stationNames = { small: '小站台', big: '大站台', boss: '终点站' };
  const blindRounds = new Map(game.BLINDS.flatMap((round, index) => round.map(stage => [stage.id, index + 1])));
  const savedRun = read(saveKey);
  const restored = game.restore(savedRun);
  if (savedRun && savedRun.version < game.SAVE_VERSION) {
    try { localStorage.removeItem(saveKey); } catch {}
  }
  const onboarding = { ...read(onboardingKey) };
  if (read('rabbit-cards-market-purchase-guide-v1') === true) onboarding.recruit = true;
  if (restored?.settlements.some(entry => tips.scoredCompanion(entry.steps, startingCrew(restored)))) onboarding.trigger = true;
  const journeyRecords = globalThis.BurrowJourneyRecords;
  if (restored) journeyRecords?.observe(game, restored);
  let hasJourney = Boolean(restored);
  let state = restored || game.newRun(undefined, { mode: 'blind', chooseFirst: true });
  let displayedScore = state.score;
  let walletRun;
  let displayedCoins;
  let coinGain = 0;
  let coinTimer = 0;
  let record = Math.max(Number(read(recordKey)) || 0, state.best);
  let endlessRecord = Number(read(endlessRecordKey)) || 0;
  const savedChallenges = read(challengeKey);
  const completed = new Set(Array.isArray(savedChallenges) ? savedChallenges.filter(id => Object.hasOwn(game.CHALLENGES, id)) : []);
  let sorting = 'rank';
  let selected = new Set();
  let shownLast = Boolean(state.last);
  let notice = '';
  let activeLesson = null;
  let firstCompanionCue = '';
  let displayedTip;
  let fortuneSelection = null;
  let handKey = '';
  let crewKey = '';
  let fortuneKey = null;
  let resolving = false;
  let redrawing = false;
  let scoreFrame = 0;
  let payoffTimer = 0;
  let flameTimer = 0;
  let menuDialog = false;
  let effectTarget = null;
  let deferredDialog = null;
  let focusBeforeRotation = null;
  let lastLandscapeFocus = null;
  let modalScroll = 0;
  let marketScroll = 0;
  let wasPortrait = false;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }

  function markLesson(kind) {
    if (onboarding[kind]) return;
    onboarding[kind] = true;
    write(onboardingKey, onboarding);
  }

  function startingCrew(run) {
    return game.DECKS[run.deckId]?.companions || ['lamplighter'];
  }

  function coachingHint() {
    if (state.mode !== 'blind' || state.challengeId || state.pack || portrait.matches || !nodes.home.hidden) return null;
    if (firstCompanionCue) return { kind: 'trigger', text: firstCompanionCue };
    const phase = state.phase;
    if (activeLesson && (activeLesson.phase !== phase || activeLesson.stage !== state.stage.id)) activeLesson = null;
    if (phase !== 'shop' && phase !== 'play') return null;
    const recruit = !onboarding.recruit || activeLesson?.kind === 'recruit';
    const workshop = onboarding.trigger && (!onboarding.workshop || activeLesson?.kind === 'workshop');
    const newRecruit = recruit && tips.recruitLesson(game, state);
    const newWorkshop = !newRecruit && workshop && tips.workshopLesson(game, state,
      activeLesson?.kind === 'workshop' ? activeLesson.id : null);
    const lesson = newRecruit || newWorkshop;
    if (!lesson) {
      activeLesson = null;
      return null;
    }
    const kind = newRecruit ? 'recruit' : 'workshop';
    activeLesson = { ...lesson, kind, phase, stage: state.stage.id };
    markLesson(kind);
    return activeLesson;
  }

  function save() {
    record = Math.max(record, state.best);
    if (write(saveKey, state)) journeyRecords?.observe(game, state);
    write(recordKey, record);
    const extraCleared = state.endless ? endlessClears() : 0;
    if (extraCleared > endlessRecord) {
      endlessRecord = extraCleared;
      write(endlessRecordKey, endlessRecord);
    }
    if (state.phase === 'won' && state.challengeId && !completed.has(state.challengeId)) {
      completed.add(state.challengeId);
      write(challengeKey, [...completed]);
    }
  }

  function blindRound(stageId) {
    return blindRounds.get(stageId) ?? Number(stageId.split('-').at(-1));
  }

  function endlessClears() {
    const main = game.totalRounds(state);
    return state.cleared.filter(id => blindRound(id) > main).length;
  }

  function element(tag, css, content) {
    const node = document.createElement(tag);
    if (css) node.className = css;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function button(css, label, onClick) {
    const control = element('button', css, label);
    control.type = 'button';
    if (onClick) control.addEventListener('click', onClick);
    return control;
  }

  function image(name, css, alt = '', fallback = '') {
    if (!name) return element('span', `${css} glyph`, fallback);
    const img = element('img', css);
    img.alt = alt;
    img.addEventListener('error', () => {
      if (fallback) {
        img.replaceWith(element('span', `${css} glyph`, fallback));
      } else {
        img.remove();
      }
    }, { once: true });
    img.src = `assets/${name}.webp`;
    return img;
  }

  function mountIllustration(container, name, css = 'illustrated-art') {
    if (!art.has(name)) return;
    const illustration = image(name, css);
    illustration.addEventListener('load', () => container.classList.add('has-art'), { once: true });
    container.prepend(illustration);
  }

  function describeEffectTip(control, visible) {
    const descriptions = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== 'effect-tip');
    if (visible) descriptions.push('effect-tip');
    if (descriptions.length) control.setAttribute('aria-describedby', descriptions.join(' '));
    else control.removeAttribute('aria-describedby');
  }

  function hideEffectTip() {
    if (!effectTarget) return;
    describeEffectTip(effectTarget, false);
    if (effectTarget.classList.contains('repair-control')) effectTarget.setAttribute('aria-expanded', 'false');
    if (effectTarget.hasAttribute('data-effect-pinned')) {
      delete effectTarget.dataset.effectPinned;
      effectTarget.setAttribute('aria-pressed', 'false');
    }
    effectTarget = null;
    delete nodes['effect-tip'].dataset.inspection;
    delete nodes['effect-tip'].dataset.companionTip;
    delete nodes['effect-tip'].dataset.cardTip;
    nodes['effect-tip'].removeAttribute('aria-label');
    nodes['effect-tip'].setAttribute('role', 'tooltip');
    nodes['effect-tip'].hidden = true;
  }

  function positionEffectTip() {
    if (!effectTarget) return;
    const anchor = effectTarget.getBoundingClientRect();
    if (!anchor.width || !anchor.height || anchor.bottom < 0 || anchor.top >= window.innerHeight) {
      hideEffectTip();
      return;
    }
    const tip = nodes['effect-tip'];
    const height = window.innerHeight;
    const box = tip.getBoundingClientRect();
    const offsetX = box.left - (Number.parseFloat(tip.style.left) || 0);
    const offsetY = box.top - (Number.parseFloat(tip.style.top) || 0);
    const width = Math.min(document.documentElement.clientWidth, window.innerWidth);
    const left = Math.max(8, Math.min(anchor.left, width - box.width - 8));
    const above = anchor.top - box.height - 8;
    const top = above >= 8 ? above : Math.min(anchor.bottom + 8, height - box.height - 8);
    tip.style.left = `${left - offsetX}px`;
    tip.style.top = `${Math.max(8, top) - offsetY}px`;
  }

  function setEffectTip(control, title, description, { canPin = false, kind = null, companion = null } = {}) {
    const effects = Array.isArray(description) ? description : null;
    control.dataset.effectTitle = title;
    control.dataset.effectDetail = effects ? effects.map(effect => effect.description).join('\n') : description;
    if (control.dataset.tipBound) return;
    control.dataset.tipBound = 'true';
    function show(pin = false) {
      if (nodes.modal.open || purchaseDrag.active() || loadout.hasAttribute('data-selling') || nodes.hand.hasAttribute('data-reordering') ||
        (!pin && effectTarget?.hasAttribute('data-effect-pinned'))) return;
      hideEffectTip();
      effectTarget = control;
      describeEffectTip(control, true);
      if (pin) {
        control.dataset.effectPinned = '';
        control.setAttribute('aria-pressed', 'true');
      }
      const tip = nodes['effect-tip'];
      const title = element('strong', '', control.dataset.effectTitle);
      const role = cardTerms.crewRoleBadge(companion);
      const header = role ? element('div', 'crew-tip-heading') : title;
      if (role) header.append(title, role);
      tip.replaceChildren(header);
      tip.toggleAttribute('data-card-tip', Boolean(kind));
      tip.toggleAttribute('data-companion-tip', kind === 'companion');
      if (effects) {
        for (const effect of effects) {
          const line = element('span', 'card-tip-effect');
          line.append(element('b', '', effect.name), ' · ', i18n.effect(element('span', 'effect-description'), effect.description));
          tip.append(line);
        }
      } else {
        tip.append(i18n.effect(element('span', 'effect-description'), control.dataset.effectDetail));
      }
      if (companion?.growthCap && state.companions.includes(companion.id)) updateCompanionGrowthTip(tip, control, companion);
      if (control.dataset.effectNote) tip.append(element('small', 'sale-tip', control.dataset.effectNote));
      updateCardScoringTip(tip, control);
      tip.hidden = false;
      positionEffectTip();
    }
    function hide() {
      if (effectTarget === control && !control.hasAttribute('data-effect-pinned')) hideEffectTip();
    }
    control.addEventListener('pointermove', event => { if (event.pointerType !== 'touch' && effectTarget !== control) show(); });
    control.addEventListener('pointerleave', hide);
    control.addEventListener('focus', () => { if (control.matches(':focus-visible')) show(); });
    control.addEventListener('blur', hide);
    if (canPin) {
      control.setAttribute('aria-pressed', 'false');
      control.addEventListener('click', () => {
        if (control.hasAttribute('data-effect-pinned')) hideEffectTip();
        else show(true);
      });
    }
    return show;
  }

  function printedCardName(card) {
    return `${game.SUITS[card.suit].label} ${game.rankLabel(card.rank)}`;
  }

  function cardName(card) {
    return [printedCardName(card), ...cardEffects(card).map(effect => effect.name)].join('，');
  }

  const nonScoringReason = '这张牌未组成牌型，不计分。';
  const searchedCardNote = '这张牌由伙伴在换牌时找来。';
  const sealEffect = { name: '灯印', description: '本牌计分时，底分 +11。' };
  const newSealNote = '本手新盖的灯印从下次计分起生效。';

  function cardEffects(card) {
    return [card.seal && sealEffect, game.MARKS[card.mark], game.FINISHES[card.finish]].filter(Boolean);
  }

  function updateCardScoringTip(tip, control) {
    const note = tip.querySelector('.card-scoring-note');
    if (control.hasAttribute('data-non-scoring')) {
      if (!note) tip.append(element('small', 'sale-tip card-scoring-note', nonScoringReason));
    } else {
      note?.remove();
    }
  }

  function updateCompanionGrowthTip(tip, control, companion) {
    const { id, growthCap, growthStep } = companion;
    const growth = state.companionGrowth[id] || 0;
    const next = Number(control.dataset.growthForecast) || 0;
    const status = `本局成长 ${growth} / ${growthCap} · 累计 +${number.format(growth * growthStep)}`;
    const summary = next ? `${status} · 结算后 +${number.format(next * growthStep)}` : status;
    let line = tip.querySelector('.companion-growth-tip');
    if (line?.dataset.growthSummary === summary) return;
    if (!line) {
      line = element('small', 'companion-growth-tip');
      tip.append(line);
    }
    line.dataset.growthSummary = summary;
    i18n.effect(line, summary);
  }

  function updateCardScoring(item, excluded) {
    if (item.hasAttribute('data-non-scoring') === excluded) return;
    item.toggleAttribute('data-non-scoring', excluded);
    updateCardNotes(item);
    if (effectTarget === item) {
      updateCardScoringTip(nodes['effect-tip'], item);
      positionEffectTip();
    }
  }

  function updateCardNotes(item) {
    const excluded = item.hasAttribute('data-non-scoring');
    const found = item.hasAttribute('data-redraw-found');
    const title = [excluded && nonScoringReason, found && searchedCardNote].filter(Boolean).join('\n');
    if (title && !item.dataset.tipBound) item.title = title;
    else item.removeAttribute('title');
    const note = [excluded && '不计分', found && searchedCardNote].filter(Boolean).join('\n');
    if (note) item.setAttribute('aria-description', note);
    else item.removeAttribute('aria-description');
  }

  function showNewSeal(item, animate = false) {
    if (!item || item.dataset.enhancement === 'seal') return;
    item.dataset.enhancement = 'seal';
    item.dataset.enhancementStyle = 'seal';
    if (animate) showEnchantConfirmation(item);
  }

  function showEnchantConfirmation(card, dropPoint) {
    if (reducedMotion.matches) return;
    if (card) replayAnimation(card, 'enhancement-applied');
    particles.emit('stamp', card || dropPoint);
  }

  function cardFace(card, interactive, index, { inspect = false } = {}) {
    const suit = game.SUITS[card.suit];
    const printedSuit = `${suit.symbol}\uFE0E`;
    const rank = game.rankLabel(card.rank);
    const effects = cardEffects(card);
    const inspectPlayed = inspect && effects.length > 0;
    const item = interactive || inspectPlayed ? button('card', '', interactive ? () => chooseCard(card.id) : null) : element('div', 'card');
    item.classList.toggle('played', !interactive);
    item.style.setProperty('--slot', index);
    item.classList.toggle('red', suit.red);
    item.dataset.card = card.id;
    item.dataset.suit = card.suit;
    item.dataset.rank = card.rank;
    if (interactive) {
      item.setAttribute('aria-label', `${cardName(card)}，快捷键 ${index + 1}`);
      item.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
    } else if (inspectPlayed) item.setAttribute('aria-label', cardName(card));
    const court = card.rank >= 11 && card.rank <= 13;
    const portrait = court ? art.court(card.suit, card.rank) : null;
    for (const position of ['', ' reverse']) {
      const corner = element('span', 'card-corner' + position, rank);
      corner.setAttribute('aria-hidden', 'true');
      if (court) corner.append(element('small', 'card-suit', printedSuit));
      item.append(corner);
    }
    if (court) {
      item.classList.add('court');
      if (portrait?.startsWith('final-court-')) item.classList.add('court-silhouette');
      const plate = element('span', 'court-plate');
      plate.setAttribute('aria-hidden', 'true');
      plate.append(image(portrait, 'card-face', '', printedSuit));
      item.append(plate);
    } else {
      const center = element('span', 'card-pip card-suit card-suit-center', printedSuit);
      center.setAttribute('aria-hidden', 'true');
      item.append(center);
    }
    const mark = game.MARKS[card.mark];
    const finish = game.FINISHES[card.finish];
    if (effects.length) {
      item.dataset.enhancement = card.seal ? 'seal' : mark ? 'mark' : 'finish';
      item.dataset.enhancementStyle = card.seal ? 'seal' : (mark || finish).id;
      const badge = !card.seal && (mark || finish).badge;
      if (badge) {
        const emblem = element('span', 'card-enchantment-badge', badge);
        emblem.setAttribute('aria-hidden', 'true');
        item.append(emblem);
      }
      if (interactive || inspectPlayed) {
        const show = setEffectTip(item, printedCardName(card), effects, { kind: 'playing', canPin: inspectPlayed });
        if (interactive) item.addEventListener('click', event => {
          if (event.pointerType === 'touch' && selected.has(card.id)) show();
        });
      }
    }
    return item;
  }

  function orderedHand() {
    if (state.handOrder.length) {
      const cards = new Map(state.hand.map(card => [card.id, card]));
      return state.handOrder.map(id => cards.get(id));
    }
    return state.hand.slice().sort((a, b) => {
      const suit = suitOrder.indexOf(a.suit) - suitOrder.indexOf(b.suit);
      return sorting === 'rank' ? b.rank - a.rank || suit : suit || b.rank - a.rank;
    });
  }

  function selectedForPlay() {
    return selected.size ? orderedHand().map(card => card.id).filter(id => selected.has(id)) : [];
  }

  function chooseCard(id) {
    if (portrait.matches || handSettling() || state.phase !== 'play' || handReorder.active() || saleDrag.active()) return;
    interruptSettlement({ keepParticles: true });
    const control = [...nodes.hand.children].find(card => card.dataset.card === id);
    const from = reducedMotion.matches ? null : control?.getBoundingClientRect();
    if (selected.has(id)) {
      selected.delete(id);
      sound.play('deselect', selected.size);
    } else if (selected.size < game.MAX_SELECTION) {
      selected.add(id);
      sound.play('select', selected.size - 1);
    } else {
      notice = `一手最多选 ${game.MAX_SELECTION} 张牌。`;
      updateTable();
      return;
    }
    firstCompanionCue = '';
    shownLast = false;
    notice = '';
    updateHand();
    const picked = selected.has(id);
    if (picked && from) {
      const box = control.getBoundingClientRect();
      particles.emit('pick', { x: box.left + box.width * .7, y: box.top + box.height * .12 });
    }
    motion.tap(control, picked, { from });
    updateTable();
    updateActions();
  }

  function handFaceKey(hand) {
    return hand.map(card => [card.id, card.suit, card.rank, card.seal, card.mark, card.finish].join('/')).join(',');
  }

  function updateHand() {
    const hand = orderedHand();
    nodes.hand.style.setProperty('--hand-slots', game.handCapacity(state));
    const nextKey = handFaceKey(hand);
    if (handKey !== nextKey) {
      const focused = document.activeElement;
      const position = [...nodes.hand.children].indexOf(focused);
      handKey = nextKey;
      nodes.hand.replaceChildren(...hand.map((card, index) => cardFace(card, true, index)));
      if (position >= 0 && state.phase === 'play') {
        const cards = [...nodes.hand.children];
        const restoredFocus = cards.find(item => item.dataset.card === focused.dataset.card) || cards[Math.min(position, cards.length - 1)];
        restoredFocus?.focus({ preventScroll: true });
      }
    }
    for (const item of nodes.hand.children) {
      const active = selected.has(item.dataset.card);
      item.classList.toggle('selected', active);
      item.setAttribute('aria-pressed', String(active));
      item.disabled = state.phase !== 'play' || handSettling();
      const found = item.dataset.card === state.searchedCardId;
      if (item.hasAttribute('data-redraw-found') !== found) {
        item.toggleAttribute('data-redraw-found', found);
        updateCardNotes(item);
      }
    }
    const manual = state.handOrder.length > 0;
    const rankSort = sorting === 'rank';
    const nextSort = manual ? sorting : rankSort ? 'suit' : 'rank';
    nodes['sort-hand'].textContent = manual ? '手动顺序' : rankSort ? '按点数' : '按花色';
    nodes['sort-hand'].title = nextSort === 'rank' ? '改按点数排序' : '改按花色排序';
    nodes['selected-count'].textContent = selected.size;
    nodes['selected-count'].hidden = selected.size === 0;
  }

  function updateCrew() {
    const nextKey = state.companions.join(',');
    if (crewKey === nextKey) return;
    crewKey = nextKey;
    loadout.style.setProperty('--crew-slots', Math.max(3, state.companions.length));
    nodes['crew-count'].textContent = `${state.companions.length} / ${game.MAX_COMPANIONS} 位同行`;
    const companions = state.companions.map((id, index) => {
      const rabbit = game.COMPANIONS[id];
      const control = button('crew-card', '');
      const linkedSets = game.setLinks('companion', id);
      const activeSet = linkedSets.some(set => {
        const { pieces } = game.setProgress(state, set.id);
        return set.tiers.some(tier => pieces >= tier.pieces);
      });
      control.dataset.companion = rabbit.name;
      control.toggleAttribute('data-paired-set', activeSet);
      markSellable(control, 'companion', id, index);
      control.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
      control.setAttribute('aria-label', `${rabbit.name}，查看能力`);
      control.append(propCards.front('companion', rabbit, { className: 'loadout-prop-face' }));
      if (rabbit.term) control.append(element('span', 'crew-term', rabbit.term));
      setEffectTip(control, rabbit.name, rabbit.description, { canPin: true, kind: 'companion', companion: rabbit });
      return control;
    });
    if (!companions.length) companions.push(element('span', 'empty-loadout', '可在夜市招募'));
    nodes.crew.replaceChildren(...companions);
  }

  function updateFortunes() {
    const capacity = game.fortuneCapacity(state);
    const nextKey = `${capacity}:${state.fortunes.join(',')}`;
    nodes['fortune-group'].hidden = state.mode !== 'blind' || state.fortunes.length === 0;
    loadout.style.setProperty('--pouch-slots', capacity);
    if (nextKey === fortuneKey) return;
    fortuneKey = nextKey;
    nodes['fortune-count'].textContent = `${state.fortunes.length} / ${capacity}`;
    const slots = Array.from({ length: capacity }, (_, index) => {
      const card = game.fortuneCard(state.fortunes[index]);
      const control = button('fortune-slot', '');
      control.dataset.slot = String(index);
      if (!card) {
        control.disabled = true;
        control.classList.add('is-empty');
        control.setAttribute('aria-label', `第 ${index + 1} 格，空`);
        const icon = element('span', 'fortune-slot-glyph');
        icon.setAttribute('aria-hidden', 'true');
        control.append(icon);
        return control;
      }
      const kind = oracleKind(card);
      const type = card.rare ? '加急工单' : kind === 'planet' ? '星历牌' : '机务票';
      control.dataset.oracle = card.id;
      control.dataset.kind = kind;
      markSellable(control, 'fortune', card.id, index);
      control.setAttribute('aria-label', `第 ${index + 1} 格，${card.name}，${type}`);
      control.append(propCards.front(kind, card, { className: 'loadout-prop-face' }));
      markRushOrder(control, card);
      setEffectTip(control, oracleTipTitle(card), card.description, { canPin: true, kind });
      return control;
    });
    nodes['fortune-slots'].replaceChildren(...slots);
  }

  function markSellable(control, kind, id, slot) {
    control.dataset.sellKind = kind;
    control.dataset.sellId = id;
    control.dataset.sellSlot = String(slot);
  }

  function saleAvailable() {
    return nodes.home.hidden && !portrait.matches && !handSettling() && !state.pack &&
      (state.phase === 'play' || (state.phase === 'shop' && !nodes['market-host'].hidden));
  }

  function updateSaleAvailability() {
    loadout.toggleAttribute('data-can-sell', saleAvailable());
  }

  function quoteSale(source) {
    if (!saleAvailable() || nodes.modal.open || purchaseDrag.active() || handReorder.active()) return null;
    const { sellKind: kind, sellId: id, sellSlot } = source.dataset;
    const card = kind === 'companion' ? game.COMPANIONS[id] : game.fortuneCard(id);
    if (!card) return null;
    const slot = Number(sellSlot);
    const action = {
      kind, id, slot, source, run: state, phase: state.phase, inventory: state[saleInventories[kind]].slice(),
      name: card.name,
      price: game.saleRefund(state, kind, id),
      canSell: game.canSell(state, kind, id, slot),
    };
    return action.canSell || ownedUse(action) ? action : null;
  }

  function commitSale({ kind, id, slot, source, run, phase, inventory }) {
    if (!saleAvailable() || nodes.modal.open || !source.isConnected || state !== run || state.phase !== phase) return false;
    if (!game.sell(state, kind, id, slot, inventory)) return false;
    if (phase === 'play') shownLast = false;
    notice = '';
    sound.play('sell');
    save();
    render();
    if (phase === 'shop') showMarket(false);
    const sameKind = [...loadout.querySelectorAll(`[data-sell-kind="${kind}"]:not(:disabled)`)];
    const next = sameKind[Math.min(slot, sameKind.length - 1)] || (phase === 'shop' ? nodes['market-title'] : nodes.hand.firstElementChild);
    next?.focus({ preventScroll: true });
    return true;
  }

  function zoneDrop(zone, source, isAvailable) {
    if (isAvailable && !isAvailable()) return null;
    zone.hidden = false;
    dropTargets.place([zone], source);
    return {
      zone,
      targetAt(x, y) {
        if (isAvailable && !isAvailable()) return null;
        return dropTargets.hit(zone, x, y) ? zone : null;
      },
      close() { zone.hidden = true; dropTargets.reset(zone); },
    };
  }

  function useZone(title, source, { available = true, detail } = {}) {
    const zone = nodes['use-zone'];
    nodes['use-title'].textContent = title;
    zone.toggleAttribute('data-use-blocked', !available);
    const note = detail ? element('small', 'use-zone-detail', detail) : null;
    if (note) zone.append(note);
    const drop = zoneDrop(zone, source);
    return {
      zone,
      targetAt(x, y) { return available ? drop.targetAt(x, y) : null; },
      close() {
        drop.close();
        zone.removeAttribute('data-use-blocked');
        note?.remove();
        if (state.phase === 'play') setFortuneHint();
      },
    };
  }

  function heldFortuneSample(source) {
    return fortuneSelection?.source === source ? fortuneSelection.cardId : undefined;
  }

  function setFortuneHint(text = '', visible = false) {
    nodes['use-status'].textContent = text;
    nodes['tarot-hint'].hidden = !visible;
    nodes['tarot-hint'].textContent = visible ? text : '';
  }

  function showPendingFortuneHint() {
    const sample = fortuneSelection;
    setFortuneHint(sample ? fortuneTargetInstruction(sample.source.dataset.oracle, sample.cardId) : '', Boolean(sample));
  }

  function clearFortuneSelection() {
    if (!fortuneSelection) return;
    fortuneSelection.source.removeAttribute('data-tarot-pending');
    fortuneSelection = null;
    setFortuneHint();
  }

  function ownedUse({ kind, id, slot, inventory, source }) {
    if (kind !== 'fortune' || inventory[slot] !== id) return null;
    const card = game.fortuneCard(id);
    if (!card) return null;
    if (card.target !== 'card') return game.canUseFortune(state, id) ? {} : null;
    if (state.phase === 'play') {
      const selection = selectedForPlay();
      const count = game.fortuneTargetCount(id);
      const problem = selection.length !== count ? `先选 ${count} 张手牌`
        : game.canUseFortune(state, id, selection) ? '' : '所选手牌不符合条件';
      return { selection, problem };
    }
    const cards = game.fortuneTargetCards(state);
    const sample = heldFortuneSample(source);
    const targets = new Set(cards.filter(target => game.canSelectFortuneTarget(state, id, target.id, sample ? [sample] : [])).map(target => target.id));
    return { cards, targets, sample };
  }

  function cardDropPicker(title, rows, source, kind) {
    const view = nodes['deck-drop'];
    const field = nodes['deck-drop-cards'];
    view.dataset.dropPicker = kind;
    const width = Math.min(playArea.clientWidth, kind === 'sample' ? 298 : 380);
    const height = kind === 'sample' ? 112 : 72;
    Object.assign(view.style, { width: `${width}px`, height: `${height}px` });
    field.style.setProperty('--picker-rows', rows.length);
    nodes['deck-drop-title'].textContent = title;
    const eligible = [];
    field.replaceChildren();
    const columns = Math.max(1, ...rows.map(items => items.length));
    for (const items of rows) {
      const row = element('div', 'deck-drop-row');
      row.style.setProperty('--suit-card-count', columns);
      for (const item of items) if (item.hasAttribute('data-drop-eligible')) eligible.push(item);
      row.append(...items);
      field.append(row);
    }
    view.hidden = false;
    dropTargets.place([view], source, { within: playArea.getBoundingClientRect() });
    return {
      zone: view,
      targetAt(x, y) { return dropTargets.cardAt(view, eligible, x, y); },
      close() {
        view.hidden = true;
        dropTargets.reset(view);
        delete view.dataset.dropPicker;
        field.replaceChildren();
      },
    };
  }

  function playingCardTarget(card, eligible, markedId) {
    const suit = game.SUITS[card.suit];
    const face = element('span', 'deck-drop-card', `${game.rankLabel(card.rank)}${suit.symbol}`);
    face.dataset.targetCard = card.id;
    face.classList.toggle('red', suit.red);
    face.toggleAttribute('data-drop-eligible', eligible.has(card.id));
    face.toggleAttribute('data-tarot-example', card.id === markedId);
    face.title = cardName(card);
    return face;
  }

  function showOwnedUse(action) {
    if (fortuneSelection && fortuneSelection.source !== action.source) clearFortuneSelection();
    const plan = ownedUse(action);
    if (!plan) return null;
    if (plan.selection) {
      const { selection, problem } = plan;
      const title = problem || '对所选手牌使用';
      const detail = !problem && (deckChangeSummary(game.previewDeckChange(state, action.id, selection)) ||
        (selection.length === 2 && '按手牌从左到右处理'));
      setFortuneHint(detail || title);
      return useZone(title, action.source, { available: !problem, detail });
    }
    if (!plan.targets) return useZone('拖到这里使用', action.source);
    const title = plan.targets.size ? `随机 ${plan.cards.length} 张 · ${fortuneTargetInstruction(action.id, plan.sample)}` : '这组牌没有可用目标';
    return openFortuneTargets(title, plan, action.source, action.id);
  }

  function fortuneTargetInstruction(id, sample) {
    const { type, value } = game.fortuneCard(id).effect;
    if (fortuneTargetPrompts[type]) return fortuneTargetPrompts[type][Number(Boolean(sample))];
    if (type === 'remove') return '拖到要移除的牌上';
    if (type === 'suit-set') return `拖到要改成${game.SUITS[value].label}的牌上`;
    if (enchantments.has(type)) return '拖到未附魔的牌上';
    return '拖到要改造的牌上';
  }

  function deckChangeSummary(change) {
    if (!change) return '';
    const { before, after } = change;
    const parts = [];
    const changed = (label, previous, next) => {
      if (previous !== next) parts.push(i18n.text(`${label}：${number.format(previous)} → ${number.format(next)} 张`));
    };
    changed('牌组', before.total, after.total);
    for (const rank of Object.keys({ ...before.ranks, ...after.ranks })) {
      changed(game.rankLabel(Number(rank)), before.ranks[rank] ?? 0, after.ranks[rank] ?? 0);
    }
    for (const suit of suitOrder) {
      changed(game.SUITS[suit].label, before.suits[suit] ?? 0, after.suits[suit] ?? 0);
    }
    return parts.join(' · ');
  }

  function openFortuneTargets(instruction, { cards, targets, sample }, source, ticketId, preview = game.previewDeckChange) {
    const title = nodes['deck-drop-title'];
    const faces = cards.map(card => {
      const face = playingCardTarget(card, targets, sample);
      const badge = card.seal ? '✦' : (game.MARKS[card.mark] || game.FINISHES[card.finish])?.badge;
      if (badge) face.append(element('small', 'deck-sample-enhancement', badge));
      return face;
    });
    const midpoint = Math.ceil(faces.length / 2);
    const rows = [faces.slice(0, midpoint), faces.slice(midpoint)].filter(row => row.length);
    const picker = cardDropPicker(instruction, rows, source, 'sample');
    nodes['use-status'].textContent = instruction;
    let previousTarget;
    return {
      zone: picker.zone,
      targetAt(x, y) {
        const target = picker.targetAt(x, y);
        const cardId = target?.dataset.targetCard;
        if (cardId === previousTarget) return target;
        previousTarget = cardId;
        const selection = sample ? [sample, cardId] : cardId;
        const forecast = cardId ? deckChangeSummary(preview(state, ticketId, selection)) : '';
        title.toggleAttribute('data-deck-change', Boolean(forecast));
        title.textContent = forecast || instruction;
        nodes['use-status'].textContent = forecast || instruction;
        return target;
      },
      close() {
        picker.close();
        title.removeAttribute('data-deck-change');
        showPendingFortuneHint();
      },
    };
  }

  function commitOwnedUse({ kind, id, slot, source, run, phase, inventory, name }, target, dropPoint) {
    if (kind !== 'fortune' || !saleAvailable() || nodes.modal.open || !source.isConnected || state !== run || state.phase !== phase) return false;
    const current = state.fortunes;
    if (current.length !== inventory.length || current.some((entry, index) => entry !== inventory[index])) return false;
    const count = game.fortuneTargetCount(id);
    const picked = phase === 'play' && count ? selectedForPlay() : null;
    const targetId = picked ? picked.at(-1) : target.dataset.targetCard;
    const sample = picked ? (count === 2 ? picked[0] : undefined) : heldFortuneSample(source);
    if (phase === 'shop' && count === 2 && !sample) {
      if (!game.canSelectFortuneTarget(state, id, targetId)) return false;
      fortuneSelection = { source, cardId: targetId };
      source.dataset.tarotPending = '';
      showPendingFortuneHint();
      return true;
    }
    const removing = game.fortuneCard(id).effect.type === 'remove';
    const dealFrom = removing && phase === 'play' ? motion.capture(nodes.hand) : undefined;
    const selection = picked || (count === 2 ? [sample, targetId] : targetId);
    if (!game.useFortune(state, id, selection, slot)) return false;
    if (removing) selected.delete(targetId);
    finishFortuneUse(id, name, targetId, dealFrom, dropPoint, sample);
    return true;
  }

  function finishFortuneUse(id, name, targetId, dealFrom, dropPoint, sample) {
    const phase = state.phase;
    interruptSettlement();
    hideEffectTip();
    shownLast = false;
    const card = game.fortuneCard(id);
    if (card.rare || ['copy-rank', 'seal', 'mark', 'finish'].includes(card.effect.type)) markLesson('workshop');
    if (activeLesson?.kind === 'workshop') activeLesson = null;
    firstCompanionCue = '';
    const kindUsed = oracleKind(card);
    if (kindUsed === 'planet') {
      const handId = card.effect.value;
      const handName = game.HANDS.find(hand => hand.id === handId).name;
      notice = `${handName}升至 ${(state.planetLevels[handId] || 0) + 1} 级。`;
    } else {
      notice = state.pendingTrace.at(-1)?.detail || `已使用${name}。`;
    }
    sound.play(kindUsed === 'planet' ? 'planet' : ['seal', 'twin-seal', 'fuse-rank'].includes(card.effect.type) ? 'seal' : 'tarot');
    save();
    render({ dealFrom });
    if (phase === 'shop') showMarket(false);
    setFortuneHint(notice);
    const affected = [...nodes.hand.children].find(card => card.dataset.card === targetId && !card.disabled);
    if (enchantments.has(card.effect.type) || card.rare) {
      showEnchantConfirmation(affected, dropPoint);
    }
    if (card.effect.type === 'twin-seal') {
      const second = [...nodes.hand.children].find(card => card.dataset.card === sample && !card.disabled);
      if (second) showEnchantConfirmation(second);
    }
    const next = loadout.querySelector('[data-sell-kind="fortune"]:not(:disabled)');
    (affected || next || (phase === 'shop' ? nodes['market-title'] : nodes.hand.firstElementChild))?.focus({ preventScroll: true });
  }

  function oracleKind(card) {
    return card.effect.type === 'planet' ? 'planet' : 'fortune';
  }

  function oracleTipTitle(card) {
    return card.rare ? `${card.name} · 加急工单` : card.name;
  }

  function markRushOrder(control, card) {
    if (!card.rare) return;
    control.dataset.rushOrder = '';
    const stamp = element('span', 'rush-order-stamp', '!');
    stamp.setAttribute('aria-hidden', 'true');
    control.append(stamp);
  }

  function updateBell(rule) {
    const track = nodes['bell-track'];
    track.hidden = !rule.schedule;
    if (!rule.schedule) {
      track.replaceChildren();
      return;
    }
    const tokens = rule.schedule.map((count, index) => {
      const token = element('span', 'bell-token', count);
      token.classList.toggle('now', index === rule.step);
      token.classList.toggle('past', rule.step === null || index < rule.step);
      if (index === rule.step) token.setAttribute('aria-current', 'step');
      token.title = `第 ${index + 1} 声钟，出 ${count} 张牌`;
      return token;
    });
    track.replaceChildren(...tokens);
  }

  function updateDisplayedScore(score) {
    displayScoreNumber(score);
    nodes.progress.setAttribute('aria-valuemax', String(state.stage.target));
    nodes.progress.setAttribute('aria-valuenow', String(Math.min(score, state.stage.target)));
    nodes['progress-fill'].style.width = `${Math.min(100, score * 100 / state.stage.target)}%`;
  }

  function displayScoreNumber(score) {
    displayedScore = score;
    nodes.score.textContent = shortScore(score);
    const fullScore = `${number.format(score)} 分`;
    nodes.score.title = fullScore;
    nodes.score.setAttribute('aria-label', `本站累计 ${fullScore}`);
    nodes.score.toggleAttribute('data-compact', score >= 10000);
  }

  function shortScore(score) {
    if (score >= 1e12) return score.toExponential(1);
    return score >= 10000 ? compactNumber.format(score) : number.format(score);
  }

  function updateTargetLabel() {
    nodes.target.textContent = `目标 ${shortScore(state.stage.target)}`;
    nodes.target.title = `目标 ${number.format(state.stage.target)} 分`;
  }

  function clearCoinGain() {
    clearTimeout(coinTimer);
    coinGain = 0;
    nodes['coin-gain'].hidden = true;
    nodes['coin-particles'].replaceChildren();
    nodes['coin-wallet'].removeAttribute('data-gaining');
  }

  function updateCoins(balance) {
    const change = walletRun === state ? balance - displayedCoins : 0;
    if (walletRun !== state || change < 0) clearCoinGain();
    walletRun = state;
    displayedCoins = balance;
    const amount = number.format(balance);
    if (nodes.coins.textContent !== amount) nodes.coins.textContent = amount;
    if (change <= 0 || !nodes.home.hidden || portrait.matches || document.hidden) return;

    coinGain += change;
    const badge = nodes['coin-gain'];
    badge.textContent = `+${number.format(coinGain)}`;
    badge.hidden = false;
    if (!reducedMotion.matches) {
      const wallet = nodes['coin-wallet'];
      wallet.removeAttribute('data-gaining');
      nodes['coin-particles'].replaceChildren(element('i'), element('i'), element('i'));
      void wallet.offsetWidth;
      wallet.dataset.gaining = '';
      particles.emit('coin', nodes.coins, { strength: Math.min(1.6, .65 + change * .08) });
    }
    clearTimeout(coinTimer);
    coinTimer = setTimeout(clearCoinGain, 760);
  }

  function updateLedger(scoreShown = state.score, coinsShown = state.coins) {
    const blind = state.stage.blindType;
    const limit = game.totalRounds(state);
    const endlessStage = state.endless && state.round > limit;
    if (blind) {
      const leg = `${endlessStage ? '无尽 · ' : ''}第 ${state.stage.chapter} 段 · `;
      nodes['stage-index'].replaceChildren(leg, element('span', 'ticket-blind-type', stationNames[blind]));
    } else nodes['stage-index'].textContent = `第 ${state.round} / ${limit} 站`;
    nodes['stage-index'].title = endlessStage ? `无尽第 ${state.round - limit} 站` : `第 ${state.round} / ${limit} 站`;
    ticket.toggleAttribute('data-endless', endlessStage);
    if (blind) ticket.dataset.blind = blind;
    else delete ticket.dataset.blind;
    nodes['stage-title'].textContent = state.stage.name;
    nodes['stage-title'].title = state.stage.name;
    art.background(ticket, 'has-stage-art', '--stage-art', `scene-${state.stage.scene || state.stage.id}`);
    const rule = game.ruleFor(state);
    nodes['blind-tip'].hidden = state.round === 1 || !rule.label;
    setEffectTip(nodes['blind-tip'], state.stage.name, rule.label);
    updateBell(rule);
    updateDisplayedScore(scoreShown);
    updateTargetLabel();
    nodes.hands.textContent = state.handsLeft;
    nodes.swaps.textContent = state.swapsLeft;
    updateCoins(coinsShown);
    const payout = coinsShown === state.coins && (state.phase === 'shop' || state.phase === 'won') && state.payout;
    if (payout) {
      const summary = [`站台奖励 ${payout.base} + 剩余出牌 ${payout.unusedHands} + 利息 ${payout.interest} 金币`];
      if (payout.bounty) summary.push(`终点赏金 +${payout.bounty} 金币`);
      if (payout.onTimeBonus) summary.push(`准点奖金 +${payout.onTimeBonus} 金币`);
      nodes['coin-wallet'].title = summary.join('\n');
    } else nodes['coin-wallet'].removeAttribute('title');
    nodes['deck-count'].textContent = `余 ${state.draw.length} 张`;
    const records = [`车次号 ${state.seed}`];
    if (record) records.unshift(`最高单手 ${number.format(record)}`);
    if (endlessRecord) records.push(`无尽纪录 ${endlessRecord} 站`);
    nodes.record.textContent = records.join(' · ');
  }

  function signedScore(amount) {
    return `${amount < 0 ? '−' : '+'}${number.format(Math.abs(amount))}`;
  }

  function updatePreviewBreakdown(result, projected) {
    const breakdown = nodes['preview-cause'];
    const effects = result?.trace.filter(step => step.status === 'applied' && finalBonusBeats.has(step.kind)) || [];
    const hasChance = projected && result?.hasChance;
    breakdown.hidden = !effects.length && !result?.floorApplied && !hasChance && !result?.restriction;
    breakdown.replaceChildren();
    breakdown.removeAttribute('title');
    if (breakdown.hidden) return;

    if (result.restriction) {
      breakdown.append(element('span', 'preview-restriction', result.restriction));
      return;
    }

    if (effects.length) {
      const labels = [...new Set(effects.map(step => step.label))];
      const amount = signedScore(result.finalBonus);
      const source = labels.join(' · ');
      const row = element('span', 'preview-adjustment');
      row.append(element('strong', '', amount), element('span', '', '结算分'));
      breakdown.append(row, element('span', 'preview-source', source));
      breakdown.title = `${amount} 结算分 · ${source}`;
    }
    if (result.floorApplied) breakdown.append(element('span', 'preview-source', '最低 0 分'));
    if (hasChance) breakdown.append(element('span', 'preview-chance', '另有概率加成'));
  }

  function updateTable({ awaitingScore = false } = {}) {
    const committed = (state.phase === 'shop' || shownLast) && state.last;
    const result = committed || game.preview(state, selectedForPlay());
    const scoring = result ? new Set((result.scoringCards || result.cards).map(card => card.id)) : null;
    const heading = nodes['preview-kind'];
    if (result && !committed) {
      const level = (state.planetLevels[result.hand.id] || 0) + 1;
      heading.title = `${result.hand.name} · ${level} 级`;
    } else {
      heading.removeAttribute('title');
    }
    for (const item of nodes.hand.children) {
      const id = item.dataset.card;
      updateCardScoring(item, Boolean(!committed && scoring && selected.has(id) && !scoring.has(id)));
    }
    const slots = [];
    const activeCompanions = new Set(result && !committed ? result.trace
      .filter(step => (step.kind === 'companionUtility' && step.status === 'pending') ||
        (step.status === 'applied' && companionScoreSource.test(step.source)))
      .map(step => step.source.split('.')[1]) : []);
    for (const card of nodes.crew.children) {
      const id = card.dataset.sellId;
      const active = activeCompanions.has(id);
      card.toggleAttribute('data-companion-trigger', active);
      if (active) card.setAttribute('aria-description', '本手会触发');
      else card.removeAttribute('aria-description');
      const companion = game.COMPANIONS[id];
      if (!companion?.growthCap) continue;
      const growth = state.companionGrowth[id] || 0;
      const next = !committed ? (result?.companionGrowth?.[id] ?? growth) - growth : 0;
      if (next > 0) card.dataset.growthForecast = String(next);
      else delete card.dataset.growthForecast;
      if (effectTarget === card) {
        updateCompanionGrowthTip(nodes['effect-tip'], card, companion);
        positionEffectTip();
      }
    }
    if (committed) {
      const newSeals = new Set((result.trace || []).filter(step => step.kind === 'companionUtility' && step.unit === '张' && step.status === 'applied').map(step => step.cardId));
      result.cards.forEach((card, index) => {
        const freshlySealed = !awaitingScore && newSeals.has(card.id);
        const face = cardFace(freshlySealed ? { ...card, seal: true } : card, false, index, { inspect: !awaitingScore });
        if (freshlySealed) face.dataset.effectNote = newSealNote;
        updateCardScoring(face, !scoring.has(card.id));
        if (!awaitingScore) face.toggleAttribute('data-scored', scoring.has(card.id));
        slots.push(face);
      });
    }
    const played = nodes['played-cards'];
    if (effectTarget?.parentElement === played) hideEffectTip();
    if (slots.some(card => card.dataset.tipBound)) played.removeAttribute('aria-hidden');
    else played.setAttribute('aria-hidden', 'true');
    played.replaceChildren(...slots);
    table.classList.toggle('has-played', Boolean(committed));
    if (result?.restriction) {
      heading.textContent = result.hand.name;
      nodes['running-base'].textContent = nodes['running-factor'].textContent = '—';
      nodes['preview-total'].replaceChildren();
    } else if (result) {
      heading.textContent = result.hand.name;
      nodes['running-base'].textContent = number.format(result.base + result.cardPoints + result.bonus);
      nodes['running-factor'].textContent = number.format(result.factor);
      const amount = element('strong', '', shortScore(result.score));
      if (result.score >= 10000) amount.title = `${number.format(result.score)} 分`;
      nodes['preview-total'].replaceChildren(committed ? '本手 · ' : '预计 · ', amount, ' 分');
    } else {
      heading.textContent = '选牌出手';
      nodes['running-base'].textContent = nodes['running-factor'].textContent = '—';
      nodes['preview-total'].replaceChildren();
    }
    updatePreviewBreakdown(result, !committed);
    nodes['running-product'].hidden = true;
    const payoff = committed && !resolving ? buildPayoff(result) : null;
    const announcement = committed && !resolving ? [`本手得 ${number.format(result.score)} 分`] : [];
    if (payoff) announcement.push(payoff.label);
    if (announcement.length && result.hasChance) {
      const hits = result.trace.filter(step => step.kind === 'companionLuck' && step.status === 'applied').length;
      announcement.push(`概率命中 ${number.format(hits)} 次`);
    }
    nodes['table-message'].replaceChildren(...announcement.flatMap((label, index) => index ? [' · ', label] : [label]));
    updateTips(committed || result?.restriction ? null : result);
  }

  function updateTips(preview) {
    const ready = state.phase === 'play' && !handSettling();
    const lesson = ready && !notice ? coachingHint() : null;
    const advice = ready ? notice || lesson?.text || tips.context(game, state, preview) : '';
    const strip = nodes['tip-text'].parentElement;
    strip.hidden = !advice;
    strip.toggleAttribute('data-coaching', Boolean(lesson));
    if (advice !== displayedTip) {
      displayedTip = advice;
      nodes['tip-text'].textContent = advice;
    }
    nodes['tip-suggest'].disabled = handSettling() || state.phase !== 'play' || !state.hand.length;
    nodes['tip-suggest'].hidden = state.phase !== 'play';
    const pair = tips.learnerPair(state);
    for (const tile of nodes.hand.children) tile.toggleAttribute('data-learner-card', pair.includes(tile.dataset.card));
  }

  function recommend() {
    if (portrait.matches || handSettling() || state.phase !== 'play' || handReorder.active() || saleDrag.active()) return;
    interruptSettlement();
    const hand = orderedHand();
    const guided = tips.learnerPair(state, hand);
    const choice = guided.length ? { ids: guided, score: game.preview(state, guided).score } : tips.suggest(game, state, hand);
    if (!choice) return;
    const ordered = Boolean(choice.handOrder && game.setHandOrder(state, choice.handOrder));
    if (ordered) save();
    selected = new Set(choice.ids);
    firstCompanionCue = '';
    notice = (state.tutorial && state.round === 1) || (state.handsLeft === 1 && state.score + choice.score < state.stage.target)
      ? '' : ordered ? '已按计分顺序选牌。' : '已选好，点「出牌」确认。';
    shownLast = false;
    sound.play('select', selected.size - 1);
    updateHand();
    updateTable();
    updateActions();
  }

  function handSettling() {
    return resolving || redrawing || state.pendingDraw > 0;
  }

  function updateRepairControl(control, status) {
    control.hidden = !status;
    if (!status) return;
    const { progress, target, ready } = status;
    control.textContent = `检修 ${progress}/${target}`;
    control.toggleAttribute('data-repair-ready', ready);
    control.setAttribute('aria-label', `检修进度 ${progress}/${target}`);
  }

  function openRepair(control) {
    const status = game.repairStatus(state);
    if (!status || handSettling() || portrait.matches || nodes.modal.open || purchaseDrag.active() || saleDrag.active()) return;
    if (effectTarget === control) return hideEffectTip();
    hideMarketOfferTip();
    hideEffectTip();
    const tip = nodes['effect-tip'];
    tip.replaceChildren(element('strong', '', `检修 ${status.progress}/${status.target}`));
    if (!status.ready) tip.append(element('p', '', '一次换掉至少两张牌，检修进度 +1。'));
    if (status.ready) {
      if (status.claimable) {
        tip.append(element('p', '', '免费选一张机务票。'));
        const choices = element('div', 'repair-choices');
        for (const id of game.REPAIR_TICKETS) {
          const card = game.fortuneCard(id);
          const option = button('utility', card.name, () => {
            if (handSettling() || !game.repairTicket(state, id)) return;
            hideEffectTip();
            const message = `已领取${card.name}。`;
            if (state.phase === 'play') notice = message;
            else nodes['purchase-status'].textContent = message;
            sound.play('claim');
            save();
            render();
            if (state.phase === 'shop') {
              showMarket(false);
              nodes['market-title'].focus({ preventScroll: true });
            } else control.focus({ preventScroll: true });
          });
          option.dataset.repairTicket = id;
          option.title = card.description;
          choices.append(option);
        }
        tip.append(choices);
      } else {
        tip.append(element('small', '', '卡袋已满，腾出一格后可领取。'));
      }
    }
    effectTarget = control;
    control.setAttribute('aria-expanded', 'true');
    tip.dataset.inspection = '';
    tip.setAttribute('role', 'group');
    tip.setAttribute('aria-label', '检修');
    tip.hidden = false;
    positionEffectTip();
    if (document.activeElement === control && control.matches(':focus-visible')) {
      tip.querySelector('[data-repair-ticket]')?.focus({ preventScroll: true });
    }
  }

  function updateActions() {
    const playing = state.phase === 'play';
    const busy = handSettling();
    const playProblem = playing && selected.size ? game.terminalPlayRestriction(state, selectedForPlay()) : null;
    const redrawProblem = game.terminalRedrawProblem(state);
    const label = { payout: '查看过站结算', shop: '打开夜市', route: '选择下一站', won: '查看车程记录', lost: '查看牌局结果' };
    nodes.play.firstElementChild.textContent = resolving || state.pendingDraw ? '结算中' : playing ? '出牌' : label[state.phase];
    if (playing && selected.size) nodes.play.setAttribute('aria-label', `出牌，已选 ${selected.size} 张`);
    else nodes.play.removeAttribute('aria-label');
    nodes.play.disabled = busy || (playing && (!selected.size || Boolean(playProblem)));
    nodes.discard.disabled = busy || !playing || !state.swapsLeft || !selected.size || state.draw.length < selected.size || Boolean(redrawProblem);
    nodes['hand-stats-open'].disabled = busy;
    if (playProblem) nodes.play.setAttribute('aria-description', playProblem);
    else nodes.play.removeAttribute('aria-description');
    if (redrawProblem) nodes.discard.setAttribute('aria-description', redrawProblem);
    else nodes.discard.removeAttribute('aria-description');
    nodes['sort-hand'].disabled = busy || !playing;
    updateRepairControl(nodes['repair-progress'], playing ? game.repairStatus(state) : null);
    nodes['repair-progress'].disabled = busy;
  }

  function updateAudio() {
    nodes.audio.setAttribute('aria-pressed', String(sound.enabled));
    nodes.audio.setAttribute('aria-label', sound.enabled ? '关闭声音' : '开启声音');
    nodes['audio-label'].textContent = sound.enabled ? '声音' : '静音';
  }

  function updateScene(playingHand = false) {
    let scene = 'table';
    if (!nodes.home.hidden) scene = 'title';
    else if (!nodes['market-host'].hidden) scene = state.pack ? 'pack' : 'market';
    else if ((state.phase === 'play' || state.phase === 'payout' || playingHand) && state.stage.blindType === 'boss') scene = 'boss';
    sound.scene(scene);
    atmosphere.scene(scene);
  }

  function soundDealtCard(index) {
    sound.play('deal', index);
  }

  function render({ dealFrom, scoreShown, coinsShown, incomingDelay, awaitingScore, redraw = false } = {}) {
    handReorder.cancel();
    saleDrag.cancel();
    clearFortuneSelection();
    if (state.phase !== 'shop') setMarketVisible(false);
    updateLedger(scoreShown, coinsShown);
    updateCrew();
    updateFortunes();
    updateHand();
    updateTable({ awaitingScore });
    updateActions();
    updateSaleAvailability();
    updateAudio();
    updateScene(resolving);
    if (dealFrom) return motion.deal(dealFrom, nodes.hand, nodes.deck, { incomingDelay, flight: cardFlightTrail, land: soundDealtCard, redraw });
  }

  function replayAnimation(node, css) {
    node.classList.remove(css);
    void node.offsetWidth;
    node.classList.add(css);
  }

  function interruptSettlement({ keepParticles = false } = {}) {
    atmosphere.clear();
    if (!keepParticles) particles.clear();
    if (nodes['table-sparks'].firstChild) nodes['table-sparks'].replaceChildren();
    nodes['motion-labels'].replaceChildren();
    table.classList.remove('scoring', 'paid-out');
    clearBuildPayoff();
    nodes.score.classList.remove('pop');
    cancelAnimationFrame(scoreFrame);
    if (!resolving) return;
    motion.cancel();
    finishHandSettlement(false);
  }

  function clearScorePresentation() {
    table.classList.remove('resolving', 'scoring', 'paid-out');
    ledger.classList.remove('is-resolving');
    delete table.dataset.motionPhase;
    delete table.dataset.chainHeat;
    delete table.dataset.chainLinks;
    delete table.dataset.chainMultiplier;
    delete table.dataset.chainTone;
    delete ledger.dataset.scoreLane;
    delete nodes['score-beat'].dataset.priority;
    delete nodes['score-beat'].dataset.tone;
    nodes['score-beat'].replaceChildren();
    clearBuildPayoff();
    nodes['table-sparks'].replaceChildren();
    nodes['table-sparks'].classList.remove('emphasis');
    nodes['motion-labels'].replaceChildren();
    updateSaleAvailability();
  }

  function clearBuildPayoff() {
    clearTimeout(payoffTimer);
    payoffTimer = 0;
    nodes['build-payoff'].hidden = true;
    delete table.dataset.buildHeat;
    delete table.dataset.payoffTone;
  }

  function showBuildPayoff(score, payoff) {
    const panel = nodes['build-payoff'];
    panel.replaceChildren(element('span', 'build-payoff-meta', payoff.label), element('strong', 'build-payoff-score', shortScore(score)));
    table.dataset.buildHeat = payoff.heat;
    table.dataset.payoffTone = payoff.tone;
    panel.hidden = false;
  }

  function finishHandSettlement(animate) {
    const beforeDeal = animate && state.pendingDraw ? motion.capture(nodes.hand) : undefined;
    resolving = false;
    cancelAnimationFrame(scoreFrame);
    clearScorePresentation();
    if (game.drawAfterPlay(state)) save();
    render({ dealFrom: beforeDeal });
  }

  function triggeredEnhancements(step) {
    if (step.status !== 'applied' || !enhancementBeats.has(step.kind)) return [];
    const style = step.kind === 'seal' ? 'seal' : step.source.split('.')[1];
    return [...nodes['played-cards'].children].filter(card =>
      !card.hasAttribute('data-non-scoring') && card.dataset.enhancementStyle === style &&
      card.dataset.card === step.cardId);
  }

  function effectTargetFor(step) {
    if (['base','study','planetBase'].includes(step.kind)) return nodes['running-base'].parentElement;
    if (step.kind === 'planetFactor') return nodes['running-factor'].parentElement;
    if (step.kind === 'multiply') return nodes['score-meter'].querySelector('.meter-times');
    if (step.source?.startsWith('COMPANIONS.')) {
      const id = step.source.split('.')[1];
      return [...nodes.crew.children].find(card => card.dataset.sellId === id);
    }
    if (enhancementBeats.has(step.kind)) return triggeredEnhancements(step);
    if (step.kind.startsWith('set')) {
      const set = game.SETS[step.source.split('.')[1]];
      return [...nodes.crew.children].filter(card => set?.pieces.companion.includes(card.dataset.sellId));
    }
    if (step.kind === 'stage' || step.kind === 'bell' || step.kind === 'stageTotal' || step.kind === 'skipBonus') return ticket;
    return null;
  }

  function resetScoreMeter(result) {
    nodes['running-base'].textContent = '0';
    nodes['running-factor'].textContent = number.format(result.hand.factor);
    nodes['running-product'].hidden = true;
    nodes['running-product'].textContent = '';
  }

  function updateScoreMeter(event) {
    if (baseBeats.has(event.kind)) {
      ledger.dataset.scoreLane = 'base';
      nodes['running-base'].textContent = number.format(event.after);
      replayAnimation(nodes['running-base'], 'meter-tick');
    } else if (factorBeats.has(event.kind)) {
      ledger.dataset.scoreLane = 'factor';
      nodes['running-factor'].textContent = number.format(event.after);
      replayAnimation(nodes['running-factor'], 'meter-tick');
    } else if (totalBeats.has(event.kind)) {
      ledger.dataset.scoreLane = 'total';
      const product = nodes['running-product'];
      product.hidden = false;
      product.textContent = `= ${number.format(event.after)}`;
      replayAnimation(product, 'meter-tick');
    } else if (coinBeats.has(event.kind)) {
      updateCoins(event.after);
    }
  }

  function floatPoints(anchor, points, kind, priority, tone) {
    if (!anchor || !points) return;
    const box = anchor.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const tag = element('span', 'motion-point', points);
    tag.dataset.kind = kind;
    tag.dataset.priority = priority;
    tag.dataset.tone = tone;
    tag.style.left = `${Math.max(48, Math.min(document.documentElement.clientWidth - 48, box.left + box.width / 2))}px`;
    const overCard = kind === 'card' || enhancementBeats.has(kind);
    const y = overCard ? box.top + box.height * (priority === 'key' ? .32 : .81)
      : anchor.classList.contains('crew-card') ? box.top + box.height * .62
        : box.top > 44 ? box.top - 3 : box.bottom + 16;
    tag.style.top = `${Math.max(16, Math.min(window.innerHeight - 12, y))}px`;
    tag.addEventListener('animationend', () => tag.remove(), { once: true });
    nodes['motion-labels'].append(tag);
  }

  function growScoreChain(event) {
    if (event.after <= event.before || coinBeats.has(event.kind) || ['companionGrowth', 'companionUtility'].includes(event.kind)) return;
    const links = (Number(table.dataset.chainLinks) || 0) + 1;
    const factor = event.operation === 'multiply' && event.before > 0 ? event.after / event.before : 1;
    const multiplier = (Number(table.dataset.chainMultiplier) || 1) * factor;
    const heat = multiplier >= 4 || links >= 4 ? 'surge' : multiplier >= 2 || links >= 2 ? 'hot' : 'warm';
    table.dataset.chainLinks = String(links);
    table.dataset.chainMultiplier = String(multiplier);
    table.dataset.chainHeat = heat;
  }

  function showScoreBeat(event, anchor, suffix, accent) {
    const beat = nodes['score-beat'];
    const key = event.source.startsWith('COMPANIONS.') || enhancementBeats.has(event.kind) ||
      event.kind.startsWith('set') || event.kind === 'bell' || event.kind === 'skipBonus';
    const tone = accent?.tone ?? (coinBeats.has(event.kind) ? 'coin' : event.kind === 'companionGrowth' ? 'growth'
      : factorBeats.has(event.kind) || event.kind === 'multiply' ? 'factor' : 'points');
    floatPoints(anchor, suffix, event.kind, key ? 'key' : 'brief', tone);
    if (key) {
      growScoreChain(event);
      if (tone === 'echo' || tone === 'surge') table.dataset.chainTone = tone;
      beat.dataset.priority = 'key';
      beat.dataset.tone = tone;
      beat.replaceChildren(element('span', '', event.label), element('strong', '', accent?.label ?? suffix));
      replayAnimation(beat, 'beat-pop');
    } else if (!beat.dataset.priority && beat.firstChild) {
      beat.replaceChildren();
    }
  }

  function rollScore(before, after, transfer) {
    const launchedAt = performance.now();
    const start = launchedAt + (transfer ? scoreTransferMs : 0);
    const delta = after - before;
    const duration = 182 + Math.max(0, Math.min(66, (Math.log10(Math.max(1, Math.abs(delta))) - 2) * 24));
    let started = false;
    let previousTrailPoint = null;
    let nextTrailAt = launchedAt + 60;
    const advance = now => {
      if (now < start) {
        if (transfer?.isConnected && now >= nextTrailAt) {
          const box = transfer.getBoundingClientRect();
          const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
          if (previousTrailPoint) {
            const dx = point.x - previousTrailPoint.x;
            const dy = point.y - previousTrailPoint.y;
            if (Math.hypot(dx, dy) > 7) particles.emit('trail', point, { dx, dy, tone: 'score', strength: .9 });
          }
          previousTrailPoint = point;
          nextTrailAt = now + 45;
        }
        scoreFrame = requestAnimationFrame(advance);
        return;
      }
      if (!started) {
        started = true;
        if (transfer) particles.emit('arrive', nodes.score);
        nodes.progress.setAttribute('aria-valuenow', String(Math.min(after, state.stage.target)));
        nodes['progress-fill'].style.width = `${Math.min(100, after * 100 / state.stage.target)}%`;
        replayAnimation(nodes.score, 'pop');
      }
      const fraction = Math.max(0, Math.min(1, (now - start) / duration));
      const ease = 1 - (1 - fraction) ** 3;
      displayScoreNumber(Math.round(before + delta * ease));
      if (fraction < 1) scoreFrame = requestAnimationFrame(advance);
    };
    cancelAnimationFrame(scoreFrame);
    scoreFrame = requestAnimationFrame(advance);
  }

  function setScoreFire(heat) {
    const flame = nodes['score-flame'];
    clearTimeout(flameTimer);
    delete flame.dataset.heat;
    if (!heat) return;
    if (!reducedMotion.matches) void flame.offsetWidth;
    flame.dataset.heat = heat;
    flameTimer = setTimeout(() => delete flame.dataset.heat, heat === 'clear' ? 2700 : 1850);
  }

  function cardImpact(card, index) {
    const layer = nodes['table-sparks'];
    const plane = layer.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    if (!plane.width || !box.width || !box.height) return;
    particles.emit('land', { x: box.left + box.width * .5, y: box.bottom - 4 });

    const mark = element('span', 'rail-impact');
    mark.style.left = `${box.left + box.width * .5 - plane.left}px`;
    mark.style.top = `${box.bottom - plane.top - 4}px`;
    mark.style.setProperty('--impact-span', `${Math.min(58, Math.max(18, box.width * .83))}px`);
    mark.dataset.side = index % 2 ? 'left' : 'right';
    mark.append(element('i', 'rail-impact-dust'), element('i', 'rail-impact-dust'));
    mark.addEventListener('animationend', event => {
      if (event.target === mark && event.animationName === 'rail-contact') mark.remove();
    });
    layer.append(mark);
  }

  function cardFlightTrail(card, direction, path) {
    const box = card.getBoundingClientRect();
    particles.emit('trail', { x: box.left + box.width * .5, y: box.bottom - 2 }, { ...direction, strength: path === 'draw' ? .45 : .68 });
  }

  function presentOutcome() {
    if (state.phase === 'payout') showModal('payout');
    else if (state.phase === 'shop') showMarket(!nodes.modal.open);
    else if (state.phase !== 'play') {
      updateScene();
      if (!nodes.modal.open && !deferredDialog) showModal(state.phase);
    }
  }

  function tallyCue(event) {
    if (coinBeats.has(event.kind)) return 'coin';
    if (event.kind === 'bell') return 'bell';
    if (event.operation === 'multiply') return event.kind.startsWith('set') ? 'set' : 'factor';
    if (event.kind.startsWith('companion') || event.kind.startsWith('set') ||
        enhancementBeats.has(event.kind) || event.kind === 'card') return 'score';
    return null;
  }

  function reducedTallyCue(trace) {
    const applied = trace.filter(event => event.status === 'applied');
    if (applied.some(event => event.kind === 'bell')) return null;
    if (applied.some(event => event.kind.startsWith('set'))) return 'set';
    return applied.some(event => coinBeats.has(event.kind)) ? 'coin' : 'score';
  }

  function chanceBonuses(trace) {
    const pending = new Map();
    const bonuses = new Set();
    const payoutKinds = ['companion', 'companionFactor', 'companionFinal', 'companionCoins'];
    for (const step of trace) {
      if (step.status !== 'applied' || !step.source.startsWith('COMPANIONS.')) continue;
      const [, id, member] = step.source.split('.');
      const key = `${id}:${step.cardId ?? ''}`;
      const hits = pending.get(key) ?? 0;
      if (step.kind === 'companionLuck') pending.set(key, hits + 1);
      else if (hits && payoutKinds.includes(step.kind) && (member === 'points' || member === 'onScore')) {
        bonuses.add(step);
        if (hits === 1) pending.delete(key);
        else pending.set(key, hits - 1);
      }
    }
    return bonuses;
  }

  function sealReplayChain(result) {
    const seals = new Set(result.trace.filter(event => event.kind === 'seal' && event.status === 'applied').map(event => event.cardId));
    const replayed = new Set();
    const clocks = new Set();
    let replays = 0;
    let factor = 0;
    let linked = false;
    for (const event of result.trace) {
      if (event.status !== 'applied' || !seals.has(event.cardId) || event.after <= event.before) continue;
      if (event.kind === 'cardReplay') {
        replays += event.after - event.before;
        replayed.add(event.cardId);
        clocks.add(event);
      } else if (replayed.has(event.cardId) && event.source.endsWith('.onScore') && companionScoreSource.test(event.source)) {
        linked = true;
        clocks.add(event);
        if (event.kind === 'companionFactor' && event.operation === 'add') factor += event.after - event.before;
      }
    }
    return { clocks, replays, factor, linked };
  }

  function surgeBeat(event) {
    return event.operation === 'multiply' && event.after > event.before &&
      event.source.endsWith('.surge') && companionScoreSource.test(event.source);
  }

  function buildPayoff(result, seals = sealReplayChain(result)) {
    const applied = result.trace.filter(event => event.status === 'applied');
    const multiplier = applied.filter(event => event.operation === 'multiply' && event.before > 0 && event.after > event.before)
      .reduce((product, event) => product * (event.after / event.before), 1);
    const companions = new Set(applied.filter(event => companionScoreSource.test(event.source) && !coinBeats.has(event.kind))
      .map(event => event.source.split('.')[1]));
    const echo = seals.replays > 0 && (seals.linked || seals.replays > 1 || multiplier > 1);
    if (!echo && multiplier === 1 && companions.size < 3) return null;
    const labels = [];
    if (echo) labels.push(`灯印复打 ${number.format(seals.replays)} 次`);
    if (echo && seals.factor) labels.push(`倍率 +${number.format(seals.factor)}`);
    if (multiplier > 1) labels.push(`构筑倍率 ×${number.format(multiplier)}`);
    return {
      heat: multiplier >= 4 ? 'burst' : 'combo',
      tone: applied.some(surgeBeat) ? 'surge' : echo ? 'echo' : '',
      label: labels.join(' · ') || `${companions.size} 位伙伴联动`,
    };
  }

  function play() {
    if (portrait.matches || handSettling() || handReorder.active() || saleDrag.active()) return;
    if (state.phase !== 'play') {
      interruptSettlement();
      showModal(state.phase);
      return;
    }
    if (!selected.size) return;
    const from = motion.capture(nodes.hand);
    const previousScore = state.score;
    const previousCoins = state.coins;
    if (game.terminalPlayRestriction(state, selectedForPlay())) return;
    const rule = game.ruleFor(state);
    interruptSettlement();
    setScoreFire();
    const result = game.play(state, selectedForPlay(), { deferDraw: true, deferPayout: true });
    if (!result) return;

    firstCompanionCue = '';
    if (activeLesson?.kind === 'workshop') activeLesson = null;
    if (!onboarding.trigger && state.mode === 'blind' && !state.challengeId && state.cleared.length) {
      const first = tips.scoredCompanion(result.trace, startingCrew(state));
      if (first) {
        firstCompanionCue = `${game.COMPANIONS[first].name}首次触发了。`;
        markLesson('trigger');
      }
    }
    selected.clear();
    shownLast = true;
    notice = '';
    save();
    const reduced = reducedMotion.matches;
    const passed = state.phase === 'payout';
    const great = result.score >= state.stage.target * .48;
    const seals = sealReplayChain(result);
    const luck = chanceBonuses(result.trace);
    const payoff = buildPayoff(result, seals);
    const scoreAccent = payoff?.heat === 'burst' || result.score >= state.stage.target * 1.35 ? 'burst'
      : passed ? 'clear' : payoff ? 'charge' : null;
    const compactCue = reduced && state.phase === 'play' && !scoreAccent ? reducedTallyCue(result.trace) : null;
    let charged = false;
    let cardTick = 0;
    let replayCount = 0;
    resolving = true;
    render({ scoreShown: reduced ? state.score : previousScore, coinsShown: reduced ? state.coins : previousCoins, awaitingScore: !reduced });
    table.classList.toggle('resolving', !reduced);
    ledger.classList.toggle('is-resolving', !reduced);
    if (!reduced) {
      table.dataset.motionPhase = 'landing';
      resetScoreMeter(result);
      nodes['score-beat'].textContent = '结算中';
    }
    motion.settle({
      from, played: nodes['played-cards'], trace: result.trace, targets: effectTargetFor,
      dwell: payoff?.heat === 'burst' ? 1050 : payoff ? 900 : undefined,
      flight: cardFlightTrail,
      land: index => sound.play('land', index),
      impact: cardImpact,
      step: (event, index, anchor) => {
        if (event.kind === 'stageTotal') {
          if (scoreAccent) sound.play(scoreAccent);
          if (passed || great) setScoreFire(passed ? 'clear' : 'great');
          if (!reduced) {
            table.dataset.motionPhase = 'banking';
            ledger.dataset.scoreLane = 'total';
            if (payoff) showBuildPayoff(result.score, payoff);
            const transfer = scoreBurst(result.score, {
              emphasis: Boolean(payoff) || passed || rule.cardCount === result.cards.length || great,
              hasPayoff: Boolean(payoff),
              passed,
            });
            rollScore(event.before, event.after, transfer);
            if (passed) replayAnimation(table, 'paid-out');
            replayAnimation(table, 'scoring');
          }
          return;
        }
        if (reduced) {
          if (!scoreAccent && event.kind === 'bell') sound.play('bell', rule.step);
          else if (index === 0 && compactCue) sound.play(compactCue);
          return;
        }
        if (!charged && scoreAccent === 'burst' && event.operation === 'multiply' && event.after > event.before) {
          sound.play('charge');
          charged = true;
        } else {
          const cue = tallyCue(event);
          if (cue) sound.play(cue, cue === 'score' ? cardTick++ : cue === 'bell' ? rule.step : 0);
        }
        if (event.kind === 'card' && anchor) {
          anchor.setAttribute('data-scored', '');
          const box = anchor.getBoundingClientRect();
          particles.emit('cardScore', { x: box.left + box.width * .82, y: box.top + box.height * .65 });
        }
        for (const card of triggeredEnhancements(event)) replayAnimation(card, 'enhancement-triggered');
        if (event.kind === 'companionUtility' && event.unit === '张') {
          const sealed = [...nodes['played-cards'].children].find(card => card.dataset.card === event.cardId);
          showNewSeal(sealed, true);
        }
        table.dataset.motionPhase = 'tally';
        const jump = event.after - event.before;
        const suffix = event.kind === 'companionUtility' ? (event.unit === '张' ? '加盖灯印' : '换牌 +1')
          : event.kind === 'companionGrowth' ? `成长 ${signedScore(jump)}`
          : event.kind === 'cardReplay' ? '再计一次'
          : event.kind === 'multiply' ? `×${number.format(result.factor)}`
          : event.operation === 'multiply' ? `×${number.format(event.after / event.before)}`
          : jump ? `${signedScore(jump)}${coinBeats.has(event.kind) ? ' 金' : ''}` : '';
        const echo = seals.clocks.has(event);
        const replay = echo && event.kind === 'cardReplay';
        if (replay) replayCount += jump;
        const accent = luck.has(event) ? { tone: 'luck', label: `命中 ${suffix}` }
          : echo ? { tone: 'echo', label: replay ? `灯印复打 ${number.format(replayCount)} 次` : suffix }
          : surgeBeat(event) ? { tone: 'surge', label: `升档 ${suffix}` } : null;
        updateScoreMeter(event);
        showScoreBeat(event, anchor, suffix, accent);
        if (event.kind === 'cardReplay' && anchor && jump > 0) particles.emit('replay', anchor);
        if (event.operation === 'multiply' && jump > 0 && event.before > 0) {
          const strength = Math.min(2, Math.sqrt(event.after / event.before));
          atmosphere.pulse('combo', strength);
          if (anchor) particles.emit('combo', anchor, { strength });
        }
      },
      done: () => {
        finishHandSettlement(true);
        if (reduced && payoff?.tone && state.phase === 'play') {
          showBuildPayoff(result.score, payoff);
          payoffTimer = setTimeout(clearBuildPayoff, 1250);
        }
        if (state.phase === 'lost') sound.play('loss');
        else if (!scoreAccent && !reduced) sound.play('finish');
        presentOutcome();
      },
    });
  }

  function scoreBurst(score, { emphasis, hasPayoff, passed }) {
    const sparks = nodes['table-sparks'];
    const float = element('span', 'score-float', hasPayoff ? '' : `+${shortScore(score)}`);
    const origin = nodes['played-cards'].getBoundingClientRect();
    const plane = sparks.getBoundingClientRect();
    const tally = nodes.score.getBoundingClientRect();
    const x = origin.width ? origin.left + origin.width / 2 : plane.left + plane.width / 2;
    const y = origin.height ? origin.top + origin.height * .39 : plane.top + plane.height * .46;
    const kind = passed ? 'clear' : 'bank';
    const strength = hasPayoff ? 1.4 : emphasis ? 1 : .55;
    atmosphere.pulse(kind, strength);
    particles.emit(kind, { x, y }, { strength });
    const reach = Math.max(.42, Math.min(1, plane.width / 440, plane.height / 210));
    const directions = [[-104, -26], [-88, 17], [-69, -44], [-42, 29], [-26, -32], [24, -40], [43, 25], [65, -39], [86, 17], [106, -22]];
    const spread = emphasis && reach > .7 ? directions : emphasis ? directions.filter((_, index) => index % 2 === 0) : directions.slice(4, 6);
    const marks = spread.map(([dx, dy], index) => {
      const spark = element('i', 'spark rail-spark');
      spark.style.left = `${x - plane.left}px`;
      spark.style.top = `${y - plane.top}px`;
      spark.style.setProperty('--dx', `${dx * reach}px`);
      spark.style.setProperty('--dy', `${dy * reach}px`);
      spark.style.setProperty('--spark-angle', `${Math.atan2(dy, dx)}rad`);
      spark.style.setProperty('--spark-delay', `${index % 4 * 24}ms`);
      return spark;
    });
    sparks.classList.toggle('emphasis', emphasis);
    sparks.replaceChildren(...marks);
    if (!origin.width || !tally.width || tally.top < 0 || tally.bottom > window.innerHeight ||
        tally.left < 0 || tally.right > window.innerWidth) {
      if (!hasPayoff) sparks.append(float);
      return null;
    }
    const travelX = tally.left + tally.width / 2 - x;
    const travelY = tally.top + tally.height / 2 - y;
    float.classList.add('score-transfer');
    if (hasPayoff) float.classList.add('score-charge');
    float.style.left = `${x}px`;
    float.style.top = `${y}px`;
    float.style.setProperty('--score-travel-x', `${travelX}px`);
    float.style.setProperty('--score-travel-y', `${travelY}px`);
    float.style.setProperty('--score-trail-angle', `${Math.atan2(-travelY, -travelX)}rad`);
    float.style.setProperty('--score-transfer-time', `${scoreTransferMs}ms`);
    float.addEventListener('animationend', () => float.remove(), { once: true });
    nodes['motion-labels'].append(float);
    return float;
  }

  function discard() {
    if (portrait.matches || handSettling() || handReorder.active() || saleDrag.active()) return;
    const count = selected.size;
    const from = motion.capture(nodes.hand);
    const focusedSlot = [...nodes.hand.children].indexOf(document.activeElement);
    const run = state;
    const traceLength = state.pendingTrace.length;
    const previousRepair = game.repairStatus(state)?.progress;
    if (!game.swap(state, selectedForPlay())) return;
    firstCompanionCue = '';
    interruptSettlement();
    motion.discard(nodes.hand, selected, nodes.deck);
    selected.clear();
    const assist = state.pendingTrace.slice(traceLength).find(step => step.kind === 'companionRedraw');
    notice = assist?.detail || (game.repairStatus(state)?.progress > previousRepair ? '检修进度 +1' : `换入 ${count} 张新牌。`);
    shownLast = false;
    sound.play('discard', count);
    save();
    redrawing = !reducedMotion.matches;
    if (redrawing) nodes.hand.setAttribute('aria-busy', 'true');
    const finished = render({ dealFrom: from, incomingDelay: 110, redraw: redrawing });
    if (!redrawing) return;
    if (finished) finished.then(unlock);
    else unlock();

    function unlock() {
      redrawing = false;
      nodes.hand.removeAttribute('aria-busy');
      updateHand();
      updateTable();
      updateActions();
      updateSaleAvailability();
      if (state === run && focusedSlot >= 0 && document.activeElement === document.body && !portrait.matches) {
        nodes.hand.children[focusedSlot]?.focus({ preventScroll: true });
      }
    }
  }

  function sort(mode) {
    if (state.phase !== 'play' || handSettling() || (sorting === mode && !state.handOrder.length)) return;
    handReorder.cancel();
    const from = motion.capture(nodes.hand);
    game.setHandOrder(state, []);
    sorting = mode;
    updateHand();
    updateTable();
    updateActions();
    motion.deal(from, nodes.hand, nodes.deck);
    save();
    sound.play('reorder');
  }

  function moveHandCard(source, position, staged = false) {
    if (handSettling()) return false;
    const hand = orderedHand();
    const fromIndex = hand.findIndex(card => card.id === source.dataset.card);
    if (fromIndex < 0 || position === fromIndex || position < 0 || position >= hand.length) return false;
    const [moved] = hand.splice(fromIndex, 1);
    hand.splice(position, 0, moved);
    if (!game.setHandOrder(state, hand.map(card => card.id))) return false;
    hideEffectTip();
    if (!staged) {
      motion.cancel();
      cardReorder.start(nodes.hand, source)?.move(position);
      source.focus({ preventScroll: true });
    }
    handKey = handFaceKey(hand);
    hand.forEach((card, index) => {
      const control = nodes.hand.children[index];
      control.style.setProperty('--slot', index);
      control.setAttribute('aria-label', `${cardName(card)}，快捷键 ${index + 1}`);
    });
    updateHand();
    updateTable();
    updateActions();
    nodes['hand-order-status'].textContent = `${cardName(moved)}移到第 ${position + 1} 位`;
    save();
    sound.play('reorder');
    return true;
  }

  function moveCrewCard(source, position, dragBox) {
    if (!saleAvailable() || nodes.modal.open || source.parentElement !== nodes.crew) return false;
    const id = source.dataset.sellId;
    if (!game.moveCompanion(state, id, position)) return false;
    hideEffectTip();
    if (dragBox) cardReorder.land(source, dragBox);
    else {
      cardReorder.start(nodes.crew, source)?.move(position);
      source.focus({ preventScroll: true });
    }
    crewKey = state.companions.join(',');
    [...nodes.crew.children].forEach((control, index) => { control.dataset.sellSlot = index; });
    if (state.phase === 'play') {
      updateHand();
      updateTable();
      updateActions();
    }
    nodes['hand-order-status'].textContent = `${game.COMPANIONS[id].name}移到第 ${position + 1} 位`;
    save();
    sound.play('reorder');
    return true;
  }

  function modalTitle(title, eyebrow = '') {
    nodes['modal-title'].textContent = title;
    nodes['modal-eyebrow'].textContent = eyebrow;
  }

  function paragraph(text) {
    return i18n.effect(element('p', 'modal-text effect-description'), text);
  }

  function handStatsTable(showDescriptions = false) {
    const sheet = element('table', showDescriptions ? 'type-table' : 'type-table hand-stats-table');
    const header = element('thead', '');
    const headerRow = element('tr', '');
    for (const label of ['牌型', '等级', '底分', '倍率', showDescriptions ? '条件' : '打出次数']) {
      const cell = element('th', '', label);
      cell.scope = 'col';
      headerRow.append(cell);
    }
    header.append(headerRow);
    const rows = element('tbody', '');
    for (const { hand, level, base, factor, timesPlayed } of game.handStats(state)) {
      const row = element('tr', '');
      row.dataset.handType = hand.id;
      const name = element('th', '', hand.name);
      name.scope = 'row';
      const levelCell = element('td', 'hand-stat-number');
      const levelChip = element('span', 'hand-stat-level', number.format(level));
      levelChip.toggleAttribute('data-leveled', level > 1);
      levelCell.append(levelChip);
      row.append(name, levelCell);
      for (const [tone, value] of [['base', number.format(base)], ['factor', `×${number.format(factor)}`]]) {
        const cell = element('td', 'hand-stat-number');
        cell.append(element('span', `hand-stat-${tone}`, value));
        row.append(cell);
      }
      row.append(showDescriptions ? element('td', '', hand.description)
        : element('td', 'hand-stat-number hand-stat-plays', number.format(timesPlayed)));
      rows.append(row);
    }
    sheet.append(header, rows);
    return sheet;
  }

  function handStatsView() {
    modalTitle('本局牌型');
    const sheet = handStatsTable();
    sheet.setAttribute('aria-labelledby', 'modal-title');
    nodes['modal-content'].append(sheet);
  }

  function helpView() {
    modalTitle('怎么打牌');
    const steps = element('ol', 'help-steps');
    for (const [title, detail] of [
      ['选手牌', '选 1 至 5 张牌。点「换牌」可替换选中的牌。'],
      ['看预估分', '左侧显示预计得分。拿不准时，点「帮我选」。'],
      ['出牌达标', '点「出牌」计分，在出牌次数用完前达到目标。'],
    ]) {
      const item = element('li', 'help-step');
      item.append(element('strong', '', title), element('p', '', detail));
      steps.append(item);
    }

    const topics = element('div', 'help-topics');
    for (const [title, notes, extra] of [
      ['计分与牌型', [
        '把牌型底分、牌点和额外底分相加，乘以整数倍率，再加结算分。J、Q、K 各值 10 点，A 值 11 点。',
        '只有组成牌型的牌计入牌点，并触发自身的灯印、牌纹和工艺。高牌只计最高的一张。',
        '倍率 +2 会把当前倍率加 2。倍率 ×2 会让当前倍率翻倍。',
        '横拖手牌或伙伴牌时，相邻卡牌会让位。手牌和伙伴各自从左到右结算。也可以聚焦卡牌，再按 Shift + 左或右方向键移动。',
      ], handStatsTable(true)],
      ['车程与夜市', [
        '夜行列车主线有八段车程。每段依次停靠小站台、大站台和终点站。完成主线后可继续无尽，本站规则可在站票上查看。',
        '跳过小站台或大站台可领取车票奖励，并放弃本站达标奖励和夜市。终点站须达标才能继续。',
        `夜行列车达标时，每剩一次出牌可多得 1 金币。每存 ${game.INTEREST_STEP} 金币赚取 1 金币利息，基础利息上限 ${game.MAX_INTEREST}。`,
        '牌包三选一，领一张扑克牌进牌组。机务票包三选一，领一张机务票进消耗栏，满格时可替换。',
      ]],
      ['消耗牌与套装', [
        '机务票改造牌组，星历提升牌型。局内先选手牌，再拖票到使用区。夜市从抽出的候选牌中选目标。',
        '凑齐套装伙伴可解锁联动。有些套装凑到三人后，还能在满足条件时将倍率翻倍。',
      ]],
    ]) {
      const section = element('details', 'help-topic');
      const content = element('div', 'help-topic-body');
      content.append(...notes.map(paragraph));
      if (extra) content.append(extra);
      section.append(element('summary', '', title), content);
      topics.append(section);
    }
    const terms = element('details', 'help-topic');
    const definitions = element('dl', 'help-topic-body card-glossary');
    for (const [label, definition] of cardTerms.glossary) {
      definitions.append(element('dt', '', label), element('dd', '', definition));
    }
    terms.append(element('summary', '', '卡牌术语'), definitions);
    topics.append(terms);
    nodes['modal-content'].append(steps, topics);
  }

  function deckView() {
    modalTitle('牌组', '查看剩余牌');
    const { total, ranks, suits } = game.deckComposition(state);
    const rankCounts = element('div', 'deck-rank-counts');
    rankCounts.setAttribute('role', 'group');
    rankCounts.setAttribute('aria-label', '点数分布');
    for (let rank = 14; rank >= 2; rank--) {
      const label = game.rankLabel(rank);
      const amount = ranks[rank] ?? 0;
      const cell = element('span', 'deck-rank-count');
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', `${label}：${number.format(amount)} 张`);
      cell.toggleAttribute('data-empty', amount === 0);
      cell.append(element('b', '', label), element('small', '', number.format(amount)));
      rankCounts.append(cell);
    }
    const remaining = new Set(state.draw.map(card => card.id));
    const grid = element('div', 'deck-view');
    for (const suit of suitOrder) {
      const family = element('section', 'deck-family');
      family.dataset.suit = suit;
      const style = game.SUITS[suit];
      const name = element('h3', 'deck-family-title', `${style.symbol} ${style.label}`);
      name.append(element('small', 'deck-suit-count', `${number.format(suits[suit] ?? 0)} 张`));
      family.append(name);
      const row = element('div', 'deck-row');
      for (const card of state.deck.filter(item => item.suit === suit).slice().reverse()) {
        const cell = cardFace(card, false, 0);
        cell.classList.replace('played', 'deck-cell');
        cell.classList.toggle('drawn', !remaining.has(card.id));
        cell.setAttribute('role', 'img');
        cell.setAttribute('aria-label', `${cardName(card)}，${remaining.has(card.id) ? '待抽' : '已抽'}`);
        cell.title = cell.getAttribute('aria-label');
        row.append(cell);
      }
      family.append(row);
      grid.append(family);
    }
    const info = paragraph(`牌组 ${number.format(total)} 张 · 待抽 ${number.format(state.draw.length)} 张`);
    info.classList.add('deck-composition-caption');
    nodes['modal-content'].append(info, rankCounts, grid);
    if (state.passes.length) nodes['modal-content'].append(marketPasses());
  }

  const marketCategories = [
    [
      ['companions', '伙伴', ['companion']],
      ['consumables', '消耗牌', ['fortune', 'planet'], null, '消耗品'],
    ],
    [
      ['playing-packs', '牌包', ['pack'], item => item.pool === 'playing', '普通包'],
      ['workshop-packs', '机务票包', ['pack'], item => item.pool === 'fortune', '机务包'],
      ['star-packs', '星历牌包', ['pack'], item => item.pool === 'planet', '星历包'],
      ['crew-packs', '乘务招募包', ['pack'], item => item.pool === 'companion', '招募包'],
      ['mixed-packs', '混合牌包', ['pack'], item => item.pool === 'mixed', '混合包'],
      ['passes', '通行证', ['pass']],
    ],
  ];

  function marketEntry(offer) {
    const catalogs = { companion: game.COMPANIONS, pack: game.PACKS, pass: game.PASSES };
    return catalogs[offer.kind]?.[offer.id] || game.fortuneCard(offer.id) || offer;
  }

  function setMarketVisible(visible) {
    if (!visible) hideMarketOfferTip();
    nodes['market-host'].hidden = !visible;
    table.hidden = visible;
    nodes['hand-zone'].hidden = visible;
    playArea.classList.toggle('is-market', visible);
  }

  function showMarket(focus = true) {
    purchaseDrag.cancel();
    clearPackFortuneSelection();
    hideEffectTip();
    hideMarketOfferTip();
    const entering = nodes['market-host'].hidden;
    const content = nodes['market-content'];
    const opening = content.querySelector('.market-pack[data-pack-opening]');
    if (opening) globalThis.BurrowPackMotion?.cancel(opening);
    content.replaceChildren();
    shopView(content);
    const title = nodes['market-title'];
    if (content.querySelector('#market-buy-guide')) title.setAttribute('aria-describedby', 'market-buy-guide');
    else title.removeAttribute('aria-describedby');
    setMarketVisible(true);
    updateScene();
    if (entering) nodes['market-host'].scrollTop = marketScroll = 0;
    updateSaleAvailability();
    nodes['market-mode'].hidden = !state.endless;
    if (focus) (content.querySelector('#market-pack-title') || title).focus({ preventScroll: true });
  }

  function marketRow(css, categories, offers) {
    const row = element('div', css);
    const columns = [];
    for (const [id, name, kinds, filter, compactName] of categories) {
      const matching = offers.filter(offer => kinds.includes(offer.kind) && (!filter || filter(marketEntry(offer))));
      if (!matching.length) continue;
      const group = element('section', 'market-category');
      group.dataset.marketCategory = id;
      group.style.setProperty('--market-category-size', matching.length);
      const title = element('h3', 'market-category-title');
      if (compactName) {
        title.setAttribute('aria-label', name);
        title.append(element('span', 'market-category-full', name), element('span', 'market-category-compact', compactName));
      } else title.textContent = name;
      title.id = `market-category-${id}`;
      group.setAttribute('aria-labelledby', title.id);
      const cards = element('div', 'market-category-cards');
      cards.append(...matching.map(shopCard));
      group.append(title, cards);
      row.append(group);
      columns.push(`minmax(0, ${matching.length}fr)`);
    }
    row.style.setProperty('--market-columns', columns.join(' '));
    return row;
  }

  function shopView(content) {
    if (state.pack) {
      content.append(packShelf());
      return;
    }
    const actions = element('div', 'modal-actions shop-actions');
    const terminal = game.upcomingTerminal(state);
    if (terminal?.terminalConstraint) {
      const warning = element('p', 'market-terminal-warning', `终点站预告 · ${terminal.name} · ${terminal.ruleLabel}`);
      content.append(warning);
    }
    const offers = state.offers.filter(offer => !offer.sold);
    const repair = game.repairStatus(state);
    if (repair?.progress) {
      const control = button('utility repair-control market-repair-progress', '', () => openRepair(control));
      control.setAttribute('aria-controls', 'effect-tip');
      control.setAttribute('aria-expanded', 'false');
      updateRepairControl(control, repair);
      actions.append(control);
    }
    const lesson = coachingHint();
    if (lesson) {
      const guide = element('p', 'market-buy-guide', lesson.text);
      guide.id = 'market-buy-guide';
      guide.dataset.coaching = lesson.kind;
      content.append(guide);
    }
    const cost = game.rerollCost(state);
    const label = cost === null ? '刷新' : cost === 0 ? '免费刷新' : `刷新 ${cost} 金`;
    const reroll = button('button-secondary', '', () => {
      purchaseDrag.cancel();
      if (!game.rerollShop(state)) return;
      firstCompanionCue = '';
      sound.play('reroll');
      save();
      render();
      showMarket(false);
      (content.querySelector('#market-reroll:not(:disabled)') || content.querySelector('.shop-actions .button-primary'))?.focus({ preventScroll: true });
    });
    reroll.id = 'market-reroll';
    reroll.setAttribute('aria-label', label);
    reroll.append(element('span', 'market-reroll-label', cost === 0 ? '免费刷新' : '刷新'));
    if (cost > 0) {
      const fee = element('span', 'market-reroll-cost', number.format(cost));
      fee.setAttribute('aria-hidden', 'true');
      reroll.append(fee);
    }
    reroll.disabled = cost === null || state.coins < cost;
    if (cost === null) reroll.title = '当前无法刷新';
    else if (reroll.disabled) reroll.title = '金币不足';
    else if (cost > 0) {
      const discount = game.economyStatus(state).packDiscount ? '开箱验票员已抵扣本次刷新费用'
        : !state.shopRerolls && state.companions.some(id => game.COMPANIONS[id].special === 'firstRerollDiscount') ? '清账员已抵扣本次刷新费用' : null;
      const spending = marketSpendingHint(cost);
      const details = [discount, spending].filter(Boolean).join('\n');
      if (details) {
        reroll.title = details;
        reroll.setAttribute('aria-description', details);
      }
    }
    actions.append(reroll);
    actions.append(button('button-primary', '选下一站', () => {
      if (!game.leaveShop(state)) return;
      firstCompanionCue = '';
      activeLesson = null;
      sound.play('click');
      save();
      setScoreFire();
      render();
      showModal('route');
    }));
    const shelf = element('div', 'market-shelf');
    const stock = marketRow('market-stock', marketCategories[0], offers);
    const extras = marketRow('market-extras', marketCategories[1], offers);
    shelf.classList.toggle('has-two-pack-kinds', extras.querySelectorAll('[data-market-category$="-packs"]').length > 1);
    for (const row of [stock, extras]) if (row.childElementCount) shelf.append(row);
    if (!shelf.childElementCount) shelf.append(paragraph('货架已空'));
    if (lesson?.kind === 'recruit') {
      [...shelf.querySelectorAll('[data-buy-id]')].find(card => card.dataset.buyId === lesson.id)?.setAttribute('data-coach-target', '');
    }
    content.append(shelf, actions);
  }

  const packKinds = { playing: '牌包', fortune: '机务票包', planet: '星历牌包', companion: '乘务招募包', mixed: '混合牌包' };
  const deckPackGuide = '拖动候选牌，加入或替换。';
  const playingPackRoles = { fit: '适合构筑', enhanced: '自带附魔', wild: '随机牌' };
  let playingPackReplacement = null;
  let packFortuneSelection = null;
  const crewPackGuide = '拖一位伙伴到领取区，加入阵容。';
  const consumablePackPools = new Set(['fortune', 'planet', 'mixed']);

  function consumablePackGuide(pool) {
    if (pool === 'planet') return '拖动星历，立即升级牌型。';
    return pool === 'fortune' ? '拖动机务票，当场使用。' : '拖动机务票或星历，当场使用。';
  }

  function setPackFortuneSelection(selection) {
    packFortuneSelection?.source.removeAttribute('data-tarot-pending');
    packFortuneSelection = selection;
    const guide = nodes['market-content'].querySelector('.market-pack[data-pack-family="workshop"] #market-pack-guide');
    if (!guide) return;
    selection?.source.setAttribute('data-tarot-pending', '');
    guide.textContent = selection ? fortuneTargetInstruction(selection.id, selection.cardId)
      : consumablePackGuide(guide.closest('.market-pack').dataset.packPool);
  }

  function clearPackFortuneSelection() {
    if (packFortuneSelection) setPackFortuneSelection(null);
  }

  function directConsumable(offer) {
    return offer.kind === 'fortune' || offer.kind === 'planet';
  }

  function purchasePouchSlots(offer) {
    if (!directConsumable(offer) || state.fortunes.length !== game.fortuneCapacity(state)) return [];
    return state.fortunes.flatMap((_, replaceSlot) => game.canBuy(state, offer.id, { replaceSlot }) ? [replaceSlot] : []);
  }

  function marketBlockReason(offer, price = game.offerPrice(state, offer.id), pouchSlots = purchasePouchSlots(offer)) {
    const limit = purchaseLimit(offer);
    if (limit) return limit;
    if (state.coins < price) return '金币不足';
    if (game.canBuy(state, offer.id) || pouchSlots.length) return '';
    if (offer.kind === 'planet') return '对应牌型已满级';
    if (offer.kind === 'pack') return '牌包可选牌不足';
    if (directConsumable(offer) && state.fortunes.length === game.fortuneCapacity(state)) return '卡袋已满';
    return '当前无法购买';
  }

  let marketOfferTip;
  let marketOfferSource;

  function hideMarketOfferTip() {
    if (!marketOfferSource) return;
    marketOfferSource.removeAttribute('aria-describedby');
    marketOfferSource.setAttribute('aria-pressed', 'false');
    delete marketOfferSource.dataset.marketInspected;
    marketOfferSource = null;
    marketOfferTip.hidden = true;
    delete marketOfferTip.dataset.pinned;
    delete marketOfferTip.dataset.scrollable;
    delete marketOfferTip.dataset.offerId;
  }

  function positionMarketOfferTip() {
    if (!marketOfferSource) return;
    const host = nodes['market-host'];
    const shelf = marketOfferSource.closest('.market-shelf');
    const anchor = marketOfferSource.getBoundingClientRect();
    const viewport = host.getBoundingClientRect();
    if (!shelf || !marketOfferSource.isConnected || host.hidden || nodes.modal.open || portrait.matches ||
        !anchor.width || anchor.bottom <= viewport.top || anchor.top >= viewport.bottom) {
      hideMarketOfferTip();
      return;
    }
    const bottom = Math.max(viewport.top, shelf.getBoundingClientRect().top) - 8;
    const headerBottom = gameSurfaces[0].getBoundingClientRect().bottom + 5;
    const available = bottom - (bottom - headerBottom >= 80 ? headerBottom : 8);
    if (available <= 0) return hideMarketOfferTip();
    const frame = document.body.getBoundingClientRect();
    const leftEdge = Math.max(frame.left + 8, viewport.left + 6);
    const rightEdge = Math.min(frame.right - 8, viewport.right - 6);
    const center = anchor.left + anchor.width / 2;
    marketOfferTip.style.setProperty('--market-offer-height', `${available}px`);
    marketOfferTip.style.setProperty('--market-offer-width', `${rightEdge - leftEdge}px`);
    const box = marketOfferTip.getBoundingClientRect();
    const offset = box.left - (Number.parseFloat(marketOfferTip.style.left) || 0);
    const left = Math.max(leftEdge, Math.min(center - box.width / 2, rightEdge - box.width));
    marketOfferTip.style.left = `${left - offset}px`;
    marketOfferTip.style.bottom = `${window.innerHeight - bottom}px`;
    marketOfferTip.style.setProperty('--market-offer-pointer', `${Math.max(9, Math.min(center - left, box.width - 9))}px`);
    const body = marketOfferTip.firstElementChild;
    const scrollable = marketOfferTip.hasAttribute('data-pinned') && body.scrollHeight > body.clientHeight + 1;
    marketOfferTip.toggleAttribute('data-scrollable', scrollable);
    if (scrollable) body.tabIndex = 0;
    else body.removeAttribute('tabindex');
  }

  function marketTipNode() {
    if (marketOfferTip) return marketOfferTip;
    const tip = element('aside', 'market-offer-tip');
    tip.id = 'market-offer-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    document.body.append(tip);
    function closeOutside(event) {
      if (marketOfferSource && !marketOfferSource.contains(event.target) && !tip.contains(event.target)) hideMarketOfferTip();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('pointermove', () => { if (marketOfferSource && effectTarget) hideMarketOfferTip(); });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !marketOfferSource) return;
      hideMarketOfferTip();
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true });
    nodes['market-host'].addEventListener('scroll', positionMarketOfferTip, { passive: true });
    window.addEventListener('resize', positionMarketOfferTip);
    document.addEventListener('burrowlanguagechange', positionMarketOfferTip);
    marketOfferTip = tip;
    return tip;
  }

  function marketSpendingHint(additionalSpend) {
    if (additionalSpend <= 0) return null;
    const progress = game.marketSpendingProgress(state, additionalSpend);
    if (!progress) return null;
    return progress.afterRemaining ? `再花 ${number.format(progress.afterRemaining)} 金 · 永久倍率 +1` : '本次花费 · 永久倍率 +1';
  }

  function marketOfferEconomy(offer, price, spending) {
    const estimate = element('dl', 'market-offer-economy');
    const balance = state.coins - price;
    const interest = game.projectedInterest(state, balance, offer.id);
    for (const [key, label, value] of [['wallet', '购买后余额', balance], ['interest', '预计利息', interest]]) {
      if (value === null) continue;
      const stat = element('div');
      stat.dataset.marketStat = key;
      stat.append(element('dt', '', label), element('dd', '', number.format(value)));
      estimate.append(stat);
    }
    if (spending) {
      const progress = element('div', 'market-spending-progress');
      progress.append(element('dt', 'sr-only', '采购领班'), i18n.effect(element('dd', ''), spending));
      estimate.append(progress);
    }
    return estimate;
  }

  function bindMarketOfferTip(control, offer, item) {
    function show(pin = false) {
      if (nodes.modal.open || purchaseDrag.active() || saleDrag.active() ||
          (!pin && marketOfferTip?.hasAttribute('data-pinned'))) return;
      hideEffectTip();
      hideMarketOfferTip();
      const tip = marketTipNode();
      const body = element('div', 'market-offer-body');
      const companion = offer.kind === 'companion';
      const consumable = directConsumable(offer);
      tip.toggleAttribute('data-card-tip', companion || consumable);
      tip.toggleAttribute('data-companion-tip', companion);
      tip.toggleAttribute('data-consumable-tip', consumable);
      const title = element('strong', 'market-offer-name', consumable ? oracleTipTitle(item) : offer.name);
      const role = companion && cardTerms.crewRoleBadge(item);
      const header = role ? element('div', 'crew-tip-heading') : title;
      if (role) header.append(title, role);
      body.append(header, i18n.effect(element('p', 'market-offer-effect'), offer.description));
      const price = game.offerPrice(state, offer.id);
      const blocked = marketBlockReason(offer, price);
      const upgrade = offer.id === 'rabbit-side-wax' && state.companions.includes('rabbit-seal-reader');
      const companionNote = upgrade && (!blocked || blocked === '同行已满') ? sealUpgradeHint : blocked;
      const note = companion ? companionNote || (offer.recruitedStock && '调令补货，刷新时保留。') : control.dataset.effectNote;
      if (note) body.append(element('p', 'market-offer-note', note));
      if (!blocked) {
        const spending = marketSpendingHint(price);
        if (spending || (!companion && !consumable)) body.append(marketOfferEconomy(offer, price, spending));
      }
      tip.replaceChildren(body);
      marketOfferSource = control;
      tip.dataset.offerId = offer.id;
      tip.toggleAttribute('data-pinned', pin);
      control.setAttribute('aria-describedby', tip.id);
      control.setAttribute('aria-pressed', String(pin));
      control.toggleAttribute('data-market-inspected', pin);
      tip.hidden = false;
      positionMarketOfferTip();
    }
    const leave = () => {
      if (marketOfferSource === control && !marketOfferTip.hasAttribute('data-pinned')) hideMarketOfferTip();
    };
    control.setAttribute('aria-pressed', 'false');
    control.addEventListener('pointermove', event => { if (event.pointerType !== 'touch' && marketOfferSource !== control) show(); });
    control.addEventListener('pointerleave', leave);
    control.addEventListener('focus', () => {
      if (!control.matches(':focus-visible') || marketOfferSource === control) return;
      hideMarketOfferTip();
      show();
    });
    control.addEventListener('blur', leave);
    control.addEventListener('click', event => {
      if (control.hasAttribute('data-market-inspected')) hideMarketOfferTip();
      else {
        show(true);
        if (event.detail === 0 && marketOfferSource === control) {
          marketOfferTip.querySelector('[tabindex]')?.focus({ preventScroll: true });
        }
      }
    });
  }

  function shopCard(offer) {
    const face = button('market-card', '');
    const amount = game.offerPrice(state, offer.id);
    const freePack = offer.kind === 'pack' && amount === 0;
    const price = freePack ? '免费开包' : `${amount} 金`;
    const pouchSlots = purchasePouchSlots(offer);
    const blocked = marketBlockReason(offer, amount, pouchSlots);
    face.dataset.buyId = offer.id;
    face.toggleAttribute('data-market-reward', freePack || offer.recruitedStock);
    face.toggleAttribute('data-unaffordable', Boolean(blocked));
    face.toggleAttribute('data-can-preview-replacement', blocked === '同行已满' && offer.kind === 'companion' &&
      Boolean(state.settlements.at(-1)?.comparison) && state.companions.some(id => state.coins + game.saleRefund(state, 'companion', id) >= amount));
    if (blocked) face.dataset.effectNote = blocked;
    else if (pouchSlots.length) face.dataset.effectNote = '卡袋已满，拖到卡袋格替换。';
    else if (freePack) face.dataset.effectNote = '跳站奖励，本包免费。';
    else if (offer.kind === 'companion' && amount < offer.price) face.dataset.effectNote = `招募券抵扣 ${offer.price - amount} 金币。`;
    const item = marketEntry(offer);
    face.setAttribute('aria-label', [offer.name, item.rare && '加急工单', price].filter(Boolean).join('，'));
    if (pouchSlots.length) face.setAttribute('aria-description', face.dataset.effectNote);
    const recommendation = game.companionRecommendation(state, offer);
    if (recommendation) {
      face.dataset.recommendation = recommendation;
      face.setAttribute('aria-description', companionRecommendationText[recommendation]);
    }
    const priceBadge = element('span', 'market-price', freePack ? '免费' : number.format(amount));
    priceBadge.setAttribute('aria-hidden', 'true');
    face.append(propCards.front(offer.kind, item, { className: 'market-prop-face' }), priceBadge);
    markRushOrder(face, item);
    bindMarketOfferTip(face, offer, item);
    return face;
  }

  function quotePurchase(source) {
    if (portrait.matches || nodes.modal.open || nodes['market-host'].hidden || state.phase !== 'shop' || saleDrag.active()) return null;
    if (state.pack) {
      const id = source.dataset.packChoice;
      if (source.closest('[data-pack-opening]') || !state.pack.choices.includes(id)) return null;
      return { id, pack: state.pack, run: state, source };
    }
    const offer = state.offers.find(entry => entry.id === source.dataset.buyId);
    if (!offer || offer.sold) return null;
    const price = game.offerPrice(state, offer.id);
    const pouchSlots = purchasePouchSlots(offer);
    const blocked = marketBlockReason(offer, price, pouchSlots);
    const replacement = blocked === '同行已满' && source.hasAttribute('data-can-preview-replacement');
    if (blocked && !replacement) return null;
    return { id: offer.id, name: offer.name, price, priceText: offer.kind === 'pack' && price === 0 ? '免费开包' : `${price} 金`,
      offer, run: state, source, replacement, pouchSlots };
  }

  function showReplacementPreview(action, initial) {
    const crew = [...nodes.crew.querySelectorAll('.crew-card[data-sell-id]')];
    const suggestion = crew.find(card => card.dataset.sellId === initial.sold);
    if (!suggestion) return null;
    const panel = element('aside', 'market-swap-preview');
    panel.setAttribute('role', 'status');
    document.body.append(panel);
    const cache = new Map([[initial.sold, initial]]);
    let current;

    function show(card) {
      if (!card || current === card) return;
      current?.removeAttribute('data-replacement-preview');
      current = card;
      const { sellId } = card.dataset;
      if (!cache.has(sellId)) cache.set(sellId, game.previewCompanionReplacement(state, action.id, sellId));
      const forecast = cache.get(sellId);
      card.setAttribute('data-replacement-preview', '');
      panel.dataset.replacementId = sellId;
      panel.replaceChildren(element('strong', 'market-swap-title', `试换 ${game.COMPANIONS[sellId].name}`));
      if (forecast) {
        const showScore = (label, entry, kind) => {
          const row = element('div', 'market-swap-row');
          row.dataset.forecast = kind;
          row.dataset.change = entry.after > entry.before ? 'gain' : entry.after < entry.before ? 'loss' : 'same';
          row.append(element('span', '', label), ' ', element('b', '', `${number.format(entry.before)} → ${number.format(entry.after)}`));
          panel.append(row);
        };
        showScore(`上一手 ${forecast.handName}`, forecast, 'last');
        if (forecast.pivot) showScore(`目标 ${forecast.pivot.handName}`, forecast.pivot, 'pivot');
        if (forecast.growthLost) panel.append(element('small', '', `损失 ${forecast.growthLost} 次成长`));
      } else {
        panel.append(element('small', '', '金币不足'));
      }
      dropTargets.place([panel], card);
    }

    show(suggestion);
    return {
      targetAt(x, y) {
        if (state === action.run) show(crew.find(card => dropTargets.hit(card, x, y, 0)) || suggestion);
        return null;
      },
      close() {
        current?.removeAttribute('data-replacement-preview');
        panel.remove();
      },
    };
  }

  function showPouchReplacement(action, allowed, title) {
    const slots = nodes['fortune-slots'];
    const replaceable = [...slots.querySelectorAll('.fortune-slot[data-oracle]')].filter(slot => allowed.includes(Number(slot.dataset.slot)));
    if (!replaceable.length) return null;
    const choices = replaceable.map(slot => {
      const item = game.fortuneCard(slot.dataset.oracle);
      const label = element('span', 'deck-drop-card', item.name);
      label.dataset.targetCard = item.id;
      label.dataset.replacementSlot = slot.dataset.slot;
      label.dataset.dropEligible = '';
      return label;
    });
    const picker = cardDropPicker(title, [choices], action.source, 'replacement');
    slots.dataset.pouchDropActive = '';
    for (const slot of replaceable) slot.dataset.replaceEligible = '';
    return {
      targetAt(x, y) {
        if (state !== action.run) return null;
        return dropTargets.hit(nodes['deck-drop'], x, y, 0) ? picker.targetAt(x, y) : dropTargets.cardAt(slots, replaceable, x, y);
      },
      close() {
        picker.close();
        delete slots.dataset.pouchDropActive;
        for (const slot of replaceable) delete slot.dataset.replaceEligible;
      },
    };
  }

  function pouchReplacementSlot(target) {
    if (!target) return null;
    const local = target.dataset.replacementSlot !== undefined;
    if (!local && target.parentElement !== nodes['fortune-slots']) return null;
    const slot = Number(local ? target.dataset.replacementSlot : target.dataset.slot);
    const before = local ? target.dataset.targetCard : target.dataset.oracle;
    return before && before === state.fortunes[slot] ? slot : null;
  }

  function playingPackReplacementId() {
    return playingPackReplacement && playingPackReplacement.pack === state.pack ? playingPackReplacement.id : null;
  }

  function playPackReplacementTargets(action) {
    const shelf = action.source.closest('.market-pack');
    const picker = shelf.querySelector('.playing-pack-targets');
    const targets = [...picker.querySelectorAll('[data-drop-eligible]')];
    const preview = shelf.querySelector('.playing-pack-change');
    let cardId;
    return {
      targetAt(x, y) {
        const target = dropTargets.cardAt(picker, targets, x, y);
        const next = target?.dataset.targetCard;
        if (cardId !== next) {
          cardId = next;
          preview.textContent = next ? deckChangeSummary(game.previewPackDeckChange(state, action.id, next)) || '牌组张数、点数和花色不变。' : '拖到要换下的牌上';
        }
        return target;
      },
      close() { preview.textContent = '拖到要换下的牌上'; },
    };
  }

  function showPlayingPackDrop(action) {
    if (playingPackReplacementId()) return playPackReplacementTargets(action);
    const panel = element('div', 'playing-pack-drop');
    const targets = [];
    if (game.canAddPlayingPack(state, action.id)) {
      const add = element('div', 'playing-pack-drop-option');
      add.dataset.playingPackDrop = 'add';
      add.append(element('strong', '', '加入牌组'));
      const detail = deckChangeSummary(game.previewPackDeckChange(state, action.id));
      if (detail) add.append(element('small', '', detail));
      targets.push(add);
    }
    if (state.deck.some(card => game.canReplacePlayingPack(state, action.id, card.id))) {
      const replace = element('div', 'playing-pack-drop-option');
      replace.dataset.playingPackDrop = 'replace';
      replace.append(element('strong', '', '替换一张'), element('small', '', `加付 ${game.PLAYING_REPLACEMENT_COST} 金币`));
      targets.push(replace);
    }
    if (!targets.length) return null;
    panel.setAttribute('role', 'status');
    panel.append(...targets);
    document.body.append(panel);
    dropTargets.place([panel], action.source);
    return {
      targetAt(x, y) { return targets.find(zone => dropTargets.hit(zone, x, y, 0)); },
      close() { panel.remove(); },
    };
  }

  function beginPlayingPackReplacement(pack, id) {
    if (!state.deck.some(card => game.canReplacePlayingPack(state, id, card.id))) return false;
    playingPackReplacement = { pack, id };
    showMarket();
    return true;
  }

  function cancelPlayingPackReplacement() {
    playingPackReplacement = null;
    showMarket();
  }

  function showFortunePackDrop(action) {
    const { id, source } = action;
    if (packFortuneSelection && packFortuneSelection.source !== source) clearPackFortuneSelection();
    if (!game.fortuneTargetCount(id)) {
      const available = game.canUsePackFortune(state, id);
      const title = available ? '拖到这里使用' : '当前无法使用';
      return useZone(title, source, { available });
    }
    const cards = game.packFortuneTargetCards(state);
    const sample = packFortuneSelection?.cardId;
    const targets = new Set(cards.filter(card => game.canSelectPackFortuneTarget(state, id, card.id,
      sample ? [sample] : [])).map(card => card.id));
    const title = targets.size ? `随机 ${cards.length} 张 · ${fortuneTargetInstruction(id, sample)}` : '这组牌没有可用目标';
    return openFortuneTargets(title, { cards, targets, sample }, source, id, game.previewPackFortuneDeckChange);
  }

  function commitPackFortune(id, source, target, dropPoint) {
    const count = game.fortuneTargetCount(id);
    if (!count && target !== nodes['use-zone']) return false;
    const targetId = target.dataset.targetCard;
    const sample = packFortuneSelection?.cardId;
    if (count === 2 && !sample) {
      if (!game.canSelectPackFortuneTarget(state, id, targetId)) return false;
      setPackFortuneSelection({ id, source, cardId: targetId });
      return true;
    }
    const selection = count === 2 ? [sample, targetId] : targetId;
    if (!game.takePack(state, id, selection)) return false;
    finishFortuneUse(id, game.fortuneCard(id).name, targetId, undefined, dropPoint, sample);
    nodes['purchase-status'].textContent = notice;
    return true;
  }

  function showMarketDrop(action) {
    hideEffectTip();
    hideMarketOfferTip();
    if (action.replacement) {
      const forecast = game.previewCompanionReplacement(state, action.id);
      return forecast ? showReplacementPreview(action, forecast) : null;
    }
    if (action.pack) {
      const pool = game.PACKS[action.pack.id].pool;
      if (pool === 'playing') return showPlayingPackDrop(action);
      if (consumablePackPools.has(pool)) return showFortunePackDrop(action);
      return useZone('拖到这里领取', action.source);
    }
    if (action.pouchSlots.length) return showPouchReplacement(action, action.pouchSlots, `替换卡袋格 · ${action.priceText}`);
    nodes['purchase-price'].textContent = action.priceText;
    return zoneDrop(nodes['purchase-zone'], action.source, () => state === action.run && game.canBuy(state, action.id));
  }

  function commitPurchase({ id, name, price, offer, pack, run, source, pouchSlots }, target, dropPoint) {
    if (portrait.matches || state !== run || !source.isConnected) return false;
    if (pack) {
      if (state.pack !== pack) return false;
      const pool = game.PACKS[pack.id].pool;
      if (pool === 'playing') {
        if (target.dataset.playingPackDrop === 'add') return finishPack(id);
        if (target.dataset.playingPackDrop === 'replace') return beginPlayingPackReplacement(pack, id);
        const cardId = target.dataset.targetCard;
        return playingPackReplacementId() === id && Boolean(cardId) && finishPack(id, cardId);
      }
      if (consumablePackPools.has(pool)) return commitPackFortune(id, source, target, dropPoint);
      return target === nodes['use-zone'] && finishPack(id);
    }
    if (!state.offers.includes(offer) || price !== game.offerPrice(state, id)) return false;
    const slot = pouchSlots.length ? pouchReplacementSlot(target) : null;
    if (pouchSlots.length ? !pouchSlots.includes(slot) : target !== nodes['purchase-zone']) return false;
    const options = slot === null ? undefined : { replaceSlot: slot };
    if (!game.canBuy(state, id, options) || !game.buy(state, id, options)) return false;
    firstCompanionCue = '';
    if (offer.kind === 'companion') {
      markLesson('recruit');
      if (activeLesson?.kind === 'recruit') activeLesson = null;
    }
    if (offer.kind !== 'pack') sound.play('buy');
    save();
    render();
    showMarket();
    if (offer.kind === 'pack') {
      const shelf = nodes['market-content'].querySelector('.market-pack');
      const packMotion = globalThis.BurrowPackMotion;
      if (shelf && packMotion && !reducedMotion.matches) {
        const item = marketEntry(offer);
        const kind = consumablePackPools.has(item.pool) ? 'workshop' : 'playing';
        const asset = art.forEntry('pack', item);
        packMotion.reveal(shelf, {
          kind,
          caseArt: asset && `assets/${asset}.webp`,
          onLatch: () => sound.play('pack'),
          onCard: index => sound.play('land', index),
        });
      } else sound.play('pack');
    }
    nodes['purchase-status'].textContent = `已购买${name}，花费 ${price} 金币`;
    return true;
  }

  function marketPasses() {
    const shelf = element('div', 'shop-held market-passes');
    shelf.append(element('h3', '', '通行证'));
    for (const id of state.passes) {
      const pass = game.PASSES[id];
      const tile = button('utility market-pass-chip', '');
      tile.dataset.pass = id;
      setEffectTip(tile, pass.name, pass.description, { canPin: true, kind: 'pass' });
      tile.append(propCards.front('pass', pass, { className: 'market-pass-card' }), element('span', '', pass.name));
      shelf.append(tile);
    }
    return shelf;
  }

  function purchaseLimit({ id, kind }) {
    const challenge = game.CHALLENGES[state.challengeId];
    const pool = kind === 'pack' ? game.PACKS[id]?.pool : null;
    if (kind === 'companion' || pool === 'companion') {
      if (challenge?.banCompanions) return '挑战禁用';
      if (state.companions.length >= game.MAX_COMPANIONS) return '同行已满';
    }
    if (pool === 'playing' && state.deck.length >= game.MAX_DECK_SIZE) {
      if (!state.deck.some(card => !card.seal && !card.mark && !card.finish)) return '没有可替换的未附魔牌';
      if (state.coins < game.offerPrice(state, id) + game.PLAYING_REPLACEMENT_COST) return '金币不足以替换';
    }
    return '';
  }

  function enterRouteStage(stage) {
    if (!game.chooseRoute(state, stage.id)) return;
    interruptSettlement();
    selected.clear();
    shownLast = false;
    notice = '';
    save();
    closeModal();
    render({ dealFrom: new Map() });
    nodes.hand.firstElementChild?.focus({ preventScroll: true });
  }

  function skipRouteStage(stage) {
    if (!game.skipBlind(state, stage.id)) return;
    selected.clear();
    shownLast = false;
    notice = '';
    sound.play('click');
    save();
    render();
    showModal('route', stage.skipReward);
  }

  function closeBlindRule() {
    const note = byId('blind-select-rule-note');
    if (!note || note.hidden) return null;
    note.hidden = true;
    const current = nodes['modal-content'].querySelector('.blind-select-rule[aria-expanded=true]');
    current?.setAttribute('aria-expanded', 'false');
    return current;
  }

  function skipRewardTiming(reward) {
    if (reward.timing) return reward.timing;
    if (reward.kind === 'base') return 'first-hand';
    return ['hand', 'redraw'].includes(reward.kind) ? 'station' : 'immediate';
  }

  function rewardCaption(reward, css, text = reward.short) {
    const label = element('span', css, text);
    label.dataset.reward = reward.kind;
    label.dataset.rewardTiming = skipRewardTiming(reward);
    label.title = `${reward.name}\n${reward.detail}`;
    return label;
  }

  function terminalImpact(stage) {
    if (stage.status === 'cleared' || !stage.terminalKind) return '';
    if (stage.terminalKind === 'enchantment') {
      if (state.deck.some(card => card.seal || card.mark || card.finish)) return '';
      return state.fortunes.some(id => enchantments.has(game.fortuneCard(id)?.effect.type))
        ? '牌组还没有附魔牌，进站后可用机务票附魔。'
        : '牌组还没有附魔牌，这一站先靠牌型得分。';
    }
    const crew = state.companions.map(id => game.COMPANIONS[id]);
    if (stage.terminalKind === 'transfer' && crew.some(card => card.trigger === 'pairOrThree')) {
      return '你有对子和三条通用的伙伴，两种牌型都能拿本站加成。';
    }
    if (stage.terminalKind === 'load') {
      if (crew.some(card => card.trigger === 'pairOrThree')) return '你的对子伙伴也能打三条，可用三条拿加成。';
      if (crew.length && crew.every(card => card.family === 'high' || card.family === 'pair')) {
        return '你现在的伙伴偏高牌或对子，可试试三条或两对。';
      }
    }
    const specialists = crew.filter(card => card.family !== 'utility');
    const family = specialists[0]?.family;
    if (stage.terminalKind === 'switch' && specialists.length >= 2 && ['high', 'pair', 'twoPair', 'fullHouse'].includes(family) &&
        specialists.every(card => card.family === family && card.trigger !== 'pairOrThree')) {
      return '你的伙伴集中在一种牌型，可以穿插打一手别的牌型。';
    }
    return '';
  }

  function blindTerminalRule(stage, note) {
    if (stage.blindType !== 'boss' || !stage.ruleLabel) return null;
    const control = button('blind-select-rule', '规则', () => {
      if (closeBlindRule() === control) return;
      note.replaceChildren(element('strong', '', stage.name), paragraph(stage.ruleLabel));
      const impact = terminalImpact(stage);
      if (impact) {
        const hint = paragraph(impact);
        hint.classList.add('blind-select-impact');
        note.append(hint);
      }
      note.hidden = false;
      control.setAttribute('aria-expanded', 'true');
      note.scrollIntoView({ block: 'nearest' });
    });
    control.dataset.routeRule = stage.id;
    control.setAttribute('aria-label', `查看${stage.name}规则`);
    control.setAttribute('aria-controls', note.id);
    control.setAttribute('aria-expanded', 'false');
    return control;
  }

  function blindStopTarget(stage) {
    const target = element('div', 'blind-select-target');
    target.title = `目标 ${number.format(stage.target)} 分`;
    target.append(element('span', '', '目标分'), element('strong', '', shortScore(stage.target)));
    return target;
  }

  function blindStopCard(stage, note) {
    const open = stage.status === 'open';
    const status = { upcoming: '待进站', cleared: '已达标', skipped: '已跳过' };
    const card = element('article', 'blind-select-card');
    card.dataset.blindType = stage.blindType;
    card.dataset.status = stage.status;
    const body = element('div', 'blind-select-content');
    const label = element('div', 'blind-select-label');
    label.append(element('span', 'blind-select-kind', stationNames[stage.blindType]));
    const title = element('h3', '', stage.name);
    title.title = stage.name;
    body.append(label, title);
    const rule = blindTerminalRule(stage, note);

    const scene = `scene-${stage.scene || stage.id}`;
    const stats = element('div', 'blind-select-stats');
    const payout = element('div', 'blind-select-payout');
    payout.append(element('span', '', '达标奖励'), element('strong', '', `+${number.format(stage.reward)} 金`));
    stats.append(blindStopTarget(stage), payout);
    body.append(stats);
    const actions = element('div', 'blind-select-actions');
    if (open) {
      const enter = button('blind-select-enter', '进站', () => enterRouteStage(stage));
      enter.setAttribute('aria-label', `进入${stage.name}，目标 ${number.format(stage.target)} 分`);
      actions.append(enter);
    } else {
      actions.append(element('span', 'blind-select-state', status[stage.status]));
    }

    if (stage.canSkip) {
      const skip = button('blind-select-skip', '跳过', () => skipRouteStage(stage));
      const { name, detail } = stage.skipReward;
      const offer = element('div', 'blind-select-offer');
      const perk = rewardCaption(stage.skipReward, 'blind-select-perk');
      const cost = element('p', 'blind-select-skip-cost', '放弃奖励与夜市');
      perk.id = `blind-reward-${stage.id}`;
      cost.id = `blind-cost-${stage.id}`;
      offer.append(perk, cost);
      body.append(offer);
      skip.title = `${name}\n${detail}\n跳过本站将放弃达标奖励和夜市。`;
      skip.setAttribute('aria-label', `跳过${stationNames[stage.blindType]}`);
      skip.setAttribute('aria-describedby', `${perk.id} ${cost.id}`);
      actions.append(skip);
    }
    if (rule) {
      body.append(paragraph(stage.ruleLabel));
      actions.append(rule);
    }
    card.append(image(art.has(scene) ? scene : stage.art, 'blind-select-art', '', '◆'), body, actions);
    return card;
  }

  function blindRouteView(receipt) {
    const stages = game.routeSchedule(state);
    const chapter = stages[0].chapter;
    modalTitle('选择下一站', state.endless ? `无尽 · 第 ${chapter} 段车程` : `第 ${chapter} 段车程`);
    const grid = element('div', 'blind-select-grid');
    const note = element('section', 'blind-select-rule-note');
    note.id = 'blind-select-rule-note';
    note.hidden = true;
    note.setAttribute('aria-live', 'polite');
    grid.append(...stages.map(stage => blindStopCard(stage, note)));
    nodes['modal-content'].append(grid);
    const pending = game.pendingSkipRewards(state);
    if (receipt || pending.length) {
      const feedback = element('div', 'blind-skip-feedback');
      feedback.setAttribute('role', 'status');
      if (receipt && skipRewardTiming(receipt) === 'immediate') {
        feedback.append(rewardCaption(receipt, 'blind-skip-receipt', `已领取 · ${receipt.short}`));
      }
      if (pending.length) {
        const held = element('span', 'blind-skip-pending');
        held.append(element('strong', '', '待生效'), ...pending.map(reward => rewardCaption(reward, 'blind-skip-reward')));
        feedback.append(held);
      }
      if (feedback.childElementCount) nodes['modal-content'].append(feedback);
    }
    nodes['modal-content'].append(note);
  }

  function routeView(receipt) {
    if (state.mode === 'blind') return blindRouteView(receipt);
    modalTitle('选择下一站', `第 ${state.round + 1} / ${game.totalRounds(state)} 站`);
    const options = element('div', state.routes.length === 1 ? 'route-options single' : 'route-options');
    for (const stage of state.routes) {
      const frame = element('div', 'route-tile');
      const option = button('route-option', '', () => enterRouteStage(stage));
      option.append(element('strong', '', stage.name));
      option.title = stage.ruleLabel;
      option.setAttribute('aria-label', `进入${stage.name}，目标 ${stage.target} 分。${stage.ruleLabel}`);
      art.background(option, 'has-art', '--route-art', `scene-${stage.scene || stage.id}`);
      const ticket = stage.reward ? ` · +${stage.reward} 金` : '';
      const hands = stage.hands ? ` · 出牌 ${stage.hands} 次` : '';
      option.append(element('small', '', `目标 ${number.format(stage.target)} 分${hands}${ticket}`));
      const rule = button('utility route-rule', '?', () => showModal('route-rule', stage));
      rule.dataset.routeRule = stage.id;
      rule.title = stage.ruleLabel;
      rule.setAttribute('aria-label', `查看${stage.name}规则`);
      frame.append(option, rule);
      options.append(frame);
    }
    nodes['modal-content'].append(options);
  }

  function payoutView() {
    modalTitle('站台通关', state.stage.name);
    stationPayout.render(nodes['modal-content'], {
      state, number, final: !state.endless && state.round === game.totalRounds(state),
      onContinue: () => {
        if (portrait.matches || state.phase !== 'payout') return;
        const reward = state.payout.total;
        if (!game.collectPayout(state)) return;
        if (reward) {
          clearCoinGain();
          sound.play('coin');
        }
        save();
        render();
        showModal(state.phase);
      },
    });
  }

  function finishView() {
    const won = state.phase === 'won';
    const blind = state.mode === 'blind';
    const canContinue = won && blind && !state.endless;
    const limit = game.totalRounds(state);
    const mode = game.CHALLENGES[state.challengeId]?.name || (blind ? '夜行列车' : '经典五站');
    const finish = state.endless ? '无尽车程结算' : won ? (blind ? '主线旅程完成' : '旅程完成') : '列车在此停下';
    const progress = state.endless ? `主线旅程完成 · 无尽达标 ${endlessClears()} 站` : `达标 ${state.cleared.length} / ${limit} 站`;
    modalTitle(finish, won ? mode : `止步于 ${state.stage.name}`);
    const content = nodes['modal-content'];
    const { hand, partners, shortfall } = journeyRecords.highlights(game, state);
    const meta = element('div', 'run-recap-meta');
    meta.append(element('span', '', progress));
    if (state.skipped.length) meta.append(element('span', '', `跳过 ${state.skipped.length} 站`));
    if (shortfall) meta.append(element('strong', 'run-recap-gap', `本站还差 ${number.format(shortfall)} 分`));
    content.append(meta);

    const recap = element('div', 'run-recap');
    const peak = element('section', 'run-recap-peak');
    const score = element('strong', 'run-recap-score', number.format(hand?.score ?? state.best));
    const label = element('div', 'run-recap-name');
    label.append(element('h3', '', '最高单手分'));
    if (hand) label.append(element('span', '', hand.handName));
    peak.append(label, score);
    if (hand) {
      const scoringCards = element('div', 'trace-cards run-recap-cards');
      scoringCards.setAttribute('aria-label', '本手计分牌');
      for (const card of hand.scoringCards || hand.cards) {
        const suit = game.SUITS[card.suit];
        const chip = element('span', `trace-card${suit.red ? ' red' : ''}`, `${game.rankLabel(card.rank)}${suit.symbol}`);
        chip.setAttribute('aria-label', cardName(card));
        chip.setAttribute('role', 'img');
        scoringCards.append(chip);
      }
      peak.append(scoringCards);
    }
    recap.append(peak);
    if (partners.length) {
      const crew = element('section', 'run-recap-crew');
      crew.append(element('h3', '', '移除伙伴后，本手少得'));
      const list = element('dl', 'run-recap-impacts');
      for (const { id, points } of partners) {
        const row = element('div', 'run-recap-impact');
        row.append(element('dt', '', game.COMPANIONS[id].name), element('dd', '', `−${number.format(points)}`));
        list.append(row);
      }
      crew.append(list);
      recap.append(crew);
    }
    content.append(recap);
    const actions = element('div', 'modal-actions');
    actions.append(button('button-secondary', '结算日志', () => showModal('settlement', { backView: state.phase, play: hand?.play })));
    actions.append(button('button-secondary', '重试这副牌', retry), button(canContinue ? 'button-secondary' : 'button-primary', '开一局新牌', () => showModal('restart')));
    if (canContinue) {
      const resume = button('button-primary', '进入无尽', () => {
        if (!game.continueAfterWin(state)) return;
        save();
        render();
        showModal('shop');
      });
      resume.id = 'continue-after-win';
      actions.append(resume);
    }
    content.append(actions);
    const records = state.history.map((item, index) => ({ ...item, round: blind ? blindRound(item.stageId) : index + 1 }));
    for (const id of state.skipped) records.push({ round: blindRound(id), skipped: true });
    if (records.length) {
      const log = element('details', 'run-log');
      log.append(element('summary', '', '车程记录'));
      for (const item of records.sort((a, b) => a.round - b.round)) {
        const text = item.skipped ? `第 ${item.round} 站 · 已跳过` : `第 ${item.round} 站 · ${number.format(item.score)} / ${number.format(item.target)} 分`;
        log.append(element('div', 'run-log-row', text));
      }
      content.append(log);
    }
  }

  function restartView() {
    modalTitle('选择牌组');
    runSetup.render(nodes['modal-content'], {
      game, current: nodes.home.hidden ? state : null, completed: [...completed],
      onStart: start, onRetry: nodes.home.hidden ? retry : undefined,
    });
  }

  function showHome() {
    saleDrag.cancel();
    handReorder.cancel();
    purchaseDrag.cancel();
    hideEffectTip();
    interruptSettlement();
    clearCoinGain();
    motion.cancel();
    setScoreFire();
    menuDialog = false;
    nodes['game-menu'].open = false;
    closeModal();
    setMarketVisible(false);
    nodes.home.hidden = false;
    for (const surface of gameSurfaces) surface.hidden = true;
    nodes['home-resume'].hidden = !hasJourney;
    updateSaleAvailability();
    updateScene();
    nodes['home-start'].focus({ preventScroll: true });
  }

  function showGame() {
    nodes.home.hidden = true;
    for (const surface of gameSurfaces) surface.hidden = false;
  }

  function resumeJourney() {
    if (!hasJourney || portrait.matches) return;
    showGame();
    render();
    if (state.pendingDraw) finishHandSettlement(true);
    if (state.phase !== 'play') showModal(state.phase);
    else nodes.hand.firstElementChild?.focus({ preventScroll: true });
  }

  function retry() {
    start({ seed: state.seed, tutorial: state.tutorial, mode: state.mode, deckId: state.deckId, challengeId: state.challengeId });
  }

  function start({ seed, mode = 'blind', deckId = 'standard', challengeId = null, tutorial = false }) {
    interruptSettlement();
    motion.cancel();
    setScoreFire();
    state = game.newRun(seed, { mode, deckId, challengeId, tutorial, chooseFirst: true });
    selected.clear();
    shownLast = false;
    notice = '';
    activeLesson = null;
    firstCompanionCue = '';
    hasJourney = true;
    save();
    closeModal();
    showGame();
    if (state.phase === 'route') {
      if (tutorial && mode === 'blind') {
        enterRouteStage(state.routes[0]);
        return;
      }
      render();
      showModal('route');
      return;
    }
    render({ dealFrom: new Map() });
    nodes.hand.firstElementChild?.focus({ preventScroll: true });
  }

  function settlementView(detail) {
    const { backView, play } = detail && typeof detail === 'object' ? detail : { backView: detail };
    modalTitle('结算日志');
    const ids = selectedForPlay();
    const preview = game.preview(state, ids);
    const projected = preview?.restriction ? null : preview;
    const comparison = projected && game.comparisonContext(state, ids);
    inspectors.settlement(nodes['modal-content'], { game, state, projected, comparison, play });
    if (backView) {
      const actions = element('div', 'modal-actions');
      const label = backView === 'shop' ? '返回夜市' : '返回牌局结果';
      actions.append(button('button-secondary', label, () => showModal(backView)));
      nodes['modal-content'].append(actions);
    }
  }

  function catalogView() {
    modalTitle('图鉴');
    inspectors.catalog(nodes['modal-content'], { game, state });
  }

  function setsView() {
    modalTitle('套装');
    globalThis.BurrowTraitBoard.render(nodes['modal-content'], { game, state });
  }

  function finishPack(id, replacement) {
    const pool = game.PACKS[state.pack?.id]?.pool;
    const card = id && (pool === 'playing' || pool === 'companion') ? game.packChoice(state, id) : null;
    const replaced = pool === 'playing' && replacement ? state.deck.find(item => item.id === replacement) : null;
    if (!game.takePack(state, id, replacement)) return false;
    playingPackReplacement = null;
    firstCompanionCue = '';
    if (id && pool === 'companion') markLesson('recruit');
    sound.play(id ? 'claim' : 'click');
    save();
    render();
    showMarket();
    if (card) {
      const message = replaced ? `${printedCardName(card)}已替换${printedCardName(replaced)}。`
        : pool === 'playing' ? `${cardName(card)}已加入本局牌组。` : `${card.name}已加入阵容。`;
      nodes['purchase-status'].textContent = message;
    }
    return true;
  }

  function playingPackCard(card, index, describedBy) {
    const face = button('market-card-face pack-inspect', '');
    face.dataset.packChoice = card.id;
    face.setAttribute('aria-label', cardName(card));
    face.setAttribute('aria-describedby', describedBy);
    const printed = cardFace(card, false, index);
    printed.classList.replace('played', 'pack-playing-face');
    printed.setAttribute('aria-hidden', 'true');
    face.append(printed);
    const effects = cardEffects(card);
    setEffectTip(face, printedCardName(card), effects.length ? effects : '普通牌', { canPin: true, kind: 'playing' });
    return face;
  }

  function playingPackPickReplacement(shelf, id) {
    const card = game.packChoice(state, id);
    const title = element('h3', 'market-pack-title', `替换一张 · ${game.PLAYING_REPLACEMENT_COST} 金币`);
    title.id = 'market-pack-title';
    title.tabIndex = -1;
    const heading = element('div', 'market-pack-heading playing-pack-replace-heading');
    heading.append(title, button('utility playing-pack-back', '返回候选牌', cancelPlayingPackReplacement));
    const instructions = element('p', 'market-pack-guide playing-pack-change', '拖到要换下的牌上');
    instructions.id = 'market-pack-guide';
    instructions.setAttribute('aria-live', 'polite');
    const layout = element('div', 'playing-pack-replace-layout');
    const picker = element('div', 'playing-pack-targets');
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', '可替换的扑克牌');
    const eligible = new Set(state.deck.filter(item => game.canReplacePlayingPack(state, id, item.id)).map(item => item.id));
    for (const suit of suitOrder) {
      const row = element('div', 'playing-pack-target-row');
      for (const item of state.deck.filter(face => face.suit === suit).sort((a, b) => b.rank - a.rank)) {
        row.append(playingCardTarget(item, eligible));
      }
      if (row.childElementCount) picker.append(row);
    }
    layout.append(playingPackCard(card, 0, instructions.id), picker);
    shelf.setAttribute('aria-labelledby', title.id);
    shelf.dataset.playingPackReplace = '';
    shelf.append(heading, instructions, layout);
    return shelf;
  }

  function packShelf() {
    const pack = game.PACKS[state.pack.id];
    const shelf = element('section', 'market-pack');
    shelf.dataset.packPool = pack.pool;
    const playing = pack.pool === 'playing';
    const crew = pack.pool === 'companion';
    shelf.dataset.packFamily = consumablePackPools.has(pack.pool) ? 'workshop' : 'playing';
    const replaceId = playing && playingPackReplacementId();
    if (replaceId) return playingPackPickReplacement(shelf, replaceId);
    const heading = element('div', 'market-pack-heading');
    const header = element('h3', 'market-pack-title', `${pack.name} · 三选一`);
    header.id = 'market-pack-title';
    header.tabIndex = -1;
    const instruction = playing ? deckPackGuide : crew ? crewPackGuide : consumablePackGuide(pack.pool);
    header.title = instruction;
    const decline = button('utility', '不领取', () => finishPack(null));
    decline.id = 'pack-decline';
    heading.append(header);
    if (playing) {
      heading.classList.add('playing-pack-replace-heading');
      decline.classList.add('playing-pack-back');
      heading.append(decline);
    } else heading.append(element('span', 'market-pack-kind', packKinds[pack.pool]));
    shelf.setAttribute('aria-labelledby', header.id);
    const guide = element('p', 'market-pack-guide', instruction);
    guide.id = 'market-pack-guide';
    if (!playing && !crew) guide.setAttribute('aria-live', 'polite');
    header.setAttribute('aria-describedby', guide.id);
    const cards = element('div', 'oracle-rack pack-reveal');
    for (const [index,id] of state.pack.choices.entries()) {
      const card = game.packChoice(state, id);
      const tile = element('article', 'oracle-choice pack-card');
      if (playing) {
        tile.append(playingPackCard(card, index, guide.id));
        if (Object.hasOwn(playingPackRoles, card.packRole)) {
          const badge = element('small', 'playing-pack-role', playingPackRoles[card.packRole]);
          badge.dataset.packRole = card.packRole;
          tile.append(badge);
        }
        cards.append(tile);
        continue;
      }
      const face = button('market-card-face pack-inspect', '');
      face.dataset.packChoice = id;
      const name = card.name;
      face.setAttribute('aria-label', card.rare ? `查看${name}效果 · 加急工单` : `查看${name}效果`);
      face.setAttribute('aria-describedby', guide.id);
      const kind = crew ? 'companion' : oracleKind(card);
      face.append(propCards.front(kind, card, { className: 'pack-prop-face' }));
      markRushOrder(face, card);
      setEffectTip(face, oracleTipTitle(card), card.description, { canPin: true, kind, companion: crew ? card : null });
      tile.append(face);
      cards.append(tile);
    }
    const actions = element('div', 'market-pack-actions');
    if (!playing) actions.append(decline);
    shelf.append(heading, cards);
    if (playing) cards.classList.add('playing-pack-reveal');
    actions.prepend(guide);
    shelf.append(actions);
    return shelf;
  }

  function blindView() {
    stageRuleView(state.stage, game.ruleFor(state).label);
  }

  function stageRuleView(stage, rule, returnToRoute = false) {
    modalTitle(stage.name, stationNames[stage.blindType] || '本站规则');
    const layout = element('div', 'oracle-detail');
    const backdrop = `scene-${stage.scene || stage.id}`;
    layout.append(image(art.has(backdrop) ? backdrop : stage.art, 'oracle-art', '', '✧'), paragraph(rule));
    nodes['modal-content'].append(layout);
    if (returnToRoute) {
      const actions = element('div', 'modal-actions');
      actions.append(button('utility return-to-market', '返回站台列表', () => {
        showModal('route');
        nodes['modal-content'].querySelector(`[data-route-rule="${stage.id}"]`)?.focus({ preventScroll: true });
      }));
      nodes['modal-content'].append(actions);
    }
  }

  function showModal(view, detail) {
    if (resolving) return;
    saleDrag.cancel();
    handReorder.cancel();
    purchaseDrag.cancel();
    hideEffectTip();
    if (nodes['game-menu'].open) {
      menuDialog = true;
      nodes['game-menu'].open = false;
    }
    if (view === 'shop') {
      closeModal();
      showMarket();
      return;
    }
    nodes.modal.dataset.view = view;
    nodes['modal-close'].hidden = view === 'payout';
    nodes.modal.toggleAttribute('data-blind-select', view === 'route' && state.mode === 'blind');
    nodes['modal-content'].replaceChildren();
    const views = {
      help: helpView, 'hand-stats': handStatsView, deck: deckView, route: () => routeView(detail), payout: payoutView, won: finishView, lost: finishView,
      restart: restartView,
      catalog: catalogView, sets: setsView, settlement: () => settlementView(detail), blind: blindView,
      'route-rule': () => stageRuleView(detail, detail.ruleLabel, true),
    };
    views[view]();
    modalScroll = 0;
    if (portrait.matches) {
      deferredDialog = { scroll: 0, focus: modalFocusTarget() };
      return;
    }
    if (!nodes.modal.open) nodes.modal.showModal();
    nodes.modal.scrollTop = 0;
    modalFocusTarget().focus({ preventScroll: true });
  }

  function modalFocusTarget() {
    const first = nodes.modal.hasAttribute('data-blind-select') ? '.blind-select-enter'
      : { route: 'button', payout: '#station-payout-continue', won: '#continue-after-win' }[nodes.modal.dataset.view];
    return (first && nodes['modal-content'].querySelector(first)) || nodes['modal-title'];
  }

  function closeModal() {
    deferredDialog = null;
    runSetup.dismissTip(nodes['modal-content']);
    if (nodes.modal.open) nodes.modal.close();
  }

  function updateOrientation() {
    const blocked = portrait.matches;
    sound.setBlocked(blocked);
    const focused = document.activeElement;
    document.documentElement.toggleAttribute('data-portrait-locked', blocked);
    for (const surface of [nodes.home, ...gameSurfaces]) surface.inert = blocked;
    updateSaleAvailability();
    if (blocked) {
      wasPortrait = true;
      focusBeforeRotation = focused === document.body ? lastLandscapeFocus : focused;
      if (nodes.modal.open) {
        deferredDialog = { scroll: modalScroll, focus: focusBeforeRotation };
        nodes.modal.close();
      }
      nodes['game-menu'].open = false;
      saleDrag.cancel();
      handReorder.cancel();
      purchaseDrag.cancel();
      hideEffectTip();
      const pending = resolving;
      interruptSettlement();
      motion.cancel();
      if (pending) presentOutcome();
      nodes['orientation-title'].focus({ preventScroll: true });
    } else if (wasPortrait) {
      wasPortrait = false;
      if (!nodes['market-host'].hidden) nodes['market-host'].scrollTop = marketScroll;
      if (deferredDialog) {
        const { scroll, focus } = deferredDialog;
        deferredDialog = null;
        nodes.modal.showModal();
        nodes.modal.scrollTop = scroll;
        (nodes.modal.contains(focus) ? focus : modalFocusTarget()).focus({ preventScroll: true });
      } else {
        if (focusBeforeRotation?.isConnected && !focusBeforeRotation.closest('[hidden]')) {
          focusBeforeRotation.focus({ preventScroll: true });
        } else if (!nodes.home.hidden) nodes['home-start'].focus({ preventScroll: true });
      }
      focusBeforeRotation = null;
    }
  }

  function dismissModal() {
    if (nodes.modal.dataset.view === 'payout') return;
    const returnToRoute = nodes.modal.dataset.view === 'route-rule' && nodes['modal-content'].querySelector('.return-to-market');
    if (returnToRoute) returnToRoute.click();
    else closeModal();
  }

  function updateMotionPreference(event) {
    if (!event.matches) return;
    clearCoinGain();
    const pending = resolving;
    interruptSettlement();
    if (!pending) motion.cancel();
    if (pending) presentOutcome();
  }

  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', updateMotionPreference);
  else reducedMotion.addListener(updateMotionPreference);

  const saleDrag = globalThis.BurrowSellDrag.create({
    surface: loadout, zone: nodes['sale-zone'], title: nodes['sale-title'], name: nodes['sale-name'],
    refund: nodes['sale-refund'], status: nodes['sale-status'],
    quote: quoteSale, sell: commitSale, onOpen: hideEffectTip, onReorder: moveCrewCard,
    showUse: showOwnedUse, use: commitOwnedUse,
  });
  const purchaseDrag = globalThis.BurrowMarketDrag.create({
    surface: nodes['market-content'],
    selector: 'button[data-buy-id], button[data-pack-choice]',
    quote: quotePurchase,
    buy: commitPurchase,
    onStart: showMarketDrop,
  });
  const handReorder = globalThis.BurrowHandOrder.create({
    hand: nodes.hand,
    enabled: () => state.phase === 'play' && !handSettling() && !portrait.matches && !nodes.modal.open && !saleDrag.active(),
    onStart: () => {
      hideEffectTip();
      motion.cancel();
    },
    move: moveHandCard,
  });

  nodes.crew.addEventListener('keydown', event => {
    if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
      saleDrag.active() || handReorder.active() || purchaseDrag.active()) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const source = event.target.closest('[data-sell-kind="companion"]');
    if (!direction || !source) return;
    event.preventDefault();
    moveCrewCard(source, Number(source.dataset.sellSlot) + direction);
  });

  document.addEventListener('click', sound.unlock, { capture: true, passive: true });
  document.addEventListener('focusin', event => {
    if (!portrait.matches) lastLandscapeFocus = event.target;
  });
  nodes.modal.addEventListener('scroll', () => {
    if (!portrait.matches && nodes.modal.open) modalScroll = nodes.modal.scrollTop;
    runSetup.dismissTip(nodes['modal-content']);
  }, { passive: true });
  nodes['market-host'].addEventListener('scroll', () => {
    if (!portrait.matches && !nodes['market-host'].hidden) marketScroll = nodes['market-host'].scrollTop;
  }, { passive: true });
  nodes['game-menu'].addEventListener('focusout', event => {
    if (!nodes['game-menu'].contains(event.relatedTarget)) nodes['game-menu'].open = false;
  });
  document.addEventListener('pointerdown', event => {
    if (nodes['game-menu'].open && !nodes['game-menu'].contains(event.target)) nodes['game-menu'].open = false;
    if (effectTarget && !effectTarget.contains(event.target) && !nodes['effect-tip'].contains(event.target)) hideEffectTip();
    if (nodes.modal.open && nodes.modal.dataset.view === 'restart') runSetup.dismissTip(nodes['modal-content'], event.target);
  });
  document.addEventListener('scroll', () => {
    if (effectTarget?.matches(':focus-visible,[data-effect-pinned]')) positionEffectTip();
    else hideEffectTip();
  }, { passive: true, capture: true });
  window.addEventListener('resize', () => {
    hideEffectTip();
    runSetup.dismissTip(nodes['modal-content']);
  });
  document.addEventListener('keydown', event => {
    if (portrait.matches || !nodes.home.hidden) return;
    sound.unlock();
    if (nodes.modal.open || handSettling() || saleDrag.active() || purchaseDrag.active() || handReorder.active() ||
      event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    if (event.target.matches('input, textarea, select')) return;
    if (event.key === 'Escape' && nodes['game-menu'].open) {
      nodes['game-menu'].open = false;
      nodes['menu-toggle'].focus();
      return;
    }
    if (event.key === 'Escape' && fortuneSelection) {
      clearFortuneSelection();
      return;
    }
    if (event.key === 'Escape' && !nodes['market-host'].hidden && packFortuneSelection) {
      event.preventDefault();
      clearPackFortuneSelection();
      return;
    }
    if (event.key === 'Escape' && !nodes['market-host'].hidden && playingPackReplacementId()) {
      cancelPlayingPackReplacement();
      return;
    }
    if (event.key === 'Escape' && effectTarget) {
      const anchor = effectTarget;
      const inTip = nodes['effect-tip'].contains(document.activeElement);
      if (inTip) anchor.focus({ preventScroll: true });
      hideEffectTip();
      return;
    }
    if (nodes['game-menu'].open || !nodes['market-host'].hidden) return;
    if (/^[1-9]$/.test(event.key)) {
      const card = orderedHand()[Number(event.key) - 1];
      if (card) chooseCard(card.id);
    } else if (event.key.toLowerCase() === 'd') {
      discard();
    } else if (event.key.toLowerCase() === 'p' || (event.key === 'Enter' && !event.target.closest('button, summary'))) {
      event.preventDefault();
      play();
    } else if (event.key === 'Escape') {
      hideEffectTip();
      if (selected.size) sound.play('deselect');
      selected.clear();
      notice = '';
      updateHand();
      updateTable();
      updateActions();
    }
  });
  nodes.play.addEventListener('click', play);
  nodes['tip-suggest'].addEventListener('click', recommend);
  nodes.discard.addEventListener('click', discard);
  nodes['repair-progress'].addEventListener('click', () => openRepair(nodes['repair-progress']));
  nodes['sort-hand'].addEventListener('click', () => sort(state.handOrder.length ? sorting : sorting === 'rank' ? 'suit' : 'rank'));
  nodes.deck.addEventListener('click', () => showModal('deck'));
  nodes['blind-tip'].addEventListener('click', () => showModal('blind'));
  document.addEventListener('burrowlanguagechange', () => {
    nodes['home-language'].value = i18n.locale;
    refreshNumberFormats();
    displayScoreNumber(displayedScore);
    if (walletRun === state) updateCoins(displayedCoins);
    if (coinGain) nodes['coin-gain'].textContent = `+${number.format(coinGain)}`;
    updateTargetLabel();
  });
  nodes.catalog.addEventListener('click', () => showModal('catalog'));
  nodes['sets-open'].addEventListener('click', () => {
    hideMarketOfferTip();
    showModal('sets');
  });
  nodes['menu-settlement'].addEventListener('click', () => showModal('settlement', state.phase === 'shop' ? 'shop' : null));
  nodes['hand-stats-open'].addEventListener('click', () => showModal('hand-stats'));
  nodes.help.addEventListener('click', () => showModal('help'));
  nodes.restart.addEventListener('click', () => showModal('restart'));
  nodes['home-start'].addEventListener('click', () => showModal('restart'));
  nodes['home-resume'].addEventListener('click', resumeJourney);
  nodes['menu-home'].addEventListener('click', showHome);
  nodes['home-language'].append(...[...nodes.language.options].map(option => option.cloneNode(true)));
  nodes['home-language'].value = i18n.locale;
  nodes['home-language'].addEventListener('change', () => {
    nodes.language.value = nodes['home-language'].value;
    nodes.language.dispatchEvent(new Event('change'));
  });
  nodes.audio.addEventListener('click', () => {
    sound.toggle();
    if (sound.enabled) sound.play('click');
    updateAudio();
  });
  nodes['modal-close'].addEventListener('click', dismissModal);
  nodes.modal.addEventListener('cancel', event => {
    if (nodes.modal.dataset.view === 'payout' || runSetup.dismissTip(nodes['modal-content'])) {
      event.preventDefault();
    } else if (nodes.modal.dataset.view === 'route-rule') {
      event.preventDefault();
      dismissModal();
    } else if (nodes.modal.hasAttribute('data-blind-select')) {
      const rule = closeBlindRule();
      if (rule) {
        event.preventDefault();
        rule.focus({ preventScroll: true });
      }
    }
  });
  nodes.modal.addEventListener('close', () => {
    if (portrait.matches || nodes.modal.open) return;
    runSetup.dismissTip(nodes['modal-content']);
    if (!nodes.home.hidden && document.activeElement === document.body) {
      nodes['home-start'].focus({ preventScroll: true });
    }
    if (!menuDialog) return;
    menuDialog = false;
    if (document.activeElement === document.body) nodes['menu-toggle'].focus({ preventScroll: true });
  });
  nodes.modal.addEventListener('click', event => {
    if (event.target === nodes.modal) dismissModal();
  });

  nodes['home-resume'].hidden = !hasJourney;
  mountIllustration(document.querySelector('.brand-stamp'), 'badge-rabbit');
  mountIllustration(nodes.deck.querySelector('.deck-stack'), 'ui-back');
  art.background(table, 'has-art', '--felt-art', 'ui-felt');
  art.background(ticket, 'has-ticket-paper', '--ticket-paper', 'ui-ticket');
  art.background(document.documentElement, 'has-card-paper', '--card-paper-image', 'ui-paper');
  updateScene();
  updateOrientation();
  if (portrait.addEventListener) portrait.addEventListener('change', updateOrientation);
  else portrait.addListener(updateOrientation);
})();
