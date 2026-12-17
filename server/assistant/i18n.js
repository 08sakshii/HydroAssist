export function makeT(templates) {
  function t(lang, key, params = {}) {
    const table = templates[lang] || {};
    const en = templates.en || {};
    let s = table[key];
    if (s === undefined) s = en[key];
    if (s === undefined) return key;
    return s.replace(/\{(\w+)\}/g, (_, k) =>
      params[k] === undefined ? `{${k}}` : String(params[k]),
    );
  }
  function hasKey(lang, key) {
    return Object.prototype.hasOwnProperty.call(templates[lang] || {}, key);
  }
  function keysOf(lang) {
    return Object.keys(templates[lang] || {});
  }
  function placeholders(str) {
    return [...String(str).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  }
  return { t, hasKey, keysOf, placeholders };
}