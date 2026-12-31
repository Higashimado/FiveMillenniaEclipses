/**
 * sky-marks.js — where in the sky the selected record's event stands.
 *
 * Comets have orbits and new stars places in data/sky; the unidentified, their asterism.
 *
 * Public API: SkyMarks.load() → a Promise; .events('comet' | 'guest') → the rows of its table;
 *   .named(kind, name) → those of one; .of(event from Atlas.skyEvent) → marks or null;
 *   .transitOn(noon, 'Mercury' | 'Venus') → the Date of mid-transit that day, or null.
 *   marks: {key, date, fixed, name, ref, bodies, moon, stars, comet, nova, field}, J2000
 *   comet: {at, track: [[day, vector]], tail, magnitude, faint}, faint if seen only by telescope
 *   ref: for Atlas.starName; moon: from the record's place, up to a degree off the usual
 */

const SkyMarks = (() => {
  'use strict';

  const RAD = Math.PI / 180;
  const MU = 2.9591220828411951e-4; // of the Sun, au³/day²
  const LIGHT = 173.1446; // au a day
  const DAY_MS = 86400000;
  const J2000 = 2451545;
  const TRACK = 45; // days of a comet's path drawn before and after the day shown
  const CHORD = 2; // degrees, the longest straight piece of a path or a tail
  const SAG = 0.03; // degrees, the most it may stray from the true curve

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => v.map((x) => x / Math.hypot(...v));
  const clamp = (lo, hi, x) => Math.max(lo, Math.min(hi, x));
  const xyz = (v) => [v.x, v.y, v.z];

  function vec(ra, dec) {
    const c = Math.cos(dec * RAD);
    return [c * Math.cos(ra * RAD), c * Math.sin(ra * RAD), Math.sin(dec * RAD)];
  }

  // ---- Tables ----

  let _tables = null; // {comets, stars, comet, guest, named} once in
  let _asked = null; // the Promise of them

  function load() {
    if (!_asked) {
      const get = (name) => fetch(`data/sky/${name}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
      _asked = Promise.all([get('comets'), get('new_stars')])
        .then(([a, b]) => {
          _tables = { comets: a.comets, stars: b.new_stars, named: new Map() };
          _tables.comet = byDate(cometEvents(a.comets));
          _tables.guest = byDate(starEvents(b.new_stars));
          for (const ev of [..._tables.comet, ..._tables.guest]) {
            const key = ev._kind + '|' + ev.name;
            if (!_tables.named.has(key)) _tables.named.set(key, []);
            _tables.named.get(key).push(ev);
          }
          _memo = null;
          if (window.Globe) Globe.redraw();
          if (window.Atlas) Atlas.eventArrived();
        })
        .catch((e) => console.warn('[SkyMarks] data/sky unavailable:', e));
    }
    return _asked;
  }

  function tables() {
    load();
    return _tables;
  }

  // A row: {key, date, name, also, magnitude, _kind, _full}; of a comet also {orbit, near, bright},
  // of a star {ra, dec}. A comet is dated by its perihelion, or where nobody has computed an orbit
  // by its designation, which gives the year and the half of a month in which it was found.
  function cometEvents(comets) {
    const rows = [];
    for (const [name, orbits] of Object.entries(comets)) {
      const row = { name, _kind: 'comet', _full: true };
      for (const o of orbits) {
        const date = new Date((o.tp - J2000) * DAY_MS + Date.UTC(2000, 0, 1, 12)).toISOString().split('T')[0];
        const [bright, magnitude] = o.bright || [];
        rows.push({ ...row, date, also: o.name, magnitude, orbit: o, near: o.near, bright });
      }
      const found = !orbits.length && /^\w+\/(\d+) ([A-HJ-Y])/.exec(name);
      if (!found) continue;
      const month = Math.floor('ABCDEFGHJKLMNOPQRSTUVWXY'.indexOf(found[2]) / 2) + 1;
      rows.push({ ...row, date: found[1].padStart(4, '0') + '-' + String(month).padStart(2, '0') });
    }
    return rows;
  }

  const starEvents = (stars) =>
    Object.entries(stars).flatMap(([name, { ra, dec, seen, name: also }]) =>
      seen.map(([date, magnitude]) => ({ date, name, also, magnitude, ra, dec, _kind: 'guest', _full: true }))
    );

  // Days from year 0 to a date, near enough to order dates and measure between them. The middle
  // stands for a month or a day that is missing.
  function dayNumber(date) {
    const [, y, m, d] = /^(-?\d+)(?:-(\d\d))?(?:-(\d\d))?$/.exec(date);
    return +y * 365.25 + (m ? (+m - 1) * 30.44 + (d ? +d : 15) : 182);
  }

  // `key` tells the second of two comets with one date from the first: those of November 1618.
  function byDate(rows) {
    rows.sort((a, b) => dayNumber(a.date) - dayNumber(b.date));
    rows.forEach((row, i) => {
      row.key = row.date + (i && rows[i - 1].date === row.date ? '-01' : '');
    });
    return rows;
  }

  const events = (kind) => (tables() || {})[kind] || [];
  const named = (kind, name) => (tables() && _tables.named.get(kind + '|' + starOf(name))) || [];

  // Two designations of one star: its records go by either, its row and its place by the second.
  const SAME_STAR = { 'SN 1572': 'B Cas', 'SN 1604': 'V843 Oph' };
  const starOf = (name) => SAME_STAR[name] || name;

  // Supernovae catalogued under the name of a variable star: those of 1572, 1604 and 1885.
  const SUPERNOVAE = ['B Cas', 'V843 Oph', 'S And'];

  // "comet", "nova" or "supernova", by its designation.
  function kindOf(name) {
    if (/^(?:[CDPX]|\d+P)\//.test(name)) return 'comet';
    return /^SN\b/.test(name) || SUPERNOVAE.includes(name) ? 'supernova' : 'nova';
  }

  // A comet as bright as a star of the first magnitude, or called great; that of 1106 has no orbit
  // to compute a magnitude from.
  const GREAT = 1;
  const isGreat = (row) => row.magnitude <= GREAT || /^Great/.test(row.also) || row.name === 'C/1106 C1';

  // Whether a row takes the brighter of the two figures of its kind.
  const isBright = (row) => (row._kind === 'comet' ? isGreat(row) : kindOf(row.name) === 'supernova');

  // ---- A Comet's Motion ----

  // Stumpff's functions c1, c2 and c3 carry one formula over ellipse, parabola and hyperbola.
  function stumpff(z) {
    if (Math.abs(z) < 0.01) {
      return [1 - z / 6 + (z * z) / 120, 1 / 2 - z / 24 + (z * z) / 720, 1 / 6 - z / 120 + (z * z) / 5040];
    }
    const r = Math.sqrt(Math.abs(z));
    const s = z > 0 ? Math.sin(r) : Math.sinh(r),
      c = z > 0 ? Math.cos(r) : Math.cosh(r);
    return [s / r, (1 - c) / z, (r - s) / (r * z)];
  }

  // Place from the Sun, au, so many days after perihelion, in ecliptic axes of J2000.
  function helio(o, days) {
    const alpha = (MU * (1 - o.e)) / o.q;

    // Days grow with s throughout, so the root is bracketed and then halved into.
    const daysAt = (s) => o.q * s + MU * o.e * s ** 3 * stumpff(alpha * s * s)[2];
    const goal = Math.abs(days);
    let hi = 1;
    while (daysAt(hi) < goal) hi *= 2;
    let lo = 0;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (daysAt(mid) < goal) lo = mid;
      else hi = mid;
    }
    const s = (Math.sign(days) * (lo + hi)) / 2;
    const [c1, c2] = stumpff(alpha * s * s);
    const x = o.q - MU * s * s * c2,
      y = s * c1 * Math.sqrt(MU * o.q * (1 + o.e));

    const [w, n, i] = [o.peri, o.node, o.i].map((a) => a * RAD);
    const along = x * Math.cos(w) - y * Math.sin(w),
      across = x * Math.sin(w) + y * Math.cos(w);
    return [
      along * Math.cos(n) - across * Math.sin(n) * Math.cos(i),
      along * Math.sin(n) + across * Math.cos(n) * Math.cos(i),
      across * Math.sin(i),
    ];
  }

  // As seen from the Earth: {sun, geo}, the comet from the Sun and from here, au, J2000 equator.
  function cometAt(o, date) {
    const time = Astronomy.MakeTime(date);
    const turn = Astronomy.Rotation_ECL_EQJ();
    const earth = xyz(Astronomy.HelioVector('Earth', time));
    let late = 0,
      sun = null,
      geo = null;
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = helio(o, time.tt + J2000 - o.tp - late);
      sun = xyz(Astronomy.RotateVector(turn, new Astronomy.Vector(x, y, z, time)));
      geo = sun.map((v, k) => v - earth[k]);
      late = Math.hypot(...geo) / LIGHT;
    }
    return { sun, geo };
  }

  const AU = 149.6; // million km
  const USUAL = 4; // absolute magnitude where none is on record
  const JOINTS = 48; // chords to a tail

  // Length of a tail in au, r from the Sun, by the formula of A. Kammerer (projectpluto.com,
  // update7b.htm), which he found within 30% for four comets in five. It turns back at -12.
  function tailLength(h, r) {
    const m = Math.max(-12, h + 10 * Math.log10(r));
    const full = 10 ** (2.1 - 0.19 * m - 0.0075 * m * m);
    return (full * (1 - 10 ** (-4 * r)) * (1 - 10 ** (-2 * r))) / AU;
  }

  // A curve on the sky, halved until its pieces are short and straight. Adds [t, vector] to `run`,
  // whose last entry is where it starts.
  function follow(run, at, to, least) {
    const reach = (from, a, to, b) => {
      const mid = (from + to) / 2;
      const m = at(mid);
      const long = apart(a, m) + apart(m, b);
      const sag = apart(m, unit(a.map((x, k) => x + b[k])));
      if (to - from > least && (long > CHORD || sag > SAG)) {
        reach(from, a, mid, m);
        reach(mid, m, to, b);
      } else run.push([to, b]);
    };
    reach(...run[run.length - 1], to, at(to));
  }

  // The same curve in `n` chords of one length.
  function evenly(run, n) {
    const way = [0];
    for (let i = 1; i < run.length; i++) way.push(way[i - 1] + apart(run[i - 1][1], run[i][1]));
    const all = way[way.length - 1];
    let i = 1;
    return Array.from({ length: n + 1 }, (_, j) => {
      const s = (all * j) / n;
      while (i < run.length - 1 && way[i] < s) i++;
      const t = clamp(0, 1, (s - way[i - 1]) / (way[i] - way[i - 1] || 1));
      return unit(run[i - 1][1].map((x, k) => x + t * (run[i][1][k] - x)));
    });
  }

  // Tails point away from the Sun and trail behind the motion. One that comes towards us covers
  // most of its way on the sky in a small share of its length, so its joints are set by the sky.
  function tailOf(o, date) {
    const { sun, geo } = cometAt(o, date);
    const before = cometAt(o, new Date(+date - DAY_MS)).sun;
    const long = tailLength(o.h ?? USUAL, Math.hypot(...sun));
    const out = unit(sun),
      back = unit(before.map((v, k) => v - sun[k]));
    const at = (f) => unit(geo.map((v, k) => v + long * (f * out[k] + 0.35 * f * f * back[k])));
    const run = [[0, at(0)]];
    for (let i = 1; i <= 8; i++) follow(run, at, i / 8, 0.0005);
    return evenly(run, JOINTS);
  }

  // The orbit of the return nearest to a date.
  function orbitAt(orbits, date) {
    const jd = Astronomy.MakeTime(date).tt + J2000;
    return orbits.reduce((a, b) => (Math.abs(b.tp - jd) < Math.abs(a.tp - jd) ? b : a));
  }

  const NAKED_EYE = 6.5; // the faintest magnitude it sees
  const TELESCOPE = 1609; // before it every comet was seen by eye

  const magnitudeOf = (o, { sun, geo }) =>
    (o.h ?? USUAL) + 5 * Math.log10(Math.hypot(...geo)) + 10 * Math.log10(Math.hypot(...sun));

  // A comet passes the Earth at ten degrees a day and rounds the Sun in hours, so a day is taken in
  // pieces.
  function trackOf(stood) {
    const track = [[-TRACK, stood(-TRACK)]];
    for (let d = -TRACK; d < TRACK; d++) follow(track, stood, d + 1, 0.01);
    return track;
  }

  function cometMarks(orbits, date) {
    const o = orbitAt(orbits, date);
    const stood = (day) => unit(cometAt(o, new Date(+date + day * DAY_MS)).geo);
    const track = trackOf(stood);
    const magnitude = magnitudeOf(o, cometAt(o, date));
    const faint = magnitude > NAKED_EYE && date.getUTCFullYear() >= TELESCOPE;
    return { at: stood(0), track, tail: tailOf(o, date), magnitude, faint };
  }

  // ---- The Hour Of A Close Approach ----

  const BODIES = {
    the_moon: 'Moon',
    moon: 'Moon',
    mercury: 'Mercury',
    venus: 'Venus',
    mars: 'Mars',
    jupiter: 'Jupiter',
    saturn: 'Saturn',
  };

  const apart = (a, b) => Math.acos(clamp(-1, 1, dot(a, b))) / RAD;

  // From the Earth's centre, or from the observer, whose vector is in au.
  function bodyAt(body, time, from) {
    const v = xyz(Astronomy.GeoVector(body, time, true));
    return unit(from ? v.map((x, k) => x - from[k]) : v);
  }

  // The moment of the local day at which the bodies stood closest to each other or to the star,
  // by night and above the horizon where the day has such a moment: {date, star, moon}.
  function closest({ noon, lat, lng }, bodies, stars) {
    let best = null;
    const from = +noon - ((lng || 0) / 360 + 0.5) * DAY_MS;
    for (let i = 0; i <= 48; i++) {
      const date = new Date(from + (i * DAY_MS) / 48);
      const time = Astronomy.MakeTime(date);
      const eye = lat == null ? null : xyz(Astronomy.ObserverVector(time, new Astronomy.Observer(lat, lng, 0), false));
      const at = bodies.map((b) => bodyAt(b, time, eye));
      let gap = 0,
        star = null;
      if (at.length > 1) {
        for (let a = 0; a < at.length; a++)
          for (let b = a + 1; b < at.length; b++) gap = Math.max(gap, apart(at[a], at[b]));
      } else if (stars.length) {
        star = stars.reduce((a, b) => (dot(b, at[0]) > dot(a, at[0]) ? b : a));
        gap = apart(star, at[0]);
      }
      if (eye) {
        const up = unit(eye);
        if (dot(bodyAt('Sun', time), up) > Math.sin(-6 * RAD)) gap += 1000;
        if (at.some((v) => dot(v, up) < 0)) gap += 500;
      }
      if (!best || gap < best.gap) best = { gap, date, star, moon: at[bodies.indexOf('Moon')] || null };
    }
    return best;
  }

  // The middle of the transit of Mercury or Venus on a day given by its noon, or null.
  function transitOn(noon, body) {
    if (body !== 'Mercury' && body !== 'Venus') return null;
    const { peak } = Astronomy.SearchTransit(body, new Date(+noon - DAY_MS));
    return Math.abs(peak.date - noon) < DAY_MS ? peak.date : null;
  }

  // ---- Marks ----

  const starVec = ([ra, dec]) => vec(ra, dec);

  // The instant that stands for a date without its day: for a comet, the day it stood nearest to
  // the asterism its source names; else mid-month; and in a year, perihelion.
  function standIn({ year, month, day }, orbits, field) {
    const at = (m, d) => {
      const date = new Date(0);
      date.setUTCFullYear(year, m, d);
      date.setUTCHours(12, 0, 0, 0);
      return date;
    };
    if (day) return at(month - 1, day);
    if (orbits && field) {
      // A lunar month runs over two civil ones, and the date names only one of them.
      return month
        ? nearest(orbits, field, at(month - 1, 1 - 15), at(month, 15))
        : nearest(orbits, field, at(0, 1), at(11, 31));
    }
    if (month) return at(month - 1, 15);
    const mid = at(6, 1);
    if (!orbits) return mid;
    const jd = Astronomy.MakeTime(mid).tt + J2000;
    const off = orbits.map((o) => o.tp - jd).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
    return new Date(clamp(+at(0, 1), +at(11, 31), +mid + off * DAY_MS));
  }

  // Of the days between two, the one on which the comet stood nearest to the middle of the stars,
  // looked for among those on which the eye could see it, where there are any.
  function nearest(orbits, field, from, to) {
    const mid = unit([0, 1, 2].map((k) => field.reduce((sum, s) => sum + starVec(s)[k], 0)));
    let best = null;
    for (let ms = +from; ms <= +to; ms += DAY_MS) {
      const date = new Date(ms);
      const o = orbitAt(orbits, date);
      const seen = cometAt(o, date);
      const off = apart(unit(seen.geo), mid) + (magnitudeOf(o, seen) > NAKED_EYE ? 360 : 0);
      if (!best || off < best.off) best = { off, date };
    }
    return best.date;
  }

  function build(ev) {
    const { key, name, ref } = ev;
    const none = { key, name, ref, bodies: [], moon: null, stars: [], comet: null, nova: null, field: null };
    if (ev.fixed) return { ...none, date: ev.fixed, fixed: true, bodies: ev.bodies };

    if (ev.name) {
      const t = tables();
      if (!t) return null;
      const orbits = t.comets[ev.name];
      const date = standIn(ev.when, orbits && orbits.length ? orbits : null, ev.field);
      if (orbits && orbits.length) return { ...none, date, comet: cometMarks(orbits, date) };
      const place = t.stars[starOf(ev.name)];
      if (place) return { ...none, date, nova: vec(place.ra, place.dec) };
    }

    const date = standIn(ev.when);
    if (ev.field) return { ...none, date, field: ev.field.map(starVec) };
    const bodies = ev.bodies.map((b) => BODIES[b]).filter(Boolean);
    if (!bodies.length || !ev.when.day) return null;
    const stars = ev.stars.map(starVec);
    if (bodies.length < 2 && !stars.length) return { ...none, date: transitOn(date, bodies[0]) || date, bodies };
    const met = closest({ noon: date, lat: ev.lat, lng: ev.lng }, bodies, stars);
    return { ...none, date: met.date, bodies, moon: met.moon, stars: met.star ? [met.star] : [] };
  }

  let _memo = null;
  function of(ev) {
    if (!ev) return null;
    if (!_memo || _memo.key !== ev.key) _memo = { key: ev.key, marks: build(ev) };
    return _memo.marks;
  }

  return { of, load, events, named, starOf, dayNumber, kindOf, isBright, cometAt, transitOn };
})();
window.SkyMarks = SkyMarks;
