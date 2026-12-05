(function (root) {
  'use strict';

  const SUITS = {
    spades: { label: '黑桃', symbol: '♠', red: false },
    hearts: { label: '红桃', symbol: '♥', red: true },
    clubs: { label: '梅花', symbol: '♣', red: false },
    diamonds: { label: '方块', symbol: '♦', red: true },
  };
  const CARD_SUITS = Object.keys(SUITS);
  const MIN_RANK = 2;
  const MAX_RANK = 14;
  const STARTING_RANKS = Array.from({ length: MAX_RANK - MIN_RANK + 1 }, (_, index) => MIN_RANK + index);
  const BASE_CARD_IDS = new Set(CARD_SUITS.flatMap(suit => STARTING_RANKS.map(rank => `${suit}-${rank}`)));
  const MIN_DECK_SIZE = 16;
  const MAX_DECK_SIZE = 64;
  const HANDS = [
    { id: 'straightFlush', name: '同花顺', base: 85, factor: 9, description: '五张同花色且点数连续。' },
    { id: 'four', name: '四条', base: 62, factor: 7, description: '至少四张点数相同。五张同点数时，先打出的四张计分。' },
    { id: 'fullHouse', name: '葫芦', base: 42, factor: 5, description: '三张同点数牌加上一对。' },
    { id: 'flush', name: '同花', base: 36, factor: 4, description: '五张牌同花色。' },
    { id: 'straight', name: '顺子', base: 34, factor: 4, description: '五张点数连续。A 可以接在 K 后或 2 前。' },
    { id: 'three', name: '三条', base: 28, factor: 4, description: '三张点数相同。' },
    { id: 'twoPair', name: '两对', base: 22, factor: 3, description: '两组点数不同的对子。' },
    { id: 'pair', name: '对子', base: 12, factor: 2, description: '两张点数相同。' },
    { id: 'high', name: '高牌', base: 6, factor: 1, description: '构不成其他牌型时，只有点数最高的一张牌计分。' },
  ];
  const commonJs = typeof module === 'object' && module.exports;
  const rabbitBook = root.BurrowRabbits || (commonJs ? require('./rabbits.js') : null);
  const synergyBook = root.BurrowSynergy || (commonJs ? require('./synergy.js') : null);
  const expansion = root.BurrowExpansion || (commonJs ? require('./expansion.js') : null);
  const { BLINDS = [], ENDLESS_BLINDS = [], TERMINAL_TACTICS = {}, DECKS = {}, CHALLENGES = {}, MARKS = {}, FINISHES = {}, FORTUNES = {}, PLANETS = {}, PACKS = {}, PASSES = {} } = expansion || {};
  const FORTUNE_INVENTORY = { ...FORTUNES, ...PLANETS };
  const FACE_FORTUNES = new Set(['suit-next', 'rank-up', 'rank-down', 'copy-rank', 'remove']);
  const PLANETS_BY_HAND = Object.fromEntries(Object.values(PLANETS).map(card => [card.effect.value, card]));
  const PREVIOUS_PLANET_GAINS = {
    'planet-mist': { base: 20, factor: 1 },
    'planet-beacon': { base: 18, factor: 1 },
    'planet-mirror': { base: 15, factor: 1 },
    'planet-ember': { base: 8, factor: 1 },
  };
  const COMPANIONS = rabbitBook?.byId || {};
  const REDRAW_REFUNDS = new Set(['flushRefund', 'pairRefund']);
  const STATION_SUPPORT = new Set(['pairSeal', ...REDRAW_REFUNDS]);
  const COMPANION_FAMILIES = Object.fromEntries((rabbitBook?.families || []).map(family => [family.id, family]));
  const STARTER_COMPANIONS = new Set(['lamplighter', 'scribe', 'astrologer', 'florist', 'ranger', 'duchess', 'player']);
  const BUILD_OPENERS = new Set(['rabbit-night-ferry', 'rabbit-silver-edger', 'rabbit-clipped-coupon',
    'rabbit-ready-register', 'rabbit-gilded-blank', 'rabbit-carry-over']);
  const BUILD_CONNECTIONS = [
    ['ordered-straight', 'rabbit-carry-over', card => card.family === 'straight' && card.lane === 'redraw'],
    ['adjacent-two-pair', 'rabbit-silver-edger', card => card.id === 'rabbit-seal-reader'],
    ['enchanted-groups', 'rabbit-ready-register', card => card.special === 'pairSeal'],
    ['short-pair', 'rabbit-night-ferry', card => card.family === 'pair' &&
      (card.lane === 'redraw' || card.searchGrowth === 'pairShort' || card.mechanic === 'heldPair')],
  ];
  const WORKSHOP_BUILDS = [
    { reason: 'brake-route', finish: 'brake-shoe', ticket: 'fortune-brake-shoe', starter: 'rabbit-brake-tender',
      helper: 'rabbit-brake-guard', finisher: 'rabbit-brake-conductor' },
    { reason: 'replay-route', finish: 'relay-coat', ticket: 'fortune-relay-coat', starter: 'rabbit-replay-clerk',
      helper: 'rabbit-replay-fitter', finisher: 'rabbit-replay-conductor' },
  ];
  const SET_LIST = synergyBook?.sets || [];
  const SETS = Object.fromEntries(SET_LIST.map(set => [set.id, set]));
  const BELL_SCHEDULE = [5, 4, 3, 5, 4];
  const BELL_BONUS = { 3: 38, 4: 26, 5: 16 };
  const STAGES = [
    [{ id: 'fog', name: '雾灯入口', description: '第一盏灯照着湿漉漉的石板。', ruleLabel: '每手可以打出 1 至 5 张牌', target: 330, reward: 5, art: 'lantern' }],
    [
      { id: 'paper', name: '纸伞小巷', description: '商贩把红伞撑到了巷子外。', ruleLabel: '有三张红色牌时，计分底数 +12', target: 470, reward: 5, art: 'quill', points: ({ cards }) => cards.filter(card => SUITS[card.suit].red).length >= 3 ? 12 : 0 },
      { id: 'flowers', name: '晚香花摊', description: '一束花换一盏灯。', ruleLabel: '有三张 2 至 7 时，计分底数 +20', target: 530, reward: 8, art: 'garden', points: ({ cards }) => cards.filter(card => card.rank <= 7).length >= 3 ? 20 : 0 },
    ],
    [
      { id: 'willow', name: '柳影石桥', description: '过桥的人把五枚灯贴齐齐排开。', ruleLabel: '打满五张牌时，计分底数 +10', target: 650, reward: 6, art: 'queen', points: ({ cards }) => cards.length === 5 ? 10 : 0 },
      { id: 'attic', name: '望月阁', description: '要上阁楼，得先抬头看月。', ruleLabel: '打出恰好三张牌时，计分底数 +38', target: 730, reward: 9, art: 'moon', points: ({ cards }) => cards.length === 3 ? 38 : 0 },
    ],
    [
      { id: 'ink', name: '墨染长廊', description: '墙面上是往来旅人的旧牌谱。', ruleLabel: '切换牌型时，计分底数 +22', target: 820, reward: 7, art: 'quill', points: ({ changed }) => changed ? 22 : 0 },
      { id: 'tent', name: '折光戏台', description: '台上只留三手牌，谢幕后的灯钱也更多。', ruleLabel: '只有三次出牌。同花色达三张时，计分底数 +24。', target: 985, reward: 13, art: 'jack', hands: 3, points: ({ suitCounts }) => Math.max(...suitCounts) >= 3 ? 24 : 0 },
    ],
    [
      { id: 'gate', name: '子夜钟楼', description: '五声钟响依次要求打出 5、4、3、5、4 张牌。跟上钟声可增加计分底数。', ruleLabel: '依次打出 5、4、3、5、4 张牌可获得钟声加成。', target: 1200, reward: 0, art: 'keeper', hands: 5, clock: true },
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
  const MAX_COMPANIONS = 5;
  const SHOP_COMPANION_SLOTS = 3;
  const LEGACY_SHELF_COMPANIONS = 4;
  const LEGACY_SHELF_CONSUMABLES = 3;
  const MAX_FORTUNES = 3;
  const MAX_PLANET_UPGRADES = 3;
  const PLANET_FOCUS_PERCENT = 60;
  const SOLO_PLANET_WEIGHTS = { straight: 32, flush: 29, fullHouse: 26, three: 23 };
  const SKIP_REWARDS = {
    'small-stipend': { name: '短驳补贴', kind: 'coins', timing: 'immediate', amount: 5 },
    'reserve-redraw': { name: '备用车签', kind: 'redraw', timing: 'station', amount: 2 },
    'first-base': { name: '暖炉车票', kind: 'base', timing: 'first-hand', amount: 32 },
    'conductor-seals': { name: '套印许可', kind: 'seal', timing: 'immediate', amount: 2 },
    'market-coupon': { name: '双次刷新券', kind: 'marketRerolls', timing: 'market', amount: 2 },
    'steady-fire': { name: '保温车票', kind: 'steadyBase', timing: 'station', amount: 10 },
    'large-stipend': { name: '短驳补贴', kind: 'coins', timing: 'immediate', amount: 9 },
    'extra-play': { name: '加挂车厢', kind: 'hand', timing: 'station', amount: 2 },
    stargazer: { name: '观星车票', kind: 'planet', timing: 'immediate', amount: 1 },
    'star-passage': { name: '星图通票', kind: 'planet', timing: 'immediate', amount: 2 },
    'skip-dividend': { name: '转乘分红', kind: 'coins', timing: 'immediate', amount: 7 },
    'terminus-bounty': { name: '终到悬赏', kind: 'bounty', timing: 'run', amount: 12 },
    'hire-credit': { name: '招募抵扣券', kind: 'hireCredit', timing: 'market', amount: 6 },
  };
  const LEGACY_SKIP_AMOUNTS = {
    'small-stipend': 2, 'large-stipend': 3, 'reserve-redraw': 1, 'first-base': 18, 'extra-play': 1, stargazer: 1,
  };
  const LEGACY_SKIP_POOLS = {
    small: ['small-stipend', 'reserve-redraw', 'first-base', 'conductor-seals', 'market-coupon', 'steady-fire'],
    big: ['large-stipend', 'extra-play', 'stargazer', 'star-passage', 'skip-dividend', 'terminus-bounty', 'hire-credit'],
  };
  const SKIP_POOLS = {
    small: ['small-stipend', 'reserve-redraw', 'conductor-seals'],
    big: ['large-stipend', 'stargazer', 'star-passage'],
  };
  const UPDATED_SKIP_POOLS = {
    small: [...SKIP_POOLS.small, 'first-base'],
    big: [...SKIP_POOLS.big, 'terminus-bounty'],
  };
  const SKIP_PLANET_HANDS = ['high', 'pair', 'twoPair', 'three', 'straight', 'flush', 'fullHouse'];
  const SKIP_MODIFIERS = { extraPlays: 0, firstBase: 0, steadyBase: 0, marketRerolls: 0, hireCredit: 0, bounty: 0 };
  const MAX_SWAPS = 4;
  const MAX_INTEREST = 5;
  const INTEREST_STEP = 6;
  const VAULT_INTEREST = 2;
  const PACK_CHOICE_COUNT = 3;
  const PACK_STOCK_VERSION = 3;
  const REPAIR_TARGET = 3;
  const REPAIR_TICKETS = new Set(WORKSHOP_BUILDS.map(build => build.ticket));
  const REROLL_COSTS = [3, 5];
  const SALE_KINDS = {
    companion: { field: 'companions', catalog: COMPANIONS },
    fortune: { field: 'fortunes', catalog: FORTUNE_INVENTORY },
  };
  const SHOP_CATALOG = { companion: COMPANIONS, fortune: FORTUNES, planet: PLANETS, pack: PACKS, pass: PASSES };
  const RETIRED_OFFER_KINDS = new Set(['relic', 'item', 'seal', 'study', 'purse']);
  const SAVE_VERSION = 3;
  const COMPARISON_VERSION = 5;
  const PREVIOUS_BALANCE_VERSION = 3;
  const BUILD_RULES_VERSION = 9;
  const OPENING = ['spades-9', 'hearts-9', 'hearts-12', 'clubs-6', 'diamonds-14', 'hearts-3', 'spades-13', 'clubs-8'];

  function rankLabel(rank) {
    return { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[rank] || String(rank);
  }

  function rankPoints(rank) {
    return rank === 14 ? 11 : Math.min(rank, 10);
  }

  function hasEnchantment(card) {
    return Boolean(card && (card.seal || card.mark || card.finish));
  }

  function companionBalance(id, comparisonVersion) {
    return (comparisonVersion <= PREVIOUS_BALANCE_VERSION ? rabbitBook?.previousBalance?.[id] : null) ?? COMPANIONS[id];
  }

  function planetGains(planet, comparisonVersion) {
    return (comparisonVersion <= PREVIOUS_BALANCE_VERSION ? PREVIOUS_PLANET_GAINS[planet?.id] : null) ?? planet;
  }

  function normalizeEnchantment(card) {
    if (card.seal && (card.mark || card.finish)) {
      const { mark, finish, ...sealed } = card;
      return sealed;
    }
    if (card.mark && card.finish) {
      const { finish, ...marked } = card;
      return marked;
    }
    return card;
  }

  function buildDeck(deck = null) {
    return CARD_SUITS.flatMap(suit =>
      STARTING_RANKS.map(rank => {
        const id = `${suit}-${rank}`;
        const mark = deck?.markCards?.[id];
        const finish = mark ? undefined : deck?.finishCards?.[id];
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

  function planetUpgradeLimit(state) {
    return challengeFor(state || {})?.planetLimit ?? MAX_PLANET_UPGRADES;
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

  function usesStationRule(stage) {
    return !stage.blindType || stage.blindType === 'boss';
  }

  function terminalTactic(state, stage) {
    return state?.stationTactics ? TERMINAL_TACTICS[stage.id] : undefined;
  }

  function stageInfo(stage, state) {
    const { id, name, description, ruleLabel, target, reward, art, scene, blindType, chapter, templateId } = stage;
    const challenge = state ? challengeFor(state) : null;
    const hands = Math.max(1, (stage.hands || 4) + (challenge?.handDelta || 0));
    const goal = Math.min(MAX_ENDLESS_TARGET, Math.max(1, Math.round(target * (challenge?.targetScale || 1))));
    const label = !usesStationRule(stage) ? null : stage.clock && hands < BELL_SCHEDULE.length
      ? `本挑战的 ${hands} 声钟依次对应 ${BELL_SCHEDULE.slice(0, hands).join('、')} 张牌。` : terminalTactic(state, stage)?.ruleLabel ?? ruleLabel;
    return { id, name, description, ruleLabel: label, target: goal, reward, art, hands, rules: 'current',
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
      const tactic = terminalTactic(state, stage);
      return { label: usesStationRule(stage) ? tactic?.ruleLabel ?? stage.ruleLabel : null, description,
        orderedEndpoints: tactic?.id === 'rail-coppercog', schedule: null, step: null, cardCount: null, bonus: null };
    }
    const regularHands = state.stage.hands - (state.skipRewards?.extraPlays ?? 0);
    const schedule = BELL_SCHEDULE.slice(0, regularHands);
    if (state.phase !== 'play' || !state.handsLeft) {
      return { label: state.stage.ruleLabel || stage.ruleLabel, description, schedule, step: null, cardCount: null, bonus: null };
    }
    const step = state.stage.hands - state.handsLeft;
    const cardCount = schedule[step];
    if (!cardCount) return { label: '钟声已结束，可以自由出牌。', description, schedule, step: null, cardCount: null, bonus: null };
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
    state.pendingDraw = 0;
    state.shopRerolls = 0;
    state.shopSeenCompanions = [];
    state.shopSeenConsumables = [];
    state.pack = null;
    state.offers = [];
    state.handsLeft = 0;
    state.swapsLeft = 0;
    state.swapsUsed = 0;
    state.redrawSeekUsed = false;
    state.searchedCardId = null;
    state.companionUsed = {};
    state.skipRewards.extraPlays = 0;
    state.skipRewards.firstBase = 0;
    state.skipRewards.steadyBase = 0;
    state.skipRewards.bounty = 0;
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
    activateSkipRewards(state);
    state.routes = [];
    state.draw = shuffle(state, state.deck);
    if (opening) {
      for (const id of OPENING) {
        const index = state.draw.findIndex(card => card.id === id);
        if (index >= 0) state.hand.push(...state.draw.splice(index, 1));
      }
    }
    drawCards(state, HAND_SIZE - state.hand.length);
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
      buildRules: BUILD_RULES_VERSION,
      seed: normalized,
      tutorial: tutorial !== false,
      mode: blind ? 'blind' : 'classic',
      stationTactics: blind,
      deckId: deck?.id || 'standard',
      challengeId: challenge?.id || null,
      endless: false,
      rng: seedNumber(normalized),
      round: blind && chooseFirst === true ? 0 : 1,
      coins: deck?.coins ?? 4,
      companions: challenge?.banCompanions ? [] : (deck?.companions || ['lamplighter']).slice(),
      companionGrowth: {},
      fortunes: [],
      repairProgress: 0,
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
      skipRewards: { queued: [], ...SKIP_MODIFIERS },
    };
    const first = runStages(state)[0][0];
    if (state.round === 0) waitForBlind(state, first, [first]);
    else enterStage(state, first, state.tutorial);
    return state;
  }

  function skipRewardInfo(id, { amount = SKIP_REWARDS[id].amount, handId, cards } = {}) {
    const reward = { id, ...SKIP_REWARDS[id], amount };
    if (reward.kind === 'coins') {
      reward.short = `立即 +${amount} 金币`;
      reward.detail = `跳过本站后立即获得 ${amount} 金币。`;
      if (id === 'skip-dividend') reward.detail += '此前每跳过一站多得 2 金币，最多加 8 金币。';
    } else if (reward.kind === 'planet') {
      const name = HAND_BY_ID[handId].name;
      reward.handId = handId;
      reward.short = `${name}升 ${amount} 级`;
      reward.detail = `跳过本站后立即让本局${name}提升 ${amount} 级。`;
    } else if (reward.kind === 'seal') {
      reward.cardIds = cards.map(card => card.id);
      reward.short = '两张牌获得灯印';
      reward.detail = `跳过本站后立即给${cardName(cards[0])}和${cardName(cards[1])}加上灯印。`;
    } else if (reward.kind === 'redraw') {
      reward.short = `下站换牌 +${amount}`;
      reward.detail = `下次进站时，换牌机会 +${amount}。`;
    } else if (reward.kind === 'base') {
      reward.short = `下站首手底分 +${amount}`;
      reward.detail = `下次进站时，首手底分 +${amount}。`;
    } else if (reward.kind === 'hand') {
      reward.short = `下站出牌 +${amount}`;
      reward.detail = `下次进站时，出牌机会 +${amount}。`;
    } else if (reward.kind === 'steadyBase') {
      reward.short = `下站每手底分 +${amount}`;
      reward.detail = `下次进站时，每手底分 +${amount}。`;
    } else if (reward.kind === 'marketRerolls') {
      reward.short = `下次夜市免费刷新 ${amount} 次`;
      reward.detail = `下次进入夜市时，有 ${amount} 次免费刷新，计入刷新上限。`;
    } else if (reward.kind === 'hireCredit') {
      reward.short = `下次招募抵扣 ${amount} 金币`;
      reward.detail = `下次进入夜市时，首次招募伙伴最多抵扣 ${amount} 金币。`;
    } else if (reward.kind === 'bounty') {
      reward.short = `通过终点站 +${amount} 金币`;
      reward.detail = `通过下一个终点站后，额外获得 ${amount} 金币。`;
    }
    return reward;
  }

  function skipPlanetHand(state, amount, rng) {
    const choices = SKIP_PLANET_HANDS.filter(id => (state.planetLevels[id] || 0) + amount <= planetUpgradeLimit(state));
    if (!choices.length) return null;
    const recent = state.settlements.slice(-10).map(entry => entry.handName);
    const votes = choices.map(id => recent.filter(name => name === HAND_BY_ID[id].name).length);
    const mostPlayed = Math.max(...votes);
    const finalists = choices.filter((_, index) => votes[index] === mostPlayed);
    return finalists[random(rng, finalists.length)];
  }

  function skipPool(state, type) {
    return (state.stationTactics ? UPDATED_SKIP_POOLS : SKIP_POOLS)[type];
  }

  function skipRewardFor(state, stage) {
    const pool = skipPool(state, stage?.blindType);
    if (!pool) return null;
    const rng = { rng: seedNumber(`${state.seed}:${stage.id}:skip-reward`) };
    const id = pool[random(rng, pool.length)];
    const definition = SKIP_REWARDS[id];
    let reward;
    if (id === 'reserve-redraw') {
      const cap = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS);
      const amount = Math.min(definition.amount, cap - nextBlindSwaps(state) - state.nextSwaps);
      if (amount > 0) reward = skipRewardInfo(id, { amount });
    } else if (definition.kind === 'planet') {
      const handId = skipPlanetHand(state, definition.amount, rng);
      if (handId) reward = skipRewardInfo(id, { handId });
    } else if (definition.kind === 'seal') {
      const plain = state.deck.filter(card => !hasEnchantment(card));
      if (plain.length >= definition.amount) reward = skipRewardInfo(id, { cards: shuffle(rng, plain).slice(0, definition.amount) });
    } else {
      reward = skipRewardInfo(id);
    }
    reward ??= skipRewardInfo(pool[0]);
    if (reward.kind === 'coins' && (!Number.isSafeInteger(state.coins + reward.amount) || !Number.isSafeInteger(state.earned + reward.amount))) return null;
    return reward;
  }

  function queuedSkipReward({ id, amount }) {
    return skipRewardInfo(id, { amount: amount ?? LEGACY_SKIP_AMOUNTS[id] });
  }

  function pendingSkipRewards(state) {
    if (!state?.skipRewards) return [];
    const { queued, firstBase, steadyBase, marketRerolls, hireCredit, bounty } = state.skipRewards;
    const rewards = queued.map(queuedSkipReward);
    for (const [id, amount] of [['first-base', firstBase], ['steady-fire', steadyBase], ['market-coupon', marketRerolls],
      ['hire-credit', hireCredit], ['terminus-bounty', bounty]]) {
      if (amount) rewards.push(skipRewardInfo(id, { amount }));
    }
    return rewards;
  }

  function appendSkipTrace(state, reward, before, after, unit) {
    if (after !== before) state.pendingTrace.push(traceStep('skipReward', reward.name, reward.detail, `SKIP_REWARDS.${reward.id}`, before, after, unit));
  }

  function grantSkipReward(state, reward, stageId) {
    if (reward.kind === 'coins') {
      const before = state.coins;
      state.coins += reward.amount;
      state.earned += reward.amount;
      appendSkipTrace(state, reward, before, state.coins, '枚');
    } else if (reward.kind === 'planet') {
      const before = (state.planetLevels[reward.handId] || 0) + 1;
      state.planetLevels[reward.handId] = before + reward.amount - 1;
      appendSkipTrace(state, reward, before, before + reward.amount, '级');
    } else if (reward.kind === 'seal') {
      for (const card of state.deck) if (reward.cardIds.includes(card.id)) card.seal = true;
      appendSkipTrace(state, reward, 0, reward.amount, '张');
    } else {
      state.skipRewards.queued.push({ id: reward.id, stageId, amount: reward.amount });
    }
  }

  function activateSkipRewards(state) {
    for (const gift of state.skipRewards.queued) {
      const reward = queuedSkipReward(gift);
      if (reward.kind === 'hand') {
        const before = state.handsLeft;
        state.skipRewards.extraPlays += reward.amount;
        state.stage.hands += reward.amount;
        state.handsLeft += reward.amount;
        appendSkipTrace(state, reward, before, state.handsLeft, '次');
      } else if (reward.kind === 'redraw' && canAddSwap(state, state.deck.length)) {
        const before = state.swapsLeft;
        const cap = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS);
        state.swapsLeft = Math.min(cap, before + reward.amount);
        appendSkipTrace(state, reward, before, state.swapsLeft, '次');
      } else if (reward.kind === 'base') {
        state.skipRewards.firstBase += reward.amount;
      } else if (['steadyBase', 'marketRerolls', 'hireCredit', 'bounty'].includes(reward.kind)) {
        state.skipRewards[reward.kind] = reward.amount;
      }
    }
    state.skipRewards.queued = [];
  }

  function liveHandOrder(order, hand, retainManual = false) {
    if (!Array.isArray(order) || !order.length) return [];
    const live = new Set(hand.map(card => card.id));
    const surviving = new Set(order.filter(id => live.has(id)));
    if (!surviving.size && !retainManual) return [];
    return [...surviving, ...[...live].filter(id => !surviving.has(id))];
  }

  function setHandOrder(state, ids) {
    if (state?.phase !== 'play' || state.pendingDraw || !Array.isArray(ids)) return false;
    if (ids.length) {
      const live = new Set(state.hand.map(card => card.id));
      const proposed = new Set(ids);
      if (ids.length !== live.size || proposed.size !== live.size || [...proposed].some(id => !live.has(id))) return false;
    }
    state.handOrder = ids.slice();
    return true;
  }

  function selectedCards(state, ids) {
    if (state?.phase !== 'play' || state.pendingDraw || !Array.isArray(ids) || ids.length < 1 || ids.length > MAX_SELECTION) return null;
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

  function keptAfterSelection(state, cards) {
    const selected = new Set(cards.map(card => card.id));
    const order = liveHandOrder(state.handOrder, state.hand);
    const ordered = order.length ? order.map(id => state.hand.find(card => card.id === id)) : state.hand;
    return ordered.filter(card => !selected.has(card.id));
  }

  // Only inputs read by preview are retained. The rest of the deck, market and run are unnecessary.
  function captureComparison(state, cards) {
    const { id, rules, hands, target } = state.stage;
    return {
      version: COMPARISON_VERSION,
      buildRules: BUILD_RULES_VERSION,
      singleEnchantment: true,
      simpleStations: true,
      stage: { id, rules, hands, target },
      mode: state.mode,
      stationTactics: state.stationTactics === true,
      deckId: state.deckId,
      challengeId: state.challengeId,
      endless: state.endless,
      round: state.round,
      cards: cards.map(card => ({ ...card })),
      keptCards: keptAfterSelection(state, cards).map(card => ({ ...card })),
      companions: state.companions.slice(),
      companionGrowth: { ...state.companionGrowth },
      companionUsed: { ...state.companionUsed },
      searchedCardId: state.searchedCardId ?? null,
      upgrades: { ...state.upgrades },
      planetLevels: { ...state.planetLevels },
      coins: state.coins,
      score: state.score,
      lastHand: state.lastHand,
      handsLeft: state.handsLeft,
      swapsLeft: state.swapsLeft,
      swapsUsed: state.swapsUsed,
      drawLeft: state.draw.length,
      skipRewards: { extraPlays: state.skipRewards.extraPlays, firstBase: state.skipRewards.firstBase, steadyBase: state.skipRewards.steadyBase },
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
    return replayComparison(snapshot, companions, snapshot.version);
  }

  function replayComparison(snapshot, companions, comparisonVersion) {
    const state = {
      ...snapshot,
      comparisonVersion,
      phase: 'play',
      hand: [...snapshot.cards, ...snapshot.keptCards].map(card => ({ ...card })),
      companions: snapshot.companions.filter(id => companions.includes(id)),
      companionGrowth: Object.fromEntries(Object.entries(snapshot.companionGrowth).filter(([id]) => companions.includes(id))),
    };
    return preview(state, snapshot.cards.map(card => card.id), {
      legacyPairSeal: snapshot.singleEnchantment !== true,
      legacyStationBonuses: snapshot.simpleStations !== true,
    });
  }

  function validSubset(selected, original) {
    return Array.isArray(selected) && new Set(selected).size === selected.length && selected.every(id => original.includes(id));
  }

  function classifyHand(cards, suitCounts = CARD_SUITS.map(suit => cards.filter(card => card.suit === suit).length)) {
    const ranks = new Map();
    for (const card of cards) ranks.set(card.rank, (ranks.get(card.rank) || 0) + 1);
    const counts = [...ranks.values()].sort((a, b) => b - a);
    const numbers = [...ranks.keys()].sort((a, b) => a - b);
    const flush = cards.length === 5 && suitCounts.includes(5);
    const wheel = numbers.join(',') === '2,3,4,5,14';
    const straight = numbers.length === 5 && (numbers[4] - numbers[0] === 4 || wheel);
    const result = (id, scoringCards = cards) => ({ hand: HAND_BY_ID[id], scoringCards });
    const matching = count => cards.filter(card => ranks.get(card.rank) === count);
    if (straight && flush) return result('straightFlush');
    if (counts[0] >= 4) return result('four', matching(counts[0]).slice(0, 4));
    if (counts[0] === 3 && counts[1] === 2) return result('fullHouse');
    if (flush) return result('flush');
    if (straight) return result('straight');
    if (counts[0] === 3) return result('three', matching(3));
    if (counts[0] === 2) return result(counts[1] === 2 ? 'twoPair' : 'pair', matching(2));
    return result('high', [cards.reduce((highest, card) => card.rank > highest.rank ? card : highest)]);
  }

  function traceStep(kind, label, detail, source, before, after, unit = '分', status = 'applied') {
    return { kind, label, detail, source, before, after, unit, status };
  }

  function traceSource(reference, comparisonVersion = COMPARISON_VERSION) {
    if (typeof reference !== 'string') return null;
    const [group, id, member] = reference.split('.');
    let file = 'engine.js';
    let code;
    if (group === 'COMPANIONS' && ['points', 'grow', 'seek', 'seekCard', 'special'].includes(member) && knownId(COMPANIONS, id)) {
      const companion = companionBalance(id, comparisonVersion);
      file = member === 'seekCard' || companion.mechanic ? 'rabbits.js' : 'rabbits-roster.js';
      if (member === 'special' && companion.special === 'pairRefund') {
        file = 'engine.js';
        code = companionUtility.toString();
      } else if (member === 'special' && companion.special) code = companion.sourceCode;
      else if (typeof companion[member] === 'function') code = member === 'seekCard' ? companion.seekCard.toString() : companion.sourceCode;
    } else if (group === 'SETS' && (member === 'tier2' || member === 'tier3') && knownId(SETS, id)) {
      const tier = SETS[id].tiers.find(candidate => `tier${candidate.pieces}` === member);
      file = 'synergy.js';
      code = tier?.amount.toString();
    } else if ((group === 'MARKS' || group === 'FINISHES') && member === 'amount') {
      const table = group === 'MARKS' ? MARKS : FINISHES;
      file = 'expansion.js';
      code = Object.hasOwn(table, id) ? table[id].amount.toString() : null;
    } else if (['STAGE_BY_ID', 'BLIND_BY_ID', 'ENDLESS_BY_ID', 'TERMINAL_TACTICS'].includes(group) && member === 'points') {
      const table = { STAGE_BY_ID, BLIND_BY_ID, ENDLESS_BY_ID, TERMINAL_TACTICS }[group];
      if (group !== 'STAGE_BY_ID') file = 'expansion.js';
      code = Object.hasOwn(table, id) ? table[id].points?.toString() : null;
    } else if (group === 'HAND_BY_ID' && Object.hasOwn(HAND_BY_ID, id) && (member === 'base' || member === 'factor')) {
      code = `${member}: ${HAND_BY_ID[id][member]}`;
    } else if (group === 'PLANETS' && (member === 'base' || member === 'factor') && Object.hasOwn(PLANETS, id)) {
      file = 'expansion.js';
      code = `${member}: ${planetGains(PLANETS[id], comparisonVersion)[member]}`;
    } else if (group === 'SKIP_REWARDS' && knownId(SKIP_REWARDS, id)) {
      const { kind } = SKIP_REWARDS[id];
      if (kind === 'base' || kind === 'steadyBase') {
        code = preview.toString().split('\n').filter(line => line.includes('skipRewards?.firstBase') || line.includes('skipRewards?.steadyBase') ||
          line.includes("addEffect('skipBonus'")).map(line => line.trim()).join('\n');
      } else if (kind === 'marketRerolls' || kind === 'hireCredit' || kind === 'bounty') {
        code = { marketRerolls: rerollShop, hireCredit: buy, bounty: stagePayout }[kind].toString();
      } else {
        code = ['coins', 'planet', 'seal'].includes(kind) ? grantSkipReward.toString() : activateSkipRewards.toString();
      }
    } else if (group === 'useFortune' && Object.hasOwn(FORTUNE_INVENTORY, id)) {
      code = fortuneTargetCount(id) ? applyCardFortune.toString() : useFortune.toString();
    } else if (reference === 'ruleFor') {
      code = ruleFor.toString();
    } else if (reference === 'compare') {
      code = compare.toString();
    } else if (reference === 'classifyHand') {
      code = classifyHand.toString();
    } else {
      const previewLines = {
        'preview.cardPoints': ['const pointsForCard =', "add('card'", 'cardPoints +='],
        'preview.seals': ["addEffect('seal'"],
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
        if (pieces < tier.pieces || setTierVersion(state.companions, set, tier) > (state.comparisonVersion ?? COMPARISON_VERSION)) continue;
        contributions.push({ lane: tier.lane, label: set.name, detail: tier.description,
          source: `SETS.${set.id}.tier${tier.pieces}`, amount: tier.amount(context) });
      }
    }
    return contributions;
  }

  function setTierVersion(companions, set, tier) {
    if (tier.comparisonVersion) return tier.comparisonVersion;
    // Expanded sets list their original two members first for archived comparisons.
    if (set.pieces.companion.length > 2 && !set.pieces.companion.slice(0, 2).every(id => companions.includes(id))) return 3;
    return 1;
  }

  function canAddSwap(state, drawLeft, swapsLeft = state.swapsLeft) {
    const limit = challengeFor(state)?.swapLimit;
    return drawLeft > 0 && swapsLeft < MAX_SWAPS && (limit === undefined || state.swapsUsed + swapsLeft < limit);
  }

  function companionUtility(state, { hand, cards, scoringCards, legacyPairSeal }, stageTotal, trace) {
    const actions = [];
    const stamped = new Set();
    const drawLeft = state.draw?.length ?? state.drawLeft;
    let swaps = state.swapsLeft;
    for (const id of state.companions) {
      const { name, special } = companionBalance(id, state.comparisonVersion);
      if (!STATION_SUPPORT.has(special)) continue;
      const used = state.companionUsed[id] === true;
      const source = `COMPANIONS.${id}.special`;
      const noTrigger = '这手未满足能力的触发条件。';
      const usedHere = '该能力本站已使用。';
      if (special === 'pairSeal') {
        const matches = hand.id === 'pair' && cards.length === 2;
        const card = matches && scoringCards.find(candidate => !(legacyPairSeal ? candidate.seal : hasEnchantment(candidate)) && !stamped.has(candidate.id));
        const fullyEnchanted = legacyPairSeal ? '这手的计分牌已有灯印。' : '这手的计分牌都已附魔。';
        let detail = used ? usedHere : matches ? fullyEnchanted : noTrigger;
        let step;
        if (card && !used) {
          stamped.add(card.id);
          actions.push({ id, type: special, cardId: card.id });
          detail = `${SUITS[card.suit].label} ${rankLabel(card.rank)}获得灯印。`;
          step = { ...traceStep('companionUtility', name, detail, source, 0, 1, '张', 'pending'), cardId: card.id };
        } else {
          step = traceStep('companionUtility', name, detail, source, 0, 0, '张', 'skipped');
        }
        trace.push(step);
      } else {
        let detail = used ? usedHere : noTrigger;
        const before = swaps;
        const matches = special === 'pairRefund' ? hand.id === 'pair' && cards.length === 2 && state.swapsUsed > 0
          : hand.id === 'flush' || hand.id === 'straightFlush';
        if (!used && matches) {
          if (state.handsLeft < 2 || stageTotal >= state.stage.target || drawLeft <= cards.length) detail = '本站没有可使用这次换牌的下一手。';
          else if (!canAddSwap(state, drawLeft - cards.length, swaps)) detail = '本站换牌次数已达上限。';
          else {
            swaps++;
            actions.push({ id, type: special });
            detail = '本次结算后多一次换牌机会。';
          }
        }
        trace.push(traceStep('companionUtility', name, detail, source, before, swaps, '次', before < swaps ? 'pending' : 'skipped'));
      }
    }
    return actions;
  }

  function preview(state, ids, options) {
    const cards = selectedCards(state, ids);
    if (!cards) return null;

    const suitNames = Object.keys(SUITS);
    const suitCounts = suitNames.map(suit => cards.filter(card => card.suit === suit).length);
    const colors = new Set(cards.map(card => SUITS[card.suit].red));
    const { hand, scoringCards } = classifyHand(cards, suitCounts);
    const changed = state.lastHand !== null && state.lastHand !== hand.id;
    const firstHand = state.handsLeft === state.stage.hands;
    const context = { cards, colors, suitCounts, changed, firstHand };
    const stage = activeStage(state);
    const trace = state.pendingTrace.map(step => ({ ...step }));
    const effects = [];
    let points = 0;
    let factor = hand.factor;

    function add(kind, label, detail, source, amount, cardId) {
      const before = points;
      points += amount;
      const step = traceStep(kind, label, detail, source, before, points, '分', amount ? 'applied' : 'skipped');
      if (cardId) step.cardId = cardId;
      trace.push(step);
      return step;
    }

    function addEffect(kind, label, detail, source, amount, cardId) {
      const step = add(kind, label, detail, source, amount, cardId);
      if (amount !== 0) effects.push({ label, amount });
      return step;
    }

    add('base', `${hand.name}底分`, hand.description, `HAND_BY_ID.${hand.id}.base`, hand.base);
    const studyLevel = state.upgrades[hand.id] || 0;
    if (studyLevel) {
      add('study', '牌谱升级', `已购买 ${studyLevel} 份对应牌谱，每份增加 8 底分。`, `state.upgrades.${hand.id}`, studyLevel * 8);
    }
    const planet = PLANETS_BY_HAND[hand.id];
    const gains = planetGains(planet, state.comparisonVersion);
    const planetLevel = state.planetLevels?.[hand.id] || 0;
    if (planet && planetLevel) {
      add('planetBase', planet.name, `本局${hand.name}已用星历提升 ${planetLevel} 次，每次增加 ${gains.base} 底分。`, `PLANETS.${planet.id}.base`, gains.base * planetLevel);
      const before = factor;
      factor += gains.factor * planetLevel;
      trace.push(traceStep('planetFactor', planet.name, `每级星图增加 ${gains.factor} 倍率。`, `PLANETS.${planet.id}.factor`, before, factor, '倍'));
    }
    const base = points;

    const scoring = new Set(scoringCards);
    const keptCards = keptAfterSelection(state, cards);
    const scoringRedCount = scoringCards.filter(card => SUITS[card.suit].red).length;
    const cardEffects = [];
    let cardPoints = 0;
    let cardReplays = 0;
    let activeBrakes = 0;
    for (const card of cards) {
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      if (!scoring.has(card)) {
        const detail = hand.id === 'four' && scoringCards[0].rank === card.rank
          ? '这张牌超出四条的计分张数。' : '这张牌未组成牌型，不计分。';
        add('cardSkipped', name, detail, 'classifyHand', 0, card.id);
        continue;
      }
      const pointsForCard = rankPoints(card.rank);
      add('card', name, `这张计分牌贡献 ${pointsForCard} 点。`, 'preview.cardPoints', pointsForCard, card.id);
      cardPoints += pointsForCard;
      if (card.seal) addEffect('seal', `${name} · 灯印`, '本牌每次计分时，底分 +11。', 'preview.seals', 11, card.id);

      const entries = [MARKS[card.mark], FINISHES[card.finish]].filter(Boolean);
      const cardContext = { card, cards: scoringCards, changed, firstHand, hand,
        redCount: scoringRedCount, blackCount: scoringCards.length - scoringRedCount };
      for (const effect of entries) {
        const amount = effect.amount(cardContext);
        const label = `${name} · ${effect.name}`;
        const group = effect.id === card.mark ? 'MARKS' : 'FINISHES';
        const source = `${group}.${effect.id}.amount`;
        if (effect.lane === 'repeat') {
          trace.push({ ...traceStep('cardReplay', label, effect.description, source, 0, amount, '次', amount ? 'applied' : 'skipped'), cardId: card.id });
          if (amount) {
            cardReplays += amount;
            add('card', name, `这张计分牌贡献 ${pointsForCard} 点。`, 'preview.cardPoints', pointsForCard, card.id);
            cardPoints += pointsForCard;
          }
        } else if (effect.lane === 'heldFactor') {
          // This finish is checked in the retained hand after all played cards.
          trace.push({ ...traceStep('finishHeldFactor', label, effect.description, source, factor, factor, '倍', 'skipped'), cardId: card.id });
        } else if (effect.lane === 'base') {
          addEffect(group === 'MARKS' ? 'markBase' : 'finishBase', label, effect.description, source, amount, card.id);
        } else if (effect.lane === 'factor') {
          const before = factor;
          factor += amount;
          trace.push({ ...traceStep('finishFactor', label, effect.description, source, before, factor, '倍', amount ? 'applied' : 'skipped'), cardId: card.id });
        } else {
          cardEffects.push({ effect, amount, label, source, cardId: card.id });
        }
      }
    }
    for (const card of keptCards) {
      const effect = FINISHES[card.finish];
      if (effect?.lane !== 'heldFactor') continue;
      const amount = effect.amount({ card, cards: keptCards });
      const before = factor;
      factor += amount;
      if (amount && card.finish === 'brake-shoe') activeBrakes++;
      const label = `${SUITS[card.suit].label} ${rankLabel(card.rank)} · ${effect.name}`;
      trace.push({ ...traceStep('finishHeldFactor', label, effect.description, `FINISHES.${effect.id}.amount`, before, factor, '倍',
        amount ? 'applied' : 'skipped'), cardId: card.id });
    }
    const seals = scoringCards.filter(card => card.seal).length;
    const bell = stage.clock ? ruleFor(state) : null;
    const bellMatched = bell !== null && cards.length === bell.cardCount;
    const redCount = suitCounts[1] + suitCounts[3];
    const strategy = {
      ...context, rankPoints, hasEnchantment,
      keptCards, scoringCards, activeBrakes, cardReplays,
      searchedScoring: state.searchedCardId != null && scoringCards.some(card => card.id === state.searchedCardId),
      suitCounts: Object.fromEntries(suitNames.map((suit, index) => [suit, suitCounts[index]])),
      hand, redCount, blackCount: cards.length - redCount, lastHand: state.lastHand,
      firstHand, handsLeft: state.handsLeft, swapsLeft: state.swapsLeft, swapsUsed: state.swapsUsed,
      planetLevel, stationPlays: state.stage.hands - state.handsLeft,
      round: state.round, currentScore: state.score, target: state.stage.target, coins: state.coins,
      companionCount: state.companions.length, seals,
      atBellTower: Boolean(stage.clock || stage.id === 'gate'), bellMatched, bellCardCount: bell?.cardCount ?? null, cardPoints,
    };
    const companionGrowth = { ...state.companionGrowth };
    const growthSteps = [];
    let leftScored = false;
    const companions = state.companions.map((id, index) => {
      const { lane, name: label, description: detail, points: evaluate, grow, growthCap = 0, mechanic } = companionBalance(id, state.comparisonVersion);
      const growth = companionGrowth[id] ?? 0;
      const companionContext = { ...strategy, growth, leftScored };
      const amount = evaluate(companionContext);
      const triggeredBy = amount && leftScored && mechanic?.startsWith('relay') ? state.companions[index - 1] : null;
      leftScored = lane === 'times' ? amount > 1 : ['base', 'factor', 'final'].includes(lane) && amount > 0;
      if (grow) {
        const after = Math.min(growthCap, growth + grow(companionContext));
        if (after > growth) companionGrowth[id] = after;
        growthSteps.push(traceStep('companionGrowth', label, detail, `COMPANIONS.${id}.grow`, growth, after, '次', after > growth ? 'pending' : 'skipped'));
      }
      return { id, lane, label, detail, source: `COMPANIONS.${id}.points`, amount, triggeredBy };
    });
    const activeCompanions = new Set(companions.filter(({ lane, amount }) => lane !== 'redraw' && amount > 0).map(({ id }) => id));
    for (const { label, detail, source, amount, triggeredBy } of companions.filter(({ lane }) => lane === 'base')) {
      const step = addEffect('companion', label, detail, source, amount);
      if (triggeredBy) step.triggeredBy = triggeredBy;
    }

    for (const [id, amount] of [['first-base', firstHand ? state.skipRewards?.firstBase : 0], ['steady-fire', state.skipRewards?.steadyBase]]) {
      if (!amount) continue;
      const reward = skipRewardInfo(id, { amount });
      addEffect('skipBonus', reward.name, reward.detail, `SKIP_REWARDS.${id}`, amount);
    }

    const tactic = terminalTactic(state, stage);
    const stationRule = tactic ?? stage;
    if (stationRule.points && (usesStationRule(stage) || options?.legacyStationBonuses)) {
      const stageSource = tactic ? 'TERMINAL_TACTICS' : stage.templateId ? 'ENDLESS_BY_ID' : stage.blindType ? 'BLIND_BY_ID' : 'STAGE_BY_ID';
      addEffect('stage', stage.name, stationRule.ruleLabel, `${stageSource}.${stage.templateId || stage.id}.points`, stationRule.points(context));
    } else if (bell?.cardCount) {
      addEffect('bell', '钟声', `本手钟声要求 ${bell.cardCount} 张牌，实际打出 ${cards.length} 张。`, 'ruleFor', bellMatched ? bell.bonus : 0);
    }
    const sets = setContributions(state, strategy, activeCompanions);
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'base')) {
      addEffect('setBase', label, detail, source, amount);
    }
    const bonus = points - base - cardPoints;

    for (const { lane, label, detail, source, amount, triggeredBy } of companions.filter(({ lane }) => lane === 'factor' || lane === 'times')) {
      const before = factor;
      const operation = lane === 'times' ? 'multiply' : 'add';
      if (amount) factor = lane === 'times' ? factor * amount : factor + amount;
      const step = traceStep('companionFactor', label, detail, source, before, factor, '倍', amount ? 'applied' : 'skipped');
      step.operation = operation;
      if (triggeredBy) step.triggeredBy = triggeredBy;
      trace.push(step);
    }
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'factor')) {
      const before = factor;
      factor += amount;
      trace.push(traceStep('setFactor', label, detail, source, before, factor, '倍', amount ? 'applied' : 'skipped'));
    }
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'times')) {
      const before = factor;
      if (amount > 1) factor *= amount;
      trace.push({ ...traceStep('setTimes', label, detail, source, before, factor, '倍', amount > 1 ? 'applied' : 'skipped'), operation: 'multiply' });
    }
    const product = points * factor;
    trace.push(traceStep('multiply', '牌型倍率', `计分底数乘以 ${factor}。`, 'preview.product', points, product));
    let finalPoints = product;
    for (const { effect, amount, label, source, cardId } of cardEffects.filter(entry => entry.effect.lane === 'final')) {
      const before = finalPoints;
      finalPoints += amount;
      trace.push({ ...traceStep('finishFinal', label, effect.description, source, before, finalPoints, '分', amount ? 'applied' : 'skipped'), cardId });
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
    for (const { effect, amount, label, source, cardId } of cardEffects.filter(entry => entry.effect.lane === 'coins')) {
      const before = coinsAfter;
      coinsAfter += amount;
      trace.push({ ...traceStep('markCoins', label, effect.description, source, before, coinsAfter, '枚', amount ? 'applied' : 'skipped'), cardId });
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
    const companionActions = companionUtility(state, { hand, cards, scoringCards, legacyPairSeal: options?.legacyPairSeal }, stageTotal, trace);
    trace.push(traceStep('stageTotal', '本站累计得分', `本手得 ${score} 分，本站目标为 ${state.stage.target} 分。`, 'preview.stageTotal', state.score, stageTotal, '分', 'pending'));

    return { hand, score, base, cardPoints, bonus, factor, finalBonus, effects, cards, scoringCards, trace, stageTotal,
      coinGain, coinsAfter, companionGrowth, companionActions, floorApplied: score !== finalPoints };
  }

  function commitCards(state, cards) {
    const chosen = new Set(cards.map(card => card.id));
    if (chosen.has(state.searchedCardId)) state.searchedCardId = null;
    state.hand = state.hand.filter(card => !chosen.has(card.id));
    state.handOrder = liveHandOrder(state.handOrder, state.hand, true);
    state.spent.push(...cards);
  }

  function drawAfterPlay(state) {
    if (state?.phase !== 'play' || !state.pendingDraw) return 0;
    const count = state.pendingDraw;
    state.pendingDraw = 0;
    drawCards(state, count);
    return count;
  }

  function consumableAllowed(state, card) {
    const { type, value } = card.effect;
    if (type === 'planet') return (state.planetLevels[value] || 0) < planetUpgradeLimit(state);
    if (type === 'swap') return (challengeFor(state)?.swapLimit ?? MAX_SWAPS) > 2;
    if (type === 'remove') return state.deck.length > MIN_DECK_SIZE;
    return true;
  }

  function packPool(state, pack) {
    if (pack.pool === 'companion') {
      const stocked = new Set(shelfCompanions(state.offers));
      return Object.values(COMPANIONS).filter(card => companionInMode(state.mode, card) &&
        !state.companions.includes(card.id) && !stocked.has(card.id));
    }
    const pool = pack.pool === 'planet' ? PLANETS : pack.pool === 'fortune' ? FORTUNES : FORTUNE_INVENTORY;
    return Object.values(pool).filter(card => consumableAllowed(state, card));
  }

  function hasPackSpace(state, pack) {
    if (pack.pool === 'playing') {
      return state.deck.length < MAX_DECK_SIZE && !state.deck.some(card => packedCardRound(card.id) === state.round);
    }
    if (pack.pool === 'companion') return !challengeFor(state)?.banCompanions && state.companions.length < MAX_COMPANIONS;
    return state.fortunes.length < MAX_FORTUNES || pack.pool === 'fortune' || pack.pool === 'planet';
  }

  function playingPackCards(state, pack) {
    return shuffle(marketRng(state, pack.id), buildDeck()).slice(0, PACK_CHOICE_COUNT).map((card, index) => ({
      ...card, id: `pack-card-${state.round}-${index + 1}`,
    }));
  }

  function packChoices(state, pack, { includeFaceFortunes = true, stockVersion = PACK_STOCK_VERSION } = {}) {
    if (pack.pool === 'playing') return playingPackCards(state, pack).map(card => card.id);
    const legacy = stockVersion === 1;
    const eligible = packPool(state, pack);
    const stock = eligible.filter(card => {
      const type = card.effect?.type;
      if (stockVersion < 3 && pack.pool === 'companion' && workshopBuildFor(card.id)) return false;
      if (!includeFaceFortunes && FACE_FORTUNES.has(type)) return false;
      const lane = type === 'finish' && FINISHES[card.effect.value]?.lane;
      return !legacy || (lane !== 'repeat' && lane !== 'heldFactor');
    });
    const pool = shuffle(marketRng(state, pack.id), stock);
    if (!legacy && pack.pool === 'companion') {
      const connected = marketBuildConnection(state, pool, preferredCompanionFamilies(state), { workshop: stockVersion >= 3 });
      if (connected) return [connected, ...pool.filter(card => card !== connected).slice(0, PACK_CHOICE_COUNT - 1)].map(card => card.id);
    }
    if (!legacy && pack.pool === 'planet') {
      const recent = state.settlements.slice(-8).map(entry => entry.handName);
      const ranked = pool.map(card => ({ card, count: recent.filter(name => name === HAND_BY_ID[card.effect.value].name).length }));
      const best = ranked.reduce((winner, item) => item.count > winner.count ? item : winner, { count: 0 });
      if (best.card) return [best.card, ...pool.filter(card => card !== best.card).slice(0, PACK_CHOICE_COUNT - 1)].map(card => card.id);
    }
    const choices = pool.slice(0, PACK_CHOICE_COUNT);
    if (pack.pool === 'mixed' && choices.length === PACK_CHOICE_COUNT) {
      const isPlanet = card => card.effect.type === 'planet';
      if (choices.every(isPlanet)) choices[PACK_CHOICE_COUNT - 1] = pool.find(card => !isPlanet(card)) || choices.at(-1);
      if (!choices.some(isPlanet)) choices[PACK_CHOICE_COUNT - 1] = pool.find(isPlanet) || choices.at(-1);
    }
    return choices.map(card => card.id);
  }

  function companionOffer(piece, sold = false, recommendation) {
    const { id, name, description, art, family, price } = piece;
    return { id, kind: 'companion', name, description, art, family, price, sold, ...(recommendation && { recommendation }) };
  }

  function companionInMode(mode, card) {
    return mode === 'blind' || (card.special !== 'firstRerollDiscount' && !workshopBuildFor(card.id));
  }

  function hiringBudget(state) {
    return state.coins + (state.skipRewards?.hireCredit || 0);
  }

  function completedTier(state, card) {
    if (state.companions.includes(card.id)) return 0;
    let highest = 0;
    for (const set of setLinks('companion', card.id)) {
      const pieces = setProgress(state, set.id).pieces + 1;
      if (!set.tiers.some(tier => tier.pieces === pieces)) continue;
      const room = state.companions.length < MAX_COMPANIONS;
      const budget = room ? hiringBudget(state) : hiringBudget(state) + Math.max(0, ...state.companions
        .filter(id => !set.pieces.companion.includes(id)).map(id => sellPrice('companion', id)));
      if (card.price <= budget) highest = Math.max(highest, pieces);
    }
    return highest;
  }

  function preferredCompanionFamilies(state) {
    const equipped = new Set(state.companions.map(id => COMPANIONS[id].family).filter(id => id !== 'utility'));
    if (equipped.size) return equipped;
    const played = state.settlements.slice(-8).map(entry => HANDS.find(hand => hand.name === entry.handName)?.id);
    const interest = Object.values(COMPANION_FAMILIES).map(family => ({
      id: family.id,
      plays: played.filter(id => family.focus.includes(id)).length,
    }));
    const mostPlayed = Math.max(2, ...interest.map(family => family.plays));
    return new Set(interest.filter(family => family.plays === mostPlayed).map(family => family.id));
  }

  function companionRecommendation(state, offer) {
    if (offer.recommendation === 'duo' && completedTier(state, offer)) return 'duo';
    if (offer.recommendation === 'archetype' &&
        (marketBuildFit(state, offer) || preferredCompanionFamilies(state).has(offer.family))) return 'archetype';
    return null;
  }

  function searchPartnerFor(state, card) {
    if (!knownId(COMPANIONS, card?.id) || !Array.isArray(state?.companions)) return null;
    const candidate = COMPANIONS[card.id];
    for (const id of state.companions) {
      const partner = knownId(COMPANIONS, id) ? COMPANIONS[id] : null;
      if (partner && partner.id !== candidate.id && partner.family === candidate.family &&
          ((candidate.searchGrowth && partner.lane === 'redraw') || (candidate.lane === 'redraw' && partner.searchGrowth))) return partner;
    }
    return null;
  }

  function enchantedGroupDeckFit(deck) {
    if (!Array.isArray(deck)) return undefined;
    const counts = new Map();
    for (const card of deck) {
      const entry = counts.get(card.rank) || { copies: 0, enchantedCount: 0, rank: card.rank };
      entry.copies++;
      if (hasEnchantment(card)) entry.enchantedCount++;
      counts.set(card.rank, entry);
    }
    return [...counts.values()].filter(entry => entry.copies >= 3 && entry.enchantedCount >= 2)
      .sort((a, b) => b.enchantedCount - a.enchantedCount || b.copies - a.copies || a.rank - b.rank)[0];
  }

  function workshopBuildFor(id) {
    return WORKSHOP_BUILDS.find(build => id === build.starter || id === build.helper || id === build.finisher);
  }

  function marketBuildFit(state, card, { workshop = true } = {}) {
    if (!knownId(COMPANIONS, card?.id) || !Array.isArray(state?.companions) || state.companions.includes(card.id)) return null;
    const candidate = COMPANIONS[card.id];
    const equipped = state.companions.filter(id => knownId(COMPANIONS, id)).map(id => COMPANIONS[id]);
    const build = workshop && workshopBuildFor(candidate.id);
    if (build) {
      const enchantedCount = state.deck.filter(card => card.finish === build.finish).length;
      const hasMaterial = enchantedCount >= (candidate.id === build.finisher && build.finish === 'brake-shoe' ? 2 : 1);
      if (!hasMaterial) return null;
      const partner = equipped.find(card => workshopBuildFor(card.id) === build);
      return { reason: build.reason, partnerId: partner?.id ?? null, rank: null, enchantedCount };
    }
    for (const [reason, anchor, supports] of BUILD_CONNECTIONS) {
      const partner = equipped.find(member =>
        (candidate.id === anchor && supports(member)) || (member.id === anchor && supports(candidate)));
      if (partner) return { reason, partnerId: partner.id, rank: null, enchantedCount: 0 };
    }
    const searchPartner = searchPartnerFor(state, candidate);
    if (searchPartner) return { reason: 'search-growth', partnerId: searchPartner.id, rank: null, enchantedCount: 0 };
    if (candidate.id === 'rabbit-ready-register') {
      const fit = enchantedGroupDeckFit(state.deck);
      if (fit) return { reason: 'enchanted-groups', partnerId: null, rank: fit.rank, enchantedCount: fit.enchantedCount };
    }
    return null;
  }

  function marketBuildConnection(state, candidates, families, options) {
    let deckMatch;
    let partnerMatch;
    for (const card of candidates) {
      const fit = marketBuildFit(state, card, options);
      if (fit?.partnerId) {
        const build = options?.workshop !== false && workshopBuildFor(card.id);
        if (build && card.id === build.helper && state.companions.includes(build.starter)) return card;
        partnerMatch ??= card;
      }
      if (fit && !deckMatch && (!families.size || families.has(card.family))) deckMatch = card;
    }
    return partnerMatch ?? deckMatch;
  }

  function recommendedCompanion(state, pool, families) {
    const budget = hiringBudget(state);
    const affordable = shuffle(marketRng(state, 'companion-fit'), pool.filter(card => card.price <= budget));
    const swapStock = state.companions.length === MAX_COMPANIONS
      ? shuffle(marketRng(state, 'companion-fit-sale'), pool.filter(card => card.price > budget)) : [];
    const candidatesWithTiers = [...affordable, ...swapStock].map(card => ({ card, tier: completedTier(state, card) }));
    const bestTier = Math.max(0, ...candidatesWithTiers.map(candidate => candidate.tier));
    const partner = bestTier && candidatesWithTiers.find(candidate => candidate.tier === bestTier)?.card;
    if (bestTier >= 3) return { card: partner, reason: 'duo' };
    const connector = marketBuildConnection(state, affordable, families);
    if (connector) return { card: connector, reason: 'archetype' };
    const compatible = affordable.filter(card => families.has(card.family));
    const compatibleTier = candidatesWithTiers.find(({ card, tier }) => tier > 0 && families.has(card.family));
    if (compatibleTier) return { card: compatibleTier.card, reason: 'duo' };
    const scorer = compatible.find(card => ['base', 'factor', 'times', 'final'].includes(card.lane));
    const match = scorer || compatible[0];
    if (match) return { card: match, reason: 'archetype' };

    if (partner) return { card: partner, reason: 'duo' };
    const bridge = starterCompanion(affordable, state);
    return bridge ? { card: bridge } : null;
  }

  function marketPlanet(state, excluded, firstVisit) {
    const available = Object.values(PLANETS).filter(card => !excluded.has(card.id) && consumableAllowed(state, card));
    const affordable = available.filter(card => card.price <= state.coins);
    const shuffled = shuffle(marketRng(state, 'planets'), affordable.length ? affordable : available);
    if (!shuffled.length) return null;
    const focusRng = marketRng(state, 'planets-focus');
    const soloFocus = challengeFor(state)?.focusPlanets;
    if (!soloFocus && !firstVisit && random(focusRng, 100) >= PLANET_FOCUS_PERCENT) return shuffled[0];
    const recent = new Map();
    for (const { handName } of state.settlements.slice(-12)) recent.set(handName, (recent.get(handName) || 0) + 1);
    const votes = shuffled.map(card => recent.get(HAND_BY_ID[card.effect.value].name) || 0);
    if (soloFocus) {
      const strengths = shuffled.map((card, index) => (votes[index] + 1) * (SOLO_PLANET_WEIGHTS[card.effect.value] ?? 20));
      return shuffled[strengths.indexOf(Math.max(...strengths))];
    }
    const voteTotal = votes.reduce((sum, count) => sum + count, 0);
    if (!voteTotal) return shuffled[0];
    let pick = random(focusRng, voteTotal);
    return shuffled.find((_, index) => {
      pick -= votes[index];
      return pick < 0;
    });
  }

  function marketFortune(state, excluded) {
    const available = Object.values(FORTUNES).filter(card => !excluded.has(card.id) && consumableAllowed(state, card));
    const affordable = available.filter(card => card.price <= state.coins);
    const stock = shuffle(marketRng(state, 'fortunes'), affordable.length ? affordable : available);
    const workshopTicket = stock.find(card => {
      if (card.price > state.coins || state.fortunes.includes(card.id)) return false;
      const build = WORKSHOP_BUILDS.find(route => route.ticket === card.id);
      return build && state.companions.some(id => workshopBuildFor(id) === build) &&
        state.deck.filter(face => face.finish === build.finish).length < 4;
    });
    return workshopTicket ?? stock[0];
  }

  function marketConsumable(state, excluded) {
    const visit = challengeFor(state)?.focusPlanets ? 0 : state.cleared.length - 1;
    const ticketFirst = (visit + state.shopRerolls) % 2 === 1;
    const planet = () => marketPlanet(state, excluded, state.cleared.length === 1 && !state.shopRerolls);
    return ticketFirst ? marketFortune(state, excluded) || planet() : planet() || marketFortune(state, excluded);
  }

  function starterCompanion(available, state) {
    const affordable = available.filter(card => card.price <= hiringBudget(state) &&
      !card.grow && ['base', 'factor', 'final'].includes(card.lane) &&
      (card.id !== 'rabbit-brake-tender' || marketBuildFit(state, card)));
    return affordable.find(card => card.id === 'lamplighter') || affordable.find(card => card.beginner ||
      ['any', 'first', 'formed', 'formedFirst', 'pairExact', 'pairShort', 'highSingle'].includes(card.trigger)) || affordable[0];
  }

  function flexibleOffers(state, excluded = new Set()) {
    const offers = [];
    const challenge = challengeFor(state);
    const companionAllowed = card => !challenge?.banCompanions && !state.companions.includes(card.id) && !excluded.has(card.id) && companionInMode(state.mode, card);
    const pool = Object.values(COMPANIONS).filter(companionAllowed);
    const firstBlindShop = state.mode === 'blind' && state.cleared.length === 1 && !state.shopRerolls;
    const starterStock = state.mode === 'classic' || firstBlindShop;
    const market = marketRng(state, 'rabbits');
    let companions;
    let recommendation;
    if (starterStock) {
      const classic = pool.filter(card => STARTER_COMPANIONS.has(card.id));
      const advanced = pool.filter(card => !STARTER_COMPANIONS.has(card.id));
      const classicRng = state.companions.length < MAX_COMPANIONS ? state : marketRng(state, 'classic');
      const shuffledClassic = shuffle(classicRng, classic);
      const shuffledAdvanced = shuffle(market, advanced);
      let advancedOffers = shuffledAdvanced.slice(0, firstBlindShop ? 1 : 2);
      if (firstBlindShop) {
        const budget = hiringBudget(state);
        const buildOpeners = shuffledAdvanced.filter(card => card.price <= budget && (
          BUILD_OPENERS.has(card.id) || (workshopBuildFor(card.id)?.starter === card.id && marketBuildFit(state, card))));
        const playedFamilies = preferredCompanionFamilies(state);
        const workshopStarters = buildOpeners.filter(card => workshopBuildFor(card.id));
        const connector = workshopStarters[0] || marketBuildConnection(state, shuffledAdvanced.filter(card => card.price <= budget), playedFamilies);
        const buildOpener = connector || buildOpeners.find(card => playedFamilies.has(card.family)) || buildOpeners[0];
        if (workshopStarters.length) advancedOffers = workshopStarters;
        else if (buildOpener) advancedOffers = [buildOpener];
        if (connector) recommendation = { card: connector, reason: 'archetype' };
      }
      const starterSlots = firstBlindShop ? SHOP_COMPANION_SLOTS - advancedOffers.length : 2;
      companions = [...shuffledClassic.slice(0, starterSlots), ...advancedOffers];
      if (firstBlindShop && state.companions.length < MAX_COMPANIONS) {
        const starter = starterCompanion([...shuffledClassic, ...shuffledAdvanced], state);
        if (starter && !companions.includes(starter)) companions[0] = starter;
      }
    } else {
      const families = preferredCompanionFamilies(state);
      recommendation = recommendedCompanion(state, pool, families);
      const stock = shuffle(market, pool).filter(card => card !== recommendation?.card);
      companions = stock.slice(0, SHOP_COMPANION_SLOTS - Number(Boolean(recommendation)));
      if (companions.length > 1 && families.size && companions.every(card => families.has(card.family))) {
        const pivot = stock.find(card => !families.has(card.family));
        if (pivot) companions[companions.length - 1] = pivot;
      }
      if (recommendation) companions.push(recommendation.card);
    }
    for (const companion of companions) {
      offers.push(companionOffer(companion, false, companion === recommendation?.card ? recommendation.reason : undefined));
    }
    if (state.mode === 'blind') {
      const consumable = marketConsumable(state, excluded);
      if (consumable) {
        const { id, name, description, art, price, target, effect } = consumable;
        offers.push({ id, name, description, art, price, target, kind: effect.type === 'planet' ? 'planet' : 'fortune', sold: false });
      }
    }
    return offers;
  }

  function makeOffers(state) {
    const offers = flexibleOffers(state);
    if (state.mode === 'blind') {
      const stock = { ...state, offers };
      const available = pack => pack && hasPackSpace(stock, pack) &&
        (pack.pool === 'playing' || packPool(stock, pack).length >= PACK_CHOICE_COUNT);
      const themes = challengeFor(state)?.focusPlanets || state.stage.blindType === 'big' ? ['pack-orbit', 'pack-fog']
        : state.stage.blindType === 'boss' ? ['pack-crew', 'pack-orbit', 'pack-fog'] : ['pack-fog', 'pack-orbit'];
      const themed = themes.map(id => PACKS[id]).find(available);
      for (const pack of [PACKS['pack-cards'], themed].filter(available)) offers.push({ ...pack, kind: 'pack', sold: false });
      if (state.stage.blindType === 'boss') {
        const passes = Object.values(PASSES).filter(pass => passAllowed(state, pass) && !state.passes.includes(pass.id));
        const pass = shuffle(marketRng(state, 'passes'), passes)[0];
        if (pass) offers.push({ ...pass, kind: 'pass', sold: false });
      }
    }
    return offers;
  }

  function shelfCompanions(offers) {
    return offers.filter(offer => offer.kind === 'companion').map(offer => offer.id);
  }

  function shelfConsumables(offers) {
    return offers.filter(offer => offer.kind === 'fortune' || offer.kind === 'planet').map(offer => offer.id);
  }

  function openShop(state) {
    state.offers = makeOffers(state);
    state.shopSeenCompanions = state.mode === 'blind' ? shelfCompanions(state.offers) : [];
    state.shopSeenConsumables = state.mode === 'blind' ? shelfConsumables(state.offers) : [];
    state.phase = 'shop';
  }

  function marketRng(state, group) {
    const reroll = state.shopRerolls ? `:${state.shopRerolls}` : '';
    return { rng: seedNumber(`${state.seed}:${state.stage.id}:${group}${reroll}`) };
  }

  function firstRerollCompanion(state) {
    if (state.shopRerolls !== 0) return null;
    const id = state.companions.find(id => COMPANIONS[id].special === 'firstRerollDiscount');
    return id ? COMPANIONS[id] : null;
  }

  function rerollCost(state) {
    const base = REROLL_COSTS[state.shopRerolls];
    if (state.mode !== 'blind' || state.phase !== 'shop' || state.pack || base === undefined) return null;
    return state.skipRewards?.marketRerolls ? 0 : Math.max(1, base - Number(hasPass(state, 'reroll')) - (firstRerollCompanion(state) ? 2 : 0));
  }

  function rerollShop(state) {
    const cost = rerollCost(state);
    if (cost === null || state.coins < cost) return false;
    const companion = firstRerollCompanion(state);
    if (cost === 0) {
      const before = state.skipRewards.marketRerolls;
      state.skipRewards.marketRerolls--;
      state.pendingTrace.push(traceStep('skipReward', SKIP_REWARDS['market-coupon'].name, '本次夜市刷新免费。',
        'SKIP_REWARDS.market-coupon', before, before - 1, '次'));
    } else if (companion) {
      const normalCost = Math.max(1, REROLL_COSTS[state.shopRerolls] - Number(hasPass(state, 'reroll')));
      const saved = normalCost - cost;
      if (saved) state.pendingTrace.push(traceStep('companionUtility', companion.name, `本次刷新少花 ${saved} 枚金币。`,
        `COMPANIONS.${companion.id}.special`, normalCost, cost, '枚'));
    }
    const rotating = new Set(['companion', 'fortune', 'planet']);
    const excluded = new Set([...state.shopSeenCompanions, ...state.shopSeenConsumables]);
    state.shopRerolls++;
    state.coins -= cost;
    state.offers = [...flexibleOffers(state, excluded), ...state.offers.filter(offer => !rotating.has(offer.kind))];
    state.shopSeenCompanions.push(...shelfCompanions(state.offers));
    state.shopSeenConsumables.push(...shelfConsumables(state.offers));
    return true;
  }

  function projectedInterest(state, balance, offerId) {
    if (state?.mode !== 'blind' || challengeFor(state)?.noInterest || !Number.isSafeInteger(balance) || balance < 0) return null;
    const vault = hasPass(state, 'interest') || (knownId(PASSES, offerId) && PASSES[offerId].effect === 'interest');
    const cap = MAX_INTEREST + (vault ? VAULT_INTEREST : 0);
    return Math.min(cap, Math.floor(balance / INTEREST_STEP));
  }

  function stagePayout(state) {
    const base = state.stage.reward;
    const unusedHands = state.handsLeft;
    const interest = projectedInterest(state, state.coins) ?? 0;
    const bounty = state.stage.blindType === 'boss' ? (state.skipRewards?.bounty || 0) : 0;
    return { base, unusedHands, interest, ...(bounty && { bounty }), total: base + unusedHands + interest + bounty };
  }

  function finalStageCleared(state) {
    return state.endless ? !stageOptions(state, state.round + 1).length : state.round === totalRounds(state);
  }

  function earnedPayout(state) {
    return state.mode === 'classic' && finalStageCleared(state) ? null : stagePayout(state);
  }

  function collectPayout(state) {
    if (state?.phase !== 'payout' || !state.payout) return false;
    const { total, bounty } = state.payout;
    if (bounty) {
      const reward = skipRewardInfo('terminus-bounty');
      const paid = state.coins + total;
      const steps = traceStep('skipReward', reward.name, reward.detail, 'SKIP_REWARDS.terminus-bounty', paid - bounty, paid, '枚');
      for (const trace of new Set([state.last.trace, state.settlements.at(-1).steps])) {
        trace.splice(trace.length - 1, 0, { ...steps });
      }
    }
    state.earned += total;
    state.coins += total;
    state.skipRewards.bounty = 0;
    if (finalStageCleared(state)) state.phase = 'won';
    else openShop(state);
    return true;
  }

  function play(state, ids, { deferDraw = false, deferPayout = false } = {}) {
    if (!state?.handsLeft) return false;
    const result = preview(state, ids);
    if (!result) return false;
    const comparison = captureComparison(state, result.cards);
    commitCards(state, result.cards);
    state.handsLeft--;
    state.skipRewards.firstBase = 0;
    state.plays++;
    state.companionGrowth = { ...result.companionGrowth };
    for (const { id, type, cardId } of result.companionActions) {
      if (type === 'pairSeal') result.scoringCards.find(card => card.id === cardId).seal = true;
      else if (REDRAW_REFUNDS.has(type)) state.swapsLeft++;
      state.companionUsed[id] = true;
    }
    for (const step of result.trace) {
      if ((step.kind === 'companionGrowth' || step.kind === 'companionUtility') && step.status === 'pending') step.status = 'applied';
    }
    result.trace.at(-1).status = 'applied';
    const cards = comparison.cards;
    const scoringCards = matchCardReferences(cards, result.scoringCards);
    state.last = { ...result, cards, scoringCards };
    state.settlements.push({
      play: state.plays,
      round: state.round,
      stageName: state.stage.name,
      handName: result.hand.name,
      score: result.score,
      cards,
      scoringCards,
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
      state.searchedCardId = null;
      state.cleared.push(state.stage.id);
      state.history.push({ stageId: state.stage.id, score: state.score, target: state.stage.target });
      state.skipRewards.steadyBase = 0;
      const payout = earnedPayout(state);
      if (payout || deferPayout) {
        state.payout = payout || { base: 0, unusedHands: 0, interest: 0, total: 0 };
        state.phase = 'payout';
        if (!deferPayout) collectPayout(state);
      } else {
        state.phase = 'won';
      }
    } else if (!state.handsLeft || (!state.hand.length && !state.draw.length)) {
      state.searchedCardId = null;
      state.history.push({ stageId: state.stage.id, score: state.score, target: state.stage.target });
      Object.assign(state.skipRewards, { bounty: 0, steadyBase: 0, marketRerolls: 0, hireCredit: 0 });
      state.phase = 'lost';
    } else {
      state.pendingDraw = Math.min(result.cards.length, state.draw.length);
      if (!deferDraw) drawAfterPlay(state);
    }
    return state.last;
  }

  function swap(state, ids) {
    const cards = selectedCards(state, ids);
    if (!cards || !state.swapsLeft || state.draw.length < cards.length) return false;
    if (!state.redrawSeekUsed) seekRedraw(state, cards);
    state.swapsLeft--;
    state.swapsUsed++;
    commitCards(state, cards);
    drawCards(state, cards.length);
    if (state.mode === 'blind' && cards.length === 2 && cards[0].rank === cards[1].rank) {
      state.repairProgress = Math.min(REPAIR_TARGET, (state.repairProgress ?? 0) + 1);
    }
    return true;
  }

  function repairStatus(state) {
    if (state?.mode !== 'blind') return null;
    const progress = state.repairProgress ?? 0;
    const ready = progress === REPAIR_TARGET;
    const claimable = ready && (state.phase === 'play' || state.phase === 'shop') && !state.pendingDraw && !state.pack &&
      state.fortunes.length < MAX_FORTUNES;
    return { progress, target: REPAIR_TARGET, ready, claimable };
  }

  function repairTicket(state, id) {
    if (!REPAIR_TICKETS.has(id) || !knownId(FORTUNES, id) || !repairStatus(state)?.claimable) return false;
    state.fortunes.push(id);
    state.repairProgress = 0;
    return true;
  }

  function seekRedraw(state, selected) {
    const chosen = new Set(selected.map(card => card.id));
    const kept = state.hand.filter(card => !chosen.has(card.id));
    const candidates = state.draw.slice(0, 3);
    // Companion order takes priority, then draw order. A miss leaves the station's search available.
    for (const id of state.companions) {
      const companion = COMPANIONS[id];
      if (!companion.seek && !companion.seekCard) continue;
      const member = companion.seekCard ? 'seekCard' : 'seek';
      const ranks = companion.seek?.(kept, selected);
      const index = candidates.findIndex(card => ranks ? ranks.includes(card.rank) : companion.seekCard(kept, card, selected));
      if (index < 0) continue;
      const [card] = state.draw.splice(index, 1);
      state.draw.unshift(card);
      state.redrawSeekUsed = true;
      state.searchedCardId = card.id;
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      state.pendingTrace.push({ ...traceStep('companionRedraw', companion.name, `换牌找到了 ${name}。`,
        `COMPANIONS.${id}.${member}`, 0, 1, '次'), cardId: card.id });
      return;
    }
  }

  function canAddNextSwap(state) {
    const limit = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS);
    return stageOptions(state, state.round + 1).length > 0 && nextBlindSwaps(state) + state.nextSwaps < limit;
  }

  function fortuneTargets(state) {
    return state.phase === 'play' ? state.hand : state.deck;
  }

  function fortuneTarget(state, cardId) {
    return fortuneTargets(state).find(card => card.id === cardId);
  }

  function fortuneCard(id) {
    return knownId(FORTUNE_INVENTORY, id) ? FORTUNE_INVENTORY[id] : null;
  }

  function heldFortune(state, id) {
    if (state?.mode !== 'blind' || (state.phase !== 'play' && state.phase !== 'shop') || state.pendingDraw || state.pack || !state.fortunes.includes(id)) return null;
    return fortuneCard(id);
  }

  function fortuneTargetCount(id) {
    const fortune = fortuneCard(id);
    if (fortune?.effect.type === 'copy-rank') return 2;
    return fortune?.target === 'card' ? 1 : 0;
  }

  function canSelectFortuneTarget(state, id, cardId, chosenIds = []) {
    const fortune = heldFortune(state, id);
    if (!fortune || !Array.isArray(chosenIds) || chosenIds.length >= fortuneTargetCount(id) || chosenIds.includes(cardId)) return false;
    const card = fortuneTarget(state, cardId);
    if (!card) return false;
    switch (fortune.effect.type) {
      case 'suit-next': return true;
      case 'rank-up': return card.rank < MAX_RANK;
      case 'rank-down': return card.rank > MIN_RANK;
      case 'copy-rank': {
        if (!chosenIds.length) return fortuneTargets(state).some(other => other.rank !== card.rank);
        const source = fortuneTarget(state, chosenIds[0]);
        return Boolean(source && source.rank !== card.rank);
      }
      case 'remove': return state.deck.length > MIN_DECK_SIZE && (state.phase === 'shop' || state.hand.length > 1 || state.draw.length > 0);
      case 'seal':
      case 'mark':
      case 'finish': return !hasEnchantment(card);
      default: return false;
    }
  }

  function canUseFortune(state, id, selection) {
    const fortune = heldFortune(state, id);
    if (!fortune) return false;
    const { type, value } = fortune.effect;
    const count = fortuneTargetCount(id);
    if (count) {
      const targets = Array.isArray(selection) ? selection : [selection];
      return targets.length === count && Array.from(targets).every((cardId, index) => canSelectFortuneTarget(state, id, cardId, targets.slice(0, index)));
    }
    if (selection != null) return false;
    if (type === 'coins') return Number.isSafeInteger(state.coins + value) && Number.isSafeInteger(state.earned + value);
    if (type === 'redraw') return state.phase === 'play' && canAddSwap(state, state.draw.length);
    if (type === 'swap') return canAddNextSwap(state);
    if (type === 'planet') return consumableAllowed(state, fortune);
    return false;
  }

  function cardName(card) {
    return `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
  }

  function removeFortuneCard(state, card) {
    const inHand = state.hand.includes(card);
    if (state.searchedCardId === card.id) state.searchedCardId = null;
    for (const pile of ['deck', 'hand', 'draw', 'spent']) state[pile] = state[pile].filter(other => other.id !== card.id);
    if (state.phase === 'play' && inHand) drawCards(state, 1);
    else if (inHand) state.handOrder = liveHandOrder(state.handOrder, state.hand);
  }

  function applyCardFortune(state, fortune, selection) {
    const { type, value } = fortune.effect;
    const targets = Array.isArray(selection) ? selection : [selection];
    const card = fortuneTarget(state, targets.at(-1));
    const cardId = card.id;
    const name = cardName(card);
    if (type === 'remove') {
      const before = state.deck.length;
      removeFortuneCard(state, card);
      return { cardId, before, after: state.deck.length, unit: '张', detail: `${name}已移出本局牌组。` };
    }
    if (type === 'suit-next') {
      const index = CARD_SUITS.indexOf(card.suit);
      const next = (index + 1) % CARD_SUITS.length;
      card.suit = CARD_SUITS[next];
      return { cardId, before: index + 1, after: next + 1, unit: '花色', detail: `牌面从${name}变为${cardName(card)}。` };
    }
    if (type === 'copy-rank' || type === 'rank-up' || type === 'rank-down') {
      const before = card.rank;
      const source = type === 'copy-rank' ? fortuneTarget(state, targets[0]) : null;
      card.rank = source ? source.rank : before + (type === 'rank-up' ? 1 : -1);
      const detail = source ? `把${cardName(source)}的点数复制到${name}，变为${cardName(card)}。` : `牌面从${name}变为${cardName(card)}。`;
      return { cardId, before, after: card.rank, unit: '点数', detail };
    }
    card[type] = value;
    const table = type === 'mark' ? MARKS : FINISHES;
    const detail = type === 'seal' ? `${name}获得灯印。` : `${name}获得${table[value].name}。`;
    return { cardId, before: 0, after: 1, unit: '', detail };
  }

  function useFortune(state, id, selection, slot) {
    if (!canUseFortune(state, id, selection)) return false;
    const position = slot === undefined ? state.fortunes.indexOf(id) : slot;
    if (!Number.isSafeInteger(position) || position < 0 || state.fortunes[position] !== id) return false;
    const fortune = fortuneCard(id);
    const { type, value } = fortune.effect;
    state.fortunes.splice(position, 1);
    let before = 0;
    let after = 0;
    let unit = '';
    let detail = fortune.description;
    let cardId;
    if (fortuneTargetCount(id)) {
      ({ cardId, before, after, unit, detail } = applyCardFortune(state, fortune, selection));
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
      const previousLevel = state.planetLevels[value] || 0;
      before = previousLevel + 1;
      after = before + 1;
      state.planetLevels[value] = previousLevel + 1;
      detail = `${HAND_BY_ID[value].name}星图升至 ${after} 级。`;
      unit = '级';
    }
    const step = traceStep('fortune', fortune.name, detail, `useFortune.${id}`, before, after, unit);
    if (cardId) step.cardId = cardId;
    state.pendingTrace.push(step);
    return true;
  }

  function currentOffer(state, id) {
    if (state?.phase !== 'shop' || !Array.isArray(state.offers)) return null;
    const offer = state.offers.find(item => item?.id === id);
    return offer && !offer.sold && Number.isSafeInteger(offer.price) && offer.price > 0 ? offer : null;
  }

  function effectiveOfferPrice(state, offer) {
    return offer.kind === 'companion' ? Math.max(0, offer.price - (state.skipRewards?.hireCredit || 0)) : offer.price;
  }

  function offerPrice(state, id) {
    const offer = currentOffer(state, id);
    return offer ? effectiveOfferPrice(state, offer) : null;
  }

  function previewCompanionReplacement(state, id, ownedId) {
    const offer = currentOffer(state, id);
    if (offer?.kind !== 'companion' || state.pack || state.companions.length !== MAX_COMPANIONS ||
        !knownId(COMPANIONS, id) || state.companions.includes(id) || challengeFor(state)?.banCompanions ||
        !companionInMode(state.mode, COMPANIONS[id])) return null;
    const last = state.settlements.at(-1);
    const snapshot = last?.comparison;
    if (!validComparison(snapshot)) return null;
    const price = effectiveOfferPrice(state, offer);
    const forecast = {
      ...snapshot,
      singleEnchantment: true,
      simpleStations: true,
      companions: state.companions,
      companionGrowth: state.companionGrowth,
    };
    const before = replayComparison(forecast, forecast.companions, COMPARISON_VERSION);
    const choices = ownedId === undefined ? state.companions : [ownedId];
    const tier = offer.recommendation === 'duo' ? completedTier(state, offer) : 0;
    const partner = !tier && marketBuildFit(state, offer)?.partnerId;
    let best = null;
    let bestKeepsBuild = false;
    for (const sellId of choices) {
      const slot = state.companions.indexOf(sellId);
      const coins = state.coins + companionRefund(sellId);
      if (!canSell(state, 'companion', sellId, slot) || coins < price) continue;
      const remaining = state.companions.filter(held => held !== sellId);
      const keepsBuild = tier > 0 ? completedTier({ ...state, coins, companions: remaining }, offer) >= tier
        : partner !== sellId || Boolean(marketBuildFit({ ...state, companions: remaining }, offer)?.partnerId);
      // A newly recruited companion is added at the end of the lineup.
      const companions = [...remaining, id];
      const after = replayComparison({ ...forecast, companions }, companions, COMPARISON_VERSION);
      const growthLost = state.companionGrowth[sellId] || 0;
      const scoresBetter = best && (after.score > best.after || (after.score === best.after && growthLost < best.growthLost));
      if (!best || (keepsBuild && !bestKeepsBuild) || (keepsBuild === bestKeepsBuild && scoresBetter)) {
        best = { before: before.score, after: after.score, growthLost, handName: before.hand.name, bought: id, sold: sellId };
        bestKeepsBuild = keepsBuild;
      }
    }
    return best;
  }

  function purchasableOffer(state, id) {
    const offer = currentOffer(state, id);
    if (!offer || state.pack || !Number.isSafeInteger(state.coins) || state.coins < effectiveOfferPrice(state, offer)) return null;
    const { kind } = offer;
    if (!knownId(SHOP_CATALOG, kind) || !knownId(SHOP_CATALOG[kind], id)) return null;
    const entry = SHOP_CATALOG[kind][id];
    if (kind === 'companion') {
      const available = !challengeFor(state)?.banCompanions && state.companions.length < MAX_COMPANIONS && !state.companions.includes(id) && companionInMode(state.mode, entry);
      return available ? offer : null;
    }
    if (state.mode !== 'blind') return null;
    if (kind === 'pass') return !state.passes.includes(id) && passAllowed(state, entry) ? offer : null;
    if (kind === 'pack') return hasPackSpace(state, entry) &&
      (entry.pool === 'playing' || packPool(state, entry).length >= PACK_CHOICE_COUNT) ? offer : null;
    if (state.fortunes.length >= MAX_FORTUNES) return null;
    return consumableAllowed(state, entry) ? offer : null;
  }

  function canBuy(state, id) {
    return Boolean(purchasableOffer(state, id));
  }

  function buy(state, id) {
    const offer = purchasableOffer(state, id);
    if (!offer) return false;
    const price = effectiveOfferPrice(state, offer);
    if (offer.kind === 'companion') {
      state.companions.push(id);
      if (state.skipRewards?.hireCredit) {
        const reward = SKIP_REWARDS['hire-credit'];
        const saved = offer.price - price;
        state.skipRewards.hireCredit = 0;
        state.pendingTrace.push(traceStep('skipReward', reward.name, `本次招募少花 ${saved} 枚金币。`,
          'SKIP_REWARDS.hire-credit', offer.price, price, '枚'));
      }
    } else if (offer.kind === 'pass') state.passes.push(id);
    else if (offer.kind === 'pack') state.pack = { id, choices: packChoices(state, PACKS[id]), stockVersion: PACK_STOCK_VERSION };
    else state.fortunes.push(id);
    state.coins -= price;
    offer.sold = true;
    return true;
  }

  function packChoice(state, id) {
    if (state?.phase !== 'shop' || state.mode !== 'blind' || !state.pack?.choices?.includes(id)) return null;
    const pack = PACKS[state.pack.id];
    if (!pack) return null;
    if (pack.pool === 'playing') return playingPackCards(state, pack).find(card => card.id === id) || null;
    return pack.pool === 'companion' ? COMPANIONS[id] || null : fortuneCard(id);
  }

  function takePack(state, id, replaceSlot) {
    if (state?.phase !== 'shop' || state.mode !== 'blind' || !state.pack) return false;
    if (id === null) {
      if (replaceSlot !== undefined) return false;
    } else {
      const card = packChoice(state, id);
      const pack = PACKS[state.pack.id];
      if (!card || !hasPackSpace(state, pack)) return false;
      if (pack.pool === 'playing') {
        if (replaceSlot !== undefined) return false;
        state.deck.push(card);
        state.draw.push(card);
      } else if (pack.pool === 'companion') {
        if (replaceSlot !== undefined || state.companions.includes(id) || !companionInMode(state.mode, card)) return false;
        state.companions.push(id);
      } else if (!consumableAllowed(state, card)) {
        return false;
      } else if (state.fortunes.length === MAX_FORTUNES) {
        if (!Number.isInteger(replaceSlot) || replaceSlot < 0 || replaceSlot >= MAX_FORTUNES) return false;
        state.fortunes[replaceSlot] = id;
      } else {
        if (replaceSlot !== undefined) return false;
        state.fortunes.push(id);
      }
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
    if ((state?.phase !== 'play' && state?.phase !== 'shop') || state.pendingDraw || state.pack) return false;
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
    if ((state?.phase !== 'play' && state?.phase !== 'shop') || state.pendingDraw || state.pack) return false;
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
    state.skipRewards.marketRerolls = 0;
    state.skipRewards.hireCredit = 0;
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
    const reward = skipRewardFor(state, stage);
    if (!reward) return false;
    state.round++;
    state.skipped.push(stage.id);
    grantSkipReward(state, reward, stage.id);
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
      const skipReward = open && skippableBlind(stage) && stageOptions(state, round + 1).length ? skipRewardFor(state, stage) : null;
      return { ...info, round, status, canSkip: Boolean(skipReward), ...(open && { skipReward }) };
    }));
  }

  function continueAfterWin(state) {
    if (state.phase !== 'won' || state.mode !== 'blind' || state.endless || state.round !== totalRounds(state) || !ENDLESS_BLINDS.length) return false;
    state.endless = true;
    openShop(state);
    return true;
  }

  function restore(raw) {
    if (!raw || raw.version !== SAVE_VERSION || raw.buildRules !== BUILD_RULES_VERSION ||
      typeof raw.seed !== 'string' || !Number.isInteger(raw.rng) || raw.rng <= 0) return null;
    if (raw.tutorial !== undefined && typeof raw.tutorial !== 'boolean') return null;
    if (!['play', 'payout', 'shop', 'route', 'won', 'lost'].includes(raw.phase)) return null;
    if (!validRunConfig(raw)) return null;
    const mode = raw.mode ?? 'classic';
    const deckId = raw.deckId ?? 'standard';
    const challengeId = raw.challengeId ?? null;
    const endless = raw.endless ?? false;
    const repairProgress = raw.repairProgress === undefined ? 0 : raw.repairProgress;
    if (!Number.isSafeInteger(repairProgress) || repairProgress < 0 || repairProgress > (mode === 'blind' ? REPAIR_TARGET : 0)) return null;
    const challenge = challengeFor(raw);
    const savedSkipRewards = raw.skipRewards === undefined ? { queued: [], ...SKIP_MODIFIERS } : raw.skipRewards;
    if (!validSkipModifiers(savedSkipRewards, mode) || !Array.isArray(savedSkipRewards.queued)) return null;
    const skipRewards = { ...SKIP_MODIFIERS, ...savedSkipRewards };
    const beforeFirst = mode === 'blind' && raw.phase === 'route' && raw.round === 0;
    const stages = stageOptions(raw, beforeFirst ? 1 : raw.round);
    const definition = stages.find(stage => stage.id === raw.stage?.id);
    if (!definition || raw.stage.rules !== 'current') return null;
    if ((raw.phase === 'shop' || raw.phase === 'route') && !stageOptions(raw, raw.round + 1).length) return null;
    if (raw.phase === 'won' && raw.round !== (endless ? Number.MAX_SAFE_INTEGER : totalRounds(raw))) return null;
    if (endless && raw.round === totalRounds(raw) && !['shop', 'route'].includes(raw.phase)) return null;
    const stage = stageInfo(definition, raw);
    stage.hands += skipRewards.extraPlays;
    const numeric = ['score', 'coins', 'handsLeft', 'swapsLeft', 'best', 'earned', 'plays', 'nextSwaps'];
    if (!numeric.every(key => Number.isSafeInteger(raw[key]) && raw[key] >= 0) || raw.handsLeft > stage.hands || raw.swapsLeft > MAX_SWAPS) return null;
    const pendingDraw = raw.pendingDraw === undefined ? 0 : raw.pendingDraw;
    if (!Number.isSafeInteger(pendingDraw) || pendingDraw < 0 || pendingDraw > MAX_SELECTION) return null;
    if (pendingDraw && raw.phase !== 'play') return null;
    if (raw.phase === 'play' && !raw.handsLeft) return null;
    if (skipRewards.firstBase && (raw.phase !== 'play' || raw.handsLeft !== stage.hands || raw.lastHand !== null || raw.score !== 0)) return null;
    const swapsUsed = raw.swapsUsed ?? 0;
    const shopRerolls = raw.shopRerolls ?? 0;
    if (!Number.isSafeInteger(swapsUsed) || swapsUsed < 0 || swapsUsed + raw.swapsLeft > (challenge?.swapLimit ?? Number.MAX_SAFE_INTEGER)) return null;
    if (!Number.isInteger(shopRerolls) || shopRerolls < 0 || shopRerolls > (mode === 'blind' ? REROLL_COSTS.length : 0)) return null;
    if (skipRewards.steadyBase && raw.phase !== 'play') return null;
    if (skipRewards.bounty && (!['play', 'payout'].includes(raw.phase) || stage.blindType !== 'boss')) return null;
    if ((skipRewards.marketRerolls || skipRewards.hireCredit) && !['play', 'payout', 'shop', 'won'].includes(raw.phase)) return null;
    if ((raw.phase === 'shop' && skipRewards.marketRerolls + shopRerolls > REROLL_COSTS.length) || (skipRewards.hireCredit && challenge?.banCompanions)) return null;
    if (raw.nextSwaps > Math.max(0, Math.min(MAX_SWAPS, challenge?.swapLimit ?? MAX_SWAPS) - 2)) return null;
    const minimumDeckSize = mode === 'blind' ? MIN_DECK_SIZE : BASE_CARD_IDS.size;
    const maximumDeckSize = mode === 'blind' ? MAX_DECK_SIZE : BASE_CARD_IDS.size;
    if (!Array.isArray(raw.deck) || raw.deck.length < minimumDeckSize || raw.deck.length > maximumDeckSize || !raw.deck.every(validCard)) return null;
    if (mode === 'classic' && raw.deck.some(card => card.id !== `${card.suit}-${card.rank}`)) return null;
    const claimedPackRounds = new Set();
    for (const card of raw.deck) {
      const boughtRound = packedCardRound(card.id);
      if (boughtRound === null) continue;
      if (boughtRound > raw.round || claimedPackRounds.has(boughtRound)) return null;
      claimedPackRounds.add(boughtRound);
    }
    const deck = new Map(raw.deck.map(card => [card.id, normalizeEnchantment(card)]));
    if (deck.size !== raw.deck.length) return null;
    const piles = ['hand', 'draw', 'spent'];
    if (!piles.every(key => Array.isArray(raw[key]) && raw[key].every(card => card && deck.has(card.id)))) return null;
    if (raw.hand.length > HAND_SIZE || (raw.phase === 'play' && !raw.hand.length && !pendingDraw)) return null;
    const ids = piles.flatMap(key => raw[key].map(card => card.id));
    if (ids.length !== deck.size || new Set(ids).size !== deck.size) return null;
    if (!validLastHand(raw.lastHand)) return null;
    if (!validLoadout(raw.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS)) return null;
    const companionGrowth = raw.companionGrowth ?? {};
    const redrawSeekUsed = raw.redrawSeekUsed ?? false;
    const searchedCardId = raw.searchedCardId ?? null;
    const companionUsed = raw.companionUsed ?? {};
    if (!validCompanionGrowth(companionGrowth, raw.companions) || typeof redrawSeekUsed !== 'boolean' || (redrawSeekUsed && !swapsUsed)) return null;
    if (searchedCardId !== null && (!redrawSeekUsed || raw.phase !== 'play' || !raw.hand.some(card => card.id === searchedCardId))) return null;
    if (!validCompanionUsage(companionUsed)) return null;
    const fortunes = raw.fortunes ?? [];
    const passes = raw.passes ?? [];
    const pack = raw.pack ?? null;
    const savedTrace = raw.pendingTrace ?? [];
    const settlements = raw.settlements ?? [];
    if (!validInventory(fortunes, FORTUNE_INVENTORY, mode === 'blind' ? MAX_FORTUNES : 0)) return null;
    if (!validLoadout(passes, PASSES, mode === 'blind' ? Object.keys(PASSES).length : 0) || !passes.every(id => passAllowed(raw, PASSES[id]))) return null;
    if (!validTrace(savedTrace)) return null;
    const pendingTrace = savedTrace.filter(step => step.kind === 'companionRedraw' || isShopDiscount(step) || isSkipRewardStep(step) || (step.kind === 'fortune' &&
      !(step.source === 'useFortune.fortune-ember' && step.unit === '格') &&
      !(step.source === 'useFortune.fortune-note' && step.unit === '级')));
    if (mode !== 'blind' && pendingTrace.some(step => step.kind === 'fortune' || isShopDiscount(step) || isSkipRewardStep(step))) return null;
    const redrawSteps = pendingTrace.filter(step => step.kind === 'companionRedraw');
    if (redrawSteps.length && (redrawSteps.length !== 1 || !redrawSeekUsed || raw.phase !== 'play')) return null;
    if (!Array.isArray(settlements) || !settlements.every(validSettlement)) return null;
    const planetLevels = raw.planetLevels ?? {};
    if (!validUpgrades(raw.upgrades) || !validUpgradeLevels(planetLevels, mode === 'blind' ? PLANETS_BY_HAND : {}, planetUpgradeLimit(raw))) return null;
    if (!['cleared', 'history', 'routes', 'offers'].every(key => Array.isArray(raw[key]))) return null;
    if (!raw.cleared.every(id => knownStageId(id, raw))) return null;
    if (!raw.history.every(item => item && knownStageId(item.stageId, raw) && Number.isSafeInteger(item.score) && Number.isSafeInteger(item.target))) return null;
    const skipped = raw.skipped === undefined ? [] : raw.skipped;
    const skippedRounds = validSkippedRounds(raw, skipped);
    if (!skippedRounds || settlements.some(entry => skippedRounds.has(entry.round))) return null;
    if (!validSkipQueue(raw, skipRewards, skipped, skippedRounds)) return null;
    const offers = raw.offers.filter(offer => !RETIRED_OFFER_KINDS.has(offer?.kind) &&
      (offer?.kind !== 'companion' || !knownId(COMPANIONS, offer.id) || companionInMode(mode, COMPANIONS[offer.id])));
    if (!offers.every(validOffer) || (raw.last !== null && !validResult(raw.last))) return null;
    // The legacy shelf was wider. Keep already stocked and sold IDs valid for its remaining visit.
    const shelfCount = mode === 'blind' ? shopRerolls + 1 : 0;
    const stockedCompanions = mode === 'blind' ? shelfCompanions(offers) : [];
    const stockedConsumables = mode === 'blind' ? shelfConsumables(offers) : [];
    const shopSeenCompanions = raw.shopSeenCompanions === undefined ? stockedCompanions : raw.shopSeenCompanions;
    const shopSeenConsumables = raw.shopSeenConsumables === undefined ? stockedConsumables : raw.shopSeenConsumables;
    if (!validLoadout(shopSeenCompanions, COMPANIONS, LEGACY_SHELF_COMPANIONS * shelfCount) ||
        !stockedCompanions.every(id => shopSeenCompanions.includes(id))) return null;
    if (!validLoadout(shopSeenConsumables, FORTUNE_INVENTORY, LEGACY_SHELF_CONSUMABLES * shelfCount) ||
        !stockedConsumables.every(id => shopSeenConsumables.includes(id))) return null;
    if ((shopSeenCompanions.length || shopSeenConsumables.length) && !['shop', 'route'].includes(raw.phase)) return null;
    const routes = raw.phase === 'route' ? stageOptions(raw, raw.round + 1) : [];
    if ((raw.phase === 'route' && !routes.length) || raw.routes.length !== routes.length ||
      routes.some(option => !raw.routes.some(item => item?.id === option.id))) return null;
    const payout = raw.payout ?? (mode === 'classic' && ['shop', 'route'].includes(raw.phase) ? stagePayout({ ...raw, stage }) : null);
    if (payout !== null && !validPayout(payout, raw)) return null;
    if (beforeFirst && (raw.cleared.length || raw.history.length || raw.plays || settlements.length)) return null;
    if (beforeFirst || skippedRounds.has(raw.round)) {
      if (raw.phase !== 'route' || raw.score || raw.handsLeft || raw.swapsLeft || swapsUsed || raw.hand.length || raw.spent.length || offers.length || raw.last !== null || payout !== null) return null;
      if (Object.keys(companionUsed).length || skipRewards.extraPlays) return null;
    }
    const handOrder = liveHandOrder(raw.handOrder, raw.hand);
    const { relics, items, armedItem, lantern, comparisonVersion, ...saved } = raw;
    const state = { ...saved, buildRules: BUILD_RULES_VERSION, tutorial: raw.tutorial ?? true, mode, deckId, challengeId, endless, fortunes, passes, pack, pendingDraw, pendingTrace, planetLevels, handOrder, skipped, companionGrowth, companionUsed, redrawSeekUsed, searchedCardId, skipRewards,
      swapsUsed, shopRerolls, shopSeenCompanions, shopSeenConsumables, repairProgress, payout, deck: [...deck.values()], offers: offers.map(restoreOffer), last: restoreResult(raw.last),
      settlements: settlements.map(restoreSettlement), stage, routes: routes.map(option => stageInfo(option, raw)) };
    if (pack !== null && !validPack(state)) return null;
    for (const key of piles) state[key] = raw[key].map(card => deck.get(card.id));
    if ((pendingDraw || state.phase === 'payout') && !validDeferredResolution(state)) return null;
    return state;
  }

  function validDeferredResolution(state) {
    const { last, pendingDraw, stage, spent, settlements } = state;
    const entry = settlements.at(-1);
    const final = last?.trace?.at(-1);
    if (!last || !entry || entry.play !== state.plays || entry.round !== state.round || entry.score !== last.score ||
        last.stageTotal !== state.score || last.hand.id !== state.lastHand || entry.stageName !== stage.name ||
        final?.kind !== 'stageTotal' || final.status !== 'applied' || final.after !== state.score ||
        !sameCards(last.cards, entry.cards) || !last.cards.length || state.pendingTrace.length || state.pack || state.offers.length) return false;
    const submitted = spent.slice(-last.cards.length);
    if (submitted.length !== last.cards.length || submitted.some((card, index) => card.id !== last.cards[index].id)) return false;
    if (pendingDraw) {
      return !state.payout && !state.cleared.includes(stage.id) && state.score < stage.target &&
        pendingDraw === Math.min(last.cards.length, state.draw.length) && state.hand.length + pendingDraw <= HAND_SIZE;
    }
    const checkpoint = state.history.at(-1);
    if (!state.payout || state.score < stage.target || state.cleared.at(-1) !== stage.id || checkpoint?.stageId !== stage.id ||
        checkpoint.score !== state.score || checkpoint.target !== stage.target || state.shopRerolls) return false;
    const expected = earnedPayout(state) || { base: 0, unusedHands: 0, interest: 0, total: 0 };
    return ['base', 'unusedHands', 'interest', 'bounty', 'total'].every(key => state.payout[key] === expected[key]);
  }

  function packedCardRound(id) {
    const match = typeof id === 'string' && /^pack-card-([1-9]\d*)-[1-3]$/.exec(id);
    const round = match ? Number(match[1]) : null;
    return Number.isSafeInteger(round) ? round : null;
  }

  function validCard(card) {
    return card && typeof card.suit === 'string' && Object.hasOwn(SUITS, card.suit) && Number.isInteger(card.rank) && card.rank >= MIN_RANK && card.rank <= MAX_RANK
      && (BASE_CARD_IDS.has(card.id) || packedCardRound(card.id) !== null) && typeof card.seal === 'boolean'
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

  function validSkipModifiers(rewards, mode) {
    if (!rewards || typeof rewards !== 'object' || Array.isArray(rewards)) return false;
    const { extraPlays, firstBase, steadyBase = 0, marketRerolls = 0, hireCredit = 0, bounty = 0 } = rewards;
    return [0, LEGACY_SKIP_AMOUNTS['extra-play'], SKIP_REWARDS['extra-play'].amount].includes(extraPlays) &&
      [0, LEGACY_SKIP_AMOUNTS['first-base'], SKIP_REWARDS['first-base'].amount].includes(firstBase) &&
      [0, SKIP_REWARDS['steady-fire'].amount].includes(steadyBase) &&
      Number.isInteger(marketRerolls) && marketRerolls >= 0 && marketRerolls <= REROLL_COSTS.length &&
      [0, SKIP_REWARDS['hire-credit'].amount].includes(hireCredit) && [0, SKIP_REWARDS['terminus-bounty'].amount].includes(bounty) &&
      (mode === 'blind' || ![extraPlays, firstBase, steadyBase, marketRerolls, hireCredit, bounty].some(Boolean));
  }

  function validSkipQueue(state, rewards, skipped, skippedRounds) {
    const { queued, extraPlays, firstBase } = rewards;
    if (!queued.length) return true;
    if (state.mode !== 'blind' || state.phase !== 'route' || !skippedRounds.has(state.round) || extraPlays || firstBase || queued.length > 2) return false;
    let previousRound = state.round - 2;
    for (const gift of queued) {
      if (!gift || !skipped.includes(gift.stageId) || !knownId(SKIP_REWARDS, gift.id)) return false;
      const round = BLIND_ROUND_BY_ID[gift.stageId] ?? Number(gift.stageId.slice('rail-endless-'.length));
      const definition = stageOptions(state, round).find(stage => stage.id === gift.stageId);
      const pool = skipPool(state, definition?.blindType);
      if (round <= previousRound || !pool) return false;
      const legacy = gift.amount === undefined;
      const previousPool = LEGACY_SKIP_POOLS[definition.blindType];
      const draw = { rng: seedNumber(`${state.seed}:${definition.id}:skip-reward`) };
      const previous = previousPool[random({ ...draw }, legacy ? 3 : previousPool.length)];
      if (previous !== gift.id && (legacy || pool[random(draw, pool.length)] !== gift.id)) return false;
      const reward = SKIP_REWARDS[gift.id];
      if (reward.timing === 'immediate') return false;
      if (reward.kind === 'redraw') {
        const cap = Math.min(MAX_SWAPS, challengeFor(state)?.swapLimit ?? MAX_SWAPS);
        const amount = Math.min(legacy ? LEGACY_SKIP_AMOUNTS[gift.id] : reward.amount, cap - nextBlindSwaps(state) - state.nextSwaps);
        if (amount < 1 || (!legacy && gift.amount !== amount)) return false;
      } else if (!legacy && gift.amount !== reward.amount) return false;
      if (reward.timing === 'market' && (!stageOptions(state, round + 2).length || (reward.kind === 'hireCredit' && challengeFor(state)?.banCompanions))) return false;
      previousRound = round;
    }
    return true;
  }

  function validRunConfig(state) {
    const { mode = 'classic', deckId = 'standard', challengeId = null, endless = false } = state;
    if (typeof endless !== 'boolean' || (state.stationTactics !== undefined && typeof state.stationTactics !== 'boolean') ||
        (state.stationTactics && mode !== 'blind')) return false;
    if (mode === 'classic') return deckId === 'standard' && challengeId === null && !endless;
    if (mode !== 'blind' || !knownId(DECKS, deckId)) return false;
    if (endless && (!ENDLESS_BLINDS.length || state.round < totalRounds(state))) return false;
    return challengeId === null || (knownId(CHALLENGES, challengeId) && CHALLENGES[challengeId].deckId === deckId);
  }

  function validPayout(value, state) {
    const interestCap = MAX_INTEREST + (hasPass(state, 'interest') ? VAULT_INTEREST : 0);
    const bounty = value?.bounty ?? 0;
    return value && ['base', 'unusedHands', 'interest', 'total'].every(key => Number.isSafeInteger(value[key]) && value[key] >= 0)
      && (!bounty || (bounty === SKIP_REWARDS['terminus-bounty'].amount && activeStage(state)?.blindType === 'boss'))
      && value.interest <= interestCap && value.total === value.base + value.unusedHands + value.interest + bounty;
  }

  function validUpgrades(upgrades) {
    return validUpgradeLevels(upgrades, HAND_BY_ID);
  }

  function validUpgradeLevels(upgrades, catalog, limit = MAX_PLANET_UPGRADES) {
    return upgrades && typeof upgrades === 'object' && !Array.isArray(upgrades) &&
      Object.entries(upgrades).every(([id, count]) => Object.hasOwn(catalog, id) && Number.isInteger(count) && count >= 0 && count <= limit);
  }

  function validLoadout(ids, catalog, max) {
    return validInventory(ids, catalog, max) && new Set(ids).size === ids.length;
  }

  function validCompanionGrowth(growth, companions) {
    return growth && typeof growth === 'object' && !Array.isArray(growth) &&
      Object.entries(growth).every(([id, count]) => companions.includes(id) && COMPANIONS[id].grow &&
        Number.isSafeInteger(count) && count >= 0 && count <= COMPANIONS[id].growthCap);
  }

  function validCompanionUsage(used) {
    return used && typeof used === 'object' && !Array.isArray(used) &&
      Object.entries(used).every(([id, value]) => value === true && knownId(COMPANIONS, id) &&
        STATION_SUPPORT.has(COMPANIONS[id].special));
  }

  function validInventory(ids, catalog, max) {
    return Array.isArray(ids) && ids.length <= max && ids.every(id => knownId(catalog, id));
  }

  function validOffer(offer) {
    if (!offer || !knownId(SHOP_CATALOG, offer.kind) || !knownId(SHOP_CATALOG[offer.kind], offer.id)) return false;
    return ['id', 'name', 'description', 'art'].every(key => typeof offer[key] === 'string') &&
      Number.isSafeInteger(offer.price) && offer.price > 0 && typeof offer.sold === 'boolean' &&
      (offer.recommendation === undefined || (offer.kind === 'companion' && ['duo', 'archetype'].includes(offer.recommendation)));
  }

  function restoreOffer(offer) {
    if (offer.kind === 'companion') return { ...companionOffer(COMPANIONS[offer.id], offer.sold, offer.recommendation), price: offer.price };
    const { name, description, target } = SHOP_CATALOG[offer.kind][offer.id];
    return { ...offer, name, description, ...(target && { target }) };
  }

  function validPack(state) {
    const { id, choices, stockVersion } = state.pack;
    if (state.mode !== 'blind' || state.phase !== 'shop' || !knownId(PACKS, id) || !hasPackSpace(state, PACKS[id])) return false;
    if (!state.offers.some(offer => offer.kind === 'pack' && offer.id === id && offer.sold)) return false;
    if (!Array.isArray(choices) || choices.length !== PACK_CHOICE_COUNT) return false;
    if (stockVersion !== undefined && stockVersion !== 2 && stockVersion !== PACK_STOCK_VERSION) return false;
    const pack = PACKS[id];
    const matches = expected => expected.length === PACK_CHOICE_COUNT && expected.every((choice, index) => choice === choices[index]);
    const version = stockVersion ?? 1;
    return matches(packChoices(state, pack, { stockVersion: version })) ||
      (version === 1 && ['fortune', 'mixed'].includes(pack.pool) &&
        matches(packChoices(state, pack, { stockVersion: version, includeFaceFortunes: false })));
  }

  function validResult(result) {
    return result && typeof result.hand?.id === 'string' && validLastHand(result.hand.id) && typeof result.hand.name === 'string' &&
      ['score', 'base', 'cardPoints', 'bonus', 'factor'].every(key => Number.isSafeInteger(result[key])) &&
      Array.isArray(result.cards) && result.cards.every(validCard) && validScoringCards(result.cards, result.scoringCards) && Array.isArray(result.effects) &&
      result.effects.every(effect => effect && typeof effect.label === 'string' && Number.isSafeInteger(effect.amount)) &&
      (result.trace === undefined || validTrace(result.trace));
  }

  function restoreResult(result) {
    if (result === null) return null;
    const { lightBonus, lightUsed, chargeGain, lanternAfter, ...saved } = result;
    if (saved.scoringCards) saved.scoringCards = matchCardReferences(saved.cards, saved.scoringCards);
    return saved;
  }

  function matchCardReferences(cards, matching) {
    const ids = new Set(matching.map(card => card.id));
    return cards.filter(card => ids.has(card.id));
  }

  function sameCards(expected, actual) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((card, index) => {
      const other = actual[index];
      return validCard(other) && card.id === other.id && card.suit === other.suit && card.rank === other.rank &&
        card.seal === other.seal && card.mark === other.mark && card.finish === other.finish;
    });
  }

  function validScoringCards(cards, scoringCards) {
    if (scoringCards === undefined) return true;
    if (!cards.length || cards.length > MAX_SELECTION || new Set(cards.map(card => card.id)).size !== cards.length) return false;
    return sameCards(classifyHand(cards).scoringCards, scoringCards);
  }

  function validTrace(trace) {
    return Array.isArray(trace) && trace.every(step => step &&
      ['kind', 'label', 'detail', 'source', 'unit'].every(key => typeof step[key] === 'string') &&
      ['applied', 'skipped', 'pending'].includes(step.status) && Number.isSafeInteger(step.before) && Number.isSafeInteger(step.after) &&
      (step.triggeredBy === undefined || knownId(COMPANIONS, step.triggeredBy)));
  }

  function isShopDiscount(step) {
    if (step.kind !== 'companionUtility' || step.unit !== '枚' || step.status !== 'applied') return false;
    const [group, id, member] = step.source.split('.');
    return group === 'COMPANIONS' && member === 'special' && knownId(COMPANIONS, id) && COMPANIONS[id].special === 'firstRerollDiscount';
  }

  function isSkipRewardStep(step) {
    if (step.kind !== 'skipReward' || step.status !== 'applied' || !step.source.startsWith('SKIP_REWARDS.')) return false;
    const id = step.source.slice('SKIP_REWARDS.'.length);
    if (!knownId(SKIP_REWARDS, id)) return false;
    const { kind, amount } = SKIP_REWARDS[id];
    const unit = { coins: '枚', planet: '级', hand: '次', redraw: '次', seal: '张', marketRerolls: '次', hireCredit: '枚', bounty: '枚' }[kind];
    if (step.unit !== unit) return false;
    const difference = step.after - step.before;
    if (kind === 'marketRerolls') return difference === -1 && step.before >= 1 && step.before <= amount;
    if (kind === 'hireCredit') return difference < 0 && difference >= -amount && step.after >= 0;
    if (id === 'skip-dividend') return difference >= amount && difference <= amount + 8 && (difference - amount) % 2 === 0;
    return difference === amount || difference === LEGACY_SKIP_AMOUNTS[id];
  }

  function validSettlement(entry) {
    return entry && Number.isSafeInteger(entry.play) && Number.isSafeInteger(entry.round) && typeof entry.stageName === 'string' &&
      typeof entry.handName === 'string' && Number.isSafeInteger(entry.score) && Array.isArray(entry.cards) &&
      entry.cards.every(validCard) && validScoringCards(entry.cards, entry.scoringCards) && validTrace(entry.steps);
  }

  function validComparison(snapshot) {
    if (!snapshot || !Number.isInteger(snapshot.version) || snapshot.version < 1 ||
      snapshot.version > COMPARISON_VERSION || !Number.isInteger(snapshot.round)) return false;
    if (snapshot.buildRules !== BUILD_RULES_VERSION) return false;
    if (snapshot.singleEnchantment !== undefined && snapshot.singleEnchantment !== true) return false;
    if (snapshot.simpleStations !== undefined && snapshot.simpleStations !== true) return false;
    if (!validRunConfig(snapshot)) return false;
    if (!stageOptions(snapshot, snapshot.round).some(stage => stage.id === snapshot.stage?.id)) return false;
    const { rules, hands, target } = snapshot.stage;
    if (rules !== 'current') return false;
    const definition = stageInfo(activeStage(snapshot), snapshot);
    const skipRewards = snapshot.skipRewards === undefined ? { extraPlays: 0, firstBase: 0 } : snapshot.skipRewards;
    if (!validSkipModifiers(skipRewards, snapshot.mode) || hands !== definition.hands + skipRewards.extraPlays || target !== definition.target) return false;
    if (skipRewards.firstBase && (snapshot.handsLeft !== hands || snapshot.lastHand !== null || snapshot.score !== 0)) return false;
    if (!Array.isArray(snapshot.cards) || !snapshot.cards.length || snapshot.cards.length > MAX_SELECTION || !snapshot.cards.every(validCard)) return false;
    if (!Array.isArray(snapshot.keptCards) || !snapshot.keptCards.every(validCard)) return false;
    const hand = [...snapshot.cards, ...snapshot.keptCards];
    if (hand.length > HAND_SIZE || new Set(hand.map(card => card.id)).size !== hand.length) return false;
    for (const card of hand) {
      const boughtRound = packedCardRound(card.id);
      if (boughtRound !== null && (snapshot.mode !== 'blind' || boughtRound >= snapshot.round)) return false;
    }
    const numeric = ['coins', 'score', 'handsLeft', 'swapsLeft', 'swapsUsed', 'drawLeft'];
    if (!numeric.every(key => Number.isSafeInteger(snapshot[key]) && snapshot[key] >= 0)) return false;
    if (snapshot.searchedCardId != null && (!snapshot.swapsUsed || !hand.some(card => card.id === snapshot.searchedCardId))) return false;
    const maximumDeckSize = snapshot.mode === 'blind' ? MAX_DECK_SIZE : BASE_CARD_IDS.size;
    if (!snapshot.handsLeft || snapshot.handsLeft > hands || snapshot.swapsLeft > MAX_SWAPS || snapshot.drawLeft + hand.length > maximumDeckSize) return false;
    if (!validUpgradeLevels(snapshot.planetLevels ?? {}, snapshot.mode === 'blind' ? PLANETS_BY_HAND : {}, planetUpgradeLimit(snapshot))) return false;
    const challenge = challengeFor(snapshot);
    if (snapshot.swapsUsed + snapshot.swapsLeft > (challenge?.swapLimit ?? Number.MAX_SAFE_INTEGER)) return false;
    if (!validLoadout(snapshot.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS)) return false;
    if (snapshot.companions.some(id => (COMPANIONS[id].comparisonVersion ?? 1) > snapshot.version)) return false;
    return validLastHand(snapshot.lastHand) && validUpgrades(snapshot.upgrades) && validTrace(snapshot.pendingTrace) &&
      validCompanionGrowth(snapshot.companionGrowth, snapshot.companions) && validCompanionUsage(snapshot.companionUsed);
  }

  function restoreSettlement(entry) {
    const { comparison, ...historic } = entry;
    if (historic.scoringCards) historic.scoringCards = matchCardReferences(historic.cards, historic.scoringCards);
    if (!validComparison(comparison) || comparison.round !== entry.round || activeStage(comparison).name !== entry.stageName) return historic;
    if (!sameCards(comparison.cards, entry.cards)) return historic;
    const replay = compare(comparison);
    const total = entry.steps.at(-1);
    if (replay.score !== entry.score || total?.kind !== 'stageTotal' || comparison.score !== total.before || replay.stageTotal !== total.after) return historic;
    if (!sameCards(replay.scoringCards, historic.scoringCards)) return historic;
    return { ...historic, comparison };
  }

  const api = {
    newRun, preview, play, drawAfterPlay, collectPayout, swap, repairStatus, repairTicket, setHandOrder, offerPrice, projectedInterest, previewCompanionReplacement,
    canBuy, buy, sell, canSell, sellPrice, sellCompanion, companionRefund, moveCompanion,
    leaveShop, chooseRoute, skipBlind, routeSchedule, pendingSkipRewards, restore, rankLabel, rankPoints, ruleFor, traceSource, comparisonContext, compare,
    canUseFortune, useFortune, fortuneCard, fortuneTargetCount, canSelectFortuneTarget, rerollCost, rerollShop, packChoice, takePack, totalRounds, continueAfterWin, planetUpgradeLimit,
    SUITS, HANDS, COMPANIONS, SETS, setLinks, setProgress, companionRecommendation, marketBuildFit, searchPartnerFor, MAX_SELECTION, TOTAL_ROUNDS,
    BLINDS, ENDLESS_BLINDS, DECKS, CHALLENGES, MARKS, FINISHES, FORTUNES, PLANETS, PACKS, PASSES,
    MAX_COMPANIONS, MAX_FORTUNES, MAX_SWAPS, MIN_DECK_SIZE, MAX_DECK_SIZE, INTEREST_STEP, MAX_INTEREST,
  };
  root.Burrow = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
