(() => {
  'use strict';

  const original = ['garden', 'jack', 'keeper', 'king', 'lantern', 'moon', 'queen', 'quill'];
  // Generated tile basenames. Only names backed by a finished local asset are listed.
  const generated = [
    'back-art',
    'badge-rabbit',
    'court-clubs-11',
    'court-clubs-12',
    'court-clubs-13',
    'court-diamonds-11',
    'court-diamonds-12',
    'court-diamonds-13',
    'court-hearts-11',
    'court-hearts-12',
    'court-hearts-13',
    'court-spades-11',
    'court-spades-12',
    'court-spades-13',
    'fortune-brush',
    'fortune-change',
    'fortune-ember',
    'fortune-fare',
    'fortune-gilt',
    'fortune-glaze',
    'fortune-mint',
    'fortune-note',
    'fortune-rain',
    'fortune-saffron',
    'fortune-seat',
    'item-seal',
    'pack-crossing',
    'pack-fog',
    'pack-orbit',
    'pass-scale',
    'pass-signal',
    'pass-vault',
    'planet-beacon',
    'planet-comet',
    'planet-crown',
    'planet-ember',
    'planet-mirror',
    'planet-mist',
    'planet-nest',
    'planet-orbit',
    'planet-twins',
    'rabbit-almanac',
    'rabbit-bridges',
    'rabbit-court',
    'rabbit-imprint',
    'rabbit-odds',
    'rabbit-patch',
    'rabbit-stagecraft',
    'rabbit-tails',
    'rabbit-tickets',
    'rabbit-wick',
    'scene-attic',
    'scene-flowers',
    'scene-fog',
    'scene-gate',
    'scene-ink',
    'scene-market',
    'scene-paper',
    'scene-rainboss',
    'scene-tent',
    'scene-willow',
    'table-felt',
    'ui-back',
    'ui-felt',
    'ui-paper',
    'ui-ticket',
  ];
  const finalManifest = Array.isArray(globalThis.BurrowFinalArt) ? globalThis.BurrowFinalArt : [];
  const finalArt = new Set(finalManifest.filter(name => typeof name === 'string' && /^final-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)));
  const available = new Set([...original, ...generated, ...finalArt]);
  const directCategories = new Set(['fortune', 'planet', 'pack', 'pass']);
  const namedCategories = new Set(['companion', 'mark', 'finish', 'set']);
  const courtPortraits = {
    spades: ['rabbit-bridges', 'rabbit-almanac', 'keeper'],
    hearts: ['rabbit-stagecraft', 'rabbit-court', 'king'],
    clubs: ['rabbit-patch', 'queen', 'garden'],
    diamonds: ['rabbit-tails', 'rabbit-tickets', 'lantern'],
  };

  function finishedArt(name) {
    if (finalArt.has(`${name}-v2`)) return `${name}-v2`;
    return finalArt.has(name) ? name : null;
  }

  function forEntry(category, entry) {
    if (category === 'fortune') {
      const workshop = finishedArt(`final-workshop-${entry.id.slice('fortune-'.length)}`);
      if (workshop) return workshop;
    }
    let preferred;
    if (directCategories.has(category)) preferred = `final-${entry.id}`;
    else if (namedCategories.has(category)) preferred = `final-${category}-${entry.id}`;
    else if (category === 'seal') preferred = 'final-item-seal';
    const illustration = preferred && finishedArt(preferred);
    if (illustration) return illustration;
    if (directCategories.has(category) && available.has(entry.id)) return entry.id;
    if (category === 'companion' && finalArt.has(`final-companion-${entry.art}`)) return `final-companion-${entry.art}`;
    const keys = {
      companion: entry.family && `rabbit-${entry.family}`,
      seal: 'item-seal',
    };
    const key = keys[category];
    if (available.has(key)) return key;
    return available.has(entry.art) ? entry.art : null;
  }

  function background(node, flag, property, name) {
    const hasImage = available.has(name);
    node.classList.toggle(flag, hasImage);
    if (hasImage) node.style.setProperty(property, `url("assets/${name}.webp")`);
    else node.style.removeProperty(property);
  }

  function isProp(name) {
    return available.has(name) && /^(?:final-)?(?:item|planet|fortune|workshop|pack|pass|mark|finish|set)-/.test(name);
  }

  function court(suit, rank) {
    if (rank < 11 || rank > 13) return null;
    const illustration = `court-${suit}-${rank}`;
    const silhouette = `final-${illustration}`;
    if (finalArt.has(silhouette)) return silhouette;
    if (available.has(illustration)) return illustration;
    return courtPortraits[suit]?.[rank - 11] || null;
  }

  globalThis.BurrowArt = { has: name => available.has(name), forEntry, background, isProp, court };
})();
