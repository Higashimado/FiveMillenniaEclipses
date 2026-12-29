/** rec-table.js — A record's pipe-parted lines, set as ruled tables.

   Pure: rows of cells in, HTML out. The source's own rows decide where a run parts into
   tables, which rows are heads, which columns are readings and which heads and row labels
   share a name, so a table is set the same way in every locale.
*/
const RecTable = (() => {
  'use strict';

  // ---- Cells ----

  // One pipe is enough to make a row: a two-column register (a time against what happened at
  // it) has only one gutter. The caller's run test keeps an ordinary sentence out.
  const PIPE = /[|\uff5c]/;
  const isRow = (s) => PIPE.test(s);
  const cells = (s) => s.split(/\s*[|\uff5c]\s*/).map((c) => c.trim());

  // The source line under a table that reads its marks: two or more letters each with its word
  // ('I, Immersion; E, Emersion'), a remark opening on a column head that is itself a mark
  // ('O-P; Observed—predicted'), or the sense of a pair of brackets.
  const LETTER_SENSE = /(?:^|[;:.]\s*)\p{Lu}\s?[,=]\s*\p{L}{3,}/gu;
  const MARK_HEAD = /^\p{Lu}\.?[-\u2014\u2212]\p{Lu}\.?$/u;
  const isKey = (line, heads) => {
    const s = line.trim();
    if (/^[(\uff08]\s*[)\uff09]\s*\S/.test(s) || (s.match(LETTER_SENSE) || []).length > 1) return true;
    return heads.some((h) => MARK_HEAD.test(h) && s.startsWith(h) && /^[.,;:=\s]/.test(s.slice(h.length)));
  };

  const esc = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // The private-use placeholders that note marks, supplied spans and footnote figures travel
  // in until the text is rendered.
  const PLACEHOLDER = /\ue004\d+\ue005|\ue000[\d,]+\ue001|[\ue002\ue003\ue006-\ue008]/g;
  const plain = (s) =>
    String(s || '')
      .replace(PLACEHOLDER, '')
      .trim();

  // Parts a cell after `n` characters of its plain text. A placeholder pair the cut would
  // break is dropped with its fellows.
  const cutAt = (raw, n) => {
    const at = new RegExp(
      '^(?:(?:' + PLACEHOLDER.source + ')*[^]){' + n + '}(?:\ue000[\\d,]+\ue001|[\ue003\ue006\ue007])*'
    );
    const head = (String(raw).match(at) || [''])[0];
    const parts = [head, String(raw).slice(head.length)];
    const count = (s, ch) => s.split(ch).length;
    const whole = (s) => count(s, '\ue002') === count(s, '\ue003') && count(s, '\ue004') === count(s, '\ue006');
    if (parts.every(whole)) return parts;
    const bare = plain(raw);
    return [bare.slice(0, n), bare.slice(n)];
  };

  // ---- What A Cell Holds ----

  // A numeral in any script the corpus sets tables in; Latin digits alone would read a
  // Chinese register's numeral-only first row as a heading.
  const DIGITS = /[0-9\uff10-\uff19〇一二三四五六七八九十百千两]/;
  const ARABIC = /[0-9\uff10-\uff19]/;

  // A Han, kana or hangul character or a full-width mark is one em, any other character
  // about half.
  const EM_WIDE = /[\u3000-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3\uff00-\uffef]/;
  const ems = (s) => [...String(s || '')].reduce((w, ch) => w + (EM_WIDE.test(ch) ? 1 : 0.5), 0);

  // A column wraps only when its longest cell runs past sixteen ems. Punctuation is no test:
  // a short remark parted by a semicolon, or a time reading with spaces, fits on one line.
  const WRAP_EMS = 16;

  // A head up to ten ems sits on one line; only a long head (Kepler's) wraps.
  const HEAD_ONE_LINE = 10;

  const UNIT_TOKEN = /^(?:[ʰᵐˢᵈ°′″]|[日时時分秒度]|[cm]m|厘米|糎|h|H\.|['"]|m|s|min|sec)\.?$/;
  const units = (s) => {
    const tokens = s.split(/\s+/);
    return s && tokens.every((x) => UNIT_TOKEN.test(x)) ? tokens : null;
  };

  // A ditto mark or a dash for a missing reading says nothing of its column's kind.
  const MUTE = /^(?:[〃″„"\s–—―…-]|,,|同)+$/;

  // A reading is a figure, in Arabic or Han numerals, with nothing about it but signs, unit
  // words, the half of the day and a leading 同 (ditto).
  const UNIT_WORDS =
    /^同|[午上下][前后後午]|[年时時点點分秒度厘釐北南]|(?<!\p{L})(?:kl|uhr|uur|min|sec|deg|gr|[apvn]\.? ?m|[hmst])(?!\p{L})/giu;
  const HAN_FIGURE = /[〇一二三四五六七八九十百半]/g;
  const isReading = (s) =>
    DIGITS.test(s) &&
    !/\p{L}/u.test(
      s
        .replace(/[ʰᵐˢᵈᵗºª]/g, ' ')
        .replace(UNIT_WORDS, ' ')
        .replace(HAN_FIGURE, ' ')
    );

  // ---- Heads ----

  // The year a column of dates or a pair of coordinates (α 1932.0) is given for is no reading.
  const EPOCH = /^(?:[αδ]\s*)?1[6-9]\d\d(?:\.0)?$/;
  const filled = (r) => r.map(plain).filter((c) => c && !EPOCH.test(c));

  // A row opening on a stage of the eclipse is a line of the table even where its reading is
  // a word (初亏 (first contact) | not visible), so long as another line opens on one too.
  const STAGE =
    /^(?:初[虧亏]|食[既甚]|生光|[復复][圓圆円]|[日月][出入没沒])|^(?:first|second|third|last) contact|^(?:moon|sun)(?:rise|set)/i;

  // A row of units closes the heads above it. The year may stand in its first cell.
  const isUnitRow = (r) => {
    const c = filled(r);
    return c.length > 0 && c.every((x) => units(x));
  };

  // Han numerals also stand as words in a heading (Kepler's 'two centres', 'one direction'),
  // so a table whose readings use Arabic figures takes its first row as heads whenever that
  // row has none.
  const isHead = (rows) => {
    if (rows.length > 1 && isUnitRow(rows[1])) return true;
    if (rows.length > 1 && STAGE.test(plain(rows[0][0])) && rows.slice(1).some((r) => STAGE.test(plain(r[0]))))
      return false;
    const figure = rows.length > 1 && ARABIC.test(rows.slice(1).flat().join('')) ? ARABIC : DIGITS;
    return !figure.test(filled(rows[0]).join(''));
  };

  // A title is a two-cell line over the whole table (食分, magnitude, against its figure),
  // standing above the first full-width row. A table has one or two; more are a list.
  const TITLES = 2;
  const tableParts = (rows) => {
    const width = Math.max(...rows.map((r) => r.length));
    const at = rows.findIndex((r) => r.length === width);
    const titled =
      at > 0 && at <= TITLES && rows.slice(0, at).every((r) => r.length === 2 && r[1]) && isHead(rows.slice(at));
    const titles = titled ? rows.slice(0, at) : [];
    const rest = rows.slice(titles.length);
    if (!isHead(rest)) return { titles, heads: [], body: rest };
    const figure = ARABIC.test(rest.slice(1).flat().join('')) ? ARABIC : DIGITS;
    const spans = (r) => r.slice(1, -1).some((c) => !c);
    const words = (r) => {
      const c = filled(r);
      return c.some((x) => !MUTE.test(x)) && !figure.test(c.join('')) && r.every((x) => ems(x) <= WRAP_EMS);
    };

    // A row under the first head belongs to it when it names no line of its own or parts a
    // head that spans several columns; one holding a clause is a remark.
    let n = 1;
    while (n + 1 < rest.length && (isUnitRow(rest[n]) || (words(rest[n]) && (!rest[n][0] || spans(rest[n - 1]))))) n++;
    return { titles, heads: rest.slice(0, n), body: rest.slice(n) };
  };

  // ---- Where A Run Parts Into Tables ----

  // Tables printed one under another reach here as one run of rows. A new one starts where the
  // heads come round again, where heads follow a list that had none, where the rows change
  // their number of cells for good, or where a list of named lines turns to one of readings.
  const tableStarts = (rows) => {
    const starts = [0];
    const sameWidth = (list) => list.every((r) => r.length === list[0].length);
    for (let k = 2; k < rows.length - 1; k++) {
      const seg = rows.slice(starts[starts.length - 1], k);
      if (seg.length < 2) continue;
      const row = rows[k];
      const rest = rows.slice(k);
      const { titles, heads } = tableParts(seg.concat(rest));
      if (seg.length <= titles.length + heads.length) continue;
      const wider = row.length !== seg[seg.length - 1].length;
      const heading = isHead(rest.slice(0, 4)) && row.filter(Boolean).length > 1 && !STAGE.test(plain(row[0]));
      const again = heads.length && row[0] && plain(row[0]) === plain(heads[0][0]) && heading;
      const first =
        !heads.length &&
        !wider &&
        row.length > 2 &&
        row.every(Boolean) &&
        heading &&
        rows[k + 1].slice(1).every((c) => isReading(plain(c)));
      const lasting = wider && sameWidth(seg) && (heading || sameWidth(rest.slice(0, 3)));
      const turned =
        !heads.length &&
        row.length === 2 &&
        !wider &&
        seg.every((r) => r[0] && !DIGITS.test(plain(r[0]))) &&
        rest.slice(0, 3).every((r) => isReading(plain(r[0])));
      if (again || first || lasting || turned) starts.push(k);
    }
    return starts;
  };

  // ---- Columns ----

  const proseColumns = (rows, width) =>
    Array.from({ length: width }, (_, i) => Math.max(0, ...rows.map((r) => ems(plain(r[i])))) > WRAP_EMS);

  // Two readings in three decide, so one 'Cloudy' among the times does not turn the column.
  // The first column mostly labels its rows and turns only when all of it is readings.
  const numberColumns = (rows, width) =>
    Array.from({ length: width }, (_, i) => {
      const col = rows.map((r) => plain(r[i])).filter((c) => c && !units(c) && !MUTE.test(c));
      const readings = col.filter(isReading).length;
      return readings > 0 && (i ? readings * 3 >= col.length * 2 : readings === col.length);
    });

  // A row whose first cell alone is filled heads the rows beneath it ('Beginning of Totality
  // (Predicted Time 12 19.6)') and spans the table.
  const isSection = (r) => r.length > 2 && !!r[0] && !units(plain(r[0])) && r.slice(1).every((c) => !c);

  // ---- Names Shared By Neighbours ----

  // 'First contact, time' beside 'First contact, direction' are two heads under one. Western
  // names part at the last comma, Han names at the first space.
  const shared = (s) => {
    const m = !units(s) && (EM_WIDE.test(s) ? s.match(/^(\S+)\s+\S/) : s.match(/^(.+), \S/));
    return m && /\p{L}/u.test(m[1]) && !MUTE.test(m[1]) && !DIGITS.test(m[1]) ? m[1] : '';
  };

  // The longest opening every name shares, closing on a word and leaving each a remainder.
  const opening = (names) => {
    let n = 0;
    while (names.every((s) => n < s.length && s[n] === names[0][n])) n++;
    while (n > 0 && !(/\s/.test(names[0][n - 1]) && names.every((s) => s.slice(n).trim()))) n--;
    return n;
  };

  // Each name as the path of heads it stands under. A name alone in its group
  // ('Maximum, time') parts too when its remainder is one the groups use.
  const paths = (src, own) => {
    const out = own.map((c) => [c]);
    const tails = new Map();
    for (let i = 0, n; i < src.length; i += n) {
      const name = shared(plain(src[i]));
      n = 1;
      while (name && i + n < src.length && shared(plain(src[i + n])) === name) n++;
      if (n < 2) continue;
      const group = own.slice(i, i + n);
      const at = opening(group.map(plain));
      if (!at) continue;
      const cut = group.map((c) => cutAt(c, at).map((x) => x.trim()));
      const rests = src.slice(i, i + n).map((c) => plain(c).slice(name.length).replace(/^,/, '').trim());
      const inner = paths(
        rests,
        cut.map((c) => c[1])
      );
      const top = cut[0][0].replace(/,$/, '');
      inner.forEach((p, k) => {
        out[i + k] = [top, ...p];
        tails.set(rests[k], plain(cut[k][1]));
      });
    }
    src.forEach((c, i) => {
      if (out[i].length > 1 || !own[i]) return;
      const name = shared(plain(c));
      const tail = tails.get(plain(c).slice(name.length).replace(/^,/, '').trim());
      const bare = plain(own[i]);
      if (!name || !tail || !bare.endsWith(tail) || bare === tail) return;
      const [head, rest] = cutAt(own[i], bare.length - tail.length).map((x) => x.trim());
      out[i] = [head.replace(/,$/, ''), rest];
    });
    return out;
  };

  // ---- The Head As A Grid ----

  // The head rows with names parted into their levels. A blank to the right of a head and one
  // beneath it are both the head's own.
  const headGrid = (src, own) => {
    const grid = [];
    own.forEach((row, r) => {
      const split = paths(
        row.map((_, i) => (src[r] && src[r][i]) || ''),
        row
      );

      // Units closing a head ('Time of maximum h m') stand on a line of their own.
      split.forEach((p) => {
        const [, name, marks] = p[p.length - 1].match(/^(\S.*?\S)\s+((?:h|m|min|s)(?:\s+(?:m|min|s))+)$/) || [];
        if (marks) p.splice(-1, 1, name.replace(/,$/, ''), marks);
      });
      const depth = Math.max(1, ...split.map((p) => p.length));
      for (let d = 0; d < depth; d++)
        grid.push(
          split.map((p, i) => {
            const same =
              i > 0 && d < p.length - 1 && split[i - 1].slice(0, d + 1).join('\n') === p.slice(0, d + 1).join('\n');
            return same ? '' : p[d] || '';
          })
        );
    });
    return grid;
  };

  // ---- Figures In Line ----

  // What a column's cells lack of its fullest figure, supplied as hidden text so that decimal
  // points, minutes and closing units stand each in one line.
  const pad = (s) => (s ? '<span class="rec-tab-pad" data-pad="' + esc(s) + '"></span>' : '');
  const HANG = /^(.*\d)([ʰᵐˢᵈᶜ°′″]+)$/;
  const FIGURES = /^(.*?)([.,]?\d[\d.,]*(?:\s+\d[\d.,]*)*)$/;
  const WORD_UNIT = /^(.*[0-9〇一二三四五六七八九十百])(\s?[度日])$/;
  const fraction = (s) => (/^\d{1,3}(?:,\d{3})+$/.test(s) ? '' : (s.match(/[.,]\d*$/) || [''])[0]);

  const figures = (c) => {
    const s = plain(c);
    const [, body = s, mark = ''] = s.match(HANG) || [];
    const m = body.match(FIGURES);
    return m ? { lead: m[1], tokens: m[2].split(/\s+/), mark } : null;
  };

  // The words between and after a cell's figures (one part and four hundredths of a
  // magnitude), which the rows beneath leave out ('1 4').
  const gapsOf = (s) => {
    const m = s.match(/^\D*(\d[\d.]*(?:\s[时時分]\s\d[\d.]*)+(?:\s[分厘])?)$/);
    return m ? m[1].split(/\d[\d.]*/).slice(1) : [];
  };

  const measure = (rows, i) => {
    const cells = rows.map((r) => r[i]).filter((c) => plain(c) && !MUTE.test(plain(c)));
    const read = cells.map(figures).filter(Boolean);
    const last = read.map((f) => fraction(f.tokens[f.tokens.length - 1]));
    const deep = last.reduce((a, b) => (b.length > a.length ? b : a), '');
    const count = Math.max(0, ...read.map((f) => f.tokens.length));
    const wide = Array.from({ length: count }, (_, k) =>
      Math.max(0, ...read.map((f) => (f.tokens[f.tokens.length - 1 - k] || '').replace(/[.,]\d*$/, '').length))
    );
    const counts = read.map((f) => f.tokens.length);
    const usual = Math.max(0, ...counts.filter((n) => counts.filter((m) => m === n).length * 2 >= counts.length));
    const firsts = new Set(read.filter((f) => f.tokens.length === usual).map((f) => f.tokens[0]));
    const hour = firsts.size === 1 ? [...firsts][0] : '';
    const worded = cells.map((c) => gapsOf(plain(c))).find((g) => g.length);
    const marks = new Set(cells.map((c) => (plain(c).match(WORD_UNIT) || [])[2]).filter(Boolean));
    return { deep, wide, usual, hour, worded, unit: marks.size === 1 ? [...marks][0] : '' };
  };

  // Marks sharing one cell ('h m' over '0 51.9') stand each over the last digit of its own
  // figure: every mark after the first is held to the width of the widest figure beneath it.
  const unitWidths = (rows, i, count) => {
    const parts = rows.map((r) => plain(r[i]).split(/\s+/)).filter((p) => p.length === count && /[0-9]/.test(p[0]));
    const ch = (s) => [...s].reduce((w, c) => w + (/[0-9]/.test(c) ? 1 : 0.5), 0);
    return Array.from({ length: count }, (_, k) => Math.max(0, ...parts.map((p) => ch(p[k]))));
  };

  // ---- Markup ----

  const tag = (name, cls, attrs, html) => {
    const names = cls.filter(Boolean).join(' ');
    return '<' + name + (names ? ' class="' + names + '"' : '') + (attrs || '') + '>' + html + '</' + name + '>';
  };

  const spanning = (cols, rows) =>
    (cols > 1 ? ' colspan="' + cols + '"' : '') + (rows > 1 ? ' rowspan="' + rows + '"' : '');

  const MEAN = /^(?:mean|平均)\.?$/i;

  // A date in a head hides it from the test, so of source and translation the one that shows
  // more heads parts both.
  const oneTable = (run, render, source) => {
    const top = (p) => p.titles.length + p.heads.length;
    const own = tableParts(run);
    const src = source ? tableParts(source) : own;
    const { titles, heads } = top(src) > top(own) ? src : own;
    const cut = titles.length + heads.length;
    const orig = source || run;
    const rows = run.slice(cut);
    const width = Math.max(...run.map((r) => r.length));
    const lines = (list) => list.filter((r) => !isSection(r));
    const prose = proseColumns(lines(rows), width);
    const read = numberColumns(lines(orig.slice(cut)), width);
    const number = prose.map((wide, i) => !wide && !!read[i]);
    const scale = number.map((is, i) => (is ? measure(lines(rows), i) : null));

    // Row labels sharing a name part into two columns, the name standing once.
    const label = (list) => list.map((r) => r[0] || '');
    const stubs = paths(label(orig.slice(cut)), label(rows)).map((p) =>
      p.length > 1 ? [p[0], p.slice(1).join(' ')] : p
    );
    const twin = stubs.some((p) => p.length > 1);

    const reading = (c, i) => {
      const s = plain(c);
      const { deep, wide, unit, usual, hour, worded } = scale[i];
      const f = figures(c);
      if (!f) return render(c) + (unit && !WORD_UNIT.test(s) && DIGITS.test(s.slice(-1)) ? pad(unit) : '');
      const last = f.tokens.length - 1;
      const short = fraction(f.tokens[last]);

      // One figure more than its neighbours is a decimal whose point the print has lost ('9 2').
      const lost = usual > 0 && last === usual && !short;

      // A time short of a figure lacks its hour, unless it opens on the hour all the others share:
      // then the seconds are what it lacks ('7 27' under '7 26 13.2').
      const gap = last && hour && f.tokens[0] === hour ? Math.max(0, usual - 1 - last) : 0;
      const rest = Array.from({ length: gap }, (_, k) => '\u00a0' + '0'.repeat(wide[gap - 1 - k])).join('');
      const tail = gap
        ? pad(rest + deep)
        : deep.length > short.length && !lost
          ? pad(short ? deep.slice(short.length) : deep)
          : '';
      const mark = f.mark ? '<span class="rec-tab-hang">' + esc(f.mark) + '</span>' : '';

      // A mark closing a figure ('53.3ˢ' over '28.3') hangs clear of the digits. A cell with
      // placeholders keeps its text whole, since the marks may straddle its figures.
      if (s !== String(c).trim()) return render(c) + tail;
      if (worded && worded.length === last + 1 && !f.mark)
        return render(f.lead) + f.tokens.map((t, k) => esc(t) + pad(worded[k])).join(' ');
      const tokens = f.tokens.map((t, k) => {
        const size = t.replace(/[.,]\d*$/, '').length;
        const fill =
          !lost && (k || /[^\s+−–—-]\s$/.test(f.lead)) && size < wide[last + gap - k]
            ? pad('0'.repeat(wide[last + gap - k] - size))
            : '';
        return fill + esc(t);
      });
      return (
        (f.lead ? render(f.lead) + (/\s$/.test(f.lead) ? ' ' : '') : '') +
        tokens.join(' ') +
        mark +
        tail +
        (mark ? '' : pad(unit))
      );
    };

    const cell = (c, i) => {
      if (!number[i]) return render(c);
      const marks = units(plain(c));
      if (!marks) return MUTE.test(plain(c)) ? render(c) : reading(c, i);
      if (marks.length < 2) return render(c);
      const widths = unitWidths(rows, i, marks.length);
      const glyph = (m) => (/[ʰᵐˢᵈ]/.test(m) ? '<span class="rec-tab-mark">' + esc(m) + '</span>' : esc(m));
      return marks
        .map((m, k) =>
          k ? '<span class="rec-tab-unit" style="min-width:' + widths[k] + 'ch">' + glyph(m) + '</span>' : glyph(m)
        )
        .join(' ');
    };

    const grid = headGrid(orig.slice(titles.length, cut), run.slice(titles.length, cut));
    const blank = (r, c) => !grid[r][c];
    const holds = (c) => rows.some((r) => r[c]);
    const empty = (c) => grid.every((r) => !r[c]);

    // A head runs on over a blank neighbour that has a head of its own beneath, or that has
    // none at all and holds cells of the same kind. A row that stops short does not tell
    // which columns its heads stand over, and a name in the corner heads its own column alone.
    const reach = (r, c, taken) => {
      let n = 1;
      const beneath = (k) => grid.slice(r + 1).some((row) => row[k]);
      while (grid[r].length === width && c + n < width && blank(r, c + n) && !taken[c + n] && (c || beneath(0))) {
        const k = c + n;
        if (!beneath(k) && !(empty(k) && holds(k) && number[c] === number[k])) break;
        n++;
      }
      return n;
    };

    const opens = new Set();
    const headRows = () => {
      const taken = grid.map(() => []);
      return grid
        .map((row, r) => {
          let out = '';
          for (let c = 0; c < width; c++) {
            if (taken[r][c]) continue;
            const text = row[c] || '';
            const cols = text ? reach(r, c, taken[r]) : 1;
            let deep = 1;
            const span = Array.from({ length: cols }, (_, k) => c + k);
            while (text && r + deep < grid.length && span.every((k) => blank(r + deep, k))) deep++;
            for (let d = 0; d < deep; d++) span.forEach((k) => (taken[r + d][k] = true));
            const parted = cols > 1 && r + deep < grid.length;
            if (cols > 1 && (parted || number[c])) opens.add(c);
            const stub = !c && width > 3;
            out += tag(
              'th',
              [
                number[c] && 'rec-tab-num',
                cols > 1 && (parted || number[c]) && 'rec-tab-span',
                parted && 'rec-tab-over',
                ems(plain(text)) <= HEAD_ONE_LINE && 'rec-tab-short',
                stub && 'rec-tab-stub',
              ],
              spanning(cols + (c ? 0 : twin ? 1 : 0), deep),
              text ? cell(text, c) : ''
            );
          }
          return '<tr>' + out + '</tr>';
        })
        .join('');
    };
    const thead = heads.length ? headRows() : '';

    // A ditto the translation writes out ('same') is known by the mark in the source's cell.
    const ditto = (c, i, k) => c && (MUTE.test(plain(c)) || (k >= 0 && MUTE.test(plain((orig[cut + k] || [])[i]))));
    const td = (c, i, cls, attrs, k) =>
      tag(
        'td',
        [
          prose[i] && 'rec-tab-prose',
          number[i] && 'rec-tab-num',
          number[i] && ditto(c, i, k) && 'rec-tab-mute',
          opens.has(i) && 'rec-tab-lead',
          cls,
        ],
        attrs,
        cell(c || '', i)
      );

    // The columns under a mean's head: the head's own and those its blank neighbours leave it.
    const mean = () => {
      const head = (source && heads.length && source[titles.length]) || [];
      const at = head.findIndex((c) => MEAN.test(plain(c)));
      let end = at + 1;
      while (at >= 0 && end < head.length && !head[end] && number[end]) end++;
      return at < 0 ? [] : head.map((_, i) => i).slice(at, end);
    };
    const means = mean();

    // One value lettered in the margin against every row (the magnitude of all places).
    const margin = heads.length && rows.length > 2 && !rows[0][0] && rows.filter((r) => r[0]).length === 1;

    // The first column's cells: a shared name spans its rows, a name of its own both columns.
    const stub = (k) => {
      const cls = width > 3 && 'rec-tab-stub';
      if (margin) {
        const held = rows.find((r) => r[0]);
        return k ? '' : td(held[0], 0, 'rec-tab-margin', spanning(1, rows.length));
      }
      if (!twin) return td(rows[k][0], 0, cls);
      const [name, item] = stubs[k];
      if (item === undefined) return tag('td', [cls], ' colspan="2"', render(name));
      const same = (j) => j >= 0 && j < stubs.length && stubs[j].length > 1 && stubs[j][0] === name;
      let n = 1;
      while (same(k + n)) n++;
      const first = same(k - 1) ? '' : tag('td', [cls], spanning(1, n), render(name));
      return first + tag('td', ['rec-tab-item', cls && 'rec-tab-stub2'], '', render(item));
    };

    // A mean printed once against a braced group of rows stands at the middle of the group.
    const group = (from, to) => {
      const list = rows.slice(from, to);
      const held = list.filter((r) => means.some((i) => r[i]));
      const at = list.length > 1 && held.length === 1 ? means : [];
      return list
        .map((r, k) => {
          const opensGroup =
            twin && from + k > 0 && (stubs[from + k].length < 2 || stubs[from + k][0] !== stubs[from + k - 1][0]);
          const tds = r.map((c, i) => {
            if (!i) return stub(from + k);
            if (!at.includes(i)) return td(c, i, '', '', from + k);
            const name = 'rec-tab-mean' + (i === at[0] ? ' rec-tab-brace' : '');
            return k ? '' : td(held[0][i], i, name, spanning(1, list.length));
          });
          return tag('tr', [opensGroup && 'rec-tab-part'], '', tds.join(''));
        })
        .join('');
    };

    const body = () => {
      const starts = rows.map((r, k) => (isSection(r) ? k : -1)).filter((k) => k >= 0);
      if (!starts.length) return group(0, rows.length);
      const section = (r) =>
        '<tr class="rec-tab-sec"><td colspan="' +
        (width + (twin ? 1 : 0)) +
        '"><span class="rec-tab-keep">' +
        render(r[0]) +
        '</span></td></tr>';
      return (
        group(0, starts[0]) +
        starts.map((k, n) => section(rows[k]) + group(k + 1, starts[n + 1] || rows.length)).join('')
      );
    };

    const title = ([name, value]) =>
      '<tr class="rec-tab-title"><th class="rec-tab-stub">' +
      render(name) +
      '</th><th colspan="' +
      (width - 1 + (twin ? 1 : 0)) +
      '">' +
      '<span class="rec-tab-keep">' +
      render(value) +
      '</span></th></tr>';

    return (
      '<div class="rec-tabwrap"><table class="rec-tab">' +
      (thead ? '<thead>' + run.slice(0, titles.length).map(title).join('') + thead + '</thead>' : '') +
      '<tbody>' +
      body() +
      '</tbody></table></div>'
    );
  };

  // `source` holds the same rows in the original, or null where the two do not correspond.
  const html = (run, render, source) => {
    const starts = tableStarts(source || run);
    return starts
      .map((from, n) => oneTable(run.slice(from, starts[n + 1]), render, source && source.slice(from, starts[n + 1])))
      .join('');
  };

  // Once a table is scrolled sideways its row names stay put on a ground of their own; the
  // second column of names needs the width of the first.
  if (typeof document !== 'undefined')
    document.addEventListener(
      'scroll',
      ({ target }) => {
        if (!target.classList || !target.classList.contains('rec-tabwrap')) return;
        const name =
          target.querySelector('tbody .rec-tab-stub:not([colspan])') || target.querySelector('.rec-tab-stub');
        if (name) target.style.setProperty('--stub-w', name.offsetWidth + 'px');
        target.classList.toggle('is-scrolled', target.scrollLeft > 0);
      },
      { capture: true, passive: true }
    );

  return { isRow, isKey, cells, html, tableStarts, tableParts };
})();
if (typeof window !== 'undefined') window.RecTable = RecTable;
