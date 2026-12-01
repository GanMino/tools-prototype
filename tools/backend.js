// 后端与通用开发工具包（8 个）：
// json2entity, ddl2java, prop2yaml, naming, idparse, datecalc, ipcalc, chmod
(() => {
'use strict';

function toPascal(s) {
  return String(s || '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(w => w ? w.charAt(0).toUpperCase() + w.slice(1) : '')
    .join('') || 'Item';
}
function toCamel(s) {
  var p = toPascal(s);
  return p ? p.charAt(0).toLowerCase() + p.slice(1) : 'field';
}
function sanitizeIdent(s, camel) {
  var clean = String(s || 'field').replace(/[^a-zA-Z0-9_]/g, '_');
  if (/^[0-9]/.test(clean)) clean = '_' + clean;
  return camel ? toCamel(clean) : clean;
}

/* ==================== 1. JSON → 实体类 ==================== */
function runJson2Entity() {
  var src = val('j2e-in').trim();
  if (!src) { msg('error', '请输入 JSON 内容'); return; }
  var data;
  try { data = JSON.parse(src); } catch (e) { msg('error', 'JSON 解析失败：' + e.message); return; }
  var lang = val('j2e-lang') || 'java';
  var rootName = toPascal(val('j2e-root') || 'Root');
  var useLombok = $('j2e-lombok').checked;
  var useCamel = $('j2e-camel').checked;

  var blocks = [];
  var seenNames = {};
  function uniqueName(base) {
    var b = toPascal(base);
    if (!seenNames[b]) { seenNames[b] = 1; return b; }
    var idx = ++seenNames[b];
    return b + idx;
  }

  function mergeArrayObj(arr) {
    var out = {};
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (it && typeof it === 'object' && !Array.isArray(it)) {
        Object.keys(it).forEach(function(k) {
          if (out[k] === undefined || out[k] === null) out[k] = it[k];
        });
      }
    }
    return out;
  }

  function inferType(v, keyHint) {
    if (v === null || v === undefined) {
      if (lang === 'java') return 'Object';
      if (lang === 'kotlin') return 'Any?';
      if (lang === 'go') return 'any';
      return 'Any';
    }
    if (Array.isArray(v)) {
      if (!v.length) {
        if (lang === 'java') return 'List<Object>';
        if (lang === 'kotlin') return 'List<Any>';
        if (lang === 'go') return '[]any';
        return 'list[Any]';
      }
      var first = v.find(function(x) { return x !== null && x !== undefined; });
      if (first === undefined) first = null;
      var elem;
      if (first && typeof first === 'object' && !Array.isArray(first)) {
        elem = emitClass(mergeArrayObj(v), keyHint + 'Item');
      } else {
        elem = inferType(first, keyHint);
      }
      if (lang === 'java') return 'List<' + boxJava(elem) + '>';
      if (lang === 'kotlin') return 'List<' + elem + '>';
      if (lang === 'go') return '[]' + elem;
      return 'list[' + elem + ']';
    }
    if (typeof v === 'object') {
      return emitClass(v, keyHint);
    }
    if (typeof v === 'boolean') {
      return lang === 'java' ? 'Boolean' : (lang === 'kotlin' ? 'Boolean' : (lang === 'go' ? 'bool' : 'bool'));
    }
    if (typeof v === 'number') {
      if (Number.isInteger(v)) {
        var isLong = Math.abs(v) > 2147483647;
        if (lang === 'java') return isLong ? 'Long' : 'Integer';
        if (lang === 'kotlin') return isLong ? 'Long' : 'Int';
        if (lang === 'go') return 'int64';
        return 'int';
      }
      if (lang === 'java') return 'Double';
      if (lang === 'kotlin') return 'Double';
      if (lang === 'go') return 'float64';
      return 'float';
    }
    if (lang === 'java' || lang === 'kotlin') return 'String';
    if (lang === 'go') return 'string';
    return 'str';
  }

  function boxJava(t) {
    return t === 'int' ? 'Integer' : t === 'long' ? 'Long' : t === 'double' ? 'Double' : t === 'boolean' ? 'Boolean' : t;
  }

  function emitClass(obj, hint) {
    var cls = uniqueName(hint);
    var fields = [];
    Object.keys(obj).forEach(function(rawKey) {
      var tp = inferType(obj[rawKey], rawKey);
      var propName = sanitizeIdent(rawKey, useCamel);
      fields.push({ raw: rawKey, prop: propName, type: tp });
    });

    var lines = [];
    if (lang === 'java') {
      if (useLombok) lines.push('@Data');
      lines.push('public class ' + cls + ' {');
      fields.forEach(function(f) {
        if (f.raw !== f.prop) lines.push('    // json: "' + f.raw + '"');
        lines.push('    private ' + f.type + ' ' + f.prop + ';');
      });
      if (!useLombok && fields.length) {
        lines.push('');
        fields.forEach(function(f) {
          var cap = f.prop.charAt(0).toUpperCase() + f.prop.slice(1);
          lines.push('    public ' + f.type + ' get' + cap + '() { return ' + f.prop + '; }');
          lines.push('    public void set' + cap + '(' + f.type + ' ' + f.prop + ') { this.' + f.prop + ' = ' + f.prop + '; }');
        });
      }
      lines.push('}');
    } else if (lang === 'kotlin') {
      lines.push('data class ' + cls + '(');
      fields.forEach(function(f, idx) {
        var comma = idx < fields.length - 1 ? ',' : '';
        lines.push('    val ' + f.prop + ': ' + f.type + '? = null' + comma);
      });
      lines.push(')');
    } else if (lang === 'go') {
      lines.push('type ' + cls + ' struct {');
      fields.forEach(function(f) {
        var goName = toPascal(f.raw);
        lines.push('    ' + goName + ' ' + f.type + ' `json:"' + f.raw + '"`');
      });
      lines.push('}');
    } else {
      lines.push('@dataclass');
      lines.push('class ' + cls + ':');
      if (!fields.length) lines.push('    pass');
      else fields.forEach(function(f) {
        lines.push('    ' + f.prop + ': Optional[' + f.type + '] = None');
      });
    }
    blocks.push(lines.join('\n'));
    return cls;
  }

  var prefix = [];
  if (lang === 'java') {
    if (useLombok) prefix.push('import lombok.Data;');
    prefix.push('import java.util.List;\n');
  } else if (lang === 'python') {
    prefix.push('from dataclasses import dataclass\nfrom typing import Any, Optional\n');
  }

  if (Array.isArray(data)) {
    var first = data.find(function(x) { return x && typeof x === 'object' && !Array.isArray(x); });
    if (first) emitClass(mergeArrayObj(data), rootName);
    else { msg('error', '顶层数组无对象元素，无法生成实体'); return; }
  } else if (data && typeof data === 'object') {
    emitClass(data, rootName);
  } else {
    msg('error', '顶层 JSON 须为对象或对象数组');
    return;
  }

  setVal('j2e-out', (prefix.length ? prefix.join('\n') + '\n' : '') + blocks.reverse().join('\n\n'));
  msg('ok', '实体类生成完成（' + lang.toUpperCase() + '）');
}

/* ==================== 2. SQL 建表 → Java 实体 ==================== */
function splitSqlColumns(body) {
  var parts = [], cur = '', depth = 0, q = null;
  for (var i = 0; i < body.length; i++) {
    var ch = body.charAt(i);
    if (q) {
      cur += ch;
      if (ch === '\\' && i + 1 < body.length) { cur += body.charAt(++i); continue; }
      if (ch === q) q = null;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') { q = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (ch === ',' && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function mapSqlTypeToJava(sqlType) {
  var t = sqlType.toUpperCase();
  if (/^TINYINT\s*\(\s*1\s*\)|^BIT\b|^BOOL/.test(t)) return 'Boolean';
  if (/^BIGINT/.test(t)) return 'Long';
  if (/INT\b/.test(t)) return 'Integer';
  if (/^DECIMAL|^NUMERIC/.test(t)) return 'BigDecimal';
  if (/^DOUBLE/.test(t)) return 'Double';
  if (/^FLOAT|^REAL/.test(t)) return 'Float';
  if (/^DATETIME|^TIMESTAMP/.test(t)) return 'LocalDateTime';
  if (/^DATE\b/.test(t)) return 'LocalDate';
  if (/^TIME\b/.test(t)) return 'LocalTime';
  if (/BLOB|BINARY|BYTEA/.test(t)) return 'byte[]';
  return 'String';
}

function runDdl2Java() {
  var ddl = val('ddl-in').trim();
  if (!ddl) { msg('error', '请输入 CREATE TABLE 建表 SQL'); return; }
  var m = ddl.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"]?\w+[`"]?\.)?[`"]?([a-zA-Z0-9_]+)[`"]?\s*\(([\s\S]*)\)\s*([^;]*)/i);
  if (!m) { msg('error', '未识别到合法的 CREATE TABLE 语句'); return; }
  var tableName = m[1];
  var body = m[2];
  var tail = m[3] || '';
  var tblCommentM = tail.match(/COMMENT\s*=?\s*'((?:[^'\\]|\\.)*)'/i);
  var tableComment = tblCommentM ? tblCommentM[1] : '';

  var useLombok = $('ddl-lombok').checked;
  var useMP = $('ddl-mp').checked;
  var useDoc = $('ddl-doc').checked;

  var items = splitSqlColumns(body);
  var pkSet = {};
  var cols = [];

  items.forEach(function(line) {
    var trimmed = line.trim();
    if (!trimmed) return;
    var pkM = trimmed.match(/^(?:CONSTRAINT\s+[`"]?\w+[`"]?\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
    if (pkM) {
      pkM[1].split(',').forEach(function(k) {
        pkSet[k.replace(/[`"\s]/g, '').toLowerCase()] = true;
      });
      return;
    }
    if (/^(?:UNIQUE|KEY|INDEX|FULLTEXT|CONSTRAINT|FOREIGN|CHECK)\b/i.test(trimmed)) return;

    var cm = trimmed.match(/^[`"]?([a-zA-Z0-9_]+)[`"]?\s+([a-zA-Z0-9_]+(?:\s*\([^)]*\))?)(.*)$/i);
    if (!cm) return;
    var colName = cm[1];
    var colType = cm[2];
    var rest = cm[3] || '';
    var isInlinePk = /PRIMARY\s+KEY/i.test(rest);
    if (isInlinePk) pkSet[colName.toLowerCase()] = true;
    var isAuto = /AUTO_INCREMENT|IDENTITY|SERIAL/i.test(colType + ' ' + rest);
    var cmtM = rest.match(/COMMENT\s+'((?:[^'\\]|\\.)*)'/i);
    cols.push({
      col: colName,
      field: toCamel(colName),
      javaType: mapSqlTypeToJava(colType),
      comment: cmtM ? cmtM[1] : '',
      auto: isAuto
    });
  });

  if (!cols.length) { msg('error', '未能提取到列定义'); return; }

  var imports = {};
  if (useLombok) imports['lombok.Data'] = 1;
  if (useMP) {
    imports['com.baomidou.mybatisplus.annotation.TableName'] = 1;
    imports['com.baomidou.mybatisplus.annotation.TableId'] = 1;
    imports['com.baomidou.mybatisplus.annotation.TableField'] = 1;
    if (cols.some(function(c) { return c.auto; })) imports['com.baomidou.mybatisplus.annotation.IdType'] = 1;
  }
  cols.forEach(function(c) {
    if (c.javaType === 'BigDecimal') imports['java.math.BigDecimal'] = 1;
    if (c.javaType === 'LocalDateTime') imports['java.time.LocalDateTime'] = 1;
    if (c.javaType === 'LocalDate') imports['java.time.LocalDate'] = 1;
    if (c.javaType === 'LocalTime') imports['java.time.LocalTime'] = 1;
  });

  var out = [];
  Object.keys(imports).sort().forEach(function(im) { out.push('import ' + im + ';'); });
  out.push('');
  if (useDoc && tableComment) {
    out.push('/**');
    out.push(' * ' + tableComment);
    out.push(' */');
  }
  if (useLombok) out.push('@Data');
  if (useMP) out.push('@TableName("' + tableName + '")');
  out.push('public class ' + toPascal(tableName) + ' {');

  cols.forEach(function(c) {
    if (useDoc && c.comment) {
      out.push('    /** ' + c.comment + ' */');
    }
    var isPk = !!pkSet[c.col.toLowerCase()];
    if (useMP) {
      if (isPk) {
        out.push(c.auto
          ? '    @TableId(value = "' + c.col + '", type = IdType.AUTO)'
          : '    @TableId("' + c.col + '")');
      } else if (c.col !== c.field) {
        out.push('    @TableField("' + c.col + '")');
      }
    }
    out.push('    private ' + c.javaType + ' ' + c.field + ';');
  });

  if (!useLombok) {
    out.push('');
    cols.forEach(function(c) {
      var cap = c.field.charAt(0).toUpperCase() + c.field.slice(1);
      out.push('    public ' + c.javaType + ' get' + cap + '() { return ' + c.field + '; }');
      out.push('    public void set' + cap + '(' + c.javaType + ' ' + c.field + ') { this.' + c.field + ' = ' + c.field + '; }');
    });
  }
  out.push('}');
  setVal('ddl-out', out.join('\n'));
  msg('ok', 'Java 实体类生成完成（共 ' + cols.length + ' 个字段）');
}

function ddlSample() {
  setVal('ddl-in',
    "CREATE TABLE `sys_user` (\n" +
    "  `id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键ID',\n" +
    "  `username` VARCHAR(64) NOT NULL COMMENT '登录账号',\n" +
    "  `balance` DECIMAL(10, 2) DEFAULT 0.00 COMMENT '账户余额',\n" +
    "  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',\n" +
    "  `created_at` DATETIME NOT NULL COMMENT '创建时间',\n" +
    "  PRIMARY KEY (`id`)\n" +
    ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统用户表';"
  );
  runDdl2Java();
}

/* ==================== 3. Properties ↔ YAML ==================== */
function parsePropScalar(raw) {
  var v = raw.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null') return null;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)) {
    var num = Number(v);
    if (Number.isSafeInteger(num) || v.indexOf('.') >= 0) return num;
  }
  return v;
}

function setNestedProp(root, keyPath, value) {
  var tokens = [];
  keyPath.split('.').forEach(function(seg) {
    var m = seg.match(/^([^\[]+)((?:\[\d+\])+)$/);
    if (m) {
      tokens.push(m[1]);
      var idxMatches = m[2].match(/\d+/g);
      if (idxMatches) idxMatches.forEach(function(idx) { tokens.push(Number(idx)); });
    } else if (/^\d+$/.test(seg)) {
      tokens.push(Number(seg));
    } else {
      tokens.push(seg);
    }
  });

  var cur = root;
  for (var i = 0; i < tokens.length - 1; i++) {
    var k = tokens[i];
    var nextIsArr = typeof tokens[i + 1] === 'number';
    if (cur[k] === undefined || typeof cur[k] !== 'object' || cur[k] === null) {
      cur[k] = nextIsArr ? [] : {};
    }
    cur = cur[k];
  }
  cur[tokens[tokens.length - 1]] = value;
}

async function runPropsToYaml() {
  try { await ensureLib('js-yaml'); } catch (e) { msg('error', 'YAML 库加载失败'); return; }
  var text = val('py-prop');
  if (!text.trim()) { msg('error', '请输入 Properties 内容'); return; }
  var obj = {};
  text.split(/\r?\n/).forEach(function(line) {
    var s = line.trim();
    if (!s || s.charAt(0) === '#' || s.charAt(0) === '!') return;
    var eq = s.indexOf('=');
    var col = s.indexOf(':');
    var idx = (eq >= 0 && (col < 0 || eq < col)) ? eq : col;
    if (idx < 0) return;
    var k = s.slice(0, idx).trim();
    var v = s.slice(idx + 1).trim();
    if (k) setNestedProp(obj, k, parsePropScalar(v));
  });
  setVal('py-yaml', jsyaml.dump(obj, { lineWidth: -1 }));
  msg('ok', 'Properties → YAML 完成');
}

function flattenToProps(obj, prefix, lines) {
  if (obj === null || obj === undefined) {
    lines.push(prefix + '=');
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach(function(item, idx) {
      var k = prefix + '[' + idx + ']';
      if (item && typeof item === 'object') flattenToProps(item, k, lines);
      else lines.push(k + '=' + (item === null || item === undefined ? '' : String(item)));
    });
    return;
  }
  if (typeof obj === 'object') {
    Object.keys(obj).forEach(function(key) {
      var k = prefix ? (prefix + '.' + key) : key;
      var v = obj[key];
      if (v && typeof v === 'object') flattenToProps(v, k, lines);
      else lines.push(k + '=' + (v === null || v === undefined ? '' : String(v)));
    });
    return;
  }
  lines.push(prefix + '=' + String(obj));
}

async function runYamlToProps() {
  try { await ensureLib('js-yaml'); } catch (e) { msg('error', 'YAML 库加载失败'); return; }
  var text = val('py-yaml');
  if (!text.trim()) { msg('error', '请输入 YAML 内容'); return; }
  try {
    var obj = jsyaml.load(text);
    if (!obj || typeof obj !== 'object') { msg('error', 'YAML 顶层须为键值对象'); return; }
    var lines = [];
    flattenToProps(obj, '', lines);
    setVal('py-prop', lines.join('\n'));
    msg('ok', 'YAML → Properties 完成');
  } catch (e) {
    msg('error', 'YAML 解析失败：' + e.message);
  }
}

function pySample() {
  setVal('py-prop',
    "server.port=8080\n" +
    "spring.application.name=sakuga-service\n" +
    "spring.datasource.url=jdbc:mysql://127.0.0.1:3306/app\n" +
    "spring.datasource.hikari.maximum-pool-size=20\n" +
    "cors.origins[0]=https://example.com\n" +
    "cors.origins[1]=http://localhost:5173"
  );
  return runPropsToYaml();
}

/* ==================== 4. 命名风格转换 ==================== */
function splitIdentifierWords(str) {
  return String(str || '')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(function(w) { return w.toLowerCase(); });
}

function formatName(words, style) {
  if (!words.length) return '';
  if (style === 'camel') return words[0] + words.slice(1).map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join('');
  if (style === 'pascal') return words.map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join('');
  if (style === 'snake') return words.join('_');
  if (style === 'upper_snake') return words.join('_').toUpperCase();
  if (style === 'kebab') return words.join('-');
  if (style === 'dot') return words.join('.');
  return words.join('_');
}

function runNaming(mode) {
  var src = val('naming-in').trim();
  if (!src) { msg('error', '请输入变量名或标识符'); return; }
  var lines = src.split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean);
  if (mode === 'all') {
    var out = lines.map(function(ln) {
      var w = splitIdentifierWords(ln);
      return (lines.length > 1 ? '=== ' + ln + ' ===\n' : '') +
        'camelCase       : ' + formatName(w, 'camel') + '\n' +
        'PascalCase      : ' + formatName(w, 'pascal') + '\n' +
        'snake_case      : ' + formatName(w, 'snake') + '\n' +
        'SCREAMING_SNAKE : ' + formatName(w, 'upper_snake') + '\n' +
        'kebab-case      : ' + formatName(w, 'kebab') + '\n' +
        'dot.case        : ' + formatName(w, 'dot');
    });
    setVal('naming-out', out.join('\n\n'));
    msg('ok', '全部命名风格已生成');
  } else {
    var res = lines.map(function(ln) { return formatName(splitIdentifierWords(ln), mode); });
    setVal('naming-out', res.join('\n'));
    msg('ok', '已批量转为 ' + mode);
  }
}

/* ==================== 5. 雪花 ID / ObjectId 解析 ==================== */
function runIdParse() {
  var raw = val('idp-in').trim();
  if (!raw) { msg('error', '请输入 Snowflake ID 或 ObjectId'); return; }
  var type = val('idp-type') || 'snowflake';
  if (type === 'auto') {
    type = /^[0-9a-fA-F]{24}$/.test(raw) ? 'objectid' : 'snowflake';
    $('idp-type').value = type;
  }

  if (type === 'snowflake') {
    if (!/^\d+$/.test(raw)) { msg('error', 'Snowflake ID 须为纯数字'); return; }
    var id;
    try { id = BigInt(raw); } catch (e) { msg('error', '数字超出范围'); return; }
    if (id < 0n || id > 18446744073709551615n) { msg('error', '须为 64 位无符号整数'); return; }
    var epochStr = val('idp-epoch').trim() || '1288834974657';
    if (!/^\d+$/.test(epochStr)) { msg('error', 'Epoch 须为毫秒时间戳整数'); return; }
    var epoch = BigInt(epochStr);
    var tsOffset = id >> 22n;
    var tsMs = Number(tsOffset + epoch);
    var dcId = Number((id >> 17n) & 31n);
    var workerId = Number((id >> 12n) & 31n);
    var seq = Number(id & 4095n);
    var bin = id.toString(2).padStart(64, '0');
    var dt = new Date(tsMs);
    var validDate = !isNaN(dt.getTime());
    setVal('idp-out', [
      '类型           : Snowflake 64-bit',
      '原始 ID        : ' + raw,
      '生成时间(本地) : ' + (validDate ? fmtDate(dt) + '.' + String(dt.getMilliseconds()).padStart(3, '0') : '无效时间'),
      '生成时间(ISO)  : ' + (validDate ? dt.toISOString() : '-'),
      '时间戳(ms)     : ' + tsMs,
      '基准 Epoch(ms) : ' + epochStr,
      '数据中心 ID    : ' + dcId + ' (5 bit)',
      '机器 Worker ID : ' + workerId + ' (5 bit)',
      '序列号 Seq     : ' + seq + ' (12 bit)',
      '64 位二进制    : ' + bin.slice(0, 1) + ' | ' + bin.slice(1, 42) + ' | ' + bin.slice(42, 47) + ' | ' + bin.slice(47, 52) + ' | ' + bin.slice(52)
    ].join('\n'));
    msg('ok', 'Snowflake ID 解析完成');
  } else {
    if (!/^[0-9a-fA-F]{24}$/.test(raw)) { msg('error', 'ObjectId 须为 24 位十六进制字符串'); return; }
    var tsSec = parseInt(raw.slice(0, 8), 16);
    var randHex = raw.slice(8, 18);
    var cntHex = raw.slice(18, 24);
    var cntNum = parseInt(cntHex, 16);
    var d = new Date(tsSec * 1000);
    setVal('idp-out', [
      '类型           : MongoDB ObjectId (12 Bytes / 24 Hex)',
      '原始 ID        : ' + raw.toLowerCase(),
      '生成时间(本地) : ' + fmtDate(d),
      '生成时间(ISO)  : ' + d.toISOString(),
      'Unix 秒时间戳  : ' + tsSec + ' (0x' + raw.slice(0, 8).toLowerCase() + ')',
      '随机值(5字节)  : 0x' + randHex.toLowerCase(),
      '自增计数器     : ' + cntNum + ' (0x' + cntHex.toLowerCase() + ')'
    ].join('\n'));
    msg('ok', 'ObjectId 解析完成');
  }
}

function idpSample() {
  var type = val('idp-type') || 'snowflake';
  if (type === 'objectid') {
    var secHex = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
    var tail = '';
    for (var i = 0; i < 16; i++) tail += Math.floor(Math.random() * 16).toString(16);
    setVal('idp-in', secHex + tail);
  } else {
    var epoch = BigInt(val('idp-epoch').trim() || '1288834974657');
    var diff = BigInt(Date.now()) - epoch;
    if (diff < 0n) diff = 0n;
    var sf = (diff << 22n) | (1n << 17n) | (2n << 12n) | 42n;
    setVal('idp-in', sf.toString());
  }
  runIdParse();
}

/* ==================== 6. 日期计算与多时区 ==================== */
function parseDateFlexible(s) {
  var t = String(s || '').trim();
  if (!t) return null;
  if (/^\d{10}$/.test(t)) return new Date(Number(t) * 1000);
  if (/^\d{13}$/.test(t)) return new Date(Number(t));
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return new Date(t + 'T00:00:00');
  var d = new Date(t.indexOf('T') < 0 && t.indexOf(' ') > 0 ? t.replace(' ', 'T') : t);
  if (isNaN(d.getTime())) d = new Date(t.replace(/-/g, '/'));
  return isNaN(d.getTime()) ? null : d;
}

function runDateCalc(dir) {
  var mode = val('dc-mode') || 'add';
  var weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  if (mode === 'add') {
    var base = parseDateFlexible(val('dc-base'));
    if (!base) { msg('error', '请输入有效的基准日期（如 2026-12-01 12:00:00）'); return; }
    var amt = parseInt(val('dc-amount'), 10);
    if (isNaN(amt)) { msg('error', '请输入有效增减数值'); return; }
    amt = amt * (dir || 1);
    var unit = val('dc-unit') || 'day';
    var res = new Date(base.getTime());
    if (unit === 'year') res.setFullYear(res.getFullYear() + amt);
    else if (unit === 'month') res.setMonth(res.getMonth() + amt);
    else if (unit === 'week') res.setDate(res.getDate() + amt * 7);
    else if (unit === 'day') res.setDate(res.getDate() + amt);
    else if (unit === 'hour') res.setHours(res.getHours() + amt);
    else if (unit === 'minute') res.setMinutes(res.getMinutes() + amt);
    var soy = new Date(res.getFullYear(), 0, 0);
    var doy = Math.floor((res - soy) / 86400000);
    setVal('dc-out', [
      '基准时间   : ' + fmtDate(base),
      '计算结果   : ' + fmtDate(res) + ' (' + weekdays[res.getDay()] + ')',
      'ISO 8601   : ' + res.toISOString(),
      'Unix (秒)  : ' + Math.floor(res.getTime() / 1000),
      'Unix (毫秒): ' + res.getTime(),
      '当年第几天 : 第 ' + doy + ' 天'
    ].join('\n'));
    msg('ok', '日期计算完成');
  } else if (mode === 'diff') {
    var d1 = parseDateFlexible(val('dc-start'));
    var d2 = parseDateFlexible(val('dc-end'));
    if (!d1 || !d2) { msg('error', '请输入有效的开始和结束时间'); return; }
    var ms = Math.abs(d2.getTime() - d1.getTime());
    var sign = d2 >= d1 ? '' : '-';
    var totalSec = Math.floor(ms / 1000);
    var days = Math.floor(totalSec / 86400);
    var hrs = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    // Count Mon-Fri workdays between start and end day
    var lo = new Date(Math.min(d1.getTime(), d2.getTime())); lo.setHours(0, 0, 0, 0);
    var hi = new Date(Math.max(d1.getTime(), d2.getTime())); hi.setHours(0, 0, 0, 0);
    var workdays = 0;
    var spanDays = Math.round((hi - lo) / 86400000);
    if (spanDays <= 40000) {
      for (var cur = new Date(lo.getTime()); cur < hi; cur.setDate(cur.getDate() + 1)) {
        var wd = cur.getDay();
        if (wd !== 0 && wd !== 6) workdays++;
      }
    } else {
      workdays = Math.round(spanDays * 5 / 7);
    }
    setVal('dc-out', [
      '开始时间   : ' + fmtDate(d1),
      '结束时间   : ' + fmtDate(d2),
      '精确差值   : ' + sign + days + ' 天 ' + hrs + ' 小时 ' + mins + ' 分 ' + secs + ' 秒',
      '总计天数   : ' + sign + (ms / 86400000).toFixed(2) + ' 天',
      '总计小时   : ' + sign + (ms / 3600000).toFixed(2) + ' 小时',
      '总计分钟   : ' + sign + Math.floor(ms / 60000) + ' 分钟',
      '总计秒数   : ' + sign + totalSec + ' 秒',
      '工作日估算 : 约 ' + workdays + ' 天（不含周末）'
    ].join('\n'));
    msg('ok', '时间差计算完成');
  } else {
    var d = parseDateFlexible(val('dc-base')) || new Date();
    var zones = [
      ['中国上海 (UTC+8)', 'Asia/Shanghai'],
      ['协调世界时 (UTC)', 'UTC'],
      ['日本东京 (UTC+9)', 'Asia/Tokyo'],
      ['新加坡 (UTC+8)', 'Asia/Singapore'],
      ['英国伦敦', 'Europe/London'],
      ['德国柏林', 'Europe/Berlin'],
      ['美国纽约 (美东)', 'America/New_York'],
      ['美国洛杉矶 (美西)', 'America/Los_Angeles']
    ];
    var rows = ['基准瞬间 ISO: ' + d.toISOString(), ''];
    zones.forEach(function(z) {
      var fmt = new Intl.DateTimeFormat('zh-CN', {
        timeZone: z[1], year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hour12: false
      }).format(d);
      rows.push(z[0].padEnd(18, ' ') + ' : ' + fmt);
    });
    setVal('dc-out', rows.join('\n'));
    msg('ok', '多时区对照已更新');
  }
}

/* ==================== 7. IP / 子网计算 ==================== */
function ipToU32(ip) {
  var parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  var n = 0;
  for (var i = 0; i < 4; i++) {
    if (!/^\d+$/.test(parts[i])) return null;
    var v = parseInt(parts[i], 10);
    if (v < 0 || v > 255) return null;
    n = ((n << 8) | v) >>> 0;
  }
  return n;
}
function u32ToIp(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}
function u32ToBin(n) {
  return [24, 16, 8, 0].map(function(sh) { return ((n >>> sh) & 255).toString(2).padStart(8, '0'); }).join('.');
}

function runIpCalc() {
  var raw = val('ip-in').trim();
  if (!raw) { msg('error', '请输入 IP 或 CIDR（如 192.168.1.10/24）'); return; }
  var ipStr = raw, prefix = parseInt(val('ip-mask'), 10);
  if (raw.indexOf('/') >= 0) {
    var sp = raw.split('/');
    ipStr = sp[0];
    prefix = parseInt(sp[1], 10);
    if (isNaN(prefix) || prefix < 0 || prefix > 32) { msg('error', '子网掩码位须在 0–32 之间'); return; }
    $('ip-mask').value = String(prefix);
  }
  var ip = ipToU32(ipStr);
  if (ip === null) { msg('error', 'IPv4 地址格式无效'); return; }
  var mask = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);
  var wildcard = (~mask) >>> 0;
  var net = (ip & mask) >>> 0;
  var bcast = (net | wildcard) >>> 0;
  var total = Math.pow(2, 32 - prefix);
  var usable, firstHost, lastHost;
  if (prefix === 32) {
    usable = 1; firstHost = u32ToIp(net); lastHost = u32ToIp(net);
  } else if (prefix === 31) {
    usable = 2; firstHost = u32ToIp(net); lastHost = u32ToIp(bcast);
  } else {
    usable = Math.max(0, total - 2);
    firstHost = u32ToIp((net + 1) >>> 0);
    lastHost = u32ToIp((bcast - 1) >>> 0);
  }

  var o1 = (ip >>> 24) & 255, o2 = (ip >>> 16) & 255;
  var ipClass = o1 < 128 ? 'A 类' : o1 < 192 ? 'B 类' : o1 < 224 ? 'C 类' : o1 < 240 ? 'D 类（组播）' : 'E 类（保留）';
  var scope = '公网地址';
  if (o1 === 10 || (o1 === 172 && o2 >= 16 && o2 <= 31) || (o1 === 192 && o2 === 168)) scope = '私网地址 (RFC 1918)';
  else if (o1 === 127) scope = '本地回环 (Loopback)';
  else if (o1 === 169 && o2 === 254) scope = '链路本地 (APIPA)';
  else if (o1 === 100 && o2 >= 64 && o2 <= 127) scope = '运营商级 NAT (RFC 6598)';

  $('ip-grid').innerHTML = [
    ['CIDR 表示', u32ToIp(net) + '/' + prefix],
    ['子网掩码', u32ToIp(mask)],
    ['通配符掩码', u32ToIp(wildcard)],
    ['网络地址', u32ToIp(net)],
    ['广播地址', u32ToIp(bcast)],
    ['可用主机范围', firstHost + ' ~ ' + lastHost],
    ['可用主机数', usable.toLocaleString() + '（总 ' + total.toLocaleString() + '）'],
    ['类别 / 属性', ipClass + ' · ' + scope]
  ].map(function(kv) {
    return '<div class="stat-item"><div class="stat-k">' + kv[0] + '</div><div class="stat-v">' + kv[1] + '</div></div>';
  }).join('');

  setVal('ip-out', [
    '输入 IP       : ' + u32ToIp(ip) + ' (' + u32ToBin(ip) + ')',
    '子网掩码 /' + prefix + '  : ' + u32ToIp(mask) + ' (' + u32ToBin(mask) + ')',
    '通配符掩码    : ' + u32ToIp(wildcard),
    '网络地址      : ' + u32ToIp(net),
    '广播地址      : ' + u32ToIp(bcast),
    '首个可用 IP   : ' + firstHost,
    '末个可用 IP   : ' + lastHost,
    '可用 / 总 IP  : ' + usable.toLocaleString() + ' / ' + total.toLocaleString(),
    '网段归属      : ' + ipClass + ' / ' + scope
  ].join('\n'));
  msg('ok', '子网计算完成');
}

/* ==================== 8. chmod 权限计算 ==================== */
var CHMOD_BITS = [
  ['cm-or', 4], ['cm-ow', 2], ['cm-ox', 1],
  ['cm-gr', 4], ['cm-gw', 2], ['cm-gx', 1],
  ['cm-pr', 4], ['cm-pw', 2], ['cm-px', 1],
  ['cm-suid', 4], ['cm-sgid', 2], ['cm-sticky', 1]
];
var _chmodSyncing = false;

function updateChmodOutputs(octStr) {
  var u = parseInt(octStr.charAt(octStr.length - 3), 10) || 0;
  var g = parseInt(octStr.charAt(octStr.length - 2), 10) || 0;
  var o = parseInt(octStr.charAt(octStr.length - 1), 10) || 0;
  var s = octStr.length === 4 ? (parseInt(octStr.charAt(0), 10) || 0) : 0;
  function rwx(n, spBit, spChar) {
    var x = (n & 1) ? (spBit ? spChar.toLowerCase() : 'x') : (spBit ? spChar.toUpperCase() : '-');
    return ((n & 4) ? 'r' : '-') + ((n & 2) ? 'w' : '-') + x;
  }
  var sym = rwx(u, s & 4, 's') + rwx(g, s & 2, 's') + rwx(o, s & 1, 't');
  var fullOct = s ? (String(s) + u + g + o) : (String(u) + g + o);
  $('chmod-oct').value = fullOct;
  $('chmod-sym').value = sym;
  setVal('chmod-out', [
    '八进制权限 : ' + fullOct,
    '符号表示   : ' + sym + '  (ls -l: -' + sym + ' / dir: d' + sym + ')',
    '',
    '常用命令：',
    'chmod ' + fullOct + ' filename',
    'chmod -R ' + fullOct + ' /path/to/dir',
    'chmod u=' + ['---','--x','-w-','-wx','r--','r-x','rw-','rwx'][u].replace(/-/g,'') +
      ',g=' + ['---','--x','-w-','-wx','r--','r-x','rw-','rwx'][g].replace(/-/g,'') +
      ',o=' + ['---','--x','-w-','-wx','r--','r-x','rw-','rwx'][o].replace(/-/g,'') + ' filename'
  ].join('\n'));
}

function chmodFromChecks() {
  if (_chmodSyncing) return;
  _chmodSyncing = true;
  var vals = CHMOD_BITS.map(function(b) { return $(b[0]).checked ? b[1] : 0; });
  var u = vals[0] + vals[1] + vals[2];
  var g = vals[3] + vals[4] + vals[5];
  var o = vals[6] + vals[7] + vals[8];
  var s = vals[9] + vals[10] + vals[11];
  updateChmodOutputs(s ? ('' + s + u + g + o) : ('' + u + g + o));
  _chmodSyncing = false;
}

function chmodFromOct(raw) {
  if (_chmodSyncing) return;
  var oct = String(raw || '').trim();
  if (!/^[0-7]{3,4}$/.test(oct)) return;
  _chmodSyncing = true;
  var s = oct.length === 4 ? parseInt(oct.charAt(0), 10) : 0;
  var u = parseInt(oct.charAt(oct.length - 3), 10);
  var g = parseInt(oct.charAt(oct.length - 2), 10);
  var o = parseInt(oct.charAt(oct.length - 1), 10);
  var groups = [u, g, o, s];
  for (var gi = 0; gi < 4; gi++) {
    $(CHMOD_BITS[gi * 3][0]).checked = !!(groups[gi] & 4);
    $(CHMOD_BITS[gi * 3 + 1][0]).checked = !!(groups[gi] & 2);
    $(CHMOD_BITS[gi * 3 + 2][0]).checked = !!(groups[gi] & 1);
  }
  updateChmodOutputs(oct);
  _chmodSyncing = false;
}

function chmodFromSym(raw) {
  if (_chmodSyncing) return;
  var sym = String(raw || '').trim();
  if (sym.length === 10 && /^[dlcbps-]/.test(sym)) sym = sym.slice(1);
  if (!/^[r-][w-][xsStT-][r-][w-][xsStT-][r-][w-][xtT-]$/.test(sym)) return;
  var u = (sym[0] === 'r' ? 4 : 0) + (sym[1] === 'w' ? 2 : 0) + (sym[2] === 'x' || sym[2] === 's' ? 1 : 0);
  var g = (sym[3] === 'r' ? 4 : 0) + (sym[4] === 'w' ? 2 : 0) + (sym[5] === 'x' || sym[5] === 's' ? 1 : 0);
  var o = (sym[6] === 'r' ? 4 : 0) + (sym[7] === 'w' ? 2 : 0) + (sym[8] === 'x' || sym[8] === 't' ? 1 : 0);
  var s = ((sym[2] === 's' || sym[2] === 'S') ? 4 : 0) + ((sym[5] === 's' || sym[5] === 'S') ? 2 : 0) + ((sym[8] === 't' || sym[8] === 'T') ? 1 : 0);
  chmodFromOct(s ? ('' + s + u + g + o) : ('' + u + g + o));
}

function setChmodPreset(oct) {
  chmodFromOct(oct);
  msg('ok', '已设为权限 ' + oct);
}

/* ==================== 注册工具包 ==================== */
window._tbBackend = {
  runJson2Entity, runDdl2Java, ddlSample, runPropsToYaml, runYamlToProps, pySample,
  runNaming, runIdParse, idpSample, runDateCalc, runIpCalc,
  chmodFromChecks, chmodFromOct, chmodFromSym, setChmodPreset
};

window.registerToolPack([
  {
    cat: '后端开发', id: 'json2entity', name: 'JSON → 实体类', icon: '类',
    desc: 'JSON 转 Java / Kotlin / Go / Python 实体',
    html:
      '<div class="title-row"><div class="badge">类</div><h2>JSON → 实体类</h2></div>' +
      '<p class="tool-desc">将 JSON 自动递归生成 Java（支持 Lombok）、Kotlin data class、Go struct 或 Python dataclass。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="j2e-lang" size="toolbar">' +
          '<option value="java" selected>Java</option>' +
          '<option value="kotlin">Kotlin</option>' +
          '<option value="go">Go Struct</option>' +
          '<option value="python">Python Dataclass</option>' +
        '</sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runJson2Entity()">生成实体</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="setVal(\'j2e-in\',JSON.stringify({user_id:1001,user_name:\'Sakuga\',is_active:true,score:98.5,roles:[\'admin\',\'dev\'],profile:{email:\'dev@example.com\',age:26}},null,2));_tbBackend.runJson2Entity()">示例</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'j2e-out\')">复制代码</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'j2e-in\',\'j2e-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">JSON 输入</span><span class="hint">配置 + 原文</span></div>' +
          '<div class="kv-row" style="margin-bottom:10px">' +
            '<div class="field"><label>根类名</label><sakuga-input id="j2e-root" value="Root" placeholder="Root"></sakuga-input></div>' +
            '<div class="curl-opts" style="padding-bottom:6px">' +
              '<sakuga-checkbox id="j2e-lombok" checked>Lombok @Data</sakuga-checkbox>' +
              '<sakuga-checkbox id="j2e-camel" checked>下划线转驼峰</sakuga-checkbox>' +
            '</div>' +
          '</div>' +
          '<textarea class="io" id="j2e-in" spellcheck="false" placeholder=\'{"user_id":1001,"user_name":"link"}\'></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">实体代码</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="j2e-out" readonly spellcheck="false" placeholder="生成的实体代码…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '后端开发', id: 'ddl2java', name: 'SQL 建表 → Java', icon: '表',
    desc: 'CREATE TABLE 转 Java / MyBatis-Plus 实体',
    html:
      '<div class="title-row"><div class="badge">表</div><h2>SQL 建表 → Java 实体</h2></div>' +
      '<p class="tool-desc">解析 MySQL / PostgreSQL CREATE TABLE 语句，自动提取字段注释与主键，生成实体类。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runDdl2Java()">转换实体</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.ddlSample()">示例 SQL</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'ddl-out\')">复制代码</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'ddl-in\',\'ddl-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">DDL SQL</span><span class="hint">CREATE TABLE</span></div>' +
          '<div class="curl-opts" style="margin-bottom:8px">' +
            '<sakuga-checkbox id="ddl-lombok" checked>Lombok @Data</sakuga-checkbox>' +
            '<sakuga-checkbox id="ddl-mp" checked>MyBatis-Plus 注解</sakuga-checkbox>' +
            '<sakuga-checkbox id="ddl-doc" checked>保留注释</sakuga-checkbox>' +
          '</div>' +
          '<textarea class="io" id="ddl-in" spellcheck="false" placeholder="粘贴 CREATE TABLE ... 语句…"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">Java Entity</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="ddl-out" readonly spellcheck="false" placeholder="生成的 Java 实体类…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '后端开发', id: 'prop2yaml', name: 'Properties ↔ YAML', icon: 'PY',
    desc: 'Spring 配置文件双向互转', libs: ['js-yaml'],
    html:
      '<div class="title-row"><div class="badge">PY</div><h2>Properties ↔ YAML</h2></div>' +
      '<p class="tool-desc">Spring Boot application.properties 与 application.yml 双向互转（支持嵌套对象与数组索引）。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runPropsToYaml()">Properties → YAML</sakuga-button>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runYamlToProps()">YAML → Properties</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.pySample()">示例</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'py-prop\')">复制 Properties</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'py-yaml\')">复制 YAML</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'py-prop\',\'py-yaml\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">Properties</span><span class="hint">可编辑</span></div>' +
          '<textarea class="io" id="py-prop" spellcheck="false" placeholder="spring.application.name=demo"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">YAML</span><span class="hint">可编辑</span></div>' +
          '<textarea class="io" id="py-yaml" spellcheck="false" placeholder="spring:\n  application:\n    name: demo"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '文本工具', id: 'naming', name: '命名风格转换', icon: '驼',
    desc: '驼峰 / 帕斯卡 / 下划线 / 短横线批量互转',
    html:
      '<div class="title-row"><div class="badge">驼</div><h2>命名风格转换</h2></div>' +
      '<p class="tool-desc">支持多行批量转换：camelCase、PascalCase、snake_case、SCREAMING_SNAKE、kebab-case。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runNaming(\'all\')">全部列出</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.runNaming(\'camel\')">camelCase</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.runNaming(\'pascal\')">PascalCase</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.runNaming(\'snake\')">snake_case</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.runNaming(\'upper_snake\')">常量_大写</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.runNaming(\'kebab\')">kebab-case</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'naming-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'naming-in\',\'naming-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入标识符</span><span class="hint">每行一个</span></div>' +
          '<textarea class="io" id="naming-in" spellcheck="false" placeholder="user_first_name\nHTTPServerConfig\norder-total-amount"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">转换结果</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="naming-out" readonly spellcheck="false" placeholder="转换后的命名…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '后端开发', id: 'idparse', name: '雪花 ID / ObjectId', icon: '雪',
    desc: '解析 Snowflake 64位 ID 与 Mongo ObjectId',
    html:
      '<div class="title-row"><div class="badge">雪</div><h2>雪花 ID / ObjectId 解析</h2></div>' +
      '<p class="tool-desc">使用 BigInt 无损拆解 Snowflake（时间戳 / 数据中心 / 机器 / 序列号）与 MongoDB ObjectId。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runIdParse()">解析</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.idpSample()">生成示例</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'idp-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'idp-in\',\'idp-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">ID 与参数</span><span class="hint">64位整数或24位Hex</span></div>' +
          '<div class="field"><label>ID 类型</label>' +
            '<sakuga-tabs id="idp-type" label="ID 类型">' +
              '<option value="snowflake" selected>Snowflake 雪花 ID</option>' +
              '<option value="objectid">Mongo ObjectId</option>' +
              '<option value="auto">自动识别</option>' +
            '</sakuga-tabs>' +
          '</div>' +
          '<div class="field"><label>ID 值</label><sakuga-input id="idp-in" placeholder="如 1845678901234567890 或 6569a1b2c3d4e5f60718293a"></sakuga-input></div>' +
          '<div class="field"><label>Snowflake Epoch 预设</label>' +
            '<sakuga-select id="idp-preset">' +
              '<option value="1288834974657" selected>Twitter / 常见默认 (2010-11-04: 1288834974657)</option>' +
              '<option value="1420070400000">Discord (2015-01-01: 1420070400000)</option>' +
              '<option value="1577836800000">2020-01-01 (1577836800000)</option>' +
              '<option value="0">Unix Epoch (1970-01-01: 0)</option>' +
            '</sakuga-select>' +
          '</div>' +
          '<div class="field"><label>自定义 Epoch（毫秒）</label><sakuga-input id="idp-epoch" value="1288834974657" inputmode="numeric"></sakuga-input></div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">解析详情</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="idp-out" readonly spellcheck="false" placeholder="解析结果将显示在这里…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      $('idp-preset').addEventListener('change', function() {
        setVal('idp-epoch', val('idp-preset'));
      });
    }
  },
  {
    cat: '编码与转换', id: 'datecalc', name: '日期计算与时区', icon: '历',
    desc: '日期加减 / 时间差值 / 多时区对照',
    html:
      '<div class="title-row"><div class="badge">历</div><h2>日期计算与多时区对照</h2></div>' +
      '<p class="tool-desc">支持日期增减推算、两个时间点的精确差值与工作日统计、以及全球主要时区实时对照。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runDateCalc(1)">计算 / 加上 (+)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="dc-sub-btn" onclick="_tbBackend.runDateCalc(-1)">减去 (-)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="var n=fmtDate(new Date());setVal(\'dc-base\',n);setVal(\'dc-end\',n);_tbBackend.runDateCalc(1)">设为当前时间</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'dc-out\')">复制结果</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">参数设置</span><span class="hint">本地运算</span></div>' +
          '<div class="field"><label>功能模式</label>' +
            '<sakuga-tabs id="dc-mode" label="模式">' +
              '<option value="add" selected>日期加减</option>' +
              '<option value="diff">时间差值</option>' +
              '<option value="tz">多时区对照</option>' +
            '</sakuga-tabs>' +
          '</div>' +
          '<div id="dc-panel-add">' +
            '<div class="field"><label>基准日期时间（支持时间戳）</label><sakuga-input id="dc-base" placeholder="2026-12-01 12:00:00"></sakuga-input></div>' +
            '<div class="kv-row" id="dc-add-inputs">' +
              '<div class="field"><label>数值</label><sakuga-input id="dc-amount" value="7" inputmode="numeric"></sakuga-input></div>' +
              '<div class="field"><label>单位</label>' +
                '<sakuga-select id="dc-unit">' +
                  '<option value="day" selected>天</option>' +
                  '<option value="week">周</option>' +
                  '<option value="month">月</option>' +
                  '<option value="year">年</option>' +
                  '<option value="hour">小时</option>' +
                  '<option value="minute">分钟</option>' +
                '</sakuga-select>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div id="dc-panel-diff" style="display:none">' +
            '<div class="field"><label>开始时间</label><sakuga-input id="dc-start" value="2026-01-01 00:00:00"></sakuga-input></div>' +
            '<div class="field"><label>结束时间</label><sakuga-input id="dc-end"></sakuga-input></div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">计算结果</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="dc-out" readonly spellcheck="false" placeholder="点击上方按钮开始计算…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      var now = fmtDate(new Date());
      setVal('dc-base', now);
      setVal('dc-end', now);
      $('dc-mode').addEventListener('change', function(e) {
        var m = e.detail.value;
        $('dc-panel-add').style.display = (m === 'diff') ? 'none' : '';
        $('dc-add-inputs').style.display = (m === 'add') ? '' : 'none';
        $('dc-panel-diff').style.display = (m === 'diff') ? '' : 'none';
        $('dc-sub-btn').style.display = (m === 'add') ? '' : 'none';
        if (m === 'tz') runDateCalc(1);
      });
    }
  },
  {
    cat: '后端开发', id: 'ipcalc', name: 'IP / 子网计算', icon: '网',
    desc: 'CIDR 网段、掩码、可用主机范围计算',
    html:
      '<div class="title-row"><div class="badge">网</div><h2>IP / 子网计算器</h2></div>' +
      '<p class="tool-desc">输入 IPv4/CIDR（如 192.168.1.10/24），自动计算子网掩码、网络地址、广播地址与可用主机范围。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbBackend.runIpCalc()">计算子网</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="setVal(\'ip-in\',\'10.16.88.5/19\');_tbBackend.runIpCalc()">示例 10.16.88.5/19</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'ip-out\')">复制详情</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="setVal(\'ip-in\',\'\');setVal(\'ip-out\',\'\');$(\'ip-grid\').innerHTML=\'\';msg(\'ok\',\'已清空\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入与概览</span><span class="hint">IPv4 / CIDR</span></div>' +
          '<div class="kv-row" style="margin-bottom:12px">' +
            '<div class="field" style="flex:2"><label>IP 或 CIDR</label><sakuga-input id="ip-in" value="192.168.1.10/24" placeholder="192.168.1.10/24"></sakuga-input></div>' +
            '<div class="field" style="flex:1"><label>掩码位（无 / 时生效）</label><sakuga-select id="ip-mask">' +
              Array.from({ length: 33 }, function(_, i) { return '<option value="' + i + '"' + (i === 24 ? ' selected' : '') + '>/' + i + '</option>'; }).join('') +
            '</sakuga-select></div>' +
          '</div>' +
          '<div class="stat-grid" id="ip-grid" style="overflow-y:auto"></div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">详细报告</span><span class="hint">含二进制</span></div>' +
          '<textarea class="io io--out" id="ip-out" readonly spellcheck="false" placeholder="子网详情…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() { runIpCalc(); }
  },
  {
    cat: '后端开发', id: 'chmod', name: 'chmod 权限计算', icon: '权',
    desc: 'Linux 755 ↔ rwxr-xr-x 交互计算',
    html:
      '<div class="title-row"><div class="badge">权</div><h2>chmod 权限计算器</h2></div>' +
      '<p class="tool-desc">勾选权限位或输入八进制/符号权限（如 755 或 rwxr-xr-x），实时三向联动生成命令。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.setChmodPreset(\'755\')">755 (可执行)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.setChmodPreset(\'644\')">644 (普通文件)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.setChmodPreset(\'600\')">600 (密钥私密)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbBackend.setChmodPreset(\'777\')">777 (全开放)</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'chmod-out\')">复制命令</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">权限矩阵</span><span class="hint">实时联动</span></div>' +
          '<div class="curl-form">' +
            '<div class="kv-row">' +
              '<div class="field"><label>八进制 Octal</label><sakuga-input id="chmod-oct" value="755" inputmode="numeric"></sakuga-input></div>' +
              '<div class="field"><label>符号 Symbolic</label><sakuga-input id="chmod-sym" value="rwxr-xr-x"></sakuga-input></div>' +
            '</div>' +
            '<div class="chmod-grid">' +
              '<div class="chmod-hd">角色</div><div class="chmod-hd">读 r (4)</div><div class="chmod-hd">写 w (2)</div><div class="chmod-hd">执行 x (1)</div>' +
              '<div class="chmod-role">所有者 U</div><div class="chmod-cell"><sakuga-checkbox id="cm-or"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-ow"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-ox"></sakuga-checkbox></div>' +
              '<div class="chmod-role">用户组 G</div><div class="chmod-cell"><sakuga-checkbox id="cm-gr"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-gw"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-gx"></sakuga-checkbox></div>' +
              '<div class="chmod-role">其他人 O</div><div class="chmod-cell"><sakuga-checkbox id="cm-pr"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-pw"></sakuga-checkbox></div><div class="chmod-cell"><sakuga-checkbox id="cm-px"></sakuga-checkbox></div>' +
            '</div>' +
            '<div class="field"><label>特殊权限位（可选）</label>' +
              '<div class="curl-opts">' +
                '<sakuga-checkbox id="cm-suid">SUID (4)</sakuga-checkbox>' +
                '<sakuga-checkbox id="cm-sgid">SGID (2)</sakuga-checkbox>' +
                '<sakuga-checkbox id="cm-sticky">Sticky (1)</sakuga-checkbox>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">命令输出</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="chmod-out" readonly spellcheck="false"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      CHMOD_BITS.forEach(function(b) {
        $(b[0]).addEventListener('change', chmodFromChecks);
      });
      $('chmod-oct').addEventListener('input', function() { chmodFromOct(this.value); });
      $('chmod-sym').addEventListener('input', function() { chmodFromSym(this.value); });
      chmodFromOct('755');
    }
  }
]);
})();
