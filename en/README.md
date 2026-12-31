# <img src="../img/mark.svg" alt="" width="34" style="vertical-align: text-bottom"> Five Millennia Eclipses

[简体中文](../zh-Hans/README.md) · [繁體中文](../zh-Hant/README.md) · **English** · [Français](../fr/README.md) · [Español](../es/README.md) · [Italiano](../it/README.md) · [日本語](../ja/README.md)

<p align="center">
  <img src="../docs/demo/world_map_en.png" width="100%">
</p>

**Site**: <https://higashimado.github.io/FiveMillenniaEclipses/>

**Five Millennia Eclipses** is an open database of astronomical records from history, built on the Leaflet and MapLibre GL JS mapping libraries and the JSONL data format. It holds more than ten thousand public-domain records of celestial phenomena, checks each one against astronomical computation, annotates its date, place, object and source, and presents them all on a single interactive historical map. For every record, the map shows at a glance when and where the event was seen, what it was called and what it actually was.

## Interface

The main page has four parts: the top bar, the map, the timeline and the side panel. The timeline runs along the bottom and the side panel sits on the right.

- **Top bar**: the search box matches a record's original text, translation, footnotes, source, place name, date, civilization and more, and the menus on the right switch the basemap and the language.
- **Map**: [OpenHistoricalMap](https://www.openhistoricalmap.org/) is the default basemap, and its features change with the period shown. Seals on the map mark the civilization and the place of observation of each record.
- **Timeline**: a fisheye timeline that spreads out the years near its focus and packs the distant ones closer together. The focus is adjustable, and the axis carries year ticks and period boundaries. Dots mark the times at which records were observed.
- **Side panel**: the Records view lists the records of phenomena and the Tables view lists the astronomical events. Tabs at the top of the panel switch between types of phenomena, and the pane at the top right shows the total number of entries.

Clicking a seal on the map or an entry in the list opens **event details**. In this mode:

- The map shows the contact curves of the shadow cone and the area where the event was visible, along with the places of all the records of the same event.
- The cartouche lists the event's key figures and its sexagenary day, and the dial below it plays the projection of the shadow cone hour by hour.
- Clicking any place on the map opens an event popup with the eclipse diagram and the timetable of contacts computed for that place.

<p align="center">
  <img src="../docs/demo/event_history_solar_map_en.png" width="100%">
</p>

### Web layout

The site opens in the globe view, and the view button at the lower left switches to the flat map. In the globe view the Earth floats inside the celestial sphere. The sphere is drawn on gold-flecked paper. It shows the Sun, the Moon, the planets, novae, comets and other bodies at the positions computed for the selected time, set against a grid of celestial coordinates, and eight historical artefacts from around the world are drawn in the empty spaces. Selecting a record turns the sphere until the phenomenon comes into view, and a ring marks it. Novae and supernovae are drawn as fine rays. Comets are computed from their orbital elements and drawn with their tail and their path over the 45 days before and after.

<p align="center">
  <img src="../docs/demo/event_history_comet_map_en.png" width="100%">
</p>

### Phone layout

On a phone the site merges the timeline and the side panel into a drawer at the bottom. Dragging the drawer up or down, or tapping the grip at its top edge, switches it between three heights. Tapping a seal or an entry raises the drawer automatically and shows the full text of the record. The icon, the search box and the menus at the top then give way to the cartouche of the event, and its dial moves to the top of the drawer. Swiping the drawer sideways goes to the previous or the next event.

<p align="center">
  <img src="../docs/demo/phone_globe_en.png" width="36%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="../docs/demo/phone_record_en.png" width="36%">
  <br>
</p>

## Records

The corpus currently holds 24,549 records of celestial phenomena, and their English translations total about 1,900,000 words. The records come from 1,610 sources in 51 languages, among them Classical Chinese, English, French, Latin, Dutch, German, Czech, Spanish, Polish and Japanese. They were taken from nearly 30 digital libraries, including [Wikisource](https://wikisource.org/), the [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/), [Delpher](https://www.delpher.nl/), [Kramerius](https://kramerius5.nkp.cz/) of the National Library of the Czech Republic, [Polona](https://polona.pl/) of the National Library of Poland, the [Hemeroteca Nacional Digital de México (HNDM)](https://hndm.iib.unam.mx/), [Gallica](https://gallica.bnf.fr/) and the [Astronomical Society of Japan](https://www.asj.or.jp/). Every text quoted is in the public domain.

### Genres

By purpose and form, the records fall into four broad classes, Histories, Newspapers, Learned writings and Miscellanea, which divide further into 22 subgenres. The subgenre is stored in the `genre` field of [`sources.json`](../data/records/sources.json). The classes differ in style, subject, length and level of detail; see [`SOURCES.md`](../SOURCES.md) for the full list of sources.

| Class | Subgenres | Sources | Records | Share of records | English words | Share of words | Period |
|---|---:|---:|---:|---:|---:|---:|---|
| Histories | 6 | 274 | 16,635 | 67.8% | 475,345 | 25.0% | 720 BCE – 1911 |
| Newspapers | 6 | 930 | 3,689 | 15.0% | 761,979 | 40.0% | 1803 – 1945 |
| Learned writings | 3 | 144 | 2,856 | 11.6% | 516,767 | 27.2% | 1218 BCE – 1943 |
| Miscellanea | 7 | 277 | 1,369 | 5.6% | 148,779 | 7.8% | 2137 BCE – 1950 |
| **Total** | **22** | **1,610** | **24,549** |  | **1,902,870** |  | **2137 BCE – 1950** |

**Histories** are chiefly the official histories of China, Japan, Korea and Vietnam, joined by chronicles from elsewhere in Asia, Europe, Africa and the Americas. Their entries run in unbroken series, are systematically classified and follow a set format; the [Treatise on Astronomy in the *History of Song*](https://zh.wikisource.org/wiki/%E5%AE%8B%E5%8F%B2/%E5%8D%B7053) is a typical example. **Newspapers** belong to the modern era and come from many hands and points of view, ranging from lively scenes of townspeople in the street to editorials and essays that read the sky as a comment on public affairs. **Learned writings** are the work of astronomers and other scholars, mostly printed in the journals of academies and learned societies, and go into great detail; the most consequential of them are the 1919 eclipse observations that confirmed general relativity, [*The Expedition to Sobral*](https://archive.org/details/philtrans06337895). **Miscellanea** take in classics, historical and astronomical works, poems, diaries, letters, codices, inscriptions and clay tablets, such as the line of the *Classic of Poetry* rendered by Legge as "The sun was eclipsed; a thing of very evil omen." Nearly all of the earliest records belong to this class, though the dates and places assigned to many of them are disputed.

<p align="center">
  <img src="../docs/demo/event_history_lunar_map_en.png" width="100%">
</p>

### Structure

The record data are stored as JSONL under [`data/records/`](../data/records/), grouped by phenomenon and civilization. Each record holds its original text, translations and note, together with annotations of date, place, civilization, source, confidence and more. In the same directory, [`manifest.json`](../data/records/manifest.json) holds the file list and record counts, [`sources.json`](../data/records/sources.json) holds titles, authors, volumes, pages and other source details, and [`visibility.json`](../data/records/visibility.json) holds the visibility of each event, found by comparing what the record describes with astronomical computation.

| File | Contents | Used by |
|---|---|---|
| [`data/records/README.md`](../data/records/README.md) | Format notes | — |
| [`data/records/schema.json`](../data/records/schema.json) | Field definitions | — |
| [`data/records/manifest.json`](../data/records/manifest.json) | File inventory | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/sources.json`](../data/records/sources.json) | Source catalogue | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/visibility.json`](../data/records/visibility.json) | Visibility | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/`](../data/records/) `<phenomenon>/<civilization>.jsonl` | The records | — |
| [`data/web/`](../data/web/) `records/`, `texts/` | Copy of the records, read by the page | [`js/atlas.js`](../js/atlas.js) |

`<phenomenon>` is one of `solar`, `lunar`, `appulse`, `conjunction`, `guest` and `comet`, matching the six tabs of the side panel. `<civilization>` is one of 84 values such as `chinese`; see [`civilizations.json`](../data/concordance/civilizations.json).

## Tables

The tables of astronomical events cover the years −3000 to 1999 in [astronomical year numbering](https://en.wikipedia.org/wiki/Astronomical_year_numbering), with 11,871 solar eclipses and 12,046 lunar eclipses. The Besselian elements of the solar eclipses are taken from NASA/Espenak's [*Five Millennium Canon of Solar Eclipses* (5MCSE)](https://eclipse.gsfc.nasa.gov/). The contact curves are computed with the geometry tools of [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas). The canon begins in 2000 BCE, so for the earlier years the project derives its own elements from the [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) ephemeris; the standard deviation of the resulting longitudes lies between 4.48° and 7.30°. The lunar eclipses of every year are computed from the same ephemeris and checked one by one against the lunar catalog of the same series (5MCLE).

The table of comets lists 549 appearances down to 1999 that reached magnitude 6.5, and the table of novae and supernovae 81 eruptions; fainter ones are included where a record names them. The sources are given in [`data/sky/README.md`](../data/sky/README.md).

| File | Contents | Used by | Entries | Size |
|---|---|---|---:|---:|
| [`data/eclipses/README.md`](../data/eclipses/README.md) | Format notes | — | | |
| [`data/eclipses/solar.json`](../data/eclipses/solar.json) | Solar eclipse index | — | 11,871 | 9.7 MB |
| [`data/eclipses/lunar.json`](../data/eclipses/lunar.json) | Lunar eclipse index | — | 12,046 | 12.8 MB |
| [`data/eclipses/events/`](../data/eclipses/events/) `<date>.json` | Contact curves and Besselian polynomials | [`js/eclipse.js`](../js/eclipse.js) | 11,871 | 376 MB |
| [`data/eclipses/bessel-5mcse.json`](../data/eclipses/bessel-5mcse.json) | Besselian elements from 5MCSE | — | 9,506 | 5.8 MB |
| [`data/eclipses/bessel-ancient.json`](../data/eclipses/bessel-ancient.json) | Besselian elements computed from DE441 | — | 2,365 | 2.1 MB |
| [`data/sky/comets.json`](../data/sky/comets.json) | Orbits and brightness of the comets | [`js/sky-marks.js`](../js/sky-marks.js) | 549 | 104 KB |
| [`data/sky/new_stars.json`](../data/sky/new_stars.json) | Novae and supernovae | [`js/sky-marks.js`](../js/sky-marks.js) | 81 | 6 KB |
| [`data/web/eclipses/`](../data/web/eclipses/) | Copy of the indexes, read by the page | [`js/eclipse-loader.js`](../js/eclipse-loader.js) | 23,917 | 24.1 MB |

`<date>` is an astronomical date as defined by [ISO 8601](https://web.archive.org/web/20171019211402/https://www.loc.gov/standards/datetime/ISO_DIS%208601-1.pdf), such as `-000762-06-07` or `1931-10-11`.

<p align="center">
  <img src="../docs/demo/table_solar_map_en.png" width="100%">
</p>

## Concordance

The concordance tables unify the metadata of objects that different sources know by different names, such as Yinghuo (荧惑) for Mars among celestial objects, or Yingtian (应天) for Nanjing among places. They are the authority behind the related fields of the records and the tables. For example, [`gazetteer.json`](../data/concordance/gazetteer.json) holds the names and coordinates of the places of observation, [`xingguan.json`](../data/concordance/xingguan.json) holds the names, extents and connecting lines of the Chinese asterisms, and [`eras.json`](../data/concordance/eras.json) holds the Chinese, Korean, Japanese, Vietnamese and Western Xia era names with their dynasties and the corresponding astronomical years. Further tables cover persons, calendars, terms and more. The `_meta` field at the head of each file gives the definitions.

| File | Contents | Used by | Entries |
|---|---|---|---:|
| [`data/concordance/README.md`](../data/concordance/README.md) | Format notes | — | |
| [`data/concordance/gazetteer.json`](../data/concordance/gazetteer.json) | Places | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 2,246 |
| [`data/concordance/regions.json`](../data/concordance/regions.json) | Regions | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 144 |
| [`data/concordance/civilizations.json`](../data/concordance/civilizations.json) | Civilizations | [`js/atlas.js`](../js/atlas.js), [`js/seal.js`](../js/seal.js) | 84 |
| [`data/concordance/persons.json`](../data/concordance/persons.json) | Person names | [`js/atlas.js`](../js/atlas.js) | 113 |
| [`data/concordance/organizations.json`](../data/concordance/organizations.json) | Institution names | — | 60 |
| [`data/concordance/terms.json`](../data/concordance/terms.json) | Terms | [`js/atlas.js`](../js/atlas.js) | 168 |
| [`data/concordance/calendars.json`](../data/concordance/calendars.json) | Calendars | [`js/atlas.js`](../js/atlas.js) | 21 |
| [`data/concordance/eras.json`](../data/concordance/eras.json) | Era names | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 862 |
| [`data/concordance/xingguan.json`](../data/concordance/xingguan.json) | Chinese star names | [`js/atlas.js`](../js/atlas.js) | 413 |
| [`data/concordance/bodies.json`](../data/concordance/bodies.json) | Celestial body names | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 8 |

The tables read by [`js/atlas.js`](../js/atlas.js) feed the rendering of the page: seals, place names, tooltips, footnotes and so on.

## Running locally

The front end is a static site with no build step. A local preview needs [Node.js](https://nodejs.org/). After cloning the repository, run this in its root directory:

```bash
npm start
```

Then open <http://localhost:8002> in a browser and check that the site displays correctly.

## Layout

- [`index.html`](../index.html), [`js/`](../js/), [`css/`](../css/): the front-end pages
- [`vendor/`](../vendor/): third-party libraries
- [`data/`](../data/): records, tables, concordance, celestial sphere data and localization; conventions in [`data/README.md`](../data/README.md)
- [`licenses/`](../licenses/): full license texts
- [`serve.mjs`](../serve.mjs): the local preview server

## Credits and license

The project's own code is released under the [**GNU General Public License v3.0**](../LICENSE). [`data/records/`](../data/records/), [`data/eclipses/`](../data/eclipses/) and [`data/concordance/`](../data/concordance/) are released under [**CC-BY-SA 4.0**](../licenses/data/CC-BY-SA-4.0.txt), except the original texts. Third-party code, data and fonts keep their own licenses, and the full attributions are in [`ATTRIBUTION.md`](../ATTRIBUTION.md).

| Purpose | Component (version) | Author or source | License |
|---|---|---|---|
| Shadow geometry | [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Higashimado | GPL-3.0 |
| Map engine | [Leaflet](https://leafletjs.com/) 1.9.4 | Volodymyr Agafonkin | BSD-2-Clause |
| Vector rendering | [MapLibre GL JS](https://maplibre.org/) 5.24.0 | MapLibre | BSD-3-Clause |
| Layer bridge | [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) 0.1.3 | MapLibre | ISC |
| Date filtering | [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) 1.3.0 | OpenHistoricalMap | CC0-1.0 |
| Arabic text layout | [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) 0.3.0 | Mapbox | BSD-2-Clause, Unicode |
| Astronomical computation | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 | Don Cross | MIT |
| Eclipse canons | [5MCSE / 5MCLE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak (NASA GSFC) | Public domain, attribution requested |
| Ancient ephemeris | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | JPL | Public domain |
| Comet data | [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html), [NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | NASA | Public domain |
| Nova coordinates | [Wikidata](https://www.wikidata.org/) | Wikidata contributors | CC0-1.0 |
| Earth rotation | [Stephenson, Morrison & Hohenkerk 2016](https://doi.org/10.1098/rspa.2016.0404) | Royal Society | CC BY 4.0 |
| Source texts | [Wikisource](https://wikisource.org/) | Wikisource contributors | CC-BY-SA 4.0 |
| Source texts | [Delpher](https://www.delpher.nl/), [Gallica](https://gallica.bnf.fr/), [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/) and others | The holding institutions | Public domain |
| Historical basemap | [OpenHistoricalMap](https://www.openhistoricalmap.org/) | OHM community | Data CC0 |
| Modern basemap | [CARTO](https://carto.com/) Positron · Voyager | CARTO | © CARTO |
| Modern basemap | [OpenStreetMap](https://www.openstreetmap.org/) standard layer | OSM contributors | ODbL |
| Relief basemap | [Esri World Shaded Relief](https://www.esri.com/) | Esri / USGS | © Esri |
| Basemap data | [OpenStreetMap](https://www.openstreetmap.org/copyright) | OSM contributors | ODbL |
| CJK font | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) | Adobe | OFL |
| Latin font | [Spectral](https://fonts.google.com/specimen/Spectral) | Production Type | OFL |
| Serif fonts | [Noto Serif](https://fonts.google.com/noto) · Naskh Arabic · Serif Armenian · Serif Hebrew | Google | OFL |
| Title font | [KingHwaOldSong](https://fonts.zeoseven.com/) | ZeoSeven Fonts | See the [license file](../licenses/fonts/KingHwaOldSong-LICENSE.md) |

With so many records, some omissions and errors are unavoidable. Additions, corrections and challenges backed by evidence are welcome in the [issues](https://github.com/Higashimado/FiveMillenniaEclipses/issues).
