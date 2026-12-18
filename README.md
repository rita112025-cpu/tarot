# 塔羅與雷諾曼

純前端牌卡占卜網頁，不需安裝或建置。

| 檔案 | 內容 |
|---|---|
| `index.html` | 入口頁，連到塔羅、雷諾曼、小劇場、多系統並排與易經起卦 |
| `tarot.html` | 塔羅 78 張：今日一牌、三張牌（過去・現在・未來）或一張、牌庫 |
| `lenormand.html` | 古典雷諾曼 36 張：今日一牌、三張牌、大牌陣 9×4、牌庫 |
| `theater.html`、`theater-data.js` | 雷諾曼小劇場：手動選三張牌，依牌序演出三幕互動故事（兩次選擇、四種結局）；劇情為本地資料，不需後端 |
| `data/tarot-data.js`、`data/lenormand-data.js` | 塔羅 78 張與雷諾曼 36 張的牌義資料（自頁面原樣抽出），以一般 `<script>` 載入成全域常數，供各頁共用 |
| `multi.html`、`systems/` | 多系統並排：同一個問題讓易經、塔羅、雷諾曼、La Vera Sibilla 各自起卦或抽牌，印度占星（月亮）依時間計算，結果並排顯示；每張系統卡片標示象徵性詮釋與文字來源（計算結果／傳統對應／本站自撰／使用者提供），產生合併的「給 AI 解讀」提示詞；不合併成單一結論 |
| `data/sibilla-data.js`、`data/sources/la-vera-sibilla-52-cards.csv`、`tools/build-sibilla-data.py` | La Vera Sibilla 52 張：牌名與撲克牌對應來自使用者提供的 CSV（原樣保留，未修正重音或拼法）；中文名、關鍵字與正逆位牌義由本站依牌名與花色自撰，不是傳統牌義；資料檔由產生程式從 CSV 產生 |
| `data/jyotish-names.js` | 印度占星 12 個恆星黃道星座與 27 個 nakshatra 的名稱；中文為本站譯名 |
| `vendor/swisseph/`、`systems/jyotish-engine.js` | Swiss Ephemeris 2.10.04 編譯成的 WASM、所用 C 原始碼、星曆檔 `semo_18.se1`／`sepl_18.se1` 與建置紀錄 `BUILD.md`；計算地心、恆星黃道（Lahiri）月亮位置 |
| `vendor/yijing/` | 易經資料 `hexagrams.js` 的釘選副本，來源 repo、commit 與 SHA-256 記在 `SOURCE.json` |
| `tests/` | `multi-checks.cjs`：multi.html 驗收檢查（需 Node 與 Playwright）；`check-vendor.cjs`：檢查易經副本雜湊；`check-sibilla.cjs`：Sibilla 資料與 CSV 逐列比對；`jyotish/`：印度占星與原生 swetest 基準值、JHora 對照值的比對 |
| `style.css` | 三頁共用的色彩與版面樣式（只用系統字型，不連外部字型服務） |
| `tabs.js` | 分頁切換，含方向鍵與無障礙屬性 |
| `common.js` | 塔羅頁、雷諾曼頁與多系統並排頁（multi.html）共用的隨機、日期、牌面圖片、翻牌動畫與「給 AI 解讀」區塊；小劇場也用它產生牌面圖片 |

## 範圍與限制

- 塔羅只使用正位；雷諾曼本身不分正逆位。
- 塔羅 78 張與雷諾曼 36 張的牌面，都是 `cards/` 資料夾內 AI 生成的新藝術風格 WebP 圖片，縮圖放在 `cards/thumb/`（WebP 400px、AVIF 512px）、小圖放在 `cards/sm/`（WebP 與 AVIF 都是 240px）。頁面只讀取縮圖與小圖：支援 AVIF 的瀏覽器用 AVIF，否則用 WebP，尺寸由瀏覽器依顯示寬度與螢幕密度用 `srcset` 挑選，檔名格式 `major-00-fool.webp`、`wands-01-ace.webp`、`lenormand-01-rider.webp`（類別-序號-英文名）；雷諾曼圖上已有撲克牌角標。
- 雷諾曼牌序與撲克牌對應依常見的 36 張 Petit Lenormand 排列。
- 大牌陣 9×4 只排出牌位、標出代表牌（女士 29／男士 28）與上下左右相鄰牌，不自動產生整體解讀，也不含宮位讀法。
- 今日一牌依瀏覽器本機日期計算；其他抽牌使用 `crypto.getRandomValues`，結果不儲存、不送出資料。
- 雷諾曼小劇場的故事是依牌面象徵自行創作的虛構情節，不是占卜結果，也不是傳統牌義原文；全程不抽牌、不洗牌。
- 牌義為依傳統整理的象徵性解讀，無法以科學方法驗證，不構成醫療、法律或財務判斷。
- La Vera Sibilla 的牌面是本站的 SVG 文字卡（花色、點數、義大利名），沒有使用出版牌組的圖；含正逆位，各 50%。
- 印度占星只計算月亮的恆星黃道星座、nakshatra 與 pada（當下天象，或依出生日期、時間與 IANA 時區），不計算上升星座、宮位、其他行星與 dasha。出生資料只在記憶體中使用，不寫入 localStorage、不放進網址，預設不放進 AI 提示詞；出生月亮的 AI 提示詞只放星座、nakshatra、pada 與整數度的約略黃經，精確數值只顯示在畫面上。星曆範圍為 1800–2399 年。

## 授權

- 程式碼採 **GNU Affero General Public License v3.0**（AGPL-3.0），全文見 `LICENSE`（取自 SPDX license-list-data 的 `text/AGPL-3.0-only.txt`）。採用 AGPL 是因為印度占星使用 Swiss Ephemeris，其授權為 AGPL 或付費 Professional License 二擇一；Swiss Ephemeris 本身的授權條款見 `vendor/swisseph/LICENSE`。
- 依 AGPL，透過網路提供本站時須讓使用者能取得對應原始碼；`multi.html` 頁尾附原始碼連結。
- 牌圖為 AI 生成，版權保留，未經作者書面同意不得重製、散布或作商業使用；程式碼授權 AGPL-3.0 不涵蓋牌圖。
- `data/sources/la-vera-sibilla-52-cards.csv` 為使用者提供的牌名清單。
