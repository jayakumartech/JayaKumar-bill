(function (global) {
  'use strict';

  // Rich offline Tamil <-> English / Tanglish retail, furniture, vessels, appliances & grocery dictionary.
  // Exact/word matches take priority over phonetic transliteration.
  const GLOSSARY = [
    // Furniture & Home
    { ta: 'பீரோ', en: ['bero', 'biro', 'bureau', 'almirah', 'cupboard', 'wardrobe'] },
    { ta: 'நாற்காலி', en: ['chair', 'narkali', 'naarkaali'] },
    { ta: 'மேசை', en: ['table', 'mesai', 'desk'] },
    { ta: 'கட்டில்', en: ['cot', 'bed', 'kattil'] },
    { ta: 'மெத்தை', en: ['mattress', 'methai', 'bedsheet'] },
    { ta: 'தலையணை', en: ['pillow', 'thalaiyanai'] },
    { ta: 'ஸ்டூல்', en: ['stool', 'stul'] },
    { ta: 'பெஞ்ச்', en: ['bench'] },
    { ta: 'சோபா', en: ['sofa', 'couch'] },
    { ta: 'கண்ணாடி', en: ['mirror', 'glass', 'kannadi'] },
    { ta: 'மர', en: ['wood', 'wooden', 'maram', 'teak'] },
    { ta: 'பிளாஸ்டிக்', en: ['plastic'] },
    { ta: 'கதவு', en: ['door', 'kathavu'] },
    { ta: 'ஜன்னல்', en: ['window', 'jannal'] },
    { ta: 'கடிகாரம்', en: ['clock', 'watch', 'kadikaram'] },
    { ta: 'பாய்', en: ['mat', 'paai'] },
    { ta: 'திரைச்சீலை', en: ['curtain'] },
    { ta: 'பூட்டு', en: ['lock', 'pootu', 'padlock'] },
    { ta: 'சாவி', en: ['key', 'saavi'] },

    // Metals & Materials
    { ta: 'பித்தளை', en: ['brass', 'pithalai', 'piththalai'] },
    { ta: 'செம்பு', en: ['copper', 'sempu', 'sembu'] },
    { ta: 'வெண்கலம்', en: ['bronze', 'venkalam'] },
    { ta: 'எஃகு', en: ['steel', 'stainless', 'ss'] },
    { ta: 'இரும்பு', en: ['iron', 'irumbu'] },
    { ta: 'அலுமினியம்', en: ['aluminium', 'aluminum', 'alumin'] },
    { ta: 'வெள்ளி', en: ['silver', 'velli'] },
    { ta: 'தங்கம்', en: ['gold', 'thangam'] },

    // Kitchen & Vessels
    { ta: 'பாத்திரம்', en: ['vessel', 'vessels', 'utensil', 'utensils', 'paathiram', 'pathiram'] },
    { ta: 'குக்கர்', en: ['cooker', 'pressurecooker'] },
    { ta: 'தட்டு', en: ['plate', 'thattu', 'dish'] },
    { ta: 'கப்', en: ['cup', 'kappu', 'mug'] },
    { ta: 'டம்ளர்', en: ['tumbler', 'tambler'] },
    { ta: 'குடம்', en: ['pot', 'kudam', 'kalash'] },
    { ta: 'பானை', en: ['panai', 'matka', 'handi'] },
    { ta: 'கடாய்', en: ['kadai', 'kadhai', 'wok'] },
    { ta: 'வாணலி', en: ['vaanali', 'pan', 'frypan', 'tawa', 'dosa'] },
    { ta: 'கரண்டி', en: ['ladle', 'karandi', 'spoon', 'spoons'] },
    { ta: 'கத்தி', en: ['knife', 'kathi'] },
    { ta: 'வடிதட்டு', en: ['strainer', 'sieve'] },
    { ta: 'டிபன்', en: ['tiffin', 'tiffen', 'dabba', 'lunchbox'] },
    { ta: 'டப்பா', en: ['box', 'container', 'jar', 'tin', 'dabba'] },
    { ta: 'பாட்டில்', en: ['bottle', 'flask', 'thermos'] },
    { ta: 'வாளி', en: ['bucket', 'vaali'] },
    { ta: 'விளக்கு', en: ['lamp', 'light', 'vilakku', 'diya', 'kamatchi'] },
    { ta: 'குத்துவிளக்கு', en: ['kuthuvilakku', 'deepam'] },
    { ta: 'அடுப்பு', en: ['stove', 'aduppu', 'burner', 'gas'] },
    { ta: 'பூஜை', en: ['pooja', 'puja', 'poojai'] },
    { ta: 'மணி', en: ['bell', 'mani'] },
    { ta: 'தூக்கு', en: ['carrier', 'thooku'] },

    // Appliances & Electronics
    { ta: 'மிக்ஸி', en: ['mixi', 'mixie'] },
    { ta: 'மிக்சர்', en: ['mixer'] },
    { ta: 'கிரைண்டர்', en: ['grinder', 'wetgrinder'] },
    { ta: 'மின்விசிறி', en: ['fan', 'visiri', 'ceilingfan', 'tablefan'] },
    { ta: 'பிரிட்ஜ்', en: ['fridge', 'refrigerator'] },
    { ta: 'வாஷிங் மெஷின்', en: ['washingmachine'] },
    { ta: 'டிவி', en: ['tv', 'television'] },
    { ta: 'ஏசி', en: ['ac', 'airconditioner'] },
    { ta: 'ஹீட்டர்', en: ['heater', 'geyser'] },
    { ta: 'கெட்டில்', en: ['kettle'] },
    { ta: 'டோஸ்டர்', en: ['toaster'] },
    { ta: 'இஸ்திரி பெட்டி', en: ['ironbox'] },
    { ta: 'மிக்ஸர்', en: ['blender'] },
    { ta: 'கம்பி', en: ['wire', 'rod', 'kambi', 'cable'] },
    { ta: 'சுவிட்ச்', en: ['switch'] },
    { ta: 'பல்ப்', en: ['bulb', 'led'] },
    { ta: 'சார்ஜர்', en: ['charger'] },
    { ta: 'பேட்டரி', en: ['battery'] },

    // Sizes / Qualities / Colors
    { ta: 'பெரிய', en: ['big', 'large', 'periya', 'jumbo'] },
    { ta: 'சிறிய', en: ['small', 'siriya', 'mini', 'chinna'] },
    { ta: 'நடுத்தர', en: ['medium', 'mid'] },
    { ta: 'புதிய', en: ['new', 'puthiya'] },
    { ta: 'கனமான', en: ['heavy', 'thick'] },
    { ta: 'அசல்', en: ['original', 'pure'] },
    { ta: 'செட்', en: ['set'] },

    // Groceries & Daily Needs
    { ta: 'அரிசி', en: ['rice', 'arisi', 'ponni', 'basmati'] },
    { ta: 'சர்க்கரை', en: ['sugar', 'sarkarai', 'chini'] },
    { ta: 'வெல்லம்', en: ['jaggery', 'vellam'] },
    { ta: 'எண்ணெய்', en: ['oil', 'ennai', 'gingelly', 'sunflower', 'coconut'] },
    { ta: 'நெய்', en: ['ghee', 'ney'] },
    { ta: 'உப்பு', en: ['salt', 'uppu'] },
    { ta: 'பால்', en: ['milk', 'paal'] },
    { ta: 'தயிர்', en: ['curd', 'thayir'] },
    { ta: 'பருப்பு', en: ['dal', 'dhal', 'paruppu', 'lentil'] },
    { ta: 'கோதுமை', en: ['wheat', 'kothumai', 'atta'] },
    { ta: 'ரவை', en: ['rava', 'sooji'] },
    { ta: 'மிளகாய்', en: ['chilli', 'chili', 'milagai'] },
    { ta: 'மஞ்சள்', en: ['turmeric', 'manjal'] },
    { ta: 'மிளகு', en: ['pepper', 'milagu'] },
    { ta: 'புளி', en: ['tamarind', 'puli'] },
    { ta: 'தண்ணீர்', en: ['water', 'thanneer', 'thanni'] },
    { ta: 'தேநீர்', en: ['tea', 'thee', 'deeneer'] },
    { ta: 'காபி', en: ['coffee', 'kaapi'] },
    { ta: 'சோப்பு', en: ['soap', 'soppu'] },
    { ta: 'தூள்', en: ['powder', 'thool'] },
    { ta: 'ஷாம்பூ', en: ['shampoo'] },
    { ta: 'பை', en: ['bag', 'pai', 'cover'] },

    // Common Retail People / Terms
    { ta: 'குமார்', en: ['kumar'] },
    { ta: 'முருகன்', en: ['murugan'] },
    { ta: 'செல்வம்', en: ['selvam'] },
    { ta: 'சுரேஷ்', en: ['suresh'] },
    { ta: 'ரமேஷ்', en: ['ramesh'] },
    { ta: 'கார்த்திக்', en: ['karthik', 'karthick'] },
    { ta: 'பிரியா', en: ['priya'] },
    { ta: 'லட்சுமி', en: ['lakshmi', 'laxmi'] },
    { ta: 'ராஜா', en: ['raja'] },
    { ta: 'விஜய்', en: ['vijay'] },
    { ta: 'அருண்', en: ['arun'] },
    { ta: 'மணி', en: ['mani'] },
    { ta: 'கடை', en: ['shop', 'store', 'kadai'] },
    { ta: 'பில்', en: ['bill', 'invoice'] },
    { ta: 'சேவை', en: ['service'] },
    { ta: 'பழுது', en: ['repair'] }
  ];

  // Build fast lowercase lookup map from glossary
  const WORD_MAP = new Map();
  for (const entry of GLOSSARY) {
    for (const w of entry.en) {
      if (!WORD_MAP.has(w)) WORD_MAP.set(w, entry.ta);
    }
  }

  // Tamil Unicode tables for lightweight offline phonetic transliteration fallback
  const VOWELS = [
    ['aa', 'ஆ', 'ா'], ['ai', 'ஐ', 'ை'], ['au', 'ஔ', 'ௌ'], ['ee', 'ஈ', 'ீ'],
    ['ii', 'ஈ', 'ீ'], ['oo', 'ஊ', 'ூ'], ['uu', 'ஊ', 'ூ'], ['ou', 'ஔ', 'ௌ'],
    ['ae', 'ஏ', 'ே'], ['oa', 'ஓ', 'ோ'],
    ['a', 'அ', ''], ['i', 'இ', 'ி'], ['u', 'உ', 'ு'], ['e', 'எ', 'ெ'], ['o', 'ஒ', 'ொ']
  ];

  const CONSONANTS = [
    ['nch', 'ஞ்ச்'], ['ng', 'ங்'], ['nj', 'ஞ்'], ['nd', 'ந்த்'], ['nt', 'ந்த்'],
    ['zh', 'ழ்'], ['sh', 'ஷ்'], ['th', 'த்'], ['dh', 'த்'], ['ch', 'ச்'],
    ['kh', 'க்'], ['gh', 'க்'], ['ph', 'ப்'], ['bh', 'ப்'], ['ck', 'க்'],
    ['k', 'க்'], ['g', 'க்'], ['c', 'க்'], ['q', 'க்'],
    ['j', 'ஜ்'], ['s', 'ஸ்'], ['t', 'ட்'], ['d', 'ட்'],
    ['n', 'ன்'], ['p', 'ப்'], ['b', 'ப்'], ['f', 'ஃப்'],
    ['m', 'ம்'], ['y', 'ய்'], ['r', 'ர்'], ['l', 'ல்'],
    ['v', 'வ்'], ['w', 'வ்'], ['z', 'ஸ்'], ['h', 'ஹ்'], ['x', 'க்ஸ்']
  ];

  function isTamilText(str) {
    return /[\u0B80-\u0BFF]/.test(str);
  }

  function transliterateWord(rawWord) {
    const word = String(rawWord || '').toLowerCase();
    if (!word || !/^[a-z]+$/.test(word)) return rawWord;

    let i = 0;
    let out = '';
    while (i < word.length) {
      let matched = false;
      // Try consonant cluster first
      for (const [latin, taPulli] of CONSONANTS) {
        if (word.startsWith(latin, i)) {
          const base = taPulli.slice(0, -1); // strip pulli '்' if vowel follows
          const nextIdx = i + latin.length;
          // Handle 'ck' / 'c' before e/i softly
          let vowelFound = false;
          for (const [vLatin, , vSign] of VOWELS) {
            if (word.startsWith(vLatin, nextIdx)) {
              out += (latin === 'f' ? 'ஃப' : base) + vSign;
              i = nextIdx + vLatin.length;
              vowelFound = true;
              break;
            }
          }
          if (!vowelFound) {
            // Double letter or word end: keep pulli, except single 'r' at end of loan words like cooker -> குக்கர்
            out += taPulli;
            i = nextIdx;
          }
          matched = true;
          break;
        }
      }
      if (matched) continue;

      // Try standalone vowel
      for (const [vLatin, vInd] of VOWELS) {
        if (word.startsWith(vLatin, i)) {
          out += vInd;
          i += vLatin.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out += word[i];
        i += 1;
      }
    }
    return out;
  }

  function transliterateToTamil(text) {
    const raw = String(text ?? '').trim();
    if (!raw || isTamilText(raw)) return raw;
    return raw.split(/(\s+)/).map(tok => {
      if (!tok.trim()) return tok;
      const clean = tok.toLowerCase().replace(/[^a-z]/g, '');
      if (!clean) return tok;
      if (WORD_MAP.has(clean)) return WORD_MAP.get(clean);
      return transliterateWord(clean);
    }).join('');
  }

  function normalizeText(value) {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function suggestTamilName(englishName) {
    const raw = String(englishName ?? '').trim();
    if (!raw) return '';
    if (isTamilText(raw)) return raw;
    const q = normalizeText(raw);

    // 1. Exact full phrase match in glossary
    if (WORD_MAP.has(q)) return WORD_MAP.get(q);

    // 2. Word-by-word glossary lookup + phonetic transliteration fallback
    const tokens = raw.split(/(\s+|-|\/)/);
    const converted = tokens.map(tok => {
      if (!tok || /^(\s+|-|\/)$/.test(tok)) return tok;
      if (isTamilText(tok)) return tok;
      const lower = tok.toLowerCase();
      // Preserve pure numbers / units like 5L, 2kg, 500ml
      if (/^\d+[a-z]{0,2}$/.test(lower)) return tok;
      const clean = lower.replace(/[^a-z]/g, '');
      if (!clean) return tok;
      if (WORD_MAP.has(clean)) return WORD_MAP.get(clean);
      // Singular fallback (e.g. chairs -> chair)
      if (clean.length > 3 && clean.endsWith('s') && WORD_MAP.has(clean.slice(0, -1))) {
        return WORD_MAP.get(clean.slice(0, -1));
      }
      return transliterateWord(clean);
    }).join('').replace(/\s+/g, ' ').trim();

    return converted;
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
    transliterateToTamil,
    matchesBilingual,
    displayLabel,
    findDuplicate,
    glossary: GLOSSARY
  });
})(window);
