// 中文与文本工具包（6 个）：
// unicode, pinyin, s2t, idcard, mock, widthconv
(() => {
'use strict';

/* ==================== 15. Unicode / 中文转义 ==================== */
function runUnicodeEncode() {
  var src = val('uni-in');
  if (!src) { msg('error', '请输入要转义的文本'); return; }
  var fmt = val('uni-fmt') || 'u';
  var skipAscii = $('uni-skip-ascii').checked;
  var out = [];

  if (fmt === 'utf8hex') {
    var bytes = new TextEncoder().encode(src);
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i];
      if (skipAscii && b >= 0x20 && b <= 0x7e) out.push(String.fromCharCode(b));
      else out.push('\\x' + b.toString(16).toUpperCase().padStart(2, '0'));
    }
    setVal('uni-out', out.join(''));
    msg('ok', 'UTF-8 Hex 转义完成');
    return;
  }

  for (var idx = 0; idx < src.length;) {
    var cp = src.codePointAt(idx);
    var step = cp > 0xffff ? 2 : 1;
    var ch = src.slice(idx, idx + step);
    idx += step;
    if (skipAscii && cp >= 0x20 && cp <= 0x7e) {
      out.push(ch);
      continue;
    }
    if (fmt === 'u') {
      if (cp > 0xffff) {
        for (var j = 0; j < ch.length; j++) {
          out.push('\\u' + ch.charCodeAt(j).toString(16).padStart(4, '0'));
        }
      } else {
        out.push('\\u' + cp.toString(16).padStart(4, '0'));
      }
    } else if (fmt === 'htmlhex') {
      out.push('&#x' + cp.toString(16).toUpperCase() + ';');
    } else {
      out.push('&#' + cp + ';');
    }
  }
  setVal('uni-out', out.join(''));
  msg('ok', 'Unicode 转义完成');
}

