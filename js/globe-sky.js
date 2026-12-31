/**
 * globe-sky.js — the sky behind the globe at the time shown, from inside, on gold-flecked paper.
 *
 * Public API, cam from GlobeInk.camera, marks from js/sky-marks.js or null:
 *   GlobeSky.paint(canvas, cam, date, marks, pose), pose: {turn: degrees about the pole, shrink}
 *   GlobeSky.places(…the same) → [{x, y, r, k, tail}] of what is ringed, k times its own size,
 *     tail six [x, y] along a comet's, from the head on; null where part of it is out of sight
 *   GlobeSky.things() → [{kind, x, y, r, …}] of what was last painted, the topmost last
 *   GlobeSky.ringed() → [{x, y, r, k}] of the rings last placed, null for one out of sight
 *   GlobeSky.spin(date) → degrees the sphere has turned at that time
 */

const GlobeSky = (() => {
  'use strict';

  const RAD = Math.PI / 180;
  const TURN = 2 * Math.PI;
  const CELL = 10; // degrees between threads
  const GAP = 0.45; // degrees by which a thread stops short of one passing over it
  const BITS = 4; // chords to a cell's side
  const REACH = 104 * RAD; // angle from the line of sight at the frame's corner

  const clamp = (lo, hi, x) => Math.max(lo, Math.min(hi, x));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  function vec(lat, lng) {
    const c = Math.cos(lat * RAD);
    return [c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD)];
  }

  // The same scatter on every visit.
  function random(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Each of these is made once, when the globe is first opened.
  const once = (make) => {
    let made = null;
    return () => (made = made || make());
  };

  // ---- Paper ----

  // A seamless tile: tint, blotches, the laid and chain lines of the mould, fibres.
  const paper = once(() => {
    const N = 640;
    const tile = document.createElement('canvas');
    tile.width = tile.height = N;
    const g = tile.getContext('2d');
    const rnd = random(7);
    const tiled = (reach, draw) => {
      const x = rnd() * N,
        y = rnd() * N;
      for (const dx of [-N, 0, N]) {
        for (const dy of [-N, 0, N]) {
          if (Math.abs(x + dx - N / 2) > N / 2 + reach || Math.abs(y + dy - N / 2) > N / 2 + reach) continue;
          g.save();
          g.translate(x + dx, y + dy);
          draw();
          g.restore();
        }
      }
    };

    g.fillStyle = 'rgba(214, 180, 118, 0.13)';
    g.fillRect(0, 0, N, N);
    for (let i = 0; i < 46; i++) {
      const r = 50 + rnd() * 120,
        dark = rnd() < 0.55,
        alpha = (0.03 + rnd() * 0.035) * (dark ? 1 : 4);
      const ink = dark ? '122, 98, 58' : '255, 253, 246';
      tiled(r, () => {
        const blot = g.createRadialGradient(0, 0, 0, 0, 0, r);
        blot.addColorStop(0, `rgba(${ink}, ${alpha})`);
        blot.addColorStop(1, `rgba(${ink}, 0)`);
        g.fillStyle = blot;
        g.fillRect(-r, -r, 2 * r, 2 * r);
      });
    }

    for (let y = 0; y < N; y += 4) {
      g.fillStyle = `rgba(96, 78, 48, ${0.03 + rnd() * 0.035})`;
      g.fillRect(0, y, N, 1);
    }
    g.fillStyle = 'rgba(96, 78, 48, 0.07)';
    for (let x = 40; x < N; x += 80) g.fillRect(x, 0, 1, N);

    for (let i = 0; i < 230; i++) {
      const long = 5 + rnd() * 17,
        turn = rnd() * Math.PI,
        bow = (rnd() - 0.5) * long,
        tail = (rnd() - 0.5) * long * 0.7;
      const light = rnd() < 0.45,
        alpha = 0.08 + rnd() * 0.12,
        width = 0.4 + rnd() * 0.5;
      tiled(long, () => {
        g.rotate(turn);
        g.strokeStyle = light ? `rgba(255, 254, 248, ${alpha * 2})` : `rgba(104, 82, 48, ${alpha})`;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(-long / 2, 0);
        g.quadraticCurveTo(0, bow, long / 2, tail);
        g.stroke();
      });
    }
    return tile;
  });

  // ---- The Weave ----

  // Toward the poles only every third meridian goes on.
  const crosses = (i, j) => Math.abs(j) <= 7 || i % 3 === 0;
  const warpOver = (i, j) => (i + j) % 2 === 0;

  // Threads as runs of unit vectors, one run to a cell's side: {warp, weft}, each split into
  // fine threads and the bolder ones every 30°.
  const weave = once(() => {
    const out = { warp: [[], []], weft: [[], []] };
    const run = (from, to, at) => {
      const pts = [];
      for (let k = 0; k <= BITS; k++) pts.push(...at(from + ((to - from) * k) / BITS));
      return Float64Array.from(pts);
    };
    for (let i = 0; i < 36; i++) {
      for (let j = -9; j < 9; j++) {
        if (!crosses(i, j) || !crosses(i, j + 1)) continue;
        const a = j * CELL + (j > -9 && !warpOver(i, j) ? GAP : 0),
          b = (j + 1) * CELL - (j < 8 && !warpOver(i, j + 1) ? GAP : 0);
        out.warp[i % 3 ? 0 : 1].push(run(a, b, (lat) => vec(lat, i * CELL)));
      }
    }
    for (let j = -8; j <= 8; j++) {
      const gap = GAP / Math.cos(j * CELL * RAD);
      for (let i = 0; i < 36; i++) {
        const next = (i + 1) % 36;
        const a = i * CELL + (crosses(i, j) && warpOver(i, j) ? gap : 0),
          b = (i + 1) * CELL - (crosses(next, j) && warpOver(next, j) ? gap : 0);
        out.weft[j % 3 ? 0 : 1].push(run(a, b, (lng) => vec(j * CELL, lng)));
      }
    }
    return out;
  });

  // ---- Gold Leaf ----

  // The Milky Way's north pole and its centre, J2000.
  const GALACTIC_POLE = vec(27.13, 192.86);
  const GALACTIC_CENTRE = vec(-28.94, 266.4);

  // Galactic latitude and longitude, degrees → J2000.
  function galactic(lat, lng) {
    const p = GALACTIC_POLE,
      c = GALACTIC_CENTRE;
    const side = [p[1] * c[2] - p[2] * c[1], p[2] * c[0] - p[0] * c[2], p[0] * c[1] - p[1] * c[0]];
    const g = vec(lat, lng);
    return p.map((v, k) => g[0] * c[k] + g[1] * side[k] + g[2] * v);
  }

  const FLAKES = 6400;
  const NARROW = 560; // px, a frame with room for half the leaf and one instrument
  const TINTS = 4;
  const SHADES = [0.45, 0.65, 0.88];

  // Flakes grouped by tint and shade, a group to one fill: [{tint, alpha, at, shapes}], at being
  // x,y,z after x,y,z. Four in five lie in a band about the galactic equator, the rest anywhere.
  const leaf = once(() => {
    const rnd = random(29);
    const groups = [];
    for (let tint = 0; tint < TINTS; tint++)
      for (const alpha of SHADES) groups.push({ tint, alpha, at: [], shapes: [] });
    for (let i = 0; i < FLAKES; i++) {
      const turn = rnd() * 360;
      const b = i % 5 ? (rnd() + rnd() + rnd() - 1.5) * 19 : Math.asin(rnd() * 2 - 1) / RAD;
      const v = galactic(b, turn);
      const large = rnd() < 0.045;
      const size = large ? 3.5 + rnd() * 4 : 0.6 + rnd() * rnd() * 2.6;
      const corners = large ? 5 : 4;
      const shape = [];
      for (let k = 0; k < corners; k++) {
        const t = ((k + rnd() * 0.7) / corners) * TURN,
          r = size * (0.55 + rnd() * 0.6);
        shape.push(r * Math.cos(t), r * Math.sin(t));
      }
      const tone = rnd();
      const tint = tone < 0.6 ? 0 : tone < 0.88 ? 1 : tone < 0.95 ? 2 : 3;
      const group = groups[tint * SHADES.length + Math.floor(rnd() * SHADES.length)];
      group.at.push(...v);
      group.shapes.push(shape);
    }
    return groups;
  });

  // ---- Where The Sky Stands ----

  // The whole sky is drawn in the equator and equinox of the date. The axes of J2000 in it:
  function axesOfDate(time) {
    const toDate = Astronomy.Rotation_EQJ_EQD(time);
    return [0, 1, 2].map((k) => {
      const v = Astronomy.RotateVector(toDate, new Astronomy.Vector(+(k === 0), +(k === 1), +(k === 2), time));
      return [v.x, v.y, v.z];
    });
  }

  const tiltOf = (time) => (23.4393 - (0.013 * time.tt) / 36525) * RAD;

  function ecliptic(tilt) {
    const pts = [];
    for (let l = 0; l <= 360; l += 3) {
      const y = Math.sin(l * RAD);
      pts.push(Math.cos(l * RAD), y * Math.cos(tilt), y * Math.sin(tilt));
    }
    return pts;
  }

  const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const SUN_AU = 695700 / 149597870.7; // radius of the Sun

  // From over the turning Earth to the sky.
  function turned([x, y, z], angle) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    return [x * c - y * s, y * c + x * s, z];
  }

  // Everything that hangs on the time, kept while the time stands still.
  let _sky = null;
  function skyAt(date) {
    const key = +date + (EphemCorrect.at(date) ? 'c' : '');
    if (_sky && _sky.key === key) return _sky;
    const time = Astronomy.MakeTime(date);
    const spin = Astronomy.SiderealTime(time) * 15 * RAD;
    const above = (body) => {
      const at = EphemCorrect.subPoint(body, date);
      return turned(vec(at.lat, at.lng), spin);
    };
    const axes = axesOfDate(time),
      tilt = tiltOf(time);
    const far = (body) => EphemCorrect.subPoint(body, date).distAU;
    const sunFar = far('Sun');
    _sky = {
      key,
      spin,
      axes,
      path: ecliptic(tilt),
      sun: above('Sun'),
      moon: above('Moon'),
      planets: PLANETS.map(above),
      nearer: PLANETS.map((body) => far(body) < sunFar), // than the Sun, as at inferior conjunction
      sunRadius: Math.asin(SUN_AU / sunFar),
      magnitudes: PLANETS.map((body) => Astronomy.Illumination(body, time).mag),
      instruments: SITES.map((site) => laid(site, axes)),
    };
    return _sky;
  }

  // ---- Instruments ----

  const DISC = 6 * RAD; // radius of an instrument on the sphere
  const CLEAR = 1.26; // radii about one left bare

  // Each is drawn after an object that survives, with a pen on a plane, y up and the disc 1 in
  // radius: pen(points, kind), points being x,y after x,y. A kind is 'line' where none is given,
  // 'fine' for scales and detail, 'wash' for a tinted shape and 'dot' for a star.
  function arc(pen, r, x = 0, y = 0, from = 0, to = 360, kind) {
    const n = Math.max(6, Math.ceil(((to - from) / 6) * Math.min(1, 0.4 + r)));
    const points = [];
    for (let i = 0; i <= n; i++) {
      const t = (from + ((to - from) * i) / n) * RAD;
      points.push(x + r * Math.cos(t), y + r * Math.sin(t));
    }
    pen(points, kind);
  }

  const ring = (pen, r, y, kind) => arc(pen, r, 0, y, 0, 360, kind);

  // Marks across a scale between two radii, n to the circle.
  function scale(pen, n, inner, outer, y = 0, half = 0) {
    for (let i = 0; i < n; i++) {
      const c = Math.cos(((i + half) / n) * TURN),
        k = Math.sin(((i + half) / n) * TURN);
      pen([inner * c, y + inner * k, outer * c, y + outer * k], 'fine');
    }
  }

  function star(pen, x, y, r = 0.028) {
    const points = [];
    for (let i = 0; i <= 10; i++) points.push(x + r * Math.cos((i / 10) * TURN), y + r * Math.sin((i / 10) * TURN));
    pen(points, 'dot');
  }

  // From one point to another, bowed to the left by a share of the way.
  function bow(ax, ay, bx, by, bend) {
    const points = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        k = 4 * t * (1 - t) * bend;
      points.push(ax + (bx - ax) * t - (by - ay) * k, ay + (by - ay) * t + (bx - ax) * k);
    }
    return points;
  }

  // The portolan rose: eight winds, each a dart with one half inked, and the half-winds between,
  // closed in by the ring as on the charts of the 1500s. Only the lily of north stands outside.
  function rose(pen) {
    arc(pen, 1);
    arc(pen, 0.92, 0, 0, 0, 360, 'fine');
    scale(pen, 32, 0.92, 1);
    for (let i = 15; i >= 0; i--) {
      const c = Math.cos((i / 16) * TURN),
        s = Math.sin((i / 16) * TURN);
      const at = (x, y) => [x * c + y * s, y * c - x * s];
      if (i % 2) {
        pen([...at(-0.035, 0.3), ...at(0, 0.56), ...at(0.035, 0.3)], 'fine');
        continue;
      }
      const long = i % 4 ? 0.66 : 0.9,
        half = i % 4 ? 0.085 : 0.115;
      for (const side of [-1, 1]) {
        const dart = [...at(0, long), ...at(side * half, half), 0, 0, ...at(0, long)];
        pen(dart);
        if (side < 0) pen(dart, 'wash');
      }
    }
    pen([...bow(0, 1.03, 0, 1.24, 0.24), ...bow(0, 1.24, 0, 1.03, 0.24)], 'dot');
    for (const side of [-1, 1]) pen(bow(0, 1.04, side * 0.12, 1.12, side * -0.45));
  }

  // Trigrams from the north eastward in King Wen's order, each line from the centre out.
  const TRIGRAMS = ['010', '001', '100', '011', '101', '000', '110', '111'];

  // The geomancer's plate, the luopan: the twenty-four mountains in the outer band, the eight
  // trigrams, and in the pool of heaven a needle tinted at its south end.
  function plate(pen) {
    arc(pen, 1);
    for (const r of [0.86, 0.49]) arc(pen, r, 0, 0, 0, 360, 'fine');
    arc(pen, 0.3);
    scale(pen, 24, 0.86, 1, 0, 0.5);
    TRIGRAMS.forEach((lines, i) => {
      const c = Math.cos((i / 8) * TURN),
        s = Math.sin((i / 8) * TURN);
      const at = (x, y) => [x * c + y * s, y * c - x * s];
      [...lines].forEach((whole, k) => {
        const y = 0.575 + 0.1 * k;
        for (const [a, b] of whole === '1'
          ? [[-0.13, 0.13]]
          : [
              [-0.13, -0.033],
              [0.033, 0.13],
            ]) {
          pen([...at(a, y), ...at(b, y)]);
        }
      });
    });
    pen([0, 0.24, 0.04, 0, 0, -0.24, -0.04, 0, 0, 0.24]);
    pen([0.04, 0, 0, -0.24, -0.04, 0, 0.04, 0], 'wash');
  }

  // The front of a planispheric astrolabe, after al-Sahl al-Nisaburi's (Syria, 1180-1280,
  // Germanisches Nationalmuseum): scale of degrees, throne and ring, and the rete with its
  // ecliptic and star pointers. The ecliptic is where projection from the pole puts it.
  function astrolabe(pen) {
    const y = -0.2,
      capricorn = 0.68;
    ring(pen, 0.8, y);
    ring(pen, 0.7, y);
    scale(pen, 72, 0.76, 0.8, y);
    scale(pen, 36, 0.7, 0.76, y);
    ring(pen, 0.76, y, 'fine');
    const eclipticY = y + 0.285 * capricorn;
    ring(pen, 0.716 * capricorn, eclipticY);
    ring(pen, 0.62 * capricorn, eclipticY);
    scale(pen, 12, 0.62 * capricorn, 0.716 * capricorn, eclipticY);

    // The circle of the equator, on the plate behind the rete.
    ring(pen, 0.656 * capricorn, y, 'fine');
    pen([-capricorn, y, -0.44, y]);
    pen([0.44, y, capricorn, y]);
    for (const [ax, ay, bx, by, bend] of [
      [-0.56, -0.38, -0.36, -0.2, 0.3],
      [-0.42, -0.53, -0.24, -0.38, 0.3],
      [-0.16, -0.66, -0.06, -0.44, 0.3],
      [0.2, -0.65, 0.13, -0.42, -0.3],
      [0.45, -0.51, 0.28, -0.36, -0.3],
      [0.58, -0.35, 0.38, -0.2, -0.3],
      [-0.36, 0.17, -0.14, 0.12, -0.3],
      [0.36, 0.17, 0.16, 0.06, 0.3],
      [0.1, 0.39, 0.02, 0.2, 0.3],
    ]) {
      const leafShape = [...bow(ax, ay, bx, by, bend), ...bow(bx, by, ax, ay, -bend * 0.4)];
      pen(leafShape, 'wash');
      pen(leafShape, 'fine');
    }
    star(pen, 0, y, 0.035);
    ring(pen, 0.075, y);
    pen([...bow(-0.44, 0.47, -0.22, 0.7, -0.2), ...bow(-0.22, 0.7, 0, 0.86, 0.15)]);
    pen([...bow(0.44, 0.47, 0.22, 0.7, 0.2), ...bow(0.22, 0.7, 0, 0.86, -0.15)]);
    star(pen, 0, 0.73, 0.03);
    ring(pen, 0.12, 0.98);
    ring(pen, 0.085, 0.98, 'fine');
  }

  // The mariner's astrolabe of the Portuguese pilots, after the one found off Aveiro: an open
  // wheel, weighted below so that it hangs still in the wind, and an alidade with two vanes.
  function marinersAstrolabe(pen) {
    const y = -0.2;
    ring(pen, 0.8, y);
    ring(pen, 0.66, y);
    for (let a = 0; a <= 180; a += 7.5) {
      const c = Math.cos(a * RAD),
        k = Math.sin(a * RAD);
      pen([0.74 * c, y + 0.74 * k, 0.8 * c, y + 0.8 * k], 'fine');
    }
    for (const side of [-1, 1]) {
      pen([side * 0.05, y + 0.1, side * 0.05, y + 0.66]);
      pen([side * 0.1, y + 0.05, side * 0.66, y + 0.05]);
      pen([side * 0.1, y - 0.05, side * 0.66, y - 0.05]);
      pen(bow(side * 0.07, y - 0.09, side * 0.53, y - 0.4, side * 0.22));
    }
    const at = (a, b) => [0.73 * a - 0.68 * b, y + 0.68 * a + 0.73 * b];
    const rule = [-0.76, 0, -0.62, 0.045, 0.62, 0.045, 0.76, 0, 0.62, -0.045, -0.62, -0.045, -0.76, 0];
    const alidade = [];
    for (let i = 0; i < rule.length; i += 2) alidade.push(...at(rule[i], rule[i + 1]));
    pen(alidade);
    pen(alidade, 'wash');
    for (const a of [-0.4, 0.4])
      pen([...at(a - 0.03, 0.045), ...at(a - 0.03, 0.16), ...at(a + 0.03, 0.16), ...at(a + 0.03, 0.045)]);
    ring(pen, 0.085, y);
    pen([-0.07, 0.6, -0.05, 0.8, 0.05, 0.8, 0.07, 0.6]);
    ring(pen, 0.13, 0.93);
    ring(pen, 0.09, 0.93, 'fine');
  }

  // The planisphere from the library at Nineveh (British Museum K.8538): eight sectors, their
  // constellations in dots and lines. A sector and part of the rim are lost.
  function planisphere(pen) {
    arc(pen, 1, 0, 0, -278, 38);
    pen([0.79, 0.62, 0.66, 0.6, 0.6, 0.72, 0.44, 0.71, 0.38, 0.86, 0.2, 0.84, 0.14, 0.99]);
    for (let i = 0; i < 8; i++) {
      const c = Math.cos(i * 45 * RAD),
        k = Math.sin(i * 45 * RAD);
      const far = i === 1 ? 0.76 : 1;
      pen([0, 0, far * c, far * k]);
    }

    // One figure to a sector, counted from the north westward.
    for (const figure of [
      [-0.13, 0.5, -0.2, 0.82, -0.42, 0.66, -0.13, 0.5],
      [-0.42, 0.26, -0.66, 0.4, -0.86, 0.2],
      [-0.38, -0.12, -0.6, -0.2, -0.64, -0.42, -0.86, -0.3],
      [-0.12, -0.42, -0.3, -0.56, -0.16, -0.74, -0.34, -0.84],
      [0.14, -0.44, 0.24, -0.66, 0.46, -0.72],
      [0.12, 0.44, 0.22, 0.62, 0.38, 0.56],
    ]) {
      pen(figure, 'fine');
      for (let i = 0; i < figure.length; i += 2) star(pen, figure[i], figure[i + 1]);
    }
    for (const d of [0, 0.08, 0.16]) pen([0.42, 0.08 + d, 0.88, 0.1 + d * 1.5], 'fine');
  }

  // The sky disc of Nebra (Halle, about 1600 BC): Sun or full Moon, crescent, the Pleiades, an
  // arc of the horizon and the boat, each where the disc has it. Keep it on its side: upright,
  // two eyes and a smile look out of it.
  function skyDisc(upright) {
    const pen = (points, kind) =>
      upright(
        points.map((v, i) => (i % 2 ? points[i - 1] : -points[i + 1])),
        kind
      );
    arc(pen, 1);

    // The holes punched round its edge.
    for (let i = 0; i < 38; i++) peck(pen, 0.955 * Math.cos((i / 38) * TURN), 0.955 * Math.sin((i / 38) * TURN));
    arc(pen, 0.31, -0.29, 0.03);
    arc(pen, 0.31, -0.29, 0.03, 0, 360, 'wash');
    const crescent = [...bow(0.51, 0.4, 0.29, -0.37, 0.4), ...bow(0.29, -0.37, 0.51, 0.4, -0.16)];
    pen(crescent);
    pen(crescent, 'wash');
    arc(pen, 0.86, 0, 0, -41, 43);
    arc(pen, 0.91, 0, 0, -41, 43);
    for (const t of [-41, 43]) {
      const c = Math.cos(t * RAD),
        k = Math.sin(t * RAD);
      pen([0.86 * c, 0.86 * k, 0.91 * c, 0.91 * k]);
    }
    pen([...bow(-0.42, -0.5, 0.45, -0.7, -0.37), ...bow(0.45, -0.7, -0.42, -0.5, 0.27)]);
    const stars = [
      -3, 89, 21, 80, -47, 74, -15, 71, -63, 58, -31, 51, 58, 55, -66, 27, -83, 5, 21, 4, 44, 9, 17, -23, -68, -17, -70,
      -42, -42, -40, -11, -43, 14, -55, 44, -60, 66, -48, -50, -61, -23, -68, 24, -78,
    ];
    for (let i = 0; i < stars.length; i += 2) star(pen, stars[i] / 100, stars[i + 1] / 100);
    const pleiades = [5, 52, 21, 60, 30, 46, 6, 40, 16, 31, 18, 48, 29, 56];
    for (let i = 0; i < pleiades.length; i += 2) star(pen, pleiades[i] / 100, pleiades[i + 1] / 100);
  }

  function peck(pen, x, y) {
    pen([x - 0.016, y, x + 0.016, y], 'line');
  }

  // A mattang, the Marshall Islanders' chart of sticks for learning how islands bend the swell,
  // after one in the Library of Congress (2010586180).
  function stickChart(pen) {
    for (const stick of [
      [-90, 71, 95, 73],
      [95, 73, 88, -73],
      [88, -73, -93, -73],
      [-93, -73, -90, 71],
      [-42, 72, -50, -73],
      [1, 72, -2, -73],
      [51, 73, 43, -73],
      [-80, 32, 82, 37],
      [-76, -2, 79, -1],
      [-83, -38, 77, -35],
      [-93, -73, 95, 73],
      [-42, 72, -80, 32],
      [51, 73, 82, 37],
      [-83, -38, -50, -73],
      [77, -35, 43, -73],
    ]) {
      pen(stick.map((v) => v / 100));
    }

    // The bent sticks, for swells turned aside by the land.
    for (const [ax, ay, bx, by, bend] of [
      [-0.9, 0.71, 0.88, -0.73, 0.1],
      [-0.9, 0.71, 0.88, -0.73, -0.1],
      [-0.9, 0.71, -0.93, -0.73, 0.1],
      [0.95, 0.73, 0.88, -0.73, -0.1],
    ]) {
      pen(bow(ax, ay, bx, by, bend), 'fine');
    }

    // Lashings.
    for (const [x, y] of [
      [-90, 71],
      [95, 73],
      [88, -73],
      [-93, -73],
      [-1, -1],
      [-44, 34],
      [47, 35],
      [-49, -37],
      [45, -36],
    ]) {
      star(pen, x / 100, y / 100);
    }
  }

  // The pecked cross of Teotihuacan: two circles about a cross, in dots struck into floor or
  // rock. There the arms follow the city's streets; here they follow the sky's.
  function peckedCross(pen) {
    for (const [r, n] of [
      [0.52, 52],
      [0.74, 72],
    ]) {
      for (let i = 0; i < n; i++) {
        peck(pen, r * Math.cos(((i + 0.5) / n) * TURN), r * Math.sin(((i + 0.5) / n) * TURN));
      }
    }
    peck(pen, 0, 0);
    for (let i = 1; i <= 16; i++) {
      for (const [x, y] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        peck(pen, i * 0.064 * x, i * 0.064 * y);
      }
    }
  }

  // Where they lie, in galactic latitude and longitude: clear of the leaf and the ecliptic, and
  // spread so that most views show one or two. Each is then moved to the nearest crossing of
  // the threads, as roses sit on the crossings of a sea chart's lines, its top to the pole.
  const SITES = [
    [rose, 90, 0, 'rose'],
    [plate, -90, 0, 'plate'],
    [stickChart, 30, 60, 'stick_chart'],
    [planisphere, 30, 150, 'planisphere'],
    [astrolabe, 30, 270, 'astrolabe'],
    [skyDisc, -30, 90, 'sky_disc'],
    [peckedCross, -30, 210, 'pecked_cross'],
    [marinersAstrolabe, -30, 330, 'mariners_astrolabe'],
  ];

  // An instrument on the sphere of the date: {at, line, fine, wash, dot, bare}, runs of x,y,z.
  const _laid = new Map();
  function laid([draw, galacticLat, galacticLng, name], axes) {
    const j2000 = galactic(galacticLat, galacticLng);
    const v = [0, 1, 2].map((k) => axes.reduce((sum, axis, i) => sum + axis[k] * j2000[i], 0));
    const dec = Math.round(Math.asin(v[2]) / RAD / CELL) * CELL,
      ra = Math.round(Math.atan2(v[1], v[0]) / RAD / CELL) * CELL;
    const old = _laid.get(draw);
    if (old && old.dec === dec && old.ra === ra) return old;

    const at = vec(dec, ra);
    const north = vec(dec + 90, ra);
    const right = vec(0, ra - 90); // of north, for an eye at the centre
    const on = (x, y) => {
      const angle = Math.hypot(x, y) * DISC;
      const out = angle ? (Math.sin(angle) / angle) * DISC : 0;
      return at.map((a, i) => a * Math.cos(angle) + out * (x * right[i] + y * north[i]));
    };
    const it = { name, dec, ra, at, line: [], fine: [], wash: [], dot: [], bare: [] };
    draw((points, kind = 'line') => {
      const run = [];
      for (let i = 0; i < points.length; i += 2) run.push(...on(points[i], points[i + 1]));
      it[kind].push(run);
    });
    for (let i = 0; i < 60; i++) {
      it.bare.push(...on(CLEAR * Math.cos((i / 60) * TURN), CLEAR * Math.sin((i / 60) * TURN)));
    }
    _laid.set(draw, it);
    return it;
  }

  // ---- Sun, Moon And Planets ----

  // Five magnitudes, a hundredfold in light, are drawn as twice the width.
  const glintSize = (magnitude) => clamp(1.7, 5, 3 * Math.pow(2, -magnitude / 5));

  // A comet's tail on the canvas, [x, y] from the head on. A foreshortened one still shows which
  // way it points, and a long one keeps to the frame.
  function spineOf(canvas, sky, comet, place, shrink) {
    if (comet.faint) return [];
    const spine = comet.tail.map((v) => place(ofDate(sky, v)));
    if (spine.includes(null)) spine.length = spine.indexOf(null);
    if (spine.length < 2) return [];
    const most = clamp(130, 340, Math.min(canvas.clientWidth, canvas.clientHeight) * 0.42) * shrink;
    const [x0, y0] = spine[0],
      [x1, y1] = spine[spine.length - 1];
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    const k = clamp(34, most, long) / long;
    return spine.map(([x, y]) => [x0 + (x - x0) * k, y0 + (y - y0) * k]);
  }

  const _art = {};
  function art(name, again) {
    if (!_art[name]) {
      _art[name] = new Image();
      _art[name].onload = again;
      _art[name].src = `img/${name}-large.svg`;
    }
    return _art[name].complete && _art[name].naturalWidth ? _art[name] : null;
  }

  function drawSun(ctx, x, y, r, img, c) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const t = (i / 32) * TURN,
        out = i % 2 ? 1.42 : 1.75;
      ctx.moveTo(r * 1.18 * Math.cos(t), r * 1.18 * Math.sin(t));
      ctx.lineTo(r * out * Math.cos(t), r * out * Math.sin(t));
    }
    ctx.stroke();
    if (img) ctx.drawImage(img, -r, -r, 2 * r, 2 * r);
    ctx.restore();
  }

  // toSun: direction of the Sun on the canvas. elongation: angle between the two in the sky.
  function drawMoon(ctx, x, y, r, img, toSun, elongation) {
    ctx.save();
    ctx.translate(x, y);
    if (img) ctx.drawImage(img, -r, -r, 2 * r, 2 * r);

    // The artwork is drawn for the dark of a map's figure; on paper it needs light.
    ctx.fillStyle = 'rgba(255, 250, 234, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TURN);
    ctx.fill();

    const c = Math.cos(elongation);
    ctx.rotate(toSun);
    ctx.fillStyle = 'rgba(30, 32, 38, 0.74)';
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, true);
    ctx.ellipse(0, 0, r * Math.abs(c), r, 0, Math.PI / 2, -Math.PI / 2, c > 0);
    ctx.fill();

    // Copper in the Earth's shadow, whose edge and the Moon's meet 0.96° from its axis.
    const deep = clamp(0, 1, (0.96 - (Math.PI - elongation) / RAD) / 0.5);
    ctx.fillStyle = `rgba(168, 71, 46, ${0.62 * deep})`;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TURN);
    ctx.fill();
    ctx.strokeStyle = 'rgba(43, 42, 38, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // ---- A Comet's Path ----

  // Fainter and thinner the farther in time from the comet, a dot to every seventh day. The line is
  // laid in coats, each whole and shorter than the last, since one drawn piece by piece shows its
  // joints.
  const COAT = 3; // days by which a coat is shorter at either end
  function drawPath(ctx, sky, { track }, at, c) {
    const last = track[track.length - 1][0];
    const near = (day) => 1 - Math.abs(day) / last;
    const ink = (day) => 0.12 + 0.78 * near(day);
    const runs = [[]];
    for (const [day, v] of track) {
      const p = at(ofDate(sky, v));
      if (p) runs[runs.length - 1].push({ day, x: p[0], y: p[1] });
      else runs.push([]);
    }

    for (const run of runs) {
      run.forEach((it, i) => {
        const p = run[Math.max(0, i - 1)],
          q = run[Math.min(run.length - 1, i + 1)];
        const w = (0.5 + 0.5 * near(it.day)) / (Math.hypot(q.x - p.x, q.y - p.y) || 1);
        it.out = [w * (p.y - q.y), w * (q.x - p.x)];
      });
    }

    ctx.save();
    ctx.fillStyle = c.gold;
    for (let reach = last, laid = 0; reach > 0; reach -= COAT) {
      const whole = ink(reach - COAT / 2);
      ctx.globalAlpha = 1 - (1 - whole) / (1 - laid);
      laid = whole;
      for (const run of runs) {
        const part = run.filter(({ day }) => Math.abs(day) <= reach);
        ctx.beginPath();
        for (const { x, y, out } of part) ctx.lineTo(x + out[0], y + out[1]);
        for (const { x, y, out } of part.reverse()) ctx.lineTo(x - out[0], y - out[1]);
        ctx.fill();
      }
    }
    for (const { day, x, y } of runs.flat()) {
      if (!day || day % 7) continue;
      ctx.globalAlpha = ink(day);
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + near(day), 0, TURN);
      ctx.fill();
    }
    ctx.restore();
  }

  // A canvas over the ring, for the comet to lie on its waves. Empty unless there is one.
  function overlay(canvas, dpr) {
    const box = canvas.parentNode;
    const over = box.querySelector('.sky-over') || box.appendChild(document.createElement('canvas'));
    over.className = 'sky-over';
    if (over.width !== canvas.width) over.width = canvas.width;
    if (over.height !== canvas.height) over.height = canvas.height;
    const ctx = over.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    return ctx;
  }

  // ---- Painting ----

  const NEAR = 1.2; // depth at which a figure has its own size

  // Stereographic from the eye: circles stay circles and cells stay square to the edge. The sky
  // closes in a little as the globe takes shape. place(P, i) → [x, y] of the vector at P[i…], or
  // null behind the viewer.
  function chart(canvas, cam, sky, pose) {
    const { cx, cy } = cam;
    const corner = Math.hypot(canvas.clientWidth, canvas.clientHeight) / 2;
    const axes = [cam.e, cam.n, cam.u].map((v) => turned(v, sky.spin + pose.turn * RAD));
    const [e, n, u] = axes;
    const scale = (corner / Math.tan(REACH / 2)) * (1.3 - 0.3 * cam.round) * pose.shrink;
    const place = (P, i = 0) => {
      const depth = 1 - (P[i] * u[0] + P[i + 1] * u[1] + P[i + 2] * u[2]);
      if (depth < 0.3) return null;
      return [
        cx + (scale * (P[i] * e[0] + P[i + 1] * e[1] + P[i + 2] * e[2])) / depth,
        cy - (scale * (P[i] * n[0] + P[i + 1] * n[1] + P[i + 2] * n[2])) / depth,
      ];
    };

    // How a small figure lies on the sphere where the canvas has the point p: {x, y, k, turn}, k
    // times its size, its top turned to the celestial pole.
    const lie = (p) => {
      const a = (p[0] - cx) / scale,
        b = (cy - p[1]) / scale;
      const depth = 2 / (a * a + b * b + 1);
      const v = e.map((_, i) => depth * (a * e[i] + b * n[i]) + (1 - depth) * u[i]);
      const [x, y] = place(v.map((w, i) => w + 0.01 * ((i === 2) - v[2] * w))) || p;
      return { x: p[0], y: p[1], k: NEAR / depth, turn: Math.atan2(x - p[0], p[1] - y) };
    };

    // A circle on the sphere about v, its radius size px at NEAR, is one here too: {x, y, r, k}.
    const circle = (v, size) => {
      if (!place(v)) return null;
      const angle = (size * NEAR) / scale;
      const depth = Math.cos(angle) - dot(v, u);
      if (depth <= 0) return null;
      const r = (scale * Math.sin(angle)) / depth;
      return { x: cx + (scale * dot(v, e)) / depth, y: cy - (scale * dot(v, n)) / depth, r, k: r / size };
    };
    return { axes, scale, place, lie, circle };
  }

  // From the axes of J2000 to those of the date.
  const ofDate = (sky, v) => [0, 1, 2].map((k) => sky.axes.reduce((sum, axis, i) => sum + axis[k] * v[i], 0));

  // ---- What Is Ringed ----

  // Sizes hold at the depth NEAR.
  const RING = 27; // px, least radius of a ring
  const WIDE_RING = 34; // round a new star
  const TOGETHER = 76; // px, radius within which things share one ring
  const WIDEST = 150; // px, past which an asterism goes without

  // Radius of the Sun as drawn; the Moon is a little less.
  const sunSize = (canvas) => clamp(8, 14, Math.min(canvas.clientWidth, canvas.clientHeight) * 0.022);
  const MOON_SIZE = 0.92;

  const moonOf = (sky, marks) => (marks && marks.moon ? ofDate(sky, marks.moon) : sky.moon);

  // Where the marked things stand: [{kind, body, v, p}], v on the sphere of the date, p on the
  // canvas or null where unseen. Each is where it was, though another be drawn over it.
  function stand(sky, marks, place) {
    const moon = moonOf(sky, marks);
    const out = [];
    const add = (kind, v, body) => out.push({ kind, body, v, p: place(v) });
    for (const body of marks.bodies) {
      if (body === 'Moon') add('body', moon, body);
      else add('body', body === 'Sun' ? sky.sun : sky.planets[PLANETS.indexOf(body)], body);
    }
    marks.stars.forEach((v) => add('star', ofDate(sky, v)));
    if (marks.field) marks.field.forEach((v) => add('field', ofDate(sky, v)));
    if (marks.comet) add('comet', ofDate(sky, marks.comet.at));
    if (marks.nova) add('nova', ofDate(sky, marks.nova));
    return out;
  }

  // Middle of the smallest circle on the sphere round some vectors, approached by ever shorter
  // steps toward the farthest.
  function middleOf(vectors) {
    const unit = (v) => v.map((x) => x / Math.hypot(...v));
    if (vectors.length < 3) return unit([0, 1, 2].map((k) => vectors.reduce((sum, v) => sum + v[k], 0)));
    let mid = vectors[0];
    for (let i = 2; i < 200; i++) {
      const far = vectors.reduce((a, b) => (dot(b, mid) < dot(a, mid) ? b : a));
      mid = unit(mid.map((x, k) => x + (far[k] - x) / i));
    }
    return mid;
  }

  const apart = (a, b) => Math.acos(clamp(-1, 1, dot(a, b)));

  // The middle hangs on the sky and the marks alone, and a search for a pose asks for it often.
  let _held = null; // {sky, marks, mid}
  function middle(sky, marks, all) {
    if (!_held || _held.sky !== sky || _held.marks !== marks) {
      _held = { sky, marks, mid: middleOf(all.map((it) => it.v)) };
    }
    return _held.mid;
  }

  // The rings, each a circle on the sphere: [{x, y, r, k}], null for one out of sight. Turning the
  // globe changes neither how many there are nor how large they are on the sphere.
  function rings(sky, marks, all, { scale, circle }) {
    if (!all.length) return [];
    const mid = middle(sky, marks, all);
    const off = (it) => (apart(it.v, mid) * scale) / NEAR;
    const least = (it) => (it.kind === 'nova' ? WIDE_RING : RING);
    if (Math.max(...all.map(off)) <= (marks.field ? WIDEST : TOGETHER)) {
      const fits = all.map((it) => off(it) + (all.length > 1 ? 19 : 0) + (it.body === 'Moon' ? 12 : 0));
      return [circle(mid, Math.max(...all.map(least), ...fits))];
    }
    return marks.field ? [] : all.map((it) => circle(it.v, least(it)));
  }

  function places(canvas, cam, date, marks, pose) {
    const sky = skyAt(date);
    const view = chart(canvas, cam, sky, pose);
    const all = stand(sky, marks, view.place);
    if (!all.length || all.some((it) => !it.p)) return null;
    const spots = rings(sky, marks, all, view);
    if (spots.includes(null)) return null;
    if (spots.length !== 1) return spots;
    const spine = marks.comet ? spineOf(canvas, sky, marks.comet, view.place, pose.shrink) : [];
    const tail = spine.length ? [1, 2, 3, 4, 5, 6].map((i) => spine[Math.round((i / 6) * (spine.length - 1))]) : [];
    return [{ ...spots[0], tail }];
  }

  // Elements over the canvas, since only they move while the sky stands still. Each is made once
  // for its event and then only moved and scaled: made anew, it would close in from afar again.
  function placeRings(canvas, cam, date, marks, pose) {
    const box = canvas.parentNode;
    let spots = [];
    if (marks) {
      const sky = skyAt(date);
      const view = chart(canvas, cam, sky, pose);
      spots = rings(sky, marks, stand(sky, marks, view.place), view);
    }
    _ringed = spots;
    const wanted = spots.map((spot) => ({ kind: 'sky-ring', spot }));
    if (spots.length && marks.nova) wanted.unshift({ kind: 'sky-nova', spot: spots[0] });
    const event = marks && String(marks.key).split('@')[0]; // an eclipse's key ends in its time
    const old = [...box.querySelectorAll('.sky-mark')];
    const same = marks && old.length === wanted.length && old.every((el) => el.dataset.key === event);
    if (!same) old.forEach((el) => el.remove());
    wanted.forEach(({ kind, spot }, i) => {
      let el = same ? old[i] : null;
      if (!el) {
        el = document.createElement('div');
        el.className = 'sky-mark ' + kind;
        el.dataset.key = event;
        box.appendChild(el);
      }
      el.style.visibility = spot ? '' : 'hidden';
      if (!spot) return;
      const { x, y, r, k } = spot;
      if (!el.firstChild) {
        el.dataset.r = Math.round(r / k);
        el.innerHTML = kind === 'sky-nova' ? SkyFigures.nova() : SkyFigures.ring(+el.dataset.r);
      }
      const times = kind === 'sky-nova' ? k : r / el.dataset.r;
      el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${times.toFixed(4)})`;
    });
  }

  let _last = '';
  let _things = [];
  let _ringed = [];

  // Radius of a comet's head by its magnitude.
  const headSize = (magnitude) => clamp(7.5, 12.5, 12.5 - 0.8 * magnitude);

  function paint(canvas, cam, date, marks, pose) {
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    const key = [W, H, dpr, cam.limb, cam.round, ...cam.u, +date, marks && marks.key, pose.turn, pose.shrink].join();
    if (key === _last || !W) return;
    _last = key;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
    if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const over = overlay(canvas, dpr);
    const corner = Math.hypot(W, H) / 2;
    const filled = cam.limb > corner; // by the ground
    placeRings(canvas, cam, date, filled ? null : marks, pose);
    _things = [];
    const thing = (kind, [x, y], r, more) => _things.push({ kind, x, y, r, ...more });
    if (filled) return;
    const again = () => {
      _last = '';
      paint(canvas, cam, date, marks, pose);
    };

    const sky = skyAt(date);
    const { cx, cy } = cam;
    const { axes, scale, place: at, lie } = chart(canvas, cam, sky, pose);
    const [e, n, u] = axes;
    let x = 0,
      y = 0;
    const place = (P, i) => {
      const p = at(P, i);
      if (p) [x, y] = p;
      return !!p;
    };
    const seen = (v, margin) => place(v, 0) && x > -margin && x < W + margin && y > -margin && y < H + margin;

    const trace = (P) => {
      let down = false;
      for (let i = 0; i < P.length; i += 3) {
        if (!place(P, i)) down = false;
        else if (down) ctx.lineTo(x, y);
        else {
          ctx.moveTo(x, y);
          down = true;
        }
      }
    };

    const css = getComputedStyle(canvas);
    const color = (name) => css.getPropertyValue(name).trim();
    const c = {
      warp: color('--sky-warp'),
      weft: color('--sky-weft'),
      sun: color('--sky-sun'),
      solar: color('--solar'),
      gold: color('--sky-gold'),
      ink: color('--ink'),
      card: color('--card'),
      ground: color('--ground'),
    };
    const thread = (runs, ink, width, alpha) => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      runs.forEach(trace);
      ctx.stroke();
    };
    const threads = weave();
    thread(threads.warp[0], c.warp, 0.8, 0.18);
    thread(threads.weft[0], c.weft, 0.8, 0.18);
    thread(threads.warp[1], c.warp, 1.1, 0.26);
    thread(threads.weft[1], c.weft, 1.1, 0.26);

    // The flakes stay as they are: the camera's axes are turned into their frame instead.
    const [ex, ey, ez, nx, ny, nz, ux, uy, uz] = [e, n, u].flatMap((v) => sky.axes.map((axis) => dot(axis, v)));
    const tints = [c.gold, c.solar, c.warp, c.card];
    const narrow = W < NARROW;
    const every = narrow ? 2 : 1;
    for (const { tint, alpha, at, shapes } of leaf()) {
      ctx.fillStyle = tints[tint];
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i = 0, k = 0; k < shapes.length; i += 3 * every, k += every) {
        const depth = 1 - (at[i] * ux + at[i + 1] * uy + at[i + 2] * uz);
        if (depth < 0.3) continue;
        const fx = cx + (scale * (at[i] * ex + at[i + 1] * ey + at[i + 2] * ez)) / depth,
          fy = cy - (scale * (at[i] * nx + at[i + 1] * ny + at[i + 2] * nz)) / depth;
        if (fx < -8 || fx > W + 8 || fy < -8 || fy > H + 8 || Math.hypot(fx - cx, fy - cy) < cam.limb) continue;
        const shape = shapes[k];
        ctx.moveTo(fx + shape[0], fy + shape[1]);
        for (let j = 2; j < shape.length; j += 2) ctx.lineTo(fx + shape[j], fy + shape[j + 1]);
        ctx.closePath();
      }
      ctx.fill();
    }

    const { path } = sky;
    thread([path], c.sun, 1, 0.5);
    ctx.fillStyle = c.sun;
    ctx.beginPath();
    for (let i = 0; i < path.length - 3; i += 15) {
      if (!place(path, i)) continue;
      ctx.moveTo(x + 1.8, y);
      ctx.arc(x, y, 1.8, 0, TURN);
    }
    ctx.fill();

    let laidOut = 0;
    for (const { name, at: middle, line, fine, wash, dot: dots, bare } of sky.instruments) {
      if (!place(middle, 0) || x < -90 || x > W + 90 || y < -90 || y > H + 90) continue;
      if (Math.hypot(x - cx, y - cy) < cam.limb - 90) continue;
      if (narrow && laidOut++) break;
      thing('instrument', [x, y], (DISC * scale) / NEAR, { instrument: name });

      // Threads and leaf break off at an instrument, which lies on bare paper.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      trace(bare);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      thread(fine, c.ink, 0.5, 0.32);
      thread(line, c.ink, 0.8, 0.38);

      // One fill to a shape: shapes that touch, filled as one path, crash Chrome's GPU process,
      // and the canvases and the globe's ground go blank.
      ctx.fillStyle = c.ink;
      for (const [shapes, alpha] of [
        [wash, 0.2],
        [dots, 0.45],
      ]) {
        ctx.globalAlpha = alpha;
        for (const shape of shapes) {
          ctx.beginPath();
          trace(shape);
          ctx.fill();
        }
      }
    }

    // Clear air about the limb, so the globe hangs free of the chart.
    const air = ctx.createRadialGradient(cx, cy, cam.limb, cx, cy, cam.limb * 1.18);
    air.addColorStop(0, 'rgba(0, 0, 0, 1)');
    air.addColorStop(0.35, 'rgba(0, 0, 0, 0.7)');
    air.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = air;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    const size = sunSize(canvas);
    const stood = marks ? stand(sky, marks, at) : [];
    if (marks && marks.comet) {
      drawPath(ctx, sky, marks.comet, at, c);
      const spine = spineOf(canvas, sky, marks.comet, at, pose.shrink);
      const head = spine[0] || at(ofDate(sky, marks.comet.at));
      if (spine.length) SkyFigures.comet(over, spine, lie(head), headSize(marks.comet.magnitude), c);
      else if (head) SkyFigures.speck(over, lie(head), c);
      if (head && !spine.length) thing('comet', head, 10, { name: marks.name });
      for (const p of spine.slice(0, -1).reverse()) thing('comet', p, 14, { name: marks.name });
    }

    // The brightest first, being the largest, so that a lesser one before it still shows. One in
    // transit is a dark spot, as far from the middle of the Sun's figure as it was from the Sun's.
    const byLight = PLANETS.map((_, i) => i).sort((a, b) => sky.magnitudes[a] - sky.magnitudes[b]);
    const drawPlanets = (nearer) => {
      for (const i of byLight) {
        if (sky.nearer[i] !== nearer || !seen(sky.planets[i], 24)) continue;
        const body = PLANETS[i],
          p = [x, y];
        const off = apart(sky.planets[i], sky.sun) / sky.sunRadius;
        if (nearer && off < 1 && place(sky.sun, 0)) {
          const k = (off * size) / (Math.hypot(p[0] - x, p[1] - y) || 1);
          const r = body === 'Venus' ? 2.6 : 1.8;
          const spot = [x + k * (p[0] - x), y + k * (p[1] - y)];
          SkyFigures.spot(ctx, spot, r, c);
          thing('planet', spot, r + 4, { body });
          continue;
        }
        const pose = lie(p);
        SkyFigures.planet(ctx, body, pose, glintSize(sky.magnitudes[i]), c);
        thing('planet', p, 11 * pose.k, { body });
      }
      ctx.globalAlpha = 1;
    };
    drawPlanets(false);

    // The stars of an asterism are as large as the closest two leave room for.
    const field = stood.filter((it) => it.p && it.kind === 'field').map((it) => it.p);
    const gaps = field.flatMap((p, i) => field.slice(i + 1).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
    const small = clamp(0.2, 1.5, (Math.min(...gaps) - 2) / 2.4);
    for (const { kind, p } of stood) {
      if (p && kind === 'star') SkyFigures.star(ctx, lie(p), 2.6, c);
      if (p && kind === 'field') SkyFigures.star(ctx, lie(p), small, c);
      if (p && (kind === 'star' || kind === 'field')) thing(kind, p, 10, { ref: marks.ref });
      if (p && kind === 'nova') thing('nova', p, 24, { name: marks.name });
    }

    const { sun } = sky,
      moon = moonOf(sky, marks);
    if (seen(sun, 2 * size)) {
      drawSun(ctx, x, y, size, art('sun', again), c);
      thing('sun', [x, y], size);
    }
    drawPlanets(true);
    if (seen(moon, 2 * size)) {
      const mx = x,
        my = y;
      const along = dot(sun, moon);
      const near = moon.map((m, k) => m + 0.02 * (sun[k] - along * m));
      place(near, 0);
      const elongation = Math.acos(clamp(-1, 1, along));
      drawMoon(ctx, mx, my, size * MOON_SIZE, art('moon', again), Math.atan2(y - my, x - mx), elongation);
      thing('moon', [mx, my], size * MOON_SIZE);
    }

    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = ctx.createPattern(paper(), 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  const spin = (date) => Astronomy.SiderealTime(Astronomy.MakeTime(date)) * 15;

  return { paint, places, things: () => _things, ringed: () => _ringed, spin };
})();
window.GlobeSky = GlobeSky;
