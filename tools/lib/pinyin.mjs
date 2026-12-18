// Tiện ích pinyin dùng cho script dữ liệu: tách âm tiết, đổi dấu thanh sang số, kiểm vị trí dấu.
const S = `a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er
fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ha hai han hang hao he hei hen heng hm hng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe
m ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
n na nai nan nang nao ne nei nen neng ng ni nian niang niao nie nin ning niu nong nou nu nuan nun nuo nü nüe o ou
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo
ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo`;
export const SYLLABLES = new Set(S.split(/\s+/));

const TONES = { 'ā':['a',1],'á':['a',2],'ǎ':['a',3],'à':['a',4],'ē':['e',1],'é':['e',2],'ě':['e',3],'è':['e',4],
  'ī':['i',1],'í':['i',2],'ǐ':['i',3],'ì':['i',4],'ō':['o',1],'ó':['o',2],'ǒ':['o',3],'ò':['o',4],
  'ū':['u',1],'ú':['u',2],'ǔ':['u',3],'ù':['u',4],'ǖ':['ü',1],'ǘ':['ü',2],'ǚ':['ü',3],'ǜ':['ü',4],
  'ń':['n',2],'ň':['n',3],'ǹ':['n',4],'ḿ':['m',2] };

// Bỏ dấu thanh 1 âm tiết, trả về {base, tone, markIdx}
function stripSyl(s) {
  let tone = 5, markIdx = -1, base = '';
  for (const ch of s) {
    if (TONES[ch]) { base += TONES[ch][0]; tone = TONES[ch][1]; markIdx = base.length - 1; }
    else base += ch;
  }
  return { base, tone, markIdx };
}

// Vị trí đúng của dấu thanh: a/e trước, "ou" đặt ở o, còn lại nguyên âm cuối
export function expectedMarkIdx(base) {
  const a = base.indexOf('a'); if (a >= 0) return a;
  const e = base.indexOf('e'); if (e >= 0) return e;
  const ou = base.indexOf('ou'); if (ou >= 0) return ou;
  let idx = -1; [...base].forEach((c, i) => { if ('iouü'.includes(c)) idx = i; });
  if (idx < 0) { const m = base.search(/[mn]/); return m; } // hm, ng, m, n
  return idx;
}

// Tách chuỗi pinyin (có dấu) thành âm tiết; n = số âm tiết mong muốn (số chữ Hán, trừ 儿 hóa)
export function splitPinyin(py, n) {
  const norm = py.normalize('NFC').toLowerCase().replace(/[’']/g, ' ').replace(/[·\-]/g, ' ').trim();
  const words = norm.split(/\s+/).filter(Boolean);
  const run = (ban) => {
    const out = [];
    for (const w of words) {
      const res = splitWord(w, ban);
      if (!res) return null;
      out.push(...res);
    }
    return out;
  };
  let out = run(null);
  // Thán từ một âm (o, ng, m, n, ê...) dễ làm tách sai, ví dụ bàngōngshì: thử lại khi không cho phép chúng
  if (n != null && (!out || out.length !== n)) out = run(INTERJ);
  if (!out || (n != null && out.length !== n)) return null;
  return out;
}

const INTERJ = new Set(['o', 'ng', 'm', 'n', 'hm', 'hng', 'ê', 'e']);

function splitWord(w, ban) {
  // DP, ưu tiên âm tiết dài; cho phép âm tiết + r (儿 hóa) chỉ ở cuối từ, để 病人 không bị tách thành bìngr én
  const memo = new Map();
  const rec = (i) => {
    if (i === w.length) return [];
    if (memo.has(i)) return memo.get(i);
    let ans = null;
    for (let j = Math.min(w.length, i + 7); j > i && !ans; j--) {
      const piece = w.slice(i, j);
      const { base } = stripSyl(piece);
      const ok = (!ban || !ban.has(base)) && SYLLABLES.has(base) || (j === w.length && base.endsWith('r') && base !== 'r' && SYLLABLES.has(base.slice(0, -1)));
      // không cho phép 2 dấu thanh trong 1 âm tiết
      const marks = [...piece].filter(c => TONES[c]).length;
      if (ok && marks <= 1) { const rest = rec(j); if (rest) ans = [piece, ...rest]; }
    }
    memo.set(i, ans); return ans;
  };
  return rec(0);
}

export function sylToNum(syl) {
  const { base, tone } = stripSyl(syl);
  return base.replace('ü', 'v') + tone;
}

// Kiểm một âm tiết: có trong bảng âm tiết, dấu đặt đúng chỗ
export function checkSyl(syl) {
  const { base, tone, markIdx } = stripSyl(syl.toLowerCase());
  const core = base.endsWith('r') && !SYLLABLES.has(base) ? base.slice(0, -1) : base;
  if (!SYLLABLES.has(core)) return `âm tiết lạ "${syl}"`;
  if (tone !== 5 && markIdx !== expectedMarkIdx(core)) return `dấu thanh sai chỗ "${syl}"`;
  return null;
}

export function countSyllablesForHanzi(hz) {
  // 儿 cuối từ sau chữ khác thường là 儿 hóa (không thêm âm tiết)
  const chars = [...hz];
  let n = chars.length;
  if (n > 1 && chars[n - 1] === '儿') n -= 1;
  return n;
}

// Tách pinyin theo chữ Hán: thử đủ số chữ, rồi thử 儿 hóa
export function splitForHanzi(py, hz) {
  const chars = [...hz];
  return splitPinyin(py, chars.length) || (chars.at(-1) === '儿' ? splitPinyin(py, chars.length - 1) : null);
}
