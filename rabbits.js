(function (root) {
  'use strict';

  const families = [
    ['high', '高牌', 'High Card', 'ハイカード', '하이 카드', 'lantern', ['high'],
      ['少出几张，留牌给下一手。', 'Play fewer cards and save the rest for the next hand.', '少ない枚数で出して、残りを次の手に温存。', '적은 수의 카드를 내고 나머지는 다음 패에 남겨 둡니다.']],
    ['pair', '对子', 'Pair', 'ワンペア', '원페어', 'quill', ['pair'],
      ['靠常见的对子稳定得分。', 'Build steady scores around pairs.', '作りやすいペアで手堅く得点。', '자주 만들 수 있는 원페어로 꾸준히 득점합니다.']],
    ['twoPair', '两对', 'Two Pair', 'ツーペア', '투페어', 'garden', ['twoPair'],
      ['留住一对，再凑出另一对。', 'Keep one pair while building a second.', '1組のペアを残し、もう1組をそろえる。', '원페어를 남긴 채 두 번째 원페어를 만듭니다.']],
    ['groups', '三条与四条', 'Three & Four of a Kind', 'スリーカードとフォーカード', '트리플과 포 카드', 'king', ['three', 'four'],
      ['集中同一点数，凑成三条或四条。', 'Collect matching ranks for three or four of a kind.', '同じランクを集めて3枚組や4枚組に。', '같은 숫자를 모아 트리플이나 포 카드를 만듭니다.']],
    ['fullHouse', '葫芦', 'Full House', 'フルハウス', '풀하우스', 'queen', ['fullHouse'],
      ['凑齐三张同点数牌和一对。', 'Combine three matching ranks with a pair.', '同ランク3枚とペアをそろえる。', '같은 숫자 세 장에 원페어를 더합니다.']],
    ['straight', '顺子', 'Straight', 'ストレート', '스트레이트', 'keeper', ['straight', 'straightFlush'],
      ['保留连号，补齐五张组成顺子。', 'Keep consecutive ranks and complete a five-card straight.', '連番を残し、5枚のストレートをそろえる。', '연속 숫자를 남겨 다섯 장 스트레이트를 완성합니다.']],
    ['flush', '同花', 'Flush', 'フラッシュ', '플러시', 'moon', ['flush', 'straightFlush'],
      ['集中一种花色，凑满五张。', 'Collect five cards of the same suit.', '同じスートを5枚そろえる。', '같은 무늬의 카드 다섯 장을 모읍니다.']],
    ['utility', '通用支援', 'Utility', '汎用サポート', '범용 지원', 'jack', [],
      ['为不同构筑补充得分、金币或换牌能力。', 'Support different builds with points, gold, or redraw help.', '得点や金貨、引き直しでさまざまな構成を支援。', '점수, 금화, 카드 교체로 여러 빌드를 지원합니다.']],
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
    return { pairs, longest, three: stacks.includes(3), four: stacks.some(count => count >= 4) };
  }

  const paired = (_, f) => f.pairs.length > 0;
  const grouped = (_, f) => f.three || f.four;
  const formed = c => c.hand.id !== 'high';
  const high = c => c.hand.id === 'high';
  const straight = c => c.hand.id === 'straight' || c.hand.id === 'straightFlush';
  const flush = c => c.hand.id === 'flush' || c.hand.id === 'straightFlush';
  const repeated = c => c.lastHand === c.hand.id;
  const upgraded = c => c.planetLevel > 0;
  const conditions = {
    any: [() => true, '每次出牌', 'On every play', '出すたび', '카드를 낼 때마다'],
    pair: [paired, '本手含对子', 'When the hand contains a pair', '手にペアがあると', '이번 패에 원페어가 있으면'],
    pairExact: [c => c.hand.id === 'pair', '本手牌型为对子', 'When the hand type is Pair', '役がワンペアのとき', '족보가 원페어이면'],
    twoPair: [(_, f) => f.pairs.length === 2, '凑成两对', 'When you play two pairs', 'ツーペアを出すと', '투페어를 내면'],
    twoPairRepeat: [c => c.hand.id === 'twoPair' && repeated(c), '连续两手打出两对', 'When you play two pairs twice in a row', 'ツーペアを2回続けて出すと', '투페어를 두 번 연달아 내면'],
    pairLow: [(_, f) => f.pairs.some(rank => rank <= 8), '本手含两张同点数的 2 至 8', 'When the hand contains a pair ranked 2–8', '2～8のペアがあると', '숫자 2~8의 원페어가 있으면'],
    pairHigh: [(_, f) => f.pairs.some(rank => rank >= 9), '本手含两张同点数的 9 至 A', 'When the hand contains a pair ranked 9 through A', '9～Aのペアがあると', '숫자 9~A의 원페어가 있으면'],
    pairShort: [(c, f) => c.cards.length === 2 && paired(c, f), '只打出一对', 'When you play just one pair', 'ペア2枚だけを出すと', '원페어 두 장만 내면'],
    pairFirst: [(c, f) => c.firstHand && paired(c, f), '本站首手含对子', 'When the first hand at this stop contains a pair', 'この駅の初手にペアがあると', '이번 역 첫 패에 원페어가 있으면'],
    pairRepeat: [(c, f) => repeated(c) && paired(c, f), '重打上一手牌型且含对子', 'When you repeat the last hand type with a pair', 'ペアを含み、直前と同じ役を出すと', '원페어를 포함해 직전 족보를 반복하면'],
    pairUpgraded: [(c, f) => upgraded(c) && paired(c, f), '本手牌型已升级且含对子', 'When an upgraded hand contains a pair', 'レベルを上げた役にペアがあると', '레벨을 올린 족보에 원페어가 있으면'],
    fullHouse: [c => c.hand.id === 'fullHouse', '打出葫芦', 'When you play a full house', 'フルハウスを出すと', '풀하우스를 내면'],
    fullHouseRepeat: [c => c.hand.id === 'fullHouse' && repeated(c), '连续两手打出葫芦', 'When you play full houses twice in a row', 'フルハウスを2回続けて出すと', '풀하우스를 두 번 연달아 내면'],
    threeToFullHouse: [c => c.lastHand === 'three' && c.hand.id === 'fullHouse', '上一手为三条且本手为葫芦', 'When you follow three of a kind with a full house', 'スリーカードの次にフルハウスを出すと', '트리플에 이어 풀하우스를 내면'],
    three: [(_, f) => f.three, '本手含三张同点数牌', 'When the hand includes a group of exactly three matching ranks', '同じランクがちょうど3枚の組があると', '같은 숫자가 정확히 세 장인 묶음이 있으면'],
    threeExact: [c => c.hand.id === 'three', '本手牌型为三条', 'When the hand type is Three of a Kind', '役がスリーカードのとき', '족보가 트리플이면'],
    groupHand: [c => c.hand.id === 'three' || c.hand.id === 'four', '打出三条或四条', 'When you play three or four of a kind', 'スリーカードかフォーカードを出すと', '트리플이나 포 카드를 내면'],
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
    flush: [flush, '打出同花或同花顺', 'When you play a flush or straight flush', 'フラッシュかストレートフラッシュを出すと', '플러시나 스트레이트 플러시를 내면'],
    flushFirst: [c => c.firstHand && flush(c), '本站首手打出同花或同花顺', 'When you open this stop with a flush or straight flush', 'この駅の初手でフラッシュかストレートフラッシュを出すと', '이번 역 첫 패에 플러시나 스트레이트 플러시를 내면'],
    flushRepeat: [c => flush(c) && repeated(c), '连续两手打出同一种同花牌型', 'When you repeat the same flush hand type', '同じフラッシュ系の役を連続で出すと', '같은 플러시 계열 족보를 연달아 내면'],
    flushFour: [c => c.cards.length >= 4 && c.cards.every(card => card.suit === c.cards[0].suit), '打出至少四张牌且全部同花色', 'When you play at least four cards all of the same suit', '同じスートだけで4枚以上出すと', '같은 무늬로만 네 장 이상 내면'],
    flushUpgraded: [c => flush(c) && upgraded(c), '打出已升级的同花或同花顺', 'When you play an upgraded flush or straight flush', 'レベルを上げたフラッシュかストレートフラッシュを出すと', '레벨을 올린 플러시나 스트레이트 플러시를 내면'],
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
    high: [high, '打出高牌', 'When you play high card', 'ハイカードを出すと', '하이 카드를 내면'],
    highFirst: [c => c.firstHand && high(c), '本站首手打出高牌', 'When you open this stop with high card', 'この駅の初手でハイカードを出すと', '이번 역 첫 패에 하이 카드를 내면'],
    highShort: [c => high(c) && c.cards.length <= 2, '只打一张或两张牌，牌型为高牌', 'When you play high card using one or two cards', '1枚か2枚でハイカードを出すと', '한 장이나 두 장으로 하이 카드를 내면'],
    highSingle: [c => high(c) && c.cards.length === 1, '只打一张高牌', 'When you play a single high card', '1枚でハイカードを出すと', '하이 카드를 한 장만 내면'],
    highRepeat: [c => high(c) && repeated(c), '连续两手打出高牌', 'When you play high card twice in a row', 'ハイカードを2回続けて出すと', '하이 카드를 두 번 연달아 내면'],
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

  function seekFlush(kept, candidate) {
    const sameSuit = kept.filter(card => card.suit === candidate.suit);
    return sameSuit.length >= 3 && !sameSuit.some(card => card.rank === candidate.rank);
  }

  function seekBrakeCoverage(kept, candidate) {
    const highest = Math.max(...kept.map(card => card.rank));
    const brakes = kept.filter(card => card.finish === 'brake-shoe');
    if (brakes.filter(card => card.rank < highest).length >= 2) return false;
    return (candidate.finish === 'brake-shoe' && candidate.rank < highest) ||
      (candidate.rank > highest && brakes.some(card => card.rank === highest));
  }

  function seekReplayThree(kept, candidate) {
    const matching = kept.filter(card => card.rank === candidate.rank);
    return matching.length === 2 &&
      (candidate.finish === 'relay-coat' || matching.some(card => card.finish === 'relay-coat'));
  }

  const cardSeekRules = {
    flush: [seekFlush, '找与至少三张保留牌同花色且不重复点数的牌', 'find a new rank of a suit already held on at least three cards', '同じスートが3枚以上残っていれば、そのスートの未所持ランクを探す', '같은 무늬가 세 장 이상 남았다면 그 무늬에서 아직 없는 숫자를 찾음'],
    brakeCoverage: [seekBrakeCoverage,
      '找能增加铜闸留纹生效张数的牌。保留牌已有至少两张铜闸留纹能生效时，不再找牌',
      'find a card that activates an additional Brakeplate Etch. This search runs only while fewer than two kept Etches activate',
      '発動する銅制輪の刻紋が増えるカードを探す。残した手札で既に刻紋が2枚以上発動する場合は探さない',
      '발동하는 구리 제동판 각인을 늘려 주는 카드를 찾음. 남긴 손패에서 이미 각인 두 장 이상이 발동하면 찾지 않음'],
    replayThree: [seekReplayThree,
      '把保留的对子补成三条，且这三张牌中至少一张带火漆复打面',
      'complete Three of a Kind from a kept pair when at least one of the three cards has Wax Echo Coat',
      '残したペアをスリーカードにする札を探す。3枚のうち1枚以上に封蝋の返し仕上げが必要',
      '남긴 원페어를 트리플로 완성하며, 세 장 중 적어도 한 장에 밀랍 되울림 코팅이 있는 카드를 찾음'],
  };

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

  const MAX_SCORING_SEALS = 3;
  const MAX_LOW_CARDS = 3;
  const WALLET_GOLD_STEP = 7;
  const MAX_DISPATCH_REDRAWS = 3;
  const MAX_BRAKE_TENDER_CARDS = 3;
  const REPLAY_CLERK_BONUS = 14;
  const relayReward = ({ leftScored }, value) => leftScored ? value : 0;

  const mechanicTerms = [
    ['接力', 'Relay', 'リレー', '릴레이'],
    ['顺行', 'Ascending', '昇順', '오름차순'],
    ['压轴', 'Finale', '締め役', '마무리'],
    ['调度', 'Dispatch', '運行指令', '운행 관제'],
  ];

  const mechanics = {
    brakeTender: {
      text: value => [
        `每张生效的铜闸留纹使本手底分 +${value}，最多 +${value * MAX_BRAKE_TENDER_CARDS}。`,
        `Gain +${value} base points per Brakeplate Etch that activates this hand, up to +${value * MAX_BRAKE_TENDER_CARDS}.`,
        `この手で発動した銅制輪の刻紋1枚につき基礎点 +${value}。最大 +${value * MAX_BRAKE_TENDER_CARDS}。`,
        `이번 패에서 발동한 구리 제동판 각인 한 장당 기본 점수 +${value}. 최대 +${value * MAX_BRAKE_TENDER_CARDS}.`,
      ],
      amount: ({ activeBrakes = 0 }, value) => Math.min(activeBrakes, MAX_BRAKE_TENDER_CARDS) * value,
    },
    brakeFinale: {
      text: value => [
        `只打一张高牌或两张对子，且至少两张铜闸留纹生效时，倍率 ×${value}。`,
        `Play one card as High Card or exactly two cards as a Pair. If at least two Brakeplate Etches activate, multiply the multiplier by ${value}.`,
        `1枚のハイカードか2枚だけのワンペアを出し、銅制輪の刻紋が2枚以上発動すると倍率 ×${value}。`,
        `한 장의 하이 카드나 두 장만으로 된 원페어를 내고 구리 제동판 각인이 두 장 이상 발동하면 배수 ×${value}.`,
      ],
      amount: ({ activeBrakes = 0, cards, hand }, value) => {
        const shortHand = (hand.id === 'high' && cards.length === 1) || (hand.id === 'pair' && cards.length === 2);
        return activeBrakes >= 2 && shortHand ? value : 0;
      },
    },
    replayClerk: {
      text: value => [
        `打出三条时，底分 +${value}。本手发生复打时，底分额外 +${REPLAY_CLERK_BONUS}。`,
        `Play Three of a Kind for +${value} base points. Gain another +${REPLAY_CLERK_BONUS} base points if a card scores again this hand.`,
        `スリーカードを出すと基礎点 +${value}。この手で札が再び得点したら基礎点をさらに +${REPLAY_CLERK_BONUS}。`,
        `트리플을 내면 기본 점수 +${value}. 이번 패에서 카드가 다시 득점하면 기본 점수 +${REPLAY_CLERK_BONUS} 추가.`,
      ],
      amount: ({ cardReplays = 0 }, value) => value + (cardReplays > 0 ? REPLAY_CLERK_BONUS : 0),
    },
    replayFinale: {
      text: value => [
        `只打三张组成三条，且本手发生复打时，倍率 ×${value}。`,
        `Play exactly three cards as Three of a Kind. If a card scores again this hand, multiply the multiplier by ${value}.`,
        `3枚だけのスリーカードを出し、この手で札が再び得点すると倍率 ×${value}。`,
        `세 장만으로 트리플을 내고 이번 패에서 카드가 다시 득점하면 배수 ×${value}.`,
      ],
      amount: ({ cardReplays = 0, cards }, value) => cards.length === 3 && cardReplays > 0 ? value : 0,
    },
    relayBase: {
      term: '接力',
      text: value => [
        `左侧紧邻的伙伴本手产生计分加成，且打出至少三张同点数牌时，底分 +${value}。`,
        `If the companion immediately to the left adds to this hand's score and you play at least three cards of the same rank, gain +${value} base points.`,
        `すぐ左の仲間がこの手の得点を増やし、同じランクを3枚以上出すと基礎点 +${value}。`,
        `바로 왼쪽 동료가 이번 패의 점수를 높이고 같은 숫자 카드를 세 장 이상 내면 기본 점수 +${value}.`,
      ],
      amount: relayReward,
    },
    relayFactor: {
      term: '接力',
      text: value => [
        `左侧紧邻的伙伴本手产生计分加成，且本手为两对时，倍率 +${value}。`,
        `If the companion immediately to the left adds to this hand's score and you play Two Pair, gain +${value} multiplier.`,
        `すぐ左の仲間がこの手の得点を増やし、ツーペアを出すと倍率 +${value}。`,
        `바로 왼쪽 동료가 이번 패의 점수를 높이고 투페어를 내면 배수 +${value}.`,
      ],
      amount: relayReward,
    },
    relayTimes: {
      term: '接力',
      text: value => [
        `左侧紧邻的伙伴本手产生计分加成，且上一手为三条、本手为葫芦时，倍率 ×${value}。`,
        `If the companion immediately to the left adds to this hand's score and you follow Three of a Kind with a Full House, multiply the multiplier by ${value}.`,
        `すぐ左の仲間がこの手の得点を増やし、スリーカードの次にフルハウスを出すと倍率 ×${value}。`,
        `바로 왼쪽 동료가 이번 패의 점수를 높이고 트리플 다음에 풀하우스를 내면 배수 ×${value}.`,
      ],
      amount: relayReward,
    },
    ascending: {
      term: '顺行',
      text: value => [
        `本手含三连号，且至少两张牌计分，首张计分牌点数低于末张时，倍率 +${value}。`,
        `If this hand contains three consecutive ranks and has at least two scoring cards, gain +${value} multiplier when the first scoring card ranks below the last.`,
        `3枚以上の連番を含み、得点対象が2枚以上で、最初の得点対象カードのランクが最後より低いと倍率 +${value}。`,
        `연속 숫자 세 장을 포함하고 득점 카드가 두 장 이상이며, 첫 득점 카드의 숫자가 마지막보다 낮으면 배수 +${value}.`,
      ],
      amount: ({ scoringCards }, value) => scoringCards.length >= 2 && scoringCards[0].rank < scoringCards.at(-1).rank ? value : 0,
    },
    faceCloser: {
      term: '压轴',
      text: value => [
        `打出同花或同花顺，末张计分牌是 J、Q、K 或 A 且点数高于前一张计分牌时，倍率 +${value}。`,
        `Play a Flush or Straight Flush with a J, Q, K, or A as the last scoring card. If it outranks the scoring card before it, gain +${value} multiplier.`,
        `フラッシュかストレートフラッシュで、最後の得点対象カードが J、Q、K、A のいずれかで、その直前の得点対象カードよりランクが高いと倍率 +${value}。`,
        `플러시나 스트레이트 플러시의 마지막 득점 카드가 J, Q, K, A 중 하나이고 바로 앞 득점 카드보다 숫자가 높으면 배수 +${value}.`,
      ],
      amount: ({ scoringCards }, value) => {
        const rank = scoringCards.at(-1)?.rank;
        return rank >= 11 && rank > scoringCards.at(-2)?.rank ? value : 0;
      },
    },
    dispatch: {
      term: '调度',
      text: value => [
        `打出与上一手不同的牌型时，本站每已换过一次牌，底分 +${value}，最多 +${value * MAX_DISPATCH_REDRAWS}。`,
        `When you change the hand type from your last play, gain +${value} base points per redraw already used at this stop, up to +${value * MAX_DISPATCH_REDRAWS}.`,
        `直前と違う役を出すと、この駅ですでに使った引き直し1回につき基礎点 +${value}。最大 +${value * MAX_DISPATCH_REDRAWS}。`,
        `직전과 다른 족보를 내면 이번 역에서 이미 사용한 교체 기회 한 번당 기본 점수 +${value}. 최대 +${value * MAX_DISPATCH_REDRAWS}.`,
      ],
      amount: ({ swapsUsed }, value) => Math.min(swapsUsed, MAX_DISPATCH_REDRAWS) * value,
    },
    heldAce: {
      text: value => [
        `只打 1 至 2 张且牌型是高牌，手里还留有 A 时，倍率 +${value}。`,
        `Play one or two cards as High Card and keep at least one Ace in hand for +${value} multiplier.`,
        `1枚か2枚でハイカードを出し、手札にAを残すと倍率 +${value}。`,
        `한 장이나 두 장으로 하이 카드를 내고 손패에 A를 한 장 이상 남기면 배수 +${value}.`,
      ],
      amount: ({ keptCards }, value) => keptCards.some(card => card.rank === 14) ? value : 0,
    },
    heldPair: {
      text: value => [
        `只打两张组成对子，剩余手牌中还有两张同点数牌时，结算分 +${value}。`,
        `Play exactly two cards as a Pair while keeping two matching ranks in hand for +${value} final points.`,
        `2枚だけでワンペアを出し、手札に同じランクの2枚を残すと最終得点 +${value}。`,
        `두 장만 내서 원페어를 만들고 손패에 같은 숫자 두 장을 남기면 최종 점수 +${value}.`,
      ],
      amount: ({ keptCards }, value) => [...rankCounts(keptCards).values()].some(count => count >= 2) ? value : 0,
    },
    fourCardTwoPair: {
      text: value => [
        `只打四张凑成两对，底分 +${value}。`,
        `Play exactly four cards as Two Pair for +${value} base points.`,
        `4枚だけでツーペアを出すと基礎点 +${value}。`,
        `네 장만 내서 투페어를 만들면 기본 점수 +${value}.`,
      ],
      amount: ({ cards }, value) => cards.length === 4 ? value : 0,
    },
    neighborPairs: {
      text: value => [
        `两对的点数相差 1 时，倍率 ×${value}。A 按 14 算。`,
        `When the ranks of your Two Pair are one apart, multiply the multiplier by ${value}. Ace counts as 14.`,
        `ツーペアのランク差が1なら、倍率 ×${value}。Aは14として扱う。`,
        `투페어 두 쌍의 숫자 차이가 1이면 배수 ×${value}. A는 14로 칩니다.`,
      ],
      amount: ({ scoringCards }, value) => {
        const [first, second] = rankCounts(scoringCards).keys();
        return Math.abs(first - second) === 1 ? value : 0;
      },
    },
    consecutiveOrder: {
      text: value => [
        `顺子或同花顺依次升序或降序打出，倍率 ×${value}。A 可接 K 或放在 2 前。`,
        `Play a Straight or Straight Flush in consecutive ascending or descending order for ×${value} multiplier. Ace can sit next to King or act as 1.`,
        `ストレートかストレートフラッシュを昇順または降順の連番で出すと、倍率 ×${value}。AはKの隣、または1として使える。`,
        `스트레이트나 스트레이트 플러시를 연속 오름차순 또는 내림차순으로 내면 배수 ×${value}. A는 K 옆에 두거나 1로 쓸 수 있습니다.`,
      ],
      amount: ({ scoringCards }, value) => {
        const lowAce = scoringCards.some(card => card.rank === 2);
        const ranks = scoringCards.map(({ rank }) => lowAce && rank === 14 ? 1 : rank);
        const step = ranks[1] - ranks[0];
        return Math.abs(step) === 1 && ranks.every((rank, index) => rank === ranks[0] + step * index) ? value : 0;
      },
    },
    enchantedGroup: {
      text: value => [
        `打出三条或四条，每张已附魔的计分牌使倍率 +${value}。`,
        `Play Three or Four of a Kind for +${value} multiplier per enchanted scoring card.`,
        `スリーカードかフォーカードを出すと、付与効果のある得点対象カード1枚につき倍率 +${value}。`,
        `트리플이나 포 카드를 내면 강화된 득점 카드 한 장당 배수 +${value}.`,
      ],
      amount: ({ scoringCards, hasEnchantment }, value) => scoringCards.filter(hasEnchantment).length * value,
    },
    royalFare: {
      text: value => [
        `本站首手打出同花或同花顺，每种计分的 J、Q、K、A 各赚 ${value} 金币。`,
        `Open the stop with a Flush or Straight Flush. Earn ${value} gold for each distinct scoring rank among J, Q, K and A.`,
        `この駅の初手でフラッシュかストレートフラッシュを出すと、得点対象のJ・Q・K・Aそれぞれにつき金貨${value}枚を得る。`,
        `이번 역 첫 패에 플러시나 스트레이트 플러시를 내면 득점한 J, Q, K, A의 종류마다 금화 ${value}닢을 얻습니다.`,
      ],
      amount: ({ scoringCards }, value) => new Set(scoringCards.map(card => card.rank).filter(rank => rank >= 11)).size * value,
    },
    heldHighCard: {
      text: value => [
        `只打一张高牌时，底分增加留牌中最高牌点的 ${value} 倍。J、Q、K 为 10，A 为 11。`,
        `Play only one High Card. Add ${value} times the highest card value still in hand to base points. J, Q and K are 10. Ace is 11.`,
        `1枚でハイカードを出すと、手札に残した中で最大のカード点の${value}倍を基礎点に加える。J・Q・Kは10、Aは11。`,
        `하이 카드 한 장만 내면 남은 손패 중 가장 높은 카드 점수의 ${value}배를 기본 점수에 더합니다. J, Q, K는 10점, A는 11점입니다.`,
      ],
      amount: ({ keptCards, rankPoints }, value) => Math.max(0, ...keptCards.map(card => rankPoints(card.rank))) * value,
    },
    runSwapFactor: {
      text: cap => [
        `本手含三连号，剩余换牌机会每有一次，倍率 +1，最多 +${cap}。`,
        `Play three consecutive ranks for +1 multiplier per redraw left, up to +${cap}.`,
        `3枚以上の連番を含む手を出すと、残りの引き直し1回につき倍率 +1。最大 +${cap}。`,
        `연속 숫자 세 장 이상을 포함해 내면 남은 교체 횟수당 배수 +1. 최대 +${cap}.`,
      ],
      amount: ({ swapsLeft }, cap) => Math.min(swapsLeft, cap),
    },
    sealedThree: {
      text: value => [
        `本手牌型为三条时，每张带灯印的计分牌使底分 +${value}，最多 +${value * MAX_SCORING_SEALS}。`,
        `Play Three of a Kind for +${value} base points per scoring card with a Lantern Seal, up to +${value * MAX_SCORING_SEALS}.`,
        `スリーカードを出すと、得点対象の灯印付きカード1枚につき基礎点 +${value}。最大 +${value * MAX_SCORING_SEALS}。`,
        `트리플을 내면 점수에 반영되는 등불 인장 카드 한 장당 기본 점수 +${value}. 최대 +${value * MAX_SCORING_SEALS}.`,
      ],
      amount: ({ scoringCards }, value) => Math.min(MAX_SCORING_SEALS, scoringCards.filter(card => card.seal).length) * value,
    },
    heldLowCards: {
      text: value => [
        `只打一张高牌时，手里剩下的 2 至 6 点牌每张使结算分 +${value}，最多 +${value * MAX_LOW_CARDS}。`,
        `Play a single card as High Card for +${value} final points per card ranked 2–6 kept in hand, up to +${value * MAX_LOW_CARDS}.`,
        `1枚でハイカードを出すと、手札に残した2～6のカード1枚につき最終得点 +${value}。最大 +${value * MAX_LOW_CARDS}。`,
        `하이 카드를 한 장만 내면 손패에 남은 숫자 2~6 카드 한 장당 최종 점수 +${value}. 최대 +${value * MAX_LOW_CARDS}.`,
      ],
      amount: ({ keptCards }, value) => Math.min(MAX_LOW_CARDS, keptCards.filter(card => card.rank >= 2 && card.rank <= 6).length) * value,
    },
    walletFirst: {
      text: cap => [
        `本站首手打出已升级的牌型时，手中每有 ${WALLET_GOLD_STEP} 金币，额外获得 1 金币，最多 ${cap} 金币。`,
        `Open this stop with an upgraded hand to earn 1 gold per ${WALLET_GOLD_STEP} gold in your wallet, up to ${cap} gold.`,
        `この駅の初手にレベルを上げた役を出すと、所持金${WALLET_GOLD_STEP}枚につき金貨1枚を得る。最大${cap}枚。`,
        `이번 역 첫 패에 레벨을 올린 족보를 내면 보유 금화 ${WALLET_GOLD_STEP}닢당 1닢을 더 얻습니다. 최대 ${cap}닢.`,
      ],
      amount: ({ coins }, cap) => Math.min(cap, Math.floor(coins / WALLET_GOLD_STEP)),
    },
    pairSeal: {
      text: [
        '每站限一次。只打两张组成对子时，结算后给从左到右第一张未附魔的计分牌加灯印，从下次计分起生效。',
        'Once per stop, play exactly two cards as a Pair. After scoring, give a Lantern Seal to the first scoring card from the left with no enchantment. The seal adds points from the next time that card scores.',
        '各駅で1回。2枚だけでワンペアを出すと、得点計算後に左から最初の付与効果のない得点対象カードに灯印を付ける。次にそのカードが得点するときから有効。',
        '역마다 한 번. 두 장만 내서 원페어를 만들면 점수 계산 후 왼쪽부터 강화 효과가 없는 첫 번째 득점 카드에 등불 인장을 찍습니다. 해당 카드가 다음에 득점할 때부터 적용됩니다.',
      ],
    },
    flushRefund: {
      text: [
        '每站限一次。结算同花或同花顺后，若还有下一手、牌堆可换且未达换牌上限，换牌 +1。',
        'Once per stop, after scoring a Flush or Straight Flush, gain 1 redraw if you have another play, cards left to draw and room under the redraw limit.',
        '各駅で1回。フラッシュかストレートフラッシュの得点計算後、次の手と山札が残り、引き直しの上限に達していなければ、引き直し +1。',
        '역마다 한 번. 플러시나 스트레이트 플러시를 계산한 뒤 다음 플레이와 뽑을 카드가 남아 있고 교체 상한에 닿지 않았다면 교체 기회 +1.',
      ],
    },
    pairRefund: {
      text: [
        '每站限一次。换过牌后只打两张组成对子，结算后返还一次换牌。须有下一手、牌堆可换且未达上限。',
        'Once per stop, after using a redraw, play exactly two cards as a Pair to get one redraw back. Requires another play, cards to draw and room under the limit.',
        '各駅で1回。引き直しを使った後に2枚だけでワンペアを出すと、引き直しが1回戻る。次の手と山札が残り、上限未満の場合に限る。',
        '역마다 한 번. 교체를 사용한 뒤 원페어 두 장만 내면 교체 기회를 한 번 돌려받습니다. 다음 플레이와 뽑을 카드가 남아 있고 교체 상한 미만이어야 합니다.',
      ],
    },
    firstRerollDiscount: {
      text: [
        '夜行列车每次逛夜市时，首次刷新便宜 2 金币，最低 1 金币。',
        'On the Night Train, the first stock refresh on each Night Market visit costs 2 less gold, to a minimum of 1 gold.',
        '夜行列車では、夜市に立ち寄るたびに最初の商品入れ替えが金貨2枚分安くなる。最低金貨1枚。',
        '야간 열차에서 야시장을 방문할 때마다 첫 상품 새로고침 비용이 금화 두 닢 줄어듭니다. 최소 금화 한 닢입니다.',
      ],
    },
  };

  function descriptions(trigger, lane, value, train, seek, signature) {
    if (lane === 'redraw') {
      const [, zh, en, ja, ko] = cardSeekRules[seek] || seekRules[seek];
      return [`换牌时，从牌堆顶三张里优先${zh}。全队每站最多成功找牌一次。`,
        `On redraw, look at the top three cards to ${en}. The crew shares one successful search per stop.`,
        `引き直すとき山札の上3枚から優先して${ja}。成功できるのは仲間全員で各駅1回。`,
        `교체할 때 덱 위 세 장에서 우선해 ${ko}. 찾기 성공은 동료 전체가 역마다 한 번까지.`];
    }
    const words = conditions[trigger].slice(1);
    const gain = formats[lane](value);
    const text = [`${words[0]}，${gain[0]}。`, `${words[1]}, ${gain[1]}.`, `${words[2]}${gain[2]}。`, `${words[3]} ${gain[3]}.`];
    if (train) {
      const [when, cap, step, searchTrigger] = train;
      const w = conditions[when].slice(1);
      const u = trainingUnits[lane];
      text[0] += `结算后成长。${w[0]}时，此卡的${u[0]}再 +${step}，最多 ${cap} 次。`;
      text[1] += ` ${w[1]}, gain +${step} ${u[1]} on this card after scoring, up to ${cap} times.`;
      text[2] += `${w[2]}、得点計算後にこのカードの${u[2]}が +${step}。最大${cap}回。`;
      text[3] += ` ${w[3]} 점수 계산 후 이 카드의 ${u[3]}가 +${step}. 최대 ${cap}회.`;
      if (searchTrigger) {
        const s = conditions[searchTrigger].slice(1);
        text[0] += `${s[0]}且换牌找到的那张牌计分时，额外成长 1 次，共用 ${cap} 次上限。`;
        text[1] += ` ${s[1]}, gain one extra growth if a card found by a redraw companion scores. The same ${cap}-growth cap applies.`;
        text[2] += `${s[2]}、引き直しで仲間が見つけた札が得点対象なら、さらに1回成長。上限${cap}回を共用。`;
        text[3] += ` ${s[3]} 교체할 때 동료가 찾은 카드가 득점하면 한 번 더 성장합니다. 최대 ${cap}회 한도를 공유합니다.`;
      }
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

  const commonJs = typeof module === 'object' && module.exports;
  const roster = root.BurrowRabbitRoster || (commonJs ? require('./rabbits-roster.js') : []);

  const signatureIds = new Set([
    'rabbit-cellar-ember', 'rabbit-pocket-flap', 'rabbit-middle-folio', 'rabbit-backdrop-rig',
    'rabbit-trapdoor-hinge', 'rabbit-poor-purse', 'rabbit-second-clerk', 'rabbit-latch-keeper',
    'rabbit-folded-ace', 'rabbit-balanced-bracket', 'rabbit-gallery-three',
    'rabbit-brake-conductor', 'rabbit-replay-conductor',
  ]);
  const textTable = [...mechanicTerms, ...families.flatMap(row => [row.slice(1, 5), row[7]])];
  const groupIndex = Object.fromEntries(families.map(([id, name, , , , art, focus, [description]]) => [
    id, Object.freeze({ id, name, art, focus: Object.freeze(focus), description }),
  ]));
  // Archived hands replay the rules used when they were scored.
  const previousEffects = {
    'rabbit-night-ferry': ['pairExact', 'factor', 1],
    'rabbit-silver-edger': ['twoPair', 'factor', 2],
    'rabbit-clipped-coupon': ['highSingle', 'base', 24],
    'rabbit-ready-register': ['threeExact', 'base', 12, null, null, 'sealedThree'],
    'rabbit-gilded-blank': ['flush', 'final', 80],
    'rabbit-carry-over': ['straightRepeat', 'factor', 4],
  };

  function createRabbit([id, name, en, ja, ko, family, price, trigger, lane, value, train, seekRule, mechanic]) {
    const signature = signatureIds.has(id);
    const searchGrowth = train?.[3];
    const custom = mechanics[mechanic];
    const text = typeof custom?.text === 'function' ? custom.text(value)
      : custom?.text || descriptions(trigger, lane, value, train, seekRule, signature);
    const special = lane === 'utility' ? mechanic : null;
    const rule = JSON.stringify({ trigger, lane, value, ...(train && { growth: train.slice(0, 3) }), ...(searchGrowth && { searchGrowth }),
      ...(seekRule && { seek: seekRule }), ...(mechanic && { mechanic }), ...(special && { special }) }, null, 2);
    textTable.push([name, en, ja, ko], text);
    const entry = {
      id, name, family, price, trigger, lane, power: value, description: text[0], art: groupIndex[family].art,
      ...(signature && { signature }),
      ...(searchGrowth && { searchGrowth }),
      ...(mechanic && { mechanic }), ...(special && { special }),
      ...(custom?.term && { term: custom.term, comparisonVersion: 2 }),
      sourceCode: custom?.amount ? `${rule}\n\n${conditions[trigger][0].toString()}\n\n${custom.amount.toString()}` : rule,
      points(context) {
        if (lane === 'redraw' || special || !matches(trigger, context)) return 0;
        return custom?.amount ? custom.amount(context, value) : value + (train ? (context.growth || 0) * train[2] : 0);
      },
    };
    if (train) {
      entry.growthCap = train[1];
      entry.growthStep = train[2];
      entry.grow = context => Number(matches(train[0], context)) + Number(Boolean(searchGrowth && context.searchedScoring && matches(searchGrowth, context)));
    }
    if (cardSeekRules[seekRule]) entry.seekCard = cardSeekRules[seekRule][0];
    else if (seekRule) entry.seek = kept => seekRules[seekRule][0](rankCounts(kept));
    return Object.freeze(entry);
  }

  const list = Object.freeze(roster.map(row => createRabbit(row)));
  const byId = Object.freeze(Object.fromEntries(list.map(rabbit => [rabbit.id, rabbit])));
  const previousBalance = Object.freeze(Object.fromEntries(roster.filter(([id]) => Object.hasOwn(previousEffects, id))
    .map(row => [row[0], createRabbit([...row.slice(0, 7), ...previousEffects[row[0]]])])));
  const api = Object.freeze({ list, byId, previousBalance, families: Object.freeze(Object.values(groupIndex)), matches });
  root.BurrowRabbits = api;
  (root.BurrowMessageTables ??= []).push(textTable);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
