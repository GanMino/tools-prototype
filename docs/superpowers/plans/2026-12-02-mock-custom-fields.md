# Mock 自定义字段配置 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 Mock 数据生成工具的 8 个硬编码字段改为可增删/改名/排序/配参数的字段列表，并支持 JSON 样例与 CREATE TABLE 导入。

**Architecture:** 全部改动落在 `tools/text.js` 第 19 节：会话内 `mockFields` 数组 + `MOCK_TYPES` 生成器注册表 + 两个纯函数解析器 + 校验/序列化函数；UI 为左 pane 内的字段行列表（sakuga 控件），事件委托绑定。无持久化、无新模块文件。

**Tech Stack:** vanilla JS（ES5 风格，与现文件一致）、sakuga Web Components、ego-browser 做浏览器断言测试（仓库无测试框架）。

**Spec:** `docs/superpowers/specs/2026-12-02-mock-custom-fields-design.md`

---

## 文件结构

- Modify `tools/text.js`
  - 第 220-279 行（第 19 节）：保留 MOCK_SUR/MOCK_GIV/MOCK_CITIES/MOCK_CORPS/MOCK_TEL/pick/randDigits；新增注册表、状态、解析器、校验、序列化、UI 渲染与绑定；重写 runMockGen。
  - 第 311-314 行：`window._tbText` 导出表逐任务追加。
  - 第 430-473 行：mock 工具定义（html 模板 + onMount）。
- Modify `index.html`：第 726 行 `.mini-btn.pri:hover` 之后追加 Mock 字段行 CSS。
- Modify `sw.js`：第 1 行 CACHE 升 v2.3。
- 测试：无独立测试文件；每个任务的测试为 ego-browser 断言脚本（下文给出完整代码）。

## 测试约定（每个测试步骤共用此前置）

仓库无测试 runner。测试 = ego-browser 脚本内 `page.evaluate` 断言，断言失败抛错 → 脚本非零退出 = FAIL。
SW 为 cache-first，每次测试前必须 unregister + 清 caches 再 reload，否则拿到旧代码。
前置代码（各测试步骤已内联，勿省略）：起服务（若未起）→ goto → 清 SW → reload。

---

### Task 1: 生成器注册表 + 默认配置 + 单行生成

**Files:**
- Modify: `tools/text.js:220-228`（保留常量与 pick/randDigits，在其后插入新代码）
- Modify: `tools/text.js:311-314`（导出表）

- [ ] **Step 1: 写失败测试**