function runUnicodeDecode() {
  var src = val('uni-in');
  if (!src) { msg('error', '请输入要还原的转义文本'); return; }
  var res = src
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, function(_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/\\u([0-9a-fA-F]{4})/g, function(_, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#x([0-9a-fA-F]+);/gi, function(_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function(_, d) { return String.fromCodePoint(parseInt(d, 10)); });

  // Decode consecutive \xXX UTF-8 byte sequences
  res = res.replace(/(?:\\x[0-9a-fA-F]{2})+/g, function(seq) {
    var hexes = seq.match(/[0-9a-fA-F]{2}/g) || [];
    var arr = new Uint8Array(hexes.map(function(h) { return parseInt(h, 16); }));
    try { return new TextDecoder().decode(arr); } catch (e) { return seq; }
  });

  setVal('uni-out', res);
  msg('ok', 'Unicode 还原完成');
}

/* ==================== 16. 汉字转拼音 ==================== */
async function runPinyin() {
  try { await ensureLib('pinyin-pro'); } catch (e) { msg('error', '拼音库加载失败，请检查网络'); return; }
  var src = val('pyn-in');
  if (!src) { msg('error', '请输入中文文本'); return; }
  var tone = val('pyn-tone') || 'symbol';
  var pattern = val('pyn-pattern') || 'pinyin';
  var sep = val('pyn-sep');
  if (sep === 'space') sep = ' ';
  else if (sep === 'none') sep = '';
  try {
    var res = window.pinyinPro.pinyin(src, { toneType: tone, pattern: pattern, separator: sep });
    setVal('pyn-out', res);
    msg('ok', '拼音转换完成');
  } catch (e) {
    msg('error', '转换失败：' + e.message);
  }
}

/* ==================== 17. 简繁转换 ==================== */
var _openccCache = {};
async function runS2T() {
  try { await ensureLib('opencc-js'); } catch (e) { msg('error', '简繁转换库加载失败，请检查网络'); return; }
  var src = val('s2t-in');
  if (!src) { msg('error', '请输入要转换的文本'); return; }
  var dir = val('s2t-dir') || 'cn->t';
  if (!_openccCache[dir]) {
    var parts = dir.split('->');
    _openccCache[dir] = window.OpenCC.Converter({ from: parts[0], to: parts[1] });
  }
  setVal('s2t-out', _openccCache[dir](src));
  msg('ok', '简繁转换完成');
}

/* ==================== 18. 身份证解析与校验 ==================== */
var ID_PROV = {
  '11':'北京市','12':'天津市','13':'河北省','14':'山西省','15':'内蒙古自治区',
  '21':'辽宁省','22':'吉林省','23':'黑龙江省',
  '31':'上海市','32':'江苏省','33':'浙江省','34':'安徽省','35':'福建省','36':'江西省','37':'山东省',
  '41':'河南省','42':'湖北省','43':'湖南省','44':'广东省','45':'广西壮族自治区','46':'海南省',
  '50':'重庆市','51':'四川省','52':'贵州省','53':'云南省','54':'西藏自治区',
  '61':'陕西省','62':'甘肃省','63':'青海省','64':'宁夏回族自治区','65':'新疆维吾尔自治区',
  '71':'台湾省','81':'香港特别行政区','82':'澳门特别行政区'
};
var ID_CITY = {
  '1101':'市辖区','1201':'市辖区','3101':'市辖区','5001':'市辖区',
  '1301':'石家庄市','1302':'唐山市','1303':'秦皇岛市','1304':'邯郸市','1305':'邢台市','1306':'保定市','1307':'张家口市','1308':'承德市','1309':'沧州市','1310':'廊坊市','1311':'衡水市',
  '1401':'太原市','1402':'大同市','1403':'阳泉市','1404':'长治市','1405':'晋城市','1406':'朔州市','1407':'晋中市','1408':'运城市','1409':'忻州市','1410':'临汾市','1411':'吕梁市',
  '1501':'呼和浩特市','1502':'包头市','1503':'乌海市','1504':'赤峰市','1505':'通辽市','1506':'鄂尔多斯市',
  '2101':'沈阳市','2102':'大连市','2103':'鞍山市','2104':'抚顺市','2105':'本溪市','2106':'丹东市','2107':'锦州市','2108':'营口市',
  '2201':'长春市','2202':'吉林市','2301':'哈尔滨市','2302':'齐齐哈尔市','2306':'大庆市',
  '3201':'南京市','3202':'无锡市','3203':'徐州市','3204':'常州市','3205':'苏州市','3206':'南通市','3207':'连云港市','3208':'淮安市','3209':'盐城市','3210':'扬州市','3211':'镇江市','3212':'泰州市','3213':'宿迁市',
  '3301':'杭州市','3302':'宁波市','3303':'温州市','3304':'嘉兴市','3305':'湖州市','3306':'绍兴市','3307':'金华市','3308':'衢州市','3309':'舟山市','3310':'台州市','3311':'丽水市',
  '3401':'合肥市','3402':'芜湖市','3403':'蚌埠市','3404':'淮南市','3405':'马鞍山市',
  '3501':'福州市','3502':'厦门市','3503':'莆田市','3504':'三明市','3505':'泉州市','3506':'漳州市',
  '3601':'南昌市','3604':'九江市','3607':'赣州市',
  '3701':'济南市','3702':'青岛市','3703':'淄博市','3704':'枣庄市','3705':'东营市','3706':'烟台市','3707':'潍坊市','3708':'济宁市','3709':'泰安市','3710':'威海市','3713':'临沂市',
  '4101':'郑州市','4102':'开封市','4103':'洛阳市','4107':'新乡市','4113':'南阳市',
  '4201':'武汉市','4202':'黄石市','4205':'宜昌市','4206':'襄阳市','4210':'荆州市',
  '4301':'长沙市','4302':'株洲市','4303':'湘潭市','4304':'衡阳市','4306':'岳阳市','4307':'常德市',
  '4401':'广州市','4402':'韶关市','4403':'深圳市','4404':'珠海市','4405':'汕头市','4406':'佛山市','4407':'江门市','4408':'湛江市','4412':'肇庆市','4413':'惠州市','4419':'东莞市','4420':'中山市',
  '4501':'南宁市','4502':'柳州市','4503':'桂林市','4601':'海口市','4602':'三亚市',
  '5101':'成都市','5103':'自贡市','5106':'德阳市','5107':'绵阳市','5115':'宜宾市',
  '5201':'贵阳市','5203':'遵义市','5301':'昆明市','5401':'拉萨市',
  '6101':'西安市','6103':'宝鸡市','6104':'咸阳市','6201':'兰州市','6301':'西宁市','6401':'银川市','6501':'乌鲁木齐市'
};
var ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
var ID_CHECKS = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

function idChecksum(first17) {
  var sum = 0;
  for (var i = 0; i < 17; i++) sum += parseInt(first17.charAt(i), 10) * ID_WEIGHTS[i];
  return ID_CHECKS[sum % 11];
}

function getConstellation(m, d) {
  var dates = [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22];
  var names = ['摩羯座','水瓶座','双鱼座','白羊座','金牛座','双子座','巨蟹座','狮子座','处女座','天秤座','天蝎座','射手座','摩羯座'];
  return d < dates[m - 1] ? names[m - 1] : names[m];
}

function genSyntheticIdCard() {
  var areas = ['110101','310101','440103','440304','330106','320102','510104','420102','610103','370102'];
  var area = areas[Math.floor(Math.random() * areas.length)];
  var year = 1978 + Math.floor(Math.random() * 26);
  var mon = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  var day = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');
  var seq = String(100 + Math.floor(Math.random() * 899));
  var p17 = area + year + mon + day + seq;
  return p17 + idChecksum(p17);
}

function runIdCardParse() {
  var raw = val('idc-in').trim().toUpperCase();
  if (!raw) { msg('error', '请输入 18 位或 15 位身份证号'); return; }
  var upgraded = '';
  if (/^\d{15}$/.test(raw)) {
    var p17 = raw.slice(0, 6) + '19' + raw.slice(6);
    raw = p17 + idChecksum(p17);
    upgraded = '（已自动由 15 位升 18 位）';
  }
  if (!/^\d{17}[\dX]$/.test(raw)) {
    $('idc-grid').innerHTML = '';
    setVal('idc-out', '格式错误：身份证号应为 18 位数字（末位可为 X）或 15 位数字');
    msg('error', '格式错误');
    return;
  }
  var provCode = raw.slice(0, 2), cityCode = raw.slice(0, 4), areaCode = raw.slice(0, 6);
  var provName = ID_PROV[provCode] || '未知省级代码';
  var cityName = ID_CITY[cityCode] || ('地区代码 ' + areaCode);
  var y = parseInt(raw.slice(6, 10), 10), m = parseInt(raw.slice(10, 12), 10), d = parseInt(raw.slice(12, 14), 10);
  var dt = new Date(y, m - 1, d);
  var dateOk = dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d && y >= 1900 && dt <= new Date();
  var expectedCheck = idChecksum(raw.slice(0, 17));
  var checkOk = raw.charAt(17) === expectedCheck;
  var valid = dateOk && checkOk && !!ID_PROV[provCode];

  var today = new Date();
  var age = today.getFullYear() - y - ((today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) ? 1 : 0);
  var gender = (parseInt(raw.charAt(16), 10) % 2 === 1) ? '男' : '女';
  var zodiacs = ['猴','鸡','狗','猪','鼠','牛','虎','兔','龙','蛇','马','羊'];
  var sx = zodiacs[y % 12];
  var xz = dateOk ? getConstellation(m, d) : '-';
  var birthStr = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');

  $('idc-grid').innerHTML = [
    ['校验结论', valid ? '✔ 合法有效' + upgraded : ('✗ 无效（应为校验位 ' + expectedCheck + '）')],
    ['归属地区', provName + ' ' + cityName + ' (' + areaCode + ')'],
    ['出生日期', birthStr + (dateOk ? '' : '（日期非法）')],
    ['年龄 / 性别', (dateOk ? age + ' 岁' : '-') + ' · ' + gender],
    ['生肖 / 星座', sx + ' · ' + xz]
  ].map(function(kv) {
    return '<div class="stat-item"><div class="stat-k">' + kv[0] + '</div><div class="stat-v">' + kv[1] + '</div></div>';
  }).join('');

  setVal('idc-out', [
    '身份证号 : ' + raw + upgraded,
    '校验状态 : ' + (valid ? '✔ 通过 GB 11643-1999 校验' : '✗ 校验未通过（期望末位: ' + expectedCheck + '，日期' + (dateOk ? '有效' : '无效') + '）'),
    '行政区划 : ' + provName + ' / ' + cityName + '（区划码 ' + areaCode + '）',
    '出生日期 : ' + birthStr,
    '周岁年龄 : ' + (dateOk ? age + ' 岁' : '-'),
    '性    别 : ' + gender + '（顺序码第17位 ' + raw.charAt(16) + '）',
    '生肖星座 : ' + sx + '年 · ' + xz
  ].join('\n'));
  msg(valid ? 'ok' : 'error', valid ? '身份证解析校验通过' : '身份证校验未通过');
}

/* ==================== 19. Mock 数据生成 ==================== */
var MOCK_SUR = '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳';
var MOCK_GIV = '浩宇子轩梓涵雨桐欣怡思远俊杰宇航诗涵明轩文博嘉欣天佑若曦锦程晨曦依诺泽宇可馨';
var MOCK_CITIES = ['北京市朝阳区','上海市浦东新区','广州市天河区','深圳市南山区','杭州市西湖区','成都市高新区','南京市鼓楼区','武汉市武昌区','西安市雁塔区','苏州市工业园区'];
var MOCK_CORPS = ['星辰科技有限公司','云岚网络工作室','幻影数字传媒','青空软件研发中心','极光云计算集团','织梦信息科技','赤兔物流科技'];
var MOCK_TEL = ['138','139','135','136','137','150','158','186','188','199'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randDigits(n) { var s = ''; for (var i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }

var MOCK_TYPES = {
  seq: { label: '自增序号', params: [{ key: 'start', label: '起始', kind: 'num', def: 1 }],
    gen: function(p, i) { var s = parseInt(p.start, 10); if (isNaN(s)) s = 1; return s + i - 1; } },
  name: { label: '中文姓名', params: [],
    gen: function() { return MOCK_SUR.charAt(Math.floor(Math.random() * MOCK_SUR.length)) + MOCK_GIV.substr(Math.floor(Math.random() * (MOCK_GIV.length - 1)), 2); } },
  phone: { label: '手机号', params: [], gen: function() { return pick(MOCK_TEL) + randDigits(8); } },
  email: { label: '邮箱', params: [],
    gen: function(p, i) { return 'user' + (1000 + i) + '_' + randDigits(3) + '@' + pick(['example.com', 'sakuga.dev', 'qq.com', '163.com']); } },
  idcard: { label: '身份证测试号', params: [], gen: function() { return genSyntheticIdCard(); } },
  city: { label: '城市', params: [], gen: function() { return pick(MOCK_CITIES); } },
  company: { label: '公司', params: [], gen: function() { return pick(MOCK_CORPS); } },
  datetime: { label: '日期时间', params: [{ key: 'days', label: '近N天', kind: 'num', def: 180 }],
    gen: function(p) { var d = parseInt(p.days, 10); if (isNaN(d) || d < 1) d = 180; if (d > 36500) d = 36500; return fmtDate(new Date(Date.now() - Math.floor(Math.random() * 86400000 * d))); } },
  int: { label: '整数范围', params: [{ key: 'min', label: '最小', kind: 'num', def: 0 }, { key: 'max', label: '最大', kind: 'num', def: 1000 }],
    gen: function(p) { var a = parseInt(p.min, 10), b = parseInt(p.max, 10); if (isNaN(a)) a = 0; if (isNaN(b)) b = 1000; if (a > b) { var t = a; a = b; b = t; } return a + Math.floor(Math.random() * (b - a + 1)); } },
  string: { label: '随机字符串', params: [{ key: 'len', label: '长度', kind: 'num', def: 8 }],
    gen: function(p) { var n = parseInt(p.len, 10); if (isNaN(n)) n = 8; n = Math.max(1, Math.min(64, n)); var s = '', cs = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < n; i++) s += cs.charAt(Math.floor(Math.random() * 36)); return s; } },
  enum: { label: '枚举', params: [{ key: 'values', label: '值(逗号隔)', kind: 'text', def: 'A,B,C' }],
    gen: function(p) { var vs = String(p.values == null ? '' : p.values).split(/[,，]/).map(function(s) { return s.trim(); }).filter(Boolean); return vs.length ? pick(vs) : ''; } },
  bool: { label: '布尔', params: [], gen: function() { return Math.random() < 0.5; } },
  uuid: { label: 'UUID', params: [],
    gen: function() { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16); }); } },
  fixed: { label: '固定值', params: [{ key: 'value', label: '值', kind: 'text', def: '' }],
    gen: function(p) { return String(p.value == null ? '' : p.value); } }
};

