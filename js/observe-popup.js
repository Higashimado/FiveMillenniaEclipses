/**
 * observe-popup.js — click-a-point local observation panel (map popup).
 *
 * Builds the popup HTML for the observer at a clicked point: contact times, Sun/Moon
 * altitude, the eclipse-situation glyph, and — when not visible there — the next
 * eclipse of each kind visible from that point.
 *
 * Geometry comes from EclipseCtl, the same Besselian evaluator as the drawn footprint;
 * this file is presentation only. Forecast rows carry data-ecl-date/data-ecl-kind for
 * Atlas.selectEvent on popupopen.
 */

window.ObservePanel = (function () {
  'use strict';

  // FIG_PX MUST equal .op-fig's width in css/app.css; FIG_TEXT_PX MUST equal --fs-note.
  const FIG_PX = 240,
    FIG_TEXT_PX = 12;

  const T = (k, p) => (typeof I18n !== 'undefined' ? I18n.t(k, p) : k);
  const esc = (s) =>
    String(s == null ? '' : s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const ctl = () => window.EclipseCtl;

  // Whether the reader is in a CJK locale: shichen vs hora, full-width vs ASCII
  // brackets, and other presentation forks on this card key off this one predicate.
  const isCJK = () => (typeof I18n !== 'undefined' ? I18n.isZhOrJa() : true);

  // UTC HH:MM from a Date (contact instants are computed as UTC, like the panel).
  function hhmm(d) {
    if (!(d instanceof Date) || isNaN(d.getTime())) return null;
    return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }

  // Plain ASCII "3m 21s" — no superscript m/s anywhere on the site, because that
  // unicode renders inconsistently across fonts and zoom levels. Matches the mmss
  // in js/event-panel.js.
  function mmss(ms) {
    if (ms == null || !isFinite(ms) || ms <= 0) return null;
    const s = Math.round(ms / 1000),
      m = Math.floor(s / 60);
    return m + 'm ' + String(s % 60).padStart(2, '0') + 's';
  }

  // Apparent (refraction-corrected) alt/az of a body, matching the horizon gate.
  function bodyAltAz(body, date, lat, lng) {
    if (typeof Astronomy === 'undefined' || !(date instanceof Date) || isNaN(date.getTime())) return null;
    try {
      const obs = new Astronomy.Observer(lat, lng, 0);
      const equ = EphemCorrect.equator(body, date, obs);
      const h = Astronomy.Horizon(date, obs, equ.ra, equ.dec, 'normal');
      return { alt: h.altitude, az: h.azimuth };
    } catch (_) {
      return null;
    }
  }

  const altLabel = (h) => (h && isFinite(h.alt) ? Math.round(h.alt) + '°' : '—');

  // Whole days since the epoch, UTC. setUTCHours(0,…) lands on an exact multiple of
  // a day (no leap seconds in JS time), so this is exact — and unlike Date.UTC it is
  // safe for astronomical years 0–99, which Date.UTC would silently map to 1900–1999.
  function utcDay(d) {
    const x = new Date(d.getTime());
    x.setUTCHours(0, 0, 0, 0);
    return Math.round(x.getTime() / 86400000);
  }

  function coordStr(lat, lng) {
    const ns = lat >= 0 ? 'N' : 'S',
      ew = lng >= 0 ? 'E' : 'W';
    return Math.abs(lat).toFixed(2) + '°' + ns + ' ' + Math.abs(lng).toFixed(2) + '°' + ew;
  }

  // Local apparent solar time (difang-shishi), as an hour-of-day 0..24 — the Sun's
  // hour angle shifted so 0 = local apparent midnight, matching civil convention.
  function localApparentHour(date, lat, lng) {
    if (typeof Astronomy === 'undefined' || !(date instanceof Date) || isNaN(date.getTime())) return null;
    try {
      const obs = new Astronomy.Observer(lat, lng, 0);
      const ha = Astronomy.HourAngle(Astronomy.Body.Sun, date, obs);
      let h = (ha + 12) % 24;
      if (h < 0) h += 24;
      return h;
    } catch (_) {
      return null;
    }
  }

  // ---- Shichen (CJK Locales) ----
  // Twelve equal double-hours, each a fixed 2h anchored at midnight and split into an
  // 初 (first)/正 (second) half; midnight-anchored, so unlike hora it holds at the poles.
  const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  // Kanji ordinals for the branch's 1-based position in the day; identical characters
  // across zh-Hans/zh-Hant/ja.
  const ZH_ORDINAL = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

  // Decimal hour-of-day (from localApparentHour) → "HH:MM", shared by the shichen
  // and hora cells so both name the same instant the same way.
  function hourFracToHHMM(h) {
    const min = Math.round(h * 60) % 1440;
    return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  }

  function shichenIndex(h) {
    // → { branch: 0..11, first: bool } | null
    if (h == null || !isFinite(h)) return null;
    let hh = (h + 1) % 24; // shift so 子 (idx 0) spans 23:00–01:00
    if (hh < 0) hh += 24;
    return { branch: Math.floor(hh / 2) % 12, first: hh % 2 < 1 };
  }

  function shichenLabel(h) {
    const s = shichenIndex(h);
    return s ? SHICHEN[s.branch] + (s.first ? '初' : '正') : '—';
  }

  // ---- Hora Inaequalis (Western Locales) ----
  // The Latin unequal hour: daylight and night each split into twelve parts, so an hour
  // stretches with the season and is undefined in polar day/night. d./n. = diei/noctis.
  const ROMAN12 = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const LATIN_ORD = [
    '',
    'prima',
    'secunda',
    'tertia',
    'quarta',
    'quinta',
    'sexta',
    'septima',
    'octava',
    'nona',
    'decima',
    'undecima',
    'duodecima',
  ];

  // Sun horizon crossings across [t0ms, t1ms], sorted ascending as { ms, rise }. Empty
  // when the Sun neither rises nor sets in the window (polar day/night). Callers pad
  // t0ms/t1ms by 25h so a bracketing crossing exists on both sides of every row.
  function sunHorizonEvents(lat, lng, t0ms, t1ms) {
    if (typeof Astronomy === 'undefined') return [];
    const evs = [];
    try {
      const obs = new Astronomy.Observer(lat, lng, 0);
      for (const dir of [+1, -1]) {
        // +1 rise, -1 set
        let cursor = Astronomy.MakeTime(new Date(t0ms));
        for (let guard = 0; guard < 8; guard++) {
          const hit = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, dir, cursor, 2);
          if (!hit) break;
          const ms = hit.date.getTime();
          if (ms > t1ms) break;
          evs.push({ ms, rise: dir > 0 });
          cursor = Astronomy.MakeTime(new Date(ms + 60000)); // step just past this crossing
        }
      }
    } catch (_) {
      return [];
    }
    evs.sort((a, b) => a.ms - b.ms);
    return evs;
  }

  // Which unequal hour `ms` falls in: bracketed by the surrounding rise→set (day) or
  // set→rise (night) pair, hour index 1..12 within it. Night is decided by which crossing
  // precedes ms, never a refracted-altitude test, which can flip within ~1 minute of it.
  function horaAt(ms, events) {
    let start = null,
      end = null;
    for (let i = 0; i < events.length; i++) {
      if (events[i].ms <= ms) start = events[i];
      else {
        end = events[i];
        break;
      }
    }
    if (!start || !end) return null;
    const spanMs = end.ms - start.ms;
    if (spanMs <= 0) return null;
    const n = Math.min(12, Math.max(1, Math.floor((ms - start.ms) / (spanMs / 12)) + 1));
    return { n, night: !start.rise, startMs: start.ms, spanMs };
  }

  const horaLabel = (H) => (H ? ROMAN12[H.n] + (H.night ? ' n.' : ' d.') : '—');

  // Raw glossary text by slug (optional params for computed values) + its
  // ` data-gloss="…"` attribute form (glossary-tip.js resolves the hover). Used by the
  // magnitude corner label, the duration annotation, and the per-cell shichen/hora glosses.
  const G = (slug, params) => (typeof I18n !== 'undefined' && I18n.gloss ? I18n.gloss(slug, params) : '');
  const gAttr = (slug, params) => {
    const s = G(slug, params);
    return s ? ' data-gloss="' + esc(s) + '"' : '';
  };

  // Contact desc-column label → glossary slug, so the table's name column gets the same
  // hover definition the schematic's contact labels carry. Unknown keys resolve to '' via gAttr.
  const CONTACT_DESC_GLOSS = {
    'eclipse.contact.solar_c1.label': 'ecl_c_p1_solar',
    'eclipse.contact.solar_c2.label': 'ecl_c_p2_solar',
    'eclipse.contact.solar_c2_annular.label': 'ecl_c_p2_solar',
    'eclipse.contact.solar_c3.label': 'ecl_c_p3_solar',
    'eclipse.contact.solar_c3_annular.label': 'ecl_c_p3_solar',
    'eclipse.contact.solar_c4.label': 'ecl_c_p4_solar',
    'eclipse.contact.greatest.label': 'ecl_c_greatest',
    'eclipse.contact.sunrise': 'ecl_c_sunrise',
    'eclipse.contact.sunset': 'ecl_c_sunset',
    'eclipse.contact.lunar_p1.label': 'ecl_c_p1_lunar',
    'eclipse.contact.lunar_u1.label': 'ecl_c_u1',
    'eclipse.contact.lunar_u2.label': 'ecl_c_u2',
    'eclipse.contact.lunar_u3.label': 'ecl_c_u3',
    'eclipse.contact.lunar_u4.label': 'ecl_c_u4',
    'eclipse.contact.lunar_p4.label': 'ecl_c_p4_lunar',
    'eclipse.contact.moonrise': 'ecl_c_moonrise',
    'eclipse.contact.moonset': 'ecl_c_moonset',
  };

  // Leading signed integer of an extended-ISO astronomical date ("-000762-06-07" →
  // -762), for era-correct place naming. null if unparseable.
  function _yearOf(dateStr) {
    const y = parseInt(dateStr, 10);
    return Number.isFinite(y) ? y : null;
  }

  // Meiti running-head band, one line: place name + coordinates, then phase (no gloss —
  // "Total eclipse" is assumed known) at the trailing edge. Coordinates follow a named
  // place only, never duplicated when the lookup falls back to bare coordinates.
  function browHtml(lat, lng, phaseName, phaseNone, year) {
    const p = typeof PlaceName !== 'undefined' ? PlaceName.lookup(lat, lng, undefined, year) : null;
    const hasName = !!(p && p.name);

    // Before PlaceName.load() resolves there is no name; the heading must stay EMPTY and
    // collapse rather than fall back to the coordinate string, which would set the same
    // digits two different ways on one card.
    const place = '<div class="op-place">' + (hasName ? esc(p.name) : '') + '</div>';

    // Brackets are text, not a pseudo-element, so a reader dragging across the line copies
    // what they see; dropped entirely when there is no name. The Latin pair's leading space
    // must be NO-BREAK: this box is a flex item, and an ordinary leading space collapses.
    const cjk = isCJK();
    const coordText = coordStr(lat, lng);
    const coord =
      '<span class="op-coord">' +
      (hasName ? (cjk ? '（' : ' (') + esc(coordText) + (cjk ? '）' : ')') : esc(coordText)) +
      '</span>';

    const phase =
      '<div class="op-phase' + (phaseNone ? ' op-none' : '') + '"><span>' + esc(phaseName) + '</span></div>';

    return '<div class="op-brow"><div class="op-head">' + place + coord + phase + '</div></div>';
  }

  // Duration annotation (jiazhu) appended under the contact table. items:
  // [label, value, glossSlug?]; empty-value items drop out (mirrors event-panel.js
  // sciStrip). Own .op-dur classes — .ec-sci* belongs to the event card's layout.
  function durStrip(items) {
    const parts = items.filter((p) => p[1] != null && p[1] !== '');
    if (!parts.length) return '';
    return (
      '<div class="op-dur">' +
      parts
        .map(
          (p) =>
            '<span class="k"' +
            (p[2] ? gAttr(p[2]) : '') +
            '>' +
            esc(p[0]) +
            '</span> <span class="v">' +
            esc(p[1]) +
            '</span>'
        )
        .join('<i class="mid">·</i>') +
      '</div>'
    );
  }

  // Solar durations from THIS observer's own local contacts (central = c3−c2 for a
  // total/annular max here; partial = c4−c1) — the site-local take, matching the
  // contact table above, which makes the same central-line choice.
  function solarDurations(lc) {
    const central =
      (lc.maxPhase === 'total' || lc.maxPhase === 'annular') && lc.c2 instanceof Date && lc.c3 instanceof Date;
    const items = [];
    if (central) items.push([T('eclipse.duration.central'), mmss(lc.c3 - lc.c2), 'ecl_s_central']);
    if (lc.c1 instanceof Date && lc.c4 instanceof Date)
      items.push([T('eclipse.duration.partial'), mmss(lc.c4 - lc.c1), 'ecl_s_par']);
    return durStrip(items);
  }

  // Lunar durations (global — the Moon is one body, not a sweeping shadow), from
  // EclipseGlyph.lunarStats; penumbral only for Penumbral-kind events.
  function lunarDurations(event) {
    const st = window.EclipseGlyph && EclipseGlyph.lunarStats ? EclipseGlyph.lunarStats(event) : null;
    const isPenumbral = (event.kind || '').toLowerCase() === 'penumbral';
    const items = [];
    if (st && !isPenumbral) {
      const totMs = st.totalMin != null && isFinite(st.totalMin) ? st.totalMin * 60000 : null;
      const parMs = st.partialMin != null && isFinite(st.partialMin) ? st.partialMin * 60000 : null;
      items.push([T('eclipse.duration.total'), mmss(totMs), 'ecl_total']);
      items.push([T('eclipse.duration.partial'), mmss(parMs), 'ecl_par']);
    }
    if (isPenumbral && event.penumbralDurSec != null)
      items.push([T('eclipse.duration.penumbral'), mmss(event.penumbralDurSec * 1000)]);
    return durStrip(items);
  }

  // The figure's own numbers in its upper corners: gamma on the left, the umbral and
  // penumbral magnitudes on the right. A penumbral eclipse has no umbral one.
  function lunarParams(event) {
    const st = window.EclipseGlyph && EclipseGlyph.lunarStats ? EclipseGlyph.lunarStats(event) : {};
    const f3 = (v) => (v != null && isFinite(v) ? (+v).toFixed(3) : null);
    const row = (slug, k, v) =>
      v == null ? '' : '<div' + gAttr(slug) + '><span>' + esc(k) + '</span> <span>' + esc(v) + '</span></div>';

    const gamma = f3(st.gamma == null ? null : Math.abs(st.gamma));
    const mags =
      event.kind === 'Penumbral'
        ? row('ecl_pmag', T('eclipse.card.penmag'), f3(event.magnitude))
        : row('ecl_umag', T('eclipse.card.magnitude'), f3(event.magnitude)) +
          row('ecl_pmag', T('eclipse.card.penmag'), f3(st.penumbralMag));
    return (
      '<div class="op-fig-gamma">' +
      row('ecl_gamma', 'γ', gamma && (st.gamma < 0 ? '−' : '+') + gamma) +
      '</div><div class="op-fig-mag op-fig-mag--lunar">' +
      mags +
      '</div>'
    );
  }

  // The local-hour cell (shichen for CJK, hora for Western), text + its hover gloss; the
  // shared mechanism explanation lives once on the column header (see contactTable).
  // `events` (Western only) is the day's sun crossings, computed once per card.
  function localHourCell(date, lat, lng, isCJK, events) {
    const lah = localApparentHour(date, lat, lng);
    if (isCJK) {
      const s = shichenIndex(lah);
      if (!s) return { text: '—', attr: '' };
      const branch = SHICHEN[s.branch];
      return {
        text: branch + (s.first ? '初' : '正'),
        attr: gAttr('op_shichen_cell', { ord: ZH_ORDINAL[s.branch], lat: hourFracToHHMM(lah) }),
      };
    }
    const H = horaAt(date.getTime(), events);
    if (!H) return { text: '—', attr: '' };
    const latin = 'hora ' + LATIN_ORD[H.n] + (H.night ? ' noctis' : ' diei');
    return {
      text: horaLabel(H),
      attr: gAttr('op_hora_cell', { latin, time: lah == null ? '—' : hourFracToHHMM(lah) }),
    };
  }

  // Contact table. defs: [pk, labelKey, Date, forceVisible?]; a below-horizon contact is
  // dimmed. refDay anchors the day markers to greatest eclipse, so a contact the evening
  // before reads −1 and one after midnight reads +1.
  function contactTable(defs, body, lat, lng, refDate) {
    const refDay = refDate instanceof Date && !isNaN(refDate.getTime()) ? utcDay(refDate) : null;
    const cjk = isCJK();

    // Western hora needs the day's sun crossings. Compute them ONCE over a window
    // padded 25h past the outermost contact, which brackets every row because rise and
    // set recur about every 24h. Skipped entirely for CJK.
    let events = [];
    if (!cjk) {
      const ms = defs
        .map((d) => d[2])
        .filter((d) => d instanceof Date && !isNaN(d.getTime()))
        .map((d) => d.getTime());
      if (ms.length) {
        events = sunHorizonEvents(lat, lng, Math.min(...ms) - 25 * 3600e3, Math.max(...ms) + 25 * 3600e3);
      }
    }
    const rows = defs
      .map(([pk, labelKey, date, force]) => {
        if (!(date instanceof Date) || isNaN(date.getTime())) return '';
        const h = bodyAltAz(body, date, lat, lng);
        const below = !force && h && isFinite(h.alt) && h.alt < 0;
        const peak = pk === 'G';
        const cls = [below && 'op-ct-below', peak && 'op-ct-peak'].filter(Boolean).join(' ');
        const lh = localHourCell(date, lat, lng, cjk, events);
        const shift = refDay == null ? 0 : utcDay(date) - refDay;

        // ±1 rather than locale-specific next/previous-day kanji: the tag is the same in
        // every locale the site ships, and two characters is all the column can spare.
        const day = shift ? '<i class="op-ct-day">' + (shift > 0 ? '+' : '−') + Math.abs(shift) + '</i>' : '';

        // Same gloss on the pk cell (C1, U2…) as on its name — a reader may hover
        // either.
        const descGloss = gAttr(CONTACT_DESC_GLOSS[labelKey]);
        return (
          '<tr' +
          (cls ? ' class="' + cls + '"' : '') +
          '>' +
          '<td class="op-ct-key"' +
          descGloss +
          '>' +
          esc(pk) +
          '</td>' +
          '<td class="op-ct-desc"' +
          descGloss +
          '>' +
          esc(T(labelKey)) +
          '</td>' +
          '<td class="op-ct-sc"' +
          lh.attr +
          '>' +
          esc(lh.text) +
          '</td>' +
          '<td class="op-ct-time"' +
          gAttr('op_ct_utc') +
          '>' +
          (hhmm(date) || '—') +
          day +
          '</td>' +
          '<td class="op-ct-alt num">' +
          altLabel(h) +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
    if (!rows) return '';

    // Column header. The mechanism gloss (what a shichen/hora IS) sits here, once,
    // rather than repeating on every row's cell.
    const head =
      '<thead><tr>' +
      '<td class="op-ct-key"></td><td class="op-ct-desc"></td>' +
      '<td class="op-ct-sc"' +
      gAttr(isCJK ? 'shichen_mechanism' : 'hora_mechanism') +
      '>' +
      esc(T('eclipse.card.localhour')) +
      '</td>' +
      '<td class="op-ct-time">UTC</td>' +
      '<td class="op-ct-alt">' +
      esc(T('star.altitude')) +
      '</td>' +
      '</tr></thead>';
    return '<table class="op-contacts">' + head + '<tbody>' + rows + '</tbody></table>';
  }

  // Next-visible forecast (four kinds). Rows carry data attrs for map wiring. Each slot
  // is a BUCKET, not a phase — nextVisible files an annular maximum under solarTotal, for
  // instance — so a row always shows the bucket's label, never the resolved phase.

  // Aligns a CJK date on its 年 (year) marker rather than the string's right edge, so a
  // one- or two-digit month/day still falls into straight columns. Latin dates pass
  // through unchanged: ISO is already fixed-width.
  const CJK_DATE = /^(.*?)(\d+) 年(?: (\d+) 月)?(?: (\d+) 日)?$/;

  function dateCells(shown) {
    const m = isCJK() ? CJK_DATE.exec(shown) : null;
    if (!m) return esc(shown);
    let s = '<span class="op-dy">' + esc(m[1] + m[2]) + '</span> 年';
    if (m[3]) s += ' <span class="op-dm">' + esc(m[3]) + '</span> 月';
    if (m[4]) s += ' <span class="op-dd">' + esc(m[4]) + '</span> 日';
    return s;
  }

  function forecastHtml(slots) {
    if (!slots) return '<div class="op-note">' + T('panel.eclipse.loading') + '</div>';
    const row = (labelKey, slot) => {
      const lbl = T(labelKey);
      if (!slot || !slot.event)
        return '<div class="op-fc-row"><span class="op-k">' + lbl + '</span><span class="op-v op-none">—</span></div>';

      // The data attr stays the raw ISO date (map wiring keys on it); the visible cell
      // goes through Atlas.sciDate when available, so the shown calendar can change
      // without touching the map wiring.
      const shownDate = window.Atlas && Atlas.sciDate ? Atlas.sciDate(slot.event.date) : slot.event.date;
      return (
        '<div class="op-fc-row op-fc" role="button" tabindex="0" data-ecl-date="' +
        esc(slot.event.date) +
        '" data-ecl-kind="' +
        esc(slot.event._kind) +
        '"><span class="op-k">' +
        lbl +
        '</span><span class="op-v num">' +
        dateCells(shownDate) +
        '</span></div>'
      );
    };
    return (
      '<div class="op-forecast">' +
      row('panel.eclipse.next_solar_partial', slots.solarPartial) +
      row('panel.eclipse.next_solar_total', slots.solarTotal) +
      row('panel.eclipse.next_lunar_partial', slots.lunarPartial) +
      row('panel.eclipse.next_lunar_total', slots.lunarTotal) +
      '</div>'
    );
  }

  function notVisibleHtml(lat, lng, fromDate, year) {
    const c = ctl();
    const slots = c && c.nextVisible ? c.nextVisible(lat, lng, fromDate) : null;
    return (
      browHtml(lat, lng, T('panel.eclipse.not_visible_here'), true, year) +
      '<div class="op-body op-body--full"><div class="op-say">' +
      forecastHtml(slots) +
      '</div></div>'
    );
  }

  function solarHtml(event, lat, lng) {
    const c = ctl();
    const lc = c && c.solarLocalContacts ? c.solarLocalContacts(event, lat, lng) : null;
    const from = new Date(isFinite(event._peakMs) ? event._peakMs : Date.parse(event.peak && event.peak.time));
    const year = _yearOf(event.date);
    if (!lc || !lc.visible) return notVisibleHtml(lat, lng, from, year);

    const central =
      (lc.maxPhase === 'total' || lc.maxPhase === 'annular') && lc.c2 instanceof Date && lc.c3 instanceof Date;
    const phaseName = T('eclipse.type.solar.' + String(lc.maxPhase || '').toLowerCase());

    // C1–C4 are this observer's own contacts; P1–P4 name the penumbra's on the whole Earth.
    const ann = lc.maxPhase === 'annular';
    const defs = [
      ['C1', 'eclipse.contact.solar_c1.label', lc.c1],
      ['C2', ann ? 'eclipse.contact.solar_c2_annular.label' : 'eclipse.contact.solar_c2.label', lc.c2],
      ['G', 'eclipse.contact.greatest.label', lc.maxTime],
      ['C3', ann ? 'eclipse.contact.solar_c3_annular.label' : 'eclipse.contact.solar_c3.label', lc.c3],
      ['C4', 'eclipse.contact.solar_c4.label', lc.c4],
    ];
    if (lc.sunrise) defs.push(['', 'eclipse.contact.sunrise', lc.sunrise, true]);
    if (lc.sunset) defs.push(['', 'eclipse.contact.sunset', lc.sunset, true]);
    defs.sort(
      (a, b) => (a[2] instanceof Date ? a[2].getTime() : Infinity) - (b[2] instanceof Date ? b[2].getTime() : Infinity)
    );

    // Sky-path eclipse phase diagram (shixiangtu) replaces the small local glyph. A
    // below-horizon exterior contact is swapped for its horizon marker so the arc keeps
    // a visible endpoint; the true C1/C4 stay in the contact table.
    const diagContacts = {
      maxPhase: lc.maxPhase,
      maxTime: lc.maxTime,
      c1: lc.sunrise || lc.c1,
      c4: lc.sunset || lc.c4,
      c1AtHorizon: !!lc.sunrise,
      c4AtHorizon: !!lc.sunset,
    };
    const sgloss = {
      C1: G(lc.sunrise ? 'ecl_c_sunrise' : 'ecl_c_p1_solar'),
      G: G('ecl_c_greatest'),
      C4: G(lc.sunset ? 'ecl_c_sunset' : 'ecl_c_p4_solar'),
      sunpath: G('ecl_sunpath'),
    };
    const slabels = {
      C1: lc.sunrise ? T('eclipse.contact.sunrise') : undefined,
      C4: lc.sunset ? T('eclipse.contact.sunset') : undefined,
    };

    // colPx/textPx MUST match .op-fig's width in css/app.css and --fs-note.
    const diagram =
      window.EclipseGlyph && EclipseGlyph.renderSchematic
        ? EclipseGlyph.renderSchematic(event, {
            observer: { lat, lng },
            contacts: diagContacts,
            gloss: sgloss,
            labels: slabels,
            colPx: FIG_PX,
            textPx: FIG_TEXT_PX,
          })
        : '';

    // magnitude, pinned at the figure's own top-right corner rather than the brow — the
    // figure is what it describes, and the brow now carries only place + phase.
    const magLabel =
      '<div class="op-fig-mag"' +
      gAttr('ecl_magnitude') +
      '>' +
      esc(T('eclipse.card.magnitude')) +
      ' ' +
      esc(lc.maxMag != null ? lc.maxMag.toFixed(3) : '—') +
      '</div>';

    let fig;
    if (diagram) {
      fig = magLabel + '<div class="ecl-diagram ecl-diagram--solar">' + diagram + '</div>';
    } else {
      // Fallback when the astronomy engine is unavailable: compact glyph plus a note.
      const glyph =
        window.EclipseGlyph && EclipseGlyph.renderLocal
          ? EclipseGlyph.renderLocal(event, { maxPhase: lc.maxPhase, maxMag: lc.maxMag, size: 76 })
          : '';
      let note = T('eclipse.card.magnitude') + ' ' + (lc.maxMag != null ? lc.maxMag.toFixed(3) : '—');
      if (central) note += ' · ' + (mmss(lc.c3 - lc.c2) || '—');
      fig = '<div class="op-diagram">' + glyph + '</div><div class="op-fig-note">' + esc(note) + '</div>';
    }

    return (
      browHtml(lat, lng, phaseName, false, year) +
      '<div class="op-body"><div class="op-fig">' +
      fig +
      '</div><div class="op-say">' +
      contactTable(defs, Astronomy.Body.Sun, lat, lng, lc.maxTime) +
      solarDurations(lc) +
      '</div></div>'
    );
  }

  function lunarHtml(event, lat, lng) {
    const c = ctl();
    const cl = c && c.classifyLunar ? c.classifyLunar(event, lat, lng) : null;
    const from = new Date(isFinite(event._peakMs) ? event._peakMs : Date.parse(event.times && event.times.peak));
    const year = _yearOf(event.date);
    if (!cl || !cl.visible) return notVisibleHtml(lat, lng, from, year);

    const t = event.times || {};
    const Moon = Astronomy.Body.Moon;

    // The phase of THIS place, never of the event: classifyLunar computes the deepest
    // phase that clears the local horizon. event.kind is only the fallback for when the
    // classifier gives nothing.
    const phaseName = T('eclipse.type.lunar.' + String(cl.maxPhase || event.kind || '').toLowerCase());

    const iso = (s) => (s ? new Date(Date.parse(s)) : null);
    const defs = [
      ['P1', 'eclipse.contact.lunar_p1.label', iso(t.p1)],
      ['U1', 'eclipse.contact.lunar_u1.label', iso(t.u1)],
      ['U2', 'eclipse.contact.lunar_u2.label', iso(t.u2)],
      ['G', 'eclipse.contact.greatest.label', iso(t.peak)],
      ['U3', 'eclipse.contact.lunar_u3.label', iso(t.u3)],
      ['U4', 'eclipse.contact.lunar_u4.label', iso(t.u4)],
      ['P4', 'eclipse.contact.lunar_p4.label', iso(t.p4)],
    ];
    for (const mk of moonHorizonMarkers(t.p1, t.p4, lat, lng)) defs.push(mk);
    defs.sort(
      (a, b) => (a[2] instanceof Date ? a[2].getTime() : Infinity) - (b[2] instanceof Date ? b[2].getTime() : Infinity)
    );

    // Shadow-cone eclipse phase diagram (shixiangtu): global geometry, location-independent.
    const lgloss = {
      umbra: G('ecl_umbra'),
      penumbra: G('ecl_penumbra'),
      ecliptic: G('ecl_ecliptic'),
      moonpath: G('ecl_moonpath'),
      shadowcenter: G('ecl_shadow_center'),
      contacts: {
        P1: G('ecl_c_p1_lunar'),
        U1: G('ecl_c_u1'),
        U2: G('ecl_c_u2'),
        G: G('ecl_c_greatest'),
        U3: G('ecl_c_u3'),
        U4: G('ecl_c_u4'),
        P4: G('ecl_c_p4_lunar'),
      },
    };
    const diagram =
      window.EclipseGlyph && EclipseGlyph.renderSchematic
        ? EclipseGlyph.renderSchematic(event, { gloss: lgloss, colPx: FIG_PX, textPx: FIG_TEXT_PX })
        : '';

    const penumbral = event.kind === 'Penumbral';
    const magText = T(penumbral ? 'eclipse.card.penmag' : 'eclipse.magnitude.umbral');
    const umag = event.magnitude != null ? (+event.magnitude).toFixed(3) : null;

    let fig;
    if (diagram) {
      fig = lunarParams(event) + '<div class="ecl-diagram">' + diagram + '</div>';
    } else {
      const glyph = window.EclipseGlyph && EclipseGlyph.render ? EclipseGlyph.render(event, { size: 76 }) : '';
      let note = magText + ' ' + (umag != null ? umag : '—');
      if (event.obscuration != null) note += ' · ' + T('eclipse.obscuration') + ' ' + (+event.obscuration).toFixed(2);
      fig = '<div class="op-diagram">' + glyph + '</div><div class="op-fig-note">' + esc(note) + '</div>';
    }

    return (
      browHtml(lat, lng, phaseName, false, year) +
      '<div class="op-body"><div class="op-fig op-fig--lunar">' +
      fig +
      '</div><div class="op-say">' +
      contactTable(defs, Moon, lat, lng, iso(t.peak)) +
      lunarDurations(event) +
      '</div></div>'
    );
  }

  // Moonrise/moonset instants (apparent alt 0) inside [p1,p4] — forceVisible marker
  // rows. Mirrors the solar sunrise/sunset scan: coarse sign sweep then bisection.
  function moonHorizonMarkers(p1Iso, p4Iso, lat, lng) {
    const out = [];
    const p1 = Date.parse(p1Iso),
      p4 = Date.parse(p4Iso);
    if (typeof Astronomy === 'undefined' || !isFinite(p1) || !isFinite(p4) || p4 <= p1) return out;
    const Moon = Astronomy.Body.Moon;
    const upAt = (ms) => {
      const h = bodyAltAz(Moon, new Date(ms), lat, lng);
      return !!(h && isFinite(h.alt) && h.alt >= 0);
    };

    const bis = (a, b) => {
      for (let k = 0; k < 28; k++) {
        const m = (a + b) / 2;
        if (upAt(m)) b = m;
        else a = m;
      }
      return new Date((a + b) / 2);
    };
    const M = 48,
      up = [];
    for (let i = 0; i <= M; i++) {
      const ms = p1 + ((p4 - p1) * i) / M;
      up.push({ ms, on: upAt(ms) });
    }
    for (let i = 1; i <= M; i++)
      if (up[i].on && !up[i - 1].on) {
        out.push(['', 'eclipse.contact.moonrise', bis(up[i - 1].ms, up[i].ms), true]);
        break;
      }
    for (let i = M; i >= 1; i--)
      if (up[i - 1].on && !up[i].on) {
        out.push(['', 'eclipse.contact.moonset', bis(up[i].ms, up[i - 1].ms), true]);
        break;
      }
    return out;
  }

  // Public: build the popup HTML for a selected event observed at (lat,lng).
  function htmlFor(event, domain, lat, lng) {
    if (!event || !ctl()) return '';
    try {
      return domain === 'solar' ? solarHtml(event, lat, lng) : lunarHtml(event, lat, lng);
    } catch (err) {
      return '<div class="op-note">' + esc(String((err && err.message) || err)) + '</div>';
    }
  }

  return { htmlFor };
})();
