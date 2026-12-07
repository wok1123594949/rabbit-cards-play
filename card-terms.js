(() => {
  'use strict';

  const glossary = [
    [['接力', 'Relay', '連携', '계주'], ['紧挨左侧的伙伴这手实际提供计分加成。', 'The companion immediately to the left contributes to this hand’s score.', 'すぐ左の仲間がこの手の得点に加算効果を与えます。', '바로 왼쪽 동료가 이번 패의 점수에 기여합니다.']],
    [['顺行', 'Ascending', '昇順', '오름차순'], ['至少两张牌计分，首张计分牌比末张点数低。', 'At least two cards score, and the first scoring rank is lower than the last.', '得点する札が2枚以上あり、先頭のランクが末尾より低いこと。', '득점 카드가 두 장 이상이고, 첫 카드의 숫자가 마지막보다 낮습니다.']],
    [['压轴', 'Finale', '締め札', '마무리'], ['末张计分牌是 J、Q、K 或 A，且高于前一张计分牌。', 'The last scoring card is J, Q, K or A and outranks the previous scoring card.', '最後の得点札は J・Q・K・A のいずれかで、直前の得点札よりランクが高いこと。', '마지막 득점 카드가 J, Q, K, A 중 하나이며 직전 득점 카드보다 높습니다.']],
    [['调度', 'Dispatch', '配車', '배차'], ['收益由本站已经使用的换牌次数决定。', 'The bonus depends on redraws already used at this stop.', 'この駅で使用済みの引き直し回数で効果が決まります。', '이번 역에서 이미 사용한 교체 횟수에 따라 효과가 정해집니다.']],
    [['常驻', 'Always', '常時', '상시'], ['每次出牌都会检查此效果。', 'This effect is checked on every play.', '出すたびにこの効果を確認します。', '카드를 낼 때마다 이 효과를 확인합니다.']],
    [['首手', 'Opener', '初手', '첫 패'], ['本站第一次出牌。换牌不会消耗出牌机会。', 'Your first play at this stop. Redrawing does not spend a play.', 'この駅の最初のプレイ。引き直してもプレイ回数は減りません。', '이번 역 첫 출전입니다. 교체를 해도 출전 횟수는 줄지 않습니다.']],
    [['末手', 'Last Play', '最終手', '마지막 패'], ['本站只剩一次出牌机会时。', 'Only one play remains at this stop.', 'この駅で残りプレイが1回のとき。', '이번 역에서 출전 기회가 한 번 남았을 때입니다.']],
    [['复打', 'Repeat', '連続', '반복'], ['牌型与本站上一手相同。', 'Match the hand type of your previous play at this stop.', 'この駅で直前と同じ役を出します。', '이번 역에서 직전과 같은 족보를 냅니다.']],
    [['变式', 'Switch', '切替', '전환'], ['换成与本站上一手不同的牌型。', 'Play a different hand type from the previous play at this stop.', 'この駅で直前と違う役を出します。', '이번 역에서 직전과 다른 족보를 냅니다.']],
    [['短打', 'Short Play', '少枚数', '적은 장수'], ['出牌张数必须符合这张卡的要求。', 'Play only the number of cards specified on this companion.', 'この仲間が指定した枚数だけ出します。', '이 동료가 지정한 장수만 내야 합니다.']],
    [['星升', 'Upgraded', '強化役', '강화 족보'], ['对应牌型本局已经用星历牌升过级。', 'A Planet card has upgraded this hand type this run.', 'このランで惑星カードにより強化した役です。', '이번 진행에서 행성 카드로 높인 족보입니다.']],
    [['成长', 'Growth', '成長', '성장'], ['达成成长条件后增强这位伙伴，本局有效。', 'Meet the growth condition to strengthen this companion for the run.', '成長条件を満たすと、このラン中に仲間が強くなります。', '성장 조건을 충족하면 이번 진행 동안 동료가 강해집니다.']],
    [['逐牌', 'Per Card', 'カードごと', '카드별'], ['适用的牌每次参与计分时单独触发。', 'Triggers separately each time an eligible card scores.', '条件を満たす札が得点するたびに個別に発動します。', '조건을 충족한 카드가 득점할 때마다 따로 발동합니다.']],
    [['概率', 'Chance', '確率', '확률'], ['满足条件后，在正式出牌时判定。', 'Rolled on play when the condition is met.', '条件を満たすと、実際に札を出したときに判定します。', '조건을 충족하면 실제로 카드를 낼 때 판정합니다.']],
    [['留牌', 'Hold', '手札残し', '손패 유지'], ['只检查这手没有打出的手牌。', 'Checks only the cards still in hand after selection.', 'この手で出さずに残した札を確認します。', '이번에 내지 않고 손에 남겨 둔 카드만 확인합니다.']],
    [['找牌', 'Seek', '探札', '카드 찾기'], ['换牌时按条件从牌堆顶优先找牌。', 'During a redraw, look near the top of the deck for a match.', '引き直すとき、山札の上から条件に合う札を探します。', '교체할 때 덱 위쪽에서 조건에 맞는 카드를 찾습니다.']],
    [['每站一次', 'Once per Stop', '各駅1回', '역마다 1회'], ['能力在每个实际进站的站台最多生效一次。', 'The effect can trigger once at each stop you play.', 'プレイする駅ごとに1回まで発動します。', '플레이하는 역마다 한 번까지 발동합니다.']],
    [['相邻点数', 'Adjacent Ranks', '隣り合うランク', '인접 숫자'], ['两对的点数相差 1，A 按 14 算。', 'The two pair ranks are one apart. Ace counts as 14.', 'ツーペアのランク差は1。Aは14として扱う。', '투페어 두 쌍의 숫자 차이가 1입니다. A는 14로 칩니다.']],
    [['连号顺序', 'Consecutive Order', '連番順', '연속 순서'], ['按点数从低到高或从高到低依次出牌。A 可接 K 或取 1。', 'Play the ranks in consecutive ascending or descending order. Ace can follow King or count as 1.', 'ランクを昇順または降順の連番で出す。AはKの隣、または1として使える。', '숫자를 연속 오름차순 또는 내림차순으로 냅니다. A는 K 옆에 두거나 1로 쓸 수 있습니다.']],
    [['计分牌附魔', 'Enchanted Scoring Cards', '付与効果のある得点札', '강화된 득점 카드'], ['只统计参与计分且带有牌纹、工艺或灯印的牌。', 'Counts scoring cards with a mark, finish or Lantern Seal.', '得点対象で模様・仕上げ・灯印のある札を数える。', '득점하는 카드 중 문양, 마감 또는 등불 인장이 있는 카드만 셉니다.']],
    [['三张计分', 'Three Scoring Cards', '得点札3枚', '득점 카드 3장'], ['只数本手实际计分的牌。', 'Only counts the cards that score in this hand.', 'この手で得点する札だけを数える。', '이번 패에서 득점한 카드만 셉니다.']],
    [['四张以上计分', 'Four or More Scoring Cards', '得点札4枚以上', '득점 카드 4장 이상'], ['本手至少四张牌参与计分。', 'At least four cards must score in this hand.', 'この手で4枚以上が得点する。', '이번 패에서 네 장 이상이 득점합니다.']],
    [['五张计分', 'Five Scoring Cards', '得点札5枚', '득점 카드 5장'], ['本手五张牌都参与计分。', 'All five cards must score in this hand.', 'この手で5枚全てが得点する。', '이번 패에서 다섯 장 모두가 득점합니다.']],
    [['牌面复打', 'Card Replay', '追い計算', '카드 재득점'], ['这张牌再次计分，逐牌效果也会再次结算。', 'Score this card again, including its per-card effects.', 'この札をもう一度得点し、札ごとの効果も再度処理します。', '이 카드를 다시 득점하고 카드별 효과도 다시 처리합니다.']],
    [['J、Q、K、A', 'J, Q, K, A', 'J・Q・K・A', 'J, Q, K, A'], ['只统计实际计分的 J、Q、K、A，每种点数最多算一次。', 'Counts scoring ranks among J, Q, K and A. Count each rank once.', '得点対象のJ・Q・K・Aをランクごとに1回ずつ数える。', '득점하는 J, Q, K, A를 숫자별로 한 번씩 셉니다.']],
    [['升阶', 'Level Up', 'レベルアップ', '레벨 상승'], ['本局提高指定牌型的底分和倍率。', 'Increase the base points and multiplier of the named hand for this run.', 'このラン中、指定の役の基礎点と倍率が上がります。', '이번 진행에서 지정 족보의 기본 점수와 배수가 오릅니다.']],
    [['强化', 'Enhance', '札強化', '카드 강화'], ['每张牌只带一种附魔。牌纹、工艺和灯印任选其一。', 'A card can have one enchantment: a mark, finish, or Lantern Seal.', '札1枚につき、模様・仕上げ・灯印のどれか1種類を付けられます。', '카드 한 장에는 문양, 마감, 등불 인장 중 한 종류만 붙일 수 있습니다.']],
    [['改造', 'Alter', '改造', '개조'], ['改变牌的点数或花色，本局有效。', 'Change a card’s rank or suit for the rest of the run.', 'カードのランクかスートを今回のラン中変更する。', '이번 진행 동안 카드의 숫자나 무늬를 바꾼다.']],
    [['移除', 'Remove', '除外', '제거'], ['选中的牌会从本局牌组永久移除。', 'Permanently remove the selected card from this run’s deck.', '選んだカードを今回のデッキから除外する。', '선택한 카드를 이번 진행의 덱에서 영구히 제거한다.']],
    [['补给', 'Supply', '補給', '보급'], ['获得金币或增加一次换牌机会。具体效果见完整规则。', 'Gain gold or a redraw as described in the full rule.', '詳しい効果に従って、金貨や引き直しを獲得します。', '전체 규칙에 따라 금화나 교체 기회를 얻습니다.']],
    [['通行证', 'Pass', '通行証', '통행증'], ['购入后为本局提供持续效果。', 'Provides a lasting effect for this run after purchase.', '購入すると、このラン中に効果が続きます。', '구매하면 이번 진행 동안 효과가 지속됩니다.']],
    [['三选一', 'Choose One', '3枚から1枚', '3장 중 1장'], ['开匣翻出三张牌，把想要的一张拖到领取区。', 'Open the pack and drag one of its three cards to the claim area.', 'パックを開け、欲しい1枚を3枚の中から受け取りエリアにドラッグします。', '팩을 열고 세 장 중 원하는 한 장을 받기 구역으로 드래그합니다.']],
  ];
  const meanings = new Map(glossary.map(([label, definition]) => [label[0], definition[0]]));
  const triggerTerms = {
    any: '常驻', first: '首手', formedFirst: '首手', pairFirst: '首手', groupFirst: '首手', highFirst: '首手', runFirst: '首手', levelFirst: '首手',
    last: '末手', formedLast: '末手', repeat: '复打', pairRepeat: '复打', highRepeat: '复打', twoPairRepeat: '复打', fullHouseRepeat: '复打',
    flushRepeat: '复打', straightRepeat: '复打', groupRepeat: '复打', changed: '变式', threeToFullHouse: '三条→葫芦',
    highShort: '短打', highSingle: '单张', pairShort: '短打', threeCards: '出三张', fourCards: '出四张', fiveCards: '出五张',
    level: '星升', pairUpgraded: '星升', groupUpgraded: '星升', runUpgraded: '星升', flushUpgraded: '星升',
    pair: '含对子', pairExact: '对子', pairLow: '低点对子', pairHigh: '高点对子', twoPair: '两对', formed: '对子以上',
    containsPair: '含对子', containsTwoPair: '含两对', containsThree: '含三条',
    high: '高牌', sameGroup: '同点三张以上', three: '含三张同点', threeExact: '三条', four: '四条', groupHand: '三条或四条', fullHouse: '葫芦',
    run3: '三连号', run4: '四连号', straight: '顺子', flush: '同花系', flushFirst: '首手同花', flushFour: '四张同花色', pairAndRun: '对子加连号',
    fullHouseReserve: '葫芦', redrawRunFour: '四连号', straightSwitch: '变式', highFirstCourtHeld: '首手',
    sameParityTwoPair: '两对', lastHighSingle: '末手', incompleteRunUpgraded: '四连号', flushAfterHigh: '变式',
    mixedScoringEnchants: '计分牌附魔', singleLowKicker: '不计分', upgradedWithoutSwap: '星升',
    threeScoring: '三张计分', threeOrMoreScoring: '计分张数', fourOrMoreScoring: '四张以上计分',
    fiveScoring: '五张计分', fiveWithAce: '五张计分', fiveEnhanced: '五张计分', fiveWithTwoEnchanted: '五张计分',
    lowHigh: '高牌', faceHigh: '高牌', aceHigh: '高牌', brakeHigh: '高牌', enhancedHigh: '高牌',
    pairLowScoring: '低点对子', pairHighScoring: '高点对子', courtPair: '对子', enchantedPair: '对子', sealedPair: '对子',
    exactTwoPair: '两对', enchantedTwoPair: '两对', courtTwoPair: '两对', lowTwoPair: '两对',
    lowThree: '三条', threeEnhancedScoring: '三条', courtFullHouse: '葫芦', royalFlush: '同花系', sealedFlush: '同花系',
    enhancedScoring: '计分牌附魔', sealedScoring: '灯印', finishScoring: '计分牌附魔', brakeScoring: '铜亮面',
    replayScoring: '牌面复打', replayGroup: '牌面复打',
  };
  const specialTerms = {
    heldAce: '留牌', heldPair: '留牌', heldLowCards: '留牌', fourCardTwoPair: '出四张', runSwapFactor: '剩余换牌',
    sealedThree: '灯印', walletFirst: '储金', pairSeal: '每站一次', flushRefund: '每站一次', pairRefund: '每站一次', firstRerollDiscount: '首次刷新',
    neighborPairs: '相邻点数', consecutiveOrder: '连号顺序', enchantedGroup: '计分牌附魔', royalFare: 'J、Q、K、A', heldHighCard: '留牌',
    brakeTender: '铜闸留纹', brakeFinale: '铜闸留纹', replayClerk: '火漆复打面', replayFinale: '火漆复打面',
    heldCourtTwoPair: '留牌', heldBelowFour: '留牌',
  };
  const searchTerms = { 'rabbit-brake-guard': '铜亮面', 'rabbit-replay-fitter': '火漆面' };
  const fixedSpecials = new Set(['heldAce', 'heldPair', 'fourCardTwoPair', 'relayBase', 'relayFactor', 'relayTimes', 'ascending',
    'faceCloser', 'neighborPairs', 'consecutiveOrder', 'brakeFinale', 'replayFinale']);
  const labels = { base: '底分', factor: '倍率', times: '倍率', final: '结算分', coins: '金币' };
  const crewRoles = Object.freeze({ starter: '开局', echo: '再计分', growth: '成长', chance: '概率', payoff: '爆发', economy: '运营' });

  function crewRoleBadge(entry) {
    const role = entry?.crewRole;
    if (!Object.hasOwn(crewRoles, role)) return null;
    const badge = document.createElement('span');
    badge.className = 'crew-role';
    badge.dataset.crewRole = role;
    badge.textContent = crewRoles[role];
    return badge;
  }

  function summarize(kind, entry) {
    if (!entry) return [];
    if (kind === 'companion') {
      const mechanic = entry.term || specialTerms[entry.mechanic] || (entry.lane === 'redraw' ? searchTerms[entry.id] : null);
      const condition = entry.lane === 'redraw' ? '找牌' : entry.trigger === 'any' && mechanic ? null : triggerTerms[entry.trigger];
      const terms = [mechanic, condition, entry.onScore && '逐牌', entry.grow && '成长', entry.chance && '概率'].filter(Boolean);
      if (entry.lane !== 'redraw' && labels[entry.lane] && entry.power && (!entry.mechanic || fixedSpecials.has(entry.mechanic))) {
        terms.push(`${labels[entry.lane]} ${entry.lane === 'times' ? '×' : '+'}${entry.power}`);
      }
      return [...new Set(terms)];
    }
    if (kind === 'planet') return ['升阶', `底分 +${entry.base}`, `倍率 +${entry.factor}`];
    if (kind === 'pack') return ['三选一'];
    if (kind === 'pass') return ['通行证'];
    if (kind === 'fortune') {
      if (entry.target === 'card') {
        if (entry.effect.type === 'remove') return ['移除'];
        return [['seal', 'mark', 'finish'].includes(entry.effect.type) ? '强化' : '改造'];
      }
      if (entry.effect.type === 'coins') return ['补给', `金币 +${entry.effect.value}`];
      return ['补给'];
    }
    return [];
  }

  function chips(kind, entry, i18n) {
    const elements = summarize(kind, entry).map(label => {
      const chip = i18n.effect(document.createElement('span'), label);
      chip.className = 'card-term';
      chip.dataset.cardTerm = label;
      if (meanings.has(label)) chip.title = meanings.get(label);
      return chip;
    });
    if (!elements.length) return null;
    const row = document.createElement('span');
    row.className = 'card-terms';
    row.append(...elements);
    return row;
  }

  (globalThis.BurrowMessageTables ??= []).push(glossary.flat(), [
    ['卡牌术语', 'Card Keywords', 'カード用語', '카드 용어'],
    ['完整规则', 'Full rule', '詳しいルール', '전체 규칙'],
    ['点卡面看完整规则', 'Tap the card for details', 'カードを押すと詳細表示', '카드를 누르면 자세한 규칙이 표시됩니다'],
    ['看牌背', 'Show card back', 'カードの裏面を見る', '카드 뒷면 보기'],
    ['单张', 'Single Card', '1枚', '한 장'], ['三条→葫芦', 'Three → Full House', 'スリーカード→フルハウス', '트리플 → 풀하우스'],
    ['出三张', 'Play 3', '3枚出し', '세 장 내기'], ['出四张', 'Play 4', '4枚出し', '네 장 내기'], ['出五张', 'Play 5', '5枚出し', '다섯 장 내기'],
    ['含对子', 'Contains Pair', 'ペアあり', '원페어 포함'], ['对子以上', 'Pair or Better', 'ワンペア以上', '원페어 이상'],
    ['含两对', 'Contains Two Pair', '2組のペアあり', '투페어 포함'], ['含三条', 'Contains a Triple', '同ランク3枚あり', '트리플 포함'],
    ['低点对子', 'Low Pair', '低ランクのペア', '낮은 원페어'], ['高点对子', 'High Pair', '高ランクのペア', '높은 원페어'],
    ['同点三张以上', '3+ Matching', '同ランク3枚以上', '같은 숫자 3장 이상'], ['含三张同点', 'Has a Triple', '同ランク3枚あり', '같은 숫자 3장'],
    ['三连号', '3-Rank Run', '3連番', '세 숫자 연속'], ['四连号', '4-Rank Run', '4連番', '네 숫자 연속'], ['同花系', 'Flush Type', 'フラッシュ系', '플러시 계열'],
    ['三条或四条', 'Three or Four of a Kind', 'スリーカードかフォーカード', '트리플 또는 포 카드'],
    ['首手同花', 'Flush Opener', '初手フラッシュ系', '첫 패 플러시 계열'],
    ['四张同花色', '4 Same Suit', '同じスート4枚', '같은 무늬 네 장'], ['对子加连号', 'Pair + Run', 'ペアと連番', '원페어와 연속 숫자'],
    ['剩余换牌', 'Redraws Left', '残りの引き直し', '남은 교체'], ['储金', 'Savings', '貯金', '저축'], ['首次刷新', 'First Refresh', '初回入れ替え', '첫 새로고침'],
    ['底分 +{0}', '+{0} base', '基礎点 +{0}', '기본 점수 +{0}'], ['倍率 +{0}', '+{0} mult', '倍率 +{0}', '배수 +{0}'],
    ['倍率 ×{0}', '×{0} mult', '倍率 ×{0}', '배수 ×{0}'], ['结算分 +{0}', '+{0} final', '最終得点 +{0}', '최종 점수 +{0}'],
    ['金币 +{0}', '+{0} gold', '金貨 +{0}', '금화 +{0}'],
  ]);
  globalThis.BurrowCardTerms = { glossary: [...meanings], summarize, chips, crewRoles, crewRoleBadge };
})();
