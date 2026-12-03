(function (root) {
  'use strict';

  const rabbits = root.BurrowRabbits || (typeof module === 'object' && module.exports ? require('./rabbits.js') : null);
  const matches = rabbits.matches;
  const tier = (lane, description, amount) => ({ pieces: 2, lane, description, amount });
  const surge = (description, applies) => ({ pieces: 3, lane: 'times', description, amount: context => applies(context) ? 2 : 0, comparisonVersion: 3 });
  const courtCompanions = ['duchess', 'rabbit-feast-regent', 'rabbit-bridge-herald'];
  const pierScorers = ['rabbit-crown-cousin', 'rabbit-gallery-three'];

  const sets = [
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
  ];

  root.BurrowSynergy = { sets };
  if (typeof module === 'object' && module.exports) module.exports = root.BurrowSynergy;
})(globalThis);
