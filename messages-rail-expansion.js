(() => {
  'use strict';

  const echo = ['恰好有三张计分牌，且本牌排在计分牌的第一张时，本牌再计分 1 次。',
    'If exactly three cards score and this card scores first, score it one more time.',
    '得点札がちょうど3枚あり、この札が最初なら、もう1回この札を得点に加える。',
    '득점 카드가 정확히 3장이고 이 카드가 첫 번째라면, 이 카드가 한 번 더 득점합니다.'];
  const brake = ['本牌留在手中，且手中还留有点数更高的另一张牌时，倍率 +1。',
    'If you hold this card and another card of higher rank, gain +1 multiplier.',
    'この札とより高いランクの札を手札に残すと、倍率 +1。',
    '이 카드와 더 높은 숫자의 카드를 손에 남기면 배수 +1.'];

  (globalThis.BurrowMessageTables ??= []).push([
    ['火漆复打面', 'Wax Echo Coat', '封蝋の返し仕上げ', '밀랍 되울림 코팅'],
    ['铜闸留纹', 'Brakeplate Etch', '銅制輪の刻紋', '구리 제동판 각인'],
    ['复打漆盒', 'Echo Lacquer Tin', '返し漆の缶', '되울림 옻통'],
    ['铜闸磨片', 'Brakeplate File', '制輪の研磨片', '제동판 줄'],
    ['岔道牌组', 'Switchyard Deck', '分岐場デッキ', '분기장 덱'],
    ['带三枚金币和行车记事员出发。两张牌带火漆复打面，两张牌带铜闸留纹。',
      'Start with three gold and the Journey Recorder. Two cards have Wax Echo Coat and two have Brakeplate Etch.',
      '金貨3枚と運行記録員で出発。返し仕上げの札が2枚、制輪の刻紋の札が2枚。',
      '금화 3개와 운행 기록원으로 출발합니다. 두 장에는 밀랍 되울림 코팅, 두 장에는 구리 제동판 각인이 있습니다.'],
    ['分流试车', 'Split-Line Trial', '分岐線試運転', '분기선 시험 운행'],
    ['使用岔道牌组。每站最多换牌两次，目标提高 12%。',
      'Use the Switchyard Deck. Up to two redraws per stop. Score targets rise by 12%.',
      '分岐場デッキを使う。各駅の引き直しは最大2回。目標点は12%上昇。',
      '분기장 덱을 사용합니다. 역마다 교체는 최대 2번이고 목표 점수는 12% 높습니다.'],
    ['乘务招募包', 'Crew Recruitment Pack', '乗務員募集パック', '승무원 모집 팩'],
    ['翻出三位同行伙伴，选一位加入阵容。',
      'Reveal three companions and recruit one.', '仲間を3人公開し、1人を迎える。', '동료 세 명을 공개하고 한 명을 영입합니다.'],
    ['翻出三张星历牌，选一张收入行囊。优先出现近期常打的牌型。',
      'Choose one of three Planet cards. Recently played hand types are more likely to appear.',
      '星暦札3枚から1枚を選ぶ。最近よく出した役が優先される。',
      '행성 카드 세 장 중 하나를 고릅니다. 최근에 자주 낸 족보가 우선 나옵니다.'],
    ['留手倍率', 'Held-card multiplier', '手札倍率', '보유 카드 배수'],
    ['再计一次', 'Score again', 'もう一度得点', '다시 득점'],
    ['招募包', 'Crew pack', '募集パック', '영입 팩'],
    ['星历包', 'Planet pack', '星暦パック', '행성 팩'],
    ['拖一位伙伴到领取区，加入阵容。', 'Drag a companion into the claim area to recruit them.', '仲間を受け取り欄にドラッグして迎える。', '동료를 받기 영역으로 끌어 영입합니다.'],
    ['{0}已加入阵容。', '{0} joined the crew.', '{0}が仲間に加わった。', '{0}이(가) 팀에 합류했습니다.'],
    echo,
    brake,
    ...[
      ['为选中的牌加上火漆复打面。', 'Apply Wax Echo Coat to one chosen card. ', '選んだ札に返し仕上げを付ける。', '선택한 카드에 밀랍 되울림 코팅을 적용합니다. '],
      ['为选中的牌加上铜闸留纹。', 'Apply Brakeplate Etch to one chosen card. ', '選んだ札に制輪の刻紋を付ける。', '선택한 카드에 구리 제동판 각인을 적용합니다. '],
    ].map((intro, index) => intro.map((text, locale) => text + (index === 0 ? echo : brake)[locale])),
    ['打出至少三张牌时，首张点数低于末张且首尾红黑不同，底分 +38；首尾同色时，底分 −18。',
      'Play at least three cards. If the first ranks below the last and their colors differ, gain 38 base. If their colors match, lose 18 base.',
      '3枚以上出す場合、先頭が末尾より低いランクで赤黒が異なれば基礎点 +38。同色なら基礎点 −18。',
      '세 장 이상 낼 때 첫 장의 숫자가 마지막보다 낮고 색이 다르면 기본 점수 +38. 색이 같으면 기본 점수 −18.'],
    ['首手恰好打出三张且红黑都有，底分 +38。此后，换牌型且打出四张或五张时，底分 +38；重复上一手牌型时，底分 −22。',
      'Open with exactly three cards in both colors for +38 base. Later, change hand type with four or five cards for +38 base. Repeating a hand type costs 22 base.',
      '初手で赤黒を含む3枚ちょうどなら基礎点 +38。以降は4枚か5枚で役を変えると基礎点 +38、同じ役を続けると基礎点 −22。',
      '첫 패로 빨강과 검정을 모두 담은 세 장을 내면 기본 점수 +38. 이후 네 장 또는 다섯 장으로 족보를 바꾸면 +38, 같은 족보를 반복하면 −22.'],
  ]);

  Object.assign(globalThis.BurrowTraditional.chars, { 闸: '閘', 纹: '紋', 试: '試', 轨: '軌', 阵: '陣' });
  Object.assign(globalThis.BurrowTraditional.phrases, {
    '换牌时，从牌堆顶三张里优先找能增加铜闸留纹生效张数的牌。保留牌已有至少两张铜闸留纹能生效时，不再找牌。全队每站最多成功找牌一次。':
      '換牌時，從牌堆頂三張裡優先找能增加銅閘留紋生效張數的牌。保留牌已有至少兩張銅閘留紋能生效時，不再找牌。全隊每站最多成功找牌一次。',
    '换牌时，从牌堆顶三张里优先把保留的对子补成三条，且这三张牌中至少一张带火漆复打面。全队每站最多成功找牌一次。':
      '換牌時，從牌堆頂三張裡優先把保留的對子補成三條，且這三張牌中至少一張帶火漆復打面。全隊每站最多成功找牌一次。',
  });
})();
