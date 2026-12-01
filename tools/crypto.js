// 加密与安全工具包（6 个）：
// gm (SM2/SM3/SM4), rsa, bcrypt, jwtgen, filehash, totp
(() => {
'use strict';

function bufToB64(buf) {
  var bytes = new Uint8Array(buf), bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64ToBuf(b64) {
  var bin = atob(b64.replace(/\s+/g, ''));
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
function b64urlEncode(bytes) {
  var bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function toPem(buf, label) {
  var b64 = bufToB64(buf);
  var lines = b64.match(/.{1,64}/g) || [];
  return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----';
}
function fromPem(pem) {
  var body = String(pem || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return b64ToBuf(body);
}
function randHex(len) {
  var arr = new Uint8Array(Math.ceil(len / 2));
  crypto.getRandomValues(arr);
  return Array.from(arr).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, len);
}

/* ==================== 9. 国密 SM2 / SM3 / SM4 ==================== */
async function runGmAction(action) {
  var algo = val('gm-algo') || 'sm3';
  if (algo === 'sm3') {
    try { await ensureLib('sm3'); } catch (e) { msg('error', 'SM3 库加载失败'); return; }
    var src = val('gm-in');
    if (!src) { msg('error', '请输入要计算摘要的内容'); return; }
    setVal('gm-out', window.sm3(src));
    msg('ok', 'SM3 摘要完成');
    return;
  }
  if (algo === 'sm4') {
    try { await ensureLib('sm4'); } catch (e) { msg('error', 'SM4 库加载失败'); return; }
    if (action === 'genkey') {
      setVal('gm-sm4-key', randHex(32));
      setVal('gm-sm4-iv', randHex(32));
      msg('ok', '已生成 128-bit 密钥与 IV');
      return;
    }
    var key = val('gm-sm4-key').trim();
    var iv = val('gm-sm4-iv').trim();
    var mode = val('gm-sm4-mode') || 'ecb';
    var txt = val('gm-in');
    if (!/^[0-9a-fA-F]{32}$/.test(key)) { msg('error', 'SM4 密钥须为 32 位十六进制字符串'); return; }
    if (mode === 'cbc' && !/^[0-9a-fA-F]{32}$/.test(iv)) { msg('error', 'CBC 模式 IV 须为 32 位十六进制字符串'); return; }
    if (!txt) { msg('error', '请输入待处理内容'); return; }
    try {
      var opts = mode === 'cbc' ? { mode: 'cbc', iv: iv } : undefined;
      var out = action === 'decrypt' ? window.sm4.decrypt(txt.trim(), key, opts) : window.sm4.encrypt(txt, key, opts);
      setVal('gm-out', out);
      msg('ok', action === 'decrypt' ? 'SM4 解密完成' : 'SM4 加密完成');
    } catch (e) {
      msg('error', 'SM4 处理失败：' + e.message);
    }
    return;
  }
  // SM2
  try { await ensureLib('sm2'); } catch (e) { msg('error', 'SM2 库加载失败'); return; }
  if (action === 'genkey') {
    var kp = window.sm2.generateKeyPairHex();
    setVal('gm-sm2-pub', kp.publicKey);
    setVal('gm-sm2-pri', kp.privateKey);
    msg('ok', '已生成 SM2 密钥对');
    return;
  }
  var cMode = parseInt(val('gm-sm2-cmode') || '1', 10);
  var src2 = val('gm-in');
  if (!src2) { msg('error', '请输入内容'); return; }
  try {
    if (action === 'encrypt') {
      var pub = val('gm-sm2-pub').trim();
      if (!pub) { msg('error', '请填写 SM2 公钥（或点击生成密钥）'); return; }
      setVal('gm-out', window.sm2.doEncrypt(src2, pub, cMode));
      msg('ok', 'SM2 加密完成');
    } else {
      var pri = val('gm-sm2-pri').trim();
      if (!pri) { msg('error', '请填写 SM2 私钥'); return; }
      var plain = window.sm2.doDecrypt(src2.trim(), pri, cMode);
      if (!plain && plain !== '') throw new Error('密文或私钥不匹配');
      setVal('gm-out', plain);
      msg('ok', 'SM2 解密完成');
    }
  } catch (e) {
    msg('error', 'SM2 处理失败：' + e.message);
  }
}

/* ==================== 10. RSA 密钥生成 / 加解密 / 签名 ==================== */
async function rsaGenKeys() {
  var bits = parseInt(val('rsa-bits') || '2048', 10);
  var mode = val('rsa-mode') || 'oaep';
  try {
    var alg = mode === 'oaep'
      ? { name: 'RSA-OAEP', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
      : { name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
    var usages = mode === 'oaep' ? ['encrypt', 'decrypt'] : ['sign', 'verify'];
    var kp = await crypto.subtle.generateKey(alg, true, usages);
    var spki = await crypto.subtle.exportKey('spki', kp.publicKey);
    var pkcs8 = await crypto.subtle.exportKey('pkcs8', kp.privateKey);
    setVal('rsa-pub', toPem(spki, 'PUBLIC KEY'));
    setVal('rsa-pri', toPem(pkcs8, 'PRIVATE KEY'));
    msg('ok', 'RSA-' + bits + ' 密钥对生成完成');
  } catch (e) {
    msg('error', '生成密钥失败：' + e.message);
  }
}

async function rsaExec(op) {
  var mode = val('rsa-mode') || 'oaep';
  var pubPem = val('rsa-pub').trim();
  var priPem = val('rsa-pri').trim();
  var text = val('rsa-in');
  if (!text) { msg('error', '请输入内容'); return; }
  try {
    if (op === 'encrypt') {
      if (mode !== 'oaep') { msg('error', '请切换到 RSA-OAEP 模式'); return; }
      if (!pubPem) { msg('error', '请填写公钥 PEM'); return; }
      var key = await crypto.subtle.importKey('spki', fromPem(pubPem), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
      var enc = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, new TextEncoder().encode(text));
      setVal('rsa-out', bufToB64(enc));
      msg('ok', 'RSA 公钥加密完成');
    } else if (op === 'decrypt') {
      if (mode !== 'oaep') { msg('error', '请切换到 RSA-OAEP 模式'); return; }
      if (!priPem) { msg('error', '请填写私钥 PEM'); return; }
      var key2 = await crypto.subtle.importKey('pkcs8', fromPem(priPem), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      var dec = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, key2, b64ToBuf(text));
      setVal('rsa-out', new TextDecoder().decode(dec));
      msg('ok', 'RSA 私钥解密完成');
    } else if (op === 'sign') {
      if (mode !== 'sign') { msg('error', '请切换到 RSASSA 签名模式'); return; }
      if (!priPem) { msg('error', '请填写私钥 PEM'); return; }
      var key3 = await crypto.subtle.importKey('pkcs8', fromPem(priPem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
      var sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key3, new TextEncoder().encode(text));
      setVal('rsa-sig', bufToB64(sig));
      setVal('rsa-out', 'SHA-256 签名(Base64):\n' + bufToB64(sig));
      msg('ok', 'RSA 签名完成');
    } else if (op === 'verify') {
      if (mode !== 'sign') { msg('error', '请切换到 RSASSA 签名模式'); return; }
      if (!pubPem) { msg('error', '请填写公钥 PEM'); return; }
      var sigB64 = val('rsa-sig').trim();
      if (!sigB64) { msg('error', '请填写待验证的 Base64 签名'); return; }
      var key4 = await crypto.subtle.importKey('spki', fromPem(pubPem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      var ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key4, b64ToBuf(sigB64), new TextEncoder().encode(text));
      setVal('rsa-out', ok ? '✔ 验签通过（Signature Valid）' : '✗ 验签失败（Signature Invalid）');
      msg(ok ? 'ok' : 'error', ok ? '验签通过' : '验签失败');
    }
  } catch (e) {
    msg('error', 'RSA 操作失败：' + (e.message || e));
  }
}

/* ==================== 11. Bcrypt ==================== */
async function runBcryptHash() {
  try { await ensureLib('bcryptjs'); } catch (e) { msg('error', 'Bcrypt 库加载失败'); return; }
  var plain = val('bc-plain');
  if (!plain) { msg('error', '请输入明文密码'); return; }
  var rounds = parseInt(val('bc-rounds') || '10', 10);
  var bcrypt = window.dcodeIO.bcrypt;
  $('bc-status').textContent = '计算中（Cost=' + rounds + '）…';
  $('bc-status').style.color = 'var(--warn-ink)';
  bcrypt.hash(plain, rounds, function(err, hash) {
    if (err) { msg('error', '哈希失败：' + err.message); return; }
    setVal('bc-hash', hash);
    setVal('bc-out', 'Cost Rounds : ' + rounds + '\nBcrypt Hash :\n' + hash);
    $('bc-status').textContent = '✔ 已生成 Bcrypt 哈希';
    $('bc-status').style.color = 'var(--ok-ink)';
    msg('ok', 'Bcrypt 哈希已生成');
  });
}

async function runBcryptVerify() {
  try { await ensureLib('bcryptjs'); } catch (e) { msg('error', 'Bcrypt 库加载失败'); return; }
  var plain = val('bc-plain');
  var hash = val('bc-hash').trim();
  if (!plain || !hash) { msg('error', '请同时填写明文与 Bcrypt 哈希'); return; }
  var bcrypt = window.dcodeIO.bcrypt;
  bcrypt.compare(plain, hash, function(err, match) {
    if (err) {
      $('bc-status').textContent = '✗ 哈希格式无效';
      $('bc-status').style.color = 'var(--err-ink)';
      msg('error', '校验出错：' + err.message);
      return;
    }
    $('bc-status').textContent = match ? '✔ 匹配成功（密码正确）' : '✗ 不匹配（密码错误）';
    $('bc-status').style.color = match ? 'var(--ok-ink)' : 'var(--err-ink)';
    setVal('bc-out', '校验结果 : ' + (match ? 'MATCH (true)' : 'MISMATCH (false)') + '\n哈希值   : ' + hash);
    msg(match ? 'ok' : 'error', match ? 'Bcrypt 校验匹配！' : '密码与哈希不匹配');
  });
}

/* ==================== 12. JWT 生成 / 签名 ==================== */
async function runJwtGen() {
  var alg = val('jwtg-alg') || 'HS256';
  var secret = val('jwtg-secret');
  var payloadStr = val('jwtg-payload').trim();
  if (!secret) { msg('error', '请输入签名密钥 Secret'); return; }
  var payloadObj;
  try { payloadObj = JSON.parse(payloadStr); } catch (e) { msg('error', 'Payload JSON 无效：' + e.message); return; }
  var enc = new TextEncoder();
  var h64 = b64urlEncode(enc.encode(JSON.stringify({ alg: alg, typ: 'JWT' })));
  var p64 = b64urlEncode(enc.encode(JSON.stringify(payloadObj)));
  var signingInput = h64 + '.' + p64;
  var sha = alg === 'HS512' ? 'SHA-512' : (alg === 'HS384' ? 'SHA-384' : 'SHA-256');
  try {
    var key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: sha }, false, ['sign']);
    var sig = await crypto.subtle.sign('HMAC', key, enc.encode(signingInput));
    var jwt = signingInput + '.' + b64urlEncode(new Uint8Array(sig));
    setVal('jwtg-out', jwt);
    msg('ok', 'JWT (' + alg + ') 生成成功');
  } catch (e) {
    msg('error', '签名失败：' + e.message);
  }
}

function jwtGenFillExp() {
  var now = Math.floor(Date.now() / 1000);
  var obj;
  try { obj = JSON.parse(val('jwtg-payload') || '{}'); } catch (e) { obj = { sub: '1001', name: 'Sakuga' }; }
  obj.iat = now;
  obj.exp = now + 3600;
  setVal('jwtg-payload', JSON.stringify(obj, null, 2));
  msg('ok', '已填入当前 iat 与 +1h exp');
}

function jwtGenInspect() {
  var token = val('jwtg-out').trim();
  if (!token) { msg('error', '请先生成 JWT'); return; }
  setVal('jwt-in', token);
  showView('jwt');
  decodeJWT();
}

/* ==================== 13. 文件哈希校验 ==================== */
var _fhLastHashes = null;

function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(2) + ' KB';
  return (n / 1048576).toFixed(2) + ' MB';
}

function renderFileHashes() {
  if (!_fhLastHashes) return;
  var upper = $('fh-upper').checked;
  var fmt = function(s) { return upper ? s.toUpperCase() : s.toLowerCase(); };
  var d = _fhLastHashes;
  setVal('fh-out', [
    '文件名   : ' + d.name,
    '文件大小 : ' + formatBytes(d.size) + ' (' + d.size.toLocaleString() + ' bytes)',
    '',
    'MD5      : ' + fmt(d.md5),
    'SHA-1    : ' + fmt(d.sha1),
    'SHA-256  : ' + fmt(d.sha256),
    'SHA-512  : ' + fmt(d.sha512)
  ].join('\n'));
  compareFileHash();
}

function compareFileHash() {
  var el = $('fh-compare');
  var exp = val('fh-expect').trim().toLowerCase();
  if (!_fhLastHashes) {
    el.textContent = '请先选择或拖入文件';
    el.style.color = 'var(--sk-ink)';
    return;
  }
  if (!exp) {
    el.textContent = '✔ 计算完成（可在左侧粘贴期望哈希进行自动比对）';
    el.style.color = 'var(--ok-ink)';
    return;
  }
  var hits = [];
  if (exp === _fhLastHashes.md5) hits.push('MD5');
  if (exp === _fhLastHashes.sha1) hits.push('SHA-1');
  if (exp === _fhLastHashes.sha256) hits.push('SHA-256');
  if (exp === _fhLastHashes.sha512) hits.push('SHA-512');
  if (hits.length) {
    el.textContent = '✔ 校验通过！匹配算法：' + hits.join(' / ');
    el.style.color = 'var(--ok-ink)';
  } else {
    el.textContent = '✗ 与期望哈希不一致！';
    el.style.color = 'var(--err-ink)';
  }
}

async function computeFileHashes(file) {
  if (!file) return;
  try { await ensureLib('crypto-js'); } catch (e) { msg('error', 'MD5 库加载失败'); return; }
  $('fh-compare').textContent = '正在读取并计算哈希…';
  $('fh-compare').style.color = 'var(--warn-ink)';
  var buf = await file.arrayBuffer();
  var u8 = new Uint8Array(buf);
  var md5Hex = CryptoJS.MD5(CryptoJS.lib.WordArray.create(u8)).toString();
  var toHex = function(ab) {
    return Array.from(new Uint8Array(ab)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
  };
  var results = await Promise.all([
    crypto.subtle.digest('SHA-1', buf),
    crypto.subtle.digest('SHA-256', buf),
    crypto.subtle.digest('SHA-512', buf)
  ]);
  _fhLastHashes = {
    name: file.name, size: file.size,
    md5: md5Hex.toLowerCase(),
    sha1: toHex(results[0]),
    sha256: toHex(results[1]),
    sha512: toHex(results[2])
  };
  renderFileHashes();
  msg('ok', '文件哈希计算完成');
}

/* ==================== 14. TOTP 动态码 ==================== */
var _totpTimer = null;

function base32Decode(str) {
  var clean = String(str || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  var alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var bits = 0, value = 0, out = [];
  for (var i = 0; i < clean.length; i++) {
    var idx = alpha.indexOf(clean.charAt(i));
    if (idx < 0) throw new Error('密钥包含非 Base32 字符：' + clean.charAt(i));
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function updateTotp() {
  var codeEl = $('totp-code'), metaEl = $('totp-meta'), fillEl = $('totp-fill');
  if (!codeEl) return;
  var secret = val('totp-secret').trim();
  if (!secret) { codeEl.textContent = '------'; metaEl.textContent = '请输入 Base32 密钥'; return; }
  var digits = parseInt(val('totp-digits') || '6', 10);
  var period = parseInt(val('totp-period') || '30', 10);
  var alg = val('totp-alg') || 'SHA-1';
  try {
    var keyBytes = base32Decode(secret);
    if (!keyBytes.length) throw new Error('密钥为空');
    var nowSec = Math.floor(Date.now() / 1000);
    var counter = Math.floor(nowSec / period);
    var rem = period - (nowSec % period);
    var cntBuf = new ArrayBuffer(8);
    var dv = new DataView(cntBuf);
    dv.setUint32(0, Math.floor(counter / 0x100000000));
    dv.setUint32(4, counter >>> 0);
    var cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: alg }, false, ['sign']);
    var hmac = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, cntBuf));
    var off = hmac[hmac.length - 1] & 0x0f;
    var binCode = ((hmac[off] & 0x7f) << 24) | ((hmac[off + 1] & 0xff) << 16) | ((hmac[off + 2] & 0xff) << 8) | (hmac[off + 3] & 0xff);
    var mod = Math.pow(10, digits);
    var otp = String(binCode % mod).padStart(digits, '0');
    codeEl.textContent = otp;
    metaEl.textContent = '点击复制 · 剩余 ' + rem + ' 秒刷新（' + alg + ' / ' + period + 's）';
    fillEl.style.width = ((rem / period) * 100).toFixed(1) + '%';
    fillEl.classList.toggle('warn', rem <= 5);
    var acc = encodeURIComponent(val('totp-account').trim() || 'Sakuga:user');
    setVal('totp-uri', 'otpauth://totp/' + acc + '?secret=' + secret.toUpperCase().replace(/\s+/g, '') + '&algorithm=' + alg.replace('-', '') + '&digits=' + digits + '&period=' + period);
  } catch (e) {
    codeEl.textContent = 'ERROR';
    metaEl.textContent = e.message;
  }
}

function totpRandomSecret() {
  var alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  var arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  setVal('totp-secret', Array.from(arr).map(function(b) { return alpha.charAt(b % 32); }).join(''));
  updateTotp();
  msg('ok', '已生成随机 Base32 密钥');
}

function copyTotpCode() {
  var code = $('totp-code').textContent.trim();
  if (!/^\d+$/.test(code)) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(function() { msg('ok', '已复制验证码：' + code); });
  } else {
    msg('ok', '验证码：' + code);
  }
}

/* ==================== 注册工具包 ==================== */
window._tbCrypto = {
  runGmAction, rsaGenKeys, rsaExec,
  runBcryptHash, runBcryptVerify,
  runJwtGen, jwtGenFillExp, jwtGenInspect,
  renderFileHashes, compareFileHash, computeFileHashes,
  updateTotp, totpRandomSecret, copyTotpCode
};

window.registerToolPack([
  {
    cat: '哈希与安全', id: 'gm', name: '国密 SM2/SM3/SM4', icon: '国',
    desc: '国密 SM3 摘要 / SM4 加解密 / SM2 非对称', libs: ['sm2', 'sm3', 'sm4'],
    html:
      '<div class="title-row"><div class="badge">国</div><h2>国密 SM2 / SM3 / SM4</h2></div>' +
      '<p class="tool-desc">支持国密标准 SM3 杂凑摘要、SM4 对称加解密（ECB/CBC）、SM2 椭圆曲线密钥生成与加解密。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbCrypto.runGmAction(\'encrypt\')">执行 / 加密 / 摘要</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="gm-dec-btn" onclick="_tbCrypto.runGmAction(\'decrypt\')">解密</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="gm-key-btn" onclick="_tbCrypto.runGmAction(\'genkey\')">生成密钥</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'gm-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'gm-in\',\'gm-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">算法与输入</span><span class="hint">纯前端运算</span></div>' +
          '<div class="curl-form">' +
            '<div class="field"><label>国密算法</label>' +
              '<sakuga-tabs id="gm-algo" label="国密算法">' +
                '<option value="sm3" selected>SM3 摘要</option>' +
                '<option value="sm4">SM4 对称</option>' +
                '<option value="sm2">SM2 非对称</option>' +
              '</sakuga-tabs>' +
            '</div>' +
            '<div id="gm-sm4-opts" style="display:none">' +
              '<div class="kv-row">' +
                '<div class="field"><label>SM4 模式</label><sakuga-select id="gm-sm4-mode"><option value="ecb" selected>ECB</option><option value="cbc">CBC</option></sakuga-select></div>' +
                '<div class="field" style="flex:2"><label>密钥 Key（32 位 Hex）</label><sakuga-input id="gm-sm4-key" value="0123456789abcdeffedcba9876543210"></sakuga-input></div>' +
              '</div>' +
              '<div class="field" style="margin-top:8px"><label>IV（CBC 需 32 位 Hex）</label><sakuga-input id="gm-sm4-iv" value="0123456789abcdeffedcba9876543210"></sakuga-input></div>' +
            '</div>' +
            '<div id="gm-sm2-opts" style="display:none">' +
              '<div class="field"><label>密文模式</label><sakuga-select id="gm-sm2-cmode"><option value="1" selected>C1C3C2（国密新标准）</option><option value="0">C1C2C3</option></sakuga-select></div>' +
              '<div class="field" style="margin-top:8px"><label>公钥 Public Key (Hex)</label><sakuga-input id="gm-sm2-pub" placeholder="点击上方 生成密钥 自动填入"></sakuga-input></div>' +
              '<div class="field" style="margin-top:8px"><label>私钥 Private Key (Hex)</label><sakuga-input id="gm-sm2-pri" placeholder="点击上方 生成密钥 自动填入"></sakuga-input></div>' +
            '</div>' +
            '<div class="field"><label>输入文本 / 密文</label></div>' +
            '<textarea class="io" id="gm-in" style="min-height:110px" spellcheck="false" placeholder="输入待加密、解密或计算 SM3 摘要的内容…"></textarea>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">输出 OUTPUT</span><span class="hint">结果（只读）</span></div>' +
          '<textarea class="io io--out" id="gm-out" readonly spellcheck="false" placeholder="运算结果…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      var sync = function(m) {
        $('gm-sm4-opts').style.display = m === 'sm4' ? '' : 'none';
        $('gm-sm2-opts').style.display = m === 'sm2' ? '' : 'none';
        $('gm-dec-btn').style.display = m === 'sm3' ? 'none' : '';
        $('gm-key-btn').style.display = m === 'sm3' ? 'none' : '';
      };
      sync('sm3');
      $('gm-algo').addEventListener('change', function(e) { sync(e.detail.value); });
    }
  },
  {
    cat: '哈希与安全', id: 'rsa', name: 'RSA 密钥 / 加解密', icon: '钥',
    desc: '生成 PEM 密钥对、RSA-OAEP 加解密与签名验签',
    html:
      '<div class="title-row"><div class="badge">钥</div><h2>RSA 密钥 / 加解密 / 签名</h2></div>' +
      '<p class="tool-desc">基于浏览器原生 Web Crypto API，支持生成标准 PEM 密钥对、RSA-OAEP 加密解密及 RSASSA 签名验签。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="rsa-bits" size="toolbar"><option value="2048" selected>2048 bit</option><option value="4096">4096 bit</option></sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbCrypto.rsaGenKeys()">生成 PEM 密钥对</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="rsa-btn-enc" onclick="_tbCrypto.rsaExec(\'encrypt\')">公钥加密</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="rsa-btn-dec" onclick="_tbCrypto.rsaExec(\'decrypt\')">私钥解密</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="rsa-btn-sign" style="display:none" onclick="_tbCrypto.rsaExec(\'sign\')">私钥签名</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" id="rsa-btn-ver" style="display:none" onclick="_tbCrypto.rsaExec(\'verify\')">公钥验签</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'rsa-out\')">复制结果</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">密钥与输入</span><span class="hint">PEM 格式</span></div>' +
          '<div class="curl-form">' +
            '<div class="field"><label>用途模式</label>' +
              '<sakuga-tabs id="rsa-mode" label="模式"><option value="oaep" selected>RSA-OAEP 加解密</option><option value="sign">RSASSA 签名验签</option></sakuga-tabs>' +
            '</div>' +
            '<div class="field"><label>公钥 Public Key (SPKI PEM)</label><textarea class="io" id="rsa-pub" spellcheck="false" placeholder="-----BEGIN PUBLIC KEY-----"></textarea></div>' +
            '<div class="field"><label>私钥 Private Key (PKCS#8 PEM)</label><textarea class="io" id="rsa-pri" spellcheck="false" placeholder="-----BEGIN PRIVATE KEY-----"></textarea></div>' +
            '<div class="field" id="rsa-sig-field" style="display:none"><label>签名 Base64（验签时填写）</label><sakuga-input id="rsa-sig" placeholder="粘贴 Base64 签名…"></sakuga-input></div>' +
            '<div class="field"><label>明文 / 密文 (Base64)</label><textarea class="io" id="rsa-in" spellcheck="false" placeholder="输入原文或 Base64 密文…"></textarea></div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">输出 OUTPUT</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="rsa-out" readonly spellcheck="false" placeholder="加密 / 解密 / 验签结果…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      $('rsa-mode').addEventListener('change', function(e) {
        var isSign = e.detail.value === 'sign';
        $('rsa-btn-enc').style.display = isSign ? 'none' : '';
        $('rsa-btn-dec').style.display = isSign ? 'none' : '';
        $('rsa-btn-sign').style.display = isSign ? '' : 'none';
        $('rsa-btn-ver').style.display = isSign ? '' : 'none';
        $('rsa-sig-field').style.display = isSign ? '' : 'none';
      });
    }
  },
  {
    cat: '哈希与安全', id: 'bcrypt', name: 'Bcrypt 哈希校验', icon: 'Bc',
    desc: '生成 Bcrypt 密码哈希与明文比对校验', libs: ['bcryptjs'],
    html:
      '<div class="title-row"><div class="badge">Bc</div><h2>Bcrypt 哈希与校验</h2></div>' +
      '<p class="tool-desc">后端密码存储常用算法（带随机盐），支持自定义 Cost 轮次生成哈希与明文校验。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="bc-rounds" size="toolbar">' +
          '<option value="4">Cost = 4 (极快)</option>' +
          '<option value="6">Cost = 6</option>' +
          '<option value="8">Cost = 8</option>' +
          '<option value="10" selected>Cost = 10 (推荐)</option>' +
          '<option value="12">Cost = 12 (慢)</option>' +
        '</sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbCrypto.runBcryptHash()">生成哈希</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbCrypto.runBcryptVerify()">校验匹配</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'bc-hash\')">复制哈希</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'bc-plain\',\'bc-hash\');setVal(\'bc-out\',\'\');$(\'bc-status\').textContent=\'等待操作\'">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">输入 INPUT</span><span class="hint">明文 + 哈希</span></div>' +
          '<div class="field"><label>明文密码</label><sakuga-input id="bc-plain" placeholder="输入密码…"></sakuga-input></div>' +
          '<div class="field"><label>Bcrypt 哈希（生成后自动填入，或手动粘贴用于校验）</label><sakuga-input id="bc-hash" placeholder="$2a$10$..."></sakuga-input></div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">结果 OUTPUT</span><span class="hint">状态</span></div>' +
          '<div class="re-status" id="bc-status">等待操作</div>' +
          '<textarea class="io io--out" id="bc-out" readonly spellcheck="false" placeholder="哈希详情…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '哈希与安全', id: 'jwtgen', name: 'JWT 生成 / 签名', icon: '签',
    desc: '使用 HS256/384/512 签名生成 JWT',
    html:
      '<div class="title-row"><div class="badge">签</div><h2>JWT 生成与签名</h2></div>' +
      '<p class="tool-desc">原生 Web Crypto HMAC 签名，支持 HS256 / HS384 / HS512，生成后可一键跳转到 JWT 解析器查验。</p>' +
      '<div class="toolbar">' +
        '<sakuga-select id="jwtg-alg" size="toolbar"><option value="HS256" selected>HS256</option><option value="HS384">HS384</option><option value="HS512">HS512</option></sakuga-select>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbCrypto.runJwtGen()">签名生成</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbCrypto.jwtGenFillExp()">填入 +1h 过期</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbCrypto.jwtGenInspect()">去 JWT 解析查看</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'jwtg-out\')">复制 JWT</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="setVal(\'jwtg-out\',\'\');msg(\'ok\',\'已清空\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">Payload 与密钥</span><span class="hint">JSON</span></div>' +
          '<div class="field"><label>HMAC 密钥 Secret</label><sakuga-input id="jwtg-secret" value="my-secret-key"></sakuga-input></div>' +
          '<div class="field"><label>Payload (JSON)</label></div>' +
          '<textarea class="io" id="jwtg-payload" spellcheck="false"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">JWT Token</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="jwtg-out" readonly spellcheck="false" placeholder="生成的 JWT 将显示在这里…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      var now = Math.floor(Date.now() / 1000);
      setVal('jwtg-payload', JSON.stringify({ sub: '1001', name: 'Sakuga', role: 'admin', iat: now, exp: now + 3600 }, null, 2));
    }
  },
  {
    cat: '哈希与安全', id: 'filehash', name: '文件哈希校验', icon: '校',
    desc: '本地计算文件 MD5 / SHA1 / SHA256 / SHA512', libs: ['crypto-js'],
    html:
      '<div class="title-row"><div class="badge">校</div><h2>文件哈希校验</h2></div>' +
      '<p class="tool-desc">拖入或选择本地文件，一次性计算 MD5 / SHA-1 / SHA-256 / SHA-512，支持粘贴期望哈希自动比对。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="$(\'fh-file\').click()">选择文件</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'fh-out\')">复制全部结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="$(\'fh-file\').value=\'\';setVal(\'fh-expect\',\'\');setVal(\'fh-out\',\'\');$(\'fh-compare\').textContent=\'等待选择文件\';$(\'fh-compare\').style.color=\'var(--sk-ink)\'">清空</sakuga-button>' +
      '</div>' +
      '<input type="file" id="fh-file" style="display:none">' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">文件与比对</span><span class="hint">纯本地读取</span></div>' +
          '<div class="drop-zone" id="fh-drop">' +
            '<div class="dz-title">点击选择或拖拽文件到这里</div>' +
            '<div class="dz-sub">文件不会上传服务器，完全在浏览器内存中计算</div>' +
          '</div>' +
          '<div class="field" style="margin-top:12px"><label>期望哈希（可选，自动匹配 MD5/SHA）</label><sakuga-input id="fh-expect" placeholder="粘贴安装包官网提供的校验和…"></sakuga-input></div>' +
          '<div class="field"><sakuga-checkbox id="fh-upper">大写十六进制输出</sakuga-checkbox></div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">校验摘要</span><span class="hint">只读</span></div>' +
          '<div class="re-status" id="fh-compare">等待选择文件</div>' +
          '<textarea class="io io--out" id="fh-out" readonly spellcheck="false" placeholder="MD5 / SHA-1 / SHA-256 / SHA-512…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      var dz = $('fh-drop'), fi = $('fh-file');
      dz.addEventListener('click', function() { fi.click(); });
      dz.addEventListener('dragover', function(e) { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', function() { dz.classList.remove('dragover'); });
      dz.addEventListener('drop', function(e) {
        e.preventDefault(); dz.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files[0]) computeFileHashes(e.dataTransfer.files[0]);
      });
      fi.addEventListener('change', function() { if (fi.files[0]) computeFileHashes(fi.files[0]); });
      $('fh-expect').addEventListener('input', compareFileHash);
      $('fh-upper').addEventListener('change', renderFileHashes);
    }
  },
  {
    cat: '哈希与安全', id: 'totp', name: 'TOTP 动态码', icon: '盾',
    desc: '2FA 双因素认证动态验证码（带倒计时）',
    html:
      '<div class="title-row"><div class="badge">盾</div><h2>TOTP 动态验证码</h2></div>' +
      '<p class="tool-desc">兼容 Google Authenticator / GitHub 2FA（RFC 6238），实时计算 6/8 位动态码与 otpauth URI。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbCrypto.updateTotp()">立即刷新</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbCrypto.totpRandomSecret()">随机 Base32 密钥</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="_tbCrypto.copyTotpCode()">复制验证码</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'totp-uri\')">复制 otpauth URI</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">密钥与参数</span><span class="hint">RFC 6238</span></div>' +
          '<div class="field"><label>Base32 密钥 Secret</label><sakuga-input id="totp-secret" value="JBSWY3DPEHPK3PXP" placeholder="JBSWY3DPEHPK3PXP"></sakuga-input></div>' +
          '<div class="field"><label>账号标识（仅用于生成 URI）</label><sakuga-input id="totp-account" value="Sakuga:admin@example.com"></sakuga-input></div>' +
          '<div class="kv-row">' +
            '<div class="field"><label>位数</label><sakuga-select id="totp-digits"><option value="6" selected>6 位</option><option value="8">8 位</option></sakuga-select></div>' +
            '<div class="field"><label>周期</label><sakuga-select id="totp-period"><option value="30" selected>30 秒</option><option value="60">60 秒</option></sakuga-select></div>' +
            '<div class="field"><label>算法</label><sakuga-select id="totp-alg"><option value="SHA-1" selected>SHA-1</option><option value="SHA-256">SHA-256</option><option value="SHA-512">SHA-512</option></sakuga-select></div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">实时验证码</span><span class="hint">点击卡片复制</span></div>' +
          '<div class="totp-card" onclick="_tbCrypto.copyTotpCode()">' +
            '<div class="totp-code" id="totp-code">------</div>' +
            '<div class="totp-bar"><div class="totp-fill" id="totp-fill"></div></div>' +
            '<div class="totp-meta" id="totp-meta">计算中…</div>' +
          '</div>' +
          '<div class="field" style="margin-top:12px"><label>otpauth URI</label><sakuga-input id="totp-uri" readonly></sakuga-input></div>' +
        '</div>' +
      '</div>',
    onMount: function() {
      ['totp-secret', 'totp-account'].forEach(function(id) { $(id).addEventListener('input', updateTotp); });
      ['totp-digits', 'totp-period', 'totp-alg'].forEach(function(id) { $(id).addEventListener('change', updateTotp); });
    },
    onEnter: function() {
      if (_totpTimer) clearInterval(_totpTimer);
      updateTotp();
      _totpTimer = setInterval(updateTotp, 1000);
    },
    onLeave: function() {
      if (_totpTimer) { clearInterval(_totpTimer); _totpTimer = null; }
    }
  }
]);
})();