function mockDefaultParams(t) {
  var p = {};
  MOCK_TYPES[t].params.forEach(function(d) { p[d.key] = d.def; });
  return p;
}
function mockDefaults() {
  return [
    { key: 'id', type: 'seq', params: { start: 1 } },
    { key: 'name', type: 'name', params: {} },
    { key: 'phone', type: 'phone', params: {} },
    { key: 'email', type: 'email', params: {} },
    { key: 'city', type: 'city', params: {} },
    { key: 'created_at', type: 'datetime', params: { days: 180 } }
  ];
}
var mockFields = mockDefaults();
function mockGenRow(f, i) { return MOCK_TYPES[f.type].gen(f.params || {}, i); }

function mockParseJSON(text) {
  var data = JSON.parse(text);
  if (Array.isArray(data)) {
    if (!data.length || typeof data[0] !== 'object' || data[0] === null || Array.isArray(data[0])) throw new Error('请提供对象或对象数组');
    data = data[0];
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('请提供对象或对象数组');
  var fields = [], skipped = 0;
  Object.keys(data).forEach(function(k) {
    var v = data[k];
    if (v !== null && typeof v === 'object') { skipped++; return; }
    var type = 'string', params = { len: 8 };
    if (typeof v === 'number') { type = 'int'; params = { min: 0, max: 1000 }; }
    else if (typeof v === 'boolean') { type = 'bool'; params = {}; }
    else if (typeof v === 'string') {
      if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(v)) { type = 'email'; params = {}; }
      else if (/^1[3-9]\d{9}$/.test(v)) { type = 'phone'; params = {}; }
      else if (/^\d{17}[\dXx]$/.test(v)) { type = 'idcard'; params = {}; }
      else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) { type = 'uuid'; params = {}; }
      else if (/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/.test(v)) { type = 'datetime'; params = { days: 180 }; }
    }
    fields.push({ key: k, type: type, params: params });
  });
  if (!fields.length) throw new Error('没有可用字段');
  return { fields: fields, skipped: skipped };
}

