(function (root) {
  'use strict';

  const rabbits = root.BurrowRabbits || (typeof module === 'object' && module.exports ? require('./rabbits.js') : null);
  const matches = rabbits.matches;
  const tier = (lane, description, amount) => ({ pieces: 2, lane, description, amount });
  const surge = (description, applies) => ({ pieces: 3, lane: 'times', description, amount: context => applies(context) ? 2 : 0, comparisonVersion: 3 });
  const courtCompanions = ['duchess', 'rabbit-feast-regent', 'rabbit-bridge-herald'];
  const pierScorers = ['rabbit-crown-cousin', 'rabbit-gallery-three'];

  const previousSets = [
    {
      id: 'lamplight',
      name: '首班发车',
      description: '站台灯员点亮信号，首班旗手发出第一趟车。',
      art: 'lantern',
      pieces: { companion: ['lamplighter', 'rabbit-dawn-pilot'] },
      tiers: [tier('base', '本站首手打出对子或更高牌型，底分 +12。',
        context => matches('formedFirst', context) ? 12 : 0)],
    },
    {
      id: 'rainwear',
      name: '银扣工序',
      description: '银扣压模员压出扣子，银扣配装员把它们成对装上车厢。',
      art: 'quill',
      pieces: { companion: ['rabbit-button-punch', 'rabbit-silver-edger', 'rabbit-balanced-bracket'] },
      tiers: [
        tier('factor', '凑成两对，倍率 +1。', context => matches('twoPair', context) ? 1 : 0),
        surge('连续两手打出两对，倍率 ×2。', context => matches('twoPairRepeat', context)),
      ],
    },
    {
      id: 'sprout-bed',
      name: '道岔巡检',
      description: '道岔量距员接上缺口，巡轨员沿连号巡线。',
      art: 'keeper',
      pieces: { companion: ['rabbit-book-gap', 'ranger', 'rabbit-middle-folio'] },
      tiers: [
        tier('base', '本手含三连号，底分 +10。', context => matches('run3', context) ? 10 : 0),
        surge('本站换过牌后打出顺子或同花顺，倍率 ×2。', context => context.swapsUsed > 0 && matches('straight', context)),
      ],
    },
    {
      id: 'courtwatch',
      name: '专列乘务',
      description: '专列乘务长安排车厢，餐车领班为对座乘客上菜。',
      art: 'king',
      pieces: { companion: courtCompanions },
      tiers: [
        tier('base', '打出葫芦，底分 +14。', context => matches('fullHouse', context) ? 14 : 0),
        surge('上一手为三条、本手为葫芦，且至少两位套装伙伴本手产生计分加成时，倍率 ×2。', context =>
          matches('threeToFullHouse', context) && courtCompanions.filter(id => context.activeCompanions.has(id)).length >= 2),
      ],
    },
    {
      id: 'reprise',
      name: '行车时刻簿',
      description: '行车记事员记录熟悉的牌型，时刻表编绘员把升级后的连号排进车次。',
      art: 'moon',
      pieces: { companion: ['scribe', 'rabbit-folded-calendar'] },
      tiers: [tier('factor', '本手牌型已升级且含三连号，倍率 +2。',
        context => matches('runUpgraded', context) ? 2 : 0)],
    },
    {
      id: 'first-fare',
      name: '票房交班',
      description: '红印售票员收好成对站票，票珠会计按双联票结账。',
      art: 'quill',
      pieces: { companion: ['rabbit-ruby-ward', 'rabbit-fare-beads'] },
      tiers: [tier('final', '本站首手含对子，结算分 +35。',
        context => matches('pairFirst', context) ? 35 : 0)],
    },
    {
      id: 'ticket-echo',
      name: '折票回声',
      description: '折票引导员折好车票，末班车掌与报时技师用回声核对发车信号。',
      art: 'lantern',
      pieces: { companion: ['rabbit-folded-ace', 'rabbit-final-bow', 'rabbit-clock-wick'] },
      tiers: [
        { ...tier('base', '只打一张高牌，底分 +8。', context => matches('highSingle', context) ? 8 : 0), comparisonVersion: 3 },
        surge('只打一张高牌且手里留有 A，倍率 ×2。', context =>
          matches('highSingle', context) && context.keptCards.some(card => card.rank === 14)),
      ],
    },
    {
      id: 'pier-lights',
      name: '渡口灯阵',
      description: '渡口引灯员布置灯阵，冠印检票员和窗画陈列员核对通行信号。',
      art: 'moon',
      pieces: { companion: ['rabbit-reed-pier', ...pierScorers] },
      tiers: [
        { ...tier('base', '打出同花或同花顺，底分 +12。', context => matches('flush', context) ? 12 : 0), comparisonVersion: 3 },
        surge('连续两手打出同一种同花牌型，且冠印检票员与窗画陈列员本手均产生计分加成时，倍率 ×2。', context =>
          matches('flushRepeat', context) && pierScorers.every(id => context.activeCompanions.has(id))),
      ],
    },
    {
      id: 'caboose-service',
      name: '夜炊专班',
      description: '配菜员备出三荤两素，餐车厨掌勺，领座员为同点数的乘客留座。',
      art: 'queen',
      pieces: { companion: ['rabbit-caboose-cook', 'rabbit-caboose-pantry', 'rabbit-caboose-host'] },
      tiers: [
        { ...tier('factor', '本站换牌后打出葫芦，倍率 +1。',
          context => context.swapsUsed > 0 && matches('fullHouse', context) ? 1 : 0), comparisonVersion: 5 },
        { ...surge('本站换牌后打出葫芦，且留牌中有一张与计分牌点数相同，倍率 ×2。',
          context => context.swapsUsed > 0 && matches('fullHouseReserve', context)), comparisonVersion: 5 },
      ],
    },
    {
      id: 'chasing-lights',
      name: '追灯联运',
      description: '牵线员补上断开的连号，磨镜员聚拢灯光，调度长等找到的牌计分后合上信号。',
      art: 'lantern',
      pieces: { companion: ['rabbit-signal-lens', 'rabbit-signal-wire', 'rabbit-signal-chief'] },
      tiers: [
        { ...tier('final', '本站换牌后打出至少四连号，结算分 +26。',
          context => matches('redrawRunFour', context) ? 26 : 0), comparisonVersion: 5 },
        { ...surge('打出顺子或同花顺时，若换牌找到的那张牌参与计分，倍率 ×2。',
          context => context.searchedScoring && matches('straight', context)), comparisonVersion: 5 },
      ],
    },
  ];

  const playedTier = (pieces, lane, value, description, applies) => ({
    pieces, lane, description, amount: context => applies(context) ? value : 0,
    sourceCode: `${JSON.stringify({ pieces, lane, value }, null, 2)}\n\n${applies.toString()}`,
  });
  const pair = (lane, value, description, applies) => playedTier(2, lane, value, description, applies);
  const triple = (description, applies) => playedTier(3, 'times', 2, description, applies);
  const madeHand = ({ hand }) => hand.id !== 'high';
  const twoPair = ({ hand }) => hand.id === 'twoPair';
  const flush = ({ hand }) => hand.id === 'flush' || hand.id === 'straightFlush';
  const fullHouse = ({ hand }) => hand.id === 'fullHouse';
  const court = ({ rank }) => rank >= 11 && rank <= 13;
  const single = ({ scoringCards }) => scoringCards.length === 1;
  const five = ({ scoringCards }) => scoringCards.length === 5;

  const playedTiers = {
    lamplight: [pair('base', 12, '打出对子或更高牌型，底分 +12。', madeHand)],
    rainwear: [
      pair('factor', 1, '凑成两对，倍率 +1。', twoPair),
      triple('打出两对，倍率 ×2。', twoPair),
    ],
    'sprout-bed': [
      pair('base', 18, '至少四张牌计分，底分 +18。', ({ scoringCards }) => scoringCards.length >= 4),
      triple('五张牌都计分，倍率 ×2。', five),
    ],
    courtwatch: [
      pair('base', 14, '打出葫芦，底分 +14。', fullHouse),
      triple('葫芦中至少两张人头牌计分，倍率 ×2。', context => fullHouse(context) && context.scoringCards.filter(court).length >= 2),
    ],
    reprise: [pair('factor', 2, '五张牌都计分，倍率 +2。', five)],
    'first-fare': [pair('final', 35, '打出对子或两对，结算分 +35。', ({ hand }) => hand.id === 'pair' || hand.id === 'twoPair')],
    'ticket-echo': [
      pair('base', 8, '仅一张牌计分，底分 +8。', single),
      triple('仅一张牌计分，且为 J、Q、K 或 A，倍率 ×2。', context => single(context) && context.scoringCards[0].rank >= 11),
    ],
    'pier-lights': [
      pair('base', 12, '打出同花或同花顺，底分 +12。', flush),
      triple('同花或同花顺中有人头牌计分，倍率 ×2。', context => flush(context) && context.scoringCards.some(court)),
    ],
    'caboose-service': [
      pair('factor', 2, '打出葫芦，倍率 +2。', fullHouse),
      triple('打出葫芦，倍率 ×2。', fullHouse),
    ],
    'chasing-lights': [
      pair('final', 26, '五张牌都计分，结算分 +26。', five),
      triple('五张牌都计分且含 A，倍率 ×2。', context => five(context) && context.scoringCards.some(card => card.rank === 14)),
    ],
  };
  const playedDescriptions = {
    'sprout-bed': '道岔量距员校准轨道，巡轨员逐张查验计分牌。',
    reprise: '行车记事员写下五张牌，时刻表编绘员把它们排进一班车。',
    'caboose-service': '配菜员备出三荤两素，餐车厨掌勺，领座员安排餐桌。',
    'chasing-lights': '牵线员架起一路灯线，磨镜员聚拢灯光，调度长点亮端头信号。',
  };
  const varietySets = previousSets.map(set => ({
    ...set, description: playedDescriptions[set.id] ?? set.description, tiers: playedTiers[set.id],
  }));

  const newSetText = [
    ['幸运转车组', '幸運轉車組', 'Lucky Transfer', '幸運の乗継班', '행운 환승조'],
    ['先抽签，再兑奖，最后扳道加速。', '先抽籤，再兌獎，最後扳道加速。', 'Draw a ticket, collect the prize, and switch onto the fast track.', 'くじを引き、景品を受け取り、分岐器を切り替えて加速。', '추첨하고 당첨금을 받은 뒤 선로를 바꿔 가속합니다.'],
    ['至少命中一次概率效果，倍率 +2。', '至少命中一次機率效果，倍率 +2。', 'At least one chance effect hits: +2 multiplier.', '確率効果が1回以上当たれば倍率 +2。', '확률 효과가 한 번 이상 적중하면 배수 +2.'],
    ['至少命中两次概率效果，结算分 +60。', '至少命中兩次機率效果，結算分 +60。', 'At least two chance effects hit: +60 final points.', '確率効果が2回以上当たれば最終得点 +60。', '확률 효과가 두 번 이상 적중하면 최종 점수 +60.'],
    ['三拍回响', '三拍回響', 'Three-Beat Echo', '三拍のこだま', '삼박 메아리'],
    ['先敲发车钟，再给同点数的牌接上两段回声。', '先敲發車鐘，再給同點數的牌接上兩段回聲。', 'Ring the departure bell and give matching ranks two more beats.', '発車ベルを鳴らし、同じランクの札を追い計算でつなぐ。', '출발 종을 울리고 같은 숫자 카드에 박자를 두 번 더합니다.'],
    ['计分牌含三条且复打至少一次，底分 +16。', '計分牌含三條且複打至少一次，底分 +16。', 'At least three scoring cards share a rank and a card replays: +16 base points.', '同ランクの得点札が3枚以上あり、追い計算が1回以上なら基礎点 +16。', '득점 카드에 같은 숫자가 세 장 이상이고 다시 득점이 한 번 이상이면 기본 점수 +16.'],
    ['计分牌含三条且复打至少两次，倍率 ×2。', '計分牌含三條且複打至少兩次，倍率 ×2。', 'At least three scoring cards share a rank and cards replay twice: ×2 multiplier.', '同ランクの得点札が3枚以上あり、追い計算が2回以上なら倍率 ×2。', '득점 카드에 같은 숫자가 세 장 이상이고 다시 득점이 두 번 이상이면 배수 ×2.'],
    ['夜站存款', '夜站存款', 'Night Station Savings', '夜駅積立', '야간역 저축'],
    ['会计留下一笔零钱，乘务长用它添置金座。', '會計留下一筆零錢，乘務長用它添置金座。', 'The accountant banks a little change and the steward outfits the coach.', '会計係の釣り銭で、車掌長が金色の座席を用意する。', '회계원이 잔돈을 모으면 객실장이 금빛 좌석을 마련합니다.'],
    ['持有至少 18 枚金币，倍率 +3。', '持有至少 18 枚金幣，倍率 +3。', 'With at least 18 gold: +3 multiplier.', '金貨が18枚以上なら倍率 +3。', '금화가 18개 이상이면 배수 +3.'],
  ];
  const containsThree = context => matches('containsThree', context);
  const newSets = [
    {
      id: 'lucky-transfer', name: newSetText[0][0], description: newSetText[1][0], art: 'quill',
      pieces: { companion: ['rabbit-ticket-lottery', 'rabbit-ticket-collector', 'rabbit-lucky-switchman'] },
      tiers: [pair('factor', 2, newSetText[2][0], ({ luckHits }) => luckHits >= 1),
        playedTier(3, 'final', 60, newSetText[3][0], ({ luckHits }) => luckHits >= 2)],
    },
    {
      id: 'three-beat-echo', name: newSetText[4][0], description: newSetText[5][0], art: 'lantern',
      pieces: { companion: ['rabbit-copper-echo', 'rabbit-treble-signal', 'rabbit-replay-fitter'] },
      tiers: [pair('base', 16, newSetText[6][0], context => containsThree(context) && context.cardReplays >= 1),
        triple(newSetText[7][0], context => containsThree(context) && context.cardReplays >= 2)],
    },
    {
      id: 'night-station-savings', name: newSetText[8][0], description: newSetText[9][0], art: 'king',
      pieces: { companion: ['rabbit-margin-recorder', 'rabbit-gilded-seat'] },
      tiers: [pair('factor', 3, newSetText[10][0], ({ coins }) => coins >= 18)],
    },
  ];
  const localized = newSetText.map(([zh, , en, ja, ko]) => [zh, en, ja, ko]);
  (root.BurrowMessageTables ??= []).push(localized);
  Object.assign(root.BurrowCrewSetHant ??= {}, Object.fromEntries(newSetText.map(([zh, hant]) => [zh, hant])));

  root.BurrowSynergy = { sets: [...varietySets, ...newSets], previousSets, varietySets };
  if (typeof module === 'object' && module.exports) module.exports = root.BurrowSynergy;
})(globalThis);
