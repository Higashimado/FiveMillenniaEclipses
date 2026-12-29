/**
 * envelope-ring.js — re-chain the umbral envelope's null-split fragments into closed rings.
 *
 * Public API: EnvelopeRing.{splitOnNull, asCompact, buildEnvelopeRings}.
 *
 * Why its own file rather than living inside eclipse.js: it must stay requirable as CJS,
 * so the chainer can be exercised outside a browser. Every other module here is a
 * `<script defer>` IIFE with no export and cannot be.
 *
 * Fragments are gated on ARC SPAN, never on point count. The curve data ships already
 * thinned by a Ramer-Douglas-Peucker pass, after which a straight 100° arc can survive on
 * two points while a noise sliver keeps four.
 */

const EnvelopeRing = (() => {
  'use strict';

  // Tuned constants, validated across the whole umbral-envelope catalogue; do not adjust.
  const MIN_FRAG_DEG = 0.35; // fragment arc-span threshold, in degrees of arc
  const MAX_JOIN_DEG = 15; // max allowed gap when chaining fragments
  const MIN_LOOP_SPAN = 1.0; // minimum arc-span for a finished loop to be accepted
  const COVER_MIN = 0.9; // a fill is ok only if loops cover ≥90% of total arc

  const POLAR_LAT = 75; // beyond it short steps turn the longitude far round
  const POLAR_STEP = 30; // longest longitude step left there, in degrees
  const HORIZON_NEAR = 2; // a limit cut off by the horizon ends this near its line
  const HORIZON_MAX = 45; // longer, and the file has lost the band's other limit
  const RAD = Math.PI / 180;

  const last = (a) => a[a.length - 1];

  // ---- Geometric Helpers ----

  function lngStep(p, q) {
    const d = Math.abs(p[1] - q[1]) % 360;
    return d > 180 ? 360 - d : d;
  }

  const bothPolar = (p, q) => Math.min(Math.abs(p[0]), Math.abs(q[0])) > POLAR_LAT && p[0] * q[0] > 0;

  function toVec([lat, lng]) {
    const c = Math.cos(lat * RAD);
    return [c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD)];
  }

  const toPoint = ([x, y, z]) => [Math.atan2(z, Math.hypot(x, y)) / RAD, Math.atan2(y, x) / RAD];

  function arcDeg(p, q) {
    const a = toVec(p),
      b = toVec(q);
    return (2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2))) / RAD;
  }

  // Distance in degrees: flat latitude and longitude, the metric the constants above were
  // tuned in, but a true arc between two polar points, where longitude says little.
  const gapDeg = (p, q) => (bothPolar(p, q) ? arcDeg(p, q) : Math.hypot(p[0] - q[0], lngStep(p, q)));

  function midpoint(p, q) {
    const a = toVec(p),
      b = toVec(q);
    return toPoint(a.map((x, i) => x + b[i]));
  }

  // Halve every long polar step along its great circle, so the longitudes go round the pole
  // on the side the line does. Past `depth` the line runs within metres of the pole itself.
  function followPole(chain) {
    const out = [chain[0]];
    const walk = (p, q, depth) => {
      if (depth && bothPolar(p, q) && lngStep(p, q) > POLAR_STEP) {
        const m = midpoint(p, q);
        walk(p, m, depth - 1);
        walk(m, q, depth - 1);
      } else out.push(q);
    };
    for (let i = 1; i < chain.length; i++) walk(chain[i - 1], chain[i], 16);
    return out;
  }

  const arcLength = (line) => line.slice(1).reduce((s, p, i) => s + arcDeg(line[i], p), 0);

  // Arc-length of a segment as sum of consecutive gapDeg values.
  function arcSpan(seg) {
    let s = 0;
    for (let i = 1; i < seg.length; i++) s += gapDeg(seg[i - 1], seg[i]);
    return s;
  }

  // Continuity-unwrap longitudes so the ring can be filled across the antimeridian.
  // Same rule as addPolyline / buildEnvelopeRing in eclipse.js.
  function unwrapLng(chain) {
    const ring = [];
    let prevLng = null;
    for (const p of chain) {
      let lng = (((p[1] % 360) + 540) % 360) - 180;
      if (prevLng !== null) {
        while (lng - prevLng > 180) lng -= 360;
        while (lng - prevLng < -180) lng += 360;
      }
      prevLng = lng;
      ring.push([p[0], lng]);
    }
    return ring;
  }

  // A closed chain as a polygon ring in unwrapped longitude, or null when latitude and
  // longitude cannot hold it. A chain round the pole ends a whole turn from its start: it is
  // opened at its vertex nearest the pole and closed along latitude 90, cap included.
  function ringOf(chain) {
    const ring = unwrapLng(followPole(chain.concat([chain[0]])));
    if (Math.abs(last(ring)[1] - ring[0][1]) < 180) {
      ring.pop();
      const lngs = ring.map((p) => p[1]);
      return Math.max(...lngs) - Math.min(...lngs) > 350 ? null : ring;
    }
    let top = 0;
    chain.forEach((p, i) => {
      if (Math.abs(p[0]) > Math.abs(chain[top][0])) top = i;
    });
    if (Math.abs(chain[top][0]) < POLAR_LAT) return null;
    const pole = Math.sign(chain[top][0]) * 90;
    const open = unwrapLng(followPole(chain.slice(top).concat(chain.slice(0, top + 1))));
    return open.concat([
      [pole, last(open)[1]],
      [pole, open[0][1]],
    ]);
  }

  // ---- Public Helpers ----

  // Split a curve at null sentinels — the build script inserts null between
  // contiguous segments when the source data has a real time gap.
  function splitOnNull(pts) {
    if (!pts || !pts.length) return [];
    const segs = [];
    let cur = [];
    for (const p of pts) {
      if (p == null) {
        if (cur.length >= 2) segs.push(cur);
        cur = [];
      } else {
        cur.push(p);
      }
    }
    if (cur.length >= 2) segs.push(cur);
    return segs;
  }

  // Convert a {t, lat, lng} object list to compact [lat, lng] arrays; array input passes through.
  function asCompact(pts) {
    if (!pts || !pts.length) return [];
    if (Array.isArray(pts[0])) return pts;
    return pts.map((p) => (p == null ? null : [p.lat, p.lng]));
  }

  // ---- Closing Along the Horizon ----

  // Lines joined end to end wherever two of them meet.
  function joinLines(parts) {
    const lines = parts.flatMap((p) => splitOnNull(asCompact(p)));
    const back = (l) => l.slice().reverse();
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const [a, b] = [lines[i], lines[j]];
        const fit = [
          [a, b],
          [a, back(b)],
          [back(a), b],
          [back(a), back(b)],
        ].find(([p, q]) => arcDeg(last(p), q[0]) < HORIZON_NEAR);
        if (!fit) continue;
        lines[i] = fit[0].concat(fit[1]);
        lines.splice(j, 1);
        j = i;
      }
    }
    return lines;
  }

  // The point of a line nearest p, its place along the line in vertices, and its distance.
  function footOn(line, p) {
    const t = toVec(p);
    let best = { off: Infinity };
    let a = toVec(line[0]);
    for (let i = 1; i < line.length; i++) {
      const b = toVec(line[i]);
      const d = b.map((x, k) => x - a[k]);
      const len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
      const u = Math.max(0, Math.min(1, d.reduce((s, x, k) => s + x * (t[k] - a[k]), 0) / len));
      const point = toPoint(a.map((x, k) => x + d[k] * u));
      const off = arcDeg(point, p);
      if (off < best.off) best = { off, point, at: i - 1 + u };
      a = b;
    }
    return best;
  }

  // The shorter way along a line from beside p to beside q, or null when either is off it
  // or the way is longer than the mouth of any band.
  function wayAlong(line, p, q) {
    const [a, b] = [footOn(line, p), footOn(line, q)];
    if (Math.max(a.off, b.off) > HORIZON_NEAR) return null;
    const [s, e] = a.at <= b.at ? [a, b] : [b, a];
    let way = [s.point, ...line.slice(Math.floor(s.at) + 1, Math.ceil(e.at)), e.point];
    if (arcDeg(line[0], last(line)) < HORIZON_NEAR) {
      const round = [
        s.point,
        ...line.slice(0, Math.ceil(s.at)).reverse(),
        ...line.slice(Math.floor(e.at) + 1).reverse(),
        e.point,
      ];
      if (arcLength(round) < arcLength(way)) way = round;
    }
    if (arcLength(way) > HORIZON_MAX) return null;
    return s === a ? way : way.reverse();
  }

  // Join open loops along the horizon, nearest ends first. Taking each loop alone would run
  // from one mouth of a two-limit band to the other and take in everything between.
  function closeOnHorizon(loops, lines) {
    const done = loops.filter((l) => gapDeg(l.pts[0], last(l.pts)) <= MAX_JOIN_DEG);
    let open = loops.filter((l) => !done.includes(l));
    while (open.length) {
      let best = null;
      for (let i = 0; i < open.length; i++) {
        for (let j = i; j < open.length; j++) {
          const tails = i === j ? [false] : [false, true];
          for (const turnA of tails) {
            for (const turnB of tails) {
              const a = turnA ? open[i].pts[0] : last(open[i].pts);
              const b = turnB ? last(open[j].pts) : open[j].pts[0];
              for (const line of lines) {
                const way = wayAlong(line, a, b);
                const len = way ? arcLength(way) : Infinity;
                if (len < (best ? best.len : Infinity)) best = { i, j, turnA, turnB, way, len };
              }
            }
          }
        }
      }
      if (!best) break;
      const { i, j, way } = best;
      const via = arcSpan(way);
      const a = best.turnA ? open[i].pts.slice().reverse() : open[i].pts;
      if (i === j) done.push({ pts: a.concat(way), via: open[i].via + via });
      const rest = open.filter((_, k) => k !== i && k !== j);
      if (i !== j) {
        const b = best.turnB ? open[j].pts.slice().reverse() : open[j].pts;
        const joined = { pts: a.concat(way, b), via: open[i].via + open[j].via + via };
        (gapDeg(joined.pts[0], last(joined.pts)) <= MAX_JOIN_DEG ? done : rest).push(joined);
      }
      open = rest;
    }
    return done.concat(open);
  }

  // ---- Main Export ----

  // Re-chain the umbral envelope into closed rings, longitude-unwrapped for polygon fill.
  // ok: a ring passed every gate and cover ≥ COVER_MIN. horizon: the curves of greatest
  // eclipse at sunrise and sunset, which bound a band where a limit is wanting.
  function buildEnvelopeRings(compactPts, horizon = []) {
    const result = { rings: [], raw: 0, dropped: 0, loops: 0, cover: 0, maxGapDeg: null, ok: false };

    // 1. Split at nulls and filter by arc-span (not point count).
    const allSegs = splitOnNull(compactPts);
    result.raw = allSegs.length;
    const segs = allSegs.filter((s) => arcSpan(s) >= MIN_FRAG_DEG);
    result.dropped = result.raw - segs.length;

    if (!segs.length) return result;

    // Total arc of the raw input (used to compute cover fraction).
    const totalArc = segs.reduce((acc, s) => acc + arcSpan(s), 0);

    // Sort descending by arc-span so we always start a new loop with the longest
    // unassigned fragment.
    segs.sort((a, b) => arcSpan(b) - arcSpan(a));

    const used = new Array(segs.length).fill(false);
    let loops = []; // via: how many degrees of pts run on the horizon

    // 2. Bidirectional greedy chaining. Repeat until no more fragments remain.
    for (let s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue;
      used[s0] = true;
      let chain = segs[s0].slice();

      // Probe both chain[0] (head) and chain[end] (tail) against every remaining
      // fragment's endpoints, then take the globally closest attachment: growing one
      // end only joins a fragment across a larger gap than necessary.
      let improved = true;
      while (improved) {
        improved = false;
        let bestI = -1,
          bestRev = false,
          bestHead = false,
          bestD = MAX_JOIN_DEG;
        const head = chain[0],
          tail = chain[chain.length - 1];
        for (let i = 0; i < segs.length; i++) {
          if (used[i]) continue;
          const seg = segs[i];
          const s0pt = seg[0],
            sNpt = seg[seg.length - 1];

          // Attach to tail (fwd / rev)
          const dTF = gapDeg(tail, s0pt),
            dTR = gapDeg(tail, sNpt);

          // Attach to head (fwd / rev)
          const dHF = gapDeg(head, sNpt),
            dHR = gapDeg(head, s0pt);
          if (dTF < bestD) {
            bestD = dTF;
            bestI = i;
            bestRev = false;
            bestHead = false;
          }
          if (dTR < bestD) {
            bestD = dTR;
            bestI = i;
            bestRev = true;
            bestHead = false;
          }
          if (dHF < bestD) {
            bestD = dHF;
            bestI = i;
            bestRev = false;
            bestHead = true;
          }
          if (dHR < bestD) {
            bestD = dHR;
            bestI = i;
            bestRev = true;
            bestHead = true;
          }
        }
        if (bestI < 0) break; // nothing reachable within MAX_JOIN_DEG → loop closes
        used[bestI] = true;
        improved = true;
        const piece = bestRev ? segs[bestI].slice().reverse() : segs[bestI];
        if (bestHead) {
          chain = piece.concat(chain);
        } else {
          chain = chain.concat(piece);
        }
      }
      loops.push({ pts: chain, via: 0 });
    }
    loops = closeOnHorizon(loops, joinLines(horizon));

    result.loops = loops.length;

    // 3. Validate and unwrap each loop.
    let coveredArc = 0;
    let maxGap = 0;
    for (const { pts: chain, via } of loops) {
      // Minimum length and arc-span gates.
      if (chain.length < 4) continue;
      const span = arcSpan(chain);
      if (span < MIN_LOOP_SPAN) continue;

      // Closure gap.
      const gap = gapDeg(chain[0], chain[chain.length - 1]);
      if (gap > MAX_JOIN_DEG) continue;

      const ring = ringOf(chain);
      if (!ring) continue;

      result.rings.push(ring);
      coveredArc += span - via;
      if (gap > maxGap) maxGap = gap;
    }

    result.cover = totalArc > 0 ? +(coveredArc / totalArc).toFixed(4) : 0;
    result.maxGapDeg = result.rings.length ? +maxGap.toFixed(2) : null;
    result.ok = result.rings.length > 0 && result.cover >= COVER_MIN;
    return result;
  }

  return { splitOnNull, asCompact, buildEnvelopeRings };
})();

// CJS footer — this module must stay requirable outside a browser.
if (typeof module !== 'undefined' && module.exports) module.exports = EnvelopeRing;

// Browser global.
if (typeof window !== 'undefined') window.EnvelopeRing = EnvelopeRing;
