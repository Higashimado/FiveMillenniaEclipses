/**
 * atlas.js — the light-atlas front-end.
 *
 * Owns: record markers (seal divIcons), the floating library, the fisheye
 * lizhou (era ribbon + draggable filter window), and the time-scrub that
 * moves TimeState. One shared `state` drives map, library and timeline.
 *
 * Reuses: the map (window.appMap), EclipseCtl (contact curves), EclipseLoader
 * (event index), TimeState, I18n, and Seal (js/seal.js) for civ identity.
 */

const Atlas = (() => {
  'use strict';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const cssvar = (n) => getComputedStyle(document.body).getPropertyValue(n).trim();

  // TimeState is a lexical global (time.js does NOT attach it to window), so
  // guard on the binding itself — `window.TimeState` would be undefined.
  const TS = typeof TimeState !== 'undefined' ? TimeState : null;

  // ---- Year Domain / Service Window (−3000 … 1999) ----

  const Y0 = -3000,
    Y1 = 1999,
    SPAN = Y1 - Y0;
  const normYear = (y) => (y - Y0) / SPAN;

  // ---- Which Seals A Zoom Shows ----

  // Room a seal takes with its count, in px; two seals nearer than this both ways would touch.
  const SEAL_W = 36,
    SEAL_H = 31;
  const FACE = 0.6; // of that room, what the seal takes without its count
  const LAP = 0.45; // the same for a major city deep in records
  const DEEP = 20; // records that make a site one of the standing ones
  const NEAR_HOME = 80; // px from a civilization's best recorded site

  // Two-box hysteresis: build a marker within VIEW_MARGIN of the view, destroy it only past
  // EVICT_MARGIN, so a pan that crosses the admit edge and back reuses the DOM. Fractions of
  // the view's own width/height, per side.
  const VIEW_MARGIN = 0.6;
  const EVICT_MARGIN = 1.2;

  // A seal fades out over this long before its marker is removed; the same duration
  // is set on .rec-mk in css/app.css and the two must stay in step.
  const FADE_MS = 200;

  // Importance weights. `significance` is sparse, so derive a composite that also
  // protects rare civs (geographic diversity) and rewards multi-vantage events (yishi-duozheng,
  // one event witnessed from several places), the project's core value.
  const SIG_W = { landmark: 1000, notable: 400 };
  const CONF_W = { certain: 100, likely: 40, candidate: 10 };
  const rarityW = (c) => (c < 5 ? 260 : c < 20 ? 140 : c < 60 ? 70 : c < 200 ? 25 : 0);

  // deterministic [0,1) tie-breaker from record id — stable across redraws,
  // so the same view never flickers between equal-scored records.
  function jitter(id) {
    let h = 2166136261;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 100000) / 100000;
  }

  function computeImp(r, civCount, vantage) {
    const corrob = Math.min((vantage - 1) * 25, 100);
    return (SIG_W[r.sig] || 0) + (CONF_W[r.conf] || 0) + rarityW(civCount) + corrob + jitter(r.id);
  }

  // Stack depth as a coarse tier, for the ranking of sites only. Capped below SIG_W.landmark.
  const depthW = (n) => Math.min(Math.floor(Math.log2(Math.max(1, n))) * 80, 320);

  // ---- Locale-Scoped Era Ribbons ----

  // Each era is [name, start, end), in astronomical years.
  const bce = (n) => 1 - n;
  const RIBBONS = {
    'zh-Hans': {
      fam: '中国朝代',
      eras: [
        ['夏', bce(2070), bce(1600)],
        ['商', bce(1600), bce(1046)],
        ['周', bce(1046), bce(255)],
        ['秦', bce(255), bce(206)],
        ['汉', bce(206), 220],
        ['三国', 220, 265],
        ['晋', 265, 420],
        ['南北朝', 420, 589],
        ['隋', 589, 618],
        ['唐', 618, 907],
        ['五代', 907, 960],
        ['宋', 960, 1279],
        ['元', 1271, 1368],
        ['明', 1368, 1644],
        ['清', 1636, 1912],
        ['近现代', 1912, 2000],
      ],
    },
    'zh-Hant': {
      fam: '中國朝代',
      eras: [
        ['夏', bce(2070), bce(1600)],
        ['商', bce(1600), bce(1046)],
        ['周', bce(1046), bce(255)],
        ['秦', bce(255), bce(206)],
        ['漢', bce(206), 220],
        ['三國', 220, 265],
        ['晉', 265, 420],
        ['南北朝', 420, 589],
        ['隋', 589, 618],
        ['唐', 618, 907],
        ['五代', 907, 960],
        ['宋', 960, 1279],
        ['元', 1271, 1368],
        ['明', 1368, 1644],
        ['清', 1636, 1912],
        ['近現代', 1912, 2000],
      ],
    },
    ja: {
      fam: '日本時代',
      eras: [
        ['弥生', bce(930), 250],
        ['古墳', 250, 592],
        ['飛鳥', 592, 710],
        ['奈良', 710, 794],
        ['平安', 794, 1185],
        ['鎌倉', 1185, 1333],
        ['建武新政', 1333, 1336],
        ['室町', 1336, 1573],
        ['安土桃山', 1573, 1603],
        ['江戸', 1603, 1868],
        ['近代', 1868, 2000],
      ],
    },
    en: {
      fam: 'Western periods',
      eras: [
        ['Antiquity', bce(800), 476],
        ['Middle Ages', 476, 1400],
        ['Renaissance', 1400, 1600],
        ['Enlightenment', 1600, 1789],
        ['Industrial', 1789, 1914],
        ['Modern', 1914, 2000],
      ],
    },
    fr: {
      fam: 'Périodes occidentales',
      eras: [
        ['Antiquité', bce(800), 476],
        ['Moyen Âge', 476, 1400],
        ['Renaissance', 1400, 1600],
        ['Lumières', 1600, 1789],
        ['Industrielle', 1789, 1914],
        ['Moderne', 1914, 2000],
      ],
    },
    es: {
      fam: 'Periodos occidentales',
      eras: [
        ['Antigüedad', bce(800), 476],
        ['Edad Media', 476, 1400],
        ['Renacimiento', 1400, 1600],
        ['Ilustración', 1600, 1789],
        ['Industrial', 1789, 1914],
        ['Moderno', 1914, 2000],
      ],
    },
    it: {
      fam: 'Periodi occidentali',
      eras: [
        ['Antichità', bce(800), 476],
        ['Medioevo', 476, 1400],
        ['Rinascimento', 1400, 1600],
        ['Illuminismo', 1600, 1789],
        ['Industriale', 1789, 1914],
        ['Moderno', 1914, 2000],
      ],
    },
  };

  const isZh = (l) => l.indexOf('zh') === 0;

  // Global i18n lookup; atlas.* keys live in data/i18n/<locale>/ui.json,
  // missing keys fall back to zh-Hans. Same guard as event-panel.js.
  const T = (k, p) => (typeof I18n !== 'undefined' ? I18n.t(k, p) : k);

  // ---- Highlight The Phenomenon Phrase ----

  // A mark covers the term only, never a leading article ("the eclipse" lights from "eclipse").
  // Patterns spell word characters \p{L}, never \w, which is ASCII-only and misses "éclipse".
  // A hedged kind ("an almost total eclipse") keeps its adjective dark; only the noun lights.
  const LATIN_HEDGE =
    '(?<!(?:almost|nearly|near|virtually|practically|presque|pratiquement|quasi|casi|' +
    'prácticamente|praticamente|bijna|nahezu|fast)[\\s-])';
  const KIND_BEFORE =
    '(?:' +
    LATIN_HEDGE +
    '(?:total(?:e[ns]?)?|partial|partiell\\p{L}*|partiële|annular|central|ringförmig\\p{L}*|' +
    'gedeeltelijke|ringvormige|volledige)\\s+)?';
  const KIND_AFTER =
    '(?:\\s+(?:total(?:e[ns]?|i)?|partiel\\p{L}*|parzial\\p{L}*|parcial\\p{L}*|annulaires?|' +
    'anular\\p{L}*|annular|central\\p{L}*))?(?!\\p{L})';

  // English sets the body as an adjective between the kind and the noun ("total solar
  // eclipse"), so the body word joins the term there, or the mark stops at "eclipse".
  const LATIN_ECLIPSE = [
    KIND_BEFORE +
      '(?:(?:solar|lunar)\\s+)?' +
      '(?:(?:zons?|maans?)?[eé]cc?l[iy]ps\\p{L}*|ekl[iy]ps\\p{L}*|ecc?liss\\p{L}*|' +
      'obscurat\\p{L}*|deliqui\\p{L}*)' +
      KIND_AFTER +
      '(?:(?:\\s+(?:de|del|della|di|du|des|of|la|le|el|il|the)){0,2}\\s*' +
      '(?:sol\\p{L}*|lun\\p{L}*|soleil|lune|moon|sun)' +
      KIND_AFTER +
      // A coordinated second body ("eclipse of the sun or moon") belongs to the same term.
      '(?:\\s+(?:or|and|ou|et|o|y|e|od)(?:\\s+(?:de|del|della|di|du|des|la|le|el|il|the))?\\s+' +
      '(?:sol\\p{L}*|lun\\p{L}*|soleil|lune|moon|sun)(?!\\p{L}))?' +
      ')?',
    // Dutch and German close the body into one compound (zonsverduistering, Sonnenfinsternis),
    // so the whole word is the term. The Dutch vowel run is loose on purpose: period type
    // sets "verduustering" and "verduietering" often enough to matter.
    KIND_BEFORE + '\\p{L}*verdu[ius]{1,2}e?ter\\p{L}*',
    KIND_BEFORE + '(?:\\p{L}*finsterni(?:ss|ß|s)\\p{L}*|verfinster\\p{L}*)',
    // Totality in every tongue the corpus reports it in. "grootste" alone is an ordinary
    // adjective and lights only with the phase noun it qualifies.
    LATIN_HEDGE + '(?:totalit\\p{L}*|totalidad\\p{L}*)',
    'grootste\\s+(?:phase|fase)',
  ];

  const DATE_RI = '(?<![0-9０-９〇零一二三四五六七八九十廿卅]\\s*)';

  const ECLIPSE_WORDS = [
    // The term stops at the verb: in 日有食之、既 (there was an eclipse of it; 既 opens a new
    // clause) neither the object pronoun 之 nor the clause marker 既 belongs to the mark.
    // DATE_RI keeps a day-number's own 日 from opening the eclipse word that follows it.
    DATE_RI + '日月[食蝕蚀]|[日月][有亦]?[食蝕蚀]',
    'nisshoku|il-sik|nhật thực|yuè shí|rì yǒu shí|hi ni shoku',
    'khusif\\p{L}*|ἐξελείφθη|νὺξ ἐγένετο|ἔκλειψ\\p{L}*|ἐκλείψ\\p{L}*',
    // Arabic kasafa / khasafa with whatever vowel points the transcription carries.
    '[\\p{L}\\p{M}]*[كخ]\\p{M}*س\\p{M}*و?\\p{M}*ف[\\p{L}\\p{M}]*',
    ...LATIN_ECLIPSE,
    'attal\\p{L}*|AN\\.MI|dies\\s+quasi\\s+nox',
    // Latin chronicles: Solis facta defectio (an eclipse of the Sun took place), sol et luna
    // defecerunt (Sun and Moon failed), luna fuscatur (the Moon is darkened).
    '(?<!\\p{L})(?:defecti\\p{L}*|defec(?:it|erunt)|defici\\p{L}*|fuscat\\p{L}*)',
  ];

  // Bare 蝕/蚀 (eclipse-graph variants) lights only on a line whose phenomenon is already an
  // eclipse; elsewhere the graph can belong to an unrelated formula. Order the two-graph term
  // ahead of it in the alternation, and let CJK_HEDGE_WORDS reach past one character for a hedge.
  const CJK_HEDGE_WORDS =
    '(?:近乎|[几幾]近|[几幾]乎|接近|[将將]近|近[于於]|[几幾][与與]|ほぼ|ほとんど|' + '非|不是|不若|不像|未[达達])';

  // 不知有日食者 (those unaware there was an eclipse) speaks of people, not of the eclipse
  // seen, so the clause 有日食者 stays dark.
  const CJK_HEDGE = '(?<!' + CJK_HEDGE_WORDS + '[日月]?)(?<!有(?=[日月][食蚀蝕]者))';
  const CJK_HEDGE_AFTER = '(?![日月]?[食蚀蝕]?に近[いかく])';
  const ECLIPSE_BARE = ['薄[食蝕蚀]', '(?<!' + CJK_HEDGE_WORDS + '[日月]?(?:皆既|金[環环]|[全偏环環])[日月]?)[蝕蚀]'];

  // Transients: the nouns name the object, the verbs name the approach. 守/入/合/會 (ordinary
  // prose otherwise) light only when the line's phenomenon is an approach; never widen this
  // group to eclipse lines, where those characters are not what the entry records.
  const TRANSIENT_NOUNS =
    '客星|彗星|孛星|星孛|彗孛|妖星|[長长]星|流星|(?<!\\p{L})(?:stella\\s+)?com[eè]t\\p{L}*(?:\\s+sidus)?';

  // Star and body names as regex alternations, filled by setStarNames; until then the gated
  // verbs match nothing. `pre` drops one-character asterisms such as 人 (Man), too common a
  // word to vouch for the verb after it.
  const STAR = { cjk: '(?!)', pre: '(?!)', latin: '(?!)' };

  // 入 (enter) and 合 (join) light only next to a star or body, as in 太白入房 (Venus entered
  // Fang). 會稽山 (Mount Kuaiji) stays dark, and so does 兵入 (troops enter) of an omen; 曰入
  // (says entered) quotes the verb and lights.
  const _cjkVerbs = () => [
    // A two-graph verb lights whole, as the same word does in a translation; the 守 (keep) of
    // an office, as in 太守 (governor), stays dark.
    '[凌侵冲衝干]犯|掩[食蝕蚀蔽]|留守|逼近|接近|[犯掩]|(?<![太郡])守(?![将將]作)',
    '(?<!兵)[移進进]入(?=' + STAR.cjk + ')',
    // 月食熒惑 (the Moon ate Mars) records an occultation: only 食 (eat) is the verb.
    '(?<=[日月])[食蝕蚀](?=' + STAR.cjk + ')',
    '(?<![兵出])(?<=' + STAR.pre + ')[入聚合會会]',
    '(?<![兵出])[入聚合會会](?=[于於]?(?:' + STAR.cjk + '))',
    '(?<=[曰云謂谓])入',
    // A Latin-script source names the conjunction or occultation by its noun.
    '(?<!\\p{L})(?:conjonctions?|conjunctions?|coniunct\\p{L}*|occult\\p{L}*)(?!\\p{L})',
  ];

  // The CJK kinds and contacts of an eclipse — e.g. 食甚 (greatest eclipse) — as newspapers
  // and translations name them. Every 食 slot also takes 蝕/蚀 (variant graphs); a kind compound
  // precedes the bare contacts so each lights whole. XIANG skips 相 (aspect) as in 食相并 (joined).
  const XIANG = '相(?![同似当當反近符并並])';
  const CJK_CONTACT = [
    CJK_HEDGE + '(?:皆既|金[環环]|部分|半影|[全偏环環])[日月]?[食蚀蝕](?:' + XIANG + '|期|[帯帶带])?' + CJK_HEDGE_AFTER,
    CJK_HEDGE + '(?:' + DATE_RI + '日月|[日月](?:[全偏环環]|[有亦]|[当當])?)[食蚀蝕]' + CJK_HEDGE_AFTER,
    CJK_HEDGE + '皆既' + CJK_HEDGE_AFTER,
    '[食蚀蝕](?:[甚既]|' + XIANG + ')|初[亏虧食蚀蝕]|[复復][圆圓円]|(?<![生新而])生光(?!芒)',
  ];

  // ---- Highlight The Matching Term In A Translation ----

  // The classical forms above (bare 蝕 (eclipse graph), bare approach verbs) would light
  // ordinary words in a translation, which is modern prose, so this vocabulary is its own.
  const TRANS_ECLIPSE_WORDS = [...CJK_CONTACT, ...LATIN_ECLIPSE];

  // Bare 守 (keep station) lights only right after the star that keeps it. Bare 犯 (trespass)
  // stays lit: modern prose has no neutral reading of it on a transient line.
  const TRANS_OCCULT_WORDS = [
    '[掩凌侵冲衝干]犯|犯|逼近|留守|(?<=星)守|掩食|掩[蔽入没过過]|接近|侵犯|掩蔽|掩[っいう]|留ま(?:っ[たて]|り|る)',
    '(?<!\\p{L})(?:approach\\p{L}*|occult\\p{L}*|kept\\s+station|invaded|trespass\\p{L}*|linger\\p{L}*)(?!\\p{L})',
    '(?<!\\p{L})(?:approch\\p{L}*|rest(?:ée?s?|a)|occult\\p{L}*|envahi\\p{L}*|empiét\\p{L}*)(?!\\p{L})',
    '(?<!\\p{L})(?:acerc\\p{L}*|permaneci\\p{L}*|ocult\\p{L}*|invadi\\p{L}*)(?!\\p{L})',
    '(?<!\\p{L})(?:avvicin\\p{L}*|rimast[aoie]|occult\\p{L}*|invas[aoie])(?!\\p{L})',
  ];

  // The entering and gathering verbs light only next to a star or body name, as "entered
  // Fang" does; an omen's troops entering stay dark, and a verb quoted as a word lights, as
  // 'said "entered"' does.
  const _latinVerb = (verb) =>
    '(?<!\\p{L})(?:' +
    verb +
    ")(?=(?:(?:\\s+|(?<='))(?:into|in|at|with|the|dans|en|avec|la|le|les|l|el|los|las|con|nella|nel|nello|negli|nelle|il|lo|gli|a|à|al|alla|de|di|du|des|del|della|all|both|tous|toutes|ensemble|todos|todas|juntos|tutti|tutte|insieme|space|area|between|great|star|stars|determinative|of|espace|entre|grande?|mayor|maggiore|enclosure|enceinte|recinto|étoile|espacio|estrella|spazio|tra|fra|stella)(?!\\p{L})'?){0,5}\\s*(?:" +
    STAR.latin +
    ')(?!\\p{L}))|(?<=[«“"]\\s?)(?:' +
    verb +
    ')(?=\\s?[»”"])';

  const _gatherWords = () => [
    // The mark is the verb alone, as in the source line: 于 (at) after it and 皆 (all) before
    // it stay dark. A bare 入 (enter), 守 (keep) or 掩 (cover) needs the name right after it.
    '(?<!兵[将將马馬]?)(?:[移進进]入|[会會]聚(?=[于於])|[合聚会會](?=[于於]))(?=[于於]?(?:' + STAR.cjk + '))',
    '(?<!兵[将將马馬]?)(?<![没沒切深嵌陷隐隱侵抛拋])[入守](?=' + STAR.pre + ')',
    '掩星|掩(?=行?(?:' + STAR.cjk + '))|(?<=[为為]月亮所)掩',
    '(?<=[说說説曰]「?)移入',
    '(?<=' + STAR.pre + ')(?:[会會]合|俱[会會])',
    '(?<!兵[がは][^、。]{0,8})(?<=(?:' + STAR.cjk + ')(?:の間)?[にへ])入(?:っ[たて]|り|る)',
    // A part of the asterism may stand between its name and the verb, as in 南斗魁に (into the
    // Dipper bowl); a star passing behind or below a disc enters nothing and stays dark.
    '(?<!兵[がは][^、。]{0,8})(?<=(?:' + STAR.pre + ')[^、。にへが「」上下後縁側輪]{1,7}[にへ])入(?:っ[たて]|り|る)',
    '入る(?=と)',
    '(?<=(?:' + STAR.cjk + ')[でにと])会合',
    // The conjunction itself lights wherever it is named: 相合 (conjoin) and 会合 (meet), the
    // Japanese 合 (conjunction) as noun or verb stem, and the noun in the Latin-script locales.
    '相合|[会會]合',
    '(?<=[のでが])合(?=[。、とにでがは])',
    '(?<![りいし])合(?=にな|とな|すれ|した)',
    '(?<!\\p{L})(?:conjunctions?|conjonctions?|conjunci(?:ón|ones)|congiunzion[ei])(?!\\p{L})',
    _latinVerb('enter(?:ed|s|ing)?|massed'),
    _latinVerb('entr(?:ée?s?|a|èrent)|mass(?:ée?s?|èrent)|rassembl\\p{L}*'),
    _latinVerb('entr(?:ó|aron|ado)|agrup\\p{L}*|congreg\\p{L}*'),
    _latinVerb('entr(?:at[aoie]|ò|arono)|raggrupp\\p{L}*|radun\\p{L}*'),
  ];

  const TRANS_GUEST_NOUNS = [
    '客星|guest\\s+stars?|étoiles?\\s+invitées?|estrellas?\\s+(?:huésped|invitadas?)|stell[ae]\\s+ospit[ei]',
  ];
  const TRANS_TRANSIENT_NOUNS = [
    '彗星|孛星|星孛|彗孛|妖星|[長长]星|流星|箒星',
    'com[eè]t\\p{L}*|cometa\\p{L}*|broom[- ]?stars?',
    ...TRANS_GUEST_NOUNS,
  ];

  // A new star under its own name, lit on guest-star lines only: a comet line's "étoile
  // nouvelle" is a comparison star new to the catalogue. The word for "new" must stand next to
  // the word for "star", so 新双星 (a new double star) and Italian "nove" (nine) stay dark.
  const NEW_STAR_WORDS = [
    // 更新星表 (update a star catalogue) and 新星座 (a new constellation) hold the two graphs by chance.
    '超新星|(?<![更重创創革])新星(?![座表团團図云雲])|新しい星',
    '(?<!\\p{L})(?:super)?nov(?:a|ae|æ|as)(?!\\p{L})(?!\\s+(?:scotia|zembla))',
    '(?<!\\p{L})new\\s+stars?(?!\\p{L})',
    '(?<!\\p{L})(?:nouvelles?\\s+étoiles?|étoiles?\\s+nouvelles?)(?!\\p{L})',
    '(?<!\\p{L})(?:nuevas?\\s+estrellas?|estrellas?\\s+nuevas?)(?!\\p{L})',
    '(?<!\\p{L})(?:nuov[ae]\\s+stell[ae]|stell[ae]\\s+nuov[ae]|nuovo\\s+astro|astro\\s+nuovo)(?!\\p{L})',
  ];

  // The source tongues that appear in no translation. Latin type of the period sets u for v,
  // and the i flag folds the long s.
  const ORIG_NEW_STAR_WORDS = [
    // The adjective must agree: ex clara Jovis stella Novam (a new one out of Jupiter's bright
    // star) names two things.
    '(?<!\\p{L})(?:no[uv]a\\s+stella|no[uv]am\\s+stellam|no[uv](?:ae|æ)\\s+stell(?:ae|æ))(?!\\p{L})',
    '(?<!\\p{L})(?:stella\\s+no[uv]a|stellam\\s+no[uv]am|stell(?:ae|æ)\\s+no[uv](?:ae|æ))(?!\\p{L})',
    '(?<!\\p{L})no[uv](?:um|i|o)\\s+sid(?:us|er)\\p{L}*|(?<!\\p{L})sid(?:us|er)\\p{L}*\\s+no[uv](?:um|i|o)(?!\\p{L})',
    '(?<!\\p{L})(?:no[uv]am|nou(?:a|ae|æ))(?!\\p{L})',
    '(?<!\\p{L})[uú]j\\s+csillag\\p{L}*',
    '(?:ال)?نجم[\\p{L}\\p{M}]*\\s+(?:ال)?جديد[\\p{L}\\p{M}]*|(?:ال)?نجوم\\s+(?:ال)?جديدة',
    'ה?כוכב\\s+ה?חדש(?!\\p{L})',
    ...NEW_STAR_WORDS,
  ];

  // A transit of Mercury or Venus, in source and translation alike. The same nouns name a star's
  // passage over the meridian and the instrument that times it; those stay dark.
  const TRANSIT_WORDS = [
    '凌日|(?:太陽面|日面)通過|(?<!子午線|[がを])通過(?=中?\\p{Script=Hiragana})(?![したすせ])',
    "(?<!(?:\\p{L}|meridian\\s|star\\s|engineer['’]s\\s|by\\s))transit(?:s|us|um|u|o|i)?(?!\\p{L})" +
      '(?!\\s+(?:room|instrument|clock|circle|micrometer|stellar|(?:of|di)\\s+(?:stars|stelle)))',
    '(?<!\\p{L})tránsitos?(?!\\p{L})(?!\\s+(?:meridian|de\\s+estrellas))',
    '(?<!(?:\\p{L}|(?:lunette|instrument)\\s+des\\s|(?<!\\p{L})de\\s))passages?(?!\\p{L})' +
      "(?!\\s+(?:au\\s+méridien|d['’](?:étoiles|un\\s+nuage)))",
    '凌甚|[穿越][越过過](?=日面|太[阳陽])|(?<=太陽面?を)横切る|(?<!\\p{L})(?:crossing(?=\\s+the\\s+sun)|traversant(?=\\s+le\\s+soleil))',
    '(?<!\\p{L})(?:cruzaba(?=\\s+el\\s+sol)|attraversava(?=\\s+il\\s+sole))',
  ];

  // The planet coming on to the Sun's disc and going off it. Plain verbs light only with the
  // planet as subject: the Sun leaving a cloud, a sunrise (Spanish "salida del sol") and the
  // planet drawing clear of the limb after second contact stay dark.
  const INGRESS_WORDS = [
    '入凌|凌始|[进進移侵切]入|入(?=日面)|潜入',
    '(?<!間に|たり)入(?:っ[たて]|る)|(?<![が日]|日の|間に)入り(?=[のをか]|込[むん])',
    '(?<!\\p{L})(?:ingress\\p{L}*|ingreso|introit\\p{L}*|(?:im|in)mersi(?:on|one|ón)|immersed|immergée|immerso)(?!\\p{L})',
    '(?<!\\p{L})(?:enter(?:s|ed|ing)?|entrance)(?!\\p{L})',
    '(?<!\\p{L})pass(?:ed|es|ing)(?=(?:\\s+slowly)?\\s+on\\s*to\\s+the\\s+sun)',
    '(?<!\\p{L})entr(?:ée?s?|er|ant)(?!\\p{L})(?!\\s+(?:en\\s+contact|et\\s+sortir))',
    '(?<!\\p{L})passait(?=(?:\\s+lentement)?\\s+sur\\s+le\\s+(?:soleil|disque))',
    '(?<!\\p{L})entr(?:ad[ao]|ando|aba|ar|ó)(?!\\p{L})(?!\\s+en\\s+contacto)',
    '(?<!\\p{L})(?:pasaba(?=\\s+lentamente\\s+al\\s+disco)|pasar(?=\\s+al\\s+sol))',
    '(?<!\\p{L})entr(?:at[ao]|ava|are)(?!\\p{L})(?!\\s+e\\s+uscire)',
    '(?<!\\p{L})passava(?=(?:\\s+lentamente)?\\s+sul\\s+(?:sole|disco))',
  ];
  const EGRESS_WORDS = [
    '出凌|凌[终終]|移出|[离離][开開](?=日面)|(?<=[将將]要)出去|退出|(?<!線の|その)出現(?=\\p{Script=Hiragana})|(?<=[のな])出現(?=\\s*｜)',
    '(?<=太陽面?から|半分が|分の三が|外に)出(?:る|た(?!り)|て)|(?<=滑らかに|ながら|太陽面を)離れ[たて]',
    '(?<!\\p{L})(?:egress\\p{L}*|egreso|exit(?:u[ims]?)?|[eé]mersi(?:on|one|ón|oni)|emersura)(?!\\p{L})',
    '(?<!\\p{L})pass\\s+steadily\\s+off(?=\\s+the\\s+sun)|(?<=venus\\s+had\\s+)passed\\s+off',
    '(?<!\\p{L})left(?=\\s+the\\s+sun)|(?<=venus\\s+was\\s+to\\s+)emerge(?!\\p{L})',
    '(?<!\\p{L})(?:sortie|quitté(?=\\s+le\\s+disque))(?!\\p{L})|(?<=vénus\\s+devait\\s+)sortir',
    '(?<!\\p{L})(?:salida(?!\\s+del\\s+sol)|salido|salió(?=\\s+del\\s+sol)|abandonado(?=\\s+el\\s+disco))(?!\\p{L})',
    '(?<=venus\\s+había\\s+de\\s+)salir|(?<=iba\\s+)saliendo',
    '(?<!\\p{L})(?:uscita|uscì(?=\\s+dal\\s+sole))(?!\\p{L})|(?<=venere\\s+doveva\\s+)emergere|(?<=stava\\s+)uscendo',
  ];

  // Two bodies touching, in a transit and an occultation alike. A micrometer wire, a line drawn
  // as a tangent and the tangent of an angle stay dark; so does Spanish or Italian "it fell to me".
  const LIMB_CONTACT_WORDS = [
    '[内內外]切|(?<![丝絲][准準][确確]|直[线線][与與]月球)相切(?!的(?:正[确確])?位置)|[内外]?接[触觸]|相[接触觸]|[触觸]及|内接|外接',
    '(?<=縁が(?:正確に)?)接して|(?<=(?<!互い)に(?:すぐ)?)接し(?=[たて始、])|(?<=尖端が最初に)合う',
    '(?<!\\p{L})(?:contact(?:s|os?|us|um|u|ũ)?|contatt[oi]|tangenc(?:y|e|ia)|tangenza)(?!\\p{L})',
    '(?<!(?:\\p{L}|(?<!\\p{L})(?:an?|de|di|une?|una|or|ou|o|ossia|line|l[ií]nea|ſeu)\\s))tangent(?:s|es?|i|ial)?(?!\\p{L})',
    '(?<!\\p{L})(?:touch(?:ed|es|ing|e|er|é|a|ait|oit|ant|ât|eroit|erait)?|attouchements?)(?!\\p{L})',
    '(?<!\\p{L}|(?<!\\p{L})(?:me|mi|ci|nos\\s+haya|(?:ci|vi)\\s+sia)\\s)' +
      '(?:to(?:c(?:a|ar|arlo|ara|aba|ado|ando|ó)|cc(?:a|are|arlo|arne|ano|ato|ata|ava|asse|ò)))(?!\\p{L})',
    '(?<!\\p{L})(?:ber[üu]hr(?:t|ung(?:en)?))(?!\\p{L})',
    '(?<=cusps\\s+first\\s+)meet|(?<=cornes\\s+se\\s+)rejoignent|(?<=cuernos\\s+se\\s+)juntan',
    '(?<=their\\s+light\\s+)meeting|(?<=leurs\\s+lumières\\s+se\\s+)rejoignant|(?<=sus\\s+luces\\s+se\\s+)juntaron|(?<=loro\\s+luci\\s+si\\s+sono\\s+)congiunte',
  ];

  // The transient expressions name stars, so they are built again once the names arrive.
  const _phraseRe = (parts) => new RegExp(parts.join('|'), 'giu');
  const ECLIPSE_ONLY_RE = new RegExp('^(?:' + ECLIPSE_WORDS.concat(CJK_CONTACT).join('|') + ')$', 'iu');
  const ECLIPSE_RE = _phraseRe(ECLIPSE_WORDS.concat(CJK_CONTACT, ECLIPSE_BARE));
  const TRANS_ECLIPSE_RE = _phraseRe(TRANS_ECLIPSE_WORDS);
  const TRANSIT_RE = _phraseRe(TRANSIT_WORDS.concat(INGRESS_WORDS, EGRESS_WORDS, LIMB_CONTACT_WORDS));

  // A Western or modern Japanese report of a nova speaks of comet-seekers, of light "lingering"
  // and of an eclipse expedition; only the new star itself lights there. A classical Chinese
  // line keeps the approach verbs, since the guest star does trespass and enter.
  const NOVA_RE = _phraseRe(ORIG_NEW_STAR_WORDS.concat('客星'));
  const TRANS_NOVA_RE = _phraseRe(NEW_STAR_WORDS.concat(TRANS_GUEST_NOUNS));
  const _isClassical = (orig) =>
    /\p{Script=Han}/u.test(orig) && !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(orig);
  let TRANSIENT_RE, APPULSE_RE, GUEST_RE, TRANS_APPROACH_RE, TRANS_APPULSE_RE, TRANS_TRANSIENT_RE, TRANS_GUEST_RE;
  const _buildTransientRe = () => {
    const approach = [...TRANS_OCCULT_WORDS, ..._gatherWords()];

    // An eclipse word followed by a star name yields to the verb 食 (eat) above.
    const eclipse = '(?![日月][有亦]?[食蝕蚀](?:' + STAR.cjk + '))(?:' + ECLIPSE_WORDS.join('|') + ')';
    const transient = [eclipse, TRANSIENT_NOUNS, ..._cjkVerbs()];
    TRANSIENT_RE = _phraseRe(transient);
    APPULSE_RE = _phraseRe(transient.concat(LIMB_CONTACT_WORDS));
    GUEST_RE = _phraseRe(ORIG_NEW_STAR_WORDS.concat(transient));
    TRANS_APPROACH_RE = _phraseRe(TRANS_ECLIPSE_WORDS.concat(approach));
    TRANS_APPULSE_RE = _phraseRe(TRANS_ECLIPSE_WORDS.concat(approach, LIMB_CONTACT_WORDS));
    TRANS_TRANSIENT_RE = _phraseRe(TRANS_ECLIPSE_WORDS.concat(TRANS_TRANSIENT_NOUNS, approach));
    TRANS_GUEST_RE = _phraseRe(TRANS_ECLIPSE_WORDS.concat(NEW_STAR_WORDS, TRANS_TRANSIENT_NOUNS, approach));
  };
  _buildTransientRe();

  // Longest first, so a name wins over any shorter name it begins with.
  const _alt = (names) =>
    [...new Set(names.filter(Boolean))]
      .sort((a, b) => b.length - a.length)
      .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') || '(?!)';

  function setStarNames(xingguanJson, bodiesJson) {
    const cjk = [];
    const pre = [];
    const latin = [];
    const isCjk = (n) => /[㐀-鿿]/.test(n);
    Object.entries((xingguanJson && xingguanJson.xingguan) || {}).forEach(([key, e]) => {
      [key, e.hant, e.ja, ...(e.alias || [])]
        .filter((n) => n && isCjk(n))
        .forEach((n) => {
          cjk.push(n);
          if (n.length > 1) pre.push(n);
        });
      if (e.rom) latin.push(e.rom);
      const proper = e.modern && e.modern.proper;
      if (proper) latin.push(...Object.values(proper).filter((n) => !isCjk(n)));
    });
    Object.values((bodiesJson && bodiesJson.bodies) || {}).forEach((b) => {
      (b.alias || []).forEach((n) => pre.push(n) && cjk.push(n));
      if (b.token === 'planet') return;
      Object.entries(b).forEach(([k, n]) => {
        if (k === 'token' || k === 'kind' || k === 'alias' || !n) return;
        if (isCjk(n)) cjk.push(n) && pre.push(n);
        else latin.push(n.replace(/^(?:the|la|le|il)\s+/i, ''));
      });
    });
    STAR.cjk = _alt(cjk);
    STAR.pre = _alt(pre);
    STAR.latin = _alt(latin);
    _buildTransientRe();
    Object.entries((xingguanJson && xingguanJson.xingguan) || {}).forEach(([key, e]) => {
      STAR_REF[key] = [key, e];
      if (e.modern && e.modern.hip) STAR_REF[e.modern.hip] = [key, e];
      if (!starPlaces(e).length) return;
      for (const n of new Set([key, e.hant, e.ja, ...(e.alias || [])])) {
        if (n) STAR_FORM[n] = n in STAR_FORM ? null : e;
      }
    });
  }

  // Every written form of an entry that has a place in the sky; null for a form two entries share.
  const STAR_FORM = {};

  // [ra, dec] of an entry's stars, J2000 degrees.
  function starPlaces(e) {
    if (e.members) return e.members;
    return e.modern && e.modern.ra != null ? [[e.modern.ra, e.modern.dec]] : [];
  }

  // [key, xingguan entry] by key and by HIP number, for a separation's star reference.
  const STAR_REF = {};

  // CJK reads the entry's own name; Western reads a star's Bayer designation, else the entry's
  // catalogue designation (M44), else its romanization (Bi), keeping the event list short.
  function starName(ref, lang) {
    if (!STAR_REF[ref]) return '';
    const [key, e] = STAR_REF[ref];
    if (/^(zh|ja)/.test(lang)) {
      const name = lang === 'ja' ? e.ja : lang === 'zh-Hant' ? e.hant : key;
      return (name || key).replace(/\(.*\)$/, '');
    }

    // A HIP ref names one star (Bayer letter); a key names the asterism (romanization),
    // so 积尸 (Corpse Qi) reads Jishi, never its catalogue number M44.
    const m = e.modern || {};
    return typeof ref === 'number' ? m.bayer || m.designation || e.rom || '' : e.rom || m.bayer || m.designation || '';
  }

  const _esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // Inline ' data-gloss="…"' for a glossary slug (empty when unknown / I18n absent),
  // feeding the shared glossary-tip.js hover card — same contract as I18n.glossAttr.
  const _gloss = (slug, params) => (typeof I18n !== 'undefined' && I18n.glossAttr ? I18n.glossAttr(slug, params) : '');

  // The same lookup as _gloss but returning the sentence rather than the attribute, for
  // the one case that composes two glosses into a third before inlining it.
  const _glossText = (slug, params) => (typeof I18n !== 'undefined' && I18n.gloss ? I18n.gloss(slug, params) : '');

  // Escape first, wrap second: the marks are the only markup this string is allowed to carry.
  // A phenomenon this does not know takes the transient vocabulary, which is the wider of the
  // two — an unmarked phrase is a worse failure than one extra mark on a line nobody typed.
  const _isEclipse = (type) => type === 'solar' || type === 'lunar';
  const _mark = (m) => '<mark class="hl">' + m + '</mark>';

  // An eclipse line lights only its own body's term; the other body's term stays dark. A term
  // naming both bodies ("eclipse of the sun or moon") or neither (kasafa) lights on either line.
  // Transient lines are exempt: 月食昴 (the moon eclipsing the Pleiades) is the approach recorded.
  const SUN_BODY = /日|nisshoku|nhật|rì|il-sik|sol|zon|sun|sonne/iu;
  const MOON_BODY = /月|yuè|lun|moon|maan|mond/iu;
  const _otherBodyOnly = (m, type) =>
    type === 'solar' ? MOON_BODY.test(m) && !SUN_BODY.test(m) : SUN_BODY.test(m) && !MOON_BODY.test(m);

  // A lit approach verb carries its glossary entry, matched on the verb's root in each
  // script. Order matters: 掩犯 (occulted) defines as 掩, 移入 (moved into) as 入.
  const CONTACT_GLOSS = [
    'verb_contact',
    /切$|相接|^[内外]?接[触觸しで]|^[内外]接$|相?[触觸]|合う|conta[ct]t|tangen|to(?:u?ch|c[aó]|cc)|ber[üu]hr|meet|rejoign|junta|congiunte/iu,
  ];
  const VERB_GLOSS = [
    CONTACT_GLOSS,
    ['verb_occult', /掩|^[食蝕蚀]$|occult|ocult/iu],
    ['verb_keep', /守|留|station|linger|rest[ée]|resta|permaneci|rimast/iu],
    ['verb_enter', /入|enter|entr[éeaóò]/iu],
    ['verb_gather', /聚|mass|rassembl|agrup|congreg|raggrupp|radun/iu],
    ['verb_conjunction', /[合会會]|conjunc|conjonc|congiun/iu],
    ['verb_appulse', /犯|凌|侵|[冲衝干]|近|approach|approch|acerc|avvicin|invad|invas|envahi|empiét|trespass/iu],
  ];

  // A transit line has verbs of its own; what is neither the transit nor its end is its start.
  const TRANSIT_GLOSS = [
    ['verb_transit', /凌[日甚]|通過|越|横切|tr[aá]nsit|passage|cross|travers|cruz/iu],
    CONTACT_GLOSS,
    ['verb_egress', /出|[离離]|凌[终終]|egres|[eé]mer|exit|off$|left|sort|quitt|^sal|abandon|usc/iu],
    ['verb_ingress', /./u],
  ];

  const _verbMark = (m, table) => {
    const hit = table.find(([, re]) => re.test(m));
    return hit ? '<mark class="hl"' + _gloss(hit[0]) + '>' + m + '</mark>' : _mark(m);
  };

  const _isTransit = (rec) => !!rec.sep && rec.sep.event === 'transit';

  const _markFor = (rec) => (m) => {
    if (_isEclipse(rec.type)) return _otherBodyOnly(m, rec.type) ? m : _mark(m);
    if (_isTransit(rec)) return _verbMark(m, TRANSIT_GLOSS);
    return ECLIPSE_ONLY_RE.test(m) ? _mark(m) : _verbMark(m, VERB_GLOSS);
  };

  // The record's whole original text decides the vocabulary of a guest-star line.
  const highlightPhrase = (s, rec) => {
    const { type, orig } = rec;
    const guestRe = _isClassical(orig) ? GUEST_RE : NOVA_RE;
    return _esc(s).replace(
      _isEclipse(type)
        ? ECLIPSE_RE
        : _isTransit(rec)
          ? TRANSIT_RE
          : type === 'appulse'
            ? APPULSE_RE
            : type === 'guest'
              ? guestRe
              : TRANSIENT_RE,
      _markFor(rec)
    );
  };

  const highlightTrans = (s, rec) => {
    const { type, orig } = rec;
    return _esc(s).replace(
      _isEclipse(type)
        ? TRANS_ECLIPSE_RE
        : _isTransit(rec)
          ? TRANSIT_RE
          : type === 'appulse'
            ? TRANS_APPULSE_RE
            : type === 'conjunction'
              ? TRANS_APPROACH_RE
              : type === 'guest'
                ? _isClassical(orig)
                  ? TRANS_GUEST_RE
                  : TRANS_NOVA_RE
                : TRANS_TRANSIENT_RE,
      _markFor(rec)
    );
  };

  // An era name in the text carries the era's sentence as a hover card (Notes.calendarNames).
  const eraNames = (html, textLang, lang, skip) =>
    typeof Notes !== 'undefined' ? Notes.calendarNames(html, textLang, lang, _noteKey(lang), skip) : html;
  const _hasCJK = (s) => /[㐀-鿿぀-ヿ가-힣]/.test(String(s || ''));

  // ---- Mid-Article Headings ----

  // Shape decides a heading: short, closing on no sentence punctuation (a trailing quote is
  // fine), holding no comma, colon, pipe or ideographic space (which parts a date from a
  // signature), and followed by a line twice its length or a head, else a couplet's line is one.

  // The source line at the same index must pass the same tests too; when the two do not part
  // into the same number of lines, nothing corroborates and no heading is marked, since a
  // wrongly marked head is a lie about the source.
  const _MID_CLOSE = /[.!?:;,。！？：；，、…)）\]】"'—]$/;
  const _MID_QUOTE_TAIL = /[»”」』]$/;
  const _MID_INNER = /[,，:：…｜|\u3000]|\[…\]/;
  const _MID_WORD = /[A-Za-zÀ-ÿͰ-῿㐀-鿿]/;
  const _MID_CJK = /[㐀-鿿぀-ヿ]/;

  const _midShape = (s) => {
    if (!s || s.length > (_MID_CJK.test(s) ? 20 : 45)) return false;
    if (_MID_INNER.test(s) || !_MID_WORD.test(s)) return false;
    return !_MID_CLOSE.test(s.replace(_MID_QUOTE_TAIL, '').trim());
  };

  const _isMidHeading = (seq, i) => {
    // Line 0 counts too: a report split off at a run-in crosshead opens on it.
    if (i + 1 >= seq.length) return false;
    if (!_midShape(seq[i])) return false;
    return _midShape(seq[i + 1]) || seq[i + 1].length >= 2 * seq[i].length;
  };

  // A crosshead set in capitals is a head whatever it closes on ("IN HUDSON AND SYRACUSE,"); a
  // Han line has no case and never counts. Two words of two letters keep out a column header
  // ("H. M. SEC.") and an initialled signature ("A. A. NIJLAND.").
  const _capsHead = (seq, i) => {
    const s = seq[i];
    if (i + 1 >= seq.length || s.length > 45 || RecTable.isRow(s) || /\p{Ll}/u.test(s) || !/\p{Lu}/u.test(s))
      return false;
    return (s.match(/\p{L}{2,}/gu) || []).length >= 2 && seq[i + 1].length >= 2 * s.length;
  };
  const _shortLine = (s) => s.length <= (_MID_CJK.test(s) ? 20 : 45) && !RecTable.isRow(s);

  // ---- Line-Start And Line-End Guard ----

  // A closing mark may not begin a line and an opening mark may not end one. The browser
  // already refuses to break before 》 or 」, but not at an ordinary space, so a space typed in
  // front of a closing mark (French sets one by convention: « mot ») lets the mark start a line.

  // The fix keeps the space but takes away its breakability: U+00A0 reads identically and
  // cannot be broken at. Written with escapes below, since a no-break space is invisible in source.
  const NBSP = '\u00a0';
  const _NO_LINE_START =
    /[\u0020\u3000]+([\u00bb\u201d\u2019\uff09\u3011\u3009\u300b\u300d\u300f\u3015\uff5d\u3001\u3002\uff0c\uff1b\uff1a\uff1f\uff01?!;:\u00b7])/g;
  const _NO_LINE_END = /([\u00ab\u201c\u2018\uff08\u3010\u3008\u300a\u300c\u300e\u3014\uff5b])[\u0020\u3000]+/g;
  const hardenBreaks = (s) => s.replace(_NO_LINE_START, NBSP + '$1').replace(_NO_LINE_END, '$1' + NBSP);

  // A line closing on a full-width mark, whose glyph carries its own blank. Curly quotes, dashes
  // and ellipses are shared with the Western locales, so they count only after a Han or kana
  // character or another full-width mark.
  const _FULL_END =
    /(?:[\u3001\u3002\u3009\u300b\u300d\u300f\u3011\u3015\uff01\uff09\uff0c\uff0e\uff1a\uff1b\uff1f\uff5d][\u2019\u201d\u2014\u2026]*|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][\u2019\u201d\u2014\u2026]+)$/u;
  const _endsFull = (s) => _FULL_END.test(Notes.unmark(s).split(SUP_OPEN).join('').split(SUP_CLOSE).join('').trim());

  // ---- Paragraphs, Tables And Heads Of One Record's Text ----

  // Splits the source's own paragraph breaks into separate blocks (left in one text node the
  // browser folds a break into a space) before rendering, never after: the phrase highlighter
  // emits markup, and splitting markup on a newline can cut a tag in half.

  // A record's `subheads` (printed heads) and `tableNotes` (small lines under a table) are read
  // off the scan, and every locale marks the line at the same index. The shape tests above
  // stand in only for records not yet read for heads.
  function paraHtml(text, renderLine, orig, subheads, tableNotes) {
    // Runs the line-start guard here, once, rather than at each of the three call sites below,
    // and before the renderer: the renderer emits markup, which the guard would misread.
    const render = (s) => fnLinks(renderLine(hardenBreaks(s)));

    // `full-end` tells the folded card's one-line preview to set no space after the paragraph.
    const para = (s, cls) => {
      const names = [cls, _endsFull(s) && 'full-end'].filter(Boolean).join(' ');
      return '<p' + (names ? ' class="' + names + '"' : '') + '>' + render(s) + '</p>';
    };

    const split = (s) =>
      String(s || '')
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
    const lines = markFootnotes(split(text));
    const src = split(orig);
    const listed = Array.isArray(subheads) ? new Set(subheads.map((s) => s.trim())) : null;
    const heads =
      src.length !== lines.length
        ? lines.map(() => false)
        : listed
          ? src.map((s) => listed.has(s))
          : lines.map(
              (_, i) =>
                (_isMidHeading(lines, i) && _isMidHeading(src, i)) || (_capsHead(src, i) && _shortLine(lines[i]))
            );
    const out = [];
    let run = [];

    // Two rows make a table, and so does one row that parts into three or more cells: a strip
    // of contact times printed under a photograph is a single row and is still tabular. What
    // this refuses is the lone line holding one pipe, which is a sentence and is set without it.
    const flush = () => {
      const tabular = run.length >= 2 || (run.length === 1 && RecTable.cells(run[0].s).length >= 3);
      if (tabular)
        out.push(
          RecTable.html(
            run.map((r) => RecTable.cells(r.s)),
            render,
            run.every((r) => r.src && RecTable.isRow(r.src)) ? run.map((r) => RecTable.cells(r.src)) : null
          )
        );
      else run.forEach((r) => out.push(para(RecTable.cells(r.s).filter(Boolean).join(' '))));
      run = [];
    };
    const notes = [];
    lines.forEach((line, i) => {
      const fn = _fnKey(line, i);
      if (fn) {
        notes.push('<p data-fn="' + _esc(fn) + '">' + render(line) + '</p>');
        return;
      }
      if (_isBreak(line)) {
        flush();
        out.push('<p class="rec-break">' + line.replace(/[\s]/g, '') + '</p>');
        return;
      }
      if (RecTable.isRow(line)) {
        run.push({ s: line, src: src.length === lines.length ? src[i] : null });
        return;
      }

      // A key to the table's marks, or a line listed as its note, hangs under it in small type.
      // The source line decides, so every locale sets the same one.
      const above = run.length > 1 && run[0].src ? RecTable.cells(run[0].src) : null;
      flush();
      const key = above && (RecTable.isKey(src[i], above) || (tableNotes || []).includes(src[i]));

      // A head with another straight under it is the upper of two levels.
      out.push(para(line, key ? 'rec-key' : heads[i] && (heads[i + 1] ? 'rec-mid rec-over' : 'rec-mid')));
    });
    flush();
    if (notes.length) out.push('<div class="rec-fn">' + notes.join('') + '</div>');
    return out.join('');
  }

  // ---- The Source's Own Footnotes ----

  // A paragraph opening on a footnote figure ((¹), (1), 1), *), **), a bare asterisk) is the
  // author's footnote. Never the first paragraph, where a numbered extract begins, and never
  // a row of asterisks alone, which is a section break.
  const _FN_HEAD = /^(?:[(（]\s*(?:\d{1,2}|[¹²³⁴⁵⁶⁷⁸⁹⁰]+|[*＊]+)\s*[)）]|\d{1,2}[)）]|[*＊†‡]+[)）]?)/;

  // The figure's identity, the same in the body and in the footnote: `(¹)`, `¹` and `1)`
  // all key as 1, `*)` and `＊` as *.
  function _fnNorm(mark) {
    return mark
      .replace(/[()（）\s]/g, '')
      .replace(/＊/g, '*')
      .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => '1234567890'['¹²³⁴⁵⁶⁷⁸⁹⁰'.indexOf(c)]);
  }

  // A paragraph of asterisks alone (`* * *`, `⁂`) is a section break.
  function _isBreak(line) {
    return /^[\s*＊⁂]+$/.test(line) && /[*＊⁂]/.test(line);
  }

  function _fnKey(line, i) {
    if (i === 0 || _isBreak(line)) return '';
    const m = line.replace('\ue008', '').match(_FN_HEAD);
    return m ? _fnNorm(m[0]) : '';
  }

  // Wraps each body figure that a footnote answers to in placeholders for fnLinks(). A figure
  // of digits must follow a word and close a clause (`Einstein.2)`), so a count in
  // parentheses is never taken for one.
  function markFootnotes(lines) {
    const keys = new Set(lines.map((l, i) => _fnKey(l, i)).filter(Boolean));
    if (!keys.size) return lines;
    const fig =
      /(?<![*＊\d(（])(?:[(（](?:[¹²³⁴⁵⁶⁷⁸⁹⁰]+|[*＊]+)[)）]|[*＊]+[)）]?|[¹²³⁴⁵⁶⁷⁸⁹⁰]+|(?<=[^\s\d]\s?)\d{1,2}[)）](?=[\s.,;:。，；：．]|$))(?![*＊\d])/g;
    return lines.map((line, i) => {
      if (_fnKey(line, i)) return '\ue008' + line;
      return line.replace(fig, (m) => (keys.has(_fnNorm(m)) ? '\ue006' + m + '\ue007' : m));
    });
  }

  // The placeholders after escaping: a body figure becomes a link to its footnote, and the
  // footnote's own marker is dropped.
  function fnLinks(html) {
    return html
      .replace(/\ue008/g, '')
      .replace(
        /\ue006([^\ue007]+)\ue007/g,
        (_, m) => '<a href="#" class="fnlink" data-fn="' + _esc(_fnNorm(m)) + '">' + m + '</a>'
      );
  }

  // Visibility buckets that mean nothing stood above the horizon to be seen. low-sun, grazing
  // and horizon are deliberately excluded: an eclipse at sunrise is the ordinary case in the
  // East-Asian registers, and flagging those would teach the reader to ignore the flag.
  const _SKY_GLOSS = {
    night: 'vis_below_horizon',
    deep: 'vis_below_horizon',
    'no-reach': 'vis_no_reach',
  };

  // A record whose sighting is qualified on either of two independent axes: the source itself
  // says it was not seen, or the reckoned sky says there was nothing to see. Both are read
  // because they can disagree — a compiler can name cloud over a place the shadow never reached.
  const _qualified = (rec) => (!!rec.claim && rec.claim !== 'seen') || !!_SKY_GLOSS[rec.vis];

  // Era-tag attributes for a record. The frame is the source's word: dashed for a forecast,
  // solid for a failed sighting. The dotted underline is the reckoned sky and may join either.
  // `cls` differs by register (rc-year, rp-year) and MUST fly the same flag.
  function eraAttrs(rec, cls) {
    if (!_qualified(rec)) return ' class="' + cls + ' num"';
    const claim = rec.claim && rec.claim !== 'seen' ? _glossText('claim_' + rec.claim) : '';
    const sky = _SKY_GLOSS[rec.vis] ? _glossText(_SKY_GLOSS[rec.vis]) : '';
    const both = [claim, sky].filter(Boolean).join('\n');

    // The claim's term heads the hover card on a line of its own; the sky axis has no head.
    const term = claim ? _glossText('claim_' + rec.claim + '.term') : '';
    const attr =
      (both ? ' data-gloss="' + both.replace(/"/g, '&quot;') + '"' : '') +
      (term ? ' data-gloss-head="' + term.replace(/"/g, '&quot;') + '"' : '');
    const frame = !claim ? '' : rec.claim === 'forecast' ? ' era-forecast' : ' era-quewei';
    return ' class="' + cls + ' num' + frame + (sky ? ' era-hidden' : '') + '"' + attr;
  }

  // ---- Astronomical Year From Event_date ----

  function _eventYear(dateStr) {
    if (!dateStr) return null;
    const neg = dateStr[0] === '-';
    const y = parseInt((neg ? dateStr.slice(1) : dateStr).split('-')[0], 10);
    return neg ? -y : y;
  }

  // A UTC Date for an event_date string, BCE-safe (never Date.UTC on 0–99).
  function _dateFromStr(dateStr) {
    if (!dateStr) return null;
    const neg = dateStr[0] === '-';
    const parts = (neg ? dateStr.slice(1) : dateStr).split('-').map(Number);
    const y = neg ? -parts[0] : parts[0];
    const d = new Date(0);
    d.setUTCFullYear(y, (parts[1] || 1) - 1, parts[2] || 1);
    d.setUTCHours(12, 0, 0, 0);
    return d;
  }

  // ---- Display helpers ----
  // lang param kept for call-site compatibility; T() reads the active locale.
  function displayYear(y) {
    return y <= 0 ? T('atlas.year.bce', { n: 1 - y }) : T('atlas.year.ce', { n: y });
  }

  // Without 公元 (CE), for a span whose first year tells the era.
  const bareYear = (y) => (y <= 0 ? T('atlas.year.bce', { n: 1 - y }).replace(/^公元/, '') : String(y));

  function eraLabel(lang, y) {
    const es = (RIBBONS[lang] || RIBBONS.en).eras;
    for (const e of es) {
      if (y >= e[1] && y < e[2]) return e[0];
    }
    return null;
  }

  function yearLabel(lang, y) {
    const e = eraLabel(lang, y);
    const dy = displayYear(y);
    return e ? e + ' · ' + dy : dy;
  }

  // Era and year at the head of a card: a regime that kept its own calendar beside the line of
  // succession is named in place of the band's dynasty.
  function recYearLabel(rec, lang) {
    const y = civilYear(rec);
    const own = isZh(lang) && ownDating(rec, y, lang);
    return own && own.regime ? own.regime + ' · ' + displayYear(y) : yearLabel(lang, y);
  }

  // The year a record's date is shown in: the Julian one before the reform, as in the ear.
  function civilYear(rec) {
    const ymd = _ymdFromStr(rec.date);
    return ymd ? _civilYmd(ymd, rec.date.replace(/^-/, '').split('-').length).y : rec.year;
  }

  // ---- Event_date String To Numeric Ymd ----

  function _ymdFromStr(dateStr) {
    if (!dateStr) return null;
    const neg = dateStr[0] === '-';
    const parts = (neg ? dateStr.slice(1) : dateStr).split('-').map(Number);
    return { y: neg ? -parts[0] : parts[0], m: parts[1] || 1, d: parts[2] || 1 };
  }

  // ---- Civil Calendar Of A Stored Date ----

  // The corpus stores every date in proleptic Gregorian, but no pre-1582 observer kept that
  // calendar, so reader-facing dates convert to Julian before 1582-10-15; the stored Gregorian
  // form survives in the hover card _calGloss builds.

  // `parts` is the component count of the source string: month precision names the Julian
  // month off the 15th (an OS/NS offset on the 1st or 31st can shift the month), and year
  // precision passes through unconverted.
  function _civilYmd(ymd, parts) {
    const plain = { y: ymd.y, m: ymd.m, d: ymd.d, julian: false };
    if (parts < 2 || typeof SinoCal === 'undefined') return plain;
    const jd = SinoCal.toJulian(ymd.y, ymd.m, parts >= 3 ? ymd.d : 15);
    return jd.beforeReform ? { y: jd.y, m: jd.m, d: jd.d, julian: true } : plain;
  }

  // ---- Science-Row Date ----

  // CJK/ja render 年月日 (year/month/day) with Arabic numerals, leading zeros stripped, and a
  // 前 (before) prefix for BCE. zh and ja both space every digit/kanji boundary (GB/T 15834),
  // but the year/date seam needs no *extra* space: the boundary space already sits there.
  function _sciDate(dateStr, lang) {
    const ymd = _ymdFromStr(dateStr);
    if (!ymd) return dateStr;

    // Render only the components the record actually asserts: a missing month or day must
    // never be padded to 1, which would fabricate a date the source never gave. Count
    // components off the string, not off _ymdFromStr, whose ||1 default other callers rely on.
    const parts = (dateStr[0] === '-' ? dateStr.slice(1) : dateStr).split('-').length;
    const cal = _civilYmd(ymd, parts);
    if (!(isZh(lang) || lang === 'ja')) return _westernSciDate(dateStr, cal, parts);
    let s = (cal.y <= 0 ? '前 ' + (1 - cal.y) : String(cal.y)) + ' 年';
    if (parts >= 2) s += ' ' + cal.m + ' 月';
    if (parts >= 3) s += ' ' + cal.d + ' 日';
    return s;
  }

  // A Julian date must never be written in extended-ISO form (defined on the Gregorian
  // calendar): pre-reform dates take the month-name form ("21 Feb 720 BCE"), only post-reform
  // dates keep the astro-ISO string; the era-year gloss is added only where a year is ambiguous.
  function _westernSciDate(dateStr, cal, parts) {
    if (cal.julian) {
      const yr = cal.y <= 0 || cal.y < 1000 ? displayYear(cal.y) : String(cal.y);
      const mon = T('julian.month.' + cal.m);
      return (parts >= 3 ? cal.d + ' ' + mon : mon) + ' ' + yr;
    }
    const iso = _astroIso(dateStr);
    const y = _eventYear(dateStr);
    if (y == null) return iso;
    return y <= 0 || y < 1000 ? iso + ' (' + displayYear(y) + ')' : iso;
  }

  // Written form of the Julian gloss card's date in 年月日 (year/month/day) order, never the
  // dashed ISO form reserved for post-reform dates. `tr` names the dictionary the month comes
  // from: a citation of a western serial keeps its western month name on a Chinese page.
  function _gregEquivReadable(dateStr, lang, tr) {
    const tt = tr || T;
    const ymd = _ymdFromStr(dateStr);
    if (!ymd) return dateStr;
    const parts = (dateStr[0] === '-' ? dateStr.slice(1) : dateStr).split('-').length;
    if (isZh(lang) || lang === 'ja') {
      const pre = isZh(lang) ? '前 ' : '紀元前 ';
      let s = (ymd.y <= 0 ? pre + (1 - ymd.y) : String(ymd.y)) + ' 年';
      if (parts >= 2) s += ' ' + ymd.m + ' 月';
      if (parts >= 3) s += ' ' + ymd.d + ' 日';
      return s;
    }
    const yr = ymd.y <= 0 || ymd.y < 1000 ? displayYear(ymd.y) : String(ymd.y);
    const mon = tt('julian.month.' + ymd.m);
    if (parts >= 3) return ymd.d + ' ' + mon + ' ' + yr;
    return parts >= 2 ? mon + ' ' + yr : yr;
  }

  // Hover gloss of a date: the calendar, for converted (Julian) dates only, since any other is
  // plainly Gregorian; and, when `utDay`, that the date is the UT day beside another.
  function _calGlossFor(dateStr, lang, utDay) {
    const ymd = _ymdFromStr(dateStr);
    if (!ymd || typeof I18n === 'undefined' || !I18n.glossAttr) return '';
    const parts = (dateStr[0] === '-' ? dateStr.slice(1) : dateStr).split('-').length;
    const ut = utDay ? _glossText('ut_day') : '';
    if (!_civilYmd(ymd, parts).julian) return ut ? _gloss('ut_day') : '';

    // The zh templates leave {date} flush against Han; a CE date opens with a digit, which
    // the han-latin-spacing-zh rule sets off with one space, while a BCE date opens with Han.
    const lg = lang || state.lang;
    let date = _gregEquivReadable(dateStr, lg);
    if (/^zh/.test(lg) && /^[0-9]/.test(date)) date = ' ' + date;
    const text = [_glossText('cal_julian', { date }), ut].filter(Boolean).join('\n');
    return text ? ' data-gloss="' + text.replace(/"/g, '&quot;') + '"' : '';
  }

  // Canonicalize an extended-ISO date to the NASA 5MCSE display form: sign + 4-digit
  // zero-padded |year| + -MM-DD (e.g. -000762-06-07 → -0762-06-07). Display-only: the
  // six-digit extended-ISO padding in data files is untouched.
  function _astroIso(dateStr) {
    if (!dateStr) return dateStr;
    const neg = dateStr[0] === '-';
    const m = (neg ? dateStr.slice(1) : dateStr).match(/^0*(\d+)(-\d\d-\d\d)$/);
    if (!m) return dateStr;
    const yr = m[1].padStart(4, '0');
    return (neg ? '-' : '') + yr + m[2];
  }

  // Chronicle-line bare-year fallback for a year no nianhao/nengo era covers (deep BCE): reads
  // in Han numerals, e.g. 公元前七三五年 (BCE 735), to match the all-Han prose line, so unlike
  // displayYear it inserts no digit/kanji boundary space.
  function chronicleYear(lang, y) {
    if (isZh(lang)) return (y <= 0 ? '公元前' + cjkDigits(1 - y) : '公元' + cjkDigits(y)) + '年';
    return (y <= 0 ? '紀元前' + cjkDigits(1 - y) : cjkDigits(y)) + '年';
  }

  // Chinese past the last dynasty carries no 近现代 (modern era) label, whose width would run into the
  // saros cell at the end of the row.
  function chronicleYearLabel(lang, y) {
    const e = isZh(lang) && y >= 1912 ? '' : eraLabel(lang, y);
    const yr = chronicleYear(lang, y);
    return e ? e + ' · ' + yr : yr;
  }

  // ---- Chronicle Day Of An Event ----

  // Event dates are UT days. A solar eclipse is reckoned on the East-8 civil day, one later
  // from 16:00 UT onward. A lunar eclipse stays on the UT day: the histories count the hours
  // before dawn to the evening they began in, which is that day.
  function _chronicleYmd(dateStr, peakIso, kind) {
    const ymd = _ymdFromStr(dateStr);
    if (!ymd) return ymd;

    // hasDay counts off the stored string, not the reckoning: a Hanshu transient can name a
    // ganzhi day never pinned to a date, and a Goryeosa eclipse can name one with no month at
    // all, so neither has a day here to reckon from even though both are day-level in kind.
    ymd.hasDay = (dateStr[0] === '-' ? dateStr.slice(1) : dateStr).split('-').length >= 3;
    if (!peakIso || kind === 'lunar') return ymd;
    const t = new Date(peakIso);
    if (isNaN(t.getTime())) return ymd;
    t.setUTCHours(t.getUTCHours() + 8);

    // A computed instant resolves the civil day outright, whatever the string carried.
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), hasDay: true };
  }

  // ---- Lunar Year Of A Day ----

  // Months that opened the Chinese year where the first did not, by their number in the Xia count:
  // [from, until, month], both ends in months of the civil calendar. The tenth under Qin and early
  // Han; the twelfth under Wang Mang and Emperor Ming of Wei; the eleventh under Wu Zetian.
  const _ym = (y, m) => y * 12 + m - 1;
  const NEW_YEARS = [
    [-Infinity, _ym(-103, 5), 10],
    [_ym(9, 1), _ym(23, 11), 12],
    [_ym(237, 4), _ym(240, 1), 12],
    [_ym(689, 12), _ym(700, 11), 11],
  ];

  // The civil year most of a lunar year falls in, by which the era tables count. Its last months
  // run on into the next civil year. Japan kept the first month throughout.
  function _lunarYear(ymd, monthNum, lang) {
    const own = monthNum >= 10 && ymd.m <= 2 ? ymd.y - 1 : ymd.y;
    if (!monthNum || !isZh(lang)) return own;
    const at = _ym(ymd.y, ymd.m);
    const rule = NEW_YEARS.find(([from, until]) => at >= from && at < until);
    return rule && monthNum >= rule[2] ? own + 1 : own;
  }

  // ---- A Record's Own Dating ----

  const _hanOrdinal = (str) => (str === '元' || str === '正' ? 1 : _hanToInt(str || '') || 0);

  // Every era and regnal name of eras.json as the locale writes it, longest first, with the first
  // years of those the tables date.
  let _eraForms = { lang: '', re: null, rows: null };
  function eraForms(lang) {
    if (_eraForms.lang === lang) return _eraForms;
    const rows = new Map();
    const nameOf = (e) => (lang === 'ja' ? e.ja || e.nt : lang === 'zh-Hant' ? e.nt : e.n);
    for (const { eras } of Object.values(ERA_LINES)) {
      for (const e of eras) {
        const name = nameOf(e);
        if (!name) continue;
        if (!rows.has(name)) rows.set(name, { starts: [], undated: false });
        const row = rows.get(name);
        const dynastyOf = (x) => (lang === 'zh-Hant' ? x.dt : x.d) || '';
        if (e.y != null) row.starts.push({ y: e.s !== undefined ? e.s : e.y, dynasty: dynastyOf(e) });
        else if (e.of) for (const reg of e.of) row.starts.push({ y: reg.s, dynasty: dynastyOf(reg), aside: true });
        else row.undated = true;
      }
    }
    const names = [...rows.keys()].sort((a, b) => b.length - a.length);
    const re = new RegExp(
      `^[^，。、；：「」『』\\n]{0,12}?(${names.join('|')})(元|[一二三四五六七八九十]+)年` +
        '(?:[春夏秋冬]?([闰閏]?)(正|[一二三四五六七八九十]+)月)?'
    );
    _eraForms = { lang, re: names.length ? re : null, rows };
    return _eraForms;
  }

  // The era, year and month that open a record's translation: {prefix, month, leap}. A northern or
  // a foreign court counted by names of its own, which the one line of the table does not hold.
  function ownDating(rec, year, lang) {
    const text = rec && rec.textMap && rec.textMap[lang];
    const { re, rows } = eraForms(lang);
    const m = text && re && re.exec(text);
    if (!m) return null;
    const [, name, yearStr, leap, monthStr] = m;
    const row = rows.get(name),
      n = _hanOrdinal(yearStr);
    const dated = row.starts.find(({ y }) => Math.abs(y + n - 1 - year) <= 1);
    if (!n || !(dated || row.undated)) return null;
    const month = _hanOrdinal(monthStr);
    const dynasty = dated && isZh(lang) ? dated.dynasty : '';
    return {
      prefix: dynasty + name + yearStr + '年',
      regime: dated && dated.aside ? dynasty : '', // one beside the line of succession
      month: month <= 12 ? month : 0,
      leap,
    };
  }

  // ---- Chronicle Line For The Shu'er ----

  // CJK (zh/ja): reign-era + reckoned lunisolar date, closed by shuo (solar-eclipse syzygy) or
  // wang (lunar eclipse), rubricated vermilion (zhu). Western: cultural period + the date,
  // which leaves l1 to the event alone.
  function chronicleStr(y, kind, dateStr, lang, precision, lunarMonth, peakIso, rec) {
    if (y == null) return '';

    // The CJK registers reckon on the chronicle's own day; the Western branch needs only
    // the year.
    const ymd = _chronicleYmd(dateStr, peakIso, kind);
    const sino = typeof SinoCal !== 'undefined';

    // Reckon a ganzhi day only where a day was actually resolved (hasDay + day precision):
    // gating on precision or kind alone reads the source's claim rather than the date on
    // hand, and would print the ganzhi of the 1st as if the source had given it.
    const dayLevel = kind === 'solar' || kind === 'lunar' || precision === 'day';
    const hasCal = ymd && ymd.hasDay && dayLevel && sino;
    if (isZh(lang) || lang === 'ja') {
      // ja keeps a continuous nengō system since 645 Taika, so it gets the same reign-year
      // treatment as zh's nianhao, not the coarse RIBBONS period band; the reign year follows
      // the civil day, since East-8 can carry a late-December event into the next reign year.
      const ls = hasCal ? SinoCal.lunisolar(ymd.y, ymd.m, ymd.d) : null;
      const month = ls ? ls.monthNum : /\d-\d\d/.test(dateStr) ? lunarMonth : null;
      const cy = ymd ? _lunarYear(ymd, month, lang) : y;
      const own = ownDating(rec, cy, lang);
      const prefix =
        (own && own.prefix) || (isZh(lang) ? nianhaoYear(cy, lang) : nengoYear(cy)) || chronicleYearLabel(lang, cy);

      // The months of the old calendars differ from those reckoned here by one now and then.
      const ownMonth =
        own && own.month && sino ? SinoCal.seasonLabel(own.month) + own.leap + SinoCal.monthName(own.month) : '';

      // lianxie (continuous writing): the reign-year runs straight into the lunisolar date
      // with no space, as Tianwenzhi chronicle entries actually read. A transient is not
      // tied to syzygy, so its day reads "…ganzhi-ri day" in plain ink, not vermilion.
      if (hasCal) {
        const body = (ownMonth || (ls ? ls.label : '')) + SinoCal.dayGanzhi(ymd.y, ymd.m, ymd.d).str;
        if (peakIso && (kind === 'solar' || kind === 'lunar')) {
          const anchor = '<span class="ev-anchor">' + (kind === 'solar' ? '朔' : '望') + '</span>';
          return _esc(prefix) + (body ? _esc(body) + anchor : '');
        }
        return _esc(prefix) + (body ? _esc(body) + '日' : '');
      }

      // No resolved day: season + lunisolar month name from the recorded lunarMonth, never a
      // reckoning of event_date's Gregorian month. Keyed on lunarMonth itself, not precision
      // === 'month', so a record whose day was never pinned still gets its recorded month.
      if (ownMonth) return _esc(prefix + ownMonth);
      if (sino && lunarMonth) {
        return _esc(prefix + SinoCal.seasonLabel(lunarMonth) + SinoCal.monthName(lunarMonth));
      }
      return _esc(prefix); // year precision (or no recorded month): reign-year only
    }

    // Western: cultural period + the full date, whose year stands in for the period's own.
    // l1 then holds the event alone, which a long star or planet name needs the width for.
    const era = eraLabel(lang, y);
    const date = '<span' + _calGlossFor(dateStr, lang) + '>' + _esc(_sciDate(dateStr, lang)) + '</span>';
    return era ? _esc(era) + ' · ' + date : date;
  }

  // Line-1 tail for a jingguan transient slip: identified → 超新星 (supernova), 新星 (nova) or
  // 彗星 (comet) with its designation, unidentified → 未确认 (unconfirmed) alone.
  function transientL1(trec, lang) {
    const id = trec && trec.ident;
    const desig = (id && id.designation) || '';
    const unconf = T('transient.unconfirmed');
    const name = desig ? T('transient.kind.' + SkyMarks.kindOf(desig)) : '';
    const typed = name || unconf;
    const shown = '<span class="ev-strip-type">' + _esc(typed.charAt(0).toUpperCase() + typed.slice(1));
    if (!name) return ' · ' + shown + '</span>';
    return ' · ' + shown + '</span>' + ' · <span class="ev-strip-mag">' + _esc(desig) + '</span>';
  }

  // An occultation whose closest approach is past this means the subject or position was
  // misread. Conjunctions are exempt: a lodge can be 30° wide.
  const SEP_TRUSTED_DEG = 10;

  function sepTrusted(sep) {
    return !!(sep && sep.event && (sep.ruler === 'pair' || sep.closest_deg <= SEP_TRUSTED_DEG));
  }

  // The glossary entry defining the computed event's verb; four or more bodies meeting is a
  // gathering, two or three a conjunction.
  function sepEventGloss(sep) {
    if (sep.event !== 'conjunction') return 'verb_' + sep.event;
    return (sep.bodies || []).length > 3 ? 'verb_gather' : 'verb_conjunction';
  }

  // The event's name as mark_separation.py computes it, never the source's verb.
  function separationEvent(sep, lang) {
    const bodies = sep.bodies || [];
    const names = bodies.map((b) => T('sep.body.' + b));
    const many = bodies.length === 2 ? 'two' : bodies.length === 3 ? 'three' : 'many';

    // A star target the concordance names in all seven locales gets its name (named);
    // an unnamed one reads as a bare star.
    let family = bodies.length === 1 ? (sep.star ? 'named' : 'star') : many;
    if (sep.event === 'transit') family = 'sun';

    // CJK names each body of a three-body conjunction, as 金木合土 (Venus and Jupiter conjoin
    // Saturn); western scripts count them.
    if (family === 'three' && sep.event === 'conjunction' && /^(zh|ja)/.test(lang)) family = 'listed';
    const count = bodies.length + (bodies.indexOf('the_moon') >= 0 ? 'm' : '');

    // English names a two-body conjunction attributively, "Mercury–Moon conjunction", where
    // "the Moon" loses its article. No other locale's body names start with "the ".
    if (family === 'two' && sep.event === 'conjunction') {
      names.forEach((n, i) => (names[i] = n.replace(/^the /, '')));
    }
    let out = T('sep.ev.' + family + '.' + sep.event, {
      a: names[0],
      b: names[1] || '',
      c: names[2] || '',
      n: bodies.length > 2 ? T('sep.count.' + count) : '',
      s: sep.star ? starName(sep.star, lang) : '',
    });

    // A three-character Chinese name takes 星 (planet) after its first planet, as 金犯火
    // (Venus trespasses Mars) does; before a star's name the planet always takes it, as in
    // 金星犯轩辕大星 (Venus trespasses the Great Star of Xuanyuan).
    if (/^zh/.test(lang) && family === 'named') out = out.replace(/^[水金火木土]/, '$&星');
    else if (/^zh/.test(lang) && out.length === 3) out = out.replace(/[水金火木土]/, '$&星');
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  // Line-1 tail for an occultation or conjunction slip: the computed event and the least
  // separation that night. Unconfirmed marks a sky that contradicts the source; a record the
  // ephemeris could not be asked about gets no tail.
  function separationL1(trec, lang) {
    const sep = trec && trec.sep;
    const deg = sep && sep.closest_deg;
    if (!sep || !sep.event) return '';
    if (!sepTrusted(sep)) {
      return ' · <span class="ev-strip-type">' + _esc(T('transient.unconfirmed')) + '</span>';
    }

    // Within the Sun's quarter-degree radius tenths would not tell one transit from another.
    const digits = sep.event === 'transit' ? 2 : 1;
    const fmt = (n) => n.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const dist = T('sep.distance', { deg: fmt(deg) });
    return (
      ' · <span class="ev-strip-type"' +
      _gloss(sepEventGloss(sep)) +
      '>' +
      _esc(separationEvent(sep, lang)) +
      '</span>' +
      ' · <span class="ev-strip-mag">' +
      _esc(dist) +
      '</span>'
    );
  }

  // ---- Focus Year (The Lizhou Needle) ----

  // focusN is stored normalised over [Y0, Y1] for the fisheye lens; every consumer that wants a
  // year goes through focusYear(). The fine-tick walk and list window seek deliberately keep the
  // unrounded float instead, since rounding there would nudge the first tick and first list row.

  // Subscribers are notified with the needle's target year, not the eased value that
  // focusStep animates toward; every subscriber must coalesce its own notifications
  // (basemaps debounces 180ms) since a drag fires one per pointermove sample.
  const _focusSubs = [];

  function focusYear() {
    return Math.round(Y0 + state.focusN * SPAN);
  }

  function subscribeFocus(fn) {
    if (typeof fn === 'function') _focusSubs.push(fn);
  }

  function _notifyFocus() {
    for (const fn of _focusSubs) {
      try {
        fn(focusYear());
      } catch (e) {
        /* one bad subscriber must not stall the needle */
      }
    }
  }

  // The RIBBONS entry [name,start,end] covering the "current" year — the selected record's
  // year if one is selected, else the fisheye focus year. Null when this locale's
  // periodization has no band over that year (pre-Antiquity, table gaps).
  function focusEra() {
    const sel = recById(state.sel);
    const yr = sel ? sel.year : focusYear();
    const es = (RIBBONS[state.lang] || RIBBONS.en).eras;
    for (const e of es) {
      if (yr >= e[1] && yr < e[2]) return e;
    }
    return null;
  }

  // #reccount: the fan-N-tiao (entry count) tally plus the "of which" (nei) current-era subset,
  // counted within the same currentArray() so it is a true subset. Called from both renderList
  // and the end of drawTimeline, so it tracks a focus scrub live; omitted when era is null.
  let _reccountHtml = null;
  function updateReccount() {
    const cnt = document.getElementById('reccount');
    if (!cnt) return;
    const arr = currentArray();
    const events = state.mode === 'events';
    const e = focusEra();
    const m = e
      ? arr.reduce((a, it) => {
          const y = yearOf(it);
          return a + (y >= e[1] && y < e[2] ? 1 : 0);
        }, 0)
      : 0;

    // Empty shelf: 「未收」 reads better than the account-book 「凡零条」; era line omitted.
    // Han counts are spelled out (一万一千八百七十一) while each line fits the pane's ten
    // characters; if either line would overflow, both switch to digit-by-digit (一一八七一).
    const totalKey =
      (events ? 'atlas.count.events' + (SKY_TABLES[state.type] ? '.' + state.type : '') : 'atlas.count.total') +
      (arr.length === 1 ? '.one' : '');
    const eraKey = events ? 'atlas.count.era.events' : 'atlas.count.era';
    const lines = (fmtN) => [T(totalKey, { n: fmtN(arr.length) }), e && m ? T(eraKey, { era: e[0], n: fmtN(m) }) : ''];
    let [total, eraStr] = lines(isZh(state.lang) ? cjkCount : String);
    if (isZh(state.lang) && (total.length > 10 || eraStr.length > 10)) {
      [total, eraStr] = lines(cjkDigits);
    }
    if (stillSearching()) eraStr = T('atlas.loading');
    const html = arr.length
      ? '<span class="rc-total">' +
        _esc(total) +
        '</span>' +
        (eraStr ? '<span class="rc-era">' + _esc(eraStr) + '</span>' : '')
      : '<span class="rc-total">' + _esc(T(stillLoading() ? 'atlas.loading' : 'atlas.none')) + '</span>';

    // A needle in motion asks on every frame, and most frames change nothing.
    if (html !== _reccountHtml) cnt.innerHTML = _reccountHtml = html;
  }

  // Whether the list on screen is empty only because its data has not arrived yet.
  function stillLoading() {
    if (state.mode !== 'events') return !_loadedPh.has(state.type) || stillSearching();
    if (SKY_TABLES[state.type]) return !SkyMarks.events(state.type).length;
    return stillLoadingTables(state.type);
  }

  function stillLoadingTables(type) {
    return !!EV_CATALOGUED[type] && !(window.EclipseLoader && EclipseLoader.all().length);
  }

  // ---- CJK numeral helpers ----
  // Positional digit-by-digit: 1690 → 一六九〇 (for fan-N-tiao (entry-count) record counts).
  function cjkDigits(n) {
    const D = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    return String(Math.abs(Math.round(n)))
      .split('')
      .map((c) => D[+c])
      .join('');
  }

  // Cardinal place-value spelling up to 99999, e.g. 一万一千八百七十一 (eleven thousand eight
  // hundred seventy-one); an internal 零 (zero) fills a gap, e.g. 一千零六 (one thousand and six).
  function cjkCount(n) {
    const CH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const U = ['', '十', '百', '千'];
    n = Math.abs(Math.round(n));
    if (n === 0) return CH[0];
    if (n >= 100000) return String(n);

    // A leading 十 (ten) drops its 一 (one) only at the very start: 十五 (fifteen), but
    // 一万零一十五 (ten thousand and fifteen).
    const seg = (v, lead) => {
      let out = '',
        zero = false;
      for (let pl = 3; pl >= 0; pl--) {
        const d = Math.floor(v / Math.pow(10, pl)) % 10;
        if (d === 0) {
          if (out) zero = true;
          continue;
        }
        if (zero) {
          out += CH[0];
          zero = false;
        }
        out += lead && pl === 1 && d === 1 && !out ? U[pl] : CH[d] + U[pl];
      }
      return out;
    };
    const wan = Math.floor(n / 10000),
      rem = n % 10000;
    let str = wan ? seg(wan, true) + '万' : '';
    if (rem) str += (wan && rem < 1000 ? CH[0] : '') + seg(rem, !wan);
    return str;
  }

  // Decimal Han numeral below 1000 in the juan-number style: 11 → 十一 (eleven), 106 → 一百六
  // (one hundred six), 160 → 一百六十 (one hundred sixty). The zero after the hundreds is
  // dropped, as in 卷第一百六 (juan 106).
  function cjkDecimal(n) {
    const D = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    n = Math.abs(Math.round(n));
    if (n === 0) return D[0];
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const u = n % 10;
    let s = h ? D[h] + '百' : '';
    if (t) s += (t === 1 && !h ? '' : D[t]) + '十';
    if (u) s += D[u];
    return s;
  }

  // Roman numerals for a positive integer: 106 → CVI (the Western saros label).
  function _roman(n) {
    const R = [
      [1000, 'M'],
      [900, 'CM'],
      [500, 'D'],
      [400, 'CD'],
      [100, 'C'],
      [90, 'XC'],
      [50, 'L'],
      [40, 'XL'],
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let s = '';
    for (const [v, r] of R) for (; n >= v; n -= v) s += r;
    return s;
  }

  // 1-based rank of an eclipse among the catalogue's members of its saros series, by date.
  // Solar and lunar series share numbers, so the series key carries the kind. Rebuilt only
  // when the catalogue size changes, so a call made mid-load does not freeze a short count.
  const _sarosRanks = new Map(); // series → its members' dates in order
  let _sarosRankN = -1;
  function sarosOrdinal(e) {
    const all = EclipseLoader.all();
    if (all.length !== _sarosRankN) {
      _sarosRankN = all.length;
      _sarosRanks.clear();
    }
    const key = e._kind + '|' + e.saros;
    if (!_sarosRanks.has(key)) {
      const members = all.filter((x) => x.saros === e.saros && x._kind === e._kind);
      _sarosRanks.set(
        key,
        members.sort((x, y) => x._peakMs - y._peakMs).map((x) => x.date)
      );
    }
    return _sarosRanks.get(key).indexOf(e.date) + 1 || null;
  }

  // Ordinal place-value spelling for volumes and reign years, e.g. 四十九 (forty-nine).
  function cjkOrdinal(n) {
    const CH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    if (n <= 0) return CH[0] || '〇';
    if (n < 10) return CH[n];
    if (n < 100) {
      const t = Math.floor(n / 10),
        o = n % 10;
      return (t === 1 ? '' : CH[t]) + '十' + (o ? CH[o] : '');
    }
    if (n < 1000) {
      const h = Math.floor(n / 100),
        r = n % 100;
      return CH[h] + '百' + (r < 10 && r > 0 ? '零' + CH[r] : r ? cjkOrdinal(r) : '');
    }
    return String(n); // fallback for >999 (won't occur in this use)
  }

  // Nianhao lookup: returns e.g. "清光绪十六年" for zh-Hans/zh-Hant, null otherwise.
  // Binary search for last era entry where e.y <= yr; falls back for out-of-range years.
  function nianhaoYear(yr, lang) {
    if (!NIANHAO || !NIANHAO.eras || !NIANHAO.eras.length) return null;
    const hant = lang === 'zh-Hant';
    const eras = NIANHAO.eras;
    if (yr < eras[0].y || yr >= 1912) return null; // outside the Jianyuan-to-Xuantong range
    let lo = 0,
      hi = eras.length - 1,
      found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (eras[mid].y <= yr) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (found < 0) return null;
    const e = eras[found];
    const dyn = hant ? e.dt : e.d;
    const name = hant ? e.nt : e.n;
    const startY = e.s !== undefined ? e.s : e.y;
    const reign = yr - startY + 1;
    const reignStr = reign === 1 ? '元年' : cjkOrdinal(reign) + '年';
    return dyn + name + reignStr;
  }

  // Mirrors nianhaoYear but single-line (no dynasty), with explicit `gap` entries for the two
  // real 7th-century interregna: those must fall back to the period label, never silently
  // inherit the previous era's name.
  function nengoYear(yr) {
    if (!NENGO || !NENGO.eras || !NENGO.eras.length) return null;
    const eras = NENGO.eras;
    if (yr < eras[0].y) return null;
    let lo = 0,
      hi = eras.length - 1,
      found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (eras[mid].y <= yr) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (found < 0) return null;
    const e = eras[found];
    if (e.gap) return null;
    const reign = yr - e.y + 1;
    return (e.ja || e.nt) + (reign === 1 ? '元年' : cjkOrdinal(reign) + '年');
  }

  // Normalise two strings for de-dup comparison: collapse whitespace, unify smart
  // quotes/dashes, strip trailing punctuation. Exact equality is too brittle — a
  // trailing full-stop or a curly vs. straight apostrophe makes the same text render twice.
  function _sameText(a, b) {
    function norm(s) {
      if (!s) return '';
      return s
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, '-')
        .replace(/[.,;:!?。，；：！？]+$/, '');
    }
    return norm(a) === norm(b);
  }

  // A source attested in the viewer's own language is its own translation: the corpus
  // draws on public-domain editions in several of the site's own locales, so a reader of
  // one would otherwise meet the same paragraph twice. Render the original alone.
  function transLine(rec, lang, cls) {
    const t = transText(rec, lang);
    if (!t || _sameText(t, rec.orig || '')) return '';
    const shownLang = rec.textMap && Object.keys(rec.textMap).find((k) => rec.textMap[k] === t);
    const ns = shownLang ? cardNotes(rec, lang) : [];
    const marks = ns.length ? Notes.transMarks(t, ns, shownLang) : [];
    const marked = markTrans(t, rec.supplied, shownLang, marks);
    const skip = ns.length ? Notes.glossedPhrases(ns, shownLang) : [];
    const html = paraHtml(
      marked,
      (s) => eraNames(highlightTrans(s, rec), shownLang || lang, lang, skip),
      rec.orig,
      rec.subheads,
      rec.tableNotes
    );
    return (
      '<div class="' +
      cls +
      '" lang="' +
      _esc(shownLang || lang) +
      '">' +
      suppliedSpans(ns.length ? Notes.supMarks(html, ns) : html, shownLang || lang) +
      '</div>'
    );
  }

  // Words the translation adds (an era carried over, an omitted subject) are bracketed by CSS
  // per script, and the note superscripts sit in the same text. All go in as placeholders
  // before escaping and highlighting and become markup after, so none splits an entity.
  const SUP_OPEN = '';
  const SUP_CLOSE = '';

  // The [start, end) of each supplied span within the translation `text` of locale `lang`.
  function suppliedRanges(text, units, lang) {
    return Supplied.ranges(text, units, lang);
  }

  // The translation with its supplied spans bracketed and `marks` ({pos, ns}, from
  // Notes.transMarks) set in. At one offset a closing bracket comes first, then the note mark,
  // then an opening bracket, so a mark after a supplied word falls outside its brackets.
  function markTrans(text, units, lang, marks) {
    if (!lang) return text;
    const at = [];
    suppliedRanges(text, units, lang).forEach(([a, b]) => {
      at.push([a, 2, SUP_OPEN]);
      at.push([b, 0, SUP_CLOSE]);
    });
    marks.forEach((m) => at.push([m.pos, m.rank, m.str]));
    at.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let out = '';
    let from = 0;
    at.forEach(([pos, , str]) => {
      out += text.slice(from, pos) + str;
      from = pos;
    });
    out += text.slice(from);

    // Adjacent spans share one pair of brackets instead of one pair each.
    return out.split(SUP_CLOSE + SUP_OPEN).join('');
  }

  // Round brackets in Chinese and Japanese (GB/T 15834 4.9.3.1), square elsewhere. They are
  // characters of the text, so a copy or a find takes them along.
  const suppliedBrackets = (lang) => (/^(zh|ja)/.test(lang || '') ? ['（', '）'] : ['[', ']']);

  function suppliedSpans(html, lang) {
    const [open, close] = suppliedBrackets(lang);
    return html.replace(//g, '<span class="supplied">' + open).replace(//g, close + '</span>');
  }

  // The translation to show, or the original when this locale has none — a card
  // must never come up blank just because one of the seven renderings is missing.
  function transText(rec, lang) {
    return I18n.pick(rec.textMap, lang, { zh: true }) || rec.orig;
  }

  // ---- Card place / source (structured, per-locale, no embedded English) ----

  const _cjkLang = (l) => l === 'zh-Hans' || l === 'zh-Hant' || l === 'ja';

  // Recursively collect every string leaf out of a value that may be a string, a plain
  // array, or a nested {locale: value} object (gazetteer.json's `modern`/`aliases` shape) —
  // used to build search haystacks without "[object Object]" leaking in.
  function _flattenHay(v) {
    if (v == null) return [];
    if (typeof v === 'string') return [v];
    if (Array.isArray(v)) return v.flatMap(_flattenHay);
    if (typeof v === 'object') return Object.values(v).flatMap(_flattenHay);
    return [];
  }

  // A place is shown by its historical name, with the modern name as a parenthetical gloss
  // where the two differ. The gloss goes through pickDistinct, never pick: a locale where the
  // name never changed would otherwise render "Bogor (now Bogor)".
  function placeLabel(rec, lang) {
    const p = rec.placeI18n;
    if (!p) return _esc(rec.place);
    let html = _esc(I18n.pick(p.name, lang));
    const modern = I18n.pickDistinct(p.modern, p.name, lang);

    // CJK locales: no space before the parenthetical gloss (their punctuation supplies it).
    // Non-CJK: one space inside the span, before the text, never outside it.
    if (modern)
      html +=
        (_cjkLang(lang) ? '<span class="rp-mod">' : '<span class="rp-mod"> ') +
        T('atlas.place.modern', { name: _esc(modern) }) +
        '</span>';
    return html;
  }

  // The historical name alone.
  const placeName = (rec) => (rec.placeI18n ? I18n.pick(rec.placeI18n.name, state.lang) : rec.place);

  // Pointer type of the gesture in flight. Touch has no hover state, so a tap on an elided
  // place name carries two jobs at once (reveal the name, select the record); a mouse never
  // needs this, since hover already revealed the name before the click.
  let _touchTap = false;

  // The width shortfall always cuts the place name's tail, the modern gloss, and a gloss is
  // one indivisible unit — half of `(now Hangzhou)` names nowhere — so it drops whole, never
  // mid-ellipsis, leaving a hairline caret and the full label on the hover card.
  function fitPlaceLabels(root) {
    const rows = [...(root || document).querySelectorAll('.rc-place, .rp-place')].map((el) => ({
      el,
      mod: el.querySelector('.rp-mod'),
      full: el.textContent.trim(),
    }));

    // Write every row, then read every row: a read straight after a write lays the page out
    // again, once per row.
    const overflowing = (list) => list.filter(({ el }) => el.scrollWidth > el.clientWidth + 0.5);

    // Reset first: a re-fit has to start from the full label, not from whatever
    // the previous pass left standing at the previous width.
    for (const { el, mod } of rows) {
      if (mod) mod.classList.remove('is-elided');
      el.classList.remove('has-elision');
    }
    const cut = new Set(overflowing(rows));
    const dropped = [...cut].filter((row) => row.mod);
    for (const { el, mod } of dropped) {
      mod.classList.add('is-elided');
      el.classList.add('has-elision');
    }

    // The caret costs width of its own. If it alone re-overflows the row,
    // spend that width on the name and let the ellipsis stand instead.
    for (const { el } of overflowing(dropped)) el.classList.remove('has-elision');

    // `cut` holds both ways to withhold, the dropped gloss and the clipped name. A dropped gloss
    // leaves its row fitting, so the overflow must be the one measured before the drop.
    for (const row of rows) {
      if (cut.has(row)) {
        // data-gloss, not data-tip: the card wraps, clamps to 260px and accepts the
        // pointer so the name can be dragged and copied; the .is-label chip is
        // nowrap and pointer-transparent, which a long place name outgrows.
        row.el.setAttribute('data-gloss', row.full);
        row.el.setAttribute('tabindex', '0');
      } else {
        row.el.removeAttribute('data-gloss');
        row.el.removeAttribute('tabindex');
      }
    }
  }

  // ja falls back to zh-Hant deliberately: a Chinese book title is written in its traditional
  // form in Japanese, e.g. 宋書 (Book of Song), unlike a place name, where ja needs its own field.
  function sourceTitle(s, lang) {
    return I18n.pick(s.title, lang, { rom: true, zh: true });
  }

  // Names joined by the locale's own list separator; a trailing 等 (et al.) marks the
  // unnamed co-compilers the source itself only gestured at.
  function sourceAuthors(s, lang) {
    if (!s.author || !s.author.length) return '';
    const cjk = _cjkLang(lang);
    const names = s.author.map((a) => (cjk ? a.name : a.rom || a.name));
    let out = names.join(cjk ? '、' : ', ');
    if (s.author.some((a) => a.et_al)) out += cjk ? ' 等' : ' et al.';
    return out;
  }

  // Fill a locus_url template: each {field} placeholder takes that locus key's value,
  // percent-encoded on its own. A field the record does not supply yields no link at all,
  // never a URL with a literal "{volume}" in it.
  function _locusUrl(tmpl, locus) {
    if (!tmpl || !locus) return null;
    let missing = false;
    const url = tmpl.replace(/\{([a-z_]+)\}/g, (_, f) => {
      if (locus[f] == null) {
        missing = true;
        return '';
      }
      return encodeURIComponent(locus[f]);
    });
    return missing ? null : url;
  }

  // ---- Citation Locus ----

  // Prints the locus in the order a citation reads: the work, then where inside it, then which
  // sheet. The locus identifies the passage; the facsimile URL the same object also carries is
  // a separate concern, and reading it alone would leave a card with no juan, issue or page.
  const LOCUS_ORDER = [
    'work',
    'volume',
    'number',
    'chapter',
    'section',
    'entry',
    'part',
    'annal',
    'reign',
    'year',
    'folio',
    'fragment',
    'issue',
    'column',
    'page',
  ];

  // Three registers, and the key decides which: a title is quoted, a leaf number is labelled,
  // everything else prints bare. A value written in Han that already names its own division
  // (its own script's citation segment) takes neither.
  const LOCUS_TITLE = { work: 1, section: 1 };
  const LOCUS_NUMBERED = { volume: 1, number: 1, chapter: 1, entry: 1, folio: 1, fragment: 1, page: 1, annal: 1 };

  // The epochs an annal may be counted from other than the Common Era, keyed by the
  // locus `era` value, each mapped to its own citation pattern.
  const ANNAL_ERA = { spanish: 'atlas.locus.annal_spanish', 'anno-mundi': 'atlas.locus.annal_am' };

  // Nearly every volume value carries its own unit 卷 (juan) inside it, e.g. "卷052", so a
  // label in front of one would double it. A western edition does the same when its own
  // division is not the one the key names, so this tests the value, never the key.
  const _selfLabelled = (v) => /^(第|[㐀-鿿]*[卷冊册頁页葉叶])/.test(v) || /^[A-Za-z]{1,5}\.\s*\d/.test(v);

  // A half-width space parts a Han character from Latin letters or Arabic numerals beside it,
  // and only from those: a spelled-out term like 第七页 (page seven) stays unspaced, but the
  // same word set next to an Arabic digit takes one. Shared with ja, applied site-wide.
  const _locusPad = (v, lang) => ((isZh(lang) || lang === 'ja') && /^[ -~]/.test(v) ? ' ' + v + ' ' : v);

  // ---- Which Apparatus A Citation Is Set In ----

  // Follows the source, not the reader: if the source's own displayed name comes out in Han,
  // the whole citation is set the Chinese way, else it keeps its western frame even on a
  // Chinese page. A CJK locale has no western frame of its own, so English stands in (I18n.ten).
  const TEN = (k, p) => (typeof I18n !== 'undefined' && I18n.ten ? I18n.ten(k, p) : k);

  // The closing mark a hoisted headline ends with, in the locales whose punctuation goes
  // inside it. Empty for every other locale, which is the same as saying "leave it alone".
  const COMMA_INSIDE_QUOTE = { en: '”' };

  // The Chinese apparatus runs its parts together — 《史記》卷二十八《封禪書》 — because each
  // is self-delimiting; only where the script changes does a boundary have to be drawn.
  const _scriptGap = (left, right) => (/[!-~]$/.test(left) !== /^[!-~]/.test(right) && left && right ? ' ' : '');

  // ---- Juan: One Number, Two Archives ----

  // The stored value is the archive's own page name, its 卷 (juan) plus digits, e.g. "卷053",
  // so the number is read back out and reset for the reader: Chinese history journals number
  // a juan in positional Han, and a western-locale reader is owed Arabic digits over a Han string.
  const _HAN_DIGITS = '〇一二三四五六七八九';

  // ○ (U+25CB circle) and 〇 (ideographic zero) read as the same glyph to a reader, so both
  // must parse as zero here.
  const _HAN_VALUE = { 〇: 0, '○': 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const _HAN_SCALE = { 十: 10, 百: 100, 千: 1000 };

  const _hanPositional = (n) => String(n).replace(/\d/g, (d) => _HAN_DIGITS[+d]);

  // The unit word belongs to the book's tradition, not the reader's language: the same graph
  // is juan in a Chinese history, gwon in a Korean one, kan in a Japanese one, romanised the
  // way the source catalogue already does.
  const JUAN_UNIT = {
    chinese: 'juan',
    tangut: 'juan',
    korean: 'gwon',
    japanese: 'kan',
    ryukyuan: 'kan',
    vietnamese: 'quyển',
  };

  function _hanToInt(s) {
    if (/^\d+$/.test(s)) return +s;

    // No scale character means the digits are positional: 一〇五 (one-oh-five) is not 1+0+5.
    if (!/[十百千]/.test(s)) {
      let n = 0;
      for (const ch of s) {
        if (!(ch in _HAN_VALUE)) return null;
        n = n * 10 + _HAN_VALUE[ch];
      }
      return n;
    }
    let total = 0;
    let cur = 0;
    for (const ch of s) {
      if (ch in _HAN_VALUE) cur = _HAN_VALUE[ch];
      else if (ch in _HAN_SCALE) {
        total += (cur || 1) * _HAN_SCALE[ch];
        cur = 0;
      } else return null;
    }
    return total + cur;
  }

  // Null for anything whose juan is not a number to be read, e.g. 卷上 (the upper of two
  // fascicles) or a western volume in Roman numerals; those keep the edition's own name.
  function _juanSegment(v, lang, tt, civ) {
    // Some editions write their juan 卷之十五 (juan fifteen); the middle 之 is phrasing, not a part.
    const m = /^卷之?(\d+|[〇零一二三四五六七八九十百千]+)(.*)$/.exec(v);
    if (!m) return null;
    const n = _hanToInt(m[1]);
    if (n === null) return null;
    const cjk = _cjkLang(lang);

    // Some archives split one juan into parts and write the part as 之二 (part two). Han keeps
    // it; a western citation reads the same thing as the decimal 105.2.
    const tail = cjk ? m[2] : m[2].replace(/^之(.+)$/, (_, t) => '.' + (_hanToInt(t) === null ? t : _hanToInt(t)));
    const unit = cjk ? (lang === 'ja' ? '巻' : '卷') : JUAN_UNIT[civ] || 'juan';
    return tt('atlas.locus.juan', { u: unit, v: (cjk ? _hanPositional(n) : n) + tail });
  }

  // Some archives number their leaves in Han, which a western citation has no way to read;
  // same treatment as the juan. Null for a page written any other way, ranges and column
  // references included.
  const _hanLeaf = (v) => (/^[〇零○一二三四五六七八九十百千]+$/.test(v) ? _hanToInt(v) : null);

  // Decide a title's brackets from that title's own script, never the source's: a Chinese
  // paper's own name earns 《》 (Chinese book-title marks), but a French headline it carried
  // stayed Latin and takes western quotes. Returns the dictionary and locale the value is set from.
  function _titleCite(v, cite, tt) {
    return _cjkLang(cite) && !_hasCJK(v) ? { cite: 'en', tt: TEN } : { cite, tt };
  }

  // A journal or a book is cited by an italic title in the western manner and by its own
  // brackets in CJK; the locale pattern supplies the brackets where a script has them.
  function _workTitle(v, lang, tt) {
    const t = tt('atlas.locus.work', { v: _esc(v) });
    return _cjkLang(lang) ? t : '<i>' + t + '</i>';
  }

  // A serial's headline precedes the paper that carried it (the CMOS newspaper order); a
  // classical work's division name is not a headline and stays after the juan, hence the two
  // pieces returned. `cite`/`tt` follow the source; `absorbed` is the key already set elsewhere.
  function locusLabel(rec, cite, tt, absorbed, link) {
    const lo = rec.locus;
    if (!lo) return { head: '', tail: '' };
    const han = _cjkLang(cite);
    const headline = lo.issue && lo.section ? lo.section : '';
    const out = [];
    for (const k of LOCUS_ORDER) {
      const v = lo[k];
      if (!v || k === absorbed || (k === 'section' && headline)) continue;

      // A fascicle and its leaf are one reference (e.g. "fascicle 2, leaf 1"): the fascicle
      // carries the leaf and the leaf does not print again after it.
      if (k === 'page' && lo.part && _hanLeaf(v) !== null) continue;
      let s;
      if (k === 'part') {
        const leaf = lo.page && _hanLeaf(lo.page) !== null ? _hanLeaf(lo.page) : null;
        const n = _hanToInt(v);
        if (han) s = _esc(v) + (leaf === null ? '' : '之' + _hanPositional(leaf));
        else s = (n === null ? _esc(v) : n) + (leaf === null ? '' : '.' + leaf);
        out.push({ k, s });
        continue;
      }

      // The issue is a stored Gregorian date, so it is written the way every other date
      // on the site is written rather than left as the dashed ISO string.
      if (k === 'issue') s = _esc(_gregEquivReadable(v, cite, tt));
      else if (k === 'work') {
        const w = _titleCite(v, cite, tt);
        s = _workTitle(v, w.cite, w.tt);
      } else if (k === 'volume' && _juanSegment(v, cite, tt, rec.civ)) s = _juanSegment(v, cite, tt, rec.civ);
      else if (k === 'page' && _hanLeaf(v) !== null)
        s = tt('atlas.locus.page', { v: han ? _hanPositional(_hanLeaf(v)) : _hanLeaf(v) });

      // A standing column is the paper's own department, not the piece's title, so the history
      // journals set it after the date in quotation marks; a western citation names it in
      // roman. Its script picks the marks, as a headline's does.
      else if (k === 'column') s = _titleCite(v, cite, tt).tt('atlas.locus.column', { v: _esc(v) });

      // A Han citation names an annal in positional Han with no pad; a value already in Han
      // that ends in its own year word (年) is a whole segment and takes no second one. An
      // annal counted from another epoch (Spanish era, anno mundi) names that epoch instead.
      else if (k === 'annal' && ANNAL_ERA[lo.era])
        s = tt(ANNAL_ERA[lo.era], {
          v: han && /^\d+$/.test(v) ? _hanPositional(v) : _esc(v),
        });
      else if (k === 'annal' && han && /^\d+$/.test(v)) s = tt('atlas.locus.annal', { v: _hanPositional(v) });
      else if (k === 'annal' && /年$/.test(v)) s = tt('atlas.locus.annal_reign', { v: _esc(v) });
      else if (LOCUS_TITLE[k] && !/^\d+$/.test(v)) s = _titleCite(v, cite, tt).tt('atlas.locus.' + k, { v: _esc(v) });
      else if (LOCUS_NUMBERED[k] && !_selfLabelled(v))
        s = tt('atlas.locus.' + k, { v: _locusPad(_esc(v), cite) }).trim();
      else s = _esc(v);
      if (link && link.k === k)
        s = '<a class="src-link" href="' + _esc(link.url) + '" target="_blank" rel="noopener">' + s + '</a>';
      out.push({ k, s });
    }
    let s = '';
    for (const p of out) {
      if (!s) s = p.s;
      else if (!han) s += tt('atlas.locus.sep') + p.s;

      // The leaf reference closes a Chinese citation and takes the comma that stands before
      // it, as does a paper's column after its date; everything above them runs on.
      else if (p.k === 'page' || p.k === 'folio' || p.k === 'column') s += tt('atlas.locus.sep_leaf') + p.s;
      else s += _scriptGap(s, p.s) + p.s;
    }

    // The credit line names who wrote the piece, so it stands with the piece's title, ahead
    // of the paper, joined on a space as the page set it under the headline.
    const credit = lo.byline ? _esc(lo.byline) : '';

    // The headline's own locale travels out with it, so the caller's closing-quote comma is
    // keyed to the locale that actually supplied that mark.
    if (!headline) return { head: credit, headCite: cite, tail: s };
    const h = _titleCite(headline, cite, tt);
    const title = h.tt('atlas.locus.section', { v: _esc(headline) });
    return { head: credit ? title + ' ' + credit : title, headCite: h.cite, tail: s };
  }

  function sourceLabel(rec, lang) {
    const s = rec.sref;

    // The locus is stored in the glyphs of the edition; the page prints it in its own.
    const own = rec.locusShown && rec.locusShown[lang];
    if (own) rec = { ...rec, locus: { ...rec.locus, ...own } };

    // A source is cited by its title, else by its author, else by its bare attribution. The
    // card carries the work's name alone; the compiler stays available in sources.json but
    // printing it on every card would be noise. No entry at all is a data error, shown bare.
    const txt = s ? sourceTitle(s, lang) || sourceAuthors(s, lang) || s.attribution || '' : rec.srcKey;

    // The apparatus follows the source: a name that came out in Han can carry a Chinese
    // citation, a name that stayed Latin cannot and takes the western one instead.
    const cite = _cjkLang(lang) && !_hasCJK(txt) ? 'en' : lang;
    const tt = cite === lang ? T : TEN;

    // A reign names a division of the work itself, so the Chinese apparatus sets it inside the
    // title's own brackets on the interpunct compound titles already use, rather than letting
    // it run on after them; it then leaves the locus, or it would be cited twice.
    const inTitle = _cjkLang(cite) && rec.locus && rec.locus.reign && /[》』]$/.test(txt);
    const name = inTitle ? txt.slice(0, -1) + '·' + rec.locus.reign + txt.slice(-1) : txt;

    // A paper's name is stored bare, unlike a book's, so the apparatus supplies its own title
    // marks here (Chinese book-title marks, Japanese quotation marks, or italics).
    const serial = s && s.genre === 'newspaper' && txt === sourceTitle(s, lang);
    const shown = serial ? _workTitle(name, cite, tt) : _esc(name);

    // A source cited by its author is a paper in a journal: the link opens that paper, so it
    // hangs on the paper's title, else on the journal's, as journal sites set it.
    const lo = rec.locus || {};
    const byAuthor = s && !sourceTitle(s, lang);
    const linkKey = rec.srcUrl && byAuthor ? (lo.section && !lo.issue ? 'section' : lo.work ? 'work' : '') : '';
    const body =
      rec.srcUrl && !linkKey
        ? '<a class="src-link" href="' + _esc(rec.srcUrl) + '" target="_blank" rel="noopener">' + shown + '</a>'
        : shown;

    // Show transmission kind so readers know when they are reading a translation or
    // a passage preserved only via another work (CMOS 18e §14.260 visibility principle).
    const editions = (s && s.editions) || [];
    const cons = editions.find((e) => e && e.consulted === true) || editions[0] || {};
    const kind = cons.kind;
    const loc = locusLabel(rec, cite, tt, inTitle ? 'reign' : '', linkKey && { k: linkKey, url: rec.srcUrl });
    let suffix = '';
    if (kind === 'trans' && cons.by)
      suffix = '<span class="src-via">' + T('atlas.src_via_trans', { by: cons.by }) + '</span>';
    else if (kind === 'quot' && cons.by)
      suffix = '<span class="src-via">' + T('atlas.src_apud', { by: cons.by }) + '</span>';
    else if (kind === 'cite') suffix = '<span class="src-via">' + T('atlas.src_catalog') + '</span>';

    // The deep link stays on the publication's own name: it resolves to that issue or juan,
    // not to the piece, so hanging it on the headline would promise more than it gives. A
    // Chinese citation separates the piece from the paper with its own comma, not an interpunct.
    const sep = _cjkLang(cite) ? tt('atlas.locus.sep_leaf') : tt('atlas.locus.sep');
    let head = loc.head ? loc.head + sep : '';

    // CMOS 6.9 tucks the comma inside the closing quotation mark, and American practice is
    // alone in that: the French guillemets and the CJK brackets take it outside. Keyed to
    // the locale that asks for it rather than applied to every quoted headline.
    const inside = COMMA_INSIDE_QUOTE[loc.headCite];
    if (inside && loc.head.endsWith(inside) && sep[0] === ',')
      head = loc.head.slice(0, -inside.length) + ',' + inside + sep.slice(1);

    // A Chinese citation carries no comma between the book and the juan, so the joint
    // between the source's name and its locus obeys the apparatus too.
    const join = _cjkLang(cite) ? _scriptGap(name, loc.tail) : sep;
    return T('atlas.src') + head + body + (loc.tail ? join + loc.tail : '') + suffix;
  }

  // ---- Card Notes ----

  // The sentence patterns of the locale being rendered, which search also asks for in
  // English under any reader locale. A miss comes back as null rather than as the key, so
  // js/notes.js can tell an absent sentence pattern from a present one.
  const _noteKey = (lang) => (k) => I18n.tIn(lang, k);

  // A record's notes rendered in one locale, numbered in reading order. Kept on the record
  // per locale: the card, the popup and the search haystack all read the same rendering.
  function cardNotes(rec, lang) {
    if ((!rec.notes && !rec.marks) || typeof Notes === 'undefined') return [];
    rec._notes = rec._notes || {};
    if (!rec._notes[lang]) {
      const t = transText(rec, lang);
      const shown = t && !_sameText(t, rec.orig || '') ? t : '';
      const transLang = shown && rec.textMap ? Object.keys(rec.textMap).find((k) => rec.textMap[k] === shown) : '';
      rec._notes[lang] = Notes.render(
        {
          notes: (rec.notes || []).concat(
            rec.marks
              ? Notes.dateUnits(rec.marks, rec.textMap, rec.orig, { lat: rec.lat, lon: rec.lon, date: rec.date })
              : []
          ),
          text_orig: rec.orig,
          text_zh: rec.textMap ? rec.textMap['zh-Hans'] || '' : '',
          trans: transLang ? shown : '',
          trans_lang: transLang,
        },
        lang,
        _noteKey(lang)
      );
    }
    return rec._notes[lang];
  }

  // The superscript after a header field or the source line: every unit anchored there.
  function noteMark(rec, lang, at) {
    const ns = cardNotes(rec, lang).filter((u) => u.at === at && u.html);
    return ns.length
      ? Notes.supHtml(
          ns.map((u) => u.n),
          ns
        )
      : '';
  }

  // The original text with its superscripts. The marks go in as placeholders before the text
  // is escaped and highlighted, and become markup after, so no mark splits an entity or a tag.
  function origHtml(rec, lang) {
    const ns = cardNotes(rec, lang);
    const text = ns.length ? Notes.markOrig(rec.orig, ns) : rec.orig;
    const html = paraHtml(
      text,
      (s) => eraNames(highlightPhrase(s, rec), 'orig', lang),
      rec.orig,
      rec.subheads,
      rec.tableNotes
    );
    return ns.length ? Notes.supMarks(html, ns) : html;
  }

  // The notes area: a numbered list whose numbers match the superscripts.
  function noteList(rec, lang, cls) {
    const ns = cardNotes(rec, lang).filter((u) => u.html && !u.hover);
    if (!ns.length) return '';
    const back = (n) => '<a href="#" class="nback" data-n="' + n + '">↑</a> ';
    return (
      '<ol class="' +
      cls +
      '">' +
      ns
        .map(
          (u) =>
            '<li value="' +
            u.n +
            '" data-n="' +
            u.n +
            '"><span class="nnum">[' +
            u.n +
            ']</span>' +
            back(u.n) +
            u.html +
            '</li>'
        )
        .join('') +
      '</ol>'
    );
  }

  // ---- Note And Footnote Links ----

  // One delegated listener serves every card and popup. The jump stays inside the record it
  // was clicked in and never touches location.hash, which the permalink owns.
  function flash(el) {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    el.classList.remove('n-flash');
    void el.offsetWidth;
    el.classList.add('n-flash');
  }

  function onNoteLink(e) {
    const a = e.target.closest && e.target.closest('a.nlink, a.nback, a.fnlink');
    if (!a) return;
    const box = a.closest('.reccard, .rp');
    if (!box) return;
    e.preventDefault();
    const n = a.dataset.n;
    let to = null;
    if (a.classList.contains('nlink'))
      to = box.querySelector('.rc-note li[data-n="' + n + '"], .rp-note li[data-n="' + n + '"]');
    else if (a.classList.contains('nback')) to = box.querySelector('a.nlink[data-n="' + n + '"]');
    else {
      const text = a.closest('.rc-trans, .rc-orig, .rp-trans, .rp-orig');
      to = text && text.querySelector('.rec-fn p[data-fn="' + CSS.escape(a.dataset.fn) + '"]');
    }
    if (to) flash(to);
  }

  // Search reads the notes as rendered in the reader's locale and in English, the fallback
  // every locale shares, with the markup stripped.
  function noteHay(rec) {
    if (!rec.notes && !rec.marks) return '';
    const lang = state.lang;
    if (rec._noteHay && rec._noteHay.lang === lang) return rec._noteHay.text;
    const parts = cardNotes(rec, lang).concat(lang === 'en' ? [] : cardNotes(rec, 'en'));
    const text = parts.map((u) => u.html.replace(/<[^>]+>/g, '')).join(' ');
    rec._noteHay = { lang, text };
    return text;
  }

  // The translations and the original as the card shows them, supplied brackets and note numbers
  // included, so a search finds what a copy takes. Marked in the reader's locale, memoised.
  function shownHay(rec) {
    if (!rec.supplied && !rec.notes && !rec.marks) return '';
    const lang = state.lang;
    if (rec._shownHay && rec._shownHay.lang === lang) return rec._shownHay.text;
    const ns = cardNotes(rec, lang);
    const plain = (s, l) => {
      const [open, close] = suppliedBrackets(l);
      return Notes.plainMarks(s).split(SUP_OPEN).join(open).split(SUP_CLOSE).join(close);
    };
    const parts = Object.entries(rec.textMap || {}).map(([k, t]) =>
      plain(markTrans(t, rec.supplied, k, ns.length ? Notes.transMarks(t, ns, k) : []), k)
    );
    if (ns.length) parts.push(Notes.plainMarks(Notes.markOrig(rec.orig, ns)));
    const text = parts.join(' ');
    rec._shownHay = { lang, text };
    return text;
  }

  // ---- State (ORBIS Single Source) ----

  // Default view = Eurasia: range[0] is -762 Bur-Sagale (the chronology keystone), focusN is
  // 1919 Eddington (also the basemap's own default when no event is selected), and range[1]
  // is 1931, a rolling public-domain wall (current year − 95) recomputed when the wall moves.

  // site is a same-coordinate scope from a spiderfy overflow chip; mode is 'records' or 'events'
  // (all-events, paged), with selEv the selected event key in all-events mode.

  // DEFAULTS is the only copy of these values: js/permalink.js reads them here to omit a
  // param still at default, and the object is frozen so the exported copy cannot drift.
  const DEFAULTS = Object.freeze({
    Y0,
    Y1,
    focusYear: 1919,
    range: Object.freeze([-762, 1931]),
  });

  const state = {
    lang: 'en',
    type: 'solar',
    q: '',
    sel: null,
    mode: 'records',
    selEv: null,
    site: null, // {key, rec, only, q}: the place the rail lists, see listSite
    focusN: normYear(DEFAULTS.focusYear),
    range: [DEFAULTS.range[0], DEFAULTS.range[1]],
  };

  // Shared list pager for records and all-events (only one renders into #list at a time).
  // [winStart, winEnd) index into the current mode's sorted array. winSeedKey remembers what
  // the window was seeded for: a plain re-render preserves it, a filter change re-seeds it.
  let winStart = 0,
    winEnd = 0,
    winLen = 0,
    winSeedKey = '';

  // Row (window-relative) the next render must park at the top of #list, or -1. A freshly
  // seeded window straddles the focus, so without this the list opens scrolled INITIAL_BEFORE
  // rows before the year the reader is looking at.
  let winFocusRow = -1;

  // Cards left visible above the focus card when a window opens on it.
  const FOCUS_LEAD_IN = 2;
  const INITIAL_BEFORE = 10,
    INITIAL_AFTER = 10,
    PAGE_SIZE = 20,
    MAX_WINDOW = 60;

  let map = null,
    eclipseCtl = null,
    markerLayer = null,
    markerById = {};
  let bandLayer = null; // central-band shadow overlay (total/annular eclipse path)
  const _bandCache = new Map(); // date → Promise<band ring | null> (see drawBands)
  let _bandToken = 0; // guards against stale async band draws
  let _viewFrom = 0,
    _viewTo = 0; // last measured on-screen card slice (see viewSlice)
  let RECS = []; // mapped records within the service window
  let _recsRev = 0; // raised whenever RECS grows
  const _byId = new Map(); // record id → record
  const _byEvent = new Map(); // evKey → its records, in RECS order
  const _byName = new Map(); // kind|designation → its records, likewise
  const _byLink = new Map(); // linkKey → its records, in RECS order
  const recById = (id) => (id && _byId.get(id)) || null;
  let MANIFEST = null; // data/records/manifest.json (file list + per-file counts)
  const _loadedPh = new Set(); // phenomena whose shards are already in RECS
  const _phLoading = new Map(); // phenomenon → in-flight load Promise, dedupes concurrent asks
  let CIV_COUNT = {}; // civ → corpus-wide record count, read off the manifest
  let CIV_NAMES = {}; // civ → civilizations.json row, for the civ-name search
  let PRESENT_CIVS = []; // civs actually present (ordered by Seal.CIVS)

  // record_id → visibility.json row, machine-derived; no row means visible. The source's own
  // claim lives on the record as source_claim, and the two are read side by side.
  let VIS = {};
  let NIANHAO = null; // Chinese reign-era line of data/concordance/eras.json
  let NENGO = null; // Japanese era line of data/concordance/eras.json
  let ERA_LINES = {}; // all lines of data/concordance/eras.json

  // Place concordance keyed by place_key, the sole source of a record's place name and
  // coordinates; _map below reads it for every record.
  let GAZ = {};

  // Flatten rather than take Object.values: a civ row may nest an `eras` array of
  // era-name overrides, and a reader who searches Norse must still reach the saga
  // records whose span name is Nordic.
  const _civHay = _once((civ) => {
    const row = CIV_NAMES[(civ || '').toLowerCase()];
    return row ? _flattenHay(row).join(' ') : civ || '';
  });

  // The names of a place in every locale, `modern` and `aliases` included: nested objects, which
  // a plain join would print as "[object Object]".
  const _placeHay = _once((key) => (GAZ[key] && GAZ[key].name ? _flattenHay(GAZ[key]).join(' ') : ''));

  // Every form of a source's citation, title, romanization, English title, compiler and
  // translator, whichever the card shows.
  const _sourceHay = _once((key) => {
    const se = key ? SOURCES[key] : null;
    if (!se) return key || '';
    const consulted = _consulted(se);
    return [
      Object.values(se.title || {}).join(' '),
      (se.author || []).map((a) => a.name + ' ' + (a.rom || '')).join(' '),
      consulted.by || '',
      consulted.title || '',
      se.attribution || '',
      key,
    ].join(' ');
  });

  const _consulted = (se) => {
    const editions = (se && se.editions) || [];
    return editions.find((e) => e && e.consulted === true) || editions[0] || {};
  };

  // Thousands of records share a few hundred places, sources and civilizations. The tables these
  // read are set once, before the first record is mapped.
  function _once(fn) {
    const memo = new Map();
    return (key) => {
      if (!memo.has(key)) memo.set(key, fn(key));
      return memo.get(key);
    };
  }

  // ---- Corpus Loading ----

  // data/web/records/<phenomenon>.json holds of every record what the map, the timeline and the
  // list's order need; the texts stay in data/web/texts until a card or a search asks for them.

  // Never let it reject, since boot awaits it before building markerLayer, and never let a
  // failure latch: resolve false and drop the _phLoading entry, so the next ask retries.
  // Concurrent callers share one promise.
  function loadPhenomenon(ph) {
    if (_loadedPh.has(ph)) return Promise.resolve(false);
    if (_phLoading.has(ph)) return _phLoading.get(ph);
    const job = _register(ph)
      .then(async (files) => {
        const recs = [];
        await _inSlices(
          Object.entries(files).flatMap(([name, rows]) => rows.map((row) => [ph + '/' + name, row])),
          ([file, row]) => {
            const r = _map(row);
            r.file = file;
            if (r.year != null && r.year >= Y0 && r.year <= Y1) recs.push(r);
          }
        );
        _addRecords(recs);
        _loadedPh.add(ph);
        _phLoading.delete(ph);
        _registers.delete(ph);
        _rescoreImportance();
        return true;
      })
      .catch((e) => {
        _phLoading.delete(ph);
        _registers.delete(ph);
        console.warn('[atlas] register failed to load; next ask retries:', ph, e);
        return false;
      });
    _phLoading.set(ph, job);
    return job;
  }

  const _registers = new Map(); // phenomenon → the Promise of its file, dropped once read
  function _register(ph) {
    if (!_registers.has(ph)) _registers.set(ph, _json(`data/web/records/${ph}.json`));
    return _registers.get(ph);
  }

  const _json = (url) =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return r.json();
    });

  // Work through a list in short stretches, handing the thread back between them, so the page
  // keeps answering. `going` ends it early.
  const SLICE_MS = 12;
  async function _inSlices(list, each, going) {
    let began = performance.now();
    for (const item of list) {
      if (going && !going()) return;
      each(item);
      if (performance.now() - began > SLICE_MS) {
        await _yield();
        began = performance.now();
      }
    }
  }

  // ---- Record Texts ----

  const _textFiles = new Map(); // text file → the Promise of its records being filled in

  // Fill in the texts of these records. Resolves once they are in or have failed to arrive;
  // a failure is asked for again next time.
  function bringTexts(recs) {
    const files = new Set(recs.filter((r) => !r.full).map((r) => r.file));
    return Promise.all([...files].map(_bringFile));
  }

  function _bringFile(file) {
    if (_textFiles.has(file)) return _textFiles.get(file);
    const job = _json(`data/web/texts/${file}.json`)
      .then((rows) => _inSlices(rows, _fillIn))
      .catch((e) => {
        _textFiles.delete(file);
        console.warn('[atlas] texts failed to load; next ask retries:', file, e);
      });
    _textFiles.set(file, job);
    return job;
  }

  // The record object stays the same one: markers, lists and indexes hold on to it.
  function _fillIn(row) {
    const r = _byId.get(row.record_id);
    if (!r || r.full) return;
    Object.assign(r, _map(row), { imp: r.imp, full: true });
    _hays.of.delete(r.id);
  }

  // A search reads every text of its phenomenon. Until they are in, it finds records by place,
  // source, date and civilization; then the list is drawn again.
  const FILES_AT_ONCE = 6;
  const _searchable = new Map(); // phenomenon → {done, failed}
  function openTexts(ph) {
    if (_searchable.has(ph)) return _searchable.get(ph).job;
    const task = { done: false, failed: false };
    task.job = loadPhenomenon(ph).then(async () => {
      const own = RECS.filter((r) => r.type === ph);
      const files = [...new Set(own.filter((r) => !r.full).map((r) => r.file))];
      const work = async () => {
        while (files.length) await _bringFile(files.pop());
      };
      await Promise.all(Array.from({ length: FILES_AT_ONCE }, work));

      // Gathered here a slice at a time; the list would gather them all at once.
      await _inSlices(own, _hay, () => _searching || !!state.q.trim());
      task.done = true;
      task.failed = !own.length || own.some((r) => !r.full);
      _recsRev++;
      if (!state.q.trim() || state.type !== ph) return;
      renderList();
      drawTimeline();
      drawMarkers();
    });
    _searchable.set(ph, task);
    return task.job;
  }

  const stillSearching = () =>
    state.mode === 'records' && !!state.q.trim() && !(_searchable.get(state.type) || {}).done;

  // A message, not a timer: browsers hold nested timers back by at least 4 ms.
  const _channel = new MessageChannel();
  const _waiting = [];
  _channel.port1.onmessage = () => _waiting.shift()();
  const _yield = () =>
    new Promise((done) => {
      _waiting.push(done);
      _channel.port2.postMessage(0);
    });

  function _addRecords(recs) {
    const file = (index, key, r) => {
      const held = index.get(key);
      if (held) held.push(r);
      else index.set(key, [r]);
    };
    for (const r of recs) {
      _byId.set(r.id, r);
      file(_byEvent, evKey(r.date, r.type), r);
      file(_byLink, linkKey(r), r);
      if (r.ident && r.ident.designation) file(_byName, r.type + '|' + SkyMarks.starOf(r.ident.designation), r);
    }
    RECS = RECS.concat(recs);
    _recsRev++;
  }

  // civCount comes off the manifest, so the rarity term is exact from the first
  // frame and does not shift as later registers land. vantage is a property of the
  // records actually held, so it is recomputed on every merge.
  function _rescoreImportance() {
    const vantage = {};
    RECS.forEach((r) => {
      vantage[r.date] = (vantage[r.date] || 0) + 1;
    });
    RECS.forEach((r) => {
      r.imp = computeImp(r, CIV_COUNT[r.civ] || 0, vantage[r.date] || 1);
    });
  }

  // ---- Data Mapping: Record To Card Shape ----

  // Resolved by key from data/records/sources.json in init(), populated before _map runs.
  let SOURCES = {};

  function _map(r) {
    // gazetteer.json (via GAZ) is the sole authority for place: a record carries only
    // place.key.
    const placeKey = r.place.key || '';
    const g = GAZ[placeKey] || {};

    // The gazetteer entry is already the display block; the numeric lat/lon/since/until
    // alongside name/modern/aliases are ignored by both the label and the search haystack.
    const placeI18n = g.name ? g : null;
    const placeName = (g.name && g.name['zh-Hans']) || placeKey || '';

    // The source link is, in priority order: r.source.url (a rare per-record escape hatch),
    // edition.locus_url with r.source.locus filled in (the common multi-volume case), or
    // edition.url (the source's single default page).
    const sk = (r.source || {}).key;
    const se = sk ? SOURCES[sk] : null;
    const consulted = _consulted(se);
    const srcUrl = r.source.url || _locusUrl(consulted.locus_url, r.source.locus) || consulted.url || null;

    // A serial's column heading belongs to the CITATION, not to text_orig, so the citation
    // haystack is what has to carry it. Leave it out and searching "Jardin des Plantes"
    // silently stops reaching the records headed that way.
    const locus = r.source.locus || null;
    const locusShown = r.source.locus_shown || null;
    const locusHay = [locus, ...Object.values(locusShown || {})].flatMap((l) => Object.values(l || {})).join(' ');

    const textMap = r.text || null; // BCP-47 locale map
    const translit = r.translit || ''; // romanization of text_orig, where authored
    const notes = r.notes && r.notes.length ? r.notes : null; // typed note units, usually absent
    const supplied = r.supplied && r.supplied.length ? r.supplied : null; // words the translation adds

    // The foreign era years and unequal hours the translations print, each a hover card.
    const marks = r.date && (r.date.epoch || r.date.hour) ? r.date : null;
    const ident = r.object || null; // {key, designation?}
    const datePrecision = (r.date || {}).precision || 'day';

    return {
      id: r.record_id,
      civ: (r.civilization || '').toLowerCase(),
      type: (r.phenomenon || 'solar').toLowerCase(),
      year: _eventYear(r.event_date),
      date: r.event_date,
      dateVerbatim: (r.date || {}).verbatim || '', // the source's own date wording, searchable
      ekey: r.event_key || '', // hand-verified "one phenomenon" link (see linkKey)
      place: placeName,
      lat: g.lat,
      lon: g.lon,
      orig: r.text_orig || '',
      subheads: r.subheads || null,
      tableNotes: r.table_notes || null,
      cjk: _hasCJK(r.text_orig),
      translit,
      textMap,
      placeI18n,
      sref: se || null,
      srcKey: sk || '', // shown only when the key resolves to no sources.json entry
      srcUrl,
      locus,
      locusShown,
      srcHay: _sourceHay(sk) + ' ' + locusHay,
      sig: r.significance || null,
      conf: r.confidence || null,
      claim: r.source_claim || null,
      vis: (VIS[r.record_id] || {}).bucket || null,
      notes,
      marks,
      supplied,
      // Searching a civ by ANY of its seven names. Filled here rather than back-filled
      // after load, so a deferred shard's records are as searchable as the boot ones.
      civHay: _civHay(r.civilization),
      placeHay: _placeHay(placeKey),
      placeRank: g.rank,
      ident,
      datePrecision,
      lunarMonth: r.lunar_month ?? null,
      skyPos: r.sky_position || '', // occultation target, used by transientGlyph
      sep: r.separation || null, // {deg, uncertainty_deg, ruler}, see separationL1
      imp: 0,
    };
  }

  // ---- Filters ----

  // Search terms for a record's observation flags, resolved on demand since a head word is
  // whatever the reader's active locale says, and the locale can change under a running page.
  // Both the active locale and English go in; the memo is dropped whole on a locale change.
  let _statusHayMap = {};
  let _statusHayLang = '';

  function _statusHay(rec) {
    const slugs = [];
    if (rec.claim && rec.claim !== 'seen') slugs.push('claim_' + rec.claim);
    if (_SKY_GLOSS[rec.vis]) slugs.push(_SKY_GLOSS[rec.vis]);
    if (!slugs.length) return '';
    if (_statusHayLang !== state.lang) {
      _statusHayMap = {};
      _statusHayLang = state.lang;
    }
    const key = slugs.join('|');
    if (_statusHayMap[key] == null) {
      const words = [];
      slugs.forEach((s) => {
        words.push(_glossText(s + '.term'));
        if (typeof I18n !== 'undefined' && I18n.ten) words.push(I18n.ten('glossary.' + s + '.term'));
      });
      _statusHayMap[key] = words.join(' ');
    }
    return _statusHayMap[key];
  }

  // The event's type name as the ear prints it, so "Moon–Jiao appulse" or "Total solar
  // eclipse" finds its records. Memoised per record for the active locale.
  function _typeHay(r) {
    const lang = state.lang;
    if (r._typeHay && r._typeHay.lang === lang) return r._typeHay.text;
    let text = '';
    if (r.type === 'solar' || r.type === 'lunar') {
      const e = eventIndex().get(evKey(r.date, r.type));
      const kindKey = e ? String(e.kind || '').toLowerCase() : '';
      if (kindKey) text = T('eclipse.type.' + r.type + '.' + kindKey);
      else return ''; // events may still be loading: leave the memo empty
    } else if (r.type === 'appulse' || r.type === 'conjunction') {
      if (sepTrusted(r.sep)) text = separationEvent(r.sep, lang);
    } else {
      text = transientL1(r, lang).replace(/<[^>]*>/g, ' ');
    }
    r._typeHay = { lang, text };
    return text;
  }

  // The forms a reader may type for a stored date: the stored Gregorian one and, before the 1582
  // reform, the Julian one every card shows ("-000762-06-07" is also -762-06-15). The year is a
  // STRING because matching it is a prefix test; parts a record lacks come back null.
  const _ymdMemo = new Map();

  function _ymdForms(iso) {
    let forms = _ymdMemo.get(iso);
    if (forms) return forms;
    const m = /^(-?\d+)(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(iso || '');
    forms = [];
    if (m) {
      const ystr = (y) => (y < 0 ? '-' : '') + Math.abs(y);
      const y = +m[1],
        mo = m[2] == null ? null : +m[2],
        d = m[3] == null ? null : +m[3];
      forms.push({ y: ystr(y), mo, d });
      if (mo != null) {
        const cal = _civilYmd({ y, m: mo, d: d || 1 }, d == null ? 2 : 3);
        if (cal.julian) forms.push({ y: ystr(cal.y), mo: cal.m, d: d == null ? null : cal.d });
      }
    }
    _ymdMemo.set(iso, forms);
    return forms;
  }

  // Every reading of one date token. A leading "=" marks a year typed with its era, which
  // must then match whole (see _eraToAstro).
  function _parseDateQ(tok) {
    if (tok[0] !== '=') return _dateReadings(tok);
    const alts = _dateReadings(tok.slice(1));
    return alts && alts.map((d) => ({ ...d, exact: true }));
  }

  // The readings themselves: ISO, 年月日 (year/month/day), slashed or dotted, YYYYMMDD,
  // day or month first before the year (05/06/1912 reads both ways), 月日 (month/day) with a null
  // year matching any year. BCE years arrive already signed from _eraToAstro. Null when not a date.
  function _dateReadings(tok) {
    const md = /^(\d{1,2})月(\d{1,2})日?$/.exec(tok);
    if (md) return [{ y: null, mo: +md[1], d: +md[2] }];
    const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(tok);
    if (compact) return [{ y: compact[1].replace(/^0*/, '') || '0', mo: +compact[2], d: +compact[3] }];
    const s = tok
      .replace(/日/g, '')
      .replace(/[年月．./／]/g, '-')
      .replace(/-+$/, '');
    const yLast = /^(\d{1,2})-(\d{1,2})-(\d{3,4})$/.exec(s);
    if (yLast) {
      const y = yLast[3].replace(/^0*/, '') || '0',
        a = +yLast[1],
        b = +yLast[2];
      const alts = [];
      if (b >= 1 && b <= 12) alts.push({ y, mo: b, d: a });
      if (a >= 1 && a <= 12 && a !== b) alts.push({ y, mo: a, d: b });
      return alts.length ? alts : null;
    }
    const m = /^(-?)(\d{1,6})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/.exec(s);
    if (!m) return null;
    return [
      {
        y: m[1] + (m[2].replace(/^0*/, '') || '0'),
        mo: m[3] == null ? null : +m[3],
        d: m[4] == null ? null : +m[4],
      },
    ];
  }

  // Rank of the best reading in `alts` against a parsed date, or -1 if none fits. A year is a
  // prefix test unless marked exact; its sign rides in the string, so "18" cannot reach -18.
  // Month and day match whole: 3 月 (March) reaches neither month 30 nor a year-only record.
  function _dateRank(forms, alts) {
    let best = -1;
    for (const ymd of forms) {
      for (const d of alts) {
        if (d.y != null && (d.exact ? ymd.y !== d.y : ymd.y.indexOf(d.y) !== 0)) continue;
        if (d.mo != null && ymd.mo !== d.mo) continue;
        if (d.d != null && ymd.d !== d.d) continue;
        const r = d.y == null ? 0 : ymd.y.length - d.y.length;
        if (best < 0 || r < best) best = r;
      }
    }
    return best;
  }

  // Parsed once per query string and locale, since both lists match every row on each keystroke.
  // `dates` and `words` split the tokens for the events list; `toks` keeps each raw token beside
  // its date readings for the records list, which tries both.
  let _parsedFor = null,
    _parsedQ = null;

  // Month names a reader may type, long and short in all seven locales, plus the active card's
  // own abbreviations. Compared without accents or a trailing dot, so "fevr" finds "févr.".
  let _monthRe = null,
    _monthNum = null,
    _monthLang = '';

  const _foldMonth = (s) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\.$/, '')
      .toLowerCase();

  function _monthNames() {
    if (_monthLang === state.lang && _monthRe) return;
    _monthLang = state.lang;
    _monthNum = new Map();
    const add = (name, n) => {
      const k = _foldMonth(String(name || '').trim());
      if (k && !/\d/.test(k) && !_monthNum.has(k)) _monthNum.set(k, n);
    };
    for (let n = 1; n <= 12; n++) {
      add(T('julian.month.' + n), n);
      for (const loc of I18n.SUPPORTED) {
        for (const month of ['long', 'short']) {
          try {
            add(new Intl.DateTimeFormat(loc, { month, timeZone: 'UTC' }).format(Date.UTC(2000, n - 1, 15)), n);
          } catch (_) {
            // an unknown locale tag leaves only the names already added
          }
        }
      }
    }
    const alt = [..._monthNum.keys()]
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    _monthRe = alt ? new RegExp('(^|\\s)(' + alt + ')\\.?(?=[\\s,]|$)', 'g') : null;
  }

  // "15 Jun 763 BCE", "April 17, 1912", "avril 1912" and "17 avril" become the numeric forms
  // _parseDateQ reads. Runs after _eraToAstro, so the year may carry its = and minus signs.
  function _monthsToNumeric(q) {
    _monthNames();
    if (!_monthRe) return q;
    const n = (name) => _monthNum.get(_foldMonth(name));
    const M = '#M(\\d+):[^#]*#';
    const marked = q.replace(_monthRe, (_, pre, name) => pre + '#M' + n(name) + ':' + name + '#');
    return marked
      .replace(new RegExp('(\\d{1,2})\\.?\\s+' + M + ',?\\s+(=?-?\\d+)', 'g'), (_, d, mo, y) => y + '-' + mo + '-' + d)
      .replace(new RegExp(M + '\\s+(\\d{1,2}),?\\s+(=?-?\\d+)', 'g'), (_, mo, d, y) => y + '-' + mo + '-' + d)
      .replace(new RegExp(M + '\\s+(=-?\\d+|-?\\d{3,})', 'g'), (_, mo, y) => y + '-' + mo)
      .replace(new RegExp('(\\d{1,2})\\.?\\s+' + M, 'g'), (_, d, mo) => mo + '月' + d + '日')
      .replace(/#M\d+:([^#]*)#/g, '$1');
  }

  // A year typed with its era, in any locale's written form, becomes "=" and the astronomical
  // year: 763 BCE → =-762, 1919 CE → =1919. CJK sets the era before the year (公元前 before the
  // common era, 公元 of it); the western locales set it after, and English AD on either side.
  const BCE_AFTER =
    'b\\.?\\s*c\\.?(?:\\s*e\\.?)?|a\\.?\\s*e\\.?\\s*[cv]\\.?|av\\.?\\s*j\\.?\\s*-?\\s*c\\.?|avant notre ère|a\\.?\\s*c\\.?';
  const CE_AFTER =
    'c\\.?\\s*e\\.?|a\\.?\\s*d\\.?|ap\\.?\\s*j\\.?\\s*-?\\s*c\\.?|de notre ère|[eè]\\.?\\s*[cv]\\.?|d\\.?\\s*c\\.?';
  const eraRe = (names) => new RegExp('(^|\\s)(\\d+)\\s*(?:' + names + ')(?=[\\s,，、)]|$)', 'g');
  const BCE_AFTER_RE = eraRe(BCE_AFTER),
    CE_AFTER_RE = eraRe(CE_AFTER);

  function _eraToAstro(q) {
    const before = (_, pre, n) => pre + '=' + (1 - n);
    const of = (_, pre, n) => pre + '=' + +n;
    return q
      .replace(/(^|\s)(?:公元前|西元前|紀元前|前)\s*(\d+)/g, before)
      .replace(/(^|\s)(?:公元|西元|西暦|a\.?d\.?)\s*(\d+)/g, of)
      .replace(BCE_AFTER_RE, before)
      .replace(CE_AFTER_RE, of);
  }

  function _parseQuery(q) {
    const key = state.lang + '\u0000' + q;
    if (key === _parsedFor) return _parsedQ;
    const dates = [],
      words = [],
      toks = [];

    // The CJK cards space every seam between a digit and 年 (year), 月 (month) or 日 (day);
    // closing those seams keeps a date copied off a card in one token.
    const norm = q
      .toLowerCase()
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[－−]/g, '-')
      .replace(/\s*([年月日])\s*/g, '$1')
      .trim();
    for (const tok of _monthsToNumeric(_eraToAstro(norm)).split(/[\s,，、]+/)) {
      if (!tok) continue;
      const d = _parseDateQ(tok);
      if (d) dates.push(d);
      else words.push(tok);
      toks.push({ raw: tok, date: d });
    }
    _parsedFor = key;
    _parsedQ = { dates, words, toks };
    return _parsedQ;
  }

  // All a search reads of a record, in lowercase. Kept while the search box is in use, since
  // building it takes far longer than looking through it, and dropped afterwards, since for the
  // whole corpus it weighs more than the records do.
  let _hays = { sig: null, of: new Map() };
  function _hay(r) {
    const sig = state.lang + '|' + allEvents().length;
    if (_hays.sig !== sig) _hays = { sig, of: new Map() };
    let hay = _hays.of.get(r.id);
    if (hay === undefined) {
      hay = [
        r.id,
        r.place,
        r.placeHay,
        r.srcHay,
        r.orig,
        // Every locale: a card shows one, but a reader may well search in another.
        Object.values(r.textMap || {}).join(' '),
        shownHay(r),
        r.translit,
        noteHay(r),
        r.civHay,
        r.dateVerbatim,
        _statusHay(r),
        _typeHay(r),
      ]
        .join(' ')
        .toLowerCase();
      _hays.of.set(r.id, hay);
    }
    return hay;
  }

  // Fetch and gather the texts as soon as the box takes the focus, so that the first letters
  // typed find them ready or on their way.
  let _searching = false;
  async function _openSearch() {
    if (_searching) return;
    _searching = true;
    const ph = state.type;
    if ((_searchable.get(ph) || {}).failed) _searchable.delete(ph);
    await openTexts(ph);
    await _inSlices(
      RECS.filter((r) => r.type === ph),
      _hay,
      () => _searching
    );
  }

  function _closeSearch() {
    _searching = false;
    if (!state.q.trim()) _hays = { sig: null, of: new Map() };
  }

  // Every token must be found as text in the record or, if it reads as a date, as its event_date.
  // The text route keeps a date-shaped token that means something else, such as a page number or
  // the YYYYMMDD inside a record id, findable. A year typed with its era is only ever a date.
  function _recMatchQ(r, parsed) {
    if (!parsed.toks.length) return true;
    const hay = _hay(r);
    for (const t of parsed.toks) {
      if (t.raw[0] !== '=' && hay.includes(t.raw)) continue;
      if (!t.date || _dateRank(_ymdForms(r.date), t.date) < 0) return false;
    }
    return true;
  }

  function passFilters(r) {
    return r.type === state.type && _recMatchQ(r, _parseQuery(state.q.trim()));
  }

  const inRange = (r) => r.year >= state.range[0] && r.year <= state.range[1];

  // The records passing the civ, type and text filters, whatever the year range: `recs` in RECS
  // order, `years` by year, `sorted` in reading order once asked for. Kept until a filter, the
  // locale or the data changes; a text filter also reads the eclipse tables, which come late.
  let _passed = { sig: null, recs: [], years: new Map(), sorted: null };
  function passed() {
    const q = state.q.trim();
    const sig = [_recsRev, state.type, state.lang, q && allEvents().length, q].join('|');
    if (_passed.sig === sig) return _passed;
    if (q) openTexts(state.type);
    const recs = RECS.filter(passFilters);
    const years = new Map();
    for (const r of recs) {
      const held = years.get(r.year);
      if (held) held.push(r);
      else years.set(r.year, [r]);
    }
    _passed = { sig, recs, years, sorted: null };
    return _passed;
  }

  // First index of a sorted array whose item fails `before`.
  function _split(arr, before) {
    let lo = 0,
      hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (before(arr[mid])) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  // ---- Event Index ----

  const allEvents = () => (window.EclipseLoader && EclipseLoader.all ? EclipseLoader.all() : []);

  // The rows a table is made of, with those of the other eclipses among them.
  const tableOf = (kind) => (SKY_TABLES[kind] ? SkyMarks.events(kind) : allEvents());

  // evKey → event, rebuilt when the tables arrive.
  let _events = { from: null, byKey: new Map() };
  function eventIndex() {
    const all = allEvents();
    if (_events.from !== all) {
      const byKey = new Map();
      for (const e of all) {
        const key = evKey(e.date, e._kind);
        if (!byKey.has(key)) byKey.set(key, e);
      }
      _events = { from: all, byKey };
    }
    return _events.byKey;
  }

  // An event's astronomical year, read off its date once.
  function _evYear(e) {
    if (e._year === undefined) {
      const m = /^(-?\d+)/.exec(e.date || '');
      e._year = m ? +m[1] : null;
    }
    return e._year;
  }

  // ---- Dynamic LOD Selection For The Map Layer ----

  // Rank sites in a world-anchored grid, then clip the survivors to the padded viewport:
  // selection first, clipping second, never the other way round. `margin` is a fraction of
  // the view's own span per side; the caller picks VIEW_MARGIN or EVICT_MARGIN.
  function inViewport(map, r, margin) {
    const b = map.getBounds();
    const m = margin == null ? VIEW_MARGIN : margin;
    const latPad = (b.getNorth() - b.getSouth()) * m;
    const lngPad = (b.getEast() - b.getWest()) * m;
    if (r.lat < b.getSouth() - latPad || r.lat > b.getNorth() + latPad) return false;
    const w = b.getWest() - lngPad,
      e = b.getEast() + lngPad;

    // Markers are single-copy at their real lon; the map spans a 720° window
    // (−200…520), so test the lon and its ±360 wraps against the bounds.
    for (let lon = r.lon - 360; lon <= r.lon + 360 + 1e-6; lon += 360) {
      if (lon >= w && lon <= e) return true;
    }
    return false;
  }

  // Longitude offsets at which one record must be drawn: the 720°-wide map window means
  // inViewport above can admit a record whose only visible copy is a wrapped one. Restricted
  // to the padded viewport so extra copies are built only while actually on screen.
  function wrapOffsetsFor(lon) {
    const offs = GeoUtils.wrapOffsets(lon, lon);
    if (!map) return offs;
    const b = map.getBounds();
    const lngPad = (b.getEast() - b.getWest()) * VIEW_MARGIN;
    const w = b.getWest() - lngPad,
      e = b.getEast() + lngPad;
    const vis = offs.filter((dx) => lon + dx >= w && lon + dx <= e);
    return vis.length ? vis : offs.slice(0, 1);
  }

  // The one world copy a record's marker "is" right now: the copy nearest the view centre.
  // Every consumer naming a single longitude for a record must go through here, or a click
  // on the +360 copy answers a world away from the gesture.
  function nearestDx(lon, offs, ref) {
    const list = offs || wrapOffsetsFor(lon);
    if (!map) return list[0] || 0;
    const c = ref == null ? map.getCenter().lng : ref;
    return list.reduce((best, dx) => (Math.abs(lon + dx - c) < Math.abs(lon + best - c) ? dx : best), list[0] || 0);
  }

  // ref: a longitude the answer must stay beside — the clicked marker's own lng
  // when there is one (a fan member sits a few pixels off its site, never a world
  // off), otherwise the view centre.
  function nearestLon(lon, ref) {
    return lon + nearestDx(lon, GeoUtils.wrapOffsets(lon, lon), ref);
  }

  // Each site gets the least zoom at which it stands, the weightiest choosing first: a site keeps
  // clear of those before it at every zoom that shows both, so none is held back by a lesser one.
  // The answer depends on the filters alone, never on the view.

  // round: distances on the globe's own ground, else on the flat map's Mercator.
  // from: the least zoom in use; step: between one laying out and the next.
  function layOut(sites, round, from, step) {
    const all = sites.map((s) => {
      const lat = (s.lat * Math.PI) / 180;
      const y = round ? lat : Math.log(Math.tan(Math.PI / 4 + Math.min(lat, 1.48) / 2));
      return { s, x: (s.lon * Math.PI) / 180, y, wide: round ? Math.cos(lat) : 1, at: null };
    });
    const placed = [];

    // In px to the radian, the scale of the first laying out that has room for the site.
    const least = (256 * Math.pow(2, from)) / (2 * Math.PI);
    const scaleFor = (p) => {
      const room = p.s.laps ? LAP : FACE;
      let scale = least;
      for (const q of placed) {
        const dy = Math.abs(p.y - q.y) / SEAL_H;
        if (dy * scale >= room) continue;
        const turn = Math.abs(p.x - q.x) % (2 * Math.PI);
        const dx = (Math.min(turn, 2 * Math.PI - turn) * (p.wide + q.wide)) / 2 / SEAL_W;
        const apart = room / Math.max(dx, dy);
        if (apart > q.at) scale = Math.max(scale, apart);
      }
      return least * Math.pow(2, Math.ceil(Math.log2(scale / least) / step - 1e-6) * step);
    };

    const place = (p, at = scaleFor(p)) => {
      p.at = at;
      placed.push(p);
    };

    // Capitals choose first, then sites deep in records, then the other major cities.
    all
      .filter((p) => p.s.stands)
      .sort((p, q) => q.s.stands - p.s.stands || q.s.recs.length - p.s.recs.length)
      .forEach((p) => place(p));

    // Every civilization gets a seal of its own, the best recorded choosing first: at its home,
    // the site with most records, or near by, or wherever it can stand soonest.
    const byCiv = new Map();
    for (const p of all) {
      const civ = p.s.top.civ;
      if (!byCiv.has(civ)) byCiv.set(civ, { own: [], n: 0 });
      byCiv.get(civ).own.push(p);
      byCiv.get(civ).n += p.s.recs.length;
    }
    for (const { own } of [...byCiv.values()].sort((p, q) => q.n - p.n)) {
      const seated = Math.min(...own.map((p) => p.at || Infinity));
      if (seated === least) continue;
      const home = own.reduce((p, q) => (q.s.recs.length > p.s.recs.length ? q : p));
      const far = (p) => Math.hypot((p.x - home.x) * home.wide, p.y - home.y) * least >= NEAR_HOME;
      const best = own
        .filter((p) => !p.at)
        .map((p) => ({ p, at: scaleFor(p) }))
        .sort((a, b) => a.at - b.at || (b.p === home) - (a.p === home) || far(a.p) - far(b.p) || b.p.s.w - a.p.s.w)[0];
      if (best && best.at < seated) place(best.p, best.at);
    }

    all
      .filter((p) => !p.at)
      .sort((p, q) => q.s.w - p.s.w)
      .forEach((p) => place(p));
    return (zoom) => {
      const scale = least * Math.pow(2, Math.max(0, zoom - from)) * (1 + 1e-6);
      return placed.filter((p) => p.at <= scale).map((p) => p.s);
    };
  }

  // ---- Site Stacks: One Marker Per Coordinate ----

  // Seals sharing one point are mutually unreachable on the map. A stack shows its top seal
  // plus a count badge; clicking fans the members out (spiderfy) with year labels.
  function siteKey(r) {
    return r.lat.toFixed(4) + ',' + r.lon.toFixed(4);
  }

  // How far a civilization is at home by a place: its sites within HOME_DEG, times the share they
  // make of all its sites. An expedition's nation, with sites the world over, scores low.
  const HOME_DEG = 4;
  let _homes = { recs: null, rows: null, total: null, at: null };

  function homeScores(lat, lon) {
    if (_homes.recs !== RECS) {
      _homes = { recs: RECS, rows: new Map(), total: new Map(), at: new Map() };
      const seen = new Set();
      for (const r of RECS) {
        if (r.lat == null || r.lon == null) continue;
        const id = siteKey(r) + r.civ;
        if (seen.has(id)) continue;
        seen.add(id);
        const row = Math.floor(r.lat / HOME_DEG);
        if (!_homes.rows.has(row)) _homes.rows.set(row, []);
        _homes.rows.get(row).push(r);
        _homes.total.set(r.civ, (_homes.total.get(r.civ) || 0) + 1);
      }
    }
    const key = siteKey({ lat, lon });
    let scores = _homes.at.get(key);
    if (scores) return scores;
    scores = new Map();
    const wide = Math.cos((lat * Math.PI) / 180);
    const row = Math.floor(lat / HOME_DEG);
    for (let i = row - 1; i <= row + 1; i++) {
      for (const r of _homes.rows.get(i) || []) {
        const turn = Math.abs(r.lon - lon);
        if (Math.hypot(Math.min(turn, 360 - turn) * wide, r.lat - lat) > HOME_DEG) continue;
        scores.set(r.civ, (scores.get(r.civ) || 0) + 1);
      }
    }
    for (const [civ, n] of scores) scores.set(civ, (n * n) / _homes.total.get(civ));
    _homes.at.set(key, scores);
    return scores;
  }

  // The civilization whose seal a site wears: the one with most records there, and of equals the
  // one at home. native: no other civilization is more at home there.
  function sealOf(s) {
    const count = new Map();
    for (const r of s.recs) count.set(r.civ, (count.get(r.civ) || 0) + 1);
    const scores = homeScores(s.lat, s.lon);
    const home = (civ) => scores.get(civ) || 0;
    const [civ] = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || home(b) - home(a));
    return { civ, native: home(civ) >= Math.max(...scores.values()) };
  }

  function groupBySite(recs) {
    const sites = new Map();
    recs.forEach((r) => {
      const k = siteKey(r);
      let s = sites.get(k);
      if (!s) {
        s = { key: k, lat: r.lat, lon: r.lon, recs: [] };
        sites.set(k, s);
      }
      s.recs.push(r);
    });
    sites.forEach((s) => {
      s.recs.sort((a, b) => b.imp - a.imp);
      const { civ, native } = sealOf(s);
      s.top = s.recs.find((r) => r.civ === civ);
      s.native = native;

      // w ranks the site for room on the map; siteZ() says which of two seals lies on top.
      s.w = s.recs[0].imp + depthW(s.recs.length);
      const rank = Math.min(...s.recs.map((r) => r.placeRank || 3));
      const deep = s.recs.length >= DEEP;
      s.laps = deep && rank < 3;
      s.stands = rank === 1 ? (deep ? 4 : 3) : deep ? 2 : rank === 2 ? 1 : 0;
    });
    return [...sites.values()];
  }

  // The sites the filters leave, and how they are laid out on each of the two maps.
  let _sitesMemo = { sig: null, sites: [], flat: null, globe: null };

  function currentSites() {
    const sig = [state.selEv, state.sel, state.range[0], state.range[1], passed().sig].join('|');
    if (_sitesMemo.sig === sig) return _sitesMemo;
    const placed = (r) => r.lat != null && r.lon != null;
    const sel = recById(state.sel);
    let recs;

    // Event selected → the map shows ONLY that event's records (every vantage),
    // regardless of civ / query / range filters. Parse state.selEv directly: it is
    // set before EclipseLoader.selected() updates during a record select.
    if (state.selEv) {
      const bar = state.selEv.lastIndexOf('|');
      recs = sel ? siblingRecords(sel) : recordsForEvent(state.selEv.slice(0, bar), state.selEv.slice(bar + 1));
      recs = recs.filter(placed);
    } else recs = passed().recs.filter((r) => placed(r) && inRange(r));
    const sites = groupBySite(recs);

    // The selected record's own site stands before all others.
    const own = sel && placed(sel) && sites.find((s) => s.key === siteKey(sel));
    if (own) own.w = own.stands = own.laps = Infinity;
    return (_sitesMemo = { sig, sites, flat: null, globe: null });
  }

  // `keep` is what this zoom may draw anywhere; `admit` is what it draws now, viewport-
  // filtered. drawMarkers needs both: a marker outside admit but still inside keep is
  // off-screen, not gone, and is retained rather than rebuilt when the reader pans back.
  function selectForView() {
    const memo = currentSites();
    memo.flat = memo.flat || layOut(memo.sites, false, map.getMinZoom(), 1);
    const keep = memo.flat(map.getZoom());
    return { keep, admit: keep.filter((s) => inViewport(map, s, VIEW_MARGIN)) };
  }

  // ---- Map markers ----

  // The rail's open/closed state is a per-viewer layout preference kept in localStorage.
  const RAIL_KEY = 'fme.rail';

  // On a phone the rail is a sheet over the map, and a record is read there (js/sheet.js).
  const onPhone = () => !!window.Sheet && Sheet.isOn();
  function railOpen() {
    const lib = document.getElementById('library');
    return onPhone() || (!!lib && !lib.classList.contains('hidden'));
  }

  // In place of a text still on its way; shows itself only when the wait grows long.
  const waitHtml = (cls) => '<div class="' + cls + ' txt-wait"><p>' + _esc(T('atlas.loading')) + '</p></div>';

  function recordHtml(rec) {
    const head =
      '<div class="rp-head">' +
      Seal.svg(rec.civ, 16, Seal.name(rec.civ, state.lang, rec.year)) +
      '<span class="rp-place">' +
      placeLabel(rec, state.lang) +
      noteMark(rec, state.lang, 'place') +
      '</span>' +
      '<span' +
      eraAttrs(rec, 'rp-year') +
      '>' +
      recYearLabel(rec, state.lang) +
      noteMark(rec, state.lang, 'year') +
      '</span></div>';
    if (!rec.full) return '<div class="rp">' + head + waitHtml('rp-trans') + '</div>';
    const trans = transLine(rec, state.lang, 'rp-trans');
    return (
      '<div class="rp">' +
      head +
      '<div class="rc-parts">' +
      trans +
      '<div class="rp-orig ' +
      (rec.cjk ? '' : 'multi') +
      (trans ? '' : ' solo') +
      '">' +
      origHtml(rec, state.lang) +
      '</div></div>' +
      noEventLine(rec) +
      noteList(rec, state.lang, 'rp-note') +
      sourceLine(rec, 'rp-src') +
      '</div>'
    );
  }

  const copyIcon = (path) =>
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>';

  // Two sheets, a chain, and the tick that takes the place of either once copied.
  const COPY_ICONS = {
    cite: copyIcon('M9 9h11v12H9zM15 9V3H4v12h5'),
    link: copyIcon(
      'M10 13.5a4.5 4.5 0 0 0 6.6.4l2.7-2.7a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5' +
        'M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.7 2.7a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5'
    ),
    done: copyIcon('M5 12.5l4.5 4.5L19 7.5'),
  };

  // The source, and after it two marks that copy a citation of the record and a link to it.
  function sourceLine(rec, cls) {
    const button = (what) => {
      const name = _esc(T('atlas.copy.' + what));
      const names = ' data-tip="' + name + '" aria-label="' + name + '">';
      return '<button type="button" data-copy="' + what + '"' + names + COPY_ICONS[what] + '</button>';
    };
    return (
      '<div class="' +
      cls +
      '">' +
      sourceLabel(rec, state.lang) +
      noteMark(rec, state.lang, 'source') +
      '<span class="rec-tools" data-rec="' +
      _esc(rec.id) +
      '">' +
      button('cite') +
      button('link') +
      '</span></div>'
    );
  }

  const linkTo = (rec) => location.origin + location.pathname + '?r=' + encodeURIComponent(rec.id);

  // Source, date, this site, the record's id and its link.
  function citation(rec, lang) {
    const box = document.createElement('div');
    box.innerHTML = sourceLabel(rec, lang);
    const source = box.textContent.trim().replace(T('atlas.src').trim(), '').trim();
    const parts = [source, _sciDate(rec.date, lang), T('site.title'), rec.id, linkTo(rec)];
    return parts.filter(Boolean).join(isZh(lang) ? '，' : lang === 'ja' ? '、' : ', ');
  }

  function onCopy(ev) {
    const button = ev.target.closest && ev.target.closest('[data-copy]');
    if (!button) return;
    ev.stopPropagation(); // the card under it is not being chosen
    const rec = recById(button.parentNode.dataset.rec);
    if (!rec || !navigator.clipboard) return;
    const what = button.dataset.copy;
    const show = (icon, key) => {
      button.innerHTML = COPY_ICONS[icon];
      button.dataset.tip = T(key);
      button.setAttribute('aria-label', T(key));
    };
    navigator.clipboard.writeText(what === 'link' ? linkTo(rec) : citation(rec, state.lang)).then(() => {
      show('done', 'atlas.copied');
      setTimeout(() => show(what, 'atlas.copy.' + what), 1600);
    });
  }

  // ---- The Record's Card On The Map ----

  // Up only while the rail does not show the record itself, and always in the same corner,
  // tied to its place by a hairline.
  let _dockId = null; // the chosen record, until its card is closed
  let _dock = null,
    _tie = null;

  function railShows(id) {
    if (onPhone()) return true;
    if (state.mode !== 'records' || !railOpen()) return false;
    return !!document.querySelector('#list .reccard[data-id="' + CSS.escape(id) + '"]');
  }

  function buildDock() {
    _dock = document.createElement('div');
    _dock.id = 'rec-dock';
    _dock.className = 'grain';
    _tie = document.createElement('div');
    _tie.id = 'rec-tie';
    document.getElementById('mapwrap').append(_tie, _dock);
    _dock.addEventListener('click', (ev) => {
      if (!ev.target.closest('.dock-close')) return;
      _dockId = null;
      syncDock();
    });
  }

  function syncDock() {
    const rec = _dockId && _dockId === state.sel ? recById(_dockId) : null;
    const up = !!rec && !railShows(rec.id);
    if (up && !_dock) buildDock();
    if (!_dock) return;
    _dock.hidden = !up;
    const key = up ? [rec.id, state.lang, allEvents().length, rec.full].join('|') : '';
    if (up && _dock.dataset.key !== key) {
      const label = _esc(T('ear.close'));
      _dock.innerHTML =
        recordHtml(rec) + '<button type="button" class="dock-close" aria-label="' + label + '">×</button>';
      fitPlaceLabels(_dock);
    }
    _dock.dataset.key = key;
    if (!up) tieCard(null);
    else if (globeOn()) Globe.redraw();
    else tieFlat();
  }

  // p: the place on the map's container in px, or null while it is out of sight.
  function tieCard(p) {
    if (!_tie) return;
    const end = (at, lo, size) => Math.max(lo, Math.min(at, lo + size));
    const up = p && !_dock.hidden;
    const dx = up ? end(p.x, _dock.offsetLeft, _dock.offsetWidth) - p.x : 0,
      dy = up ? end(p.y, _dock.offsetTop, _dock.offsetHeight) - p.y : 0;
    const length = Math.hypot(dx, dy) - TIE_GAP;
    _tie.hidden = length <= 0;
    if (length <= 0) return;
    _tie.style.width = length.toFixed(1) + 'px';
    _tie.style.transform =
      'translate(' +
      p.x.toFixed(1) +
      'px,' +
      p.y.toFixed(1) +
      'px) rotate(' +
      Math.atan2(dy, dx) +
      'rad)' +
      ' translateX(' +
      TIE_GAP +
      'px)';
  }

  const TIE_GAP = 17; // px from the place to the line, clear of a chosen seal

  function dockedPlace() {
    return _dock && !_dock.hidden ? selectedPlace() : null;
  }

  function tieFlat() {
    if (globeOn()) return;
    const at = dockedPlace();
    tieCard(at && map.latLngToContainerPoint([at.lat, nearestLon(at.lng, null)]));
  }

  // ---- Keeping A Place In View ----

  const globeOn = () => !!window.Globe && Globe.isOn();
  const CLEAR = 26; // px kept free round a seal

  // What stands on the map, each grown by a margin: [{x0, x1, y0, y1}] in px of its container.
  function slips(margin) {
    const base = map.getContainer().getBoundingClientRect();
    return (onPhone() ? [] : ['ev-strip', 'ev-scrub', 'rec-dock'])
      .map((id) => document.getElementById(id))
      .filter((el) => el && el.offsetHeight)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x0: r.left - base.left - margin,
          x1: r.right - base.left + margin,
          y0: r.top - base.top - margin,
          y1: r.bottom - base.top + margin,
        };
      });
  }

  // The point nearest to pt that lies inside the frame and clear of whatever stands on the
  // map, in px of the map's container; pt itself when it already does.
  function clearSpot(pt) {
    const { clientWidth, clientHeight } = map.getContainer();
    const open = onPhone() ? Sheet.open() : { top: 0, bottom: clientHeight };
    const x0 = CLEAR,
      x1 = clientWidth - CLEAR,
      y0 = open.top + CLEAR,
      y1 = open.bottom - CLEAR;
    const over = slips(CLEAR);
    const isClear = (x, y) =>
      x >= x0 && x <= x1 && y >= y0 && y <= y1 && !over.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1);
    if (isClear(pt.x, pt.y)) return pt;

    // The nearest clear point lies level with pt or on an edge of the frame or of a slip.
    const xs = [Math.max(x0, Math.min(pt.x, x1)), ...over.flatMap((r) => [r.x0, r.x1])];
    const ys = [Math.max(y0, Math.min(pt.y, y1)), ...over.flatMap((r) => [r.y0, r.y1])];
    let best = null,
      least = Infinity;
    for (const x of xs) {
      for (const y of ys) {
        const away = Math.hypot(x - pt.x, y - pt.y);
        if (away >= least || !isClear(x, y)) continue;
        least = away;
        best = { x, y };
      }
    }
    return best || { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  }

  // Bring a place into the clear by the shortest move and at the zoom in use. One already in
  // the clear moves nothing.
  function reveal(lat, lng) {
    if (globeOn()) return Globe.reveal(lat, lng);
    const pt = map.latLngToContainerPoint([lat, nearestLon(lng, null)]);
    const to = clearSpot(pt);
    if (to === pt) return;
    const { x, y } = map.getSize();
    const center = map.containerPointToLatLng([x / 2 + pt.x - to.x, y / 2 + pt.y - to.y]);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.setView(center, map.getZoom(), { animate: !still, pan: { duration: 0.45 } });
  }

  // ---- Marker Stacking Order ----

  // Leaflet stacks markers by latitude alone, so every record marker instead names its own
  // band, 100k apart: observer > hovered > selected > open fan > site.
  const Z = { site: 0, fan: 300000, sel: 500000, hover: 800000, observer: 900000 };

  // Age bonus, coarse on purpose: it only ever breaks ties between records of
  // equal importance, so four eras are enough resolution.
  function ageZ(year) {
    return year < 0 ? 3 : year < 1000 ? 2 : year < 1800 ? 1 : 0;
  }

  // Of two sites the one with more records lies on top, of equals the one whose seal is at home.
  function siteZ(stack, selRec) {
    const n = Math.min(stack.recs.length, 9999);
    return (selRec ? Z.sel : Z.site) + n * 8 + (stack.native ? 4 : 0) + ageZ(stack.top.year);
  }

  // Leaflet adds a marker's height on the screen to its band, which would outweigh the records.
  const SiteMarker = L.Marker.extend({
    _setPos(pos) {
      L.Marker.prototype._setPos.call(this, pos);
      this._zIndex = this.options.zIndexOffset;
      this._resetZIndex();
    },
  });

  // markerZ: imp is multiplied so the age bonus lands strictly below it — an
  // importance step must always outrank an era step.
  function markerZ(band, rec, imp) {
    return band + Math.round(Math.min(imp || 0, 2000)) * 4 + ageZ(rec ? rec.year : 0);
  }

  // The globe's seals: what each site wears at a zoom, and the members its fan shows.
  // js/globe.js places them; it holds no records of its own. rest: the zoom of the globe at
  // its smallest.
  const GLOBE_STEP = 0.25;
  const FAR_OUT = 2.75; // zoom under which a phone's globe crowds
  function globeSites(z, rest) {
    if (window.Basemaps) Basemaps.thin(onPhone() && z < FAR_OUT);
    const memo = currentSites();
    const from = Math.floor(rest / GLOBE_STEP) * GLOBE_STEP;
    if (!memo.globe || memo.globe.from !== from) {
      memo.globe = { from, at: layOut(memo.sites, true, from, GLOBE_STEP) };
    }
    return memo.globe.at(z).map((stack) => {
      const selRec = state.sel ? stack.recs.find((r) => r.id === state.sel) : null;
      const top = selRec || stack.top;
      const n = stack.recs.length;
      const icon = stackIcon(top.civ, n, selRec).options;
      return {
        key: stack.key,
        lat: stack.lat,
        lng: stack.lon,
        id: top.id,
        n,
        html: icon.html,
        size: icon.iconSize[0],
        z: siteZ(stack, selRec),
        tip: placeLabel(top, state.lang),
        list: n > SPIDER_MAX ? () => openSite(stack) : null,
        fan: () => {
          const shown = fanMembers(stack);
          return spiderOffsets(shown.length).map(([dx, dy], i) => {
            const legIcon = spiderIcon(shown[i], state.sel === shown[i].id, yearsDiffer(shown), dx, dy).options;
            return { id: shown[i].id, dx, dy, html: legIcon.html, size: legIcon.iconSize[0] };
          });
        },
      };
    });
  }

  function selectedPlace() {
    const rec = recById(state.sel);
    return rec && rec.lat != null ? { lat: rec.lat, lng: rec.lon } : null;
  }

  // Noon of the selected record's day, or null where the record does not know its day.
  function selectedDay() {
    const rec = recById(state.sel);
    return rec && /\d-\d\d-\d\d$/.test(rec.date || '') ? _dateFromStr(rec.date) : null;
  }

  // What js/sky-marks.js needs to find the selected transient in the sky, null for an eclipse.
  // name: its designation. bodies and stars: of a close approach. field: stars of the asterism the
  // source puts an unidentified one in, where it names that asterism and nothing beside it.
  function skyEvent() {
    const row = state.sel ? null : shownEvent();
    if (row && SKY_TABLES[row._kind]) {
      const [, year, month, day] = /^(-?\d+)(?:-(\d\d))?(?:-(\d\d))?$/.exec(row.bright || row.date);
      const when = { year: +year, month: +month || 0, day: +day || 0 };
      return { key: row.name + '@' + row.date, when, name: row.name, ref: null, bodies: [], stars: [], field: null };
    }
    const rec = recById(state.sel) || (state.selEv ? recordByKey(...state.selEv.split('|')) : null);
    if (!rec || _isEclipse(rec.type)) return null;
    const m = /^(-?\d+)(?:-(\d\d))?(?:-(\d\d))?$/.exec(rec.date || '');
    if (!m) return null;
    const sep = rec.sep;
    const ev = {
      key: rec.id,
      when: { year: +m[1], month: +m[2] || 0, day: +m[3] || 0 },
      lat: rec.lat,
      lng: rec.lon,
      name: (rec.ident && rec.ident.designation) || '',
      ref: (sep && sep.star) || null,
      bodies: [],
      stars: [],
      field: null,
    };
    if (rec.type === 'appulse' || rec.type === 'conjunction') {
      if (sep && sep.event && !sepTrusted(sep)) return null; // subject or place misread
      ev.bodies = (sep && sep.bodies) || ((rec.ident && rec.ident.key) || '').split('_and_');
      if (sep && STAR_REF[sep.star]) ev.stars = starPlaces(STAR_REF[sep.star][1]);
    } else {
      const named = rec.skyPos.replace(/(.)(?:宿|星)?(?:度?[中內内]|上)?$/, '$1');
      const e = STAR_FORM[rec.skyPos] || STAR_FORM[named];
      if (e) ev.field = starPlaces(e);
      if (e) ev.ref = Object.values(STAR_REF).find((entry) => entry[1] === e)[0];
    }
    return ev;
  }

  // Seal divIcon + count badge (mirrors Seal.icon's wrapper so selected pulse
  // and drop-shadow stay identical; the badge is atlas-side, not seal-side).
  function stackIcon(civ, count, selRec) {
    const sz = selRec ? 30 : 22;
    const pulse = selRec ? '<div class="mk-pulse"></div>' : '';
    const name = selRec ? '<span class="mk-name">' + _esc(placeName(selRec)) + '</span>' : '';
    const badge = count > 1 ? '<span class="mk-count num">' + (count > 99 ? '99+' : count) + '</span>' : '';
    const html =
      '<div style="position:relative;width:' +
      sz +
      'px;height:' +
      sz +
      'px;' +
      'filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))">' +
      pulse +
      Seal.svg(civ, sz) +
      badge +
      name +
      '</div>';
    return L.divIcon({ className: 'rec-mk', html: html, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
  }

  // The year stands on the leg's outer side, where the fan holds more than one (`dated`).
  function spiderIcon(rec, isSel, dated, dx, dy) {
    const side = Math.abs(dx) > 8 ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n';
    const sz = isSel ? 26 : 20;
    const pulse = isSel ? '<div class="mk-pulse"></div>' : '';
    const yr = dated ? '<span class="mk-yr num at-' + side + '">' + _esc(displayYear(civilYear(rec))) + '</span>' : '';
    const html =
      '<div style="position:relative;width:' +
      sz +
      'px;height:' +
      sz +
      'px;' +
      'filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))">' +
      pulse +
      Seal.svg(rec.civ, sz) +
      yr +
      '</div>';
    return L.divIcon({ className: 'rec-mk in-fan', html: html, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
  }

  // ---- Spiderfy (Self-Implemented) ----

  // Up to SPIDER_MAX members fan out on a circle; a deeper site lists its records in the rail
  // (openSite). Rebuilt on every drawMarkers pass so zoom/filter/selection keep it live.
  const SPIDER_MAX = 8;
  let spider = null; // { key, dx, layer } — at most one site fanned at a time
  function spiderOffsets(n) {
    const r = Math.max(38, 6 * n);
    return Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n - Math.PI / 2;
      return [r * Math.cos(a), r * Math.sin(a)];
    });
  }

  // Laid out chronologically: the fan then reads as a clock of eras around the site.
  function fanMembers(stack) {
    return stack.recs.slice().sort((a, b) => a.year - b.year);
  }

  // Whether the years tell the fan's members apart. Under a chosen event they are all its own.
  function yearsDiffer(recs) {
    return new Set(recs.map(civilYear)).size > 1;
  }

  // While a fan is open the other seals recede (.fan-open in css/app.css).
  function markFan(on) {
    map.getPane('markerPane').classList.toggle('fan-open', on);
    const hub = spider && _drawn.get(spider.key + '@' + spider.dx);
    const el = hub && hub.m.getElement();
    if (el) el.classList.toggle('in-fan', on);
  }

  function unspiderfy() {
    if (!spider) return;
    markFan(false);
    map.removeLayer(spider.layer);
    spider = null;
  }

  // dx: the world-copy offset of the stack marker that was clicked. A fan drawn
  // at the record's true lon while the reader clicked its +360 copy would open a
  // screen away from the gesture.
  function spiderfy(stack, dx) {
    unspiderfy();
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const center = L.latLng(stack.lat, stack.lon + (dx || 0));

    const shown = fanMembers(stack);
    spider = { key: stack.key, dx: dx || 0, layer, center, sig: spiderSig(shown), legs: [] };
    markFan(true);
    const ink = cssvar('--ink-3') || '#8B8F8C';
    const tips = spiderOffsets(shown.length);
    spiderLegPoints(center, shown.length).forEach((ll, i) => {
      const r = shown[i];
      const line = L.polyline([center, ll], {
        color: ink,
        weight: 1,
        dashArray: '2 3',
        opacity: 0.8,
        interactive: false,
      }).addTo(layer);
      const m = L.marker(ll, {
        icon: spiderIcon(r, state.sel === r.id, yearsDiffer(shown), ...tips[i]),
        riseOnHover: true,
        riseOffset: Z.hover,
        zIndexOffset: markerZ(state.sel === r.id ? Z.sel : Z.fan, r, r.imp),
      });
      m.bindTooltip(placeLabel(r, state.lang), { sticky: true, className: 'eclipse-curve-tooltip', offset: [0, -8] });
      m._spiderSel = state.sel === r.id;
      m.on('click', () => select(r.id));
      layer.addLayer(m);
      markerById[r.id] = m;
      spider.legs.push({ r, m, line });
    });
  }

  // The legs' tooltips are baked in the interface language, so a language
  // switch counts as a change of fan and rebuilds it.
  function spiderSig(shown) {
    return shown.map((r) => r.id).join('|') + '|' + state.lang;
  }

  // Leg tips sit at fixed pixel offsets around the site, so their map positions
  // depend on the zoom they are laid out at.
  function spiderLegPoints(center, n) {
    const c = map.latLngToContainerPoint(center);
    return spiderOffsets(n).map(([x, y]) => map.containerPointToLatLng(L.point(c.x + x, c.y + y)));
  }

  // Rebuild against the stacks this pass actually drew, not a re-filtered RECS: the record
  // base can be re-based onto an event's own records, and LOD thinning can drop a stack the
  // filters would keep. A fan is a child of its stack marker and goes with it if gone.
  function respiderfy(stacks) {
    if (!spider || !map) return;
    const stack = stacks.find((s) => s.key === spider.key);
    if (!stack || stack.recs.length < 2 || stack.recs.length > SPIDER_MAX) {
      unspiderfy();
      return;
    }
    const shown = fanMembers(stack);
    if (spiderSig(shown) !== spider.sig) {
      spiderfy(stack, spider.dx);
      return;
    }

    markFan(true); // the site's icon may be new

    // Same members: move and restyle the existing legs in place, or they flicker at the end
    // of every zoom.
    spiderLegPoints(spider.center, spider.legs.length).forEach((ll, i) => {
      const { r, m, line } = spider.legs[i];
      m.setLatLng(ll);
      line.setLatLngs([spider.center, ll]);
      const sel = state.sel === r.id;
      if (m._spiderSel !== sel) {
        m._spiderSel = sel;
        m.setIcon(spiderIcon(r, sel, yearsDiffer(shown), ...spiderOffsets(spider.legs.length)[i]));
        m.setZIndexOffset(markerZ(sel ? Z.sel : Z.fan, r, r.imp));
      }
      markerById[r.id] = m;
    });
  }

  // ---- One Place In The Rail ----

  // A site too deep to fan lists its records in the rail, under a bar with its name. Opened
  // while an event is selected, it lists that event's alone, as its seal counts them.
  function openSite(stack) {
    if (state.site && state.site.key === stack.key) return closeSite();
    listSite({ key: stack.key, rec: stack.top, only: state.selEv ? new Set(stack.recs) : null });
  }

  // q: the search it was opened under. An event's records are listed whole, whatever that search
  // leaves of them, and only another search narrows them.
  function listSite(site) {
    unspiderfy();
    state.site = { ...site, q: state.q };
    if (state.mode !== 'records') setMode('records');
    if (!railOpen()) document.getElementById('libtab').click();
    renderList();
    if (window.Sheet) Sheet.list();
  }

  // Whether a record is among those of the place the rail lists.
  function atSite(r) {
    const { key, only } = state.site;
    return only ? only.has(r) : r.lat != null && siteKey(r) === key;
  }

  function closeSite() {
    if (!state.site) return;
    state.site = null;
    renderList();
    syncDock();
  }

  function syncSiteBar() {
    const bar = document.getElementById('sitebar');
    if (!bar) return;
    bar.hidden = !state.site || state.mode !== 'records';
    if (bar.hidden) return;
    bar.querySelector('.site-name').innerHTML = placeLabel(state.site.rec, state.lang);
    bar.querySelector('button').onclick = closeSite;
  }

  // ---- Incremental Marker Ledger ----

  // Keyed "siteKey@dx", one entry per site per drawn world copy. A pass reconciles this
  // ledger against the LOD verdict instead of tearing the layer down: a seal the reader can
  // already see keeps its DOM node and fan, and only genuine arrivals/departures animate.
  let _drawn = new Map();

  // Everything about an entry that the icon, tooltip and paint order read.
  // Rebuild those only when this string changes — setIcon() replaces the element,
  // which would restart a fade and drop the band-hover class mid-hover.
  function markerSig(stack, top, selRec) {
    return [top.civ, stack.recs.length, selRec ? 1 : 0, top.id, state.lang].join('|');
  }

  // data-site survives every setIcon, and is the handle the pan/zoom invariants are
  // checked through: it names the site and world copy, not a DOM position.
  function stampMarker(entry) {
    const el = entry.m.getElement && entry.m.getElement();
    if (!el) return;
    el.dataset.site = entry.key;
    el.classList.remove('mk-out');
  }

  function fadeIn(entry) {
    const el = entry.m.getElement && entry.m.getElement();
    if (!el) return;
    el.classList.add('mk-in');
    requestAnimationFrame(() => el.classList.remove('mk-in'));
  }

  // Departure is deferred by FADE_MS so the seal dissolves instead of blinking out. A marker
  // re-admitted during that window cancels the timer and keeps its node, the whole point of
  // the evict box: an overshooting pan must not pay to rebuild every seal it crossed.
  function fadeOut(entry) {
    if (entry.fade) return;
    const el = entry.m.getElement && entry.m.getElement();
    if (el) el.classList.add('mk-out');
    entry.fade = setTimeout(() => {
      markerLayer.removeLayer(entry.m);
      _drawn.delete(entry.key);
    }, FADE_MS);
  }

  function cancelFade(entry) {
    if (!entry.fade) return;
    clearTimeout(entry.fade);
    entry.fade = null;
    const el = entry.m.getElement && entry.m.getElement();
    if (el) el.classList.remove('mk-out');
  }

  // One marker, bound once. Both handlers read entry.stack rather than closing over
  // the stack object, so a later pass can repoint the entry at a fresh stack without
  // detaching and re-attaching listeners on every pan.
  function makeMarker(entry) {
    const m = new SiteMarker([entry.stack.lat, entry.stack.lon + entry.dx], { riseOnHover: true, riseOffset: Z.hover });
    entry.m = m;
    m.on('click', () => {
      const st = entry.stack;
      st.recs.forEach((r) => (markerById[r.id] = m));
      if (st.recs.length > SPIDER_MAX) openSite(st);
      else if (st.recs.length > 1) {
        if (spider && spider.key === st.key) unspiderfy();
        else spiderfy(st, entry.dx);
      } else {
        select(st.top.id);
      }
    });
    return entry;
  }

  // Repaint an entry to match its stack's current state: icon, tooltip and paint band.
  function dressMarker(entry) {
    const stack = entry.stack;
    const selRec = state.sel ? stack.recs.find((r) => r.id === state.sel) : null;
    const top = selRec || stack.top;
    const sig = markerSig(stack, top, selRec);
    if (entry.sig === sig) return;
    entry.sig = sig;
    entry.m.setIcon(stackIcon(top.civ, stack.recs.length, selRec));
    entry.m.setZIndexOffset(siteZ(stack, selRec));
    entry.m.unbindTooltip();
    entry.m.bindTooltip(placeLabel(top, state.lang), {
      sticky: true,
      className: 'eclipse-curve-tooltip',
      offset: [0, -8],
    });
    stampMarker(entry); // setIcon built a new element — re-stamp it
  }

  function drawMarkers() {
    if (!markerLayer) return;

    // The globe hides the flat map and draws its own seals; js/globe.js calls here again on
    // the way back.
    if (!globeOn()) {
      drawFlatSeals();
      if (window.Basemaps) Basemaps.thin(false);
    }
    syncDock();

    // Permalink sync chokepoint: drawMarkers runs after nearly every state
    // change (civ/type/q filters, record/event select+clear, map move/zoom), so
    // one touch() here keeps the shareable URL current for all of them.
    if (window.Permalink) Permalink.touch();

    // Selecting or clearing an event switches WHICH clock downstream readers follow
    // (the event's instant vs. the needle's year), and a clear moves neither the
    // needle nor TimeState — so the same chokepoint has to announce it.
    _notifyFocus();
  }

  function drawFlatSeals() {
    markerById = {};
    const { keep, admit } = selectForView();
    const keepByKey = new Map(keep.map((s) => [s.key, s]));
    const want = new Set();
    admit.forEach((stack) => {
      // One seal per visible world copy. A rebuild resets which copy markerById points at,
      // so the default claim goes to the copy nearest the view centre, never whichever copy
      // happened to be built first.
      const offs = wrapOffsetsFor(stack.lon);
      const home = nearestDx(stack.lon, offs);
      offs.forEach((dx) => {
        const key = stack.key + '@' + dx;
        want.add(key);
        let entry = _drawn.get(key);
        const fresh = !entry;
        if (entry) cancelFade(entry);
        else entry = makeMarker({ key, stack, dx, sig: null, fade: null });
        entry.stack = stack;

        // Dress BEFORE the layer add on a fresh marker, or Leaflet's default pin
        // flashes for a frame in place of the seal.
        dressMarker(entry);
        if (fresh) {
          markerLayer.addLayer(entry.m);
          _drawn.set(key, entry);
          stampMarker(entry);
          fadeIn(entry);
        }
        if (dx === home) stack.recs.forEach((r) => (markerById[r.id] = entry.m));
      });
    });

    // Retain, don't rebuild: an entry this zoom still allows and that has not left the evict
    // box is merely off-screen. Anything else fades and goes.
    _drawn.forEach((entry) => {
      if (want.has(entry.key)) return;
      const live = keepByKey.get(entry.stack.key);
      const held = live && map && inViewport(map, entry.stack, EVICT_MARGIN);
      if (held && !entry.fade) {
        entry.stack = live;
        return;
      }
      fadeOut(entry);
    });

    // Off-screen retained markers answer for their records too, but only where an
    // on-screen copy has not already claimed them.
    _drawn.forEach((entry) => {
      if (entry.fade) return;
      entry.stack.recs.forEach((r) => {
        if (!markerById[r.id]) markerById[r.id] = entry.m;
      });
    });

    // rebuild an active fan against the fresh markers/zoom/filters
    respiderfy(admit);
  }

  // ---- Click-A-Point Local Observation Popup ----

  // While an event is selected, a background map click asks ObservePanel what an observer at
  // that point would witness, anchored by a lightweight observer marker, cleared on deselect.
  let _obsMarker = null;

  // Leaflet clamps popup content to [minWidth, maxWidth], so these straddle the observe
  // card's own widths in css/app.css: the ceiling clear of the widest figure-bearing card, the
  // floor under the figure-less not-visible card; a lower ceiling would squeeze content back down.
  const OBS_POPUP_OPTS = {
    className: 'observe-popup',
    closeButton: true,
    maxWidth: 600,
    minWidth: 240,
    autoPan: true,
    closeOnEscapeKey: false,
  };

  // The breakpoint below which css/app.css sets the ear across the whole map.
  const NARROW = '(max-width: 955.98px)';

  // There the ear spans the map, so the card stays within the map's width and pans to
  // below the ear and its scrubber.
  function narrowObsOpts() {
    if (onPhone()) return { autoPan: false };
    if (!window.matchMedia(NARROW).matches) return null;
    const mapTop = map.getContainer().getBoundingClientRect().top;
    const bottoms = ['ev-strip', 'ev-scrub'].map((id) => {
      const o = document.getElementById(id);
      return o && o.offsetHeight ? o.getBoundingClientRect().bottom - mapTop : 0;
    });
    return {
      maxWidth: Math.min(OBS_POPUP_OPTS.maxWidth, map.getSize().x - 16),
      autoPanPaddingTopLeft: [5, Math.max(...bottoms) + 8],
    };
  }

  function observerIcon() {
    return L.divIcon({
      className: 'observer-pin',
      html: '<span class="observer-x">✛</span>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
  }

  // `opts` overrides popup options for this open — Permalink restore passes
  // autoPan:false because its own setView is the framing the link promised, and
  // autoPan's pan animation lands after that setView and would drag it off.
  function showObservation(latlng, opts) {
    settle();
    const sel = window.EclipseLoader && EclipseLoader.selected && EclipseLoader.selected();
    if (!sel || !window.ObservePanel) return;
    const lat = latlng.lat;
    const lng = ((latlng.lng + 540) % 360) - 180; // wrap world-copy lng into −180…180 for geometry
    const html = ObservePanel.htmlFor(sel, sel._kind, lat, lng);
    _dockId = null; // one card on the map at a time
    syncDock();
    if (!_obsMarker) {
      _obsMarker = L.marker(latlng, {
        icon: observerIcon(),
        interactive: true,
        zIndexOffset: Z.observer,
        keyboard: false,
      });
      _obsMarker.addTo(map);
      _obsMarker.on('popupopen', (ev) => wireForecast(ev.popup));

      // Dismissing the card by its × leaves the marker in place, so drawMarkers
      // never runs and its touch() can't notice — stamp the URL from here instead.
      _obsMarker.on('popupclose', () => {
        if (window.Permalink) Permalink.touch();
      });
    } else {
      _obsMarker.setLatLng(latlng);
    }
    _obsMarker.bindPopup(html, Object.assign({}, OBS_POPUP_OPTS, narrowObsOpts(), opts)).openPopup();
    if (window.Permalink) Permalink.touch();

    // The event's own Besselian elements may come in after the card is drawn.
    const marker = _obsMarker;
    eclipseCtl.prepare(sel).then(() => {
      if (marker !== _obsMarker || !marker.isPopupOpen() || !marker.getLatLng().equals(latlng)) return;
      if (ObservePanel.htmlFor(sel, sel._kind, lat, lng) !== html) showObservation(latlng, { ...opts, autoPan: false });
    });
  }

  // The observed point, for Permalink; null unless the card is actually open, so a dismissed
  // card drops out of the URL. Reports the marker's own world-copy longitude, not the ±180
  // wrap showObservation derives for geometry, so a restore lands in the same copy.
  function observePoint() {
    if (!_obsMarker || !_obsMarker.isPopupOpen()) return null;
    const ll = _obsMarker.getLatLng();
    return { lat: ll.lat, lng: ll.lng };
  }

  // Wire the "next visible" forecast rows to jump to that event (may cross domain).
  function wireForecast(popup) {
    const root = popup && popup.getElement && popup.getElement();
    if (!root) return;
    root.querySelectorAll('.op-fc').forEach((el) => {
      const go = () => {
        const d = el.getAttribute('data-ecl-date'),
          k = el.getAttribute('data-ecl-kind');
        if (!d) return;
        clearObservation();
        if (k && k !== state.type) setType(k);

        selectEvent(d, k);
      };
      el.onclick = go;
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      };
    });
  }

  function clearObservation() {
    if (_obsMarker) {
      map.removeLayer(_obsMarker);
      _obsMarker = null;
      if (window.Permalink) Permalink.touch();
    }
  }

  // While an event is selected, split the rail into .dimmed/.linked cards (by link group for
  // records, by evcard date/kind for all-events): setEventHighlight's .hl only survives while
  // the pointer is on a card, so sibling records need this to stay marked once the pointer moves.
  function applyEventFocus() {
    const list = document.getElementById('list');
    if (!list) return;
    const on = !!state.selEv;
    let selDate = null,
      selKind = null;
    const shown = shownEvent();
    if (shown) {
      selDate = dayOf(shown);
      selKind = shown._kind;
    }
    list.classList.toggle('event-focus', on);
    list.querySelectorAll('.reccard').forEach((c) => {
      const rec = recById(c.dataset.id);
      const match = on && rec && inFocus(rec);
      c.classList.toggle('dimmed', on && !match);
      c.classList.toggle('linked', on && match);
    });
    list.querySelectorAll('.evcard').forEach((c) => {
      const match = on && c.dataset.date === selDate && c.dataset.kind === selKind;
      c.classList.toggle('dimmed', on && !match);
      c.classList.toggle('linked', on && match);
    });
  }

  // ---- Timeline: Plateau Lens ----

  const tl = () => document.getElementById('tlsvg');

  // A plain Sarkar–Brown fisheye cannot magnify enough here to tell adjacent years apart, so
  // the lens adds a locally-uniform plateau around the focus (PPY px/year across ±W_YR years)
  // with a fisheye flank whose slope stays continuous at the edge, keeping yearFromX(tlX(y)) exact.
  const PPY = 6; // plateau resolution, px per year
  const W_YR = 12; // plateau half-width, years

  // Ticks stand on round years of the historical count, where 500 BCE is −500 and no year is
  // 0: roundYear puts such a count on the axis, histYear reads it back.
  const roundYear = (h) => (h < 0 ? h + 1 : h);
  const histYear = (y) => (y <= 0 ? y - 1 : y);

  // The nearest multiple of `step` beyond axis year y, going later (dir 1) or earlier (−1).
  function nextTick(y, step, dir) {
    for (let h = Math.floor(y / step) * step - dir * step; ; h += dir * step) {
      if (h !== 0 && (roundYear(h) - y) * dir > 0) return roundYear(h);
    }
  }

  const TICK_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500]; // fine-tick step tiers, coarsest last
  const MIN_GAP = 28; // px — legibility floor between adjacent fine-tick labels
  const fxSB = (u, d) => ((d + 1) * u) / (d * u + 1); // Sarkar–Brown response
  const invFxSB = (v, d) => v / (d + 1 - v * d);

  // Per-frame lens parameters, memoised by (focus, innerH). Arms shrink near the domain edges
  // so each flank keeps ≥20% of its side's pixel budget, which keeps dL/dR ≥ 0 (needs s ≥ 1,
  // hence the clamp) and the mapping invertible everywhere.
  let _lensCache = { key: '', p: null };
  function lensParams(f, innerH) {
    const key = f + '|' + innerH;
    if (_lensCache.key === key) return _lensCache.p;
    const s = Math.max(1.2, (PPY * SPAN) / Math.max(innerH, 1)); // plateau slope (normalized)
    const w = W_YR / SPAN;
    const wl = Math.min(w, (0.8 * f) / s),
      wr = Math.min(w, (0.8 * (1 - f)) / s);
    const nL = f - wl,
      pL = f - wl * s; // left flank spans (year / pixel space)
    const nR = 1 - f - wr,
      pR = 1 - f - wr * s; // right flank spans
    const dL = nL > 0 && pL > 0 ? Math.max(0, (s * nL) / pL - 1) : 0;
    const dR = nR > 0 && pR > 0 ? Math.max(0, (s * nR) / pR - 1) : 0;
    const p = { f, s, wl, wr, nL, pL, nR, pR, dL, dR };
    _lensCache = { key, p };
    return p;
  }

  function lens(n, f, innerH) {
    const q = lensParams(f, innerH);
    if (n >= f - q.wl && n <= f + q.wr) return f + (n - f) * q.s; // plateau: uniform
    if (n < f - q.wl) {
      if (q.nL <= 0 || q.pL <= 0) return 0;
      const u = (f - q.wl - n) / q.nL;
      return f - q.wl * q.s - fxSB(u, q.dL) * q.pL;
    }
    if (q.nR <= 0 || q.pR <= 0) return 1;
    const u = (n - (f + q.wr)) / q.nR;
    return f + q.wr * q.s + fxSB(u, q.dR) * q.pR;
  }

  function invLens(p, f, innerH) {
    const q = lensParams(f, innerH);
    const pLo = f - q.wl * q.s,
      pHi = f + q.wr * q.s;
    if (p >= pLo && p <= pHi) return f + (p - f) / q.s;
    if (p < pLo) {
      if (q.pL <= 0 || q.nL <= 0) return 0;
      const v = (pLo - p) / q.pL;
      return f - q.wl - invFxSB(v, q.dL) * q.nL;
    }
    if (q.pR <= 0 || q.nR <= 0) return 1;
    const v = (p - pHi) / q.pR;
    return f + q.wr + invFxSB(v, q.dR) * q.nR;
  }

  // Layout: one merged full-height band, not a stack of strips. Top-register text shares one
  // row above the band, collision-guarded by measured width. Event seals fan upward from
  // dotY; dividerY marks the seal/dynasty-name boundary within the same band.
  let tlW = 800;
  const padL = 16,
    padR = 16,
    focusYearY = 14, // focus-year label baseline, gap above the fish-tail
    regY = 21, // tick-label baseline (range yrs, millennium, fine)
    bandTop = 25, // merged band top edge (yuwei tip lands here)
    dotY = 62, // event-dot baseline; fan stacks UPWARD, pitch 8, cap 4
    dividerY = 72, // register divider — event dots above, dynasty names below
    eraNameY = 93, // dynasty-name baseline
    bandBot = 103, // merged band bottom edge
    H = 117;
  const FAN_PITCH = 8,
    FAN_CAP = 4;

  // yuwei (fish-tail folding mark, focus/selection alignment): notched top, tip
  // points down. Local coords: tip at (0,8); placed via translate(x, bandTop-8).
  const YUWEI = 'M-5 0 L0 2.5 L5 0 L0 8 Z';
  const tlX = (year) => {
    const iw = tlW - padL - padR;
    return padL + lens(normYear(year), state.focusN, iw) * iw;
  };

  function yearFromX(px) {
    const iw = tlW - padL - padR;
    const p = Math.max(0, Math.min(1, (px - padL) / iw));
    return Math.round(Y0 + invLens(p, state.focusN, iw) * SPAN);
  }

  function mk(tag, a) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in a) e.setAttribute(k, a[k]);
    return e;
  }

  // ---- Cached Canvas Text Measurement ----

  // Hit path is a bare-object property read; 60fps drag pays zero measureText after warmup.
  let _measCtx = null,
    _measCache = Object.create(null);
  function textW(str, font) {
    const k = font + '' + str,
      w = _measCache[k];
    if (w !== undefined) return w;
    if (!_measCtx) _measCtx = document.createElement('canvas').getContext('2d');
    _measCtx.font = font;
    return (_measCache[k] = _measCtx.measureText(str).width);
  }

  // Canvas measurement fonts must match the .tl-* classes exactly or label-collision layout
  // drifts from what renders, so sizes are read from the same tokens the CSS subscribes to
  // rather than restated: a restated literal cannot be enforced against retuning the type scale.
  let _tlFonts = null;
  const tlFonts = () =>
    _tlFonts ||
    (_tlFonts = (() => {
      const body = cssvar('--fs-body') || '13px'; // .tl-axis / .tl-rangeyr
      const note = cssvar('--fs-note') || '12px'; // .tl-fine / .tl-era
      const text = cssvar('--font-ui');
      return {
        mill: body + ' ' + text,
        fine: note + ' ' + text,
        range: '600 ' + body + ' ' + text,
        era: note + ' ' + text,
      };
    })());

  // Webfont subsets stream in (font-display:swap): flush widths once per batch.
  if (document.fonts && document.fonts.addEventListener)
    document.fonts.addEventListener('loadingdone', () => {
      _measCache = Object.create(null);
      _tlFonts = null;
      schedule();
    });

  // Three layers: what lies under the event dots, the dots, and what lies over them. The lens
  // moves every mark along the strip, so the under and over layers, a hundred-odd nodes, are
  // drawn afresh each frame, while the thousands of dots keep theirs and only shift.
  let _tlLayers = null;
  let _dots = { sig: null, years: [], sel: null };

  // One group per year, fanning UPWARD from the dotY baseline, capped at FAN_CAP.
  function drawDots(layer) {
    const { sig, years } = passed();
    if (_dots.sig !== sig) {
      layer.replaceChildren();
      _dots = { sig, years: [], sel: null };
      for (const year of [...years.keys()].sort((a, b) => a - b)) {
        const recs = years.get(year).slice(0, FAN_CAP);
        const g = mk('g', { class: 'tl-year' });
        if (recs.length > 1)
          g.appendChild(mk('line', { class: 'tl-stem', y1: dotY - (recs.length - 1) * FAN_PITCH, y2: dotY }));
        recs.forEach((rec, i) => {
          const dot = mk('circle', { class: 'tl-dot', cy: dotY - i * FAN_PITCH, r: 3.2, fill: Seal.color(rec.civ) });
          dot.dataset.id = rec.id;
          g.appendChild(dot);
        });
        layer.appendChild(g);
        _dots.years.push({ year, g, x: null, out: false });
      }
    }
    if (_dots.sel !== state.sel) {
      const dotOf = (id) => id && layer.querySelector('.tl-dot[data-id="' + CSS.escape(id) + '"]');
      const was = dotOf(_dots.sel),
        now = dotOf(state.sel);
      if (was) was.setAttribute('r', 3.2);
      if (now) now.setAttribute('r', 4.6);
      _dots.sel = state.sel;
    }
    for (const y of _dots.years) {
      const x = tlX(y.year),
        out = y.year < state.range[0] || y.year > state.range[1];

      // Far from the lens a frame moves a year by less than the eye can tell.
      if (y.x === null || Math.abs(x - y.x) > 0.1) y.g.setAttribute('transform', 'translate(' + (y.x = x) + ' 0)');
      if (out !== y.out) y.g.classList.toggle('out', (y.out = out));
    }
  }

  function drawTimeline() {
    if (window.Sheet) Sheet.respan();
    const svg = tl();
    if (!svg) return;
    const width = svg.getBoundingClientRect().width || 800;
    if (!_tlLayers || width !== tlW) {
      tlW = width;
      svg.setAttribute('viewBox', '0 0 ' + tlW + ' ' + H);
      svg.setAttribute('height', H);
    }
    if (!_tlLayers) {
      _tlLayers = { under: mk('g'), dots: mk('g'), over: mk('g') };
      svg.replaceChildren(_tlLayers.under, _tlLayers.dots, _tlLayers.over);
      _tlLayers.dots.addEventListener('click', (ev) => {
        const dot = ev.target.closest('.tl-dot');
        if (dot) select(dot.dataset.id);
      });
    }

    // One computed-style read per frame: the whole palette comes out of a single parse rather
    // than one per token.
    const cs = getComputedStyle(document.body),
      cv = (n) => cs.getPropertyValue(n).trim();
    const panel = cv('--panel'),
      paperDeep = cv('--paper-deep'),
      hair = cv('--hair'),
      ink3 = cv('--ink-3'),
      inkNote = cv('--ink-note'),
      accent = cv('--accent'),
      accentInk = cv('--accent-ink'),
      accentDeep = cv('--accent-deep'),
      spark = cv('--spark'),
      lunar = cv('--lunar');
    const iw = tlW - padL - padR;

    // Cleared only now: reading a style after a change makes the browser restyle the page.
    const { under, dots, over } = _tlLayers;
    under.replaceChildren();
    over.replaceChildren();

    // 1 · band ground — one full-height body, square corners (R16)
    under.appendChild(
      mk('rect', { x: 0, y: bandTop, width: tlW, height: bandBot - bandTop, fill: 'rgba(' + panel + ', .88)' })
    );

    // 1b · register divider: event seals (above) share the band with the
    // dynasty names (below) at no gap, but a tinted rule keeps the two
    // registers legible — distinct from the neutral --hair dynasty-column rules.
    under.appendChild(
      mk('line', {
        x1: padL,
        y1: dividerY,
        x2: tlW - padR,
        y2: dividerY,
        stroke: accentDeep,
        'stroke-width': 1,
        'stroke-opacity': 0.3,
      })
    );

    // 2 · jiege dynasty columns: alternating paper washes split by wusilan rules;
    // names measured-fit later so grid lines never strike through glyphs.
    // Only the current UI language's family is shown.
    const rib = RIBBONS[state.lang] || RIBBONS.en;
    const names = [];
    rib.eras.forEach((e, i) => {
      const ex1 = Math.max(tlX(Math.max(e[1], Y0)), padL),
        ex2 = Math.min(tlX(Math.min(e[2], Y1)), tlW - padR);
      const ew = ex2 - ex1;
      if (ew <= 1) return;
      if (i % 2 === 0)
        under.appendChild(
          mk('rect', { x: ex1, y: bandTop, width: ew, height: bandBot - bandTop, fill: paperDeep, 'fill-opacity': 0.5 })
        );
      under.appendChild(
        mk('line', {
          x1: ex1,
          y1: bandTop,
          x2: ex1,
          y2: bandBot,
          stroke: hair,
          'stroke-width': 0.7,
          'stroke-opacity': 0.8,
        })
      );
      if (i === rib.eras.length - 1)
        under.appendChild(
          mk('line', {
            x1: ex2,
            y1: bandTop,
            x2: ex2,
            y2: bandBot,
            stroke: hair,
            'stroke-width': 0.7,
            'stroke-opacity': 0.8,
          })
        );
      names.push({ cx: (ex1 + ex2) / 2, w: ew, name: e[0] });
    });

    // 3 · filter window (accent, R8) + dimmed out-of-range flanks
    const rx0 = tlX(state.range[0]),
      rx1 = tlX(state.range[1]);
    const loA = 'start'; // always right of handle — text grows inward
    const hiA = 'end'; // always left of handle — text grows inward
    under.appendChild(
      mk('rect', {
        x: Math.min(rx0, rx1),
        y: bandTop,
        width: Math.abs(rx1 - rx0),
        height: bandBot - bandTop,
        fill: accent,
        'fill-opacity': 0.08,
      })
    );
    under.appendChild(
      mk('rect', {
        x: padL,
        y: bandTop,
        width: Math.max(0, rx0 - padL),
        height: bandBot - bandTop,
        fill: ink3,
        'fill-opacity': 0.06,
      })
    );
    under.appendChild(
      mk('rect', {
        x: rx1,
        y: bandTop,
        width: Math.max(0, tlW - padR - rx1),
        height: bandBot - bandTop,
        fill: ink3,
        'fill-opacity': 0.06,
      })
    );

    // Tick-label register: CE ticks stay bare numerals, BCE ticks carry the locale's era
    // marker — a bare negative or a hard-coded Latin suffix would leak into CJK locales.
    const bceTxt = (y) => (y <= 0 ? T('atlas.year.bce', { n: 1 - y }) : String(y));

    // 4 · 500-yr grid lines; millennium labels become top-register candidates
    const millCands = [];
    for (let h = -3000; h <= 2000; h += 500) {
      const y = roundYear(h);
      const xx = tlX(y);
      under.appendChild(
        mk('line', {
          x1: xx,
          y1: bandTop,
          x2: xx,
          y2: bandBot,
          stroke: hair,
          'stroke-width': 0.6,
          'stroke-opacity': 0.6,
        })
      );
      if (h === 0 || h % 1000 !== 0) continue;
      millCands.push({ x: xx, text: bceTxt(y) });
    }

    // 5 · dynasty names, drawn over the grid, only where the measured name fits
    const eraFont = tlFonts().era;
    names.forEach((n) => {
      if (textW(n.name, eraFont) + 8 <= n.w) {
        const t = mk('text', { x: n.cx, y: eraNameY, 'text-anchor': 'middle', class: 'tl-era', fill: inkNote });
        t.textContent = n.name;
        under.appendChild(t);
      }
    });

    // 6 · fine plateau ticks hang from the band top. Walk outward from the focus, escalating
    // to a coarser TICK_STEPS tier whenever a step's real pixel span (via tlX, never a flat
    // px/yr guess) would crowd the next tick closer than MIN_GAP.
    const yF = Y0 + state.focusN * SPAN;
    const walkFine = (dir) => {
      const ys = [];
      let y = yF,
        stepIdx = 0;
      for (;;) {
        // Probe from the current walk position, never the next grid line: that would let the
        // arbitrary phase offset between yF and the grid over-escalate right near the focus.
        while (stepIdx < TICK_STEPS.length - 1 && Math.abs(tlX(y + dir * TICK_STEPS[stepIdx]) - tlX(y)) < MIN_GAP)
          stepIdx++;
        const ny = nextTick(y, TICK_STEPS[stepIdx], dir);
        if (ny < Y0 || ny > Y1) return ys; // domain edge — this direction is done
        y = ny;
        ys.push(y);
      }
    };
    const right = walkFine(1),
      left = walkFine(-1);
    const fineCands = [];
    for (let i = 0; i < right.length || i < left.length; i++) {
      [right[i], left[i]].forEach((y) => {
        if (y == null || histYear(y) % 1000 === 0) return; // already a millCands label
        const xx = tlX(y);
        if (histYear(y) % 500 !== 0)
          under.appendChild(
            mk('line', {
              x1: xx,
              y1: bandTop,
              x2: xx,
              y2: bandTop + 5,
              stroke: hair,
              'stroke-width': 0.7,
              'stroke-opacity': 0.9,
            })
          );
        fineCands.push({ x: xx, text: bceTxt(y) });
      });
    }

    // 7 · event seals
    drawDots(dots);

    // 8 · needles + yuwei alignment marks
    const fx = padL + state.focusN * iw;
    over.appendChild(
      mk('line', { x1: fx, y1: bandTop, x2: fx, y2: bandBot, stroke: lunar, 'stroke-width': 1, 'stroke-opacity': 0.55 })
    );
    over.appendChild(
      mk('path', {
        d: YUWEI,
        transform: 'translate(' + fx + ' ' + (bandTop - 8) + ')',
        fill: lunar,
        'fill-opacity': 0.9,
      })
    );
    let selX = null;
    if (state.sel) {
      const rec = recById(state.sel);
      if (rec) {
        selX = tlX(rec.year);
        over.appendChild(
          mk('line', { x1: selX, y1: bandTop, x2: selX, y2: bandBot, stroke: spark, 'stroke-width': 1.4 })
        );
        over.appendChild(
          mk('path', { d: YUWEI, transform: 'translate(' + selX + ' ' + (bandTop - 8) + ')', fill: spark })
        );
      }
    }

    // 9 · range handles (last, so they stay grabbable on top) — plain accent bars.
    // A wide transparent hit-casing behind each bar advertises the grab zone; the
    // actual hit-test is coordinate-based in wireTimelineGestures (±HIT px).
    [rx0, rx1].forEach((xx) => {
      const hit = mk('rect', {
        x: xx - 11,
        y: bandTop - 6,
        width: 22,
        height: bandBot + 6 - (bandTop - 6),
        fill: 'transparent',
      });
      hit.style.cursor = 'ew-resize';
      over.appendChild(hit);
      over.appendChild(
        mk('rect', {
          x: xx - 3,
          y: bandTop - 3,
          width: 6,
          height: bandBot + 3 - (bandTop - 3),
          fill: accent,
          'fill-opacity': 0.92,
        })
      ); /* handle = accent (R8) */
    });

    // 10 · top register: interval-ledger label pass, strict priority (range labels never
    // dropped → yuwei reserves → millennium → fine ticks). Spacing swells from G_MIN to G_MAX
    // across the flanks as a nearest-anchor function of the domain edges and the focus.
    const ANCH = [padL, fx, tlW - padR],
      G_MIN = MIN_GAP,
      G_MAX = 110,
      DWELL = W_YR * PPY,
      RAMP = 80;
    const gapAt = (x) => {
      let d = Infinity;
      for (const a of ANCH) d = Math.min(d, Math.abs(x - a));
      return G_MIN + (G_MAX - G_MIN) * Math.max(0, Math.min(1, (d - DWELL) / RAMP));
    };
    const ledger = [],
      GAP = 6;

    // A candidate fits only if it neither overlaps a placed label's box (GAP floor) nor sits
    // closer than gapAt(cx) from its centre. Never-dropped labels skip this test but still
    // carry a .cx so others yield around them.
    const fits = (a, b, cx) => {
      const g = gapAt(cx);
      return ledger.every((o) => (b + GAP <= o[0] || a - GAP >= o[1]) && Math.abs(cx - o.cx) >= g);
    };

    const interval = (x, anchor, w) => {
      const iv = anchor === 'start' ? [x, x + w] : anchor === 'end' ? [x - w, x] : [x - w / 2, x + w / 2];
      iv.cx = x;
      return iv;
    };

    const drawLabel = (x, anchor, text, cls, fill) => {
      const t = mk('text', { x: x, y: regY, 'text-anchor': anchor, class: cls, fill: fill });
      t.textContent = text;
      over.appendChild(t);
    };
    const F = tlFonts();
    if (rx1 - rx0 < 72) {
      const midX = (rx0 + rx1) / 2,
        txt = displayYear(state.range[0]) + '–' + displayYear(state.range[1]);
      const w = textW(txt, F.range);

      // Same edge clamp as loA/hiA: a midpoint-anchored label near either strip edge
      // spills off-canvas, so pivot it to start/end anchoring there.
      const a = midX - w / 2 < padL ? 'start' : midX + w / 2 > tlW - padR ? 'end' : 'middle';
      const lx = a === 'start' ? padL : a === 'end' ? tlW - padR : midX;
      const rangeEl0 = mk('text', {
        x: lx,
        y: regY - 2,
        'text-anchor': a,
        class: 'tl-axis tl-rangeyr',
        fill: accentInk,
      });
      rangeEl0.textContent = txt;
      over.appendChild(rangeEl0);
      ledger.push(interval(lx, a, w));
    } else {
      const loTxt = displayYear(state.range[0]),
        hiTxt = displayYear(state.range[1]);

      // Offset by ±(bar half-width 3 − gap 2) = ±1 so the first/last glyph
      // aligns with the bar edge with 2px breathing room.
      const loEl = mk('text', {
        x: rx0 - 4,
        y: regY - 4,
        'text-anchor': loA,
        class: 'tl-axis tl-rangeyr',
        fill: accentInk,
      });
      loEl.textContent = loTxt;
      over.appendChild(loEl);
      ledger.push(interval(rx0 - 1, loA, textW(loTxt, F.range)));
      const hiEl = mk('text', {
        x: rx1 + 4,
        y: regY - 4,
        'text-anchor': hiA,
        class: 'tl-axis tl-rangeyr',
        fill: accentInk,
      });
      hiEl.textContent = hiTxt;
      over.appendChild(hiEl);
      ledger.push(interval(rx1 + 1, hiA, textW(hiTxt, F.range)));
    }

    // Focus-year seal in the tick-label register (bceTxt: bare numeral for CE, no "CE" prefix
    // as displayYear would add), pinned at fx above the yuwei. Never dropped, edge-clamped
    // like the range labels.
    const nowTxt = bceTxt(Math.round(yF)),
      nowW = textW(nowTxt, F.range);
    const nowA = fx - nowW / 2 < padL ? 'start' : fx + nowW / 2 > tlW - padR ? 'end' : 'middle';
    const nowX = nowA === 'start' ? padL : nowA === 'end' ? tlW - padR : fx;
    const nowIv = interval(nowX, nowA, nowW);

    // Hide focus-year label when it overlaps a range label (already in ledger).
    // Still reserve a narrow fish-tail slot so tick labels don't land on the needle.
    const nowCollides = ledger.some((o) => nowIv[0] - GAP < o[1] && nowIv[1] + GAP > o[0]);
    if (!nowCollides) {
      const nowEl = mk('text', {
        x: nowX,
        y: focusYearY,
        'text-anchor': nowA,
        class: 'tl-axis tl-nowyr',
        fill: accentInk,
      });
      nowEl.textContent = nowTxt;
      over.appendChild(nowEl);
      ledger.push(nowIv);
    } else {
      const fxR = [fx - 6, fx + 6];
      fxR.cx = fx;
      ledger.push(fxR);
    }
    if (selX != null) {
      const sR = [selX - 6, selX + 6];
      sR.cx = selX;
      ledger.push(sR);
    }

    // Edge-anchor flip (same trick as loA/hiA above): a tick sitting within
    // ~34px of either strip edge would spill half its middle-anchored text
    // past padL/padR, so it pivots to start/end anchoring right at the edge.
    const edgeA = (x) => (x < padL + 34 ? 'start' : x > tlW - padR - 34 ? 'end' : 'middle');
    millCands.forEach((c) => {
      const a = edgeA(c.x),
        iv = interval(c.x, a, textW(c.text, F.mill));
      if (fits(iv[0], iv[1], c.x)) {
        drawLabel(c.x, a, c.text, 'tl-axis', inkNote);
        ledger.push(iv);
      } /* R9: axis labels use --ink-note */
    });
    fineCands.forEach((c) => {
      const a = edgeA(c.x),
        iv = interval(c.x, a, textW(c.text, F.fine));
      if (fits(iv[0], iv[1], c.x)) {
        drawLabel(c.x, a, c.text, 'tl-axis tl-fine', inkNote);
        ledger.push(iv);
      }
    });
    updateReccount();
  }

  // nianhaoYear/cjkOrdinal serve the event-card year label; nothing on the timeline
  // side calls them.
  let raf = null,
    dragging = null;
  function schedule() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = null;
        drawTimeline();
      });
  }

  // Focus animator: focusN eases toward focusTarget instead of teleporting, so
  // grabbing a handle / clicking the band / selecting a record glides the lens
  // rather than snapping the whole axis (focus+context "smooth transition" rule).
  let focusRAF = null,
    focusLastT = 0,
    focusTarget = state.focusN;
  const FOCUS_TAU = 55; // ms; exp-smoothing time constant → ~150ms visual settle
  function setFocusTarget(n) {
    focusTarget = Math.max(0, Math.min(1, n));
    if (focusRAF == null) {
      focusLastT = 0;
      focusRAF = requestAnimationFrame(focusStep);
    }
    _notifyFocus();
  }

  function focusStep(ts) {
    if (!focusLastT) focusLastT = ts;
    const dt = Math.min(64, ts - focusLastT); // clamp long gaps (tab was backgrounded)
    focusLastT = ts;
    const alpha = 1 - Math.exp(-dt / FOCUS_TAU); // frame-rate-independent, handles a moving target
    state.focusN += (focusTarget - state.focusN) * alpha;
    if (Math.abs(focusTarget - state.focusN) < 1e-4) {
      state.focusN = focusTarget;
      focusRAF = null;
    } else focusRAF = requestAnimationFrame(focusStep);
    drawTimeline();
  }

  // ---- Hover tip (year + record count under the cursor) ----
  // A paper chip floated above the strip; DOM-only (no SVG redraw), so the
  // "plain hover never warps the lens" contract holds.
  let _tip = null,
    _tipRaf = 0;
  function tlTip(mx) {
    const box = document.getElementById('timeline');
    if (!box) return;
    if (!_tip) {
      _tip = document.createElement('div');
      _tip.id = 'tl-tip';
      box.appendChild(_tip);
    }
    const year = yearFromX(mx);
    const grp = passed().years.get(year);
    let txt = displayYear(year);
    if (grp && grp.length) {
      txt += ' · ' + grp.length;
      if (grp.length > FAN_CAP) txt += ' (+' + (grp.length - FAN_CAP) + ')'; // fan caps at FAN_CAP — surface the rest
    }
    _tip.textContent = txt;
    _tip.style.left = mx + 'px';
    _tip.style.display = 'block';
  }

  function hideTlTip() {
    if (_tip) _tip.style.display = 'none';
    if (_tipRaf) {
      cancelAnimationFrame(_tipRaf);
      _tipRaf = 0;
    }
  }

  // Never run the heavy refresh (full list rebuild + Leaflet marker churn) per pointermove
  // during a range drag. Debounced so the drag stays smooth; a final sync fires on
  // pointerup/pointercancel via heavyRefreshNow.
  let heavyTimer = null;
  function heavyRefreshSoon() {
    clearTimeout(heavyTimer);
    heavyTimer = setTimeout(() => {
      renderList();
      drawMarkers();
    }, 120);
  }

  function heavyRefreshNow() {
    clearTimeout(heavyTimer);
    heavyTimer = null;
    renderList();
    drawMarkers();
  }

  // Which handle (if any) is within grab range of local x. HIT must match the
  // transparent hit-casing half-width drawn in drawTimeline.
  const HIT = 12;
  function handleAt(mx) {
    const rx0 = tlX(state.range[0]),
      rx1 = tlX(state.range[1]);
    const d0 = Math.abs(mx - rx0),
      d1 = Math.abs(mx - rx1);
    if (d0 <= HIT && d0 <= d1) return 'lo';
    if (d1 <= HIT) return 'hi';
    return null;
  }

  // Pointer Events with pointer capture, so a drag keeps tracking even when the cursor leaves
  // the SVG. The lens only recenters while the empty band is dragged or a dot is selected;
  // grabbing a range handle leaves the axis frozen. Plain hover never moves focusN.
  function wireTimelineGestures() {
    const svg = tl();
    if (!svg) return;
    const localX = (ev) => ev.clientX - svg.getBoundingClientRect().left;
    svg.addEventListener('pointerdown', (ev) => {
      const mx = localX(ev);
      const h = handleAt(mx);
      if (h) {
        dragging = h;
      } else {
        // Dots own their clicks: capturing the pointer here would send the click to the strip.
        if (ev.target.closest('.tl-dot')) return;

        // A click outside the filter-handle window is ignored (needle stays
        // put), mirroring the pointermove clamp so click and drag share one
        // boundary. Range handles and out-of-window dots stay clickable above.
        const rawN = (mx - padL) / (tlW - padL - padR);
        if (rawN < normYear(state.range[0]) || rawN > normYear(state.range[1])) return;
        dragging = 'focus';
        setFocusTarget(rawN);
      }
      hideTlTip();
      try {
        svg.setPointerCapture(ev.pointerId);
      } catch (e) {
        /* older engines */
      }
      ev.preventDefault();
    });
    svg.addEventListener('pointermove', (ev) => {
      const mx = localX(ev);
      if (dragging === 'focus') {
        // Aim-the-lens drag: focus follows the finger but is clamped to [lo, hi] in
        // normalised-year space so the needle never visually crosses a range handle, since
        // lens(f,f,iw)=f means needle and handle share the exact same pixel there.
        const rawN = Math.max(0, Math.min(1, (mx - padL) / (tlW - padL - padR)));
        setFocusTarget(Math.max(normYear(state.range[0]), Math.min(normYear(state.range[1]), rawN)));
        return;
      }
      if (dragging) {
        // Axis-frozen handle drag: focus stays put so the axis never warps while a range
        // boundary moves. Each handle stops when within HIT*2 px of the other, and the range
        // is not updated when blocked. No setFocusTarget here: the lens is aimed separately.
        const y = Math.max(Y0, Math.min(Y1, yearFromX(mx)));

        // Focus needle pixel: lens(f,f)=f fixed-point, so needle x = padL + focusN*iw.
        const fnx = padL + state.focusN * (tlW - padL - padR);
        if (dragging === 'lo') {
          const rx1 = tlX(state.range[1]);
          if (mx < rx1 - HIT * 2 && mx < fnx - HIT) state.range[0] = y;
        } else {
          const rx0 = tlX(state.range[0]);
          if (mx > rx0 + HIT * 2 && mx > fnx + HIT) state.range[1] = y;
        }
        heavyRefreshSoon();
        schedule(); // no focus animator during handle drags — schedule directly
        return;
      }

      // Plain hover (not dragging): no focus movement, no redraw — only the
      // rAF-throttled year/count tip.
      if (!_tipRaf)
        _tipRaf = requestAnimationFrame(() => {
          _tipRaf = 0;
          tlTip(mx);
        });
    });
    svg.addEventListener('pointerleave', () => {
      if (!dragging) hideTlTip();
    });
    const endDrag = (ev) => {
      if (!dragging) return;
      const wasFocus = dragging === 'focus';
      dragging = null;
      try {
        svg.releasePointerCapture(ev.pointerId);
      } catch (e) {
        /* noop */
      }
      if (!wasFocus) heavyRefreshNow(); // focus alone never changes markers/list
      if (window.Permalink) Permalink.touch(); // capture range (heavyRefresh) + focus drag-end
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);
  }

  // ---- Shared List Pager ----

  // The current mode's full sorted array; only a [winStart,winEnd) slice renders.
  function recsSorted() {
    const p = passed();
    const [lo, hi] = state.range;

    // Dates of one year are written alike, so plain order is calendar order.
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const byDate = (recs) => [...recs].sort((a, b) => a.year - b.year || cmp(a.date || '', b.date || ''));
    if (!p.sorted) p.sorted = byDate(p.recs);
    let list = p.sorted;
    if (state.site) {
      if (p.site !== state.site) {
        p.site = state.site;
        const { only, q } = state.site;
        p.atSite = only && q === state.q ? byDate(only) : p.sorted.filter(atSite);
      }
      list = p.atSite;
    }
    return list.slice(
      _split(list, (r) => r.year < lo),
      _split(list, (r) => r.year <= hi)
    );
  }
  const currentArray = () => (state.mode === 'events' ? evAll() : recsSorted());
  const yearOf = (item) => (state.mode === 'events' ? _eventYear(item.date) : item.year);

  // Seed key = the filter fingerprint that defines the array. Any change re-seeds the window
  // centered on the focus; an unchanged key preserves it so load-more/wheel paging survives a
  // re-render. Includes the mode prefix, so toggling records↔all-events always re-seeds.
  function seedKeyNow() {
    return state.mode === 'events'
      ? ['ev', state.type, state.q, state.range].join('|')
      : ['rec', state.type, state.q, state.range, state.site && state.site.key].join('|');
  }

  function seedWindow(arr) {
    const len = arr.length,
      key = seedKeyNow();

    // A window seeded against an empty array is 0..0 and caches the same key the filled array
    // produces, so it must be invalidated the moment the array fills, e.g. when a shard streams
    // in behind first paint; safe since the cached window holds no card a reader could be viewing.
    if (winStart === winEnd && len) winSeedKey = null;
    if (winSeedKey !== key) {
      // Snap exactly to the current selection when there is one, so switching records↔events
      // with a record already selected lands on its exact card, not "nearby by year"; this is
      // what centers the other mode's window without fighting over the same winStart/winEnd.
      let cur = -1;
      if (state.mode === 'events' && state.selEv) {
        cur = arr.indexOf(shownEvent());
      } else if (state.mode === 'records' && state.selEv) {
        cur = arr.findIndex(state.sel ? (r) => r.id === state.sel : inFocus);
      }

      // A rank-ordered all-events result is a hit list, not a stretch of the timeline: open it
      // at the top. Scanning for the focus year would be meaningless on a non-chronological array.
      if (cur < 0 && state.mode === 'events' && evQueryRanked) cur = 0;
      if (cur < 0) {
        const fy = Y0 + state.focusN * SPAN;
        cur = 0;
        while (cur < len && yearOf(arr[cur]) < fy) cur++; // first item ≥ focus year
      }
      winStart = Math.max(0, cur - INITIAL_BEFORE);
      winEnd = Math.min(len, cur + INITIAL_AFTER);
      winSeedKey = key;

      // Park the render on the focus row rather than on the window's first row:
      // the earlier half is context to scroll back into, not the opening view.
      winFocusRow = cur - winStart;
    } else {
      winEnd = Math.min(winEnd, len);
      winStart = Math.min(winStart, winEnd); // clamp a stale window
    }
  }

  // Load-earlier prepends (list grows upward) → restore scrollTop by the height
  // delta or the viewport jumps. Load-later appends — no fixup. Both trim the far
  // edge to hold the window at MAX_WINDOW.
  function pageEarlier() {
    if (winStart <= 0) return;
    const list = document.getElementById('list');
    const h0 = list ? list.scrollHeight : 0;
    winStart = Math.max(0, winStart - PAGE_SIZE);
    if (winEnd - winStart > MAX_WINDOW) winEnd = winStart + MAX_WINDOW;
    renderList();
    if (list) list.scrollTop += list.scrollHeight - h0;

    // renderList already drew the bands, but it measured the rail before this
    // scrollTop restore — redraw against the position the reader ends up at.
    drawBands();
  }

  function pageLater() {
    if (winEnd >= winLen) return;
    winEnd = Math.min(winLen, winEnd + PAGE_SIZE);
    if (winEnd - winStart > MAX_WINDOW) winStart = winEnd - MAX_WINDOW;
    renderList();
  }

  // Chevrons show in BOTH modes; both hide when the whole list fits one window.
  function updateLoadBtns(len) {
    winLen = len;
    const eb = document.getElementById('ec-earlier'),
      lb = document.getElementById('ec-later');
    const fits = winStart <= 0 && winEnd >= len;
    if (eb) {
      eb.hidden = fits;
      eb.disabled = winStart <= 0;
    }
    if (lb) {
      lb.hidden = fits;
      lb.disabled = winEnd >= len;
    }
  }

  // Wheel-to-edge auto-load: keep-scrolling intent at a list boundary pages the window and
  // flashes the chevron. 'wheel', not 'scroll', because scroll stops firing at the boundary
  // while wheel keeps firing. One listener on the persistent #list survives every rebuild.
  let _wheelCool = false;
  const WHEEL_COOLDOWN_MS = 400;
  function flashBtn(id) {
    const b = document.getElementById(id);
    if (!b || b.disabled) return;
    b.classList.add('ec-load-flash');
    setTimeout(() => b.classList.remove('ec-load-flash'), WHEEL_COOLDOWN_MS);
  }

  function wireWheelAutoload() {
    const list = document.getElementById('list');
    if (!list) return;
    list.addEventListener(
      'wheel',
      (ev) => {
        if (_wheelCool) return;
        const atTop = list.scrollTop <= 1;
        const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight <= 1;
        if (ev.deltaY < 0 && atTop && winStart > 0) {
          ev.preventDefault();
          _wheelCool = true;
          pageEarlier();
          flashBtn('ec-earlier');
          setTimeout(() => {
            _wheelCool = false;
          }, WHEEL_COOLDOWN_MS);
        } else if (ev.deltaY > 0 && atBottom && winEnd < winLen) {
          ev.preventDefault();
          _wheelCool = true;
          pageLater();
          flashBtn('ec-later');
          setTimeout(() => {
            _wheelCool = false;
          }, WHEEL_COOLDOWN_MS);
        }
      },
      { passive: false }
    );
  }

  // Consume a pending focus row: scroll #list so the seeded card tops the view.
  // Called after appendChild — an unattached row measures 0 — and it clears the
  // request, so wheel paging and load-more re-renders never yank the reader back.
  function applyFocusScroll(list) {
    const row = winFocusRow;
    winFocusRow = -1;
    if (row <= 0) return;

    // Two rows of lead-in above the focus card, not zero: a list that opens flush
    // on its target reads as the beginning of the corpus, hiding the fact that
    // earlier records exist and that scrolling up reaches them.
    const card = list.children[Math.max(0, row - FOCUS_LEAD_IN)];
    if (card) list.scrollTop = card.offsetTop - list.clientTop;
  }

  // A card's markup, kept while the locale and the event tables stand: marking up a long
  // newspaper piece takes longer than the rest of a redraw together.
  const CARDS_KEPT = 200;
  let _cards = { sig: null, html: new Map() };
  function cardHtml(rec) {
    const sig = state.lang + '|' + allEvents().length;
    if (_cards.sig !== sig || _cards.html.size > CARDS_KEPT) _cards = { sig, html: new Map() };
    if (_cards.html.has(rec.id)) return _cards.html.get(rec.id);

    // The marks for a forecast or an unwitnessed sighting ride on the era tag (see eraAttrs).
    // It stays on the always-visible rc-top row rather than the folded detail, so an
    // unlit contact path never reads as a bug on a collapsed card.
    const head =
      '<div class="rc-top">' +
      Seal.svg(rec.civ, 18, Seal.name(rec.civ, state.lang, rec.year)) +
      '<span class="rc-place" role="heading" aria-level="3">' +
      placeLabel(rec, state.lang) +
      noteMark(rec, state.lang, 'place') +
      '</span>' +
      '<span' +
      eraAttrs(rec, 'rc-year') +
      '>' +
      recYearLabel(rec, state.lang) +
      noteMark(rec, state.lang, 'year') +
      '</span></div>';
    if (!rec.full) return head + waitHtml('rc-trans');
    const trans = transLine(rec, state.lang, 'rc-trans');
    const html =
      head +
      '<div class="rc-parts">' +
      trans +
      '<div class="rc-orig ' +
      (rec.cjk ? '' : 'multi') +
      // No translation line means the original IS the viewer's language. The collapsed
      // card hides .rc-orig, so it would come up with nothing but seal/place/year —
      // `solo` lets it stand in for the missing preview there; opened, it is set small.
      (trans ? '' : ' solo') +
      '">' +
      origHtml(rec, state.lang) +
      '</div></div>' +
      noEventLine(rec) +
      noteList(rec, state.lang, 'rc-note') +
      sourceLine(rec, 'rc-src');
    _cards.html.set(rec.id, html);
    return html;
  }

  // Give the cards on show the texts that have come in since they were drawn.
  function fillCards() {
    const list = document.getElementById('list');
    if (!list || state.mode !== 'records') return;
    let filled = false;
    list.querySelectorAll('.reccard.bare').forEach((card) => {
      const rec = recById(card.dataset.id);
      if (!rec || !rec.full) return;
      card.classList.remove('bare');
      card.innerHTML = cardHtml(rec);
      filled = true;
      if (card.classList.contains('sel')) scrollListTo(list, card);
    });
    if (filled) fitPlaceLabels(list);
  }

  // Enter or Space on a card is a click on it; the arrows go from card to card.
  function onCardKey(ev) {
    const card = ev.currentTarget;
    if (ev.target !== card) return;
    if (ev.key === 'Enter' || ev.key === ' ') card.click();
    else if (ev.key === 'ArrowDown' && card.nextElementSibling) card.nextElementSibling.focus();
    else if (ev.key === 'ArrowUp' && card.previousElementSibling) card.previousElementSibling.focus();
    else return;
    ev.preventDefault();
  }

  function renderList() {
    // all-events mode owns #list too — branch here so every renderList() caller
    // (renderAll, type toggle, heavyRefresh, search, locale change) routes right.
    syncSiteBar();
    if (state.mode === 'events') return renderEventList();
    const list = document.getElementById('list');
    if (!list) return;
    list.innerHTML = '';

    // Chronological (oldest→newest), same-year ties by ISO date, matching the lizhou's
    // left-old→right-new reading. Windowed to a page centered on the focus.
    const recs = recsSorted();
    seedWindow(recs);
    updateReccount();

    // Empty shelf (a type not yet collected, or filters/search matching nothing):
    // a quiet centered note rather than a blank leaf. Loop below no-ops.
    if (!recs.length) {
      list.innerHTML = stillLoading()
        ? '<div class="ev-loading">' + _esc(T('atlas.loading')) + '</div>'
        : '<div class="list-empty">' + _esc(T('atlas.empty')) + '</div>';
    }
    for (let i = winStart; i < winEnd; i++) {
      const rec = recs[i];
      const card = document.createElement('div');
      card.className = 'reccard' + (state.sel === rec.id ? ' sel' : '') + (rec.full ? '' : ' bare');
      card.dataset.id = rec.id;
      card.tabIndex = 0;
      card.onkeydown = onCardKey;

      card.innerHTML = cardHtml(rec);

      // A drag to select the source text (or a click on the citation link) must
      // NOT be hijacked into a card-select: that redraws the list and would wipe
      // the user's selection, making the text impossible to copy.
      card.onclick = (e) => {
        if (!window.getSelection().isCollapsed) return;
        if (e.target.closest('a')) return;

        // A touch tap on an elided place name is asking for the withheld name, not
        // for the record — glossary-tip is opening its card on this same gesture,
        // and selecting would move the lens and the map out from under it.
        if (_touchTap && e.target.closest('.rc-place[data-gloss]')) return;
        select(rec.id);
      };

      // Reverse cross-highlight: hovering a card lights the sibling records of the
      // same event (other vantages on it), its marker, and — for solar — its band.
      card.onmouseenter = () => setEventHighlight(rec.date, rec.type, true, rec);
      card.onmouseleave = () => setEventHighlight(rec.date, rec.type, false, rec);
      list.appendChild(card);
    }
    updateLoadBtns(recs.length);
    applyFocusScroll(list);
    fitPlaceLabels(list); // must follow appendChild — an unattached row measures 0
    drawBands(); // central-band shadows for the visible records' solar events
    applyEventFocus();
    if (list.querySelector('.reccard.bare')) bringTexts(recs.slice(winStart, winEnd)).then(fillCards);
  }

  // ---- All-Events (Every Eclipse, Paged) ----

  // A chronological running-log of every eclipse of the selected kind, with or without a
  // curated record, windowed around the lizhou focus and paged by the load chevrons.
  const evKey = (dateStr, kind) => dateStr + '|' + kind;
  const dayOf = (e) => e.key || e.date; // what evKey takes of a row

  // Kinds with a table of eclipses (js/eclipse-loader.js), and those whose table is of comets and
  // new stars (js/sky-marks.js). The rest have none: an empty evAll() for them is a real empty
  // shelf, NOT the boot race below, and must never enter the retry.
  const EV_CATALOGUED = { solar: true, lunar: true };
  const SKY_TABLES = { comet: true, guest: true };

  // Set by evAll(): whether its last result was ordered by match rank instead of
  // chronologically. seedWindow reads it — a ranked list is a search result and
  // must open on its best matches, not on the lizhou focus year.
  let evQueryRanked = false;

  // An all-events row has no prose, so tokens match its type, name and date. Rank is -1 for no
  // match, else how many digits the event's year runs past the typed one: a half-typed year still
  // finds its decade and century without burying the literal year.
  function evMatchQ(e, parsed) {
    if (parsed.words.length) {
      const kindKey = String(e.kind || '').toLowerCase();

      // Only the active locale's dictionary is loaded, so the type name matches in the
      // language on screen; the raw kind token keeps the filter reachable from an English keyboard.
      const type = SKY_TABLES[e._kind]
        ? [T('transient.kind.' + SkyMarks.kindOf(e.name)), e.name, e.also].join(' ')
        : T('eclipse.type.' + e._kind + '.' + kindKey);
      const label = type.toLowerCase();
      for (const w of parsed.words) if (!label.includes(w) && !kindKey.includes(w)) return -1;
    }
    if (!parsed.dates.length) return 0;
    const forms = _ymdForms(e.date);
    let rank = 0;
    for (const alts of parsed.dates) {
      const r = _dateRank(forms, alts);
      if (r < 0) return -1;
      rank = Math.max(rank, r);
    }
    return rank;
  }

  let _evMemo = { sig: null, from: null, list: [], ranked: false };
  function evAll() {
    const [lo, hi] = state.range;
    const src = tableOf(state.type);
    const sig = [state.type, lo, hi, state.lang, state.q.trim()].join('|');
    if (_evMemo.sig === sig && _evMemo.from === src) {
      evQueryRanked = _evMemo.ranked;
      return _evMemo.list;
    }
    const parsed = _parseQuery(state.q.trim());
    const hits = [];
    let ranked = false;
    for (const e of src) {
      if (e._kind !== state.type) continue;
      const y = _evYear(e);
      if (y == null || y < lo || y > hi) continue;
      const rank = evMatchQ(e, parsed);
      if (rank < 0) continue;
      if (rank > 0) ranked = true;
      hits.push({ e, rank });
    }
    evQueryRanked = ranked;

    // Sort is stable, so within a rank the catalogue's chronological order
    // stands. Skipped entirely when nothing outranks anything (no date token, or
    // a fully typed year), leaving the plain chronological list untouched.
    if (ranked) hits.sort((a, b) => a.rank - b.rank);
    _evMemo = { sig, from: src, list: hits.map((h) => h.e), ranked };
    return _evMemo.list;
  }

  // Label and gloss keys of the magnitude an event states: the penumbral one for a lunar
  // eclipse that misses the umbra.
  const magKeys = (e) =>
    e && e._kind === 'lunar' && e.kind === 'Penumbral'
      ? ['eclipse.card.penmag', 'ecl_pmag']
      : ['eclipse.card.magnitude', 'ecl_magnitude'];

  function renderEventList() {
    const list = document.getElementById('list');
    if (!list) return;
    const kind = state.type;
    if (!EV_CATALOGUED[kind] && !SKY_TABLES[kind]) {
      list.innerHTML = '<div class="list-empty">' + _esc(T('atlas.no_table')) + '</div>';
      updateReccount();
      updateLoadBtns(0);
      return;
    }

    // Boot-race check uses the raw (unfiltered) catalogue: a zero-length result
    // here means the catalogue hasn't arrived yet, not that the range is empty.
    if (!tableOf(kind).some((e) => e._kind === kind)) {
      list.innerHTML = '<div class="ev-loading">' + _esc(T('atlas.loading')) + '</div>';
      updateReccount();
      updateLoadBtns(0);
      clearTimeout(renderEventList._t);
      renderEventList._t = setTimeout(() => {
        if (state.mode === 'events') renderEventList();
      }, 200);
      return;
    }

    // Range filter applied after boot-race check — a legitimately empty window
    // shows the empty shelf rather than spinning forever.
    const all = evAll();
    if (!all.length) {
      list.innerHTML = '<div class="list-empty">' + _esc(T('atlas.empty')) + '</div>';
      updateReccount();
      updateLoadBtns(0);
      return;
    }
    seedWindow(all); // focus-centered on (re)entry; preserved across paging
    updateReccount(); // all-events tally = whole catalogue of this kind
    list.innerHTML = '';
    const shown = shownEvent();
    for (let i = winStart; i < winEnd; i++) {
      const e = all[i];
      const isSel = e === shown;
      const card = document.createElement('div');
      card.className =
        'evcard' + (isSel ? ' sel expanded' : '') + (recordsForEvent(dayOf(e), kind).length ? '' : ' ev-norec');
      card.dataset.date = dayOf(e);
      card.dataset.kind = kind;
      card.tabIndex = 0;
      card.onkeydown = onCardKey;
      fillEventCard(card, e, kind);

      // Click the summary area toggles selection (re-click collapses); clicks
      // inside .ec-detail (nav / records / contacts) handle themselves.
      card.onclick = (ev) => {
        if (!window.getSelection().isCollapsed) return;
        if (ev.target.closest('.ec-detail')) return;
        if (shownEvent() === e) clearEventSel();
        else selectEvent(dayOf(e), kind);
      };

      // Reverse cross-highlight: hovering an event card lights its records and, for
      // a central solar event, its band. No CENTRAL_KINDS gate — a non-central
      // event simply has no band layer to find, and its records still light.
      card.onmouseenter = () => setEventHighlight(dayOf(e), kind, true);
      card.onmouseleave = () => setEventHighlight(dayOf(e), kind, false);
      list.appendChild(card);
    }
    updateLoadBtns(all.length);
    fitSeals();
    applyFocusScroll(list);
    drawBands(); // central-band shadows for the visible solar events
    applyEventFocus();
    const bare = all.slice(winStart, winEnd).filter((e) => !e._full);
    if (!bare.length) return;
    EclipseLoader.details(bare).then(() => {
      list.querySelectorAll('.evcard.bare').forEach((card) => {
        const e = eventByKey(card.dataset.date, card.dataset.kind);
        if (e && e._full) fillEventCard(card, e, card.dataset.kind);
      });
      fitSeals();
    });
  }

  const SEAL_STEP = 18; // px, a seal of a card in the tables and the gap beside it

  // The seals stand right of the card's three lines, a row to a line. No row is longer than its
  // line leaves room for, nor than the one above. Where three do not hold them they go under.
  function fitSeals() {
    const cards = [...document.querySelectorAll('#list .ec-seals')].map((box) => {
      const lines = [...box.parentNode.children].filter((el) => el !== box);
      return { box, lines, seals: [...box.querySelectorAll('svg')] };
    });

    // All are read before any is written.
    const range = document.createRange();
    for (const card of cards) {
      let room = card.box.parentNode.clientWidth / SEAL_STEP;
      const wide = (px) => (px + 8) / SEAL_STEP;
      const whole = room;
      card.fit = card.lines.slice(0, 3).map((line) => {
        range.selectNodeContents(line);
        room = Math.min(room, Math.max(0, Math.floor(whole - wide(range.getBoundingClientRect().width))));
        return room;
      });
    }
    for (const { box, seals, fit } of cards) {
      const held = (rows, abreast) => rows.reduce((n, most) => n + Math.min(most, abreast), 0);
      let rows = [];
      while (rows.length < fit.length && held(rows, Infinity) < seals.length) rows = fit.slice(0, rows.length + 1);
      const below = held(rows, Infinity) < seals.length;
      let abreast = 1;
      while (!below && held(rows, abreast) < seals.length) abreast++;

      const left = [...seals];
      const taken = below ? [left] : rows.map((most) => left.splice(0, Math.min(most, abreast)));
      box.classList.toggle('below', below);
      box.replaceChildren(
        ...taken.map((part) => {
          const row = document.createElement('span');
          row.append(...part);
          return row;
        })
      );
    }
  }

  // An event card's content; without its figure and place while the event's details are out.
  function fillEventCard(card, e, kind) {
    // One seal per civilization, right of the text (fitSeals).
    const civs = [...new Set(recordsByCiv(dayOf(e), kind).map((r) => r.civ))].filter(Boolean);
    const sealsHtml =
      civs.length && window.Seal
        ? '<span class="ec-seals">' +
          civs.map((c) => Seal.svg(c, 15, Seal.name(c, state.lang, _eventYear(e.date)))).join('') +
          '</span>'
        : '';
    let glyph = '';
    if (SKY_TABLES[kind]) glyph = EclipseGlyph.transientGlyph(kind, 48, null, SkyMarks.isBright(e));
    else if (e._full) glyph = EclipseGlyph.render(e, { size: 48, idPrefix: 'ev-' + kind + '-' + e.date });

    // .ec-detail holds the inline science/records body, filled only when selected;
    // js/event-panel.js builds that HTML.
    const peakLine = !e._full ? '&nbsp;' : window.Sidebar && Sidebar.peakLineHtml ? Sidebar.peakLineHtml(e, kind) : '';
    card.classList.toggle('bare', !e._full);
    card.innerHTML =
      '<span class="ec-glyph">' +
      glyph +
      '</span>' +
      '<div class="ec-body">' +
      '<div class="ec-row1"><span class="ec-date num"' +
      _calGlossFor(e.date, state.lang) +
      '>' +
      _esc(_sciDate(e.date, state.lang)) +
      '</span></div>' +
      (peakLine ? '<div class="ec-peak">' + peakLine + '</div>' : '') +
      '<div class="ec-row2">' +
      (SKY_TABLES[kind] ? skyRow2(e) : eclipseRow2(e, kind)) +
      '</div>' +
      sealsHtml +
      '</div>' +
      '<div class="ec-detail"></div>';
    if (shownEvent() === e) fillEventDetail(card, e, kind);
  }

  // The last line of a card: what kind of event, and its magnitude.
  function eclipseRow2(e, kind) {
    const kindKey = String(e.kind || '').toLowerCase();
    const mag = e.magnitude == null || !isFinite(+e.magnitude) ? '—' : (+e.magnitude).toFixed(3);
    const [magLabel, magGloss] = magKeys(e);
    return (
      '<span class="ec-kind"' +
      _gloss('ecl_type_' + kind + '_' + kindKey) +
      '>' +
      _esc(T('eclipse.type.' + kind + '.' + kindKey)) +
      '</span> · <span class="ec-magk"' +
      _gloss(magGloss) +
      '>' +
      _esc(T(magLabel)) +
      '</span> <span class="num">' +
      mag +
      '</span>'
    );
  }

  // The last line of a comet or new star: its name and magnitude.
  function skyRow2(e) {
    const parts = [[e.name, e.also].filter(Boolean).join(' ')];
    if (e.magnitude != null) parts.push(T('sky.mag') + ' ' + e.magnitude.toFixed(1).replace('-', '−'));
    return parts.map(_esc).join(' · ');
  }

  // Resolve the full loader event (with science fields) for an inline detail fill.
  function eventByKey(dateStr, kind) {
    if (SKY_TABLES[kind]) return SkyMarks.events(kind).find((e) => e.key === dateStr) || null;
    return eventIndex().get(evKey(dateStr, kind)) || null;
  }

  // The row of the table that a record of a comet or new star belongs to, null where nobody has
  // identified it.
  function rowOf(rec) {
    const name = rec.ident && rec.ident.designation;
    if (!name || !SKY_TABLES[rec.type]) return null;
    const off = (e) => Math.abs(SkyMarks.dayNumber(e.date) - SkyMarks.dayNumber(rec.date));
    const near = SkyMarks.named(rec.type, name).filter((e) => Math.abs(_evYear(e) - rec.year) <= ONE_RETURN);
    return near.reduce((a, b) => (a && off(a) <= off(b) ? a : b), null);
  }

  // The row on show in the tables. A record of a comet is dated by its source, its row by the
  // comet, so a selected record is asked for its row.
  function shownEvent() {
    if (!state.selEv) return null;
    const rec = recById(state.sel);
    if (rec && SKY_TABLES[rec.type]) return rowOf(rec);
    const bar = state.selEv.lastIndexOf('|');
    return eventByKey(state.selEv.slice(0, bar), state.selEv.slice(bar + 1));
  }

  // Whether an eclipse record names a day on which no eclipse of its kind took place.
  // False until the tables have loaded.
  function lacksEvent(dateStr, kind) {
    if (!EV_CATALOGUED[kind] || !window.EclipseLoader || !EclipseLoader.all().length) return false;
    return !eventByKey(dateStr, kind);
  }

  const noEventLine = (rec) =>
    lacksEvent(rec.date, rec.type) ? '<div class="no-event">' + _esc(T('atlas.no_event')) + '</div>' : '';

  // The loaded record for a (date, phenomenon) selEv key. Guest stars / comets have
  // no eclipse event, so the jingguan strip reads their identification + date_precision
  // from the record itself.
  function recordByKey(dateStr, kind) {
    return (_byEvent.get(evKey(dateStr, kind)) || [])[0] || null;
  }

  // The selected record, where the event on show is its own.
  function chosenRecord(dateStr, kind) {
    const rec = recById(state.sel);
    return rec && rec.date === dateStr && rec.type === kind ? rec : null;
  }

  // Light the one button of a segmented control whose data-<attr> is `val`.
  function markSeg(sel, attr, val) {
    document.querySelectorAll(sel + ' button').forEach((b) => {
      const on = b.dataset[attr] === val;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  // Switch the rail between records and all events. Only the rail changes, so only the list
  // is redrawn; seedKeyNow carries the mode, so the window re-seeds on the focus.
  function setMode(m) {
    if (state.mode === m) return;
    state.mode = m;
    markSeg('#modeseg', 'm', m);
    syncSearchTip();
    renderList();
    syncDock();
    if (window.Permalink) Permalink.touch(); // the list alone never writes the URL
  }

  // Switch the phenomenon on show, from the type slips or from a forecast row.
  function setType(kind) {
    // Solar's shadow, curves and disks share one layer with the lunar veil, and only a
    // teardown, not a re-render, removes them.
    clearEventSel();
    state.site = null;
    state.type = kind;
    markSeg('#typeseg', 't', kind);
    syncSearchTip();

    // The new phenomenon's shards may not be in yet. Render immediately with whatever
    // is held, then render again when loadPhenomenon resolves (a no-op if already in).
    const redraw = () => {
      renderList();
      drawTimeline();
      drawMarkers();
    };
    redraw();
    loadPhenomenon(kind).then((added) => {
      if (added) redraw();
    });
  }

  // Corner-nav glyphs: prev/next chevrons + close cross, all drawn on one 24×24 viewBox with a
  // single stroke so they read at an identical visual size. The divider and corner nail are
  // pure CSS on .ev-strip-nav; glyphs stay geometric.
  const NAV_GLYPH = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6 8 12 15 18"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6 16 12 9 18"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg>',
  };

  // Show/hide the minimal floating strip (#ev-strip) that anchors the selection
  // identity + prev/close/next buttons above the map. Created lazily on first use.
  // The strip never holds detail content — science lives in the .evcard inline.
  function updateEvStrip() {
    let strip = document.getElementById('ev-strip');
    document.getElementById('map-home').hidden = !selectedPlace();
    if (!state.selEv) {
      if (strip) strip.style.display = 'none';
      if (typeof EvScrub !== 'undefined') EvScrub.detach();
      return;
    }
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'ev-strip';

      // Beside the map, not in it: the phone layout shifts the map under its sheet.
      document.getElementById('mapwrap').appendChild(strip);

      // Delegated click: ‹ / × / › buttons share one handler on the container.
      strip.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const btn = ev.target.closest('[data-nav]');
        if (!btn) return;
        const d = btn.dataset.nav;
        if (d === 'close') clearEventSel();
        else stepSelection(parseInt(d, 10));
      });
    }
    strip.style.display = '';
    const bar = state.selEv.lastIndexOf('|');
    const kind = state.selEv.slice(bar + 1);
    const row = SKY_TABLES[kind] && !state.sel ? shownEvent() : null;
    const dateStr = row ? row.date : state.selEv.slice(0, bar);

    // kexing/huibo are transients (kind = phenomenon): no eclipse event, so read the row of
    // their table, or the record and the year of its own date.
    const isTransient = kind !== 'solar' && kind !== 'lunar';

    // Prefer the specific selected record (state.sel = record_id) so that multiple
    // records sharing the same year-only event_date are each resolved individually.
    // recordByKey is a coarser fallback for the rare case where sel lags behind selEv.
    const trec = row
      ? { ident: { designation: row.name }, datePrecision: ['year', 'month', 'day'][dateStr.split(/\d-/).length - 1] }
      : isTransient
        ? state.sel
          ? recById(state.sel) || recordByKey(dateStr, kind)
          : recordByKey(dateStr, kind)
        : null;
    const known = row || (trec && rowOf(trec));
    const e = isTransient ? null : eventByKey(dateStr, kind);
    const y = e ? _eventYear(e.date) : _eventYear(dateStr);

    // 30px glyph: eclipse figure, or a kexing/huibo emblem — either way it fills (and
    // reserves) the same slot beside the two rows.
    const glyph = isTransient
      ? typeof EclipseGlyph !== 'undefined' && EclipseGlyph.transientGlyph
        ? EclipseGlyph.transientGlyph(kind, 30, trec, !!known && SkyMarks.isBright(known))
        : ''
      : e && typeof EclipseGlyph !== 'undefined' && EclipseGlyph.render
        ? EclipseGlyph.render(e, { size: 30, idPrefix: 'strip-' })
        : '';

    // Line-1 tail after the date: for an eclipse, type + magnitude + saros; for a transient,
    // modern name + designation|unconfirmed (see transientL1).
    let l1extra;
    if (isTransient) {
      l1extra =
        kind === 'appulse' || kind === 'conjunction' ? separationL1(trec, state.lang) : transientL1(trec, state.lang);
    } else {
      const kindKey = e ? String(e.kind || '').toLowerCase() : '';
      const typeLabel = kindKey ? T('eclipse.type.' + kind + '.' + kindKey) : '';

      // Magnitude (magnitude): 3 decimals with its label so the bare number reads clearly.
      const rawMag = e ? e.magnitude : null;
      const [magLabel, magGloss] = magKeys(e);
      const magStr = rawMag != null && isFinite(+rawMag) ? T(magLabel) + ' ' + (+rawMag).toFixed(3) : '';
      l1extra =
        (typeLabel
          ? ' · <span class="ev-strip-type"' +
            _gloss('ecl_type_' + kind + '_' + kindKey) +
            '>' +
            _esc(typeLabel) +
            '</span>'
          : '') +
        (magStr
          ? '<span class="ev-strip-tail"> · <span class="ev-strip-mag"' +
            _gloss(magGloss) +
            '>' +
            _esc(magStr) +
            '</span></span>'
          : '');
      if (lacksEvent(dateStr, kind)) l1extra = ' · ' + _esc(T('atlas.no_event'));
    }

    // Saros cells flush right: series number over this eclipse's rank in its series, Han
    // digits in CJK, Roman in Western scripts. Negative series take 负/負 (negative) in Han
    // and U+2212 before the Roman; series zero is N (Bede's nulla).
    const sarosNum = e && e.saros != null && !isTransient ? +e.saros : null;
    const hanNum = isZh(state.lang) || state.lang === 'ja';
    const hanNeg = state.lang === 'zh-Hans' ? '负' : '負';

    // 第 (ordinal prefix) takes no zero or negative, so Han series ≤ 0 drop the template.
    const sarosStr =
      sarosNum == null
        ? ''
        : hanNum && sarosNum <= 0
          ? (sarosNum < 0 ? hanNeg : '') + cjkDecimal(sarosNum)
          : T('ear.saros', {
              n: hanNum
                ? cjkDecimal(sarosNum)
                : sarosNum === 0
                  ? 'N'
                  : (sarosNum < 0 ? '−' : '') + _roman(Math.abs(sarosNum)),
            });
    const sarosOrd = sarosNum == null ? null : sarosOrdinal(e);
    const sarosOrdStr = sarosOrd == null ? '' : T('ear.saros.ord', { n: hanNum ? cjkDecimal(sarosOrd) : sarosOrd });

    // Han scripts read series and rank as one phrase on the chronicle row (第一〇六之四二);
    // Western keeps the series on the science row.
    const sarosL1 = hanNum ? '' : sarosStr;

    // Both scripts gloss the cells with one sentence that spells out series and rank.
    const sarosGloss =
      sarosNum == null || sarosOrd == null
        ? ''
        : _gloss('saros_entry_' + kind, { series: String(sarosNum).replace('-', '−'), ord: sarosOrd });
    const sarosL2 = hanNum ? sarosStr + sarosOrdStr : sarosOrdStr;

    // Chronicle line (shilu): reign-era + reckoned lunisolar/ganzhi (CJK) or period + year
    // (Western), already HTML. The peak instant is what the CJK branch shifts into East-8;
    // solar and lunar events file it under different keys, and transients have none.
    const peakIso = e ? (e.peak && e.peak.time) || (e.times && e.times.peak) || null : null;
    const chronicle = chronicleStr(
      y,
      kind,
      dateStr,
      state.lang,
      isTransient ? trec && trec.datePrecision : 'day',
      isTransient ? trec && trec.lunarMonth : null,
      peakIso,
      isTransient ? trec : chosenRecord(dateStr, kind)
    );

    // CJK opens l1 with the date; Western moved it to l2 (see chronicleStr), so l1 drops
    // the leading separator.
    const cjk = isZh(state.lang) || state.lang === 'ja';
    const own = _ymdFromStr(dateStr);
    const reckoned = _chronicleYmd(dateStr, peakIso, kind);
    const utDay = cjk && own && reckoned && own.d !== reckoned.d;
    const l1 = cjk
      ? '<b' + _calGlossFor(dateStr, state.lang, utDay) + '>' + _esc(_sciDate(dateStr, state.lang)) + '</b>' + l1extra
      : l1extra.replace(/^ · /, '');

    // shu'er label: CJK/ja keep the upright vertical jingguan; Western get a short spine label
    // so long words (fr "Maintenant") can't overflow the tab. ear.now.short is deliberately
    // Latin-script-only; never read on the CJK branch, where it would echo the key itself.
    const tabLabel = isZh(state.lang) || state.lang === 'ja' ? T('ear.now') : T('ear.now.short');
    const canPrev = !!stepSelection(-1, { peek: true });
    const canNext = !!stepSelection(1, { peek: true });

    // Two registers stacked in .ev-strip-lines: the science row (ISO · type · magnitude)
    // over the chronicle row; the glyph is a quandian centered against the pair.
    strip.innerHTML =
      '<span class="ev-strip-tab' +
      (isZh(state.lang) || state.lang === 'ja' ? '' : ' is-latin') +
      '" aria-hidden="true">' +
      _esc(tabLabel) +
      '</span>' +
      '<span class="ev-strip-body">' +
      '<span class="ev-strip-glyph">' +
      glyph +
      '</span>' +
      '<span class="ev-strip-lines">' +
      '<span class="ev-strip-row">' +
      '<span class="ev-strip-l1' +
      (cjk ? ' is-dated' : '') +
      '">' +
      l1 +
      '</span>' +
      (sarosL1 ? '<span class="ev-strip-l1 ev-strip-saros"' + sarosGloss + '>' + _esc(sarosL1) + '</span>' : '') +
      '</span>' +
      (chronicle || sarosL2
        ? '<span class="ev-strip-row">' +
          '<span class="ev-strip-l2">' +
          chronicle +
          '</span>' +
          (sarosL2
            ? '<span class="ev-strip-l2 ev-strip-saros"' +
              sarosGloss +
              '>' +
              (sarosL1 ? '<span class="ev-strip-series">' + _esc(sarosL1) + ' · </span>' : '') +
              _esc(sarosL2) +
              '</span>'
            : '') +
          '</span>'
        : '') +
      '</span>' +
      '</span>' +
      '<span class="ev-strip-nav">' +
      '<button data-nav="-1"' +
      (canPrev ? '' : ' disabled') +
      ' aria-label="' +
      _esc(T('ear.prev')) +
      '">' +
      NAV_GLYPH.prev +
      '</button>' +
      '<button data-nav="1"' +
      (canNext ? '' : ' disabled') +
      ' aria-label="' +
      _esc(T('ear.next')) +
      '">' +
      NAV_GLYPH.next +
      '</button>' +
      '<button data-nav="close" aria-label="' +
      _esc(T('ear.close')) +
      '">' +
      NAV_GLYPH.close +
      '</button>' +
      '</span>';

    // jiechi (carpenter-rule) ledge: hang the intraday time-scrubber under the ear for real-time
    // solar/lunar events. Transient record kinds (yanfan/kexing/huibo) have no contact
    // geometry, so EvScrub.attach self-detaches on them.
    if (typeof EvScrub !== 'undefined') EvScrub.attach(e, kind);
  }

  // Fill a selected .evcard's .ec-detail with the inline science + records body
  // (Sidebar.detailHtml). No nav/close chrome here — that lives on the top
  // #ev-strip summary bar; the rail card is pure detail (avoids double controls).
  function fillEventDetail(card, e, domain) {
    if (!card) return;
    const box = card.querySelector('.ec-detail');
    if (!box) return;
    if (e && !e._full) {
      EclipseLoader.details([e]).then(() => e._full && refreshEventDetail());
      return;
    }
    box.innerHTML = window.Sidebar && Sidebar.detailHtml ? Sidebar.detailHtml(e, domain) : '';

    // A place → its records in the rail, the first of them selected.
    box.querySelectorAll('.ep-rec').forEach((r) => {
      const go = (ev) => {
        if (ev) ev.stopPropagation();
        const [first, ...more] = r.dataset.ids.split(' ').map(recById);
        if (more.length) listSite({ key: siteKey(first), rec: first, only: new Set([first, ...more]) });
        else setMode('records');
        select(first.id);
      };
      r.onclick = go;
      r.onkeydown = (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          go(ev);
        }
      };
    });
  }

  // The selected event's details have come in after it was drawn.
  function eventArrived() {
    updateEvStrip();
    refreshEventDetail();
  }

  // Re-render the currently expanded event card's detail (locale switch / boot
  // records-race). Exposed for event-panel.js's Sidebar hooks.
  function refreshEventDetail() {
    const e = shownEvent();
    const list = document.getElementById('list');
    if (!e || !list) return;
    const card = list.querySelector(
      '.evcard.expanded[data-date="' + CSS.escape(dayOf(e)) + '"][data-kind="' + e._kind + '"]'
    );
    if (card) fillEventDetail(card, e, e._kind);
  }

  // all-events window centering for the current mode only: when all-events is already active
  // and the event's card falls outside the rendered window, re-seed winStart/winEnd on its
  // exact index and report true so the caller rebuilds.

  // Cross-mode centering is not this function's job; that is handled lazily by seedWindow's
  // selection-aware snap when the reader switches modes. Doing it here too would fight over
  // the same winStart/winEnd globals with centerRecordsWindow() below.
  function centerEventWindow(dateStr, kind) {
    if (state.mode !== 'events' || kind !== state.type) return false;
    const all = evAll();
    const idx = all.findIndex((e) => dayOf(e) === dateStr);
    if (idx < 0 || (idx >= winStart && idx < winEnd)) return false;
    winStart = Math.max(0, idx - INITIAL_BEFORE);
    winEnd = Math.min(all.length, idx + INITIAL_AFTER);
    winSeedKey = seedKeyNow(); // claim the window for this exact filter fingerprint
    return true;
  }

  // The reverse direction, same current-mode-only scope as centerEventWindow.
  function centerRecordsWindow(recId) {
    if (state.mode !== 'records') return false;
    const recs = recsSorted();
    const idx = recs.findIndex((r) => r.id === recId);
    if (idx < 0 || (idx >= winStart && idx < winEnd)) return false;
    winStart = Math.max(0, idx - INITIAL_BEFORE);
    winEnd = Math.min(recs.length, idx + INITIAL_AFTER);
    winSeedKey = seedKeyNow(); // claim the window for this exact filter fingerprint
    return true;
  }

  // The seed key omits the focus, so a focus restored from a link after first paint would keep
  // the window seeded on the default year; dropping the key makes the next render re-seed.
  function reseedList() {
    winSeedKey = null;
  }

  // ---- What Follows A Selection ----

  // The chosen seal and its text show at once. The eclipse's figure, the ear and any move of
  // the map take far longer, so they follow once those have been painted.
  let _follow = null;
  const FIGURE_WAIT = 250; // ms allowed for the curves and the text

  function followWith(run, { event, rec, now }) {
    const step = () => {
      if (_follow !== step) return;
      _follow = null;
      run();
      if (window.Sheet) Sheet.selected(true);
      if (globeOn()) Globe.redraw(); // its sky has waited for this
    };
    _follow = step;
    if (now) return step();

    // The step waits for the event's details however long they take, and a little for the rest.
    const rest = Promise.all([event && eclipseCtl.prepare(event), rec && bringTexts([rec])]);
    const late = () => new Promise((done) => setTimeout(done, FIGURE_WAIT));
    const ready = (event ? EclipseLoader.details([event]) : Promise.resolve()).then(() => Promise.race([rest, late()]));
    requestAnimationFrame(() => setTimeout(() => ready.then(step), 0));
  }

  // Whatever reads the selected eclipse calls this first.
  function settle() {
    if (_follow) _follow();
  }

  // Select an event (record or not) and move the .sel highlight in place, without a list
  // rebuild, so scroll and text selection survive. opts.now: leave nothing for later.
  function selectEvent(dateStr, kind, opts) {
    clearObservation(); // a prior point's read-out was for the old event
    reachYear(parseInt(dateStr, 10));
    state.selEv = evKey(dateStr, kind);
    _dockId = null;
    const y = _eventYear(dateStr);
    if (y != null) setFocusTarget(normYear(y));

    // all-events window centering, only meaningful when all-events is already the active
    // view (see centerEventWindow's own comment for the cross-mode case).
    if (centerEventWindow(dateStr, kind)) renderEventList();

    // An eclipse's first record is selected with it, so that switching to records lands there. A
    // comet's row stands for itself, on its own day, since each of its records has another.
    const linkedRecs = SKY_TABLES[kind] ? [] : recordsForEvent(dateStr, kind);
    state.sel = linkedRecs.length ? linkedRecs[0].id : null;
    if (state.sel && centerRecordsWindow(state.sel)) renderList();
    highlightEventCard(dateStr, kind);
    schedule();
    drawBands(); // hide other bands while this event is selected
    drawMarkers(); // narrow map markers to this event's records
    applyEventFocus(); // dim other events' cards, light this one's siblings

    const event = eventByKey(dateStr, kind);
    const draw = () => {
      if (SKY_TABLES[kind]) {
        EclipseLoader.deselect();
        const day = event && _dateFromStr(event.bright || event.date);
        if (day && TS) TS.resetTo(day);
      } else if (window.EclipseLoader) EclipseLoader.selectByDate(dateStr, kind);
      updateEvStrip();

      // Only on the globe can a lunar eclipse's figure lie wholly out of sight.
      const lunar = event && globeOn() && event.contactPoints;
      const at = event && (kind === 'solar' ? event.peak : lunar && lunar.peak);
      if (at) reveal(at.lat, at.lng);
    };
    followWith(draw, { event: SKY_TABLES[kind] ? null : event, now: opts && opts.now });
  }

  // Bring a card into view by scrolling the list alone. scrollIntoView moves every scrolling
  // ancestor, and in a narrow window that is the page, which would carry the map away.
  function scrollListTo(list, card, { center = false, behavior = 'auto' } = {}) {
    const lr = list.getBoundingClientRect(),
      cr = card.getBoundingClientRect();
    const above = cr.top - lr.top,
      below = cr.bottom - lr.bottom;
    let top = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
    if (center) top = above - (lr.height - cr.height) / 2;
    if (top) list.scrollBy({ top, behavior });
  }

  // Move the .sel/.expanded highlight to the given event's rail card, filling its inline
  // detail and scrolling it to center. The card must already be in the rendered window;
  // callers re-seed via centerEventWindow + renderEventList when it isn't.
  function highlightEventCard(dateStr, kind) {
    const list = document.getElementById('list');
    if (!list) return;

    // Collapse the previously expanded card, then expand the newly selected one.
    list.querySelectorAll('.evcard.sel, .evcard.expanded').forEach((c) => {
      c.classList.remove('sel', 'expanded');
      const b = c.querySelector('.ec-detail');
      if (b) b.innerHTML = '';
    });
    const card = list.querySelector(
      '.evcard[data-date="' +
        (window.CSS && CSS.escape ? CSS.escape(dateStr) : dateStr) +
        '"][data-kind="' +
        kind +
        '"]'
    );
    if (card) {
      card.classList.add('sel', 'expanded');
      fillEventDetail(card, eventByKey(dateStr, kind), kind);
      scrollListTo(list, card, { center: true });
    }
  }

  // Deselect the event: restore the band overview and collapse the inline detail.
  function clearEventSel() {
    state.selEv = null;
    state.sel = null; // drop any record selection too, so × fully clears
    _follow = _dockId = null;
    clearObservation();
    if (state.site && state.site.only) closeSite();

    // Tear down the engine's live footprint + selected curves.
    if (window.EclipseLoader && EclipseLoader.deselect) EclipseLoader.deselect();
    const list = document.getElementById('list');
    if (list) {
      list.querySelectorAll('.evcard.expanded, .evcard.sel, .reccard.sel').forEach((c) => {
        c.classList.remove('expanded', 'sel');
        const b = c.querySelector('.ec-detail');
        if (b) b.innerHTML = '';
      });
    }
    updateEvStrip();
    drawBands();
    drawMarkers(); // restore the full filtered marker set
    drawTimeline(); // clear the selected record's dot highlight on the lizhou
    applyEventFocus(); // clear the library dimming and linkage
    if (window.Sheet) Sheet.selected(false);
  }

  // Step the selection to the previous/next event OF THE SAME DOMAIN, walking its table, which is
  // in order of time. dir = -1 (earlier) / +1 (later).
  // opts.peek → just return the neighbour (button enable/disable), no select.
  function stepEvent(dir, opts) {
    settle();
    const cur = shownEvent();
    if (!cur) return null;

    // Constrain stepping to the current handle window so ‹ › never leave state.range.
    const [lo, hi] = state.range;
    const all = tableOf(cur._kind).filter((e) => {
      const y = _evYear(e);
      return e._kind === cur._kind && y != null && y >= lo && y <= hi;
    });
    if (!all.length) return null;
    const i = all.indexOf(cur);
    if (i < 0) return null; // current event outside range
    for (let j = i + dir; j >= 0 && j < all.length; j += dir) {
      const nb = all[j];
      if (!(opts && opts.peek)) selectEvent(dayOf(nb), nb._kind);
      return nb;
    }
    return null; // at range boundary
  }

  // Mode-aware neighbour step for the #ev-strip ‹ › buttons: all-events steps between events
  // (same kind), records steps the visible record list, so the strip stays linked to whatever
  // the rail is showing. opts.peek returns the neighbour without selecting.
  function stepSelection(dir, opts) {
    if (state.mode === 'records') {
      if (!state.sel) return null;
      const recs = recsSorted();
      const i = recs.findIndex((r) => r.id === state.sel);
      if (i < 0) return null;

      // Step to the first record of the adjacent event, not the adjacent record: one eclipse
      // may carry several records, kept contiguous by recsSorted. Forward skips the current
      // run; backward skips it too, then walks to the start of the previous event's run.
      const key = (r) => evKey(r.date, r.type);
      const cur = key(recs[i]);
      let j = i;
      if (dir > 0) {
        while (j < recs.length && key(recs[j]) === cur) j++; // skip current event
        if (j >= recs.length) return null; // no next event
      } else {
        while (j >= 0 && key(recs[j]) === cur) j--; // → last rec of prev event
        if (j < 0) return null; // no previous event
        const prev = key(recs[j]);
        while (j - 1 >= 0 && key(recs[j - 1]) === prev) j--; // back to its first rec
      }
      const nb = recs[j];
      if (!(opts && opts.peek)) select(nb.id);
      return nb;
    }
    return stepEvent(dir, opts);
  }

  // ---- Central-Band Shadow Overlay ----

  // Draws the totality/annularity band of every central solar eclipse whose card is on
  // screen in the rail, interactive: hover cross-highlights the card and its markers, click
  // jumps to the event.
  const CENTRAL_KINDS = { Total: 1, Annular: 1, Hybrid: 1 };

  // The cards intersecting #list's scroll viewport, as absolute indices into the current
  // mode's sorted array. Slice the bands by this, never the pager's [winStart, winEnd), which
  // moves only on a page. Compare rects, never offsetTop, which is not guaranteed to be #list.
  function viewSlice() {
    const list = document.getElementById('list');

    // No layout yet (collapsed rail, pre-paint boot) — fall back to the paged
    // window so the very first draw is not empty.
    if (!list || !list.clientHeight) {
      _viewFrom = winStart;
      _viewTo = winEnd;
      return [_viewFrom, _viewTo];
    }
    const box = list.getBoundingClientRect();
    let k = -1,
      from = -1,
      to = -1;
    for (const el of list.children) {
      // Count only cards: the empty/loading shelves are children too, and the
      // k-th card is index winStart + k in the sorted array (both renderers
      // append in that order).
      if (!el.classList.contains('reccard') && !el.classList.contains('evcard')) continue;
      k++;
      const r = el.getBoundingClientRect();
      if (r.bottom <= box.top || r.top >= box.bottom) continue;
      if (from < 0) from = k;
      to = k;
    }
    _viewFrom = from < 0 ? winStart : winStart + from;
    _viewTo = from < 0 ? _viewFrom : winStart + to + 1;
    return [_viewFrom, _viewTo];
  }

  // Redraw only when the on-screen slice actually shifts. One listener on the persistent
  // #list survives every rebuild. rAF-coalesced, or a fling would rebuild every polygon each frame.
  let _bandScrollRaf = 0;
  function wireBandScrollSync() {
    const list = document.getElementById('list');
    if (!list) return;
    list.addEventListener(
      'scroll',
      () => {
        // Cancel-and-reschedule, never a "pending" boolean: a hidden tab holds its
        // rAF callbacks, and a flag raised there would latch scrolling off for good.
        cancelAnimationFrame(_bandScrollRaf);
        _bandScrollRaf = requestAnimationFrame(() => {
          const a = _viewFrom,
            b = _viewTo;
          const [from, to] = viewSlice();
          if (from !== a || to !== b) drawBands();
        });
      },
      { passive: true }
    );
  }

  // The central solar events whose bands should show = the ones backing the cards
  // on screen in the right rail (events: the slice; records: the on-screen
  // records' distinct solar events).
  function visibleCentralEvents() {
    if (state.type !== 'solar') return [];
    const [from, to] = viewSlice();
    let evs;
    if (state.mode === 'events') {
      evs = evAll().slice(from, to);
    } else {
      const recs = recsSorted().slice(from, to);
      const seen = new Set();
      evs = [];
      for (const r of recs) {
        if (r.type !== 'solar' || seen.has(r.date)) continue;
        seen.add(r.date);
        const e = eventByKey(r.date, 'solar');
        if (e) evs.push(e);
      }
    }
    return evs.filter((e) => e && CENTRAL_KINDS[e.kind]);
  }

  // Semantic band colours (song palette): total = yanzhi madder, annular/hybrid =
  // zheshi ochre; matches the engine's single-event band fill.
  function bandColor(kind) {
    const ann = kind === 'Annular' || kind === 'Hybrid';
    return ann ? '#B0703C' : '#A8324A';
  }

  const BAND_FILL_OP = 0.16,
    BAND_EDGE_OP = 0.12,
    BAND_HL_FILL_OP = 0.28,
    SPARK = '#CE564C'; // yanzhi (== --spark)
  let _bandsUp = []; // [{ring, date, color}], the overview as drawn, for the globe
  let _bandLinesUp = []; // the central lines of those bands
  function clearBands() {
    bandLayer.clearLayers();
    _bandsUp = [];
    _bandLinesUp = [];
  }

  function drawBands() {
    if (!bandLayer || !map) return;

    // Boot race: EclipseLoader.init isn't awaited, so the catalogue may not be
    // ready on the first render — retry so the initial bands still appear.
    if (state.type === 'solar' && window.EclipseLoader && EclipseLoader.all && !EclipseLoader.all().length) {
      clearTimeout(drawBands._t);
      drawBands._t = setTimeout(drawBands, 200);
      return;
    }

    // An event is selected: the engine renders its band in a higher pane, so hide the
    // background overview. Bump the token before returning, or an in-flight overview
    // Promise.all would still pass its token check and repaint on top of the cached curves.
    if (state.selEv) {
      ++_bandToken;
      clearBands();
      return;
    }
    const token = ++_bandToken;
    const evs = visibleCentralEvents();
    if (!evs.length) {
      clearBands();
      return;
    }

    // Cache the promise, never the value it resolves to: drawBands runs several times over a
    // boot, and a value-keyed cache is still empty while the first fetch is in flight, so
    // each concurrent draw would fetch the same event file again.
    Promise.all(
      evs.map((e) => {
        let p = _bandCache.get(e.date);
        if (!p) {
          p = (eclipseCtl && eclipseCtl.bandRingsFor ? eclipseCtl.bandRingsFor(e) : Promise.resolve(null)).catch(
            () => null
          );
          _bandCache.set(e.date, p);
        }
        return p.then((r) => ({ e, r }));
      })
    ).then((results) => {
      if (token !== _bandToken) return; // a newer drawBands superseded this one
      clearBands();
      for (const { e, r } of results) {
        // Draw EVERY ring an event yields, not just the first: a band clipped by the
        // terminator arrives as separate closed loops, and the rest are the gaps.
        if (!r || !r.ok || !r.rings) continue;
        for (const ring of r.rings) {
          drawBandRing(ring, e, bandColor(e.kind));
          _bandsUp.push({ ring, date: e.date, color: bandColor(e.kind) });
        }
        _bandLinesUp.push(r.line);
      }

      // Over every band, so that no wash lies on a line.
      for (const line of _bandLinesUp) eclipseCtl.drawBandLine(line, bandLayer);
      _notifyFocus();
    });
  }

  function bandStyle(color) {
    return {
      pane: 'atlas-bands',
      smoothFactor: 0,
      interactive: true,
      color: color,
      weight: 1,
      opacity: BAND_EDGE_OP,
      fill: true,
      fillColor: color,
      fillOpacity: BAND_FILL_OP,
    };
  }

  // Records mode jumps to the event's record card, all-events expands its event card;
  // re-clicking the selected band closes it.
  function pickBand(date) {
    if (state.selEv === evKey(date, 'solar')) {
      clearEventSel();
      return;
    }
    if (state.mode === 'records') {
      const rs = recordsForEvent(date, 'solar');
      if (rs.length) {
        select(rs[0].id);
        return;
      }
    }
    selectEvent(date, 'solar');
  }

  // One band ring → an L.polygon in every world copy that overlaps −200…520
  // (same wMin/wMax derivation the engine's addBandPolygon uses).
  function drawBandRing(ring, e, color) {
    const base = bandStyle(color);
    const LNG_WEST = -200,
      LNG_EAST = 520;
    let lo = Infinity,
      hi = -Infinity;
    for (const p of ring) {
      if (p[1] < lo) lo = p[1];
      if (p[1] > hi) hi = p[1];
    }
    if (!isFinite(lo)) return;
    const wMin = Math.ceil((LNG_WEST - hi) / 360),
      wMax = Math.floor((LNG_EAST - lo) / 360);
    for (let w = wMin; w <= wMax; w++) {
      const shifted = w === 0 ? ring : ring.map((p) => [p[0], p[1] + w * 360]);
      const poly = L.polygon(shifted, base).addTo(bandLayer);
      poly._evDate = e.date;
      poly._evKind = e.kind;
      poly._baseColor = color;

      // 'solar' is the RECORD type here, not e.kind (which is the total/annular subtype).
      poly.on('mouseover', () => setEventHighlight(e.date, 'solar', true));
      poly.on('mouseout', () => setEventHighlight(e.date, 'solar', false));
      const _bandTipDate = _sciDate(e.date, state.lang);
      const _bandTipKind =
        typeof I18n !== 'undefined' ? I18n.t('eclipse.type.solar.' + (e.kind || '').toLowerCase()) : e.kind || '';
      const _bandTip = [_bandTipDate, _bandTipKind].filter(Boolean).join(' · ');
      if (_bandTip) poly.bindTooltip(_bandTip, { sticky: true, className: 'eclipse-curve-tooltip' });

      // Stop the click bubbling to the map's own handler, or it would open the
      // local-observation popup here too.
      poly.on('click', (domEvt) => {
        L.DomEvent.stopPropagation(domEvt);
        pickBand(e.date);
      });
    }
  }

  // Cross-highlight one event everywhere it surfaces: its shadow band, its all-events card,
  // and the record cards + map markers of every civilization that witnessed it. Only the
  // band half is solar-specific.

  // `origin` is the record the pointer is actually on, and decides the group (see linkKey):
  // date+kind cannot, outside the catalogue kinds. Callers starting from an event rather than
  // a record (the all-events card, a band) pass none and take the catalogue path instead.
  function setEventHighlight(date, kind, on, origin) {
    if (bandLayer && kind === 'solar') {
      bandLayer.eachLayer((l) => {
        if (l._evDate !== date) return;
        l.setStyle(
          on
            ? { color: SPARK, weight: 1.5, opacity: 0.95, fillColor: l._baseColor, fillOpacity: BAND_HL_FILL_OP }
            : {
                color: l._baseColor,
                weight: 1,
                opacity: BAND_EDGE_OP,
                fillColor: l._baseColor,
                fillOpacity: BAND_FILL_OP,
              }
        );
      });
    }
    const _cssEsc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : s);
    const esc = _cssEsc(date);

    // Match the kind too: one date can carry a solar eclipse AND a comet sighting,
    // and lighting the wrong card would assert a link that isn't there.
    document
      .querySelectorAll('.evcard[data-date="' + esc + '"][data-kind="' + _cssEsc(kind) + '"]')
      .forEach((c) => c.classList.toggle('hl', on));
    for (const r of origin ? siblingRecords(origin) : recordsForEvent(date, kind)) {
      document
        .querySelectorAll('.reccard[data-id="' + _cssEsc(r.id) + '"]')
        .forEach((c) => c.classList.toggle('hl', on));
      const m = markerById[r.id],
        el = m && m.getElement && m.getElement();
      if (el) el.classList.toggle('mk-hl', on);
    }
  }

  // Wait for everything select() needs and boot may still be streaming in: the record,
  // fetching registers until it turns up (the active one first, since a permalink names it
  // in `type`), then the tables its eclipse is drawn from.
  async function ensureRecord(id) {
    const held = () => recById(id);
    const all = [...new Set(((MANIFEST && MANIFEST.files) || []).map((f) => f.phenomenon))];
    for (const ph of [state.type, ...all.filter((p) => p !== state.type)]) {
      if (held()) break;
      await loadPhenomenon(ph);
    }
    const rec = held();
    if (!rec) return false;
    const event = EV_CATALOGUED[rec.type] ? EclipseLoader.find(rec.date, rec.type) : null;
    await Promise.all([bringTexts([rec]), event]);
    return true;
  }

  // Real geometry: select the record's eclipse so the engine draws its contact curves,
  // baselining TimeState on that event's peak so the static umbra sits at greatest eclipse.
  function drawRecordEvent(rec) {
    const d = _dateFromStr(rec.date);
    let ev = null;

    // Only a record whose own eclipse is in the tables draws one. Any other record clears
    // the figure left by the previous selection.
    if (window.EclipseLoader) {
      if (EV_CATALOGUED[rec.type] && EclipseLoader.selectByDate(rec.date, rec.type)) ev = EclipseLoader.selected();
      else EclipseLoader.deselect();
    }
    const peak = ev && EclipseLoader.peakMs ? EclipseLoader.peakMs(ev) : d ? d.getTime() : null;
    if (peak != null && !isNaN(peak) && TS) TS.resetTo(new Date(peak));
    updateEvStrip(); // record selection drives the top strip too
  }

  // ---- Selecting A Record ----

  // Widen the span between the lizhou's handles to hold a year, so that what is selected
  // there stands in the list and on the map.
  function reachYear(year) {
    const [lo, hi] = state.range;
    if (isNaN(year) || (year >= lo && year <= hi)) return;
    state.range = [Math.min(lo, year), Math.max(hi, year)];
    heavyRefreshNow();
  }

  // opts.now: leave nothing for later.
  // Returns whether there is such a record.
  function select(id, opts) {
    const rec = recById(id);
    if (!rec) return false;
    if (window.Front) Front.dismissHint();

    // The rail lists one phenomenon at a time; a selected record has to be in that list.
    if (rec.type !== state.type) setType(rec.type);
    reachYear(rec.year);
    state.sel = id;
    setFocusTarget(normYear(rec.year)); // glide the lens to the record's year

    // Selecting a record also selects its eclipse event, entering selected-event mode: the
    // map narrows to this event's records, other cards dim, and a click opens the observe popup.
    clearObservation();
    state.selEv = evKey(rec.date, rec.type);
    _dockId = id;

    // A record chosen from a map marker/timeline dot/event panel may fall outside the current
    // page: re-seed the window and rebuild so its card exists. A click on an in-window card
    // skips this, keeping the in-place .sel toggle that preserves any text selection.
    if (state.mode === 'records') {
      if (state.site && !atSite(rec)) closeSite();
      const recs = recsSorted();
      const idx = recs.findIndex((r) => r.id === id);
      if (idx >= 0 && (idx < winStart || idx >= winEnd)) {
        winStart = Math.max(0, idx - INITIAL_BEFORE);
        winEnd = Math.min(recs.length, idx + INITIAL_AFTER);
        winSeedKey = seedKeyNow(); // hold this window against seedWindow's preserve path
        renderList();
      }
    }

    // If all-events is the active view, mirror selectEvent(): re-seed the window onto this
    // record's event (if off-page) and move the highlight to its card. When records is active,
    // the all-events window centers lazily, once seedWindow's snap acts on state.selEv.
    if (state.mode === 'events') {
      const row = shownEvent();
      if (row && centerEventWindow(dayOf(row), rec.type)) renderEventList();
      highlightEventCard(row ? dayOf(row) : '', rec.type);
    }
    drawBands();
    drawMarkers();
    applyEventFocus();

    // Move the .sel highlight in place rather than rebuilding the list — a full
    // renderList() here would destroy any in-progress text selection in a card.
    const list = document.getElementById('list');
    if (list) {
      list.querySelectorAll('.reccard.sel').forEach((c) => c.classList.remove('sel'));
      const esc = window.CSS && CSS.escape ? CSS.escape(id) : id;
      const card = list.querySelector('.reccard[data-id="' + esc + '"]');
      if (card) {
        card.classList.add('sel');
        scrollListTo(list, card, { behavior: 'smooth' });
      }
    }

    const show = () => {
      drawRecordEvent(rec);
      if (rec.lat != null) reveal(rec.lat, rec.lon);
    };

    // A card can be clicked before the eclipse tables are in: draw again once they are,
    // unless the reader has moved on.
    if (stillLoadingTables(rec.type)) {
      EclipseLoader.whenReady().then(() => {
        if (state.sel !== id) return;
        show();
        if (window.Sheet) Sheet.selected(true); // the slat has come, and the map makes room
      });
    }
    const event = EV_CATALOGUED[rec.type] ? eventByKey(rec.date, rec.type) : null;
    followWith(show, { event, rec, now: opts && opts.now });
    if (!rec.full) {
      bringTexts([rec]).then(() => {
        fillCards();
        syncDock();
        if (state.sel === id) updateEvStrip(); // its own era stands in its text
      });
    }
    return true;
  }

  // ---- Language / Panels ----

  // The one search box means different things per mode (prose vs. eclipse type/date), so its
  // label follows the mode; the declarative key is rewritten too, not just the rendered text.
  function syncSearchTip() {
    const q = document.getElementById('q');
    if (!q) return;
    const tables = SKY_TABLES[state.type] ? 'atlas.search_names' : 'atlas.search_events';
    q.dataset.i18nAria = state.mode === 'events' ? tables : 'atlas.search';
    const label = T(q.dataset.i18nAria);
    q.setAttribute('data-tip', label);
    q.setAttribute('aria-label', label);
    q.placeholder = label;
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    document.body.dataset.lang = state.lang;
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    set('tltab', T('atlas.tab.tlt'));
    set('libtab', T('atlas.tab.lib'));
    syncSearchTip();

    // fuqian type slips: Latin locales use typeShort abbreviations (sideways full
    // words would stretch the slips); CJK/ja use the full two-glyph names.
    const isLatin = !isZh(state.lang) && state.lang !== 'ja';
    const full = {
      solar: T('atlas.solar'),
      lunar: T('atlas.lunar'),
      appulse: T('atlas.fut.appulse'),
      conjunction: T('atlas.fut.conjunction'),
      guest: T('atlas.fut.guest'),
      comet: T('atlas.fut.comet'),
    };
    const short = isLatin
      ? {
          solar: T('atlas.type.solar'),
          lunar: T('atlas.type.lunar'),
          appulse: T('atlas.type.appulse'),
          conjunction: T('atlas.type.conjunction'),
          guest: T('atlas.type.guest'),
          comet: T('atlas.type.comet'),
        }
      : {};
    document.querySelectorAll('#typeseg button').forEach((b) => {
      const f = full[b.dataset.t];
      if (!f) return;
      b.textContent = short[b.dataset.t] || f;
      b.setAttribute('aria-label', f);
      if (short[b.dataset.t]) b.setAttribute('data-tip', f);
      else b.removeAttribute('data-tip');
    });
    const mseg = document.querySelectorAll('#modeseg button');
    if (mseg[0]) mseg[0].textContent = T('atlas.mode.records');
    if (mseg[1]) mseg[1].textContent = T('atlas.mode.all');
  }

  function renderAll() {
    renderList();
    drawTimeline();
    drawMarkers();
    applyLang();
  }

  function toggle(panelId, tabId, show) {
    const p = document.getElementById(panelId),
      tab = document.getElementById(tabId);
    const willShow = show !== undefined ? show : p.classList.contains('hidden');
    p.classList.toggle('hidden', !willShow);
    if (tab) tab.style.display = willShow ? 'none' : 'flex';
  }

  // ---- The Way Back ----

  // Turn back to the selected record, wherever the reader has gone since.
  function goHome() {
    const at = selectedPlace();
    if (!at) return;
    if (globeOn()) Globe.home(at.lat, at.lng);
    else map.panTo([at.lat, nearestLon(at.lng, null)]);
  }

  function wireChrome() {
    document.querySelectorAll('#typeseg button').forEach((b) => {
      b.onclick = () => setType(b.dataset.t);
    });
    document.querySelectorAll('#modeseg button').forEach((b) => {
      b.onclick = () => setMode(b.dataset.m);
    });

    // pager chevrons (both modes)
    const eb = document.getElementById('ec-earlier');
    if (eb) eb.onclick = pageEarlier;
    const lb = document.getElementById('ec-later');
    if (lb) lb.onclick = pageLater;
    wireWheelAutoload();
    wireBandScrollSync();

    // rail show/hide. A per-viewer layout preference, so it lives in localStorage rather than
    // the permalink. Folding the rail resizes the map cell, so Leaflet must re-measure
    // synchronously, or a deferred invalidateSize's moveend could land mid-fly.
    const frameEl = document.getElementById('frame');
    const afterSlide = (prop, fn) => {
      const moving =
        document.body.classList.contains('motion') &&
        frameEl &&
        getComputedStyle(frameEl)
          .transitionDuration.split(',')
          .some((d) => parseFloat(d) > 0);
      if (!moving) return fn();

      // A slide reversed midway never ends, so a timer backs the event up; whichever
      // comes first runs fn, once.
      let timer = 0;
      const done = (e) => {
        if (e && (e.target !== frameEl || e.propertyName !== prop)) return;
        frameEl.removeEventListener('transitionend', done);
        clearTimeout(timer);
        fn();
      };
      frameEl.addEventListener('transitionend', done);
      timer = setTimeout(done, 400);
    };

    const toggleRail = (show) => {
      toggle('library', 'libtab', show);
      try {
        localStorage.setItem(RAIL_KEY, railOpen() ? '1' : '0');
      } catch (_) {}
      afterSlide('grid-template-columns', () => {
        if (map) map.invalidateSize();
        syncDock();
      });
    };
    const lc = document.getElementById('lib-close');
    if (lc) lc.onclick = () => toggleRail(false);
    const lt = document.getElementById('libtab');
    if (lt) lt.onclick = () => toggleRail(true);
    try {
      if (localStorage.getItem(RAIL_KEY) === '0') toggleRail(false);
    } catch (_) {}

    // Motion is armed only after the stored layout is applied, so a reload never slides.
    setTimeout(() => document.body.classList.add('motion'), 0);

    // search — results are a list, so typing brings a folded rail back
    const q = document.getElementById('q');
    if (q) {
      // One redraw per pause in the typing, not one per letter.
      let typing = 0;
      q.oninput = (e) => {
        state.q = e.target.value;
        clearTimeout(typing);
        typing = setTimeout(() => {
          if (!railOpen()) toggleRail(true);
          renderList();
          drawTimeline();
          drawMarkers();
        }, 90);
      };
      q.addEventListener('focus', _openSearch);
      q.addEventListener('blur', _closeSearch);
    }

    // timeline show/hide. Toggling it resizes the inset map (via
    // body:has(#timeline.hidden) #map), so Leaflet must re-measure its container
    // afterwards or tiles grey out.
    const toggleTimeline = (show) => {
      toggle('timeline', 'tltab', show);
      requestAnimationFrame(() => {
        if (map) map.invalidateSize();
      });
    };
    const tc = document.getElementById('tl-close');
    if (tc) tc.onclick = () => toggleTimeline(false);
    const tt = document.getElementById('tltab');
    if (tt) tt.onclick = () => toggleTimeline(true);

    // A phone on its side opens on the map alone. Not remembered: the reader did not choose it.
    if (!onPhone() && window.matchMedia('(max-height: 480px)').matches) {
      toggleTimeline(false);
      toggle('library', 'libtab', false);
    }

    // language: I18n owns the dropdown (ui.js). The observe card holds locale-baked HTML and
    // branches CJK shichen vs Western hora, so it is built again.
    if (typeof I18n !== 'undefined' && I18n.subscribe) {
      I18n.subscribe(() => {
        state.lang = I18n.getLocale();
        renderAll();
        updateEvStrip();
        if (_obsMarker && _obsMarker.isPopupOpen()) showObservation(_obsMarker.getLatLng());

        // The place row has to be re-fitted for the new locale; only the rail gets that free
        // from renderList. Ask again for the whole document once laid out.
        requestAnimationFrame(() => fitPlaceLabels());
      });
    }

    // The map cell resizes with the window, and CSS alone never tells Leaflet, which must be
    // told to re-measure or the tiles grey out.
    window.addEventListener('resize', () => {
      drawTimeline();
      fitPlaceLabels();
      if (map) map.invalidateSize();
      syncDock();
    });
    document.addEventListener(
      'pointerdown',
      (e) => {
        _touchTap = e.pointerType === 'touch';
      },
      true
    );
    document.addEventListener('click', onNoteLink);
    document.addEventListener('click', onCopy, true); // ahead of the card's own handler
    document.getElementById('map-home').onclick = goHome;

    let listWide = 0;
    if ('ResizeObserver' in window) {
      new ResizeObserver(([{ contentRect }]) => {
        if (contentRect.width === listWide) return;
        listWide = contentRect.width;
        fitSeals();
      }).observe(document.getElementById('list'));
    }

    // Webfonts land after first paint and change every advance width. Listen for every
    // batch, not just the first, since faces split by weight and unicode-range: `ready`
    // covers the already-cached run, `loadingdone` covers each later one.
    if (document.fonts) {
      const refit = () => {
        fitPlaceLabels();
        fitSeals();
      };
      if (document.fonts.ready) document.fonts.ready.then(refit);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
    }
  }

  // The page has changed between its phone and its wide layout.
  function relayout() {
    _tlFonts = null; // the phone sets them in another face and size
    updateEvStrip();
    if (map) map.invalidateSize();
    drawTimeline();
    renderList();
    syncDock();
  }

  // ---- Boot ----

  async function init(mapInstance, ctl) {
    map = mapInstance;
    if (window.Sheet) Sheet.attach(map);
    eclipseCtl = ctl;
    if (typeof I18n !== 'undefined' && I18n.getLocale) state.lang = I18n.getLocale();

    // Asked for along with the tables, though it can be read only after them.
    _register(state.type).catch(() => {});

    // GAZ and SOURCES must be loaded before _map() runs. Never pass a cache override
    // here: no-store re-downloads the whole corpus on every reload.
    // prettier-ignore
    const [sitesJson, erasJson, civsJson, regionsJson, manifestJson, sourcesJson, visJson, calJson, termsJson, personsJson, bodiesJson, xingguanJson] = await Promise.all([
      fetch('data/concordance/gazetteer.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/eras.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/civilizations.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/regions.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/records/manifest.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/records/sources.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/records/visibility.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/calendars.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/terms.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/persons.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/bodies.json')
        .then((r) => r.json())
        .catch(() => null),
      fetch('data/concordance/xingguan.json')
        .then((r) => r.json())
        .catch(() => null),
    ]);
    setStarNames(xingguanJson, bodiesJson);

    // Populate SOURCES lookup keyed by source slug (used by _map to resolve source.key).
    if (sourcesJson && sourcesJson.sources) {
      Object.entries(sourcesJson.sources).forEach(([k, v]) => {
        SOURCES[k] = v;
      });
    }
    GAZ = (sitesJson && sitesJson.places) || {};

    // The tables a note's slots name things from; set before any card renders a note.
    if (typeof Notes !== 'undefined') {
      Notes.setData({
        calendars: (calJson && calJson.calendars) || {},
        terms: (termsJson && termsJson.terms) || {},
        sources: SOURCES,
        persons: (personsJson && personsJson.persons) || {},
        bodies: (bodiesJson && bodiesJson.bodies) || {},
        stars: (xingguanJson && xingguanJson.xingguan) || {},
        places: GAZ,
      });
    }

    // The era names and the subject spans a record's supplied tokens expand through.
    if (typeof Supplied !== 'undefined') Supplied.setData({ eras: erasJson, bodies: bodiesJson });

    // Must be populated before any _map() runs: a record mapped ahead of this reads its
    // visibility as null and ships unflagged, which is the silent half of the failure the
    // sidecar exists to end.
    VIS = (visJson && visJson.records) || {};

    // Reuse the already-fetched sites map for the reverse-geocode popup (no 2nd fetch);
    // regions.json holds the authored Voronoi anchors for the tier-2 yuezhi fallback.
    if (typeof PlaceName !== 'undefined') {
      PlaceName.load(GAZ, (regionsJson && regionsJson.anchors) || []);
    }

    // Inject 7-locale civ names from data/concordance/civilizations.json into Seal (single source
    // of truth) and keep the same table here for the civ-name search haystack. Both must
    // be set before any _map() runs — boot shard or deferred one.
    CIV_NAMES = (civsJson && civsJson.civs) || {};
    if (typeof Seal !== 'undefined') Seal.setNames(CIV_NAMES);
    ERA_LINES = (erasJson && erasJson.lines) || {};
    NIANHAO = ERA_LINES.zh || null;
    NENGO = (erasJson && erasJson.lines && erasJson.lines.ja) || null;
    MANIFEST = manifestJson;

    // The civ chip row and the LOD rarity weight both describe the whole corpus, not the
    // shards currently held, so both are read off the manifest and never shift as deferred
    // shards arrive.
    CIV_COUNT = {};
    ((MANIFEST && MANIFEST.files) || []).forEach((f) => {
      const c = (f.civilization || '').toLowerCase();
      if (f.count > 0) CIV_COUNT[c] = (CIV_COUNT[c] || 0) + f.count;
    });
    const seen = new Set(Object.keys(CIV_COUNT));
    PRESENT_CIVS = Object.keys(Seal.CIVS).filter((k) => seen.has(k));

    // include any civ present in data but missing from the table (fallback seal)
    seen.forEach((c) => {
      if (PRESENT_CIVS.indexOf(c) < 0) PRESENT_CIVS.push(c);
    });

    // Only the phenomenon on screen blocks first paint.
    await loadPhenomenon(state.type);

    markerLayer = L.layerGroup().addTo(map);

    // Central-band overlay: a low pane so the washes read as shadows, above tiles and below
    // record markers and the selected event's own richer curves.
    map.createPane('atlas-bands');
    map.getPane('atlas-bands').style.zIndex = 350;
    bandLayer = L.layerGroup().addTo(map);

    // Viewport coupling: re-run the LOD selection when the view changes.
    // Debounced so a pan/zoom gesture reconciles markers once, on settle.
    let _mvTimer;
    map.on('moveend zoomend', () => {
      clearTimeout(_mvTimer);
      _mvTimer = setTimeout(drawMarkers, 120);
    });

    // Mid-gesture top-up. VIEW_MARGIN pre-builds the seals just off each edge, so a short
    // drag reveals markers that already exist; watch for the visible bounds leaving the box
    // the last pass drew for, and reconcile then, rAF-gated so a settled map costs nothing.
    let _topUp = 0,
      _drawnBounds = null;
    map.on('move', () => {
      if (_topUp) return;
      _topUp = requestAnimationFrame(() => {
        _topUp = 0;
        const b = map.getBounds();
        if (_drawnBounds && _drawnBounds.contains(b)) return;
        const latPad = (b.getNorth() - b.getSouth()) * VIEW_MARGIN;
        const lngPad = (b.getEast() - b.getWest()) * VIEW_MARGIN;
        _drawnBounds = L.latLngBounds(
          [b.getSouth() - latPad, b.getWest() - lngPad],
          [b.getNorth() + latPad, b.getEast() + lngPad]
        );
        drawMarkers();
      });
    });

    // The hairline follows the map; through a zoom, which moves the seals by CSS, it is put away.
    map.on('move zoomend', tieFlat);
    map.on('zoomstart', () => tieCard(null));

    // Background click: fold an open spiderfy; when an event is selected, also
    // open the local observation popup at the clicked point.
    map.on('click', (ev) => {
      unspiderfy();
      if (state.selEv) showObservation(ev.latlng);
    });

    // Escape closes the topmost thing open: the fan, then the observation card, then the
    // selection. A field or a menu keeps the key for itself.
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return;
      if (ev.target.closest && ev.target.closest('input, select, textarea, .iconselect')) return;
      if (spider) unspiderfy();
      else if (observePoint()) clearObservation();
      else if (state.selEv) clearEventSel();
      else closeSite();
    });

    // css/app.css caps the height of the cards on the map by the map's own.
    const mapWrap = document.getElementById('mapwrap');
    const publishMapHeight = () => mapWrap.style.setProperty('--map-h', map.getSize().y + 'px');
    map.on('resize', publishMapHeight);
    publishMapHeight();

    // Grid layout drives the map's pixel size, and Leaflet caches that size, so re-measure
    // whenever #mapwrap's box changes: mount, window resize, or the lizhou folding.

    // The lizhou reads its width only when drawn, and folding the rail changes it
    // without a window resize.
    const tlBox = document.getElementById('timeline');
    if (tlBox && 'ResizeObserver' in window) {
      let tlPending = 0;
      new ResizeObserver(() => {
        if (tlPending) return;
        tlPending = requestAnimationFrame(() => {
          tlPending = 0;
          drawTimeline();
        });
      }).observe(tlBox);
    }
    if (mapWrap && 'ResizeObserver' in window) {
      let roPending = 0;
      new ResizeObserver(() => {
        if (roPending) return;
        roPending = requestAnimationFrame(() => {
          roPending = 0;
          if (map) map.invalidateSize();
        });
      }).observe(mapWrap);
    }

    // A ?date= deep-link selects an event via EclipseLoader before Atlas boots;
    // mirror it into state.selEv so the ambient overview stays hidden (single
    // "selected" flag — a normal boot lands in overview with selEv null).
    if (window.EclipseLoader && EclipseLoader.selected) {
      const sel = EclipseLoader.selected();
      if (sel) state.selEv = evKey(sel.date, sel._kind);
    }

    renderAll();
    wireChrome();
    wireTimelineGestures();

    // second layout pass after fonts/reflow settle; re-measure the inset map too
    window.addEventListener('load', () => {
      drawTimeline();
      if (map) map.invalidateSize();
    });

    // Boot race: EclipseLoader.init is not awaited in map-boot, so the first
    // selectEvent can beat the corpus — let the event panel re-render its
    // linked-records section now that RECS exist.
    if (window.Sidebar && Sidebar.refreshRecords) Sidebar.refreshRecords();

    // Everything else streams in behind the first paint, deliberately after render/wiring so
    // the reader can already read and click. Every phenomenon, nothing excluded: Permalink
    // restores state.type from the URL only afterwards, and filtering here would starve it.
    const rest = [...new Set(((MANIFEST && MANIFEST.files) || []).map((f) => f.phenomenon))];

    // A phenomenon named by the link is still awaited by the list when its register lands, or its
    // table stands there without seals.
    const bring = (ph) =>
      loadPhenomenon(ph).then((added) => {
        const awaited = document.querySelector('#list .ev-loading') || (added && state.mode === 'events');
        if (ph !== state.type || !awaited) return;
        renderList();
        drawTimeline();
        drawMarkers();
      });

    const sweep = () =>
      rest
        .reduce((chain, ph) => chain.then(() => bring(ph)), Promise.resolve())
        .then(() => {
          drawMarkers();

          // Re-render the list only when it has nothing in it. Records arriving behind a
          // reader who is already reading must not rebuild the list under them — that is
          // what wipes a drag-selection — but an empty list has nothing to disturb.
          if (document.querySelector('#list .list-empty')) renderList();
          if (window.Sidebar && Sidebar.refreshRecords) Sidebar.refreshRecords();
        });
    if (typeof BodyMarkers !== 'undefined') BodyMarkers.warm();
    if (window.requestIdleCallback) requestIdleCallback(sweep, { timeout: 3000 });
    else setTimeout(sweep, 0);
  }

  // Reverse binding for the event panel: all records observing this event.
  // Forward binding (record → event) lives in select() via EclipseLoader.
  function recordsForEvent(dateStr, kind) {
    const row = SKY_TABLES[kind] && eventByKey(dateStr, kind);
    if (row) return (_byName.get(kind + '|' + row.name) || []).filter((r) => rowOf(r) === row);
    return (_byEvent.get(evKey(dateStr, kind)) || []).slice();
  }

  // The same records grouped by civilization, the one with most records first; equals stand in
  // the order of the table in js/seal.js.
  function recordsByCiv(dateStr, kind) {
    const groups = new Map();
    for (const r of recordsForEvent(dateStr, kind)) {
      if (!groups.has(r.civ)) groups.set(r.civ, []);
      groups.get(r.civ).push(r);
    }
    const place = (civ) => PRESENT_CIVS.indexOf(civ);
    return [...groups]
      .sort(([a, own], [b, other]) => other.length - own.length || place(a) - place(b))
      .flatMap(([, recs]) => recs);
  }

  // What an event card lists: [{civ, label, recs}], a civilization's records of one place
  // together, the place with most first. The sites of one town are one place; towns that only
  // share a name are not.
  const ONE_TOWN = 0.25; // degrees
  function eventPlaces(dateStr, kind) {
    const near = (a, b) =>
      a.lat == null || b.lat == null
        ? a.lat === b.lat
        : Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) < ONE_TOWN;
    const byCiv = new Map();
    for (const r of recordsByCiv(dateStr, kind)) {
      if (!byCiv.has(r.civ)) byCiv.set(r.civ, []);
      const places = byCiv.get(r.civ);
      const label = placeLabel(r, state.lang);
      const held = places.find((p) => p.label === label && near(p.recs[0], r));
      if (held) held.recs.push(r);
      else places.push({ civ: r.civ, label, recs: [r] });
    }
    return [...byCiv.values()].flatMap((places) => places.sort((a, b) => b.recs.length - a.recs.length));
  }

  // Phenomena whose event_date is assigned from the computed eclipse catalogue, so date+kind
  // names one event many observers can share. Every other phenomenon takes its date from the
  // source text, where it carries no identity.
  const CATALOGUE_KINDS = new Set(['solar', 'lunar']);
  const NAMED_KINDS = new Set(['comet', 'guest']);

  // The group a record belongs to for cross-highlighting, most trustworthy first: k = a
  // hand-written event_key, d = a catalogue-derived date, n = an identified comet or new star, r =
  // the record is its own event. Never group a non-catalogue record by its date alone.
  function linkKey(rec) {
    if (rec.ekey) return 'k:' + rec.ekey;
    if (CATALOGUE_KINDS.has(rec.type)) return 'd:' + rec.date + '|' + rec.type;
    if (NAMED_KINDS.has(rec.type) && rec.ident && rec.ident.designation) {
      return 'n:' + SkyMarks.starOf(rec.ident.designation) + '|' + rec.type;
    }
    return 'r:' + rec.id;
  }

  // A periodic comet keeps its name from return to return. No return is seen for longer than
  // ONE_RETURN, and none follows another as closely (2P/Encke, 3.3 years).
  const ONE_RETURN = 2; // years
  function linked(a, b) {
    const key = linkKey(a);
    return key === linkKey(b) && (key[0] !== 'n' || Math.abs(a.year - b.year) <= ONE_RETURN);
  }

  // Records the corpus can honestly call the same phenomenon as `rec`.
  function siblingRecords(rec) {
    return (_byLink.get(linkKey(rec)) || [rec]).filter((r) => linked(r, rec));
  }

  // Whether a record belongs to the event in focus. A selection made from the all-events rail sets
  // only state.selEv, which names a row of its table.
  function inFocus(rec) {
    const sel = recById(state.sel);
    if (sel) return linked(rec, sel);
    const row = rowOf(rec);
    return row ? evKey(dayOf(row), rec.type) === state.selEv : linkKey(rec) === 'd:' + state.selEv;
  }

  // selectEvent/refresh (= renderAll) are exposed for Permalink restore. sciDate is exported
  // so the observation popup's contact table dates itself the same way the shu'er does (BCE
  // handling, digit spacing, Julian conversion, all in one place); calGloss travels with it.
  return {
    init,
    select,
    ensureRecord,
    selectEvent,
    setMode,
    refresh: renderAll,
    relayout,
    reseedList,
    state,
    eventPlaces,
    focusYear,
    DEFAULTS,
    subscribeFocus,
    yearLabel,
    stepEvent,
    step: stepSelection,
    spanLabel: () => state.range.map((y) => bareYear(y)).join(' – '),
    clearEventSel,
    refreshEventDetail,
    eventArrived,
    sciDate: (dateStr, lang) => _sciDate(dateStr, lang || state.lang),
    calGloss: (dateStr) => _calGlossFor(dateStr),
    observePoint,
    showObservation: (lat, lng, opts) => showObservation(L.latLng(lat, lng), opts),

    // The globe's side: js/globe.js.
    globeSites,
    drawMarkers,
    clearSpot,
    slips,
    isFollowing: () => !!_follow,
    dockedPlace,
    tieCard,
    globeBandLines: () => _bandLinesUp,
    globeBands: () => _bandsUp.map((b) => Object.assign({ style: bandStyle(b.color) }, b)),
    pickBand,
    selectedPlace,
    selectedDay,
    skyEvent,
    starName,
  };
})();
window.Atlas = Atlas;
