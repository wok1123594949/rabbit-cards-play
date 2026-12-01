(function (root) {
  'use strict';

  function suggest(game, state, hand = state?.hand) {
    if (state?.phase !== 'play' || !hand?.length) return null;

    let best = null;
    const ids = [];

    function search(start) {
      for (let index = start; index < hand.length; index++) {
        ids.push(hand[index].id);
        const preview = game.preview(state, ids);
        if (preview && (!best || preview.score > best.score || (preview.score === best.score && ids.length < best.ids.length))) {
          best = { ids: ids.slice(), score: preview.score };
        }
        if (ids.length < game.MAX_SELECTION) search(index + 1);
        ids.pop();
      }
    }

    search(0);
    return best;
  }

  function context(game, state, preview) {
    if (state?.phase !== 'play') return '';
    if (state.handsLeft === 1) {
      if (preview && state.score + preview.score >= state.stage.target) return '这手可以达标。';
      if (state.swapsLeft && state.draw.length) return '最后一次出牌，可以先换牌。';
      return '最后一次出牌。可以点「帮我选」。';
    }
    const { cardCount } = game.ruleFor(state);
    if (cardCount !== null && preview?.cards.length !== cardCount) return `选 ${cardCount} 张牌，跟上钟声。`;
    if (state.plays === 0) return preview ? '看左边的预计得分，再点「出牌」。' : '点选 1 至 5 张牌。';
    return '';
  }

  const api = { context, suggest };
  root.BurrowTips = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
