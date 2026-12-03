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
    return card;
  }

  globalThis.BurrowPropCards = Object.freeze({ front });
})();
