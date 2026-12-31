# web

The records and the eclipse tables cut into small files for the page. Everything here is generated from [`data/records/`](../records/) and [`data/eclipses/`](../eclipses/); changes belong in the source files, which are also the ones to take for any other use.

| File | Content | Read by |
|---|---|---|
| `records/<phenomenon>.json` | For each record the fields needed before its text: identifier, date, place key, source key, civilization and the like. JSON object from the name of a text file to the records in it | [`js/atlas.js`](../../js/atlas.js), when it starts |
| `texts/<phenomenon>/<name>.json` | Whole records, as in `data/records/`, plus `source.locus_shown`: the values of `source.locus` that a `zh-Hans` or `ja` page prints in its own glyphs. JSON array ordered by date, up to about 256 KB | [`js/atlas.js`](../../js/atlas.js), when a card or a search needs them |
| `eclipses/<kind>.json` | One column per field: `date`, `kind`, `magnitude`, `saros`; `peak` in ms after 0h of `date`; `p1`…`p4` in seconds after the whole second of the peak. `span` is the number of years in one file of details | [`js/eclipse-loader.js`](../../js/eclipse-loader.js), when it starts |
| `eclipses/<kind>/<year>.json` | Whole entries of `data/eclipses/<kind>.json` for `span` years from `<year>`. JSON array | [`js/eclipse-loader.js`](../../js/eclipse-loader.js), when an eclipse is shown |

`<name>` of a text file is the first year of the stretch it covers. A single year too large for one file is parted into `<year>.1`, `<year>.2` and so on.
