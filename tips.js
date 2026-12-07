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

  function recruitLesson(game, state) {
    if (state.phase !== 'shop' || state.cleared.length !== 1 ||
      state.offers.some(offer => offer.kind === 'companion' && offer.sold)) return null;
    const offer = state.offers.find(item => item.kind === 'companion' && game.canBuy(state, item.id));
    return offer ? { id: offer.id, text: `拖动${offer.name}上车。` } : null;
  }

  function scoredCompanion(trace, starting = []) {
    for (const step of trace || []) {
      if (step.status !== 'applied' || step.after === step.before) continue;
      const match = /^COMPANIONS\.([^.]+)\.(?:points|repeatCard|onScore)$/.exec(step.source);
      if (match && !starting.includes(match[1])) return match[1];
    }
    return null;
  }

  function workshopLesson(game, state, previousId) {
    const pool = game.fortuneTargetCards(state);
    const tickets = state.fortunes.map(game.fortuneCard).filter(card => card?.target === 'card' &&
      (!previousId || card.id === previousId));
    const ranks = new Map();
    for (const card of pool) ranks.set(card.rank, (ranks.get(card.rank) || 0) + 1);
    const playedPair = state.last?.hand.id === 'pair' ? state.last.scoringCards?.[0]?.rank : null;
    const copy = tickets.find(card => card.effect.type === 'copy-rank');
    if (copy) {
      const sample = pool.find(card => (state.phase === 'shop' ? card.rank === playedPair : ranks.get(card.rank) === 2) &&
        game.canSelectFortuneTarget(state, copy.id, card.id));
      if (sample) {
        const rank = game.rankLabel(sample.rank);
        const text = state.phase === 'shop' ? `用复写票根复制 ${rank} 的点数，更容易凑三条。`
          : `选中 ${rank} 和另一张不同点数的牌，把复写票根拖到使用区。`;
        return { id: copy.id, text };
      }
    }
    const seal = tickets.find(card => card.effect.type === 'seal' && pool.some(target =>
      game.canSelectFortuneTarget(state, card.id, target.id)));
    if (seal) return { id: seal.id, text: state.phase === 'shop' ? `把${seal.name}拖到常用牌上，加一枚灯印。`
      : `选一张未附魔的手牌，把${seal.name}拖到使用区。` };
    const enhancement = tickets.find(card => ['mark', 'finish'].includes(card.effect.type) && pool.some(target =>
      game.canSelectFortuneTarget(state, card.id, target.id)));
    if (enhancement) return { id: enhancement.id, text: state.phase === 'shop' ? `把${enhancement.name}拖到未附魔的牌上。`
      : `选一张未附魔的手牌，把${enhancement.name}拖到使用区。` };
    return null;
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

  function bestOrder(game, state, preview, orderedEndpoints) {
    const { cards, hand } = preview;
    let best = preview;
    function consider(candidate) {
      if (candidate.every((card, index) => card === cards[index])) return;
      const ordered = game.preview(state, candidate.map(card => card.id));
      if (ordered && !ordered.restriction && ordered.score > best.score) best = ordered;
    }
    if (orderedEndpoints && cards.length >= 3) {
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
    }
    return best;
  }

  function suggest(game, state, hand = state?.hand) {
    if (state?.phase !== 'play' || !hand?.length) return null;

    const { orderedEndpoints } = game.ruleFor(state);
    const checkOrder = orderedEndpoints || fiveMatchingRanks(hand);
    let best = null;
    const ids = [];

    function search(start) {
      for (let index = start; index < hand.length; index++) {
        ids.push(hand[index].id);
        const preview = game.preview(state, ids);
        if (preview && !preview.restriction) {
          const ordered = checkOrder ? bestOrder(game, state, preview, orderedEndpoints) : preview;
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
    if (preview?.restriction) return '';
    if (guidedStop(state)) {
      const guidance = guidedContext(state, preview);
      if (guidance) return guidance;
    }
    if (state.handsLeft === 1) {
      if (preview && state.score + preview.score >= state.stage.target) return '这手可以达标。';
      if (state.swapsLeft && state.draw.length && !game.terminalRedrawProblem(state)) return '最后一次出牌，可以先换牌。';
      return '最后一次出牌。可以点「帮我选」。';
    }
    const { cardCount, orderedEndpoints } = game.ruleFor(state);
    if (cardCount !== null && preview?.cards.length !== cardCount) return `选 ${cardCount} 张牌，跟上钟声。`;
    if (preview) {
      const ordered = bestOrder(game, state, preview, orderedEndpoints);
      if (ordered !== preview) return `调整出牌顺序可多得 ${ordered.score - preview.score} 分。拖动手牌可调整顺序。`;
    }
    if (state.plays === 0) return preview ? '看左边的预计得分，再点「出牌」。' : '点选 1 至 5 张牌。';
    return '';
  }

  const api = { context, suggest, learnerPair, recruitLesson, scoredCompanion, workshopLesson };
  root.BurrowTips = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
