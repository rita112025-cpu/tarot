/* 印度占星（Jyotish）名稱表：12 個恆星黃道星座（rashi）與 27 個 nakshatra。
   羅馬拼寫採常見寫法，不同軟體或書籍的拼法可能不同（例如 JHora 的顯示名稱）；比對時以序號為準。
   中文名稱為本站譯名：星座沿用對應的西洋星座中文名並加註「恆星黃道」以區分；nakshatra 為本站音譯（Purva／Uttara 譯為「前／後」），不是傳統漢譯名稱。
   本檔只有名稱，沒有任何詮釋文字。 */
const JY_RASHI = [
  ["Mesha", "白羊"], ["Vrishabha", "金牛"], ["Mithuna", "雙子"], ["Karka", "巨蟹"],
  ["Simha", "獅子"], ["Kanya", "處女"], ["Tula", "天秤"], ["Vrishchika", "天蠍"],
  ["Dhanu", "射手"], ["Makara", "摩羯"], ["Kumbha", "水瓶"], ["Meena", "雙魚"]
];
const JY_NAKSHATRA = [
  ["Ashwini", "阿濕維尼"], ["Bharani", "跋羅尼"], ["Krittika", "克里底迦"], ["Rohini", "羅希尼"],
  ["Mrigashira", "密利伽濕羅"], ["Ardra", "阿爾德拉"], ["Punarvasu", "布納瓦蘇"], ["Pushya", "布舍"],
  ["Ashlesha", "阿希列沙"], ["Magha", "摩伽"], ["Purva Phalguni", "前帕古尼"], ["Uttara Phalguni", "後帕古尼"],
  ["Hasta", "哈斯塔"], ["Chitra", "吉多羅"], ["Swati", "斯瓦蒂"], ["Vishakha", "毗舍佉"],
  ["Anuradha", "阿努拉達"], ["Jyeshtha", "傑什塔"], ["Mula", "穆拉"], ["Purva Ashadha", "前阿沙達"],
  ["Uttara Ashadha", "後阿沙達"], ["Shravana", "室羅伐拏"], ["Dhanishtha", "達尼什塔"], ["Shatabhisha", "舍多毗沙"],
  ["Purva Bhadrapada", "前跋陀羅缽陀"], ["Uttara Bhadrapada", "後跋陀羅缽陀"], ["Revati", "雷瓦蒂"]
];
if(typeof module === "object" && module.exports) module.exports = { JY_RASHI, JY_NAKSHATRA };
