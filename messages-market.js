globalThis.BurrowMessageTables ??= [];
globalThis.BurrowMessageTables.push([
  ['购买后余额', 'Gold after buying', '購入後の残高', '구매 후 잔액'],
  ['预计利息', 'Estimated interest', '見込み利息', '예상 이자'],
  ['可组成{0}', 'Completes {0}', '{0}が成立', '{0} 완성'],
  ['适合流派 · {0}', 'Fits build · {0}', '相性のよい構成 · {0}', '어울리는 빌드 · {0}'],
  ['搭配{0}，找到的牌计分时可额外成长。', 'Pair with {0} for extra growth when a found card scores.', '{0}と組むと、探した札が得点したときに追加で成長します。', '{0}와 함께 쓰면 찾아낸 카드가 점수를 낼 때 추가로 성장할 수 있습니다.'],
]);

Object.assign(globalThis.BurrowTraditional.phrases, {
  '购买后余额': '購買後餘額',
  '预计利息': '預計利息',
});
