((root) => {
  'use strict';

  const redSuit = ({ suit }) => suit === 'hearts' || suit === 'diamonds';
  const countRed = cards => cards.filter(redSuit).length;
  const low = ({ rank }) => rank >= 2 && rank <= 7;
  const high = ({ rank }) => rank >= 11;
  const enhanced = card => Boolean(card.seal || card.mark || card.finish);
  const rankTotal = cards => cards.reduce((total, { rank }) => total + rank, 0);
  const rankKinds = cards => new Set(cards.map(({ rank }) => rank)).size;
  const rankSpread = cards => {
    const ranks = cards.map(({ rank }) => rank);
    return Math.max(...ranks) - Math.min(...ranks);
  };
  const coloredPair = cards => cards.some(card => redSuit(card) && cards.some(other => !redSuit(other) && other.rank === card.rank));

  const BLINDS = [
    [{
      id: 'rail-fog', name: '雾线检票口', description: '雨后第一班车快到了，检票兔在玻璃窗里亮起灯。',
      ruleLabel: '打出 1 至 5 张牌，累积分数通过检票。',
      target: 320, reward: 3, art: 'lantern', scene: 'fog', hands: 4, blindType: 'small', chapter: 1,
    }],
    [{
      id: 'rail-paper', name: '红伞寄件铺', description: '寄件人留了几把红伞，伙计把它们一把把挂回门边。',
      ruleLabel: '打出至少三张红色牌，底分 +10。',
      target: 460, reward: 4, art: 'quill', scene: 'paper', hands: 4, blindType: 'big', chapter: 1,
      points: ({ cards }) => countRed(cards) >= 3 ? 10 : 0,
    }],
    [{
      id: 'rail-rainboss', name: '双雨闸门', description: '开闸兔拎着两把颜色不同的钥匙，等你沿两侧的桥面走来。',
      ruleLabel: '红黑各至少两张时底分 +14。至少三张且全为同色时底分 −12。',
      target: 630, reward: 5, art: 'keeper', scene: 'rainboss', hands: 4, blindType: 'boss', chapter: 1,
      points: ({ cards, colors }) => {
        const red = countRed(cards);
        if (red >= 2 && cards.length - red >= 2) return 14;
        return cards.length >= 3 && colors.size === 1 ? -12 : 0;
      },
    }],
    [{
      id: 'rail-flowers', name: '落铃花圃', description: '草叶低垂，伸手拨开可以摸到花圃里的小铜铃。',
      ruleLabel: '打出至少三张 2 至 7，底分 +16。',
      target: 550, reward: 3, art: 'garden', scene: 'flowers', hands: 4, blindType: 'small', chapter: 2,
      points: ({ cards }) => cards.filter(low).length >= 3 ? 16 : 0,
    }],
    [{
      id: 'rail-willow', name: '柳渡货台', description: '卸货兔刚把四只木箱并排摆好，空出一条平整的小道。',
      ruleLabel: '恰好打出四张牌且红黑各两张，底分 +18。',
      target: 740, reward: 5, art: 'queen', scene: 'willow', hands: 4, blindType: 'big', chapter: 2,
      points: ({ cards }) => cards.length === 4 && countRed(cards) === 2 ? 18 : 0,
    }],
    [{
      id: 'rail-inkboss', name: '墨鼓校场', description: '校场里的墨鼓一手一击，连着敲出同一声可过不了关。',
      ruleLabel: '首手无修正。换牌型底分 +19，重复上一手牌型底分 −16。',
      target: 900, reward: 6, art: 'quill', scene: 'ink', hands: 4, blindType: 'boss', chapter: 2,
      points: ({ firstHand, changed }) => firstHand ? 0 : changed ? 19 : -16,
    }],
    [{
      id: 'rail-attic', name: '月纸阁楼', description: '造纸兔晾好的长纸条还留着月光，轻轻一碰便会响。',
      ruleLabel: '恰好打出三张牌，且包含一张 2 至 7 和一张 J、Q、K 或 A，底分 +23。',
      target: 810, reward: 4, art: 'moon', scene: 'attic', hands: 4, blindType: 'small', chapter: 3,
      points: ({ cards }) => cards.length === 3 && cards.some(low) && cards.some(high) ? 23 : 0,
    }],
    [{
      id: 'rail-tent', name: '四幕映灯棚', description: '戏班已经拉开四幅颜色各异的幕布，最后一盏灯留给你。',
      ruleLabel: '同手打出全部四种花色，底分 +15。',
      target: 1075, reward: 5, art: 'jack', scene: 'tent', hands: 4, blindType: 'big', chapter: 3,
      points: ({ suitCounts }) => suitCounts.every(Boolean) ? 15 : 0,
    }],
    [{
      id: 'rail-clockboss', name: '终夜回铃台', description: '把牌送进回铃台的灯影里，最后一声响过，换线的铜灯就会亮起。',
      ruleLabel: '五声钟依次对应 5、4、3、5、4 张牌，符合张数可获得钟声底分。',
      target: 1350, reward: 7, art: 'keeper', scene: 'gate', hands: 5, blindType: 'boss', chapter: 3,
      clock: true,
    }],
    [{
      id: 'rail-dewtrack', name: '露轨园道', description: '晨露压弯了轨边的草，园丁把小灯挂在较高的枝上。',
      ruleLabel: '至少打出两张 2 至 7，并带一张 Q、K 或 A，底分 +20。',
      target: 1150, reward: 4, art: 'garden', scene: 'flowers', hands: 4, blindType: 'small', chapter: 4,
      points: ({ cards }) => cards.filter(low).length >= 2 && cards.some(card => card.rank >= 12) ? 20 : 0,
    }],
    [{
      id: 'rail-woodsheath', name: '木鞘货棚', description: '四只货柜没脱下木鞘，称重兔要等它们并排上秤。',
      ruleLabel: '恰好打出四张牌，点数合计 24 至 36，底分 +22。',
      target: 1420, reward: 5, art: 'king', scene: 'willow', hands: 4, blindType: 'big', chapter: 4,
      points: ({ cards }) => {
        const total = rankTotal(cards);
        return cards.length === 4 && total >= 24 && total <= 36 ? 22 : 0;
      },
    }],
    [{
      id: 'rail-canalswitch', name: '双渠转盘', description: '湿滑的转盘只有三托架同时压下时才会转动。',
      ruleLabel: '打出至少三种花色，底分 +24。有至少四张牌同花色，底分 −16。',
      target: 1950, reward: 7, art: 'keeper', scene: 'ink', hands: 5, blindType: 'boss', chapter: 4,
      points: ({ suitCounts }) => suitCounts.filter(Boolean).length >= 3 ? 24 : suitCounts.some(count => count >= 4) ? -16 : 0,
    }],
    [{
      id: 'rail-forkdepot', name: '白岔车棚', description: '两侧的车轮要交替入库，守门兔顺手在轨头画了道白线。',
      ruleLabel: '同手含至少两张奇数和两张偶数点牌，底分 +19。',
      target: 1690, reward: 4, art: 'quill', scene: 'fog', hands: 5, blindType: 'small', chapter: 5,
      points: ({ cards }) => {
        const odd = cards.filter(({ rank }) => rank % 2).length;
        return odd >= 2 && cards.length - odd >= 2 ? 19 : 0;
      },
    }],
    [{
      id: 'rail-glassworks', name: '车窗制片室', description: '工艺兔把边缘各异的小片玻璃对着同一盏灯验色。',
      ruleLabel: '同手至少两张牌带灯印、牌纹或工艺，底分 +26。',
      target: 1990, reward: 6, art: 'queen', scene: 'attic', hands: 5, blindType: 'big', chapter: 5,
      points: ({ cards }) => cards.filter(enhanced).length >= 2 ? 26 : 0,
    }],
    [{
      id: 'rail-reverseweigh', name: '倒票计量间', description: '计量兔把最短和最高的样票扣在秤的两端。',
      ruleLabel: '同手含 2 至 5 和 Q、K 或 A，底分 +30。至少三张且全部为 10 至 A，底分 −18。',
      target: 2675, reward: 8, art: 'king', scene: 'willow', hands: 5, blindType: 'boss', chapter: 5,
      points: ({ cards }) => {
        if (cards.some(({ rank }) => rank <= 5) && cards.some(({ rank }) => rank >= 12)) return 30;
        return cards.length >= 3 && cards.every(({ rank }) => rank >= 10) ? -18 : 0;
      },
    }],
    [{
      id: 'rail-hushplatform', name: '近雾候车台', description: '雾还没散，最早到的旅客已经沿窗口排好了队。',
      ruleLabel: '第一手打出至少两张 J、Q、K 或 A，底分 +26。',
      target: 2300, reward: 4, art: 'moon', scene: 'fog', hands: 5, blindType: 'small', chapter: 6,
      points: ({ cards, firstHand }) => firstHand && cards.filter(high).length >= 2 ? 26 : 0,
    }],
    [{
      id: 'rail-inkmeasure', name: '墨尺回车台', description: '回车台的刻线每隔五格亮一下，刚好够学徒数清。',
      ruleLabel: '至少打出三张牌，点数合计为 5 的倍数，底分 +25。',
      target: 2850, reward: 6, art: 'quill', scene: 'ink', hands: 5, blindType: 'big', chapter: 6,
      points: ({ cards }) => cards.length >= 3 && rankTotal(cards) % 5 === 0 ? 25 : 0,
    }],
    [{
      id: 'rail-counterweight', name: '赤铜配重桥', description: '桥面会在两块异色的同重铜片落下时保持水平。',
      ruleLabel: '打出至少一对点数相同、红黑各一张的牌，底分 +33。至少四张且点数全不相同，底分 −18。',
      target: 3400, reward: 8, art: 'keeper', scene: 'willow', hands: 6, blindType: 'boss', chapter: 6,
      points: ({ cards }) => coloredPair(cards) ? 33 : cards.length >= 4 && rankKinds(cards) === cards.length ? -18 : 0,
    }],
    [{
      id: 'rail-sorttower', name: '灯邮拣信塔', description: '邮差兔把梅花窗和红桃窗的帘布同时掀起。',
      ruleLabel: '第一手同时打出红桃和梅花，底分 +25。',
      target: 2950, reward: 4, art: 'lantern', scene: 'paper', hands: 6, blindType: 'small', chapter: 7,
      points: ({ cards, firstHand }) => firstHand && cards.some(card => card.suit === 'hearts') && cards.some(card => card.suit === 'clubs') ? 25 : 0,
    }],
    [{
      id: 'rail-windowflash', name: '掠影车窗', description: '亮一点的灯光能照得更远，车窗外正好掠过四块路牌。',
      ruleLabel: '换一种牌型并打出四张或五张牌，底分 +32。',
      target: 3660, reward: 6, art: 'jack', scene: 'tent', hands: 6, blindType: 'big', chapter: 7,
      points: ({ cards, changed }) => changed && cards.length >= 4 ? 32 : 0,
    }],
    [{
      id: 'rail-coppercog', name: '铜齿校时台', description: '校时兔耐着性子把两颗相距太远的铜齿掰回原处。',
      ruleLabel: '打出四张或五张牌。最高与最低点数相差至多 6 时底分 +34，相差至少 9 时底分 −20。',
      target: 4475, reward: 8, art: 'keeper', scene: 'gate', hands: 6, blindType: 'boss', chapter: 7,
      points: ({ cards }) => {
        if (cards.length < 4) return 0;
        const spread = rankSpread(cards);
        return spread <= 6 ? 34 : spread >= 9 ? -20 : 0;
      },
    }],
    [{
      id: 'rail-eavesrepair', name: '铜檐检修所', description: '有磨痕的老牌先送进工房，旁边已经摆好深色和浅色的灯罩。',
      ruleLabel: '红黑各至少两张，且至少一张带灯印、牌纹或工艺，底分 +29。',
      target: 3920, reward: 4, art: 'queen', scene: 'attic', hands: 6, blindType: 'small', chapter: 8,
      points: ({ cards }) => {
        const red = countRed(cards);
        return red >= 2 && cards.length - red >= 2 && cards.some(enhanced) ? 29 : 0;
      },
    }],
    [{
      id: 'rail-frostbridge', name: '霜尾绝缘桥', description: '桥头两种信号轮换闪烁，连过桥的脚步也换了节奏。',
      ruleLabel: '换一种牌型，且打出四张或五张牌，底分 +31。',
      target: 4675, reward: 6, art: 'moon', scene: 'willow', hands: 6, blindType: 'big', chapter: 8,
      points: ({ cards, changed }) => changed && cards.length >= 4 ? 31 : 0,
    }],
    [{
      id: 'rail-mossterminal', name: '松苔终点站', description: '穿过松苔铺满的月台，归程列车的车头灯已经亮了。',
      ruleLabel: '打出至少四张牌时，换牌型底分 +38；其余情况，含红黑两色底分 +17，全为同色底分 −18。',
      target: 6100, reward: 8, art: 'keeper', scene: 'gate', hands: 6, blindType: 'boss', chapter: 8,
      points: ({ cards, colors, changed }) => cards.length < 4 ? 0 : changed ? 38 : colors.size === 2 ? 17 : -18,
    }],
  ];

  const ENDLESS_BLINDS = [
    [
      {
        id: 'endless-refracted', name: '返照雾窗', description: '列车停在雾后，同一扇窗映出几块高低不同的路牌。',
        ruleLabel: '本手有至少两种不同的 2 至 7 点数，底分 +24。',
        target: 1.06, reward: 4, art: 'garden', scene: 'fog', hands: 6, blindType: 'small',
        points: ({ cards }) => rankKinds(cards.filter(low)) >= 2 ? 24 : 0,
      },
      {
        id: 'endless-starshear', name: '剪星渡口', description: '渡口兔剪开最后一对纸星，把它们别在同一艘船上。',
        ruleLabel: '打满五张牌，其中恰有四种不同点数，底分 +28。',
        target: 1.20, reward: 6, art: 'moon', scene: 'willow', hands: 6, blindType: 'big',
        points: ({ cards }) => cards.length === 5 && rankKinds(cards) === 4 ? 28 : 0,
      },
      {
        id: 'endless-brassweigh', name: '暮重铜衡', description: '终点站的铜秤有四个托盘，单把一个托盘压得太重会卡住闸门。',
        ruleLabel: '打出至少四张牌时，最多的花色恰有两张则底分 +36，最多的花色至少四张则底分 −22。',
        target: 1.38, reward: 8, art: 'king', scene: 'ink', hands: 6, blindType: 'boss',
        points: ({ cards, suitCounts }) => {
          if (cards.length < 4) return 0;
          const heaviest = Math.max(...suitCounts);
          return heaviest === 2 ? 36 : heaviest >= 4 ? -22 : 0;
        },
      },
    ],
    [
      {
        id: 'endless-signalwarm', name: '回温信号间', description: '重启信号前，值班兔总会先验看新换入的金属接片。',
        ruleLabel: '换一种牌型，且至少打出一张带工艺的牌，底分 +27。',
        target: 1.05, reward: 4, art: 'lantern', scene: 'attic', hands: 6, blindType: 'small',
        points: ({ cards, changed }) => changed && cards.some(card => card.finish) ? 27 : 0,
      },
      {
        id: 'endless-windless', name: '无风站阁', description: '扬不起风的早班站阁里，四幅小旗正垂在同一根索上。',
        ruleLabel: '第一手打满五张且四种花色都在其中，底分 +32。',
        target: 1.19, reward: 6, art: 'queen', scene: 'paper', hands: 6, blindType: 'big',
        points: ({ cards, suitCounts, firstHand }) => firstHand && cards.length === 5 && suitCounts.every(Boolean) ? 32 : 0,
      },
      {
        id: 'endless-latechime', name: '延钟塔', description: '终点站的报时兔还没离开，五个刻在塔门上的数字一个个亮了。',
        ruleLabel: '听见钟响时依次尝试打出 5、4、3、5、4 张牌，符合张数可获得钟声底分。',
        target: 1.36, reward: 8, art: 'keeper', scene: 'gate', hands: 5, blindType: 'boss', clock: true,
      },
    ],
    [
      {
        id: 'endless-floorlight', name: '底光栈桥', description: '木板缝里有一束光，走轻些才看得清下面两色的水纹。',
        ruleLabel: '恰好三张牌，红黑两色都有且点数合计不超过 22，底分 +27。',
        target: 1.07, reward: 4, art: 'garden', scene: 'flowers', hands: 6, blindType: 'small',
        points: ({ cards, colors }) => cards.length === 3 && colors.size === 2 && rankTotal(cards) <= 22 ? 27 : 0,
      },
      {
        id: 'endless-darkfeather', name: '夜羽换轨室', description: '信号兔换上深色旗帜，在里面夹进一片红羽毛。',
        ruleLabel: '打满五张牌，红色只有一张或两张，底分 +30。',
        target: 1.22, reward: 6, art: 'quill', scene: 'tent', hands: 6, blindType: 'big',
        points: ({ cards }) => {
          const red = countRed(cards);
          return cards.length === 5 && red >= 1 && red <= 2 ? 30 : 0;
        },
      },
      {
        id: 'endless-doublechord', name: '双弦车闸', description: '终点站的旧闸得听到新音，或是验到修过的票，才肯松开门扣。',
        ruleLabel: '换牌型并打出带灯印、牌纹或工艺的牌时底分 +38。没有这类牌时底分 −24。',
        target: 1.41, reward: 8, art: 'jack', scene: 'gate', hands: 6, blindType: 'boss',
        points: ({ cards, changed }) => cards.some(enhanced) ? changed ? 38 : 0 : -24,
      },
    ],
  ];

  function indexed(entries) {
    return Object.freeze(Object.fromEntries(entries.map(entry => [entry.id, Object.freeze(entry)])));
  }

  const TERMINAL_TACTICS = indexed([
    {
      id: 'rail-coppercog',
      ruleLabel: '打出至少三张牌时，首张点数低于末张且首尾红黑不同，底分 +38；首尾同色时，底分 −18。',
      points: ({ cards }) => {
        if (cards.length < 3) return 0;
        const first = cards[0];
        const last = cards.at(-1);
        if (redSuit(first) === redSuit(last)) return -18;
        return first.rank < last.rank ? 38 : 0;
      },
    },
    {
      id: 'rail-mossterminal',
      ruleLabel: '首手恰好打出三张且红黑都有，底分 +38。此后，换牌型且打出四张或五张时，底分 +38；重复上一手牌型时，底分 −22。',
      points: ({ cards, colors, firstHand, changed }) => {
        if (firstHand) return cards.length === 3 && colors.size === 2 ? 38 : 0;
        if (!changed) return -22;
        return cards.length >= 4 ? 38 : 0;
      },
    },
  ]);

  const terminalRuleTypes = {
    load: {
      applies: ({ scoringCards }) => scoringCards.length === 3 || scoringCards.length === 4,
      label: amount => `三张或四张牌计分，底分 +${amount}。`,
    },
    transfer: {
      applies: ({ scoringCards }) => scoringCards.length >= 2 && scoringCards.length <= 4,
      label: amount => `两至四张牌计分，底分 +${amount}。`,
    },
    switch: {
      applies: ({ changed }) => changed,
      label: amount => `与上一手牌型不同，底分 +${amount}。`,
    },
    enchantment: {
      applies: ({ scoringCards }) => scoringCards.some(enhanced),
      label: amount => `有附魔牌计分，底分 +${amount}。`,
    },
  };

  const TERMINAL_RULES_V2 = indexed([
    ['rail-rainboss', 'load', 22], ['rail-inkboss', 'switch', 24], ['rail-clockboss', 'transfer', 28],
    ['rail-canalswitch', 'enchantment', 30], ['rail-reverseweigh', 'switch', 34], ['rail-counterweight', 'load', 52],
    ['rail-coppercog', 'enchantment', 38], ['rail-mossterminal', 'switch', 38],
    ['endless-brassweigh', 'load', 38], ['endless-latechime', 'switch', 38], ['endless-doublechord', 'enchantment', 38],
  ].map(([id, kind, amount]) => {
    const { applies, label } = terminalRuleTypes[kind];
    return {
      id, kind, ruleLabel: label(amount),
      points: context => applies(context) ? amount : 0,
      sourceCode: `${JSON.stringify({ kind, amount }, null, 2)}\n\n${applies.toString()}`,
    };
  }));

  const TERMINAL_CONSTRAINTS = Object.fromEntries([
    [['rail-inkboss', 'endless-latechime'], 'no-repeat', '不能连续打出相同牌型，高牌除外。'],
    [['rail-clockboss', 'endless-brassweigh'], 'minimum-three', '每手至少出三张牌。手牌不足三张时，全部打出。'],
    [['rail-mossterminal', 'endless-doublechord'], 'first-play', '第一手出牌前不能换牌。'],
  ].flatMap(([ids, kind, ruleLabel]) => ids.map(id => [id, { id, kind, ruleLabel }])));

  const DECKS = indexed([
    {
      id: 'standard', name: '雨灯牌组', description: '带四枚金币和站台灯员出发，首站有两次换牌机会。',
      art: 'lantern', coins: 4, companions: ['lamplighter'],
    },
    {
      id: 'dew', name: '采露牌组', description: '三枚金币和站台灯员。首站可换三次牌，四张牌自带火花纹。',
      art: 'garden', coins: 3, startSwaps: 3, companions: ['lamplighter'],
      markCards: { 'spades-4': 'saffron', 'hearts-7': 'saffron', 'clubs-8': 'saffron', 'diamonds-11': 'saffron' },
    },
    {
      id: 'patrol', name: '巡线牌组', description: '带两枚金币和巡轨员出发，四张牌自带火花纹，首站可换一次牌。',
      art: 'keeper', coins: 2, startSwaps: 1, companions: ['ranger'],
      markCards: { 'spades-6': 'saffron', 'hearts-9': 'saffron', 'clubs-11': 'saffron', 'diamonds-13': 'saffron' },
    },
    {
      id: 'goldleaf', name: '拾金牌组', description: '八枚金币和六张带车票纹的牌。起初独行，可以在夜市招募伙伴。',
      art: 'king', coins: 8, companions: [],
      markCards: {
        'spades-5': 'fare', 'hearts-5': 'fare', 'clubs-5': 'fare', 'diamonds-5': 'fare',
        'hearts-12': 'fare', 'spades-12': 'fare',
      },
    },
    {
      id: 'moonpost', name: '月邮牌组', description: '带三枚金币和行车记事员出发，三张牌自带青芽纹。',
      art: 'moon', coins: 3, companions: ['scribe'],
      markCards: { 'spades-8': 'mint', 'clubs-12': 'mint', 'diamonds-14': 'mint' },
    },
    {
      id: 'switchyard', name: '岔道牌组', description: '带三枚金币和行车记事员出发。两张牌带火漆面，两张牌带铜亮面。',
      art: 'final-workshop-switchtrack', coins: 3, companions: ['scribe'],
      finishCards: { 'spades-9': 'relay-coat', 'diamonds-4': 'relay-coat', 'clubs-8': 'brake-shoe', 'hearts-3': 'brake-shoe' },
    },
  ]);

  const CHALLENGES = indexed([
    {
      id: 'pocket', name: '轮候小票', description: '使用采露牌组。每站最多一次换牌机会，到站不发利息。',
      art: 'quill', deckId: 'dew', swapLimit: 1, noInterest: true,
    },
    {
      id: 'solo', name: '孤客夜班', description: '使用拾金牌组。全程独行，每站目标提高 8%。夜市优先出售常用牌型的星历，每种牌型最多升级 6 次。',
      art: 'king', deckId: 'goldleaf', banCompanions: true, targetScale: 1.08, planetLimit: 6, focusPlanets: true,
    },
    {
      id: 'early', name: '赶末班车', description: '使用巡线牌组。每站少一次出牌机会。',
      art: 'keeper', deckId: 'patrol', handDelta: -1,
    },
    {
      id: 'frost', name: '过霜岗', description: '使用月邮牌组。每站的目标提高 10%。',
      art: 'moon', deckId: 'moonpost', targetScale: 1.1,
    },
    {
      id: 'expert', name: '夜线考核', description: '使用雨灯牌组。每站目标提高 18%。',
      art: 'keeper', deckId: 'standard', targetScale: 1.18,
    },
    {
      id: 'split-shift', name: '分流试车', description: '使用岔道牌组。每站最多换牌两次，目标提高 12%。',
      art: 'jack', deckId: 'switchyard', swapLimit: 2, targetScale: 1.12,
    },
  ]);

  const MARKS = indexed([
    {
      id: 'saffron', name: '火花纹', description: '本牌每次计分，底分 +16。',
      art: 'garden', symbol: '✳', badge: '+16', lane: 'base', amount: () => 16,
    },
    {
      id: 'mint', name: '青芽纹', description: '本牌每次计分，倍率 +2。',
      art: 'garden', symbol: '✣', badge: '+2', lane: 'factor', amount: () => 2,
    },
    {
      id: 'fare', name: '车票纹', description: '本牌每次计分，金币 +1。',
      art: 'king', symbol: '◈', badge: '+1', lane: 'coins', amount: () => 1,
    },
  ]);

  const FINISHES = indexed([
    {
      id: 'relay-coat', name: '火漆面', description: '本牌计分时，复打一次。',
      art: 'quill', symbol: '↻', badge: '↻', lane: 'repeat', amount: () => 1,
    },
    {
      id: 'brake-shoe', name: '铜亮面', description: '本手有铜亮面计分，倍率 ×2。每手一次。',
      art: 'keeper', symbol: '▥', badge: '×2', lane: 'times', amount: () => 2,
    },
  ]);

  function fortune(id, name, description, art, price, type, value, target = 'none') {
    return { id, name, description, art, price, effect: Object.freeze({ type, value }), target };
  }

  function enchantmentTicket(id, name, art, price, type, value) {
    const effect = (type === 'mark' ? MARKS : FINISHES)[value];
    return fortune(id, name, `给一张未附魔牌加上${effect.name}。${effect.description}`, art, price, type, value, 'card');
  }

  function suitTicket(suit, label, symbol) {
    return fortune(`fortune-suit-${suit}`, `${label}转线票`, `把一张牌改成${label} ${symbol}。`,
      'final-workshop-switchtrack', 5, 'suit-set', suit, 'card');
  }

  const FORTUNES = indexed([
    { ...fortune('fortune-switchtrack', '扳轨钥', '切换一张牌的花色。♠ → ♥ → ♣ → ♦ → ♠。', 'keeper', 4, 'suit-next', null, 'card'), legacy: true },
    suitTicket('spades', '黑桃', '♠'),
    suitTicket('hearts', '红桃', '♥'),
    suitTicket('clubs', '梅花', '♣'),
    suitTicket('diamonds', '方块', '♦'),
    fortune('fortune-upgrade', '上行刻度', '让一张牌的点数升一级，最高到 A。', 'lantern', 4, 'rank-up', null, 'card'),
    fortune('fortune-downgrade', '回程刻针', '让一张牌的点数降一级，最低到 2。', 'jack', 4, 'rank-down', null, 'card'),
    fortune('fortune-carbon-copy', '复写票根', '选两张点数不同的牌。样板牌的点数复制到目标牌。', 'quill', 6, 'copy-rank', null, 'card'),
    fortune('fortune-scrap', '废票钳', '永久移除一张牌。牌组至少保留 16 张。', 'garden', 5, 'remove', null, 'card'),
    enchantmentTicket('fortune-saffron', '火花刻票', 'garden', 5, 'mark', 'saffron'),
    enchantmentTicket('fortune-mint', '纸芽签', 'garden', 5, 'mark', 'mint'),
    enchantmentTicket('fortune-fare', '归途签', 'king', 5, 'mark', 'fare'),
    fortune('fortune-change', '纸封零钱袋', '立即领回六枚金币。', 'quill', 3, 'coins', 6),
    fortune('fortune-ember', '窑火铜片', '为选中的一张牌加上灯印。本牌每次计分时，底分 +11。', 'lantern', 4, 'seal', true, 'card'),
    fortune('fortune-seat', '下站换牌票', '下一站多一次换牌机会，受本局换牌上限限制。', 'keeper', 3, 'swap', 1),
    fortune('fortune-note', '本站换牌票', '立即获得一次本站换牌机会，遵守本局换牌上限。', 'moon', 6, 'redraw', 1),
    enchantmentTicket('fortune-relay-coat', '复打漆盒', 'final-workshop-brush', 7, 'finish', 'relay-coat'),
    enchantmentTicket('fortune-brake-shoe', '镜铜磨片', 'final-workshop-glaze', 8, 'finish', 'brake-shoe'),
    { ...fortune('fortune-switch-seal', '移刻工单', '把样板牌的附魔移到一张未附魔的目标牌。', 'final-workshop-switchtrack', 8, 'move-enchantment', null, 'card'), rare: true },
    { ...fortune('fortune-twin-seal', '双灯工单', '选两张同点数的未附魔牌，分别盖上灯印。', 'final-workshop-ember', 9, 'twin-seal', null, 'card'), rare: true },
    { ...fortune('fortune-fuse-rank', '合轨工单', '选两张点数不同的牌。未附魔的目标牌复制样板牌点数，并获得灯印。', 'final-workshop-carbon-copy', 10, 'fuse-rank', null, 'card'), rare: true },
  ]);

  function planet(id, name, art, price, handId, handName, base, factor) {
    return {
      ...fortune(id, name, `本局${handName}提升 1 级，底分 +${base}，倍率 +${factor}。`, art, price, 'planet', handId),
      base, factor,
    };
  }

  const PLANETS = indexed([
    planet('planet-crown', '五曜冠', 'king', 5, 'straightFlush', '同花顺', 34, 3),
    planet('planet-orbit', '方轨星', 'keeper', 5, 'four', '四条', 27, 2),
    planet('planet-nest', '双巢星', 'moon', 5, 'fullHouse', '葫芦', 23, 2),
    planet('planet-mist', '雾环星云', 'queen', 4, 'flush', '同花', 26, 1),
    planet('planet-comet', '踏阶彗星', 'quill', 5, 'straight', '顺子', 24, 2),
    planet('planet-beacon', '三灯星列', 'lantern', 4, 'three', '三条', 13, 2),
    planet('planet-mirror', '对镜星', 'garden', 4, 'twoPair', '两对', 21, 1),
    planet('planet-twins', '伴轨双星', 'moon', 3, 'pair', '对子', 12, 1),
    planet('planet-ember', '余烬孤星', 'lantern', 3, 'high', '高牌', 10, 1),
    planet('planet-five', '五岔星', 'final-planet-orbit', 5, 'five', '五条', 35, 3),
    planet('planet-flush-house', '同轨星巢', 'final-planet-nest', 5, 'flushHouse', '同花葫芦', 40, 4),
    planet('planet-flush-five', '极昼星冠', 'final-planet-crown', 5, 'flushFive', '同花五条', 48, 4),
  ]);

  const PACKS = indexed([
    {
      id: 'pack-cards', name: '夜行牌包', description: '三张扑克牌选一张加入牌组，或加付 2 金币替换一张未附魔牌。',
      art: 'final-pack-crossing', price: 5, pool: 'playing',
    },
    {
      id: 'pack-fog', name: '雾签匣', description: '三张机务票选一张，当场使用。',
      art: 'quill', price: 5, pool: 'fortune',
    },
    {
      id: 'pack-orbit', name: '星轨匣', description: '三张星历选一张，立即升级牌型。优先出现近期常打的牌型。',
      art: 'final-pack-orbit', price: 6, pool: 'planet',
    },
    {
      id: 'pack-crossing', name: '交会匣', description: '三张机务票或星历选一张，当场使用。',
      art: 'queen', price: 6, pool: 'mixed',
    },
    {
      id: 'pack-crew', name: '乘务招募包', description: '翻出三位同行伙伴，选一位加入阵容。',
      art: 'keeper', price: 7, pool: 'companion',
    },
  ]);

  const PASSES = indexed([
    {
      id: 'pass-signal', name: '换班铜牌', description: '从下一站起，每站多一次基础换牌机会，遵守挑战上限。',
      art: 'keeper', price: 10, effect: 'swap',
    },
    {
      id: 'pass-vault', name: '铜柜存单', description: '本局每站结算时的利息上限提高两枚金币。无利息挑战中无法购买。',
      art: 'king', price: 8, effect: 'interest',
    },
    {
      id: 'pass-scale', name: '改签通行证', description: '本局之后每次刷新商店少付一枚金币，最低仍需一枚。',
      art: 'lantern', price: 8, effect: 'reroll',
    },
    {
      id: 'pass-coach', name: '宽座通票', description: '从下一站起，手牌上限 +1。',
      art: 'final-pass-signal', price: 12, effect: 'hand-size',
    },
    {
      id: 'pass-satchel', name: '寄存凭证', description: '本局卡袋容量 +1，可多存一张机务票或星历牌。',
      art: 'final-pass-vault', price: 9, effect: 'pouch-size',
    },
    {
      id: 'pass-stall', name: '加架牌照', description: '下次刷新及往后的夜市，多一个伙伴货位。',
      art: 'final-pass-scale', price: 10, effect: 'market-size',
    },
  ]);

  const expansion = Object.freeze({
    BLINDS: Object.freeze(BLINDS.map(group => Object.freeze(group.map(Object.freeze)))),
    ENDLESS_BLINDS: Object.freeze(ENDLESS_BLINDS.map(group => Object.freeze(group.map(Object.freeze)))),
    TERMINAL_TACTICS, TERMINAL_RULES_V2, TERMINAL_CONSTRAINTS, DECKS, CHALLENGES,
    MARKS, FINISHES, FORTUNES, PLANETS, PACKS, PASSES,
  });
  root.BurrowExpansion = expansion;
  if (typeof module !== 'undefined' && module.exports) module.exports = expansion;
})(globalThis);