```bash
cd "/Users/mingan/Desktop/work/学习/tools-prototype"
(lsof -nP -iTCP:4180 -sTCP:LISTEN >/dev/null 2>&1 || nohup python3 server.py >/tmp/mock-server.log 2>&1 &)
sleep 1
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
const entry = spaces.find(s => s.name === "mock-impl");
const task = entry ? await taskSpace(entry.id) : await taskSpace("mock-impl");
const page = (await task.pages())[0] ?? await task.newPage();
await page.goto("http://127.0.0.1:4180/");
await page.waitForLoadState();
await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r => r.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.map(k => caches.delete(k)));
});
await page.reload();
await page.waitForLoadState();
const res = await page.evaluate(() => {
  const T = window._tbText;
  const assert = (c, m) => { if (!c) throw new Error(m); };
  assert(T.MOCK_TYPES && Object.keys(T.MOCK_TYPES).length === 14, '14 types');
  assert(T.MOCK_TYPES.seq.gen({ start: 5 }, 3) === 7, 'seq start+i-1');
  assert(T.MOCK_TYPES.int.gen({ min: 3, max: 3 }, 1) === 3, 'int equal bounds');
  const sw = T.MOCK_TYPES.int.gen({ min: 9, max: 2 }, 1);
  assert(sw >= 2 && sw <= 9, 'int swap bounds');
  const en = T.MOCK_TYPES.enum.gen({ values: 'a， b ,,' }, 1);
  assert(en === 'a' || en === 'b', 'enum split cn comma + trim');
  assert(T.MOCK_TYPES.enum.gen({ values: '' }, 1) === '', 'enum empty');
  assert(typeof T.MOCK_TYPES.bool.gen({}, 1) === 'boolean', 'bool native');
  const uu = T.MOCK_TYPES.uuid.gen({}, 1);
  assert(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uu), 'uuid v4');
  assert(T.MOCK_TYPES.fixed.gen({ value: 'x' }, 1) === 'x', 'fixed');
  assert(/^[a-z0-9]{5}$/.test(T.MOCK_TYPES.string.gen({ len: 5 }, 1)), 'string len');
  assert(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(T.MOCK_TYPES.datetime.gen({ days: 1 }, 1)), 'datetime fmt');
  assert(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(T.MOCK_TYPES.datetime.gen({ days: 999999999 }, 1)), 'datetime clamp');
  assert(/^1[3-9]\d{9}$/.test(T.MOCK_TYPES.phone.gen({}, 1)), 'phone');
  assert(/@/.test(T.MOCK_TYPES.email.gen({}, 2)), 'email');
  assert(T.MOCK_TYPES.name.gen({}, 1).length >= 2, 'name');
  assert(/^\d{17}[\dXx]$/.test(T.MOCK_TYPES.idcard.gen({}, 1)), 'idcard');
  assert(T.MOCK_TYPES.city.gen({}, 1).length > 0, 'city');
  assert(T.MOCK_TYPES.company.gen({}, 1).length > 0, 'company');
  const defs = T.mockDefaults();
  assert(defs.length === 6 && defs[0].key === 'id' && defs[5].key === 'created_at', 'defaults 6 ordered');
  assert(T.mockGenRow({ type: 'seq', params: { start: 1 } }, 4) === 4, 'genRow');
  return 'task1 ok';
});
console.log(res);
EOF
```

Expected: FAIL（`_tbText.MOCK_TYPES` undefined → TypeError）。

- [ ] **Step 2: 实现注册表与默认配置**

在 `tools/text.js` 的 `function randDigits...` 行（228 行）之后插入：

```js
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
```

导出表（311-314 行）改为：

```js
window._tbText = {
  runUnicodeEncode, runUnicodeDecode, runPinyin, runS2T,
  runIdCardParse, genSyntheticIdCard, runMockGen, runWidthConv,
  MOCK_TYPES, mockDefaults, mockGenRow
};
```

- [ ] **Step 3: 跑测试确认通过**

重跑 Step 1 的整段 bash。Expected: 输出 `task1 ok`，退出码 0。

- [ ] **Step 4: Commit**

```bash
git add tools/text.js
git commit -m "feat(mock): 生成器注册表与默认字段配置"
```

---

### Task 2: JSON / DDL 导入解析器

**Files:**
- Modify: `tools/text.js`（Task 1 插入块之后）
- Modify: `tools/text.js` 导出表

- [ ] **Step 1: 写失败测试**

