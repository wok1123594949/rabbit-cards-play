globalThis.BurrowMessageTables ??= [];
globalThis.BurrowMessageTables.push([
  ['购买后余额', 'Gold after buying', '購入後の残高', '구매 후 잔액'],
  ['预计利息', 'Estimated interest', '見込み利息', '예상 이자'],
  ['可组成{0}', 'Completes {0}', '{0}が成立', '{0} 완성'],
  ['适合流派 · {0}', 'Fits build · {0}', '相性のよい構成 · {0}', '어울리는 빌드 · {0}'],
  ['搭配{0}，找到的牌计分时可额外成长。', 'Pair with {0} for extra growth when a found card scores.', '{0}と組むと、探した札が得点したときに追加で成長します。', '{0}와 함께 쓰면 찾아낸 카드가 점수를 낼 때 추가로 성장할 수 있습니다.'],
  ['搭配{0}找连号，按顺序打出顺子。', 'Find consecutive ranks with {0}, then play your Straight in order.', '{0}で連番を探し、ストレートを順番どおりに出します。', '{0}와 연속 숫자를 찾고, 스트레이트를 순서대로 냅니다.'],
  ['搭配{0}凑两对，相邻点数可触发翻倍。', 'Build Two Pair with {0}. Adjacent ranks can double the multiplier.', '{0}とツーペアを作り、ランクが隣り合えば倍率を倍にできます。', '{0}와 투페어를 만들고, 숫자가 이어지면 배수를 두 배로 높일 수 있습니다.'],
  ['用{0}的灯印强化三条或四条。', 'Use seals from {0} to strengthen Three or Four of a Kind.', '{0}の灯印でスリーカードやフォーカードを強化できます。', '{0}의 등불 인장으로 트리플이나 포카드를 강화합니다.'],
  ['牌组已有 {0} 张附魔 {1}，适合三条或四条。', 'Deck has {0} enchanted {1} cards for Three or Four of a Kind.', '強化したランク {1} のカードが {0} 枚あり、スリーカードやフォーカードに適しています。', '덱에 강화된 {1} 카드가 {0}장 있어 트리플이나 포카드와 어울립니다.'],
  ['用两张出对子，可联动{0}。', 'Play a Pair with two cards to work with {0}.', '2枚だけのワンペアなら{0}と連携できます。', '두 장만 내서 원 페어로 {0}와 연계할 수 있습니다.'],
  ['上一手{0}预演 · 换下{1}', 'Last hand: {0} · Replace {1}', '前の手で試算：{0} · {1}を交代', '직전 핸드 {0} 기준 · {1} 교체'],
  ['损失 {0} 次成长', 'Growth lost: {0}', '失う成長：{0}回', '잃는 성장 {0}회'],
  ['检修', 'Workshop', '整備', '정비'],
  ['检修 {0}/{1}', 'Repair {0}/{1}', '整備 {0}/{1}', '정비 {0}/{1}'],
  ['检修进度 {0}/{1}', 'Repair progress {0}/{1}', '整備の進み具合 {0}/{1}', '정비 진행도 {0}/{1}'],
  ['检修进度 +1', 'Repair progress +1', '整備進行 +1', '정비 진행도 +1'],
  ['换掉恰好两张同点数牌，检修进度 +1。满格可免费领一张机务票。',
    'Redraw exactly two cards of the same rank for +1 repair progress. Fill the meter to claim a free workshop ticket.',
    '同じランクの札2枚だけを引き直すと整備進行 +1。満タンで整備券を1枚受け取れる。',
    '같은 숫자의 카드 두 장만 교체하면 정비 진행도 +1. 다 채우면 정비권 한 장을 무료로 받습니다.'],
  ['卡袋已满，腾出一格后可领取。', 'Make room in your pouch to claim a ticket.', '札袋を1枠空けると受け取れる。', '보관함에 빈자리를 만들어야 받을 수 있습니다.'],
  ['已领取{0}。', 'Claimed {0}.', '{0}を受け取った。', '{0} 받기 완료.'],
  ['搭配{0}，留住铜闸牌和更高点数。', 'Pair with {0} and hold Brakeplate cards below a higher rank.', '{0}と組み、制輪の刻紋とより高いランクを残す。', '{0}와 함께 각인 카드와 더 높은 숫자를 남깁니다.'],
  ['牌组已有铜闸留纹，适合留手。', 'Your deck already has Brakeplate Etches for a hold build.', 'デッキに制輪の刻紋があり、手札を残す構成に向く。', '덱에 제동판 각인이 있어 손패 유지에 적합합니다.'],
  ['搭配{0}，凑三条并把火漆牌放在最前。', 'Pair with {0} and lead your Three of a Kind with the Wax Echo card.', '{0}と組み、スリーカードの先頭に返し仕上げの札を出す。', '{0}와 함께 트리플을 만들고 코팅 카드를 맨 앞에 냅니다.'],
  ['牌组已有火漆复打面，适合三条。', 'Your deck already has Wax Echo Coats for Three of a Kind.', 'デッキに返し仕上げがあり、スリーカードに向く。', '덱에 되울림 코팅이 있어 트리플에 적합합니다.'],
]);

Object.assign(globalThis.BurrowTraditional.phrases, {
  '购买后余额': '購買後餘額',
  '预计利息': '預計利息',
});

Object.assign(globalThis.BurrowTraditional.chars, { '损': '損', '检': '檢', '换': '換', '领': '領' });
