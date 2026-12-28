(function (global) {
  'use strict';

  // Common Tamil retail / home-goods dictionary for offline bidirectional lookup.
  // Users can always override or manually edit stored Tamil names.
  const GLOSSARY = [
    { ta: 'அரிசி', en: ['rice', 'arisi', 'ponni'] },
    { ta: 'சர்க்கரை', en: ['sugar', 'sarkarai', 'chini'] },
    { ta: 'எண்ணெய்', en: ['oil', 'ennai', 'gingelly', 'sunflower'] },
    { ta: 'உப்பு', en: ['salt', 'uppu'] },
    { ta: 'பால்', en: ['milk', 'paal'] },
    { ta: 'பருப்பு', en: ['dal', 'dhal', 'paruppu', 'lentil'] },
    { ta: 'கப்', en: ['cup', 'kappu', 'tumbler'] },
    { ta: 'தட்டு', en: ['plate', 'thattu'] },
    { ta: 'மிக்ஸி', en: ['mixer', 'mixi', 'grinder'] },
    { ta: 'மின்விசிறி', en: ['fan', 'visiri'] },
    { ta: 'விளக்கு', en: ['lamp', 'light', 'vilakku'] },
    { ta: 'மேசை', en: ['table', 'mesai'] },
    { ta: 'நாற்காலி', en: ['chair', 'narkali'] },
    { ta: 'கட்டில்', en: ['cot', 'bed', 'kattil'] },
    { ta: 'பீரோ', en: ['almirah', 'bureau', 'cupboard', 'biro'] },
    { ta: 'பாத்திரம்', en: ['vessel', 'utensil', 'paathiram'] },
    { ta: 'சோப்பு', en: ['soap', 'soppu'] },
    { ta: 'தேநீர்', en: ['tea', 'thee', 'deeneer'] },
    { ta: 'காபி', en: ['coffee', 'kaapi'] },
    { ta: 'குடம்', en: ['pot', 'kudam'] },
    { ta: 'வாளி', en: ['bucket', 'vaali'] },
    { ta: 'தண்ணீர்', en: ['water', 'thanneer'] },
    { ta: 'பூட்டு', en: ['lock', 'pootu'] },
    { ta: 'கம்பி', en: ['wire', 'rod', 'kambi'] },
    { ta: 'பித்தளை', en: ['brass', 'pithalai'] },
    { ta: 'எஃகு', en: ['steel', 'stainless'] },
    { ta: 'இரும்பு', en: ['iron', 'irumbu'] },
    { ta: 'அலுமினியம்', en: ['aluminium', 'aluminum'] }
  ];

  function normalizeText(value) {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function suggestTamilName(englishName) {
    const q = normalizeText(englishName);
    if (!q) return '';
    for (const entry of GLOSSARY) {
      if (entry.en.some(word => q === word || q.split(' ').includes(word))) {
        return entry.ta;
      }
    }
    return '';
  }

  function expandedTerms(query) {
    const q = normalizeText(query);
    if (!q) return [];
    const terms = new Set([q]);
    for (const entry of GLOSSARY) {
      const taNorm = normalizeText(entry.ta);
      if (taNorm.includes(q) || q.includes(taNorm)) {
        entry.en.forEach(w => terms.add(w));
      }
      if (entry.en.some(w => w.includes(q) || q.includes(w))) {
        terms.add(taNorm);
      }
    }
    return Array.from(terms);
  }

  function matchesBilingual(item, query, extraFields) {
    const q = normalizeText(query);
    if (!q) return true;
    const fields = [item && item.name, item && item.nameTa];
    if (Array.isArray(extraFields)) {
      for (const f of extraFields) fields.push(item && item[f]);
    }
    const haystack = fields.map(normalizeText).filter(Boolean).join(' ');
    if (!haystack) return false;
    const terms = expandedTerms(q);
    return terms.some(term => haystack.includes(term));
  }

  function displayLabel(item) {
    if (!item) return '';
    const en = String(item.name || '').trim();
    const ta = String(item.nameTa || '').trim();
    if (en && ta && normalizeText(en) !== normalizeText(ta)) {
      return en + ' / ' + ta;
    }
    return en || ta;
  }

  function findDuplicate(list, name, nameTa, excludeId) {
    const enNorm = normalizeText(name);
    const taNorm = normalizeText(nameTa);
    return (list || []).find(item => {
      if (!item || (excludeId && item.id === excludeId)) return false;
      const itemEn = normalizeText(item.name);
      const itemTa = normalizeText(item.nameTa);
      return (enNorm && (itemEn === enNorm || itemTa === enNorm)) ||
             (taNorm && (itemEn === taNorm || itemTa === taNorm));
    }) || null;
  }

  global.JKSearch = Object.freeze({
    normalizeText,
    suggestTamilName,
    matchesBilingual,
    displayLabel,
    findDuplicate,
    glossary: GLOSSARY
  });
})(window);
