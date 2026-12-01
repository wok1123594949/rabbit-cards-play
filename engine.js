(function (root) {
  'use strict';

  const SUITS = {
    spades: { label: '黑桃', symbol: '♠', red: false },
    hearts: { label: '红桃', symbol: '♥', red: true },
    clubs: { label: '梅花', symbol: '♣', red: false },
    diamonds: { label: '方块', symbol: '♦', red: true },
  };
  const HANDS = [
    { id: 'straightFlush', name: '同花顺', base: 76, factor: 14, description: '五张同花色且点数连续。' },
    { id: 'four', name: '四条', base: 61, factor: 12, description: '四张点数相同。' },
    { id: 'fullHouse', name: '葫芦', base: 49, factor: 11, description: '三张同点数牌加上一对。' },
    { id: 'flush', name: '同花', base: 42, factor: 10, description: '五张牌同花色。' },
    { id: 'straight', name: '顺子', base: 38, factor: 9, description: '五张点数连续。A 可以接在 K 后或 2 前。' },
    { id: 'three', name: '三条', base: 31, factor: 8, description: '三张点数相同。' },
    { id: 'twoPair', name: '两对', base: 24, factor: 7, description: '两组点数不同的对子。' },
    { id: 'pair', name: '对子', base: 16, factor: 6, description: '两张点数相同。' },
    { id: 'high', name: '高牌', base: 7, factor: 4, description: '构不成其他牌型时，所有出的牌仍然计分。' },
  ];
  const commonJs = typeof module === 'object' && module.exports;
  const rabbitBook = root.BurrowRabbits || (commonJs ? require('./rabbits.js') : null);
  const synergyBook = root.BurrowSynergy || (commonJs ? require('./synergy.js') : null);
  const expansion = root.BurrowExpansion || (commonJs ? require('./expansion.js') : null);
  const { BLINDS = [], ENDLESS_BLINDS = [], DECKS = {}, CHALLENGES = {}, MARKS = {}, FINISHES = {}, FORTUNES = {}, PLANETS = {}, PACKS = {}, PASSES = {} } = expansion || {};
  const FORTUNE_INVENTORY = { ...FORTUNES, ...PLANETS };
  const PLANETS_BY_HAND = Object.fromEntries(Object.values(PLANETS).map(card => [card.effect.value, card]));
  const COMPANIONS = rabbitBook?.byId || {};
  const STARTER_COMPANIONS = new Set(['lamplighter', 'scribe', 'astrologer', 'florist', 'ranger', 'duchess', 'player']);
  const SET_LIST = synergyBook?.sets || [];
  const SETS = Object.fromEntries(SET_LIST.map(set => [set.id, set]));
  const BELL_SCHEDULE = [5, 4, 3, 5, 4];
  const BELL_BONUS = { 3: 38, 4: 26, 5: 16 };
  const STAGES = [
    [{ id: 'fog', name: '雾灯入口', description: '第一盏灯照着湿漉漉的石板。', ruleLabel: '每手可以打出 1 至 5 张牌', target: 950, reward: 5, art: 'lantern' }],
    [
      { id: 'paper', name: '纸伞小巷', description: '商贩把红伞撑到了巷子外。', ruleLabel: '有三张红色牌时，计分底数 +12', target: 1250, reward: 5, art: 'quill', points: ({ cards }) => cards.filter(card => SUITS[card.suit].red).length >= 3 ? 12 : 0 },
      { id: 'flowers', name: '晚香花摊', description: '一束花换一盏灯。', ruleLabel: '有三张 2 至 7 时，计分底数 +20', target: 1400, reward: 8, art: 'garden', points: ({ cards }) => cards.filter(card => card.rank <= 7).length >= 3 ? 20 : 0 },
    ],
    [
      { id: 'willow', name: '柳影石桥', description: '过桥的人把五枚灯贴齐齐排开。', ruleLabel: '打满五张牌时，计分底数 +10', target: 1600, reward: 6, art: 'queen', points: ({ cards }) => cards.length === 5 ? 10 : 0 },
      { id: 'attic', name: '望月阁', description: '要上阁楼，得先抬头看月。', ruleLabel: '打出恰好三张牌时，计分底数 +38', target: 1800, reward: 9, art: 'moon', points: ({ cards }) => cards.length === 3 ? 38 : 0 },
    ],
    [
      { id: 'ink', name: '墨染长廊', description: '墙面上是往来旅人的旧牌谱。', ruleLabel: '切换牌型时，计分底数 +22', target: 1900, reward: 7, art: 'quill', points: ({ changed }) => changed ? 22 : 0 },
      { id: 'tent', name: '折光戏台', description: '台上只留三手牌，谢幕后的灯钱也更多。', ruleLabel: '只有三次出牌。同花色达三张时，计分底数 +24。', target: 2000, reward: 13, art: 'jack', hands: 3, points: ({ suitCounts }) => Math.max(...suitCounts) >= 3 ? 24 : 0 },
    ],
    [
      { id: 'gate', name: '子夜钟楼', description: '五声钟响依次要求打出 5、4、3、5、4 张牌。跟上钟声可增加计分底数。', ruleLabel: '依次打出 5、4、3、5、4 张牌可获得钟声加成。', target: 2500, reward: 0, art: 'keeper', hands: 5, clock: true },
    ],
  ];
  const STAGE_BY_ID = Object.fromEntries(STAGES.flat().map(stage => [stage.id, stage]));
  const BLIND_BY_ID = Object.fromEntries(BLINDS.flat().map(stage => [stage.id, stage]));
  const BLIND_ROUND_BY_ID = Object.fromEntries(BLINDS.flatMap((group, index) => group.map(stage => [stage.id, index + 1])));
  const ENDLESS_BY_ID = Object.fromEntries(ENDLESS_BLINDS.flat().map(stage => [stage.id, stage]));
  const HAND_BY_ID = Object.fromEntries(HANDS.map(hand => [hand.id, hand]));
  const HAND_SIZE = 8;
  const MAX_SELECTION = 5;
  const TOTAL_ROUNDS = STAGES.length;
  const BLINDS_PER_CHAPTER = 3;
  const MAX_ENDLESS_TARGET = 1_000_000_000;
  const MAX_COMPANIONS = 3;
  const MAX_FORTUNES = 3;
  const MAX_SWAPS = 4;
  const MAX_INTEREST = 5;
  const VAULT_INTEREST = 2;
  const PACK_CHOICE_COUNT = 3;
  const REROLL_COSTS = [3, 5];
  const SALE_KINDS = {
    companion: { field: 'companions', catalog: COMPANIONS },
    fortune: { field: 'fortunes', catalog: FORTUNE_INVENTORY },
  };
  const SHOP_CATALOG = { companion: COMPANIONS, fortune: FORTUNES, planet: PLANETS, pack: PACKS, pass: PASSES };
  const RETIRED_OFFER_KINDS = new Set(['relic', 'item', 'seal', 'study', 'purse']);
  const SAVE_VERSION = 2;
  const COMPARISON_VERSION = 1;
  const BUILD_RULES_VERSION = 5;
  const OPENING = ['spades-9', 'hearts-9', 'hearts-12', 'clubs-6', 'diamonds-14', 'hearts-3', 'spades-13', 'clubs-8'];

  function rankLabel(rank) {
    return { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[rank] || String(rank);
  }

  function buildDeck(deck = null) {
    return Object.keys(SUITS).flatMap(suit =>
      Array.from({ length: 13 }, (_, index) => {
        const rank = index + 2;
        const id = `${suit}-${rank}`;
        const mark = deck?.markCards?.[id];
        const finish = deck?.finishCards?.[id];
        return { id, rank, suit, seal: false, ...(mark && { mark }), ...(finish && { finish }) };
      }),
    );
  }

  function seedNumber(seed) {
    let value = 2166136261;
    for (const char of seed) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
    return value >>> 0 || 1;
  }

  function random(state, limit) {
    let value = state.rng;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    state.rng = value >>> 0;
    return Math.floor(state.rng / 4294967296 * limit);
  }

  function shuffle(state, cards) {
    const shuffled = cards.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = random(state, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function runStages(state) {
    return state.mode === 'blind' ? BLINDS : STAGES;
  }

  function totalRounds(state) {
    return runStages(state || {}).length;
  }

  function endlessStage(round) {
    const offset = round - BLINDS.length - 1;
    const chapterOffset = Math.floor(offset / BLINDS_PER_CHAPTER);
    const template = ENDLESS_BLINDS[chapterOffset % ENDLESS_BLINDS.length][offset % BLINDS_PER_CHAPTER];
    const finalTarget = BLINDS.at(-1)[0].target;
    const growth = Math.exp(chapterOffset * Math.log(1.34) + 0.004 * chapterOffset * (chapterOffset - 1));
    const target = Math.min(MAX_ENDLESS_TARGET, Math.round(finalTarget * template.target * growth));
    return { ...template, target, id: `rail-endless-${round}`, templateId: template.id,
      chapter: Math.ceil(BLINDS.length / BLINDS_PER_CHAPTER) + chapterOffset + 1 };
  }

  function stageOptions(state, round) {
    if (!Number.isSafeInteger(round) || round < 1) return [];
    const main = runStages(state);
    if (round <= main.length) return main[round - 1];
    if (state.mode === 'blind' && state.endless && ENDLESS_BLINDS.length) return [endlessStage(round)];
    return [];
  }

  function challengeFor(state) {
    return state.mode === 'blind' && state.challengeId ? CHALLENGES[state.challengeId] : null;
  }

  function hasPass(state, effect) {
    return state.passes?.some(id => PASSES[id]?.effect === effect) || false;
  }

  function passAllowed(state, pass) {
    const challenge = challengeFor(state);
    if (pass.effect === 'interest') return !challenge?.noInterest;
    if (pass.effect === 'swap') return (challenge?.swapLimit ?? MAX_SWAPS) > 2;
    return true;
  }

  function nextBlindSwaps(state) {
    return 2 + Number(hasPass(state, 'swap'));
  }

  function stageInfo(stage, state) {
    const { id, name, description, ruleLabel, target, reward, art, scene, blindType, chapter, templateId } = stage;
    const challenge = state ? challengeFor(state) : null;
    const hands = Math.max(1, (stage.hands || 4) + (challenge?.handDelta || 0));
    const goal = Math.min(MAX_ENDLESS_TARGET, Math.max(1, Math.round(target * (challenge?.targetScale || 1))));
    const clockRule = stage.clock && hands < BELL_SCHEDULE.length
      ? `本挑战的 ${hands} 声钟依次对应 ${BELL_SCHEDULE.slice(0, hands).join('、')} 张牌。`
      : ruleLabel;
    return { id, name, description, ruleLabel: clockRule, target: goal, reward, art, hands, rules: 'current',
      ...(blindType && { blindType, chapter, scene }), ...(templateId && { templateId }) };
  }

  function activeStage(state) {
    const { id } = state.stage;
    return STAGE_BY_ID[id] || BLIND_BY_ID[id] ||
      stageOptions(state, state.round).find(option => option.id === id);
  }

  function ruleFor(state) {
    const stage = activeStage(state);
    const description = stage.description;
    if (!stage.clock) {
      return { label: stage.ruleLabel, description, schedule: null, step: null, cardCount: null, bonus: null };
    }
    const schedule = BELL_SCHEDULE.slice(0, state.stage.hands);
    if (state.phase !== 'play' || !state.handsLeft) {
      return { label: state.stage.ruleLabel || stage.ruleLabel, description, schedule, step: null, cardCount: null, bonus: null };
    }
    const step = state.stage.hands - state.handsLeft;
    const cardCount = schedule[step];
    const bonus = BELL_BONUS[cardCount];
    return { label: `第 ${step + 1} 声钟响 · 出 ${cardCount} 张牌，计分底数 +${bonus}`, description, schedule, step, cardCount, bonus };
  }

  function drawCards(state, count) {
    state.hand.push(...state.draw.splice(0, count));
    if (state.handOrder?.length) state.handOrder = liveHandOrder(state.handOrder, state.hand, true);
  }

  function resetStage(state, stage) {
    state.stage = stageInfo(stage, state);
    state.score = 0;
    state.lastHand = null;
    state.last = null;
    state.payout = null;
    state.shopRerolls = 0;
    state.pack = null;
    state.offers = [];
    state.handsLeft = 0;
    state.swapsLeft = 0;
    state.swapsUsed = 0;
    state.redrawSeekUsed = false;
    state.hand = [];
    state.handOrder = [];
    state.spent = [];
  }

  function enterStage(state, stage, opening = false) {
    resetStage(state, stage);
    state.phase = 'play';
    const deck = state.mode === 'blind' ? DECKS[state.deckId] : null;
    const baseSwaps = state.round === 1 ? (deck?.startSwaps ?? 2) : nextBlindSwaps(state);
    state.handsLeft = state.stage.hands;
    state.swapsLeft = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS, baseSwaps + state.nextSwaps);
    state.nextSwaps = 0;
    state.routes = [];
    state.draw = shuffle(state, state.deck);
    if (opening) {
      for (const id of OPENING) {
        const index = state.draw.findIndex(card => card.id === id);
        state.hand.push(...state.draw.splice(index, 1));
      }
    } else {
      drawCards(state, HAND_SIZE);
    }
  }

  function newRun(seed, { tutorial = true, mode = 'classic', deckId = 'standard', challengeId = null, chooseFirst = false } = {}) {
    const label = seed == null
      ? Math.floor(Math.random() * 2176782336).toString(36).padStart(6, '0')
      : String(seed).trim().slice(0, 16);
    const normalized = label.toUpperCase() || 'WARM';
    const blind = mode === 'blind' && BLINDS.length > 0;
    const challenge = blind && knownId(CHALLENGES, challengeId) ? CHALLENGES[challengeId] : null;
    const deck = blind ? DECKS[challenge?.deckId || (knownId(DECKS, deckId) ? deckId : 'standard')] : null;
    const state = {
      version: SAVE_VERSION,
      seed: normalized,
      tutorial: tutorial !== false,
      mode: blind ? 'blind' : 'classic',
      deckId: deck?.id || 'standard',
      challengeId: challenge?.id || null,
      endless: false,
      rng: seedNumber(normalized),
      round: blind && chooseFirst === true ? 0 : 1,
      coins: deck?.coins ?? 4,
      companions: challenge?.banCompanions ? [] : (deck?.companions || ['lamplighter']).slice(),
      companionGrowth: {},
      fortunes: [],
      passes: [],
      pendingTrace: [],
      settlements: [],
      deck: buildDeck(deck),
      upgrades: {},
      planetLevels: {},
      cleared: [],
      skipped: [],
      best: 0,
      earned: 0,
      plays: 0,
      history: [],
      nextSwaps: 0,
    };
    const first = runStages(state)[0][0];
    if (state.round === 0) waitForBlind(state, first, [first]);
    else enterStage(state, first, state.tutorial);
    return state;
  }

  function liveHandOrder(order, hand, retainManual = false) {
    if (!Array.isArray(order) || !order.length) return [];
    const live = new Set(hand.map(card => card.id));
    const surviving = new Set(order.filter(id => live.has(id)));
    if (!surviving.size && !retainManual) return [];
    return [...surviving, ...[...live].filter(id => !surviving.has(id))];
  }

  function setHandOrder(state, ids) {
    if (state?.phase !== 'play' || !Array.isArray(ids)) return false;
    if (ids.length) {
      const live = new Set(state.hand.map(card => card.id));
      const proposed = new Set(ids);
      if (ids.length !== live.size || proposed.size !== live.size || [...proposed].some(id => !live.has(id))) return false;
    }
    state.handOrder = ids.slice();
    return true;
  }

  function selectedCards(state, ids) {
    if (state?.phase !== 'play' || !Array.isArray(ids) || ids.length < 1 || ids.length > MAX_SELECTION) return null;
    if (new Set(ids).size !== ids.length) return null;
    const cards = Array.from(ids, id => state.hand.find(card => card.id === id));
    return cards.every(Boolean) ? cards : null;
  }

  function setLinks(kind, id) {
    return kind === 'companion' ? SET_LIST.filter(set => set.pieces.companion.includes(id)) : [];
  }

  function setProgress(state, setId) {
    const set = knownId(SETS, setId) ? SETS[setId] : null;
    const companion = set?.pieces.companion.filter(id => state?.companions?.includes(id)).length || 0;
    return { pieces: companion, companion };
  }

  // Only inputs read by preview are retained. The rest of the deck, market and run are unnecessary.
  function captureComparison(state, cards) {
    const { id, rules, hands, target } = state.stage;
    return {
      version: COMPARISON_VERSION,
      buildRules: BUILD_RULES_VERSION,
      stage: { id, rules, hands, target },
      mode: state.mode,
      deckId: state.deckId,
      challengeId: state.challengeId,
      endless: state.endless,
      round: state.round,
      cards: cards.map(card => ({ ...card })),
      companions: state.companions.slice(),
      companionGrowth: { ...state.companionGrowth },
      upgrades: { ...state.upgrades },
      planetLevels: { ...state.planetLevels },
      coins: state.coins,
      score: state.score,
      lastHand: state.lastHand,
      handsLeft: state.handsLeft,
      swapsLeft: state.swapsLeft,
      pendingTrace: state.pendingTrace.map(step => ({ ...step })),
    };
  }

  function comparisonContext(state, ids) {
    if (!state) return null;
    const cards = selectedCards(state, ids);
    return cards ? captureComparison(state, cards) : null;
  }

  function compare(snapshot, options = {}) {
    if (!validComparison(snapshot) || !options || typeof options !== 'object' || Array.isArray(options)) return null;
    if (Object.keys(options).some(key => key !== 'companions')) return null;
    const { companions = snapshot.companions } = options;
    if (!validSubset(companions, snapshot.companions)) return null;
    const state = {
      ...snapshot,
      phase: 'play',
      hand: snapshot.cards.map(card => ({ ...card })),
      companions: snapshot.companions.filter(id => companions.includes(id)),
      companionGrowth: Object.fromEntries(Object.entries(snapshot.companionGrowth).filter(([id]) => companions.includes(id))),
    };
    return preview(state, state.hand.map(card => card.id));
  }

  function validSubset(selected, original) {
    return Array.isArray(selected) && new Set(selected).size === selected.length && selected.every(id => original.includes(id));
  }

  function getCategory(cards, suitCounts) {
    const ranks = new Map();
    for (const card of cards) ranks.set(card.rank, (ranks.get(card.rank) || 0) + 1);
    const counts = [...ranks.values()].sort((a, b) => b - a);
    const numbers = [...ranks.keys()].sort((a, b) => a - b);
    const flush = cards.length === 5 && suitCounts.includes(5);
    const wheel = numbers.join(',') === '2,3,4,5,14';
    const straight = numbers.length === 5 && (numbers[4] - numbers[0] === 4 || wheel);
    if (straight && flush) return HAND_BY_ID.straightFlush;
    if (counts[0] === 4) return HAND_BY_ID.four;
    if (counts[0] === 3 && counts[1] === 2) return HAND_BY_ID.fullHouse;
    if (flush) return HAND_BY_ID.flush;
    if (straight) return HAND_BY_ID.straight;
    if (counts[0] === 3) return HAND_BY_ID.three;
    if (counts[0] === 2 && counts[1] === 2) return HAND_BY_ID.twoPair;
    if (counts[0] === 2) return HAND_BY_ID.pair;
    return HAND_BY_ID.high;
  }

  function traceStep(kind, label, detail, source, before, after, unit = '分', status = 'applied') {
    return { kind, label, detail, source, before, after, unit, status };
  }

  function traceSource(reference) {
    if (typeof reference !== 'string') return null;
    const [group, id, member] = reference.split('.');
    let file = 'engine.js';
    let code;
    if (group === 'COMPANIONS' && ['points', 'grow', 'seek'].includes(member) && knownId(COMPANIONS, id)) {
      const companion = COMPANIONS[id];
      file = 'rabbits.js';
      if (typeof companion[member] === 'function') code = companion.sourceCode || companion[member].toString();
    } else if (group === 'SETS' && (member === 'tier2' || member === 'tier3') && knownId(SETS, id)) {
      const tier = SETS[id].tiers.find(candidate => `tier${candidate.pieces}` === member);
      file = 'synergy.js';
      code = tier?.amount.toString();
    } else if ((group === 'MARKS' || group === 'FINISHES') && member === 'amount') {
      const table = group === 'MARKS' ? MARKS : FINISHES;
      file = 'expansion.js';
      code = Object.hasOwn(table, id) ? table[id].amount.toString() : null;
    } else if (['STAGE_BY_ID', 'BLIND_BY_ID', 'ENDLESS_BY_ID'].includes(group) && member === 'points') {
      const table = { STAGE_BY_ID, BLIND_BY_ID, ENDLESS_BY_ID }[group];
      if (group === 'BLIND_BY_ID' || group === 'ENDLESS_BY_ID') file = 'expansion.js';
      code = Object.hasOwn(table, id) ? table[id].points?.toString() : null;
    } else if (group === 'HAND_BY_ID' && Object.hasOwn(HAND_BY_ID, id) && (member === 'base' || member === 'factor')) {
      code = `${member}: ${HAND_BY_ID[id][member]}`;
    } else if (group === 'PLANETS' && (member === 'base' || member === 'factor') && Object.hasOwn(PLANETS, id)) {
      file = 'expansion.js';
      code = `${member}: ${PLANETS[id][member]}`;
    } else if (group === 'useFortune' && Object.hasOwn(FORTUNE_INVENTORY, id)) {
      code = useFortune.toString();
    } else if (reference === 'ruleFor') {
      code = ruleFor.toString();
    } else if (reference === 'compare') {
      code = compare.toString();
    } else {
      const previewLines = {
        'preview.cardPoints': ["add('card'", 'const cardPoints ='],
        'preview.seals': ['const seals =', "addEffect('seal'"],
        'preview.product': ['const product ='],
        'preview.stageTotal': ['const stageTotal ='],
        'preview.scoreFloor': ['const score = Math.max('],
      };
      const upgrade = group === 'state' && id === 'upgrades' && Object.hasOwn(HAND_BY_ID, member);
      const matchingLines = upgrade ? ['const studyLevel =', "add('study'"] : Object.hasOwn(previewLines, reference) ? previewLines[reference] : null;
      if (matchingLines) code = preview.toString().split('\n').filter(line => matchingLines.some(fragment => line.includes(fragment))).map(line => line.trim()).join('\n');
    }
    return code ? { file, symbol: reference, code } : null;
  }

  function setContributions(state, strategy, activeCompanions) {
    if (state.companions.length < 2) return [];
    const context = { ...strategy, activeCompanions };
    const contributions = [];
    for (const set of SET_LIST) {
      const { pieces } = setProgress(state, set.id);
      for (const tier of set.tiers) {
        if (pieces < tier.pieces) continue;
        contributions.push({ lane: tier.lane, label: set.name, detail: tier.description,
          source: `SETS.${set.id}.tier${tier.pieces}`, amount: tier.amount(context) });
      }
    }
    return contributions;
  }

  function preview(state, ids) {
    const cards = selectedCards(state, ids);
    if (!cards) return null;

    const suitNames = Object.keys(SUITS);
    const suitCounts = suitNames.map(suit => cards.filter(card => card.suit === suit).length);
    const colors = new Set(cards.map(card => SUITS[card.suit].red));
    const hand = getCategory(cards, suitCounts);
    const changed = state.lastHand !== null && state.lastHand !== hand.id;
    const firstHand = state.handsLeft === state.stage.hands;
    const context = { cards, colors, suitCounts, changed, firstHand };
    const stage = activeStage(state);
    const trace = state.pendingTrace.map(step => ({ ...step }));
    const effects = [];
    let points = 0;

    function add(kind, label, detail, source, amount) {
      const before = points;
      points += amount;
      trace.push(traceStep(kind, label, detail, source, before, points, '分', amount ? 'applied' : 'skipped'));
    }

    function addEffect(kind, label, detail, source, amount) {
      add(kind, label, detail, source, amount);
      if (amount !== 0) effects.push({ label, amount });
    }

    add('base', `${hand.name}底分`, hand.description, `HAND_BY_ID.${hand.id}.base`, hand.base);
    const studyLevel = state.upgrades[hand.id] || 0;
    if (studyLevel) {
      add('study', '牌谱升级', `已购买 ${studyLevel} 份对应牌谱，每份增加 8 底分。`, `state.upgrades.${hand.id}`, studyLevel * 8);
    }
    const planet = PLANETS_BY_HAND[hand.id];
    const planetLevel = state.planetLevels?.[hand.id] || 0;
    if (planet && planetLevel) {
      add('planetBase', planet.name, `${hand.name}的星图为 ${planetLevel} 级，每级增加 ${planet.base} 底分。`, `PLANETS.${planet.id}.base`, planet.base * planetLevel);
    }
    const base = points;

    for (const card of cards) {
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      add('card', name, `这张出牌贡献 ${card.rank} 点。`, 'preview.cardPoints', card.rank);
    }
    const cardPoints = points - base;
    const seals = cards.filter(card => card.seal).length;
    const bell = stage.clock ? ruleFor(state) : null;
    const bellMatched = bell !== null && cards.length === bell.cardCount;
    const redCount = suitCounts[1] + suitCounts[3];
    const strategy = {
      ...context,
      suitCounts: Object.fromEntries(suitNames.map((suit, index) => [suit, suitCounts[index]])),
      hand, redCount, blackCount: cards.length - redCount, lastHand: state.lastHand,
      firstHand, handsLeft: state.handsLeft, swapsLeft: state.swapsLeft,
      planetLevel, stationPlays: state.stage.hands - state.handsLeft,
      round: state.round, currentScore: state.score, target: state.stage.target, coins: state.coins,
      companionCount: state.companions.length, seals,
      atBellTower: Boolean(stage.clock || stage.id === 'gate'), bellMatched, bellCardCount: bell?.cardCount ?? null, cardPoints,
    };
    const companionGrowth = { ...state.companionGrowth };
    const growthSteps = [];
    const companions = state.companions.map(id => {
      const { lane, name: label, description: detail, points: evaluate, grow, growthCap = 0 } = COMPANIONS[id];
      const growth = companionGrowth[id] ?? 0;
      const companionContext = { ...strategy, growth };
      const amount = evaluate(companionContext);
      if (grow) {
        const after = Math.min(growthCap, growth + grow(companionContext));
        if (after > growth) companionGrowth[id] = after;
        growthSteps.push(traceStep('companionGrowth', label, detail, `COMPANIONS.${id}.grow`, growth, after, '次', after > growth ? 'pending' : 'skipped'));
      }
      return { id, lane, label, detail, source: `COMPANIONS.${id}.points`, amount };
    });
    const activeCompanions = new Set(companions.filter(({ lane, amount }) => lane !== 'redraw' && amount > 0).map(({ id }) => id));
    for (const { label, detail, source, amount } of companions.filter(({ lane }) => lane === 'base')) {
      addEffect('companion', label, detail, source, amount);
    }
    addEffect('seal', '灯印', `打出了 ${seals} 张带灯印的牌，每张增加 11 底分。`, 'preview.seals', seals * 11);
    const cardEffects = cards.flatMap(card => {
      const entries = [MARKS[card.mark], FINISHES[card.finish]].filter(Boolean);
      const cardContext = { card, cards, changed, firstHand, hand, redCount, blackCount: cards.length - redCount };
      return entries.map(effect => ({
        effect, amount: effect.amount(cardContext),
        label: `${SUITS[card.suit].label} ${rankLabel(card.rank)} · ${effect.name}`,
        group: effect.id === card.mark ? 'MARKS' : 'FINISHES',
      }));
    });
    for (const { effect, amount, label, group } of cardEffects.filter(entry => entry.effect.lane === 'base')) {
      addEffect(group === 'MARKS' ? 'markBase' : 'finishBase', label, effect.description, `${group}.${effect.id}.amount`, amount);
    }

    if (stage.points) {
      const stageSource = stage.templateId ? 'ENDLESS_BY_ID' : stage.blindType ? 'BLIND_BY_ID' : 'STAGE_BY_ID';
      addEffect('stage', stage.name, stage.ruleLabel, `${stageSource}.${stage.templateId || stage.id}.points`, stage.points(context));
    } else if (bell) {
      addEffect('bell', '钟声', `本手钟声要求 ${bell.cardCount} 张牌，实际打出 ${cards.length} 张。`, 'ruleFor', bellMatched ? bell.bonus : 0);
    }
    const sets = setContributions(state, strategy, activeCompanions);
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'base')) {
      addEffect('setBase', label, detail, source, amount);
    }
    const bonus = points - base - cardPoints;

    let factor = hand.factor;
    if (planet && planetLevel) {
      const before = factor;
      factor += planet.factor * planetLevel;
      trace.push(traceStep('planetFactor', planet.name, `每级星图增加 ${planet.factor} 倍率。`, `PLANETS.${planet.id}.factor`, before, factor, '倍'));
    }
    for (const { effect, amount, label } of cardEffects.filter(entry => entry.effect.lane === 'factor')) {
      const before = factor;
      factor += amount;
      trace.push(traceStep('finishFactor', label, effect.description, `FINISHES.${effect.id}.amount`, before, factor, '倍', amount ? 'applied' : 'skipped'));
    }
    for (const { lane, label, detail, source, amount } of companions.filter(({ lane }) => lane === 'factor' || lane === 'times')) {
      const before = factor;
      const operation = lane === 'times' ? 'multiply' : 'add';
      if (amount) factor = lane === 'times' ? factor * amount : factor + amount;
      trace.push({ ...traceStep('companionFactor', label, detail, source, before, factor, '倍', amount ? 'applied' : 'skipped'), operation });
    }
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'factor')) {
      const before = factor;
      factor += amount;
      trace.push(traceStep('setFactor', label, detail, source, before, factor, '倍', amount ? 'applied' : 'skipped'));
    }
    const product = points * factor;
    trace.push(traceStep('multiply', '牌型倍率', `计分底数乘以 ${factor}。`, 'preview.product', points, product));
    let finalPoints = product;
    for (const { effect, amount, label } of cardEffects.filter(entry => entry.effect.lane === 'final')) {
      const before = finalPoints;
      finalPoints += amount;
      trace.push(traceStep('finishFinal', label, effect.description, `FINISHES.${effect.id}.amount`, before, finalPoints, '分', amount ? 'applied' : 'skipped'));
    }
    for (const { label, detail, source, amount } of companions.filter(({ lane }) => lane === 'final')) {
      const before = finalPoints;
      finalPoints += amount;
      trace.push(traceStep('companionFinal', label, detail, source, before, finalPoints, '分', amount ? 'applied' : 'skipped'));
    }
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'final')) {
      const before = finalPoints;
      finalPoints += amount;
      trace.push(traceStep('setFinal', label, detail, source, before, finalPoints, '分', amount ? 'applied' : 'skipped'));
    }
    const finalBonus = finalPoints - product;
    const score = Math.max(0, finalPoints);
    if (score !== finalPoints) trace.push(traceStep('scoreFloor', '最低得分', '一手牌的最低得分是 0 分。', 'preview.scoreFloor', finalPoints, score));
    let coinsAfter = state.coins;
    for (const { effect, amount, label } of cardEffects.filter(entry => entry.effect.lane === 'coins')) {
      const before = coinsAfter;
      coinsAfter += amount;
      trace.push(traceStep('markCoins', label, effect.description, `MARKS.${effect.id}.amount`, before, coinsAfter, '枚', amount ? 'applied' : 'skipped'));
    }
    for (const { label, detail, source, amount } of companions.filter(({ lane }) => lane === 'coins')) {
      const before = coinsAfter;
      coinsAfter += amount;
      trace.push(traceStep('companionCoins', label, detail, source, before, coinsAfter, '枚', amount ? 'applied' : 'skipped'));
    }
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'coins')) {
      const before = coinsAfter;
      coinsAfter += amount;
      trace.push(traceStep('setCoins', label, detail, source, before, coinsAfter, '枚', amount ? 'applied' : 'skipped'));
    }
    const coinGain = coinsAfter - state.coins;
    const stageTotal = state.score + score;
    trace.push(...growthSteps);
    trace.push(traceStep('stageTotal', '本站累计得分', `本手得 ${score} 分，本站目标为 ${state.stage.target} 分。`, 'preview.stageTotal', state.score, stageTotal, '分', 'pending'));

    return { hand, score, base, cardPoints, bonus, factor, finalBonus, effects, cards, trace, stageTotal,
      coinGain, coinsAfter, companionGrowth, floorApplied: score !== finalPoints };
  }

  function commitCards(state, cards) {
    const chosen = new Set(cards.map(card => card.id));
    state.hand = state.hand.filter(card => !chosen.has(card.id));
    state.spent.push(...cards);
    drawCards(state, cards.length);
  }

  function consumableAllowed(state, card) {
    const { type, value } = card.effect;
    if (type === 'planet') return (state.planetLevels[value] || 0) < 3;
    if (type === 'swap') return (challengeFor(state)?.swapLimit ?? MAX_SWAPS) > 2;
    return true;
  }

  function packPool(state, pack) {
    const pool = pack.pool === 'planet' ? PLANETS : pack.pool === 'fortune' ? FORTUNES : FORTUNE_INVENTORY;
    return Object.values(pool).filter(card => consumableAllowed(state, card));
  }

  function packChoices(state, pack) {
    const pool = shuffle(marketRng(state, pack.id), packPool(state, pack));
    const choices = pool.slice(0, PACK_CHOICE_COUNT);
    if (pack.pool === 'mixed' && choices.length === PACK_CHOICE_COUNT) {
      const isPlanet = card => card.effect.type === 'planet';
      if (choices.every(isPlanet)) choices[PACK_CHOICE_COUNT - 1] = pool.find(card => !isPlanet(card)) || choices.at(-1);
      if (!choices.some(isPlanet)) choices[PACK_CHOICE_COUNT - 1] = pool.find(isPlanet) || choices.at(-1);
    }
    return choices.map(card => card.id);
  }

  function companionOffer(piece, sold = false) {
    const { id, name, description, art, family, price } = piece;
    return { id, kind: 'companion', name, description, art, ...(family && { family }), price, sold };
  }

  function flexibleOffers(state, excluded = new Set()) {
    const offers = [];
    const challenge = challengeFor(state);
    const companionAllowed = card => !challenge?.banCompanions && !state.companions.includes(card.id) && !excluded.has(card.id);
    const pool = Object.values(COMPANIONS).filter(companionAllowed);
    const firstBlindShop = state.mode === 'blind' && state.cleared.length === 1 && !state.shopRerolls;
    const starterStock = state.mode === 'classic' || firstBlindShop;
    const market = marketRng(state, 'rabbits');
    let companions;
    if (starterStock) {
      const classic = pool.filter(card => STARTER_COMPANIONS.has(card.id));
      const advanced = pool.filter(card => !STARTER_COMPANIONS.has(card.id));
      const classicRng = state.companions.length < MAX_COMPANIONS ? state : marketRng(state, 'classic');
      const shuffledClassic = shuffle(classicRng, classic);
      const shuffledAdvanced = shuffle(market, advanced);
      companions = [...shuffledClassic.slice(0, 2), ...shuffledAdvanced.slice(0, 2)];
      if (firstBlindShop && state.companions.length < MAX_COMPANIONS) {
        const affordable = [...shuffledClassic, ...shuffledAdvanced].filter(card => card.price <= state.coins &&
          !card.grow && ['base', 'factor', 'times', 'final'].includes(card.lane));
        const starter = affordable.find(card => card.id === 'lamplighter') || affordable.find(card => card.beginner ||
          (card.lane === 'base' && card.price <= 5 && ['any', 'first', 'formed', 'pairShort', 'run3'].includes(card.trigger))) || affordable[0];
        if (starter && !companions.includes(starter)) companions[0] = starter;
      }
    } else {
      companions = shuffle(market, pool).slice(0, 4);
    }
    for (const companion of companions) offers.push(companionOffer(companion));
    if (state.mode === 'blind') {
      const available = Object.values(FORTUNES).filter(card => !excluded.has(card.id) && consumableAllowed(state, card));
      for (const fortune of shuffle(marketRng(state, 'fortunes'), available).slice(0, 2)) {
        const { id, name, description, art, price, target } = fortune;
        offers.push({ id, name, description, art, price, target, kind: 'fortune', sold: false });
      }
      const eligiblePlanets = Object.values(PLANETS).filter(card => !excluded.has(card.id) && consumableAllowed(state, card));
      const planet = shuffle(marketRng(state, 'planets'), eligiblePlanets)[0];
      if (planet) {
        const { id, name, description, art, price, target } = planet;
        offers.push({ id, name, description, art, price, target, kind: 'planet', sold: false });
      }
    }
    return offers;
  }

  function makeOffers(state) {
    const offers = flexibleOffers(state);
    if (state.mode === 'blind') {
      const packs = Object.values(PACKS).filter(pack => packPool(state, pack).length >= PACK_CHOICE_COUNT);
      const passes = Object.values(PASSES).filter(pass => passAllowed(state, pass) && !state.passes.includes(pass.id));
      const pack = shuffle(marketRng(state, 'packs'), packs)[0];
      const pass = shuffle(marketRng(state, 'passes'), passes)[0];
      if (pack) offers.push({ ...pack, kind: 'pack', sold: false });
      if (pass) offers.push({ ...pass, kind: 'pass', sold: false });
    }
    return offers;
  }

  function marketRng(state, group) {
    const reroll = state.shopRerolls ? `:${state.shopRerolls}` : '';
    return { rng: seedNumber(`${state.seed}:${state.stage.id}:${group}${reroll}`) };
  }

  function rerollCost(state) {
    const base = REROLL_COSTS[state.shopRerolls];
    if (state.mode !== 'blind' || state.phase !== 'shop' || state.pack || base === undefined) return null;
    return Math.max(1, base - Number(hasPass(state, 'reroll')));
  }

  function rerollShop(state) {
    const cost = rerollCost(state);
    if (cost === null || state.coins < cost) return false;
    const rotating = new Set(['companion', 'fortune', 'planet']);
    const excluded = new Set(state.offers.filter(offer => rotating.has(offer.kind)).map(offer => offer.id));
    state.shopRerolls++;
    state.coins -= cost;
    state.offers = [...flexibleOffers(state, excluded), ...state.offers.filter(offer => !rotating.has(offer.kind))];
    return true;
  }

  function stagePayout(state) {
    const base = state.stage.reward;
    const unusedHands = state.handsLeft;
    const paysInterest = state.mode === 'blind' && !challengeFor(state)?.noInterest;
    const cap = MAX_INTEREST + (hasPass(state, 'interest') ? VAULT_INTEREST : 0);
    const interest = paysInterest ? Math.min(cap, Math.floor(state.coins / 7)) : 0;
    return { base, unusedHands, interest, total: base + unusedHands + interest };
  }

  function play(state, ids) {
    if (state.handsLeft < 1) return false;
    const result = preview(state, ids);
    if (!result) return false;
    const comparison = captureComparison(state, result.cards);
    commitCards(state, result.cards);
    state.handsLeft--;
    state.plays++;
    state.companionGrowth = { ...result.companionGrowth };
    for (const step of result.trace) {
      if (step.kind === 'companionGrowth' && step.status === 'pending') step.status = 'applied';
    }
    result.trace.at(-1).status = 'applied';
    const cards = comparison.cards;
    state.last = { ...result, cards };
    state.settlements.push({
      play: state.plays,
      round: state.round,
      stageName: state.stage.name,
      handName: result.hand.name,
      score: result.score,
      cards,
      steps: result.trace,
      comparison,
    });
    state.pendingTrace = [];
    state.lastHand = result.hand.id;
    state.score = result.stageTotal;
    state.coins = result.coinsAfter;
    state.earned += result.coinGain;
    state.best = Math.max(state.best, result.score);

    if (state.score >= state.stage.target) {
      state.cleared.push(state.stage.id);
      state.history.push({ stageId: state.stage.id, score: state.score, target: state.stage.target });
      const final = state.endless ? !stageOptions(state, state.round + 1).length : state.round === totalRounds(state);
      if (state.mode === 'blind' || !final) {
        state.payout = stagePayout(state);
        state.earned += state.payout.total;
        state.coins += state.payout.total;
      }
      if (final) {
        state.phase = 'won';
      } else {
        state.offers = makeOffers(state);
        state.phase = 'shop';
      }
    } else if (!state.handsLeft || !state.hand.length) {
      state.history.push({ stageId: state.stage.id, score: state.score, target: state.stage.target });
      state.phase = 'lost';
    }
    return result;
  }

  function swap(state, ids) {
    const cards = selectedCards(state, ids);
    if (!cards || !state.swapsLeft || state.draw.length < cards.length) return false;
    if (!state.redrawSeekUsed) seekRedraw(state, cards);
    state.swapsLeft--;
    state.swapsUsed++;
    commitCards(state, cards);
    return true;
  }

  function seekRedraw(state, selected) {
    const chosen = new Set(selected.map(card => card.id));
    const kept = state.hand.filter(card => !chosen.has(card.id));
    const candidates = state.draw.slice(0, 3);
    // Companion order takes priority, then draw order. A miss leaves the station's search available.
    for (const id of state.companions) {
      const companion = COMPANIONS[id];
      if (!companion.seek) continue;
      const ranks = companion.seek(kept, selected);
      const index = candidates.findIndex(card => ranks.includes(card.rank));
      if (index < 0) continue;
      const [card] = state.draw.splice(index, 1);
      state.draw.unshift(card);
      state.redrawSeekUsed = true;
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      state.pendingTrace.push(traceStep('companionRedraw', companion.name, `换牌找到了 ${name}。`, `COMPANIONS.${id}.seek`, 0, 1, '次'));
      return;
    }
  }

  function canAddNextSwap(state) {
    const limit = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS);
    return stageOptions(state, state.round + 1).length > 0 && nextBlindSwaps(state) + state.nextSwaps < limit;
  }

  function fortuneTarget(state, cardId) {
    const cards = state.phase === 'play' ? state.hand : state.deck;
    return cards.find(card => card.id === cardId);
  }

  function fortuneCard(id) {
    return knownId(FORTUNE_INVENTORY, id) ? FORTUNE_INVENTORY[id] : null;
  }

  function canUseFortune(state, id, cardId) {
    if (state?.mode !== 'blind' || (state.phase !== 'play' && state.phase !== 'shop') || state.pack || !state.fortunes.includes(id)) return false;
    const fortune = fortuneCard(id);
    if (!fortune) return false;
    const { type, value } = fortune.effect;
    if (fortune.target === 'card') {
      const card = fortuneTarget(state, cardId);
      return Boolean(card) && card[type] !== value;
    }
    if (cardId != null) return false;
    if (type === 'coins') return Number.isSafeInteger(state.coins + value) && Number.isSafeInteger(state.earned + value);
    if (type === 'redraw') {
      const limit = challengeFor(state)?.swapLimit;
      return state.phase === 'play' && state.swapsLeft < MAX_SWAPS && state.draw.length > 0 &&
        (limit === undefined || state.swapsUsed + state.swapsLeft < limit);
    }
    if (type === 'swap') return canAddNextSwap(state);
    if (type === 'planet') return (state.planetLevels[value] || 0) < 3;
    return false;
  }

  function useFortune(state, id, cardId, slot) {
    if (!canUseFortune(state, id, cardId)) return false;
    const position = slot === undefined ? state.fortunes.indexOf(id) : slot;
    if (!Number.isSafeInteger(position) || position < 0 || state.fortunes[position] !== id) return false;
    const fortune = fortuneCard(id);
    const { type, value } = fortune.effect;
    state.fortunes.splice(position, 1);
    let before = 0;
    let after = 0;
    let unit = '';
    let detail = fortune.description;
    if (fortune.target === 'card') {
      const card = fortuneTarget(state, cardId);
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      if (type === 'seal') {
        detail = `${name}获得灯印。`;
      } else {
        const table = type === 'mark' ? MARKS : FINISHES;
        const previous = table[card[type]];
        before = previous ? 1 : 0;
        detail = `${name}${previous ? `从${previous.name}换成` : '获得'}${table[value].name}。`;
      }
      after = 1;
      card[type] = value;
    } else if (type === 'coins') {
      before = state.coins;
      state.coins += value;
      state.earned += value;
      after = state.coins;
      unit = '枚';
    } else if (type === 'redraw') {
      before = state.swapsLeft;
      after = ++state.swapsLeft;
      unit = '次';
    } else if (type === 'swap') {
      before = state.nextSwaps;
      state.nextSwaps++;
      after = state.nextSwaps;
      unit = '次';
    } else if (type === 'planet') {
      before = state.planetLevels[value] || 0;
      after = before + 1;
      state.planetLevels[value] = after;
      detail = `${HAND_BY_ID[value].name}星图升至 ${after} 级。`;
      unit = '级';
    }
    state.pendingTrace.push(traceStep('fortune', fortune.name, detail, `useFortune.${id}`, before, after, unit));
    return true;
  }

  function purchasableOffer(state, id) {
    if (state?.phase !== 'shop' || state.pack || !Array.isArray(state.offers)) return null;
    const offer = state.offers.find(item => item?.id === id);
    if (!offer || offer.sold || !Number.isSafeInteger(offer.price) || offer.price <= 0 ||
      !Number.isSafeInteger(state.coins) || state.coins < offer.price) return null;
    const { kind } = offer;
    if (!knownId(SHOP_CATALOG, kind) || !knownId(SHOP_CATALOG[kind], id)) return null;
    const entry = SHOP_CATALOG[kind][id];
    if (kind === 'companion') {
      const available = !challengeFor(state)?.banCompanions && state.companions.length < MAX_COMPANIONS && !state.companions.includes(id);
      return available ? offer : null;
    }
    if (state.mode !== 'blind') return null;
    if (kind === 'pass') return !state.passes.includes(id) && passAllowed(state, entry) ? offer : null;
    if (state.fortunes.length >= MAX_FORTUNES) return null;
    if (kind === 'pack') return packPool(state, entry).length >= PACK_CHOICE_COUNT ? offer : null;
    return consumableAllowed(state, entry) ? offer : null;
  }

  function canBuy(state, id) {
    return Boolean(purchasableOffer(state, id));
  }

  function buy(state, id) {
    const offer = purchasableOffer(state, id);
    if (!offer) return false;
    if (offer.kind === 'companion') state.companions.push(id);
    else if (offer.kind === 'pass') state.passes.push(id);
    else if (offer.kind === 'pack') state.pack = { id, choices: packChoices(state, PACKS[id]) };
    else state.fortunes.push(id);
    state.coins -= offer.price;
    offer.sold = true;
    return true;
  }

  function takePack(state, id) {
    if (state.phase !== 'shop' || state.mode !== 'blind' || !state.pack) return false;
    if (id !== null) {
      const card = fortuneCard(id);
      if (!card || !state.pack.choices.includes(id) || state.fortunes.length >= MAX_FORTUNES || !consumableAllowed(state, card)) return false;
      state.fortunes.push(id);
    }
    state.pack = null;
    return true;
  }

  function sellPrice(kind, id) {
    if (!knownId(SALE_KINDS, kind)) return 0;
    const { catalog } = SALE_KINDS[kind];
    if (!knownId(catalog, id)) return 0;
    return Math.floor(catalog[id].price / 2);
  }

  function canSell(state, kind, id, slot, expectedInventory) {
    if ((state?.phase !== 'play' && state?.phase !== 'shop') || state.pack) return false;
    const refund = sellPrice(kind, id);
    if (!refund || !Number.isSafeInteger(slot) || slot < 0) return false;
    if (!Number.isSafeInteger(state.coins) || state.coins < 0 || !Number.isSafeInteger(state.coins + refund)) return false;
    const inventory = state[SALE_KINDS[kind].field];
    if (!Array.isArray(inventory) || inventory[slot] !== id) return false;
    if (expectedInventory === undefined) return true;
    return Array.isArray(expectedInventory) && inventory.length === expectedInventory.length &&
      inventory.every((held, index) => held === expectedInventory[index]);
  }

  function sell(state, kind, id, slot, expectedInventory) {
    if (!canSell(state, kind, id, slot, expectedInventory)) return false;
    state[SALE_KINDS[kind].field].splice(slot, 1);
    if (kind === 'companion') delete state.companionGrowth[id];
    state.coins += sellPrice(kind, id);
    return true;
  }

  function moveCompanion(state, id, position) {
    if ((state?.phase !== 'play' && state?.phase !== 'shop') || state.pack) return false;
    if (!knownId(COMPANIONS, id) || !Number.isSafeInteger(position) || position < 0) return false;
    const inventory = state.companions;
    if (!Array.isArray(inventory) || position >= inventory.length) return false;
    const from = inventory.indexOf(id);
    if (from < 0 || from === position) return false;
    inventory.splice(from, 1);
    inventory.splice(position, 0, id);
    return true;
  }

  function companionRefund(id) {
    return sellPrice('companion', id);
  }

  function sellCompanion(state, id) {
    return state?.phase === 'shop' && sell(state, 'companion', id, state.companions.indexOf(id));
  }

  function openRoutes(state, routes) {
    state.routes = routes.map(stage => stageInfo(stage, state));
    state.phase = 'route';
  }

  function waitForBlind(state, stage, routes) {
    resetStage(state, stage);
    state.draw = state.deck.slice();
    openRoutes(state, routes);
  }

  function leaveShop(state) {
    const routes = stageOptions(state, state.round + 1);
    if (state.phase !== 'shop' || state.pack || !routes.length) return false;
    openRoutes(state, routes);
    return true;
  }

  function offeredRoute(state, stageId) {
    if (state?.phase !== 'route' || !state.routes.some(option => option.id === stageId)) return null;
    return stageOptions(state, state.round + 1).find(option => option.id === stageId);
  }

  function chooseRoute(state, stageId) {
    const stage = offeredRoute(state, stageId);
    if (!stage) return false;
    state.round++;
    enterStage(state, stage, state.round === 1 && state.tutorial);
    return true;
  }

  function skippableBlind(stage) {
    return stage?.blindType === 'small' || stage?.blindType === 'big';
  }

  function skipBlind(state, stageId) {
    if (state?.mode !== 'blind') return false;
    const stage = offeredRoute(state, stageId);
    if (!skippableBlind(stage)) return false;
    const routes = stageOptions(state, state.round + 2);
    if (!routes.length) return false;
    state.round++;
    state.skipped.push(stage.id);
    waitForBlind(state, stage, routes);
    return true;
  }

  function routeSchedule(state) {
    if (state?.mode !== 'blind' || state.phase !== 'route') return [];
    const openRound = state.round + 1;
    const firstRound = Math.floor(state.round / BLINDS_PER_CHAPTER) * BLINDS_PER_CHAPTER + 1;
    const chapterRounds = Array.from({ length: BLINDS_PER_CHAPTER }, (_, index) => firstRound + index);
    return chapterRounds.flatMap(round => stageOptions(state, round).map(stage => {
      const info = stageInfo(stage, state);
      const open = round === openRound;
      let status = 'upcoming';
      if (open) status = 'open';
      else if (round < openRound) status = state.skipped.includes(stage.id) ? 'skipped' : 'cleared';
      return { ...info, round, status, canSkip: open && skippableBlind(stage) && stageOptions(state, round + 1).length > 0 };
    }));
  }

  function continueAfterWin(state) {
    if (state.phase !== 'won' || state.mode !== 'blind' || state.endless || state.round !== totalRounds(state) || !ENDLESS_BLINDS.length) return false;
    state.endless = true;
    state.phase = 'shop';
    state.offers = makeOffers(state);
    return true;
  }

  function restore(raw) {
    if (!raw || raw.version !== SAVE_VERSION || typeof raw.seed !== 'string' || !Number.isInteger(raw.rng) || raw.rng <= 0) return null;
    if (raw.tutorial !== undefined && typeof raw.tutorial !== 'boolean') return null;
    if (!['play', 'shop', 'route', 'won', 'lost'].includes(raw.phase)) return null;
    if (!validRunConfig(raw)) return null;
    const mode = raw.mode ?? 'classic';
    const deckId = raw.deckId ?? 'standard';
    const challengeId = raw.challengeId ?? null;
    const endless = raw.endless ?? false;
    const challenge = challengeFor(raw);
    const beforeFirst = mode === 'blind' && raw.phase === 'route' && raw.round === 0;
    const stages = stageOptions(raw, beforeFirst ? 1 : raw.round);
    const definition = stages.find(stage => stage.id === raw.stage?.id);
    if (!definition || raw.stage.rules !== 'current') return null;
    if ((raw.phase === 'shop' || raw.phase === 'route') && !stageOptions(raw, raw.round + 1).length) return null;
    if (raw.phase === 'won' && raw.round !== (endless ? Number.MAX_SAFE_INTEGER : totalRounds(raw))) return null;
    if (endless && raw.round === totalRounds(raw) && !['shop', 'route'].includes(raw.phase)) return null;
    const stage = stageInfo(definition, raw);
    const numeric = ['score', 'coins', 'handsLeft', 'swapsLeft', 'best', 'earned', 'plays', 'nextSwaps'];
    if (!numeric.every(key => Number.isSafeInteger(raw[key]) && raw[key] >= 0) || raw.handsLeft > stage.hands || raw.swapsLeft > MAX_SWAPS) return null;
    if (raw.phase === 'play' && !raw.handsLeft) return null;
    const swapsUsed = raw.swapsUsed ?? 0;
    const shopRerolls = raw.shopRerolls ?? 0;
    if (!Number.isSafeInteger(swapsUsed) || swapsUsed < 0 || swapsUsed + raw.swapsLeft > (challenge?.swapLimit ?? Number.MAX_SAFE_INTEGER)) return null;
    if (!Number.isInteger(shopRerolls) || shopRerolls < 0 || shopRerolls > (mode === 'blind' ? REROLL_COSTS.length : 0)) return null;
    if (raw.nextSwaps > Math.max(0, Math.min(MAX_SWAPS, challenge?.swapLimit ?? MAX_SWAPS) - 2)) return null;
    if (!Array.isArray(raw.deck) || raw.deck.length !== 52 || !raw.deck.every(validCard)) return null;
    const deck = new Map(raw.deck.map(card => [card.id, card]));
    const piles = ['hand', 'draw', 'spent'];
    if (!piles.every(key => Array.isArray(raw[key]) && raw[key].every(card => card && deck.has(card.id)))) return null;
    if (raw.hand.length > HAND_SIZE || (raw.phase === 'play' && !raw.hand.length)) return null;
    const ids = piles.flatMap(key => raw[key].map(card => card.id));
    if (ids.length !== 52 || new Set(ids).size !== 52) return null;
    if (!validLastHand(raw.lastHand)) return null;
    if (!validLoadout(raw.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS)) return null;
    const companionGrowth = raw.companionGrowth ?? {};
    const redrawSeekUsed = raw.redrawSeekUsed ?? false;
    if (!validCompanionGrowth(companionGrowth, raw.companions) || typeof redrawSeekUsed !== 'boolean' || (redrawSeekUsed && !swapsUsed)) return null;
    const fortunes = raw.fortunes ?? [];
    const passes = raw.passes ?? [];
    const pack = raw.pack ?? null;
    const savedTrace = raw.pendingTrace ?? [];
    const settlements = raw.settlements ?? [];
    if (!validInventory(fortunes, FORTUNE_INVENTORY, mode === 'blind' ? MAX_FORTUNES : 0)) return null;
    if (!validLoadout(passes, PASSES, mode === 'blind' ? Object.keys(PASSES).length : 0) || !passes.every(id => passAllowed(raw, PASSES[id]))) return null;
    if (!validTrace(savedTrace)) return null;
    const pendingTrace = savedTrace.filter(step => step.kind === 'companionRedraw' || (step.kind === 'fortune' &&
      !(step.source === 'useFortune.fortune-ember' && step.unit === '格') &&
      !(step.source === 'useFortune.fortune-note' && step.unit === '级')));
    if (mode !== 'blind' && pendingTrace.some(step => step.kind === 'fortune')) return null;
    const redrawSteps = pendingTrace.filter(step => step.kind === 'companionRedraw');
    if (redrawSteps.length && (redrawSteps.length !== 1 || !redrawSeekUsed || raw.phase !== 'play')) return null;
    if (!Array.isArray(settlements) || !settlements.every(validSettlement)) return null;
    const planetLevels = raw.planetLevels ?? {};
    if (!validUpgrades(raw.upgrades) || !validUpgradeLevels(planetLevels, mode === 'blind' ? PLANETS_BY_HAND : {})) return null;
    if (!['cleared', 'history', 'routes', 'offers'].every(key => Array.isArray(raw[key]))) return null;
    if (!raw.cleared.every(id => knownStageId(id, raw))) return null;
    if (!raw.history.every(item => item && knownStageId(item.stageId, raw) && Number.isSafeInteger(item.score) && Number.isSafeInteger(item.target))) return null;
    const skipped = raw.skipped === undefined ? [] : raw.skipped;
    const skippedRounds = validSkippedRounds(raw, skipped);
    if (!skippedRounds || settlements.some(entry => skippedRounds.has(entry.round))) return null;
    const offers = raw.offers.filter(offer => !RETIRED_OFFER_KINDS.has(offer?.kind));
    if (!offers.every(validOffer) || (raw.last !== null && !validResult(raw.last))) return null;
    const routes = raw.phase === 'route' ? stageOptions(raw, raw.round + 1) : [];
    if ((raw.phase === 'route' && !routes.length) || raw.routes.length !== routes.length ||
      routes.some(option => !raw.routes.some(item => item?.id === option.id))) return null;
    const payout = raw.payout ?? (mode === 'classic' && ['shop', 'route'].includes(raw.phase) ? stagePayout({ ...raw, stage }) : null);
    if (payout !== null && !validPayout(payout, raw)) return null;
    if (beforeFirst && (raw.cleared.length || raw.history.length || raw.plays || settlements.length)) return null;
    if (beforeFirst || skippedRounds.has(raw.round)) {
      if (raw.phase !== 'route' || raw.score || raw.handsLeft || raw.swapsLeft || swapsUsed || raw.hand.length || raw.spent.length || offers.length || raw.last !== null || payout !== null) return null;
    }
    const handOrder = liveHandOrder(raw.handOrder, raw.hand);
    const { relics, items, armedItem, lantern, ...saved } = raw;
    const state = { ...saved, tutorial: raw.tutorial ?? true, mode, deckId, challengeId, endless, fortunes, passes, pack, pendingTrace, planetLevels, handOrder, skipped, companionGrowth, redrawSeekUsed,
      swapsUsed, shopRerolls, payout, offers: offers.map(restoreOffer), last: restoreResult(raw.last),
      settlements: settlements.map(restoreSettlement), stage, routes: routes.map(option => stageInfo(option, raw)) };
    if (pack !== null && !validPack(state)) return null;
    for (const key of piles) state[key] = raw[key].map(card => deck.get(card.id));
    return state;
  }

  function validCard(card) {
    return card && typeof card.suit === 'string' && Object.hasOwn(SUITS, card.suit) && Number.isInteger(card.rank) && card.rank >= 2 && card.rank <= 14
      && card.id === `${card.suit}-${card.rank}` && typeof card.seal === 'boolean'
      && (card.mark === undefined || knownId(MARKS, card.mark)) && (card.finish === undefined || knownId(FINISHES, card.finish));
  }

  function validLastHand(id) {
    return id === null || (typeof id === 'string' && Object.hasOwn(HAND_BY_ID, id));
  }

  function knownId(catalog, id) {
    return typeof id === 'string' && Object.hasOwn(catalog, id);
  }

  function knownStageId(id, state) {
    if (state.mode !== 'blind') return knownId(STAGE_BY_ID, id);
    if (knownId(BLIND_BY_ID, id)) return true;
    if (typeof id !== 'string' || !state.endless || !id.startsWith('rail-endless-')) return false;
    const round = Number(id.slice('rail-endless-'.length));
    return Number.isSafeInteger(round) && round > totalRounds(state) && round <= state.round && id === `rail-endless-${round}`;
  }

  function validSkippedRounds(state, skipped) {
    if (!Array.isArray(skipped) || (state.mode !== 'blind' && skipped.length)) return null;
    const rounds = new Set();
    if (!skipped.length) return rounds;
    const played = new Set([...state.cleared, ...state.history.map(entry => entry.stageId)]);
    let previous = 0;
    for (const id of skipped) {
      if (!knownStageId(id, state) || played.has(id)) return null;
      const round = BLIND_ROUND_BY_ID[id] ?? Number(id.slice('rail-endless-'.length));
      if (round <= previous || round > state.round || !skippableBlind(stageOptions(state, round).find(stage => stage.id === id))) return null;
      rounds.add(round);
      previous = round;
    }
    return rounds;
  }

  function validRunConfig(state) {
    const { mode = 'classic', deckId = 'standard', challengeId = null, endless = false } = state;
    if (typeof endless !== 'boolean') return false;
    if (mode === 'classic') return deckId === 'standard' && challengeId === null && !endless;
    if (mode !== 'blind' || !knownId(DECKS, deckId)) return false;
    if (endless && (!ENDLESS_BLINDS.length || state.round < totalRounds(state))) return false;
    return challengeId === null || (knownId(CHALLENGES, challengeId) && CHALLENGES[challengeId].deckId === deckId);
  }

  function validPayout(value, state) {
    const interestCap = MAX_INTEREST + (hasPass(state, 'interest') ? VAULT_INTEREST : 0);
    return value && ['base', 'unusedHands', 'interest', 'total'].every(key => Number.isSafeInteger(value[key]) && value[key] >= 0)
      && value.interest <= interestCap && value.total === value.base + value.unusedHands + value.interest;
  }

  function validUpgrades(upgrades) {
    return validUpgradeLevels(upgrades, HAND_BY_ID);
  }

  function validUpgradeLevels(upgrades, catalog) {
    return upgrades && typeof upgrades === 'object' && !Array.isArray(upgrades) &&
      Object.entries(upgrades).every(([id, count]) => Object.hasOwn(catalog, id) && Number.isInteger(count) && count >= 0 && count <= 3);
  }

  function validLoadout(ids, catalog, max) {
    return validInventory(ids, catalog, max) && new Set(ids).size === ids.length;
  }

  function validCompanionGrowth(growth, companions) {
    return growth && typeof growth === 'object' && !Array.isArray(growth) &&
      Object.entries(growth).every(([id, count]) => companions.includes(id) && COMPANIONS[id].grow &&
        Number.isSafeInteger(count) && count >= 0 && count <= COMPANIONS[id].growthCap);
  }

  function validInventory(ids, catalog, max) {
    return Array.isArray(ids) && ids.length <= max && ids.every(id => knownId(catalog, id));
  }

  function validOffer(offer) {
    if (!offer || !knownId(SHOP_CATALOG, offer.kind) || !knownId(SHOP_CATALOG[offer.kind], offer.id)) return false;
    return ['id', 'name', 'description', 'art'].every(key => typeof offer[key] === 'string') &&
      Number.isSafeInteger(offer.price) && offer.price > 0 && typeof offer.sold === 'boolean';
  }

  function restoreOffer(offer) {
    if (offer.kind === 'companion') return { ...companionOffer(COMPANIONS[offer.id], offer.sold), price: offer.price };
    const { name, description, target } = SHOP_CATALOG[offer.kind][offer.id];
    return { ...offer, name, description, ...(target && { target }) };
  }

  function validPack(state) {
    const { id, choices } = state.pack;
    if (state.mode !== 'blind' || state.phase !== 'shop' || state.fortunes.length >= MAX_FORTUNES || !knownId(PACKS, id)) return false;
    if (!state.offers.some(offer => offer.kind === 'pack' && offer.id === id && offer.sold)) return false;
    if (!validLoadout(choices, FORTUNE_INVENTORY, PACK_CHOICE_COUNT) || choices.length !== PACK_CHOICE_COUNT) return false;
    const expected = packChoices(state, PACKS[id]);
    return choices.every((choice, index) => choice === expected[index]);
  }

  function validResult(result) {
    return result && typeof result.hand?.id === 'string' && validLastHand(result.hand.id) && typeof result.hand.name === 'string' &&
      ['score', 'base', 'cardPoints', 'bonus', 'factor'].every(key => Number.isSafeInteger(result[key])) &&
      Array.isArray(result.cards) && result.cards.every(validCard) && Array.isArray(result.effects) &&
      result.effects.every(effect => effect && typeof effect.label === 'string' && Number.isSafeInteger(effect.amount)) &&
      (result.trace === undefined || validTrace(result.trace));
  }

  function restoreResult(result) {
    if (result === null) return null;
    const { lightBonus, lightUsed, chargeGain, lanternAfter, ...saved } = result;
    return saved;
  }

  function validTrace(trace) {
    return Array.isArray(trace) && trace.every(step => step &&
      ['kind', 'label', 'detail', 'source', 'unit'].every(key => typeof step[key] === 'string') &&
      ['applied', 'skipped', 'pending'].includes(step.status) && Number.isSafeInteger(step.before) && Number.isSafeInteger(step.after));
  }

  function validSettlement(entry) {
    return entry && Number.isSafeInteger(entry.play) && Number.isSafeInteger(entry.round) && typeof entry.stageName === 'string' &&
      typeof entry.handName === 'string' && Number.isSafeInteger(entry.score) && Array.isArray(entry.cards) &&
      entry.cards.every(validCard) && validTrace(entry.steps);
  }

  function validComparison(snapshot) {
    if (!snapshot || snapshot.version !== COMPARISON_VERSION || !Number.isInteger(snapshot.round)) return false;
    if (snapshot.buildRules !== BUILD_RULES_VERSION) return false;
    if (!validRunConfig(snapshot)) return false;
    if (!stageOptions(snapshot, snapshot.round).some(stage => stage.id === snapshot.stage?.id)) return false;
    const { rules, hands, target } = snapshot.stage;
    if (rules !== 'current') return false;
    const definition = stageInfo(activeStage(snapshot), snapshot);
    if (hands !== definition.hands || target !== definition.target) return false;
    if (!Array.isArray(snapshot.cards) || !snapshot.cards.length || snapshot.cards.length > MAX_SELECTION || !snapshot.cards.every(validCard)) return false;
    if (new Set(snapshot.cards.map(card => card.id)).size !== snapshot.cards.length) return false;
    const numeric = ['coins', 'score', 'handsLeft', 'swapsLeft'];
    if (!numeric.every(key => Number.isSafeInteger(snapshot[key]) && snapshot[key] >= 0)) return false;
    if (!snapshot.handsLeft || snapshot.handsLeft > hands || snapshot.swapsLeft > MAX_SWAPS) return false;
    if (!validUpgradeLevels(snapshot.planetLevels ?? {}, snapshot.mode === 'blind' ? PLANETS_BY_HAND : {})) return false;
    const challenge = challengeFor(snapshot);
    return validLastHand(snapshot.lastHand) && validUpgrades(snapshot.upgrades) && validTrace(snapshot.pendingTrace) &&
      validLoadout(snapshot.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS) &&
      validCompanionGrowth(snapshot.companionGrowth, snapshot.companions);
  }

  function restoreSettlement(entry) {
    if (!Object.hasOwn(entry, 'comparison')) return entry;
    const { comparison, ...historic } = entry;
    if (!validComparison(comparison) || comparison.round !== entry.round || activeStage(comparison).name !== entry.stageName) return historic;
    if (comparison.cards.length !== entry.cards.length || !entry.cards.every((card, index) => {
      const original = comparison.cards[index];
      return card.id === original.id && card.seal === original.seal && card.mark === original.mark && card.finish === original.finish;
    })) return historic;
    const replay = compare(comparison);
    const total = entry.steps.at(-1);
    if (replay.score !== entry.score || total?.kind !== 'stageTotal' || comparison.score !== total.before || replay.stageTotal !== total.after) return historic;
    return entry;
  }

  const api = {
    newRun, preview, play, swap, setHandOrder, canBuy, buy, sell, canSell, sellPrice, sellCompanion, companionRefund, moveCompanion,
    leaveShop, chooseRoute, skipBlind, routeSchedule, restore, rankLabel, ruleFor, traceSource, comparisonContext, compare,
    canUseFortune, useFortune, fortuneCard, rerollCost, rerollShop, takePack, totalRounds, continueAfterWin,
    SUITS, HANDS, COMPANIONS, SETS, setLinks, setProgress, MAX_SELECTION, TOTAL_ROUNDS,
    BLINDS, ENDLESS_BLINDS, DECKS, CHALLENGES, MARKS, FINISHES, FORTUNES, PLANETS, PACKS, PASSES,
    MAX_COMPANIONS, MAX_FORTUNES, MAX_SWAPS,
  };
  root.Burrow = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
