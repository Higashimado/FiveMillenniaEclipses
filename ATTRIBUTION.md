# 署名 · Attribution

本项目自有代码以 [GPL-3.0](LICENSE) 发布。[`data/records/`](data/records/)、[`data/eclipses/`](data/eclipses/) 与 [`data/concordance/`](data/concordance/) 以 [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt) 发布，史料原文除外。第三方组件遵循各自的许可，相关全文存于 [`licenses/`](licenses/)．本文档列出在转载项目代码、数据库时与署名相关的注意事项。

The project's own code is released under [GPL-3.0](LICENSE). [`data/records/`](data/records/), [`data/eclipses/`](data/eclipses/) and [`data/concordance/`](data/concordance/) are released under [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt), except the original texts. Third-party components keep their own licenses; full texts are in [`licenses/`](licenses/). This document lists what must be credited when the project's code or databases are reused.

## 外部库

外部库存放于 [`vendor/`](vendor/)，许可全文见 [`licenses/code/`](licenses/code/)．

| 名称 | 版本 | 用途 | 版权人 | 许可 |
|---|---|---|---|---|
| [Leaflet](https://leafletjs.com/) | 1.9.4 | 地图引擎 | Volodymyr Agafonkin | [BSD-2-Clause](licenses/code/Leaflet-1.9.4-BSD-2-Clause.txt) |
| [MapLibre GL JS](https://maplibre.org/) | 5.24.0 | 矢量渲染 | MapLibre | [BSD-3-Clause](licenses/code/MapLibreGLJS-5.24.0-BSD-3-Clause.txt) |
| [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) | 0.1.3 | 图层桥接 | MapLibre | [ISC](licenses/code/maplibre-gl-leaflet-0.1.3-ISC.txt) |
| [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) | 1.3.0 | 日期过滤 | OpenHistoricalMap | [CC0-1.0](licenses/code/maplibre-gl-dates-1.3.0-CC0-1.0.txt) |
| [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) | 0.3.0 | 阿拉伯文排字 | Mapbox | [BSD-2-Clause, Unicode](licenses/code/mapbox-gl-rtl-text-0.3.0-BSD-2-Clause-Unicode.txt) |
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) | 2.1.19 | 天文计算 | Don Cross | [MIT](licenses/code/astronomy-engine-2.1.19-MIT.txt) |

## 地图数据

地图数据在运行时从各提供方加载，本项目不分发任何瓦片。

| 名称 | 用途 | 版权人 | 许可 |
|---|---|---|---|
| [OpenHistoricalMap](https://www.openhistoricalmap.org/) | 默认底图 | OpenHistoricalMap 贡献者 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [CARTO](https://carto.com/) Positron 与 Voyager | 现代底图 | CARTO；数据来源为 OpenStreetMap 贡献者 | 地图数据为 [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | 现代底图 | OpenStreetMap 贡献者 | [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [Esri World Shaded Relief](https://www.esri.com/) | 地形底图 | Esri；数据来源为 Esri 与 USGS | Esri 使用条款 |

## 字体

许可全文见 [`licenses/fonts/`](licenses/fonts/)．

| 名称 | 版权人 | 许可 |
|---|---|---|
| [思源宋体 Source Han Serif](https://github.com/adobe-fonts/source-han-serif) | Adobe | [SIL OFL 1.1](licenses/fonts/SourceHanSerif-OFL-1.1.txt) |
| [Spectral](https://github.com/productiontype/Spectral) | The Spectral Project Authors、Production Type | [SIL OFL 1.1](licenses/fonts/Spectral-OFL-1.1.txt) |
| [Noto Serif、Noto Naskh Arabic、Noto Serif Armenian、Noto Serif Hebrew](https://fonts.google.com/noto) | Google | [SIL OFL 1.1](https://openfontlicense.org/) |
| 京華老宋体 KingHwaOldSong | 2022 TerryWang | [作者条款](licenses/fonts/KingHwaOldSong-LICENSE.md)：可免费商用，不得作为独立字体文件转售，不得再分发修改后的字形，须保留版权声明 |

## 史料

记录存于 [`data/records/`](data/records/)，日期、地点、可见性等字段及译文、注释为本库原创。原文（`text_orig`）均转录自公有领域文本，主要来自如下 14 所数字图书馆，按记录条数排列：

| 图书馆 | 内容 | 原文的条款 |
|---|---|---|
| [维基文库](https://wikisource.org/) | 各国典籍和史册 | [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt) |
| [互联网档案馆](https://archive.org/) | 各国书籍、期刊与报纸 | 公有领域 |
| [Chronicling America](https://chroniclingamerica.loc.gov/) | 美国报纸 | 公有领域 |
| [Delpher](https://www.delpher.nl/) | 荷文报纸 | 公有领域 |
| [Kramerius](https://kramerius5.nkp.cz/)（捷克国家图书馆） | 捷克报纸 | [个人、学习、科研、教学以外的用途须经许可](https://www.nkp.cz/sluzby/knihovni-rad) |
| [Polona](https://polona.pl/)（波兰国家图书馆） | 波兰报纸 | 公有领域 |
| [墨西哥国家数字报库 HNDM](https://hndm.iib.unam.mx/) | 墨西哥报纸 | [须署名，不得删改，商业使用须经许可](https://hndm.iib.unam.mx/) |
| [Gallica](https://gallica.bnf.fr/)（法国国家图书馆） | 法国期刊与报纸 | [须署名，商业使用须经许可并付费](https://gallica.bnf.fr/accueil/fr/html/conditions-dutilisation-de-gallica) |
| [日本天文学会](https://www.asj.or.jp/) | 《天文月报》 | 公有领域 |
| [Periodika.lv](https://periodika.lv/)（拉脱维亚国家图书馆） | 拉脱维亚报纸 | [须署名，商业使用须先联系原件收藏机构](https://lnb.lv/lv/LNB-noteikumi/) |
| [加勒比数字图书馆 dLOC](https://www.dloc.com/) | 加勒比地区报纸 | 公有领域 |
| [摩拉维亚图书馆数字图书馆](https://www.digitalniknihovna.cz/mzk) | 捷克与德文报纸 | 公有领域 |
| [台灣歷史數位圖書館](http://thdl.ntu.edu.tw/) | 《宋会要辑稿》 | 公有领域 |
| [匈牙利电子期刊档案 EPA](https://epa.oszk.hu/)（塞切尼国家图书馆） | 匈牙利报刊与编年史 | [个人使用以外的用途须经许可](https://epa.oszk.hu/static/copyright_eng.html) |

另有少量底本出自 Prozhito、塞尔维亚报刊检索库 pretraziva.rs、京都大学学术情报库、涅克拉索夫图书馆、ORACC、德意志历史文献集成 dMGH、NASA ADS、The Latin Library、Perseus 数字图书馆、日本国立国会图书馆、Papers Past、FAMSI、CDLI、古腾堡计划，详见 [`sources.json`](data/records/sources.json)．

## 全表

本库计算的日月食全表存于 [`data/eclipses/`](data/eclipses/)。日食、月食索引及接触曲线为本库原创，月食已与 [五千年月食典 5MCLE](https://eclipse.gsfc.nasa.gov/) 逐条核对。计算所用的数据依各自的许可发布，年代为天文纪年。

| 数据 | 年代 | 来源 | 作者 | 许可 |
|---|---|---|---|---|
| 日食的贝塞尔根数、沙罗数与伽马数 | −1999 至 1999 | [五千年日食典 5MCSE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak，NASA GSFC | 公有领域，须署名 |
| 推算日食所用的日月位置 | −3000 至 −2000 | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | Park, Folkner, Williams & Boggs 2021 | 公有领域 |
| 推算月食所用的日月位置 | −3000 至 1999 | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | Park, Folkner, Williams & Boggs 2021 | 公有领域 |
| ΔT，即地球时与世界时之差 | −3000 至 1999 | [NASA ΔT 多项式](https://eclipse.gsfc.nasa.gov/SEcat5/deltatpoly.html) | Espenak & Meeus 2006 | 公有领域 |
| ΔT 的不确定度 | −3000 至 −2000 | [*Proceedings of the Royal Society A* 第 472 卷](https://doi.org/10.1098/rspa.2016.0404) | Stephenson, Morrison & Hohenkerk 2016 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## 星空

彗星与新星的全表存于 [`data/sky/`](data/sky/)．

| 数据 | 来源 | 作者 | 许可 |
|---|---|---|---|
| 彗星的轨道根数 | [JPL 小天体数据库](https://ssd.jpl.nasa.gov/tools/sbdb_query.html)、[JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) | NASA/JPL-Caltech | 公有领域 |
| 彗星的绝对星等 | [NASA 行星数据系统《彗星物理特征》](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | S. K. Vsekhsvyatskii | 公有领域 |
| 1926 年以来亮彗星的星等 | [《国际彗星季刊》亮彗星表](http://www.icq.eps.harvard.edu/brightest.html) | *International Comet Quarterly* | 事实数据 |
| 银河系新星的日期、坐标与星等 | [银河系新星表](http://www.cbat.eps.harvard.edu/nova_list.html) | 国际天文学联合会天文电报中心 | 事实数据 |
| 再发新星历次爆发的日期 | [*Astrophysical Journal Supplement* 第 187 卷](https://arxiv.org/abs/0912.4426) | B. E. Schaefer 2010 | 事实数据 |
| 史料所载新星与超新星的坐标 | [Wikidata](https://www.wikidata.org/) | Wikidata 贡献者 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |

## 对照

本库所用对照表存于 [`data/concordance/`](data/concordance/)。摘录、翻译、格式和年代匹配等多为本库原创，详见 [`data/concordance/README.md`](data/concordance/README.md)．

## 姊妹项目

| 项目 | 用途 | 所涉文件 | 版权人 | 许可 |
|---|---|---|---|---|
| [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | 日月食渲染器与贝塞尔几何 | [`js/eclipse.js`](js/eclipse.js)、[`js/bessel-runtime.js`](js/bessel-runtime.js)、[`js/eclipse-glyph.js`](js/eclipse-glyph.js)、[`js/body-markers.js`](js/body-markers.js)、[`js/time.js`](js/time.js)、[`js/i18n.js`](js/i18n.js)、[`css/tokens.css`](css/tokens.css) | Higashimado | [GPL-3.0](LICENSE) |
| [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | 星官表 | [`xingguan.json`](data/concordance/xingguan.json) | Higashimado；维基百科、Wikidata、Stellarium（`constellations.cn`）、HYG、SIMBAD | [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt) |

---

## Vendor

Vendored under [`vendor/`](vendor/); full license texts are in [`licenses/code/`](licenses/code/).

| Name | Version | Purpose | Copyright | License |
|---|---|---|---|---|
| [Leaflet](https://leafletjs.com/) | 1.9.4 | Map engine | Volodymyr Agafonkin | [BSD-2-Clause](licenses/code/Leaflet-1.9.4-BSD-2-Clause.txt) |
| [MapLibre GL JS](https://maplibre.org/) | 5.24.0 | Vector rendering | MapLibre | [BSD-3-Clause](licenses/code/MapLibreGLJS-5.24.0-BSD-3-Clause.txt) |
| [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) | 0.1.3 | Layer bridge | MapLibre | [ISC](licenses/code/maplibre-gl-leaflet-0.1.3-ISC.txt) |
| [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) | 1.3.0 | Date filtering | OpenHistoricalMap | [CC0-1.0](licenses/code/maplibre-gl-dates-1.3.0-CC0-1.0.txt) |
| [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) | 0.3.0 | Arabic text layout | Mapbox | [BSD-2-Clause, Unicode](licenses/code/mapbox-gl-rtl-text-0.3.0-BSD-2-Clause-Unicode.txt) |
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) | 2.1.19 | Astronomical computation | Don Cross | [MIT](licenses/code/astronomy-engine-2.1.19-MIT.txt) |

## Map data

Map data is loaded at runtime from each provider; the project distributes no tiles.

| Name | Purpose | Copyright | License |
|---|---|---|---|
| [OpenHistoricalMap](https://www.openhistoricalmap.org/) | Default basemap | OpenHistoricalMap contributors | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [CARTO](https://carto.com/) Positron and Voyager | Modern basemap | CARTO; data from OpenStreetMap contributors | Map data under [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Modern basemap | OpenStreetMap contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) |
| [Esri World Shaded Relief](https://www.esri.com/) | Terrain basemap | Esri; data from Esri and USGS | Esri terms of use |

## Fonts

Full license texts are in [`licenses/fonts/`](licenses/fonts/).

| Name | Copyright | License |
|---|---|---|
| [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) | Adobe | [SIL OFL 1.1](licenses/fonts/SourceHanSerif-OFL-1.1.txt) |
| [Spectral](https://github.com/productiontype/Spectral) | The Spectral Project Authors, Production Type | [SIL OFL 1.1](licenses/fonts/Spectral-OFL-1.1.txt) |
| [Noto Serif, Noto Naskh Arabic, Noto Serif Armenian, Noto Serif Hebrew](https://fonts.google.com/noto) | Google | [SIL OFL 1.1](https://openfontlicense.org/) |
| KingHwaOldSong (Jinghua Laosong) | 2022 TerryWang | [Author's terms](licenses/fonts/KingHwaOldSong-LICENSE.md): free for commercial use; no resale as a standalone font file, no redistribution of modified glyphs, copyright notice retained |

## Records

The records are stored in [`data/records/`](data/records/); the fields such as date, place and visibility, the translations and the notes are the project's own. The original texts (`text_orig`) are all transcribed from public-domain texts, mainly from the following 14 digital libraries, listed by number of records:

| Library | Content | Terms of the original texts |
|---|---|---|
| [Wikisource](https://wikisource.org/) | Classics and histories from many countries | [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt) |
| [Internet Archive](https://archive.org/) | Books, journals and newspapers from many countries | Public domain |
| [Chronicling America](https://chroniclingamerica.loc.gov/) | American newspapers | Public domain |
| [Delpher](https://www.delpher.nl/) | Dutch-language newspapers | Public domain |
| [Kramerius](https://kramerius5.nkp.cz/) (National Library of the Czech Republic) | Czech newspapers | [Uses other than personal, study, research and teaching require permission](https://www.nkp.cz/sluzby/knihovni-rad) |
| [Polona](https://polona.pl/) (National Library of Poland) | Polish newspapers | Public domain |
| [Hemeroteca Nacional Digital de México (HNDM)](https://hndm.iib.unam.mx/) | Mexican newspapers | [Attribution required, no alteration; commercial use requires permission](https://hndm.iib.unam.mx/) |
| [Gallica](https://gallica.bnf.fr/) (Bibliothèque nationale de France) | French journals and newspapers | [Attribution required; commercial use requires a paid license](https://gallica.bnf.fr/accueil/fr/html/conditions-dutilisation-de-gallica) |
| [Astronomical Society of Japan](https://www.asj.or.jp/) | *Tenmon Geppō* (The Astronomical Herald) | Public domain |
| [Periodika.lv](https://periodika.lv/) (National Library of Latvia) | Latvian newspapers | [Attribution required; commercial use requires prior contact with the holding institution](https://lnb.lv/lv/LNB-noteikumi/) |
| [Digital Library of the Caribbean (dLOC)](https://www.dloc.com/) | Newspapers of the Caribbean | Public domain |
| [Digital Library of the Moravian Library](https://www.digitalniknihovna.cz/mzk) | Czech and German-language newspapers | Public domain |
| [Taiwan History Digital Library](http://thdl.ntu.edu.tw/) | *Song huiyao jigao* | Public domain |
| [Electronic Periodicals Archive (EPA)](https://epa.oszk.hu/) (National Széchényi Library, Hungary) | Hungarian periodicals and a chronicle | [Uses other than personal require permission](https://epa.oszk.hu/static/copyright_eng.html) |

A few texts come from Prozhito, the Serbian newspaper search pretraziva.rs, the Kyoto University Research Information Repository, the Nekrasov Library, ORACC, the Monumenta Germaniae Historica (dMGH), NASA ADS, The Latin Library, the Perseus Digital Library, the National Diet Library of Japan, Papers Past, FAMSI, CDLI and Project Gutenberg; see [`sources.json`](data/records/sources.json).

## Tables

The eclipse tables computed by the project are stored in [`data/eclipses/`](data/eclipses/). The solar and lunar eclipse indexes and the contact curves are the project's own; the lunar eclipses have been checked one by one against the [Five Millennium Canon of Lunar Eclipses 5MCLE](https://eclipse.gsfc.nasa.gov/). The data used in the computation keep their own licenses. Years are astronomical.

| Data | Years | Source | Author | License |
|---|---|---|---|---|
| Besselian elements, saros numbers and gamma of the solar eclipses | −1999 to 1999 | [Five Millennium Canon of Solar Eclipses 5MCSE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak, NASA GSFC | Public domain, attribution requested |
| Positions of the Sun and Moon for the solar eclipses | −3000 to −2000 | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | Park, Folkner, Williams & Boggs 2021 | Public domain |
| Positions of the Sun and Moon for the lunar eclipses | −3000 to 1999 | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | Park, Folkner, Williams & Boggs 2021 | Public domain |
| ΔT, Terrestrial Time minus Universal Time | −3000 to 1999 | [NASA polynomial expressions for ΔT](https://eclipse.gsfc.nasa.gov/SEcat5/deltatpoly.html) | Espenak & Meeus 2006 | Public domain |
| Uncertainty of ΔT | −3000 to −2000 | [*Proceedings of the Royal Society A*, vol. 472](https://doi.org/10.1098/rspa.2016.0404) | Stephenson, Morrison & Hohenkerk 2016 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## Sky

The tables of comets and new stars are stored in [`data/sky/`](data/sky/).

| Data | Source | Author | License |
|---|---|---|---|
| Orbital elements of the comets | [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html), [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) | NASA/JPL-Caltech | Public domain |
| Absolute magnitudes of the comets | [*Physical Characteristics of Comets*, NASA Planetary Data System](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | S. K. Vsekhsvyatskii | Public domain |
| Magnitudes of the bright comets since 1926 | [Brightest comets seen since 1926](http://www.icq.eps.harvard.edu/brightest.html) | *International Comet Quarterly* | Factual data |
| Dates, coordinates and magnitudes of the novae of the Milky Way | [List of Novae in the Milky Way](http://www.cbat.eps.harvard.edu/nova_list.html) | Central Bureau for Astronomical Telegrams | Factual data |
| Dates of the eruptions of the recurrent novae | [*Astrophysical Journal Supplement*, vol. 187](https://arxiv.org/abs/0912.4426) | B. E. Schaefer 2010 | Factual data |
| Coordinates of the recorded novae and supernovae | [Wikidata](https://www.wikidata.org/) | Wikidata contributors | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |

## Concordance

The concordance tables used by the project are stored in [`data/concordance/`](data/concordance/). The excerpts, translations, formats and date matching are mostly the project's own; see [`data/concordance/README.md`](data/concordance/README.md).

## Sibling project

| Project | Purpose | Files | Copyright | License |
|---|---|---|---|---|
| [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Eclipse renderer and Besselian geometry | [`js/eclipse.js`](js/eclipse.js), [`js/bessel-runtime.js`](js/bessel-runtime.js), [`js/eclipse-glyph.js`](js/eclipse-glyph.js), [`js/body-markers.js`](js/body-markers.js), [`js/time.js`](js/time.js), [`js/i18n.js`](js/i18n.js), [`css/tokens.css`](css/tokens.css) | Higashimado | [GPL-3.0](LICENSE) |
| [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Asterism table | [`xingguan.json`](data/concordance/xingguan.json) | Higashimado; Wikipedia, Wikidata, Stellarium (`constellations.cn`), HYG, SIMBAD | [CC-BY-SA 4.0](licenses/data/CC-BY-SA-4.0.txt) |
