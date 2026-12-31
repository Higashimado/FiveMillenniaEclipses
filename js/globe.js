/**
 * globe.js — the globe view: a MapLibre globe laid over the Leaflet map, inside its container.
 *
 * The flat map underneath stays the model for selection, clock, filters, cards and
 * permalinks; the globe takes its figures from js/eclipse.js and its seals from js/atlas.js.
 * Figures (a canvas painted by js/globe-ink.js), seals and card are placed in the basemap's
 * own render event, so every layer moves in the same frame.
 *
 * Public API: Globe.init(map, eclipseCtl), .show(animate), .hide(), .isOn(), .flatView(),
 * .frameFlat(), .reveal(lat, lng), .home(lat, lng), .recheck(), .redraw().
 */

const Globe = (() => {
  'use strict';

  const RAD = Math.PI / 180;
  const FIT = 0.43; // limb radius at rest, as a share of the frame's shorter side
  const TURN_FROM = 420, // ms, for the least and the greatest turn to a place
    TURN_TO = 1100;

  // Shares of the limb's radius: a place within SEEN is in view, one beyond is drawn in to DRAWN.
  const SEEN = 0.86;
  const DRAWN = 0.72;
  const TURN_MS = 1200; // the change of view, one way
  const FADE_MS = 220; // the globe's ground over the flat map's
  const CLOSED = 0.35; // bend at which the frame round it is a full circle
  const LIMB_INK = 'rgba(68, 63, 51, 0.55)';
  const READY_MS = 4000; // longest wait for the basemap before opening
  const NEAR_LIMB = 0.12; // facing below which a seal is put away

  let _flat = null, // the Leaflet map
    _ctl = null, // the Eclipse controller
    _gl = null,
    _box = null,
    _canvas = null,
    _ctx = null,
    _seals = null, // element layer for seals
    _back = null, // the sky behind the globe
    _tips = null, // what a pointer finds on it
    _rim = null, // the line round the ground while it bends
    _ground = null, // the box of basemap, figures and seals
    _cardBox = null,
    _btn = null;
  let _on = false;
  let _cam = null;
  let _ops = [];
  let _bands = []; // [{date, op}], the overview bands, for hit testing
  let _popup = null; // the Leaflet popup shown in the card
  let _side = 0; // where the card stands: 1 right, −1 left, 0 unset
  let _fan = null; // key of the site fanned out

  // ---- Scale ----

  const cosLat = (lat) => Math.max(0.02, Math.cos(lat * RAD));
  const cameraDist = () => (0.5 * _box.clientHeight) / Math.tan((_gl.getVerticalFieldOfView() / 2) * RAD);

  // Both maps size the Earth by zoom and latitude; the globe's radius in px at its centre
  // point is the quantity they share. A MapLibre tile spans 512 px, a Leaflet one 256.
  const radiusOf = (zoom, lat, tile) => (tile * Math.pow(2, zoom)) / (2 * Math.PI * cosLat(lat));
  const zoomOf = (radius, lat, tile) => Math.log2((radius * 2 * Math.PI * cosLat(lat)) / tile);

  // Radius whose limb, seen in perspective, stands so many px from the centre.
  function radiusFor(limb) {
    const dist = cameraDist();
    return dist / (Math.sqrt(1 + (dist / limb) ** 2) - 1);
  }

  const fitLimb = () => FIT * Math.min(_box.clientWidth, _box.clientHeight);
  const fitRadius = () => radiusFor(fitLimb());

  // The globe may be drawn back until it spans half the frame's width, or two thirds of a low one's
  // height.
  const DRAWN_BACK = 0.33;
  const leastRadius = () => radiusFor(Math.min(_box.clientWidth / 4, _box.clientHeight * DRAWN_BACK));

  // Not while it turns into the flat map, which can be smaller. MapLibre takes the limit as of
  // the equator and allows for the latitude itself.
  function limitZoom() {
    if (_turn || _pending || !_box.clientWidth || !_box.clientHeight) return;
    _gl.setMinZoom(zoomOf(leastRadius(), 0, 512));
  }

  // Until its style is in, MapLibre is still in Mercator and pulls the centre toward the
  // equator, so a view asked for meanwhile waits here: {lat, lng, radius}.
  let _pending = null;

  function view() {
    if (_pending) return _pending;
    const { lat, lng } = _gl.getCenter();
    return { lat, lng, radius: radiusOf(_gl.getZoom(), lat, 512) };
  }

  function look(lat, lng, radius, ms, easing) {
    if (_turn && ms !== 0) {
      Object.assign(_turn.to, { lat, lng, radius });
      return;
    }
    if (_pending) {
      _pending = { lat, lng, radius };
      touch('ink');
      return;
    }
    const to = { center: [lng, lat], zoom: zoomOf(radius, lat, 512) };
    if (ms) _gl.easeTo({ ...to, duration: ms, ...(easing && { easing }) });
    else _gl.jumpTo(to);
  }

  function flatZoom() {
    const v = view();
    return zoomOf(v.radius, v.lat, 256);
  }

  function flatView() {
    const { lat, lng } = view();
    const zoom = Math.max(_flat.getMinZoom(), Math.round(flatZoom()));
    return { lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180, zoom };
  }

  // ---- Figures ----

  const showing = () => _on || !!_turn;
  let _stale = { ink: true, seals: true };
  let _raf = 0;
  function touch(what) {
    if (!showing()) return;
    _stale[what] = true;
    if (_raf) return;
    _raf = requestAnimationFrame(() => {
      _raf = 0;
      draw();
    });
  }

  function recordInk() {
    const ink = GlobeInk.recorder();
    _bands = [];
    for (const b of Atlas.globeBands()) {
      const op = ink.region(b.ring, b.style);
      ink.line(b.ring.concat([b.ring[0]]), b.style);
      if (op) _bands.push({ date: b.date, op });
    }
    for (const line of Atlas.globeBandLines()) _ctl.drawBandLine(line, { ink });
    _ctl.paintOn({ ink }, flatZoom());
    _ops = ink.ops();
  }

  const _fonts = new Map();
  function fontOf(className) {
    if (!_fonts.has(className)) {
      const probe = document.createElement('div');
      probe.className = className;
      _box.appendChild(probe);
      const cs = getComputedStyle(probe);
      const halo = getComputedStyle(document.body).getPropertyValue('--card').trim();
      _fonts.set(className, {
        font: `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
        color: cs.color,
        halo: halo || '#F1EFE8',
      });
      probe.remove();
    }
    return _fonts.get(className);
  }

  // ---- Elements On The Surface ----

  // key → {el, lat, lng, dx, dy, z}
  const _pins = new Map();

  function pin(key, p) {
    let entry = _pins.get(key);
    if (!entry) {
      entry = { el: document.createElement('div'), html: null };
      entry.el.style.position = 'absolute';
      _seals.appendChild(entry.el);
      _pins.set(key, entry);
    }
    const { el } = entry;
    if (entry.html !== p.html) {
      el.innerHTML = p.html;
      entry.html = p.html;
    }
    el.className = p.className;
    el.style.width = el.style.height = p.size + 'px';
    el.style.left = el.style.top = -p.size / 2 + 'px';
    if (p.tip) el.dataset.tip = p.tip;
    else delete el.dataset.tip;
    el.onclick = p.click
      ? (ev) => {
          ev.stopPropagation();
          p.click();
        }
      : null;
    Object.assign(entry, { lat: p.lat, lng: p.lng, dx: p.dx || 0, dy: p.dy || 0, z: p.z || 0 });
  }

  function dropPins(prefix, keep) {
    for (const [key, entry] of _pins) {
      if (!key.startsWith(prefix) || keep.has(key)) continue;
      entry.el.remove();
      _pins.delete(key);
    }
  }

  // Zoom by the globe's radius alone, so that turning it changes no seal.
  const sealZoom = (radius) => zoomOf(radius, 0, 256);

  // A site opens its fan or its list in the rail, a lone record is selected, as on the flat
  // map.
  function placeSeals() {
    const keep = new Set();
    const sites = Atlas.globeSites(sealZoom(view().radius), sealZoom(leastRadius()));
    const fanned = sites.some((s) => s.key === _fan);
    _seals.classList.toggle('fan-open', fanned);
    const plain = document.createElement('div');
    for (const s of sites) {
      const key = 'site:' + s.key;
      keep.add(key);
      plain.innerHTML = s.tip;
      pin(key, {
        ...s,
        className: _fan === s.key ? 'rec-mk in-fan' : 'rec-mk',
        tip: plain.textContent,
        click: () => {
          if (s.n === 1) return Atlas.select(s.id);
          if (s.list) s.list();
          _fan = s.list || _fan === s.key ? null : s.key;
          touch('seals');
        },
      });
      if (_fan !== s.key) continue;
      s.fan().forEach((leg) => {
        keep.add('site:leg:' + leg.id);
        pin('site:leg:' + leg.id, {
          ...leg,
          lat: s.lat,
          lng: s.lng,
          className: 'rec-mk in-fan',
          z: 3e6,
          click: () => Atlas.select(leg.id),
        });
      });
    }
    if (_fan && !keep.has('site:' + _fan)) _fan = null;
    dropPins('site:', keep);
  }

  // A seal's picture on a canvas with PAD px around it: {canvas, size}. Null for one that has a
  // pulse or a year beside it, or whose picture is not ready.
  const PAD = 10;
  const _pictures = new Map(); // markup → picture
  function pictureOf({ el, html }) {
    if (!/<svg/.test(html) || /mk-pulse|mk-yr/.test(html)) return null;
    if (_pictures.has(html)) return _pictures.get(html);
    const count = el.querySelector('.mk-count');
    if (!el.offsetWidth) return null; // measured once it shows
    _pictures.set(html, null);

    const k = window.devicePixelRatio || 1;
    const size = el.offsetWidth;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil((size + 2 * PAD) * k);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(k, 0, 0, k, PAD * k, PAD * k);
    let badge = null;
    if (count) {
      const css = getComputedStyle(count);
      badge = { x: count.offsetLeft, y: count.offsetTop, w: count.offsetWidth, h: count.offsetHeight };
      badge.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      Object.assign(badge, {
        text: count.textContent,
        fill: css.backgroundColor,
        edge: css.borderColor,
        ink: css.color,
      });
    }

    const img = new Image();
    img.onload = () => {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 2 * k;
      ctx.shadowOffsetY = k;
      ctx.drawImage(img, 0, 0, size, size);
      if (badge) {
        const { x, y, w, h } = badge;
        ctx.fillStyle = badge.fill;
        ctx.fillRect(x, y, w, h);
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = badge.edge;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
        ctx.fillStyle = badge.ink;
        ctx.font = badge.font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge.text, x + w / 2, y + h / 2 + 0.5);
      }
      _pictures.set(html, { canvas, size: size + 2 * PAD });
    };
    const markup = new XMLSerializer().serializeToString(el.querySelector('svg'));
    img.src = 'data:image/svg+xml,' + encodeURIComponent(markup);
    return null;
  }

  // While the globe moves, seals are painted on the canvas: a hundred elements that change scale
  // every frame are drawn from their vectors again each time, at 12 frames a second.
  function movePins() {
    const legs = [];
    const moving = !!_turn || _gl.isMoving();
    const painted = [];
    for (const [key, e] of _pins) {
      const p = GlobeInk.project(_cam, e.lat, e.lng);
      const shown = p.front && p.facing > NEAR_LIMB;
      const picture = shown ? pictureOf(e) : null;
      if (picture && moving) {
        painted.push({ e, p, picture });
        if (e.el.style.visibility !== 'hidden') e.el.style.visibility = 'hidden';
        continue;
      }
      e.el.style.visibility = '';
      e.el.style.display = shown ? '' : 'none';
      if (!shown) continue;
      let t = `translate(${(p.x + e.dx).toFixed(1)}px,${(p.y + e.dy).toFixed(1)}px)`;
      if (!e.dx && !e.dy) t += ` scale(${(0.55 + 0.45 * p.facing).toFixed(3)})`;
      e.el.style.transform = t;
      const name = e.el.querySelector('.mk-name');
      if (name) name.classList.toggle('at-w', p.x + e.dx + 28 + name.offsetWidth > _box.clientWidth);
      e.el.style.zIndex = e.z;
      e.el.style.opacity = Math.min(1, (p.facing - NEAR_LIMB) * 6).toFixed(2);
      if (key.startsWith('site:leg:')) legs.push([p.x, p.y, p.x + e.dx, p.y + e.dy]);
    }
    painted.sort((a, b) => a.e.z - b.e.z);
    for (const { e, p, picture } of painted) {
      const size = picture.size * (e.dx || e.dy ? 1 : 0.55 + 0.45 * p.facing);
      _ctx.globalAlpha = Math.min(1, (p.facing - NEAR_LIMB) * 6);
      _ctx.drawImage(picture.canvas, p.x + e.dx - size / 2, p.y + e.dy - size / 2, size, size);
    }
    _ctx.globalAlpha = 1;
    return legs;
  }

  // ---- The Card ----

  // The popup's own element is moved in, so its close button, links and forecast rows keep
  // working. It replaces the last card outright: Leaflet leaves that one in place while it
  // fades, and the new one would stand below it and then jump up.
  function takePopup(popup) {
    if (_popup && _popup !== popup) returnPopup();
    _popup = popup;
    _side = 0;
    if (!docked()) _cardBox.replaceChildren(popup.getElement());
    touch('seals');
  }

  // On a phone the sheet holds the card (js/sheet.js), and the globe only marks its place.
  const docked = () => !!window.Sheet && Sheet.isOn();

  function returnPopup() {
    const el = _popup && _popup.getElement();
    if (el && _popup.isOpen() && !docked()) {
      _flat.getPane('popupPane').appendChild(el);
      _popup.update();
    }
    _popup = null;
  }

  function earBottom(x0, x1) {
    const top = _box.getBoundingClientRect();
    let y = 0;
    for (const id of ['ev-strip', 'ev-scrub']) {
      const el = document.getElementById(id);
      if (!el || !el.offsetHeight) continue;
      const r = el.getBoundingClientRect();
      if (r.right - top.left > x0 && r.left - top.left < x1) y = Math.max(y, r.bottom - top.top);
    }
    return y;
  }

  // Beside its place with a hairline to it, clear of the ear. It changes sides only when it no
  // longer fits where it stands and does on the other. Goes behind the globe with its place.
  function placeCard() {
    if (!_popup) return null;
    const at = _popup.getLatLng();
    const p = GlobeInk.project(_cam, at.lat, at.lng);
    _cardBox.style.visibility = p.front ? '' : 'hidden';
    if (!p.front) return null;
    const observer = /observe-popup/.test(_popup.options.className);
    if (docked()) return { p, observer, x: p.x, y: p.y };
    const w = _cardBox.offsetWidth,
      h = _cardBox.offsetHeight;
    const W = _box.clientWidth,
      H = _box.clientHeight;
    const fits = { 1: p.x + 34 + w <= W - 8, [-1]: p.x - 34 - w >= 8 };
    if (!_side) _side = fits[1] || p.x < W / 2 ? 1 : -1;
    else if (!fits[_side] && fits[-_side]) _side = -_side;
    const right = _side > 0;
    const x = Math.max(8, Math.min(right ? p.x + 34 : p.x - 34 - w, W - 8 - w));
    const y = Math.max(earBottom(x, x + w) + 8, Math.min(p.y - h / 2, H - 28 - h));
    _cardBox.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    return { p, observer, x: right ? x : x + w, y: Math.max(y + 10, Math.min(p.y, y + h - 10)) };
  }

  // ---- A Frame ----

  function sizeCanvas() {
    const k = window.devicePixelRatio || 1;
    const w = Math.round(_box.clientWidth * k),
      h = Math.round(_box.clientHeight * k);
    if (_canvas.width !== w || _canvas.height !== h) {
      _canvas.width = w;
      _canvas.height = h;
    }
    _ctx.setTransform(k, 0, 0, k, 0, 0);
  }

  function hairlines(legs, card) {
    const ink = getComputedStyle(document.body).getPropertyValue('--ink-3').trim() || '#8B8F8C';
    _ctx.save();
    _ctx.strokeStyle = ink;
    _ctx.lineWidth = 1;
    _ctx.setLineDash([2, 3]);
    _ctx.beginPath();
    for (const [x0, y0, x1, y1] of legs) {
      _ctx.moveTo(x0, y0);
      _ctx.lineTo(x1, y1);
    }
    _ctx.stroke();
    if (card) {
      _ctx.setLineDash([]);
      _ctx.beginPath();
      _ctx.moveTo(card.p.x, card.p.y);
      _ctx.lineTo(card.x, card.y);
      _ctx.stroke();
      if (card.observer) {
        const f = fontOf('observer-x');
        _ctx.font = f.font;
        _ctx.textAlign = 'center';
        _ctx.textBaseline = 'middle';
        _ctx.fillStyle = f.color;
        _ctx.fillText('✛', card.p.x, card.p.y);
      }
    }
    _ctx.restore();
  }

  function draw() {
    if (!showing() || !_box.clientHeight) return;
    _cam = GlobeInk.camera({
      ...view(),
      dist: cameraDist(),
      cx: _box.clientWidth / 2,
      cy: _box.clientHeight / 2,
      round: _round,
    });
    drawEdges();
    if (_stale.ink) recordInk();
    if (_stale.seals) placeSeals();
    _stale = { ink: false, seals: false };

    sizeCanvas();
    _ctx.clearRect(0, 0, _box.clientWidth, _box.clientHeight);
    GlobeInk.sphere(_ctx, _cam, LIMB_INK);
    GlobeInk.paint(_ctx, _cam, _ops, fontOf);
    const card = placeCard();
    hairlines(movePins(), card);
    tieDock();
  }

  // The record's card belongs to js/atlas.js; the globe says where its hairline starts.
  function tieDock() {
    const at = Atlas.dockedPlace();
    if (!at) return;
    const p = GlobeInk.project(_cam, at.lat, at.lng);
    Atlas.tieCard(p.front ? p : null);
  }

  // The globe's edge line, closing from the map's own rectangle to the circle it is at rest.
  // The sky lies outside it, whole from the first; inside, the flat map fills what the bent
  // ground does not reach yet, and there alone the ground's edge is soft.
  function drawEdges() {
    const closed = smooth(_round / CLOSED);
    const { cx, cy, limb } = _cam;
    const w = cx + (limb - cx) * closed,
      h = cy + (limb - cy) * closed,
      r = limb * closed;

    const soft = 60 * (1 - closed);
    _ground.style.maskImage =
      _round < 1
        ? `radial-gradient(circle at center, #000 ${(limb - soft).toFixed(1)}px, transparent ${(limb + 1).toFixed(1)}px)`
        : '';
    _back.parentNode.style.clipPath =
      closed < 1 ? `path(evenodd, "M0 0H${2 * cx}V${2 * cy}H0Z ${roundedBox(cx, cy, w, h, r)}")` : '';

    _rim.style.display = _round < 1 ? '' : 'none';
    Object.assign(_rim.style, {
      left: (cx - w).toFixed(1) + 'px',
      top: (cy - h).toFixed(1) + 'px',
      width: (2 * w).toFixed(1) + 'px',
      height: (2 * h).toFixed(1) + 'px',
      borderRadius: r.toFixed(1) + 'px',
      borderColor: LIMB_INK,
    });
    watchDock();
    if (_seekDue || skyKey() !== _sought) {
      // The globe is about to turn as well: until it does, the sky stays as it was.
      if (Atlas.isFollowing() && _shown) return paintSky(_shown, null);
      move(null);
    }
    const { date, marks } = skyNow();
    paintSky(date, marks);
  }

  function paintSky(date, marks) {
    _shown = date;
    GlobeSky.paint(_back, _cam, date, marks, _pose);
    const things = _round < 1 ? [] : GlobeSky.things();
    const seen = things.filter(({ x, y }) => Math.hypot(x - _cam.cx, y - _cam.cy) > _cam.limb);
    while (_tips.children.length > seen.length) _tips.lastChild.remove();
    seen.forEach((it, i) => {
      const el = _tips.children[i] || _tips.appendChild(document.createElement('div'));
      const name = nameOf(it);
      if (el.dataset.tip !== name) el.dataset.tip = name;
      el.style.width = el.style.height = 2 * it.r + 'px';
      el.style.transform = `translate(${(it.x - it.r).toFixed(1)}px,${(it.y - it.r).toFixed(1)}px)`;
    });
  }

  function nameOf({ kind, body, name, ref, instrument }) {
    if (instrument) return I18n.t('sky.instrument.' + instrument);
    if (ref) return Atlas.starName(ref, I18n.getLocale());
    if (!name) return I18n.t('sky.body.' + (body || kind).toLowerCase());
    const word = I18n.t('transient.kind.' + SkyMarks.kindOf(name));
    return `${word.charAt(0).toUpperCase()}${word.slice(1)} ${name}`;
  }

  // SVG path of a box about (cx, cy), w and h its half sides, r the radius of its corners.
  function roundedBox(cx, cy, w, h, r) {
    const k = Math.min(r, w, h);
    const arc = (dx, dy) => `a${k} ${k} 0 0 1 ${dx} ${dy}`;
    return (
      `M${cx - w + k} ${cy - h}h${2 * (w - k)}${arc(k, k)}v${2 * (h - k)}${arc(-k, k)}` +
      `h${-2 * (w - k)}${arc(-k, -k)}v${-2 * (h - k)}${arc(k, -k)}Z`
    );
  }

  // The time the sky stands at: the selected event's or record's; else this day and hour in the
  // year of the timeline's needle; else, until the needle is moved, now.
  const _opened = new Date();
  let _needleMoved = false;
  function skyDate() {
    if (EclipseLoader.selected()) return TimeState.current;
    const day = Atlas.selectedDay();
    if (day) return day;
    const date = new Date(_opened);
    if (_needleMoved) date.setUTCFullYear(Atlas.focusYear());
    return date;
  }

  // The sky's time and what it marks. An eclipse has its instant, and its bodies stand where they
  // stood; any other record's marks bring the time that suits them.
  function skyNow() {
    const eclipse = EclipseLoader.selected();
    if (!eclipse) {
      const marks = SkyMarks.of(Atlas.skyEvent());
      return { date: marks ? marks.date : skyDate(), marks };
    }
    const date = TimeState.current;
    const bodies = (Atlas.state.selEv || '').endsWith('|lunar') ? ['Moon'] : ['Sun', 'Moon'];
    return { date, marks: SkyMarks.of({ key: `${Atlas.state.selEv}@${+date}`, fixed: date, bodies }) };
  }

  // ---- Bringing An Event Into Sight ----

  // Much of the sky is hidden by the globe or at the reader's back. A record gives a day and no
  // hour, so for its event the sky is turned about its pole, as in the course of that day, until
  // it shows. What stands near the pole may show at no hour: for that the sky draws in.
  const SWING_STEP = 3; // degrees
  const SHRINKS = [1, 0.8, 0.66, 0.55];
  const SHRINKS_NARROW = [...SHRINKS, 0.45, 0.37, 0.3]; // on a phone
  const SHORT = 420; // px, height of the frame on a phone held sideways, at most

  // Degrees of latitude a phone's globe tilts by to show what no turn of the sky brings round.
  const TILTS = [-18, 18, -36, 36];
  const tight = () => docked() || _box.clientHeight < SHORT;
  const shrinks = () => (tight() ? SHRINKS_NARROW : SHRINKS);
  const RIM = 16; // px, the band of a ring outside its radius
  let _pose = { turn: 0, shrink: 1 }; // see js/globe-sky.js
  let _shown = null; // the time the sky was last painted for
  let _sought = null; // skyKey() of what was last brought into sight
  let _seekDue = false; // the view has changed under it
  let _dockWatch = null;

  // What the sky is turned for. An eclipse's own time may run without turning it.
  function skyKey() {
    const { marks } = skyNow();
    return `${Atlas.state.selEv || ''}|${marks && !marks.fixed ? marks.key : ''}`;
  }

  // The record's card grows with its text, and may come to lie over what is ringed.
  function watchDock() {
    const dock = _dockWatch ? null : document.getElementById('rec-dock');
    if (!dock) return;
    _dockWatch = new ResizeObserver(() => {
      if (!_on || _turn || !_cam || skyKey() !== _sought) return;
      const { date, marks } = skyNow();
      if (!marks || marks.fixed) return;
      const spots = GlobeSky.places(_back, aimedCam(), date, marks, _move ? _move.to : _pose);
      if (spots && spots.every((s) => inClear(aimedCam(), s, true))) return;
      _seekDue = true;
      touch('sky');
    });
    _dockWatch.observe(dock);
  }

  const camAt = (to) =>
    GlobeInk.camera({ ...to, dist: cameraDist(), cx: _box.clientWidth / 2, cy: _box.clientHeight / 2, round: 1 });

  // The view the globe has, or will have once it comes to rest.
  const aimed = () => (_turn && _on ? _turn.to : _move && _move.ground) || view();
  const aimedCam = () => camAt(aimed());

  // The stretch of the frame that no bar and no sheet covers on a phone: {top, bottom}.
  const openFrame = () => (docked() ? Sheet.open() : { top: 0, bottom: _box.clientHeight });

  // whole: clear of what lies on the map too, not only of the globe and the frame.
  function inClear(cam, { x, y, r }, whole, out = r + RIM) {
    if (Math.hypot(x - cam.cx, y - cam.cy) < cam.limb + out) return false;
    const { top, bottom } = openFrame();
    if (x < out || y < top + out || x > _box.clientWidth - out || y > bottom - out) return false;
    const uncovered = (dx, dy) => {
      const spot = { x: x + dx * r * 0.6, y: y + dy * r * 0.6 };
      return Atlas.clearSpot(spot) === spot;
    };
    return !whole || (uncovered(0, -1) && uncovered(0, 1) && uncovered(-1, 0) && uncovered(1, 0));
  }

  // Where the ring is clear and most of the tail shows, a little of it given up for a lesser turn.
  function longestTail(cam, date, marks) {
    let best = null,
      most = -Infinity;
    for (const shrink of shrinks()) {
      for (let away = -180; away < 180; away += SWING_STEP) {
        const pose = { turn: _pose.turn + away, shrink };
        const spots = GlobeSky.places(_back, cam, date, marks, pose);
        if (!spots || !inClear(cam, spots[0], true)) continue;
        const { x, y, tail } = spots[0];
        const hidden = tail.findIndex((p) => !inClear(cam, { x: p[0], y: p[1], r: 4 }, true, 4));
        const end = tail[(hidden < 0 ? tail.length : hidden) - 1];
        const worth = (end ? Math.hypot(end[0] - x, end[1] - y) : 0) - Math.abs(away) * 0.15;
        if (worth <= most) continue;
        most = worth;
        best = pose;
      }
    }
    return best;
  }

  // The pose nearest to _pose that brings the marks into sight, the globe seen by cam.
  function seekSky(cam, date, marks) {
    if (!marks || marks.fixed) return { turn: 0, shrink: 1 };
    const clear = (s, whole, out) => inClear(cam, s, whole, out);

    if (marks.comet) {
      const best = longestTail(cam, date, marks);
      if (best) return { ...best, seen: true };
    }

    const from = _pose.turn;
    const nearest = (test, seen) => {
      for (const shrink of shrinks()) {
        for (let away = 0; away <= 180; away += SWING_STEP) {
          for (const turn of away ? [from + away, from - away] : [from]) {
            const spots = GlobeSky.places(_back, cam, date, marks, { turn, shrink });
            if (spots && spots.length && spots.every(test)) return { turn, shrink, seen };
          }
        }
      }
      return null;
    };

    // Clear of all that lies on the map; then with its middle clear of the slips, where there are
    // any; then in the frame; then, in a narrow frame, all but the edge of it.
    const slips = Atlas.slips(0);
    return (
      nearest((s) => clear(s, true), true) ||
      (slips.length && leastHidden(cam, date, marks, slips)) ||
      nearest((s) => clear(s, false), !slips.length) ||
      nearest((s) => clear(s, false, s.r * 0.9), !slips.length) ||
      nearest((s) => clear(s, false, s.r * 0.7), !slips.length) ||
      (!slips.length && leastHidden(cam, date, marks, slips)) ||
      _pose
    );
  }

  // Where what is ringed stands as far as it can from the globe's edge, the frame's and the slips;
  // null if one of them covers every such place. room: how far that is, in px.
  function leastHidden(cam, date, marks, slips) {
    let best = null,
      most = 0;
    const { top, bottom } = openFrame();
    const off =
      ({ x, y }) =>
      (r) =>
        Math.hypot(Math.max(r.x0 - x, x - r.x1, 0), Math.max(r.y0 - y, y - r.y1, 0));
    for (const shrink of shrinks()) {
      for (let away = -180; away < 180; away += SWING_STEP) {
        const pose = { turn: _pose.turn + away, shrink };
        const spots = GlobeSky.places(_back, cam, date, marks, pose);
        if (!spots || !spots.length) continue;
        const room = ({ x, y }) =>
          Math.min(
            Math.hypot(x - cam.cx, y - cam.cy) - cam.limb,
            ...[x, y - top, _box.clientWidth - x, bottom - y],
            ...slips.map(off({ x, y }))
          );
        const least = Math.min(...spots.map(room));
        if (least <= most) continue;
        most = least;
        best = pose;
      }
    }
    return best && { ...best, room: most };
  }

  // ---- Movement ----

  // Under way: {ground, to, k}, the view and the sky's pose it ends in, and how far it is.
  let _move = null;
  let _starting = false; // while the last movement gives way to a new one
  let _swinging = 0;

  // Globe and sky go to their places in one movement, on one clock. ground: {lat, lng, radius}, or
  // null where the globe stays. The sky sets out from where it stands, though its time changes.
  function move(asked) {
    const { date, marks } = skyNow();
    const ground = withSky(asked, marks);
    const opening = !_shown || _round < 1;
    const ahead = _shown ? GlobeSky.spin(_shown) - GlobeSky.spin(date) : 0;
    const from = { turn: halfTurn(_pose.turn + ahead), shrink: _pose.shrink };
    const start = view();
    let end = ground || aimed();
    _pose = from;
    _sought = skyKey();
    _seekDue = false;
    _shown = date;
    let to = seekSky(camAt(end), date, marks);
    if (tight() && marks && !marks.fixed && !to.seen) {
      const level = end;
      const { lat } = _before;
      for (const tilt of TILTS) {
        const tilted = { ...level, lat: Math.max(-80, Math.min(80, lat + tilt)) };
        const pose = seekSky(camAt(tilted), date, marks);
        if (!pose.seen && !(pose.room > (to.room || 0))) continue;
        end = tilted;
        to = pose;
        if (pose.seen) break;
      }
    }
    cancelAnimationFrame(_swinging);

    if (opening || still()) {
      _move = null;
      _pose = to;
      if (ground || end.lat !== start.lat) look(end.lat, end.lng, end.radius, 0);
      return touch('sky');
    }
    const angle = Math.hypot(end.lat - start.lat, halfTurn(end.lng - start.lng) * cosLat(end.lat));
    const swing = Math.max(Math.abs(to.turn - from.turn), 60 * Math.abs(to.shrink - from.shrink));
    const it = { ground: end, to, k: 0 };
    const turned = angle > 0.01 || Math.abs(end.radius / start.radius - 1) > 0.01,
      swung = swing > 0.01;
    it.skyOnly = !turned;
    _move = turned || swung ? it : null;
    if (!_move) return;
    const ms = Math.min(TURN_TO, TURN_FROM + Math.max(angle, swing) * 8);
    const step = (k) => {
      if (_move !== it) return smooth(k);
      it.k = k;
      const e = smooth(k);
      const mix = (a, b) => a + (b - a) * e;
      _pose = { turn: mix(from.turn, to.turn), shrink: mix(from.shrink, to.shrink) };
      return e;
    };
    if (turned && !_turn) {
      _starting = true;
      look(end.lat, end.lng, end.radius, ms, step);
      _starting = false;
      return;
    }
    if (turned) Object.assign(_turn.to, end);
    swingSky(step, ms);
  }

  // On a phone the globe fills the strip the sheet leaves, or the low frame of one held sideways,
  // and hides the sky. While a comet or a star is marked there it is drawn back to give the sky
  // room, and after that let out again.

  // {full, small, lat}: its radius until then and since, and the latitude it is to face.
  let _before = null;
  function withSky(ground, marks) {
    const at = ground || aimed();
    if (tight() && marks && !marks.fixed) {
      const { top, bottom } = openFrame();
      const small = Math.max(leastRadius(), radiusFor((bottom - top) * DRAWN_BACK));
      if (!_before) _before = { full: at.radius, lat: at.lat };
      if (ground) _before.lat = ground.lat;
      if (at.radius <= small * 1.01) return ground;
      _before.small = small;
      return { ...at, radius: small };
    }
    if (!_before) return ground;
    const { full, small } = _before;
    _before = null;
    return Math.abs(at.radius - small) < small * 0.02 ? { ...at, radius: full } : ground; // not zoomed by hand
  }

  // The bars or the sheet have moved, and may cover what is ringed.
  function recheck() {
    if (!_on || _turn || !_cam || skyKey() !== _sought) return;
    const { marks } = skyNow();
    if (!marks || marks.fixed) return;
    const [spot] = GlobeSky.ringed();
    if (spot && inClear(aimedCam(), spot, false)) return;
    _seekDue = true;
    touch('sky');
  }

  // The sky alone.
  function swingSky(step, ms) {
    const since = performance.now(),
      it = _move;
    const frame = (now) => {
      if (_move !== it) return;
      const k = Math.min(1, Math.max(0, now - since) / ms);
      step(k);
      const { date, marks } = skyNow();
      if (showing()) paintSky(date, marks);
      if (k < 1) _swinging = requestAnimationFrame(frame);
      else _move = null;
    };
    _swinging = requestAnimationFrame(frame);
  }

  // MapLibre has come to rest: at the end of a movement, or where a hand or a newer one stopped it.
  function onMoveEnd(ev) {
    if (_turn) return;
    if (!_move)
      _seekDue = _seekDue || !ev.originalEvent; // framed anew, not by hand
    else if (!_starting) {
      // Cut short, the sky must still reach the hour of an eclipse, or the time shown where nothing
      // is marked. A sky brought round to show a record's marks may rest where a hand stopped it.
      const { marks } = skyNow();
      const { k, skyOnly } = _move;
      if (k < 1 && (!k || !marks || marks.fixed || (skyOnly && !ev.originalEvent))) _seekDue = true;
      _move = null;
    }
    touch('seals'); // from their pictures back to elements
    if (window.Permalink) Permalink.touch();
  }

  // Turn the globe the least that brings a place into the clear; one already there turns
  // nothing.
  function reveal(lat, lng) {
    const to = { ...aimed() };
    const at = { dist: cameraDist(), cx: _box.clientWidth / 2, cy: _box.clientHeight / 2 };
    const cam = GlobeInk.camera({ ...to, ...at });
    const p = GlobeInk.project(cam, lat, lng);
    const out = Math.hypot(p.x - cam.cx, p.y - cam.cy) / cam.limb;
    const seen = p.front && out <= SEEN;
    const k = seen ? 1 : Math.min(1, DRAWN / out);
    const from = { x: cam.cx + (p.x - cam.cx) * k, y: cam.cy + (p.y - cam.cy) * k };
    const spot = Atlas.clearSpot(from);
    if (seen && spot === from) return;

    // Move the centre by what still separates the place from the ground under the spot.
    for (let i = 0; i < 8; i++) {
      const under = GlobeInk.unproject(GlobeInk.camera({ ...to, ...at }), spot.x, spot.y);
      if (!under) {
        Object.assign(to, { lat, lng });
        break;
      }
      to.lat = Math.max(-85, Math.min(85, to.lat + lat - under[0]));
      to.lng += halfTurn(lng - under[1]);
    }
    move({ lat: to.lat, lng: to.lng, radius: to.radius });
  }

  // Turn a place to the middle, and what is marked in the sky into sight.
  function home(lat, lng) {
    move({ ...aimed(), lat, lng });
  }

  const halfTurn = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

  // ---- Pointer ----

  function bandAt(x, y) {
    const k = window.devicePixelRatio || 1;
    const b = _bands.find(({ op }) => GlobeInk.hit(_ctx, _cam, op, x * k, y * k));
    return b ? b.date : null;
  }

  function onClick(ev) {
    const at = GlobeInk.unproject(_cam, ev.point.x, ev.point.y);
    if (_fan) {
      _fan = null;
      touch('seals');
    }
    if (!at) return;
    if (Atlas.state.selEv) {
      Atlas.showObservation(at[0], at[1], { autoPan: false });
      return;
    }
    const date = bandAt(ev.point.x, ev.point.y);
    if (date) Atlas.pickBand(date);
  }

  function onHover(ev) {
    const at = _bands.length && GlobeInk.unproject(_cam, ev.point.x, ev.point.y);
    _gl.getCanvas().style.cursor = at && bandAt(ev.point.x, ev.point.y) ? 'pointer' : '';
  }

  // ---- Basemap ----

  let _baseId = null;
  function setAttribution(html) {
    _box.querySelector('.leaflet-control-attribution').innerHTML =
      '<a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre</a> | ' + html;
  }

  function onStyle() {
    _gl.setProjection({ type: 'globe' });

    // MapLibre bends its map to a sphere by this figure, which its own globe derives from the
    // zoom. It may not reach 0, where the map drops the globe's tiles and shaders.
    Object.defineProperty(_gl.style.projection, 'transitionState', { get: () => _round, configurable: true });
    if (_pending) {
      const { lat, lng, radius } = _pending;
      _pending = null;
      look(lat, lng, radius, 0);
    }
    limitZoom();
    if (window.BasemapsCtl.glBase().dated) Basemaps.sliceFresh(_gl);
  }

  function syncBase() {
    if (!_on) return;
    const base = window.BasemapsCtl.glBase();
    if (base.id === _baseId) return;
    _baseId = base.id;
    setAttribution(base.attribution);
    _pending = view();
    _gl.setStyle(base.style, { diff: false });
  }

  let _dateTimer = 0;
  function syncDate() {
    if (!_on || !window.BasemapsCtl.glBase().dated) return;
    clearTimeout(_dateTimer);
    _dateTimer = setTimeout(() => _on && Basemaps.sliceToDate(_gl), 180);
  }

  // ---- Between Map And Globe ----

  const FLAT = 0.001;
  const MIN_ZOOM = -2;
  let _round = 1; // 0 the flat map, 1 the sphere
  let _turn = null; // the change of view under way: {from, to, t, last, since}
  let _cover = 1; // opacity of the globe's ground over the flat map

  const smooth = (k) => {
    const x = Math.max(0, Math.min(1, k));
    return x * x * (3 - 2 * x);
  };

  const still = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Starts from wherever the view stands, so a second click half-way turns it round.
  function startTurn(to) {
    const from = { ...view(), round: _round };
    const now = performance.now();
    const idle = !_turn;
    _gl.setMinZoom(MIN_ZOOM);
    _turn = { from, to, t: 0, last: now, since: now, ready: !idle || !_on };
    _turn.ms = TURN_MS * Math.max(0.35, Math.abs(to.round - from.round));
    _box.classList.add('is-turning');
    _flat.getContainer().classList.remove('globe-on');
    if (idle) requestAnimationFrame(stepTurn);
  }

  // The flat map stays on screen until the first frame has its ground.
  function groundReady(now) {
    if (!_pending && _gl.areTilesLoaded()) return true;
    return now - _turn.since > READY_MS;
  }

  // Steps are capped, so a stall delays the movement instead of skipping part of it.
  function stepTurn(now) {
    const s = _turn;
    if (!s) return;
    const dt = Math.max(0, Math.min(50, now - s.last));
    s.last = now;
    if (!s.ready && !(s.ready = groundReady(now))) {
      requestAnimationFrame(stepTurn);
      return;
    }
    s.t += dt;
    const k = Math.min(1, s.t / s.ms);
    const e = smooth(k);
    const mix = (a, b) => a + (b - a) * e;
    const swing = ((((s.to.lng - s.from.lng) % 360) + 540) % 360) - 180;
    _round = Math.max(FLAT, mix(s.from.round, s.to.round));
    const radius = Math.exp(mix(Math.log(s.from.radius), Math.log(s.to.radius)));
    look(mix(s.from.lat, s.to.lat), s.from.lng + swing * e, radius, 0);

    const closing = !_on;
    if (!closing) _cover = Math.min(1, _cover + dt / FADE_MS);
    else if (k === 1) _cover = Math.max(0, _cover - dt / FADE_MS);
    _ground.style.opacity = _cover.toFixed(3);
    if (!_pending) _gl.redraw();
    if (k < 1 || _cover !== (closing ? 0 : 1)) requestAnimationFrame(stepTurn);
    else endTurn();
  }

  function endTurn() {
    _turn = null;
    _round = _cover = 1;
    _ground.style.opacity = '';
    _box.classList.remove('is-turning');
    if (_on) {
      _flat.getContainer().classList.add('globe-on');
      limitZoom();
      _gl.triggerRepaint();
      touch('ink');
      touch('seals');
    } else {
      _box.hidden = true;
      _flat.getContainer().classList.remove('globe-on');
    }
    if (window.Permalink) Permalink.touch();
  }

  // ---- View Switch ----

  // One button, showing the view a click leads to.
  function syncSwitch() {
    const key = _on ? 'ui.flat' : 'ui.globe';
    _btn.dataset.to = _on ? 'flat' : 'globe';
    _btn.dataset.i18nTip = _btn.dataset.i18nAria = key; // for a later change of language
    _btn.dataset.tip = I18n.t(key);
    _btn.setAttribute('aria-label', I18n.t(key));
  }

  // ---- Opening And Closing ----

  function build() {
    const base = window.BasemapsCtl.glBase();
    _pending = { lat: 0, lng: 0, radius: 1 }; // at once replaced by frameFlat
    _baseId = base.id;
    setAttribution(base.attribution);
    _gl = new maplibregl.Map({
      container: _box.querySelector('.globe-gl'),
      style: base.style,
      center: [0, 0],
      zoom: 1,
      minZoom: MIN_ZOOM,
      maxZoom: 9, // past this MapLibre starts to flatten the globe
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: false,
    });
    _gl.touchZoomRotate.disableRotation();
    _gl.keyboard.disableRotation();
    _gl.on('style.load', onStyle);
    _gl.on('error', (e) => console.debug('[Globe] basemap error:', (e && e.error) || e));

    // Seals and figures live in the canvas container, so a wheel or a drag that starts on
    // a seal still reaches the globe.
    const host = _gl.getCanvasContainer();
    _canvas = document.createElement('canvas');
    _canvas.className = 'globe-ink';
    _ctx = _canvas.getContext('2d');
    _seals = document.createElement('div');
    _seals.className = 'globe-seals';
    _tips = document.createElement('div');
    _tips.className = 'globe-tips';
    host.append(_canvas, _tips, _seals);

    let lastZoom = null;
    _gl.on('render', draw);
    _gl.on('resize', limitZoom);
    _gl.on('zoomend', () => {
      const z = Math.floor(sealZoom(view().radius) * 4);
      if (z === lastZoom) return;
      lastZoom = z;
      touch('ink');
      touch('seals');
    });
    _gl.on('moveend', onMoveEnd);
    _gl.on('click', onClick);
    _gl.on('mousemove', onHover);

    // MapLibre passes over the first report of its box's size, by which time the panels may have
    // folded and made it larger. A globe that fitted the frame is to fit the larger one.
    const fitted = fitRadius();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        _gl.resize();
        const { lat, lng, radius } = aimed();
        if (_turn || Math.abs(fitRadius() - fitted) < 1 || Math.abs(radius / fitted - 1) > 0.01) return;
        look(lat, lng, fitRadius(), 0);
      })
    );
  }

  // Frame what the flat map frames: the whole globe, or the same scale once the flat view is
  // closer in than that.
  function framed() {
    const { lat, lng } = _flat.getCenter(),
      z = _flat.getZoom();
    const radius = z > 4 ? Math.max(fitRadius(), radiusOf(z, lat, 256)) : fitRadius();
    return { lat, lng, radius };
  }

  function frameFlat() {
    const { lat, lng, radius } = framed();
    look(lat, lng, radius);
  }

  // The flat map's own view, as a pose of the globe.
  function flatPose() {
    const { lat, lng } = _flat.getCenter();
    return { lat, lng, radius: radiusOf(_flat.getZoom(), lat, 256) };
  }

  // animate: roll the flat map up into the globe; a link that asks for the globe just shows it.
  function show(animate) {
    if (_on || !_btn || _btn.hidden) return;
    _on = true;
    _shown = null;
    SkyMarks.load();
    _box.hidden = false;
    syncSwitch();
    if (!_gl) build();
    else {
      _gl.resize();
      syncBase();
    }

    if (_turn) startTurn({ ...framed(), round: 1 });
    else if (animate && !still()) {
      const { lat, lng, radius } = flatPose();
      _round = FLAT;
      _cover = 0;
      _ground.style.opacity = 0;
      look(lat, lng, radius);
      startTurn({ ...framed(), round: 1 });
    } else {
      _flat.getContainer().classList.add('globe-on');
      frameFlat();
      limitZoom();
    }

    _ctl.setIdle(true);
    const open = _flat._popup;
    if (open && open.isOpen()) takePopup(open);
    syncDate();
    touch('ink');
    touch('seals');
    if (window.Permalink) Permalink.touch();
  }

  function hide() {
    if (!_on) return;
    const unseen = _turn && !_cover;
    const v = flatView();
    _on = false;
    _fan = null;
    returnPopup();
    syncSwitch();
    if (!unseen) _flat.setView([v.lat, v.lng], v.zoom, { animate: false });
    _ctl.setIdle(false);
    Atlas.drawMarkers();
    Basemaps.sliceFlat();
    if (unseen || _pending || still()) endTurn();
    else startTurn({ ...flatPose(), round: FLAT });
  }

  function init(map, ctl) {
    _btn = document.getElementById('globe-toggle');
    if (!_btn || typeof maplibregl === 'undefined' || !window.BasemapsCtl || !Basemaps.webgl()) return;
    _flat = map;
    _ctl = ctl;
    const yearAtStart = Atlas.focusYear();
    _box = document.createElement('div');
    _box.id = 'globe';
    _box.hidden = true;
    _box.innerHTML =
      '<div class="globe-back"><canvas></canvas></div><div class="globe-gl"></div><div class="globe-rim"></div>' +
      '<div class="globe-card"></div>' +
      '<div class="leaflet-control-attribution"></div>';
    _cardBox = _box.querySelector('.globe-card');
    _back = _box.querySelector('.globe-back canvas');
    _ground = _box.querySelector('.globe-gl');
    _rim = _box.querySelector('.globe-rim');
    map.getContainer().appendChild(_box);

    // The globe sits inside Leaflet's container: keep its gestures from the flat map.
    L.DomEvent.disableClickPropagation(_box);
    L.DomEvent.disableScrollPropagation(_box);

    TimeState.subscribe(() => {
      touch('ink');
      syncDate();
    });
    ctl.onChange(() => touch('ink'));
    Atlas.subscribeFocus((year) => {
      _needleMoved = _needleMoved || year !== yearAtStart;
      if (!_on) return;
      touch('ink');
      touch('seals');
      syncDate();
    });
    window.BasemapsCtl.onSwitch(syncBase);
    map.on('popupopen', (ev) => _on && takePopup(ev.popup));
    map.on('popupclose', (ev) => {
      if (ev.popup !== _popup) return;
      _popup = null;
      touch('seals');
    });
    _btn.addEventListener('click', () => (_on ? hide() : show(true)));

    // Ahead of the atlas's own Escape, which would clear the selection under an open fan.
    document.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key !== 'Escape' || !_on || !_fan) return;
        if (ev.target.closest && ev.target.closest('input, select, textarea, .iconselect, dialog')) return;
        _fan = null;
        touch('seals');
        ev.preventDefault();
      },
      true
    );
    _btn.hidden = false;
    syncSwitch();
  }

  const redraw = () => touch('seals');
  return { init, show, hide, isOn: () => _on, flatView, frameFlat, reveal, home, recheck, redraw };
})();
window.Globe = Globe;