```bash
cd "/Users/mingan/Desktop/work/学习/tools-prototype"
(lsof -nP -iTCP:4180 -sTCP:LISTEN >/dev/null 2>&1 || nohup python3 server.py >/tmp/mock-server.log 2>&1 &)
sleep 1
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
const entry = spaces.find(s => s.name === "mock-impl");
const task = entry ? await taskSpace(entry.id) : await taskSpace("mock-impl");
const page = (await task.pages())[0] ?? await task.newPage();
await page.goto("http://127.0.0.1:4180/");
await page.waitForLoadState();
await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r => r.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.map(k => caches.delete(k)));
});
await page.reload();
await page.waitForLoadState();
const res = await page.evaluate(() => {
const T = window._tbText;
const assert = (c, m) => { if (!c) throw new Error(m); };
const j = T.mockParseJSON('{"id":1,"name":"张三","phone":"13812345678","email":"a@b.com","card":"110101199001011234","uid":"123e4567-e89b-42d3-a456-426614174000","at":"2026-01-02 03:04:05","flag":true,"note":"hello","nested":{"a":1},"arr":[1]}');
assert(j.fields.length === 9 && j.skipped === 2, 'json infer + skip nested');
const by = {}; j.fields.forEach(f => by[f.key] = f.type);
assert(by.id === 'int' && by.phone === 'phone' && by.email === 'email' && by.card === 'idcard' && by.uid === 'uuid' && by.at === 'datetime' && by.flag === 'bool' && by.note === 'string' && by.name === 'string', 'json types');
const ja = T.mockParseJSON('[{"a":1},{"a":2}]');
assert(ja.fields.length === 1 && ja.fields[0].key === 'a', 'json array first');
let threw = 0;
try { T.mockParseJSON('[1,2]'); } catch (e) { threw++; }
try { T.mockParseJSON('{bad'); } catch (e) { threw++; }
try { T.mockParseJSON('42'); } catch (e) { threw++; }
assert(threw === 3, 'json rejects');
const d = T.mockParseDDL("CREATE TABLE `sys_user` (\n `id` bigint NOT NULL AUTO_INCREMENT,\n `user_id` int NOT NULL,\n `email` varchar(64) DEFAULT NULL,\n `mobile` varchar(20),\n `state` enum('on','off') DEFAULT 'on',\n `flag` tinyint(1),\n `created_at` datetime,\n `score` decimal(10,2),\n `payload` json,\n PRIMARY KEY (`id`),\n UNIQUE KEY `uk_email` (`email`)\n) ENGINE=InnoDB;");
assert(d.table === 'sys_user', 'ddl table');
const db = {}; d.fields.forEach(f => db[f.key] = f.type);
assert(d.fields.length === 8 && d.skipped === 3, 'ddl cols + skips');
assert(db.id === 'seq' && db.user_id === 'seq' && db.email === 'email' && db.mobile === 'phone' && db.state === 'enum' && db.flag === 'bool' && db.created_at === 'datetime' && db.score === 'int', 'ddl mapping');
const ef = d.fields.find(f => f.key === 'state');
assert(ef.params.values === 'on,off', 'enum values extracted');
const d2 = T.mockParseDDL(`CREATE TABLE t2 (s1 enum('ON','OFF'), s2 enum("A","B"))`);
const db2 = {}; d2.fields.forEach(f => db2[f.key] = f.params.values);
assert(db2.s1 === 'ON,OFF' && db2.s2 === 'A,B', 'enum case + dquote');
let dthrew = 0;
try { T.mockParseDDL('select 1'); } catch (e) { dthrew++; }
try { T.mockParseDDL('CREATE TABLE t (PRIMARY KEY (id))'); } catch (e) { dthrew++; }
assert(dthrew === 2, 'ddl rejects');
const dm = T.mockParseDDL('CREATE TABLE t1 (a int); CREATE TABLE t2 (b int, c int);');
assert(dm.table === 't1' && dm.fields.length === 1 && dm.fields[0].key === 'a', 'multi-statement first only');
let tthrew = 0;
try { T.mockParseDDL("CREATE TABLE t (a int COMMENT 'x)', b int, c int"); } catch (e) { tthrew++; }
assert(tthrew === 1, 'truncated ddl rejects');
const d3 = T.mockParseDDL("CREATE TABLE t3 (age int, lvl tinyint(4), note varchar(50), KEY `k1` (`age`), INDEX `k2` (`lvl`), CONSTRAINT `c1` UNIQUE (`note`), FOREIGN KEY (`age`) REFERENCES `x` (`id`))");
const m3 = {}; d3.fields.forEach(f => m3[f.key] = f);
assert(d3.fields.length === 3 && d3.skipped === 4, 'constraint keywords skipped');
assert(m3.age.type === 'int' && m3.age.params.min === 0 && m3.age.params.max === 1000, 'int else + params');
assert(m3.lvl.type === 'int', 'tinyint(4) int');
assert(m3.note.type === 'string' && m3.note.params.len === 8, 'string params');
assert(d.fields.find(f => f.key === 'id').params.start === 1, 'seq params');
assert(d.fields.find(f => f.key === 'created_at').params.days === 180, 'datetime params');
const jp = T.mockParseJSON('{"n":1,"s":"x","b":true,"d":"2026-01-02"}');
const jb = {}; jp.fields.forEach(f => jb[f.key] = f);
assert(jb.n.params.min === 0 && jb.n.params.max === 1000 && jb.s.params.len === 8 && jb.d.params.days === 180, 'json params shape');
try { T.mockParseJSON('{}'); } catch (e) { threw++; }
try { T.mockParseJSON('{"a":{"b":1}}'); } catch (e) { threw++; }
try { T.mockParseJSON('null'); } catch (e) { threw++; }
assert(threw === 6, 'json rejects extra');
return 'task2 ok';
});
console.log(res);
EOF
```

