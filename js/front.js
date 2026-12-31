/**
 * front.js — the frontispiece: the leaf the wordmark opens, with five records to begin from, and
 * the one sentence a first visit gets on the map.
 *
 * Public API: Front.init(), .open(), .close().
 */

const Front = (() => {
  'use strict';

  const SEEN = 'fme.seen';

  // [record, civilization of its seal, key of its line]
  const ENTRIES = [
    ['bur-sagale-1', 'assyrian', 'front.entry.bur_sagale'],
    ['babylon-lunar-721', 'babylonian', 'front.entry.babylon'],
    ['songshi-tianwen-guest-10', 'chinese', 'front.entry.sn1054'],
    ['hornstein-weiss-1858-donati', 'austrian', 'front.entry.donati'],
    ['eddington-1919', 'british', 'front.entry.eddington'],
  ];

  const $ = (id) => document.getElementById(id);

  function fill() {
    $('front-entries').replaceChildren(
      ...ENTRIES.map(([id, civ, key]) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = Seal.svg(civ, 20);
        b.append(I18n.t(key));
        b.onclick = () => go(id);
        li.append(b);
        return li;
      })
    );
  }

  function go(id) {
    close();
    Atlas.setMode('records');
    Atlas.ensureRecord(id).then(() => Atlas.select(id));
  }

  function open() {
    dismissHint();
    fill();
    $('front').showModal();
  }

  function close() {
    if ($('front').open) $('front').close();
  }

  function remember() {
    try {
      localStorage.setItem(SEEN, '1');
    } catch (_) {}
  }

  function dismissHint() {
    $('first-hint').hidden = true;
    remember();
  }

  function init() {
    const box = $('front');
    $('front-open').onclick = open;
    box.querySelector('.fr-x').onclick = close;

    // The backdrop belongs to the dialog itself; the leaf covers the rest of it.
    box.addEventListener('click', (ev) => ev.target === box && close());

    // Escape closes the leaf alone, not the selection under it.
    box.addEventListener('keydown', (ev) => ev.stopPropagation());
    I18n.subscribe(() => box.open && fill());

    const hint = $('first-hint');
    hint.querySelector('.fh-go').onclick = open;
    hint.querySelector('.fh-x').onclick = dismissHint;
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN) === '1';
    } catch (_) {}
    const asked = /[?&](r|date)=/.test(location.search);
    hint.hidden = seen || asked;
  }

  return { init, open, close, dismissHint };
})();
window.Front = Front;
