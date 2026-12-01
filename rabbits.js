(function (root) {
  'use strict';

  const families = [
    ['tickets', '双联票房', 'Twin Ticket Office', '双券切符売場', '쌍표 매표소', 'quill'],
    ['track', '接轨班', 'Track Crew', '線路班', '선로 조립반', 'keeper'],
    ['yard', '编组段', 'Marshalling Yard', '車両編成区', '차량 편성소', 'king'],
    ['service', '站务值班', 'Station Duty', '駅務班', '역무 당직반', 'lantern'],
    ['timetable', '行车调度', 'Train Dispatch', '運行指令', '열차 운행 관제', 'moon'],
    ['workshop', '道岔检修', 'Switch Workshop', '分岐器整備班', '분기기 정비반', 'jack'],
    ['treasury', '夜车账房', 'Night Train Accounts', '夜行列車の会計室', '야간 열차 회계실', 'garden'],
  ];

  function rankCounts(cards) {
    const counts = new Map();
    for (const { rank } of cards) counts.set(rank, (counts.get(rank) || 0) + 1);
    return counts;
  }

  function withLowAce(ranks) {
    const values = new Set(ranks.keys());
    if (values.has(14)) values.add(1);
    return values;
  }

  function analyze(cards) {
    const counts = rankCounts(cards);
    const ranks = withLowAce(counts);
    let longest = 0;
    let run = 0;
    for (let rank = 1; rank <= 14; rank++) {
      run = ranks.has(rank) ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    const pairs = [...counts].filter(([, size]) => size === 2).map(([rank]) => rank);
    const stacks = [...counts.values()];
    return { pairs, longest, three: stacks.includes(3), four: stacks.includes(4) };
  }

  const paired = (_, f) => f.pairs.length > 0;
  const grouped = (_, f) => f.three || f.four;
  const formed = c => c.hand.id !== 'high';
  const straight = c => c.hand.id === 'straight' || c.hand.id === 'straightFlush';
  const repeated = c => c.lastHand === c.hand.id;
  const upgraded = c => c.planetLevel > 0;
  const conditions = {
    any: [() => true, '每次出牌', 'On every play', '出すたび', '카드를 낼 때마다'],
    pair: [paired, '本手含对子', 'When the hand contains a pair', '手にペアがあると', '이번 패에 원페어가 있으면'],
    twoPair: [(_, f) => f.pairs.length === 2, '凑成两对', 'When you play two pairs', 'ツーペアを出すと', '투페어를 내면'],
    pairLow: [(_, f) => f.pairs.some(rank => rank <= 8), '本手含两张同点数的 2 至 8', 'When the hand contains a pair ranked 2–8', '2～8のペアがあると', '숫자 2~8의 원페어가 있으면'],
    pairHigh: [(_, f) => f.pairs.some(rank => rank >= 9), '本手含两张同点数的 9 至 A', 'When the hand contains a pair ranked 9 through A', '9～Aのペアがあると', '숫자 9~A의 원페어가 있으면'],
    pairShort: [(c, f) => c.cards.length === 2 && paired(c, f), '只打出一对', 'When you play just one pair', 'ペア2枚だけを出すと', '원페어 두 장만 내면'],
    pairFirst: [(c, f) => c.firstHand && paired(c, f), '本站首手含对子', 'When the first hand at this stop contains a pair', 'この駅の初手にペアがあると', '이번 역 첫 패에 원페어가 있으면'],
    pairRepeat: [(c, f) => repeated(c) && paired(c, f), '重打上一手牌型且含对子', 'When you repeat the last hand type with a pair', 'ペアを含み、直前と同じ役を出すと', '원페어를 포함해 직전 족보를 반복하면'],
    pairUpgraded: [(c, f) => upgraded(c) && paired(c, f), '本手牌型已升级且含对子', 'When an upgraded hand contains a pair', 'レベルを上げた役にペアがあると', '레벨을 올린 족보에 원페어가 있으면'],
    fullHouse: [c => c.hand.id === 'fullHouse', '打出葫芦', 'When you play a full house', 'フルハウスを出すと', '풀하우스를 내면'],
    three: [(_, f) => f.three, '本手含三张同点数牌', 'When the hand includes a group of exactly three matching ranks', '同じランクがちょうど3枚の組があると', '같은 숫자가 정확히 세 장인 묶음이 있으면'],
    four: [(_, f) => f.four, '打出四条', 'When you play four of a kind', 'フォーカードを出すと', '포카드를 내면'],
    sameGroup: [grouped, '本手有至少三张同点数牌', 'When the hand contains at least three matching ranks', '同じランクが3枚以上あると', '같은 숫자가 세 장 이상이면'],
    groupFirst: [(c, f) => c.firstHand && grouped(c, f), '本站首手有至少三张同点数牌', 'When the first hand at this stop has at least three matching ranks', 'この駅の初手で同ランクが3枚以上あると', '이번 역 첫 패에 같은 숫자가 세 장 이상이면'],
    groupRepeat: [(c, f) => repeated(c) && grouped(c, f), '重打上一手牌型且有至少三张同点数牌', 'When you repeat the last hand type with at least three matching ranks', '同ランクを3枚以上含み、直前と同じ役を出すと', '같은 숫자 세 장 이상을 포함해 직전 족보를 반복하면'],
    groupUpgraded: [(c, f) => upgraded(c) && grouped(c, f), '本手牌型已升级且有至少三张同点数牌', 'When an upgraded hand has at least three matching ranks', 'レベルを上げた役に同ランクが3枚以上あると', '레벨을 올린 족보에 같은 숫자가 세 장 이상이면'],
    run3: [(_, f) => f.longest >= 3, '本手含三连号', 'When the hand contains three consecutive ranks', '連番が3枚以上あると', '연속 숫자가 세 장 이상이면'],
    run4: [(_, f) => f.longest >= 4, '本手含四连号', 'When the hand contains four consecutive ranks', '連番が4枚以上あると', '연속 숫자가 네 장 이상이면'],
    straight: [straight, '打出顺子或同花顺', 'When you play a straight or straight flush', 'ストレートかストレートフラッシュを出すと', '스트레이트나 스트레이트 플러시를 내면'],
    runFirst: [(c, f) => c.firstHand && f.longest >= 3, '本站首手含三连号', 'When the first hand at this stop contains three consecutive ranks', 'この駅の初手に3枚以上の連番があると', '이번 역 첫 패에 연속 숫자가 세 장 이상이면'],
    runUpgraded: [(c, f) => upgraded(c) && f.longest >= 3, '本手牌型已升级且含三连号', 'When an upgraded hand contains three consecutive ranks', 'レベルを上げた役に3枚以上の連番があると', '레벨을 올린 족보에 연속 숫자가 세 장 이상이면'],
    straightRepeat: [c => straight(c) && repeated(c), '连续两手打出同一种顺子牌型', 'When you repeat the same straight hand type', '同じストレート系の役を連続で出すと', '같은 스트레이트 계열 족보를 연달아 내면'],
    pairAndRun: [(c, f) => paired(c, f) && f.longest >= 3, '本手同时含对子和三连号', 'When the hand contains a pair and three consecutive ranks', 'ペアと3枚以上の連番が両方あると', '원페어와 세 장 이상의 연속 숫자가 함께 있으면'],
    level: [upgraded, '打出已升级的牌型', 'When you play an upgraded hand type', 'レベルを上げた役を出すと', '레벨을 올린 족보를 내면'],
    levelFirst: [c => c.firstHand && upgraded(c), '本站首手打出已升级的牌型', 'When the first hand at this stop has an upgraded type', 'この駅の初手にレベルを上げた役を出すと', '이번 역 첫 패에 레벨을 올린 족보를 내면'],
    repeat: [repeated, '重打上一手牌型', 'When you repeat the last hand type', '直前と同じ役を出すと', '직전과 같은 족보를 내면'],
    changed: [c => c.changed, '打出与上一手不同的牌型', 'When you change the hand type from the last play', '直前と違う役を出すと', '직전과 다른 족보를 내면'],
    first: [c => c.firstHand, '本站第一次出牌', 'On the first hand at this stop', 'この駅の初手で', '이번 역의 첫 패에서'],
    last: [c => c.handsLeft === 1, '本站最后一次出牌', 'On the last available hand at this stop', 'この駅で出せる最後の手で', '이번 역에서 낼 수 있는 마지막 패에서'],
    formed: [formed, '打出对子或更高牌型', 'When you play a pair or higher', 'ワンペア以上を出すと', '원페어 이상을 내면'],
    formedFirst: [c => c.firstHand && formed(c), '本站首手打出对子或更高牌型', 'When the first hand at this stop is a pair or higher', 'この駅の初手でワンペア以上を出すと', '이번 역 첫 패에 원페어 이상을 내면'],
    formedLast: [c => c.handsLeft === 1 && formed(c), '本站最后一次打出对子或更高牌型', 'When the last available hand at this stop is a pair or higher', 'この駅で出せる最後の手がワンペア以上なら', '이번 역에서 낼 수 있는 마지막 패가 원페어 이상이면'],
    threeCards: [c => c.cards.length === 3, '恰好打出三张牌', 'When you play exactly three cards', 'ちょうど3枚出すと', '정확히 세 장을 내면'],
    fourCards: [c => c.cards.length === 4, '恰好打出四张牌', 'When you play exactly four cards', 'ちょうど4枚出すと', '정확히 네 장을 내면'],
    fiveCards: [c => c.cards.length === 5, '打满五张牌', 'When you play five cards', '5枚出すと', '다섯 장을 내면'],
    high: [c => c.hand.id === 'high', '打出高牌', 'When you play high card', 'ハイカードを出すと', '하이 카드를 내면'],
    highFirst: [c => c.firstHand && c.hand.id === 'high', '本站首手打出高牌', 'When you open this stop with high card', 'この駅の初手でハイカードを出すと', '이번 역 첫 패에 하이 카드를 내면'],
  };

  function matches(trigger, context) {
    return conditions[trigger][0](context, analyze(context.cards));
  }

  function findRun(ranks, size, keptOffsets) {
    const ordered = withLowAce(ranks);
    const wanted = new Set();
    for (let start = 1; start <= 15 - size; start++) {
      for (const missing of keptOffsets) {
        const rank = start + missing;
        if (ordered.has(rank)) continue;
        if (Array.from({ length: size }, (_, index) => index).every(index => index === missing || ordered.has(start + index))) {
          wanted.add(rank === 1 ? 14 : rank);
        }
      }
    }
    return [...wanted];
  }

  const seekRules = {
    pair: [c => [...c].filter(([, n]) => n === 1).map(([r]) => r), '把保留的单张配成对子', 'pair an unpaired rank', '残した1枚をペアに', '남긴 한 장을 원페어로'],
    pairLow: [c => [...c].filter(([r, n]) => n === 1 && r <= 8).map(([r]) => r), '把保留的 2 至 8 单张配成对子', 'pair a lone card ranked 2–8', '残した2～8の1枚をペアに', '남긴 2~8 카드 한 장을 원페어로'],
    pairHigh: [c => [...c].filter(([r, n]) => n === 1 && r >= 9).map(([r]) => r), '把保留的 9 至 A 单张配成对子', 'pair a lone card ranked 9 through A', '残した9～Aの1枚をペアに', '남긴 9~A 카드 한 장을 원페어로'],
    twoPair: [c => [...c.values()].filter(n => n === 2).length === 1 ? seekRules.pair[0](c) : [], '从已留的一对补到两对', 'make a second pair when one is held', '残した1組のペアをツーペアに', '남긴 한 쌍을 투페어로'],
    three: [c => [...c].filter(([, n]) => n === 2).map(([r]) => r), '把保留的对子补成三条', 'complete three of a kind from a held pair', '残したペアをスリーカードに', '남긴 원페어를 트리플로'],
    four: [c => [...c].filter(([, n]) => n === 3).map(([r]) => r), '把保留的三张同号牌补成四条', 'complete four of a kind from three held matches', '残した同ランク3枚をフォーカードに', '남긴 같은 숫자 세 장을 포카드로'],
    run: [c => findRun(c, 3, [0, 2]), '把保留的相邻两张补成三连号', 'extend two adjacent ranks into a three-card run', '残した隣り合う2枚を3連番に', '남긴 인접 숫자 두 장을 세 장 연속으로'],
    gap: [c => findRun(c, 3, [1]), '填上保留的两张牌中间缺的一个点数', 'fill a one-rank gap between held cards', '残した2枚の間の欠けたランクを補う', '남긴 두 장 사이의 빠진 숫자를 채움'],
    runConnect: [c => findRun(c, 3, [0, 1, 2]), '找一张能和保留的两张牌组成三连号的牌', 'find a card that forms a three-rank run with two held cards', '残した2枚と3連番になる1枚を探す', '남긴 두 장과 세 장 연속을 이루는 카드를 찾음'],
    runExtend: [c => findRun(c, 4, [0, 3]), '把保留的三连号补成四连号', 'extend a held three-card run to four', '残した3連番を4連番に', '남긴 세 장 연속을 네 장 연속으로'],
    fullHouse: [c => {
      const values = [...c.values()];
      if (values.includes(3) && values.includes(2)) return [];
      if (values.includes(3)) return seekRules.pair[0](c);
      return values.filter(n => n === 2).length >= 2 ? seekRules.three[0](c) : [];
    }, '给保留的两对，或三条加单张，补成葫芦', 'complete a full house from two pairs or a triple and a spare card', '残したツーペアか、3枚組と端札をフルハウスに', '남긴 투페어나 세 장과 낱장을 풀하우스로'],
  };

  const formats = {
    base: n => [`底分 +${n}`, `+${n} base points`, `基礎点 +${n}`, `기본 점수 +${n}`],
    factor: n => [`倍率 +${n}`, `+${n} multiplier`, `倍率 +${n}`, `배수 +${n}`],
    times: n => [`倍率 ×${n}`, `×${n} multiplier`, `倍率 ×${n}`, `배수 ×${n}`],
    final: n => [`结算分 +${n}`, `+${n} final points`, `最終得点 +${n}`, `최종 점수 +${n}`],
    coins: n => [`金币 +${n}`, `+${n} gold`, `金貨 +${n}`, `금화 +${n}`],
  };

  const trainingUnits = {
    base: ['底分', 'base points', '基礎点', '기본 점수'],
    factor: ['倍率增量', 'added multiplier', '倍率加算', '배수 가산'],
    final: ['结算分', 'final points', '最終得点', '최종 점수'],
  };

  function descriptions(trigger, lane, value, train, seek, signature) {
    if (lane === 'redraw') {
      const [, zh, en, ja, ko] = seekRules[seek];
      return [`换牌时，从牌堆顶三张里优先${zh}。全队每站最多成功找牌一次。`,
        `On redraw, look at the top three cards to ${en}. The crew shares one successful search per stop.`,
        `引き直すとき山札の上3枚から優先して${ja}。成功できるのは仲間全員で各駅1回。`,
        `교체할 때 덱 위 세 장에서 우선해 ${ko}. 찾기 성공은 동료 전체가 역마다 한 번까지.`];
    }
    const words = conditions[trigger].slice(1);
    const gain = formats[lane](value);
    const text = [`${words[0]}，${gain[0]}。`, `${words[1]}, ${gain[1]}.`, `${words[2]}${gain[2]}。`, `${words[3]} ${gain[3]}.`];
    if (train) {
      const [when, cap, step] = train;
      const w = conditions[when].slice(1);
      const u = trainingUnits[lane];
      text[0] += `结算后成长。${w[0]}时，此卡的${u[0]}再 +${step}，最多 ${cap} 次。`;
      text[1] += ` ${w[1]}, gain +${step} ${u[1]} on this card after scoring, up to ${cap} times.`;
      text[2] += `${w[2]}、得点計算後にこのカードの${u[2]}が +${step}。最大${cap}回。`;
      text[3] += ` ${w[3]} 점수 계산 후 이 카드의 ${u[3]}가 +${step}. 최대 ${cap}회.`;
      if (signature) {
        const maximum = formats[lane](value + cap * step);
        text[0] += `最高${maximum[0]}。`;
        text[1] += ` Maximum effect is ${maximum[1]}.`;
        text[2] += `最大効果は${maximum[2]}。`;
        text[3] += ` 최대 효과는 ${maximum[3]}.`;
      }
    }
    return text;
  }

  // ID, local name, translations, family, shop price, condition, score lane, power,
  // optional growth (condition, cap, increase), optional redraw priority.
  const roster = [
    ["lamplighter", "站台灯员", "Platform Lamplighter", "ホーム灯守", "승강장 등불지기", "service", 4, "any", "base", 13],
    ["scribe", "行车记事员", "Journey Recorder", "運行記録員", "운행 기록원", "timetable", 6, "formed", "base", 10, ["repeat", 7, 3]],
    ["astrologer", "星图测绘员", "Starchart Surveyor", "星図測量員", "별자리 측량원", "timetable", 8, "level", "factor", 1, ["level", 2, 1]],
    ["florist", "站台花艺员", "Platform Florist", "ホーム花飾り係", "승강장 꽃장식원", "treasury", 4, "first", "coins", 1],
    ["ranger", "巡轨员", "Track Patroller", "巡線員", "선로 순찰원", "track", 5, "run3", "base", 18],
    ["duchess", "专列乘务长", "Royal Train Steward", "御用列車の車掌長", "특별열차 객실장", "yard", 9, "fullHouse", "factor", 5],
    ["player", "站台幻术师", "Platform Illusionist", "ホーム奇術師", "승강장 마술사", "track", 7, "run4", "final", 90],
    ["rabbit-dawn-pilot", "首班旗手", "First-train Flagman", "始発の旗手", "첫차 깃발수", "service", 5, "formedFirst", "base", 28],
    ["rabbit-paper-cowl", "灯罩装配员", "Lampshade Fitter", "灯覆い組立員", "등갓 조립원", "tickets", 5, "pairLow", "base", 16],
    ["rabbit-night-ferry", "水运接驳员", "Ferry Connector", "連絡船乗務員", "연락선 승무원", "tickets", 5, "pairShort", "factor", 1],
    ["rabbit-mesh-mender", "灯网检修员", "Lantern Mesh Mechanic", "灯網の整備員", "등불 망 정비원", "service", 4, "formed", "final", 35],
    ["rabbit-wind-listener", "风向报务员", "Wind Signaller", "風向信号係", "풍향 신호원", "track", 6, "runFirst", "factor", 2],
    ["rabbit-clock-wick", "报时技师", "Clockline Technician", "時報整備士", "시보 기사", "service", 5, "threeCards", "final", 55],
    ["rabbit-coal-basket", "燃煤计量员", "Coal Weigher", "石炭計量員", "석탄 계량원", "treasury", 6, "groupFirst", "coins", 2],
    ["rabbit-copper-lid", "铜徽铆接员", "Brass Badge Riveter", "真鍮徽章の鋲打ち工", "황동 휘장 리벳공", "yard", 6, "three", "factor", 1],
    ["rabbit-cellar-ember", "末班司炉", "Last-train Stoker", "終電の機関助士", "막차 화부", "service", 10, "formedLast", "times", 2],
    ["rabbit-glass-etcher", "车灯刻模师", "Headlamp Engraver", "前照灯彫刻工", "전조등 조각공", "timetable", 7, "repeat", "factor", 1, ["repeat", 2, 1]],
    ["rabbit-cross-thread", "车厢织补员", "Carriage Mender", "客車繕い係", "객차 수선원", "tickets", 6, "pair", "base", 10, ["pair", 8, 2]],
    ["rabbit-lining-tailor", "内饰裁缝", "Car Interior Tailor", "客車内装の仕立て職人", "객차 내장 재단사", "tickets", 6, "pairHigh", "final", 75],
    ["rabbit-four-swatch", "车厢配布员", "Carriage Fabric Clerk", "客車生地係", "객차 원단 담당", "tickets", 6, "twoPair", "base", 26],
    ["rabbit-ink-apron", "车票折线工", "Ticket Folder", "切符折り工", "승차권 접기공", "workshop", 5, "any", "redraw", 0, null, "pair"],
    ["rabbit-berry-stitch", "站台缝纫员", "Platform Seamster", "ホーム裁縫係", "승강장 재봉사", "tickets", 4, "pairShort", "base", 20],
    ["rabbit-pocket-flap", "随车裁衣员", "Onboard Tailor", "車内仕立て係", "열차 재단사", "tickets", 10, "pairShort", "factor", 4],
    ["rabbit-silver-edger", "银扣配装员", "Silver Fastener Fitter", "銀留め金取付工", "은단추 장착공", "tickets", 7, "twoPair", "factor", 2],
    ["rabbit-plum-bolt", "卧铺整备员", "Sleeper Car Attendant", "寝台車整備員", "침대차 정비원", "timetable", 7, "pairRepeat", "factor", 1, ["pairShort", 2, 1]],
    ["rabbit-pink-gusset", "礼宾制衣员", "Uniform Tailor", "礼装仕立て職人", "의전복 재단사", "tickets", 6, "pairHigh", "base", 24],
    ["rabbit-button-punch", "银扣压模员", "Silver Button Stamper", "銀ボタン型押し工", "은단추 프레스공", "tickets", 6, "pairRepeat", "final", 95],
    ["rabbit-book-gap", "道岔量距员", "Switch Gauge Inspector", "分岐器の間隔検査員", "분기기 간격 검사원", "workshop", 6, "any", "redraw", 0, null, "run"],
    ["rabbit-rung-checker", "枕木检尺员", "Sleeper Gauge Inspector", "枕木寸法の検査員", "침목 치수 검사원", "track", 6, "run3", "factor", 1],
    ["rabbit-tall-margin", "轨距测绘师", "Rail Gauge Surveyor", "軌間測量士", "궤간 측량사", "workshop", 6, "any", "redraw", 0, null, "runExtend"],
    ["rabbit-pocket-index", "运单归档员", "Waybill Archivist", "運送状記録係", "운송장 기록원", "track", 6, "pairAndRun", "final", 85],
    ["rabbit-middle-folio", "连号排单员", "Serial Ticket Clerk", "連番切符係", "연번 승차권 담당", "track", 10, "straight", "factor", 6],
    ["rabbit-margin-perforator", "穿孔验票员", "Ticket Punch Inspector", "検札パンチ係", "천공 검표원", "track", 6, "run4", "base", 24],
    ["rabbit-folded-calendar", "时刻表编绘员", "Timetable Drafter", "時刻表編成係", "시간표 편성원", "timetable", 8, "runUpgraded", "base", 15, ["runUpgraded", 6, 3]],
    ["rabbit-ace-period", "里程巡检员", "Mileage Inspector", "走行距離検査員", "주행거리 검사원", "timetable", 8, "straightRepeat", "factor", 2, ["straight", 3, 1]],
    ["rabbit-half-print", "站票印刷工", "Station Ticket Printer", "駅券印刷工", "역 승차권 인쇄공", "treasury", 6, "levelFirst", "coins", 2],
    ["rabbit-lost-folio", "旧票修补员", "Ticket Restorer", "古い切符の修復係", "낡은 표 복원원", "workshop", 6, "any", "redraw", 0, null, "pairHigh"],
    ["rabbit-spring-pot", "站花育苗员", "Station Nursery Worker", "駅花壇の育苗係", "역 화단 육묘원", "tickets", 5, "pairFirst", "base", 24],
    ["rabbit-radish-trench", "护坡班长", "Embankment Foreman", "法面整備の班長", "비탈면 정비 반장", "yard", 8, "groupUpgraded", "base", 19, ["three", 6, 3]],
    ["rabbit-bean-terrace", "边坡修剪工", "Railside Pruner", "線路脇の剪定工", "선로변 가지치기공", "track", 6, "run3", "final", 45, ["run4", 5, 10]],
    ["rabbit-mulch-basket", "路堤苗圃员", "Embankment Gardener", "盛土の苗床係", "성토지 묘목 관리원", "workshop", 6, "any", "redraw", 0, null, "four"],
    ["rabbit-two-seeds", "育种库管员", "Seed Depot Keeper", "種子倉庫の管理員", "종자 창고 관리원", "tickets", 6, "pairLow", "factor", 1],
    ["rabbit-potter-remnant", "站台砖模工", "Platform Tile Molder", "ホーム煉瓦の型職人", "승강장 벽돌 성형공", "yard", 7, "sameGroup", "base", 14, ["sameGroup", 7, 3]],
    ["rabbit-nettles-tally", "沿线植保员", "Lineside Plant Inspector", "沿線植物の保全員", "연선 식물 보호원", "yard", 7, "groupRepeat", "factor", 2],
    ["rabbit-nightshade-prune", "护坡园艺师", "Embankment Horticulturist", "法面の園芸担当", "비탈면 원예사", "yard", 7, "fullHouse", "base", 27, ["groupRepeat", 5, 2]],
    ["rabbit-orchard-spade", "路肩整地员", "Railbed Grader", "路肩整地工", "노견 정지공", "treasury", 5, "runFirst", "base", 18],
    ["rabbit-edge-chamomile", "站务花环师", "Station Wreath Maker", "駅の花輪職人", "역 화환 제작자", "tickets", 6, "pairUpgraded", "final", 80],
    ["rabbit-crown-cousin", "冠印检票员", "Crown Inspector", "王冠印検札員", "왕관 인장 검표원", "tickets", 7, "pairHigh", "factor", 1],
    ["rabbit-ruby-ward", "红印售票员", "Ruby Cashier", "赤印出札係", "붉은 인장 매표원", "treasury", 6, "pairFirst", "coins", 1],
    ["rabbit-scribe-jack", "换班记录员", "Shift Clerk", "交代記録係", "교대 기록원", "service", 5, "changed", "base", 14],
    ["rabbit-gallery-three", "窗画陈列员", "Gallery Attendant", "車窓画展示係", "차창화 전시원", "track", 7, "straight", "factor", 2],
    ["rabbit-crown-tab", "星票编目员", "Star Archivist", "星券目録係", "별표 기록원", "timetable", 8, "pair", "base", 13, ["pairUpgraded", 7, 3]],
    ["rabbit-bridge-herald", "接续信号员", "Relay Signaller", "連絡信号係", "연계 신호원", "track", 7, "run4", "base", 23],
    ["rabbit-quiet-court", "闭站看守", "Closing Attendant", "閉駅番", "폐역 경비원", "service", 7, "formedLast", "final", 100],
    ["rabbit-duet-marshal", "重奏车掌", "Duet Conductor", "二重奏車掌", "이중주 차장", "tickets", 8, "twoPair", "factor", 3],
    ["rabbit-braid-queen", "结绳验票员", "Ribbon Inspector", "飾り紐検札員", "장식끈 검표원", "tickets", 8, "pairUpgraded", "factor", 2],
    ["rabbit-feast-regent", "餐车领班", "Dining Steward", "食堂車長", "식당차 주임", "yard", 8, "fullHouse", "final", 110],
    ["rabbit-folded-ace", "折票引导员", "Ticket Folding Guide", "切符折り案内係", "접이표 안내원", "service", 6, "highFirst", "base", 25],
    ["rabbit-teacup-juggler", "对杯乘务员", "Tea Attendant", "茶杯乗務員", "찻잔 승무원", "tickets", 6, "pairShort", "base", 19],
    ["rabbit-stilt-step", "双步巡检员", "Stilt Inspector", "竹馬巡検員", "죽마 순찰원", "timetable", 8, "pair", "base", 10, ["pairRepeat", 7, 3]],
    ["rabbit-pulley-artist", "滑轮信号员", "Pulley Signaller", "滑車信号係", "도르래 신호원", "yard", 6, "sameGroup", "base", 17],
    ["rabbit-catwalk-understudy", "登车引导员", "Boarding Guide", "乗車案内係", "탑승 안내원", "track", 8, "run3", "base", 11, ["straight", 5, 4]],
    ["rabbit-backdrop-rig", "帘索检修员", "Curtain Rigger", "幕索整備係", "막줄 정비원", "workshop", 9, "any", "redraw", 0, null, "runConnect"],
    ["rabbit-stage-marks", "装车排位员", "Load Planner", "積込配置係", "적재 배치원", "yard", 9, "fullHouse", "factor", 4],
    ["rabbit-trapdoor-hinge", "活板检修员", "Hatch Mechanic", "ハッチ整備員", "덮개 정비원", "yard", 11, "four", "times", 2],
    ["rabbit-curtain-flyer", "首班售票员", "Departure Clerk", "始発出札係", "첫차 매표원", "treasury", 6, "formedLast", "coins", 1],
    ["rabbit-final-bow", "末班车掌", "Final Conductor", "最終便車掌", "막차 차장", "service", 6, "last", "base", 21],
    ["rabbit-poor-purse", "零钱保管员", "Change Keeper", "釣銭管理係", "거스름돈 관리원", "treasury", 9, "formedFirst", "coins", 4],
    ["rabbit-fare-beads", "票珠会计", "Abacus Clerk", "算盤会計係", "주판 회계원", "treasury", 6, "pairFirst", "coins", 2],
    ["rabbit-closed-drawer", "票柜检修员", "Drawer Mechanic", "出札庫整備員", "매표함 정비원", "workshop", 7, "any", "redraw", 0, null, "pairLow"],
    ["rabbit-ticket-verifier", "蓝手套检票员", "Blue-gloved Inspector", "青手袋検札員", "푸른 장갑 검표원", "tickets", 8, "pairAndRun", "factor", 1],
    ["rabbit-clipped-coupon", "齿票验印员", "Punch Inspector", "切符穴検査係", "승차권 펀치 검표원", "tickets", 6, "pairLow", "base", 17],
    ["rabbit-ready-register", "预检登记员", "Precheck Clerk", "事前検査記録係", "사전 검사 기록원", "yard", 6, "groupFirst", "base", 29],
    ["rabbit-paper-deposit", "铁柜存票员", "Vault Clerk", "金庫出札係", "금고 매표원", "treasury", 7, "runFirst", "coins", 1],
    ["rabbit-second-clerk", "并桌账房", "Joint Bookkeeper", "共同帳簿係", "공동 장부원", "timetable", 10, "formed", "base", 12, ["formed", 8, 4]],
    ["rabbit-margin-recorder", "里程记账员", "Mileage Clerk", "走行記録係", "주행 거리 기록원", "treasury", 8, "levelFirst", "coins", 1],
    ["rabbit-rounding-change", "清账员", "Settlement Clerk", "精算係", "정산원", "treasury", 7, "last", "coins", 1],
    ["rabbit-red-milepost", "道钉巡检员", "Track Inspector", "線路点検員", "선로 점검원", "tickets", 6, "pairShort", "final", 55],
    ["rabbit-reed-pier", "渡口引灯员", "Pier Lamplighter", "渡し場の灯係", "나루 등불지기", "service", 6, "changed", "final", 65],
    ["rabbit-millstone-grip", "晨程路标员", "Milepost Keeper", "朝便の道標係", "새벽 이정표지기", "track", 7, "runFirst", "base", 24],
    ["rabbit-long-arc", "拱桥测量员", "Arch Surveyor", "アーチ橋測量員", "아치교 측량원", "track", 9, "run4", "factor", 1, ["run4", 3, 1]],
    ["rabbit-wet-shoe", "桥尺检修员", "Gauge Mechanic", "橋尺整備員", "다리 게이지 정비원", "workshop", 7, "any", "redraw", 0, null, "gap"],
    ["rabbit-fog-pillar", "雾线信号员", "Fog Signaller", "霧線信号係", "안개선 신호원", "timetable", 6, "repeat", "base", 13],
    ["rabbit-stone-tapper", "敲钟领班", "Bell Foreman", "鐘打ち班長", "종지기 반장", "service", 6, "fourCards", "base", 20],
    ["rabbit-bridge-caretaker", "桥阶养护员", "Bridge Caretaker", "橋段保守係", "교량 계단 관리원", "track", 6, "run3", "base", 16],
    ["rabbit-latch-keeper", "终门看守", "Gatekeeper", "終点門番", "종착문 문지기", "service", 9, "fiveCards", "base", 28],
    ["rabbit-carry-stretcher", "担灯领运员", "Rail Porter", "提灯荷役係", "등불 운반원", "service", 8, "pairAndRun", "final", 95],
    ["rabbit-star-brayer", "星印滚版员", "Star Printer", "星印印刷係", "별 인장 인쇄원", "timetable", 8, "level", "base", 14, ["level", 6, 3]],
    ["rabbit-seal-reader", "拓本查验员", "Rubbing Examiner", "拓本検査係", "탁본 검사원", "workshop", 8, "any", "redraw", 0, null, "twoPair"],
    ["rabbit-gilded-blank", "金箔检票员", "Gilt Inspector", "金箔検札員", "금박 검표원", "service", 5, "fourCards", "final", 60],
    ["rabbit-twin-engraving", "双纹刻票员", "Twin Engraver", "双紋彫刻係", "쌍무늬 조각원", "timetable", 6, "pairRepeat", "base", 16],
    ["rabbit-full-press", "压票领班", "Press Foreman", "切符プレス班長", "승차권 압인 반장", "yard", 8, "groupUpgraded", "factor", 2],
    ["rabbit-side-wax", "翻版印务员", "Reprint Clerk", "刷り直し印刷係", "재인쇄 담당원", "timetable", 8, "repeat", "final", 60, ["repeat", 6, 10]],
    ["rabbit-polish-cloth", "徽章抛光员", "Badge Polisher", "徽章磨き係", "휘장 광택원", "tickets", 6, "pairHigh", "base", 19],
    ["rabbit-small-boss", "双印钳工", "Twin-die Fitter", "双型仕上げ工", "쌍금형 조립공", "tickets", 7, "twoPair", "base", 22],
    ["rabbit-warm-die", "热模检修员", "Die Mechanic", "熱型整備員", "가열 금형 정비원", "workshop", 8, "any", "redraw", 0, null, "three"],
    ["rabbit-reverse-foil", "备用印务员", "Reserve Printer", "控え印刷係", "예비 인쇄원", "service", 7, "high", "base", 11, ["changed", 5, 3]],
    ["rabbit-penny-parity", "票珠助理", "Abacus Assistant", "算盤補助係", "주판 보조원", "treasury", 7, "groupFirst", "coins", 1],
    ["rabbit-paper-nines", "透版排车员", "Stencil Planner", "型紙配車係", "형판 배차원", "workshop", 8, "any", "redraw", 0, null, "fullHouse"],
    ["rabbit-square-table", "双格计数员", "Grid Clerk", "二枠集計係", "두 칸 집계원", "tickets", 7, "twoPair", "factor", 1],
    ["rabbit-triad-notcher", "三联计票员", "Triplet Clerk", "三連切符係", "세 묶음 승차권원", "yard", 8, "three", "base", 20, ["three", 5, 3]],
    ["rabbit-sideways-prime", "星线抄写员", "Star Scribe", "星路写字係", "별길 필경사", "track", 8, "runUpgraded", "final", 90],
    ["rabbit-balanced-bracket", "双框排程员", "Bracket Planner", "双枠運行係", "쌍틀 운행 계획원", "service", 9, "pairAndRun", "factor", 3],
    ["rabbit-last-decimal", "开班读表员", "Gauge Reader", "始業計器読取係", "개통 계기 판독원", "timetable", 8, "levelFirst", "base", 23, ["level", 5, 2]],
    ["rabbit-number-spokes", "轮轴校准员", "Axle Calibrator", "輪軸調整係", "차축 조정원", "tickets", 5, "pair", "factor", 1],
    ["rabbit-mirror-pair", "镜台校验员", "Mirror Inspector", "鏡台検査係", "거울대 검사원", "tickets", 8, "pairUpgraded", "base", 23],
    ["rabbit-carry-over", "复线记程员", "Route Recorder", "複線記録係", "복선 기록원", "timetable", 9, "straightRepeat", "factor", 4],
  ];

  const signatureIds = new Set([
    'rabbit-cellar-ember', 'rabbit-pocket-flap', 'rabbit-middle-folio', 'rabbit-backdrop-rig',
    'rabbit-trapdoor-hinge', 'rabbit-poor-purse', 'rabbit-second-clerk', 'rabbit-latch-keeper',
  ]);
  const textTable = families.map(row => row.slice(1, 5));
  const groupIndex = Object.fromEntries(families.map(([id, name, , , , art]) => [id, Object.freeze({ id, name, art })]));
  const list = Object.freeze(roster.map(([id, name, en, ja, ko, family, price, trigger, lane, value, train, seekRule]) => {
    const signature = signatureIds.has(id);
    const text = descriptions(trigger, lane, value, train, seekRule, signature);
    textTable.push([name, en, ja, ko], text);
    const entry = {
      id, name, family, price, trigger, lane, description: text[0], art: groupIndex[family].art,
      ...(signature && { signature }),
      sourceCode: JSON.stringify({ trigger, lane, value, ...(train && { growth: train }), ...(seekRule && { seek: seekRule }) }, null, 2),
      points(context) {
        if (lane === 'redraw' || !matches(trigger, context)) return 0;
        return value + (train ? (context.growth || 0) * train[2] : 0);
      },
    };
    if (train) {
      entry.growthCap = train[1];
      entry.grow = context => Number(matches(train[0], context));
    }
    if (seekRule) entry.seek = kept => seekRules[seekRule][0](rankCounts(kept));
    return Object.freeze(entry);
  }));
  const byId = Object.freeze(Object.fromEntries(list.map(rabbit => [rabbit.id, rabbit])));
  const api = Object.freeze({ list, byId, families: Object.freeze(Object.values(groupIndex)), matches });
  root.BurrowRabbits = api;
  (root.BurrowMessageTables ??= []).push(textTable);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
