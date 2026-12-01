(function (root) {
  'use strict';

  const rabbits = root.BurrowRabbits || (typeof module === 'object' && module.exports ? require('./rabbits.js') : null);
  const matches = rabbits.matches;
  const tier = (lane, description, amount) => [{ pieces: 2, lane, description, amount }];

  const sets = [
    {
      id: 'lamplight',
      name: '首班发车',
      description: '站台灯员点亮信号，首班旗手发出第一趟车。',
      art: 'lantern',
      pieces: { companion: ['lamplighter', 'rabbit-dawn-pilot'] },
      tiers: tier('base', '本站首手打出对子或更高牌型，底分 +12。',
        context => matches('formedFirst', context) ? 12 : 0),
    },
    {
      id: 'rainwear',
      name: '银扣工序',
      description: '银扣压模员压出扣子，银扣配装员把它们成对装上车厢。',
      art: 'quill',
      pieces: { companion: ['rabbit-button-punch', 'rabbit-silver-edger'] },
      tiers: tier('factor', '凑成两对，倍率 +1。',
        context => matches('twoPair', context) ? 1 : 0),
    },
    {
      id: 'sprout-bed',
      name: '道岔巡检',
      description: '道岔量距员接上缺口，巡轨员沿连号巡线。',
      art: 'keeper',
      pieces: { companion: ['rabbit-book-gap', 'ranger'] },
      tiers: tier('base', '本手含三连号，底分 +10。',
        context => matches('run3', context) ? 10 : 0),
    },
    {
      id: 'courtwatch',
      name: '专列乘务',
      description: '专列乘务长安排车厢，餐车领班为对座乘客上菜。',
      art: 'king',
      pieces: { companion: ['duchess', 'rabbit-feast-regent'] },
      tiers: tier('final', '打出葫芦，结算分 +80。',
        context => matches('fullHouse', context) ? 80 : 0),
    },
    {
      id: 'reprise',
      name: '行车时刻簿',
      description: '行车记事员记录熟悉的牌型，时刻表编绘员把升级后的连号排进车次。',
      art: 'moon',
      pieces: { companion: ['scribe', 'rabbit-folded-calendar'] },
      tiers: tier('factor', '本手牌型已升级且含三连号，倍率 +2。',
        context => matches('runUpgraded', context) ? 2 : 0),
    },
    {
      id: 'first-fare',
      name: '票房交班',
      description: '红印售票员收好成对站票，票珠会计按双联票结账。',
      art: 'quill',
      pieces: { companion: ['rabbit-ruby-ward', 'rabbit-fare-beads'] },
      tiers: tier('final', '本站首手含对子，结算分 +60。',
        context => matches('pairFirst', context) ? 60 : 0),
    },
  ];

  root.BurrowSynergy = { sets };
  if (typeof module === 'object' && module.exports) module.exports = root.BurrowSynergy;
})(globalThis);
