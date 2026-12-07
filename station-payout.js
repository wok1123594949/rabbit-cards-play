(() => {
  'use strict';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function line(parent, label, value, className = '') {
    const row = element('div', className);
    const amount = element('dd', '');
    amount.append(value);
    row.append(element('dt', '', label), amount);
    parent.append(row);
  }

  function render(container, { state, number, onContinue, final }) {
    const { payout, stage, score } = state;
    if (!payout) return null;

    const ticket = element('section', 'station-payout');
    const receipt = element('div', 'station-payout-ticket');
    const result = element('dl', 'station-payout-score');
    line(result, '本站得分', number.format(score), 'station-payout-scored');
    line(result, '目标分', number.format(stage.target), 'station-payout-target');

    const details = element('dl', 'station-payout-breakdown');
    const rows = [
      ['站台奖励', payout.base],
      ['剩余出牌', payout.unusedHands],
      ['利息', payout.interest],
    ];
    if (payout.bounty > 0) rows.push(['终点赏金', payout.bounty]);
    for (const [label, amount] of rows) {
      line(details, label, `${amount > 0 ? '+' : ''}${number.format(amount)}`);
    }
    if (payout.onTimeBonus > 0) {
      line(details, '准点奖金', `+${number.format(payout.onTimeBonus)}`, 'station-payout-economy');
    }
    const total = element('strong', 'station-payout-total-value', `${payout.total > 0 ? '+' : ''}${number.format(payout.total)}`);
    const earned = element('span', 'station-payout-earned');
    earned.append(total, ' ', element('span', 'station-payout-unit', '金币'));
    line(details, '本次入账', earned, 'station-payout-total');

    const action = final ? (payout.total ? '领金币 · 查看车程' : '查看车程记录') : '领金币 · 进夜市';
    const proceed = element('button', 'button-primary station-payout-continue', action);
    proceed.id = 'station-payout-continue';
    proceed.type = 'button';
    proceed.addEventListener('click', onContinue);
    receipt.append(result, details);
    ticket.append(receipt, proceed);
    container.append(ticket);
    return proceed;
  }

  globalThis.BurrowStationPayout = { render };
})();
