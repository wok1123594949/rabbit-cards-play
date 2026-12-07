globalThis.BurrowMessageTables ??= [];
globalThis.BurrowMessageTables.push([
  ['达标奖励', 'Reward', '達成報酬', '보상'],
  ['放弃奖励与夜市', 'Forfeit reward and shop', '報酬・夜市を放棄', '보상·야시장 포기'],
  ['三张或四张牌计分，底分 +{0}。', 'Gain +{0} base points when three or four cards score.', '3枚か4枚が得点札なら、基礎点 +{0}。', '득점 카드가 세 장이나 네 장이면 기본 점수 +{0}.'],
  ['两至四张牌计分，底分 +{0}。', 'Gain +{0} base points when two to four cards score.', '得点札が2〜4枚なら、基礎点 +{0}。', '득점 카드가 2~4장이면 기본 점수 +{0}.'],
  ['与上一手牌型不同，底分 +{0}。', 'Play a different hand type from your last for +{0} base points.', '前の手と違う役を出すと基礎点 +{0}。', '이전과 다른 족보를 내면 기본 점수 +{0}.'],
  ['有附魔牌计分，底分 +{0}。', 'Gain +{0} base points when an enchanted card scores.', '強化した札が得点すると基礎点 +{0}。', '강화 카드가 득점하면 기본 점수 +{0}.'],
  ['牌组还没有附魔牌，进站后可用机务票附魔。', 'Your deck has no enchanted cards. Use a Workshop Ticket after entering.', 'デッキに強化札がありません。入場後に整備券を使えます。', '덱에 강화 카드가 없습니다. 입장 후 정비권을 써 보세요.'],
  ['牌组还没有附魔牌，这一站先靠牌型得分。', 'Your deck has no enchanted cards. Focus on scoring with your hands here.', 'デッキに強化札がありません。この駅では役で得点しましょう。', '덱에 강화 카드가 없습니다. 이 역은 족보로 점수를 얻으세요.'],
  ['你的对子伙伴也能打三条，可用三条拿加成。', 'Your Pair companion also works with Three of a Kind. Try it for the bonus.', 'ワンペアの仲間はスリーカードでも働きます。スリーカードで加点を狙えます。', '원페어 동료는 트리플에도 적용됩니다. 트리플로 보너스를 노리세요.'],
  ['你有对子和三条通用的伙伴，两种牌型都能拿本站加成。', 'Your companion works with both Pair and Three of a Kind. Both earn the station bonus.', 'ワンペアでもスリーカードでも、仲間と駅のボーナスが両方働きます。', '원페어와 트리플 모두 동료 효과와 역 보너스를 받을 수 있습니다.'],
  ['你现在的伙伴偏高牌或对子，可试试三条或两对。', 'Your companions favor High Card or Pair. Try Three of a Kind or Two Pair.', '仲間はハイカードかワンペア向きです。スリーカードやツーペアも試しましょう。', '동료는 하이 카드나 원페어에 맞습니다. 트리플이나 투페어를 노려 보세요.'],
  ['你的伙伴集中在一种牌型，可以穿插打一手别的牌型。', 'Your companions favor one hand type. Try mixing in a different hand type.', '仲間が一つの役に偏っています。別の役も時々出してみましょう。', '동료가 한 족보에 집중되어 있습니다. 다른 족보를 사이에 내 보세요.'],
]);

Object.assign(globalThis.BurrowTraditional.phrases, {
  '达标奖励': '達標獎勵',
  '放弃奖励与夜市': '放棄獎勵與夜市',
  '牌组还没有附魔牌，进站后可用机务票附魔。': '牌組還沒有附魔牌，進站後可用機務票附魔。',
  '牌组还没有附魔牌，这一站先靠牌型得分。': '牌組還沒有附魔牌，這一站先靠牌型得分。',
  '你的对子伙伴也能打三条，可用三条拿加成。': '你的對子夥伴也能打三條，可用三條拿加成。',
  '你有对子和三条通用的伙伴，两种牌型都能拿本站加成。': '你有對子和三條通用的夥伴，兩種牌型都能拿本站加成。',
  '你现在的伙伴偏高牌或对子，可试试三条或两对。': '你現在的夥伴偏高牌或對子，可試試三條或兩對。',
  '你的伙伴集中在一种牌型，可以穿插打一手别的牌型。': '你的夥伴集中在一種牌型，可以穿插打一手別的牌型。',
});