Expected: FAIL（mockParseJSON undefined）。

- [ ] **Step 2: 实现解析器**

在 Task 1 插入块之后追加：

```js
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
```

导出表追加 `mockParseJSON, mockParseDDL`。

- [ ] **Step 3: 跑测试确认通过**

重跑 Step 1 整段 bash。Expected: `task2 ok`。

- [ ] **Step 4: Commit**

```bash
git add tools/text.js
git commit -m "feat(mock): JSON 样例与建表语句导入解析"
```

---

### Task 3: 校验 + 三格式序列化

**Files:**
- Modify: `tools/text.js`（Task 2 块之后）、导出表

- [ ] **Step 1: 写失败测试**

```bash
cd "/Users/mingan/Desktop/work/学习/tools-prototype"
(lsof -nP -iTCP:4180 -sTCP:LISTEN >/dev/null 2>&1 || nohup python3 server.py >/tmp/mock-server.log 2>&1 &)
sleep 1
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
const entry = spaces.find(s => s.name === "mock-impl");
const task = entry ? await taskSpace(entry.id) : await taskSpace("mock-impl");
const page = (await task.pages())[0] ?? await task.newPage();
await page.goto("http://127.0.0.1:4180/");
await page.waitForLoadState();
await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r => r.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.map(k => caches.delete(k)));
});
await page.reload();
await page.waitForLoadState();
const res = await page.evaluate(() => {
const T = window._tbText;
const assert = (c, m) => { if (!c) throw new Error(m); };
assert(T.mockValidate([]) === '请至少勾选一个字段', 'empty msg');
assert(/重复/.test(T.mockValidate([{ key: 'a' }, { key: 'a' }])), 'dup msg');
assert(/空/.test(T.mockValidate([{ key: '  ' }])), 'blank msg');
assert(T.mockValidate([{ key: ' a ' }, { key: 'b' }]) === null, 'trim ok');
assert(T.mockValidate([{ key: '__proto__' }, { key: 'constructor' }]) === null, 'proto keys ok');
const fields = [{ key: 'id', type: 'seq' }, { key: 'ok', type: 'bool' }, { key: 'we`ird', type: 'fixed' }];
const rows = [{ id: 1, ok: true, 'we`ird': "a'b" }];
const sql = T.mockSerialize(fields, rows, 'sql', 't');
assert(sql === "INSERT INTO `t` (`id`, `ok`, `we``ird`) VALUES (1, 1, 'a''b');", 'sql bool/escape: ' + sql);
const csv = T.mockSerialize([{ key: 'a' }, { key: 'b' }], [{ a: 'x,y', b: true }], 'csv', 't');
assert(csv === 'a,b\n"x,y",true', 'csv quote + bool: ' + csv);
const json = T.mockSerialize([{ key: 'z' }, { key: 'a' }], [{ z: 1, a: 2 }], 'json', 't');
assert(json.indexOf('"z"') < json.indexOf('"a"'), 'json key order');
const sql2 = T.mockSerialize([{ key: 'p' }, { key: 'f' }], [{ p: 'C:\\temp\\', f: false }], 'sql', 't');
assert(sql2 === "INSERT INTO `t` (`p`, `f`) VALUES ('C:\\\\temp\\\\', 0);", 'sql backslash + false: ' + sql2);
const csv2 = T.mockSerialize([{ key: 'q' }], [{ q: 'say "hi"' }], 'csv', 't');
assert(csv2 === 'q\n"say ""hi"""', 'csv dquote: ' + csv2);
const csv3 = T.mockSerialize([{ key: 'a,b' }, { key: 'c' }], [{ 'a,b': 1, c: 2 }], 'csv', 't');
assert(csv3 === '"a,b",c\n1,2', 'csv header escape: ' + csv3);
return 'task3 ok';
});
console.log(res);
EOF
```

Expected: FAIL（mockValidate undefined）。

- [ ] **Step 2: 实现校验与序列化**

```js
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
      lines.push(keys.map(function(k) {
        var v = String(r[k]);
        return /[,"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(','));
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
```

导出表追加 `mockValidate, mockSerialize`。

- [ ] **Step 3: 跑测试确认通过**

重跑 Step 1 整段 bash。Expected: `task3 ok`。

- [ ] **Step 4: Commit**

```bash
git add tools/text.js
git commit -m "feat(mock): 字段校验与 JSON/CSV/SQL 序列化"
```

---

### Task 4: UI 重写（字段行列表 + 导入块 + runMockGen 切换）

**Files:**
- Modify: `tools/text.js`（Task 3 块之后加 UI 函数；重写 runMockGen 230-279 行；替换 mock 定义 html 433-472 行与 onMount）
- Modify: `index.html:726` 之后追加 CSS

- [ ] **Step 1: 写失败测试**

```bash
cd "/Users/mingan/Desktop/work/学习/tools-prototype"
(lsof -nP -iTCP:4180 -sTCP:LISTEN >/dev/null 2>&1 || nohup python3 server.py >/tmp/mock-server.log 2>&1 &)
sleep 1
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
const entry = spaces.find(s => s.name === "mock-impl");
const task = entry ? await taskSpace(entry.id) : await taskSpace("mock-impl");
const page = (await task.pages())[0] ?? await task.newPage();
await page.goto("http://127.0.0.1:4180/");
await page.waitForLoadState();
await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r => r.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.map(k => caches.delete(k)));
});
await page.reload();
await page.waitForLoadState();
const res = await page.evaluate(async () => {
const assert = (c, m) => { if (!c) throw new Error(m); };
showView('mock');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await sleep(150);
const keysOf = () => Object.keys(JSON.parse(document.getElementById('mock-out').value)[0]);
assert(JSON.stringify(keysOf()) === JSON.stringify(['id', 'name', 'phone', 'email', 'city', 'created_at']), 'default keys');
assert(document.querySelectorAll('#mk-rows .mk-row').length === 6, 'six rows');
document.getElementById('mk-add').click();
await sleep(50);
assert(document.querySelectorAll('#mk-rows .mk-row').length === 7, 'add row');
const keyHost = document.querySelector('#mk-rows sakuga-input[data-mk-key="6"]');
keyHost.value = 'uid';
keyHost.dispatchEvent(new Event('change', { bubbles: true }));
const typeHost = document.querySelector('#mk-rows sakuga-select[data-mk-type="6"]');
typeHost.shadowRoot.querySelector('.opt[data-i="8"]').click(); // int（注册表顺序第 9 项，索引 8）
await sleep(50);
assert(document.querySelector('#mk-rows sakuga-input[data-mk-param="6:min"]'), 'int params rendered');
document.querySelector('#mk-rows [data-mk-move="6:-1"]').click();
await sleep(50);
assert(document.querySelector('#mk-rows sakuga-input[data-mk-key="5"]').value === 'uid', 'moved up');
_tbText.runMockGen();
assert(keysOf()[5] === 'uid', 'generated key order');
document.querySelector('#mk-rows [data-mk-del="5"]').click();
await sleep(50);
assert(document.querySelectorAll('#mk-rows .mk-row').length === 6, 'delete row');
// 重复 key 报错且不输出
const k0 = document.querySelector('#mk-rows sakuga-input[data-mk-key="0"]');
const k1 = document.querySelector('#mk-rows sakuga-input[data-mk-key="1"]');
k1.value = k0.value;
k1.dispatchEvent(new Event('change', { bubbles: true }));
document.getElementById('mock-out').value = 'SENTINEL';
_tbText.runMockGen();
assert(document.getElementById('mock-out').value === 'SENTINEL', 'dup blocks output');
k1.value = 'name';
k1.dispatchEvent(new Event('change', { bubbles: true }));
// 导入 JSON
document.getElementById('mk-import-toggle').click();
assert(!document.getElementById('mk-import').hidden, 'import block shows');
document.getElementById('mk-import-text').value = '{"a":1,"b":"x@y.com"}';
document.getElementById('mk-import-ok').click();
await sleep(50);
assert(document.querySelectorAll('#mk-rows .mk-row').length === 2, 'import replaces');
assert(document.getElementById('mk-import').hidden, 'import block hides');
// 导入 DDL + 表名同步
document.getElementById('mk-import-toggle').click();
document.getElementById('mk-import-text').value = 'CREATE TABLE ord (id int AUTO_INCREMENT, amt decimal(8,2), PRIMARY KEY (id))';
document.getElementById('mk-import-ok').click();
await sleep(50);
assert(document.getElementById('mock-table').value === 'ord', 'ddl table sync');
// 非法导入保留配置
document.getElementById('mk-import-toggle').click();
document.getElementById('mk-import-text').value = '{oops';
document.getElementById('mk-import-ok').click();
await sleep(50);
assert(document.querySelectorAll('#mk-rows .mk-row').length === 2, 'bad import keeps fields');
document.getElementById('mk-import-cancel').click();
// 恢复默认 + SQL bool
document.getElementById('mk-reset').click();
await sleep(50);
assert(document.querySelectorAll('#mk-rows .mk-row').length === 6, 'reset');
return 'task4 ok';
});
console.log(res);
EOF
```

Expected: FAIL（`#mk-rows` 不存在 → querySelector null → TypeError）。

- [ ] **Step 2: 加 CSS**

`index.html` 第 726 行 `.mini-btn.pri:hover{...}` 之后追加：

```css
/* Mock 字段配置 */
.mk-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mk-import{display:flex;flex-direction:column;gap:8px}
.mk-import[hidden]{display:none}
.mk-import textarea{min-height:88px;resize:vertical}
.mk-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px;border:2px solid var(--line);border-radius:10px;background:var(--panel-alt);margin-bottom:8px}
.mk-ord{display:flex;gap:4px}
.mk-key{flex:1;min-width:110px}
.mk-params{display:flex;flex-wrap:wrap;gap:6px;flex:1;min-width:120px}
.mk-p{display:flex;align-items:center;gap:4px;font-size:11px;font-weight:700;color:var(--muted)}
.mk-p sakuga-input{width:90px}
.mk-p sakuga-input[inputmode="numeric"]{width:70px}
.mini-btn.danger{color:#e5484d}
.mini-btn.danger:hover{border-color:#e5484d;color:#e5484d}
.mini-btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
.mini-btn:disabled:hover{border-color:var(--sk-ink);color:var(--sk-ink)}
```

- [ ] **Step 3: 加 UI 函数**

`tools/text.js` Task 3 块之后追加：

```js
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
```

- [ ] **Step 4: 重写 runMockGen**

用以下内容整体替换 `tools/text.js` 现 `function runMockGen() {...}`（230-279 行）：

```js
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
```

- [ ] **Step 5: 替换 mock 视图模板与 onMount**

`tools/text.js` mock 定义（430-473 行）中 `desc` 改为
`'批量生成仿真中文测试数据，字段可自定义，支持 JSON/建表语句导入，导出 JSON/CSV/SQL'`；
`html:` 字符串整体替换为：

```js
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
```

说明：左 pane 滚动复用现有 `.curl-form{overflow-y:auto}`（index.html:540），不新增滚动容器。

- [ ] **Step 6: 跑测试确认通过**

重跑 Step 1 整段 bash。Expected: `task4 ok`。

- [ ] **Step 7: Commit**

```bash
git add tools/text.js index.html
git commit -m "feat(mock): 字段列表编辑器与导入 UI，替换硬编码勾选框"
```

---

### Task 5: SW 缓存升级 + 全量回归

**Files:**
- Modify: `sw.js:1`

- [ ] **Step 1: 升缓存版本**

`sw.js` 第 1 行改为：

```js
const CACHE = 'sakuga-tools-v2.3';
```

- [ ] **Step 2: 回归测试（遮挡审计 + 移动端 + 三格式）**

```bash
cd "/Users/mingan/Desktop/work/学习/tools-prototype"
(lsof -nP -iTCP:4180 -sTCP:LISTEN >/dev/null 2>&1 || nohup python3 server.py >/tmp/mock-server.log 2>&1 &)
sleep 1
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
const entry = spaces.find(s => s.name === "mock-impl");
const task = entry ? await taskSpace(entry.id) : await taskSpace("mock-impl");
const page = (await task.pages())[0] ?? await task.newPage();
await page.goto("http://127.0.0.1:4180/");
await page.waitForLoadState();
await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map(r => r.unregister()));
  const keys = await caches.keys();
  await Promise.all(keys.map(k => caches.delete(k)));
});
await page.reload();
await page.waitForLoadState();
const res = await page.evaluate(async () => {
const assert = (c, m) => { if (!c) throw new Error(m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// 三格式输出
showView('mock');
await sleep(150);
const fmtHost = document.getElementById('mock-fmt');
fmtHost.shadowRoot.querySelector('.tabs button[data-value="csv"]').click();
await sleep(50);
_tbText.runMockGen();
assert(document.getElementById('mock-out').value.split('\n')[0] === 'id,name,phone,email,city,created_at', 'csv header');
fmtHost.shadowRoot.querySelector('.tabs button[data-value="sql"]').click();
await sleep(50);
_tbText.runMockGen();
assert(/^INSERT INTO `sys_user`/.test(document.getElementById('mock-out').value), 'sql out');
fmtHost.shadowRoot.querySelector('.tabs button[data-value="json"]').click();
await sleep(50);
_tbText.runMockGen();
// 遮挡审计：mock 页全部下拉（行内类型下拉 + 快捷添加），高/矮两种视口由外层脚本切换
const audit = async () => {
  const bad = [];
  for (const sel of [...document.querySelectorAll('#view-mock sakuga-select')]) {
    const tr = sel.shadowRoot.querySelector('.trig').getBoundingClientRect();
    if (!tr.width || !tr.height) continue;
    sel.open();
    await sleep(480);
    const menu = sel.shadowRoot.querySelector('.menu');
    const mr = menu.getBoundingClientRect();
    const pts = [...menu.querySelectorAll('.opt')].map(o => { const r = o.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    pts.push([mr.left + 4, mr.top + 4], [mr.right - 4, mr.bottom - 4]);
    for (const [x, y] of pts) {
      if (x < mr.left || x > mr.right || y < mr.top || y > mr.bottom) continue;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!(top === sel || (top && sel.contains(top)))) bad.push(sel.id || sel.getAttribute('data-mk-type'));
    }
    sel.close();
    await sleep(30);
  }
  return bad;
};
const badTall = await audit();
assert(badTall.length === 0, 'occlusion tall: ' + badTall);
// 移动端布局：行不溢出、容器可滚动
return { badTall, rows: document.querySelectorAll('#mk-rows .mk-row').length };
});
console.log(res);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1400, height: 620, deviceScaleFactor: 1, mobile: false });
await page.reload(); await page.waitForLoadState();
const shortRes = await page.evaluate(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  showView('mock'); await sleep(150);
  const bad = [];
  for (const sel of [...document.querySelectorAll('#view-mock sakuga-select')]) {
    const tr = sel.shadowRoot.querySelector('.trig').getBoundingClientRect();
    if (!tr.width || !tr.height) continue;
    sel.open(); await sleep(480);
    const menu = sel.shadowRoot.querySelector('.menu');
    const mr = menu.getBoundingClientRect();
    const pts = [...menu.querySelectorAll('.opt')].map(o => { const r = o.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    for (const [x, y] of pts) {
      if (x < mr.left || x > mr.right || y < mr.top || y > mr.bottom) continue;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!(top === sel || (top && sel.contains(top)))) bad.push(sel.id || 'row');
    }
    sel.close(); await sleep(30);
  }
  return bad;
});
console.log({ shortOcclusion: shortRes });
if (shortRes.length) throw new Error('short viewport occlusion');
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.reload(); await page.waitForLoadState();
const mob = await page.evaluate(() => {
  showView('mock');
  const form = document.querySelector('#view-mock .curl-form');
  const rows = [...document.querySelectorAll('#mk-rows .mk-row')];
  const fr = form.getBoundingClientRect();
  return {
    scrollable: form.scrollHeight > form.clientHeight || getComputedStyle(form).overflowY === 'auto',
    overflowX: rows.some(r => r.getBoundingClientRect().right > fr.right + 1)
  };
});
console.log({ mobile: mob });
if (mob.overflowX) throw new Error('mobile row overflow');
await page.cdp("Emulation.clearDeviceMetricsOverride", {});
console.log('task5 ok');
EOF
```

Expected: 首跑（升版本前）无需失败验证——本任务是回归；若抛错则修对应问题后重跑。

- [ ] **Step 3: 收尾**

```bash
ego-browser nodejs -e 'const spaces = await listTaskSpaces(); const e = spaces.find(s => s.name === "mock-impl"); if (e) { const t = await taskSpace(e.id); await t.finish({ keep: [] }); } console.log("space finished");'
PID=$(lsof -nP -iTCP:4180 -sTCP:LISTEN -t); [ -n "$PID" ] && kill $PID; echo stopped
```

- [ ] **Step 4: Commit**

```bash
git add sw.js
git commit -m "chore: SW 缓存升 v2.3 下发 Mock 自定义字段"
```

---

## 自审记录

- Spec 覆盖：默认 6 字段（Task 1）、14 类型与参数（Task 1）、增删改名排序/改类型重置参数（Task 4）、快捷添加/恢复默认/导入块（Task 4）、JSON/DDL 解析与跳过计数与表名同步（Task 2/4）、校验三路径与 SQL bool/反引号（Task 3）、列顺序（Task 3/4）、sw 升版（Task 5）、验证清单 1-8（Task 1-5 测试）。
- 已知限制按 spec 保留：decimal→int、无持久化、无拖拽。
- 命名一致：mockFields / MOCK_TYPES / mockDefaultParams / mockDefaults / mockGenRow / mockParseJSON / mockParseDDL / mockSplitTop / mockValidate / mockSerialize / mockRenderRows / mockBindUI / mkAttr 全程同名。