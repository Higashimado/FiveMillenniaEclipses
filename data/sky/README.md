# sky

The comets, novae and supernovae named in [`data/records/`](../records/), and every other one down to 1999 that reached magnitude 6.5. Keys are the values of `object.designation`. Both files are written by [`build/stage1_events/fetch_transients.py`](../../build/stage1_events/fetch_transients.py) and read by [`js/sky-marks.js`](../../js/sky-marks.js), for the places in the sky and for the tables.

Comets: those with a computed orbit. Before 1609 all are included, since whatever was seen was seen by eye. Magnitudes are computed from `h`, on the days the comet stood 15° or more from the Sun. Comets since 1926 that reached the fourth magnitude have the observed one, from [Brightest comets seen since 1926](http://www.icq.eps.harvard.edu/brightest.html), *International Comet Quarterly*. Novae: those of the Milky Way whose listed magnitude reaches 6.5, without the entries the list itself marks as doubtful; supernovae: those of 185, 1006, 1054, 1181, 1572, 1604, 1885 and 1987. The guest stars of 386 and 393 are left out, as the corpus has no record of them.

| File | Content | Source |
|---|---|---|
| [`comets.json`](comets.json) | Orbits, under `comets`: an array for each comet, one orbit for a comet seen once, one for each return of a periodic comet, none where no orbit has been computed | JPL Small-Body Database and JPL Horizons; magnitudes from S. K. Vsekhsvyatskii, *Physical Characteristics of Comets*, in the [NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) |
| [`new_stars.json`](new_stars.json) | J2000 places and eruptions, under `new_stars` | [List of Novae in the Milky Way](http://www.cbat.eps.harvard.edu/nova_list.html), Central Bureau for Astronomical Telegrams; recurrent novae from [B. E. Schaefer 2010](https://arxiv.org/abs/0912.4426); places of the recorded stars from Wikidata |

| Field | Content |
|---|---|
| `q` | Perihelion distance, au |
| `e` | Eccentricity |
| `i`, `node`, `peri` | Inclination, longitude of the ascending node, argument of perihelion; degrees, ecliptic and equinox of J2000 |
| `tp` | Time of perihelion, Julian day, TDB |
| `h` | Absolute magnitude H10; for a return without one, the median of the comet's others, else JPL's; missing where none is known |
| `near` | Date of the closest approach to the Earth, and the distance, au |
| `bright` | Date of the greatest brightness, and the magnitude; the magnitude is missing where `h` is |
| `name` | Of a comet, its discoverers, where the key does not name them; of a star, another designation in use |
| `ra`, `dec` | Right ascension and declination, degrees, J2000 |
| `seen` | One entry for each eruption: date of discovery or of maximum, and the magnitude reached |
