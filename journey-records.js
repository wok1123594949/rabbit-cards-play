(() => {
  'use strict';

  const storagePrefix = 'rabbit-cards-journey-record-v1-';
  const empty = Object.freeze({ firstTerminus: false, mainCleared: false, deepest: 0, bestHand: 0 });
  const playPhases = new Set(['play', 'payout', 'shop', 'won', 'lost']);

  function storageKey(mode, deckId) {
    if (mode === 'classic') return `${storagePrefix}classic-standard`;
    if (mode !== 'blind' || typeof deckId !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(deckId)) return null;
    return `${storagePrefix}${mode}-${deckId}`;
  }

  function amount(value) {
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  }

  function get(mode, deckId) {
    const key = storageKey(mode, deckId);
    if (!key) return { ...empty };
    try {
      const stored = JSON.parse(globalThis.localStorage.getItem(key));
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
        return {
          firstTerminus: stored.firstTerminus === true,
          mainCleared: stored.mainCleared === true,
          deepest: amount(stored.deepest),
          bestHand: amount(stored.bestHand),
        };
      }
    } catch {}
    return { ...empty };
  }

  function observe(game, state) {
    if (!state || (state.phase !== 'route' && !playPhases.has(state.phase))) return false;
    const { mode, deckId, phase } = state;
    if (!Object.hasOwn(game.DECKS, deckId)) return false;
    const key = storageKey(mode, deckId);
    if (!key) return false;

    const previous = get(mode, deckId);
    const mainLength = game.totalRounds(state);
    const firstTerminus = mode === 'classic' ? mainLength : game.BLINDS.findIndex(group => group.some(stage => stage.blindType === 'boss')) + 1;
    const reached = Math.max(playPhases.has(phase) ? amount(state.round) : 0, amount(state.settlements?.at(-1)?.round));
    const cleared = state.round >= mainLength && (phase === 'won' || state.endless === true);
    const next = {
      firstTerminus: previous.firstTerminus || cleared || (firstTerminus > 0 && reached >= firstTerminus),
      mainCleared: previous.mainCleared || cleared,
      deepest: Math.max(previous.deepest, reached),
      bestHand: Math.max(previous.bestHand, state.settlements?.length ? amount(state.best) : 0),
    };
    if (Object.keys(next).every(field => previous[field] === next[field])) return false;
    try {
      globalThis.localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch { return false; }
  }

  function render(container, { mode, deckId }) {
    const record = get(mode, deckId);
    if (!record.deepest && !record.bestHand && !record.firstTerminus && !record.mainCleared) return null;
    const format = new Intl.NumberFormat(globalThis.BurrowI18n?.locale);
    const sheet = document.createElement('dl');
    sheet.className = 'journey-records';
    sheet.dataset.deck = deckId;
    sheet.dataset.mode = mode;
    sheet.setAttribute('aria-label', '车程纪录');
    for (const [label, content, achieved] of [
      ['最远到站', record.deepest ? format.format(record.deepest) : '—'],
      ['最高单手分', record.bestHand ? format.format(record.bestHand) : '—'],
      ['首个终点站', record.firstTerminus ? '已抵达' : '未抵达', record.firstTerminus],
      ['主线车程', record.mainCleared ? '已通关' : '未通关', record.mainCleared],
    ]) {
      const cell = document.createElement('div');
      const title = document.createElement('dt');
      const value = document.createElement('dd');
      title.textContent = label;
      value.textContent = content;
      if (content === '—') value.setAttribute('aria-label', '暂无纪录');
      if (achieved !== undefined) value.dataset.achieved = String(achieved);
      cell.append(title, value);
      sheet.append(cell);
    }
    container.append(sheet);
    return sheet;
  }

  function highlights(game, state) {
    const hand = state.settlements.reduce((best, entry) => !best || entry.score > best.score ? entry : best, null);
    const snapshot = hand?.comparison;
    const partners = [];
    if (snapshot?.companions?.length && game.compare(snapshot)?.score === hand.score) {
      for (const id of snapshot.companions) {
        const companions = snapshot.companions.filter(member => member !== id);
        const without = game.compare(snapshot, { companions });
        if (without && without.score < hand.score) partners.push({ id, points: hand.score - without.score });
      }
      partners.sort((first, second) => second.points - first.points);
    }
    const shortfall = state.phase === 'lost' ? Math.max(0, state.stage.target - state.score) : 0;
    return { hand, partners: partners.slice(0, 2), shortfall };
  }

  globalThis.BurrowJourneyRecords = Object.freeze({ get, observe, render, highlights });
})();

globalThis.BurrowMessageTables ??= [];
globalThis.BurrowMessageTables.push([
  ['车程纪录', 'Journey records', '旅の記録', '운행 기록'],
  ['最远到站', 'Furthest stop', '最遠到達駅', '최종 도달역'],
  ['最高单手分', 'Best hand score', '最高ハンド得点', '최고 핸드 점수'],
  ['首个终点站', 'First terminus', '最初の終着駅', '첫 종착역'],
  ['主线车程', 'Main route', '本線', '본선'],
  ['已抵达', 'Reached', '到達済み', '도착'],
  ['未抵达', 'Pending', '未到達', '미도착'],
  ['已通关', 'Cleared', 'クリア済み', '완주'],
  ['未通关', 'Pending', '未クリア', '미완주'],
  ['暂无纪录', 'No record yet', '記録なし', '기록 없음'],
]);

globalThis.BurrowTraditional ??= {};
globalThis.BurrowTraditional.phrases ??= {};
Object.assign(globalThis.BurrowTraditional.phrases, {
  '车程纪录': '車程紀錄',
  '最远到站': '最遠到站',
  '最高单手分': '最高單手分',
  '首个终点站': '首個終點站',
  '主线车程': '主線車程',
  '已抵达': '已抵達',
  '未抵达': '未抵達',
  '已通关': '已通關',
  '未通关': '未通關',
  '暂无纪录': '暫無紀錄',
});
