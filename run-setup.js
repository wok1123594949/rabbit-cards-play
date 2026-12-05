(() => {
  'use strict';

  const modes = [
    {
      id: 'blind',
      name: '夜行列车',
      description: '8 段车程 · 24 站 · 完成后进入无尽',
    },
    {
      id: 'classic',
      name: '经典五站',
      description: '五站 · 可分支',
    },
  ];
  const glossaryTips = new WeakMap();

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function radio(name, id, value) {
    const input = element('input');
    input.type = 'radio';
    input.name = name;
    input.id = id;
    input.value = value;
    return input;
  }

  function art(name) {
    if (!globalThis.BurrowArt?.has(name)) return null;
    const image = element('img', 'run-deck-art');
    image.src = `assets/${name}.webp`;
    image.alt = '';
    image.width = 40;
    image.height = 40;
    image.addEventListener('error', () => image.remove(), { once: true });
    return image;
  }

  function deckGlossary(form, detail, game) {
    const i18n = globalThis.BurrowI18n;
    const terms = [
      ['lamplighter', 'companion', game.COMPANIONS.lamplighter],
      ['ranger', 'companion', game.COMPANIONS.ranger],
      ['scribe', 'companion', game.COMPANIONS.scribe],
      ['rain', 'mark', game.MARKS.rain],
      ['fare', 'mark', game.MARKS.fare, ['Return Fare-marked']],
      ['glazed', 'finish', game.FINISHES.glazed, ['青釉', 'Glazed', '青釉仕上げ', '청유 마감']],
      ['brushed', 'finish', game.FINISHES.brushed],
      ['gold', 'gold', { name: '金币', description: '在夜市购买伙伴、消耗牌和通行证，也可用于刷新商品。' }, ['gold', '金貨', '금화']],
      ['redraw', 'redraw', { name: '换牌', description: '用一次换牌机会，把选中的手牌换成同样数量的新牌。' },
        ['换三次牌', '換三次牌', 'redraws', 'redraw', '引き直せます']],
      ['market', 'companion', { name: '夜市', description: '达标后可进夜市，用金币招募伙伴或购买消耗牌。' }],
    ];
    const tip = element('div', 'run-deck-tooltip');
    tip.id = 'run-deck-tooltip';
    tip.hidden = true;
    tip.setAttribute('popover', 'manual');
    tip.setAttribute('role', 'tooltip');
    detail.setAttribute('data-no-i18n', '');
    form.append(tip);

    let anchor = null;
    let pinned = false;
    let hideTimer = 0;

    function dismiss(target) {
      if (!anchor || (target && anchor.contains(target))) return false;
      clearTimeout(hideTimer);
      anchor.removeAttribute('aria-describedby');
      anchor = null;
      pinned = false;
      if (tip.isConnected) tip.hidePopover?.();
      tip.hidden = true;
      return true;
    }

    function show(button, entry, tone, pin = false) {
      clearTimeout(hideTimer);
      if (anchor === button) {
        pinned ||= pin;
        return;
      }
      dismiss();
      anchor = button;
      pinned = pin;
      tip.dataset.tone = tone;
      tip.replaceChildren(element('strong', '', i18n.text(entry.name)), i18n.effect(element('span'), entry.description));
      tip.hidden = false;
      tip.showPopover?.();
      button.setAttribute('aria-describedby', tip.id);
      const origin = button.getBoundingClientRect();
      const bounds = tip.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const rightEdge = width - bounds.width - 8;
      const compact = window.innerHeight <= 340;
      const left = compact ? rightEdge : Math.max(8, Math.min(origin.left, rightEdge));
      const actions = form.querySelector('.run-setup-actions').getBoundingClientRect();
      const bottom = Math.min(window.innerHeight, actions.top) - 8;
      const below = origin.bottom + 4;
      const above = origin.top - bounds.height - 4;
      const top = below + bounds.height <= bottom ? below : Math.min(above, bottom - bounds.height);
      tip.style.left = `${left}px`;
      tip.style.top = `${Math.max(8, top)}px`;
    }

    function hideUnlessActive() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!pinned && !anchor?.matches(':hover, :focus-visible')) dismiss();
      }, 200);
    }

    glossaryTips.set(form, dismiss);
    return source => {
      dismiss();
      const localized = i18n.text(source);
      const lexemes = new Map();
      for (const [id, tone, entry, aliases = []] of terms) {
        for (const word of [i18n.text(entry.name), ...aliases]) lexemes.set(word, { id, tone, entry });
      }
      const pattern = [...lexemes.keys()].sort((a, b) => b.length - a.length)
        .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      const content = [];
      let offset = 0;
      for (const match of localized.matchAll(new RegExp(pattern, 'gu'))) {
        const word = match[0];
        const { id, tone, entry } = lexemes.get(word);
        const button = element('button', 'run-deck-term', word);
        button.type = 'button';
        button.dataset.term = id;
        button.dataset.tone = tone;
        button.addEventListener('pointerenter', event => {
          if (event.pointerType !== 'touch' && !pinned) show(button, entry, tone);
        });
        button.addEventListener('pointerleave', hideUnlessActive);
        button.addEventListener('focus', () => {
          if (button.matches(':focus-visible')) show(button, entry, tone);
        });
        button.addEventListener('blur', hideUnlessActive);
        button.addEventListener('click', () => {
          if (anchor === button && pinned) dismiss();
          else show(button, entry, tone, true);
        });
        content.push(localized.slice(offset, match.index), button);
        offset = match.index + word.length;
      }
      detail.replaceChildren(...content, localized.slice(offset));
    };
  }

  function dismissTip(container, target) {
    return glossaryTips.get(container.querySelector('#run-setup'))?.(target) ?? false;
  }

  function render(container, { game, current, completed = [], onStart, onRetry }) {
    const decks = Object.values(game.DECKS);
    const challenges = Object.values(game.CHALLENGES);
    const completedIds = new Set(completed);
    const form = element('form', 'run-setup');
    form.id = 'run-setup';

    const modeGroup = element('fieldset', 'run-section');
    modeGroup.append(element('legend', '', '选择路线'));
    const modeList = element('div', 'run-mode-list');
    const modeRadios = modes.map(mode => {
      const choice = element('label', 'run-mode-choice');
      const input = radio('run-mode', `run-mode-${mode.id}`, mode.id);
      input.checked = mode.id === 'blind';
      const copy = element('span', 'run-choice-copy');
      copy.append(element('strong', '', mode.name), element('small', '', mode.description));
      choice.append(input, copy);
      modeList.append(choice);
      input.addEventListener('change', update);
      return input;
    });
    modeGroup.append(modeList);

    const challengeGroup = element('div', 'run-challenge-group');
    challengeGroup.id = 'run-challenge-group';
    const challengeLabel = element('label', 'run-field');
    challengeLabel.htmlFor = 'run-challenge';
    const challengeSelect = element('select', 'utility');
    challengeSelect.id = 'run-challenge';
    challengeSelect.setAttribute('aria-describedby', 'run-challenge-detail');
    const noChallenge = element('option', '', '不选挑战');
    noChallenge.value = '';
    challengeSelect.append(noChallenge);
    for (const challenge of challenges) {
      const label = completedIds.has(challenge.id) ? `${challenge.name} · 已完成` : challenge.name;
      const option = element('option', '', label);
      option.value = challenge.id;
      challengeSelect.append(option);
    }
    challengeLabel.append(element('span', '', '挑战（可选）'), challengeSelect);
    const challengeDetail = element('p', 'run-detail');
    challengeDetail.id = 'run-challenge-detail';
    challengeDetail.setAttribute('aria-live', 'polite');
    challengeGroup.append(challengeLabel, challengeDetail);

    const deckSection = element('div', 'run-decks');
    const deckGroup = element('fieldset', 'run-section');
    deckGroup.id = 'run-deck-group';
    const deckLegend = element('legend', '', '选择起始牌组');
    const deckList = element('div', 'run-deck-list');
    deckList.style.setProperty('--run-deck-count', decks.length);
    const standardId = game.DECKS.standard?.id ?? decks[0].id;
    let freeDeckId = standardId;
    const deckRadios = decks.map(deck => {
      const choice = element('label', 'run-deck-choice');
      const input = radio('run-deck', `run-deck-${deck.id}`, deck.id);
      const illustration = art(deck.art);
      const copy = element('strong', '', deck.name);
      copy.title = deck.name;
      choice.append(input);
      if (illustration) choice.append(illustration);
      choice.append(copy);
      deckList.append(choice);
      input.addEventListener('change', () => {
        freeDeckId = input.value;
        update();
      });
      return input;
    });
    const deckDetail = element('p', 'run-detail');
    deckDetail.id = 'run-deck-detail';
    deckDetail.setAttribute('aria-live', 'polite');
    const journeySummary = element('div', 'run-journey-summary');
    journeySummary.hidden = true;
    deckGroup.append(deckLegend, deckList);
    deckSection.append(deckGroup, deckDetail, journeySummary);
    const describeDeck = deckGlossary(form, deckDetail, game);

    const seedLabel = element('label', 'run-field');
    seedLabel.htmlFor = 'run-seed';
    const seed = element('input', 'utility run-seed');
    seed.id = 'run-seed';
    seed.type = 'text';
    seed.maxLength = 16;
    seed.autocomplete = 'off';
    seed.spellcheck = false;
    seed.placeholder = '留空随机';
    seedLabel.append(element('span', '', '车次号（种子，可选）'), seed);
    const advanced = element('details', 'run-advanced');
    advanced.id = 'run-advanced';
    const advancedFields = element('div', 'run-advanced-fields');
    advancedFields.append(modeGroup, challengeGroup, seedLabel);
    advanced.append(element('summary', '', '进阶选项'), advancedFields);
    form.append(deckSection, advanced);

    const actions = element('div', 'modal-actions run-setup-actions');
    const start = element('button', 'button-primary', '发车');
    start.id = 'run-start';
    start.type = 'submit';
    if (!current) {
      const guide = element('button', 'button-secondary run-guide', '跟着玩一手');
      guide.id = 'run-guide';
      guide.type = 'button';
      guide.addEventListener('click', () => onStart({
        mode: 'blind', deckId: standardId, challengeId: null, tutorial: true, seed: 'NINE-EXPRESS',
      }));
      actions.append(guide);
    }
    if (typeof onRetry === 'function') {
      const retry = element('button', 'button-secondary', '重试当前牌局');
      retry.id = 'run-retry';
      retry.type = 'button';
      if (current?.seed) {
        const retryContext = element('p', 'sr-only');
        retryContext.id = 'run-retry-context';
        retryContext.textContent = [
          modes.find(mode => mode.id === current.mode)?.name || '经典五站',
          game.DECKS[current.deckId]?.name,
          game.CHALLENGES[current.challengeId]?.name,
          `车次号 ${current.seed}`,
        ].filter(Boolean).join(' · ');
        retry.setAttribute('aria-describedby', retryContext.id);
        form.append(retryContext);
      }
      retry.addEventListener('click', () => onRetry());
      actions.append(retry);
    }
    actions.append(start);
    form.append(actions);
    container.append(form);

    function selection() {
      const mode = modeRadios.find(input => input.checked).value;
      const challenge = mode === 'blind' ? game.CHALLENGES[challengeSelect.value] : null;
      const deckId = mode === 'classic' ? standardId : challenge?.deckId || freeDeckId;
      return { mode, challenge, deckId };
    }

    function update() {
      const { mode, challenge, deckId } = selection();
      challengeGroup.hidden = mode !== 'blind';
      challengeSelect.disabled = challengeGroup.hidden;
      challengeDetail.hidden = !challenge;
      challengeDetail.textContent = challenge?.description || '';
      deckGroup.disabled = mode === 'classic' || Boolean(challenge);
      deckLegend.textContent = mode === 'classic' ? '经典五站固定牌组' : challenge ? '挑战指定牌组' : '选择起始牌组';
      deckLegend.classList.toggle('sr-only', !deckGroup.disabled);
      for (const input of deckRadios) {
        input.checked = input.value === deckId;
        if (input.checked) input.setAttribute('aria-describedby', deckDetail.id);
        else input.removeAttribute('aria-describedby');
      }
      describeDeck(game.DECKS[deckId].description);
      journeySummary.replaceChildren();
      journeySummary.hidden = !globalThis.BurrowJourneyRecords?.render(journeySummary, { mode, deckId });
    }

    challengeSelect.addEventListener('change', update);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const { mode, challenge, deckId } = selection();
      const seedText = seed.value.trim().slice(0, 16);
      onStart({ mode, deckId, challengeId: challenge?.id || null, ...(seedText && { seed: seedText }) });
    });
    update();
  }

  globalThis.BurrowRunSetup = Object.freeze({ render, dismissTip });
})();
