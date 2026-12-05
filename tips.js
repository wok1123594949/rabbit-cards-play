(function (root) {
  'use strict';

  function guidedStop(state) {
    return state?.tutorial === true && state.mode === 'blind' && state.deckId === 'standard' &&
      !state.challengeId && state.round === 1;
  }

  function learnerPair(state, hand = state?.hand) {
    if (!guidedStop(state) || state.phase !== 'play' || state.plays !== 0 || !hand) return [];
    const nines = hand.filter(card => card.rank === 9);
    return nines.length === 2 ? nines.map(card => card.id) : [];
  }

  function guidedContext(state, preview) {
    const pair = learnerPair(state);
    if (pair.length) {
      if (!preview) return '点两张 9，凑成对子。';
      const selected = preview.cards;
      const onlyNines = selected.every(card => pair.includes(card.id));
      if (onlyNines && selected.length === 1) return '再点另一张 9。两张同点数就是对子。';
      if (onlyNines && selected.length === 2 && preview.hand.id === 'pair') {
        return `两张 9 是对子。左边预计 ${preview.score} 分，点「出牌」。`;
      }
      return '先只留两张 9，其他牌再点一下取消。';
    }

    const remaining = state.stage.target - state.score - (preview?.score || 0);
    if (preview && remaining <= 0) return '这手够达标。点「出牌」后就能逛夜市。';
    if (state.handsLeft === 1) return '';
    if (preview) return `预计 ${preview.score} 分，出牌后还差 ${remaining} 分。`;
    if (state.handsLeft === 2 && !state.swapsUsed && state.swapsLeft && state.draw.length) {
      return '凑不出好牌时，选想换的牌，点「换牌」。';
    }
    return `还差 ${remaining} 分，剩 ${state.handsLeft} 次出牌。可点「帮我选」。`;
  }

  function market(state) {
    return guidedStop(state) && state.phase === 'shop' && state.cleared.length === 1
      ? '达标了。拖一张商品到购买区，或选下一站。' : '';
  }

  function orderMechanics(game, state) {
    const mechanics = (state.companions || []).map(id => game.COMPANIONS?.[id]?.mechanic);
    return { ascending: mechanics.includes('ascending'), faceCloser: mechanics.includes('faceCloser'),
      consecutiveOrder: mechanics.includes('consecutiveOrder'), orderedEndpoints: game.ruleFor(state).orderedEndpoints,
      replay: state.hand.some(card => game.FINISHES?.[card.finish]?.lane === 'repeat') };
  }

  function fiveMatchingRanks(hand) {
    const ranks = new Map();
    for (const card of hand) {
      const count = (ranks.get(card.rank) || 0) + 1;
      if (count === 5) return true;
      ranks.set(card.rank, count);
    }
    return false;
  }

  function containsRunOfThree(cards) {
    if (cards.length < 3) return false;
    const ranks = new Set(cards.map(card => card.rank));
    if (ranks.has(14)) ranks.add(1);
    return [...ranks].some(rank => ranks.has(rank + 1) && ranks.has(rank + 2));
  }

  function bestOrder(game, state, preview, mechanics) {
    const { cards, hand, scoringCards } = preview;
    let best = preview;
    function consider(candidate) {
      if (candidate.every((card, index) => card === cards[index])) return;
      const ordered = game.preview(state, candidate.map(card => card.id));
      if (ordered.score > best.score) best = ordered;
    }
    if (mechanics.replay && scoringCards.length === 3) {
      for (const card of scoringCards) {
        if (game.FINISHES?.[card.finish]?.lane === 'repeat') consider([card, ...cards.filter(other => other !== card)]);
      }
    }
    if (mechanics.orderedEndpoints && cards.length >= 3) {
      for (const first of cards) {
        for (const last of cards) {
          if (game.SUITS[first.suit].red === game.SUITS[last.suit].red) continue;
          consider([first, ...cards.filter(card => card !== first && card !== last), last]);
        }
      }
    }
    if (cards.length === 5 && hand.id === 'four' && cards.every(card => card.rank === cards[0].rank)) {
      for (const kicker of cards.slice(0, -1)) {
        consider([...cards.filter(card => card !== kicker), kicker]);
      }
      return best;
    }
    if (mechanics.consecutiveOrder && (hand.id === 'straight' || hand.id === 'straightFlush')) {
      const lowAce = cards.some(card => card.rank === 2);
      const rank = card => lowAce && card.rank === 14 ? 1 : card.rank;
      const sorted = cards.slice().sort((a, b) => rank(a) - rank(b));
      consider(sorted);
      consider(sorted.slice().reverse());
    }
    if (scoringCards.length < 2 || (!mechanics.ascending && !mechanics.faceCloser)) return best;
    const ascending = mechanics.ascending && containsRunOfThree(cards);
    const closer = mechanics.faceCloser && (hand.id === 'flush' || hand.id === 'straightFlush');
    const last = scoringCards.at(-1);
    if ((!ascending || scoringCards[0].rank < last.rank) &&
        (!closer || (last.rank >= 11 && last.rank > scoringCards.at(-2).rank))) return best;

    // Put a high card last and reserve distinct lower cards for the two endpoint rules.
    const end = scoringCards.reduce((highest, card) => card.rank > highest.rank ? card : highest);
    const lower = scoringCards.filter(card => card.rank < end.rank);
    if (!lower.length) return best;
    const start = ascending ? lower[0] : null;
    const penultimate = closer && end.rank >= 11 ? lower.filter(card => card !== start).at(-1) : null;
    if (!start && !penultimate) return best;
    const arranged = [start, ...scoringCards.filter(card => card !== start && card !== end && card !== penultimate), penultimate, end].filter(Boolean);
    const scoringIds = new Set(scoringCards.map(card => card.id));
    let index = 0;
    consider(cards.map(card => scoringIds.has(card.id) ? arranged[index++] : card));
    return best;
  }

  function suggest(game, state, hand = state?.hand) {
    if (state?.phase !== 'play' || !hand?.length) return null;

    const mechanics = orderMechanics(game, state);
    const checkOrder = Object.values(mechanics).some(Boolean) || fiveMatchingRanks(hand);
    let best = null;
    const ids = [];

    function search(start) {
      for (let index = start; index < hand.length; index++) {
        ids.push(hand[index].id);
        const preview = game.preview(state, ids);
        if (preview) {
          const ordered = checkOrder ? bestOrder(game, state, preview, mechanics) : preview;
          if (!best || ordered.score > best.score || (ordered.score === best.score && ids.length < best.ids.length)) {
            best = { ids: ordered.cards.map(card => card.id), score: ordered.score, reordered: ordered !== preview };
          }
        }
        if (ids.length < game.MAX_SELECTION) search(index + 1);
        ids.pop();
      }
    }

    search(0);
    if (!best) return null;
    const { ids: chosen, score, reordered } = best;
    const selected = new Set(chosen);
    let index = 0;
    const handOrder = reordered ? hand.map(card => selected.has(card.id) ? chosen[index++] : card.id) : null;
    return { ids: chosen, score, handOrder };
  }

  function context(game, state, preview) {
    if (state?.phase !== 'play') return '';
    if (guidedStop(state)) {
      const guidance = guidedContext(state, preview);
      if (guidance) return guidance;
    }
    if (state.handsLeft === 1) {
      if (preview && state.score + preview.score >= state.stage.target) return '这手可以达标。';
      if (state.swapsLeft && state.draw.length) return '最后一次出牌，可以先换牌。';
      return '最后一次出牌。可以点「帮我选」。';
    }
    const { cardCount } = game.ruleFor(state);
    if (cardCount !== null && preview?.cards.length !== cardCount) return `选 ${cardCount} 张牌，跟上钟声。`;
    if (preview) {
      const ordered = bestOrder(game, state, preview, orderMechanics(game, state));
      if (ordered !== preview) return `调整出牌顺序可多得 ${ordered.score - preview.score} 分。拖动手牌可调整顺序。`;
    }
    if (state.plays === 0) return preview ? '看左边的预计得分，再点「出牌」。' : '点选 1 至 5 张牌。';
    return '';
  }

  const api = { context, suggest, learnerPair, market };
  root.BurrowTips = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
