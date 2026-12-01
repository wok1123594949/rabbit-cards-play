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
  const byId = id => document.getElementById(id);
  const nodes = Object.fromEntries([
    'home', 'home-start', 'home-resume', 'home-language', 'menu-home', 'language',
    'stage-index', 'stage-title', 'blind-tip', 'bell-track', 'score', 'target', 'progress', 'progress-fill',
    'hands', 'swaps', 'coins', 'crew', 'crew-count',
    'preview-kind', 'preview-result', 'played-cards', 'table-message', 'deck', 'deck-count', 'selected-count',
    'hand', 'hand-order-status', 'sort-hand', 'discard', 'play', 'record', 'help', 'audio', 'audio-label', 'restart', 'table-sparks',
    'modal', 'modal-title', 'modal-eyebrow', 'modal-content', 'modal-close', 'catalog',
    'game-menu', 'menu-toggle', 'menu-settlement', 'tip-text', 'tip-suggest', 'effect-tip', 'score-beat',
    'score-meter', 'running-base', 'running-factor', 'running-product', 'motion-labels',
    'fortune-group', 'fortune-count', 'fortune-slots',
    'score-flame', 'market-host', 'market-content', 'market-title', 'market-mode', 'hand-zone',
    'sale-zone', 'sale-title', 'sale-name', 'sale-refund', 'sale-status', 'orientation-title',
    'purchase-zone', 'purchase-title', 'purchase-price', 'purchase-status',
    'use-zone', 'use-title', 'use-status', 'deck-drop', 'deck-drop-title', 'deck-drop-cards',
  ].map(id => [id, byId(id)]));
  const table = document.querySelector('.table');
  const ticket = document.querySelector('.ticket');
  const ledger = document.querySelector('.ledger');
  const playArea = document.querySelector('.play-area');
  const gameSurfaces = [document.querySelector('.masthead'), document.querySelector('.game')];
  const loadout = document.querySelector('.loadout');
  const saleInventories = { companion: 'companions', fortune: 'fortunes' };
  const saveKey = 'lantern-burrow-run-v1';
  const recordKey = 'lantern-burrow-record-v2';
  const challengeKey = 'rabbit-cards-cleared-challenges-v1';
  const endlessRecordKey = 'rabbit-cards-endless-record-v2';
  let number;
  let compactNumber;
  function refreshNumberFormats() {
    number = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 0 });
    compactNumber = new Intl.NumberFormat(i18n.locale, { notation: 'compact', maximumFractionDigits: 1 });
  }
  refreshNumberFormats();
  const baseBeats = new Set(['base','study','card','companion','seal','stage','bell','markBase','finishBase','planetBase','setBase']);
  const factorBeats = new Set(['planetFactor','finishFactor','companionFactor','setFactor']);
  const totalBeats = new Set(['multiply','finishFinal','companionFinal','scoreFloor','setFinal']);
  const coinBeats = new Set(['markCoins', 'companionCoins', 'setCoins']);
  const suitOrder = ['spades', 'hearts', 'clubs', 'diamonds'];
  const planetForHand = new Map(Object.values(game.PLANETS).map(card => [card.effect.value, card]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');

  const stationNames = { small: '小站台', big: '大站台', boss: '终点站' };
  const blindRounds = new Map(game.BLINDS.flatMap((round, index) => round.map(stage => [stage.id, index + 1])));
  const restored = game.restore(read(saveKey));
  let hasJourney = Boolean(restored);
  let state = restored || game.newRun(undefined, { mode: 'blind', chooseFirst: true });
  let displayedScore = state.score;
  let record = Math.max(Number(read(recordKey)) || 0, state.best);
  let endlessRecord = Number(read(endlessRecordKey)) || 0;
  const savedChallenges = read(challengeKey);
  const completed = new Set(Array.isArray(savedChallenges) ? savedChallenges.filter(id => Object.hasOwn(game.CHALLENGES, id)) : []);
  let sorting = 'rank';
  let selected = new Set();
  let shownLast = Boolean(state.last);
  let notice = '';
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
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch {}
  }

  function save() {
    record = Math.max(record, state.best);
    write(saveKey, state);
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
    if (effectTarget.hasAttribute('data-effect-pinned')) {
      delete effectTarget.dataset.effectPinned;
      effectTarget.setAttribute('aria-pressed', 'false');
    }
    effectTarget = null;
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
    const box = tip.getBoundingClientRect();
    const left = Math.max(8, Math.min(anchor.left, document.documentElement.clientWidth - box.width - 8));
    const above = anchor.top - box.height - 8;
    const top = above > 8 ? above : Math.min(anchor.bottom + 8, window.innerHeight - box.height - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function appendSetTips(tip, sets, companion) {
    if (!companion) return;
    const { id, prospective } = companion;
    for (const set of sets) {
      const partner = game.COMPANIONS[set.pieces.companion.find(member => member !== id)];
      if (!partner) continue;
      const ready = state.companions.includes(partner.id) && (prospective || state.companions.includes(id));
      const section = element('section', 'set-tip');
      const title = ready ? `${set.name} · ${prospective ? '购入后联动' : '联动就绪'}` : set.name;
      const effect = i18n.effect(element('span', 'set-tip-tier'), set.tiers[0].description);
      effect.toggleAttribute('data-unlocked', ready);
      section.append(element('strong', 'set-tip-title', title), element('small', 'set-tip-requirement', `搭档 ${partner.name}`), effect);
      tip.append(section);
    }
  }

  function setEffectTip(control, title, description, canPin = false, sets = [], companion = null) {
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
      if (effects) {
        for (const effect of effects) {
          const line = element('span', 'card-tip-effect');
          line.append(element('b', '', effect.name), ' · ', i18n.effect(element('span', 'effect-description'), effect.description));
          tip.append(line);
        }
      } else {
        tip.append(i18n.effect(element('span', 'effect-description'), control.dataset.effectDetail));
      }
      if (control.dataset.effectNote) tip.append(element('small', 'sale-tip', control.dataset.effectNote));
      const growthCap = game.COMPANIONS[companion?.id]?.growthCap;
      if (growthCap && state.companions.includes(companion.id)) {
        tip.append(element('small', 'set-tip-requirement', `本局成长 ${state.companionGrowth[companion.id] || 0} / ${growthCap}`));
      }
      appendSetTips(tip, sets, companion);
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

  function cardName(card) {
    const name = `${game.SUITS[card.suit].label} ${game.rankLabel(card.rank)}`;
    const badges = [card.seal && '灯印', game.MARKS[card.mark]?.name, game.FINISHES[card.finish]?.name].filter(Boolean);
    return [name, ...badges].join('，');
  }

  function enhancementBadge(category, entry, className) {
    const badge = element('span', className);
    const illustration = art.forEntry(category, entry);
    if (illustration?.startsWith('final-')) {
      const icon = image(illustration, 'enhancement-art', '', entry.symbol);
      icon.draggable = false;
      badge.append(icon);
    } else {
      badge.textContent = entry.symbol;
    }
    return badge;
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
    if (card.mark) item.dataset.mark = card.mark;
    if (card.finish) item.dataset.finish = card.finish;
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
      const badges = element('span', 'playing-enhancements');
      badges.setAttribute('aria-hidden', 'true');
      if (card.seal) {
        const seal = enhancementBadge('seal', { id: 'seal', symbol: '✦' }, 'card-seal');
        seal.title = '灯印 · 计分底数 +11';
        badges.append(seal);
      }
      if (mark) badges.append(enhancementBadge('mark', mark, 'playing-mark'));
      if (finish) badges.append(enhancementBadge('finish', finish, 'playing-finish'));
      item.append(badges);
    }
    if (mark || finish) {
      const effects = [mark, finish].filter(Boolean);
      item.title = effects.map(effect => effect.description).join('\n');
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
    if (portrait.matches || state.phase !== 'play' || handReorder.active() || saleDrag.active()) return;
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
    return hand.map(card => [card.id, card.seal, card.mark, card.finish].join('/')).join(',');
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
      item.disabled = state.phase !== 'play';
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
    nodes['crew-count'].textContent = `${state.companions.length} / ${game.MAX_COMPANIONS} 位同行`;
    const companions = state.companions.map((id, index) => {
      const rabbit = game.COMPANIONS[id];
      const control = button('crew-card', '');
      control.dataset.companion = rabbit.name;
      markSellable(control, 'companion', id, index);
      control.setAttribute('aria-keyshortcuts', 'Shift+ArrowLeft Shift+ArrowRight');
      control.setAttribute('aria-label', `${rabbit.name}，查看能力`);
      mountIllustration(control, art.forEntry('companion', rabbit), 'crew-portrait');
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
        control.append(element('span', 'fortune-slot-glyph', '◇'));
        return control;
      }
      const kind = oracleKind(card);
      const type = kind === 'planet' ? '星历牌' : '塔罗牌';
      control.dataset.oracle = card.id;
      control.dataset.kind = kind;
      markSellable(control, 'fortune', card.id, index);
      control.setAttribute('aria-label', `第 ${index + 1} 格，${card.name}，${type}`);
      control.append(image(art.forEntry(kind, card), 'fortune-slot-art', '', '✧'));
      setEffectTip(control, `${card.name} · ${type}`, card.description, true, game.setLinks(kind, card.id));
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
    return nodes.home.hidden && !portrait.matches && !resolving && !state.pack &&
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
    replayAnimation(nodes.coins, 'meter-tick');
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

  function ownedUse({ kind, id, slot, inventory }) {
    if (kind !== 'fortune' || inventory[slot] !== id) return null;
    const card = game.fortuneCard(id);
    if (!card) return null;
    if (card.target !== 'card') return game.canUseFortune(state, id) ? {} : null;
    const pool = state.phase === 'shop' ? state.deck : state.hand;
    const targets = new Set(pool.filter(target => game.canUseFortune(state, id, target.id)).map(target => target.id));
    return targets.size ? { targets } : null;
  }

  function deckDrop(title, eligible) {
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
      for (const card of cards) {
        const face = element('span', 'deck-drop-card', `${game.rankLabel(card.rank)}${game.SUITS[suit].symbol}`);
        face.dataset.targetCard = card.id;
        face.classList.toggle('red', game.SUITS[suit].red);
        face.toggleAttribute('data-drop-eligible', eligible.has(card.id));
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
    const plan = ownedUse(action);
    if (!plan) return null;
    if (!plan.targets) return useZone('拖到这里使用');
    if (state.phase === 'shop') return deckDrop('拖到要改造的牌上', plan.targets);
    const targets = [...nodes.hand.children].filter(card => plan.targets.has(card.dataset.card));
    nodes.hand.dataset.targeting = '';
    for (const card of targets) card.dataset.dropEligible = '';
    nodes['use-status'].textContent = '拖到要改造的牌上';
    return {
      targetAt(x, y) {
        const target = document.elementFromPoint(x, y)?.closest('#hand [data-drop-eligible]');
        return targets.includes(target) ? target : null;
      },
      close() {
        delete nodes.hand.dataset.targeting;
        for (const card of targets) delete card.dataset.dropEligible;
        nodes['use-status'].textContent = '';
      },
    };
  }

  function commitOwnedUse({ kind, id, slot, source, run, phase, inventory, name }, target) {
    if (kind !== 'fortune' || !saleAvailable() || nodes.modal.open || !source.isConnected || state !== run || state.phase !== phase) return false;
    const current = state.fortunes;
    if (current.length !== inventory.length || current.some((entry, index) => entry !== inventory[index])) return false;
    const targetId = target.dataset.targetCard || target.dataset.card;
    if (!game.useFortune(state, id, targetId, slot)) return false;
    interruptSettlement();
    hideEffectTip();
    shownLast = false;
    const card = game.fortuneCard(id);
    const kindUsed = oracleKind(card);
    if (kindUsed === 'planet') {
      const handId = card.effect.value;
      const handName = game.HANDS.find(hand => hand.id === handId).name;
      notice = `${handName}升至 ${state.planetLevels[handId]} 级。`;
    } else {
      notice = `已使用${name}。`;
    }
    sound.play(kindUsed === 'planet' ? 'planet' : card.effect.type === 'seal' ? 'seal' : 'tarot');
    save();
    render();
    if (phase === 'shop') showMarket(false);
    nodes['use-status'].textContent = notice;
    const affected = [...nodes.hand.children].find(card => card.dataset.card === targetId && !card.disabled);
    const next = loadout.querySelector(`[data-sell-kind="${kind}"]:not(:disabled)`);
    (affected || next || (phase === 'shop' ? nodes['market-title'] : nodes.hand.firstElementChild))?.focus({ preventScroll: true });
    return true;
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

  function updateLedger(scoreShown = state.score) {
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
    art.background(ticket, 'has-stage-art', '--stage-art', `scene-${state.stage.scene || state.stage.id}`);
    const rule = game.ruleFor(state);
    nodes['blind-tip'].hidden = state.round === 1 || !rule.label;
    setEffectTip(nodes['blind-tip'], state.stage.name, rule.label);
    updateBell(rule);
    updateDisplayedScore(scoreShown);
    updateTargetLabel();
    nodes.hands.textContent = state.handsLeft;
    nodes.swaps.textContent = state.swapsLeft;
    nodes.coins.textContent = state.coins;
    const payout = state.phase === 'shop' && state.payout;
    if (payout) nodes.coins.title = `站台奖励 ${payout.base} + 剩余出牌 ${payout.unusedHands} + 利息 ${payout.interest} 金币`;
    else nodes.coins.removeAttribute('title');
    nodes['deck-count'].textContent = `余 ${state.draw.length} 张`;
    const records = [`车次号 ${state.seed}`];
    if (record) records.unshift(`最高单手 ${number.format(record)}`);
    if (endlessRecord) records.push(`无尽纪录 ${endlessRecord} 站`);
    nodes.record.textContent = records.join(' · ');
  }

  function updateTable() {
    const committed = (state.phase === 'shop' || shownLast) && state.last;
    const result = committed || game.preview(state, selectedForPlay());
    const heading = nodes['preview-kind'];
    if (result && !committed) {
      const level = state.planetLevels[result.hand.id] || 0;
      heading.title = `${result.hand.name} · ${level} 级`;
    } else {
      heading.removeAttribute('title');
    }
    const slots = [];
    if (committed) {
      result.cards.forEach((card, index) => slots.push(cardFace(card, false, index)));
    }
    nodes['played-cards'].replaceChildren(...slots);
    table.classList.toggle('has-played', Boolean(committed));
    if (result) {
      heading.textContent = result.hand.name;
      nodes['running-base'].textContent = number.format(result.base + result.cardPoints + result.bonus);
      nodes['running-factor'].textContent = number.format(result.factor);
      const amount = element('strong', '', number.format(result.score));
      nodes['preview-result'].replaceChildren(committed ? '本手 · ' : '预计 · ', amount, ' 分');
    } else {
      heading.textContent = '选牌出手';
      nodes['running-base'].textContent = nodes['running-factor'].textContent = '—';
      nodes['preview-result'].textContent = '';
    }
    nodes['running-product'].hidden = true;
    nodes['table-message'].textContent = committed ? `本手得 ${number.format(result.score)} 分` : '';
    updateTips(committed ? null : result);
  }

  function updateTips(preview) {
    const advice = notice || tips.context(game, state, preview);
    nodes['tip-text'].parentElement.hidden = !advice;
    nodes['tip-text'].textContent = advice;
    nodes['tip-suggest'].disabled = state.phase !== 'play' || !state.hand.length;
    nodes['tip-suggest'].hidden = state.phase !== 'play';
  }

  function recommend() {
    if (portrait.matches || state.phase !== 'play' || handReorder.active() || saleDrag.active()) return;
    interruptSettlement();
    const choice = tips.suggest(game, state, orderedHand());
    if (!choice) return;
    selected = new Set(choice.ids);
    notice = state.handsLeft === 1 && state.score + choice.score < state.stage.target
      ? '' : '已选好，点「出牌」确认。';
    shownLast = false;
    sound.play('select', selected.size - 1);
    updateHand();
    updateTable();
    updateActions();
  }

  function updateActions() {
    const playing = state.phase === 'play';
    const label = { shop: '打开夜市', route: '选择下一站', won: '查看车程记录', lost: '查看牌局结果' };
    nodes.play.firstElementChild.textContent = playing ? '出牌' : label[state.phase];
    if (playing && selected.size) nodes.play.setAttribute('aria-label', `出牌，已选 ${selected.size} 张`);
    else nodes.play.removeAttribute('aria-label');
    nodes.play.disabled = playing && !selected.size;
    nodes.discard.disabled = !playing || !state.swapsLeft || !selected.size || state.draw.length < selected.size;
  }

  function updateAudio() {
    nodes.audio.setAttribute('aria-pressed', String(sound.enabled));
    nodes.audio.setAttribute('aria-label', sound.enabled ? '关闭声音' : '开启声音');
    nodes['audio-label'].textContent = sound.enabled ? '声音' : '静音';
  }

  function render({ dealFrom, scoreShown, incomingDelay } = {}) {
    handReorder.cancel();
    saleDrag.cancel();
    if (state.phase !== 'shop') setMarketVisible(false);
    updateLedger(scoreShown);
    updateCrew();
    updateFortunes();
    updateHand();
    updateTable();
    updateActions();
    updateSaleAvailability();
    updateAudio();
    if (dealFrom) motion.deal(dealFrom, nodes.hand, nodes.deck, { incomingDelay });
  }

  function replayAnimation(node, css) {
    node.classList.remove(css);
    void node.offsetWidth;
    node.classList.add(css);
  }

  function interruptSettlement() {
    if (nodes['table-sparks'].firstChild) nodes['table-sparks'].replaceChildren();
    nodes['motion-labels'].replaceChildren();
    table.classList.remove('scoring', 'paid-out');
    nodes.score.classList.remove('pop');
    cancelAnimationFrame(scoreFrame);
    if (!resolving) return;
    motion.cancel();
    resolving = false;
    clearScorePresentation();
    updateDisplayedScore(state.score);
    updateTable();
  }

  function clearScorePresentation() {
    table.classList.remove('resolving');
    ledger.classList.remove('is-resolving');
    delete table.dataset.motionPhase;
    delete ledger.dataset.scoreLane;
    nodes['score-beat'].replaceChildren();
    updateSaleAvailability();
  }

  function effectTargetFor(step) {
    if (['base','study','planetBase'].includes(step.kind)) return nodes['running-base'].parentElement;
    if (step.kind === 'planetFactor') return nodes['running-factor'].parentElement;
    if (step.kind === 'multiply') return nodes['score-meter'].querySelector('.meter-times');
    if (step.source?.startsWith('COMPANIONS.')) {
      const id = step.source.split('.')[1];
      return [...nodes.crew.children].find(card => card.dataset.sellId === id);
    }
    if (step.kind === 'seal') return nodes['played-cards'].querySelector('.card-seal')?.closest('.card');
    if (coinBeats.has(step.kind)) return nodes.coins;
    if (step.kind.startsWith('set')) {
      const set = game.SETS[step.source.split('.')[1]];
      return [...nodes.crew.children].find(card => set?.pieces.companion.includes(card.dataset.sellId));
    }
    if (step.kind === 'markBase' || step.kind.startsWith('finish')) {
      const property = step.kind === 'markBase' ? 'mark' : 'finish';
      const id = step.source.split('.')[1];
      return [...nodes['played-cards'].children].find(card => {
        const suit = game.SUITS[card.dataset.suit].label;
        const rank = game.rankLabel(Number(card.dataset.rank));
        return card.dataset[property] === id && step.label.startsWith(`${suit} ${rank} · `);
      });
    }
    if (step.kind === 'stage' || step.kind === 'bell' || step.kind === 'stageTotal') return ticket;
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
      replayAnimation(nodes.coins, 'meter-tick');
    }
  }

  function floatPoints(anchor, points, kind) {
    if (!anchor || !points) return;
    const box = anchor.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const tag = element('span', 'motion-point', points);
    tag.dataset.kind = kind;
    tag.style.left = `${Math.max(34, Math.min(document.documentElement.clientWidth - 34, box.left + box.width / 2))}px`;
    const overCard = ['card','seal','markBase','finishBase','finishFactor','finishFinal'].includes(kind);
    const y = overCard ? box.top + box.height * .62 : box.top > 44 ? box.top - 3 : box.bottom + 16;
    tag.style.top = `${y}px`;
    tag.addEventListener('animationend', () => tag.remove(), { once: true });
    nodes['motion-labels'].append(tag);
  }

  function rollScore(before, after, delay = 0) {
    const start = performance.now() + delay;
    let started = false;
    const advance = now => {
      if (now < start) {
        scoreFrame = requestAnimationFrame(advance);
        return;
      }
      if (!started) {
        started = true;
        nodes.progress.setAttribute('aria-valuenow', String(Math.min(after, state.stage.target)));
        nodes['progress-fill'].style.width = `${Math.min(100, after * 100 / state.stage.target)}%`;
      }
      const fraction = Math.max(0, Math.min(1, (now - start) / 210));
      const ease = 1 - (1 - fraction) ** 3;
      displayScoreNumber(Math.round(before + (after - before) * ease));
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
    flameTimer = setTimeout(() => delete flame.dataset.heat, heat === 'clear' ? 3600 : 2400);
  }

  function presentOutcome() {
    if (state.phase === 'shop') showMarket(!nodes.modal.open);
    else if (state.phase !== 'play' && !nodes.modal.open && !deferredDialog) showModal(state.phase);
  }

  function tallyCue(kind) {
    if (kind.startsWith('set')) return 'set';
    if (coinBeats.has(kind)) return 'coin';
    if (kind === 'multiply' || factorBeats.has(kind)) return 'factor';
    return 'score';
  }

  function reducedTallyCue(trace) {
    const applied = trace.filter(event => event.status === 'applied');
    if (applied.some(event => event.kind === 'bell')) return null;
    if (applied.some(event => event.kind.startsWith('set'))) return 'set';
    return applied.some(event => coinBeats.has(event.kind)) ? 'coin' : 'score';
  }

  function play() {
    if (portrait.matches || handReorder.active() || saleDrag.active()) return;
    if (state.phase !== 'play') {
      interruptSettlement();
      showModal(state.phase);
      return;
    }
    if (!selected.size) return;
    const from = motion.capture(nodes.hand);
    const previousScore = state.score;
    const rule = game.ruleFor(state);
    interruptSettlement();
    setScoreFire();
    const result = game.play(state, selectedForPlay());
    if (!result) return;

    selected.clear();
    shownLast = true;
    notice = '';
    save();
    const reduced = reducedMotion.matches;
    const compactCue = reduced ? reducedTallyCue(result.trace) : null;
    render({ dealFrom: from, scoreShown: reduced ? state.score : previousScore, incomingDelay: 275 });
    resolving = true;
    updateSaleAvailability();
    table.classList.toggle('resolving', !reduced);
    ledger.classList.toggle('is-resolving', !reduced);
    if (!reduced) {
      table.dataset.motionPhase = 'landing';
      resetScoreMeter(result);
      nodes['score-beat'].textContent = '结算中';
    }
    motion.settle({
      from, played: nodes['played-cards'], trace: result.trace, targets: effectTargetFor,
      land: index => sound.play('land', index),
      step: (event, index, anchor) => {
        if (event.kind === 'stageTotal') {
          const passed = state.phase === 'shop' || state.phase === 'won';
          const great = result.score >= state.stage.target * .48;
          if (passed || great) setScoreFire(passed ? 'clear' : 'great');
          if (!reduced) {
            table.dataset.motionPhase = 'banking';
            ledger.dataset.scoreLane = 'total';
            const transferred = scoreBurst(result.score, passed || rule.cardCount === result.cards.length || great);
            rollScore(event.before, event.after, transferred ? 155 : 0);
            if (passed) replayAnimation(table, 'paid-out');
            replayAnimation(table, 'scoring');
            replayAnimation(nodes.score, 'pop');
          }
          return;
        }
        if (event.kind === 'bell') sound.play('bell', rule.step);
        else if (!reduced) sound.play(tallyCue(event.kind), index);
        else if (index === 0 && compactCue) sound.play(compactCue);
        if (reduced) return;
        table.dataset.motionPhase = 'tally';
        const jump = event.after - event.before;
        const suffix = event.kind === 'multiply' ? `×${number.format(result.factor)}`
          : event.operation === 'multiply' ? `×${number.format(event.after / event.before)}`
          : jump ? `${jump > 0 ? '+' : '−'}${number.format(Math.abs(jump))}${coinBeats.has(event.kind) ? ' 金' : ''}` : '';
        updateScoreMeter(event);
        floatPoints(anchor, suffix, event.kind);
        nodes['score-beat'].replaceChildren(element('span', '', event.label), element('strong', '', suffix));
        replayAnimation(nodes['score-beat'], 'beat-pop');
      },
      done: () => {
        resolving = false;
        cancelAnimationFrame(scoreFrame);
        clearScorePresentation();
        updateDisplayedScore(state.score);
        updateTable();
        sound.play(state.phase === 'lost' ? 'loss' : state.phase !== 'play' ? 'clear' : 'finish');
        presentOutcome();
      },
    });
  }

  function scoreBurst(score, emphasis) {
    const sparks = nodes['table-sparks'];
    const float = element('span', 'score-float', `+${number.format(score)}`);
    const directions = [[-83, -30], [-52, -49], [-24, -38], [21, -48], [50, -41], [79, -25]];
    const marks = (emphasis ? directions : directions.slice(2, 4)).map(([x, y], index) => {
      const spark = element('i', 'spark', index % 2 ? '·' : '✧');
      spark.style.setProperty('--dx', `${x}px`);
      spark.style.setProperty('--dy', `${y}px`);
      return spark;
    });
    sparks.classList.toggle('emphasis', emphasis);
    const origin = nodes['played-cards'].getBoundingClientRect();
    const tally = nodes.score.getBoundingClientRect();
    if (!origin.width || !tally.width || tally.top < 0 || tally.bottom > window.innerHeight) {
      sparks.replaceChildren(float, ...marks);
      return false;
    }
    const x = origin.left + origin.width / 2;
    const y = origin.top + origin.height * .24;
    float.classList.add('score-transfer');
    float.style.left = `${x}px`;
    float.style.top = `${y}px`;
    float.style.setProperty('--score-travel-x', `${tally.left + tally.width / 2 - x}px`);
    float.style.setProperty('--score-travel-y', `${tally.top + tally.height / 2 - y}px`);
    float.addEventListener('animationend', () => float.remove(), { once: true });
    nodes['motion-labels'].append(float);
    sparks.replaceChildren(...marks);
    return true;
  }

  function discard() {
    if (portrait.matches || handReorder.active() || saleDrag.active()) return;
    const count = selected.size;
    const from = motion.capture(nodes.hand);
    const traceLength = state.pendingTrace.length;
    if (!game.swap(state, selectedForPlay())) return;
    interruptSettlement();
    motion.discard(nodes.hand, selected, nodes.deck);
    selected.clear();
    const assist = state.pendingTrace.slice(traceLength).find(step => step.kind === 'companionRedraw');
    notice = assist?.detail || `换入 ${count} 张新牌。`;
    shownLast = false;
    sound.play('discard', count);
    save();
    render({ dealFrom: from, incomingDelay: 110 });
  }

  function sort(mode) {
    if (state.phase !== 'play' || (sorting === mode && !state.handOrder.length)) return;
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
      const level = state.planetLevels[type.id] || 0;
      const planet = planetForHand.get(type.id);
      const base = type.base + (state.upgrades[type.id] || 0) * 8 + level * (planet?.base || 0);
      const factor = type.factor + level * (planet?.factor || 0);
      const name = element('th', '', type.name);
      name.scope = 'row';
      row.append(name);
      for (const value of [level || '—', base, `×${number.format(factor)}`, type.description]) row.append(element('td', '', value));
      rows.append(row);
    }
    sheet.append(header, rows);

    const topics = element('div', 'help-topics');
    for (const [title, notes, extra] of [
      ['计分与牌型', [
        '把牌型底分、牌点和额外底分相加，乘以整数倍率，再加结算分。J、Q、K、A 分别是 11、12、13、14 点。',
        '倍率 +2 会把当前倍率加 2。倍率 ×2 会让当前倍率翻倍。',
        '横拖手牌或伙伴牌时，相邻卡牌会让位。手牌和伙伴各自从左到右结算。也可以聚焦卡牌，再按 Shift + 左或右方向键移动。',
      ], sheet],
      ['车程与夜市', [
        '夜行列车主线有八段车程。每段依次停靠小站台、大站台和终点站。完成主线后可继续无尽，本站规则可在站票上查看。',
        '小站台和大站台可以跳过。跳过本站会放弃该站奖励和逛夜市的机会。终点站须达标才能进入下一段车程。',
        '在站台达标可赚金币，夜行列车还会结算利息。夜市可刷新商品、开匣三选一，或购买通行证。',
        '拖商品到购买区，拖持有卡到出售区。开匣后，把想要的牌拖到领取区。点卡面可查看效果。',
      ]],
      ['消耗牌与套装', [
        '占卜牌和星历牌都只能用一次。占卜牌按效果拖到使用区、手牌或牌组，星历牌拖到使用区，提升本局对应牌型的底分和倍率。',
        '每位伙伴都能单独生效。招募指定的两位搭档可以触发额外联动，搭档可在图鉴查看。',
      ]],
    ]) {
      const section = element('details', 'help-topic');
      const content = element('div', 'help-topic-body');
      content.append(...notes.map(paragraph));
      if (extra) content.append(extra);
      section.append(element('summary', '', title), content);
      topics.append(section);
    }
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

  const marketKinds = { companion: '伙伴', fortune: '占卜牌', planet: '星历牌', pack: '三选一', pass: '通行证' };
  const marketCategories = [
    [
      ['companions', '伙伴', ['companion']],
      ['consumables', '消耗牌', ['fortune', 'planet']],
    ],
    [
      ['packs', '牌包与通行证', ['pack', 'pass']],
    ],
  ];

  function marketEntry(offer) {
    const catalogs = { companion: game.COMPANIONS, pack: game.PACKS, pass: game.PASSES };
    return catalogs[offer.kind]?.[offer.id] || game.fortuneCard(offer.id) || offer;
  }

  function marketArt(offer) {
    const artwork = art.forEntry(offer.kind, marketEntry(offer));
    const visual = art.isProp(artwork) ? 'offer-art illustrated-art prop-art' : 'offer-art illustrated-art';
    return image(artwork, visual, '', '✦');
  }

  function setMarketVisible(visible) {
    nodes['market-host'].hidden = !visible;
    table.hidden = visible;
    nodes['hand-zone'].hidden = visible;
    playArea.classList.toggle('is-market', visible);
  }

  function showMarket(focus = true) {
    purchaseDrag.cancel();
    hideEffectTip();
    const entering = nodes['market-host'].hidden;
    const content = nodes['market-content'];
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
    if (entering) nodes['market-host'].scrollTop = marketScroll = 0;
    updateSaleAvailability();
    nodes['market-mode'].hidden = !state.endless;
    if (focus) (content.querySelector('#market-pack-title') || title).focus({ preventScroll: true });
  }

  function marketRow(css, categories, offers) {
    const row = element('div', css);
    const columns = [];
    for (const [id, name, kinds] of categories) {
      const matching = offers.filter(offer => kinds.includes(offer.kind));
      if (!matching.length) continue;
      const group = element('section', 'market-category');
      group.dataset.marketCategory = id;
      group.style.setProperty('--market-category-size', matching.length);
      const title = element('h3', 'market-category-title', name);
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
    if (showGuide && offers.some(offer => !marketBlockReason(offer))) {
      const guide = element('p', 'market-buy-guide', '拖动商品购买');
      guide.id = 'market-buy-guide';
      actions.append(guide);
    }
    const cost = game.rerollCost(state);
    const reroll = button('button-secondary', cost === null ? '刷新' : `刷新 ${cost} 金`, () => {
      purchaseDrag.cancel();
      if (!game.rerollShop(state)) return;
      sound.play('reroll');
      save();
      render();
      showMarket(false);
      (content.querySelector('#market-reroll:not(:disabled)') || content.querySelector('.shop-actions .button-primary'))?.focus({ preventScroll: true });
    });
    reroll.id = 'market-reroll';
    reroll.disabled = cost === null || state.coins < cost;
    if (cost === null) reroll.title = '当前无法刷新';
    else if (reroll.disabled) reroll.title = '金币不足';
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
    for (const row of [stock, extras]) if (row.childElementCount) shelf.append(row);
    if (!shelf.childElementCount) shelf.append(paragraph('货架已空'));
    content.append(actions, shelf);
  }

  function marketBlockReason(offer) {
    const limit = purchaseLimit(offer.kind);
    if (limit) return limit;
    if (state.coins < offer.price) return '金币不足';
    if (game.canBuy(state, offer.id)) return '';
    if (offer.kind === 'planet') return '对应牌型已满级';
    if (offer.kind === 'pack') return '牌包可选牌不足';
    return '当前无法购买';
  }

  function shopCard(offer) {
    const face = button('market-card', '');
    const price = `${offer.price} 金`;
    const blocked = marketBlockReason(offer);
    face.dataset.buyId = offer.id;
    face.toggleAttribute('data-unaffordable', Boolean(blocked));
    if (blocked) face.dataset.effectNote = blocked;
    face.setAttribute('aria-label', `${offer.name}，${price}`);
    face.append(marketArt(offer), element('span', 'market-price', price));
    const companion = offer.kind === 'companion' ? { id: offer.id, prospective: !blocked } : null;
    setEffectTip(face, `${offer.name} · ${marketKinds[offer.kind]}`, offer.description, true, game.setLinks(offer.kind, offer.id), companion);
    return face;
  }

  function quotePurchase(source) {
    if (portrait.matches || nodes.modal.open || nodes['market-host'].hidden || state.phase !== 'shop' || saleDrag.active()) return null;
    if (state.pack) {
      const id = source.dataset.packChoice;
      return state.pack.choices.includes(id) ? { id, pack: state.pack, run: state, source } : null;
    }
    const offer = state.offers.find(entry => entry.id === source.dataset.buyId);
    if (!offer || offer.sold || marketBlockReason(offer)) return null;
    return { id: offer.id, name: offer.name, price: offer.price, priceText: `${offer.price} 金`, offer, run: state, source };
  }

  function showMarketDrop(action) {
    hideEffectTip();
    if (action.pack) return useZone('拖到这里领取');
    nodes['purchase-price'].textContent = action.priceText;
    return zoneDrop(nodes['purchase-zone'], () => state === action.run && game.canBuy(state, action.id));
  }

  function commitPurchase({ id, name, price, offer, pack, run, source }, target) {
    if (portrait.matches || state !== run || !source.isConnected) return false;
    if (pack) return state.pack === pack && target === nodes['use-zone'] && finishPack(id);
    if (!state.offers.includes(offer) || target !== nodes['purchase-zone'] || !game.canBuy(state, id)) return false;
    if (!game.buy(state, id)) return false;
    sound.play(offer.kind === 'pack' ? 'pack' : 'buy');
    save();
    render();
    showMarket();
    replayAnimation(nodes.coins, 'meter-tick');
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
      setEffectTip(tile, pass.name, pass.description, true);
      tile.append(image(art.forEntry('pass', pass), '', '', '✧'), element('span', '', pass.name));
      shelf.append(tile);
    }
    return shelf;
  }

  function purchaseLimit(kind) {
    const challenge = game.CHALLENGES[state.challengeId];
    if (kind === 'companion' && challenge?.banCompanions) return '挑战禁用';
    if (kind === 'companion' && state.companions.length >= game.MAX_COMPANIONS) return '同行已满';
    if (['fortune','planet','pack'].includes(kind) && state.fortunes.length >= game.MAX_FORTUNES) return '卡袋已满';
    return '';
  }

  function enterRouteStage(stage) {
    if (!game.chooseRoute(state, stage.id)) return;
    interruptSettlement();
    selected.clear();
    shownLast = false;
    notice = '';
    sound.play('deal');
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
    showModal('route');
  }

  function closeBlindRule() {
    const note = byId('blind-select-rule-note');
    if (!note || note.hidden) return null;
    note.hidden = true;
    const current = nodes['modal-content'].querySelector('.blind-select-rule[aria-expanded=true]');
    current?.setAttribute('aria-expanded', 'false');
    return current;
  }

  function blindRouteView() {
    const stages = game.routeSchedule(state);
    const chapter = stages[0].chapter;
    modalTitle('选择下一站', state.endless ? `无尽 · 第 ${chapter} 段车程` : `第 ${chapter} 段车程`);
    const grid = element('div', 'blind-select-grid');
    const note = element('section', 'blind-select-rule-note');
    note.id = 'blind-select-rule-note';
    note.hidden = true;
    note.setAttribute('aria-live', 'polite');
    const status = { upcoming: '待进站', cleared: '已达标', skipped: '已跳过' };
    for (const stage of stages) {
      const card = element('article', 'blind-select-card');
      card.dataset.blindType = stage.blindType;
      card.dataset.status = stage.status;
      const scene = `scene-${stage.scene || stage.id}`;
      card.append(image(art.has(scene) ? scene : stage.art, 'blind-select-art', '', '◆'));
      const body = element('div', 'blind-select-content');
      const target = element('div', 'blind-select-target');
      target.title = `目标 ${number.format(stage.target)} 分`;
      target.append(element('span', '', '目标分'), element('strong', '', shortScore(stage.target)));
      body.append(element('span', 'blind-select-kind', stationNames[stage.blindType]), element('h3', '', stage.name), target);
      const actions = element('div', 'blind-select-actions');
      if (stage.status === 'open') {
        const enter = button('blind-select-enter', '进站', () => enterRouteStage(stage));
        enter.setAttribute('aria-label', `进入${stage.name}，目标 ${number.format(stage.target)} 分`);
        actions.append(enter);
      } else {
        actions.append(element('span', 'blind-select-state', status[stage.status]));
      }
      if (stage.canSkip) {
        const skip = button('blind-select-skip', '跳过', () => skipRouteStage(stage));
        skip.title = '跳过本站会放弃该站奖励和逛夜市的机会。';
        skip.setAttribute('aria-label', `跳过${stationNames[stage.blindType]}`);
        actions.append(skip);
      }
      const rule = button('blind-select-rule', '?', () => {
        if (closeBlindRule() === rule) return;
        note.replaceChildren(element('strong', '', stage.name), paragraph(stage.ruleLabel || stage.description));
        note.hidden = false;
        rule.setAttribute('aria-expanded', 'true');
        note.scrollIntoView({ block: 'nearest' });
      });
      rule.dataset.routeRule = stage.id;
      rule.setAttribute('aria-label', `查看${stage.name}规则`);
      rule.setAttribute('aria-controls', note.id);
      rule.setAttribute('aria-expanded', 'false');
      actions.append(rule);
      card.append(body, actions);
      grid.append(card);
    }
    nodes['modal-content'].append(grid, note);
  }

  function routeView() {
    if (state.mode === 'blind') return blindRouteView();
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
      render();
      showModal('route');
      return;
    }
    sound.play('deal');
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

  function oracleArt(card) {
    return image(art.forEntry(oracleKind(card), card), 'oracle-art', '', '✧');
  }

  function finishPack(id) {
    if (!game.takePack(state, id)) return false;
    sound.play(id ? 'claim' : 'click');
    save();
    render();
    showMarket();
    return true;
  }

  function packShelf() {
    const pack = game.PACKS[state.pack.id];
    const shelf = element('section', 'market-pack');
    const header = element('h3', 'market-pack-title', `${pack.name} · 三选一`);
    header.id = 'market-pack-title';
    header.tabIndex = -1;
    header.title = '拖一张到领取区';
    shelf.setAttribute('aria-labelledby', header.id);
    const cards = element('div', 'oracle-rack pack-reveal');
    for (const [index,id] of state.pack.choices.entries()) {
      const card = game.fortuneCard(id);
      const tile = element('article', 'oracle-choice pack-card');
      tile.style.setProperty('--pack-index', String(index));
      const face = button('market-card-face pack-inspect', '');
      face.dataset.packChoice = id;
      face.setAttribute('aria-label', `查看${card.name}效果`);
      face.append(oracleArt(card));
      setEffectTip(face, card.name, card.description, true, game.setLinks(oracleKind(card), id));
      tile.append(face);
      cards.append(tile);
    }
    const actions = element('div', 'market-pack-actions');
    const decline = button('utility', '不领取', () => finishPack(null));
    decline.id = 'pack-decline';
    actions.append(decline);
    shelf.append(header, cards, actions);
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
    nodes.modal.toggleAttribute('data-blind-select', view === 'route' && state.mode === 'blind');
    nodes['modal-content'].replaceChildren();
    const views = {
      help: helpView, deck: deckView, route: routeView, won: finishView, lost: finishView,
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
      : nodes.modal.dataset.view === 'route' ? 'button' : '#continue-after-win';
    return nodes['modal-content'].querySelector(first) || nodes['modal-title'];
  }

  function closeModal() {
    deferredDialog = null;
    runSetup.dismissTip(nodes['modal-content']);
    if (nodes.modal.open) nodes.modal.close();
  }

  function updateOrientation() {
    const blocked = portrait.matches;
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
    const returnToRoute = nodes.modal.dataset.view === 'route-rule' && nodes['modal-content'].querySelector('.return-to-market');
    if (returnToRoute) returnToRoute.click();
    else closeModal();
  }

  function updateMotionPreference(event) {
    if (!event.matches) return;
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
    enabled: () => state.phase === 'play' && !resolving && !portrait.matches && !nodes.modal.open && !saleDrag.active(),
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

  document.addEventListener('pointerdown', sound.unlock, { passive: true });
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
    if (nodes.modal.open || saleDrag.active() || purchaseDrag.active() || handReorder.active() ||
      event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    if (event.target.matches('input, textarea, select')) return;
    if (event.key === 'Escape' && nodes['game-menu'].open) {
      nodes['game-menu'].open = false;
      nodes['menu-toggle'].focus();
      return;
    }
    if (event.key === 'Escape' && effectTarget) {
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
      const finishingRound = resolving && state.phase !== 'play';
      interruptSettlement();
      if (finishingRound) {
        presentOutcome();
        return;
      }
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
  nodes['sort-hand'].addEventListener('click', () => sort(state.handOrder.length ? sorting : sorting === 'rank' ? 'suit' : 'rank'));
  nodes.deck.addEventListener('click', () => showModal('deck'));
  nodes['blind-tip'].addEventListener('click', () => showModal('blind'));
  document.addEventListener('burrowlanguagechange', () => {
    nodes['home-language'].value = i18n.locale;
    refreshNumberFormats();
    displayScoreNumber(displayedScore);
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
    if (runSetup.dismissTip(nodes['modal-content'])) {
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
  updateOrientation();
  if (portrait.addEventListener) portrait.addEventListener('change', updateOrientation);
  else portrait.addListener(updateOrientation);
})();
