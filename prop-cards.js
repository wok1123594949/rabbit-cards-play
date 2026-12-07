(() => {
  'use strict';

  function front(kind, entry, { className = '', lazy = false } = {}) {
    const card = document.createElement('span');
    card.className = `prop-card-face${className ? ` ${className}` : ''}`;
    card.dataset.propKind = kind;
    card.setAttribute('aria-hidden', 'true');
    const artwork = document.createElement('span');
    artwork.className = 'prop-card-window';
    const asset = globalThis.BurrowArt.forEntry(kind, entry);
    if (asset) {
      const img = document.createElement('img');
      img.className = 'prop-card-art';
      img.alt = '';
      img.draggable = false;
      if (lazy) img.loading = 'lazy';
      img.addEventListener('error', () => img.remove(), { once: true });
      img.src = `assets/${asset}.webp`;
      artwork.append(img);
    }
    card.append(artwork);
    if (entry.effect?.type === 'suit-set') {
      const suit = globalThis.Burrow.SUITS[entry.effect.value];
      card.dataset.ticketSuit = entry.effect.value;
      const badge = document.createElement('span');
      badge.className = 'prop-suit-stamp';
      badge.textContent = suit.symbol;
      card.append(badge);
    }
    return card;
  }

  globalThis.BurrowPropCards = Object.freeze({ front });
})();
