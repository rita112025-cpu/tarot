# Swiss Ephemeris（WASM 版）建置紀錄

印度占星（`systems/jyotish.js`）用這裡的檔案計算月亮位置。本目錄的內容都在瀏覽器內執行，不連外部網路。

## 來源

| 項目 | 內容 |
|---|---|
| 上游 | Swiss Ephemeris 官方 repo `aloistr/swisseph`（https://github.com/aloistr/swisseph） |
| 版本 | tag `v2.10.04`，commit `06678c788c5e944fae05c808113d55b88ece3733`；`swe_version()` 回傳 `2.10.04` |
| 授權 | 上游為 AGPL 或 Swiss Ephemeris Professional License 二擇一；本站選 AGPL（見 `LICENSE`、`agpl-3.0.txt`，兩檔皆為上游原檔） |
| `src/*.c`、`src/*.h` | 上游原檔，未修改（`sweph-wasm.c` 除外） |
| `src/sweph-wasm.c` | 本站撰寫的包裝層（AGPL-3.0），只匯出月亮恆星黃道位置、ayanamsa、儒略日換算 |
| `ephe/semo_18.se1`、`ephe/sepl_18.se1` | 上游 `ephe/` 目錄原檔，涵蓋公元 1800–2400 年 |

月亮計算要同時有 `semo_18.se1` 與 `sepl_18.se1`。實測只放 `semo_18.se1` 時，Swiss Ephemeris 會顯示「sepl_18.se1 not found … using Moshier eph.」並改用 Moshier 星曆；包裝層遇到這種情況會回傳錯誤，不會改用其他星曆（`tests/jyotish/check-swetest.cjs` 最後一項檢查）。

本目錄**沒有**放上游的 `swe_deltat.txt`，因此 Delta T 使用程式庫內建的表。實測若 `-edir` 目錄有這個檔，原生 swetest 在 2024–2100 年的幾個測試時刻與本站差約 0.05–0.13 角秒；基準值因此用只含兩個星曆檔的目錄產生。

## 建置指令

環境：Emscripten `emcc 7.0.5`（commit `8a4769663e53a3b44b1da03809cb079b45e032a4`），以 emsdk 安裝。在本目錄執行：

```bash
emcc -O2 -Wno-everything src/sweph-wasm.c src/swedate.c src/swehouse.c src/swejpl.c src/swemmoon.c src/swemplan.c src/sweph.c src/swephlib.c src/swecl.c src/swehel.c -o swisseph.js -sMODULARIZE=1 -sEXPORT_NAME=SwissEphModule -sENVIRONMENT=web,node -sFORCE_FILESYSTEM=1 -sALLOW_MEMORY_GROWTH=1 -sEXPORTED_FUNCTIONS=_malloc,_free -sEXPORTED_RUNTIME_METHODS=FS,ccall,UTF8ToString,getValue
```

同一環境重新建置兩次，`swisseph.js` 與 `swisseph.wasm` 的 SHA-256 相同。其他 Emscripten 版本產生的檔案可能不同。

## 檔案雜湊

所有檔案的 SHA-256 列在 `SHA256SUMS`，可用下列指令核對：

```bash
sha256sum -c SHA256SUMS
```

## 驗證

- `node tests/jyotish/check-swetest.cjs`：與同版本原生 swetest 的基準值（`tests/jyotish/swetest-fixture.json`，17 個時刻）比對月亮恆星黃經，容許值 1 角分。
- `node tests/jyotish/check-jhora.cjs`：與 Jagannatha Hora 對照值比對；對照值須由使用者在 JHora 實際取得後填入，未填時結果為 UNVERIFIED。
