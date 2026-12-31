# <img src="../img/mark.svg" alt="" width="34" style="vertical-align: text-bottom"> Five Millennia Eclipses

[简体中文](../zh-Hans/README.md) · [繁體中文](../zh-Hant/README.md) · [English](../en/README.md) · [Français](../fr/README.md) · **Español** · [Italiano](../it/README.md) · [日本語](../ja/README.md)

<p align="center">
  <img src="../docs/demo/world_map_es.png" width="100%">
</p>

**Sitio web**: <https://higashimado.github.io/FiveMillenniaEclipses/>

**Five Millennia Eclipses** es una base de datos abierta de registros astronómicos históricos, construida sobre las bibliotecas cartográficas Leaflet y MapLibre GL JS y sobre el formato de datos JSONL. Reúne más de diez mil registros de dominio público sobre fenómenos celestes, contrasta cada uno con el cálculo astronómico, anota su fecha, lugar, objeto y fuente, y los presenta todos sobre un mismo mapa histórico interactivo. De cada testimonio, el mapa muestra de un vistazo cuándo y dónde se observó el fenómeno, con qué nombre se lo llamó y qué era en realidad.

## Interfaz

La página principal consta de cuatro partes: la barra superior, el mapa, la línea de tiempo y el panel lateral. La línea de tiempo ocupa la parte inferior y el panel lateral, la derecha.

