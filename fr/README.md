# <img src="../img/mark.svg" alt="" width="34" style="vertical-align: text-bottom"> Five Millennia Eclipses

[简体中文](../zh-Hans/README.md) · [繁體中文](../zh-Hant/README.md) · [English](../en/README.md) · **Français** · [Español](../es/README.md) · [Italiano](../it/README.md) · [日本語](../ja/README.md)

<p align="center">
  <img src="../docs/demo/world_map_fr.png" width="100%">
</p>

**Site** : <https://higashimado.github.io/FiveMillenniaEclipses/>

**Five Millennia Eclipses** est une base de données ouverte d'observations astronomiques anciennes, construite sur les bibliothèques cartographiques Leaflet et MapLibre GL JS et sur le format de données JSONL. Elle réunit plus de dix mille documents du domaine public relatant des phénomènes célestes. Chacun est confronté au calcul astronomique et annoté de sa date, de son lieu, de son objet et de sa source, puis l'ensemble est présenté sur une même carte historique interactive. Pour chaque témoignage, la carte montre d'un coup d'œil quand et où le phénomène a été observé, sous quel nom on le désignait et ce qu'il était réellement.

## Interface

La page principale se compose de quatre parties : la barre supérieure, la carte, la frise et le panneau latéral. La frise occupe le bas de la page, le panneau latéral la droite.

