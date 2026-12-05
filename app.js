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
  const byId = id => document.getElementById(id);
  const atmosphere = globalThis.BurrowRailAtmosphere.create(byId('rail-atmosphere'));
  const particles = globalThis.BurrowRailParticles.create(byId('rail-particles'));
  const nodes = Object.fromEntries([
    'home', 'home-start', 'home-resume', 'home-language', 'menu-home', 'language',
    'stage-index', 'stage-title', 'blind-tip', 'bell-track', 'score', 'target', 'progress', 'progress-fill',
    'hands', 'swaps', 'coins', 'coin-wallet', 'coin-gain', 'coin-particles', 'crew', 'crew-count',
    'preview-kind', 'preview-cause', 'preview-total', 'played-cards', 'table-message', 'deck', 'deck-count', 'selected-count',
    'hand', 'hand-order-status', 'sort-hand', 'discard', 'repair-progress', 'play', 'record', 'help', 'audio', 'audio-label', 'restart', 'table-sparks',
    'modal', 'modal-title', 'modal-eyebrow', 'modal-content', 'modal-close', 'catalog',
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
  let number;
  let compactNumber;
  function refreshNumberFormats() {
    number = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 0 });
    compactNumber = new Intl.NumberFormat(i18n.locale, { notation: 'compact', maximumFractionDigits: 1 });
  }
  refreshNumberFormats();
  const baseBeats = new Set(['base','study','card','companion','seal','stage','bell','markBase','finishBase','planetBase','setBase','skipBonus']);
  const factorBeats = new Set(['planetFactor','finishFactor','finishHeldFactor','companionFactor','setFactor','setTimes']);
  const finalBonusBeats = new Set(['finishFinal', 'companionFinal', 'setFinal']);
  const totalBeats = new Set(['multiply', ...finalBonusBeats, 'scoreFloor']);
  const coinBeats = new Set(['markCoins', 'companionCoins', 'setCoins']);
  const enhancementBeats = new Set(['seal', 'markBase', 'markCoins', 'finishBase', 'finishFactor', 'finishHeldFactor', 'finishFinal', 'cardReplay']);
  const enchantments = new Set(['seal', 'mark', 'finish']);
  const scoreTransferMs = 320;
  const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
  const planetForHand = new Map(Object.values(game.PLANETS).map(card => [card.effect.value, card]));
  const companionFamilies = new Map(globalThis.BurrowRabbits.families.map(family => [family.id, family]));
  const companionRecommendationText = { duo: '现有伙伴的套装搭档', archetype: '适合当前构筑' };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');

  const stationNames = { small: '小站台', big: '大站台', boss: '终点站' };
  const blindRounds = new Map(game.BLINDS.flatMap((round, index) => round.map(stage => [stage.id, index + 1])));
  const restored = game.restore(read(saveKey));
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
  let fortuneSelection = null;
  let handKey = '';
  let crewKey = '';
  let fortuneKey = null;
  let resolving = false;
  let scoreFrame = 0;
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

  function hideEffectTip() {
    if (!effectTarget) return;
    effectTarget.removeAttribute('aria-describedby');
    if (effectTarget.classList.contains('repair-control')) effectTarget.setAttribute('aria-expanded', 'false');
    if (effectTarget.hasAttribute('data-effect-pinned')) {
      delete effectTarget.dataset.effectPinned;
      effectTarget.setAttribute('aria-pressed', 'false');
    }
    effectTarget = null;
    delete nodes['effect-tip'].dataset.inspection;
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
    const framedInspection = height <= 420 && tip.hasAttribute('data-inspection') &&
      effectTarget.querySelector(':scope > .prop-card-face');
    if (framedInspection) {
      const available = Math.max(anchor.top - 16, height - anchor.bottom - 16);
      tip.style.maxBlockSize = `${Math.max(56, Math.floor(available))}px`;
    } else {
      tip.style.removeProperty('max-block-size');
    }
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

  function appendSetTips(tip, sets, companion) {
    if (!companion) return;
    const { id, prospective } = companion;
    for (const set of sets) {
      const { pieces } = game.setProgress(state, set.id);
      const after = pieces + Number(prospective && !state.companions.includes(id));
      const section = element('section', 'set-tip');
      section.append(element('strong', 'set-tip-title', `${set.name} · ${after}/${set.pieces.companion.length}`));
      const partners = set.pieces.companion.filter(member => member !== id);
      for (const partnerId of partners) {
        const partner = game.COMPANIONS[partnerId];
        if (partner) section.append(element('small', 'set-tip-requirement', `搭档 ${partner.name}`));
      }
      for (const tier of set.tiers) {
        const effect = i18n.effect(element('span', 'set-tip-tier'), `${tier.pieces} 人 · ${tier.description}`);
        effect.toggleAttribute('data-unlocked', after >= tier.pieces);
        section.append(effect);
      }
      tip.append(section);
    }
  }

  function setEffectTip(control, title, description, canPin = false, sets = [], companion = null, prop = null) {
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
      control.setAttribute('aria-describedby', 'effect-tip');
      if (pin) {
        control.dataset.effectPinned = '';
        control.setAttribute('aria-pressed', 'true');
      }
      const tip = nodes['effect-tip'];
      tip.replaceChildren(element('strong', '', control.dataset.effectTitle));
      const rabbit = game.COMPANIONS[companion?.id];
      const family = companionFamilies.get(rabbit?.family);
      const entry = prop || (rabbit && { kind: 'companion', item: rabbit });
      const keywords = entry && cardTerms.chips(entry.kind, entry.item, i18n);
      if (family && (pin || !keywords)) tip.append(element('small', 'companion-tip-family', `流派 · ${family.name}`));
      if (keywords) tip.append(keywords);
      if (effects) {
        for (const effect of effects) {
          const line = element('span', 'card-tip-effect');
          line.append(element('b', '', effect.name), ' · ', i18n.effect(element('span', 'effect-description'), effect.description));
          tip.append(line);
        }
      } else if (!keywords) {
        tip.append(i18n.effect(element('span', 'effect-description'), control.dataset.effectDetail));
      } else if (pin) {
        const rules = element('details', 'card-term-details');
        rules.open = true;
        rules.append(element('summary', '', '完整规则'), i18n.effect(element('span', 'effect-description'), control.dataset.effectDetail));
        rules.addEventListener('toggle', positionEffectTip);
        tip.dataset.inspection = '';
        tip.setAttribute('role', 'group');
        const back = element('details', 'card-term-details');
        const illustration = element('span', 'card-back prop-tip-back');
        illustration.setAttribute('aria-hidden', 'true');
        back.append(element('summary', '', '看牌背'), illustration);
        back.addEventListener('toggle', positionEffectTip);
        tip.append(rules, back);
      } else {
        tip.append(element('small', 'card-term-instruction', '点卡面看完整规则'));
      }
      if (control.dataset.effectNote) tip.append(element('small', 'sale-tip', control.dataset.effectNote));
      updateCardScoringTip(tip, control);
      if (control.dataset.recommendation) {
        tip.append(element('small', 'companion-tip-recommendation', companionRecommendationText[control.dataset.recommendation]));
      }
      const growthCap = game.COMPANIONS[companion?.id]?.growthCap;
      if (growthCap && state.companions.includes(companion.id)) {
        tip.append(element('small', 'set-tip-requirement', `本局成长 ${state.companionGrowth[companion.id] || 0} / ${growthCap}`));
      }
      if (state.companionUsed?.[companion?.id] && state.companions.includes(companion.id)) {
        tip.append(element('small', 'set-tip-requirement', '本站已触发'));
      }
      if (pin || !keywords) appendSetTips(tip, sets, companion);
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
      control.addEventListener('click', event => {
        if (control.hasAttribute('data-effect-pinned')) hideEffectTip();
        else {
          show(true);
          if (event.detail === 0) nodes['effect-tip'].querySelector('summary')?.focus({ preventScroll: true });
        }
      });
    }
    return show;
  }

  function cardName(card) {
    const name = `${game.SUITS[card.suit].label} ${game.rankLabel(card.rank)}`;
    const badges = [card.seal && '灯印', game.MARKS[card.mark]?.name, game.FINISHES[card.finish]?.name].filter(Boolean);
    return [name, ...badges].join('，');
  }

  const nonScoringReason = '这张牌未组成牌型，不计分。';
  const searchedCardNote = '这张牌由伙伴在换牌时找来。';
  const sealEffect = { name: '灯印', description: '本牌计分时，底分 +11。' };
  const newSealNote = '本手新盖的灯印从下次计分起生效。';

  function updateCardScoringTip(tip, control) {
    const note = tip.querySelector('.card-scoring-note');
    if (control.hasAttribute('data-non-scoring')) {
      if (!note) tip.append(element('small', 'sale-tip card-scoring-note', nonScoringReason));
    } else {
      note?.remove();
    }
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
    const title = [excluded && nonScoringReason, found && searchedCardNote, item.dataset.cardEffectTitle].filter(Boolean).join('\n');
    if (title) item.title = title;
    else item.removeAttribute('title');
    const note = [excluded && '不计分', found && searchedCardNote].filter(Boolean).join('\n');
    if (note) item.setAttribute('aria-description', note);
    else item.removeAttribute('aria-description');
  }

  function showNewSeal(item, animate = false) {
    if (!item || item.dataset.enhancement === 'seal') return;
    item.dataset.enhancement = 'seal';
    item.dataset.enhancementStyle = 'seal';
    item.title = [item.title, newSealNote].filter(Boolean).join('\n');
    if (animate) showEnchantConfirmation(item);
  }

  function showEnchantConfirmation(card, dropPoint) {
    if (reducedMotion.matches) return;
    if (card) replayAnimation(card, 'enhancement-applied');
    particles.emit('stamp', card || dropPoint);
  }

  function cardFace(card, interactive, index) {
    const suit = game.SUITS[card.suit];
    const printedSuit = `${suit.symbol}\uFE0E`;
    const rank = game.rankLabel(card.rank);
    const item = interactive ? button('card', '', () => chooseCard(card.id)) : element('div', 'card played');
    item.style.setProperty('--slot', index);
    item.classList.toggle('red', suit.red);
    item.dataset.card = card.id;
    item.dataset.suit = card.suit;
    item.dataset.rank = card.rank;
    if (interactive) {
      item.setAttribute('aria-label', `${cardName(card)}，快捷键 ${index + 1}`);
      item.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
    }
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
    if (card.seal || mark || finish) {
      item.dataset.enhancement = card.seal ? 'seal' : mark ? 'mark' : 'finish';
      item.dataset.enhancementStyle = card.seal ? 'seal' : (mark || finish).id;
      const effects = [card.seal && sealEffect, mark, finish].filter(Boolean);
      item.dataset.cardEffectTitle = effects.map(effect => effect.description).join('\n');
      item.title = item.dataset.cardEffectTitle;
      if (interactive) {
        const sets = [...new Set([...game.setLinks('mark', card.mark), ...game.setLinks('finish', card.finish)])];
        const show = setEffectTip(item, `${suit.label} ${rank}`, effects, false, sets);
        item.addEventListener('click', event => {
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
    interruptSettlement();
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
    shownLast = false;
    notice = '';
    updateHand();
    motion.tap(control, selected.has(id), { from });
    updateTable();
    updateActions();
  }

  function handFaceKey(hand) {
    return hand.map(card => [card.id, card.suit, card.rank, card.seal, card.mark, card.finish].join('/')).join(',');
  }

  function updateHand() {
    const hand = orderedHand();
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
      control.dataset.companion = rabbit.name;
      markSellable(control, 'companion', id, index);
      control.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
      control.setAttribute('aria-label', `${rabbit.name}，查看能力`);
      control.append(propCards.front('companion', rabbit, { className: 'loadout-prop-face' }));
      if (rabbit.term) control.append(element('span', 'crew-term', rabbit.term));
      setEffectTip(control, rabbit.name, rabbit.description, true, game.setLinks('companion', id), { id });
      return control;
    });
    if (!companions.length) companions.push(element('span', 'empty-loadout', '可在夜市招募'));
    nodes.crew.replaceChildren(...companions);
  }

  function updateFortunes() {
    const nextKey = state.fortunes.join(',');
    nodes['fortune-group'].hidden = state.mode !== 'blind' || state.fortunes.length === 0;
    if (nextKey === fortuneKey) return;
    fortuneKey = nextKey;
    nodes['fortune-count'].textContent = `${state.fortunes.length} / ${game.MAX_FORTUNES}`;
    const slots = Array.from({ length: game.MAX_FORTUNES }, (_, index) => {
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
      const type = kind === 'planet' ? '星历牌' : '机务票';
      control.dataset.oracle = card.id;
      control.dataset.kind = kind;
      markSellable(control, 'fortune', card.id, index);
      control.setAttribute('aria-label', `第 ${index + 1} 格，${card.name}，${type}`);
      control.append(propCards.front(kind, card, { className: 'loadout-prop-face' }));
      setEffectTip(control, `${card.name} · ${type}`, card.description, true, game.setLinks(kind, card.id), null, { kind, item: card });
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
      price: game.sellPrice(kind, id),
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

  function zoneDrop(zone, isAvailable) {
    if (isAvailable && !isAvailable()) return null;
    zone.hidden = false;
    return {
      targetAt(x, y) {
        if (isAvailable && !isAvailable()) return null;
        const box = zone.getBoundingClientRect();
        return !zone.hidden && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom ? zone : null;
      },
      close() { zone.hidden = true; },
    };
  }

  function useZone(title) {
    nodes['use-title'].textContent = title;
    return zoneDrop(nodes['use-zone']);
  }

  function heldFortuneSample(source) {
    return fortuneSelection?.source === source ? fortuneSelection.cardId : undefined;
  }

  function setFortuneHint(text = '', visible = false) {
    nodes['use-status'].textContent = text;
    nodes['tarot-hint'].hidden = !visible;
    nodes['tarot-hint'].textContent = visible ? text : '';
  }

  function clearFortuneSelection() {
    if (!fortuneSelection) return;
    fortuneSelection.source.removeAttribute('data-tarot-pending');
    [...nodes.hand.children].find(card => card.dataset.card === fortuneSelection.cardId)?.removeAttribute('data-tarot-example');
    fortuneSelection = null;
    setFortuneHint();
  }

  function ownedUse({ kind, id, slot, inventory, source }) {
    if (kind !== 'fortune' || inventory[slot] !== id) return null;
    const card = game.fortuneCard(id);
    if (!card) return null;
    if (card.target !== 'card') return game.canUseFortune(state, id) ? {} : null;
    const pool = state.phase === 'shop' ? state.deck : state.hand;
    const sample = heldFortuneSample(source);
    const targets = new Set(pool.filter(target => game.canSelectFortuneTarget(state, id, target.id, sample ? [sample] : [])).map(target => target.id));
    return targets.size ? { targets, sample } : null;
  }

  function deckDrop(title, eligible, markedId) {
    const view = nodes['deck-drop'];
    const field = nodes['deck-drop-cards'];
    const frame = nodes['market-host'].getBoundingClientRect();
    const top = Math.max(0, Math.min(frame.top, window.innerHeight - 150));
    const height = Math.min(window.innerHeight - top, Math.max(150, frame.bottom - top));
    Object.assign(view.style, {
      left: '0px', top: '0px', width: `${frame.width}px`, height: `${height}px`,
    });
    nodes['deck-drop-title'].textContent = title;
    for (const suit of suitOrder) {
      const row = element('div', 'deck-drop-row');
      const cards = state.deck.filter(card => card.suit === suit).slice().sort((a, b) => b.rank - a.rank);
      row.style.setProperty('--suit-card-count', Math.max(13, cards.length));
      for (const card of cards) {
        const face = element('span', 'deck-drop-card', `${game.rankLabel(card.rank)}${game.SUITS[suit].symbol}`);
        face.dataset.targetCard = card.id;
        face.classList.toggle('red', game.SUITS[suit].red);
        face.toggleAttribute('data-drop-eligible', eligible.has(card.id));
        face.toggleAttribute('data-tarot-example', card.id === markedId);
        face.title = cardName(card);
        row.append(face);
      }
      field.append(row);
    }
    view.hidden = false;
    const origin = view.getBoundingClientRect();
    view.style.left = `${frame.left - origin.left}px`;
    view.style.top = `${top - origin.top}px`;
    return {
      targetAt(x, y) {
        const target = document.elementFromPoint(x, y)?.closest('[data-target-card][data-drop-eligible]');
        return target && view.contains(target) ? target : null;
      },
      close() { view.hidden = true; field.replaceChildren(); },
    };
  }

  function showOwnedUse(action) {
    if (fortuneSelection && fortuneSelection.source !== action.source) clearFortuneSelection();
    const plan = ownedUse(action);
    if (!plan) return null;
    if (!plan.targets) return useZone('拖到这里使用');
    const instruction = fortuneTargetInstruction(action.id, plan.sample);
    return openFortuneTargets(instruction, plan.targets, plan.sample);
  }

  function fortuneTargetInstruction(id, sample) {
    const type = game.fortuneCard(id).effect.type;
    if (type === 'copy-rank') return sample ? '再拖到接收点数的牌上' : '先拖到要复制点数的牌上';
    if (type === 'remove') return '拖到要移除的牌上';
    if (enchantments.has(type)) return '拖到未附魔的牌上';
    return '拖到要改造的牌上';
  }

  function openFortuneTargets(instruction, eligible, markedId) {
    if (state.phase === 'shop') return deckDrop(instruction, eligible, markedId);
    const targets = [...nodes.hand.children].filter(card => eligible.has(card.dataset.card));
    nodes.hand.dataset.targeting = '';
    for (const card of targets) card.dataset.dropEligible = '';
    setFortuneHint(instruction, true);
    return {
      targetAt(x, y) {
        const target = document.elementFromPoint(x, y)?.closest('#hand [data-drop-eligible]');
        return targets.includes(target) ? target : null;
      },
      close() {
        delete nodes.hand.dataset.targeting;
        for (const card of targets) delete card.dataset.dropEligible;
        setFortuneHint(fortuneSelection ? '再拖到接收点数的牌上' : '', Boolean(fortuneSelection));
      },
    };
  }

  function commitOwnedUse({ kind, id, slot, source, run, phase, inventory, name }, target, dropPoint) {
    if (kind !== 'fortune' || !saleAvailable() || nodes.modal.open || !source.isConnected || state !== run || state.phase !== phase) return false;
    const current = state.fortunes;
    if (current.length !== inventory.length || current.some((entry, index) => entry !== inventory[index])) return false;
    const targetId = target.dataset.targetCard || target.dataset.card;
    const sample = heldFortuneSample(source);
    const staged = game.fortuneTargetCount(id) === 2;
    if (staged && !sample) {
      if (!game.canSelectFortuneTarget(state, id, targetId)) return false;
      fortuneSelection = { source, cardId: targetId };
      source.dataset.tarotPending = '';
      if (phase === 'play') target.dataset.tarotExample = '';
      setFortuneHint('再拖到接收点数的牌上', true);
      return true;
    }
    const removing = game.fortuneCard(id).effect.type === 'remove';
    const dealFrom = removing && phase === 'play' ? motion.capture(nodes.hand) : undefined;
    if (!game.useFortune(state, id, staged ? [sample, targetId] : targetId, slot)) return false;
    if (removing) selected.delete(targetId);
    finishFortuneUse(id, name, targetId, dealFrom, dropPoint);
    return true;
  }

  function finishFortuneUse(id, name, targetId, dealFrom, dropPoint) {
    const phase = state.phase;
    interruptSettlement();
    hideEffectTip();
    shownLast = false;
    const card = game.fortuneCard(id);
    const kindUsed = oracleKind(card);
    if (kindUsed === 'planet') {
      const handId = card.effect.value;
      const handName = game.HANDS.find(hand => hand.id === handId).name;
      notice = `${handName}升至 ${(state.planetLevels[handId] || 0) + 1} 级。`;
    } else {
      notice = state.pendingTrace.at(-1)?.detail || `已使用${name}。`;
    }
    sound.play(kindUsed === 'planet' ? 'planet' : card.effect.type === 'seal' ? 'seal' : 'tarot');
    save();
    render({ dealFrom });
    if (phase === 'shop') showMarket(false);
    setFortuneHint(notice);
    const affected = [...nodes.hand.children].find(card => card.dataset.card === targetId && !card.disabled);
    if (enchantments.has(card.effect.type)) {
      showEnchantConfirmation(affected, dropPoint);
    }
    const next = loadout.querySelector('[data-sell-kind="fortune"]:not(:disabled)');
    (affected || next || (phase === 'shop' ? nodes['market-title'] : nodes.hand.firstElementChild))?.focus({ preventScroll: true });
  }

  function oracleKind(card) {
    return card.effect.type === 'planet' ? 'planet' : 'fortune';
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
      const summary = `站台奖励 ${payout.base} + 剩余出牌 ${payout.unusedHands} + 利息 ${payout.interest} 金币`;
      nodes['coin-wallet'].title = payout.bounty ? `${summary}\n终点赏金 +${payout.bounty} 金币` : summary;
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

  function updateFinalAdjustment(result) {
    const breakdown = nodes['preview-cause'];
    const effects = result?.trace.filter(step => step.status === 'applied' && finalBonusBeats.has(step.kind)) || [];
    breakdown.hidden = !effects.length && !result?.floorApplied;
    breakdown.replaceChildren();
    breakdown.removeAttribute('title');
    if (breakdown.hidden) return;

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
        (step.status === 'applied' && step.source.startsWith('COMPANIONS.') && step.source.endsWith('.points')))
      .map(step => step.source.split('.')[1]) : []);
    for (const card of nodes.crew.children) {
      const active = activeCompanions.has(card.dataset.sellId);
      card.toggleAttribute('data-companion-trigger', active);
      if (active) card.setAttribute('aria-description', '本手会触发');
      else card.removeAttribute('aria-description');
    }
    if (committed) {
      const newSeals = new Set((result.trace || []).filter(step => step.kind === 'companionUtility' && step.unit === '张' && step.status === 'applied').map(step => step.cardId));
      result.cards.forEach((card, index) => {
        const face = cardFace(card, false, index);
        updateCardScoring(face, !scoring.has(card.id));
        if (!awaitingScore) {
          face.toggleAttribute('data-scored', scoring.has(card.id));
          if (newSeals.has(card.id)) showNewSeal(face);
        }
        slots.push(face);
      });
    }
    nodes['played-cards'].replaceChildren(...slots);
    table.classList.toggle('has-played', Boolean(committed));
    if (result) {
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
    updateFinalAdjustment(result);
    nodes['running-product'].hidden = true;
    const payoff = committed ? buildPayoff(result) : null;
    nodes['table-message'].textContent = !committed ? '' : payoff
      ? `本手得 ${number.format(result.score)} 分 · ${payoff.label}` : `本手得 ${number.format(result.score)} 分`;
    updateTips(committed ? null : result);
  }

  function updateTips(preview) {
    const advice = handSettling() ? '' : notice || tips.context(game, state, preview);
    nodes['tip-text'].parentElement.hidden = !advice;
    nodes['tip-text'].textContent = advice;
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
    notice = (state.tutorial && state.round === 1) || (state.handsLeft === 1 && state.score + choice.score < state.stage.target)
      ? '' : ordered ? '已按计分顺序选牌。' : '已选好，点「出牌」确认。';
    shownLast = false;
    sound.play('select', selected.size - 1);
    updateHand();
    updateTable();
    updateActions();
  }

  function handSettling() {
    return resolving || state.pendingDraw > 0;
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
    tip.replaceChildren(element('strong', '', `检修 ${status.progress}/${status.target}`),
      element('p', '', '换掉恰好两张同点数牌，检修进度 +1。满格可免费领一张机务票。'));
    if (status.ready) {
      if (status.claimable) {
        const choices = element('div', 'repair-choices');
        for (const id of ['fortune-brake-shoe', 'fortune-relay-coat']) {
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
    const label = { payout: '查看过站结算', shop: '打开夜市', route: '选择下一站', won: '查看车程记录', lost: '查看牌局结果' };
    nodes.play.firstElementChild.textContent = busy ? '结算中' : playing ? '出牌' : label[state.phase];
    if (playing && selected.size) nodes.play.setAttribute('aria-label', `出牌，已选 ${selected.size} 张`);
    else nodes.play.removeAttribute('aria-label');
    nodes.play.disabled = busy || (playing && !selected.size);
    nodes.discard.disabled = busy || !playing || !state.swapsLeft || !selected.size || state.draw.length < selected.size;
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

  function render({ dealFrom, scoreShown, coinsShown, incomingDelay, awaitingScore } = {}) {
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
    if (dealFrom) motion.deal(dealFrom, nodes.hand, nodes.deck, { incomingDelay, land: soundDealtCard });
  }

  function replayAnimation(node, css) {
    node.classList.remove(css);
    void node.offsetWidth;
    node.classList.add(css);
  }

  function interruptSettlement() {
    atmosphere.clear();
    particles.clear();
    if (nodes['table-sparks'].firstChild) nodes['table-sparks'].replaceChildren();
    nodes['motion-labels'].replaceChildren();
    table.classList.remove('scoring', 'paid-out');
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
    delete table.dataset.buildHeat;
    delete table.dataset.chainHeat;
    delete table.dataset.chainLinks;
    delete table.dataset.chainMultiplier;
    delete ledger.dataset.scoreLane;
    delete nodes['score-beat'].dataset.priority;
    delete nodes['score-beat'].dataset.tone;
    nodes['score-beat'].replaceChildren();
    nodes['build-payoff'].hidden = true;
    nodes['table-sparks'].replaceChildren();
    nodes['table-sparks'].classList.remove('emphasis');
    nodes['motion-labels'].replaceChildren();
    updateSaleAvailability();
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
    const seals = step.kind === 'seal';
    const style = seals ? 'seal' : step.source.split('.')[1];
    const source = step.kind === 'finishHeldFactor' ? nodes.hand : nodes['played-cards'];
    return [...source.children].filter(card =>
      !card.hasAttribute('data-non-scoring') && card.dataset.enhancementStyle === style &&
      (step.cardId ? card.dataset.card === step.cardId : seals));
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

  function showScoreBeat(event, anchor, suffix) {
    const beat = nodes['score-beat'];
    const key = event.source.startsWith('COMPANIONS.') || enhancementBeats.has(event.kind) ||
      event.kind.startsWith('set') || event.kind === 'bell' || event.kind === 'skipBonus';
    const tone = coinBeats.has(event.kind) ? 'coin' : event.kind === 'companionGrowth' ? 'growth'
      : factorBeats.has(event.kind) || event.kind === 'multiply' ? 'factor' : 'points';
    floatPoints(anchor, suffix, event.kind, key ? 'key' : 'brief', tone);
    if (key) {
      growScoreChain(event);
      beat.dataset.priority = 'key';
      beat.dataset.tone = tone;
      beat.replaceChildren(element('span', '', event.label), element('strong', '', suffix));
      replayAnimation(beat, 'beat-pop');
    } else if (!beat.dataset.priority && beat.firstChild) {
      beat.replaceChildren();
    }
  }

  function rollScore(before, after, delay = 0) {
    const start = performance.now() + delay;
    const delta = after - before;
    const duration = 182 + Math.max(0, Math.min(66, (Math.log10(Math.max(1, Math.abs(delta))) - 2) * 24));
    let started = false;
    const advance = now => {
      if (now < start) {
        scoreFrame = requestAnimationFrame(advance);
        return;
      }
      if (!started) {
        started = true;
        if (delay) particles.emit('arrive', nodes.score);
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

  function buildPayoff(result) {
    const applied = result.trace.filter(event => event.status === 'applied');
    const multiplier = applied.filter(event => event.operation === 'multiply' && event.before > 0 && event.after > event.before)
      .reduce((product, event) => product * (event.after / event.before), 1);
    const companions = new Set(applied.filter(event => event.source.endsWith('.points') && event.source.startsWith('COMPANIONS.') && !coinBeats.has(event.kind))
      .map(event => event.source.split('.')[1]));
    if (multiplier === 1 && companions.size < 3) return null;
    return {
      heat: multiplier >= 4 ? 'burst' : 'combo',
      label: multiplier > 1 ? `构筑倍率 ×${number.format(multiplier)}` : `${companions.size} 位伙伴联动`,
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
    const rule = game.ruleFor(state);
    interruptSettlement();
    setScoreFire();
    const result = game.play(state, selectedForPlay(), { deferDraw: true, deferPayout: true });
    if (!result) return;

    selected.clear();
    shownLast = true;
    notice = '';
    save();
    const reduced = reducedMotion.matches;
    const passed = state.phase === 'payout';
    const great = result.score >= state.stage.target * .48;
    const payoff = buildPayoff(result);
    const scoreAccent = payoff?.heat === 'burst' || result.score >= state.stage.target * 1.35 ? 'burst'
      : passed ? 'clear' : payoff ? 'charge' : null;
    const compactCue = reduced && state.phase === 'play' && !scoreAccent ? reducedTallyCue(result.trace) : null;
    let charged = false;
    let cardTick = 0;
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
      land: index => sound.play('land', index),
      impact: cardImpact,
      step: (event, index, anchor) => {
        if (event.kind === 'stageTotal') {
          if (scoreAccent) sound.play(scoreAccent);
          if (passed || great) setScoreFire(passed ? 'clear' : 'great');
          if (!reduced) {
            table.dataset.motionPhase = 'banking';
            ledger.dataset.scoreLane = 'total';
            if (payoff) {
              const panel = nodes['build-payoff'];
              panel.replaceChildren(element('span', 'build-payoff-meta', payoff.label), element('strong', 'build-payoff-score', shortScore(result.score)));
              panel.hidden = false;
              table.dataset.buildHeat = payoff.heat;
            }
            const transferTime = scoreBurst(result.score, {
              emphasis: Boolean(payoff) || passed || rule.cardCount === result.cards.length || great,
              hasPayoff: Boolean(payoff),
              passed,
            });
            rollScore(event.before, event.after, transferTime);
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
        if (event.kind === 'card') anchor?.setAttribute('data-scored', '');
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
        updateScoreMeter(event);
        showScoreBeat(event, anchor, suffix);
        if (event.kind === 'cardReplay' && anchor && jump > 0) particles.emit('replay', anchor);
        if (event.operation === 'multiply' && jump > 0 && event.before > 0) {
          const strength = Math.min(2, Math.sqrt(event.after / event.before));
          atmosphere.pulse('combo', strength);
          if (anchor) particles.emit('combo', anchor, { strength });
        }
      },
      done: () => {
        finishHandSettlement(true);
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
      return 0;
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
    return scoreTransferMs;
  }

  function discard() {
    if (portrait.matches || handSettling() || handReorder.active() || saleDrag.active()) return;
    const count = selected.size;
    const from = motion.capture(nodes.hand);
    const traceLength = state.pendingTrace.length;
    const previousRepair = game.repairStatus(state)?.progress;
    if (!game.swap(state, selectedForPlay())) return;
    interruptSettlement();
    motion.discard(nodes.hand, selected, nodes.deck);
    selected.clear();
    const assist = state.pendingTrace.slice(traceLength).find(step => step.kind === 'companionRedraw');
    notice = assist?.detail || (game.repairStatus(state)?.progress > previousRepair ? '检修进度 +1' : `换入 ${count} 张新牌。`);
    shownLast = false;
    sound.play('discard', count);
    save();
    render({ dealFrom: from, incomingDelay: 110 });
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

    const sheet = element('table', 'type-table');
    const header = element('thead', '');
    const headerRow = element('tr', '');
    for (const label of ['牌型', '牌型等级', '底分', '倍率', '条件']) {
      const cell = element('th', '', label);
      cell.scope = 'col';
      headerRow.append(cell);
    }
    header.append(headerRow);
    const rows = element('tbody', '');
    for (const type of game.HANDS) {
      const row = element('tr', '');
      const upgrades = state.planetLevels[type.id] || 0;
      const planet = planetForHand.get(type.id);
      const base = type.base + (state.upgrades[type.id] || 0) * 8 + upgrades * (planet?.base || 0);
      const factor = type.factor + upgrades * (planet?.factor || 0);
      const name = element('th', '', type.name);
      name.scope = 'row';
      row.append(name);
      for (const value of [upgrades + 1, base, `×${number.format(factor)}`, type.description]) row.append(element('td', '', value));
      rows.append(row);
    }
    sheet.append(header, rows);

    const topics = element('div', 'help-topics');
    for (const [title, notes, extra] of [
      ['计分与牌型', [
        '把牌型底分、牌点和额外底分相加，乘以整数倍率，再加结算分。J、Q、K 各值 10 点，A 值 11 点。',
        '只有组成牌型的牌计入牌点，并触发自身的灯印、牌纹和工艺。高牌只计最高的一张。',
        '倍率 +2 会把当前倍率加 2。倍率 ×2 会让当前倍率翻倍。',
        '横拖手牌或伙伴牌时，相邻卡牌会让位。手牌和伙伴各自从左到右结算。也可以聚焦卡牌，再按 Shift + 左或右方向键移动。',
      ], sheet],
      ['车程与夜市', [
        '夜行列车主线有八段车程。每段依次停靠小站台、大站台和终点站。完成主线后可继续无尽，本站规则可在站票上查看。',
        '跳过小站台或大站台可领取车票奖励，并放弃本站达标奖励和夜市。终点站须达标才能继续。',
        `夜行列车达标时，每剩一次出牌可多得 1 金币。每存 ${game.INTEREST_STEP} 金币赚取 1 金币利息，基础利息上限 ${game.MAX_INTEREST}。`,
        '牌包三选一，领一张扑克牌进牌组。机务票包三选一，领一张机务票进消耗栏，满格时可替换。',
      ]],
      ['消耗牌与套装', [
        '机务票和星历共用消耗栏。机务票可以改造牌组，星历提升牌型等级。需要选牌时，直接拖到目标牌上。',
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
    const remaining = new Set(state.draw.map(card => card.id));
    const grid = element('div', 'deck-view');
    for (const suit of suitOrder) {
      const family = element('section', 'deck-family');
      family.dataset.suit = suit;
      const style = game.SUITS[suit];
      const name = element('h3', 'deck-family-title', `${style.symbol} ${style.label}`);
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
    nodes['modal-content'].append(paragraph(`待抽 ${state.draw.length} 张 · 暗色为已抽 · 印记和工艺可查看牌面提示`), grid);
    if (state.passes.length) nodes['modal-content'].append(marketPasses());
  }

  const marketCategories = [
    [
      ['companions', '伙伴', ['companion']],
      ['consumables', '消耗牌', ['fortune', 'planet']],
    ],
    [
      ['playing-packs', '牌包', ['pack'], item => item.pool === 'playing', '普通包'],
      ['workshop-packs', '机务票包', ['pack'], item => item.pool === 'fortune', '机务包'],
      ['star-packs', '星历牌包', ['pack'], item => item.pool === 'planet', '星历包'],
      ['crew-packs', '乘务招募包', ['pack'], item => item.pool === 'companion', '招募包'],
      ['legacy-packs', '卡包', ['pack'], item => item.pool === 'mixed'],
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
    hideEffectTip();
    hideMarketOfferTip();
    const entering = nodes['market-host'].hidden;
    const content = nodes['market-content'];
    const opening = content.querySelector('.market-pack[data-pack-opening]');
    if (opening) globalThis.BurrowPackMotion?.cancel(opening);
    const guideKey = 'rabbit-cards-market-purchase-guide-v1';
    const learned = read(guideKey) === true;
    const purchased = state.offers.some(offer => offer.sold);
    if (purchased && !learned) write(guideKey, true);
    content.replaceChildren();
    shopView(content, !learned && !purchased && state.cleared.length === 1);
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

  function shopView(content, showGuide) {
    if (state.pack) {
      content.append(packShelf());
      return;
    }
    const actions = element('div', 'modal-actions shop-actions');
    const offers = state.offers.filter(offer => !offer.sold);
    const repair = game.repairStatus(state);
    if (repair?.progress) {
      const control = button('utility repair-control market-repair-progress', '', () => openRepair(control));
      control.setAttribute('aria-controls', 'effect-tip');
      control.setAttribute('aria-expanded', 'false');
      updateRepairControl(control, repair);
      actions.append(control);
    }
    const firstMarket = tips.market(state);
    if ((firstMarket && !state.shopRerolls && !state.offers.some(offer => offer.sold)) ||
      (showGuide && offers.some(offer => !marketBlockReason(offer)))) {
      const guide = element('p', 'market-buy-guide', firstMarket || '拖动商品购买');
      guide.id = 'market-buy-guide';
      content.append(guide);
    }
    const cost = game.rerollCost(state);
    const label = cost === null ? '刷新' : cost === 0 ? '免费刷新' : `刷新 ${cost} 金`;
    const reroll = button('button-secondary', '', () => {
      purchaseDrag.cancel();
      if (!game.rerollShop(state)) return;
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
    else if (cost > 0 && !state.shopRerolls && state.companions.some(id => game.COMPANIONS[id].special === 'firstRerollDiscount')) {
      reroll.title = '清账员已抵扣本次刷新费用';
    }
    actions.append(reroll);
    actions.append(button('button-primary', '选下一站', () => {
      if (!game.leaveShop(state)) return;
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
    content.append(shelf, actions);
  }

  const packKinds = { playing: '牌包', fortune: '机务票包', planet: '星历牌包', companion: '乘务招募包', mixed: '混合牌包' };
  const replacePackGuide = '拖到卡袋格替换，原牌会弃掉。';
  const deckPackGuide = '拖一张到领取区，加入本局牌组。';
  const crewPackGuide = '拖一位伙伴到领取区，加入阵容。';

  function packReplacesSlot(id) {
    const pool = game.PACKS[id]?.pool;
    return (pool === 'fortune' || pool === 'planet') && state.fortunes.length === game.MAX_FORTUNES;
  }

  function marketBlockReason(offer, price = game.offerPrice(state, offer.id)) {
    const limit = purchaseLimit(offer);
    if (limit) return limit;
    if (state.coins < price) return '金币不足';
    if (game.canBuy(state, offer.id)) return '';
    if (offer.kind === 'planet') return '对应牌型已满级';
    if (offer.kind === 'pack') return '牌包可选牌不足';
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

  function marketRecommendationReason(item, recommendation) {
    if (recommendation === 'duo') {
      const set = game.setLinks('companion', item.id).find(group => {
        const count = game.setProgress(state, group.id).pieces;
        return group.tiers.some(tier => tier.pieces === count + 1);
      });
      if (set) return `可组成${set.name}`;
    }
    const fit = game.marketBuildFit(state, item);
    if (fit) {
      const partner = game.COMPANIONS[fit.partnerId]?.name;
      switch (fit.reason) {
        case 'ordered-straight': return `搭配${partner}找连号，按顺序打出顺子。`;
        case 'adjacent-two-pair': return `搭配${partner}凑两对，相邻点数可触发翻倍。`;
        case 'enchanted-groups': return partner
          ? `用${partner}的灯印强化三条或四条。`
          : `牌组已有 ${number.format(fit.enchantedCount)} 张附魔 ${game.rankLabel(fit.rank)}，适合三条或四条。`;
        case 'short-pair': return `用两张出对子，可联动${partner}。`;
        case 'search-growth': return `搭配${partner}，找到的牌计分时可额外成长。`;
        case 'brake-route': return partner ? `搭配${partner}，留住铜闸牌和更高点数。` : '牌组已有铜闸留纹，适合留手。';
        case 'replay-route': return partner ? `搭配${partner}，凑三条并把火漆牌放在最前。` : '牌组已有火漆复打面，适合三条。';
      }
    }
    if (recommendation === 'archetype') {
      const family = companionFamilies.get(item.family);
      if (family) return `适合流派 · ${family.name}`;
    }
    return companionRecommendationText[recommendation];
  }

  function marketReplacement(offer) {
    if (offer.kind !== 'companion') return null;
    const preview = game.previewCompanionReplacement(state, offer.id);
    if (!preview) return null;
    const { before, after, handName, sold, growthLost } = preview;
    const line = element('p', 'market-offer-replacement');
    line.append(
      element('span', '', `上一手${handName}预演 · 换下${game.COMPANIONS[sold].name}`),
      element('strong', 'market-offer-replacement-score', `${number.format(before)} → ${number.format(after)}`),
    );
    if (growthLost) line.append(element('span', 'market-offer-growth-loss', `损失 ${number.format(growthLost)} 次成长`));
    return line;
  }

  function marketOfferEconomy(offer, price) {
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
      body.append(element('strong', 'market-offer-name', offer.name));
      const recommendation = marketRecommendationReason(item, control.dataset.recommendation);
      if (recommendation) body.append(element('p', 'market-offer-reason', recommendation));
      const replacement = marketReplacement(offer);
      if (replacement) body.append(replacement);
      body.append(i18n.effect(element('p', 'market-offer-effect'), offer.description));
      if (control.dataset.effectNote) body.append(element('p', 'market-offer-note', control.dataset.effectNote));
      const price = game.offerPrice(state, offer.id);
      if (!marketBlockReason(offer, price)) body.append(marketOfferEconomy(offer, price));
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
    const price = `${amount} 金`;
    const blocked = marketBlockReason(offer, amount);
    face.dataset.buyId = offer.id;
    face.toggleAttribute('data-unaffordable', Boolean(blocked));
    if (blocked) face.dataset.effectNote = blocked;
    else if (amount < offer.price) face.dataset.effectNote = `招募券抵扣 ${offer.price - amount} 金币。`;
    else if (offer.kind === 'pack' && packReplacesSlot(offer.id)) {
      face.dataset.effectNote = '卡袋已满，购买后可替换一张持有牌。';
    }
    face.setAttribute('aria-label', `${offer.name}，${price}`);
    const recommendation = game.companionRecommendation(state, offer);
    if (recommendation) {
      face.dataset.recommendation = recommendation;
      face.setAttribute('aria-description', companionRecommendationText[recommendation]);
    }
    const item = marketEntry(offer);
    const priceBadge = element('span', 'market-price', number.format(amount));
    priceBadge.setAttribute('aria-hidden', 'true');
    face.append(propCards.front(offer.kind, item, { className: 'market-prop-face' }), priceBadge);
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
    if (!offer || offer.sold || marketBlockReason(offer)) return null;
    const price = game.offerPrice(state, offer.id);
    return { id: offer.id, name: offer.name, price, priceText: `${price} 金`, offer, run: state, source };
  }

  function showMarketDrop(action) {
    hideEffectTip();
    hideMarketOfferTip();
    if (action.pack) {
      if (!packReplacesSlot(action.pack.id)) return useZone('拖到这里领取');
      const slots = nodes['fortune-slots'];
      slots.dataset.packDropActive = '';
      return {
        targetAt(x, y) {
          if (state !== action.run || state.pack !== action.pack) return null;
          const target = document.elementFromPoint(x, y)?.closest('.fortune-slot[data-oracle]');
          return target?.parentElement === slots ? target : null;
        },
        close() { delete slots.dataset.packDropActive; },
      };
    }
    nodes['purchase-price'].textContent = action.priceText;
    return zoneDrop(nodes['purchase-zone'], () => state === action.run && game.canBuy(state, action.id));
  }

  function commitPurchase({ id, name, price, offer, pack, run, source }, target) {
    if (portrait.matches || state !== run || !source.isConnected) return false;
    if (pack) {
      if (state.pack !== pack) return false;
      if (target === nodes['use-zone']) return finishPack(id);
      if (!packReplacesSlot(pack.id) || target?.parentElement !== nodes['fortune-slots']) return false;
      const slot = Number(target.dataset.slot);
      return Boolean(target.dataset.oracle && target.dataset.oracle === state.fortunes[slot]) && finishPack(id, slot);
    }
    if (!state.offers.includes(offer) || target !== nodes['purchase-zone'] || price !== game.offerPrice(state, id) || !game.canBuy(state, id)) return false;
    if (!game.buy(state, id)) return false;
    if (offer.kind !== 'pack') sound.play('buy');
    save();
    render();
    showMarket();
    if (offer.kind === 'pack') {
      const shelf = nodes['market-content'].querySelector('.market-pack');
      const packMotion = globalThis.BurrowPackMotion;
      if (shelf && packMotion && !reducedMotion.matches) {
        const item = marketEntry(offer);
        const kind = item.pool === 'fortune' || item.pool === 'planet' ? 'workshop' : 'playing';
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
      setEffectTip(tile, pass.name, pass.description, true, [], null, { kind: 'pass', item: pass });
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
    if (pool === 'playing' && state.deck.length >= game.MAX_DECK_SIZE) return '牌组已满';
    if (state.fortunes.length >= game.MAX_FORTUNES &&
        (kind === 'fortune' || kind === 'planet' || pool === 'mixed')) return '卡袋已满';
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

  function blindTerminalRule(stage, note) {
    if (stage.blindType !== 'boss' || !stage.ruleLabel) return null;
    const control = button('blind-select-rule', '规则', () => {
      if (closeBlindRule() === control) return;
      note.replaceChildren(element('strong', '', stage.name), paragraph(stage.ruleLabel));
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
    content.append(paragraph(`${progress} · 最高单手 ${number.format(state.best)} 分`));
    if (state.skipped.length) content.append(paragraph(`跳过 ${state.skipped.length} 站`));
    if (canContinue) content.append(paragraph('可带着当前构筑从第 9 段车程继续。无尽路线每段的目标分会提高。'));
    const actions = element('div', 'modal-actions');
    actions.append(button('button-secondary', '结算日志', () => showModal('settlement', state.phase)));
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
    const log = element('details', 'run-log');
    log.open = state.history.length + state.skipped.length <= 5;
    log.append(element('summary', '', '车程记录'));
    const records = state.history.map((item, index) => ({ ...item, round: blind ? blindRound(item.stageId) : index + 1 }));
    for (const id of state.skipped) records.push({ round: blindRound(id), skipped: true });
    for (const item of records.sort((a, b) => a.round - b.round)) {
      const text = item.skipped ? `第 ${item.round} 站 · 已跳过` : `第 ${item.round} 站 · ${number.format(item.score)} / ${number.format(item.target)} 分`;
      log.append(element('div', 'run-log-row', text));
    }
    content.append(log);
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

  function settlementView(backView) {
    modalTitle('结算日志');
    const ids = selectedForPlay();
    const projected = game.preview(state, ids);
    const comparison = projected && game.comparisonContext(state, ids);
    inspectors.settlement(nodes['modal-content'], { game, state, projected, comparison });
    if (backView) {
      const actions = element('div', 'modal-actions');
      const label = backView === 'shop' ? '返回夜市' : '返回牌局结果';
      actions.append(button('button-secondary', label, () => showModal(backView)));
      nodes['modal-content'].append(actions);
    }
  }

  function catalogView() {
    modalTitle('图鉴');
    inspectors.catalog(nodes['modal-content'], { game });
  }

  function finishPack(id, replaceSlot) {
    const pool = game.PACKS[state.pack?.id]?.pool;
    const card = id && (pool === 'playing' || pool === 'companion') ? game.packChoice(state, id) : null;
    if (!game.takePack(state, id, replaceSlot)) return false;
    sound.play(id ? 'claim' : 'click');
    save();
    render();
    showMarket();
    if (card) nodes['purchase-status'].textContent = pool === 'playing' ? `${cardName(card)}已加入本局牌组。` : `${card.name}已加入阵容。`;
    return true;
  }

  function packShelf() {
    const pack = game.PACKS[state.pack.id];
    const shelf = element('section', 'market-pack');
    shelf.dataset.packPool = pack.pool;
    const playing = pack.pool === 'playing';
    const crew = pack.pool === 'companion';
    shelf.dataset.packFamily = pack.pool === 'fortune' || pack.pool === 'planet' ? 'workshop' : 'playing';
    const replacing = packReplacesSlot(pack.id);
    shelf.toggleAttribute('data-pack-replacement', replacing);
    const heading = element('div', 'market-pack-heading');
    const header = element('h3', 'market-pack-title', `${pack.name} · 三选一`);
    header.id = 'market-pack-title';
    header.tabIndex = -1;
    const instruction = replacing ? replacePackGuide : playing ? deckPackGuide : crew ? crewPackGuide : '拖一张到领取区';
    header.title = instruction;
    heading.append(header, element('span', 'market-pack-kind', packKinds[pack.pool]));
    shelf.setAttribute('aria-labelledby', header.id);
    const guide = replacing || playing || crew ? element('p', 'market-pack-guide', instruction) : null;
    if (guide) {
      guide.id = 'market-pack-guide';
      header.setAttribute('aria-describedby', guide.id);
    }
    const cards = element('div', 'oracle-rack pack-reveal');
    for (const [index,id] of state.pack.choices.entries()) {
      const card = game.packChoice(state, id);
      const tile = element('article', 'oracle-choice pack-card');
      const face = button('market-card-face pack-inspect', '');
      face.dataset.packChoice = id;
      const name = playing ? cardName(card) : card.name;
      face.setAttribute('aria-label', playing ? name : `查看${name}效果`);
      if (guide) face.setAttribute('aria-describedby', guide.id);
      if (playing) {
        const printed = cardFace(card, false, index);
        printed.classList.replace('played', 'pack-playing-face');
        printed.setAttribute('aria-hidden', 'true');
        face.append(printed);
        setEffectTip(face, name, '加入本局牌组。', true);
      } else {
        const kind = crew ? 'companion' : oracleKind(card);
        face.append(propCards.front(kind, card, { className: 'pack-prop-face' }));
        setEffectTip(face, name, card.description, true, game.setLinks(kind, id), crew ? { id } : null, { kind, item: card });
      }
      tile.append(face);
      cards.append(tile);
    }
    const actions = element('div', 'market-pack-actions');
    const decline = button('utility', '不领取', () => finishPack(null));
    decline.id = 'pack-decline';
    actions.append(decline);
    shelf.append(heading, cards);
    if (guide) actions.prepend(guide);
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
      help: helpView, deck: deckView, route: () => routeView(detail), payout: payoutView, won: finishView, lost: finishView,
      restart: restartView,
      catalog: catalogView, settlement: () => settlementView(detail), blind: blindView,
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
    if (event.key === 'Escape' && effectTarget) {
      const anchor = effectTarget;
      const inTip = nodes['effect-tip'].contains(document.activeElement);
      if (inTip) anchor.focus({ preventScroll: true });
      hideEffectTip();
      return;
    }
    if (nodes['game-menu'].open || !nodes['market-host'].hidden) return;
    if (/^[1-8]$/.test(event.key)) {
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
  nodes['menu-settlement'].addEventListener('click', () => showModal('settlement', state.phase === 'shop' ? 'shop' : null));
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
