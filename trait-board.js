(() => {
  'use strict';

  const art = globalThis.BurrowArt;
  const i18n = globalThis.BurrowI18n;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function portrait(kind, entry, className) {
    const frame = make('span', className);
    frame.setAttribute('aria-hidden', 'true');
    const name = art.forEntry(kind, entry);
    if (name) {
      const image = make('img');
      image.src = `assets/${name}.webp`;
      image.alt = '';
      frame.append(image);
    }
    return frame;
  }

  function render(container, { game, state }) {
    const owned = new Set(state.companions);
    const entries = Object.values(game.SETS).map(set => {
      const { pieces } = game.setProgress(state, set.id);
      const active = set.tiers.some(tier => pieces >= tier.pieces);
      const status = active ? 'active' : pieces ? 'partial' : 'empty';
      return { set, pieces, active, status };
    }).sort((left, right) => Number(right.active) - Number(left.active) || right.pieces - left.pieces);

    const board = make('div', 'trait-board');
    const list = make('ul', 'trait-list');
    list.setAttribute('aria-label', '全部套装');
    const detail = make('section', 'trait-detail');
    detail.id = 'trait-detail';
    detail.setAttribute('aria-labelledby', 'trait-name');
    detail.tabIndex = 0;
    let selectedButton;

    function select(entry, button) {
      if (selectedButton === button) return;
      selectedButton?.setAttribute('aria-pressed', 'false');
      selectedButton = button;
      button.setAttribute('aria-pressed', 'true');

      const { set, pieces, active } = entry;
      detail.dataset.traitDetail = set.id;
      const title = make('h3', 'trait-name', set.name);
      title.id = 'trait-name';
      const status = make('span', 'trait-status', active ? '已点亮' : '待凑齐');
      status.toggleAttribute('data-unlocked', active);
      const heading = make('header', 'trait-detail-heading');
      heading.append(title, status);

      const members = make('ul', 'trait-members');
      members.setAttribute('aria-label', '套装成员');
      for (const id of set.pieces.companion) {
        const companion = game.COMPANIONS[id];
        const member = make('li', 'trait-member');
        const inCrew = owned.has(id);
        member.toggleAttribute('data-owned', inCrew);
        const label = make('span', 'trait-member-name', companion.name);
        const presence = make('span', 'sr-only', inCrew ? '已招募' : '未招募');
        member.append(portrait('companion', companion, 'trait-member-art'), label, presence);
        members.append(member);
      }

      const tiers = make('ul', 'trait-tiers');
      tiers.setAttribute('aria-label', '套装效果');
      for (const tier of set.tiers) {
        const row = make('li', 'trait-tier');
        const unlocked = pieces >= tier.pieces;
        row.toggleAttribute('data-unlocked', unlocked);
        const threshold = make('strong', 'trait-threshold');
        const count = make('span', '', String(tier.pieces));
        count.setAttribute('aria-hidden', 'true');
        threshold.append(count, make('span', 'sr-only', `${tier.pieces} 人`));
        const effect = i18n.effect(make('p', 'trait-effect'), tier.description);
        const availability = make('span', 'sr-only', unlocked ? '已点亮' : '待凑齐');
        row.append(threshold, effect, availability);
        tiers.append(row);
      }
      detail.replaceChildren(heading, members, tiers);
      detail.scrollTop = 0;
    }

    const buttons = entries.map(entry => {
      const { set, pieces, active, status } = entry;
      const item = make('li');
      const button = make('button', 'trait-row');
      button.type = 'button';
      button.dataset.traitId = set.id;
      button.dataset.state = status;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-controls', detail.id);
      const progress = make('span', 'trait-progress');
      const check = make('span', 'trait-check', '✓');
      check.hidden = !active;
      check.setAttribute('aria-hidden', 'true');
      progress.append(check, make('strong', '', `${pieces}/${set.pieces.companion.length}`));
      button.append(portrait('set', set, 'trait-icon'), make('span', 'trait-row-name', set.name), progress);
      button.addEventListener('click', () => select(entry, button));
      item.append(button);
      list.append(item);
      return button;
    });
    board.append(list, detail);
    container.append(board);
    if (buttons.length) select(entries[0], buttons[0]);
  }

  globalThis.BurrowTraitBoard = { render };
})();