- **Barre supérieure** : le champ de recherche porte sur le texte original, la traduction, les notes, la source, le nom de lieu, la date, la civilisation et d'autres champs des documents ; les menus de droite changent le fond de carte et la langue.
- **Carte** : [OpenHistoricalMap](https://www.openhistoricalmap.org/) sert de fond par défaut, et ses éléments évoluent avec l'époque affichée. Des sceaux posés sur la carte indiquent la civilisation et le lieu d'observation de chaque document.
- **Frise** : une chronologie à effet fish-eye, qui dilate les années proches du foyer et resserre les plus lointaines. Le foyer est réglable, et la frise est graduée en années et marquée des limites des grandes périodes. Des points y situent la date d'observation de chaque document.
- **Panneau latéral** : la vue Documents recense les observations et la vue Tables les événements astronomiques. Des onglets en haut du panneau font passer d'un type de phénomène à l'autre, et le cadre en haut à droite affiche le nombre total d'entrées.

Un clic sur un sceau de la carte ou sur une entrée de la liste ouvre le **détail de l'événement**. Dans ce mode :

- La carte trace les courbes de contact du cône d'ombre et la zone de visibilité de l'événement, avec l'emplacement de tous les documents qui s'y rapportent.
- Le cartouche donne les chiffres clés de l'événement et son jour dans le cycle sexagésimal ; la molette placée dessous déroule heure par heure la projection du cône d'ombre.
- Un clic en un point quelconque de la carte ouvre une fenêtre contextuelle avec le schéma de l'éclipse et le tableau des contacts calculés pour ce lieu.

<p align="center">
  <img src="../docs/demo/event_history_solar_map_fr.png" width="100%">
</p>

### Disposition de la page web

Le site s'ouvre dans la vue en globe, et le bouton de vue, en bas à gauche, permet de passer à la carte plane. Dans la vue en globe, la Terre flotte à l'intérieur de la sphère céleste. La sphère est dessinée sur un papier moucheté d'or. Elle montre le Soleil, la Lune, les planètes, les novas, les comètes et d'autres astres aux positions calculées pour l'instant choisi, sur un fond quadrillé de coordonnées célestes, et huit objets anciens du monde entier sont dessinés dans les espaces vides. La sélection d'un document fait tourner la sphère céleste jusqu'à ce que le phénomène soit visible, et un anneau le signale. Les novas et les supernovas sont figurées par de fins rayons. Les comètes sont calculées d'après leurs éléments orbitaux et dessinées avec leur queue et leur trajet sur les 45 jours qui précèdent et qui suivent.

<p align="center">
  <img src="../docs/demo/event_history_comet_map_fr.png" width="100%">
</p>

### Disposition sur téléphone

Sur téléphone, le site réunit la frise et le panneau latéral dans un tiroir en bas de l'écran. Faire glisser le tiroir vers le haut ou vers le bas, ou toucher la poignée sur son bord supérieur, le fait passer entre trois hauteurs. Toucher un sceau ou une entrée fait monter le tiroir automatiquement et affiche le texte intégral du document. L'icône, le champ de recherche et les menus du haut cèdent alors la place au cartouche de l'événement, et la molette passe en haut du tiroir. Balayer le tiroir de côté mène à l'événement précédent ou suivant.

<p align="center">
  <img src="../docs/demo/phone_globe_fr.png" width="36%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="../docs/demo/phone_record_fr.png" width="36%">
  <br>
</p>

## Documents

Le corpus compte aujourd'hui 21 127 documents sur des phénomènes célestes, dont la traduction française totalise environ 1 940 000 mots. Ils proviennent de 1 610 sources en 51 langues, parmi lesquelles le chinois classique, l'anglais, le français, le latin, le néerlandais, l'allemand, le tchèque, l'espagnol, le polonais et le japonais. Les textes ont été relevés dans près de 30 bibliothèques numériques, dont [Wikisource](https://wikisource.org/), [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/), [Delpher](https://www.delpher.nl/), [Kramerius](https://kramerius5.nkp.cz/) de la Bibliothèque nationale tchèque, [Polona](https://polona.pl/) de la Bibliothèque nationale de Pologne, la [Hemeroteca Nacional Digital de México (HNDM)](https://hndm.iib.unam.mx/), [Gallica](https://gallica.bnf.fr/) et la [Société astronomique du Japon](https://www.asj.or.jp/). Tous les textes cités appartiennent au domaine public.

### Genres

Selon leur but et leur forme, les documents se répartissent en quatre grandes classes, « Annales », « Presse », « Écrits savants » et « Mélanges », elles-mêmes subdivisées en 22 sous-genres. Le sous-genre est indiqué dans le champ `genre` de [`sources.json`](../data/records/sources.json). Les classes diffèrent par le style, le sujet, la longueur et le degré de détail ; la liste complète des sources figure dans [`SOURCES.md`](../SOURCES.md).

| Classe | Sous-genres | Sources | Documents | Part des documents | Mots en français | Part des mots | Période |
|---|---:|---:|---:|---:|---:|---:|---|
| Annales | 6 | 274 | 13 212 | 62,5 % | 408 720 | 21,1 % | 720 av. J.-C. – 1911 |
| Presse | 6 | 930 | 3 689 | 17,5 % | 817 307 | 42,1 % | 1803 – 1945 |
| Écrits savants | 3 | 144 | 2 857 | 13,5 % | 558 503 | 28,8 % | 1218 av. J.-C. – 1943 |
| Mélanges | 7 | 277 | 1 369 | 6,5 % | 155 181 | 8,0 % | 2137 av. J.-C. – 1950 |
| **Total** | **22** | **1 610** | **21 127** |  | **1 939 711** |  | **2137 av. J.-C. – 1950** |

Les **Annales** sont avant tout les histoires officielles de la Chine, du Japon, de la Corée et du Viêt Nam, complétées par des chroniques du reste de l'Asie, d'Europe, d'Afrique et des Amériques. Leurs relevés forment des séries ininterrompues, classées avec méthode et de forme régulière, à l'exemple du [Traité d'astronomie de l'*Histoire des Song*](https://zh.wikisource.org/wiki/%E5%AE%8B%E5%8F%B2/%E5%8D%B7053). La **Presse** appartient à l'époque moderne ; elle émane de multiples plumes et de points de vue très divers, des scènes de rue pleines de vie aux éditoriaux et aux chroniques qui font du ciel un commentaire sur l'actualité. Les **Écrits savants** sont l'œuvre d'astronomes et d'autres savants, publiés le plus souvent dans les recueils des académies et des sociétés savantes, et entrent dans un grand détail ; le plus marquant est le recueil des observations de l'éclipse de 1919 qui ont confirmé la relativité générale, [*The Expedition to Sobral*](https://archive.org/details/philtrans06337895). Les **Mélanges** rassemblent classiques, ouvrages d'histoire et d'astronomie, poèmes, journaux intimes, lettres, codex, inscriptions et tablettes d'argile, comme ce vers du *Classique des vers* : « Le soleil s'est éclipsé, présage des plus funestes ». Presque tous les témoignages les plus anciens relèvent de cette classe, mais les dates et les lieux qu'on leur attribue sont souvent discutés.

<p align="center">
  <img src="../docs/demo/event_history_lunar_map_fr.png" width="100%">
</p>

### Structure

Les documents sont enregistrés au format JSONL dans [`data/records/`](../data/records/), répartis par phénomène et par civilisation. Chacun contient le texte original, ses traductions et une note, avec les annotations de date, de lieu, de civilisation, de source, de fiabilité, etc. Dans le même répertoire, [`manifest.json`](../data/records/manifest.json) contient la liste des fichiers et le nombre d'entrées, [`sources.json`](../data/records/sources.json) les titres, auteurs, volumes, pages et autres renseignements bibliographiques, et [`visibility.json`](../data/records/visibility.json) la visibilité de chaque événement, établie en confrontant la description du document au calcul astronomique.

| Fichier | Contenu | Utilisé par |
|---|---|---|
| [`data/records/README.md`](../data/records/README.md) | Description du format | — |
| [`data/records/schema.json`](../data/records/schema.json) | Définition des champs | — |
| [`data/records/manifest.json`](../data/records/manifest.json) | Inventaire des fichiers | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/sources.json`](../data/records/sources.json) | Catalogue des sources | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/visibility.json`](../data/records/visibility.json) | Visibilité | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/`](../data/records/) `<phénomène>/<civilisation>.jsonl` | Les documents | — |
| [`data/web/`](../data/web/) `records/`, `texts/` | Copie des documents, lue par la page | [`js/atlas.js`](../js/atlas.js) |

`<phénomène>` prend l'une des valeurs `solar`, `lunar`, `appulse`, `conjunction`, `guest` et `comet`, qui correspondent aux six onglets du panneau latéral. `<civilisation>` prend l'une de 84 valeurs, par exemple `chinese` ; voir [`civilizations.json`](../data/concordance/civilizations.json).

## Tables

Les tables d'événements astronomiques couvrent les années −3000 à 1999 en [numérotation astronomique des années](https://en.wikipedia.org/wiki/Astronomical_year_numbering) et comptent 11 871 éclipses de Soleil et 12 046 éclipses de Lune. Les éléments de Bessel des éclipses de Soleil sont repris du [*Five Millennium Canon of Solar Eclipses* (5MCSE)](https://eclipse.gsfc.nasa.gov/) de la NASA et de F. Espenak. Les courbes de contact sont calculées avec les outils géométriques de [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas). Ce canon commence en 2000 av. J.-C. ; pour les années antérieures, le projet établit ses propres éléments à partir des éphémérides [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html), et l'écart type des longitudes obtenues va de 4,48° à 7,30°. Les éclipses de Lune de toutes les années sont calculées à partir des mêmes éphémérides et vérifiées une à une sur le catalogue lunaire de la même série (5MCLE).

La table des comètes compte 549 apparitions jusqu'en 1999 ayant atteint la magnitude 6,5, et celle des novas et supernovas 81 éruptions ; les plus faibles y figurent lorsqu'un document les nomme. Les sources sont indiquées dans [`data/sky/README.md`](../data/sky/README.md).

| Fichier | Contenu | Utilisé par | Entrées | Taille |
|---|---|---|---:|---:|
| [`data/eclipses/README.md`](../data/eclipses/README.md) | Description du format | — | | |
| [`data/eclipses/solar.json`](../data/eclipses/solar.json) | Index des éclipses de Soleil | — | 11 871 | 9,7 Mo |
| [`data/eclipses/lunar.json`](../data/eclipses/lunar.json) | Index des éclipses de Lune | — | 12 046 | 12,8 Mo |
| [`data/eclipses/events/`](../data/eclipses/events/) `<date>.json` | Courbes de contact et polynômes de Bessel | [`js/eclipse.js`](../js/eclipse.js) | 11 871 | 376 Mo |
| [`data/eclipses/bessel-5mcse.json`](../data/eclipses/bessel-5mcse.json) | Éléments de Bessel du 5MCSE | — | 9 506 | 5,8 Mo |
| [`data/eclipses/bessel-ancient.json`](../data/eclipses/bessel-ancient.json) | Éléments de Bessel calculés d'après DE441 | — | 2 365 | 2,1 Mo |
| [`data/sky/comets.json`](../data/sky/comets.json) | Orbites et éclat des comètes | [`js/sky-marks.js`](../js/sky-marks.js) | 549 | 104 Ko |
| [`data/sky/new_stars.json`](../data/sky/new_stars.json) | Novas et supernovas | [`js/sky-marks.js`](../js/sky-marks.js) | 81 | 6 Ko |
| [`data/web/eclipses/`](../data/web/eclipses/) | Copie des index, lue par la page | [`js/eclipse-loader.js`](../js/eclipse-loader.js) | 23 917 | 24,1 Mo |

`<date>` est une date astronomique au sens de la norme [ISO 8601](https://web.archive.org/web/20171019211402/https://www.loc.gov/standards/datetime/ISO_DIS%208601-1.pdf), par exemple `-000762-06-07` ou `1931-10-11`.

<p align="center">
  <img src="../docs/demo/table_solar_map_fr.png" width="100%">
</p>

## Concordances

Les tables de concordance unifient les métadonnées des objets que les sources désignent sous des noms différents : Yinghuo (荧惑) pour Mars parmi les astres, Yingtian (应天) pour Nankin parmi les lieux. Elles font autorité pour les champs correspondants des documents et des tables. Ainsi, [`gazetteer.json`](../data/concordance/gazetteer.json) contient les noms et les coordonnées des lieux d'observation, [`xingguan.json`](../data/concordance/xingguan.json) les noms, l'étendue et le tracé des astérismes chinois, et [`eras.json`](../data/concordance/eras.json) les ères chinoises, coréennes, japonaises, vietnamiennes et des Xia occidentaux avec leur dynastie et l'année astronomique correspondante. D'autres tables couvrent les personnes, les calendriers, les termes, etc. ; le champ `_meta` en tête de chaque fichier en donne les définitions.

| Fichier | Contenu | Utilisé par | Entrées |
|---|---|---|---:|
| [`data/concordance/README.md`](../data/concordance/README.md) | Description du format | — | |
| [`data/concordance/gazetteer.json`](../data/concordance/gazetteer.json) | Lieux | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 2 244 |
| [`data/concordance/regions.json`](../data/concordance/regions.json) | Régions | [`js/atlas.js`](../js/atlas.js), [`js/place-name.js`](../js/place-name.js) | 144 |
| [`data/concordance/civilizations.json`](../data/concordance/civilizations.json) | Civilisations | [`js/atlas.js`](../js/atlas.js), [`js/seal.js`](../js/seal.js) | 84 |
| [`data/concordance/persons.json`](../data/concordance/persons.json) | Noms de personnes | [`js/atlas.js`](../js/atlas.js) | 113 |
| [`data/concordance/organizations.json`](../data/concordance/organizations.json) | Noms d'institutions | — | 60 |
| [`data/concordance/terms.json`](../data/concordance/terms.json) | Termes | [`js/atlas.js`](../js/atlas.js) | 168 |
| [`data/concordance/calendars.json`](../data/concordance/calendars.json) | Calendriers | [`js/atlas.js`](../js/atlas.js) | 21 |
| [`data/concordance/eras.json`](../data/concordance/eras.json) | Ères | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 844 |
| [`data/concordance/xingguan.json`](../data/concordance/xingguan.json) | Noms d'étoiles chinois | [`js/atlas.js`](../js/atlas.js) | 412 |
| [`data/concordance/bodies.json`](../data/concordance/bodies.json) | Noms d'astres | [`js/atlas.js`](../js/atlas.js), [`js/supplied.js`](../js/supplied.js) | 8 |

Les tables lues par [`js/atlas.js`](../js/atlas.js) servent au rendu de la page : sceaux, noms de lieux, infobulles, notes, etc.

## Lancement

Le frontal est un site statique sans étape de compilation. L'aperçu local nécessite [Node.js](https://nodejs.org/). Après avoir cloné le dépôt, exécuter à sa racine :

```bash
npm start
```

Ouvrir ensuite <http://localhost:8002> dans un navigateur et vérifier que le site s'affiche correctement.

## Arborescence

- [`index.html`](../index.html), [`js/`](../js/), [`css/`](../css/) : les pages du site
- [`vendor/`](../vendor/) : bibliothèques tierces
- [`data/`](../data/) : documents, tables, concordances, données de la sphère céleste et traductions de l'interface ; conventions dans [`data/README.md`](../data/README.md)
- [`licenses/`](../licenses/) : textes intégraux des licences
- [`serve.mjs`](../serve.mjs) : serveur d'aperçu local

## Crédits et licence

Le code propre au projet est publié sous [**GNU General Public License v3.0**](../LICENSE). [`data/records/`](../data/records/), [`data/eclipses/`](../data/eclipses/) et [`data/concordance/`](../data/concordance/) sont publiés sous [**CC-BY-SA 4.0**](../licenses/data/CC-BY-SA-4.0.txt), à l'exception des textes originaux. Le code, les données et les polices de tiers restent soumis à leurs propres licences ; les attributions complètes figurent dans [`ATTRIBUTION.md`](../ATTRIBUTION.md).

| Usage | Composant (version) | Auteur ou source | Licence |
|---|---|---|---|
| Géométrie de l'ombre | [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Higashimado | GPL-3.0 |
| Moteur cartographique | [Leaflet](https://leafletjs.com/) 1.9.4 | Volodymyr Agafonkin | BSD-2-Clause |
| Rendu vectoriel | [MapLibre GL JS](https://maplibre.org/) 5.24.0 | MapLibre | BSD-3-Clause |
| Pont entre couches | [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) 0.1.3 | MapLibre | ISC |
| Filtrage par date | [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) 1.3.0 | OpenHistoricalMap | CC0-1.0 |
| Composition de l'arabe | [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) 0.3.0 | Mapbox | BSD-2-Clause, Unicode |
| Calcul astronomique | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 | Don Cross | MIT |
| Canons des éclipses | [5MCSE / 5MCLE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak (NASA GSFC) | Domaine public, attribution demandée |
| Éphémérides anciennes | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | JPL | Domaine public |
| Données des comètes | [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html), [NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | NASA | Domaine public |
| Coordonnées des novas | [Wikidata](https://www.wikidata.org/) | Contributeurs de Wikidata | CC0-1.0 |
| Rotation terrestre | [Stephenson, Morrison & Hohenkerk 2016](https://doi.org/10.1098/rspa.2016.0404) | Royal Society | CC BY 4.0 |
| Textes sources | [Wikisource](https://wikisource.org/) | Contributeurs de Wikisource | CC-BY-SA 4.0 |
| Textes sources | [Delpher](https://www.delpher.nl/), [Gallica](https://gallica.bnf.fr/), [Internet Archive](https://archive.org/), [Chronicling America](https://chroniclingamerica.loc.gov/), etc. | Institutions détentrices | Domaine public |
| Fond historique | [OpenHistoricalMap](https://www.openhistoricalmap.org/) | Communauté OHM | Données CC0 |
| Fond moderne | [CARTO](https://carto.com/) Positron · Voyager | CARTO | © CARTO |
| Fond moderne | [OpenStreetMap](https://www.openstreetmap.org/) couche standard | Contributeurs d'OSM | ODbL |
| Fond en relief | [Esri World Shaded Relief](https://www.esri.com/) | Esri / USGS | © Esri |
| Données du fond | [OpenStreetMap](https://www.openstreetmap.org/copyright) | Contributeurs d'OSM | ODbL |
| Police CJK | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) | Adobe | OFL |
| Police latine | [Spectral](https://fonts.google.com/specimen/Spectral) | Production Type | OFL |
| Polices à empattements | [Noto Serif](https://fonts.google.com/noto) · Naskh Arabic · Serif Armenian · Serif Hebrew | Google | OFL |
| Police de titrage | [KingHwaOldSong](https://fonts.zeoseven.com/) | ZeoSeven Fonts | Voir le [fichier de licence](../licenses/fonts/KingHwaOldSong-LICENSE.md) |

Avec un corpus aussi vaste, quelques omissions et erreurs sont inévitables. Compléments, corrections et objections appuyées sur des preuves sont les bienvenus dans les [issues](https://github.com/Higashimado/FiveMillenniaEclipses/issues).