function mockSplitTop(s) {
  var parts = [], depth = 0, quote = null, cur = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function mockParseDDL(text) {
  var m = /create\s+table\s+(?:if\s+not\s+exists\s+)?[`"\[]?([A-Za-z0-9_]+)/i.exec(text);
  if (!m) throw new Error('未识别到 CREATE TABLE');
  var open = text.indexOf('(', m.index);
  if (open < 0) throw new Error('未识别到列定义');
  var depth = 0, quote = null, close = -1;
  for (var ci = open; ci < text.length; ci++) {
    var ch = text.charAt(ci);
    if (quote) { if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') { depth--; if (depth === 0) { close = ci; break; } }
  }
  if (close < 0) throw new Error('未识别到列定义');
  var fields = [], skipped = 0;
  mockSplitTop(text.slice(open + 1, close)).forEach(function(seg) {
    seg = seg.trim();
    if (/^(primary\s+key|unique|key|index|constraint|foreign|check)\b/i.test(seg)) { skipped++; return; }
    var cm = /^[`"\[]?([A-Za-z0-9_]+)[`"\]]?\s+([A-Za-z]+(?:\([^)]*\))?)/.exec(seg);
    if (!cm) { skipped++; return; }
    var name = cm[1], raw = cm[2].toLowerCase();
    var type = 'string', params = { len: 8 };
    if (/^(tinyint\(1\)|bool|boolean)/.test(raw)) { type = 'bool'; params = {}; }
    else if (/^(int|integer|bigint|smallint|mediumint|tinyint)/.test(raw)) {
      if (/^id$|_id$/.test(name) || /auto_increment/i.test(seg)) { type = 'seq'; params = { start: 1 }; }
      else { type = 'int'; params = { min: 0, max: 1000 }; }
    }
    else if (/^(date|datetime|timestamp|time)/.test(raw)) { type = 'datetime'; params = { days: 180 }; }
    else if (/^enum\(/.test(raw)) {
      type = 'enum';
      var vals = [], re = /'([^']*)'|"([^"]*)"/g, vm;
      var orig = cm[0].slice(cm[0].length - cm[2].length);
      var inner = orig.slice(orig.indexOf('(') + 1);
      while ((vm = re.exec(inner))) vals.push(vm[1] != null ? vm[1] : vm[2]);
      params = { values: vals.join(',') };
    }
    else if (/^(varchar|char|text|tinytext|mediumtext|longtext|nvarchar)/.test(raw)) {
      if (name === 'email') { type = 'email'; params = {}; }
      else if (name === 'phone' || name === 'mobile' || name === 'tel') { type = 'phone'; params = {}; }
      else if (name === 'idcard') { type = 'idcard'; params = {}; }
      else if (name === 'uuid') { type = 'uuid'; params = {}; }
      else if (/^(created_at|create_time|updated_at|update_time)$/.test(name)) { type = 'datetime'; params = { days: 180 }; }
    }
    else if (/^(decimal|numeric|float|double|real)/.test(raw)) { type = 'int'; params = { min: 0, max: 1000 }; }
    else if (/^(json|blob|binary|varbinary|bit)/.test(raw)) { skipped++; return; }
    fields.push({ key: name, type: type, params: params });
  });
  if (!fields.length) throw new Error('没有解析到可用列');
  return { fields: fields, skipped: skipped, table: m[1] };
}

