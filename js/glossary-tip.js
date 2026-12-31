/**
 * glossary-tip.js — themed "definition card" replacing the native `title` tooltip.
 * Term labels carry a `data-gloss="…"` (encyclopedic card) or `data-tip="…"`
 * (compact .is-label chip) attribute.
 *
 * A single delegated listener on the document drives one shared card element, so
 * it survives popup DOM being re-inserted without re-binding per element. This is
 * the site's only tooltip mechanism: nothing else may emit a native `title=`.
 */

(function () {
  'use strict';

  const MARGIN = 8; // gap between the term and the card
  const EDGE = 8; // viewport edge padding for horizontal clamping
  const GRACE = 150; // ms the card lingers so a mouse can cross the gap onto it

  let tip = null;
  let activeEl = null;
  let hideTimer = null;

  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'glossary-tip';
    tip.setAttribute('role', 'tooltip');

    // Hovering the card itself (to select/copy its text) must keep it alive:
    // cancel a pending hide on enter, re-arm it on leave. Bound once — the card
    // element persists for the page's lifetime.
    tip.addEventListener('mouseenter', cancelHide);
    tip.addEventListener('mouseleave', scheduleHide);
    document.body.appendChild(tip);
    return tip;
  }

  function position(target) {
    const el = ensureTip();
    const r = target.getBoundingClientRect();

    // Measure after content/visibility so width/height are real.
    const tw = el.offsetWidth;
    const th = el.offsetHeight;

    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    // Centre horizontally over the term, clamped to the viewport.
    const centre = r.left + r.width / 2;
    let left = centre - tw / 2;
    left = Math.max(EDGE, Math.min(left, vw - tw - EDGE));

    // Prefer above the term; flip below when there isn't room.
    let top = r.top - th - MARGIN;
    const below = top < EDGE && r.bottom + MARGIN + th <= vh - EDGE;
    if (below) top = r.bottom + MARGIN;
    el.classList.toggle('is-below', below);

    // Arrow points back at the term's centre even after horizontal clamping.
    const arrow = Math.max(10, Math.min(centre - left, tw - 10));
    el.style.setProperty('--tip-arrow', arrow + 'px');
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, GRACE);
  }

  function cancelHide() {
    clearTimeout(hideTimer);
    hideTimer = null;
  }

  // Assembled from nodes, never from a markup string: only the double quote was escaped
  // on the value's way into the attribute, so assigning it as HTML is an injection site.
  // The head and each line of the text are blocks of their own.
  function fill(el, text, head) {
    el.textContent = '';
    if (head) el.appendChild(block('gt-head', head));
    text.split('\n').forEach((line) => el.appendChild(block('gt-line', line)));
  }

  function block(cls, text) {
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = text;
    return div;
  }

  // A card ends without a full stop. A Latin period stays where the last word is an
  // abbreviation (a. C., d.C., p.m.): two letters or fewer, or a dot inside the word.
  function bare(text) {
    if (!text) return text;
    if (/[。．]$/.test(text)) return text.slice(0, -1);
    const m = /(\S+)\.$/.exec(text);
    return m && !m[1].includes('.') && m[1].replace(/\P{L}/gu, '').length > 2 ? text.slice(0, -1) : text;
  }

  // An open menu speaks for its own button.
  const silent = (target) => target.classList.contains('isel-open');

  // A button may change its name, or open its menu, under the pointer.
  const watcher = new MutationObserver(() => {
    if (!activeEl) return;
    if (silent(activeEl)) hide();
    else show(activeEl);
  });

  function show(target) {
    if (silent(target)) return;

    // Data-gloss → encyclopedic definition card; data-tip → compact name-label
    // chip (control/layer names). The card style differs via .is-label.
    const text = bare(target.getAttribute('data-gloss') || target.getAttribute('data-tip'));
    if (!text) return;
    cancelHide();
    if (activeEl !== target) {
      watcher.disconnect();
      watcher.observe(target, { attributes: true, attributeFilter: ['data-gloss', 'data-tip', 'class'] });
    }
    activeEl = target;
    const el = ensureTip();
    el.classList.toggle('is-label', !target.hasAttribute('data-gloss'));
    fill(el, text, target.getAttribute('data-gloss-head'));
    el.style.left = '-9999px'; // render off-screen to measure before placing
    el.classList.add('is-visible');
    position(target);
  }

  function hide() {
    cancelHide();
    watcher.disconnect();
    activeEl = null;
    if (tip) tip.classList.remove('is-visible');
  }

  const SELECTOR = '[data-gloss],[data-tip]';

  // ---- Touch Path ----
  // Hover never happens on a touchscreen, so taps drive the card instead: tap a term
  // to show it, tap it again to hide, tap elsewhere to hide or move to the new term.
  let lastPointerType = '';
  let lastTapTarget = null;

  function onPointerDown(e) {
    lastPointerType = e.pointerType || '';
  }

  function onClick(e) {
    if (lastPointerType !== 'touch') return;
    const target = (e.target.closest && e.target.closest(SELECTOR)) || null;

    // Compare against the PREVIOUS tap's element, not activeEl: a tap fires a
    // synthetic mouseover before its click, so activeEl is already this target
    // on the first tap and a naive toggle would hide the card immediately.
    const prev = lastTapTarget;
    lastTapTarget = target;
    if (!target) {
      hide();
      return;
    }
    if (target === prev && activeEl === target) {
      hide();
      lastTapTarget = null;
      return;
    }
    show(target);
  }

  function onOver(e) {
    const target = e.target.closest && e.target.closest(SELECTOR);
    if (!target || target === activeEl) return;
    show(target);
  }

  function onOut(e) {
    if (!activeEl) return;

    // Hide only when leaving the active term (not when moving within it).
    const to = e.relatedTarget;
    if (to && activeEl.contains(to)) return;
    if (to && to.closest && to.closest(SELECTOR) === activeEl) return;

    // Delayed, not immediate: the cursor may be heading across the gap onto the
    // card. Landing on another term or the card itself cancels this.
    scheduleHide();
  }

  function init() {
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    document.addEventListener('focusin', onOver, true);
    document.addEventListener('focusout', onOut, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);

    // A fixed-position card goes stale on scroll/resize — drop it.
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
