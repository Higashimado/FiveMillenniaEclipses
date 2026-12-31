/**
 * sky-figures.js — stars, planets, comets and rings on the sky behind the globe, flat and without
 * outline, of a family with the Sun and Moon beside them.
 *
 * Public API, r the size, pose {x, y, k, turn} from js/globe-sky.js, c the site's colours:
 *   SkyFigures.planet(ctx, name, pose, r, c), SkyFigures.star(ctx, pose, r, c)
 *   SkyFigures.comet(ctx, spine, pose, r, c), spine [x, y] from the head on
 *   SkyFigures.speck(ctx, pose, c), a comet only a telescope showed
 *   SkyFigures.spot(ctx, [x, y], r, c), a planet before the Sun
 *   SkyFigures.ring(r), SkyFigures.nova() → SVG about the origin
 */

const SkyFigures = (() => {
  'use strict';

  const TURN = 2 * Math.PI;

  const at = (r, turn) => `${(r * Math.sin(turn * TURN)).toFixed(2)} ${(-r * Math.cos(turn * TURN)).toFixed(2)}`;

  // ---- Smoke ----

  // A seamless tile of soft clouds, pale and dark, as on smoked paper. The same each time.
  const TILE = 96;
  let _tile = null;
  function smokeTile() {
    if (_tile) return _tile;
    _tile = document.createElement('canvas');
    _tile.width = _tile.height = 2 * TILE;
    const g = _tile.getContext('2d');
    g.scale(2, 2);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 170; i++) {
      const x = rnd() * TILE,
        y = rnd() * TILE,
        r = 3.5 + 8 * rnd() ** 2;
      const [rgb, most] = i % 2 ? ['255, 250, 232', 0.42] : ['62, 40, 14', 0.22];
      const alpha = most * (0.4 + 0.6 * rnd());
      for (const dx of [-TILE, 0, TILE]) {
        for (const dy of [-TILE, 0, TILE]) {
          const cloud = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          cloud.addColorStop(0, `rgba(${rgb}, ${alpha})`);
          cloud.addColorStop(0.5, `rgba(${rgb}, ${alpha * 0.55})`);
          cloud.addColorStop(1, `rgba(${rgb}, 0)`);
          g.fillStyle = cloud;
          g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
        }
      }
    }
    return _tile;
  }

  // shift: which part of the tile lies at the origin.
  function smoke(ctx, shift = 0) {
    const pattern = ctx.createPattern(smokeTile(), 'repeat');
    pattern.setTransform(new DOMMatrix().translate(shift, shift).scale(0.5));
    return pattern;
  }

  function trace(ctx, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  // ---- Stars ----

  const PLAIN = 5; // px, the least R of a star with paler points and a heart

  // A star of n points, with short pale ones between them and a pale heart.
  function cut(ctx, { x, y, k, turn }, n, R, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(k, k);
    const points = (r, waist, off) => {
      const corner = (_, i) => {
        const t = ((i / 2 + off) / n) * TURN,
          far = i % 2 ? r * waist : r;
        return [far * Math.sin(t), -far * Math.cos(t)];
      };
      trace(ctx, Array.from({ length: 2 * n }, corner));
    };

    const fill = (style, alpha) => {
      ctx.fillStyle = style;
      ctx.globalAlpha = alpha;
      ctx.fill();
    };
    if (R >= PLAIN) {
      points(R * 0.67, 0.42, 0.5);
      fill(tint, 0.55);
    }
    points(R, R < PLAIN ? 0.42 : 0.34, 0);
    fill(tint, 1);
    fill(smoke(ctx, 7 * R), 0.35);
    if (R >= PLAIN) {
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.2, 0, TURN);
      fill('#FFF6DC', 0.7);
    }
    ctx.restore();
  }

  // Points and colour. The colours are those of the Chinese histories (Jupiter green-blue,
  // Mars red, Saturn yellow, Venus white, Mercury black) as pigments of the flakes.
  const PLANETS = {
    Venus: [8, (c) => c.gold],
    Jupiter: [6, (c) => c.warp],
    Saturn: [6, (c) => c.solar],
    Mars: [5, () => '#A85A40'],
    Mercury: [5, () => '#8A948F'],
  };

  function planet(ctx, name, pose, r, c) {
    const [n, tint] = PLANETS[name];
    cut(ctx, pose, n, 3.2 + r * 1.5, tint(c));
  }

  const star = (ctx, pose, r, c) => cut(ctx, pose, 5, 1.6 + r * 1.8, c.gold);

  function spot(ctx, [x, y], r, c) {
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TURN);
    ctx.fill();
  }

  // ---- Comet ----

  // A point a share f down the spine, w to its left. The direction turns evenly from joint to
  // joint: that of each chord would jump there.
  function beside(spine, f, w) {
    const last = spine.length - 1;
    const i = Math.min(last - 1, Math.floor(f * last)),
      t = f * last - i;
    const way = (j) => {
      const [ax, ay] = spine[Math.max(0, j - 1)],
        [bx, by] = spine[Math.min(last, j + 1)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      return [(bx - ax) / long, (by - ay) / long];
    };
    const mix = (a, b) => a.map((v, k) => v + (b[k] - v) * t);
    const [x, y] = mix(spine[i], spine[i + 1]);
    const [dx, dy] = mix(way(i), way(i + 1));
    return [x - dy * w, y + dx * w];
  }

  const along = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  // After the comet of 1066 on the Bayeux Tapestry: a star with a tail in bands that widen, deep
  // and pale by turns, each ending in a tongue of flame.
  function comet(ctx, spine, pose, r, c) {
    const [x0, y0] = spine[0],
      [x1, y1] = spine[spine.length - 1];
    const spread = Math.min(46, Math.max(11, Math.hypot(x1 - x0, y1 - y0) * 0.17));
    const w = (side, f) => side * (5 * pose.k + spread * f);
    const edge = (side, to) => along(40, (f) => beside(spine, f * to, w(side, f * to)));
    ctx.save();
    const clouds = smoke(ctx);
    for (let i = 0; i < 5; i++) {
      const deep = i % 2 === 0,
        middle = (2 * i + 1) / 5 - 1;
      const reach = (deep ? 1 : 0.9) - 0.1 * middle * middle;
      const fork = 0.76 - 0.06 * middle * middle;
      const tip = beside(spine, reach, w(middle, reach));
      trace(ctx, [...edge((2 * i) / 5 - 1, fork), tip, ...edge((2 * i + 2) / 5 - 1, fork).reverse()]);
      ctx.globalAlpha = 1; // the ring's waves pass under it
      ctx.fillStyle = c.ground;
      ctx.fill();
      ctx.globalAlpha = deep ? 0.8 : 0.34;
      ctx.fillStyle = c.gold;
      ctx.fill();
      ctx.globalAlpha = deep ? 0.8 : 0.5;
      ctx.fillStyle = clouds;
      ctx.fill();
    }
    ctx.restore();
    cut(ctx, pose, 8, r, c.gold);
  }

  function speck(ctx, { x, y, k }, c) {
    ctx.save();
    ctx.fillStyle = c.gold;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, 3 * k, 0, TURN);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---- Ring And New Star ----

  const svg = (r, body) =>
    `<svg viewBox="${-r} ${-r} ${2 * r} ${2 * r}" width="${2 * r}" height="${2 * r}" style="margin:${-r}px" aria-hidden="true">${body}</svg>`;

  // A circle, and two waves that leave it by turns.
  function ring(r) {
    const R = r + 10;
    const wave = `<circle class="wave" r="${R}"/>`;
    return svg(R + 2, `${wave}${wave}<circle r="${R}"/>`);
  }

  // Rays as thin as hairs, that flash, and a wave of light that leaves them.
  function nova() {
    let d = '';
    for (let i = 0; i < 16; i++) {
      const f = i / 16;
      d += `M${at(i % 2 ? 25 : 42, f)}L${at(1.8, f + 0.25)}L${at(1.8, f - 0.25)}Z`;
    }
    return svg(
      44,
      `<radialGradient id="sky-glow"><stop stop-color="var(--sky-gold)" stop-opacity=".75"/><stop offset="1" stop-color="var(--sky-gold)" stop-opacity="0"/></radialGradient>` +
        `<circle class="wave" r="36"/><g class="rays"><circle r="26" fill="url(#sky-glow)"/><path d="${d}"/></g><circle class="core" r="5"/>`
    );
  }

  return { planet, spot, star, comet, speck, ring, nova };
})();
window.SkyFigures = SkyFigures;