- **Barra superior**: el cuadro de búsqueda busca en el texto original, la traducción, las notas, la fuente, el topónimo, la fecha, la civilización y otros campos de los registros, y los menús de la derecha cambian el mapa base y el idioma.
- **Mapa**: [OpenHistoricalMap](https://www.openhistoricalmap.org/) es el mapa base predeterminado, y sus elementos cambian según la época mostrada. Unos sellos sobre el mapa señalan la civilización y el lugar de observación de cada registro.
- **Línea de tiempo**: una cronología con efecto de ojo de pez, que despliega los años cercanos al foco y comprime los lejanos. El foco es ajustable, y la línea lleva marcas de años y límites de los grandes periodos. Unos puntos indican el momento en que se observó cada registro.
- **Panel lateral**: la vista Registros enumera los testimonios de fenómenos y la vista Tablas, los eventos astronómicos. Las pestañas de la parte superior del panel alternan entre tipos de fenómeno, y el recuadro superior derecho muestra el número total de entradas.

Al pulsar un sello del mapa o una entrada de la lista se abre el **detalle del evento**. En este modo:

- El mapa muestra las curvas de contacto del cono de sombra y la zona desde la que el evento fue visible, junto con la ubicación de todos los registros del mismo evento.
- La cartela reúne los datos principales del evento y su día en el ciclo sexagenario, y el dial situado debajo reproduce hora a hora la proyección del cono de sombra.
- Al pulsar cualquier punto del mapa se abre una ventana emergente con el esquema del eclipse y la tabla de contactos calculados para ese lugar.

<p align="center">
  <img src="../docs/demo/event_history_solar_map_es.png" width="100%">
</p>

### Diseño de la página web

El sitio se abre en la vista de globo, y el botón de vista, abajo a la izquierda, permite pasar al mapa plano. En la vista de globo, la Tierra flota dentro de la esfera celeste. La esfera está dibujada sobre papel salpicado de oro. Muestra el Sol, la Luna, los planetas, las novas, los cometas y otros astros en las posiciones calculadas para el momento elegido, sobre una retícula de coordenadas celestes, y en los espacios vacíos se dibujan ocho piezas históricas de todo el mundo. Al seleccionar un registro, la esfera gira hasta que el fenómeno queda a la vista, y un anillo lo señala. Las novas y supernovas se representan con rayos finos. Los cometas se calculan a partir de sus elementos orbitales y se dibujan con su cola y su recorrido durante los 45 días anteriores y posteriores.

<p align="center">
  <img src="../docs/demo/event_history_comet_map_es.png" width="100%">
</p>

### Diseño para teléfono

En el teléfono, el sitio reúne la línea de tiempo y el panel lateral en un cajón en la parte inferior. Al arrastrar el cajón hacia arriba o hacia abajo, o al tocar el tirador de su borde superior, este cambia entre tres alturas. Al tocar un sello o una entrada, el cajón sube automáticamente y muestra el texto completo del registro. El icono, el cuadro de búsqueda y los menús de la parte superior dejan entonces su lugar a la cartela del evento, y su dial pasa a la parte superior del cajón. Al deslizar el cajón hacia un lado se va al evento anterior o al siguiente.

<p align="center">
  <img src="../docs/demo/phone_globe_es.png" width="36%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="../docs/demo/phone_record_es.png" width="36%">
  <br>
</p>

## Registros

El corpus reúne hoy 24 549 registros de fenómenos celestes, y su traducción al español suma unas 1 930 000 palabras. Proceden de 1610 fuentes en 51 lenguas, entre ellas el chino clásico, el inglés, el francés, el latín, el neerlandés, el alemán, el checo, el español, el polaco y el japonés. Los textos se han tomado de cerca de 30 bibliotecas digitales, como [Wikisource](https://wikisource.org/), [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/), [Delpher](https://www.delpher.nl/), [Kramerius](https://kramerius5.nkp.cz/) de la Biblioteca Nacional de la República Checa, [Polona](https://polona.pl/) de la Biblioteca Nacional de Polonia, la [Hemeroteca Nacional Digital de México (HNDM)](https://hndm.iib.unam.mx/), [Gallica](https://gallica.bnf.fr/) y la [Sociedad Astronómica de Japón](https://www.asj.or.jp/). Todos los textos citados son de dominio público.

### Géneros

Según su propósito y su forma, los registros se agrupan en cuatro grandes clases, «Anales», «Prensa», «Escritos científicos» y «Misceláneas», que a su vez se dividen en 22 subgéneros. El subgénero consta en el campo `genre` de [`sources.json`](../data/records/sources.json). Las clases difieren en estilo, tema, extensión y grado de detalle; la lista completa de fuentes está en [`SOURCES.md`](../SOURCES.md).

| Clase | Subgéneros | Fuentes | Registros | % de registros | Palabras en español | % de palabras | Periodo |
|---|---:|---:|---:|---:|---:|---:|---|
| Anales | 6 | 274 | 16 635 | 67,8 % | 489 332 | 25,4 % | 720 a. C. – 1911 |
| Prensa | 6 | 930 | 3689 | 15,0 % | 767 294 | 39,8 % | 1803 – 1945 |
| Escritos científicos | 3 | 144 | 2856 | 11,6 % | 527 598 | 27,4 % | 1218 a. C. – 1943 |
| Misceláneas | 7 | 277 | 1369 | 5,6 % | 144 140 | 7,5 % | 2137 a. C. – 1950 |
| **Total** | **22** | **1610** | **24 549** |  | **1 928 364** |  | **2137 a. C. – 1950** |

Los **Anales** son sobre todo las historias oficiales de China, Japón, Corea y Vietnam, a las que se suman crónicas del resto de Asia, de Europa, de África y de América. Sus asientos forman series ininterrumpidas, están clasificados de manera sistemática y siguen un formato fijo; un ejemplo típico es el [Tratado de Astronomía de la *Historia de Song*](https://zh.wikisource.org/wiki/%E5%AE%8B%E5%8F%B2/%E5%8D%B7053). La **Prensa** pertenece a la época moderna y procede de muchas manos y de puntos de vista muy diversos, desde escenas callejeras llenas de vida hasta editoriales y artículos de opinión que leen el cielo como comentario de la actualidad. Los **Escritos científicos** son obra de astrónomos y otros eruditos, publicados en su mayoría en las revistas de academias y sociedades científicas, y entran en gran detalle; el más trascendental es el de las observaciones del eclipse de 1919 que confirmaron la relatividad general, [*The Expedition to Sobral*](https://archive.org/details/philtrans06337895). Las **Misceláneas** abarcan clásicos, obras históricas y astronómicas, poemas, diarios, cartas, códices, inscripciones y tablillas de arcilla, como el verso del *Clásico de la poesía* «El sol fue eclipsado, presagio de gran desdicha». Casi todos los testimonios más antiguos pertenecen a esta clase, aunque las fechas y los lugares que se les asignan son a menudo discutidos.

<p align="center">
  <img src="../docs/demo/event_history_lunar_map_es.png" width="100%">
</p>

### Estructura

Los registros se guardan en formato JSONL en [`data/records/`](../data/records/), agrupados por fenómeno y civilización. Cada uno contiene el texto original, sus traducciones y una nota, además de anotaciones de fecha, lugar, civilización, fuente, fiabilidad y otros datos. En el mismo directorio, [`manifest.json`](../data/records/manifest.json) contiene la lista de archivos y el número de entradas; [`sources.json`](../data/records/sources.json), los títulos, autores, tomos, páginas y demás datos bibliográficos; y [`visibility.json`](../data/records/visibility.json), la visibilidad de cada evento, obtenida al contrastar lo que describe el registro con el cálculo astronómico.

| Archivo | Contenido | Usado por |
|---|---|---|
| [`data/records/README.md`](../data/records/README.md) | Descripción del formato | — |
| [`data/records/schema.json`](../data/records/schema.json) | Definición de campos | — |
| [`data/records/manifest.json`](../data/records/manifest.json) | Inventario de archivos | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/sources.json`](../data/records/sources.json) | Catálogo de fuentes | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/visibility.json`](../data/records/visibility.json) | Visibilidad | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/`](../data/records/) `<fenómeno>/<civilización>.jsonl` | Los registros | — |
| [`data/web/`](../data/web/) `records/`, `texts/` | Copia de los registros, leída por la página | [`js/atlas.js`](../js/atlas.js) |

`<fenómeno>` toma uno de los valores `solar`, `lunar`, `appulse`, `conjunction`, `guest` y `comet`, que corresponden a las seis pestañas del panel lateral. `<civilización>` toma uno de 84 valores, por ejemplo `chinese`; véase [`civilizations.json`](../data/concordance/civilizations.json).

## Tablas

Las tablas de eventos astronómicos abarcan los años −3000 a 1999 según la [numeración astronómica de años](https://es.wikipedia.org/wiki/Numeración_de_años_astronómica) y comprenden 11 871 eclipses de Sol y 12 046 eclipses de Luna. Los elementos besselianos de los eclipses de Sol proceden del [*Five Millennium Canon of Solar Eclipses* (5MCSE)](https://eclipse.gsfc.nasa.gov/) de la NASA y F. Espenak. Las curvas de contacto se calculan con las herramientas geométricas de [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas). El canon empieza en el 2000 a. C.; para los años anteriores, el proyecto obtiene sus propios elementos a partir de las efemérides [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html), y la desviación típica de las longitudes resultantes oscila entre 4,48° y 7,30°. Los eclipses de Luna de todos los años se calculan con las mismas efemérides y se comprueban uno a uno con el catálogo lunar de la misma serie (5MCLE).

La tabla de cometas reúne 549 apariciones hasta 1999 que alcanzaron la magnitud 6,5, y la de novas y supernovas 81 erupciones; las más débiles se incluyen cuando algún registro las nombra. Las fuentes se indican en [`data/sky/README.md`](../data/sky/README.md).

| Archivo | Contenido | Usado por | Entradas | Tamaño |
|---|---|---|---:|---:|
| [`data/eclipses/README.md`](../data/eclipses/README.md) | Descripción del formato | — | | |
| [`data/eclipses/solar.json`](../data/eclipses/solar.json) | Índice de eclipses de Sol | — | 11 871 | 9,7 MB |
| [`data/eclipses/lunar.json`](../data/eclipses/lunar.json) | Índice de eclipses de Luna | — | 12 046 | 12,8 MB |
| [`data/eclipses/events/`](../data/eclipses/events/) `<fecha>.json` | Curvas de contacto y polinomios besselianos | [`js/eclipse.js`](../js/eclipse.js) | 11 871 | 376 MB |
| [`data/eclipses/bessel-5mcse.json`](../data/eclipses/bessel-5mcse.json) | Elementos besselianos del 5MCSE | — | 9506 | 5,8 MB |
| [`data/eclipses/bessel-ancient.json`](../data/eclipses/bessel-ancient.json) | Elementos besselianos calculados a partir de DE441 | — | 2365 | 2,1 MB |
| [`data/sky/comets.json`](../data/sky/comets.json) | Órbitas y brillo de los cometas | [`js/sky-marks.js`](../js/sky-marks.js) | 549 | 104 KB |
| [`data/sky/new_stars.json`](../data/sky/new_stars.json) | Novas y supernovas | [`js/sky-marks.js`](../js/sky-marks.js) | 81 | 6 KB |
| [`data/web/eclipses/`](../data/web/eclipses/) | Copia de los índices, leída por la página | [`js/eclipse-loader.js`](../js/eclipse-loader.js) | 23 917 | 24,1 MB |

`<fecha>` es una fecha astronómica tal como la define la norma [ISO 8601](https://web.archive.org/web/20171019211402/https://www.loc.gov/standards/datetime/ISO_DIS%208601-1.pdf), por ejemplo `-000762-06-07` o `1931-10-11`.

<p align="center">
  <img src="../docs/demo/table_solar_map_es.png" width="100%">
</p>

## Concordancias

Las tablas de concordancia unifican los metadatos de los objetos que las fuentes llaman por nombres distintos, como Yinghuo (荧惑) para Marte entre los astros o Yingtian (应天) para Nankín entre los lugares. Sirven de referencia para los campos correspondientes de los registros y de las tablas. Por ejemplo, [`gazetteer.json`](../data/concordance/gazetteer.json) contiene los nombres y coordenadas de los lugares de observación; [`xingguan.json`](../data/concordance/xingguan.json), los nombres, la extensión y el trazado de los asterismos chinos; y [`eras.json`](../data/concordance/eras.json), las eras china, coreana, japonesa, vietnamita y de los Xia Occidentales con su dinastía y el año astronómico correspondiente. Hay además tablas de personas, calendarios, términos y otras; el campo `_meta` al principio de cada archivo recoge sus definiciones.

| Archivo | Contenido | Usado por | Entradas |
|---|---|---|---:|
| [`data/concordance/README.md`](../data/concordance/README.md) | Descripción del formato | — | |
| [`data/concordance/gazetteer.json`](../data/concordance/gazetteer.json) | Lugares | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 2246 |
| [`data/concordance/regions.json`](../data/concordance/regions.json) | Regiones | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 144 |
| [`data/concordance/civilizations.json`](../data/concordance/civilizations.json) | Civilizaciones | [`js/atlas.js`](../js/atlas.js), [`js/seal.js`](../js/seal.js) | 84 |
| [`data/concordance/persons.json`](../data/concordance/persons.json) | Nombres de personas | [`js/atlas.js`](../js/atlas.js) | 113 |
| [`data/concordance/organizations.json`](../data/concordance/organizations.json) | Nombres de instituciones | — | 60 |
| [`data/concordance/terms.json`](../data/concordance/terms.json) | Términos | [`js/atlas.js`](../js/atlas.js) | 168 |
| [`data/concordance/calendars.json`](../data/concordance/calendars.json) | Calendarios | [`js/atlas.js`](../js/atlas.js) | 21 |
| [`data/concordance/eras.json`](../data/concordance/eras.json) | Eras | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 862 |
| [`data/concordance/xingguan.json`](../data/concordance/xingguan.json) | Nombres chinos de estrellas | [`js/atlas.js`](../js/atlas.js) | 413 |
| [`data/concordance/bodies.json`](../data/concordance/bodies.json) | Nombres de astros | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 8 |

Las tablas que lee [`js/atlas.js`](../js/atlas.js) sirven para dibujar la página: sellos, topónimos, ventanas emergentes, notas, etc.

## Ejecución

La parte visible del sitio es estática y no requiere compilación. La vista previa local necesita [Node.js](https://nodejs.org/). Tras clonar el repositorio, basta ejecutar en su raíz:

```bash
npm start
```

Después se abre <http://localhost:8002> en un navegador y se comprueba que el sitio se muestra correctamente.

## Directorios

- [`index.html`](../index.html), [`js/`](../js/), [`css/`](../css/): las páginas del sitio
- [`vendor/`](../vendor/): bibliotecas de terceros
- [`data/`](../data/): registros, tablas, concordancias, datos de la esfera celeste y traducciones de la interfaz; convenciones en [`data/README.md`](../data/README.md)
- [`licenses/`](../licenses/): textos completos de las licencias
- [`serve.mjs`](../serve.mjs): servidor de vista previa local

## Créditos y licencia

El código propio del proyecto se publica bajo la [**GNU General Public License v3.0**](../LICENSE). [`data/records/`](../data/records/), [`data/eclipses/`](../data/eclipses/) y [`data/concordance/`](../data/concordance/) se publican bajo [**CC-BY-SA 4.0**](../licenses/data/CC-BY-SA-4.0.txt), salvo los textos originales. El código, los datos y las tipografías de terceros conservan sus propias licencias; las atribuciones completas figuran en [`ATTRIBUTION.md`](../ATTRIBUTION.md).

| Uso | Componente (versión) | Autor o fuente | Licencia |
|---|---|---|---|
| Geometría de la sombra | [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Higashimado | GPL-3.0 |
| Motor cartográfico | [Leaflet](https://leafletjs.com/) 1.9.4 | Volodymyr Agafonkin | BSD-2-Clause |
| Renderizado vectorial | [MapLibre GL JS](https://maplibre.org/) 5.24.0 | MapLibre | BSD-3-Clause |
| Puente entre capas | [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) 0.1.3 | MapLibre | ISC |
| Filtrado por fecha | [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) 1.3.0 | OpenHistoricalMap | CC0-1.0 |
| Composición del árabe | [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) 0.3.0 | Mapbox | BSD-2-Clause, Unicode |
| Cálculo astronómico | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 | Don Cross | MIT |
| Cánones de eclipses | [5MCSE / 5MCLE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak (NASA GSFC) | Dominio público; se solicita atribución |
| Efemérides antiguas | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | JPL | Dominio público |
| Datos de cometas | [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html), [NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | NASA | Dominio público |
| Coordenadas de novas | [Wikidata](https://www.wikidata.org/) | Colaboradores de Wikidata | CC0-1.0 |
| Rotación terrestre | [Stephenson, Morrison & Hohenkerk 2016](https://doi.org/10.1098/rspa.2016.0404) | Royal Society | CC BY 4.0 |
| Textos de origen | [Wikisource](https://wikisource.org/) | Colaboradores de Wikisource | CC-BY-SA 4.0 |
| Textos de origen | [Delpher](https://www.delpher.nl/), [Gallica](https://gallica.bnf.fr/), [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/), etc. | Instituciones depositarias | Dominio público |
| Mapa base histórico | [OpenHistoricalMap](https://www.openhistoricalmap.org/) | Comunidad OHM | Datos CC0 |
| Mapa base moderno | [CARTO](https://carto.com/) Positron · Voyager | CARTO | © CARTO |
| Mapa base moderno | [OpenStreetMap](https://www.openstreetmap.org/) capa estándar | Colaboradores de OSM | ODbL |
| Mapa base de relieve | [Esri World Shaded Relief](https://www.esri.com/) | Esri / USGS | © Esri |
| Datos del mapa base | [OpenStreetMap](https://www.openstreetmap.org/copyright) | Colaboradores de OSM | ODbL |
| Tipografía CJK | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) | Adobe | OFL |
| Tipografía latina | [Spectral](https://fonts.google.com/specimen/Spectral) | Production Type | OFL |
| Tipografías con serifa | [Noto Serif](https://fonts.google.com/noto) · Naskh Arabic · Serif Armenian · Serif Hebrew | Google | OFL |
| Tipografía de títulos | [KingHwaOldSong](https://fonts.zeoseven.com/) | ZeoSeven Fonts | Véase el [archivo de licencia](../licenses/fonts/KingHwaOldSong-LICENSE.md) |

Con tantos registros, es inevitable que haya algunas omisiones y errores. Las adiciones, correcciones y objeciones respaldadas con pruebas son bienvenidos en las [issues](https://github.com/Higashimado/FiveMillenniaEclipses/issues).
