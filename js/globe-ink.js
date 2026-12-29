/**
 * globe-ink.js — eclipse figures on the globe.
 *
 * recorder() takes the calls js/eclipse.js makes on a layer carrying an `ink` and keeps each
 * figure as unit vectors; paint() projects them onto a 2D canvas laid over the globe. No
 * eclipse geometry is computed here. The figures never go through the basemap's own layers:
 * those are Web Mercator inside and press all that lies beyond ±85.05° onto that parallel.
 *
 * Public API: GlobeInk.{recorder, camera, project, unproject, sphere, paint, hit}.
 */

const GlobeInk = (() => {
  'use strict';

  const RAD = Math.PI / 180;

  // Paint order, bottom up, by the Leaflet pane a figure asks for.
  const PANES = [
    'atlas-bands',
    'eclipse-curves-halo',
    'eclipse-curves',
    'eclipse-shadow',
    'eclipse-markers',
    'eclipse-labels',
  ];

  // ---- Recording ----

  const STEP_DEG = 1; // longest arc left between two vertices

  function pushVec(out, lat, lng) {
    const c = Math.cos(lat * RAD);
    out.push(c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD));
  }

  const vecOf = (lat, lng) => {
    const v = [];
    pushVec(v, lat, lng);
    return v;
  };

  // Vertices strictly between a and b. The cached curves were thinned to straight lines in Web
  // Mercator, up to 24° long, so the points between lie on that line, not on a great circle.
  // Polar points far apart in longitude are joined over the pole, where the curve ran.
  function pushBetween(out, a, b) {
    const p = vecOf(a[0], a[1]),
      q = vecOf(b[0], b[1]);
    const arc = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) / RAD;
    const n = Math.ceil(arc / STEP_DEG);
    if (n < 2) return;
    const dLng = ((((b[1] - a[1]) % 360) + 540) % 360) - 180;
    const overPole = Math.abs(a[0]) > 75 && Math.abs(b[0]) > 75 && Math.abs(dLng) > 60;
    const ya = BesselRT.mercatorY(a[0]),
      yb = BesselRT.mercatorY(b[0]);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (overPole) {
        const v = p.map((x, j) => x + (q[j] - x) * k);
        const h = Math.hypot(v[0], v[1], v[2]) || 1;
        out.push(v[0] / h, v[1] / h, v[2] / h);
      } else {
        const lat = (2 * Math.atan(Math.exp((ya + (yb - ya) * k) * RAD))) / RAD - 90;
        pushVec(out, lat, a[1] + dLng * k);
      }
    }
  }

  // [lat, lng] list → flat x,y,z list; a null point becomes one NaN triple.
  function trace(pts) {
    const out = [];
    let prev = null;
    for (const p of pts) {
      if (p == null || p[1] == null || !isFinite(p[1])) {
        if (prev) out.push(NaN, NaN, NaN);
        prev = null;
        continue;
      }
      if (prev) pushBetween(out, prev, p);
      pushVec(out, p[0], p[1]);
      prev = p;
    }
    return Float64Array.from(out);
  }

  // A point outside a ring, taken to bound the smaller region. Never judge by the area alone: a
  // band whose limits cross is a figure of eight whose halves cancel. The mean of the boundary
  // then decides; for a hemisphere, whose mean is near zero, the area does.
  function outsideOf(xyz) {
    const n = xyz.length / 3;
    const area = [0, 0, 0],
      mid = [0, 0, 0];
    let round = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 3,
        b = ((i + 1) % n) * 3;
      const [ax, ay, az, bx, by, bz] = [xyz[a], xyz[a + 1], xyz[a + 2], xyz[b], xyz[b + 1], xyz[b + 2]];
      const len = Math.hypot(bx - ax, by - ay, bz - az);
      round += len;
      area[0] += ay * bz - az * by;
      area[1] += az * bx - ax * bz;
      area[2] += ax * by - ay * bx;
      mid[0] += (ax + bx) * len;
      mid[1] += (ay + by) * len;
      mid[2] += (az + bz) * len;
    }
    const sign = area[0] * mid[0] + area[1] * mid[1] + area[2] * mid[2] < 0 ? -1 : 1;
    const v = [0, 1, 2].map((k) => -mid[k] / (2 * round || 1) - (sign * area[k]) / (2 * Math.PI));
    const h = Math.hypot(v[0], v[1], v[2]) || 1;
    return v.map((x) => x / h);
  }

  const dashOf = (s) => (s ? String(s).split(/[ ,]+/).map(Number) : []);

  // Options carry Leaflet's path names, so one options object serves both maps.
  function recorder() {
    const ops = [];
    const add = (pane, op) => {
      op.z = PANES.indexOf(pane);
      ops.push(op);
      return op;
    };
    return {
      ops: () => ops.sort((a, b) => a.z - b.z),

      line(pts, o) {
        const xyz = trace(pts);
        if (xyz.length < 6) return null;
        return add(o.pane, {
          kind: 'line',
          xyz,
          color: o.color,
          width: o.weight || 1,
          alpha: o.opacity == null ? 1 : o.opacity,
          dash: dashOf(o.dashArray),
        });
      },

      region(ring, o) {
        const pts = ring.filter((p) => p != null);
        if (pts.length < 3) return null;
        const xyz = trace(pts.concat([pts[0]]));
        return add(o.pane, { kind: 'region', xyz, out: outsideOf(xyz), color: o.fillColor, alpha: o.fillOpacity });
      },

      // a, b: neighbours along the curve the label runs parallel to; absent, it stays level.
      text(lat, lng, text, o) {
        return add(o.pane, {
          kind: 'text',
          at: vecOf(lat, lng),
          a: o.a ? vecOf(o.a[0], o.a[1]) : null,
          b: o.b ? vecOf(o.b[0], o.b[1]) : null,
          text,
          color: o.color,
          className: o.className,
        });
      },
    };
  }

  // ---- Camera ----

  // view: {lat, lng, radius, dist, cx, cy, round} — the Earth's radius and the camera's height
  // above the centre point, both in px at that point's scale, and the centre on screen.
  // round runs from 0, the flat Mercator map, to 1, the sphere (absent: 1).
  function camera(view) {
    const [ux, uy, uz] = vecOf(view.lat, view.lng);
    const sl = Math.sin(view.lng * RAD),
      cl = Math.cos(view.lng * RAD);
    const D = 1 + view.dist / view.radius; // camera to Earth's centre, in Earth radii
    const cam = {
      u: [ux, uy, uz],
      e: [-sl, cl, 0],
      n: [-uz * cl, -uz * sl, Math.hypot(ux, uy)],
      cx: view.cx,
      cy: view.cy,
      dist: view.dist,
      radius: view.radius,
      D,
      horizon: 1 / D, // cosine of the angle from the centre point to the limb
      rim: Math.acos(1 / D),
      limb: view.dist / Math.sqrt(D * D - 1), // the limb's radius on screen
      round: view.round == null ? 1 : view.round,
      lng0: view.lng * RAD,
      y0: mercator(uz),
      flat: view.radius * Math.max(0.02, Math.hypot(ux, uy)), // px per radian of the Mercator map
    };
    if (cam.round < 1) cam.limb = horizonRadius(cam);
    return cam;
  }

  // Mercator ordinate, in radians, of the parallel whose sine is given.
  const mercator = (sine) => Math.atanh(Math.max(-0.9999, Math.min(0.9999, sine)));

  // Between map and sphere the horizon is no circle; the largest one inside it stands for it.
  function horizonRadius(cam) {
    const { u, e, n, horizon } = cam;
    const sr = Math.sqrt(1 - horizon * horizon);
    let least = Infinity;
    for (let i = 0; i < 72; i++) {
      const a = sr * Math.cos((i * Math.PI) / 36),
        b = sr * Math.sin((i * Math.PI) / 36);
      const [x, y, z] = [0, 1, 2].map((k) => a * e[k] + b * n[k] + horizon * u[k]);
      blend(cam, x, y, z, a, b, horizon);
      least = Math.min(least, Math.hypot(PX - cam.cx, PY - cam.cy));
    }
    return least;
  }

  // Projected point, left in PX, PY, FRONT to spare an object per vertex. A point behind the
  // limb is set outside it at its own azimuth, further out the further round it lies, so a
  // ring that runs behind the globe still closes, outside the limb circle that clips it.
  let PX = 0,
    PY = 0,
    FRONT = false,
    TURNED = 0; // radians of longitude from the centre, set by blend()

  // As MapLibre's vertex shader: both positions are mixed before the division by depth.
  function blend(cam, x, y, z, a, b, c) {
    const t = cam.round;
    const turn = Math.atan2(y, x) - cam.lng0;
    TURNED = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
    const s = cam.dist / (cam.dist + t * cam.radius * (1 - c));
    PX = cam.cx + s * ((1 - t) * cam.flat * TURNED + t * cam.radius * a);
    PY = cam.cy - s * ((1 - t) * cam.flat * (mercator(z) - cam.y0) + t * cam.radius * b);
  }

  function placeBetween(cam, x, y, z, a, b, c) {
    if (FRONT) return blend(cam, x, y, z, a, b, c);
    const { u, e, n, horizon } = cam;
    const k = Math.sqrt(1 - horizon * horizon) / (Math.hypot(a, b) || 1e-9);
    const h = [0, 1, 2].map((i) => k * a * e[i] + k * b * n[i] + horizon * u[i]);
    blend(cam, h[0], h[1], h[2], k * a, k * b, horizon);
    const out = 1 + Math.acos(Math.max(-1, c)) - cam.rim;
    PX = cam.cx + out * (PX - cam.cx);
    PY = cam.cy + out * (PY - cam.cy);
  }

  function place(cam, x, y, z) {
    const { u, e, n } = cam;
    const a = x * e[0] + y * e[1] + z * e[2],
      b = x * n[0] + y * n[1] + z * n[2],
      c = x * u[0] + y * u[1] + z * u[2];
    FRONT = c > cam.horizon;
    if (cam.round < 1) return placeBetween(cam, x, y, z, a, b, c);
    let s;
    if (FRONT) s = cam.dist / (cam.D - c);
    else s = (cam.limb * (1 + Math.acos(Math.max(-1, c)) - cam.rim)) / (Math.hypot(a, b) || 1e-9);
    PX = cam.cx + s * a;
    PY = cam.cy - s * b;
  }

  // facing: cosine of the surface's tilt from the screen, 1 at the centre and 0 at the limb.
  function project(cam, lat, lng) {
    const v = vecOf(lat, lng);
    place(cam, v[0], v[1], v[2]);
    const c = v[0] * cam.u[0] + v[1] * cam.u[1] + v[2] * cam.u[2];
    const facing = (cam.D * c - 1) / Math.sqrt(cam.D * cam.D + 1 - 2 * cam.D * c);
    return { x: PX, y: PY, front: FRONT, facing: 1 + cam.round * (Math.max(0, facing) - 1) };
  }

  // Screen point → [lat, lng], or null off the globe. For the finished sphere only.
  function unproject(cam, x, y) {
    const a = (x - cam.cx) / cam.dist,
      b = (cam.cy - y) / cam.dist;
    const k = 1 + a * a + b * b;
    const disc = cam.D * cam.D - k * (cam.D * cam.D - 1);
    if (disc < 0) return null;
    const t = (cam.D - Math.sqrt(disc)) / k;
    const v = [0, 1, 2].map((i) => t * a * cam.e[i] + t * b * cam.n[i] + (cam.D - t) * cam.u[i]);
    return [Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD, Math.atan2(v[1], v[0]) / RAD];
  }

  // ---- Painting ----

  function strokeLine(ctx, cam, op) {
    const P = op.xyz;
    let x0 = 0,
      y0 = 0,
      had = false,
      wasFront = false,
      turned = 0;
    ctx.beginPath();
    for (let i = 0; i < P.length; i += 3) {
      if (P[i] !== P[i]) {
        had = false; // NaN: a gap in the curve
        continue;
      }
      place(cam, P[i], P[i + 1], P[i + 2]);
      if (cam.round < 1) {
        // The map between is cut along the meridian opposite the centre.
        if (Math.abs(TURNED - turned) > Math.PI) had = false;
        turned = TURNED;
      }

      // A segment with either end in front is drawn whole; the clip cuts it at the limb.
      if (had && (FRONT || wasFront)) {
        if (!wasFront) ctx.moveTo(x0, y0);
        ctx.lineTo(PX, PY);
      } else if (FRONT) ctx.moveTo(PX, PY);
      x0 = PX;
      y0 = PY;
      wasFront = FRONT;
      had = true;
    }
    ctx.globalAlpha = op.alpha;
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.width;
    ctx.setLineDash(op.dash);
    ctx.stroke();
  }

  // Whether a region holds the point opposite the camera: go from there to the point outside,
  // along their meridian about the view axis, and count the crossings of the outline.
  function holdsAntipode(cam, op) {
    const { u, e, n } = cam;
    const P = op.xyz,
      out = op.out;
    const dot = (v, w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
    const oa = dot(out, e),
      ob = dot(out, n),
      far = Math.hypot(oa, ob);
    const ca = far ? oa / far : 1,
      sa = far ? ob / far : 0;
    const outC = dot(out, u);
    let inside = false,
      t0 = 0,
      s0 = 0,
      c0 = 0;
    for (let i = 0; i < P.length; i += 3) {
      const a = P[i] * e[0] + P[i + 1] * e[1] + P[i + 2] * e[2],
        b = P[i] * n[0] + P[i + 1] * n[1] + P[i + 2] * n[2],
        c = P[i] * u[0] + P[i + 1] * u[1] + P[i + 2] * u[2];
      const t = a * ca + b * sa, // towards the meridian's side
        s = b * ca - a * sa; // across it
      if (i && s > 0 !== s0 > 0) {
        const k = s0 / (s0 - s);
        const tx = t0 + (t - t0) * k,
          cx = c0 + (c - c0) * k;
        if (tx > 0 && cx * far < outC * tx) inside = !inside;
      }
      t0 = t;
      s0 = s;
      c0 = c;
    }
    return inside;
  }

  const TURN = 0.2; // rad, longest chord drawn between two points behind the limb

  // Lay a region's outline into the current path. The point opposite the camera has no
  // image, so a region that holds it is the outside of its projected ring: a surrounding
  // rectangle then turns the even-odd fill over.
  function regionPath(ctx, cam, op) {
    const P = op.xyz,
      n = P.length / 3;
    const { cx, cy } = cam;
    let x0 = 0,
      y0 = 0,
      wasFront = true;
    const lineTo = (x, y) => {
      ctx.lineTo(x, y);
      x0 = x;
      y0 = y;
    };
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const j = (i % n) * 3;
      place(cam, P[j], P[j + 1], P[j + 2]);
      const x = PX,
        y = PY,
        front = FRONT;
      if (i === 0) {
        ctx.moveTo(x, y);
        x0 = x;
        y0 = y;
      } else {
        // Behind the limb, go round the disc: a straight chord could cut across it.
        if (!front && !wasFront) {
          const a0 = Math.atan2(y0 - cy, x0 - cx),
            r0 = Math.hypot(x0 - cx, y0 - cy),
            r1 = Math.hypot(x - cx, y - cy);
          let da = Math.atan2(y - cy, x - cx) - a0;
          if (da > Math.PI) da -= 2 * Math.PI;
          if (da < -Math.PI) da += 2 * Math.PI;
          const m = Math.ceil(Math.abs(da) / TURN);
          for (let k = 1; k < m; k++) {
            const r = r0 + ((r1 - r0) * k) / m,
              a = a0 + (da * k) / m;
            lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
          }
        }
        lineTo(x, y);
      }
      wasFront = front;
    }
    ctx.closePath();

    if (holdsAntipode(cam, op)) {
      const far = cam.limb * 8;
      ctx.rect(cx - far, cy - far, 2 * far, 2 * far);
    }
  }

  function fillRegion(ctx, cam, op) {
    regionPath(ctx, cam, op);
    ctx.globalAlpha = op.alpha;
    ctx.fillStyle = op.color;
    ctx.fill('evenodd');
  }

  // fontOf(className) → {font, color, halo}, so the type stays declared in the stylesheet.
  function drawText(ctx, cam, op, fontOf) {
    const [x, y, z] = op.at;
    const c = x * cam.u[0] + y * cam.u[1] + z * cam.u[2];
    if (c < cam.horizon + 0.12) return; // unreadable this close to the limb
    let turn = 0;
    if (op.a && op.b) {
      place(cam, op.a[0], op.a[1], op.a[2]);
      const ax = PX,
        ay = PY;
      place(cam, op.b[0], op.b[1], op.b[2]);
      turn = Math.atan2(PY - ay, PX - ax);
      if (turn > Math.PI / 2) turn -= Math.PI;
      if (turn <= -Math.PI / 2) turn += Math.PI;
    }
    place(cam, x, y, z);
    const f = fontOf(op.className);
    ctx.save();
    ctx.translate(PX, PY);
    ctx.rotate(turn);
    ctx.globalAlpha = 1;
    ctx.font = f.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = f.halo;
    ctx.strokeText(op.text, 0, 0);
    ctx.fillStyle = op.color || f.color;
    ctx.fillText(op.text, 0, 0);
    ctx.restore();
  }

  function clipToGlobe(ctx, cam) {
    ctx.beginPath();
    ctx.arc(cam.cx, cam.cy, cam.limb, 0, 2 * Math.PI);
    ctx.clip();
  }

  // The body of the globe under the figures: a wash that deepens toward the limb, and the limb
  // itself as one fine ink line, which js/globe.js draws while the ground is still bending.
  function sphere(ctx, cam, ink) {
    const { cx, cy, limb } = cam;
    ctx.save();
    ctx.globalAlpha = cam.round * cam.round;
    const g = ctx.createRadialGradient(cx, cy, limb * 0.7, cx, cy, limb);
    g.addColorStop(0, 'rgba(68, 63, 51, 0)');
    g.addColorStop(0.75, 'rgba(68, 63, 51, 0.06)');
    g.addColorStop(1, 'rgba(68, 63, 51, 0.24)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, limb, 0, 2 * Math.PI);
    ctx.fill();
    if (cam.round === 1) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  function paint(ctx, cam, ops, fontOf) {
    ctx.save();
    clipToGlobe(ctx, cam);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const op of ops) {
      if (op.kind === 'line') strokeLine(ctx, cam, op);
      else if (op.kind === 'region') fillRegion(ctx, cam, op);
      else drawText(ctx, cam, op, fontOf);
    }
    ctx.restore();
  }

  // Whether a region covers a canvas backing-store pixel.
  function hit(ctx, cam, op, px, py) {
    regionPath(ctx, cam, op);
    return ctx.isPointInPath(px, py, 'evenodd');
  }

  return { recorder, camera, project, unproject, sphere, paint, hit };
})();
window.GlobeInk = GlobeInk;
