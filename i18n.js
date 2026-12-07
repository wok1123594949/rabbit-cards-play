(() => {
  'use strict';

  const locales = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko'];
  const columns = { en: 1, ja: 2, ko: 3 };
  const storageKey = 'rabbit-cards-locale-v1';
  const han = /\p{Script=Han}/u;
  const slot = /\{(\d+)\}/g;
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const textState = new WeakMap();
  const attributeState = new WeakMap();
  const richSources = new WeakMap();
  const excluded = 'script,style,code,pre,[data-no-i18n]';
  const attributes = ['title', 'aria-label', 'aria-description', 'placeholder', 'alt', 'content'];
  const dictionary = new Map();
  const templates = [];
  const cache = new Map();
  let fragments = null;
  let locale = 'zh-Hans';

  try {
    const saved = localStorage.getItem(storageKey);
    if (locales.includes(saved)) locale = saved;
  } catch {}

  for (const table of globalThis.BurrowMessageTables || []) {
    for (const row of table) dictionary.set(row[0].trim(), row);
  }
  for (const [key, row] of dictionary) {
    const ids = [];
    let expression = '';
    let offset = 0;
    for (const match of key.matchAll(slot)) {
      expression += escape(key.slice(offset, match.index)) + '(.+?)';
      ids.push(Number(match[1]));
      offset = match.index + match[0].length;
    }
    if (ids.length) {
      expression += escape(key.slice(offset));
      templates.push({ row, ids, pattern: new RegExp(`^${expression}$`, 's'), strength: key.replaceAll(slot, '').length });
    }
  }
  templates.sort((a, b) => b.strength - a.strength);
  const literalFragments = [...dictionary.keys()].filter(key => key.length >= 1 && key.length <= 16 && han.test(key) && !key.includes('{')).sort((a, b) => b.length - a.length);
  if (literalFragments.length) fragments = new RegExp(literalFragments.map(escape).join('|'), 'gu');

  function localText(value, depth = 0) {
    const input = String(value ?? '');
    if (locale === 'zh-Hans' || !han.test(input)) return input;
    const key = input.trim();
    if (!key) return input;
    if (depth === 0 && cache.has(input)) return cache.get(input);
    let output;
    if (locale === 'zh-Hant') {
      const map = globalThis.BurrowTraditional || {};
      output = globalThis.BurrowCrewSetHant?.[key] || map.phrases?.[key] || [...key].map(char => map.chars?.[char] || char).join('');
    } else {
      const column = columns[locale];
      output = dictionary.get(key)?.[column]?.trim();
      if (!output && depth < 5 && key.includes('\n')) output = key.split('\n').map(line => localText(line, depth + 1)).join('\n');
      if (!output && depth < 5) {
        for (const template of templates) {
          const parts = template.pattern.exec(key);
          if (!parts || !template.row[column]) continue;
          const values = Object.fromEntries(template.ids.map((id, index) => [id, localText(parts[index + 1], depth + 1)]));
          output = template.row[column].replaceAll(slot, (token, id) => values[id] ?? token);
          break;
        }
      }
      if (!output && depth < 5) {
        const parts = key.split(/(\s·\s|，|。|；|、)/u);
        if (parts.length > 1) output = parts.map((part, index) => index % 2 ? punctuation(part) : localText(part, depth + 1)).join('');
      }
      if (!output) output = fragments ? key.replace(fragments, match => dictionary.get(match)?.[column] || match) : key;
    }
    const result = input.replace(key, () => output);
    if (depth === 0) {
      if (cache.size > 1800) cache.clear();
      cache.set(input, result);
    }
    return result;
  }

  function punctuation(mark) {
    if (locale === 'ja') return mark;
    if (mark === '。') return '. ';
    if (mark === '；') return '; ';
    if (mark === '，' || mark === '、') return ', ';
    return mark;
  }

  const value = String.raw`(?:[+＋−-]\s*\d+(?:[.,]\d+)*|\d+(?:[.,]\d+)*\s*%|[×x]\s*\d+(?:[.,]\d+)*)`;
  const vocabulary = {
    base: String.raw`(?:底分|底数|底數|基礎点|基本点|基礎チップ|チップ|기본 점수|기본점|기본 칩|칩|\b(?:base points?|chips?|base score|base)\b)`,
    factor: String.raw`(?:倍率|倍数|倍數|マルチ|배율|배수|\b(?:multiplier|mult)\b)`,
    coins: String.raw`(?:金币|金幣|金貨|ゴールド|コイン|골드|코인|금화|\b(?:coins?|gold)\b)`,
    final: String.raw`(?:结算分|結算分|得分|最終スコア|最終得点|최종 점수|\b(?:final score|final points?|score)\b)`,
    condition: String.raw`(?:(?:至少|恰好|少なくとも|ちょうど|최소|정확히|\b(?:at least|exactly)\b)(?:\s*\d+\s*(?:张|張|枚|次|장|회|\bcards?\b))?|第一手|首手|上一手|下一手|最后一手|最後一手|每手|每次|仅剩|僅剩|首次|触发|觸發|全部四种花色|全部四種花色|最初の手|前の手|次の手|発動|4スートすべて|첫 핸드|이전 핸드|다음 핸드|발동|네 무늬를 모두|\b(?:first hand|last hand|next hand|previous hand|every hand|all four suits|when|each time|triggers?)\b)`,
  };
  const tones = Object.keys(vocabulary);
  const effectPattern = new RegExp([...Object.entries(vocabulary).map(([tone, words]) => {
    if (tone === 'condition') return `(?<${tone}>${words})`;
    return String.raw`(?<${tone}>(?:${words}\s*${value}|${value}\s*${words}|${words}))`;
  }), `(?<amount>${value})`].join('|'), 'giu');

  function effect(node, source) {
    richSources.set(node, source);
    node.dataset.localizedEffect = '';
    paintEffect(node, source);
    return node;
  }

  function paintEffect(node, source) {
    const text = localText(source);
    const children = [];
    let offset = 0;
    for (const match of text.matchAll(effectPattern)) {
      if (match.index > offset) children.push(document.createTextNode(text.slice(offset, match.index)));
      const token = document.createElement('span');
      token.className = 'effect-token';
      token.dataset.effectTone = tones.find(tone => match.groups[tone]) || 'amount';
      token.textContent = match[0];
      children.push(token);
      offset = match.index + match[0].length;
    }
    if (offset < text.length) children.push(document.createTextNode(text.slice(offset)));
    node.replaceChildren(...children);
  }

  function translateText(node) {
    const previous = textState.get(node);
    const source = previous?.output === node.data ? previous.source : node.data;
    const output = localText(source);
    textState.set(node, { source, output });
    if (node.data !== output) node.data = output;
  }

  function translateAttribute(node, key) {
    if (key === 'content' && !node.matches('meta[name=description]')) return;
    const value = node.getAttribute(key);
    if (value === null) return;
    let previous = attributeState.get(node);
    if (!previous) attributeState.set(node, previous = new Map());
    const entry = previous.get(key);
    const source = entry?.output === value ? entry.source : value;
    const output = localText(source);
    previous.set(key, { source, output });
    if (value !== output) node.setAttribute(key, output);
  }

  function walk(node, rebuild = false) {
    if (node.nodeType === Node.TEXT_NODE) return translateText(node);
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded)) return;
    for (const attribute of attributes) translateAttribute(node, attribute);
    if (richSources.has(node)) {
      if (rebuild) paintEffect(node, richSources.get(node));
      return;
    }
    for (const child of node.childNodes) walk(child, rebuild);
  }

  function insideExcluded(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return element?.closest(`${excluded},[data-localized-effect]`);
  }

  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (insideExcluded(change.target)) continue;
      if (change.type === 'characterData') translateText(change.target);
      else if (change.type === 'attributes') translateAttribute(change.target, change.attributeName);
      else for (const node of change.addedNodes) if (node.isConnected) walk(node);
    }
  });

  function applyLocale(next) {
    if (!locales.includes(next)) return false;
    locale = next;
    cache.clear();
    document.documentElement.lang = next;
    document.querySelector('#language').value = next;
    walk(document.documentElement, true);
    return true;
  }

  const language = document.querySelector('#language');
  applyLocale(locale);
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
  language.addEventListener('change', () => {
    if (!applyLocale(language.value)) return;
    try { localStorage.setItem(storageKey, locale); } catch {}
    document.dispatchEvent(new Event('burrowlanguagechange'));
  });

  globalThis.BurrowI18n = Object.freeze({ text: localText, effect, get locale() { return locale; } });
})();
