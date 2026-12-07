globalThis.BurrowMessageTables ??= [];
globalThis.BurrowMessageTables.push([
  ['站台通关', 'Station cleared', '駅をクリア', '역 통과'],
  ['本站得分', 'Station score', '駅の得点', '역 점수'],
  ['站台奖励', 'Station reward', '駅の報酬', '역 보상'],
  ['剩余出牌', 'Unused plays', '残りプレイ', '남은 플레이'],
  ['利息', 'Interest', '利息', '이자'],
  ['终点赏金', 'Terminus bounty', '終着駅の懸賞', '종착역 현상금'],
  ['准点奖金', 'On-time bonus', '定時ボーナス', '정시 보너스'],
  ['准点奖金 +{0} 金币', 'On-time bonus · +{0} gold', '定時ボーナス · 金貨 +{0}', '정시 보너스 · 금화 +{0}'],
  ['本次入账', 'Total earned', '受け取り合計', '수령 합계'],
  ['查看过站结算', 'View station results', '駅の結果を見る', '역 결과 보기'],
  ['领金币 · 进夜市', 'Collect & visit market', '受け取って夜市へ', '받고 야시장으로'],
  ['领金币 · 查看车程', 'Collect & view journey', '受け取って旅程を見る', '받고 여정 보기'],
  ['查看车程记录', 'View journey summary', '旅程の記録を見る', '여정 기록 보기'],
  ['本站还差 {0} 分', '{0} points short', '目標まであと{0}点', '목표까지 {0}점 부족'],
  ['本手计分牌', 'Scoring cards for this hand', 'このハンドの得点札', '이번 핸드의 득점 카드'],
  ['移除伙伴后，本手少得', 'Points lost without each companion', '仲間を外した場合の減点', '동료를 뺐을 때 줄어드는 점수'],
]);

globalThis.BurrowTraditional ??= {};
globalThis.BurrowTraditional.phrases ??= {};
Object.assign(globalThis.BurrowTraditional.phrases, {
  '站台通关': '站台通關',
  '本站得分': '本站得分',
  '站台奖励': '站台獎勵',
  '剩余出牌': '剩餘出牌',
  '利息': '利息',
  '终点赏金': '終點賞金',
  '准点奖金': '準點獎金',
  '准点奖金 +2 金币': '準點獎金 +2 金幣',
  '本次入账': '本次入帳',
  '查看过站结算': '查看過站結算',
  '领金币 · 进夜市': '領金幣 · 進夜市',
  '领金币 · 查看车程': '領金幣 · 查看車程',
  '查看车程记录': '查看車程記錄',
  '本手计分牌': '本手計分牌',
  '移除伙伴后，本手少得': '移除夥伴後，本手少得',
});
