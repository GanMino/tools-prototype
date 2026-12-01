// 前端与设计工具包（4 个）：
// imgcomp, cssgen, cssunit, uaparse
(() => {
'use strict';

/* ==================== 21. 图片压缩 / 转格式 ==================== */
var _icFile = null, _icBlobUrl = null, _icExt = 'webp';

function runImageCompress() {
  if (!_icFile) { msg('error', '请先选择一张图片'); return; }
  var mime = val('ic-fmt') || 'image/webp';
  var q = parseFloat($('ic-q').value || '0.8');
  var maxW = parseInt(val('ic-maxw'), 10);
  _icExt = mime === 'image/jpeg' ? 'jpg' : (mime === 'image/png' ? 'png' : 'webp');

  var reader = new FileReader();
  reader.onload = function(ev) {
    var img = new Image();
    img.onload = function() {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      var outW = w, outH = h;
      if (!isNaN(maxW) && maxW > 0 && w > maxW) {
        outW = maxW;
        outH = Math.max(1, Math.round(h * (maxW / w)));
      }
      var canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      var ctx = canvas.getContext('2d');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
      }
      ctx.drawImage(img, 0, 0, outW, outH);
      canvas.toBlob(function(blob) {
        if (!blob) { msg('error', '当前浏览器不支持该导出格式'); return; }
        if (_icBlobUrl) URL.revokeObjectURL(_icBlobUrl);
        _icBlobUrl = URL.createObjectURL(blob);
        var prev = $('ic-preview');
        prev.src = _icBlobUrl;
        prev.style.display = 'block';
        var origKB = (_icFile.size / 1024).toFixed(1);
        var newKB = (blob.size / 1024).toFixed(1);
        var ratio = _icFile.size > 0 ? (((_icFile.size - blob.size) / _icFile.size) * 100).toFixed(1) : '0.0';
        $('ic-stats').innerHTML = [
          ['原图尺寸 / 体积', w + '×' + h + ' · ' + origKB + ' KB'],
          ['输出尺寸 / 体积', outW + '×' + outH + ' · ' + newKB + ' KB'],
          ['体积变化', (Number(ratio) >= 0 ? '↓ 压缩 ' + ratio + '%' : '↑ 增大 ' + Math.abs(ratio) + '%')],
          ['输出格式', mime + ' (Q=' + q + ')']
        ].map(function(kv) {
          return '<div class="stat-item"><div class="stat-k">' + kv[0] + '</div><div class="stat-v">' + kv[1] + '</div></div>';
        }).join('');
        msg('ok', '图片压缩完成（' + newKB + ' KB）');
      }, mime, q);
    };
    img.onerror = function() { msg('error', '无法解码该图片'); };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(_icFile);
}

function downloadCompressedImg() {
  if (!_icBlobUrl) { msg('error', '请先压缩图片'); return; }
  var a = document.createElement('a');
  var base = (_icFile && _icFile.name ? _icFile.name.replace(/\.[^.]+$/, '') : 'compressed');
  a.href = _icBlobUrl;
  a.download = base + '.' + _icExt;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  msg('ok', '已开始下载 ' + a.download);
}

/* ==================== 22. CSS 渐变 / 阴影生成 ==================== */
function hexToRgba(hex, alpha) {
  var h = String(hex || '#000000').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var r = parseInt(h.slice(0, 2), 16) || 0;
  var g = parseInt(h.slice(2, 4), 16) || 0;
  var b = parseInt(h.slice(4, 6), 16) || 0;
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
}

function renderCssGen() {
  var mode = val('cg-mode') || 'grad';
  if (mode === 'grad') {
    var type = val('cg-gtype') || 'linear';
    var ang = $('cg-angle').value;
    $('cg-angle-val').textContent = ang + '°';
    var c1 = $('cg-c1').value, c2 = $('cg-c2').value, c3 = $('cg-c3').value;
    var use3 = $('cg-use3').checked;
    var stops = use3 ? (c1 + ' 0%, ' + c2 + ' 50%, ' + c3 + ' 100%') : (c1 + ' 0%, ' + c2 + ' 100%');
    var bg = type === 'radial'
      ? ('radial-gradient(circle at center, ' + stops + ')')
      : ('linear-gradient(' + ang + 'deg, ' + stops + ')');
    var box = $('cg-grad-box');
    box.style.display = 'grid';
    box.style.background = bg;
    $('cg-shadow-box').style.display = 'none';
    setVal('cg-out', 'background: ' + bg + ';');
  } else {
    var x = $('cg-sx').value, y = $('cg-sy').value, bl = $('cg-sblur').value, sp = $('cg-sspread').value;
    var alpha = $('cg-salpha').value;
    $('cg-sx-val').textContent = x + 'px';
    $('cg-sy-val').textContent = y + 'px';
    $('cg-sblur-val').textContent = bl + 'px';
    $('cg-sspread-val').textContent = sp + 'px';
    $('cg-salpha-val').textContent = alpha;
    var col = hexToRgba($('cg-scol').value, alpha);
    var inset = $('cg-sinset').checked ? 'inset ' : '';
    var sh = inset + x + 'px ' + y + 'px ' + bl + 'px ' + sp + 'px ' + col;
    $('cg-grad-box').style.display = 'none';
    var sb = $('cg-shadow-box');
    sb.style.display = 'grid';
    sb.style.boxShadow = sh;
    setVal('cg-out', 'box-shadow: ' + sh + ';');
  }
}

function applyCssPreset(name) {
  if (name === 'sakugaGrad') {
    $('cg-mode').value = 'grad';
    $('cg-grad-panel').style.display = '';
    $('cg-shadow-panel').style.display = 'none';
    $('cg-angle').value = 135; $('cg-c1').value = '#8f8df7'; $('cg-c2').value = '#ff5fa8'; $('cg-use3').checked = false;
  } else if (name === 'sunset') {
    $('cg-mode').value = 'grad';
    $('cg-grad-panel').style.display = '';
    $('cg-shadow-panel').style.display = 'none';
    $('cg-angle').value = 120; $('cg-c1').value = '#ff7b54'; $('cg-c2').value = '#ffb26b'; $('cg-c3').value = '#ffd56b'; $('cg-use3').checked = true;
  } else if (name === 'sakugaShadow') {
    $('cg-mode').value = 'shadow';
    $('cg-grad-panel').style.display = 'none';
    $('cg-shadow-panel').style.display = '';
    $('cg-sx').value = 6; $('cg-sy').value = 7; $('cg-sblur').value = 0; $('cg-sspread').value = 0; $('cg-scol').value = '#b8b3ff'; $('cg-salpha').value = 1; $('cg-sinset').checked = false;
  }
  renderCssGen();
  msg('ok', '已应用预设样式');
}

/* ==================== 23. px ↔ rem / vw ==================== */
function runCssUnit(op) {
  var base = parseFloat(val('cu-base') || '16');
  var vw = parseFloat(val('cu-vw') || '375');
  var prec = parseInt(val('cu-prec') || '4', 10);
  if (isNaN(base) || base <= 0 || isNaN(vw) || vw <= 0) { msg('error', '基准字号与视口宽度须大于 0'); return; }
  if (isNaN(prec) || prec < 0 || prec > 8) prec = 4;
  var round = function(n) { return Number(n.toFixed(prec)).toString(); };

  if (op === 'table') {
    var list = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 100, 120, 200, 375];
    var lines = ['基准: 1rem = ' + base + 'px | 100vw = ' + vw + 'px', ''];
    list.forEach(function(px) {
      lines.push((px + 'px').padEnd(8, ' ') + ' = ' + (round(px / base) + 'rem').padEnd(11, ' ') + ' = ' + round((px / vw) * 100) + 'vw');
    });
    setVal('cu-out', lines.join('\n'));
    msg('ok', '对照表已生成');
    return;
  }

  var src = val('cu-in');
  if (!src.trim()) { msg('error', '请输入数值或 CSS 代码'); return; }
  // Pure number shortcut
  if (/^-?\d+(?:\.\d+)?$/.test(src.trim())) {
    var num = parseFloat(src.trim());
    if (op === 'px2rem') setVal('cu-out', round(num / base) + 'rem');
    else if (op === 'px2vw') setVal('cu-out', round((num / vw) * 100) + 'vw');
    else setVal('cu-out', round(num * base) + 'px');
    msg('ok', '换算完成');
    return;
  }

  var out = src;
  if (op === 'px2rem') {
    out = src.replace(/(-?\d+(?:\.\d+)?)px\b/gi, function(_, n) {
      var v = parseFloat(n);
      return v === 0 ? '0' : (round(v / base) + 'rem');
    });
  } else if (op === 'px2vw') {
    out = src.replace(/(-?\d+(?:\.\d+)?)px\b/gi, function(_, n) {
      var v = parseFloat(n);
      return v === 0 ? '0' : (round((v / vw) * 100) + 'vw');
    });
  } else if (op === 'rem2px') {
    out = src.replace(/(-?\d+(?:\.\d+)?)rem\b/gi, function(_, n) {
      var v = parseFloat(n);
      return v === 0 ? '0' : (round(v * base) + 'px');
    });
  }
  setVal('cu-out', out);
  msg('ok', 'CSS 单位批量替换完成');
}

/* ==================== 24. User-Agent 解析 ==================== */
async function runUaParse() {
  try { await ensureLib('ua-parser-js'); } catch (e) { msg('error', 'UA 解析库加载失败'); return; }
  var ua = val('ua-in').trim();
  if (!ua) { msg('error', '请输入 User-Agent 字符串'); return; }
  var res = new window.UAParser(ua).getResult();
  var fmtVer = function(o) { return (o && o.name) ? (o.name + (o.version ? ' ' + o.version : '')) : '未识别'; };
  var dev = res.device && (res.device.vendor || res.device.model || res.device.type)
    ? [res.device.vendor, res.device.model, res.device.type].filter(Boolean).join(' ')
    : 'Desktop / PC';
  $('ua-grid').innerHTML = [
    ['浏览器 Browser', fmtVer(res.browser)],
    ['渲染内核 Engine', fmtVer(res.engine)],
    ['操作系统 OS', fmtVer(res.os)],
    ['设备 Device', dev],
    ['CPU 架构', (res.cpu && res.cpu.architecture) || '未知']
  ].map(function(kv) {
    return '<div class="stat-item"><div class="stat-k">' + kv[0] + '</div><div class="stat-v">' + kv[1] + '</div></div>';
  }).join('');
  setVal('ua-out', JSON.stringify(res, null, 2));
  msg('ok', 'User-Agent 解析完成');
}

/* ==================== 注册工具包 ==================== */
window._tbFrontend = {
  runImageCompress, downloadCompressedImg,
  renderCssGen, applyCssPreset, runCssUnit, runUaParse
};

window.registerToolPack([
  {
    cat: '前端与设计', id: 'imgcomp', name: '图片压缩 / 转格式', icon: '压',
    desc: 'PNG / JPG / WebP 本地压缩、缩放与格式转换',
    html:
      '<div class="title-row"><div class="badge">压</div><h2>图片压缩 / 格式转换</h2></div>' +
      '<p class="tool-desc">基于 HTML5 Canvas 纯本地处理，支持调整质量、限制最大宽度，以及 PNG / JPEG / WebP 互转。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="$(\'ic-file\').click()">选择图片</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.runImageCompress()">重新压缩</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="_tbFrontend.downloadCompressedImg()">下载结果</sakuga-button>' +
      '</div>' +
      '<input type="file" id="ic-file" accept="image/*" style="display:none">' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">上传与参数</span><span class="hint">本地处理</span></div>' +
          '<div class="curl-form">' +
            '<div class="drop-zone" id="ic-drop"><div class="dz-title">点击或拖拽图片到这里</div><div class="dz-sub">支持 PNG / JPEG / WebP / GIF / SVG</div></div>' +
            '<div class="kv-row">' +
              '<div class="field"><label>输出格式</label><sakuga-select id="ic-fmt"><option value="image/webp" selected>WebP (体积最小)</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG (无损透明)</option></sakuga-select></div>' +
              '<div class="field"><label>最大宽度 px（留空不缩放）</label><sakuga-input id="ic-maxw" placeholder="如 1920" inputmode="numeric"></sakuga-input></div>' +
            '</div>' +
            '<div class="field"><label>压缩质量（JPEG / WebP 有效）</label>' +
              '<div class="range-row"><input class="sk-range" type="range" id="ic-q" min="0.1" max="1" step="0.05" value="0.8"><span class="range-val" id="ic-q-val">0.80</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">压缩结果</span><span class="hint">对比预览</span></div>' +
          '<div class="stat-grid" id="ic-stats" style="margin-bottom:10px"></div>' +
          '<div style="flex:1;min-height:0;overflow:auto;display:flex;align-items:center;justify-content:center">' +
            '<img class="img-preview" id="ic-preview" alt="压缩预览">' +
          '</div>' +
        '</div>' +
      '</div>',
    onMount: function() {
      var dz = $('ic-drop'), fi = $('ic-file');
      dz.addEventListener('click', function() { fi.click(); });
      dz.addEventListener('dragover', function(e) { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', function() { dz.classList.remove('dragover'); });
      dz.addEventListener('drop', function(e) {
        e.preventDefault(); dz.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files[0]) { _icFile = e.dataTransfer.files[0]; runImageCompress(); }
      });
      fi.addEventListener('change', function() { if (fi.files[0]) { _icFile = fi.files[0]; runImageCompress(); } });
      $('ic-q').addEventListener('input', function() { $('ic-q-val').textContent = Number(this.value).toFixed(2); });
      $('ic-q').addEventListener('change', function() { if (_icFile) runImageCompress(); });
      $('ic-fmt').addEventListener('change', function() { if (_icFile) runImageCompress(); });
    }
  },
  {
    cat: '前端与设计', id: 'cssgen', name: 'CSS 渐变 / 阴影', icon: '渐',
    desc: '可视化生成 linear/radial 渐变与 box-shadow',
    html:
      '<div class="title-row"><div class="badge">渐</div><h2>CSS 渐变 / 阴影生成器</h2></div>' +
      '<p class="tool-desc">实时可视化调节渐变色标或阴影模糊/偏移参数，一键复制 CSS 代码。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.applyCssPreset(\'sakugaGrad\')">Sakuga 粉紫渐变</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.applyCssPreset(\'sunset\')">落日三色渐变</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.applyCssPreset(\'sakugaShadow\')">Sakuga 硬阴影</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'cg-out\')">复制 CSS</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">调参面板</span><span class="hint">实时预览</span></div>' +
          '<div class="curl-form">' +
            '<div class="field"><label>生成模式</label>' +
              '<sakuga-tabs id="cg-mode" label="模式"><option value="grad" selected>背景渐变 Gradient</option><option value="shadow">盒子阴影 Box-Shadow</option></sakuga-tabs>' +
            '</div>' +
            '<div id="cg-grad-panel">' +
              '<div class="field"><label>渐变类型</label><sakuga-select id="cg-gtype"><option value="linear" selected>线性渐变 linear-gradient</option><option value="radial">径向渐变 radial-gradient</option></sakuga-select></div>' +
              '<div class="field"><label>渐变角度</label><div class="range-row"><input class="sk-range" type="range" id="cg-angle" min="0" max="360" value="135"><span class="range-val" id="cg-angle-val">135°</span></div></div>' +
              '<div class="kv-row">' +
                '<div class="field"><label>起点色</label><input type="color" id="cg-c1" value="#8f8df7"></div>' +
                '<div class="field"><label>终点/中点色</label><input type="color" id="cg-c2" value="#ff5fa8"></div>' +
                '<div class="field"><label>第三色</label><input type="color" id="cg-c3" value="#ffd166"></div>' +
              '</div>' +
              '<div style="margin-top:8px"><sakuga-checkbox id="cg-use3">启用三色渐变</sakuga-checkbox></div>' +
            '</div>' +
            '<div id="cg-shadow-panel" style="display:none">' +
              '<div class="field"><label>水平偏移 X</label><div class="range-row"><input class="sk-range" type="range" id="cg-sx" min="-40" max="40" value="6"><span class="range-val" id="cg-sx-val">6px</span></div></div>' +
              '<div class="field"><label>垂直偏移 Y</label><div class="range-row"><input class="sk-range" type="range" id="cg-sy" min="-40" max="40" value="7"><span class="range-val" id="cg-sy-val">7px</span></div></div>' +
              '<div class="field"><label>模糊半径 Blur</label><div class="range-row"><input class="sk-range" type="range" id="cg-sblur" min="0" max="60" value="16"><span class="range-val" id="cg-sblur-val">16px</span></div></div>' +
              '<div class="field"><label>扩展半径 Spread</label><div class="range-row"><input class="sk-range" type="range" id="cg-sspread" min="-20" max="30" value="0"><span class="range-val" id="cg-sspread-val">0px</span></div></div>' +
              '<div class="kv-row">' +
                '<div class="field"><label>阴影颜色</label><input type="color" id="cg-scol" value="#1d1a4a"></div>' +
                '<div class="field"><label>不透明度</label><div class="range-row"><input class="sk-range" type="range" id="cg-salpha" min="0" max="1" step="0.05" value="0.25"><span class="range-val" id="cg-salpha-val">0.25</span></div></div>' +
              '</div>' +
              '<div style="margin-top:8px"><sakuga-checkbox id="cg-sinset">内阴影 inset</sakuga-checkbox></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">效果与代码</span><span class="hint">实时更新</span></div>' +
          '<div class="css-preview-wrap">' +
            '<div class="css-preview" id="cg-grad-box" style="color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.35)">Gradient Preview</div>' +
            '<div class="css-shadow-box" id="cg-shadow-box" style="display:none">Box Shadow</div>' +
          '</div>' +
          '<textarea class="io io--out io--sm" id="cg-out" readonly spellcheck="false"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      $('cg-mode').addEventListener('change', function(e) {
        var isSh = e.detail.value === 'shadow';
        $('cg-grad-panel').style.display = isSh ? 'none' : '';
        $('cg-shadow-panel').style.display = isSh ? '' : 'none';
        renderCssGen();
      });
      ['cg-angle','cg-c1','cg-c2','cg-c3','cg-sx','cg-sy','cg-sblur','cg-sspread','cg-scol','cg-salpha'].forEach(function(id) {
        $(id).addEventListener('input', renderCssGen);
      });
      ['cg-gtype','cg-use3','cg-sinset'].forEach(function(id) {
        $(id).addEventListener('change', renderCssGen);
      });
      renderCssGen();
    }
  },
  {
    cat: '前端与设计', id: 'cssunit', name: 'px ↔ rem / vw', icon: '尺',
    desc: '按根字号或设计稿宽度批量换算 CSS 单位',
    html:
      '<div class="title-row"><div class="badge">尺</div><h2>px ↔ rem / vw 单位换算</h2></div>' +
      '<p class="tool-desc">支持输入单个数字或粘贴整段 CSS 代码，一键批量将 px 换算为 rem / vw（或反向换算）。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbFrontend.runCssUnit(\'px2rem\')">px → rem</sakuga-button>' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbFrontend.runCssUnit(\'px2vw\')">px → vw</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.runCssUnit(\'rem2px\')">rem → px</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="_tbFrontend.runCssUnit(\'table\')">速查对照表</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'cu-out\')">复制结果</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="clearBoth(\'cu-in\',\'cu-out\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">基准与输入</span><span class="hint">数字或CSS源码</span></div>' +
          '<div class="kv-row" style="margin-bottom:10px">' +
            '<div class="field"><label>根字号 (1rem = px)</label><sakuga-input id="cu-base" value="16" inputmode="decimal"></sakuga-input></div>' +
            '<div class="field"><label>设计稿宽度 (100vw = px)</label><sakuga-input id="cu-vw" value="375" inputmode="decimal"></sakuga-input></div>' +
            '<div class="field"><label>保留小数位</label><sakuga-input id="cu-prec" value="4" inputmode="numeric"></sakuga-input></div>' +
          '</div>' +
          '<textarea class="io" id="cu-in" spellcheck="false" placeholder="如：32 或粘贴 CSS：\n.card {\n  width: 320px;\n  padding: 16px 24px;\n}"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">换算结果</span><span class="hint">只读</span></div>' +
          '<textarea class="io io--out" id="cu-out" readonly spellcheck="false" placeholder="换算结果…"></textarea>' +
        '</div>' +
      '</div>'
  },
  {
    cat: '前端与设计', id: 'uaparse', name: 'User-Agent 解析', icon: 'UA',
    desc: '识别浏览器、内核、操作系统与设备型号', libs: ['ua-parser-js'],
    html:
      '<div class="title-row"><div class="badge">UA</div><h2>User-Agent 解析器</h2></div>' +
      '<p class="tool-desc">基于 ua-parser-js 拆解 User-Agent 中的浏览器、渲染引擎、系统版本、设备型号与 CPU 架构。</p>' +
      '<div class="toolbar">' +
        '<sakuga-button tone="primary" size="sm" onclick="_tbFrontend.runUaParse()">解析 UA</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="blue" size="sm" onclick="setVal(\'ua-in\',navigator.userAgent);_tbFrontend.runUaParse()">读取当前浏览器 UA</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="gold" size="sm" onclick="copyText(\'ua-out\')">复制 JSON</sakuga-button>' +
        '<sakuga-button variant="secondary" tone="danger" size="sm" onclick="setVal(\'ua-in\',\'\');setVal(\'ua-out\',\'\');$(\'ua-grid\').innerHTML=\'\';msg(\'ok\',\'已清空\')">清空</sakuga-button>' +
      '</div>' +
      '<div class="split">' +
        '<div class="pane pane--in">' +
          '<div class="pane-head"><span class="tag">UA 字符串</span><span class="hint">可编辑</span></div>' +
          '<textarea class="io" id="ua-in" spellcheck="false" placeholder="粘贴 User-Agent 字符串…"></textarea>' +
        '</div>' +
        '<div class="split-arrow"><div class="arrow"></div></div>' +
        '<div class="pane pane--out">' +
          '<div class="pane-head"><span class="tag">识别结果</span><span class="hint">结构化</span></div>' +
          '<div class="stat-grid" id="ua-grid" style="margin-bottom:10px"></div>' +
          '<textarea class="io io--out" id="ua-out" readonly spellcheck="false" placeholder="JSON 详情…"></textarea>' +
        '</div>' +
      '</div>',
    onMount: function() {
      setVal('ua-in', navigator.userAgent);
    }
  }
]);
})();
