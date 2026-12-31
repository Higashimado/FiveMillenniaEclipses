/**
 * sheet.js — the phone layout: the map fills the screen, and the rail becomes a sheet drawn up
 * over it from the bottom edge, resting at one of three heights.
 *
 * peek shows the timeline alone, or the head of the selected record; half shows the list with
 * the map still in view; full leaves only the bar at the top.
 * The sheet also holds the observation card and the time slat, which on wider screens stand on
 * the map. Drawn across, it goes to the next or the last event; Back lowers it from full.
 *
 * Public API: Sheet.init(), .isOn(), .attach(map), .selected(on), .list(), .open(), .slat(),
 * .respan().
 */

const Sheet = (() => {
  'use strict';

  // The same condition as the phone block of css/app.css.
  const PHONE = '(max-width: 559.98px), (max-width: 699.98px) and (orientation: portrait)';
  const PEEK = 140; // as --peek in css/app.css: the grip and the timeline
  const LOW = 58; // as --low there: the grip and a record's head
  const HALF = 0.54; // of the screen
  const HALF_PICKED = 0.46; // with a record alone in the sheet
  const FLICK = 0.4; // px per ms, above which a release goes on to the next height
  const ACROSS = 60; // px sideways that step to another event
  const SNAPS = ['peek', 'half', 'full'];

  const _mq = window.matchMedia(PHONE);
  const $ = (id) => document.getElementById(id);

  let _on = false;
  let _map = null;
  let _snap = 'peek';
  let _picked = false; // an event or record is selected
  let _open = { top: 0, bottom: 0 }; // the uncovered stretch of the map, in px of its container
  let _grip = null,
    _slat = null, // holds the time slat
    _span = null, // the years on show, in place of the timeline at full height
    _card = null; // holds the observation card
  let _homes = []; // [{el, parent, next}], each moved element's wide place

  // ---- Heights ----

  // Height of a home indicator under the sheet, already part of --peek and --low.
  function safeBottom() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) || 0;
  }

  function heightOf(snap) {
    const screen = $('app').clientHeight;
    if (snap === 'peek') return (_picked ? LOW : PEEK) + safeBottom();
    if (snap === 'half') return Math.round(screen * (_picked ? HALF_PICKED : HALF));
    return Math.round(screen - bottomOf('ev-strip', 'topbar') - 8);
  }

  // Lower edge of the first of these that is on screen.
  function bottomOf(...ids) {
    const el = ids.map($).find((e) => e && e.offsetHeight);
    return el ? el.getBoundingClientRect().bottom : 0;
  }

  function setHeight(h) {
    $('library').style.height = h + 'px';

    // The map's centre goes to the middle of what stays uncovered.
    const sheet = $('app').clientHeight - Math.min(h, heightOf('half'));
    const top = bottomOf('ev-strip', 'topbar');
    const shift = Math.min(0, Math.round((top + sheet) / 2 - $('mapwrap').clientHeight / 2));
    _open = { top: top - shift, bottom: sheet - shift };
    $('map').style.transform = shift ? `translateY(${shift}px)` : '';

    // How much of the map's lower end the sheet hides: the credits stand on its edge.
    $('map').style.setProperty('--hidden', $('mapwrap').clientHeight + shift - sheet + 'px');
  }

  // The timeline's handles have moved.
  function respan() {
    if (_on && _map) _span.textContent = Atlas.spanLabel();
  }

  function go(snap) {
    if (!_on) return;
    keepBack(snap);
    _snap = snap;
    $('library').dataset.snap = snap;
    if (snap !== 'full') $('library').classList.remove('tl-open');
    respan();
    _grip.setAttribute('aria-expanded', String(snap !== 'peek'));
    setHeight(heightOf(snap));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) settled(); // no transition to end
  }

  // At full height the sheet hides the map, as a page would: Back lowers it before it leaves the
  // site. The entry is made on the way up and taken back when the sheet is lowered by hand.
  const _raised = () => !!(history.state && history.state.sheet);
  function keepBack(snap) {
    if (snap === 'full' && !_raised()) history.pushState({ sheet: 1 }, '', location.href);
    else if (snap !== 'full' && _snap === 'full' && _raised()) history.back();
  }

  // The map's bands are those of the cards in view, which a change of height changes.
  function onSettled(ev) {
    if (ev.target === $('library') && ev.propertyName === 'height') settled();
  }

  function settled() {
    if (window.Globe) Globe.recheck();
    $('list').dispatchEvent(new Event('scroll'));
  }

  // ---- Dragging ----

  let _drag = null; // {x, y, h, scroller, held, moved, lastY, lastT, speed}

  function begin(x, y, target) {
    _drag = {
      x,
      y,
      h: $('library').offsetHeight,
      scroller: target.closest('.list, .sheet-card'),
      held: null,
      moved: false,
      table: !!target.closest('.rec-tabwrap'), // scrolls sideways itself
      lastX: x,
      lastY: y,
      lastT: performance.now(),
      speed: 0,
    };
  }

  // A drag on the list moves the sheet while there is sheet to move that way: up until it is
  // full, down once the list stands at its top. Otherwise the list scrolls as usual.
  function takes(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) return false;
    if (!_drag.scroller) return true;
    return dy < 0 ? _snap !== 'full' : _drag.scroller.scrollTop <= 0;
  }

  // True while the sheet has hold of the pointer.
  function drag(x, y) {
    const d = _drag;
    if (!d) return false;
    const dx = x - d.x,
      dy = y - d.y;
    if (d.held === null) {
      if (Math.abs(dx) + Math.abs(dy) < 3) return false;
      d.held = takes(dx, dy);
      if (d.held) document.body.classList.add('sheet-drag');
    }
    d.lastX = x;
    if (!d.held) return false;
    const now = performance.now();
    if (now > d.lastT) d.speed = 0.6 * d.speed + (0.4 * (d.lastY - y)) / (now - d.lastT);
    d.lastY = y;
    d.lastT = now;
    d.moved = true;
    setHeight(Math.max(heightOf('peek'), Math.min(heightOf('full'), d.h - dy)));
    return true;
  }

  function release() {
    const d = _drag;
    _drag = null;
    if (d && d.held === false) return stepAcross(d);
    if (!d || !d.held) return;
    document.body.classList.remove('sheet-drag');
    const h = $('library').offsetHeight;
    const flick = performance.now() - d.lastT < 80 && Math.abs(d.speed) > FLICK;
    const ahead = (s) => (d.speed > 0 ? heightOf(s) > h : heightOf(s) < h);
    const from = flick && SNAPS.some(ahead) ? SNAPS.filter(ahead) : SNAPS;
    go(from.reduce((a, b) => (Math.abs(heightOf(b) - h) < Math.abs(heightOf(a) - h) ? b : a)));
  }

  function stepAcross(d) {
    const dx = d.lastX - d.x;
    if (!_picked || d.table || Math.abs(dx) < ACROSS || !window.getSelection().isCollapsed) return;
    Atlas.step(dx < 0 ? 1 : -1);
  }

  function wireDrag() {
    const lib = $('library');
    lib.addEventListener(
      'touchstart',
      (ev) => {
        if (!_on || ev.touches.length > 1 || ev.target.closest('#timeline, .sheet-slat')) return;
        begin(ev.touches[0].clientX, ev.touches[0].clientY, ev.target);
      },
      { passive: true }
    );
    lib.addEventListener(
      'touchmove',
      (ev) => {
        if (_drag && drag(ev.touches[0].clientX, ev.touches[0].clientY) && ev.cancelable) ev.preventDefault();
      },
      { passive: false }
    );
    lib.addEventListener('touchend', release);
    lib.addEventListener('touchcancel', release);

    // A mouse drags by the grip alone; over the list it selects text and turns the wheel.
    let dragged = false;
    _grip.addEventListener('pointerdown', (ev) => {
      dragged = false;
      if (ev.pointerType !== 'mouse') return;
      _grip.setPointerCapture(ev.pointerId);
      begin(ev.clientX, ev.clientY, _grip);
    });
    _grip.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'mouse' && drag(ev.clientX, ev.clientY)) dragged = true;
    });
    _grip.addEventListener('pointerup', (ev) => ev.pointerType === 'mouse' && release());
    _grip.addEventListener('click', () => {
      if (!dragged) go(SNAPS[(SNAPS.indexOf(_snap) + 1) % SNAPS.length]);
    });
    _grip.addEventListener('keydown', (ev) => {
      const step = { ArrowUp: 1, ArrowDown: -1 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      go(SNAPS[Math.max(0, Math.min(SNAPS.length - 1, SNAPS.indexOf(_snap) + step))]);
    });
  }

  // ---- What The Sheet Shows ----

  // A first selection brings the sheet to half height; later ones leave it where the reader
  // put it, unless the map is covered. Clearing the selection gives the map back.
  function selected(on) {
    const before = _picked;
    _picked = on;
    if (!_on) return;
    if (on) {
      go(!before || _snap === 'full' ? 'half' : _snap);
      showPicked();
    } else if (before) go('peek');
  }

  // The list has something new to show.
  function list() {
    if (_on && _snap === 'peek') go('half');
  }

  // The chosen card stands at the top of the list, where even the lowest height shows its head.
  function showPicked() {
    const box = $('list');
    const card = box.querySelector('.reccard.sel, .evcard.sel');
    if (card) box.scrollTop += card.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }

  function takeCard(popup) {
    if (!_on || !/observe-popup/.test(popup.options.className)) return;
    _card.replaceChildren(popup.getElement());
    _card.scrollTop = 0;
    if (_snap !== 'half') go('half');
  }

  // js/atlas.js gives the map once there is one.
  function attach(map) {
    _map = map;
    map.on('popupopen', (ev) => takeCard(ev.popup));
    map.on('popupclose', (ev) => {
      const el = ev.popup.getElement();
      if (el && el.parentNode === _card) el.remove();
    });
  }

  // ---- Entering And Leaving ----

  function move(el, place) {
    _homes.push({ el, parent: el.parentNode, next: el.nextSibling });
    place(el);
  }

  function enter() {
    _on = true;
    const lib = $('library');
    if (_map) _map.closePopup();
    lib.prepend(_grip);
    _grip.setAttribute('aria-label', I18n.t('ui.sheet')); // missed by applyDOM while out of the page
    _grip.after(_slat);
    move($('timeline'), (el) => _slat.after(el));
    $('timeline').after(_card);
    $('reccount').parentNode.before(_span);
    move($('ec-earlier'), (el) => $('reccount').before(el));
    go(_picked ? 'half' : 'peek');
  }

  function leave() {
    _on = false;
    if (_map) _map.closePopup();
    _grip.remove();
    _slat.remove();
    _span.remove();
    _card.remove();
    for (const { el, parent, next } of _homes.splice(0)) parent.insertBefore(el, next);
    $('library').style.height = '';
    $('map').style.transform = '';
    delete $('library').dataset.snap;
    if (_raised()) history.back();
  }

  function sync() {
    if (_mq.matches === _on) return;
    if (_mq.matches) enter();
    else leave();
    if (_map && window.Atlas) Atlas.relayout();
  }

  function init() {
    _grip = document.createElement('button');
    _grip.type = 'button';
    _grip.className = 'sheet-grip';
    _grip.dataset.i18nAria = 'ui.sheet';
    _grip.setAttribute('aria-label', 'Resize the list');
    _grip.setAttribute('aria-controls', 'list');

    _slat = document.createElement('div');
    _slat.className = 'sheet-slat';

    _span = document.createElement('button');
    _span.type = 'button';
    _span.className = 'tl-span';
    _span.addEventListener('click', () => {
      $('library').classList.toggle('tl-open');
      Atlas.relayout();
    });
    window.addEventListener('popstate', () => {
      if (_on && _snap === 'full' && !_raised()) go('half');
      if (window.Permalink) Permalink.touch(); // the entry gone back to has an older address
    });

    // Leaflet's own class, for the rules it gives a popup's parts.
    _card = document.createElement('div');
    _card.className = 'sheet-card leaflet-container';

    wireDrag();
    $('library').addEventListener('transitionend', onSettled);
    const q = $('q');
    q.addEventListener('focus', () => go('full'));
    q.addEventListener('keydown', (ev) => _on && ev.key === 'Enter' && q.blur());
    _mq.addEventListener('change', sync);
    window.addEventListener('resize', () => _on && go(_snap));
    sync();
  }

  return { init, isOn: () => _on, attach, selected, list, open: () => _open, slat: () => _slat, respan };
})();
window.Sheet = Sheet;
