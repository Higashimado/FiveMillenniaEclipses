/**
 * sky-marks.js — where in the sky the selected record's event stands.
 *
 * Places come from the ephemeris for the Moon and planets, from the orbits of
 * data/sky/comets.json for comets and from data/sky/new_stars.json for novae and supernovae. A
 * comet or guest star nobody has identified stands only in the asterism its source names.
 *
 * Public API: SkyMarks.load(), ahead of need; .of(event from Atlas.skyEvent) → marks or null.
 *   marks: {key, date, fixed, name, ref, bodies, moon, stars, comet, nova, field}, vectors unit
 *   x,y,z in J2000. name: designation. ref: of the star or asterism, for Atlas.starName.
 *   moon: as seen from the record's place, up to a degree from where it is otherwise.
 */

const SkyMarks = (() => {
  'use strict';

  const RAD = Math.PI / 180;
  const MU = 2.9591220828411951e-4; // of the Sun, au³/day²
  const LIGHT = 173.1446; // au a day
  const DAY_MS = 86400000;
  const J2000 = 2451545;
  const TRACK = 45; // days of a comet's path drawn before and after the day shown

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => v.map((x) => x / Math.hypot(...v));
  const clamp = (lo, hi, x) => Math.max(lo, Math.min(hi, x));
  const xyz = (v) => [v.x, v.y, v.z];

  function vec(ra, dec) {
    const c = Math.cos(dec * RAD);
    return [c * Math.cos(ra * RAD), c * Math.sin(ra * RAD), Math.sin(dec * RAD)];
  }

  // ---- Tables ----

  let _tables = null; // {comets, new_stars} once in
  let _asked = false;

  function tables() {
    if (!_asked) {
      _asked = true;
      const get = (name) => fetch(`data/sky/${name}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
      Promise.all([get('comets'), get('new_stars')])
        .then(([a, b]) => {
          _tables = { comets: a.comets, stars: b.new_stars };
          _memo = null;
          if (window.Globe) Globe.redraw();
        })
        .catch((e) => console.warn('[SkyMarks] data/sky unavailable:', e));
    }
    return _tables;
  }

  // Supernovae catalogued under the name of a variable star: those of 1572, 1604 and 1885.
  const SUPERNOVAE = ['B Cas', 'V843 Oph', 'S And'];

  // "comet", "nova" or "supernova", by its designation.
  function kindOf(name) {
    if (/^(?:[CDPX]|\d+P)\//.test(name)) return 'comet';
    return /^SN\b/.test(name) || SUPERNOVAE.includes(name) ? 'supernova' : 'nova';
  }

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
  const JOINTS = 24; // chords to a tail

  // Length of a tail in au, r from the Sun, by the formula of A. Kammerer (projectpluto.com,
  // update7b.htm), which he found within 30% for four comets in five. It turns back at -12.
  function tailLength(h, r) {
    const m = Math.max(-12, h + 10 * Math.log10(r));
    const full = 10 ** (2.1 - 0.19 * m - 0.0075 * m * m);
    return (full * (1 - 10 ** (-4 * r)) * (1 - 10 ** (-2 * r))) / AU;
  }

  // Tails point away from the Sun and trail behind the motion.
  function tailOf(o, date) {
    const { sun, geo } = cometAt(o, date);
    const before = cometAt(o, new Date(+date - DAY_MS)).sun;
    const long = tailLength(o.h ?? USUAL, Math.hypot(...sun));
    const out = unit(sun),
      back = unit(before.map((v, k) => v - sun[k]));
    const spine = [];
    for (let i = 0; i <= JOINTS; i++) {
      const f = i / JOINTS;
      spine.push(unit(geo.map((v, k) => v + long * (f * out[k] + 0.35 * f * f * back[k]))));
    }
    return spine;
  }

  function cometMarks(orbits, date) {
    const jd = Astronomy.MakeTime(date).tt + J2000;
    const o = orbits.reduce((a, b) => (Math.abs(b.tp - jd) < Math.abs(a.tp - jd) ? b : a));
    const track = [];
    for (let d = -TRACK; d <= TRACK; d++) track.push(unit(cometAt(o, new Date(+date + d * DAY_MS)).geo));
    return { at: track[TRACK], track, tail: tailOf(o, date) };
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

  // ---- Marks ----

  const starVec = ([ra, dec]) => vec(ra, dec);

  // The instant that stands for a date without its day: mid-month; and in a year, perihelion.
  function standIn({ year, month, day }, orbits) {
    const at = (m, d) => {
      const date = new Date(0);
      date.setUTCFullYear(year, m, d);
      date.setUTCHours(12, 0, 0, 0);
      return date;
    };
    if (day) return at(month - 1, day);
    if (month) return at(month - 1, 15);
    const mid = at(6, 1);
    if (!orbits) return mid;
    const jd = Astronomy.MakeTime(mid).tt + J2000;
    const off = orbits.map((o) => o.tp - jd).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
    return new Date(clamp(+at(0, 1), +at(11, 31), +mid + off * DAY_MS));
  }

  function build(ev) {
    const { key, name, ref } = ev;
    const none = { key, name, ref, bodies: [], moon: null, stars: [], comet: null, nova: null, field: null };
    if (ev.fixed) return { ...none, date: ev.fixed, fixed: true, bodies: ev.bodies };

    if (ev.name) {
      const t = tables();
      if (!t) return null;
      const orbits = t.comets[ev.name];
      const date = standIn(ev.when, orbits && orbits.length ? orbits : null);
      if (orbits && orbits.length) return { ...none, date, comet: cometMarks(orbits, date) };
      const place = t.stars[ev.name];
      if (place) return { ...none, date, nova: vec(place.ra, place.dec) };
    }

    const date = standIn(ev.when);
    if (ev.field) return { ...none, date, field: ev.field.map(starVec) };
    const bodies = ev.bodies.map((b) => BODIES[b]).filter(Boolean);
    if (!bodies.length || !ev.when.day) return null;
    const stars = ev.stars.map(starVec);
    if (bodies.length < 2 && !stars.length) return { ...none, date, bodies };
    const met = closest({ noon: date, lat: ev.lat, lng: ev.lng }, bodies, stars);
    return { ...none, date: met.date, bodies, moon: met.moon, stars: met.star ? [met.star] : [] };
  }

  let _memo = null;
  function of(ev) {
    if (!ev) return null;
    if (!_memo || _memo.key !== ev.key) _memo = { key: ev.key, marks: build(ev) };
    return _memo.marks;
  }

  return { of, load: tables, kindOf, cometAt };
})();
window.SkyMarks = SkyMarks;
