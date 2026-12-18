/* 本站撰寫的 Swiss Ephemeris WASM 包裝層（AGPL-3.0，與 Swiss Ephemeris 相同授權）。
   只提供印度占星頁需要的計算：地心、恆星黃道（Lahiri，SE_SIDM_LAHIRI = 1）的月亮位置與 ayanamsa。
   建置方式見 ../BUILD.md。星曆檔由頁面寫入 Emscripten 檔案系統的 /ephe。 */
#include <string.h>
#include <emscripten.h>
#include "swephexp.h"

static char serr_buf[AS_MAXCH];
static char ver_buf[AS_MAXCH];

EMSCRIPTEN_KEEPALIVE const char *jy_version(void){ return swe_version(ver_buf); }
EMSCRIPTEN_KEEPALIVE const char *jy_serr(void){ return serr_buf; }
EMSCRIPTEN_KEEPALIVE const char *jy_ayanamsa_name(void){ return swe_get_ayanamsa_name(SE_SIDM_LAHIRI); }
EMSCRIPTEN_KEEPALIVE int jy_sidm(void){ return SE_SIDM_LAHIRI; }

/* 公曆日期與 UT 時數 → 儒略日（UT） */
EMSCRIPTEN_KEEPALIVE double jy_julday(int y, int m, int d, double hour_ut){
  return swe_julday(y, m, d, hour_ut, SE_GREG_CAL);
}

/* 月亮恆星黃道位置。out 須有 8 個 double：
   [0] 恆星黃經（度） [1] 黃緯 [2] 距離（AU） [3] 黃經速度（度／日）
   [4] ayanamsa（度，含章動，swe_get_ayanamsa_ex_ut） [5] swe_calc_ut 回傳旗標
   [6] 回歸黃道黃經（度，同一時刻，供一致性檢查） [7] 使用的星曆：2 = Swiss Ephemeris 檔
   回傳 0 成功；-1 計算錯誤；-2 未使用 Swiss Ephemeris 星曆檔（例如檔案缺少而改用 Moshier）。
   錯誤或警告訊息由 jy_serr() 取得。 */
EMSCRIPTEN_KEEPALIVE int jy_moon_lahiri(double jd_ut, double *out){
  double xx[6], xt[6], daya = 0;
  char serr2[AS_MAXCH];
  int32 iflag = SEFLG_SWIEPH | SEFLG_SPEED;
  int32 rf, rt, ra;
  serr_buf[0] = 0; serr2[0] = 0;
  swe_set_ephe_path("/ephe");
  swe_set_sid_mode(SE_SIDM_LAHIRI, 0, 0);
  rf = swe_calc_ut(jd_ut, SE_MOON, iflag | SEFLG_SIDEREAL, xx, serr_buf);
  if(rf < 0) return -1;
  out[5] = (double) rf;
  out[7] = (double) (rf & (SEFLG_SWIEPH | SEFLG_MOSEPH | SEFLG_JPLEPH));
  if(!(rf & SEFLG_SWIEPH)) return -2;
  rt = swe_calc_ut(jd_ut, SE_MOON, iflag, xt, serr2);
  if(rt < 0 || !(rt & SEFLG_SWIEPH)){ strncpy(serr_buf, serr2, AS_MAXCH - 1); return rt < 0 ? -1 : -2; }
  ra = swe_get_ayanamsa_ex_ut(jd_ut, SEFLG_SWIEPH, &daya, serr2);
  if(ra < 0 || !(ra & SEFLG_SWIEPH)){ strncpy(serr_buf, serr2, AS_MAXCH - 1); return ra < 0 ? -1 : -2; }
  out[0] = xx[0]; out[1] = xx[1]; out[2] = xx[2]; out[3] = xx[3];
  out[4] = daya; out[6] = xt[0];
  return 0;
}
