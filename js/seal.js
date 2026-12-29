/**
 * seal.js — civilization identity: house colour x seal emblem.
 *
 * Each corpus civilization wears a coloured rounded-square seal with a distinct
 * cultural motif in white line — or, where a civ's arms are themselves white-ground
 * (austrian, portuguese), the seal inverts, flagged by `invert` in the table. The MOTIF SHAPE
 * carries identity alongside colour, so civs stay distinguishable under colour
 * blindness and where markers overlap.
 *
 * Public API (window.Seal): svg, color, name, zh/hant/en, setNames, icon, CIVS.
 * Localized names are injected via setNames(); this file owns only colour, motif and order.
 */

const Seal = (() => {
  'use strict';

  // ---- Name store (injected from data/concordance/civilizations.json via setNames) ----
  // Rows are BCP-47-keyed name blocks. Falls back gracefully when not yet loaded.
  let _names = null;

  // House colours de-conflicted only for civs whose records fall in the same region
  // and era; an ocean and a millennium apart may share a hue on purpose, since the
  // motif SHAPE carries identity too. CIVS holds colour and order only.
  const CIVS = {
    // ---- East Asia ----

    chinese: { color: '#B23A48' },
    korean: { color: '#2456A8' }, // indigo
    japanese: { color: '#C8960E' }, // chrysanthemum gold
    ryukyuan: { color: '#7B4FA6' }, // purple, the cap of the ueekata rank
    vietnamese: { color: '#C25E82' }, // pink
    siamese: { color: '#CDB40C' }, // royal yellow
    makassarese: { color: '#1F5F7A' }, // strait blue
    tangut: { color: '#1AA4A4' }, // bright teal
    mongolian: { color: '#4A9FD8' }, // light blue of the eternal sky
    burmese: { color: '#2F7D5A' }, // jadeite
    pegu: { color: '#8E2F4F' }, // lac red
    laotian: { color: '#2C3766' }, // indigo-dyed cloth
    javanese: { color: '#4C7A2A' }, // rice-field green

    // ---- Near East ----

    babylonian: { color: '#6C3C86' },
    assyrian: { color: '#B07A3A' },
    hittite: { color: '#4E6E86' },
    arab: { color: '#196C38' }, // Islamic green
    armenian: { color: '#8D6E63' },
    georgian: { color: '#8C2138' }, // Saperavi wine red
    azerbaijani: { color: '#0086AD' }, // flag blue
    syriac: { color: '#1F6E6A' },
    ottoman: { color: '#B3202C' }, // flag red
    persian: { color: '#C03A2B' }, // madder red of the carpets
    jewish: { color: '#2A5CB8' }, // tekhelet blue

    // ---- Africa ----

    egyptian: { color: '#1A8294' }, // faience blue
    maghrebi: { color: '#B5523B' }, // ochre of the Marrakesh ramparts
    malian: { color: '#B8722C' }, // mud brick
    ethiopian: { color: '#D6A319' }, // imperial gold
    zulu: { color: '#3F3A36' }, // black oxhide
    kuba: { color: '#9C3B22' }, // camwood red
    sudanese: { color: '#5F8A2C' }, // green of the Nile banks
    bornu: { color: '#2F6B4F' }, // lake green
    hausa: { color: '#1D4E89' }, // indigo of Kano
    yoruba: { color: '#7D2E68' }, // aso-oke purple
    ghanaian: { color: '#C79A12' }, // Asante gold
    ngoni: { color: '#5B3A29' }, // cowhide
    xhosa: { color: '#C0452C' }, // red ochre
    tsonga: { color: '#2B7A78' }, // river green

    // ---- South Asia ----

    indian: { color: '#319001' },
    // ---- Classical Mediterranean ----

    greek: { color: '#1C6FA6' },
    roman: { color: '#8E3B2E' }, // brick red

    // ---- Europe ----

    byzantine: { color: '#7A2E56' }, // Byzantium
    italian: { color: '#5A7020' }, // olive-chartreuse
    spanish: { color: '#EDB120' }, // gold
    portuguese: { color: '#1F4E9E', invert: true }, // blue shields on a paper ground
    french: { color: '#3D5A96' }, // blue
    british: { color: '#9E3A44' }, // British red
    celtic: { color: '#169B62' }, // Irish green
    netherlandish: { color: '#E78523' }, // Orange-Nassau orange
    germanic: { color: '#59626E' }, // grey
    german: { color: '#54504B' }, // warm graphite
    austrian: { color: '#C8102E', invert: true }, // red device on a paper ground
    swiss: { color: '#D9494E' }, // red
    polish: { color: '#DE7B90' }, // pink
    hungarian: { color: '#8B5F63' }, // mauve
    czech: { color: '#6B5B95' }, // violet
    norse: { color: '#2E5A72' },
    baltic: { color: '#4F8A9A' }, // sea blue-grey
    rus: { color: '#2F7A57' }, // malachite green
    soviet: { color: '#B5121B' }, // flag red
    serbian: { color: '#4F2A66' }, // plum
    romanian: { color: '#C08A12' }, // flag yellow, deepened
    croatian: { color: '#2489B5' }, // Adriatic blue
    bulgarian: { color: '#3E7D3A' }, // rose-leaf green

    // ---- Mesoamerica ----

    mayan: { color: '#B03A5A' }, // rose-red
    aztec: { color: '#C0512A' },
    zapotec: { color: '#8C4B2F' }, // Mitla red

    // ---- Native North America ----

    lakota: { color: '#8A5A2B' }, // hide brown
    kiowa: { color: '#2E7D8F' }, // turquoise
    pima: { color: '#6A5A2E' }, // devil's-claw brown
    paiute: { color: '#B5803A' }, // willow
    yupik: { color: '#3F6C8F' }, // ice blue

    // ---- Modern Americas (scientific era) ----

    american: { color: '#2C3E8C' }, // blue
    canadian: { color: '#D52B1E' }, // Canadian red
    mexican: { color: '#006847' }, // flag green
    caribbean: { color: '#12857F' }, // sea green
    andean: { color: '#7A4390' }, // purple
    chilean: { color: '#D52B1E' }, // flag red
    platine: { color: '#4A92C8' }, // sky blue
    brazilian: { color: '#007A33' }, // flag green, deepened

    // ---- Pacific ----

    hawaiian: { color: '#45B0CF' }, // lagoon blue
    australian: { color: '#0F2167' }, // flag blue
    maori: { color: '#2C6E49' }, // pounamu green
    fijian: { color: '#4A5560' }, // sperm-whale grey
  };
  const DEFAULT = { color: '#7A7268' };

  // White-line motifs (viewBox 0 0 24 24), stroked var(--seal-ink) by seal().
  const MOTIF = {
    // ---- East Asia ----

    chinese: '<rect x="6.4" y="7.8" width="11.2" height="7" rx="2.6"/><path d="M12 3.8 V20.2"/>', // zhong, small-seal form
    korean:
      '<g transform="rotate(-30 12 12)"><circle cx="12" cy="12" r="6.7" stroke-width="1.4"/>' +
      '<path d="M5.3 12 A6.7 6.7 0 0 1 18.7 12 A3.35 3.35 0 0 1 12 12 A3.35 3.35 0 0 0 5.3 12 Z" fill="var(--seal-ink)" stroke="none"/></g>', // taegeuk
    japanese:
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<path transform="rotate(0 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(22.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(45 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(67.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(90 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(112.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(135 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(157.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(180 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(202.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(225 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(247.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(270 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(292.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(315 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/><path transform="rotate(337.5 12 12)" d="M12 12 L10.75 5.4 A1.27 1.27 0 0 1 13.25 5.4 Z"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="2.2" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="0.9"/>', // sixteen-petal chrysanthemum
    ryukyuan:
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<path transform="rotate(0 12 12)" d="M12 4.4 A7.6 7.6 0 0 0 4.52 10.68 A5.8 5.8 0 0 1 9.9 8.9 A2.7 2.7 0 1 0 12 4.4 Z"/>' +
      '<path transform="rotate(120 12 12)" d="M12 4.4 A7.6 7.6 0 0 0 4.52 10.68 A5.8 5.8 0 0 1 9.9 8.9 A2.7 2.7 0 1 0 12 4.4 Z"/>' +
      '<path transform="rotate(240 12 12)" d="M12 4.4 A7.6 7.6 0 0 0 4.52 10.68 A5.8 5.8 0 0 1 9.9 8.9 A2.7 2.7 0 1 0 12 4.4 Z"/>' +
      '</g>', // left-turning three commas, crest of the Shō kings
    vietnamese:
      '<g fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="0.9">' +
      '<path transform="rotate(-66 12 18)" d="M12 9 C14.9 11.88 14.6 15.3 12 18 C9.4 15.3 9.1 11.88 12 9 Z"/>' +
      '<path transform="rotate(66 12 18)" d="M12 9 C14.9 11.88 14.6 15.3 12 18 C9.4 15.3 9.1 11.88 12 9 Z"/>' +
      '<path transform="rotate(-34 12 18)" d="M12 6.6 C14.9 10.25 14.6 14.58 12 18 C9.4 14.58 9.1 10.25 12 6.6 Z"/>' +
      '<path transform="rotate(34 12 18)" d="M12 6.6 C14.9 10.25 14.6 14.58 12 18 C9.4 14.58 9.1 10.25 12 6.6 Z"/>' +
      '<path transform="rotate(0 12 18)" d="M12 5 C14.9 9.16 14.6 14.1 12 18 C9.4 14.1 9.1 9.16 12 5 Z"/>' +
      '</g>', // lotus
    siamese:
      '<path d="M12 2.8 L12.7 8.4 H11.3 Z M10.9 9.1 H13.1 V10.3 H10.9 Z M10.4 11 H13.6 C13.8 13.6 14.9 15.4 16.6 16.6 H7.4 C9.1 15.4 10.2 13.6 10.4 11 Z M6.4 17.4 H17.6 V18.7 H6.4 Z M5 19.5 H19 V20.9 H5 Z" fill="var(--seal-ink)" stroke="none"/>', // bell-shaped chedi
    makassarese:
      '<path d="M3.6 16 C6.4 17.4 17 17.6 20.6 14.8 C19.6 18.6 17 20.2 12.4 20.2 C7.6 20.2 4.8 18.8 3.6 16 Z M5.2 11.6 L16.4 3.4 L19.6 9.4 L8.2 15.4 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M10.4 4.6 L12.2 16.6" stroke-width="1.1"/><path d="M11.4 8 L12.2 13.2" stroke="var(--seal-ground)" stroke-width="0.8"/>', // prahu under a tilted rectangular sail
    tangut:
      '<path d="M12 3.6 C12.8 4.6 13.4 5.2 13.8 6.4 H10.2 C10.6 5.2 11.2 4.6 12 3.6 Z M9.6 7.3 H14.4 L15.2 9.3 H8.8 Z M8.3 10.2 H15.7 L16.5 12.3 H7.5 Z M7.1 13.2 H16.9 L17.6 15.4 H6.4 Z M6 16.3 H18 L18.7 18.4 H5.3 Z M4.2 19.2 H19.8 V20.5 H4.2 Z" fill="var(--seal-ink)" stroke="none"/>', // tiered mound of the Western Xia imperial tombs
    mongolian:
      '<path d="M12 2.2 C13.7 4.1 14.1 5.6 13.7 7.2 C14.7 6.9 15.4 6 15.6 4.7 C17.5 7.4 17 12 12 12 C7 12 6.5 7.4 8.4 4.7 C8.6 6 9.3 6.9 10.3 7.2 C9.9 5.6 10.3 4.1 12 2.2 Z M4.8 14.4 A7.5 7.5 0 0 0 19.2 14.4 A7.6 5 0 0 1 4.8 14.4 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="12" cy="15" r="2" fill="var(--seal-ink)" stroke="none"/>', // flame, sun and moon, the head of the Soyombo
    burmese:
      '<path d="M3.6 14.4 C6 13.4 14.4 13.4 17 14.6 C16.6 18.4 14 20 10.2 20 C6.4 20 4 18 3.6 14.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M16.4 15.4 C20.6 13 21 7.4 17.2 4" stroke-width="1.6"/><path d="M6.4 13.6 L17.6 4.8 M9 13.4 L18.8 7 M11.8 13.4 L19.4 9.6" stroke-width="0.8"/>', // arched harp
    pegu: '<path d="M7.4 3.6 C10 3.2 11.2 5 10.6 7.2 C10.1 9 10.4 10.2 12 10.8 C14.6 11.6 17.4 10.6 20.6 7.4 C20.8 13.4 17.2 17 12.6 17 C8 17 6 13.8 7 10.4 C7.5 8.7 7.9 7.6 7.4 6.7 L3.8 6.6 Z" fill="var(--seal-ink)" stroke="none"/><path d="M10.6 17.2 V20.4 M14 17 V20.4 M8.6 20.6 H16" stroke-width="1.2"/>', // hintha, the sacred goose
    laotian:
      '<path d="M9 6.4 C5.6 3.6 2.6 6 3 10 C3.3 13.4 6 15.8 9 14.4 Z M15 6.4 C18.4 3.6 21.4 6 21 10 C20.7 13.4 18 15.8 15 14.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M8.2 6.2 C9.4 4 14.6 4 15.8 6.2 C16.7 9.2 16 12 14.3 14 C13.8 16.4 14 18.4 13.5 21 H10.5 C10 18.4 10.2 16.4 9.7 14 C8 12 7.3 9.2 8.2 6.2 Z" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="1"/><path d="M8.6 15.6 C8.4 17.4 7.8 18.6 6.6 19.4 M15.4 15.6 C15.6 17.4 16.2 18.6 17.4 19.4" stroke-width="1.4"/><path d="M10 9.6 H10.1 M13.9 9.6 H14" stroke="var(--seal-ground)" stroke-width="1.5"/>', // elephant of Lan Xang, the realm of a million elephants
    javanese:
      '<path d="M12 2.4 C13.4 6.4 18.6 8.4 18.4 13.4 C18.3 15.8 17 17 15.6 17.6 H8.4 C7 17 5.7 15.8 5.6 13.4 C5.4 8.4 10.6 6.4 12 2.4 Z M7.4 18.6 H16.6 V20.8 H7.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M12 8 V17.4 M12 15 L8.6 12.2 M12 15 L15.4 12.2 M12 11.6 L9.8 9.8 M12 11.6 L14.2 9.8" stroke="var(--seal-ground)" stroke-width="1.1"/>', // gunungan, the mountain of the shadow play

    // ---- Near East ----

    babylonian:
      '<path d="M9.8 4.6 H14.2 V8 H16 V11.4 H18 V14.8 H20 V18.8 H4 V14.8 H6 V11.4 H8 V8 H9.8 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M11.2 5.9 H12.8 V8 H11.2 Z M12 9.2 L14.6 18.8 H9.4 Z" fill="var(--seal-ground)" stroke="none"/>' +
      '<path d="M11 13.4 H13 M10.5 15.4 H13.5 M10 17.4 H14" stroke-width="0.9" stroke-linecap="butt"/>' +
      '<path d="M4 14.8 H9.6 M14.4 14.8 H20 M6 11.4 H10.6 M13.4 11.4 H18" stroke="var(--seal-ground)" stroke-width="0.7" stroke-linecap="butt"/>', // ziggurat with its central stair
    assyrian:
      '<g stroke-width="1.5"><circle cx="12" cy="9.6" r="2.7"/>' +
      '<path d="M8 8.4 H3.6 M8 10.7 H4.8 M8.8 13 H6.4 M16 8.4 H20.4 M16 10.7 H19.2 M15.2 13 H17.6 M10.9 13.6 L9.4 18 M12 13.6 V18.4 M13.1 13.6 L14.6 18"/></g>', // winged sun disc
    hittite:
      '<g fill="var(--seal-ink)" stroke="none" transform="translate(4.800 5.226) scale(0.008399 -0.008399) translate(-2142.43 -2509.00)"><path d="M3100 2455 c0 -52 -1 -54 -32 -61 -44 -9 -205 -9 -247 1 -32 7 -34 6 -27 -16 22 -78 92 -566 82 -576 -5 -5 -356 37 -469 57 -62 11 -114 20 -117 20 -3 0 -5 -62 -5 -137 l0 -138 -74 3 c-64 3 -73 1 -67 -13 36 -96 64 -272 78 -492 8 -136 15 -193 24 -193 8 0 13 38 18 123 13 237 23 324 57 468 l20 86 94 17 c113 20 446 59 452 52 7 -7 21 -182 29 -370 l7 -169 -74 7 c-118 11 -376 45 -469 61 -47 8 -87 15 -90 15 -3 0 -5 -69 -5 -154 0 -85 3 -152 6 -150 15 9 251 46 404 64 267 30 834 69 1011 70 20 0 21 5 27 208 7 221 25 451 58 727 18 157 53 377 65 417 4 15 -2 16 -51 11 -47 -5 -55 -3 -55 11 0 13 -12 16 -77 16 -171 0 -421 35 -534 75 l-39 14 0 -54z m-2 -115 c-2 -22 -2 -40 1 -40 2 0 34 9 70 19 79 24 210 47 308 56 l72 7 10 -39 c29 -105 92 -576 79 -588 -8 -8 -615 29 -624 38 -6 5 42 388 62 500 17 90 29 117 22 47z m556 -727 c17 -224 26 -385 26 -461 l0 -84 -122 7 c-162 8 -414 24 -510 32 l-78 6 0 86 c0 84 26 461 32 467 3 2 162 15 338 27 25 2 104 4 176 5 l131 2 7 -87z"/></g>', // cuneiform sign
    arab: '<path d="M15.6 5 A7.6 7.6 0 1 0 18.6 15.6 A6.3 6.3 0 1 1 15.6 5 Z" fill="var(--seal-ink)" stroke="none"/>', // crescent
    armenian:
      '<g stroke-width="1.6">' +
      '<path transform="rotate(0 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(45 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(90 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(135 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(180 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(225 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(270 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/><path transform="rotate(315 12 12)" d="M12 12 A4.7 4.7 0 0 1 15 4.6"/>' +
      '</g>', // arevakhach, the eternity sign
    georgian:
      '<g fill="var(--seal-ink)" stroke="none"><path transform="rotate(0 12 12)" d="M11.2 11.4 Q11 7.6 8.6 4.2 Q12 5.5 15.4 4.2 Q13 7.6 12.8 11.4 Z"/><path transform="rotate(90 12 12)" d="M11.2 11.4 Q11 7.6 8.6 4.2 Q12 5.5 15.4 4.2 Q13 7.6 12.8 11.4 Z"/><path transform="rotate(180 12 12)" d="M11.2 11.4 Q11 7.6 8.6 4.2 Q12 5.5 15.4 4.2 Q13 7.6 12.8 11.4 Z"/><path transform="rotate(270 12 12)" d="M11.2 11.4 Q11 7.6 8.6 4.2 Q12 5.5 15.4 4.2 Q13 7.6 12.8 11.4 Z"/><rect x="11" y="11" width="2" height="2"/></g>', // Bolnisi cross
    azerbaijani:
      '<g fill="var(--seal-ink)" stroke="none"><rect x="6.2" y="6.2" width="11.6" height="11.6"/><rect transform="rotate(45 12 12)" x="6.2" y="6.2" width="11.6" height="11.6"/></g><path d="M12.3 6.6 C12.8 9 15.6 10.4 15.6 13.4 C15.6 15.8 14 17.2 12 17.2 C10 17.2 8.4 15.8 8.4 13.6 C8.4 12 9.4 11.2 9.8 9.9 C10.6 10.4 10.9 11.1 11 11.8 C12 10.6 12.5 8.8 12.3 6.6 Z" fill="var(--seal-ground)" stroke="none"/>', // eight-pointed star with a flame
    syriac:
      '<path d="M12 5.6 V18.4 M5.6 12 H18.4" stroke-width="1.8"/>' +
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<g transform="rotate(0 12 12)"><circle cx="12" cy="4.4" r="1.45"/><circle cx="9.9" cy="6.4" r="1.45"/><circle cx="14.1" cy="6.4" r="1.45"/></g><g transform="rotate(90 12 12)"><circle cx="12" cy="4.4" r="1.45"/><circle cx="9.9" cy="6.4" r="1.45"/><circle cx="14.1" cy="6.4" r="1.45"/></g><g transform="rotate(180 12 12)"><circle cx="12" cy="4.4" r="1.45"/><circle cx="9.9" cy="6.4" r="1.45"/><circle cx="14.1" cy="6.4" r="1.45"/></g><g transform="rotate(270 12 12)"><circle cx="12" cy="4.4" r="1.45"/><circle cx="9.9" cy="6.4" r="1.45"/><circle cx="14.1" cy="6.4" r="1.45"/></g>' +
      '</g>', // budded Syriac cross
    ottoman:
      '<path d="M13.4 5.2 A7 7 0 1 0 13.4 18.8 A5.7 5.7 0 1 1 13.4 5.2 Z" fill="var(--seal-ink)" stroke="none"/><path d="M13.20 12.00L15.34 11.30L15.34 9.05L16.67 10.87L18.81 10.18L17.48 12.00L18.81 13.82L16.67 13.13L15.34 14.95L15.34 12.70Z" fill="var(--seal-ink)" stroke="none"/>', // crescent and star
    persian:
      '<circle cx="12" cy="3.9" r="1.7" fill="var(--seal-ink)" stroke="none"/><path d="M10.2 8.6 C10.2 6.2 13.4 5.8 14.2 7.4 C15.2 7.4 16 8.2 15.8 9.6 C15.2 8.9 14.4 8.9 13.6 9.2 L13.4 10.4 C16 10.6 18.8 9.6 21 7.4 C21 12.4 18.4 15.4 14.2 15.8 L15.8 20.4 H8.2 L9.8 15.8 C5.6 15.4 3 12.4 3 7.4 C5.2 9.6 8 10.6 10.6 10.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M18.2 10.6 L17 13.6 M15.8 11.4 L15 14.4 M5.8 10.6 L7 13.6 M8.2 11.4 L9 14.4 M10.8 18 L10.6 20.4 M13.2 18 L13.4 20.4" stroke="var(--seal-ground)" stroke-width="0.8"/>', // Shahbaz under the sun, the standard of Cyrus
    jewish:
      '<path d="M12 3.2 L19.6 16.4 H4.4 Z M12 20.8 L4.4 7.6 H19.6 Z" stroke-width="1.7" stroke-linejoin="miter"/>', // Star of David

    // ---- Africa ----

    egyptian:
      '<path d="M3.8 8.8 C8 4.4 14.4 3.6 20.2 7.2 L20 8.9 C14.4 6 8.6 6.4 4.2 9.8 Z" fill="var(--seal-ink)" stroke="none"/><path d="M4 12.2 C8 8.2 13.4 8 20.2 11.6 C14.4 11.6 13.2 15 9.4 14.6 C7.2 14.4 5.4 13.4 4 12.2 Z" stroke-width="1.3"/><circle cx="10.6" cy="11.7" r="2.1" fill="var(--seal-ink)" stroke="none"/><path d="M8 14.6 L10.2 14.8 C10 16.8 9.4 18.6 8.2 20.2 C7.4 18.4 7.4 16.4 8 14.6 Z" fill="var(--seal-ink)" stroke="none"/><path d="M12 14.6 C13 17.6 15 19 17.2 18.6 C19.6 18.1 19.6 15 17.4 15 C16 15 15.6 16.6 16.8 16.9" stroke-width="1.3"/>', // eye of Horus
    maghrebi:
      '<path d="M7.98 13.04 A5.1 5.1 0 1 1 16.02 13.04" stroke-width="2.8" stroke-linecap="butt"/><path d="M8.55 10.48 L5.39 11.01 M8.69 8.77 L5.66 7.73 M9.63 7.33 L7.46 4.97 M11.14 6.51 L10.35 3.41 M12.86 6.51 L13.65 3.41 M14.37 7.33 L16.54 4.97 M15.31 8.77 L18.34 7.73 M15.45 10.48 L18.61 11.01" stroke="var(--seal-ground)" stroke-width="0.6" stroke-linecap="butt"/><path d="M5.7 13.4 H10 V14.7 H9.1 V18.9 H10 V20.3 H5.7 V18.9 H6.6 V14.7 H5.7 Z M14 13.4 H18.3 V14.7 H17.4 V18.9 H18.3 V20.3 H14 V18.9 H14.9 V14.7 H14 Z" fill="var(--seal-ink)" stroke="none"/>', // horseshoe arch
    malian:
      '<path d="M4.8 19.4 L8.3 7.6 Q9 5 12 4.4 Q15 5 15.7 7.6 L19.2 19.4 Z" fill="var(--seal-ink)" stroke="none"/><g stroke="var(--seal-ground)" stroke-width="1.15"><path d="M10.4 8.2 V8.9 M13.6 8.2 V8.9 M8.9 11.3 V12 M12 11.3 V12 M15.1 11.3 V12 M7.9 14.5 V15.2 M10.4 14.5 V15.2 M13.6 14.5 V15.2 M16.1 14.5 V15.2"/></g><path d="M10.7 19.5 V18.2 Q12 16.6 13.3 18.2 V19.5 Z" fill="var(--seal-ground)" stroke="none"/>', // Sankore minaret, studded with beams
    ethiopian:
      '<path d="M4.2 3.8 V20 M2.7 6 H5.7" stroke-width="1.2"/><g fill="var(--seal-ink)" stroke="none"><path d="M8.6 5.4 L8 2.6 L9.6 3.7 L10.8 2.3 L12 3.7 L13.6 2.6 L13 5.4 Z"/><path d="M11.00 5.50 L11.91 6.71 L13.28 6.06 L13.52 7.56 L15.03 7.62 L14.55 9.05 L15.86 9.81 L14.77 10.86 L15.58 12.14 L14.13 12.56 L14.25 14.07 L12.77 13.76 L12.17 15.16 L11.00 14.20 L9.83 15.16 L9.23 13.76 L7.75 14.07 L7.87 12.56 L6.42 12.14 L7.23 10.86 L6.14 9.81 L7.45 9.05 L6.97 7.62 L8.48 7.56 L8.72 6.06 L10.09 6.71 Z"/><path d="M12.6 9.4 C15 10.6 16.6 10 18 10.6 C19.6 11.4 19.8 13 19.2 14.4 L20.3 16.8 L19.8 20 H17.5 L17.9 17.4 L16.4 14.9 C15.2 14.7 14.2 15 13.4 15.6 L13 20 H10.6 L10.6 13.6 Z"/></g><path d="M8.9 7.9 H11.2 C12.6 8.6 12.7 11 11.6 12.4 C10.8 13.3 9.4 13.3 8.6 12.8 L8.9 11.9 L6.4 11.7 L6.3 10.2 Z" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="0.7"/><circle cx="9.5" cy="9.7" r="0.55" fill="var(--seal-ground)" stroke="none"/><path d="M10.8 15.2 L7.8 16.8 L4.8 15" stroke-width="1.7"/><path d="M18.9 11.6 C21.4 10.6 18.6 8.6 20 6.4" stroke-width="1.2"/><path d="M20.1 3.7 C21.6 5 21.5 6.6 19.9 7.4 C18.6 6.4 18.7 4.9 20.1 3.7 Z" fill="var(--seal-ink)" stroke="none"/>', // crowned Lion of Judah bearing the cross staff

    zulu:
      '<path d="M12 4.6 C16.2 6.4 17 9.4 17 12 C17 14.6 16.2 17.6 12 19.4 C7.8 17.6 7 14.6 7 12 C7 9.4 7.8 6.4 12 4.6 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M12 2.9 V21.1" stroke-width="1.3"/><path d="M12 5.4 V18.6" stroke="var(--seal-ground)" stroke-width="0.8"/>' +
      '<path d="M9 8.4 H10.7 M13.3 8.4 H15 M8.4 11 H10.7 M13.3 11 H15.6 M8.4 13.6 H10.7 M13.3 13.6 H15.6 M9 16.2 H10.7 M13.3 16.2 H15" stroke="var(--seal-ground)" stroke-width="1" stroke-linecap="butt"/>', // isihlangu, the oxhide war shield
    kuba:
      '<path d="M12 3.8 L20.2 12 L12 20.2 L3.8 12 Z M12 7.6 L16.4 12 L12 16.4 L7.6 12 Z" stroke-width="1.5" stroke-linejoin="miter"/>' +
      '<path d="M4.6 7.4 L7.4 4.6 M16.6 4.6 L19.4 7.4 M19.4 16.6 L16.6 19.4 M7.4 19.4 L4.6 16.6" stroke-width="1.5"/>' +
      '<path d="M12 10.4 L13.6 12 L12 13.6 L10.4 12 Z" fill="var(--seal-ink)" stroke="none"/>', // nested lozenges of raffia cut-pile cloth
    sudanese:
      '<path d="M8.6 5 L14 19.6 H3.2 Z M16.4 9.4 L20.8 19.6 H15 L13.4 15.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M7.4 19.6 V16.4 H9.8 V19.6" stroke="var(--seal-ground)" fill="var(--seal-ground)" stroke-width="0.6"/>', // steep pyramids of Meroe
    bornu:
      '<path d="M5.6 20.4 L18.6 5 M18.4 20.4 L5.4 5" stroke-width="1.4"/><path d="M20.8 2.4 L20 6.8 L16.8 4.2 Z M3.2 2.4 L4 6.8 L7.2 4.2 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="12" cy="13" r="6" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="1"/><circle cx="12" cy="13" r="3.2" stroke="var(--seal-ground)" stroke-width="1"/><circle cx="12" cy="13" r="1.1" fill="var(--seal-ground)" stroke="none"/>', // round shield over crossed lances
    hausa:
      '<rect x="6.6" y="6.6" width="10.8" height="10.8" rx="1"/><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="1" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="1.8" fill="var(--seal-ink)" stroke="none"/>', // northern knot, two interlaced squares
    yoruba:
      '<path d="M11.2 6.4 L4.8 3.6 C2.9 7 2.9 10.6 4.8 14 L11.2 11.2 Z M12.8 6.4 L19.2 3.6 C21.1 7 21.1 10.6 19.2 14 L12.8 11.2 Z" fill="var(--seal-ink)" stroke="none"/><path d="M12 3.6 V20" stroke-width="1.9"/><path d="M9.8 20.4 H14.2" stroke-width="1.6"/>', // oshe, the double axe of Shango
    ghanaian:
      '<path d="M3 5 C6 8.6 18 8.6 21 5 V8.6 C18.4 11.4 5.6 11.4 3 8.6 Z M4.6 17.8 H19.4 V20.2 H4.6 Z M10.2 10.8 H13.8 V17.8 H10.2 Z" fill="var(--seal-ink)" stroke="none"/><path d="M6.2 10.6 C8.4 12.6 8.4 15.4 6.4 17.6 M17.8 10.6 C15.6 12.6 15.6 15.4 17.6 17.6" stroke-width="1.6"/>', // Golden Stool
    ngoni:
      '<path d="M4.4 3.6 L9 6 L7.6 9.4 L4.9 8 Z" fill="var(--seal-ink)" stroke="none"/><path d="M7.6 7.8 L18.8 20 M16.8 6.8 L5.2 20"/><circle cx="17.6" cy="5.8" r="2.4" fill="var(--seal-ink)" stroke="none"/>', // crossed stabbing spear and club
    xhosa:
      '<path d="M7.2 4.4 A6 6 0 1 0 16.8 4.4" stroke-width="1.4"/><path d="M4.6 5.6 A8.6 8.6 0 1 0 19.4 5.6" stroke-width="2.4" stroke-dasharray="0.1 3.1"/><path d="M12 19.2 V21.2" stroke-width="2"/>', // beaded collar
    tsonga:
      '<path d="M5 5.4 C5 3.4 19 3.4 19 5.4 C19 11 15.6 12.6 15 15 L16.4 20.4 H7.6 L9 15 C8.4 12.6 5 11 5 5.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M5.4 7.6 C8 9 16 9 18.6 7.6" stroke="var(--seal-ground)" stroke-width="1"/><path d="M8.6 10.6 H8.7 M12 11.2 H12.1 M15.3 10.6 H15.4" stroke="var(--seal-ground)" stroke-width="1.6"/>', // pegged drum

    // ---- South Asia ----

    indian:
      '<circle cx="12" cy="12" r="7.4" stroke-width="1.6"/>' +
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<path transform="rotate(0 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(30 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(60 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(90 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(120 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(150 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(180 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(210 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(240 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(270 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(300 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/><path transform="rotate(330 12 12)" d="M11.7 11 L11.45 5.2 H12.55 L12.3 11 Z"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="1.9" fill="var(--seal-ink)" stroke="none"/>', // dharma wheel

    // ---- Classical Mediterranean ----

    greek:
      '<path d="M5.4 18.6 V8.2 Q5.4 5.4 8.2 5.4 H15.8 Q18.6 5.4 18.6 8.2 V15.6 Q18.6 18.4 15.8 18.4 H12 Q9.6 18.4 9.6 16 V11.6 Q9.6 9.6 11.6 9.6 H12.4 Q14.4 9.6 14.4 11.6 V14.2"/>', // rounded meander
    roman:
      '<g fill="var(--seal-ink)" stroke="none"><path d="M7.86 5.82C7.92 5.89 7.94 6.09 7.94 6.5C7.94 7.04 7.93 7.11 7.76 7.39C7.67 7.56 7.51 7.8 7.41 7.91C7.06 8.34 7.25 8.28 7.72 7.81C8.41 7.1 9.36 6.41 9.54 6.47C9.61 6.5 9.6 6.56 9.44 6.74C9.16 7.06 8.27 8.26 8.08 8.57C7.98 8.71 7.94 8.83 7.97 8.83C8.06 8.83 8.27 8.61 8.41 8.36C8.6 8.01 9.03 7.57 9.3 7.43C9.6 7.28 10.07 7.17 10.2 7.22C10.27 7.25 10.29 7.31 10.25 7.48C10.16 8.07 9.96 8.44 9.55 8.79C9.22 9.07 9 9.14 8.28 9.18L7.7 9.21L7.56 9.49C7.49 9.65 7.39 9.9 7.33 10.05C7.28 10.2 7.21 10.37 7.18 10.42C7.11 10.56 6.92 11.46 6.97 11.5C7.01 11.55 7.42 11.09 7.42 10.99C7.42 10.81 7.81 10.14 8.1 9.83C8.27 9.66 8.52 9.47 8.66 9.41C8.8 9.35 8.97 9.28 9.02 9.25C9.08 9.22 9.2 9.19 9.29 9.19L9.46 9.19L9.42 9.69C9.38 10.69 8.89 11.36 7.97 11.72C7.61 11.87 7.51 11.89 7.16 11.92L6.87 11.95L6.9 12.57C6.93 13.23 7.05 13.83 7.24 14.24C7.31 14.39 7.36 14.53 7.36 14.58C7.36 14.62 7.4 14.6 7.45 14.52C7.52 14.43 7.54 14.22 7.53 13.67C7.53 12.75 7.62 12.41 8.03 12C8.19 11.83 8.34 11.7 8.38 11.7C8.42 11.7 8.53 11.86 8.62 12.04C8.82 12.47 8.89 13.24 8.77 13.62C8.63 14.04 8.14 14.66 7.74 14.93L7.6 15.02L7.91 15.46C8.08 15.71 8.48 16.16 8.81 16.49C9.37 17.04 9.41 17.07 9.46 16.93C9.52 16.74 9.46 16.45 9.3 16.2C8.91 15.63 8.76 15.02 8.88 14.47C8.97 14.08 9.13 13.77 9.24 13.77C9.31 13.77 9.85 14.28 10.02 14.51C10.14 14.66 10.29 15.1 10.32 15.4C10.38 15.82 10.25 16.42 10.01 16.91L9.8 17.34L9.96 17.47C10.05 17.54 10.32 17.72 10.57 17.87C10.82 18.01 11.01 18.16 11 18.2C10.96 18.33 10.28 18.18 9.6 17.9C9.38 17.8 9.36 17.8 9.2 17.92C9.11 17.98 8.95 18.06 8.85 18.08C8.75 18.1 8.65 18.14 8.61 18.16C8.43 18.28 7.09 18.29 6.84 18.17C6.33 17.94 6.23 17.88 5.99 17.67C5.61 17.33 5.03 16.38 5.14 16.28C5.24 16.18 5.92 16.11 6.26 16.16C6.77 16.24 7.3 16.54 7.86 17.05C8.3 17.46 8.37 17.51 8.63 17.54L8.92 17.57L8.66 17.41C8.03 17.04 6.9 15.99 6.74 15.63C6.69 15.52 6.6 15.48 6.34 15.45C5.96 15.4 5.33 15.18 4.95 14.96C4.15 14.49 3.7 13.65 3.7 12.61C3.7 12.04 3.74 12 4.16 12.14C4.97 12.42 5.6 13.16 5.84 14.11C5.92 14.41 6.18 14.91 6.24 14.85C6.25 14.84 6.21 14.71 6.15 14.56C5.82 13.78 5.63 12.72 5.7 12.07C5.73 11.82 5.71 11.79 5.4 11.48C5.08 11.15 4.68 10.49 4.68 10.28C4.68 10.23 4.65 10.16 4.62 10.14C4.54 10.09 4.54 9.27 4.62 9.22C4.65 9.21 4.68 9.13 4.68 9.05C4.68 8.91 5.1 8.16 5.26 8.03C5.35 7.96 5.39 7.97 5.59 8.2C5.99 8.65 6.1 9.32 5.92 10.14C5.74 10.96 5.72 11.06 5.78 11.11C5.81 11.15 5.84 11.13 5.85 11.08C6.04 10.36 6.43 9.48 6.77 8.99C6.87 8.85 6.88 8.8 6.81 8.66C6.63 8.25 6.55 7.91 6.54 7.51C6.54 6.84 6.83 6.34 7.48 5.87C7.75 5.69 7.75 5.69 7.86 5.82ZM16.14 5.82C16.25 5.69 16.25 5.69 16.52 5.87C17.17 6.34 17.46 6.84 17.46 7.51C17.45 7.91 17.37 8.25 17.19 8.66C17.12 8.8 17.13 8.85 17.23 8.99C17.57 9.48 17.96 10.36 18.15 11.08C18.16 11.13 18.19 11.15 18.22 11.11C18.28 11.06 18.26 10.96 18.08 10.14C17.9 9.32 18.01 8.65 18.41 8.2C18.61 7.97 18.65 7.96 18.74 8.03C18.9 8.16 19.32 8.91 19.32 9.05C19.32 9.13 19.35 9.21 19.38 9.22C19.46 9.27 19.46 10.09 19.38 10.14C19.35 10.16 19.32 10.23 19.32 10.28C19.32 10.49 18.92 11.15 18.6 11.48C18.29 11.79 18.27 11.82 18.3 12.07C18.37 12.72 18.18 13.78 17.85 14.56C17.79 14.71 17.75 14.84 17.76 14.85C17.82 14.91 18.08 14.41 18.16 14.11C18.4 13.16 19.03 12.42 19.84 12.14C20.26 12 20.3 12.04 20.3 12.61C20.3 13.65 19.85 14.49 19.05 14.96C18.67 15.18 18.04 15.4 17.66 15.45C17.4 15.48 17.31 15.52 17.26 15.63C17.1 15.99 15.97 17.04 15.34 17.41L15.08 17.57L15.37 17.54C15.63 17.51 15.7 17.46 16.14 17.05C16.7 16.54 17.23 16.24 17.74 16.16C18.08 16.11 18.76 16.18 18.86 16.28C18.97 16.38 18.39 17.33 18.01 17.67C17.77 17.88 17.67 17.94 17.16 18.17C16.91 18.29 15.57 18.28 15.39 18.16C15.35 18.14 15.25 18.1 15.15 18.08C15.05 18.06 14.89 17.98 14.8 17.92C14.64 17.8 14.62 17.8 14.4 17.9C13.72 18.18 13.04 18.33 13 18.2C12.99 18.16 13.18 18.01 13.43 17.87C13.68 17.72 13.95 17.54 14.04 17.47L14.2 17.34L13.99 16.91C13.75 16.42 13.62 15.82 13.68 15.4C13.71 15.1 13.86 14.66 13.98 14.51C14.15 14.28 14.69 13.77 14.76 13.77C14.87 13.77 15.03 14.08 15.12 14.47C15.24 15.02 15.09 15.63 14.7 16.2C14.54 16.45 14.48 16.74 14.54 16.93C14.59 17.07 14.63 17.04 15.19 16.49C15.52 16.16 15.92 15.71 16.09 15.46L16.4 15.02L16.26 14.93C15.86 14.66 15.37 14.04 15.23 13.62C15.11 13.24 15.18 12.47 15.38 12.04C15.47 11.86 15.58 11.7 15.62 11.7C15.66 11.7 15.81 11.83 15.97 12C16.38 12.41 16.47 12.75 16.47 13.67C16.46 14.22 16.48 14.43 16.55 14.52C16.6 14.6 16.64 14.62 16.64 14.58C16.64 14.53 16.69 14.39 16.76 14.24C16.95 13.83 17.07 13.23 17.1 12.57L17.13 11.95L16.84 11.92C16.49 11.89 16.39 11.87 16.03 11.72C15.11 11.36 14.62 10.69 14.58 9.69L14.54 9.19L14.71 9.19C14.8 9.19 14.92 9.22 14.98 9.25C15.03 9.28 15.2 9.35 15.34 9.41C15.48 9.47 15.73 9.66 15.9 9.83C16.19 10.14 16.58 10.81 16.58 10.99C16.58 11.09 16.99 11.55 17.03 11.5C17.08 11.46 16.89 10.56 16.82 10.42C16.79 10.37 16.72 10.2 16.67 10.05C16.61 9.9 16.51 9.65 16.44 9.49L16.3 9.21L15.72 9.18C15 9.14 14.78 9.07 14.45 8.79C14.04 8.44 13.84 8.07 13.75 7.48C13.71 7.31 13.73 7.25 13.8 7.22C13.93 7.17 14.4 7.28 14.7 7.43C14.97 7.57 15.4 8.01 15.59 8.36C15.73 8.61 15.94 8.83 16.03 8.83C16.06 8.83 16.02 8.71 15.92 8.57C15.73 8.26 14.84 7.06 14.56 6.74C14.4 6.56 14.39 6.5 14.46 6.47C14.64 6.41 15.59 7.1 16.28 7.81C16.75 8.28 16.94 8.34 16.59 7.91C16.49 7.8 16.33 7.56 16.24 7.39C16.07 7.11 16.06 7.04 16.06 6.5C16.06 6.09 16.08 5.89 16.14 5.82Z"/></g>', // laurel wreath

    // ---- Europe ----

    byzantine:
      '<path d="M12 4.7 V19.5 M12 4.7 Q16.2 4.7 16.2 7.2 Q16.2 9.7 12 9.7 M6 11.2 L18 17.5 M18 11.2 L6 17.5"/>', // Chi-Rho
    italian:
      '<g fill="var(--seal-ink)" stroke="none" transform="translate(4.600 4.620) scale(0.008132 -0.008132) translate(-490.00 -2330.00)"><path d="M2310 2320 c0 -5 -4 -10 -8 -10 -16 0 -111 -101 -138 -147 l-29 -48 -5 -645 c-5 -643 -5 -645 -27 -680 -12 -20 -41 -47 -65 -60 -41 -23 -55 -25 -243 -30 -195 -5 -201 -6 -246 -32 -44 -26 -94 -75 -131 -128 l-18 -25 -17 25 c-38 53 -88 102 -132 128 -45 26 -51 27 -246 32 -188 5 -202 7 -243 30 -24 13 -53 40 -65 60 -22 35 -22 37 -27 680 l-5 645 -29 48 c-27 46 -122 147 -138 147 -4 0 -8 5 -8 10 0 7 310 10 910 10 600 0 910 -3 910 -10z"/><path fill="var(--seal-ground)" d="M860 1870 l0 -250 215 0 215 0 0 250 0 250 -215 0 -215 0 0 -250z"/><path fill="var(--seal-ground)" d="M1510 1870 l0 -250 215 0 215 0 0 250 0 250 -215 0 -215 0 0 -250z"/><path fill="var(--seal-ground)" d="M860 1175 c0 -231 1 -245 19 -255 12 -6 92 -10 190 -10 93 0 181 -4 195 -10 l26 -10 0 265 0 265 -215 0 -215 0 0 -245z"/><path fill="var(--seal-ground)" d="M1510 1155 l0 -265 26 10 c14 6 102 10 195 10 98 0 178 4 190 10 18 10 19 24 19 255 l0 245 -215 0 -215 0 0 -265z"/></g>', // quartered shield
    spanish:
      '<path d="M5 19 V9.4 H6.4 V10.8 H7.6 V9.4 H9 V11.2 H9.4 V5 H10.8 V6.5 H11.4 V5 H12.6 V6.5 H13.2 V5 H14.6 V11.2 H15 V9.4 H16.4 V10.8 H17.6 V9.4 H19 V19 H13.7 V16 A1.7 1.7 0 0 0 10.3 16 V19 Z" fill="var(--seal-ink)" stroke="none"/>', // three-towered castle
    portuguese:
      '<g transform="translate(12 11.7)"><path d="M-2.3 -2.5 H2.3 V0.3 C2.3 1.8 1.2 2.5 0 2.9 C-1.2 2.5 -2.3 1.8 -2.3 0.3 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="0" cy="0" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/></g><g transform="translate(12 5.6)"><path d="M-2.3 -2.5 H2.3 V0.3 C2.3 1.8 1.2 2.5 0 2.9 C-1.2 2.5 -2.3 1.8 -2.3 0.3 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="0" cy="0" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/></g><g transform="translate(12 17.8)"><path d="M-2.3 -2.5 H2.3 V0.3 C2.3 1.8 1.2 2.5 0 2.9 C-1.2 2.5 -2.3 1.8 -2.3 0.3 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="0" cy="0" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/></g><g transform="translate(6.1 11.7)"><path d="M-2.3 -2.5 H2.3 V0.3 C2.3 1.8 1.2 2.5 0 2.9 C-1.2 2.5 -2.3 1.8 -2.3 0.3 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="0" cy="0" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/></g><g transform="translate(17.9 11.7)"><path d="M-2.3 -2.5 H2.3 V0.3 C2.3 1.8 1.2 2.5 0 2.9 C-1.2 2.5 -2.3 1.8 -2.3 0.3 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="0" cy="0" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="1.1" cy="-1.3" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="-0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/><circle cx="0.95" cy="1.1" r="0.43" fill="var(--seal-ground)" stroke="none"/></g>', // the five quinas
    french:
      '<g fill="var(--seal-ink)" stroke="none" fill-rule="evenodd"><path d="M12 13.44C11.87 13.45 11.73 13.46 11.6 13.48C11.53 13.49 11.48 13.47 11.45 13.41C10.88 11.84 9.91 10.44 8.98 9.06C8.78 8.71 8.96 8.49 8.85 8.16C9.32 6.27 10.47 5 11.62 3.52C11.8 3.31 11.9 3.23 12 3.23C12.1 3.23 12.2 3.31 12.38 3.52C13.53 5 14.68 6.27 15.15 8.16C15.04 8.49 15.22 8.71 15.02 9.06C14.09 10.44 13.12 11.84 12.55 13.41C12.52 13.47 12.47 13.49 12.4 13.48C12.27 13.46 12.13 13.45 12 13.44ZM4.35 12.22C4.48 11.19 5.03 10.46 5.97 10.04C8.49 9.06 10.14 11.14 10.8 13.31C10.88 13.49 10.84 13.63 10.68 13.74C10.46 13.82 10.24 13.92 10.03 14.04C9.98 14.02 9.94 14 9.91 13.96C9.51 12.71 8.01 11.86 6.76 12.43C6.18 12.79 6.01 13.49 6.62 13.92C6.63 14.06 6.56 14.13 6.41 14.13C5.16 14.33 4.49 13.33 4.35 12.22ZM19.65 12.22C19.51 13.33 18.84 14.33 17.59 14.13C17.44 14.13 17.37 14.06 17.38 13.92C17.99 13.49 17.82 12.79 17.24 12.43C15.99 11.86 14.49 12.71 14.09 13.96C14.06 14 14.02 14.02 13.97 14.04C13.76 13.92 13.54 13.82 13.32 13.74C13.16 13.63 13.12 13.49 13.2 13.31C13.86 11.14 15.51 9.06 18.03 10.04C18.97 10.46 19.52 11.19 19.65 12.22ZM12 16.19C11.24 16.16 10.48 15.86 9.72 15.27C9.63 15.2 9.57 15.1 9.53 14.99C10.36 14.32 11.17 13.95 12 13.92C12.83 13.95 13.64 14.32 14.47 14.99C14.43 15.1 14.37 15.2 14.28 15.27C13.52 15.86 12.76 16.16 12 16.19ZM6.73 16.28C6.77 15.46 7.36 14.93 8.17 14.92C8.56 14.93 8.24 15.3 8.21 15.48C7.97 16.33 8.59 16.56 9.31 16.39C9.52 16.29 9.72 16.16 9.9 16.01C10.06 16.11 10.62 16.31 10.64 16.49C10.05 18.49 6.75 18.25 6.73 16.28ZM17.27 16.28C17.25 18.25 13.95 18.49 13.36 16.49C13.38 16.31 13.94 16.11 14.1 16.01C14.28 16.16 14.48 16.29 14.69 16.39C15.41 16.56 16.03 16.33 15.79 15.48C15.76 15.3 15.44 14.93 15.83 14.92C16.64 14.93 17.23 15.46 17.27 16.28ZM12 20.45C11.95 20.45 11.91 20.43 11.88 20.38C11.62 19.94 10.44 18.97 10.37 18.58C10.71 17.98 10.99 17.36 11.21 16.71C11.32 16.49 11.59 16.69 11.77 16.68C11.85 16.68 11.92 16.68 12 16.68C12.08 16.68 12.15 16.68 12.23 16.68C12.41 16.69 12.68 16.49 12.79 16.71C13.01 17.36 13.29 17.98 13.63 18.58C13.56 18.97 12.38 19.94 12.12 20.38C12.09 20.43 12.05 20.45 12 20.45Z"/></g>', // fleur-de-lis
    british:
      '<g transform="translate(12 12) scale(0.88) translate(-12 -12)">' +
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<path transform="rotate(0 12 12)" d="M12 12 L8.1 6.63 C8.3 4.6 10.8 4 12 5.5 C13.2 4 15.7 4.6 15.9 6.63 Z"/><path transform="rotate(72 12 12)" d="M12 12 L8.1 6.63 C8.3 4.6 10.8 4 12 5.5 C13.2 4 15.7 4.6 15.9 6.63 Z"/><path transform="rotate(144 12 12)" d="M12 12 L8.1 6.63 C8.3 4.6 10.8 4 12 5.5 C13.2 4 15.7 4.6 15.9 6.63 Z"/><path transform="rotate(216 12 12)" d="M12 12 L8.1 6.63 C8.3 4.6 10.8 4 12 5.5 C13.2 4 15.7 4.6 15.9 6.63 Z"/><path transform="rotate(288 12 12)" d="M12 12 L8.1 6.63 C8.3 4.6 10.8 4 12 5.5 C13.2 4 15.7 4.6 15.9 6.63 Z"/>' +
      '</g>' +
      '<g stroke="var(--seal-ground)" stroke-width="0.85" stroke-linecap="butt">' +
      '<path transform="rotate(36 12 12)" d="M12 9 V4"/><path transform="rotate(108 12 12)" d="M12 9 V4"/><path transform="rotate(180 12 12)" d="M12 9 V4"/><path transform="rotate(252 12 12)" d="M12 9 V4"/><path transform="rotate(324 12 12)" d="M12 9 V4"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="3.75" fill="var(--seal-ground)" stroke="none"/>' +
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<circle transform="rotate(36 12 12)" cx="12" cy="10.2" r="1.35"/><circle transform="rotate(108 12 12)" cx="12" cy="10.2" r="1.35"/><circle transform="rotate(180 12 12)" cx="12" cy="10.2" r="1.35"/><circle transform="rotate(252 12 12)" cx="12" cy="10.2" r="1.35"/><circle transform="rotate(324 12 12)" cx="12" cy="10.2" r="1.35"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="0.95" fill="var(--seal-ground)" stroke="none"/></g>', // Tudor rose
    celtic:
      '<g stroke-width="1.6">' +
      '<path transform="rotate(0 12 12)" d="M12 12 A3.9 3.9 0 0 0 12 4.2 A2.6 2.6 0 0 0 12 9.4"/>' +
      '<path transform="rotate(120 12 12)" d="M12 12 A3.9 3.9 0 0 0 12 4.2 A2.6 2.6 0 0 0 12 9.4"/>' +
      '<path transform="rotate(240 12 12)" d="M12 12 A3.9 3.9 0 0 0 12 4.2 A2.6 2.6 0 0 0 12 9.4"/>' +
      '</g>', // triskele
    netherlandish:
      '<g fill="var(--seal-ink)" stroke="none"><path d="M9.3 19.8 L10.65 11.8 H13.35 L14.7 19.8 Z"/><path d="M12.60 8.62 L15.86 4.52 L17.48 6.14 L13.38 9.40 Z"/><path d="M13.38 10.60 L17.48 13.86 L15.86 15.48 L12.60 11.38 Z"/><path d="M11.40 11.38 L8.14 15.48 L6.52 13.86 L10.62 10.60 Z"/><path d="M10.62 9.40 L6.52 6.14 L8.14 4.52 L11.40 8.62 Z"/><circle cx="12" cy="10" r="1.15"/></g>', // windmill
    germanic: '<circle cx="12" cy="13.8" r="4.8"/><path d="M7.4 12.4 H16.6 M12 9 V4.6 M10.3 6.2 H13.7"/>', // Reichsapfel orb + cross
    german:
      '<g fill="var(--seal-ink)" stroke="none"><path d="M9.0 4.4 H15.0 Q13.6 9.0 13.6 10.4 Q15.0 10.4 19.6 9.0 V15.0 Q15.0 13.6 13.6 13.6 Q13.6 15.0 15.0 19.6 H9.0 Q10.4 15.0 10.4 13.6 Q9.0 13.6 4.4 15.0 V9.0 Q9.0 10.4 10.4 10.4 Q10.4 9.0 9.0 4.4 Z"/></g>', // cross pattee (Eisernes Kreuz)
    austrian:
      '<path d="M6.5 5.5 H17.5 V13 C17.5 16.8 14.8 18.9 12 19.8 C9.2 18.9 6.5 16.8 6.5 13 Z" fill="var(--seal-ink)" stroke="none"/><path d="M5 9.7 H19 V13.3 H5 Z" fill="var(--seal-ground)" stroke="none"/>', // Bindenschild
    swiss:
      '<path d="M10.2 6 H13.8 V10.2 H18 V13.8 H13.8 V18 H10.2 V13.8 H6 V10.2 H10.2 Z" fill="var(--seal-ink)" stroke="none"/>', // couped cross
    polish:
      '<g fill="var(--seal-ink)" stroke="none" transform="translate(4.498 4.100) scale(0.008498 -0.008498) translate(-404.20 -2103.17)"><path d="M1370 2060 c0 -10 -7 -30 -15 -46 -18 -35 -14 -40 19 -19 25 17 26 16 26 -2 0 -11 -9 -28 -20 -38 -11 -10 -20 -22 -20 -27 0 -12 38 -10 46 3 4 8 9 8 17 0 15 -15 23 -14 42 5 12 13 13 19 4 30 -9 11 -8 19 6 34 15 17 71 40 97 40 4 0 -13 -29 -38 -65 -30 -43 -44 -73 -41 -85 5 -19 -1 -20 -168 -20 l-172 0 4 23 c3 15 -9 40 -36 76 -23 30 -41 58 -41 63 0 13 51 -1 80 -22 19 -13 24 -25 22 -48 -3 -33 21 -50 43 -32 9 8 15 8 20 0 9 -15 45 -12 45 5 0 8 -9 19 -20 25 -11 6 -20 20 -20 32 0 19 1 20 25 4 13 -9 27 -16 30 -16 11 0 4 28 -10 40 -21 17 -19 40 6 66 20 21 23 22 45 7 13 -8 24 -23 24 -33z m-770 -5 c16 -42 117 -171 172 -219 29 -26 94 -73 143 -104 50 -31 101 -66 113 -77 39 -33 66 -95 66 -153 0 -45 -4 -56 -29 -82 -17 -16 -41 -31 -55 -33 -25 -4 -26 -10 -6 -37 20 -27 45 -42 82 -50 69 -16 75 -7 113 146 19 77 36 145 39 152 3 8 -10 12 -43 12 -41 0 -46 2 -35 15 7 8 25 15 40 15 33 0 60 9 60 19 0 5 -19 14 -41 21 -38 13 -45 12 -82 -8 -22 -12 -42 -21 -43 -19 -10 9 30 46 56 52 33 7 39 19 14 29 -27 10 -59 7 -82 -10 -19 -13 -22 -13 -22 0 0 17 26 45 43 47 7 1 26 2 42 4 17 1 44 14 59 28 29 27 30 27 184 27 l154 0 -14 -22 c-8 -12 -32 -31 -54 -42 l-39 -21 28 -3 c23 -3 26 -6 16 -18 -6 -8 -19 -14 -29 -14 -28 0 -29 -10 -4 -37 30 -33 31 -50 2 -31 -13 8 -32 18 -42 22 -19 6 -19 6 -3 -12 24 -26 21 -40 -8 -34 -31 6 -31 11 2 -170 l28 -148 40 0 c41 0 76 18 107 55 16 19 15 21 -22 37 -53 23 -73 57 -71 119 1 79 32 124 126 185 44 29 109 74 145 101 64 48 177 177 216 249 21 37 21 37 33 16 23 -44 24 -113 3 -174 -11 -32 -17 -58 -12 -58 4 0 24 18 44 40 20 22 39 40 42 40 15 0 -11 -107 -52 -215 -10 -29 51 30 79 74 18 30 21 32 27 15 9 -25 2 -71 -16 -108 -8 -16 -14 -30 -14 -32 0 -1 13 3 30 9 16 6 32 9 34 6 13 -12 -18 -84 -52 -121 -35 -39 -35 -41 -12 -35 14 4 35 10 48 13 31 9 29 -14 -7 -62 -37 -51 -54 -64 -126 -104 -33 -17 -62 -34 -65 -37 -13 -14 71 13 122 38 75 38 91 38 77 2 -14 -37 -64 -89 -101 -104 -34 -14 -21 -28 27 -30 l30 -1 -40 -19 c-22 -10 -53 -19 -70 -19 l-30 -1 40 -19 40 -18 -28 -11 c-16 -6 -46 -11 -67 -11 l-38 0 5 -75 c4 -54 3 -75 -6 -75 -15 0 -91 38 -112 56 -13 12 -12 4 4 -46 11 -33 17 -63 14 -67 -8 -7 -44 16 -79 52 l-28 28 0 -64 c0 -81 -11 -101 -40 -74 -11 10 -30 35 -42 54 -29 48 -28 47 -38 31 -7 -11 -11 -9 -18 11 -48 126 -102 209 -135 209 -24 0 -32 -68 -11 -91 10 -11 43 -71 74 -134 47 -96 53 -115 38 -115 -10 0 -18 -3 -18 -6 0 -20 69 -129 120 -191 52 -63 65 -73 93 -73 24 0 39 8 60 32 l27 33 25 -28 c14 -15 25 -38 25 -49 0 -20 -1 -20 -18 -5 -16 14 -23 15 -45 4 -35 -16 -34 -21 6 -32 28 -9 32 -14 32 -45 0 -24 -5 -35 -15 -35 -9 0 -14 8 -12 20 2 14 -3 21 -15 22 -10 1 -31 5 -48 9 l-30 7 33 -27 c17 -15 32 -35 32 -44 0 -23 -40 -62 -63 -62 -20 0 -20 1 1 23 12 13 22 28 22 34 0 15 -50 50 -70 50 -8 0 -26 3 -38 7 -21 7 -23 6 -13 -12 15 -28 14 -32 -8 -32 -25 0 -41 21 -48 66 l-6 37 43 -7 43 -7 -28 38 c-16 21 -38 49 -51 63 -12 14 -45 61 -73 104 l-50 80 -12 -30 c-10 -27 -12 -27 -19 -9 -5 11 -9 31 -10 45 -1 23 -1 23 -12 6 -9 -16 -14 -9 -41 54 -30 72 -51 92 -89 82 -15 -3 -56 -77 -81 -142 -4 -12 -6 -11 -6 3 -2 32 -18 9 -26 -35 l-8 -43 -10 33 c-5 17 -13 32 -16 32 -4 0 -25 -30 -46 -67 -22 -37 -60 -92 -85 -123 -81 -99 -79 -91 -27 -84 41 6 45 5 42 -12 -2 -11 -4 -25 -4 -31 -1 -18 -38 -53 -56 -53 -13 0 -14 4 -5 21 7 11 10 22 8 23 -11 10 -80 -10 -104 -29 l-29 -23 23 -31 c27 -37 9 -43 -32 -10 -33 26 -33 46 2 82 l27 29 -30 -7 c-55 -12 -56 -13 -49 -42 7 -28 7 -28 -15 -9 -23 21 -28 58 -8 73 6 6 26 14 42 18 25 7 27 9 10 13 -11 2 -23 9 -27 16 -5 8 -13 8 -28 -1 -25 -17 -30 -16 -30 1 0 8 11 28 25 43 l25 28 27 -33 c38 -44 78 -44 120 0 44 47 107 136 132 185 25 50 25 53 6 53 -19 0 -19 6 4 44 10 17 29 56 42 86 12 30 38 77 56 103 28 40 33 54 27 83 -3 18 -12 34 -20 34 -27 0 -83 -74 -120 -160 -26 -58 -41 -83 -45 -72 -5 13 -12 8 -31 -23 -14 -22 -35 -49 -47 -60 -31 -27 -41 -8 -41 75 0 45 -3 60 -10 49 -13 -22 -89 -73 -97 -66 -3 4 3 33 14 65 l20 59 -55 -34 c-82 -49 -86 -47 -79 42 l5 75 -47 0 c-49 0 -100 24 -71 33 8 3 29 10 45 15 l30 10 -40 2 c-22 0 -55 9 -74 19 l-34 18 44 7 44 7 -30 16 c-62 32 -128 114 -104 129 6 3 41 -8 77 -24 103 -47 140 -51 62 -6 -74 42 -125 86 -146 127 -16 29 -12 49 9 42 7 -2 26 -6 42 -10 l30 -6 -33 34 c-37 38 -66 106 -51 121 5 6 18 5 34 -2 25 -12 33 -4 16 14 -15 15 -30 95 -22 117 7 18 9 17 29 -14 27 -45 88 -103 78 -74 -42 110 -62 196 -49 209 3 3 22 -12 40 -34 19 -22 38 -40 43 -40 5 0 -1 26 -12 58 -21 60 -20 130 2 172 14 26 18 25 30 -5z m724 -1227 c3 -37 17 -83 32 -112 27 -51 28 -50 -23 -29 -9 4 -9 -2 0 -27 14 -36 60 -80 85 -80 15 0 15 -2 2 -10 -8 -5 -27 -10 -42 -10 -34 0 -35 -5 -3 -46 15 -20 40 -37 63 -44 50 -13 49 -14 65 16 l13 25 14 -26 c29 -54 -33 -81 -118 -52 -52 18 -56 4 -14 -41 34 -36 74 -49 108 -33 21 9 24 8 24 -9 0 -25 -29 -40 -75 -40 -33 0 -72 18 -103 47 -22 21 -27 15 -29 -34 -2 -31 -9 -54 -22 -66 -19 -19 -19 -19 -35 11 -9 17 -16 47 -16 67 0 38 -10 44 -31 19 -37 -45 -125 -58 -159 -24 -29 29 -25 40 9 27 37 -14 102 13 122 49 16 31 7 39 -32 25 -44 -15 -91 -14 -115 3 -19 14 -19 15 1 52 17 33 20 35 23 16 7 -49 74 -49 122 0 39 38 39 58 1 58 -39 0 -49 18 -16 26 24 6 62 53 78 97 6 16 5 16 -19 1 -34 -23 -37 -15 -14 32 11 22 25 66 30 99 6 33 16 70 22 83 19 37 44 3 52 -70z"/></g>', // crowned Piast eagle
    hungarian:
      '<path d="M12 4.2 V15 M9.6 7 H14.4 M8.2 10.4 H15.8"/>' +
      '<path d="M6 19.2 C6.2 16.6 8.8 16.2 9.6 17.9 C10 15 14 15 14.4 17.9 C15.2 16.2 17.8 16.6 18 19.2"/>', // Arpad double cross on a triple mound
    czech:
      '<path d="M6.8 4.6 H17.2 C17.4 9.4 15.8 12.4 12.9 13.1 V14.3 H13.9 V15.7 H12.9 V17.3 C14.6 17.5 16.2 18.1 16.8 19.6 H7.2 C7.8 18.1 9.4 17.5 11.1 17.3 V15.7 H10.1 V14.3 H11.1 V13.1 C8.2 12.4 6.6 9.4 6.8 4.6 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M8.4 6.6 H15.6" stroke="var(--seal-ground)" stroke-width="0.9"/>', // Hussite chalice
    norse:
      '<path d="M10.5 8.7 H13.5 V11.1 H17 L17.8 15.4 L14.3 16.2 L12 19 L9.7 16.2 L6.2 15.4 L7 11.1 H10.5 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<circle cx="12" cy="7" r="1.5" stroke-width="1.2"/><path d="M8.6 13.3 H15.4" stroke="var(--seal-ground)" stroke-width="0.9"/>', // Mjolnir pendant
    baltic:
      '<path d="M8.4 4.8 L15.6 12 L8.4 19.2 M15.6 4.8 L8.4 12 L15.6 19.2 M4.8 8.4 L12 15.6 L19.2 8.4 M4.8 15.6 L12 8.4 L19.2 15.6"/>', // Auseklis, the eight-pointed morning star
    rus: '<path d="M12 3.6 V20.4 M9.7 6.4 H14.3 M7 10 H17 M9.2 14.8 L14.8 17.2" stroke-width="1.8"/>', // Orthodox three-bar cross, footrest high on the left
    soviet:
      '<path d="M11.6 4 A7.1 7.1 0 1 1 7.3 16.9 L8.6 15.6 A5.95 5.95 0 0 0 11.6 4 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M8.1 16.1 L5.4 18.8" stroke-width="2.3"/>' +
      '<path d="M8 9 L18.4 19.2" stroke="var(--seal-ground)" stroke-width="3.6" stroke-linecap="butt"/>' +
      '<path d="M7.4 8.4 L18.4 19.2" stroke-width="1.9"/>' +
      '<path d="M5 10.8 L9.6 6.2" stroke-width="3" stroke-linecap="butt"/>', // hammer and sickle
    serbian:
      '<g stroke-width="1.5"><path d="M12 4.5 V19.5 M4.5 12 H19.5"/>' +
      '<path d="M18.3 6.1 A2 2 0 1 0 18.3 9 M18.3 15 A2 2 0 1 0 18.3 17.9"/>' +
      '<path d="M5.7 6.1 A2 2 0 1 1 5.7 9 M5.7 15 A2 2 0 1 1 5.7 17.9"/></g>', // cross with four firesteels
    romanian:
      '<path d="M8.5 10.4 Q12 9.2 15.5 10.4 L14.7 14.8 Q14.6 18 13.6 19.6 H10.4 Q9.4 18 9.3 14.8 Z" fill="var(--seal-ink)" stroke="none"/><path d="M8.9 10.6 C5.4 10 4.4 6.8 6.4 3.9 M15.1 10.6 C18.6 10 19.6 6.8 17.6 3.9" stroke-width="1.9"/><path d="M8.6 12.2 L5.2 13.4 M15.4 12.2 L18.8 13.4" stroke-width="1.7"/><path d="M12 3.4 L12.75 5.25 L14.7 5.4 L13.2 6.65 L13.7 8.55 L12 7.5 L10.3 8.55 L10.8 6.65 L9.3 5.4 L11.25 5.25 Z" fill="var(--seal-ink)" stroke="none"/><g fill="var(--seal-ground)" stroke="none"><circle cx="10.6" cy="13" r="0.75"/><circle cx="13.4" cy="13" r="0.75"/></g>', // aurochs head of Moldavia, a star between the horns
    croatian:
      '<path d="M6 4.4 h3 v3 h-3 Z M12 4.4 h3 v3 h-3 Z M9 7.4 h3 v3 h-3 Z M15 7.4 h3 v3 h-3 Z M6 10.4 h3 v3 h-3 Z M12 10.4 h3 v3 h-3 Z M9 13.4 h3 v3 h-3 Z M15 13.4 H18 C17.8 14.6 17.3 15.6 16.6 16.4 H15 Z M7.4 16.4 H9 V18.8 C8.3 18.1 7.8 17.3 7.4 16.4 Z M12 16.4 H15 V18.8 C14.1 19.6 13.1 20.2 12 20.6 Z" fill="var(--seal-ink)" stroke="none"/><path d="M6 4.4 H18 V13 C18 17 15 19.4 12 20.6 C9 19.4 6 17 6 13 Z" stroke-width="1.1"/>', // chequered shield
    bulgarian: '<path d="M5 5.4 V18.6 M19 5.4 V18.6 M8.6 5.4 L12 12 L15.4 5.4 M12 12 V18.6" stroke-width="2.1"/>', // the Y sign of Pliska between two bars

    // ---- Mesoamerica ----

    mayan:
      '<rect x="4.7" y="4.7" width="14.6" height="14.6" rx="4.8" stroke-width="1.5"/>' +
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<ellipse transform="rotate(0 12 12)" cx="12" cy="9.1" rx="1.8" ry="2.2"/><ellipse transform="rotate(90 12 12)" cx="12" cy="9.1" rx="1.8" ry="2.2"/><ellipse transform="rotate(180 12 12)" cx="12" cy="9.1" rx="1.8" ry="2.2"/><ellipse transform="rotate(270 12 12)" cx="12" cy="9.1" rx="1.8" ry="2.2"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="1.5" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="0.8"/>', // kin, the sun glyph
    aztec:
      '<g fill="var(--seal-ink)" stroke="none">' +
      '<path transform="rotate(0 12 12)" d="M12 3.2 L14.8 8.4 H9.2 Z"/><path transform="rotate(90 12 12)" d="M12 3.2 L14.8 8.4 H9.2 Z"/><path transform="rotate(180 12 12)" d="M12 3.2 L14.8 8.4 H9.2 Z"/><path transform="rotate(270 12 12)" d="M12 3.2 L14.8 8.4 H9.2 Z"/>' +
      '<path transform="rotate(45 12 12)" d="M12 5.2 L13.3 7.8 H10.7 Z"/><path transform="rotate(135 12 12)" d="M12 5.2 L13.3 7.8 H10.7 Z"/><path transform="rotate(225 12 12)" d="M12 5.2 L13.3 7.8 H10.7 Z"/><path transform="rotate(315 12 12)" d="M12 5.2 L13.3 7.8 H10.7 Z"/>' +
      '</g>' +
      '<circle cx="12" cy="12" r="4.6" fill="var(--seal-ink)" stroke="var(--seal-ground)" stroke-width="1"/><circle cx="12" cy="12" r="2.7" fill="var(--seal-ground)" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="var(--seal-ink)" stroke="none"/>', // sun stone
    zapotec:
      '<path d="M3.6 19.4 H6.6 V16.2 H9.6 V13 H12.6 V9.8 H15.6 M3.6 19.4 H20.2 V4.6 H8.4 V8.8" stroke-width="1.9" stroke-linecap="square" stroke-linejoin="miter"/>', // step fret of Mitla

    // ---- Native North America ----

    lakota:
      '<path d="M12 6.8 L18.6 19.4 H5.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M12 12.8 L14.1 19.4 H9.9 Z" fill="var(--seal-ground)" stroke="none"/>' +
      '<path d="M12 7.6 L9.9 3.8 M12 7.6 L14.1 3.8 M12 7.6 V3.4" stroke-width="1.1"/>' +
      '<path d="M8.6 14.6 H10.6 M13.4 14.6 H15.4" stroke="var(--seal-ground)" stroke-width="0.9" stroke-linecap="butt"/>', // tipi with crossed poles

    kiowa:
      '<path d="M4.8 11.6 A7.4 7.4 0 0 0 19.2 11.6 A7.9 7.9 0 0 1 4.8 11.6 Z" fill="var(--seal-ink)" stroke="var(--seal-ink)" stroke-width="1.2"/>' +
      '<path d="M12 3 C14 5 14.3 8.2 12.9 11.4 H11.1 C9.7 8.2 10 5 12 3 Z" fill="var(--seal-ink)" stroke="none"/><path d="M12 5.6 V13.4" stroke="var(--seal-ground)" stroke-width="0.8"/>', // feather over a crescent, a month sign of the Kiowa calendar
    pima: '<path d="M12 6.2 A6.9 6.9 0 1 1 7 8.4 M12 9.4 A3.8 3.8 0 1 1 8.9 11.2" stroke-width="1.4"/><circle cx="12" cy="3.6" r="1.3" fill="var(--seal-ink)" stroke="none"/><path d="M12 5 V13 M9.8 6.4 H14.2" stroke-width="1.3"/>', // the man in the maze, a basket design
    paiute:
      '<path d="M9.4 3.4 H14.6 L13.8 7 C19.6 8.6 20 14.6 12 21 C4 14.6 4.4 8.6 10.2 7 Z" fill="var(--seal-ink)" stroke="none"/><path d="M10 5.6 H14 M6.4 10.6 L9.2 13.2 L12 10.6 L14.8 13.2 L17.6 10.6 M7.6 14.6 L9.8 16.6 L12 14.6 L14.2 16.6 L16.4 14.6" stroke="var(--seal-ground)" stroke-width="1"/>', // twined water jar
    yupik:
      '<circle cx="12" cy="12.8" r="6.9" stroke-width="1.1"/><path d="M12 5.6 V2.8 M7.6 6.9 L6 4.4 M16.4 6.9 L18 4.4" stroke-width="1.5"/><ellipse cx="12" cy="12.8" rx="4" ry="5" fill="var(--seal-ink)" stroke="none"/><path d="M10.2 11.4 H10.6 M13.4 11.4 H13.8" stroke="var(--seal-ground)" stroke-width="1.5"/><path d="M10.2 15 C11.2 16 12.8 16 13.8 15" stroke="var(--seal-ground)" stroke-width="1.1"/>', // dance mask ringed with a hoop and feathers

    // ---- Modern Americas ----

    american:
      '<path d="M5.2 4.6 H18.8 V12.4 C18.8 16.4 15.8 18.6 12 20.2 C8.2 18.6 5.2 16.4 5.2 12.4 Z" fill="var(--seal-ink)" stroke="none"/>' +
      '<path d="M6.5 5.9 H17.5 V10 H6.5 Z M7.6 11.2 H9.2 V17.7 L7.6 16.6 Z M11.2 11.2 H12.8 V19 L12 19.3 L11.2 19 Z M14.8 11.2 H16.4 V16.6 L14.8 17.7 Z" fill="var(--seal-ground)" stroke="none"/>' +
      '<path d="M8.6 6.4 L8.98 7.48 L10.12 7.51 L9.21 8.2 L9.54 9.29 L8.6 8.64 L7.66 9.29 L7.99 8.2 L7.08 7.51 L8.22 7.48 Z M12 6.4 L12.38 7.48 L13.52 7.51 L12.61 8.2 L12.94 9.29 L12 8.64 L11.06 9.29 L11.39 8.2 L10.48 7.51 L11.62 7.48 Z M15.4 6.4 L15.78 7.48 L16.92 7.51 L16.01 8.2 L16.34 9.29 L15.4 8.64 L14.46 9.29 L14.79 8.2 L13.88 7.51 L15.02 7.48 Z" fill="var(--seal-ink)" stroke="none"/>', // shield of stars and stripes
    canadian:
      '<path d="M12.29 18.98C12.33 18.97 12.32 18.61 12.24 17.39C12.19 16.53 12.16 15.76 12.18 15.71C12.19 15.65 12.24 15.58 12.29 15.55C12.4 15.51 12.45 15.51 14.2 15.72C14.79 15.79 15.28 15.84 15.29 15.83C15.3 15.82 15.24 15.63 15.15 15.43C14.86 14.75 14.89 14.7 15.89 13.9C16.84 13.14 17.99 12.2 18.14 12.07L18.26 11.97L18.16 11.93C18.1 11.91 17.91 11.84 17.73 11.76C17.55 11.69 17.37 11.61 17.33 11.6C17.27 11.58 17.3 11.46 17.6 10.59C18.06 9.27 18.03 9.37 17.92 9.39C17.88 9.41 17.49 9.48 17.06 9.56C16.63 9.64 16.23 9.71 16.18 9.73C16.08 9.75 16.07 9.73 15.9 9.27C15.81 9 15.72 8.78 15.71 8.78C15.69 8.78 15.38 9.16 15.01 9.63C14.64 10.09 14.3 10.49 14.25 10.51C14.13 10.56 13.97 10.5 13.91 10.37C13.88 10.29 13.93 9.88 14.13 8.55C14.28 7.6 14.39 6.82 14.37 6.8C14.37 6.79 14.15 6.92 13.89 7.08C13.4 7.38 13.25 7.42 13.12 7.29C13.08 7.25 12.81 6.71 12.53 6.1C12.25 5.5 12.01 5 12 5C11.99 5 11.75 5.5 11.47 6.1C11.19 6.71 10.92 7.25 10.88 7.29C10.75 7.42 10.6 7.38 10.11 7.08C9.85 6.92 9.63 6.79 9.63 6.8C9.61 6.82 9.72 7.6 9.87 8.55C10.07 9.88 10.12 10.29 10.09 10.37C10.03 10.5 9.87 10.56 9.75 10.51C9.7 10.49 9.36 10.09 8.99 9.63C8.62 9.16 8.31 8.78 8.29 8.78C8.28 8.78 8.19 9 8.1 9.27C7.93 9.73 7.92 9.75 7.82 9.73C7.77 9.71 7.37 9.64 6.94 9.56C6.51 9.48 6.12 9.41 6.08 9.39C5.97 9.37 5.94 9.27 6.4 10.59C6.7 11.46 6.73 11.58 6.67 11.6C6.63 11.61 6.45 11.69 6.27 11.76C6.09 11.84 5.9 11.91 5.84 11.93L5.74 11.97L5.86 12.07C6.01 12.2 7.16 13.14 8.11 13.9C9.11 14.7 9.14 14.75 8.85 15.43C8.76 15.63 8.7 15.82 8.71 15.83C8.72 15.84 9.21 15.79 9.8 15.72C11.55 15.51 11.6 15.51 11.71 15.55C11.76 15.58 11.81 15.65 11.82 15.71C11.84 15.76 11.81 16.53 11.76 17.39C11.68 18.61 11.67 18.97 11.71 18.98Z" fill="var(--seal-ink)" stroke="none"/>', // maple leaf, mirrored about its axis
    mexican:
      '<path d="M12.4 13 V20.4" stroke-width="1.5"/>' +
      '<path d="M7 14 C5.4 9.4 7.4 3.9 12.6 3.6 C16.6 3.4 19 5.6 18.5 7.8 C18.1 9.3 16.3 9.4 15.5 8.4 C15.4 10.4 16.4 11.7 17.4 12.6 L16.7 14.2 C14 12.9 11.2 13.1 9.8 14.8 C9.4 16.2 8.8 17 7.6 17.3 C7.7 16 7.5 15.2 7 14 Z" fill="var(--seal-ink)" stroke="none"/>', // Phrygian cap on a staff
    caribbean:
      '<path d="M11.2 9.6 H12.8 Q13.9 14.4 13 19.6 H11 Q10.1 14.4 11.2 9.6 Z" fill="var(--seal-ink)" stroke="none"/><g stroke-width="1.7"><path d="M12 9.4 Q9.4 4.6 5.2 6.6"/><path d="M12 9.4 Q14.6 4.6 18.8 6.6"/><path d="M12 9.4 Q7.6 7.8 5 12"/><path d="M12 9.4 Q16.4 7.8 19 12"/><path d="M12 9.4 Q9 10.2 8.2 14"/><path d="M12 9.4 Q15 10.2 15.8 14"/><path d="M12 9.4 V4"/></g><path d="M7.4 19.8 H16.6" stroke-width="1.4"/>', // royal palm
    andean:
      '<path d="M9.6 4.2 H14.4 V6.6 H17.4 V9.6 H19.8 V14.4 H17.4 V17.4 H14.4 V19.8 H9.6 V17.4 H6.6 V14.4 H4.2 V9.6 H6.6 V6.6 H9.6 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="12" cy="12" r="2.4" fill="var(--seal-ground)" stroke="none"/>', // chakana
    chilean:
      '<path d="M2.9 19.6 L6.6 14.9 L7.8 16 L10 10.9 Q12 12.1 14 10.9 L16.2 16 L17.4 14.9 L21.1 19.6 Z" fill="var(--seal-ink)" stroke="none"/><path d="M11.2 12.2 Q10.4 14.2 11.6 15.4 Q12.6 16.6 11.8 18.2 M13 12.1 Q13.3 13.4 14 14.6" stroke="var(--seal-ground)" stroke-width="0.95"/><path d="M12 10.4 C10.4 8.4 12.6 7 11.5 3.6 C14.2 5.6 13.9 8.4 12 10.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M10.4 9.8 C8.4 9 8.8 7.2 6.9 5.8 C9.8 5.8 10.9 7.6 10.4 9.8 Z M13.8 9.8 C15.8 9 15.2 7.4 17.1 5.8 C14.4 5.9 13.4 7.6 13.8 9.8 Z" fill="var(--seal-ink)" stroke="none"/>', // erupting volcano of the 1817 peso
    platine:
      '<g transform="rotate(0 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(45 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(90 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(135 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(180 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(225 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(270 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(315 12 12)"><path d="M10.9 7.2 L12 3.2 L13.1 7.2 Z" fill="var(--seal-ink)" stroke="none"/></g><g transform="rotate(22.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(67.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(112.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(157.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(202.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(247.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(292.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><g transform="rotate(337.5 12 12)"><path d="M12 7 Q13.1 6 12 5.2 Q11.1 4.5 12 3.7" stroke-width="0.95"/></g><circle cx="12" cy="12" r="4.1" fill="var(--seal-ink)" stroke="none"/><path d="M9.9 11.1 H11.1 M12.9 11.1 H14.1 M12 11.3 V12.9 M10.8 14.1 Q12 14.8 13.2 14.1" stroke="var(--seal-ground)" stroke-width="0.7"/>', // Sun of May
    brazilian:
      '<path d="M12 2.9 L21.3 12 L12 21.1 L2.7 12 Z" fill="var(--seal-ink)" stroke="none"/><circle cx="12" cy="12" r="5.7" fill="var(--seal-ground)" stroke="none"/><path d="M6.12 10.14 A13.52 13.52 0 0 1 17.96 13.51" stroke-width="1.35" stroke-linecap="butt"/><path d="M13.71 8.02L13.92 8.53L14.47 8.57L14.05 8.93L14.18 9.47L13.71 9.18L13.24 9.47L13.37 8.93L12.95 8.57L13.50 8.53Z" fill="var(--seal-ink)" stroke="none"/><path d="M8.01 11.63L8.20 12.08L8.68 12.11L8.31 12.43L8.42 12.90L8.01 12.64L7.60 12.90L7.71 12.43L7.34 12.11L7.82 12.08Z" fill="var(--seal-ink)" stroke="none"/><path d="M9.15 13.35L9.37 13.89L9.96 13.94L9.51 14.32L9.65 14.89L9.15 14.58L8.65 14.89L8.79 14.32L8.34 13.94L8.93 13.89Z" fill="var(--seal-ink)" stroke="none"/><path d="M10.62 15.34L10.79 15.75L11.24 15.79L10.90 16.08L11.00 16.52L10.62 16.28L10.24 16.52L10.34 16.08L10.00 15.79L10.45 15.75Z" fill="var(--seal-ink)" stroke="none"/><path d="M12.00 11.84L12.17 12.25L12.62 12.29L12.28 12.58L12.38 13.02L12.00 12.78L11.62 13.02L11.72 12.58L11.38 12.29L11.83 12.25Z" fill="var(--seal-ink)" stroke="none"/><path d="M12.00 14.00L12.22 14.54L12.81 14.59L12.36 14.97L12.50 15.54L12.00 15.23L11.50 15.54L11.64 14.97L11.19 14.59L11.78 14.54Z" fill="var(--seal-ink)" stroke="none"/><path d="M10.73 12.95L10.89 13.33L11.30 13.36L10.99 13.63L11.08 14.04L10.73 13.82L10.38 14.04L10.47 13.63L10.16 13.36L10.57 13.33Z" fill="var(--seal-ink)" stroke="none"/><path d="M13.17 12.95L13.33 13.33L13.74 13.36L13.43 13.63L13.52 14.04L13.17 13.82L12.82 14.04L12.91 13.63L12.60 13.36L13.01 13.33Z" fill="var(--seal-ink)" stroke="none"/><path d="M15.42 13.07L15.63 13.58L16.18 13.62L15.76 13.98L15.89 14.52L15.42 14.23L14.95 14.52L15.08 13.98L14.66 13.62L15.21 13.58Z" fill="var(--seal-ink)" stroke="none"/><path d="M14.12 14.96L14.31 15.41L14.79 15.44L14.42 15.76L14.53 16.23L14.12 15.97L13.71 16.23L13.82 15.76L13.45 15.44L13.93 15.41Z" fill="var(--seal-ink)" stroke="none"/>', // lozenge and globe of the flag

    // ---- Pacific ----

    hawaiian:
      '<g fill="var(--seal-ink)" stroke="none"><path d="M6.6 3.4 H10.6 Q11.4 4.6 10.6 5.8 H6.6 Q5.8 4.6 6.6 3.4 Z"/><path d="M7 6.8 H10.2 L9.8 12.8 C9.7 15.4 10.7 17 12.5 17 C14.2 17 15.3 15.7 15.2 13.9 L12.6 14.1 C14.3 12.6 15.3 10.6 15.2 7.6 C17.7 9 19.1 11.3 19.1 14 C19.1 17.8 16.4 20.6 12.6 20.6 C8.6 20.6 5.9 17.7 6.1 13.2 Z"/></g>', // makau, the fish hook of Maui, seen in the sky as Scorpius
    australian:
      '<path d="M12.20 2.90L12.82 4.55L14.58 4.63L13.20 5.72L13.67 7.42L12.20 6.45L10.73 7.42L11.20 5.72L9.82 4.63L11.58 4.55ZM17.70 7.10L18.32 8.75L20.08 8.83L18.70 9.92L19.17 11.62L17.70 10.65L16.23 11.62L16.70 9.92L15.32 8.83L17.08 8.75ZM6.40 8.50L7.02 10.15L8.78 10.23L7.40 11.32L7.87 13.02L6.40 12.05L4.93 13.02L5.40 11.32L4.02 10.23L5.78 10.15ZM12.20 15.90L12.87 17.68L14.77 17.77L13.28 18.95L13.79 20.78L12.20 19.73L10.61 20.78L11.12 18.95L9.63 17.77L11.53 17.68ZM14.90 11.90L15.27 12.89L16.33 12.94L15.50 13.59L15.78 14.61L14.90 14.03L14.02 14.61L14.30 13.59L13.47 12.94L14.53 12.89Z" fill="var(--seal-ink)" stroke="none"/>', // the Southern Cross, on both flags
    maori:
      '<path d="M5.6 20.4 C3.6 11.6 7 4.2 13 4.2 C17.4 4.2 20 7.4 19.6 11.2 C19.2 14.6 16.4 16.6 13.6 16 C11 15.4 9.8 12.8 11 10.8 C12 9.2 14.4 9.2 15.2 10.8" stroke-width="2.3"/>', // koru, the unfolding fern
    fijian:
      '<path d="M3.2 11.4 C6 14.8 14 14.6 18.4 10 C20.8 9.6 21.6 11.6 20.4 13.8 C16.4 20.8 6 20.8 3.2 11.4 Z" fill="var(--seal-ink)" stroke="none"/><path d="M4.4 11.6 L11.4 3.2 L19 10" stroke-width="1.3"/>', // tabua, the whale tooth on its cord
  };

  function _key(civ) {
    return String(civ || '').toLowerCase();
  }

  function info(civ) {
    return CIVS[_key(civ)] || DEFAULT;
  }

  function color(civ) {
    return info(civ).color;
  }

  // ---- Name injection ----
  // setNames: called once by atlas.js after data/concordance/civilizations.json is fetched.
  function setNames(table) {
    _names = table || null;
  }

  // name: resolve the 7-locale display name for a civ key.
  // lang: I18n locale string ('zh-Hans', 'zh-Hant', 'en', 'fr', 'es', 'it', 'ja').
  // year: astronomical year of the record being labelled, optional..
  function name(civ, lang, year) {
    const k = _key(civ);

    // Look up only the civ's own row: borrowing another civ's name row would
    // mislabel an unrecognised key as that civilization instead of 'Other'.
    const row = _names && _names[k];
    if (!row) return 'Other';
    return I18n.pick(_era(row, year) || row, lang) || 'Other';
  }

  // _era: the override whose half-open [since, until) contains `year`, or null.
  // Ranges are authored non-overlapping and validated as such offline, so the first
  // hit is the only hit. An absent bound is open on that side.
  function _era(row, year) {
    if (year == null || !isFinite(year) || !Array.isArray(row.eras)) return null;
    return row.eras.find((e) => (e.since == null || year >= e.since) && (e.until == null || year < e.until)) || null;
  }

  // Fixed-locale wrappers around name(), for call sites that know their locale.
  function zh(civ) {
    return name(civ, 'zh-Hans');
  }

  function hant(civ) {
    return name(civ, 'zh-Hant');
  }

  function en(civ) {
    return name(civ, 'en');
  }

  // Paper ground for an inverted seal. Not --paper from the CSS tokens: a seal is
  // painted onto the map as well as onto cards, and it must keep the same body on
  // both grounds, so the value is frozen here.
  const GROUND = '#F7F3E9';
  const INK = '#F6F2E8';

  // svg: ground x ink are resolved once here and handed to the motif through
  // --seal-ink / --seal-ground, so a motif never names a colour of its own.
  // An inverted civ swaps the pair: device in the house colour on a paper ground.
  function svg(civ, size, tip) {
    const k = _key(civ);
    const c = info(k);
    const inv = !!c.invert;
    const ground = inv ? GROUND : c.color;
    const ink = inv ? c.color : INK;
    const motif = MOTIF[k] || '<circle cx="12" cy="12" r="4.5"/>'; // neutral fallback
    const tipAttr = tip ? ' data-tip="' + tip.replace(/"/g, '&quot;') + '"' : '';
    return (
      '<svg class="seal" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 24 24" aria-hidden="true" style="--seal-ink:' +
      ink +
      ';--seal-ground:' +
      ground +
      '"' +
      tipAttr +
      '>' +
      '<rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="' +
      ground +
      '"/>' +
      '<g fill="none" stroke="var(--seal-ink)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      motif +
      '</g></svg>'
    );
  }

  // A Leaflet divIcon: the seal inside a drop-shadow wrapper, larger + pulsing
  // when selected. Requires L (loaded before this file).
  function icon(civ, isSel) {
    const sz = isSel ? 30 : 22;
    const pulse = isSel ? '<div class="mk-pulse"></div>' : '';
    const html =
      '<div style="position:relative;width:' +
      sz +
      'px;height:' +
      sz +
      'px;' +
      'filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))">' +
      pulse +
      svg(civ, sz) +
      '</div>';
    return L.divIcon({ className: 'rec-mk', html: html, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
  }

  return { CIVS, svg, color, name, setNames, zh, hant, en, info, icon };
})();
window.Seal = Seal;