function mockValidate(fields) {
  if (!fields.length) return '请至少勾选一个字段';
  var seen = Object.create(null);
  for (var i = 0; i < fields.length; i++) {
    var k = String(fields[i].key || '').trim();
    if (!k) return '字段名不能为空（第 ' + (i + 1) + ' 行）';
    if (seen[k]) return '字段名重复：' + k;
    seen[k] = 1;
  }
  return null;
}

function mockSerialize(fields, rows, fmt, tbl) {
  var keys = fields.map(function(f) { return String(f.key).trim(); });
  if (fmt === 'json') return JSON.stringify(rows, null, 2);
  if (fmt === 'csv') {
    var q = function(s) { var v = String(s); return /[,"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [keys.map(q).join(',')];
    rows.forEach(function(r) {
      lines.push(keys.map(function(k) { return q(r[k]); }).join(','));
    });
    return lines.join('\n');
  }
  return rows.map(function(r) {
    var vals = keys.map(function(k) {
      var v = r[k];
      if (typeof v === 'number') return String(v);
      if (typeof v === 'boolean') return v ? '1' : '0';
      return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
    });
    var cols = keys.map(function(k) { return '`' + k.replace(/`/g, '``') + '`'; });
    return 'INSERT INTO `' + tbl + '` (' + cols.join(', ') + ') VALUES (' + vals.join(', ') + ');';
  }).join('\n');
}

function mkAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mockRenderRows() {
  var box = $('mk-rows');
  if (!box) return;
  box.innerHTML = mockFields.map(function(f, idx) {
    var t = MOCK_TYPES[f.type];
    var params = t.params.map(function(p) {
      var v = f.params && f.params[p.key] != null ? f.params[p.key] : p.def;
      return '<label class="mk-p"><span>' + p.label + '</span>' +
        '<sakuga-input data-mk-param="' + idx + ':' + p.key + '" value="' + mkAttr(v) + '"' + (p.kind === 'num' ? ' inputmode="numeric"' : '') + '></sakuga-input></label>';
    }).join('');
    return '<div class="mk-row">' +
      '<span class="mk-ord">' +
        '<button type="button" class="mini-btn" data-mk-move="' + idx + ':-1" title="上移"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="mini-btn" data-mk-move="' + idx + ':1" title="下移"' + (idx === mockFields.length - 1 ? ' disabled' : '') + '>↓</button>' +
      '</span>' +
      '<sakuga-input class="mk-key" data-mk-key="' + idx + '" value="' + mkAttr(f.key) + '"></sakuga-input>' +
      '<sakuga-select size="toolbar" data-mk-type="' + idx + '">' +
        Object.keys(MOCK_TYPES).map(function(k) { return '<option value="' + k + '"' + (k === f.type ? ' selected' : '') + '>' + MOCK_TYPES[k].label + '</option>'; }).join('') +
      '</sakuga-select>' +
      '<span class="mk-params">' + params + '</span>' +
      '<button type="button" class="mini-btn danger" data-mk-del="' + idx + '" title="删除字段">✕</button>' +
      '</div>';
  }).join('');
}

function mockBindUI() {
  var box = $('mk-rows');
  box.addEventListener('click', function(e) {
    var mv = e.target.closest('[data-mk-move]');
    if (mv) {
      var a = mv.getAttribute('data-mk-move').split(':');
      var i = +a[0], j = i + (+a[1]);
      if (j < 0 || j >= mockFields.length) return;
      var t = mockFields[i]; mockFields[i] = mockFields[j]; mockFields[j] = t;
      mockRenderRows(); return;
    }
    var del = e.target.closest('[data-mk-del]');
    if (del) { mockFields.splice(+del.getAttribute('data-mk-del'), 1); mockRenderRows(); }
  });
  box.addEventListener('change', function(e) {
    var el = e.target;
    if (!el.hasAttribute) return;
    if (el.hasAttribute('data-mk-key')) {
      mockFields[+el.getAttribute('data-mk-key')].key = el.value;
    } else if (el.hasAttribute('data-mk-param')) {
      var pp = el.getAttribute('data-mk-param').split(':');
      var f = mockFields[+pp[0]];
      f.params = f.params || {};
      f.params[pp[1]] = el.value;
    } else if (el.hasAttribute('data-mk-type')) {
      var idx = +el.getAttribute('data-mk-type');
      mockFields[idx].type = el.value;
      mockFields[idx].params = mockDefaultParams(el.value);
      mockRenderRows();
    }
  });
  $('mk-add').addEventListener('click', function() {
    var n = 1; while (mockFields.some(function(f) { return String(f.key).trim() === 'field_' + n; })) n++;
    mockFields.push({ key: 'field_' + n, type: 'string', params: mockDefaultParams('string') });
    mockRenderRows();
  });
  $('mk-preset').addEventListener('change', function() {
    var t = this.value; if (!t) return;
    var n = 1, key = t;
    while (mockFields.some(function(f) { return String(f.key).trim() === key; })) { n++; key = t + '_' + n; }
    mockFields.push({ key: key, type: t, params: mockDefaultParams(t) });
    this.value = '';
    mockRenderRows();
  });
  $('mk-reset').addEventListener('click', function() {
    mockFields = mockDefaults(); mockRenderRows(); msg('ok', '已恢复默认字段');
  });
  $('mk-import-toggle').addEventListener('click', function() {
    var blk = $('mk-import'); blk.hidden = !blk.hidden;
  });
  $('mk-import-cancel').addEventListener('click', function() { $('mk-import').hidden = true; });
  $('mk-import-ok').addEventListener('click', function() {
    var text = val('mk-import-text').trim();
    if (!text) { msg('error', '请先粘贴 JSON 样例或建表语句'); return; }
    try {
      var res = /^[{\[]/.test(text) ? mockParseJSON(text) : mockParseDDL(text);
      mockFields = res.fields;
      if (res.table) setVal('mock-table', res.table);
      mockRenderRows();
      $('mk-import').hidden = true;
      msg('ok', '导入 ' + res.fields.length + ' 个字段' + (res.skipped ? '，跳过 ' + res.skipped + ' 个' : ''));
    } catch (err) { msg('error', '导入失败：' + err.message); }
  });
}

function runMockGen() {
  var cnt = parseInt(val('mock-count') || '10', 10);
  if (isNaN(cnt) || cnt < 1) cnt = 1;
  if (cnt > 200) cnt = 200;
  var fmt = val('mock-fmt') || 'json';
  var tbl = (val('mock-table').trim() || 'sys_user').replace(/[^a-zA-Z0-9_]/g, '_');
  var err = mockValidate(mockFields);
  if (err) { msg('error', err); return; }
  var rows = [];
  for (var i = 1; i <= cnt; i++) {
    var r = Object.create(null);
    mockFields.forEach(function(f) { r[String(f.key).trim()] = mockGenRow(f, i); });
    rows.push(r);
  }
  setVal('mock-out', mockSerialize(mockFields, rows, fmt, tbl));
  msg('ok', '已生成 ' + cnt + ' 条 Mock 数据（' + fmt.toUpperCase() + '）');
}

/* ==================== 20. 全角 ↔ 半角 ==================== */
function runWidthConv(mode) {
  var src = val('wc-in');
  if (!src) { msg('error', '请输入要转换的文本'); return; }
  var out = '';
  if (mode === 'toHalf') {
    for (var i = 0; i < src.length; i++) {
      var c = src.charCodeAt(i);
      if (c === 0x3000) out += ' ';
      else if (c >= 0xff01 && c <= 0xff5e) out += String.fromCharCode(c - 0xfee0);
      else out += src.charAt(i);
    }
    msg('ok', '全角 → 半角 完成');
  } else if (mode === 'toFull') {
    for (var j = 0; j < src.length; j++) {
      var d = src.charCodeAt(j);
      if (d === 0x20) out += '\u3000';
      else if (d >= 0x21 && d <= 0x7e) out += String.fromCharCode(d + 0xfee0);
      else out += src.charAt(j);
    }
    msg('ok', '半角 → 全角 完成');
  } else {
    var map = { '，':',', '。':'.', '！':'!', '？':'?', '；':';', '：':':', '（':'(', '）':')', '【':'[', '】':']', '“':'"', '”':'"', '‘':"'", '’':"'", '、':',', '《':'<', '》':'>' };
    out = src.replace(/[，。！？；：（）【】“”‘’、《》]/g, function(ch) { return map[ch] || ch; });
    msg('ok', '中文标点 → 英文标点 完成');
  }
  setVal('wc-out', out);
}

/* ==================== 注册工具包 ==================== */
window._tbText = {
  runUnicodeEncode, runUnicodeDecode, runPinyin, runS2T,
  runIdCardParse, genSyntheticIdCard, runMockGen, runWidthConv,
  MOCK_TYPES, mockDefaults, mockGenRow,
  mockParseJSON, mockParseDDL,
  mockValidate, mockSerialize
};

window.registerToolPack([
  {
    cat: '编码与转换', id: 'unicode', name: 'Unicode / 中文转义', icon: 'U',
    desc: '\\uXXXX / HTML实体 / UTF-8 Hex 互转',
    html:
      '<div class="title-row"><div class="badge">U</div><h2>Unicode / 中文转义</h2></div>' +
      '<p class="tool-desc">支持 \\uXXXX、\\u{...}、&#xXXXX;、&#DDDD;、\\xXX 与中文双向互转，常用于排查乱码与国际化配置。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="uni-fmt" size="toolbar">' +
          '<option value="u" selected>\\uXXXX (JS/Java)</option>' +
          '<option value="htmlhex">&#xXXXX; (HTML Hex)</option>' +
          '<option value="htmldec">&#DDDD; (HTML Dec)</option>' +
          '<option value="utf8hex">\\xXX (UTF-8 Hex)</option>' +
        '</sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runUnicodeEncode()">中文 → 转义</sakuga-button>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runUnicodeDecode()">转义 → 中文</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'uni-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'uni-in\',\'uni-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入 INPUT</span><span class="hint">文本或转义串</span></div>' +
          '<div style="margin-bottom:8px"><sakuga-checkbox id="uni-skip-ascii" checked>保留 ASCII 可见字符（英文/数字不转义）</sakuga-checkbox></div>' +
          '<textarea class="io" id="uni-in" spellcheck="false" placeholder="Sakuga 工具集 或 \\u5de5\\u5177\\u96c6"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">输出 OUTPUT</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="uni-out" readonly spellcheck="false" placeholder="转换结果…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '文本工具', id: 'pinyin', name: '汉字转拼音', icon: '拼',
    desc: '全拼 / 首字母 / 声调配置（支持多音字）', libs: ['pinyin-pro'],
    html:
      '<div class="title-row"><div class="badge">拼</div><h2>汉字转拼音</h2></div>' +
      '<p class="tool-desc">基于 pinyin-pro，支持词组多音字识别、声调样式选择及提取拼音首字母。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="pyn-tone" size="toolbar"><option value="symbol" selected>带声调 (zhōng)</option><option value="none">无声调 (zhong)</option><option value="num">数字声调 (zhong1)</option></sakuga-select>' +
        '<sakuga-select id="pyn-pattern" size="toolbar"><option value="pinyin" selected>全拼</option><option value="first">首字母</option></sakuga-select>' +
        '<sakuga-select id="pyn-sep" size="toolbar"><option value="space" selected>空格分隔</option><option value="none">无分隔</option><option value="-">短横线 -</option></sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runPinyin()">转换</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'pyn-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'pyn-in\',\'pyn-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">中文输入</span><span class="hint">原文</span></div>' +
          '<textarea class="io" id="pyn-in" spellcheck="false" placeholder="输入汉字，如：中华人民共和国 / 重庆银行"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">拼音输出</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="pyn-out" readonly spellcheck="false" placeholder="拼音结果…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '文本工具', id: 's2t', name: '简繁转换', icon: '繁',
    desc: '简体中文 ↔ 标准繁体 / 台湾 / 香港词汇', libs: ['opencc-js'],
    html:
      '<div class="title-row"><div class="badge">繁</div><h2>中文简繁转换</h2></div>' +
      '<p class="tool-desc">基于 OpenCC，支持标准繁体、台湾正体与香港繁体互转。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="s2t-dir" size="toolbar">' +
          '<option value="cn->t" selected>简体 → 繁体（OpenCC标准）</option>' +
          '<option value="cn->tw">简体 → 台湾繁体</option>' +
          '<option value="cn->hk">简体 → 香港繁体</option>' +
          '<option value="t->cn">繁体 → 简体</option>' +
          '<option value="tw->cn">台湾繁体 → 简体</option>' +
          '<option value="hk->cn">香港繁体 → 简体</option>' +
        '</sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runS2T()">转换</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'s2t-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'s2t-in\',\'s2t-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入文本</span><span class="hint">可编辑</span></div>' +
          '<textarea class="io" id="s2t-in" spellcheck="false" placeholder="输入需要简繁转换的中文…"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">转换结果</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="s2t-out" readonly spellcheck="false" placeholder="转换结果…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '文本工具', id: 'idcard', name: '身份证解析与校验', icon: '证',
    desc: '校验码、归属地、生日、性别与测试号生成',
    html:
      '<div class="title-row"><div class="badge">证</div><h2>身份证解析与校验</h2></div>' +
      '<p class="tool-desc">严格按 GB 11643-1999 计算第 18 位校验码并解析省市、生日、性别、生肖星座（本地解析，不联网）。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runIdCardParse()">解析校验</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="setVal(\'idc-in\',_tbText.genSyntheticIdCard());_tbText.runIdCardParse()">生成测试号（仅开发用）</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'idc-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="setVal(\'idc-in\',\'\');setVal(\'idc-out\',\'\');$(\'idc-grid\').innerHTML=\'\';msg(\'ok\',\'已清空\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入与概览</span><span class="hint">15/18位</span></div>' +
          '<div class="field"><label>身份证号</label><sakuga-input id="idc-in" placeholder="输入 18 位或 15 位身份证号（或点击 生成测试号）"></sakuga-input></div>' +
          '<div class="stat-grid" id="idc-grid" style="margin-top:8px;overflow-y:auto"></div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">解析报告</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="idc-out" readonly spellcheck="false" placeholder="解析详情…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '生成器', id: 'mock', name: 'Mock 数据生成', icon: '假',
    desc: '批量生成仿真中文测试数据，字段可自定义，支持 JSON/建表语句导入，导出 JSON/CSV/SQL',
    html:
      '<div class="title-row"><div class="badge">假</div><h2>Mock 测试数据生成</h2></div>' +
      '<p class="tool-desc">纯本地批量生成仿真中文测试数据，字段可自定义，支持从 JSON 样例 / 建表语句导入，导出 JSON、CSV 或 SQL INSERT。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runMockGen()">生成数据</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'mock-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="setVal(\'mock-out\',\'\');msg(\'ok\',\'已清空\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">字段配置</span><span class="hint">本地生成</span></div>' +
          '<div class="curl-form">' +
            '<div class="field"><label>导出格式</label>' +
              '<sakuga-tabs id="mock-fmt" label="格式"><option value="json" selected>JSON</option><option value="csv">CSV</option><option value="sql">SQL INSERT</option></sakuga-tabs>' +
            '</div>' +
            '<div class="kv-row">' +
              '<div class="field"><label>生成条数 (1-200)</label><sakuga-input id="mock-count" value="10" inputmode="numeric"></sakuga-input></div>' +
              '<div class="field"><label>SQL 表名</label><sakuga-input id="mock-table" value="sys_user"></sakuga-input></div>' +
            '</div>' +
            '<div class="mk-bar">' +
              '<button type="button" class="mini-btn pri" id="mk-add">＋ 添加字段</button>' +
              '<sakuga-select size="toolbar" id="mk-preset"><option value="" selected>快捷添加字段…</option>' +
                Object.keys(MOCK_TYPES).map(function(k) { return '<option value="' + k + '">' + MOCK_TYPES[k].label + '</option>'; }).join('') +
              '</sakuga-select>' +
              '<button type="button" class="mini-btn" id="mk-reset">恢复默认</button>' +
              '<button type="button" class="mini-btn" id="mk-import-toggle">导入 JSON/DDL</button>' +
            '</div>' +
            '<div class="mk-import" id="mk-import" hidden>' +
              '<textarea class="io" id="mk-import-text" spellcheck="false" placeholder="粘贴 JSON 样例（对象/对象数组）或 CREATE TABLE 语句…"></textarea>' +
              '<div class="mk-bar"><button type="button" class="mini-btn pri" id="mk-import-ok">解析并替换</button><button type="button" class="mini-btn" id="mk-import-cancel">取消</button></div>' +
            '</div>' +
            '<div id="mk-rows"></div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">生成结果</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="mock-out" readonly spellcheck="false" placeholder="点击 生成数据…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() { mockBindUI(); mockRenderRows(); runMockGen(); }
  },
  {
    cat: '文本工具', id: 'widthconv', name: '全角 ↔ 半角', icon: '角',
    desc: '全角字符、半角字符与中英文标点互转',
    html:
      '<div class="title-row"><div class="badge">角</div><h2>全角 ↔ 半角转换</h2></div>' +
      '<p class="tool-desc">清理从文档/PDF 复制产生的全角英数字与空格，或将中文标点一键转为英文标点。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbText.runWidthConv(\'toHalf\')">全角 → 半角</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbText.runWidthConv(\'toFull\')">半角 → 全角</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbText.runWidthConv(\'zhPunc\')">中文标点 → 英文标点</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'wc-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'wc-in\',\'wc-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入文本</span><span class="hint">原文</span></div>' +
          '<textarea class="io" id="wc-in" spellcheck="false" placeholder="ＡＢＣ　１２３，你好！"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">输出文本</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="wc-out" readonly spellcheck="false" placeholder="转换结果…"></textarea>' +
        '</div>' +
      '</div>'
  }
]);
})();
