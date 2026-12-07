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
  const STUDY_BASE_PER_LEVEL = 8;
  const HANDS = [
    { id: 'flushFive', name: '同花五条', base: 135, factor: 13, hidden: true, description: '五张牌点数相同，花色也相同。' },
    { id: 'flushHouse', name: '同花葫芦', base: 115, factor: 12, hidden: true, description: '三张同点数牌和一对，五张牌花色相同。' },
    { id: 'five', name: '五条', base: 100, factor: 11, hidden: true, description: '五张牌点数相同。' },
    { id: 'straightFlush', name: '同花顺', base: 85, factor: 9, description: '五张同花色且点数连续。' },
    { id: 'four', name: '四条', base: 62, factor: 7, description: '四张牌点数相同，只计这四张牌。' },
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
  const { BLINDS = [], ENDLESS_BLINDS = [], TERMINAL_TACTICS = {}, TERMINAL_RULES_V2 = {}, TERMINAL_CONSTRAINTS = {}, DECKS = {}, CHALLENGES = {}, MARKS = {}, FINISHES = {},
    FORTUNES = {}, PLANETS = {}, PACKS = {}, PASSES = {} } = expansion || {};
  const FORTUNE_INVENTORY = { ...FORTUNES, ...PLANETS };
  const FACE_FORTUNES = new Set(['suit-next', 'suit-set', 'rank-up', 'rank-down', 'copy-rank', 'remove']);
  const PLANETS_BY_HAND = Object.fromEntries(Object.values(PLANETS).map(card => [card.effect.value, card]));
  const PREVIOUS_PLANET_GAINS = {
    'planet-mist': { base: 20, factor: 1 },
    'planet-beacon': { base: 18, factor: 1 },
    'planet-mirror': { base: 15, factor: 1 },
    'planet-ember': { base: 8, factor: 1 },
  };
  const COMPANIONS = rabbitBook?.byId || {};
  const VARIETY_COMPANIONS = rabbitBook?.playedBalanceV10 || COMPANIONS;
  const STRATEGY_COMPANIONS = rabbitBook?.playedBalanceV9 || COMPANIONS;
  const GROUP_COMPANIONS = rabbitBook?.playedBalanceV8 || COMPANIONS;
  const CHAIN_COMPANIONS = rabbitBook?.playedBalanceV7 || COMPANIONS;
  const PLAYED_COMPANIONS = rabbitBook?.playedBalanceV6 || COMPANIONS;
  const PRE_PLAYED_COMPANIONS = rabbitBook?.prePlayedBalance || COMPANIONS;
  const REDRAW_REFUNDS = new Set(['flushRefund', 'pairRefund']);
  const STATION_SUPPORT = new Set(['pairSeal', ...REDRAW_REFUNDS]);
  const COMPANION_FAMILIES = Object.fromEntries((rabbitBook?.families || []).map(family => [family.id, family]));
  const EARLY_CREW_VISITS = 4;
  const SEAL_COMPANIONS = new Set(['rabbit-seal-reader', 'rabbit-twin-engraving', 'rabbit-glass-etcher',
    'rabbit-closed-drawer', 'rabbit-gilded-blank']);
  const SEAL_UPGRADE = 'rabbit-side-wax';
  const PAIR_BRIDGE = 'rabbit-cross-thread';
  const PRE_PLAYED_CONNECTIONS = [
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
  const PRE_PLAYED_SET_LIST = synergyBook?.previousSets || SET_LIST;
  const PRE_PLAYED_SETS = Object.fromEntries(PRE_PLAYED_SET_LIST.map(set => [set.id, set]));
  const VARIETY_SET_LIST = synergyBook?.varietySets || SET_LIST;
  const VARIETY_SETS = Object.fromEntries(VARIETY_SET_LIST.map(set => [set.id, set]));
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
    'free-workshop': { name: '雾巷赠票', kind: 'giftPack', timing: 'market', amount: 1 },
    'crew-recruit': { name: '同行调令', kind: 'recruitFamily', timing: 'market', amount: 1 },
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
  const MARKET_SKIP_POOLS = {
    small: [...UPDATED_SKIP_POOLS.small, 'free-workshop'],
    big: [...UPDATED_SKIP_POOLS.big, 'crew-recruit'],
  };
  const SKIP_PLANET_HANDS = ['high', 'pair', 'twoPair', 'three', 'straight', 'flush', 'fullHouse', 'five', 'flushHouse', 'flushFive'];
  const SKIP_MODIFIERS = { extraPlays: 0, firstBase: 0, steadyBase: 0, marketRerolls: 0, hireCredit: 0, bounty: 0, giftPack: 0, recruitFamily: null };
  const MAX_SWAPS = 4;
  const MAX_INTEREST = 5;
  const INTEREST_STEP = 6;
  const VAULT_INTEREST = 2;
  const PACK_CHOICE_COUNT = 3;
  const PACK_STOCK_VERSION = 14;
  const OPEN_USE_PACK_STOCK = 13;
  const PRE_OPEN_USE_PACK_STOCK = 12;
  const PRE_DECKBUILD_PACK_STOCK = 11;
  const PLAYING_REPLACEMENT_COST = 2;
  const EXPRESS_TICKET_CHANCE = 45;
  const REPAIR_TARGET = 3;
  const REPAIR_TICKETS = Object.freeze(['fortune-ember', 'fortune-carbon-copy', 'fortune-relay-coat', 'fortune-brake-shoe']);
  const REROLL_COSTS = [3, 5];
  const MARKET_SPEND_TARGET = 8;
  const ON_TIME_HANDS = 2;
  const ON_TIME_BONUS = 2;
  const PACK_REROLL_DISCOUNT = 2;
  const VETERAN_SALE_BONUS = 2;
  const MARKET_GROWTH = new Set(['spendGrowth', 'veteranSaleGrowth']);
  const VETERAN_STEPS = new Set(['companion', 'companionFactor', 'companionFinal', 'companionCoins', 'companionGrowth',
    'companionUtility', 'cardReplay', 'stationEconomy']);
  const EMPTY_MARKET_ECONOMY = Object.freeze({ spend: 0, packDiscount: 0, veteranSaleUsed: false });
  const SALE_KINDS = {
    companion: { field: 'companions', catalog: COMPANIONS },
    fortune: { field: 'fortunes', catalog: FORTUNE_INVENTORY },
  };
  const SHOP_CATALOG = { companion: COMPANIONS, fortune: FORTUNES, planet: PLANETS, pack: PACKS, pass: PASSES };
  const RETIRED_OFFER_KINDS = new Set(['relic', 'item', 'seal', 'study', 'purse']);
  const SAVE_VERSION = 4;
  const COMPARISON_VERSION = 12;
  const VARIETY_COMPARISON = 10;
  const STRATEGY_COMPARISON = 9;
  const GROUP_COMPARISON = 8;
  const CHAIN_COMPARISON = 7;
  const PLAYED_COMPARISON = 6;
  const PRE_PLAYED_COMPARISON = 5;
  const PREVIOUS_BALANCE_VERSION = 3;
  const BUILD_RULES_VERSION = 9;
  const TERMINAL_RULE_VERSION = 3;
  const BONUS_TERMINAL_RULE_VERSION = 2;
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
    if (comparisonVersion <= PREVIOUS_BALANCE_VERSION && rabbitBook?.previousBalance?.[id]) return rabbitBook.previousBalance[id];
    if (comparisonVersion <= PRE_PLAYED_COMPARISON) return PRE_PLAYED_COMPANIONS[id];
    if (comparisonVersion <= PLAYED_COMPARISON) return PLAYED_COMPANIONS[id];
    if (comparisonVersion <= CHAIN_COMPARISON) return CHAIN_COMPANIONS[id];
    if (comparisonVersion <= GROUP_COMPARISON) return GROUP_COMPANIONS[id];
    if (comparisonVersion <= STRATEGY_COMPARISON) return STRATEGY_COMPANIONS[id];
    return comparisonVersion <= VARIETY_COMPARISON ? VARIETY_COMPANIONS[id] : COMPANIONS[id];
  }

  function planetGains(planet, comparisonVersion) {
    return (comparisonVersion <= PREVIOUS_BALANCE_VERSION ? PREVIOUS_PLANET_GAINS[planet?.id] : null) ?? planet;
  }

  function handUpgrades(state, id) {
    const studyLevel = state.upgrades[id] || 0;
    const planet = PLANETS_BY_HAND[id];
    const planetLevel = planet ? state.planetLevels?.[id] || 0 : 0;
    const gains = planetGains(planet, state.comparisonVersion);
    return {
      studyLevel, studyBase: studyLevel * STUDY_BASE_PER_LEVEL, planet, planetLevel, gains,
      planetBase: (gains?.base ?? 0) * planetLevel,
      planetFactor: (gains?.factor ?? 0) * planetLevel,
    };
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
    return Array.isArray(state?.passes) && state.passes.some(id => PASSES[id]?.effect === effect);
  }

  function handCapacity(state) {
    return HAND_SIZE + Number(hasPass(state, 'hand-size'));
  }

  function fortuneCapacity(state) {
    return MAX_FORTUNES + Number(hasPass(state, 'pouch-size'));
  }

  function companionOfferCapacity(state) {
    return SHOP_COMPANION_SLOTS + Number(hasPass(state, 'market-size'));
  }

  function passAllowed(state, pass) {
    const challenge = challengeFor(state);
    if (pass.effect === 'interest') return !challenge?.noInterest;
    if (pass.effect === 'swap') return (challenge?.swapLimit ?? MAX_SWAPS) > 2;
    if (pass.effect === 'market-size') return !challenge?.banCompanions;
    return true;
  }

  function nextBlindSwaps(state) {
    return 2 + Number(hasPass(state, 'swap'));
  }

  function usesStationRule(stage) {
    return !stage.blindType || stage.blindType === 'boss';
  }

  function terminalTactic(state, stage) {
    // Existing runs omit the version and keep their original station tactics.
    const id = stage.templateId || stage.id;
    if (state?.terminalRules === TERMINAL_RULE_VERSION && TERMINAL_CONSTRAINTS[id]) return TERMINAL_CONSTRAINTS[id];
    if ([TERMINAL_RULE_VERSION, BONUS_TERMINAL_RULE_VERSION].includes(state?.terminalRules)) return TERMINAL_RULES_V2[id];
    return state?.stationTactics ? TERMINAL_TACTICS[stage.id] : undefined;
  }

  function terminalPlayProblem(state, cards, hand, tactic) {
    if (tactic?.kind === 'no-repeat' && hand.id !== 'high' && hand.id === state.lastHand) {
      return '上一手已打出这个牌型。请换一种牌型。';
    }
    if (tactic?.kind === 'minimum-three' && cards.length < Math.min(3, state.hand.length)) return tactic.ruleLabel;
    return null;
  }

  function terminalRedrawProblem(state) {
    if (state?.phase !== 'play' || state.lastHand !== null) return null;
    const tactic = terminalTactic(state, activeStage(state));
    return tactic?.kind === 'first-play' ? tactic.ruleLabel : null;
  }

  function terminalPlayRestriction(state, ids) {
    const cards = selectedCards(state, ids);
    if (!cards) return null;
    const tactic = terminalTactic(state, activeStage(state));
    if (!tactic || tactic.points) return null;
    return terminalPlayProblem(state, cards, classifyHand(cards).hand, tactic);
  }

  function stageInfo(stage, state) {
    const { id, name, description, ruleLabel, target, reward, art, scene, blindType, chapter, templateId } = stage;
    const challenge = state ? challengeFor(state) : null;
    const hands = Math.max(1, (stage.hands || 4) + (challenge?.handDelta || 0));
    const goal = Math.min(MAX_ENDLESS_TARGET, Math.max(1, Math.round(target * (challenge?.targetScale || 1))));
    const tactic = terminalTactic(state, stage);
    const label = !usesStationRule(stage) ? null : tactic?.ruleLabel ?? (stage.clock && hands < BELL_SCHEDULE.length
      ? `本挑战的 ${hands} 声钟依次对应 ${BELL_SCHEDULE.slice(0, hands).join('、')} 张牌。` : ruleLabel);
    return { id, name, description, ruleLabel: label, target: goal, reward, art, hands, rules: 'current',
      ...(blindType && { blindType, chapter, scene }), ...(templateId && { templateId }),
      ...(tactic?.kind && { terminalKind: tactic.kind, ...(!tactic.points && { terminalConstraint: true }) }) };
  }

  function activeStage(state) {
    const { id } = state.stage;
    return STAGE_BY_ID[id] || BLIND_BY_ID[id] ||
      stageOptions(state, state.round).find(option => option.id === id);
  }

  function ruleFor(state) {
    const stage = activeStage(state);
    const description = stage.description;
    const tactic = terminalTactic(state, stage);
    if (!stage.clock || tactic) {
      return { label: usesStationRule(stage) ? tactic?.ruleLabel ?? stage.ruleLabel : null, description,
        orderedEndpoints: tactic?.id === 'rail-coppercog' && !tactic.kind, schedule: null, step: null, cardCount: null, bonus: null };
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
    drawCards(state, handCapacity(state) - state.hand.length);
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
      marketRewards: blind,
      ...(blind && { terminalRules: TERMINAL_RULE_VERSION }),
      deckId: deck?.id || 'standard',
      challengeId: challenge?.id || null,
      endless: false,
      rng: seedNumber(normalized),
      round: blind && chooseFirst === true ? 0 : 1,
      coins: deck?.coins ?? 4,
      companions: challenge?.banCompanions ? [] : (deck?.companions || ['lamplighter']).slice(),
      companionGrowth: {},
      companionRecruitPlay: {},
      marketEconomy: { ...EMPTY_MARKET_ECONOMY },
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

  function skipRewardInfo(id, { amount = SKIP_REWARDS[id].amount, handId, cards, family } = {}) {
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
    } else if (reward.kind === 'giftPack') {
      reward.short = '下次夜市送机务票包';
      reward.detail = '下次进入夜市时，可免费打开一包雾签匣。';
    } else if (reward.kind === 'recruitFamily') {
      reward.family = family;
      reward.short = `夜市补充${COMPANION_FAMILIES[family]?.name}伙伴`;
      reward.detail = `下一次夜市额外出售一位${COMPANION_FAMILIES[family]?.name}伙伴，刷新时保留。`;
    } else if (reward.kind === 'bounty') {
      reward.short = `通过终点站 +${amount} 金币`;
      reward.detail = `通过下一个终点站后，额外获得 ${amount} 金币。`;
    }
    return reward;
  }

  function skipPlanetHand(state, amount, rng) {
    const choices = SKIP_PLANET_HANDS.filter(id => handDiscovered(state, id) && (state.planetLevels[id] || 0) + amount <= planetUpgradeLimit(state));
    if (!choices.length) return null;
    const recent = state.settlements.slice(-10).map(entry => entry.handName);
    const votes = choices.map(id => recent.filter(name => name === HAND_BY_ID[id].name).length);
    const mostPlayed = Math.max(...votes);
    const finalists = choices.filter((_, index) => votes[index] === mostPlayed);
    return finalists[random(rng, finalists.length)];
  }

  function skipPool(state, type) {
    if (state.marketRewards) return MARKET_SKIP_POOLS[type];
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
    } else if (definition.kind === 'giftPack') {
      if (canReserveMarketReward(state) && packPool(state, PACKS['pack-fog']).length >= PACK_CHOICE_COUNT) reward = skipRewardInfo(id);
    } else if (definition.kind === 'recruitFamily') {
      if (canReserveMarketReward(state) && !challengeFor(state)?.banCompanions) {
        const candidates = Object.values(COMPANIONS).filter(card => card.family !== 'utility' && !state.companions.includes(card.id));
        const families = [...new Set(candidates.map(card => card.family))];
        const preferred = families.filter(family => preferredCompanionFamilies(state).has(family));
        const available = preferred.length ? preferred : families;
        if (available.length) reward = skipRewardInfo(id, { family: available[random(rng, available.length)] });
      }
    } else {
      reward = skipRewardInfo(id);
    }
    reward ??= skipRewardInfo(pool[0]);
    if (reward.kind === 'coins' && (!Number.isSafeInteger(state.coins + reward.amount) || !Number.isSafeInteger(state.earned + reward.amount))) return null;
    return reward;
  }

  function canReserveMarketReward(state) {
    return stageOptions(state, state.round + 3).length > 0;
  }

  function queuedSkipReward({ id, amount, family }) {
    return skipRewardInfo(id, { amount: amount ?? LEGACY_SKIP_AMOUNTS[id], family });
  }

  function pendingSkipRewards(state) {
    if (!state?.skipRewards) return [];
    const { queued, firstBase, steadyBase, marketRerolls, hireCredit, bounty, giftPack, recruitFamily } = state.skipRewards;
    const rewards = queued.map(queuedSkipReward);
    for (const [id, amount] of [['first-base', firstBase], ['steady-fire', steadyBase], ['market-coupon', marketRerolls],
      ['hire-credit', hireCredit], ['terminus-bounty', bounty], ['free-workshop', giftPack]]) {
      if (amount) rewards.push(skipRewardInfo(id, { amount }));
    }
    if (recruitFamily) rewards.push(skipRewardInfo('crew-recruit', { family: recruitFamily }));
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
      state.skipRewards.queued.push({ id: reward.id, stageId, amount: reward.amount, ...(reward.family && { family: reward.family }) });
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
      } else if (reward.kind === 'recruitFamily') {
        state.skipRewards.recruitFamily = reward.family;
      } else if (['steadyBase', 'marketRerolls', 'hireCredit', 'bounty', 'giftPack'].includes(reward.kind)) {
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
  function captureComparison(state, cards, luckKey) {
    const { id, rules, hands, target } = state.stage;
    return {
      version: COMPARISON_VERSION,
      buildRules: BUILD_RULES_VERSION,
      singleEnchantment: true,
      simpleStations: true,
      hiddenHands: true,
      ...(luckKey !== undefined && { luckKey }),
      ...(state.terminalRules && { terminalRules: state.terminalRules }),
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
      ...(hasPass(state, 'hand-size') && { passes: ['pass-coach'] }),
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
      deckSize: state.deck.length,
      skipRewards: { extraPlays: state.skipRewards.extraPlays, firstBase: state.skipRewards.firstBase, steadyBase: state.skipRewards.steadyBase },
      pendingTrace: state.pendingTrace.map(step => ({ ...step })),
    };
  }

  function comparisonContext(state, ids) {
    if (!state) return null;
    const cards = selectedCards(state, ids);
    return cards && !terminalPlayRestriction(state, ids) ? captureComparison(state, cards) : null;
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
      hiddenHands: snapshot.hiddenHands === true,
      luckKey: snapshot.luckKey,
    });
  }

  function validSubset(selected, original) {
    return Array.isArray(selected) && new Set(selected).size === selected.length && selected.every(id => original.includes(id));
  }

  function classifyHand(cards, suitCounts = CARD_SUITS.map(suit => cards.filter(card => card.suit === suit).length), hiddenHands = true) {
    const ranks = new Map();
    for (const card of cards) ranks.set(card.rank, (ranks.get(card.rank) || 0) + 1);
    const counts = [...ranks.values()].sort((a, b) => b - a);
    const numbers = [...ranks.keys()].sort((a, b) => a - b);
    const flush = cards.length === 5 && suitCounts.includes(5);
    const wheel = numbers.join(',') === '2,3,4,5,14';
    const straight = numbers.length === 5 && (numbers[4] - numbers[0] === 4 || wheel);
    const result = (id, scoringCards = cards) => ({ hand: HAND_BY_ID[id], scoringCards });
    const matching = count => cards.filter(card => ranks.get(card.rank) === count);
    if (hiddenHands && counts[0] === 5) return result(flush ? 'flushFive' : 'five');
    if (hiddenHands && flush && counts[0] === 3 && counts[1] === 2) return result('flushHouse');
    if (straight && flush) return result('straightFlush');
    if (counts[0] >= 4) return result('four', matching(counts[0]).slice(0, 4));
    if (counts[0] === 3 && counts[1] === 2) return result('fullHouse');
    if (flush) return result('flush');
    if (straight) return result('straight');
    if (counts[0] === 3) return result('three', matching(3));
    if (counts[0] === 2) return result(counts[1] === 2 ? 'twoPair' : 'pair', matching(2));
    return result('high', [cards.reduce((highest, card) => card.rank > highest.rank ? card : highest)]);
  }

  function handDiscovered(state, id) {
    const hand = HAND_BY_ID[id];
    return Boolean(hand && (!hand.hidden || state?.settlements?.some(entry => entry.handName === hand.name)));
  }

  function handStats(state) {
    const plays = new Map();
    for (const { handName } of state.settlements) plays.set(handName, (plays.get(handName) ?? 0) + 1);
    return HANDS.filter(hand => !hand.hidden || plays.has(hand.name)).map(hand => {
      const { studyBase, planetLevel, planetBase, planetFactor } = handUpgrades(state, hand.id);
      return {
        hand, level: planetLevel + 1, base: hand.base + studyBase + planetBase, factor: hand.factor + planetFactor,
        timesPlayed: plays.get(hand.name) ?? 0,
      };
    });
  }

  function traceStep(kind, label, detail, source, before, after, unit = '分', status = 'applied') {
    return { kind, label, detail, source, before, after, unit, status };
  }

  function traceSource(reference, comparisonVersion = COMPARISON_VERSION) {
    if (typeof reference !== 'string') return null;
    const [group, id, member] = reference.split('.');
    let file = 'engine.js';
    let code;
    if (group === 'COMPANIONS' && ['points', 'grow', 'seek', 'seekCard', 'special', 'onScore', 'repeatCard', 'surge', 'chance'].includes(member) && knownId(COMPANIONS, id)) {
      const companion = companionBalance(id, comparisonVersion);
      if (!companion) return null;
      file = companion.crewTest ? 'crew-rebuild.js' : member === 'seekCard' || companion.mechanic ? 'rabbits.js'
        : comparisonVersion <= PRE_PLAYED_COMPARISON ? 'rabbits-roster.js' : 'played-balance.js';
      if (member === 'special' && companion.special === 'pairRefund') {
        file = 'engine.js';
        code = companionUtility.toString();
      } else if (member === 'special' && Object.hasOwn(economyCode, companion.special)) {
        file = 'engine.js';
        code = economyCode[companion.special].toString();
      } else if (member === 'special' && companion.special) code = companion.sourceCode;
      else if (member === 'chance' && companion.chance) code = `${companion.sourceCode}\n\n${rollCompanionChance.toString()}`;
      else if (typeof companion[member] === 'function') code = member === 'seekCard' ? companion.seekCard.toString() : companion.sourceCode;
    } else if (group === 'SETS' && (member === 'tier2' || member === 'tier3') && knownId(SETS, id)) {
      const catalog = comparisonVersion <= PRE_PLAYED_COMPARISON ? PRE_PLAYED_SETS : comparisonVersion <= VARIETY_COMPARISON ? VARIETY_SETS : SETS;
      const tier = catalog[id]?.tiers.find(candidate => `tier${candidate.pieces}` === member);
      file = 'synergy.js';
      code = tier?.sourceCode ?? tier?.amount.toString();
    } else if ((group === 'MARKS' || group === 'FINISHES') && member === 'amount') {
      file = 'expansion.js';
      const catalog = group === 'MARKS' ? MARKS : FINISHES;
      if (knownId(catalog, id)) code = catalog[id].amount.toString();
    } else if (['STAGE_BY_ID', 'BLIND_BY_ID', 'ENDLESS_BY_ID', 'TERMINAL_TACTICS', 'TERMINAL_RULES_V2'].includes(group) && member === 'points') {
      const table = { STAGE_BY_ID, BLIND_BY_ID, ENDLESS_BY_ID, TERMINAL_TACTICS, TERMINAL_RULES_V2 }[group];
      if (group !== 'STAGE_BY_ID') file = 'expansion.js';
      code = Object.hasOwn(table, id) ? table[id].sourceCode ?? table[id].points?.toString() : null;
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
      } else if (['marketRerolls', 'hireCredit', 'bounty', 'giftPack', 'recruitFamily'].includes(kind)) {
        code = { marketRerolls: rerollShop, hireCredit: buy, bounty: stagePayout, giftPack: buy, recruitFamily: openShop }[kind].toString();
      } else {
        code = ['coins', 'planet', 'seal'].includes(kind) ? grantSkipReward.toString() : activateSkipRewards.toString();
      }
    } else if (group === 'useFortune' && fortuneCard(id)) {
      code = fortuneTargetCount(id) ? applyCardFortune.toString() : applyFortune.toString();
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
      if (upgrade) code = `const STUDY_BASE_PER_LEVEL = ${STUDY_BASE_PER_LEVEL};\n\n${handUpgrades.toString()}`;
      const matchingLines = Object.hasOwn(previewLines, reference) ? previewLines[reference] : null;
      if (matchingLines) code = preview.toString().split('\n').filter(line => matchingLines.some(fragment => line.includes(fragment))).map(line => line.trim()).join('\n');
    }
    return code ? { file, symbol: reference, code } : null;
  }

  function setContributions(state, strategy, activeCompanions) {
    if (state.companions.length < 2) return [];
    const context = { ...strategy, activeCompanions };
    const contributions = [];
    const setList = state.comparisonVersion <= PRE_PLAYED_COMPARISON ? PRE_PLAYED_SET_LIST
      : state.comparisonVersion <= VARIETY_COMPARISON ? VARIETY_SET_LIST : SET_LIST;
    for (const set of setList) {
      const pieces = set.pieces.companion.filter(id => state.companions.includes(id)).length;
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

  function mixSeed(value) {
    value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
    return (value ^ (value >>> 16)) >>> 0;
  }

  function rollCompanionChance(luckKey, id, cardId, replayIndex, chance, rebuild) {
    const value = seedNumber(JSON.stringify(['companion-luck', luckKey, id, cardId ?? null, replayIndex]));
    if (!rebuild) return random({ rng: value }, 100) < chance;
    // Mix adjacent card IDs and repeat indices before converting the unsigned roll to a rate.
    return mixSeed(value) / 0x100000000 * 100 < chance;
  }

  function preview(state, ids, options) {
    const cards = selectedCards(state, ids);
    if (!cards) return null;

    const suitNames = Object.keys(SUITS);
    const suitCounts = suitNames.map(suit => cards.filter(card => card.suit === suit).length);
    const colors = new Set(cards.map(card => SUITS[card.suit].red));
    const { hand, scoringCards } = classifyHand(cards, suitCounts, options?.hiddenHands !== false);
    const changed = state.lastHand !== null && state.lastHand !== hand.id;
    const firstHand = state.handsLeft === state.stage.hands;
    const context = { cards, colors, suitCounts, changed, firstHand, scoringCards };
    const stage = activeStage(state);
    const tactic = terminalTactic(state, stage);
    const restriction = terminalPlayProblem(state, cards, hand, tactic);
    if (restriction) return { hand, cards, scoringCards, restriction, trace: [] };
    const trace = state.pendingTrace.map(step => ({ ...step }));
    const effects = [];
    const rebuild = (state.comparisonVersion ?? COMPARISON_VERSION) > VARIETY_COMPARISON;
    let points = 0;
    let factor = hand.factor;
    let hasChance = false;
    let luckHits = 0;

    function companionChance(companion, context, value, replayIndex = 0) {
      const { id, name, chance, chanceTest } = companion;
      if (!chance || !value) return { amount: value };
      if (chanceTest && !chanceTest(context)) return { amount: 0 };
      hasChance = true;
      const cardId = context.card?.id;
      const unknown = options?.luckKey === undefined;
      const hit = !unknown && rollCompanionChance(options.luckKey, id, cardId, replayIndex, chance, rebuild);
      if (hit) luckHits++;
      const detail = unknown ? `${chance}% 概率 · 待判定` : hit ? `${chance}% 概率 · 命中` : `${chance}% 概率 · 未命中`;
      const step = traceStep('companionLuck', name, detail, `COMPANIONS.${id}.chance`, 0, Number(hit), '次',
        unknown ? 'pending' : hit ? 'applied' : 'skipped');
      if (cardId) step.cardId = cardId;
      return { amount: hit ? value : 0, luck: step };
    }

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
    const { studyLevel, studyBase, planet, gains, planetLevel, planetBase, planetFactor } = handUpgrades(state, hand.id);
    if (studyLevel) {
      add('study', '牌谱升级', `已购买 ${studyLevel} 份对应牌谱，每份增加 ${STUDY_BASE_PER_LEVEL} 底分。`, `state.upgrades.${hand.id}`, studyBase);
    }
    if (planet && planetLevel) {
      add('planetBase', planet.name, `本局${hand.name}已用星历提升 ${planetLevel} 次，每次增加 ${gains.base} 底分。`, `PLANETS.${planet.id}.base`, planetBase);
      const before = factor;
      factor += planetFactor;
      trace.push(traceStep('planetFactor', planet.name, `每级星图增加 ${gains.factor} 倍率。`, `PLANETS.${planet.id}.factor`, before, factor, '倍'));
    }
    const base = points;

    const scoring = new Set(scoringCards);
    const keptCards = keptAfterSelection(state, cards);
    const coinMarks = [];
    let finishTimes;
    const crew = state.companions.map(id => companionBalance(id, state.comparisonVersion));
    const cardCrew = crew.filter(companion => companion.onScore || companion.repeatCard);
    const cardTriggered = new Set();
    let cardPoints = 0;
    let cardReplays = 0;
    let sealReplays = 0;

    function addCardPoints(card, name) {
      const pointsForCard = rankPoints(card.rank);
      add('card', name, `这张计分牌贡献 ${pointsForCard} 点。`, 'preview.cardPoints', pointsForCard, card.id);
      cardPoints += pointsForCard;
    }

    function scoreCard({ card, name, enchantment, replayIndex = 0 }) {
      const replay = replayIndex > 0;
      const replays = [];
      addCardPoints(card, name);
      if (card.seal) addEffect('seal', `${name} · 灯印`, '本牌每次计分时，底分 +11。', 'preview.seals', 11, card.id);
      if (enchantment) {
        const { effect, group } = enchantment;
        const amount = effect.amount();
        const label = `${name} · ${effect.name}`;
        const source = `${group}.${effect.id}.amount`;
        const contribution = { label, detail: effect.description, source, amount, cardId: card.id };
        if (effect.lane === 'repeat') {
          if (!replay) replays.push(contribution);
        } else if (effect.lane === 'base') {
          addEffect('markBase', label, effect.description, source, amount, card.id);
        } else if (effect.lane === 'factor') {
          const before = factor;
          factor += amount;
          trace.push({ ...traceStep('markFactor', label, effect.description, source, before, factor, '倍'), cardId: card.id });
        } else if (effect.lane === 'coins') {
          coinMarks.push(contribution);
        } else if (effect.lane === 'times') {
          finishTimes ??= contribution;
        }
      }
      const clock = { ...context, card, hand, replay, planetLevel, lastHand: state.lastHand, handsLeft: state.handsLeft,
        swapsUsed: state.swapsUsed, coins: state.coins, deckSize: state.deck?.length ?? state.deckSize };
      let sealReplay;
      for (const companion of cardCrew) {
        const { id, name: label, description: detail, onScore, repeatCard } = companion;
        const { amount, luck } = companionChance(companion, clock, onScore?.(clock), replayIndex);
        if (luck) trace.push(luck);
        if (amount) {
          cardTriggered.add(id);
          const source = `COMPANIONS.${id}.onScore`;
          if (companion.lane === 'base') addEffect('companion', label, detail, source, amount, card.id);
          else {
            const before = factor;
            factor += amount;
            trace.push({ ...traceStep('companionFactor', label, detail, source, before, factor, '倍'), operation: 'add', cardId: card.id });
          }
        }
        const repeats = !replay && repeatCard?.(clock);
        if (repeats) {
          const request = { label, detail, source: `COMPANIONS.${id}.repeatCard`, amount: repeats };
          if (card.seal && (state.comparisonVersion ?? COMPARISON_VERSION) > GROUP_COMPARISON) {
            const priority = companion.sealReplayPriority ?? 1;
            if (!sealReplay || priority > sealReplay.priority) sealReplay = { ...request, id, priority };
          } else {
            cardTriggered.add(id);
            replays.push(request);
          }
        }
      }
      if (sealReplay) {
        cardTriggered.add(sealReplay.id);
        replays.push(sealReplay);
      }
      return replays;
    }

    for (const card of cards) {
      const name = `${SUITS[card.suit].label} ${rankLabel(card.rank)}`;
      if (!scoring.has(card)) {
        const detail = hand.id === 'four' && scoringCards[0].rank === card.rank
          ? '这张牌超出四条的计分张数。' : '这张牌未组成牌型，不计分。';
        add('cardSkipped', name, detail, 'classifyHand', 0, card.id);
        continue;
      }
      const effect = card.mark ? MARKS[card.mark] : FINISHES[card.finish];
      const enchantment = effect && { effect, group: card.mark ? 'MARKS' : 'FINISHES' };
      const play = { card, name, enchantment };
      let replayIndex = 0;
      for (const { label, detail, source, amount } of scoreCard(play)) {
        trace.push({ ...traceStep('cardReplay', label, detail, source, 0, amount, '次', amount ? 'applied' : 'skipped'), cardId: card.id });
        for (let pass = 0; pass < amount; pass++) {
          cardReplays++;
          if (card.seal) sealReplays++;
          scoreCard({ ...play, replayIndex: ++replayIndex });
        }
      }
    }
    const seals = scoringCards.filter(card => card.seal).length;
    const bell = stage.clock && !tactic ? ruleFor(state) : null;
    const bellMatched = bell !== null && cards.length === bell.cardCount;
    const redCount = suitCounts[1] + suitCounts[3];
    const strategy = {
      ...context, rankPoints, hasEnchantment,
      keptCards, cardReplays, sealReplays,
      searchedScoring: state.searchedCardId != null && scoringCards.some(card => card.id === state.searchedCardId),
      suitCounts: Object.fromEntries(suitNames.map((suit, index) => [suit, suitCounts[index]])),
      hand, redCount, blackCount: cards.length - redCount, lastHand: state.lastHand,
      firstHand, handsLeft: state.handsLeft, swapsLeft: state.swapsLeft, swapsUsed: state.swapsUsed,
      planetLevel, stationPlays: state.stage.hands - state.handsLeft,
      round: state.round, currentScore: state.score, target: state.stage.target, coins: state.coins,
      deckSize: state.deck?.length ?? state.deckSize,
      companionCount: state.companions.length, seals,
      atBellTower: Boolean(bell || stage.id === 'gate'), bellMatched, bellCardCount: bell?.cardCount ?? null, cardPoints,
    };
    const companionGrowth = { ...state.companionGrowth };
    const growthSteps = [];
    let leftScored = false;
    const companions = crew.flatMap((companion, index) => {
      if (companion.onScore || companion.repeatCard) return [];
      const { id, lane, name: label, description: detail, points: evaluate, grow, growthCap = 0, mechanic, surge } = companion;
      const growth = companionGrowth[id] ?? 0;
      const companionContext = { ...strategy, growth, leftScored, luckHits };
      const { amount, luck } = companionChance(companion, companionContext, evaluate(companionContext));
      if (rebuild && luck) trace.push(luck);
      const triggeredBy = amount && leftScored && mechanic?.startsWith('relay') ? crew[index - 1]?.id : null;
      leftScored = lane === 'times' ? amount > 1 : ['base', 'factor', 'final'].includes(lane) && amount > 0;
      if (grow) {
        const after = Math.min(growthCap, growth + grow(companionContext));
        if (after > growth) companionGrowth[id] = after;
        growthSteps.push(traceStep('companionGrowth', label, detail, `COMPANIONS.${id}.grow`, growth, after, '次', after > growth ? 'pending' : 'skipped'));
      }
      const contribution = { id, lane, label, detail, source: `COMPANIONS.${id}.points`, amount, triggeredBy, luck: rebuild ? null : luck };
      return surge ? [contribution, { id, lane: 'times', label, detail, source: `COMPANIONS.${id}.surge`, amount: surge(companionContext) }] : [contribution];
    });
    const activeCompanions = new Set([...cardTriggered, ...companions.filter(({ lane, amount }) => lane !== 'redraw' && amount > 0).map(({ id }) => id)]);
    for (const { label, detail, source, amount, triggeredBy, luck } of companions.filter(({ lane }) => lane === 'base')) {
      if (luck) trace.push(luck);
      const step = addEffect('companion', label, detail, source, amount);
      if (triggeredBy) step.triggeredBy = triggeredBy;
    }

    for (const [id, amount] of [['first-base', firstHand ? state.skipRewards?.firstBase : 0], ['steady-fire', state.skipRewards?.steadyBase]]) {
      if (!amount) continue;
      const reward = skipRewardInfo(id, { amount });
      addEffect('skipBonus', reward.name, reward.detail, `SKIP_REWARDS.${id}`, amount);
    }

    const stationRule = tactic ?? stage;
    if (stationRule.points && (usesStationRule(stage) || options?.legacyStationBonuses)) {
      const stageSource = tactic?.kind ? 'TERMINAL_RULES_V2' : tactic ? 'TERMINAL_TACTICS'
        : stage.templateId ? 'ENDLESS_BY_ID' : stage.blindType ? 'BLIND_BY_ID' : 'STAGE_BY_ID';
      addEffect('stage', stage.name, stationRule.ruleLabel, `${stageSource}.${stage.templateId || stage.id}.points`, stationRule.points(context));
    } else if (bell?.cardCount) {
      addEffect('bell', '钟声', `本手钟声要求 ${bell.cardCount} 张牌，实际打出 ${cards.length} 张。`, 'ruleFor', bellMatched ? bell.bonus : 0);
    }
    const sets = setContributions(state, { ...strategy, luckHits }, activeCompanions);
    for (const { label, detail, source, amount } of sets.filter(entry => entry.lane === 'base')) {
      addEffect('setBase', label, detail, source, amount);
    }
    const bonus = points - base - cardPoints;

    for (const { lane, label, detail, source, amount, triggeredBy, luck } of companions.filter(({ lane }) => lane === 'factor' || lane === 'times')) {
      if (luck) trace.push(luck);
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
    if (finishTimes) {
      const { label, detail, source, amount, cardId } = finishTimes;
      const before = factor;
      factor *= amount;
      trace.push({ ...traceStep('finishTimes', label, detail, source, before, factor, '倍'), operation: 'multiply', cardId });
    }
    const product = points * factor;
    trace.push(traceStep('multiply', '牌型倍率', `计分底数乘以 ${factor}。`, 'preview.product', points, product));
    let finalPoints = product;
    for (const { label, detail, source, amount, luck } of companions.filter(({ lane }) => lane === 'final')) {
      if (luck) trace.push(luck);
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
    for (const { detail, amount, label, source, cardId } of coinMarks) {
      const before = coinsAfter;
      coinsAfter += amount;
      trace.push({ ...traceStep('markCoins', label, detail, source, before, coinsAfter, '枚'), cardId });
    }
    for (const { label, detail, source, amount, luck } of companions.filter(({ lane }) => lane === 'coins')) {
      if (luck) trace.push(luck);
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
      coinGain, coinsAfter, companionGrowth, companionActions, floorApplied: score !== finalPoints, ...(hasChance && { hasChance }) };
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
    if (type === 'planet') return handDiscovered(state, value) && (state.planetLevels[value] || 0) < planetUpgradeLimit(state);
    if (type === 'swap') return (challengeFor(state)?.swapLimit ?? MAX_SWAPS) > 2;
    if (type === 'remove') return state.deck.length > MIN_DECK_SIZE;
    return true;
  }

  function ticketRole(card) {
    if (['seal', 'mark', 'finish'].includes(card.effect.type)) return 'enchant';
    if (FACE_FORTUNES.has(card.effect.type)) return 'edit';
    return 'utility';
  }

  function fitsDeck(state, card) {
    return !card.target || card.target === 'none' || state.deck.some(face => canTargetFortune(state, card, face.id, [], state.deck));
  }

  function packPool(state, pack, stockVersion = PACK_STOCK_VERSION) {
    if (pack.pool === 'companion') {
      const stocked = new Set(shelfCompanions(state.offers));
      return Object.values(COMPANIONS).filter(card => companionInMode(state.mode, card) && (card.packStockVersion ?? 0) <= stockVersion &&
        !state.companions.includes(card.id) && !stocked.has(card.id));
    }
    const pool = pack.pool === 'planet' ? PLANETS : pack.pool === 'fortune' ? FORTUNES : FORTUNE_INVENTORY;
    const sample = stockVersion >= OPEN_USE_PACK_STOCK ? sampleWorkshopCards(state) : null;
    return Object.values(pool).filter(card => consumableAllowed(state, card) &&
      (stockVersion === PRE_DECKBUILD_PACK_STOCK ? card.effect.type !== 'suit-set' : !card.legacy) &&
      (!sample || (fortuneTargetCount(card.id)
        ? sample.some(face => canTargetFortune(state, card, face.id, [], sample))
        : canApplyFortune(state, card))));
  }

  function hasPackSpace(state, pack) {
    if (pack.pool === 'playing') {
      return !state.deck.some(card => packedCardRound(card.id) === state.round) &&
        (state.deck.length < MAX_DECK_SIZE || state.deck.some(card => !hasEnchantment(card)));
    }
    if (pack.pool === 'companion') return !challengeFor(state)?.banCompanions && state.companions.length < MAX_COMPANIONS;
    return true;
  }

  function deckAffinity(state) {
    const { ranks, suits, total } = deckComposition(state);
    const rankVotes = new Map(STARTING_RANKS.map(rank => [rank, 0]));
    const suitVotes = new Map(CARD_SUITS.map(suit => [suit, 0]));
    for (const entry of state.settlements.slice(-6)) {
      const cards = entry.scoringCards || entry.cards;
      if (['flush', 'straightFlush', 'flushHouse', 'flushFive'].some(id => entry.handName === HAND_BY_ID[id].name)) {
        const suit = cards[0]?.suit;
        if (suit) suitVotes.set(suit, suitVotes.get(suit) + 1);
      }
      if (cards.length > 1 && entry.handName !== HAND_BY_ID.flush.name && entry.handName !== HAND_BY_ID.straightFlush.name) {
        const counts = new Map();
        for (const { rank } of cards) counts.set(rank, (counts.get(rank) || 0) + 1);
        for (const [rank, copies] of counts) {
          if (copies > 1) rankVotes.set(rank, rankVotes.get(rank) + copies - 1);
        }
      }
    }
    const suitFloor = Math.max(Math.floor(total / CARD_SUITS.length), Object.values(suits).sort((a, b) => b - a)[1] + 1);
    const rankScores = new Map(STARTING_RANKS.map(rank => [rank, 3 * Math.max(0, ranks[rank] - 4) + Math.min(6, rankVotes.get(rank))]));
    const suitScores = new Map(CARD_SUITS.map(suit => [suit, Math.max(0, suits[suit] - suitFloor) + Math.min(6, 2 * suitVotes.get(suit))]));
    return { rankScores, suitScores };
  }

  function playingPackCards(state, pack, stockVersion = PACK_STOCK_VERSION) {
    const pool = shuffle(marketRng(state, pack.id), buildDeck());
    const identify = (card, index, packRole) => ({ ...card, id: `pack-card-${state.round}-${index + 1}`, ...(packRole && { packRole }) });
    if (stockVersion === PRE_DECKBUILD_PACK_STOCK) return pool.slice(0, PACK_CHOICE_COUNT).map((card, index) => identify(card, index));

    const { rankScores, suitScores } = deckAffinity(state);
    const affinity = card => rankScores.get(card.rank) + suitScores.get(card.suit);
    const focused = pool.reduce((best, card) => affinity(card) > affinity(best) ? card : best, pool[0]);
    const wild = pool.find(card => card !== focused);
    const enhanced = pool.find(card => card !== focused && card !== wild);
    const enhancements = [
      ...Object.keys(MARKS).map(mark => ({ mark })), ...Object.keys(FINISHES).map(finish => ({ finish })), { seal: true },
    ];
    const enchantment = enhancements[random(marketRng(state, `${pack.id}-enchantment`), enhancements.length)];
    return [identify(focused, 0, affinity(focused) ? 'fit' : 'wild'), identify({ ...enhanced, ...enchantment }, 1, 'enhanced'), identify(wild, 2, 'wild')];
  }

  function packChoices(state, pack, stockVersion = PACK_STOCK_VERSION) {
    if (pack.pool === 'playing') return playingPackCards(state, pack, stockVersion).map(card => card.id);
    const pool = shuffle(marketRng(state, pack.id), packPool(state, pack, stockVersion));
    if (pack.pool === 'companion') {
      const connected = marketBuildConnection(state, pool, preferredCompanionFamilies(state));
      if (connected) return [connected, ...pool.filter(card => card !== connected).slice(0, PACK_CHOICE_COUNT - 1)].map(card => card.id);
    }
    if (pack.pool === 'planet') {
      const recent = state.settlements.slice(-8).map(entry => entry.handName);
      const ranked = pool.map(card => ({ card, count: recent.filter(name => name === HAND_BY_ID[card.effect.value].name).length }));
      const best = ranked.reduce((winner, item) => item.count > winner.count ? item : winner, { count: 0 });
      if (best.card) return [best.card, ...pool.filter(card => card !== best.card).slice(0, PACK_CHOICE_COUNT - 1)].map(card => card.id);
    }
    if (pack.pool === 'fortune' || pack.pool === 'mixed') {
      return curatedTickets(state, pack, pool, stockVersion).map(card => card.id);
    }
    return pool.slice(0, PACK_CHOICE_COUNT).map(card => card.id);
  }

  function curatedTickets(state, pack, pool, stockVersion) {
    const ordinary = pool.filter(card => !card.rare && card.effect.type !== 'planet');
    const held = new Set(state.fortunes);
    const available = ordinary.filter(card => fitsDeck(state, card)).sort((left, right) => Number(held.has(left.id)) - Number(held.has(right.id)));
    const choices = [];
    const express = state.round > BLINDS_PER_CHAPTER && random(marketRng(state, `${pack.id}-express`), 100) < EXPRESS_TICKET_CHANCE
      ? pool.find(card => card.rare && !held.has(card.id) && fitsDeck(state, card)) : null;
    if (pack.pool === 'mixed') choices.push(pool.find(card => card.effect.type === 'planet'));
    const edits = available.filter(card => ticketRole(card) === 'edit');
    const preferred = stockVersion >= PRE_OPEN_USE_PACK_STOCK && preferredDeckEdit(state, edits.filter(card => !held.has(card.id)));
    choices.push(preferred || edits[0]);
    if (!express || pack.pool === 'fortune') choices.push(available.find(card => ticketRole(card) === 'enchant'));
    if (express) choices.push(express);
    const fillers = [...available.filter(card => ticketRole(card) === 'utility'), ...available, ...ordinary,
      ...pool.filter(card => card.effect.type === 'planet')];
    return [...new Set([...choices, ...fillers].filter(Boolean))].slice(0, PACK_CHOICE_COUNT);
  }

  function companionOffer(piece, sold = false, recommendation) {
    const { id, name, description, art, family, price } = piece;
    return { id, kind: 'companion', name, description, art, family, price, sold, ...(recommendation && { recommendation }) };
  }

  function companionInMode(mode, card) {
    return mode === 'blind' || (!card.marketSpecial && card.special !== 'firstRerollDiscount' && !workshopBuildFor(card.id));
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

  function preferredCompanionFamilies(state, archived = false, catalog = COMPANIONS) {
    const equipped = new Set(state.companions.map(id => catalog[id]?.family).filter(id => id && id !== 'utility'));
    if (equipped.size) return equipped;
    const played = state.settlements.slice(-8).map(entry => HANDS.find(hand => hand.name === entry.handName)?.id);
    const interest = Object.values(COMPANION_FAMILIES).map(family => {
      const focus = archived && family.id === 'straight' ? ['straight', 'straightFlush'] : family.focus;
      return { id: family.id, plays: played.filter(id => focus.includes(id)).length };
    });
    const mostPlayed = Math.max(2, ...interest.map(family => family.plays));
    return new Set(interest.filter(family => family.plays === mostPlayed).map(family => family.id));
  }

  function companionRecommendation(state, offer) {
    if (offer.recommendation === 'duo' && completedTier(state, offer)) return 'duo';
    if (offer.recommendation === 'pivot' && pairPivotCandidate(state, offer) &&
        (pairPivotCards(state) || (offer.id === PAIR_BRIDGE && pairBridgeReady(state)))) return 'pivot';
    if (offer.recommendation === 'archetype' && (marketBuildFit(state, offer) ||
        (COMPANIONS[offer.id]?.crewRole ? crewMarketFit(crewMarketProfile(state), COMPANIONS[offer.id]) > 0
          : preferredCompanionFamilies(state).has(offer.family)))) return 'archetype';
    return null;
  }

  function searchPartnerFor(state, card) {
    if (!knownId(PRE_PLAYED_COMPANIONS, card?.id) || !Array.isArray(state?.companions)) return null;
    const candidate = PRE_PLAYED_COMPANIONS[card.id];
    for (const id of state.companions) {
      const partner = knownId(PRE_PLAYED_COMPANIONS, id) ? PRE_PLAYED_COMPANIONS[id] : null;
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

  function isSealCompanion(id) {
    return id === SEAL_UPGRADE || SEAL_COMPANIONS.has(id);
  }

  function marketBuildFit(state, card, { workshop = true, archived = false, catalog = archived ? PRE_PLAYED_COMPANIONS : COMPANIONS } = {}) {
    if (!knownId(catalog, card?.id) || !Array.isArray(state?.companions) || state.companions.includes(card.id)) return null;
    const candidate = catalog[card.id];
    const equipped = state.companions.filter(id => knownId(catalog, id)).map(id => catalog[id]);
    const build = workshop && workshopBuildFor(candidate.id);
    if (build) {
      const enchantedCount = state.deck.filter(card => card.finish === build.finish).length;
      const hasMaterial = enchantedCount >= (archived && candidate.id === build.finisher && build.finish === 'brake-shoe' ? 2 : 1);
      if (!hasMaterial) return null;
      const partner = equipped.find(card => workshopBuildFor(card.id) === build);
      return { reason: build.reason, partnerId: partner?.id ?? null, rank: null, enchantedCount };
    }
    const currentSeals = catalog === COMPANIONS || catalog === VARIETY_COMPANIONS || catalog === STRATEGY_COMPANIONS;
    if (currentSeals ? isSealCompanion(candidate.id) : catalog === GROUP_COMPANIONS && SEAL_COMPANIONS.has(candidate.id)) {
      const enchantedCount = state.deck.filter(card => card.seal).length;
      const needsReplay = candidate.trigger === 'replayedSeal' || candidate.trigger === 'sealReplayed';
      const partner = equipped.find(member => needsReplay ? member.repeatCard
        : currentSeals ? isSealCompanion(member.id) : SEAL_COMPANIONS.has(member.id));
      if (currentSeals && (candidate.id === SEAL_UPGRADE ? enchantedCount < 2 || !partner
        : candidate.repeatCard && state.companions.includes(SEAL_UPGRADE))) return null;
      return enchantedCount && (!needsReplay || partner)
        ? { reason: 'seal-route', partnerId: partner?.id ?? null, rank: null, enchantedCount } : null;
    }
    if (!archived) {
      if (catalog === COMPANIONS && candidate.crewRole) {
        if (!crewHasMaterial(state.deck, candidate, equipped)) return null;
        const triggerRole = crewTriggerRole(candidate);
        const provider = triggerRole && equipped.find(member => crewProvidesRole(member, triggerRole));
        if (provider) return { reason: 'played-family', partnerId: provider.id };
      }
      const partner = candidate.family !== 'utility' && equipped.find(member => member.family === candidate.family && member.lane !== candidate.lane);
      if (partner) return { reason: 'played-family', partnerId: partner.id };
      return null;
    }
    for (const [reason, anchor, supports] of PRE_PLAYED_CONNECTIONS) {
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

  function recommendedCompanion(state, pool, families, profile) {
    const budget = hiringBudget(state);
    const affordable = shuffle(marketRng(state, 'companion-fit'), pool.filter(card => card.price <= budget));
    const swapStock = state.companions.length === MAX_COMPANIONS
      ? shuffle(marketRng(state, 'companion-fit-sale'), pool.filter(card => card.price > budget)) : [];
    const candidatesWithTiers = [...affordable, ...swapStock].map(card => ({ card, tier: completedTier(state, card) }));
    const bestTier = Math.max(0, ...candidatesWithTiers.map(candidate => candidate.tier));
    const partner = bestTier && candidatesWithTiers.find(candidate => candidate.tier === bestTier)?.card;
    if (partner) return { card: partner, reason: 'duo' };
    if (earlyBuildMarket(state)) {
      const seals = state.deck.filter(card => card.seal).length;
      if (seals >= 2 && state.companions.some(isSealCompanion)) {
        const upgrade = affordable.find(card => card.id === SEAL_UPGRADE);
        if (upgrade) return { card: upgrade, reason: 'archetype' };
      }
      if (!state.companions.includes(SEAL_UPGRADE) && (seals >= 2 || (seals && state.companions.some(isSealCompanion)))) {
        const reader = affordable.find(card => card.repeatCard && SEAL_COMPANIONS.has(card.id));
        if (reader) return { card: reader, reason: 'archetype' };
      }
    }
    const materialLinks = affordable.filter(card => workshopBuildFor(card.id) || isSealCompanion(card.id));
    const connector = marketBuildConnection(state, materialLinks, families);
    const match = connector || bestCrewOffer(affordable, profile);
    return match ? { card: match, reason: crewMarketFit(profile, match) > 0 || connector ? 'archetype' : undefined } : null;
  }

  const PAIR_PIVOT_BRIDGES = new Set(['rabbit-cross-thread', 'rabbit-copper-lid', 'rabbit-rounding-change']);
  const PAIR_PIVOT_FINISHERS = new Set(['rabbit-pulley-artist', 'rabbit-triad-notcher']);
  const PAIR_PIVOT_OFFER_PERCENT = 55;

  function pairBridgeReady(state) {
    return state.companions.some(id => COMPANIONS[id].family === 'pair') ||
      state.settlements.slice(-8).filter(entry => entry.handName === HAND_BY_ID.pair.name).length >= 2;
  }

  function earlyBuildMarket(state) {
    return state.terminalRules >= BONUS_TERMINAL_RULE_VERSION && state.shopRerolls <= 1 &&
      state.round > BLINDS_PER_CHAPTER && state.round <= BLINDS_PER_CHAPTER * 4;
  }

  function pairPivotCandidate(state, card) {
    return state.mode === 'blind' && !state.companions.includes(card.id) &&
      (PAIR_PIVOT_BRIDGES.has(card.id) || PAIR_PIVOT_FINISHERS.has(card.id));
  }

  function pairPivotCards(state) {
    const recentPairs = state.settlements.slice(-8).reverse().filter(entry => entry.handName === HAND_BY_ID.pair.name);
    if (recentPairs.length < 2 && !state.companions.some(id => COMPANIONS[id].family === 'pair' || PAIR_PIVOT_BRIDGES.has(id))) return null;
    const ranks = new Map();
    for (const card of state.deck) {
      if (!ranks.has(card.rank)) ranks.set(card.rank, []);
      ranks.get(card.rank).push(card);
    }
    const candidates = [...ranks].filter(([, cards]) => cards.length >= 5 ||
      (cards.length >= 4 && cards.length * 9 >= state.deck.length) ||
      (cards.length >= 3 && cards.filter(hasEnchantment).length >= 2));
    const recentRanks = recentPairs.map(entry => (entry.scoringCards || entry.cards)[0]?.rank);
    const preferred = recentRanks.find(rank => candidates.some(([candidate]) => candidate === rank));
    const [, cards] = candidates.find(([rank]) => rank === preferred) ??
      candidates.reduce((best, entry) => entry[1].length > best[1].length ? entry : best, [null, []]);
    if (!cards.length) return null;
    return cards.slice().sort((left, right) => Number(hasEnchantment(right)) - Number(hasEnchantment(left))).slice(0, 3);
  }

  function pairPivotOffer(state, pool) {
    if (state.round <= BLINDS_PER_CHAPTER || state.round > BLINDS_PER_CHAPTER * 6 ||
        state.cleared.length < 2 || !pairPivotCards(state)) return null;
    const rng = marketRng(state, 'pair-pivot');
    if (random(rng, 100) >= PAIR_PIVOT_OFFER_PERCENT) return null;
    const candidates = shuffle(rng, pool.filter(card => pairPivotCandidate(state, card) && card.price <= hiringBudget(state)));
    const bridgeOwned = state.companions.some(id => PAIR_PIVOT_BRIDGES.has(id));
    const preferred = bridgeOwned ? PAIR_PIVOT_FINISHERS : PAIR_PIVOT_BRIDGES;
    return candidates.find(card => preferred.has(card.id)) || candidates[0] || null;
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
    const available = Object.values(FORTUNES).filter(card => !card.rare && !card.legacy && !excluded.has(card.id) &&
      consumableAllowed(state, card) && fitsDeck(state, card));
    const unheld = available.filter(card => !state.fortunes.includes(card.id));
    const options = unheld.length ? unheld : available;
    const affordable = options.filter(card => ticketPrice(card) <= state.coins);
    const stock = shuffle(marketRng(state, 'fortunes'), affordable.length ? affordable : options);
    const edits = stock.filter(card => ticketRole(card) === 'edit' && ticketPrice(card) <= state.coins);
    const firstVisit = state.cleared.length === 1 && !state.shopRerolls;
    if (firstVisit && edits.length) return preferredDeckEdit(state, edits) || edits[0];
    const workshopTicket = stock.find(card => {
      if (ticketPrice(card) > state.coins || state.fortunes.includes(card.id)) return false;
      const build = WORKSHOP_BUILDS.find(route => route.ticket === card.id);
      return build && state.companions.some(id => workshopBuildFor(id) === build) &&
        state.deck.filter(face => face.finish === build.finish).length < 4;
    });
    if (workshopTicket) return workshopTicket;
    const needsSeal = state.companions.some(isSealCompanion) && !state.deck.some(card => card.seal) &&
      !state.fortunes.includes('fortune-ember');
    const sealTicket = needsSeal ? affordable.find(card => card.id === 'fortune-ember') : null;
    if (sealTicket) return sealTicket;
    if (earlyBuildMarket(state) && !state.fortunes.includes('fortune-carbon-copy') &&
        state.companions.some(id => PAIR_PIVOT_BRIDGES.has(id)) && !pairPivotCards(state)) {
      const copyTicket = affordable.find(card => card.id === 'fortune-carbon-copy');
      if (copyTicket) return copyTicket;
    }
    if (state.round <= BLINDS_PER_CHAPTER * 2 && edits.length && random(marketRng(state, 'deck-edit'), 100) < 45) {
      return preferredDeckEdit(state, edits) || edits[0];
    }
    return stock[0];
  }

  function preferredDeckEdit(state, tickets) {
    if (!tickets.length) return undefined;
    const { rankScores, suitScores } = deckAffinity(state);
    const rankStrength = Math.max(...rankScores.values());
    const suitStrength = Math.max(...suitScores.values());
    const copy = tickets.find(card => card.effect.type === 'copy-rank');
    if (copy && rankStrength >= 2 && rankStrength >= suitStrength) return copy;
    if (suitStrength >= 2) return tickets.find(card => card.effect.type === 'suit-set' && suitScores.get(card.effect.value) === suitStrength);
    return undefined;
  }

  function ticketPrice(card) {
    return card.price >= 4 && !card.rare && card.effect.type !== 'coins' ? card.price - 1 : card.price;
  }

  function crewTriggerRole(card) {
    if (card.trigger === 'luckHit' || card.crewMetric === 'luck') return 'chance';
    if (['replayScoring', 'sealReplayed', 'twoReplays'].includes(card.trigger) || card.crewMetric === 'replay') return 'echo';
    return null;
  }

  function crewProvidesRole(card, role) {
    return role === 'chance' ? card.chance : card.repeatCard;
  }

  function crewHasMaterial(deck, card, equipped) {
    if (['sealedScoring', 'sealReplayed'].includes(card.trigger) || ['sealed', 'firstSealed'].includes(card.cardFilter)) {
      if (!deck.some(face => face.seal)) return false;
    }
    if (['finishScoring', 'doubleFinish'].includes(card.trigger) || card.cardFilter === 'finished') {
      if (deck.filter(face => face.finish).length < (card.trigger === 'doubleFinish' ? 2 : 1)) return false;
    }
    if (['brakeHigh', 'brakeScoring'].includes(card.trigger) || card.cardFilter === 'brake') {
      if (!deck.some(face => face.finish === 'brake-shoe')) return false;
    }
    if (card.cardFilter === 'relayCoat' && !deck.some(face => face.finish === 'relay-coat')) return false;
    if (['enchantedScoring', 'enhancedScoring'].includes(card.trigger) || card.cardFilter === 'enchanted') {
      if (!deck.some(hasEnchantment)) return false;
    }
    const role = crewTriggerRole(card);
    return !role || equipped.some(member => crewProvidesRole(member, role)) || (role === 'echo' &&
      deck.some(face => FINISHES[face.finish]?.lane === 'repeat' || MARKS[face.mark]?.lane === 'repeat'));
  }

  function crewMarketProfile(state) {
    const equipped = state.companions.map(id => COMPANIONS[id]);
    const recent = state.settlements.slice(-6).filter(entry => entry.cards.length).map(({ cards, scoringCards, comparison, steps, round, handName }) => {
      const namedHand = HANDS.find(item => item.name === handName);
      const { hand, scoringCards: scoring } = namedHand && scoringCards ? { hand: namedHand, scoringCards } : classifyHand(cards);
      const replays = steps?.filter(step => step.kind === 'cardReplay' && step.after > 0) || [];
      const cardReplays = replays.reduce((total, step) => total + step.after, 0);
      const sealReplays = replays.filter(step => scoring.some(face => face.id === step.cardId && face.seal))
        .reduce((total, step) => total + step.after, 0);
      const luckHits = steps?.filter(step => step.kind === 'companionLuck' && step.status === 'applied').length || 0;
      return {
        ...comparison, cards, scoringCards: scoring, hand, round, cardReplays, sealReplays, luckHits,
        deckSize: state.deck.length, coins: state.coins, planetLevel: state.planetLevels[hand.id] ?? 0,
        handsLeft: comparison?.handsLeft ?? 2, firstHand: Boolean(comparison && comparison.handsLeft === comparison.stage.hands),
        changed: Boolean(comparison?.lastHand && comparison.lastHand !== hand.id), swapsUsed: comparison?.swapsUsed ?? 0,
        companionCount: equipped.length, seals: scoring.filter(face => face.seal).length,
      };
    });
    return { deck: state.deck, equipped, recent };
  }

  function crewMarketFit({ deck, equipped, recent }, card) {
    if (!crewHasMaterial(deck, card, equipped)) return -1;
    const familyPartners = equipped.filter(member => member.family === card.family && card.family !== 'utility');
    const triggerRole = crewTriggerRole(card);
    const familyVotes = recent.filter(context => COMPANION_FAMILIES[card.family]?.focus.includes(context.hand.id)).length;
    const matched = card.crewTest ? recent.filter(context => card.crewTest(context)).length : familyVotes;
    return Math.min(4, matched) + Math.min(3, familyVotes) +
      (familyPartners.some(member => member.crewRole !== card.crewRole) ? 3 : Number(familyPartners.length > 0)) +
      (triggerRole && equipped.some(member => crewProvidesRole(member, triggerRole)) ? 3 : 0);
  }

  function bestCrewOffer(cards, profile) {
    let best;
    let score = -1;
    for (const card of cards) {
      const fit = crewMarketFit(profile, card);
      if (fit <= score) continue;
      best = card;
      score = fit;
    }
    return best;
  }

  function marketEconomyOffer(state, affordable, profile) {
    if (state.mode !== 'blind') return null;
    const economy = affordable.filter(card => card.crewRole === 'economy');
    if (state.cleared.length === 1 && !state.shopRerolls) {
      const earlyCash = economy.filter(card => card.price <= 5 &&
        (card.special === 'onTimePayout' || ['florist', 'rabbit-ruby-ward', 'rabbit-rounding-change', 'rabbit-coal-basket', 'rabbit-return-porter'].includes(card.id)));
      return earlyCash[0] || economy.find(card => card.price <= 5) || null;
    }
    const investment = economy.filter(card => card.marketSpecial && card.special !== 'onTimePayout');
    if (state.cleared.length === 2 && !state.shopRerolls && investment.length) return investment[0];
    const owned = new Set(profile.equipped.map(card => card.special));
    const accounting = owned.has('spendGrowth') || owned.has('packRerollDiscount');
    const transfer = owned.has('veteranSaleBonus') || owned.has('veteranSaleGrowth');
    const roll = random(marketRng(state, 'economy'), 100);
    const savingsPayoff = affordable.find(card => card.id === 'rabbit-gilded-seat');
    if (savingsPayoff && !accounting && !transfer && roll < 70 && state.coins - savingsPayoff.price >= 18) return savingsPayoff;
    if (roll >= (accounting || transfer ? 58 : 36)) return null;
    const synergies = investment.find(card => (accounting && ['spendGrowth', 'packRerollDiscount'].includes(card.special)) ||
      (transfer && ['veteranSaleBonus', 'veteranSaleGrowth'].includes(card.special)));
    return synergies || investment[0] || bestCrewOffer(economy, profile) || null;
  }

  function flexibleOffers(state, excluded = new Set()) {
    const offers = [];
    const challenge = challengeFor(state);
    const companionAllowed = card => !challenge?.banCompanions && !state.companions.includes(card.id) && !excluded.has(card.id) && companionInMode(state.mode, card);
    const pool = Object.values(COMPANIONS).filter(companionAllowed);
    const firstVisit = state.cleared.length === 1 && !state.shopRerolls;
    const stock = shuffle(marketRng(state, 'rabbits'), pool);
    const affordable = stock.filter(card => card.price <= hiringBudget(state));
    const profile = crewMarketProfile(state);
    const families = preferredCompanionFamilies(state);
    const economy = marketEconomyOffer(state, affordable, profile);
    const companions = [];
    let recommendation;
    let pivot;
    let linkedSupport;
    if (firstVisit && state.companions.length < MAX_COMPANIONS) {
      const workshop = affordable.find(card => workshopBuildFor(card.id)?.starter === card.id && marketBuildFit(state, card));
      const starter = (state.tutorial && affordable.find(card => card.id === 'lamplighter')) ||
        (workshop?.crewRole === 'starter' && workshop) ||
        bestCrewOffer(affordable.filter(card => card.crewRole === 'starter'), profile);
      const growth = (workshop?.crewRole === 'growth' && workshop) || bestCrewOffer(affordable.filter(card => card.crewRole === 'growth'), profile);
      const wild = economy || (workshop && !['starter', 'growth'].includes(workshop.crewRole) && workshop) ||
        bestCrewOffer(affordable.filter(card => ['echo', 'chance', 'payoff', 'economy'].includes(card.crewRole)), profile);
      for (const card of [starter, growth, wild].filter(Boolean)) companions.push(card);
      if (workshop && companions.includes(workshop)) recommendation = { card: workshop, reason: 'archetype' };
    } else {
      recommendation = recommendedCompanion(state, pool, families, profile);
      if (recommendation) companions.push(recommendation.card);
      if (state.mode === 'blind') {
        pivot = pairPivotOffer(state, pool.filter(card => !companions.includes(card)));
        if (pivot) companions.push(pivot);
      }
      if (economy && companions.length < companionOfferCapacity(state) && !companions.includes(economy)) companions.push(economy);
      if (!pivot && companions.length < companionOfferCapacity(state) && state.cleared.length <= EARLY_CREW_VISITS && state.companions.length < MAX_COMPANIONS) {
        const roles = new Set([...profile.equipped, ...companions].map(card => card.crewRole));
        const available = affordable.filter(card => !companions.includes(card) && card.crewRole);
        const supports = available.filter(card => !roles.has(card.crewRole));
        const links = available.filter(card => {
          const role = crewTriggerRole(card);
          return role && profile.equipped.some(member => crewProvidesRole(member, role)) &&
            profile.recent.some(context => card.crewTest?.(context));
        });
        linkedSupport = bestCrewOffer(links.filter(card => !roles.has(card.crewRole)), profile) || bestCrewOffer(links, profile);
        const support = linkedSupport || bestCrewOffer(supports, profile);
        if (support) companions.push(support);
      }
    }
    const filler = firstVisit || !companions.length ? [...affordable, ...stock] : stock;
    for (const card of filler) {
      if (companions.length >= companionOfferCapacity(state)) break;
      if (!companions.includes(card)) companions.push(card);
    }
    for (const companion of companions) {
      const reason = companion === recommendation?.card ? recommendation.reason
        : companion === pivot ? 'pivot' : companion === linkedSupport ? 'archetype' : undefined;
      offers.push(companionOffer(companion, false, reason));
    }
    if (state.mode === 'blind') {
      const ticket = marketFortune(state, excluded);
      const planet = marketPlanet(state, excluded, state.cleared.length === 1 && !state.shopRerolls);
      for (const consumable of [ticket, planet].filter(Boolean)) {
        const { id, name, description, art, price, target, effect } = consumable;
        const kind = effect.type === 'planet' ? 'planet' : 'fortune';
        offers.push({ id, name, description, art, price: kind === 'fortune' ? ticketPrice(consumable) : price, target, kind, sold: false });
      }
    }
    return offers;
  }

  function makeOffers(state) {
    const reserved = reserveMarketCompanion(state);
    const offers = flexibleOffers(state, new Set(reserved ? [reserved.id] : []));
    if (reserved) offers.splice(shelfCompanions(offers).length, 0, reserved);
    if (state.mode === 'blind') {
      const stock = { ...state, offers };
      const available = pack => pack && hasPackSpace(stock, pack) &&
        (pack.pool === 'playing' || packPool(stock, pack).length >= PACK_CHOICE_COUNT);
      const mixedVisit = state.stage.blindType === 'big' && Math.floor((state.round - 1) / BLINDS_PER_CHAPTER) % 2 === 1;
      const themes = challengeFor(state)?.focusPlanets ? ['pack-orbit', 'pack-fog']
        : state.stage.blindType === 'boss' ? ['pack-crew', 'pack-orbit', 'pack-fog']
        : mixedVisit ? ['pack-crossing', 'pack-orbit', 'pack-fog']
        : state.stage.blindType === 'big' ? ['pack-orbit', 'pack-fog'] : ['pack-fog', 'pack-orbit'];
      const themed = themes.map(id => PACKS[id]).find(available);
      const packs = new Set([PACKS['pack-cards'], themed, state.skipRewards.giftPack ? PACKS['pack-fog'] : null].filter(available));
      for (const pack of packs) offers.push({ ...pack, kind: 'pack', sold: false });
      if (state.stage.blindType === 'boss') {
        const passes = Object.values(PASSES).filter(pass => passAllowed(state, pass) && !state.passes.includes(pass.id));
        const pass = shuffle(marketRng(state, 'passes'), passes)[0];
        if (pass) offers.push({ ...pass, kind: 'pass', sold: false });
      }
    }
    return offers;
  }

  function reserveMarketCompanion(state) {
    if (state.mode !== 'blind' || !state.skipRewards.recruitFamily || challengeFor(state)?.banCompanions) return null;
    const pool = Object.values(COMPANIONS).filter(card => card.family === state.skipRewards.recruitFamily && !state.companions.includes(card.id));
    const candidates = shuffle(marketRng(state, 'recruit-reward'), pool);
    const card = bestCrewOffer(candidates, crewMarketProfile(state)) || candidates[0];
    return card ? { ...companionOffer(card), recruitedStock: true } : null;
  }

  function shelfCompanions(offers) {
    return offers.filter(offer => offer.kind === 'companion').map(offer => offer.id);
  }

  function shelfConsumables(offers) {
    return offers.filter(offer => offer.kind === 'fortune' || offer.kind === 'planet').map(offer => offer.id);
  }

  const economyCode = {
    onTimePayout: stationEconomyBonus, spendGrowth: recordMarketSpend, packRerollDiscount: armPackRerollDiscount,
    veteranSaleBonus: veteranSaleBenefits, veteranSaleGrowth: veteranSaleBenefits,
  };

  function economyCompanion(state, special, excludedId) {
    if (state?.mode !== 'blind') return null;
    const id = state.companions.find(id => id !== excludedId && COMPANIONS[id].special === special);
    return id ? COMPANIONS[id] : null;
  }

  function marketSpendingProgress(state, additionalSpend = 0) {
    if (state?.phase !== 'shop' || !Number.isSafeInteger(additionalSpend) || additionalSpend < 0) return null;
    const companion = economyCompanion(state, 'spendGrowth');
    const remaining = MARKET_SPEND_TARGET - (state.marketEconomy?.spend ?? 0);
    if (!companion || !remaining || (state.companionGrowth[companion.id] ?? 0) >= companion.growthCap) return null;
    return { remaining, afterRemaining: Math.max(0, remaining - additionalSpend) };
  }

  function appendEconomyTrace(state, companion, before, after, unit) {
    if (before !== after) state.pendingTrace.push(traceStep('marketEconomy', companion.name, companion.description,
      `COMPANIONS.${companion.id}.special`, before, after, unit));
  }

  function incrementMarketGrowth(growth, companion) {
    const after = Math.min((growth[companion.id] ?? 0) + 1, companion.growthCap);
    growth[companion.id] = after;
    return after;
  }

  function recordMarketSpend(state, price) {
    const progress = price > 0 && marketSpendingProgress(state, price);
    if (!progress) return;
    state.marketEconomy.spend = MARKET_SPEND_TARGET - progress.afterRemaining;
    if (progress.afterRemaining) return;
    const companion = economyCompanion(state, 'spendGrowth');
    const before = state.companionGrowth[companion.id] ?? 0;
    const after = incrementMarketGrowth(state.companionGrowth, companion);
    appendEconomyTrace(state, companion, before, after, '倍');
  }

  function armPackRerollDiscount(state, price) {
    if (state.mode !== 'blind' || !price || state.marketEconomy.packDiscount) return;
    state.marketEconomy.packDiscount = economyCompanion(state, 'packRerollDiscount') ? 1 : 2;
  }

  function veteranInThisRoster(state, id) {
    const recruited = state.companionRecruitPlay?.[id] ?? 0;
    const prefix = `COMPANIONS.${id}.`;
    for (let index = state.settlements.length - 1; index >= 0; index--) {
      const { play, steps } = state.settlements[index];
      if (play <= recruited) return false;
      if (steps.some(step => VETERAN_STEPS.has(step.kind) && step.status === 'applied' && step.before !== step.after &&
          step.source.startsWith(prefix))) return true;
    }
    return false;
  }

  function veteranSaleBenefits(state, id) {
    if (state?.phase !== 'shop' || state.mode !== 'blind' || state.pack || state.marketEconomy?.veteranSaleUsed ||
        !state.companions.includes(id)) return null;
    const appraiser = economyCompanion(state, 'veteranSaleBonus', id);
    const dispatcher = economyCompanion(state, 'veteranSaleGrowth', id);
    return (appraiser || dispatcher) && veteranInThisRoster(state, id) ? { appraiser, dispatcher } : null;
  }

  function economyStatus(state) {
    const growth = economyCompanion(state, 'spendGrowth');
    return {
      spend: state?.phase === 'shop' ? state.marketEconomy?.spend ?? 0 : 0,
      spendTarget: MARKET_SPEND_TARGET,
      spendGrowth: growth ? state.companionGrowth[growth.id] ?? 0 : 0,
      packDiscount: packRerollCompanion(state) ? PACK_REROLL_DISCOUNT : 0,
      veteranSaleAvailable: state?.phase === 'shop' && state.companions.some(id => {
        const benefits = veteranSaleBenefits(state, id);
        return Boolean(benefits?.appraiser || benefits?.dispatcher);
      }),
    };
  }

  function openShop(state) {
    state.marketEconomy = { ...EMPTY_MARKET_ECONOMY };
    state.offers = makeOffers(state);
    const reserved = state.offers.find(offer => offer.recruitedStock);
    if (reserved) appendSkipTrace(state, skipRewardInfo('crew-recruit', { family: reserved.family }), 0, 1, '位');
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

  function packRerollCompanion(state) {
    if (state?.phase !== 'shop' || state.marketEconomy?.packDiscount !== 1) return null;
    return economyCompanion(state, 'packRerollDiscount');
  }

  function rerollCost(state) {
    const base = REROLL_COSTS[state.shopRerolls];
    if (state.mode !== 'blind' || state.phase !== 'shop' || state.pack || base === undefined) return null;
    return state.skipRewards?.marketRerolls ? 0 : Math.max(1, base - Number(hasPass(state, 'reroll')) -
      (firstRerollCompanion(state) ? 2 : 0) - (packRerollCompanion(state) ? PACK_REROLL_DISCOUNT : 0));
  }

  function rerollShop(state) {
    const cost = rerollCost(state);
    if (cost === null || state.coins < cost) return false;
    const companion = firstRerollCompanion(state);
    const packInspector = packRerollCompanion(state);
    if (cost === 0) {
      const before = state.skipRewards.marketRerolls;
      state.skipRewards.marketRerolls--;
      state.pendingTrace.push(traceStep('skipReward', SKIP_REWARDS['market-coupon'].name, '本次夜市刷新免费。',
        'SKIP_REWARDS.market-coupon', before, before - 1, '次'));
    } else if (companion || packInspector) {
      const normalCost = Math.max(1, REROLL_COSTS[state.shopRerolls] - Number(hasPass(state, 'reroll')));
      const discounted = companion ? Math.max(1, normalCost - 2) : normalCost;
      if (discounted < normalCost) state.pendingTrace.push(traceStep('companionUtility', companion.name, `本次刷新少花 ${normalCost - discounted} 枚金币。`,
        `COMPANIONS.${companion.id}.special`, normalCost, discounted, '枚'));
      if (packInspector) {
        state.marketEconomy.packDiscount = 2;
        appendEconomyTrace(state, packInspector, discounted, cost, '枚');
      }
    }
    const rotating = new Set(['companion', 'fortune', 'planet']);
    const excluded = new Set([...state.shopSeenCompanions, ...state.shopSeenConsumables]);
    state.shopRerolls++;
    state.coins -= cost;
    recordMarketSpend(state, cost);
    const fresh = flexibleOffers(state, excluded);
    const held = state.offers.filter(offer => offer.recruitedStock || !rotating.has(offer.kind));
    state.offers = [...fresh, ...held];
    state.shopSeenCompanions.push(...shelfCompanions(fresh));
    state.shopSeenConsumables.push(...shelfConsumables(fresh));
    return true;
  }

  function projectedInterest(state, balance, offerId) {
    if (state?.mode !== 'blind' || challengeFor(state)?.noInterest || !Number.isSafeInteger(balance) || balance < 0) return null;
    const vault = hasPass(state, 'interest') || (knownId(PASSES, offerId) && PASSES[offerId].effect === 'interest');
    const cap = MAX_INTEREST + (vault ? VAULT_INTEREST : 0);
    return Math.min(cap, Math.floor(balance / INTEREST_STEP));
  }

  function stationEconomyBonus(state) {
    return state?.handsLeft >= ON_TIME_HANDS && economyCompanion(state, 'onTimePayout') ? ON_TIME_BONUS : 0;
  }

  function stagePayout(state) {
    const base = state.stage.reward;
    const unusedHands = state.handsLeft;
    const interest = projectedInterest(state, state.coins) ?? 0;
    const bounty = state.stage.blindType === 'boss' ? (state.skipRewards?.bounty || 0) : 0;
    const onTimeBonus = stationEconomyBonus(state);
    return { base, unusedHands, interest, ...(bounty && { bounty }), ...(onTimeBonus && { onTimeBonus }),
      total: base + unusedHands + interest + bounty + onTimeBonus };
  }

  function finalStageCleared(state) {
    return state.endless ? !stageOptions(state, state.round + 1).length : state.round === totalRounds(state);
  }

  function earnedPayout(state) {
    return state.mode === 'classic' && finalStageCleared(state) ? null : stagePayout(state);
  }

  function collectPayout(state) {
    if (state?.phase !== 'payout' || !state.payout) return false;
    const { total, bounty = 0, onTimeBonus = 0 } = state.payout;
    const rewards = [];
    const paid = state.coins + total;
    if (onTimeBonus) {
      const stoker = economyCompanion(state, 'onTimePayout');
      rewards.push(traceStep('stationEconomy', stoker.name, stoker.description,
        `COMPANIONS.${stoker.id}.special`, paid - bounty - onTimeBonus, paid - bounty, '枚'));
    }
    if (bounty) {
      const reward = skipRewardInfo('terminus-bounty');
      rewards.push(traceStep('skipReward', reward.name, reward.detail, 'SKIP_REWARDS.terminus-bounty', paid - bounty, paid, '枚'));
    }
    if (rewards.length) {
      for (const trace of new Set([state.last.trace, state.settlements.at(-1).steps])) {
        trace.splice(trace.length - 1, 0, ...rewards.map(step => ({ ...step })));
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
    const luckKey = seedNumber(JSON.stringify([state.seed, state.mode, state.deckId, state.challengeId, state.round, state.handsLeft]));
    const result = preview(state, ids, { luckKey });
    if (!result || result.restriction) return false;
    const comparison = captureComparison(state, result.cards, luckKey);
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
      Object.assign(state.skipRewards, { bounty: 0, steadyBase: 0, marketRerolls: 0, hireCredit: 0, giftPack: 0, recruitFamily: null });
      state.phase = 'lost';
    } else {
      state.pendingDraw = Math.min(result.cards.length, state.draw.length);
      if (!deferDraw) drawAfterPlay(state);
    }
    return state.last;
  }

  function swap(state, ids) {
    const cards = selectedCards(state, ids);
    if (!cards || !state.swapsLeft || state.draw.length < cards.length || terminalRedrawProblem(state)) return false;
    if (!state.redrawSeekUsed) seekRedraw(state, cards);
    state.swapsLeft--;
    state.swapsUsed++;
    commitCards(state, cards);
    drawCards(state, cards.length);
    if (state.mode === 'blind' && cards.length >= 2) {
      state.repairProgress = Math.min(REPAIR_TARGET, (state.repairProgress ?? 0) + 1);
    }
    return true;
  }

  function repairStatus(state) {
    if (state?.mode !== 'blind') return null;
    const progress = state.repairProgress ?? 0;
    const ready = progress === REPAIR_TARGET;
    const claimable = ready && (state.phase === 'play' || state.phase === 'shop') && !state.pendingDraw && !state.pack &&
      state.fortunes.length < fortuneCapacity(state);
    return { progress, target: REPAIR_TARGET, ready, claimable };
  }

  function repairTicket(state, id) {
    if (!REPAIR_TICKETS.includes(id) || !knownId(FORTUNES, id) || !repairStatus(state)?.claimable) return false;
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

  function fortuneTargetCards(state) {
    if (state?.mode !== 'blind' || state.pack || state.pendingDraw) return [];
    if (state.phase === 'play') return state.hand.slice();
    if (state.phase !== 'shop') return [];
    return sampleWorkshopCards(state);
  }

  function sampleWorkshopCards(state) {
    // All workshop uses on a station share the same draw. Neither opening a pack nor rerolling stock rerolls it.
    const seed = `${state.seed}:${state.deckId}:${state.round}:${state.stage.id}:workshop-hand`;
    const cards = state.deck.map(card => ({ card, order: mixSeed(seedNumber(`${seed}:${card.id}`)) }));
    return cards.sort((left, right) => left.order - right.order || left.card.id.localeCompare(right.card.id))
      .slice(0, HAND_SIZE).map(({ card }) => card);
  }

  function fortuneTarget(state, cardId) {
    return (state.phase === 'play' ? state.hand : state.deck).find(card => card.id === cardId);
  }

  function fortuneCard(id) {
    return knownId(FORTUNE_INVENTORY, id) ? FORTUNE_INVENTORY[id] : null;
  }

  function heldFortune(state, id) {
    if (state?.mode !== 'blind' || (state.phase !== 'play' && state.phase !== 'shop') || state.pendingDraw || state.pack || !state.fortunes.includes(id)) return null;
    return fortuneCard(id);
  }

  function packedFortune(state, id) {
    const pack = PACKS[state?.pack?.id];
    return pack && pack.pool !== 'playing' && pack.pool !== 'companion' ? packChoice(state, id) : null;
  }

  function packFortuneTargetCards(state) {
    if (!state?.pack?.choices?.some(id => packedFortune(state, id) && fortuneTargetCount(id))) return [];
    return sampleWorkshopCards(state);
  }

  const TWO_CARD_FORTUNES = new Set(['copy-rank', 'move-enchantment', 'twin-seal', 'fuse-rank']);

  function fortuneTargetCount(id) {
    const fortune = fortuneCard(id);
    if (TWO_CARD_FORTUNES.has(fortune?.effect.type)) return 2;
    return fortune?.target === 'card' ? 1 : 0;
  }

  function compatibleFortunePair(type, source, target) {
    if (!source || source === target) return false;
    if (type === 'copy-rank') return source.rank !== target.rank;
    if (hasEnchantment(target)) return false;
    if (type === 'move-enchantment') return hasEnchantment(source);
    if (type === 'twin-seal') return !hasEnchantment(source) && source.rank === target.rank;
    return source.rank !== target.rank;
  }

  function canTargetFortune(state, fortune, cardId, chosenIds, candidates) {
    if (!fortune || !Array.isArray(chosenIds) || chosenIds.length >= fortuneTargetCount(fortune.id) || chosenIds.includes(cardId)) return false;
    const card = candidates.find(candidate => candidate.id === cardId);
    if (!card) return false;
    const { type, value } = fortune.effect;
    if (TWO_CARD_FORTUNES.has(type)) {
      if (chosenIds.length) return compatibleFortunePair(type, candidates.find(candidate => candidate.id === chosenIds[0]), card);
      return candidates.some(other => compatibleFortunePair(type, card, other));
    }
    switch (type) {
      case 'suit-next': return true;
      case 'suit-set': return card.suit !== value;
      case 'rank-up': return card.rank < MAX_RANK;
      case 'rank-down': return card.rank > MIN_RANK;
      case 'remove': return state.deck.length > MIN_DECK_SIZE && (state.phase === 'shop' || state.hand.length > 1 || state.draw.length > 0);
      case 'seal':
      case 'mark':
      case 'finish': return !hasEnchantment(card);
      default: return false;
    }
  }

  function canSelectFortuneTarget(state, id, cardId, chosenIds = []) {
    return canTargetFortune(state, heldFortune(state, id), cardId, chosenIds, fortuneTargetCards(state));
  }

  function canUseFortune(state, id, selection) {
    return canApplyFortune(state, heldFortune(state, id), selection, fortuneTargetCards(state));
  }

  function canSelectPackFortuneTarget(state, id, cardId, chosenIds = []) {
    return canTargetFortune(state, packedFortune(state, id), cardId, chosenIds, packFortuneTargetCards(state));
  }

  function canUsePackFortune(state, id, selection) {
    return canApplyFortune(state, packedFortune(state, id), selection, packFortuneTargetCards(state));
  }

  function canApplyFortune(state, fortune, selection, candidates = []) {
    if (!fortune) return false;
    const { type, value } = fortune.effect;
    const count = fortuneTargetCount(fortune.id);
    if (count) {
      const targets = Array.isArray(selection) ? selection : [selection];
      if (targets.length !== count) return false;
      return Array.from(targets).every((cardId, index) => canTargetFortune(state, fortune, cardId, targets.slice(0, index), candidates));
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

  function deckComposition(state) {
    const ranks = Object.fromEntries(STARTING_RANKS.map(rank => [rank, 0]));
    const suits = Object.fromEntries(CARD_SUITS.map(suit => [suit, 0]));
    for (const card of state.deck) {
      ranks[card.rank]++;
      suits[card.suit]++;
    }
    return { total: state.deck.length, ranks, suits };
  }

  function remodeledFace(card, { type, value }, source) {
    if (type === 'suit-set') return { suit: value };
    if (type === 'suit-next') return { suit: CARD_SUITS[(CARD_SUITS.indexOf(card.suit) + 1) % CARD_SUITS.length] };
    if (source) return { rank: source.rank };
    return { rank: card.rank + (type === 'rank-up' ? 1 : -1) };
  }

  function previewDeckChange(state, id, selection) {
    return canUseFortune(state, id, selection) ? previewFortuneDeckChange(state, id, selection) : null;
  }

  function previewPackFortuneDeckChange(state, id, selection) {
    return canUsePackFortune(state, id, selection) ? previewFortuneDeckChange(state, id, selection) : null;
  }

  function previewFortuneDeckChange(state, id, selection) {
    const fortune = fortuneCard(id);
    if (!FACE_FORTUNES.has(fortune.effect.type) && fortune.effect.type !== 'fuse-rank') return null;
    const ids = Array.isArray(selection) ? selection : [selection];
    const target = fortuneTarget(state, ids.at(-1));
    const source = ids.length === 2 ? fortuneTarget(state, ids[0]) : null;
    const deck = fortune.effect.type === 'remove' ? state.deck.filter(card => card.id !== target.id)
      : state.deck.map(card => card.id === target.id ? { ...card, ...remodeledFace(card, fortune.effect, source) } : card);
    return { before: deckComposition(state), after: deckComposition({ deck }) };
  }

  function previewPackDeckChange(state, id, replaceCardId) {
    const allowed = replaceCardId === undefined ? canAddPlayingPack(state, id) : canReplacePlayingPack(state, id, replaceCardId);
    if (!allowed) return null;
    const card = packChoice(state, id);
    const deck = replaceCardId === undefined ? [...state.deck, card]
      : state.deck.map(old => old.id === replaceCardId ? card : old);
    return { before: deckComposition(state), after: deckComposition({ deck }) };
  }

  function removeFortuneCard(state, card) {
    const inHand = state.hand.includes(card);
    if (state.searchedCardId === card.id) state.searchedCardId = null;
    for (const pile of ['deck', 'hand', 'draw', 'spent']) state[pile] = state[pile].filter(other => other.id !== card.id);
    if (state.phase === 'play' && inHand) drawCards(state, 1);
    else if (inHand) state.handOrder = liveHandOrder(state.handOrder, state.hand);
  }

  function sealFortuneTarget(card) {
    card.seal = true;
    return { cardId: card.id, before: 0, after: 1, unit: '', detail: `${cardName(card)}获得灯印。` };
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
      return [{ cardId, before, after: state.deck.length, unit: '张', detail: `${name}已移出本局牌组。` }];
    }
    if (type === 'suit-next' || type === 'suit-set') {
      const before = CARD_SUITS.indexOf(card.suit) + 1;
      Object.assign(card, remodeledFace(card, fortune.effect));
      return [{ cardId, before, after: CARD_SUITS.indexOf(card.suit) + 1, unit: '花色', detail: `牌面从${name}变为${cardName(card)}。` }];
    }
    const source = targets.length === 2 ? fortuneTarget(state, targets[0]) : null;
    if (type === 'move-enchantment') {
      const key = source.seal ? 'seal' : source.mark ? 'mark' : 'finish';
      const enchantment = key === 'seal' ? '灯印' : (key === 'mark' ? MARKS : FINISHES)[source[key]].name;
      card[key] = source[key];
      if (key === 'seal') source.seal = false;
      else delete source[key];
      return [
        { cardId: source.id, before: 1, after: 0, unit: '', detail: `${cardName(source)}移除了${enchantment}。` },
        { cardId, before: 0, after: 1, unit: '', detail: `${name}获得${enchantment}。` },
      ];
    }
    if (type === 'twin-seal') return [sealFortuneTarget(source), sealFortuneTarget(card)];
    if (type === 'copy-rank' || type === 'fuse-rank' || type === 'rank-up' || type === 'rank-down') {
      const before = card.rank;
      Object.assign(card, remodeledFace(card, fortune.effect, source));
      const detail = source ? `把${cardName(source)}的点数复制到${name}，变为${cardName(card)}。` : `牌面从${name}变为${cardName(card)}。`;
      const changes = [{ cardId, before, after: card.rank, unit: '点数', detail }];
      if (type === 'fuse-rank') changes.push(sealFortuneTarget(card));
      return changes;
    }
    if (type === 'seal') return [sealFortuneTarget(card)];
    card[type] = value;
    const table = type === 'mark' ? MARKS : FINISHES;
    return [{ cardId, before: 0, after: 1, unit: '', detail: `${name}获得${table[value].name}。` }];
  }

  function useFortune(state, id, selection, slot) {
    if (!canUseFortune(state, id, selection)) return false;
    const position = slot === undefined ? state.fortunes.indexOf(id) : slot;
    if (!Number.isSafeInteger(position) || position < 0 || state.fortunes[position] !== id) return false;
    state.fortunes.splice(position, 1);
    applyFortune(state, fortuneCard(id), selection);
    return true;
  }

  function applyFortune(state, fortune, selection) {
    const { id, effect: { type, value } } = fortune;
    const source = `useFortune.${id}`;
    if (fortuneTargetCount(id)) {
      for (const { cardId, before, after, unit, detail } of applyCardFortune(state, fortune, selection)) {
        state.pendingTrace.push({ ...traceStep('fortune', fortune.name, detail, source, before, after, unit), cardId });
      }
      return;
    }
    let before = 0;
    let after = 0;
    let unit = '';
    let detail = fortune.description;
    if (type === 'coins') {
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
    state.pendingTrace.push(traceStep('fortune', fortune.name, detail, source, before, after, unit));
  }

  function currentOffer(state, id) {
    if (state?.phase !== 'shop' || !Array.isArray(state.offers)) return null;
    const offer = state.offers.find(item => item?.id === id);
    return offer && !offer.sold && Number.isSafeInteger(offer.price) && offer.price > 0 ? offer : null;
  }

  function effectiveOfferPrice(state, offer) {
    if (offer.kind === 'pack' && offer.id === 'pack-fog' && state.skipRewards?.giftPack) return 0;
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
      deckSize: snapshot.deckSize ?? state.deck.length,
      singleEnchantment: true,
      simpleStations: true,
      companions: state.companions,
      companionGrowth: state.companionGrowth,
    };
    const before = replayComparison(forecast, forecast.companions, COMPARISON_VERSION);
    const pivotCards = pairPivotCandidate(state, offer) && pairPivotCards(state);
    const pivotForecast = pivotCards && {
      ...forecast,
      cards: pivotCards,
      luckKey: undefined,
      deckSize: state.deck.length,
      keptCards: [],
      searchedCardId: null,
      pendingTrace: [],
      upgrades: state.upgrades,
      planetLevels: state.planetLevels,
    };
    const pivotBefore = pivotForecast && replayComparison(pivotForecast, forecast.companions, COMPARISON_VERSION);
    const choices = ownedId === undefined ? state.companions : [ownedId];
    const tier = offer.recommendation === 'duo' ? completedTier(state, offer) : 0;
    const partner = !tier && marketBuildFit(state, offer)?.partnerId;
    const upgradeReader = id === SEAL_UPGRADE && state.companions.includes('rabbit-seal-reader');
    let best = null;
    let bestKeepsBuild = false;
    for (const sellId of choices) {
      const slot = state.companions.indexOf(sellId);
      const coins = state.coins + saleRefund(state, 'companion', sellId);
      if (!canSell(state, 'companion', sellId, slot) || coins < price) continue;
      const remaining = state.companions.filter(held => held !== sellId);
      const keepsBuild = upgradeReader ? sellId === 'rabbit-seal-reader'
        : tier > 0 ? completedTier({ ...state, coins, companions: remaining }, offer) >= tier
        : partner !== sellId || Boolean(marketBuildFit({ ...state, companions: remaining }, offer)?.partnerId);
      // A newly recruited companion is added at the end of the lineup.
      const companions = [...remaining, id];
      const growth = { ...forecast.companionGrowth };
      const dispatcher = veteranSaleBenefits(state, sellId)?.dispatcher;
      const buyer = economyCompanion(state, 'spendGrowth', sellId);
      if (dispatcher) incrementMarketGrowth(growth, dispatcher);
      if (buyer && marketSpendingProgress(state, price)?.afterRemaining === 0) incrementMarketGrowth(growth, buyer);
      const after = replayComparison({ ...forecast, companions, companionGrowth: growth }, companions, COMPARISON_VERSION);
      const growthLost = state.companionGrowth[sellId] || 0;
      const pivotAfter = pivotForecast && replayComparison({ ...pivotForecast, companions, companionGrowth: growth }, companions, COMPARISON_VERSION);
      const score = pivotAfter ? pivotAfter.score : after.score;
      const bestScore = best?.pivot?.after ?? best?.after;
      const scoresBetter = best && (score > bestScore || (score === bestScore &&
        (after.score > best.after || (after.score === best.after && growthLost < best.growthLost))));
      if (!best || (keepsBuild && !bestKeepsBuild) || (keepsBuild === bestKeepsBuild && scoresBetter)) {
        best = { before: before.score, after: after.score, growthLost, handName: before.hand.name, bought: id, sold: sellId };
        if (pivotAfter) best.pivot = { handName: pivotBefore.hand.name, before: pivotBefore.score, after: pivotAfter.score };
        bestKeepsBuild = keepsBuild;
      }
    }
    return best;
  }

  function purchasableOffer(state, id, replaceSlot) {
    const offer = currentOffer(state, id);
    if (!offer || state.pack || !Number.isSafeInteger(state.coins) || state.coins < effectiveOfferPrice(state, offer)) return null;
    const { kind } = offer;
    if (!knownId(SHOP_CATALOG, kind) || !knownId(SHOP_CATALOG[kind], id)) return null;
    const entry = SHOP_CATALOG[kind][id];
    if (replaceSlot !== undefined && ((kind !== 'fortune' && kind !== 'planet') || state.fortunes.length !== fortuneCapacity(state) ||
        !Number.isInteger(replaceSlot) || replaceSlot < 0 || replaceSlot >= fortuneCapacity(state) || state.fortunes[replaceSlot] === id)) return null;
    if (kind === 'companion') {
      const available = !challengeFor(state)?.banCompanions && state.companions.length < MAX_COMPANIONS && !state.companions.includes(id) && companionInMode(state.mode, entry);
      return available ? offer : null;
    }
    if (state.mode !== 'blind') return null;
    if (kind === 'pass') return !state.passes.includes(id) && passAllowed(state, entry) ? offer : null;
    if (kind === 'pack') {
      if (!hasPackSpace(state, entry)) return null;
      if (entry.pool === 'playing') {
        return state.deck.length < MAX_DECK_SIZE || state.coins >= effectiveOfferPrice(state, offer) + PLAYING_REPLACEMENT_COST ? offer : null;
      }
      return packPool(state, entry).length >= PACK_CHOICE_COUNT ? offer : null;
    }
    if (state.fortunes.length >= fortuneCapacity(state) && replaceSlot === undefined) return null;
    return consumableAllowed(state, entry) ? offer : null;
  }

  function canBuy(state, id, options) {
    return Boolean(purchasableOffer(state, id, options?.replaceSlot));
  }

  function recruitCompanion(state, id) {
    state.companions.push(id);
    state.companionRecruitPlay[id] = state.plays;
  }

  function buy(state, id, options) {
    const replaceSlot = options?.replaceSlot;
    const offer = purchasableOffer(state, id, replaceSlot);
    if (!offer) return false;
    const price = effectiveOfferPrice(state, offer);
    recordMarketSpend(state, price);
    if (offer.kind === 'companion') {
      recruitCompanion(state, id);
      if (state.skipRewards?.hireCredit) {
        const reward = SKIP_REWARDS['hire-credit'];
        const saved = offer.price - price;
        state.skipRewards.hireCredit = 0;
        state.pendingTrace.push(traceStep('skipReward', reward.name, `本次招募少花 ${saved} 枚金币。`,
          'SKIP_REWARDS.hire-credit', offer.price, price, '枚'));
      }
    } else if (offer.kind === 'pass') state.passes.push(id);
    else if (offer.kind === 'pack') {
      armPackRerollDiscount(state, price);
      state.pack = { id, choices: packChoices(state, PACKS[id]), stockVersion: PACK_STOCK_VERSION };
      if (id === 'pack-fog' && state.skipRewards.giftPack) {
        state.skipRewards.giftPack = 0;
        appendSkipTrace(state, skipRewardInfo('free-workshop'), 0, 1, '包');
      }
    }
    else if (replaceSlot !== undefined) state.fortunes[replaceSlot] = id;
    else state.fortunes.push(id);
    state.coins -= price;
    offer.sold = true;
    return true;
  }

  function packChoice(state, id) {
    if (state?.phase !== 'shop' || state.mode !== 'blind' || !state.pack?.choices?.includes(id)) return null;
    const pack = PACKS[state.pack.id];
    if (!pack) return null;
    if (pack.pool === 'playing') return playingPackCards(state, pack, state.pack.stockVersion).find(card => card.id === id) || null;
    return pack.pool === 'companion' ? COMPANIONS[id] || null : fortuneCard(id);
  }

  function openPlayingPackChoice(state, id) {
    const pack = PACKS[state?.pack?.id];
    return state?.phase === 'shop' && state.mode === 'blind' && pack?.pool === 'playing' &&
      state.pack.choices?.includes(id) === true && hasPackSpace(state, pack);
  }

  function canAddPlayingPack(state, id) {
    return openPlayingPackChoice(state, id) && state.deck.length < MAX_DECK_SIZE;
  }

  function playingPackReplacement(state, cardId) {
    if (typeof cardId !== 'string' || !Number.isSafeInteger(state.coins) || state.coins < PLAYING_REPLACEMENT_COST) return null;
    const deckIndex = state.deck.findIndex(card => card.id === cardId);
    if (deckIndex < 0 || hasEnchantment(state.deck[deckIndex])) return null;
    const pile = ['hand', 'draw', 'spent'].find(key => state[key].some(card => card.id === cardId));
    return pile ? { deckIndex, pile, index: state[pile].findIndex(card => card.id === cardId) } : null;
  }

  function canReplacePlayingPack(state, id, cardId) {
    return openPlayingPackChoice(state, id) && Boolean(playingPackReplacement(state, cardId));
  }

  function takePack(state, id, selection) {
    if (state?.phase !== 'shop' || state.mode !== 'blind' || !state.pack) return false;
    if (id === null) {
      if (selection !== undefined) return false;
    } else {
      const card = packChoice(state, id);
      const pack = PACKS[state.pack.id];
      if (!card || !hasPackSpace(state, pack)) return false;
      if (pack.pool === 'playing') {
        const { packRole, ...picked } = card;
        if (selection === undefined) {
          if (state.deck.length >= MAX_DECK_SIZE) return false;
          state.deck.push(picked);
          state.draw.push(picked);
        } else {
          const replacement = playingPackReplacement(state, selection);
          if (!replacement) return false;
          const { deckIndex, pile, index } = replacement;
          state.deck[deckIndex] = picked;
          state[pile][index] = picked;
          state.handOrder = state.handOrder.map(cardId => cardId === selection ? picked.id : cardId);
          if (state.searchedCardId === selection) state.searchedCardId = null;
          state.coins -= PLAYING_REPLACEMENT_COST;
          recordMarketSpend(state, PLAYING_REPLACEMENT_COST);
        }
      } else if (pack.pool === 'companion') {
        if (selection !== undefined || state.companions.includes(id) || !companionInMode(state.mode, card)) return false;
        recruitCompanion(state, id);
      } else {
        if (!canUsePackFortune(state, id, selection)) return false;
        applyFortune(state, card, selection);
      }
    }
    state.pack = null;
    return true;
  }

  function sellPrice(kind, id, state) {
    if (state) return saleRefund(state, kind, id);
    if (!knownId(SALE_KINDS, kind)) return 0;
    const { catalog } = SALE_KINDS[kind];
    if (!knownId(catalog, id)) return 0;
    return Math.floor(catalog[id].price / 2);
  }

  function saleRefund(state, kind, id) {
    const base = sellPrice(kind, id);
    return base && kind === 'companion' && veteranSaleBenefits(state, id)?.appraiser ? base + VETERAN_SALE_BONUS : base;
  }

  function canSell(state, kind, id, slot, expectedInventory) {
    if ((state?.phase !== 'play' && state?.phase !== 'shop') || state.pendingDraw || state.pack) return false;
    const refund = saleRefund(state, kind, id);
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
    const refund = saleRefund(state, kind, id);
    const benefits = kind === 'companion' && veteranSaleBenefits(state, id);
    if (benefits) {
      state.marketEconomy.veteranSaleUsed = true;
      const { appraiser, dispatcher } = benefits;
      const baseCoins = state.coins + sellPrice(kind, id);
      if (appraiser) appendEconomyTrace(state, appraiser, baseCoins, baseCoins + VETERAN_SALE_BONUS, '枚');
      if (dispatcher) {
        const growth = state.companionGrowth;
        const before = growth[dispatcher.id] ?? 0;
        const after = incrementMarketGrowth(growth, dispatcher);
        appendEconomyTrace(state, dispatcher, before * dispatcher.growthStep, after * dispatcher.growthStep, '分');
      }
    }
    state[SALE_KINDS[kind].field].splice(slot, 1);
    if (kind === 'companion') {
      delete state.companionGrowth[id];
      delete state.companionRecruitPlay[id];
      if (state.phase === 'shop' && COMPANIONS[id].special === 'spendGrowth' && state.marketEconomy.spend < MARKET_SPEND_TARGET) state.marketEconomy.spend = 0;
      if (state.phase === 'shop' && COMPANIONS[id].special === 'packRerollDiscount' && state.marketEconomy.packDiscount === 1) state.marketEconomy.packDiscount = 2;
    }
    state.coins += refund;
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

  function companionRefund(id, state) {
    return sellPrice('companion', id, state);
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
    state.skipRewards.giftPack = 0;
    state.skipRewards.recruitFamily = null;
    state.marketEconomy = { ...EMPTY_MARKET_ECONOMY };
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

  function upcomingTerminal(state) {
    if (state?.phase !== 'shop' || state.mode !== 'blind') return null;
    const first = state.round + 1;
    const end = Math.ceil(first / BLINDS_PER_CHAPTER) * BLINDS_PER_CHAPTER;
    for (let round = first; round <= end; round++) {
      const stage = stageOptions(state, round).find(option => option.blindType === 'boss');
      if (stage) return stageInfo(stage, state);
    }
    return null;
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
    if ((skipRewards.marketRerolls || skipRewards.hireCredit || skipRewards.giftPack || skipRewards.recruitFamily) &&
        !['play', 'payout', 'shop', 'won'].includes(raw.phase)) return null;
    if ((skipRewards.giftPack || skipRewards.recruitFamily) && (!raw.marketRewards || (skipRewards.recruitFamily && challenge?.banCompanions))) return null;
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
    const deck = new Map(raw.deck.map(card => [card.id, { ...card }]));
    if (deck.size !== raw.deck.length) return null;
    const piles = ['hand', 'draw', 'spent'];
    if (!piles.every(key => Array.isArray(raw[key]) && raw[key].every(card => card && deck.has(card.id)))) return null;
    if (raw.hand.length > handCapacity(raw) || (raw.phase === 'play' && !raw.hand.length && !pendingDraw)) return null;
    const ids = piles.flatMap(key => raw[key].map(card => card.id));
    if (ids.length !== deck.size || new Set(ids).size !== deck.size) return null;
    if (!validLastHand(raw.lastHand)) return null;
    if (!validLoadout(raw.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS)) return null;
    const companionGrowth = raw.companionGrowth ?? {};
    const companionRecruitPlay = raw.companionRecruitPlay ?? {};
    const marketEconomy = raw.marketEconomy ?? { ...EMPTY_MARKET_ECONOMY };
    const redrawSeekUsed = raw.redrawSeekUsed ?? false;
    const searchedCardId = raw.searchedCardId ?? null;
    const companionUsed = raw.companionUsed ?? {};
    if (!validCompanionGrowth(companionGrowth, raw.companions, null) || typeof redrawSeekUsed !== 'boolean' || (redrawSeekUsed && !swapsUsed)) return null;
    if (!validCompanionRecruitPlay(companionRecruitPlay, raw) || !validMarketEconomy(marketEconomy, raw)) return null;
    if (searchedCardId !== null && (!redrawSeekUsed || raw.phase !== 'play' || !raw.hand.some(card => card.id === searchedCardId))) return null;
    if (!validCompanionUsage(companionUsed, null)) return null;
    const fortunes = raw.fortunes ?? [];
    const passes = raw.passes ?? [];
    const pack = raw.pack ?? null;
    const savedTrace = raw.pendingTrace ?? [];
    const settlements = raw.settlements ?? [];
    if (!validLoadout(passes, PASSES, mode === 'blind' ? Object.keys(PASSES).length : 0) || !passes.every(id => passAllowed(raw, PASSES[id]))) return null;
    if (!validInventory(fortunes, FORTUNE_INVENTORY, mode === 'blind' ? fortuneCapacity(raw) : 0)) return null;
    if (!validTrace(savedTrace)) return null;
    const pendingTrace = savedTrace.filter(step => step.kind === 'companionRedraw' || isShopDiscount(step) || isMarketEconomyStep(step) || isSkipRewardStep(step) || (step.kind === 'fortune' &&
      !(step.source === 'useFortune.fortune-ember' && step.unit === '格') &&
      !(step.source === 'useFortune.fortune-note' && step.unit === '级')));
    if (mode !== 'blind' && pendingTrace.some(step => step.kind === 'fortune' || isShopDiscount(step) || isMarketEconomyStep(step) || isSkipRewardStep(step))) return null;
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
    const reserved = offers.filter(offer => offer.recruitedStock);
    if (reserved.length > 1 || (reserved.length && (!raw.marketRewards ||
        (raw.phase === 'shop' && COMPANIONS[reserved[0].id].family !== skipRewards.recruitFamily)))) return null;
    // The legacy shelf was wider. Keep already stocked and sold IDs valid for its remaining visit.
    const shelfCount = mode === 'blind' ? shopRerolls + 1 : 0;
    const stockedCompanions = mode === 'blind' ? shelfCompanions(offers) : [];
    const stockedConsumables = mode === 'blind' ? shelfConsumables(offers) : [];
    const shopSeenCompanions = raw.shopSeenCompanions === undefined ? stockedCompanions : raw.shopSeenCompanions;
    const shopSeenConsumables = raw.shopSeenConsumables === undefined ? stockedConsumables : raw.shopSeenConsumables;
    if (!validLoadout(shopSeenCompanions, COMPANIONS, LEGACY_SHELF_COMPANIONS * shelfCount + reserved.length) ||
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
    const currentGrowth = Object.fromEntries(Object.entries(companionGrowth)
      .filter(([id]) => COMPANIONS[id].grow || MARKET_GROWTH.has(COMPANIONS[id].special))
      .map(([id, count]) => [id, Math.min(count, COMPANIONS[id].growthCap)]));
    const currentUsage = Object.fromEntries(Object.entries(companionUsed).filter(([id]) => STATION_SUPPORT.has(COMPANIONS[id].special)));
    const state = { ...saved, buildRules: BUILD_RULES_VERSION, tutorial: raw.tutorial ?? true, mode, deckId, challengeId, endless, fortunes, passes, pack, pendingDraw, pendingTrace, planetLevels, handOrder, skipped, companionGrowth: currentGrowth, companionRecruitPlay, marketEconomy, companionUsed: currentUsage, redrawSeekUsed, searchedCardId, skipRewards,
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
        pendingDraw === Math.min(last.cards.length, state.draw.length) && state.hand.length + pendingDraw <= handCapacity(state);
    }
    const checkpoint = state.history.at(-1);
    if (!state.payout || state.score < stage.target || state.cleared.at(-1) !== stage.id || checkpoint?.stageId !== stage.id ||
        checkpoint.score !== state.score || checkpoint.target !== stage.target || state.shopRerolls) return false;
    const expected = earnedPayout(state) || { base: 0, unusedHands: 0, interest: 0, total: 0 };
    return ['base', 'unusedHands', 'interest', 'bounty', 'onTimeBonus', 'total'].every(key => state.payout[key] === expected[key]);
  }

  function packedCardRound(id) {
    const match = typeof id === 'string' && /^pack-card-([1-9]\d*)-[1-3]$/.exec(id);
    const round = match ? Number(match[1]) : null;
    return Number.isSafeInteger(round) ? round : null;
  }

  function validCard(card) {
    return card && typeof card.suit === 'string' && Object.hasOwn(SUITS, card.suit) && Number.isInteger(card.rank) && card.rank >= MIN_RANK && card.rank <= MAX_RANK
      && (BASE_CARD_IDS.has(card.id) || packedCardRound(card.id) !== null) && typeof card.seal === 'boolean'
      && (card.mark === undefined || knownId(MARKS, card.mark)) && (card.finish === undefined || knownId(FINISHES, card.finish))
      && Number(card.seal) + Number(Boolean(card.mark)) + Number(Boolean(card.finish)) <= 1;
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
    const { extraPlays, firstBase, steadyBase = 0, marketRerolls = 0, hireCredit = 0, bounty = 0, giftPack = 0, recruitFamily = null } = rewards;
    return [0, LEGACY_SKIP_AMOUNTS['extra-play'], SKIP_REWARDS['extra-play'].amount].includes(extraPlays) &&
      [0, LEGACY_SKIP_AMOUNTS['first-base'], SKIP_REWARDS['first-base'].amount].includes(firstBase) &&
      [0, SKIP_REWARDS['steady-fire'].amount].includes(steadyBase) &&
      Number.isInteger(marketRerolls) && marketRerolls >= 0 && marketRerolls <= REROLL_COSTS.length &&
      [0, SKIP_REWARDS['hire-credit'].amount].includes(hireCredit) && [0, SKIP_REWARDS['terminus-bounty'].amount].includes(bounty) &&
      [0, 1].includes(giftPack) && (recruitFamily === null || (recruitFamily !== 'utility' && knownId(COMPANION_FAMILIES, recruitFamily))) &&
      (mode === 'blind' || ![extraPlays, firstBase, steadyBase, marketRerolls, hireCredit, bounty, giftPack, recruitFamily].some(Boolean));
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
      if (reward.kind === 'recruitFamily') {
        if (!state.marketRewards || gift.family === 'utility' || !knownId(COMPANION_FAMILIES, gift.family)) return false;
      } else if (gift.family !== undefined) return false;
      if (reward.timing === 'market' && (!stageOptions(state, round + 2).length ||
          (['hireCredit', 'recruitFamily'].includes(reward.kind) && challengeFor(state)?.banCompanions))) return false;
      previousRound = round;
    }
    return true;
  }

  function validRunConfig(state) {
    const { mode = 'classic', deckId = 'standard', challengeId = null, endless = false } = state;
    if (typeof endless !== 'boolean' || (state.stationTactics !== undefined && typeof state.stationTactics !== 'boolean') ||
        (state.stationTactics && mode !== 'blind')) return false;
    if (state.marketRewards !== undefined && (typeof state.marketRewards !== 'boolean' || (state.marketRewards && mode !== 'blind'))) return false;
    if (state.terminalRules !== undefined && (![TERMINAL_RULE_VERSION, BONUS_TERMINAL_RULE_VERSION].includes(state.terminalRules) || mode !== 'blind' || !state.stationTactics)) return false;
    if (mode === 'classic') return deckId === 'standard' && challengeId === null && !endless;
    if (mode !== 'blind' || !knownId(DECKS, deckId)) return false;
    if (endless && (!ENDLESS_BLINDS.length || state.round < totalRounds(state))) return false;
    return challengeId === null || (knownId(CHALLENGES, challengeId) && CHALLENGES[challengeId].deckId === deckId);
  }

  function validPayout(value, state) {
    const interestCap = MAX_INTEREST + (hasPass(state, 'interest') ? VAULT_INTEREST : 0);
    const bounty = value?.bounty ?? 0;
    const onTimeBonus = value?.onTimeBonus ?? 0;
    return value && ['base', 'unusedHands', 'interest', 'total'].every(key => Number.isSafeInteger(value[key]) && value[key] >= 0)
      && (!bounty || (bounty === SKIP_REWARDS['terminus-bounty'].amount && activeStage(state)?.blindType === 'boss'))
      && (!onTimeBonus || (onTimeBonus === ON_TIME_BONUS && state.mode === 'blind' && value.unusedHands >= ON_TIME_HANDS))
      && value.interest <= interestCap && value.total === value.base + value.unusedHands + value.interest + bounty + onTimeBonus;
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

  function validCompanionGrowth(growth, companions, version) {
    return growth && typeof growth === 'object' && !Array.isArray(growth) &&
      Object.entries(growth).every(([id, count]) => {
        if (!companions.includes(id) || !Number.isSafeInteger(count) || count < 0) return false;
        const accepts = card => (card?.grow || MARKET_GROWTH.has(card?.special)) && count <= card.growthCap;
        return version === null ? accepts(COMPANIONS[id]) || accepts(VARIETY_COMPANIONS[id]) || accepts(PRE_PLAYED_COMPANIONS[id])
          : accepts(companionBalance(id, version));
      });
  }

  function validCompanionUsage(used, version) {
    return used && typeof used === 'object' && !Array.isArray(used) &&
      Object.entries(used).every(([id, value]) => {
        if (value !== true || !knownId(COMPANIONS, id)) return false;
        return version === null ? STATION_SUPPORT.has(COMPANIONS[id].special) || STATION_SUPPORT.has(PRE_PLAYED_COMPANIONS[id]?.special)
          : STATION_SUPPORT.has(companionBalance(id, version)?.special);
      });
  }

  function validCompanionRecruitPlay(recruitPlay, state) {
    return recruitPlay && typeof recruitPlay === 'object' && !Array.isArray(recruitPlay) &&
      Object.entries(recruitPlay).every(([id, play]) => state.companions.includes(id) && Number.isSafeInteger(play) && play >= 0 && play <= state.plays);
  }

  function validMarketEconomy(market, state) {
    const { spend, packDiscount, veteranSaleUsed } = market ?? {};
    if (!Number.isInteger(spend) || spend < 0 || spend > MARKET_SPEND_TARGET || ![0, 1, 2].includes(packDiscount) || typeof veteranSaleUsed !== 'boolean') return false;
    if (state.mode !== 'blind' || state.phase !== 'shop') return !spend && !packDiscount && !veteranSaleUsed;
    if (spend && spend < MARKET_SPEND_TARGET && !economyCompanion(state, 'spendGrowth')) return false;
    return packDiscount !== 1 || Boolean(economyCompanion(state, 'packRerollDiscount'));
  }

  function validInventory(ids, catalog, max) {
    return Array.isArray(ids) && ids.length <= max && ids.every(id => knownId(catalog, id));
  }

  function validOffer(offer) {
    if (!offer || !knownId(SHOP_CATALOG, offer.kind) || !knownId(SHOP_CATALOG[offer.kind], offer.id)) return false;
    return ['id', 'name', 'description', 'art'].every(key => typeof offer[key] === 'string') &&
      Number.isSafeInteger(offer.price) && offer.price > 0 && typeof offer.sold === 'boolean' &&
      (offer.recruitedStock === undefined || (offer.recruitedStock === true && offer.kind === 'companion')) &&
      (offer.recommendation === undefined || (offer.kind === 'companion' && ['duo', 'archetype', 'pivot'].includes(offer.recommendation)));
  }

  function restoreOffer(offer) {
    if (offer.kind === 'companion') return {
      ...companionOffer(COMPANIONS[offer.id], offer.sold, offer.recommendation), price: offer.price,
      ...(offer.recruitedStock && { recruitedStock: true }),
    };
    const { name, description, target } = SHOP_CATALOG[offer.kind][offer.id];
    return { ...offer, name, description, ...(target && { target }) };
  }

  function validPack(state) {
    const { id, choices, stockVersion } = state.pack;
    if (state.mode !== 'blind' || state.phase !== 'shop' || !knownId(PACKS, id) || !hasPackSpace(state, PACKS[id])) return false;
    if (!state.offers.some(offer => offer.kind === 'pack' && offer.id === id && offer.sold)) return false;
    if (!Array.isArray(choices) || choices.length !== PACK_CHOICE_COUNT) return false;
    if (![PRE_DECKBUILD_PACK_STOCK, PRE_OPEN_USE_PACK_STOCK, OPEN_USE_PACK_STOCK, PACK_STOCK_VERSION].includes(stockVersion)) return false;
    const expected = packChoices(state, PACKS[id], stockVersion);
    return expected.length === PACK_CHOICE_COUNT && expected.every((choice, index) => choice === choices[index]);
  }

  function validResult(result) {
    return result && typeof result.hand?.id === 'string' && validLastHand(result.hand.id) && typeof result.hand.name === 'string' &&
      ['score', 'base', 'cardPoints', 'bonus', 'factor'].every(key => Number.isSafeInteger(result[key])) &&
      Array.isArray(result.cards) && result.cards.every(validCard) && validScoringCards(result.cards, result.scoringCards, result.hand.name) && Array.isArray(result.effects) &&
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

  function validScoringCards(cards, scoringCards, handName) {
    if (scoringCards === undefined) return true;
    if (!cards.length || cards.length > MAX_SELECTION || new Set(cards.map(card => card.id)).size !== cards.length) return false;
    const current = classifyHand(cards);
    if (current.hand.name === handName) return sameCards(current.scoringCards, scoringCards);
    const legacy = classifyHand(cards, undefined, false);
    return legacy.hand.name === handName && sameCards(legacy.scoringCards, scoringCards);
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
    return group === 'COMPANIONS' && member === 'special' && knownId(PRE_PLAYED_COMPANIONS, id) && PRE_PLAYED_COMPANIONS[id].special === 'firstRerollDiscount';
  }

  function isMarketEconomyStep(step) {
    if (step.kind !== 'marketEconomy' || step.status !== 'applied' || step.before < 0 || step.after < 0) return false;
    const [group, id, member] = step.source.split('.');
    if (group !== 'COMPANIONS' || member !== 'special' || !knownId(COMPANIONS, id)) return false;
    const companion = COMPANIONS[id];
    const difference = step.after - step.before;
    switch (companion.special) {
      case 'spendGrowth': return step.unit === '倍' && difference === 1 && step.after <= companion.growthCap;
      case 'packRerollDiscount': return step.unit === '枚' && difference < 0 && difference >= -PACK_REROLL_DISCOUNT && step.after >= 1;
      case 'veteranSaleBonus': return step.unit === '枚' && difference === VETERAN_SALE_BONUS;
      case 'veteranSaleGrowth': return step.unit === '分' && difference === companion.growthStep && step.after <= companion.growthCap * companion.growthStep;
      default: return false;
    }
  }

  function isSkipRewardStep(step) {
    if (step.kind !== 'skipReward' || step.status !== 'applied' || !step.source.startsWith('SKIP_REWARDS.')) return false;
    const id = step.source.slice('SKIP_REWARDS.'.length);
    if (!knownId(SKIP_REWARDS, id)) return false;
    const { kind, amount } = SKIP_REWARDS[id];
    const unit = { coins: '枚', planet: '级', hand: '次', redraw: '次', seal: '张', marketRerolls: '次', hireCredit: '枚', bounty: '枚', giftPack: '包', recruitFamily: '位' }[kind];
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
      entry.cards.every(validCard) && validScoringCards(entry.cards, entry.scoringCards, entry.handName) && validTrace(entry.steps);
  }

  function validComparison(snapshot) {
    if (snapshot?.version !== COMPARISON_VERSION || !Number.isInteger(snapshot.round)) return false;
    if (snapshot.buildRules !== BUILD_RULES_VERSION) return false;
    if (snapshot.singleEnchantment !== undefined && snapshot.singleEnchantment !== true) return false;
    if (snapshot.simpleStations !== undefined && snapshot.simpleStations !== true) return false;
    if (snapshot.hiddenHands !== undefined && snapshot.hiddenHands !== true) return false;
    if (snapshot.luckKey !== undefined && (snapshot.version <= STRATEGY_COMPARISON ||
        !Number.isSafeInteger(snapshot.luckKey) || snapshot.luckKey <= 0 || snapshot.luckKey > 0xffffffff)) return false;
    if (snapshot.terminalRules !== undefined && snapshot.version <= PLAYED_COMPARISON) return false;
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
    if (snapshot.passes !== undefined && (snapshot.mode !== 'blind' || !validLoadout(snapshot.passes, PASSES, 1) ||
        snapshot.passes.some(id => id !== 'pass-coach'))) return false;
    if (hand.length > handCapacity(snapshot) || new Set(hand.map(card => card.id)).size !== hand.length) return false;
    for (const card of hand) {
      const boughtRound = packedCardRound(card.id);
      if (boughtRound !== null && (snapshot.mode !== 'blind' || boughtRound >= snapshot.round)) return false;
    }
    const numeric = ['coins', 'score', 'handsLeft', 'swapsLeft', 'swapsUsed', 'drawLeft'];
    if (!numeric.every(key => Number.isSafeInteger(snapshot[key]) && snapshot[key] >= 0)) return false;
    if (snapshot.searchedCardId != null && (!snapshot.swapsUsed || !hand.some(card => card.id === snapshot.searchedCardId))) return false;
    const maximumDeckSize = snapshot.mode === 'blind' ? MAX_DECK_SIZE : BASE_CARD_IDS.size;
    if (snapshot.version > VARIETY_COMPARISON && (!Number.isSafeInteger(snapshot.deckSize) ||
        snapshot.deckSize < snapshot.drawLeft + hand.length || snapshot.deckSize > maximumDeckSize)) return false;
    if (!snapshot.handsLeft || snapshot.handsLeft > hands || snapshot.swapsLeft > MAX_SWAPS || snapshot.drawLeft + hand.length > maximumDeckSize) return false;
    if (!validUpgradeLevels(snapshot.planetLevels ?? {}, snapshot.mode === 'blind' ? PLANETS_BY_HAND : {}, planetUpgradeLimit(snapshot))) return false;
    const challenge = challengeFor(snapshot);
    if (snapshot.swapsUsed + snapshot.swapsLeft > (challenge?.swapLimit ?? Number.MAX_SAFE_INTEGER)) return false;
    if (!validLoadout(snapshot.companions, COMPANIONS, challenge?.banCompanions ? 0 : MAX_COMPANIONS)) return false;
    if (snapshot.companions.some(id => (COMPANIONS[id].comparisonVersion ?? 1) > snapshot.version)) return false;
    return validLastHand(snapshot.lastHand) && validUpgrades(snapshot.upgrades) && validTrace(snapshot.pendingTrace) &&
      validCompanionGrowth(snapshot.companionGrowth, snapshot.companions, snapshot.version) && validCompanionUsage(snapshot.companionUsed, snapshot.version);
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
    canBuy, buy, sell, canSell, sellPrice, saleRefund, sellCompanion, companionRefund, moveCompanion,
    economyStatus, marketSpendingProgress, stationEconomyBonus,
    leaveShop, chooseRoute, skipBlind, routeSchedule, upcomingTerminal, terminalPlayRestriction, terminalRedrawProblem,
    pendingSkipRewards, restore, rankLabel, rankPoints, ruleFor, traceSource, comparisonContext, compare, handDiscovered, handStats,
    canUseFortune, useFortune, fortuneCard, fortuneTargetCount, fortuneTargetCards, canSelectFortuneTarget, rerollCost, rerollShop, packChoice, takePack, canAddPlayingPack, canReplacePlayingPack, totalRounds, continueAfterWin, planetUpgradeLimit,
    packFortuneTargetCards, canSelectPackFortuneTarget, canUsePackFortune, previewPackFortuneDeckChange,
    deckComposition, previewDeckChange, previewPackDeckChange,
    handCapacity, fortuneCapacity, companionOfferCapacity,
    SUITS, HANDS, COMPANIONS, SETS, setLinks, setProgress, companionRecommendation, marketBuildFit, searchPartnerFor, MAX_SELECTION, TOTAL_ROUNDS,
    BLINDS, ENDLESS_BLINDS, DECKS, CHALLENGES, MARKS, FINISHES, FORTUNES, PLANETS, PACKS, PASSES,
    MAX_COMPANIONS, MAX_FORTUNES, MAX_SWAPS, MIN_DECK_SIZE, MAX_DECK_SIZE, INTEREST_STEP, MAX_INTEREST, REPAIR_TICKETS, SAVE_VERSION, PLAYING_REPLACEMENT_COST,
  };
  root.Burrow = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
