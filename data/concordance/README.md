# concordance

## Files

| File | Content | Payload | Entries | Read by |
|---|---|---|---:|---|
| [`xingguan.json`](xingguan.json) | Chinese asterisms and star names, lunar lodges and the twelve stations, with modern identifications | `xingguan`: object keyed by name | 413 | [`js/atlas.js`](../../js/atlas.js), [`js/notes.js`](../../js/notes.js) |
| [`eras.json`](eras.json) | Era names and regnal names, grouped into lines: Chinese (−139 to 1911), Japanese (645 to present), Vietnamese (989 to 1886), Western Xia (1038 to 1224), and undated lists of other Chinese, Korean and Japanese names cited in the records | `lines`: object keyed by line, each with `eras`: array | 862 | [`js/atlas.js`](../../js/atlas.js), [`js/supplied.js`](../../js/supplied.js) |
| [`gazetteer.json`](gazetteer.json) | Places of the records: historical and modern names, period of validity, coordinates | `places`: object keyed by `place.key` | 2,246 | [`js/atlas.js`](../../js/atlas.js), [`js/place-name.js`](../../js/place-name.js) |
| [`civilizations.json`](civilizations.json) | Display names for the values of `civilization` | `civs`: object keyed by `civilization` | 84 | [`js/atlas.js`](../../js/atlas.js), [`js/seal.js`](../../js/seal.js) |
| [`regions.json`](regions.json) | Reference points for naming locations without a nearby gazetteer entry | `anchors`: array | 144 | [`js/atlas.js`](../../js/atlas.js), [`js/place-name.js`](../../js/place-name.js) |
| [`organizations.json`](organizations.json) | News agencies, observatories, academies, colleges and learned societies | `organizations`: object keyed by identifier | 60 | Not read by the page |
| [`calendars.json`](calendars.json) | Non-Chinese calendars and eras, with month, day and hour names | `calendars`: object keyed by calendar | 21 | [`js/atlas.js`](../../js/atlas.js), [`js/notes.js`](../../js/notes.js) |
| [`persons.json`](persons.json) | Personal names | `persons`: object keyed by identifier | 113 | [`js/atlas.js`](../../js/atlas.js), [`js/notes.js`](../../js/notes.js) |
| [`terms.json`](terms.json) | Units of measure, astronomical terms and names of lunar features | `terms`: object keyed by identifier | 168 | [`js/atlas.js`](../../js/atlas.js), [`js/notes.js`](../../js/notes.js) |
| [`bodies.json`](bodies.json) | The Moon and the naked-eye planets | `bodies`: object keyed by identifier | 8 | [`js/atlas.js`](../../js/atlas.js), [`js/notes.js`](../../js/notes.js), [`js/supplied.js`](../../js/supplied.js) |

Each file starts with `_meta`, a header object that describes the file (see [`data/README.md`](../README.md)). Fields are defined in `_meta.fields`. The data follows under the key in the Payload column, one entry per line.

## Lookup

Years are astronomical.

- `xingguan`: names are matched against the keys, then against `alias`. A key with a qualifier in parentheses, such as `三公(太微垣)`, denotes one of several asterisms of the same name and is matched in full.
- `eras`, lines `zh`, `ja`, `vi` and `xx`: the era of a given year is the last entry whose `y` is not later than that year; in `vi` and `xx`, `m` is compared as well. The year of the era is counted from `s`, or from `y` where `s` is absent. An entry with `gap` has no era name. Years outside the range of a line have no era.
- `eras`, lines `ko`, `ja-other` and `zh-other`: names only. The year is determined from the text of the record.
- `gazetteer`: a location with several historical names has one entry for each, and `place.key` in the record selects the entry. For a location and a year, the entry is the one whose period, from `since` to `until`, contains the year; of several, the one with the latest `since`. Where none does, `modern` applies.
- `regions`: the nearest point applies. For years before `since`, its name is `before.name`.
- `civilizations`: names denote the tradition of the source or the state of the time, not the ethnicity of the observer. `rus` covers Rus', the Tsardom of Russia and the Russian Empire to 1917; `soviet` covers 1918 to 1991.
- `calendars`: a calendar lists either all months of its year or only those cited in the records. `forms` and Latin-script `names` are matched without regard to case. `names_after_year` is matched only after a year number, optionally followed by *of*, *de*, *di* or *d’*.
- `terms`: `names_after_number` is matched only after a number.
- `persons`, `bodies` and `terms` of the kind `word`: record notes refer to these entries by key. Works cited in notes are listed in [`data/records/sources.json`](../records/sources.json).
