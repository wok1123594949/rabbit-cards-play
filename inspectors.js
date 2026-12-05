(() => {
  'use strict';

  const i18n = globalThis.BurrowI18n;
  const cardTerms = globalThis.BurrowCardTerms;
  const number = { format: amount => amount.toLocaleString(i18n.locale, { maximumFractionDigits: 0 }) };
  const statuses = { applied: '已触发', skipped: '未触发', pending: '预演' };
  const stepTypes = {
    item: '道具使用', fortune: '消耗牌', base: '牌型', study: '牌谱', card: '牌点', cardSkipped: '牌点', cardReplay: '复打', companion: '伙伴',
    companionFactor: '伙伴倍率', companionFinal: '伙伴结算分', companionCoins: '伙伴金币',
    companionGrowth: '伙伴成长', companionRedraw: '伙伴找牌', companionUtility: '伙伴支援',
    wax: '消耗道具', seal: '灯印', stage: '站台效果', bell: '钟声', multiply: '倍率',
    skipReward: '车票奖励', skipBonus: '车票奖励',
    light: '点灯', charge: '余火', stageTotal: '总分',
    relicBase: '护符底分', relicFactor: '护符倍率', relicFinal: '护符结算分',
    planetBase: '星历底分', planetFactor: '星历倍率', markBase: '牌纹底分', markCoins: '牌纹金币',
    finishBase: '工艺底分', finishFactor: '工艺倍率', finishHeldFactor: '留手倍率', finishFinal: '工艺结算分', scoreFloor: '得分下限',
    setBase: '套装底分', setFactor: '套装倍率', setTimes: '套装倍率', setFinal: '套装结算分', setCoins: '套装金币',
  };
  const sourceFiles = new Set(['engine.js', 'rabbits.js', 'rabbits-roster.js', 'expansion.js', 'synergy.js']);
  const comparisonKinds = new Set(['companion', 'companionFactor', 'companionFinal', 'companionCoins', 'companionGrowth', 'companionUtility',
    'setBase', 'setFactor', 'setTimes', 'setFinal', 'setCoins']);

  function make(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function control(label, handler) {
    const node = make('button', 'utility', label);
    node.type = 'button';
    node.addEventListener('click', handler);
    return node;
  }

  function option(value, title) {
    const node = make('option', '', title);
    node.value = value;
    return node;
  }

  function sourcePanel(game, reference, opened = false, comparisonVersion) {
    const box = make('details', 'source-panel');
    box.open = opened;
    box.append(make('summary', '', '对照源码'));
    const files = new Set();
    for (const ref of [reference].flat()) {
      const source = game.traceSource(ref, comparisonVersion);
      box.append(make('code', 'source-symbol', source?.symbol || ref));
      if (source?.code) {
        const code = make('pre', '', source.code);
        code.tabIndex = 0;
        box.append(code);
      }
      if (sourceFiles.has(source?.file)) files.add(source.file);
    }
    for (const file of files) {
      const link = make('a', 'source-link', `打开 ${file}`);
      link.href = file;
      link.target = '_blank';
      link.rel = 'noopener';
      box.append(link);
    }
    return box;
  }

  function value(amount, unit) {
    if (amount === null || amount === undefined) return '—';
    return `${number.format(amount)}${unit === '×' ? '×' : unit ? ' ' + unit : ''}`;
  }

  function stepStatus(step, projected) {
    if (step.kind === 'cardSkipped') return '不计分';
    if (projected && step.kind !== 'item' && step.kind !== 'skipReward' && step.status !== 'pending') {
      return step.status === 'applied' ? '预计触发' : '预计跳过';
    }
    return statuses[step.status] || step.status;
  }

  function stepDetail(game, step, index, sourceOpen, entry) {
    const panel = make('div', 'step-detail');
    const line = make('div', 'step-summary');
    line.append(make('span', 'trace-caption', `${index + 1} · ${stepTypes[step.kind] || '结算'}`),
      make('span', `step-state ${step.status}`, stepStatus(step, entry.projected)));
    panel.append(line, make('h3', '', step.label));
    if (step.detail) panel.append(i18n.effect(make('p', 'step-description'), step.detail));
    const trigger = game.COMPANIONS[step.triggeredBy];
    if (trigger) panel.append(make('p', 'trace-caption', `来自左侧伙伴 ${trigger.name} 的接力`));
    const meter = make('div', 'step-meter');
    const before = make('span', 'meter-value');
    const after = make('span', 'meter-value');
    before.append(make('small', '', '变化前'), make('strong', '', value(step.before, step.unit)));
    after.append(make('small', '', '变化后'), make('strong', '', value(step.after, step.unit)));
    const arrow = make('span', 'meter-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    meter.append(before, arrow, after);
    if (typeof step.after === 'number' && typeof step.before === 'number' && step.before !== step.after) {
      const delta = step.after - step.before;
      const change = step.operation === 'multiply' ? `×${number.format(step.after / step.before)}`
        : `${delta > 0 ? '+' : '−'}${value(Math.abs(delta), step.unit)}`;
      meter.append(make('span', 'meter-delta', change));
    }
    panel.append(meter);
    const hasRules = !entry.play || entry.comparison || !/^(?:COMPANIONS|PLANETS|SETS)\./.test(step.source);
    if (hasRules) panel.append(sourcePanel(game, step.source, sourceOpen, entry.comparison?.version));
    return panel;
  }

  function comparisonPanel(game, snapshot) {
    const panel = make('div', 'build-comparison');
    const baseline = game.compare(snapshot);
    if (!baseline) return panel;
    const inputs = make('fieldset', 'build-options');
    inputs.append(make('legend', '', '这次保留的效果'));
    const toggles = snapshot.companions.map(addToggle);
    const result = make('div', 'build-result');
    result.setAttribute('aria-live', 'polite');
    panel.append(make('p', 'modal-text comparison-note', '用当时的手牌、站台规则和资源重算。取消勾选一位伙伴，看看联动分数怎么变。'), inputs, result, sourcePanel(game, 'compare'));
    if (toggles.length) {
      inputs.append(control('恢复原配装', () => {
        for (const input of toggles) input.checked = true;
        recalculate();
      }));
    } else {
      inputs.append(make('p', 'modal-text', '这一手没有可切换的伙伴。'));
    }
    recalculate();
    return panel;

    function addToggle(id) {
      const label = make('label', 'build-toggle');
      const input = make('input', '');
      input.type = 'checkbox';
      input.checked = true;
      input.dataset.kind = 'companions';
      input.value = id;
      input.addEventListener('change', recalculate);
      const copy = make('span', 'build-toggle-copy');
      copy.append(make('strong', '', game.COMPANIONS[id].name), make('small', '', '伙伴'));
      label.append(input, copy);
      inputs.append(label);
      return input;
    }

    function recalculate() {
      const companions = toggles.filter(input => input.checked).map(input => input.value);
      const compared = game.compare(snapshot, { companions });
      if (!compared) return;
      const change = compared.score - baseline.score;
      const scores = make('div', 'build-scores');
      for (const [label, amount, suffix] of [
        ['原配装', baseline.score, '分'], ['调整后', compared.score, '分'],
        ['变化', `${change > 0 ? '+' : ''}${number.format(change)}`, '分'],
      ]) {
        const stat = make('div', 'build-score');
        const formatted = typeof amount === 'number' ? number.format(amount) : amount;
        stat.append(make('span', '', label), make('strong', '', `${formatted} ${suffix}`));
        scores.append(stat);
      }
      const adjusted = new Map(compared.trace.filter(step => comparisonKinds.has(step.kind)).map(step => [step.source, step]));
      const changes = make('ul', 'build-changes');
      for (const original of baseline.trace.filter(step => comparisonKinds.has(step.kind))) {
        const step = adjusted.get(original.source);
        let before = original.after - original.before;
        let after = step ? step.after - step.before : 0;
        let formatChange = amount => value(amount, original.unit);
        if (original.operation === 'multiply') {
          before = original.after / original.before;
          after = step ? step.after / step.before : 1;
          formatChange = amount => amount === 1 ? '—' : `×${number.format(amount)}`;
        }
        if (before === after) continue;
        const row = make('li', '');
        row.dataset.stepKind = original.kind;
        row.append(make('strong', '', original.label),
          make('span', '', `${formatChange(before)} → ${formatChange(after)}`));
        changes.append(row);
      }
      const totalBase = number.format(compared.base + compared.cardPoints + compared.bonus);
      const factor = number.format(compared.factor);
      const extra = number.format(compared.finalBonus);
      const calculation = compared.finalBonus ? `调整后 · ${totalBase} 底分 × ${factor} + ${extra} 结算分` : `调整后 · ${totalBase} 底分 × ${factor}`;
      const formula = i18n.effect(make('p', 'trace-caption comparison-formula'), calculation);
      result.replaceChildren(scores, formula);
      if (changes.childElementCount) result.append(changes);
    }
  }

  function settlement(container, { game, state, projected, comparison }) {
    const entries = [];
    if (projected) entries.push({
      key: 'preview', label: '当前选牌 · 预演', score: projected.score,
      handName: projected.hand.name, stageName: state.stage.name,
      cards: projected.cards, scoringCards: projected.scoringCards, steps: projected.trace, projected: true, comparison,
    });
    if (state.pendingTrace.length && !projected) entries.push({
      key: 'pending', label: '待结算的效果', stageName: state.stage.name,
      handName: '待结算', cards: [], steps: state.pendingTrace,
    });
    for (const saved of state.settlements.slice().reverse()) {
      entries.push({ ...saved, key: String(saved.play), label: `第 ${saved.play} 手 · ${saved.stageName} · ${saved.handName}` });
    }
    if (!entries.length) {
      container.append(make('p', 'modal-text', '选牌后可以预演一手的结算，或打出手牌后在这里逐步查看。本局的每手日志都会留到重开。'));
      return;
    }

    const field = make('label', 'trace-field');
    const picker = make('select', 'utility trace-picker');
    for (const entry of entries) picker.append(option(entry.key, entry.label));
    field.append(make('span', 'trace-caption', '选择一手'), picker);
    const contents = make('div', 'trace-contents');
    container.append(field, contents);
    picker.addEventListener('change', drawEntry);
    drawEntry();

    function drawEntry() {
      const entry = entries.find(item => item.key === picker.value);
      if (!entry) return;
      const heading = make('div', 'trace-entry-heading');
      const caption = make('div', 'trace-entry-caption');
      caption.append(make('h3', '', entry.handName), make('span', 'trace-caption', entry.stageName));
      const hand = make('div', 'trace-cards');
      if (entry.cards.length) {
        hand.setAttribute('role', 'group');
        hand.setAttribute('aria-label', '从左到右的出牌顺序');
      }
      const scoring = new Set((entry.scoringCards || entry.cards).map(card => card.id));
      for (const card of entry.cards) {
        const suit = game.SUITS[card.suit];
        const rank = game.rankLabel(card.rank);
        const decoration = [card.seal ? { name: '灯印', symbol: '✦' } : null, game.MARKS?.[card.mark], game.FINISHES?.[card.finish]].filter(Boolean);
        const chip = make('span', `trace-card${suit.red ? ' red' : ''}`, `${rank}${suit.symbol}${decoration.map(effect => effect.symbol).join('')}`);
        const label = [`${suit.label} ${rank}`, ...decoration.map(effect => effect.name)].join('，');
        const excluded = !scoring.has(card.id);
        chip.toggleAttribute('data-non-scoring', excluded);
        chip.title = excluded ? `${label} · 不计分` : label;
        chip.setAttribute('role', 'img');
        chip.setAttribute('aria-label', chip.title);
        hand.append(chip);
      }
      const total = make('div', 'trace-total');
      total.append(make('small', '', entry.projected ? '预演得分' : '单手得分'), make('strong', '', value(entry.score, '分')));
      heading.append(caption, hand, total);

      const list = make('ol', 'trace-steps');
      list.setAttribute('aria-label', '按触发顺序排列的结算步骤');
      const focus = make('div', 'trace-current');
      const stage = make('div', 'trace-grid');
      stage.append(list, focus);
      const nav = make('div', 'trace-navigation');
      const progress = make('span', 'trace-caption');
      progress.setAttribute('role', 'status');
      const back = control('上一步', () => setStep(active - 1, true));
      const next = control('下一步', () => setStep(active + 1, true));
      nav.append(back, progress, next);
      const detail = make('div', 'steps-view');
      detail.append(nav, stage);
      if (entry.comparison) {
        const tabs = make('div', 'inspector-tabs trace-tabs');
        const counterfactual = make('div', 'comparison-view');
        function selectTab(compare) {
          if (compare && !counterfactual.firstElementChild) {
            counterfactual.append(comparisonPanel(game, entry.comparison));
          }
          detail.hidden = compare;
          counterfactual.hidden = !compare;
          traceTab.setAttribute('aria-pressed', String(!compare));
          comparisonTab.setAttribute('aria-pressed', String(compare));
        }
        const traceTab = control('逐步结算', () => selectTab(false));
        const comparisonTab = control('配装对照', () => selectTab(true));
        comparisonTab.classList.add('build-tab');
        tabs.append(traceTab, comparisonTab);
        contents.replaceChildren(heading, tabs, detail, counterfactual);
        selectTab(false);
      } else {
        contents.replaceChildren(heading, detail);
      }

      let active = 0;
      const buttons = entry.steps.map((step, index) => {
        const row = make('li', '');
        const button = control('', () => setStep(index, false));
        button.className = `trace-step ${step.status}`;
        button.dataset.stepKind = step.kind;
        button.append(make('span', 'trace-step-index', String(index + 1).padStart(2, '0')),
          make('span', 'trace-step-title', step.label),
          make('span', `step-state ${step.status}`, stepStatus(step, entry.projected)));
        row.append(button);
        list.append(row);
        return button;
      });
      list.addEventListener('keydown', event => {
        const nextIndex = { ArrowUp: active - 1, ArrowDown: active + 1, Home: 0, End: buttons.length - 1 }[event.key];
        if (nextIndex === undefined) return;
        event.preventDefault();
        const bounded = Math.max(0, Math.min(buttons.length - 1, nextIndex));
        setStep(bounded, true);
        buttons[bounded].focus({ preventScroll: true });
      });
      setStep(0, false);

      function setStep(index, scroll) {
        const step = entry.steps[index];
        if (!step) return;
        active = index;
        for (const [i, button] of buttons.entries()) {
          button.tabIndex = i === index ? 0 : -1;
          if (i === index) button.setAttribute('aria-current', 'step');
          else button.removeAttribute('aria-current');
        }
        if (scroll) {
          const row = buttons[index];
          const relativeTop = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
          if (relativeTop < list.scrollTop) list.scrollTop = relativeTop;
          if (relativeTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = relativeTop + row.offsetHeight - list.clientHeight;
          }
        }
        const sourceOpen = Boolean(focus.querySelector('details[open]'));
        focus.replaceChildren(stepDetail(game, step, index, sourceOpen, entry));
        const focused = document.activeElement;
        back.disabled = index === 0;
        next.disabled = index === entry.steps.length - 1;
        progress.replaceChildren(
          `${index + 1} / ${entry.steps.length} 步`,
          make('span', 'sr-only', `，${step.label}，${stepStatus(step, entry.projected)}`),
        );
        if (next.disabled && focused === next) back.focus({ preventScroll: true });
        if (back.disabled && focused === back) next.focus({ preventScroll: true });
      }
    }
  }

  function catalog(container, { game }) {
    const rabbits = globalThis.BurrowRabbits;
    const propCards = globalThis.BurrowPropCards;
    const lane = { base: '底分', factor: '倍率', final: '结算分', coins: '金币' };
    const fortune = { mark: '牌纹', finish: '工艺', coins: '金币', swap: '换牌', study: '牌谱' };
    const handNames = Object.fromEntries(game.HANDS.map(hand => [hand.id, hand.name]));
    const categories = [
      {
        id: 'companions', kind: 'companion', label: '兔兔伙伴',
        source: item => `COMPANIONS.${item.id}.${item.special ? 'special' : item.seekCard ? 'seekCard' : item.seek ? 'seek' : 'points'}`,
        entries: Object.values(game.COMPANIONS), families: rabbits.families,
        price: item => item.price ?? 7, tag: (_, familyName) => familyName,
      },
      {
        id: 'sets', kind: 'set', label: '套装', source: item => item.tiers.map(tier => `SETS.${item.id}.tier${tier.pieces}`),
        entries: Object.values(game.SETS ?? {}), families: [], tag: () => '',
      },
      {
        id: 'fortunes', kind: 'fortune', label: '机务票', source: item => `useFortune.${item.id}`,
        entries: Object.values(game.FORTUNES ?? {}), families: [], price: item => item.price, tag: item => fortune[item.effect.type],
      },
      {
        id: 'planets', kind: 'planet', label: '星历牌', source: item => [`PLANETS.${item.id}.base`, `PLANETS.${item.id}.factor`],
        entries: Object.values(game.PLANETS ?? {}), families: [], price: item => item.price, tag: item => handNames[item.effect.value],
      },
      {
        id: 'marks', kind: 'mark', label: '牌纹', source: item => `MARKS.${item.id}.amount`,
        entries: Object.values(game.MARKS ?? {}), families: [], tag: item => lane[item.lane],
      },
      {
        id: 'finishes', kind: 'finish', label: '工艺', source: item => `FINISHES.${item.id}.amount`,
        entries: Object.values(game.FINISHES ?? {}), families: [], tag: item => lane[item.lane],
      },
    ].filter(category => category.entries.length);
    const byKind = new Map(categories.map(category => [category.kind, category]));
    let active = categories[0];
    let page = 0;
    const pageSize = 10;
    const tabs = make('div', 'inspector-tabs catalog-tabs');
    tabs.setAttribute('aria-label', '图鉴类别');
    const tabButtons = categories.map(category => {
      const tab = control(category.label, () => {
        active = category;
        refreshCategories();
        resetPage();
      });
      tab.dataset.catalogCategory = category.id;
      tab.setAttribute('aria-label', `${category.label}，${category.entries.length} 项`);
      tabs.append(tab);
      return tab;
    });
    const filters = make('div', 'catalog-filters');
    const searchLabel = make('label', 'trace-field');
    const search = make('input', 'utility catalog-search');
    search.type = 'search';
    search.placeholder = '如对子';
    searchLabel.append(make('span', 'trace-caption', '搜索名称或效果'), search);
    const familyLabel = make('label', 'trace-field');
    const family = make('select', 'utility');
    familyLabel.append(make('span', 'trace-caption', '流派'), family);
    filters.append(searchLabel, familyLabel);
    const count = make('p', 'trace-caption catalog-count');
    count.setAttribute('role', 'status');
    const list = make('div', 'catalog-list catalog-gallery');
    const toolbar = make('div', 'catalog-toolbar');
    const guide = make('p', 'catalog-family-guide');
    const pages = make('div', 'catalog-pagination');
    const back = control('上一页', () => { page--; renderEntries(); });
    const next = control('下一页', () => { page++; renderEntries(); });
    pages.append(back, count, next);
    toolbar.append(tabs, filters, pages);
    search.addEventListener('input', resetPage);
    family.addEventListener('change', resetPage);
    container.append(toolbar, guide, list);
    refreshCategories();
    renderEntries();

    function resetPage() {
      page = 0;
      renderEntries();
    }

    function refreshCategories() {
      for (const tab of tabButtons) tab.setAttribute('aria-pressed', String(tab.dataset.catalogCategory === active.id));
      familyLabel.hidden = !active.families.length;
      family.replaceChildren(option('', '所有流派'), ...active.families.map(group => option(group.id, group.name)));
      if (active.kind === 'companion') family.options[0].after(option('signature', '招牌伙伴'), option('mechanic', '特殊机制'));
    }

    function openLinkedEntry(kind, id) {
      const category = byKind.get(kind);
      const index = category?.entries.findIndex(entry => entry.id === id) ?? -1;
      if (index < 0) return;
      active = category;
      search.value = '';
      refreshCategories();
      page = Math.floor(index / pageSize);
      renderEntries();
      const entry = [...list.children].find(child => child.dataset.entry === id);
      if (!entry) return;
      entry.open = true;
      const summary = entry.querySelector('summary');
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'nearest' });
    }

    function setTiers(set) {
      const tiers = make('ul', 'catalog-set-tiers');
      for (const tier of set.tiers) {
        const row = make('li', 'catalog-set-tier');
        row.dataset.pieces = tier.pieces;
        row.dataset.lane = tier.lane;
        row.append(make('strong', 'catalog-set-count', tier.pieces === 3 ? '三人联动' : '双人联动'), i18n.effect(make('span', 'effect-description'), tier.description));
        tiers.append(row);
      }
      return tiers;
    }

    function setParts(set) {
      const panel = make('section', 'catalog-set-parts');
      const links = make('div', 'catalog-set-links');
      for (const id of set.pieces.companion) {
        const companion = game.COMPANIONS[id];
        if (!companion) continue;
        const link = control(companion.name, () => openLinkedEntry('companion', id));
        link.classList.add('catalog-set-link');
        link.dataset.setLinkKind = 'companion';
        link.dataset.setLinkId = id;
        links.append(link);
      }
      panel.append(make('h4', '', '套装成员'), links);
      return panel;
    }

    function setSearchTerms(set) {
      return [...set.tiers.map(tier => tier.description), ...set.pieces.companion.map(id => game.COMPANIONS[id]?.name || '')];
    }

    function appendSets(detail, kind, item) {
      if (kind === 'set') {
        detail.append(setTiers(item), setParts(item));
        return;
      }
      if (kind !== 'companion') return;
      const sets = game.setLinks?.(kind, item.id) || [];
      if (!sets.length) return;
      const panel = make('section', 'catalog-set-relations');
      panel.append(make('h4', '', '关联套装'));
      for (const set of sets) {
        const linked = control(set.name, () => openLinkedEntry('set', set.id));
        linked.classList.add('catalog-set-link');
        linked.dataset.setLinkKind = 'set';
        linked.dataset.setLinkId = set.id;
        panel.append(linked, setTiers(set));
      }
      detail.append(panel);
    }

    function renderEntries() {
      const familyNames = Object.fromEntries(active.families.map(group => [group.id, group.name]));
      const query = search.value.trim().toLowerCase();
      const filter = family.value;
      const selectedFamily = active.families.find(group => group.id === filter);
      guide.hidden = !selectedFamily;
      guide.textContent = selectedFamily?.description ?? '';
      const matches = active.entries.filter(item => {
        const group = item.family || 'original';
        const matchesFilter = !filter || filter === group || (filter === 'signature' && item.signature) || (filter === 'mechanic' && item.mechanic);
        if (!matchesFilter) return false;
        const familyName = familyNames[group] || '';
        const tag = active.tag(item, familyName) || '';
        const terms = [item.name, item.description, familyName, tag, ...cardTerms.summarize(active.kind, item)];
        if (active.kind === 'set') terms.push(...setSearchTerms(item));
        const searchText = `${terms.join(' ')}\n${terms.map(term => i18n.text(term)).join(' ')}`.toLowerCase();
        return searchText.includes(query);
      });
      const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
      page = Math.min(Math.max(0, page), pageCount - 1);
      const focused = document.activeElement;
      back.disabled = page === 0;
      next.disabled = page === pageCount - 1;
      if (focused === back && back.disabled && !next.disabled) next.focus();
      if (focused === next && next.disabled && !back.disabled) back.focus();
      count.textContent = `${matches.length} / ${active.entries.length} 项${pageCount > 1 ? ` · 第 ${page + 1} / ${pageCount} 页` : ''}`;
      list.replaceChildren();
      if (!matches.length) {
        list.append(make('p', 'modal-text', '没有符合条件的条目。'));
        return;
      }
      for (const item of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const entry = make('details', 'catalog-entry');
        entry.dataset.entry = item.id;
        entry.dataset.entryKind = active.kind;
        const summary = make('summary', 'catalog-card-front');
        const group = familyNames[item.family || 'original'];
        const price = active.price?.(item);
        const tag = item.term || active.tag(item, group);
        const printedPrice = Number.isFinite(price) ? `${price} 枚金币` : '';
        summary.title = [item.name, tag, printedPrice].filter(Boolean).join('\n');
        const cover = make('span', 'catalog-card-art');
        const front = propCards.front(active.kind, item, { lazy: true });
        const back = make('span', 'card-back catalog-card-back');
        back.hidden = true;
        back.setAttribute('aria-hidden', 'true');
        cover.id = `catalog-art-${active.kind}-${item.id}`;
        cover.append(front, back);
        const copy = make('span', 'catalog-card-copy');
        copy.append(make('strong', 'catalog-card-name', item.name));
        const meta = make('span', 'catalog-card-meta');
        if (tag) meta.append(make('span', 'catalog-card-tag', tag));
        if (printedPrice) meta.append(make('span', 'catalog-card-price', printedPrice));
        copy.append(meta);
        summary.append(cover, copy);
        const detail = make('div', 'catalog-entry-detail');
        const chips = cardTerms.chips(active.kind, item, i18n);
        if (chips) detail.append(chips);
        detail.append(i18n.effect(make('p', 'effect-description'), item.description));
        const flip = control('看牌背', () => {
          const showBack = back.hidden;
          front.hidden = showBack;
          back.hidden = !showBack;
          flip.setAttribute('aria-pressed', String(showBack));
        });
        flip.classList.add('prop-card-flip');
        flip.setAttribute('aria-controls', cover.id);
        flip.setAttribute('aria-pressed', 'false');
        detail.append(flip);
        entry.append(summary, detail);
        const source = active.source(item);
        const kind = active.kind;
        entry.addEventListener('toggle', () => {
          if (entry.open && !detail.querySelector('.source-panel')) {
            appendSets(detail, kind, item);
            detail.append(sourcePanel(game, source));
          }
        });
        list.append(entry);
      }
    }
  }

  globalThis.BurrowInspectors = { settlement, catalog };
})();
