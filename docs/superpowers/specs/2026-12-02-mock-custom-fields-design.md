# Mock 数据生成：自定义字段配置 设计

日期：2026-12-02
状态：已确认（用户选定方案 A：列表编辑器 + schema 导入，不做持久化）

## 背景

现 Mock 工具（`tools/text.js` 第 19 节）只有 8 个硬编码字段勾选框：
id / name / phone / email / idcard / city / company / created_at。
字段名、生成规则、顺序全部写死在 `runMockGen()` 里，用户无法增删字段、
改名或调整规则。本次将其改为可配置的字段列表，并支持从 JSON 样例 /
SQL 建表语句导入字段配置。

## 目标

- 字段列表编辑器：增删、改名、排序字段；每字段选生成类型并配置类型参数。
- schema 导入：粘贴 JSON 样例或 CREATE TABLE 语句，解析为字段列表。
- 现有 8 个字段保留为默认配置与快捷添加预设。
- 输出格式（JSON / CSV / SQL INSERT）、条数（1-200）、表名输入保持不变。

## 非目标

- 不做持久化：配置只活在会话内（视图切换 DOM 不销毁，配置保留；刷新回默认）。
  不做命名预设、不做 localStorage、不做配置导出。
- 不做嵌套对象 / 数组字段、不做字段间引用。
- 排序用上移 / 下移按钮，不做拖拽。
- 不新增独立模块文件，改动集中在 `tools/text.js`。

## 数据模型

会话内数组 `mockFields`，元素 `{ key, type, params }`：

- `key`：字段名，字符串，生成时 trim，非空且不允许重复。
- `type`：生成器注册表键。
- `params`：对象，仅含该类型声明的参数。

默认配置 = 现状默认勾选的 6 个字段，顺序即现状：
id=seq、name=name、phone=phone、email=email、city=city、created_at=datetime。
idcard、company 现状默认未勾选，不进默认列表，通过快捷添加预设取用。

## 生成器注册表

`MOCK_TYPES`：每项 `{ label, params: [{ key, label, kind, def }], gen(params, i) }`，
`i` 为行号（1 起）。`kind` 为 `num` 或 `text`，决定参数输入框类型。

| type | label | 参数 | 生成规则 |
|---|---|---|---|
| seq | 自增序号 | start=1 | start + i - 1，返回 number |
| name | 中文姓名 | 无 | 现有 MOCK_SUR + MOCK_GIV 组合 |
| phone | 手机号 | 无 | 现有 MOCK_TEL 前缀 + 8 位随机数字 |
| email | 邮箱 | 无 | 现有 user{1000+i}_xxx@域名池 |
| idcard | 身份证测试号 | 无 | 现有 genSyntheticIdCard() |
| city | 城市 | 无 | 现有 MOCK_CITIES 池 |
| company | 公司 | 无 | 现有 MOCK_CORPS 池 |
| datetime | 日期时间 | days=180 | 现在往前 rand(days 天)，fmtDate 格式化 |
| int | 整数范围 | min=0, max=1000 | [min, max] 闭区间随机整数；min>max 时交换 |
| string | 随机字符串 | len=8 | a-z0-9 随机串，len clamp 1-64 |
| enum | 枚举 | values="A,B,C" | 按 , 与 ， 分割、trim、去空后随机取一；空列表返回 '' |
| bool | 布尔 | 无 | 50% true/false，返回 boolean |
| uuid | UUID | 无 | crypto.randomUUID()，不可用时模板替换兜底 |
| fixed | 固定值 | value="" | 原样返回 params.value 字符串 |

复用现有 `pick` / `randDigits` / `fmtDate` / `genSyntheticIdCard`。

## UI（左 pane，替换勾选框组）

保留：导出格式 tabs、生成条数、SQL 表名三个现有控件。

字段列表上方按钮排：
- 添加字段：追加 `{ key: 'field_N', type: 'string', params: 默认 }`，N 递增避重。
- 快捷添加：`sakuga-select`（占位项「快捷添加字段…」），选中即按预设
  key+type 追加一行（key 重复时加 _2 后缀），选完复位到占位项。
  预设项 = 注册表全部 14 种（含 idcard、company）。
- 恢复默认：重置为默认 6 字段，toast 提示。
- 导入 JSON/DDL：切换行内导入块显隐。

