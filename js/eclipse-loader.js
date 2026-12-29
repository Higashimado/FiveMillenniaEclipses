/**
 * eclipse-loader.js — event index owner and selection manager.
 *
 * Guarantees the page never renders all events at once: it owns the index,
 * decides WHICH event's contact curves to show, and calls the reused Eclipse
 * controller's selectEvent(). The heavy rendering stays in eclipse.js.
 *
 * data/web/eclipses/{solar,lunar}.json holds a line for each eclipse: date, kind,
 * magnitude, saros and contact times. details() fills in the rest, some decades at a time.
 */

const EclipseLoader = (() => {
  'use strict';
  let _map = null,
    _ctl = null;
  let _all = []; // merged, sorted-by-peak events
  let _selectedIdx = -1;
  let _ready = null; // settles once the tables are in, or have failed to arrive

  const _span = {}; // kind → years in one file of details
  const _files = new Map(); // file of details → the Promise of its events being filled in

  const _get = (url) =>
    fetch(url).then((r) => {
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return r.json();
    });

  // Service window, matching atlas.js and time.js.
  const _yearOf = (e) => parseInt(e.date, 10);
  const _inWindow = (e) => _yearOf(e) >= -3000 && _yearOf(e) <= 1999;

  // The file gives the peak in ms after 0h of the event's date, and each contact in seconds
  // after the whole second of the peak.
  function _events(kind, table) {
    const names = kind === 'solar' ? ['p1', 'p4'] : ['p1', 'u1', 'u2', 'u3', 'u4', 'p4'];
    _span[kind] = table.span;
    return table.date.map((date, i) => {
      const peakMs = Date.parse(date + 'T00:00:00Z') + table.peak[i];
      const iso = (ms) => new Date(ms).toISOString();
      const e = {
        date,
        kind: table.kind[i],
        magnitude: table.magnitude[i],
        saros: table.saros[i],
        _kind: kind,
        _peakMs: peakMs,
        _full: false,
      };
      const times = {};
      for (const name of names) {
        const s = table[name][i];
        times[name] = s == null ? null : iso(Math.floor(peakMs / 1000) * 1000 + s * 1000);
      }
      if (kind === 'solar')
        Object.assign(e, times, { peak: { time: iso(peakMs) }, _curves_url: `events/${date}.json` });
      else e.times = Object.assign(times, { peak: iso(peakMs) });

      // Bounds of the outer contacts, which the local circumstances scan.
      e._p1Ms = Date.parse(times.p1);
      e._p4Ms = Date.parse(times.p4);
      return e;
    });
  }

  async function _loadIndexes() {
    const parts = await Promise.all(
      ['solar', 'lunar'].map((kind) =>
        _get(`data/web/eclipses/${kind}.json`)
          .then((table) => _events(kind, table))
          .catch(() => [])
      )
    );
    _all = parts
      .flat()
      .filter(_inWindow)
      .sort((a, b) => a._peakMs - b._peakMs);
  }

  // Fill in everything known of these events. Resolves once it is in or has failed to
  // arrive; a failure is asked for again next time.
  function details(events) {
    const files = new Set();
    for (const e of events) {
      if (e._full) continue;
      const span = _span[e._kind];
      files.add(e._kind + '/' + Math.floor(_yearOf(e) / span) * span);
    }
    return Promise.all([...files].map(_bringFile));
  }

  function _bringFile(file) {
    if (_files.has(file)) return _files.get(file);
    const kind = file.split('/')[0];
    const job = _get(`data/web/eclipses/${file}.json`)
      .then((rows) => {
        const byDate = new Map(rows.map((row) => [row.date, row]));
        for (const e of _all) {
          if (e._kind === kind && byDate.has(e.date)) Object.assign(e, byDate.get(e.date), { _full: true });
        }
      })
      .catch((err) => {
        _files.delete(file);
        console.warn('[eclipse-loader] details failed; next ask retries:', file, err);
      });
    _files.set(file, job);
    return job;
  }

  // The event of a day with its details in, or null.
  async function find(date, kind) {
    await whenReady();
    const e = _all.find((x) => x.date === date && x._kind === kind) || null;
    if (e) await details([e]);
    return e;
  }

  function selectIndex(i) {
    if (i < 0 || i >= _all.length) return;
    _selectedIdx = i;
    const e = _all[i];
    _ctl.selectEvent(e);
    if (e._full) return;

    // Chosen ahead of its details: draw it again once they are in.
    details([e]).then(() => {
      if (!e._full || selected() !== e) return;
      _ctl.selectEvent(e);
      Atlas.eventArrived();
    });
  }

  function selectByDate(date, kind) {
    const i = _all.findIndex((e) => e.date === date && (!kind || e._kind === kind));
    if (i >= 0) selectIndex(i);
    return i >= 0;
  }

  // Drop the selection: tear down the engine's live footprint + selected curves
  // (its soloLayer 'remove' hook clears curves + unlocks range) and forget the
  // index so selected() returns null. Called by Atlas.clearEventSel on close.
  function deselect() {
    _selectedIdx = -1;
    if (_ctl && _ctl.deselect) _ctl.deselect();
  }

  function next() {
    selectIndex(Math.min(_selectedIdx + 1, _all.length - 1));
  }

  function prev() {
    selectIndex(Math.max(_selectedIdx - 1, 0));
  }

  function all() {
    return _all;
  }

  // Currently-selected event (or null) — lets the atlas scrub baseline on its peak.
  function selected() {
    return _selectedIdx >= 0 && _selectedIdx < _all.length ? _all[_selectedIdx] : null;
  }

  function peakMs(e) {
    return e ? e._peakMs : null;
  }

  // Boot does not wait for the tables, and selectByDate finds nothing until they are in:
  // a caller that must have its event waits here first. Never rejects, so a table that
  // failed to load costs the figure and nothing after it.
  function whenReady() {
    return _ready || Promise.resolve();
  }

  // Lands in ambient-overview mode with nothing selected, since the live footprint
  // and selected-event layer are user-triggered. URL restore is centralized in
  // js/permalink.js instead, applied once at the end of boot after Atlas is ready.
  function init(map, ctl) {
    _map = map;
    _ctl = ctl;
    _ready = _loadIndexes().catch((e) => console.warn('[eclipse-loader] tables failed', e));
    return _ready;
  }

  return { init, whenReady, details, find, selectByDate, selectIndex, deselect, next, prev, all, selected, peakMs };
})();
window.EclipseLoader = EclipseLoader;
