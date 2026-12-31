/** basemaps.js — the light base tile layers and the topbar layer switcher.
 *
 * Drives the topbar layer <select> (#layer-select in index.html) through selectBase(),
 * which owns the whole swap: layers switch programmatically with no on-map
 * L.control.layers, so Leaflet's `baselayerchange` never fires.
 *
 * Default is OpenHistoricalMap, a TIME-AWARE VECTOR basemap (MapLibre GL) sliced to the
 * timeline's year; falls back to Carto Positron until the MapLibre stack arrives.
 *
 * Public API: Basemaps.init(map) -> { selectBase, chooseBase, getBase, getPick, glBase,
 * onSwitch }; Basemaps.sliceToDate(gl); Basemaps.webgl(); Basemaps.thin(on).
 */

const Basemaps = (() => {
  'use strict';

  // OpenHistoricalMap "main" MapLibre style (site-hosted; tiles CC0).
  const OHM_STYLE = 'https://www.openhistoricalmap.org/map-styles/main/main.json';

  const _link = (href, name) => '<a href="' + href + '" target="_blank" rel="noopener">' + name + '</a>';
  const ATTR_OSM = '© ' + _link('https://www.openstreetmap.org/copyright', 'OpenStreetMap') + ' contributors';
  const ATTR_CARTO = ATTR_OSM + ' © ' + _link('https://carto.com/', 'CARTO');

  // Carto's raster basemaps are keyed and served from ONE host, so `{s}` must not
  // appear in these URLs — there are no sharded subdomains to fill it. This is a
  // client-side key, meant to ship in the page like every web-map tile key does.
  const CARTO_KEY = 'cb1_29kp_1_aeab4d954a96fb23556da6bb';
  const _carto = (style) => 'https://basemaps.cartocdn.com/' + style + '/{z}/{x}/{y}{r}.png?key=' + CARTO_KEY;

  // OHM's data are its own, not a copy of OSM's, which is not credited beside it.
  const ATTR_OHM =
    _link(
      'https://www.openhistoricalmap.org/',
      '<span class="ohm-name">OpenHistoricalMap</span><span class="ohm-short">OHM</span>'
    ) + ' contributors';
  const ATTR_ESRI_RELIEF = 'Tiles © ' + _link('https://www.esri.com/', 'Esri') + ' | Source: Esri, USGS';

  // Shown on a phone alone, where the page's head has no link to the companion site.
  const SISTER =
    '<span class="sister"> | ' + _link('https://higashimado.github.io/SubstellarAtlas/', 'SubstellarAtlas') + '</span>';

  // Without this plugin MapLibre sets Arabic names unjoined and from left to right. Lazy: it is
  // fetched once a tile holds such a name.
  if (window.maplibregl) {
    maplibregl
      .setRTLTextPlugin('vendor/js/mapbox-gl-rtl-text-0.3.0.js', true)
      .catch((e) => console.warn('[Basemaps] RTL text plugin failed:', e));
  }

  // ---- OHM time-slice filtering ----
  // filterByDate(date) hides features whose start/end decdate don't bracket the date.
  // Authoritative clock: TimeState.current with an event selected, else the needle's year.
  let _dateDebounce = null;
  const _ohmDates = new WeakMap(); // GL map → the instant it is sliced to

  let _sliceFlat = null;

  function _currentDate() {
    const sel = window.EclipseLoader && EclipseLoader.selected && EclipseLoader.selected();
    if (!sel && window.Atlas && Atlas.focusYear) {
      // Build the instant by mutating an epoch Date: Date.UTC(y, …) remaps years
      // 0–99 into 1900–1999, which would silently misdate a third of the atlas.
      // Mid-year, so the slice never straddles a year boundary.
      const d = new Date(0);
      d.setUTCFullYear(Atlas.focusYear(), 6, 1);
      return d;
    }
    return typeof TimeState !== 'undefined' && TimeState ? TimeState.current : null;
  }

  // The plugin sets a filter on every layer, and to validate each one MapLibre writes out the
  // whole style again: near a second for this style. The plugin only puts a date into filters
  // that came valid with the style, so they are set unvalidated.
  function _filterByDate(gl, date) {
    const set = gl.setFilter;
    gl.setFilter = (id, filter) => set.call(gl, id, filter, { validate: false });
    try {
      gl.filterByDate(date);
    } finally {
      delete gl.setFilter; // back to the prototype's
    }
  }

  // Apply the current timeline date to one GL map; no-op if the plugin didn't load
  // or the date is unavailable. Idempotence is load-bearing: filterByDate walks
  // every style layer, while this fires on every marker redraw and needle drag.
  function _applyOhmDate(gl) {
    if (!gl || typeof gl.filterByDate !== 'function') return;
    const d = _currentDate();
    if (!d) return;
    const stamp = d.getTime();
    if (stamp === _ohmDates.get(gl)) return;
    try {
      _filterByDate(gl, d);
    } catch (e) {
      // Stamp ONLY on success — a throw (style layers not queryable yet) must stay
      // retryable, or the failure latches for the session, drawing every OHM period at once.
      return;
    }
    _ohmDates.set(gl, stamp);
  }

  // ---- OHM's Names ----

  // Countries are set in the plain face, a little faded. While the names are thinned, seas, islands
  // and states go without theirs and the rest keep apart. All else is as OHM has it.
  const LESSER = /ocean_sea|^islands|^state_points/;
  let _thin = false;
  const _dressed = new Map(); // GL map → whether its names were last thinned

  function _dress(gl) {
    if (_dressed.get(gl) === _thin) return;
    let layers = null;
    try {
      layers = gl.getStyle().layers;
    } catch (_) {
      return; // not up yet, or already gone
    }
    if (!layers || layers.length < 2) return;
    const asIs = { validate: false };
    for (const { id, type, layout } of layers) {
      if (type !== 'symbol' || !layout) continue;
      if (String((layout['text-font'] || [])[0]).endsWith(' Bold')) {
        gl.setLayoutProperty(id, 'text-font', ['OpenHistorical'], asIs);
        gl.setPaintProperty(id, 'text-opacity', 0.82, asIs);
      }
      if (LESSER.test(id)) gl.setLayoutProperty(id, 'visibility', _thin ? 'none' : 'visible', asIs);
      if (/^country/.test(id)) gl.setLayoutProperty(id, 'text-padding', _thin ? 14 : 2, asIs); // px, 2 by default
    }
    _dressed.set(gl, _thin);
  }

  function thin(on) {
    if (_thin === on) return;
    _thin = on;
    [..._dressed.keys()].forEach(_dress);
  }

  // Grab OHM's inner GL map and apply the current date once its style is loaded.
  // Never re-apply on `styledata`: filterByDate's own setFilter() calls re-fire it
  // on every layer, so a styledata listener would loop.
  function _bindOhmDate(ohm) {
    const gl = ohm && ohm.getMaplibreMap && ohm.getMaplibreMap();
    if (!gl) return;

    _sliceFresh(gl);
  }

  // Slice a GL map whose style is new. It carries no filters yet, so the idempotence stamp
  // has to be dropped, or it would be skipped as "already at that date" and render unsliced.
  function _sliceFresh(gl) {
    _ohmDates.delete(gl);
    _dressed.delete(gl);
    const fresh = () => {
      _dress(gl);
      _applyOhmDate(gl);
    };
    gl.once('remove', () => _dressed.delete(gl));
    if (gl.isStyleLoaded && gl.isStyleLoaded()) fresh();
    else gl.once('style.load', fresh);

    // Second, later shot at the same slice: `idle` follows the first complete
    // render, when the layer list is certainly queryable. The stamp makes this
    // free once style.load already succeeded.
    if (gl.once) gl.once('idle', fresh);
  }

  // Report GL trouble; never act on it. MapLibre funnels every severity down one
  // `error` channel, so a fatal style-load failure arrives the same as a routine
  // 404'd tile/glyph. A per-GL-map latch tells them apart by style-load timing.
  function _logGlErrors(gl) {
    let styleUp = !!(gl.isStyleLoaded && gl.isStyleLoaded());
    if (gl.once) gl.once('style.load', () => (styleUp = true));
    gl.on('error', (e) => {
      const err = (e && e.error) || e;
      if (styleUp) {
        console.debug('[Basemaps] OHM tile/glyph error (ignored):', err);
      } else {
        console.warn('[Basemaps] OpenHistoricalMap style failed to load; the base may render blank:', err);
      }
    });
  }

  function _raster(url, opts) {
    return L.tileLayer(url, opts);
  }

  // Whether this browser can open a WebGL context at all. The probe context is released
  // at once, since browsers cap how many a page may hold.
  let _gl = null;
  function _webgl() {
    if (_gl != null) return _gl;
    try {
      const c = document.createElement('canvas');
      const ctx = c.getContext('webgl2') || c.getContext('webgl');
      _gl = !!ctx;
      const lose = ctx && ctx.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch (e) {
      _gl = false;
    }
    return _gl;
  }

  // OHM vector basemap via MapLibre GL. Returns null without WebGL or before the
  // MapLibre stack has loaded; the caller then defaults to Carto Positron.
  function _ohm() {
    if (!_webgl()) return null;
    if (typeof L.maplibreGL !== 'function' || typeof window.maplibregl === 'undefined') return null;
    let layer;
    try {
      layer = L.maplibreGL({ style: OHM_STYLE, attribution: ATTR_OHM + SISTER });
    } catch (e) {
      console.warn('[Basemaps] OHM layer construct failed:', e);
      return null;
    }
    layer.__ohm = true;

    // leaflet-maplibre-gl overrides getAttribution() to return '' (it expects the GL
    // style to carry per-source attribution, which OHM's does not). Force the plain-
    // options path — attribution visibility is a license requirement.
    layer.getAttribution = function () {
      return this.options.attribution || '';
    };

    // The plugin freezes the GL canvas from zoomstart to zoomend. A flyTo cut short by a same-zoom
    // setView (a permalink restore over a selection's fly) never fires zoomend, leaving the canvas
    // offset with a blank strip beside it, so every finished move releases the freeze.
    const events = layer.getEvents;
    layer.getEvents = function () {
      return Object.assign(events.call(this), {
        moveend() {
          if (this._zooming && this._map && !this._map._animatingZoom) this._zoomEnd();
        },
      });
    };
    return layer;
  }

  function init(map) {
    const positron = _raster(_carto('light_all'), {
      maxZoom: 20,
      attribution: ATTR_CARTO + SISTER,
    });
    const voyager = _raster(_carto('rastertiles/voyager'), {
      maxZoom: 20,
      attribution: ATTR_CARTO + SISTER,
    });
    const osm = _raster('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: ATTR_OSM + SISTER,
    });

    // Esri's tile URL is {z}/{y}/{x} (ArcGIS row/col order), the reverse of OSM's
    // {z}/{x}/{y} — swapping them fails silently, with no console error. maxNativeZoom
    // lets Leaflet upsample past native resolution instead of requesting nonexistent zooms.
    const esriRelief = _raster(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
      { maxNativeZoom: 13, maxZoom: 19, attribution: ATTR_ESRI_RELIEF + SISTER }
    );

    // App boot must never depend on the MapLibre stack having landed. OHM is probed
    // here and, if missing, registered later by the poll at the foot of this function;
    // `ohm` is a `let` so the selectBase closure sees it once it arrives.
    let ohm = _ohm();
    let userChoseBase = false;

    // The id the reader (or a restored permalink) explicitly asked for, as opposed
    // to whatever is on screen — only an explicit pick belongs in a shareable URL.
    let pickedBase = null;

    // Ordered base list [{id,layer}], named by ui.layer.<id>. OHM first (the default) when already
    // available. The switcher is #layer-select in the topbar (index.html), not an
    // on-map Leaflet control, so nothing here depends on baselayerchange.
    const bases = [];
    if (ohm) bases.push({ id: 'ohm', layer: ohm });
    bases.push({ id: 'positron', layer: positron });
    bases.push({ id: 'voyager', layer: voyager });
    bases.push({ id: 'osm', layer: osm });
    bases.push({ id: 'esri-relief', layer: esriRelief });
    const _byId = (id) => bases.find((b) => b.id === id);

    let currentBase = null;
    const _switchSubs = [];

    // Switch base layer programmatically. Leaflet fires `baselayerchange` only
    // from a layers-control input; we have no such control, so this owns the
    // whole swap itself (no separate side-effect replication needed).
    function selectBase(id) {
      const b = _byId(id);
      if (!b) return;
      if (currentBase && currentBase.layer !== b.layer && map.hasLayer(currentBase.layer))
        map.removeLayer(currentBase.layer);
      currentBase = b;
      try {
        if (!map.hasLayer(b.layer)) b.layer.addTo(map);
      } catch (e) {
        console.warn('[Basemaps] base layer failed, falling back to Positron:', id, e);
        if (id === 'positron') return;
        _dropBase(b);
        selectBase('positron');
        return;
      }
      if (ohm && b.layer === ohm) _bindOhmDate(ohm); // OHM GL map is rebuilt on re-add
      _syncSelect();
      _switchSubs.forEach((fn) => fn());
    }

    // Take a base that cannot draw out of the list and off the map. Its own teardown may
    // throw as well, having never finished setting up.
    function _dropBase(b) {
      bases.splice(bases.indexOf(b), 1);
      if (b.layer === ohm) ohm = null;
      try {
        map.removeLayer(b.layer);
      } catch (e) {
        delete map._layers[L.stamp(b.layer)];
      }
      populateLayerSelect();
    }

    // Explicit base pick (topbar switcher OR a restored permalink). Resolve the id
    // BEFORE setting the guard: a stale or mistyped base= must not latch userChoseBase,
    // or late-OHM promotion is suppressed for a base that does not exist.
    function chooseBase(id) {
      if (!_byId(id)) return;
      userChoseBase = true;
      pickedBase = id;
      selectBase(id);

      // Nothing else writes the URL on a base switch — Permalink watches only
      // moveend/zoomend and the clocks, so without this the pick lands in the
      // address bar only after the reader happens to pan.
      if (window.Permalink && Permalink.touch) Permalink.touch();
    }

    // Topbar <select>: populated + kept in sync here. Basemaps.init runs before
    // UI.init and OHM registers late, so this file owns the select's lifecycle.
    let _selWired = false;
    function populateLayerSelect() {
      const sel = document.getElementById('layer-select');
      if (!sel) return;
      sel.innerHTML = '';
      bases.forEach((b) => {
        const o = document.createElement('option');
        o.value = b.id;
        o.textContent = I18n.t('ui.layer.' + b.id);
        if (currentBase && b.id === currentBase.id) o.selected = true;
        sel.appendChild(o);
      });
      if (!_selWired) {
        sel.addEventListener('change', () => chooseBase(sel.value));
        _selWired = true;
      }
    }

    function _syncSelect() {
      const sel = document.getElementById('layer-select');
      if (sel && currentBase) sel.value = currentBase.id;
    }

    // Wire the OHM runtime (GL error logging + timeline date filtering) — factored
    // out so it serves both a synchronously-ready OHM and one promoted late.
    function _wireOhmRuntime(layer) {
      // Bind on the layer's own `add`, not map.whenReady: the map is already ready
      // by the time init runs, so whenReady fires before this layer is ever added,
      // and getMaplibreMap() would hand back nothing.
      const onAdd = () => {
        try {
          const gl = layer.getMaplibreMap && layer.getMaplibreMap();
          if (gl && gl.on) _logGlErrors(gl);
        } catch (e) {
          /* ignore — a GL map we cannot reach reports nothing, and draws nothing */
        }
        _bindOhmDate(layer); // initial time-slice filter
      };
      layer.on('add', onAdd);
      if (map.hasLayer(layer)) onAdd();

      // Re-filter when either clock moves. Debounced — the scrubber and needle drag
      // both fire fast, and filterByDate walks every style layer. One shared debounce:
      // _currentDate re-reads the authoritative clock at fire time.
      const scheduleDate = () => {
        // Under the globe the flat map is out of sight; sliceFlat dates it on the way back.
        if (!map.hasLayer(layer) || (window.Globe && Globe.isOn())) return;
        if (_dateDebounce) clearTimeout(_dateDebounce);
        _dateDebounce = setTimeout(() => {
          _applyOhmDate(layer.getMaplibreMap && layer.getMaplibreMap());
        }, 180);
      };
      _sliceFlat = scheduleDate;
      if (typeof TimeState !== 'undefined' && TimeState.subscribe) TimeState.subscribe(scheduleDate);
      if (window.Atlas && Atlas.subscribeFocus) Atlas.subscribeFocus(scheduleDate);
    }

    if (ohm) _wireOhmRuntime(ohm);

    // Default: OHM if it loaded synchronously, else Positron. Always a working base.
    selectBase(ohm ? 'ohm' : 'positron');
    populateLayerSelect();
    I18n.subscribe(populateLayerSelect);

    // Late registration: the async MapLibre stack wasn't ready at init. Poll for it
    // (bounded), then add OHM to the switcher and, unless the reader already chose
    // a base, promote it to the default.
    if (!ohm && _webgl()) {
      let tries = 0;
      const timer = setInterval(() => {
        const late = _ohm();
        if (late) {
          clearInterval(timer);
          ohm = late; // close over for selectBase
          bases.unshift({ id: 'ohm', layer: ohm });
          _wireOhmRuntime(ohm);
          if (!userChoseBase) selectBase('ohm');
          populateLayerSelect();
        } else if (++tries >= 100) {
          // ~15s: give up, stay on Carto
          clearInterval(timer);
        }
      }, 150);
    }

    // The base on screen as a MapLibre style, for the globe: OHM's own style, or the raster
    // tiles under a one-layer style.
    function glBase() {
      const { id, layer } = currentBase;
      const attribution = layer.options.attribution || '';
      if (layer.__ohm) return { id, style: OHM_STYLE, dated: true, attribution };
      const url = layer._url.replace('{r}', L.Browser.retina ? '@2x' : '');
      const maxzoom = layer.options.maxNativeZoom || layer.options.maxZoom;
      const style = {
        version: 8,
        sources: { base: { type: 'raster', tiles: [url], tileSize: 256, maxzoom } },
        layers: [{ id: 'base', type: 'raster', source: 'base' }],
      };
      return { id, style, dated: false, attribution };
    }

    // getBase() → the base id on screen ('ohm'|'positron'|'voyager'|'osm'|'esri-relief');
    // getPick() → the id someone explicitly asked for, else null. chooseBase() for
    // permalink restore (see above). Exposed to window.BasemapsCtl in map-boot.
    return {
      selectBase,
      chooseBase,
      getBase: () => currentBase && currentBase.id,
      getPick: () => pickedBase,
      glBase,
      onSwitch: (fn) => _switchSubs.push(fn),
    };
  }

  return {
    init,
    webgl: _webgl,
    sliceFresh: _sliceFresh,
    sliceToDate: _applyOhmDate,
    thin,
    sliceFlat: () => _sliceFlat && _sliceFlat(),
  };
})();
window.Basemaps = Basemaps;
