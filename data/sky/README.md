# sky

Where the comets, novae and supernovae named in [`data/records/`](../records/) stood in the sky. Keys are the values of `object.designation`. Both files are read by [`js/sky-marks.js`](../../js/sky-marks.js).

| File | Content | Source |
|---|---|---|
| [`comets.json`](comets.json) | Orbits, under `comets`: an array for each comet, one orbit for a comet seen once, one for each return on record of a periodic comet, none where no orbit has been computed | JPL Small-Body Database and JPL Horizons; magnitudes from S. K. Vsekhsvyatskii, *Physical Characteristics of Comets*, in the [NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) |
| [`new_stars.json`](new_stars.json) | J2000 places, under `new_stars` | Wikidata |

| Field | Content |
|---|---|
| `q` | Perihelion distance, au |
| `e` | Eccentricity |
| `i`, `node`, `peri` | Inclination, longitude of the ascending node, argument of perihelion; degrees, ecliptic and equinox of J2000 |
| `tp` | Time of perihelion, Julian day, TDB |
| `h` | Absolute magnitude H10; for a return without one, the median of the comet's others, else JPL's; missing where none is known |
| `ra`, `dec` | Right ascension and declination, degrees, J2000 |