字段行（`.mk-row`，flex wrap）：
上移 / 下移按钮、字段名 `sakuga-input`、类型 `sakuga-select`（size=toolbar）、
参数区（按类型渲染 num/text 输入框，带小 label）、删除按钮。
改类型时 params 重置为该类型默认值。行内改动即更新 `mockFields`，不自动重生成。

导入块（默认隐藏）：`textarea.io`（高约 88px）+ 确认 / 取消按钮。
确认时自动识别：trim 后以 `{` 或 `[` 开头走 JSON 解析，否则走 DDL 解析。
解析成功整体替换 `mockFields` 并重渲染；失败 toast 报错、保留原配置。

左 pane 内容区加 `overflow-y:auto` 容纳多行（`.pane` 内新增滚动容器）。

## 导入解析

JSON 样例：
- 接受对象或对象数组（数组取首元素）；纯量数组 / 解析失败 → toast 报错。
- 逐键推断：number→int；boolean→bool；string 按正则：
  email `/^[\w.+-]+@[\w-]+\.[\w.]+$/`、phone `/^1[3-9]\d{9}$/`、
  idcard `/^\d{17}[\dXx]$/`、uuid 标准 8-4-4-4-12、
  日期 `/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/`→datetime；
  其余 string→string。
- 值为嵌套对象 / 数组的键跳过，toast 汇总「导入 N 个字段，跳过 M 个嵌套字段」。

DDL：
- 表名取 `create table [if not exists] <name>`，同步写入 mock-table 输入框。
- 列定义取首层括号内、按顶层逗号切分（跟踪括号深度与引号，enum('a','b')
  内部逗号不切）。跳过 primary key / unique / key / index / constraint /
  foreign 开头的段。
- 列名去反引号 / 引号；类型映射：
  tinyint(1)/bool/boolean→bool；
  int/integer/bigint/smallint/mediumint/tinyint→int，
  但列名为 id / *_id 或段内含 auto_increment→seq；
  date/datetime/timestamp/time→datetime；
  enum(...)→enum（提取引号内值）；
  varchar/char/text 族→string，但列名命中
  {email}→email、{phone,mobile,tel}→phone、{idcard}→idcard、{uuid}→uuid、
  {created_at,create_time,updated_at,update_time}→datetime；
  decimal/numeric/float/double/real→int（已知限制：小数按整数范围生成）；
  json/blob/binary/varbinary/bit→跳过；其余→string。
- toast 汇总导入 / 跳过数量。

## 输出与校验

- 列顺序 = 字段行顺序；JSON 键序、CSV 表头、SQL 列名均依此。
- 生成前校验：字段列表为空→报错（沿用现文案）；key trim 后为空或重复→
  toast 指出第一个问题 key，不生成。
- SQL：列名反引号包裹、内部反引号双写转义；值序列化 number 原样、
  boolean→1/0、其余单引号包裹，反斜杠与单引号均双写转义
  （沿用现逻辑补 boolean 与反斜杠分支，防 Windows 路径类 fixed 值破坏 SQL）。
- CSV：boolean 输出 true/false；表头与值同一引号规则（含逗号/引号/换行时
  加引号并双写内部引号）。
- 条数 clamp 1-200、表名 sanitize 沿用现状。

## 改动文件

- `tools/text.js`：第 19 节重写（状态、注册表、行渲染、导入解析、runMockGen）。
- `index.html`：扩展样式区新增 `.mk-row` / `.mk-params` / 导入块 / 滚动容器样式。
- `sw.js`：CACHE 升 `sakuga-tools-v2.3`（cache-first，不升版本老用户拿不到新代码）。

## 验证

ego-browser 脚本走查：
1. 默认配置三格式生成，列顺序与默认 6 字段一致。
2. 添加 / 改名 / 上移下移 / 删除 / 改类型（参数区随之切换）后生成正确。
3. 14 种类型各生成一次，抽样断言形状（int 范围、enum 取值、bool 类型、
   uuid 正则、fixed 恒等、seq 递增）。
4. 重复 key、空 key、空列表三种报错路径。
5. JSON 导入：对象、对象数组、含嵌套值（跳过计数）、非法 JSON（保留原配置）。
6. DDL 导入：含 enum 逗号、auto_increment、约束段、json 列；表名同步。
7. 新类型下拉位于 pane 内：复跑下拉遮挡审计（elementFromPoint 采样）确认无遮挡。
8. 移动端 390x780 抽查行布局不溢出、可滚动。