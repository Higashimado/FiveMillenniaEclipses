# <img src="../img/mark.svg" alt="" width="34" style="vertical-align: text-bottom"> 五千年日月食

[简体中文](../zh-Hans/README.md) · **繁體中文** · [English](../en/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Italiano](../it/README.md) · [日本語](../ja/README.md)

<p align="center">
  <img src="../docs/demo/world_map_zh-Hant.png" width="100%">
</p>

**網站連結**：<https://higashimado.github.io/FiveMillenniaEclipses/>

「**五千年日月食**」是基於 Leaflet、MapLibre GL JS 地圖架構與 JSONL 資料格式建構的開放歷史天文記錄資料庫，其收錄有各類公有領域的萬餘條歷史天象記錄，比對天文推算，整理日期、地點、對象、來源等標註，並呈現於統一的可互動歷史地圖之上。何時何地，何名何物，一覽可稽。

## 頁面

網站主頁面由頂欄、地圖、歷軸、右欄四部分組成，歷軸居下，右欄居右：

- **頂欄**：搜尋框可匹配記錄的原文、譯文、腳註、來源、地名、時間、文明等，右側選項框則用於切換底圖和語言
- **地圖**：[OpenHistoricalMap](https://www.openhistoricalmap.org/) 為預設底圖，地圖要素隨年代變化，圖上印章標示記錄的所屬文明與觀測地點
- **歷軸**：近疏遠密的魚眼時間軸，焦點可調節，附有年份刻度與朝代分界，圓點標示記錄的觀測時間
- **右欄**：分史料、全表，分別列出天象記錄與天文事件，欄頂浮簽用於切換天象類型，右上窗格則顯示條目總數

點選地圖上的印章或列表中的條目，即可進入**事件詳情**模式，該模式下：

- 地圖將顯示影錐的接觸曲線和事件的可見範圍，以及同場事件的各記錄分布
- 書耳會列出事件的概況資料與干支紀日，書耳下的撥盤可逐時播放影錐投影
- 點選地圖上的任意地點，將顯示事件彈出視窗，上附該地推算的食況圖與食程表

<p align="center">
  <img src="../docs/demo/event_history_solar_map_zh-Hant.png" width="100%">
</p>

### 網頁佈局

網站預設以球面視圖開啟，點選左下的視圖按鈕可切換至平面地圖。在球面視圖中，地球懸浮於天球之中。天球以灑金箋為底，其上繪有按所選時刻推算的日月行星、新星和彗星等天體，列於背景的經緯網格之上，空白處繪有八件取自世界各地的傳世文物。選中記錄後，天球會轉動至相應方位，並以圓環標出所記天象。其中，新星與超新星以細密的芒線表示；彗星按軌道根數推算，附有彗尾與前後各 45 日的運行軌跡。

<p align="center">
  <img src="../docs/demo/event_history_comet_map_zh-Hant.png" width="100%">
</p>

### 手機佈局

手機上的網站將歷軸與事件欄合為底部的抽屜面板。上下拖動面板或點選其上沿的拉手，可使其在三種高度間切換。點選印章或條目後，面板會自動升起並顯示記錄全文。頂部的圖示、搜尋欄和選項則被切換為與事件對應的書耳，撥盤移到面板上沿。左右滑動面板可切換到上一條或下一條。

<p align="center">
  <img src="../docs/demo/phone_globe_zh-Hant.png" width="36%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="../docs/demo/phone_record_zh-Hant.png" width="36%">
  <br>
</p>

## 史料

本庫目前存有天象記錄共 21 127 條，漢譯文本約 207 萬字。記錄引自 1 610 種來源，涉漢文、英語、法語、拉丁語、荷蘭語、德語、捷克語、西班牙語、波蘭語、日文等 51 種語言，取自 [維基文庫](https://wikisource.org/)、[網際網路檔案館](https://archive.org/)、[Chronicling America](https://chroniclingamerica.loc.gov/)、[Delpher](https://www.delpher.nl/)、[捷克國家圖書館 Kramerius](https://kramerius5.nkp.cz/)、[波蘭國家圖書館 Polona](https://polona.pl/)、[墨西哥國家數位報庫 HNDM](https://hndm.iib.unam.mx/)、[Gallica](https://gallica.bnf.fr/) 與 [日本天文學會](https://www.asj.or.jp/) 等近 30 個數位圖書館，所引文本版權均為公有。

### 體裁

依目的和形式的不同，本庫記錄的體裁可大致分為「史冊」「報刊」「學志」「雜錄」四類，此下再細分 22 種小類。小類記於 [`sources.json`](../data/records/sources.json) 的 `genre` 欄位。不同體裁的記錄風格、主題、篇幅及詳略各不相同，詳見 [`SOURCES.md`](../SOURCES.md)．

| 類別 | 小類 | 來源 | 條數 | 條數佔比 | 漢譯字數 | 字數佔比 | 年代 |
|---|---:|---:|---:|---:|---:|---:|---|
| 史冊 | 6 | 274 | 13 212 | 62.5% | 324 283 | 15.7% | 前 720 – 1911 |
| 報刊 | 6 | 930 | 3 689 | 17.5% | 913 623 | 44.1% | 1803 – 1945 |
| 學志 | 3 | 144 | 2 857 | 13.5% | 652 999 | 31.5% | 前 1218 – 1943 |
| 雜錄 | 7 | 277 | 1 369 | 6.5% | 179 666 | 8.7% | 前 2137 – 1950 |
| **合計** | **22** | **1 610** | **21 127** |  | **2 070 571** |  | **前 2137 – 1950** |

**史冊**以中、日、朝、越官修史書為主體，兼收亞、歐、非、美各地編年史，載錄連續、分類齊全、格式規整，典例有如[《宋史·天文志》](https://zh.wikisource.org/wiki/%E5%AE%8B%E5%8F%B2/%E5%8D%B7053)。**報刊**是近代產物，來源豐富、視角多樣，既有富生活氣息的市民群像，又有以天象喻事之社論雜文。**學志**為專業人士撰寫，多刊於各國科學院與學會的會刊，記錄翔實、影響深遠，最重要的莫如 1919 年驗證廣義相對論之日食觀測 [*The Expedition to Sobral*](https://archive.org/details/philtrans06337895)．**雜錄**則含經書、史著、天文著作、詩歌、日記、書信、抄本、刻辭與泥板等，如《詩經》之「日有食之，亦孔之醜」，上古記錄幾乎盡出於此，然其所繫年月、地點多有爭議。

<p align="center">
  <img src="../docs/demo/event_history_lunar_map_zh-Hant.png" width="100%">
</p>

### 結構

史料資料存放於 [`data/records/`](../data/records/)，以 JSONL 格式儲存，按天象與文明分類。每條記錄含原文、譯文、註釋，以及日期、地點、文明、來源、可信度等標註。該目錄下的 [`manifest.json`](../data/records/manifest.json) 存放檔案列表與條目數量，[`sources.json`](../data/records/sources.json) 存放書名、作者、卷頁等來源資訊，[`visibility.json`](../data/records/visibility.json) 存放比對記錄描述與天文推算所得的事件可見性。

| 檔案 | 內容 | 呼叫 |
|---|---|---|
| [`data/records/README.md`](../data/records/README.md) | 格式說明 | — |
| [`data/records/schema.json`](../data/records/schema.json) | 欄位定義 | — |
| [`data/records/manifest.json`](../data/records/manifest.json) | 檔案清單 | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/sources.json`](../data/records/sources.json) | 來源目錄 | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/visibility.json`](../data/records/visibility.json) | 可見性 | [`js/atlas.js`](../js/atlas.js) |
| [`data/records/`](../data/records/) `<天象>/<文明>.jsonl` | 記錄原件 | — |
| [`data/web/`](../data/web/) `records/`、`texts/` | 供頁面讀取的記錄副本 | [`js/atlas.js`](../js/atlas.js) |

`<天象>` 可取 `solar`、`lunar`、`appulse`、`conjunction`、`guest`、`comet`，與右欄的六類浮簽一致。`<文明>` 可取 `chinese` 等 84 種，詳見 [`civilizations.json`](../data/concordance/civilizations.json)．

## 全表

本庫的天文事件全表收錄 [天文紀年](https://zh.wikipedia.org/zh-tw/天文計年) −3000 至 1999 年的日食 11 871 場、月食 12 046 場。日食的貝塞爾根數取自 NASA/Espenak [五千年日食典 5MCSE](https://eclipse.gsfc.nasa.gov/)，接觸曲線由 [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) 的幾何工具計算。由於食典年代起自公元前 2000 年，更早年代無典可依，本庫即按 [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) 星曆自行推算，結果的經度標準差在 4.48° 到 7.30° 之間。月食全部年代都按同一星曆推算，並與五千年月食典 5MCLE 逐條核對。

彗星收錄截至 1999 年亮於 6.5 等的 549 次出現，新星與超新星收錄 81 次爆發，史料所載而更暗者一併列入；資料來源見 [`data/sky/README.md`](../data/sky/README.md)．

| 檔案 | 內容 | 呼叫 | 條目 | 大小 |
|---|---|---|---:|---:|
| [`data/eclipses/README.md`](../data/eclipses/README.md) | 格式說明 | — | | |
| [`data/eclipses/solar.json`](../data/eclipses/solar.json) | 日食索引 | — | 11 871 | 9.7 MB |
| [`data/eclipses/lunar.json`](../data/eclipses/lunar.json) | 月食索引 | — | 12 046 | 12.8 MB |
| [`data/eclipses/events/`](../data/eclipses/events/) `<日期>.json` | 接觸曲線與貝塞爾多項式 | [`js/eclipse.js`](../js/eclipse.js) | 11 871 | 376 MB |
| [`data/eclipses/bessel-5mcse.json`](../data/eclipses/bessel-5mcse.json) | 5MCSE 貝塞爾根數 | — | 9 506 | 5.8 MB |
| [`data/eclipses/bessel-ancient.json`](../data/eclipses/bessel-ancient.json) | DE441 自算貝塞爾根數 | — | 2 365 | 2.1 MB |
| [`data/sky/comets.json`](../data/sky/comets.json) | 彗星軌道與亮度 | [`js/sky-marks.js`](../js/sky-marks.js) | 549 | 104 KB |
| [`data/sky/new_stars.json`](../data/sky/new_stars.json) | 新星與超新星 | [`js/sky-marks.js`](../js/sky-marks.js) | 81 | 6 KB |
| [`data/web/eclipses/`](../data/web/eclipses/) | 供頁面讀取的索引副本 | [`js/eclipse-loader.js`](../js/eclipse-loader.js) | 23 917 | 24.1 MB |

`<日期>` 為 [ISO 8601](https://web.archive.org/web/20171019211402/https://www.loc.gov/standards/datetime/ISO_DIS%208601-1.pdf) 定義的天文日期，如 `-000762-06-07`、`1931-10-11`．

<p align="center">
  <img src="../docs/demo/table_solar_map_zh-Hant.png" width="100%">
</p>

## 對照

本庫的對照表用於統一多源異名對象的後設資料，如天文對象的「熒惑」之於「火星」，地理對象的「應天」之於「南京」等，以作史料和全表相關欄位的憑據。例如，[`gazetteer.json`](../data/concordance/gazetteer.json) 存放天象記錄中觀測地的名稱、座標，[`xingguan.json`](../data/concordance/xingguan.json) 存放星官的名稱、範圍與連線，[`eras.json`](../data/concordance/eras.json) 存放中、朝、日、越、西夏年號的名稱、朝代及對應的天文紀年。另有人名、曆法、術語等表。詳見各檔案頭部 `_meta` 欄位的定義。

| 檔案 | 內容 | 呼叫 | 條目 |
|---|---|---|---:|
| [`data/concordance/README.md`](../data/concordance/README.md) | 格式說明 | — | |
| [`data/concordance/gazetteer.json`](../data/concordance/gazetteer.json) | 地點 | [`js/atlas.js`](../js/atlas.js)、[`js/place-name.js`](../js/place-name.js) | 2 244 |
| [`data/concordance/regions.json`](../data/concordance/regions.json) | 區域 | [`js/atlas.js`](../js/atlas.js)、[`js/place-name.js`](../js/place-name.js) | 144 |
| [`data/concordance/civilizations.json`](../data/concordance/civilizations.json) | 文明 | [`js/atlas.js`](../js/atlas.js)、[`js/seal.js`](../js/seal.js) | 84 |
| [`data/concordance/persons.json`](../data/concordance/persons.json) | 人物名稱 | [`js/atlas.js`](../js/atlas.js) | 113 |
| [`data/concordance/organizations.json`](../data/concordance/organizations.json) | 機構名稱 | — | 60 |
| [`data/concordance/terms.json`](../data/concordance/terms.json) | 術語 | [`js/atlas.js`](../js/atlas.js) | 168 |
| [`data/concordance/calendars.json`](../data/concordance/calendars.json) | 曆法 | [`js/atlas.js`](../js/atlas.js) | 21 |
| [`data/concordance/eras.json`](../data/concordance/eras.json) | 年號 | [`js/atlas.js`](../js/atlas.js)、[`js/supplied.js`](../js/supplied.js) | 844 |
| [`data/concordance/xingguan.json`](../data/concordance/xingguan.json) | 中國星名 | [`js/atlas.js`](../js/atlas.js) | 412 |
| [`data/concordance/bodies.json`](../data/concordance/bodies.json) | 天體名稱 | [`js/atlas.js`](../js/atlas.js)、[`js/supplied.js`](../js/supplied.js) | 8 |

在 [`js/atlas.js`](../js/atlas.js) 調用的對照表會用於頁面渲染，即印章、地名、懸浮窗及腳註等。

## 執行

本庫前端為靜態站點，無建置步驟，本機預覽需有 [Node.js](https://nodejs.org/)，複製原始碼後在根目錄執行：

```bash
npm start
```

隨後，在瀏覽器開啟 <http://localhost:8002>，檢查是否正常顯示即可。

## 目錄

- [`index.html`](../index.html)、[`js/`](../js/)、[`css/`](../css/)：前端頁面
- [`vendor/`](../vendor/)：外部函式庫
- [`data/`](../data/)：史料、全表、對照、天球資料與多語言，格式約定見 [`data/README.md`](../data/README.md)
- [`licenses/`](../licenses/)：授權全文
- [`serve.mjs`](../serve.mjs)：本機預覽

## 致謝與授權

本專案自有程式碼以 [**GNU General Public License v3.0**](../LICENSE) 釋出。[`data/records/`](../data/records/)、[`data/eclipses/`](../data/eclipses/) 與 [`data/concordance/`](../data/concordance/) 以 [**CC-BY-SA 4.0**](../licenses/data/CC-BY-SA-4.0.txt) 釋出，史料原文除外。第三方程式碼、資料與字型遵循各自的授權，署名詳見 [`ATTRIBUTION.md`](../ATTRIBUTION.md)．

| 用途 | 元件（版本） | 作者或來源 | 授權 |
|---|---|---|---|
| 影錐幾何 | [SubstellarAtlas](https://github.com/Higashimado/SubstellarAtlas) | Higashimado | GPL-3.0 |
| 地圖引擎 | [Leaflet](https://leafletjs.com/) 1.9.4 | Volodymyr Agafonkin | BSD-2-Clause |
| 向量渲染 | [MapLibre GL JS](https://maplibre.org/) 5.24.0 | MapLibre | BSD-3-Clause |
| 圖層橋接 | [maplibre-gl-leaflet](https://github.com/maplibre/maplibre-gl-leaflet) 0.1.3 | MapLibre | ISC |
| 時間篩選 | [maplibre-gl-dates](https://github.com/OpenHistoricalMap/maplibre-gl-dates) 1.3.0 | OpenHistoricalMap | CC0-1.0 |
| 阿拉伯文排字 | [mapbox-gl-rtl-text](https://github.com/mapbox/mapbox-gl-rtl-text) 0.3.0 | Mapbox | BSD-2-Clause, Unicode |
| 天文計算 | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 | Don Cross | MIT |
| 日月食典 | [5MCSE / 5MCLE](https://eclipse.gsfc.nasa.gov/) | Fred Espenak（NASA GSFC） | 公有領域，須署名 |
| 古代星曆 | [JPL DE441](https://ssd.jpl.nasa.gov/planets/eph_export.html) | JPL | 公有領域 |
| 彗星資料 | [JPL 小天體資料庫](https://ssd.jpl.nasa.gov/tools/sbdb_query.html)、[NASA 行星資料系統](https://pdssbn.astro.umd.edu/holdings/ear-c-5-ddr-pcc-v1.0/) | NASA | 公有領域 |
| 新星座標 | [Wikidata](https://www.wikidata.org/) | Wikidata 貢獻者 | CC0-1.0 |
| 自轉誤差 | [Stephenson, Morrison & Hohenkerk 2016](https://doi.org/10.1098/rspa.2016.0404) | Royal Society | CC BY 4.0 |
| 史料底本 | [維基文庫](https://wikisource.org/) | Wikisource 貢獻者 | CC-BY-SA 4.0 |
| 史料底本 | [Delpher](https://www.delpher.nl/)、[Gallica](https://gallica.bnf.fr/)、[網際網路檔案館](https://archive.org/)、[Chronicling America](https://chroniclingamerica.loc.gov/) 等 | 各收藏機構 | 公有領域 |
| 歷史底圖 | [OpenHistoricalMap](https://www.openhistoricalmap.org/) | OHM 社群 | 資料 CC0 |
| 現代底圖 | [CARTO](https://carto.com/) Positron · Voyager | CARTO | © CARTO |
| 現代底圖 | [OpenStreetMap](https://www.openstreetmap.org/) 標準圖層 | OSM 貢獻者 | ODbL |
| 地形底圖 | [Esri World Shaded Relief](https://www.esri.com/) | Esri / USGS | © Esri |
| 底圖資料 | [OpenStreetMap](https://www.openstreetmap.org/copyright) | OSM 貢獻者 | ODbL |
| CJK 字型 | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif) 思源宋體 | Adobe | OFL |
| 西文字型 | [Spectral](https://fonts.google.com/specimen/Spectral) | Production Type | OFL |
| 襯線字型 | [Noto Serif](https://fonts.google.com/noto) · Naskh Arabic · Serif Armenian · Serif Hebrew | Google | OFL |
| 題銘字型 | [KingHwaOldSong](https://fonts.zeoseven.com/) 京華老宋體 | ZeoSeven Fonts | 見[授權檔案](../licenses/fonts/KingHwaOldSong-LICENSE.md) |

本庫史料浩繁，疏漏、訛誤在所難免。如有補遺、勘誤或示以考證，歡迎在 [issues](https://github.com/Higashimado/FiveMillenniaEclipses/issues) 留言指正。
