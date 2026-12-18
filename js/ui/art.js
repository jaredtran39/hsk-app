// Hình minh hoạ 2D tự vẽ (SVG nội tuyến) theo lối bích hoạ Trung Hoa: màu khoáng (chu sa, hoàng thổ,
// lục khổng tước, lam thạch thanh), viền mực nâu, khung tròn viền son, mây cuộn tường vân. Không dùng ảnh ngoài.
// H.art.svg(tên, cỡ) trả về chuỗi <svg>; H.art.forWord(từ) cho biết từ có hình hay không.
(function (H) {
  'use strict';
  // Bảng màu khoáng
  var C = {
    ink: '#3a2a1f', son: '#b5432c', chu: '#d4673a', hoang: '#c8913a', thoVang: '#e0b45c', kim: '#c9a24a',
    luc: '#3f8f6b', lucNhat: '#7fb08f', lam: '#2f5d8a', lamNhat: '#6f97bd', trang: '#f3ead6', nau: '#7a4a22',
    hong: '#d98c86', hongNhat: '#efc2b4', xam: '#8c8478'
  };
  var INK = 'var(--art-ink)';
  // Mây cuộn (tường vân) vẽ quanh gốc (0,0), rộng khoảng 40
  function curl(x, y, s, fill) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" stroke-width="' + (1.6 / s).toFixed(2) + '">' +
      '<path d="M-16 6 Q-21 6 -21 1 Q-21 -4 -15 -4 Q-14 -11 -6 -11 Q-1 -17 7 -13 Q15 -15 17 -7 Q23 -6 22 0 Q22 6 16 6 Z" fill="' + (fill || C.trang) + '"/>' +
      '<path d="M-11 2 Q-11 -4 -6 -4 Q-1 -4 -2 0 Q-3 2 -5 1 M4 -4 Q5 -9 10 -8 Q14 -6 12 -2 Q10 0 8 -2" fill="none"/></g>';
  }
  // Khung tròn kiểu bích hoạ: viền son, chỉ vàng, nền vữa cũ có vết ố nhẹ
  function wrap(body, noBg) {
    var bg = noBg ? '' :
      '<circle cx="60" cy="60" r="57" fill="' + C.son + '" stroke="none"/>' +
      '<circle cx="60" cy="60" r="53.5" fill="var(--art-bg)" stroke="none"/>' +
      '<circle cx="60" cy="60" r="51" fill="none" stroke="' + C.kim + '" stroke-width="1" stroke-dasharray="1 3"/>' +
      '<g fill="#8a6a3c" opacity=".08" stroke="none"><ellipse cx="36" cy="30" rx="15" ry="9"/><ellipse cx="88" cy="86" rx="16" ry="10"/><ellipse cx="84" cy="30" rx="8" ry="5"/><ellipse cx="28" cy="80" rx="7" ry="5"/></g>';
    return bg + '<g stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' + body + '</g>';
  }
  function eye(x, y, r) {
    return '<path d="M' + (x - r * 1.6) + ' ' + y + ' Q' + x + ' ' + (y - r * 1.5) + ' ' + (x + r * 1.6) + ' ' + y + ' Q' + x + ' ' + (y + r * 1.1) + ' ' + (x - r * 1.6) + ' ' + y + ' Z" fill="' + C.trang + '" stroke-width="1.4"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r * .75 + '" fill="' + INK + '" stroke="none"/>';
  }
  var A = {};

  // Mèo ngồi, đeo vòng son có chuông vàng
  A.cat = wrap(
    curl(28, 30, .55) + '<path d="M18 100 Q60 92 102 100" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M76 96 Q104 98 100 72 Q98 63 90 66 Q96 72 93 82 Q89 91 76 89 Z" fill="' + C.hoang + '"/>' +
    '<path d="M92 70 L97 72 M94 80 L99 80 M89 88 L93 91" fill="none" stroke="' + C.nau + '" stroke-width="2"/>' +
    '<path d="M40 99 Q34 74 47 65 L73 65 Q86 74 80 99 Z" fill="' + C.hoang + '"/>' +
    '<path d="M50 70 Q60 94 70 70 Z" fill="' + C.trang + '" stroke="none"/>' +
    '<path d="M42 78 Q47 80 45 85 M41 88 Q46 89 44 94 M78 78 Q73 80 75 85 M79 88 Q74 89 76 94" fill="none" stroke="' + C.nau + '" stroke-width="2.2"/>' +
    '<path d="M53 84 V97 M67 84 V97" fill="none"/>' +
    '<ellipse cx="51" cy="99" rx="7" ry="3.5" fill="' + C.thoVang + '"/><ellipse cx="69" cy="99" rx="7" ry="3.5" fill="' + C.thoVang + '"/>' +
    '<path d="M42 40 L39 15 L57 29 Z" fill="' + C.hoang + '"/><path d="M78 40 L81 15 L63 29 Z" fill="' + C.hoang + '"/>' +
    '<path d="M44 33 L42 22 L51 29 Z" fill="' + C.hong + '" stroke="none"/><path d="M76 33 L78 22 L69 29 Z" fill="' + C.hong + '" stroke="none"/>' +
    '<ellipse cx="60" cy="48" rx="22" ry="20" fill="' + C.hoang + '"/>' +
    '<path d="M55 30 Q57 34 55 38 M60 29 V37 M65 30 Q63 34 65 38 M39 47 Q43 48 44 51 M81 47 Q77 48 76 51" fill="none" stroke="' + C.nau + '" stroke-width="2"/>' +
    '<ellipse cx="60" cy="56" rx="10" ry="7" fill="' + C.trang + '" stroke="none"/>' +
    '<path d="M47 47 Q51 42 56 47 Q51 50 47 47 Z" fill="' + C.kim + '" stroke-width="1.4"/><path d="M51.5 43.5 V49.5" stroke-width="2"/>' +
    '<path d="M64 47 Q69 42 73 47 Q69 50 64 47 Z" fill="' + C.kim + '" stroke-width="1.4"/><path d="M68.5 43.5 V49.5" stroke-width="2"/>' +
    '<path d="M57 54 L63 54 L60 57 Z" fill="' + C.son + '" stroke-width="1.2"/>' +
    '<path d="M60 57 Q57 61 53 59 M60 57 Q63 61 67 59" fill="none" stroke-width="1.5"/>' +
    '<path d="M48 55 L33 52 M48 58 L34 60 M72 55 L87 52 M72 58 L86 60" fill="none" stroke-width="1.1"/>' +
    '<path d="M45 66 Q60 73 75 66" fill="none" stroke="' + C.son + '" stroke-width="4"/>' +
    '<circle cx="60" cy="71" r="3.6" fill="' + C.kim + '" stroke-width="1.3"/><path d="M58 72 H62" stroke-width="1"/>');

  // Chó đứng, tai cụp, khăn son quàng cổ
  A.dog = wrap(
    curl(90, 30, .5) + '<path d="M18 102 Q60 95 102 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M82 80 Q100 70 96 54 Q94 50 91 53 Q93 64 80 72 Z" fill="' + C.hoang + '"/>' +
    '<path d="M38 100 Q34 76 44 70 L76 70 Q86 76 82 100 Z" fill="' + C.thoVang + '"/>' +
    '<ellipse cx="70" cy="86" rx="8" ry="6" fill="' + C.nau + '" opacity=".85" stroke="none"/>' +
    '<path d="M50 88 V100 M70 88 V100" fill="none"/>' +
    '<ellipse cx="48" cy="101" rx="7" ry="3.4" fill="' + C.thoVang + '"/><ellipse cx="72" cy="101" rx="7" ry="3.4" fill="' + C.thoVang + '"/>' +
    '<path d="M44 66 Q60 76 76 66 L72 76 Q60 80 48 76 Z" fill="' + C.son + '"/><path d="M58 76 L54 86 L62 80 Z" fill="' + C.son + '"/>' +
    '<path d="M50 70 L53 73 M60 72 L60 75 M70 70 L67 73" fill="none" stroke="' + C.kim + '" stroke-width="1.4"/>' +
    '<ellipse cx="60" cy="47" rx="20" ry="19" fill="' + C.thoVang + '"/>' +
    '<path d="M42 34 Q30 38 34 62 Q40 64 44 52 Z" fill="' + C.nau + '"/><path d="M78 34 Q90 38 86 62 Q80 64 76 52 Z" fill="' + C.nau + '"/>' +
    '<path d="M36 44 Q38 48 37 54 M84 44 Q82 48 83 54" fill="none" stroke="' + C.ink + '" stroke-width="1" opacity=".6"/>' +
    '<ellipse cx="60" cy="56" rx="11" ry="8" fill="' + C.trang + '"/>' +
    '<ellipse cx="60" cy="51.5" rx="4" ry="2.8" fill="' + INK + '" stroke="none"/>' +
    '<path d="M60 54 V58 M60 58 Q56 61 53 58 M60 58 Q64 61 67 58" fill="none" stroke-width="1.5"/>' +
    '<path d="M58 60 Q60 66 62 60 Z" fill="' + C.hong + '" stroke-width="1.2"/>' +
    eye(52, 43, 2.3) + eye(68, 43, 2.3) +
    '<path d="M47 37 Q51 34 55 37 M65 37 Q69 34 73 37" fill="none" stroke-width="1.4"/>');

  // Chim khách đậu cành mai, đuôi dài nhiều lớp
  A.bird = wrap(
    curl(30, 28, .5) +
    '<path d="M12 92 Q40 84 60 88 Q84 92 108 80" fill="none" stroke="' + C.nau + '" stroke-width="4.5"/>' +
    '<path d="M34 86 Q30 76 22 72 M86 88 Q90 98 98 100" fill="none" stroke="' + C.nau + '" stroke-width="2.5"/>' +
    [[22, 70], [99, 100], [46, 84]].map(function (p) {
      return '<g transform="translate(' + p[0] + ' ' + p[1] + ')" stroke-width="1"><g fill="' + C.trang + '">' +
        [0, 72, 144, 216, 288].map(function (a) { return '<ellipse cx="0" cy="-4" rx="3" ry="3.6" transform="rotate(' + a + ')"/>'; }).join('') +
        '</g><circle r="1.8" fill="' + C.son + '"/></g>';
    }).join('') +
    '<path d="M80 74 L112 98 L106 100 Z" fill="' + C.lam + '"/><path d="M80 72 L114 90 L110 94 Z" fill="' + C.luc + '"/>' +
    '<path d="M56 82 V90 M64 82 V90" fill="none" stroke="' + C.son + '" stroke-width="2"/>' +
    '<path d="M38 60 Q44 40 66 42 Q86 46 84 68 Q80 84 60 84 Q44 84 38 60 Z" fill="' + C.lam + '"/>' +
    '<path d="M50 66 Q58 82 76 76 Q80 68 76 62 Q64 70 50 66 Z" fill="' + C.trang + '"/>' +
    '<path d="M44 54 Q56 50 72 58 Q62 66 48 64 Z" fill="' + C.lamNhat + '"/>' +
    '<path d="M50 58 Q58 57 66 60 M48 61 Q56 61 62 63" fill="none" stroke-width="1.1"/>' +
    '<circle cx="76" cy="40" r="11" fill="' + C.lam + '"/>' +
    '<path d="M70 30 Q72 22 80 26 Q76 28 76 31" fill="' + C.lam + '" stroke-width="1.4"/>' +
    '<circle cx="79" cy="38" r="2.6" fill="' + C.trang + '" stroke-width="1.1"/><circle cx="79.4" cy="38" r="1.3" fill="' + INK + '" stroke="none"/>' +
    '<path d="M86 40 L98 43 L86 46 Z" fill="' + C.kim + '"/>' +
    '<circle cx="80" cy="45" r="2" fill="' + C.son + '" stroke="none" opacity=".7"/>');

  // Cá chép đỏ vảy vàng bơi trên sóng nước
  A.fish = wrap(
    '<g fill="none" stroke="' + C.lam + '" stroke-width="1.8">' +
    [24, 48, 72, 96].map(function (x) { return '<path d="M' + (x - 12) + ' 100 A12 12 0 0 1 ' + (x + 12) + ' 100 M' + (x - 7) + ' 100 A7 7 0 0 1 ' + (x + 7) + ' 100 M' + (x - 2.5) + ' 100 A2.5 2.5 0 0 1 ' + (x + 2.5) + ' 100"/>'; }).join('') + '</g>' +
    '<g fill="none" stroke="' + C.lamNhat + '" stroke-width="1.6"><circle cx="22" cy="44" r="3.5"/><circle cx="28" cy="32" r="2.5"/><circle cx="21" cy="24" r="1.8"/></g>' +
    '<path d="M84 58 Q98 40 108 38 Q100 56 106 78 Q96 74 84 62 Z" fill="' + C.chu + '"/>' +
    '<path d="M88 58 Q98 48 104 44 M88 61 Q99 66 103 72" fill="none" stroke="' + C.son + '" stroke-width="1.2"/>' +
    '<path d="M46 42 Q56 26 72 38 L66 44 Z" fill="' + C.son + '"/>' +
    '<path d="M52 78 Q58 90 68 82 Z" fill="' + C.son + '"/>' +
    '<path d="M22 60 Q44 30 86 58 Q50 90 22 60 Z" fill="' + C.chu + '"/>' +
    '<g fill="none" stroke="' + C.kim + '" stroke-width="1.5">' +
    [[48, 50], [58, 48], [68, 51], [52, 60], [62, 58], [72, 60], [48, 70], [58, 69], [68, 68]].map(function (p) { return '<path d="M' + (p[0] - 4) + ' ' + p[1] + ' A4 4 0 0 0 ' + (p[0] + 4) + ' ' + p[1] + '"/>'; }).join('') + '</g>' +
    '<path d="M40 46 Q46 60 40 74" fill="none" stroke-width="1.6"/>' +
    '<path d="M24 62 Q18 66 16 72 M26 64 Q22 70 22 76" fill="none" stroke-width="1.2"/>' +
    '<circle cx="33" cy="56" r="4" fill="' + C.trang + '" stroke-width="1.4"/><circle cx="33.6" cy="56" r="2" fill="' + INK + '" stroke="none"/>' +
    '<path d="M23 64 Q27 66 30 64" fill="none" stroke-width="1.5"/>');

  // Gấu trúc ôm cây tre
  A.panda = wrap(
    curl(28, 28, .5) +
    '<rect x="86" y="18" width="7" height="88" rx="3" fill="' + C.luc + '"/>' +
    '<path d="M86 42 H93 M86 68 H93 M86 92 H93" fill="none" stroke-width="1.6"/>' +
    '<path d="M93 40 Q106 30 110 34 Q102 38 93 44 Z M93 66 Q106 60 110 66 Q100 68 93 70 Z M86 30 Q76 22 72 26 Q80 30 86 34 Z" fill="' + C.lucNhat + '" stroke-width="1.4"/>' +
    '<path d="M18 102 Q60 96 102 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<ellipse cx="58" cy="84" rx="26" ry="21" fill="' + C.trang + '"/>' +
    '<ellipse cx="44" cy="102" rx="11" ry="5.5" fill="#2b2622"/><ellipse cx="72" cy="102" rx="11" ry="5.5" fill="#2b2622"/>' +
    '<ellipse cx="36" cy="82" rx="8" ry="13" fill="#2b2622" transform="rotate(15 36 82)"/>' +
    '<path d="M70 70 Q86 62 90 68 Q90 76 74 82 Z" fill="#2b2622"/>' +
    '<path d="M40 66 Q58 72 76 66" fill="none" stroke="#2b2622" stroke-width="6"/>' +
    '<circle cx="41" cy="32" r="8.5" fill="#2b2622"/><circle cx="77" cy="32" r="8.5" fill="#2b2622"/>' +
    '<ellipse cx="59" cy="49" rx="23" ry="21" fill="' + C.trang + '"/>' +
    '<ellipse cx="50" cy="48" rx="5.5" ry="8" fill="#2b2622" stroke="none" transform="rotate(30 50 48)"/>' +
    '<ellipse cx="68" cy="48" rx="5.5" ry="8" fill="#2b2622" stroke="none" transform="rotate(-30 68 48)"/>' +
    '<circle cx="51" cy="47" r="2" fill="' + C.trang + '" stroke="none"/><circle cx="67" cy="47" r="2" fill="' + C.trang + '" stroke="none"/>' +
    '<ellipse cx="59" cy="57" rx="3.6" ry="2.4" fill="#2b2622" stroke="none"/>' +
    '<path d="M59 59 Q56 63 53 61 M59 59 Q62 63 65 61" fill="none" stroke-width="1.4"/>' +
    '<circle cx="45" cy="57" r="3" fill="' + C.hong + '" stroke="none" opacity=".6"/><circle cx="73" cy="57" r="3" fill="' + C.hong + '" stroke="none" opacity=".6"/>');

  // Gà trống mào son, đuôi lục lam vàng
  A.chicken = wrap(
    curl(92, 28, .45) + '<path d="M18 102 Q60 96 102 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M72 64 Q92 30 104 42 Q96 52 90 70 Z" fill="' + C.luc + '"/>' +
    '<path d="M74 66 Q98 46 108 60 Q96 64 88 78 Z" fill="' + C.lam + '"/>' +
    '<path d="M74 70 Q96 66 102 82 Q90 80 80 84 Z" fill="#2b2622"/>' +
    '<path d="M80 50 Q90 44 98 46 M82 62 Q94 58 102 62" fill="none" stroke="' + C.kim + '" stroke-width="1.3"/>' +
    '<path d="M54 90 L52 100 M66 90 L68 100 M47 100 H56 M64 100 H73" fill="none" stroke="' + C.thoVang + '" stroke-width="3"/>' +
    '<path d="M34 62 Q32 90 60 92 Q82 90 82 68 Q76 56 58 60 Q44 50 34 62 Z" fill="' + C.hoang + '"/>' +
    '<path d="M46 70 Q58 82 74 72 Q66 66 56 68 Z" fill="' + C.chu + '"/>' +
    '<path d="M50 72 Q58 78 68 74 M52 76 Q58 80 64 78" fill="none" stroke-width="1.1"/>' +
    '<path d="M34 62 Q30 44 40 34 Q50 30 52 42 Q50 54 56 60" fill="' + C.thoVang + '"/>' +
    '<path d="M36 34 Q38 22 44 26 Q46 18 51 24 Q55 20 56 30 Q50 30 46 32 Z" fill="' + C.son + '"/>' +
    '<path d="M30 40 L22 44 L30 46 Z" fill="' + C.kim + '"/>' +
    '<path d="M32 46 Q30 54 35 54 Q37 50 35 46 Z" fill="' + C.son + '"/>' +
    '<circle cx="39" cy="39" r="2.4" fill="' + C.trang + '" stroke-width="1"/><circle cx="39.3" cy="39" r="1.2" fill="' + INK + '" stroke="none"/>');

  // Ngựa kiểu tranh Đường: dáng đứng, yên đỏ, bờm nâu
  A.horse = wrap(
    curl(30, 30, .5) + '<path d="M14 102 Q60 96 106 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M86 60 Q100 64 98 88 Q94 80 90 72" fill="' + C.nau + '"/>' +
    '<path d="M40 74 L38 100 M50 76 L50 100 M74 76 L74 100 M84 72 L88 100" fill="none" stroke="' + C.hoang + '" stroke-width="5"/>' +
    '<path d="M35 100 H42 M47 100 H54 M71 100 H78 M85 100 H92" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
    '<ellipse cx="62" cy="66" rx="27" ry="14" fill="' + C.hoang + '"/>' +
    '<path d="M38 62 Q34 46 30 36 Q26 26 20 28 Q14 32 18 40 L24 44 Q30 48 32 58 Z" fill="' + C.hoang + '"/>' +
    '<path d="M34 34 Q42 42 42 58 Q38 50 32 44 Q30 38 34 34 Z" fill="' + C.nau + '"/>' +
    '<path d="M24 26 L26 19 L29 26" fill="' + C.hoang + '"/>' +
    '<circle cx="23" cy="32" r="1.8" fill="' + INK + '" stroke="none"/>' +
    '<path d="M16 38 Q15 40 17 41" fill="none" stroke-width="1.3"/>' +
    '<path d="M18 36 Q24 36 30 31 M22 41 Q28 43 32 50" fill="none" stroke="' + C.son + '" stroke-width="1.6"/>' +
    '<path d="M52 52 Q62 50 72 52 L74 70 Q62 74 50 70 Z" fill="' + C.son + '"/>' +
    '<path d="M50 70 Q62 74 74 70 L72 76 Q62 79 52 76 Z" fill="' + C.kim + '"/>' +
    '<path d="M56 58 Q62 54 68 58 Q62 64 56 58 Z" fill="none" stroke="' + C.kim + '" stroke-width="1.3"/>' +
    '<circle cx="62" cy="63" r="1.6" fill="' + C.kim + '" stroke="none"/>');

  // Trâu bò cày: thân nâu xám, sừng cong, dây mũi son
  A.cow = wrap(
    curl(90, 28, .5) + '<path d="M14 102 Q60 96 106 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M88 62 Q98 66 96 84" fill="none" stroke-width="2"/><path d="M93 82 Q96 90 99 84 Z" fill="' + C.nau + '"/>' +
    '<path d="M44 76 L42 100 M54 78 L54 100 M76 78 L76 100 M86 74 L88 100" fill="none" stroke="' + C.xam + '" stroke-width="6"/>' +
    '<path d="M38 100 H46 M50 100 H58 M72 100 H80 M84 100 H92" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
    '<path d="M38 58 Q50 48 76 50 Q94 52 90 74 Q84 82 62 82 Q40 82 38 72 Z" fill="' + C.xam + '"/>' +
    '<path d="M56 56 Q62 64 58 74 M70 56 Q74 64 72 74" fill="none" stroke="' + C.ink + '" stroke-width="1" opacity=".5"/>' +
    '<path d="M20 44 Q12 32 22 26 Q20 34 28 38 M44 42 Q54 32 46 24 Q46 32 38 38" fill="' + C.trang + '" stroke-width="1.6"/>' +
    '<path d="M26 40 Q30 34 40 36 Q46 40 44 52 Q42 64 34 66 Q24 66 22 56 Q20 46 26 40 Z" fill="' + C.xam + '"/>' +
    '<ellipse cx="32" cy="60" rx="8" ry="6" fill="' + C.hongNhat + '"/>' +
    '<circle cx="29" cy="59" r="1.3" fill="' + INK + '" stroke="none"/><circle cx="35" cy="59" r="1.3" fill="' + INK + '" stroke="none"/>' +
    '<path d="M24 60 Q32 66 40 60" fill="none" stroke="' + C.son + '" stroke-width="2"/>' +
    '<path d="M40 60 Q48 72 44 84" fill="none" stroke="' + C.son + '" stroke-width="1.6"/>' +
    eye(28, 47, 1.8) + eye(39, 47, 1.8));

  // Cừu lông xoắn ốc, sừng cuộn
  A.sheep = wrap(
    curl(92, 28, .45) + '<path d="M18 102 Q60 96 102 102" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M48 84 V100 M58 86 V100 M72 86 V100 M82 84 V100" fill="none" stroke="#2b2622" stroke-width="4"/>' +
    '<path d="M36 70 Q34 52 52 52 Q60 44 72 50 Q90 48 92 66 Q96 82 80 86 Q62 92 46 86 Q32 82 36 70 Z" fill="' + C.trang + '"/>' +
    '<g fill="none" stroke="' + C.xam + '" stroke-width="1.3">' +
    [[48, 62], [60, 58], [72, 60], [84, 66], [54, 74], [66, 72], [78, 76], [46, 78]].map(function (p) {
      return '<path d="M' + p[0] + ' ' + p[1] + ' m-3 0 a3 3 0 1 1 3 3 a1.5 1.5 0 1 1 -1.5 -1.5"/>';
    }).join('') + '</g>' +
    '<ellipse cx="32" cy="56" rx="10" ry="13" fill="#4a3c33" transform="rotate(-15 32 56)"/>' +
    '<path d="M26 44 Q14 40 14 52 Q14 60 22 58 Q24 52 20 50" fill="none" stroke="' + C.hoang + '" stroke-width="4"/>' +
    '<path d="M38 44 Q46 36 50 44" fill="none" stroke="' + C.hoang + '" stroke-width="4"/>' +
    '<circle cx="29" cy="53" r="2.2" fill="' + C.kim + '" stroke="none"/><circle cx="29" cy="53" r="1" fill="' + INK + '" stroke="none"/>' +
    '<path d="M26 64 Q29 66 32 64" fill="none" stroke="' + C.trang + '" stroke-width="1.2"/>' +
    '<path d="M36 60 Q48 64 50 56" fill="none" stroke="' + C.son + '" stroke-width="2.2"/><circle cx="44" cy="64" r="2.4" fill="' + C.kim + '" stroke-width="1"/>');

  // Mẫu đơn nhiều lớp cánh
  A.flower = wrap(
    curl(90, 30, .45) +
    '<path d="M60 108 Q58 86 60 70" fill="none" stroke="' + C.luc + '" stroke-width="3"/>' +
    '<path d="M60 92 Q40 84 30 92 Q42 100 60 94 Z M60 84 Q80 74 92 82 Q80 92 60 86 Z" fill="' + C.luc + '"/>' +
    '<path d="M60 92 Q46 90 36 92 M60 85 Q74 82 86 82" fill="none" stroke="' + C.lucNhat + '" stroke-width="1.2"/>' +
    '<path d="M30 54 Q26 36 42 34 Q44 22 60 26 Q76 22 78 34 Q94 36 90 54 Q92 70 74 70 Q60 78 46 70 Q28 70 30 54 Z" fill="' + C.hong + '"/>' +
    '<path d="M36 52 Q38 40 50 40 Q54 32 62 34 Q72 32 74 42 Q86 44 84 56 Q82 66 70 64 Q60 70 50 64 Q36 64 36 52 Z" fill="' + C.chu + '"/>' +
    '<path d="M44 52 Q46 44 54 44 Q60 40 66 44 Q76 46 74 54 Q72 62 62 60 Q52 62 46 58 Z" fill="' + C.son + '"/>' +
    '<path d="M42 34 Q46 44 44 52 M78 34 Q74 44 76 54 M60 26 Q60 34 60 40" fill="none" stroke-width="1.1" opacity=".7"/>' +
    '<circle cx="60" cy="52" r="6" fill="' + C.kim + '" stroke-width="1.3"/>' +
    '<g fill="' + C.thoVang + '" stroke="none"><circle cx="57" cy="50" r="1.1"/><circle cx="62" cy="49" r="1.1"/><circle cx="60" cy="54" r="1.1"/><circle cx="63" cy="53" r="1.1"/><circle cx="57" cy="54" r="1.1"/></g>');

  // Cây tùng: thân vặn, tán kim hình quạt
  A.tree = wrap(
    curl(28, 32, .45) + curl(92, 26, .4) +
    '<path d="M18 104 Q60 96 102 104" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<path d="M52 104 Q56 84 50 70 Q44 56 56 46 Q66 38 64 26 L70 26 Q74 40 64 52 Q56 60 62 72 Q68 88 66 104 Z" fill="' + C.nau + '"/>' +
    '<path d="M56 96 Q58 86 54 78 M62 64 Q60 58 64 54 M54 60 Q52 56 55 52" fill="none" stroke="' + C.ink + '" stroke-width="1.1"/>' +
    '<path d="M58 66 Q44 62 32 66 M60 50 Q76 46 86 50" fill="none" stroke="' + C.nau + '" stroke-width="3"/>' +
    [[30, 62, 1], [86, 46, 1], [64, 22, 1.1], [46, 40, .9], [80, 70, .8]].map(function (t) {
      var x = t[0], y = t[1], s = t[2];
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" stroke-width="1.4"><path d="M-16 4 Q-14 -10 0 -12 Q14 -10 16 4 Q8 0 0 2 Q-8 0 -16 4 Z" fill="' + C.luc + '"/>' +
        '<path d="M0 2 L-10 -6 M0 2 L-4 -10 M0 2 L4 -10 M0 2 L10 -6" fill="none" stroke="' + C.lucNhat + '" stroke-width="1.1"/></g>';
    }).join(''));

  // Cỏ và hoa dại nhỏ
  A.grass = wrap(
    curl(88, 30, .45) +
    '<path d="M14 100 Q60 94 106 100" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>' +
    '<g stroke-width="1.4">' +
    '<path d="M30 100 Q24 70 14 58 Q30 68 36 98 Z" fill="' + C.luc + '"/>' +
    '<path d="M38 100 Q40 66 50 46 Q46 72 44 100 Z" fill="' + C.lucNhat + '"/>' +
    '<path d="M48 100 Q56 74 74 62 Q60 80 54 100 Z" fill="' + C.luc + '"/>' +
    '<path d="M62 100 Q66 70 62 40 Q74 70 68 100 Z" fill="' + C.lucNhat + '"/>' +
    '<path d="M72 100 Q82 76 102 70 Q86 84 78 100 Z" fill="' + C.luc + '"/>' +
    '<path d="M84 100 Q90 82 98 80 Q92 90 90 100 Z" fill="' + C.lucNhat + '"/></g>' +
    '<path d="M44 76 V52 M78 82 V58" fill="none" stroke="' + C.luc + '" stroke-width="1.6"/>' +
    [[44, 48, C.chu], [78, 54, C.kim]].map(function (f) {
      return '<g transform="translate(' + f[0] + ' ' + f[1] + ')" stroke-width="1"><g fill="' + f[2] + '">' +
        [0, 72, 144, 216, 288].map(function (a) { return '<ellipse cx="0" cy="-4.5" rx="3" ry="4.2" transform="rotate(' + a + ')"/>'; }).join('') +
        '</g><circle r="2" fill="' + C.trang + '"/></g>';
    }).join(''));

  // Hai quả táo trên cành
  A.apple = wrap(
    curl(28, 30, .45) +
    '<path d="M30 30 Q52 24 70 34" fill="none" stroke="' + C.nau + '" stroke-width="3"/>' +
    '<path d="M48 28 Q56 14 68 18 Q62 30 48 28 Z" fill="' + C.luc + '"/><path d="M50 27 Q58 22 64 20" fill="none" stroke="' + C.lucNhat + '" stroke-width="1.1"/>' +
    '<path d="M44 30 V40 M68 34 V48" fill="none" stroke="' + C.nau + '" stroke-width="2"/>' +
    '<path d="M44 42 Q30 34 24 48 Q20 66 34 72 Q42 74 44 70 Q48 74 56 72 Q68 64 62 48 Q58 36 44 42 Z" fill="' + C.son + '"/>' +
    '<path d="M32 48 Q30 54 32 60" fill="none" stroke="' + C.hongNhat + '" stroke-width="2.5"/>' +
    '<path d="M68 50 Q54 44 50 60 Q48 80 64 88 Q68 90 70 86 Q74 90 80 88 Q94 80 90 62 Q86 46 68 50 Z" fill="' + C.chu + '"/>' +
    '<path d="M58 62 Q56 70 58 76" fill="none" stroke="' + C.hongNhat + '" stroke-width="2.5"/>' +
    '<path d="M62 70 Q72 74 84 70 M60 78 Q70 82 82 78" fill="none" stroke="' + C.son + '" stroke-width="1" opacity=".6"/>' +
    '<path d="M22 100 Q60 94 98 100" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>');

  // Đĩa sứ lam vẽ mây, trên có đào, lựu, nho
  A.fruit = wrap(
    curl(92, 28, .42) +
    '<path d="M18 74 Q60 70 102 74 Q96 98 60 100 Q24 98 18 74 Z" fill="' + C.trang + '"/>' +
    '<path d="M22 80 Q60 76 98 80" fill="none" stroke="' + C.lam + '" stroke-width="2"/>' +
    '<g fill="none" stroke="' + C.lam + '" stroke-width="1.4"><path d="M34 88 q4 -5 8 0 q4 -5 8 0 M70 88 q4 -5 8 0 q4 -5 8 0"/><path d="M54 92 q3 -4 6 0 q3 -4 6 0"/></g>' +
    '<g fill="' + C.lam + '" stroke-width="1.2">' + [[30, 62], [36, 58], [34, 66], [40, 64], [26, 68], [32, 72], [38, 70]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.2"/>'; }).join('') + '</g>' +
    '<path d="M34 56 Q38 48 44 50" fill="none" stroke="' + C.nau + '" stroke-width="1.6"/>' +
    '<path d="M60 40 Q44 44 46 60 Q48 76 62 76 Q76 76 78 60 Q78 44 60 40 Z" fill="' + C.hongNhat + '"/>' +
    '<path d="M60 40 Q66 56 62 76" fill="none" stroke="' + C.hong + '" stroke-width="1.6"/>' +
    '<path d="M64 46 Q70 50 72 60 Q74 70 66 74 Q70 62 64 46 Z" fill="' + C.hong + '" stroke="none"/>' +
    '<path d="M60 40 Q50 30 40 34 Q48 42 60 40 Z M60 40 Q70 28 80 32 Q72 42 60 40 Z" fill="' + C.luc + '" stroke-width="1.4"/>' +
    '<circle cx="88" cy="62" r="12" fill="' + C.son + '"/>' +
    '<path d="M84 50 L86 46 L88 50 L90 46 L92 50" fill="' + C.son + '" stroke-width="1.4"/>' +
    '<g fill="' + C.hongNhat + '" stroke="none"><circle cx="84" cy="62" r="1.6"/><circle cx="90" cy="60" r="1.6"/><circle cx="88" cy="66" r="1.6"/><circle cx="93" cy="65" r="1.6"/></g>');

  // Khóm tre lục, lá nét mực
  A.bamboo = wrap(
    curl(90, 92, .45) +
    '<rect x="40" y="12" width="8" height="96" rx="3" fill="' + C.luc + '"/>' +
    '<rect x="62" y="24" width="7" height="84" rx="3" fill="' + C.lucNhat + '"/>' +
    '<path d="M40 36 H48 M40 62 H48 M40 88 H48 M62 48 H69 M62 76 H69" fill="none" stroke-width="2"/>' +
    '<g fill="#2f6b52" stroke-width="1.2">' +
    '<path d="M48 34 Q64 26 78 30 Q64 34 48 37 Z"/><path d="M48 36 Q60 40 72 48 Q58 44 48 38 Z"/>' +
    '<path d="M40 60 Q26 54 14 58 Q28 62 40 63 Z"/><path d="M40 62 Q30 70 22 78 Q34 70 40 64 Z"/>' +
    '<path d="M69 46 Q84 40 98 44 Q84 48 69 49 Z"/><path d="M69 48 Q82 54 92 64 Q80 58 69 50 Z"/>' +
    '<path d="M48 86 Q60 84 70 88 Q58 90 48 89 Z"/></g>' +
    '<path d="M22 104 Q60 98 98 104" fill="none" stroke="' + C.hoang + '" stroke-width="2.5"/>');

  // Cảnh trang chủ: tranh tường ngang, núi thanh lục, mặt trời son, mây cuộn, hạc bay, gấu trúc bên tre
  var noBg = function (s) { return s.replace(/^(<circle[^>]*\/>){3}<g fill="#8a6a3c"[^]*?<\/g>/, ''); };
  A.scene = '<rect x="1.5" y="1.5" width="237" height="117" rx="12" fill="' + C.son + '" stroke="none"/>' +
    '<rect x="5" y="5" width="230" height="110" rx="9" fill="var(--art-bg)" stroke="none"/>' +
    '<rect x="8" y="8" width="224" height="104" rx="7" fill="none" stroke="' + C.kim + '" stroke-width="1" stroke-dasharray="1 3"/>' +
    '<g fill="#8a6a3c" opacity=".08" stroke="none"><ellipse cx="40" cy="24" rx="24" ry="10"/><ellipse cx="190" cy="92" rx="28" ry="10"/><ellipse cx="128" cy="18" rx="14" ry="6"/></g>' +
    '<g stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">' +
    '<circle cx="204" cy="30" r="12" fill="' + C.son + '"/>' +
    '<path d="M100 96 L130 46 L146 66 L164 34 L196 96 Z" fill="' + C.lam + '"/>' +
    '<path d="M130 46 L136 64 M164 34 L168 58 L176 70" fill="none" stroke="' + C.kim + '" stroke-width="1.3"/>' +
    '<path d="M140 98 L170 60 L186 76 L200 56 L232 98 Z" fill="' + C.luc + '"/>' +
    '<path d="M170 60 L174 78 M200 56 L204 74" fill="none" stroke="' + C.kim + '" stroke-width="1.3"/>' +
    curl(160, 62, .7) + curl(54, 24, .6) + curl(116, 30, .45) +
    '<g transform="translate(96 22)"><path d="M0 6 Q-10 -2 -20 -2 Q-10 4 -4 8 Z M0 6 Q8 -4 18 -6 Q10 4 4 8 Z" fill="' + C.trang + '" stroke-width="1.2"/>' +
    '<path d="M-4 8 Q2 10 10 8" fill="none" stroke-width="1.2"/><path d="M10 8 Q14 6 16 8" fill="none" stroke-width="1.2"/><circle cx="15" cy="7" r="1.4" fill="' + C.son + '" stroke="none"/></g>' +
    '<path d="M8 104 Q70 92 130 100 Q190 108 232 96 V112 H8 Z" fill="' + C.thoVang + '" stroke="none"/>' +
    '<path d="M8 104 Q70 92 130 100 Q190 108 232 96" fill="none" stroke="' + C.hoang + '" stroke-width="2"/>' +
    '</g>' +
    '<g transform="translate(14 4) scale(.9)">' + noBg(A.bamboo) + '</g>' +
    '<g transform="translate(66 4) scale(.92)">' + noBg(A.panda) + '</g>' +
    '<g transform="translate(176 52) scale(.5)">' + noBg(A.flower) + '</g>';

  var LABEL = { cat: 'mèo', dog: 'chó', bird: 'chim', fish: 'cá', panda: 'gấu trúc', chicken: 'gà', horse: 'ngựa', cow: 'bò', sheep: 'cừu', flower: 'hoa', tree: 'cây', grass: 'cỏ', apple: 'táo', fruit: 'hoa quả', bamboo: 'tre', scene: 'gấu trúc bên khóm tre, núi xanh và hạc bay' };
  // Từ trong đề cương có hình đi kèm
  var WORD = { '猫': 'cat', '小猫': 'cat', '狗': 'dog', '小狗': 'dog', '鸟': 'bird', '小鸟': 'bird', '鱼': 'fish', '熊猫': 'panda', '大熊猫': 'panda', '动物': 'panda',
    '鸡': 'chicken', '马': 'horse', '牛': 'cow', '羊': 'sheep', '花': 'flower', '开花': 'flower', '花园': 'flower', '树': 'tree', '草': 'grass', '草地': 'grass',
    '苹果': 'apple', '水果': 'fruit', '竹子': 'bamboo' };
  var ROTATE = ['panda', 'cat', 'dog', 'bird', 'fish', 'flower', 'tree', 'sheep', 'chicken', 'cow', 'horse', 'apple', 'fruit', 'grass'];

  function svg(name, size, cls) {
    var body = A[name]; if (!body) return '';
    var wide = name === 'scene';
    return '<svg class="art ' + (cls || '') + '" viewBox="0 0 ' + (wide ? '240 120' : '120 120') + '" width="' + (wide ? '100%' : (size || 96)) + '"' + (wide ? '' : ' height="' + (size || 96) + '"') +
      ' role="img" aria-label="Hình ' + LABEL[name] + '" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>';
  }
  // Hình theo ngày (trang chủ, cuối buổi học) để mỗi ngày một con khác
  function ofDay(offset) { var d = Math.floor(Date.now() / 864e5) + (offset || 0); return ROTATE[d % ROTATE.length]; }
  function random() { return ROTATE[Math.floor(Math.random() * ROTATE.length)]; }

  // Nền chuyển động nhẹ: mây cuộn trôi ngang, lá bạch quả và cánh hoa mai rơi chậm. Không bắt sự kiện chuột, tắt được trong Cài đặt.
  var LEAF = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 22 V14 M12 14 Q2 12 3 4 Q8 2 12 7 Q16 2 21 4 Q22 12 12 14 Z" fill="#c9a24a" stroke="#7a4a22" stroke-width="1"/></svg>';
  var PETAL = '<svg viewBox="0 0 24 24" width="100%" height="100%"><g fill="#efc2b4" stroke="#b5432c" stroke-width=".8">' +
    [0, 72, 144, 216, 288].map(function (a) { return '<ellipse cx="12" cy="6.5" rx="4" ry="5" transform="rotate(' + a + ' 12 12)"/>'; }).join('') + '</g><circle cx="12" cy="12" r="2" fill="#b5432c"/></svg>';
  var CLOUD = '<svg viewBox="0 0 120 50" width="100%" height="100%"><g fill="currentColor" stroke="var(--cloud-line)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M14 40 Q4 40 4 32 Q4 24 14 24 Q16 12 30 12 Q38 2 52 8 Q66 4 72 16 Q86 12 92 24 Q112 22 114 34 Q114 42 104 42 Z"/>' +
    '<path d="M22 34 Q22 24 32 24 Q40 24 38 32 Q36 36 32 34 M58 22 Q60 14 68 16 Q74 20 70 26 Q66 28 64 24 M90 34 Q92 28 98 30 Q102 34 98 36" fill="none"/></g></svg>';
  function background() {
    var el = document.getElementById('bg-motion');
    var on = H.settings.get('bgMotion') !== false;
    if (!on) { if (el) el.remove(); return; }
    if (el) return;
    el = document.createElement('div'); el.id = 'bg-motion'; el.setAttribute('aria-hidden', 'true');
    var h = '';
    [[8, 90, 95, 0], [30, 130, 130, -40], [16, 110, 110, -75]].forEach(function (c, i) {
      h += '<div class="bg-cloud" style="top:' + c[0] + 'vh;width:' + c[1] + 'px;height:' + Math.round(c[1] * .42) + 'px;animation-duration:' + c[2] + 's;animation-delay:' + c[3] + 's"></div>';
    });
    [[8, 22, 0, 'leaf'], [26, 30, -9, 'petal'], [47, 26, -17, 'leaf'], [66, 34, -4, 'petal'], [84, 28, -22, 'leaf'], [93, 38, -13, 'petal']].forEach(function (f) {
      h += '<div class="bg-fall ' + f[3] + '" style="left:' + f[0] + 'vw;animation-duration:' + f[1] + 's;animation-delay:' + f[2] + 's"><i></i></div>';
    });
    el.innerHTML = h;
    el.querySelectorAll('.bg-cloud').forEach(function (n) { n.innerHTML = CLOUD; });
    el.querySelectorAll('.bg-fall i').forEach(function (n) { n.innerHTML = n.parentNode.classList.contains('leaf') ? LEAF : PETAL; });
    document.body.insertBefore(el, document.body.firstChild);
  }

  H.art = { svg: svg, names: Object.keys(LABEL), label: function (n) { return LABEL[n]; }, forWord: function (w) { return w && WORD[w.hanzi] || null; },
    ofDay: ofDay, random: random, background: background, _raw: A };
})(window.HSK = window.HSK || {});
