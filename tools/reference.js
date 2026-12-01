// 速查手册工具包（4 个）：
// httpstatus, mime, ports, regexlib
(() => {
'use strict';

function copyStr(str, label) {
  function fb() {
    var ta = document.createElement('textarea');
    ta.value = str; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); msg('ok', '已复制 ' + (label || str)); } catch (e) { msg('error', '复制失败'); }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(str).then(function() { msg('ok', '已复制 ' + (label || str)); }, fb);
  } else fb();
}

/* ==================== 25. HTTP 状态码 ==================== */
var HTTP_CODES = [
  ['100','Continue','继续：客户端应继续发送请求体','1xx'],
  ['101','Switching Protocols','协议切换：常见于 HTTP 升级为 WebSocket','1xx'],
  ['200','OK','成功：请求已正常处理并返回内容','2xx'],
  ['201','Created','已创建：POST 新建资源成功（常带 Location 头）','2xx'],
  ['202','Accepted','已接收：请求已入队异步处理，尚未完成','2xx'],
  ['204','No Content','无内容：处理成功但响应体为空（常见于 DELETE/CORS 预检）','2xx'],
  ['206','Partial Content','部分内容：断点续传/视频流 Range 请求成功','2xx'],
  ['301','Moved Permanently','永久重定向：SEO 权重转移到新 URL，GET 可能缓存','3xx'],
  ['302','Found','临时重定向：临时跳转，POST 可能会被转为 GET','3xx'],
  ['304','Not Modified','未修改：协商缓存命中（ETag / Last-Modified）','3xx'],
  ['307','Temporary Redirect','临时重定向（严格保留原请求方法与请求体）','3xx'],
  ['308','Permanent Redirect','永久重定向（严格保留原请求方法）','3xx'],
  ['400','Bad Request','错误请求：参数缺失、JSON 格式错或校验失败','4xx'],
  ['401','Unauthorized','未认证：缺少 Token 或登录已过期，需重新认证','4xx'],
  ['403','Forbidden','禁止访问：已登录但无权限访问该资源','4xx'],
  ['404','Not Found','未找到：路由不存在或目标资源已删除','4xx'],
  ['405','Method Not Allowed','方法不允许：如对只支持 POST 的接口发起了 GET','4xx'],
  ['408','Request Timeout','请求超时：客户端未在服务器等待时间内完成发送','4xx'],
  ['409','Conflict','冲突：并发更新版本号冲突或唯一索引重复','4xx'],
  ['413','Payload Too Large','请求体过大：超出 Nginx client_max_body_size 等限制','4xx'],
  ['415','Unsupported Media Type','媒体类型不支持：如接口要求 application/json 却传了 form','4xx'],
  ['422','Unprocessable Entity','无法处理的实体：语法正确但语义校验不通过（常见于 REST/Validation）','4xx'],
  ['429','Too Many Requests','请求过多：触发限流熔断，可配合 Retry-After 头','4xx'],
  ['499','Client Closed Request','客户端主动关闭连接（Nginx 特有，常见于上游响应慢超时取消）','4xx'],
  ['500','Internal Server Error','服务器内部错误：后端未捕获异常或运行时崩溃','5xx'],
  ['501','Not Implemented','未实现：服务器不支持该请求功能','5xx'],
  ['502','Bad Gateway','网关错误：Nginx/网关上游后端服务挂掉或返回非法响应','5xx'],
  ['503','Service Unavailable','服务不可用：服务过载、停机维护或暂无健康节点','5xx'],
  ['504','Gateway Timeout','网关超时：上游服务处理时间过长（proxy_read_timeout）','5xx']
];

function renderHttpTable() {
  var q = val('hs-q').trim().toLowerCase();
  var cat = val('hs-cat') || 'all';
  var rows = HTTP_CODES.filter(function(r) {
    if (cat !== 'all' && r[3] !== cat) return false;
    return !q || (r[0] + ' ' + r[1] + ' ' + r[2]).toLowerCase().indexOf(q) >= 0;
  });
  $('hs-body').innerHTML = rows.map(function(r) {
    var cls = 's' + r[0].charAt(0);
    return '<tr>' +
      '<td><span class="code-pill ' + cls + '">' + r[0] + '</span></td>' +
      '<td><strong>' + r[1] + '</strong></td>' +
      '<td>' + r[2] + '</td>' +
      '<td><button class="mini-btn" onclick="_tbRef.copyStr(\'' + r[0] + '\')">复制</button></td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted)">无匹配状态码</td></tr>';
}

/* ==================== 26. MIME 类型速查 ==================== */
var MIME_LIST = [
  ['.json','application/json','数据/API','JSON 数据'],
  ['.xml','application/xml','数据/API','XML 文档'],
  ['.yaml / .yml','application/yaml','数据/API','YAML 配置'],
  ['.csv','text/csv; charset=utf-8','数据/API','CSV 表格'],
  ['.txt','text/plain; charset=utf-8','文本/网页','纯文本'],
  ['.html / .htm','text/html; charset=utf-8','文本/网页','HTML 网页'],
  ['.css','text/css; charset=utf-8','文本/网页','CSS 样式表'],
  ['.js / .mjs','text/javascript; charset=utf-8','文本/网页','JavaScript 脚本'],
  ['.md','text/markdown; charset=utf-8','文本/网页','Markdown 文档'],
  ['.wasm','application/wasm','文本/网页','WebAssembly 模块'],
  ['.png','image/png','图片','PNG 无损图片'],
  ['.jpg / .jpeg','image/jpeg','图片','JPEG 图片'],
  ['.webp','image/webp','图片','WebP 现代图片'],
  ['.avif','image/avif','图片','AVIF 高压缩图片'],
  ['.gif','image/gif','图片','GIF 动图'],
  ['.svg','image/svg+xml','图片','SVG 矢量图'],
  ['.ico','image/x-icon','图片','网站 Favicon'],
  ['.woff2','font/woff2','字体','WOFF2 网页字体'],
  ['.woff','font/woff','字体','WOFF 网页字体'],
  ['.ttf','font/ttf','字体','TrueType 字体'],
  ['.otf','font/otf','字体','OpenType 字体'],
  ['.pdf','application/pdf','文档/压缩','PDF 文档'],
  ['.doc','application/msword','文档/压缩','Word 旧版 (.doc)'],
  ['.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document','文档/压缩','Word (.docx)'],
  ['.xls','application/vnd.ms-excel','文档/压缩','Excel 旧版 (.xls)'],
  ['.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','文档/压缩','Excel (.xlsx)'],
  ['.ppt / .pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation','文档/压缩','PowerPoint (.pptx)'],
  ['.zip','application/zip','文档/压缩','ZIP 压缩包'],
  ['.gz','application/gzip','文档/压缩','GZIP 压缩'],
  ['.tar','application/x-tar','文档/压缩','TAR 归档'],
  ['.7z','application/x-7z-compressed','文档/压缩','7-Zip 压缩包'],
  ['.mp3','audio/mpeg','音视频','MP3 音频'],
  ['.wav','audio/wav','音视频','WAV 音频'],
  ['.mp4','video/mp4','音视频','MP4 视频'],
  ['.webm','video/webm','音视频','WebM 视频'],
  ['.m3u8','application/vnd.apple.mpegurl','音视频','HLS 播放列表'],
  ['.bin / 任意','application/octet-stream','二进制/表单','通用二进制流下载'],
  ['表单键值','application/x-www-form-urlencoded','二进制/表单','普通表单提交'],
  ['文件上传','multipart/form-data','二进制/表单','多段文件上传表单'],
  ['SSE 推送','text/event-stream','二进制/表单','Server-Sent Events 流']
];

function renderMimeTable() {
  var q = val('mime-q').trim().toLowerCase();
  var rows = MIME_LIST.filter(function(r) {
    return !q || (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3]).toLowerCase().indexOf(q) >= 0;
  });
  $('mime-body').innerHTML = rows.map(function(r) {
    var safeVal = r[1].replace(/'/g, "\\'");
    return '<tr>' +
      '<td><strong>' + escapeHtml(r[0]) + '</strong></td>' +
      '<td><span class="code-pill">' + escapeHtml(r[1]) + '</span></td>' +
      '<td>' + escapeHtml(r[2]) + '</td>' +
      '<td>' + escapeHtml(r[3]) + '</td>' +
      '<td><button class="mini-btn" onclick="_tbRef.copyStr(\'' + safeVal + '\')">复制</button></td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted)">无匹配 MIME 类型</td></tr>';
}

/* ==================== 27. 常用端口速查 ==================== */
var PORT_LIST = [
  ['20 / 21','TCP','FTP','文件传输协议（数据/控制）'],
  ['22','TCP','SSH / SFTP','安全远程登录与文件传输'],
  ['25','TCP','SMTP','邮件发送协议'],
  ['53','UDP/TCP','DNS','域名解析服务'],
  ['80','TCP','HTTP','超文本传输协议（明文 Web）'],
  ['443','TCP/UDP','HTTPS / QUIC','加密 Web 服务 (TLS / HTTP3)'],
  ['465 / 587','TCP','SMTPS','加密邮件发送 (SSL / STARTTLS)'],
  ['993','TCP','IMAPS','加密邮件接收'],
  ['1433','TCP','SQL Server','Microsoft SQL Server 默认端口'],
  ['1521','TCP','Oracle DB','Oracle 数据库监听器'],
  ['1883 / 8883','TCP','MQTT / MQTTS','物联网消息队列（8883 为 TLS）'],
  ['2181','TCP','ZooKeeper','ZooKeeper 客户端连接端口'],
  ['2375 / 2376','TCP','Docker API','Docker Daemon 守护进程（2376 TLS）'],
  ['2379 / 2380','TCP','etcd','etcd 客户端 / 集群通信'],
  ['3000','TCP','Grafana / Node','Grafana 监控面板或前端常用开发端口'],
  ['3306','TCP','MySQL / MariaDB','MySQL 数据库默认端口'],
  ['3389','TCP/UDP','RDP','Windows 远程桌面'],
  ['4369','TCP','EPMD','Erlang/RabbitMQ 节点发现'],
  ['5000','TCP','Flask / Registry','Docker Registry / Python 常用端口'],
  ['5432','TCP','PostgreSQL','PostgreSQL 数据库默认端口'],
  ['5672 / 15672','TCP','RabbitMQ','AMQP 协议端口 / Web 管理后台'],
  ['6379','TCP','Redis','Redis 内存数据库默认端口'],
  ['6443','TCP','Kubernetes API','K8s API Server HTTPS 端口'],
  ['7001','TCP','WebLogic','Oracle WebLogic 默认端口'],
  ['8000','TCP','Dev / Django','常见本地开发服务端口'],
  ['8080','TCP','Tomcat / Spring Boot','Java Web 应用与 HTTP 代理常用端口'],
  ['8443','TCP','HTTPS Alt','备用 HTTPS 应用端口'],
  ['8848 / 9848','TCP','Nacos','Nacos 注册配置中心（9848 为 gRPC）'],
  ['9000','TCP','MinIO / PHP-FPM','MinIO 对象存储 API / FastCGI'],
  ['9001','TCP','MinIO Console','MinIO Web 管理控制台'],
  ['9090','TCP','Prometheus','Prometheus 指标采集与控制台'],
  ['9092','TCP','Kafka','Apache Kafka Broker 消息端口'],
  ['9200 / 9300','TCP','Elasticsearch','ES REST HTTP 接口 / 节点间 TCP 通信'],
  ['9876','TCP','RocketMQ','RocketMQ NameServer 端口'],
  ['11211','TCP/UDP','Memcached','Memcached 缓存端口'],
  ['27017','TCP','MongoDB','MongoDB 数据库默认端口']
];

function renderPortTable() {
  var q = val('pt-q').trim().toLowerCase();
  var rows = PORT_LIST.filter(function(r) {
    return !q || (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3]).toLowerCase().indexOf(q) >= 0;
  });
  $('pt-body').innerHTML = rows.map(function(r) {
    return '<tr>' +
      '<td><span class="code-pill s3">' + escapeHtml(r[0]) + '</span></td>' +
      '<td>' + escapeHtml(r[1]) + '</td>' +
      '<td><strong>' + escapeHtml(r[2]) + '</strong></td>' +
      '<td>' + escapeHtml(r[3]) + '</td>' +
      '<td><button class="mini-btn" onclick="_tbRef.copyStr(\'' + r[0].split('/')[0].trim() + '\')">复制</button></td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted)">无匹配端口</td></tr>';
}

/* ==================== 28. 常用正则库 ==================== */
var REGEX_LIST = [
  { name: '中国大陆手机号', cat: '常用格式', pat: '^1[3-9]\\d{9}$', flags: 'gm', sample: '13800138000\n19912345678\n12345678901' },
  { name: '电子邮箱 Email', cat: '常用格式', pat: '^[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}$', flags: 'gm', sample: 'dev@sakuga-vfx.com\nbad@email' },
  { name: '18位身份证号', cat: '证件金融', pat: '^[1-9]\\d{5}(19|20)\\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])\\d{3}[0-9Xx]$', flags: 'gm', sample: '11010119900101123X\n123456' },
  { name: '统一社会信用代码', cat: '证件金融', pat: '^[0-9A-HJ-NPQRTUWXY]{2}\\d{6}[0-9A-HJ-NPQRTUWXY]{10}$', flags: 'gm', sample: '91110000100000000X' },
  { name: 'URL 网址', cat: '网络协议', pat: 'https?:\\/\\/[\\w.-]+(?::\\d+)?(?:\\/[\\w./?%&=#-]*)?', flags: 'g', sample: 'https://ganmino.github.io/tools-prototype/?v=2.1' },
  { name: 'IPv4 地址', cat: '网络协议', pat: '^(?:(?:25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]?\\d)$', flags: 'gm', sample: '192.168.1.1\n10.0.0.255\n256.1.1.1' },
  { name: 'IPv4 + CIDR', cat: '网络协议', pat: '^(?:(?:25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]?\\d)\\/(?:[0-9]|[12]\\d|3[0-2])$', flags: 'gm', sample: '10.16.0.0/16\n192.168.1.10/24' },
  { name: 'MAC 物理地址', cat: '网络协议', pat: '^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$', flags: 'gm', sample: '00:1A:2B:3C:4D:5E\naa-bb-cc-dd-ee-ff' },
  { name: '域名 Domain', cat: '网络协议', pat: '^(?:[a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,}$', flags: 'gm', sample: 'api.github.com\nlocalhost' },
  { name: '中文字符', cat: '中文文本', pat: '[\\u4e00-\\u9fa5]+', flags: 'g', sample: 'Hello 动画作画风 Sakuga 工具集!' },
  { name: '强密码（大小写+数字，8-32位）', cat: '安全校验', pat: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,32}$', flags: 'gm', sample: 'Sakuga2026\nweak123' },
  { name: '日期 YYYY-MM-DD', cat: '日期时间', pat: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$', flags: 'gm', sample: '2026-12-01\n2026-13-01' },
  { name: '时间 HH:mm:ss', cat: '日期时间', pat: '^(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d$', flags: 'gm', sample: '09:30:00\n23:59:59\n25:00:00' },
  { name: '金额（最多两位小数）', cat: '数字金额', pat: '^(?:0|[1-9]\\d*)(?:\\.\\d{1,2})?$', flags: 'gm', sample: '0.99\n1234.5\n12.345' },
  { name: '十六进制颜色 #HEX', cat: '前端开发', pat: '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b', flags: 'g', sample: 'color: #ff5fa8; border: #1d1a4a;' },
  { name: 'UUID v4', cat: '开发常用', pat: '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$', flags: 'gim', sample: '550e8400-e29b-41d4-a716-446655440000' },
  { name: 'JWT 令牌格式', cat: '开发常用', pat: '^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$', flags: 'gm', sample: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMDAxIn0.signature123' },
  { name: '中国车牌号（含新能源）', cat: '证件金融', pat: '^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-Z][A-HJ-NP-Z0-9]{4,5}[A-HJ-NP-Z0-9挂学警港澳]$', flags: 'gm', sample: '京A12345\n粤BD12345' },
  { name: '邮政编码（中国6位）', cat: '常用格式', pat: '^[1-9]\\d{5}$', flags: 'gm', sample: '100000\n200000' },
  { name: 'HTML 标签提取', cat: '前端开发', pat: '<([a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*>.*?<\\/\\1>', flags: 'g', sample: '<div class="box">hello</div><span>world</span>' },
  { name: '正整数', cat: '数字金额', pat: '^[1-9]\\d*$', flags: 'gm', sample: '1\n42\n0\n-5' },
  { name: '银行卡号（16-19位）', cat: '证件金融', pat: '^\\d{16,19}$', flags: 'gm', sample: '6222020200001234567' }
];

function renderRegexLib() {
  var q = val('rl-q').trim().toLowerCase();
  var rows = REGEX_LIST.map(function(r, idx) { return { r: r, idx: idx }; }).filter(function(item) {
    return !q || (item.r.name + ' ' + item.r.cat + ' ' + item.r.pat).toLowerCase().indexOf(q) >= 0;
  });
  $('rl-body').innerHTML = rows.map(function(item) {
    var r = item.r;
    return '<tr>' +
      '<td><strong>' + escapeHtml(r.name) + '</strong><div style="font-size:11px;color:var(--muted)">' + escapeHtml(r.cat) + '</div></td>' +
      '<td><span class="code-pill">' + escapeHtml(r.pat) + '</span></td>' +
      '<td style="font-family:var(--font-mono);font-size:12px;color:var(--muted)">' + escapeHtml(r.sample.split('\n')[0]) + '</td>' +
      '<td><div class="ref-acts">' +
        '<button class="mini-btn" onclick="_tbRef.copyRegex(' + item.idx + ')">复制</button>' +
        '<button class="mini-btn pri" onclick="_tbRef.testInRe(' + item.idx + ')">去测试</button>' +
      '</div></td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted)">无匹配正则</td></tr>';
}

function copyRegex(idx) {
  var r = REGEX_LIST[idx];
  if (r) copyStr(r.pat, r.name + ' 正则');
}

function testInRe(idx) {
  var r = REGEX_LIST[idx];
  if (!r) return;
  showView('re');
  setVal('re-pat', r.pat);
  setVal('re-flags', r.flags || 'g');
  setVal('re-text', r.sample || '');
  testRegex();
  msg('ok', '已填入「' + r.name + '」并执行正则测试');
}

/* ==================== 注册工具包 ==================== */
window._tbRef = {
  copyStr, renderHttpTable, renderMimeTable, renderPortTable,
  renderRegexLib, copyRegex, testInRe
};

window.registerToolPack([
  {
    cat: '速查手册', id: 'httpstatus', name: 'HTTP 状态码', icon: '码',
    desc: '1xx–5xx 标准 HTTP 响应码与排查说明',
    html:
      '<div class="title-row"><div class="badge">码</div><h2>HTTP 状态码速查</h2></div>' +
      '<p class="tool-desc">按状态码或关键词快速检索 1xx–5xx HTTP 状态码含义与常见后端排查场景。</p>' +
      '<div class="pane ref-pane">' +
        '<div class="ref-filter">' +
          '<sakuga-input id="hs-q" placeholder="搜索状态码或关键词（如 502 / 超时 / 缓存 / 限流）…"></sakuga-input>' +
          '<sakuga-select id="hs-cat" size="toolbar">' +
            '<option value="all" selected>全部分类</option>' +
            '<option value="1xx">1xx 信息</option><option value="2xx">2xx 成功</option>' +
            '<option value="3xx">3xx 重定向</option><option value="4xx">4xx 客户端错误</option><option value="5xx">5xx 服务端错误</option>' +
          '</sakuga-select>' +
        '</div>' +
        '<div class="ref-table-wrap"><table class="ref-table"><thead><tr><th>状态码</th><th>英文短语</th><th>说明与常见场景</th><th>操作</th></tr></thead><tbody id="hs-body"></tbody></table></div>' +
      '</div>',
    onMount: function() {
      $('hs-q').addEventListener('input', renderHttpTable);
      $('hs-cat').addEventListener('change', renderHttpTable);
      renderHttpTable();
    }
  },
  {
    cat: '速查手册', id: 'mime', name: 'MIME 类型速查', icon: 'MI',
    desc: '常见文件扩展名 ↔ Content-Type 对照表',
    html:
      '<div class="title-row"><div class="badge">MI</div><h2>MIME 类型 / Content-Type 速查</h2></div>' +
      '<p class="tool-desc">查询各类文件扩展名与 HTTP Content-Type 对应关系，支持一键复制。</p>' +
      '<div class="pane ref-pane">' +
        '<div class="ref-filter">' +
          '<sakuga-input id="mime-q" placeholder="搜索扩展名或 MIME（如 .webp / pdf / form / woff2）…"></sakuga-input>' +
        '</div>' +
        '<div class="ref-table-wrap"><table class="ref-table"><thead><tr><th>扩展名 / 场景</th><th>Content-Type</th><th>分类</th><th>说明</th><th>操作</th></tr></thead><tbody id="mime-body"></tbody></table></div>' +
      '</div>',
    onMount: function() {
      $('mime-q').addEventListener('input', renderMimeTable);
      renderMimeTable();
    }
  },
  {
    cat: '速查手册', id: 'ports', name: '常用端口速查', icon: '端',
    desc: 'MySQL / Redis / MQ / K8s / Web 等默认端口',
    html:
      '<div class="title-row"><div class="badge">端</div><h2>开发运维常用端口速查</h2></div>' +
      '<p class="tool-desc">汇总数据库、缓存、消息队列、注册中心、监控与网络服务默认端口号。</p>' +
      '<div class="pane ref-pane">' +
        '<div class="ref-filter">' +
          '<sakuga-input id="pt-q" placeholder="搜索端口号或服务名（如 3306 / redis / nacos / kafka）…"></sakuga-input>' +
        '</div>' +
        '<div class="ref-table-wrap"><table class="ref-table"><thead><tr><th>端口</th><th>协议</th><th>服务</th><th>说明</th><th>操作</th></tr></thead><tbody id="pt-body"></tbody></table></div>' +
      '</div>',
    onMount: function() {
      $('pt-q').addEventListener('input', renderPortTable);
      renderPortTable();
    }
  },
  {
    cat: '速查手册', id: 'regexlib', name: '常用正则库', icon: '式',
    desc: '手机/邮箱/身份证/IP/车牌等，一键跳转测试',
    html:
      '<div class="title-row"><div class="badge">式</div><h2>开发常用正则表达式库</h2></div>' +
      '<p class="tool-desc">精选开发高频校验正则，点击「复制」直接使用，或点击「去测试」一键带入示例文本跳转正则测试器。</p>' +
      '<div class="pane ref-pane">' +
        '<div class="ref-filter">' +
          '<sakuga-input id="rl-q" placeholder="搜索正则名称或分类（如 手机 / 身份证 / IP / UUID / 车牌）…"></sakuga-input>' +
        '</div>' +
        '<div class="ref-table-wrap"><table class="ref-table"><thead><tr><th>名称</th><th>正则表达式</th><th>匹配示例</th><th>操作</th></tr></thead><tbody id="rl-body"></tbody></table></div>' +
      '</div>',
    onMount: function() {
      $('rl-q').addEventListener('input', renderRegexLib);
      renderRegexLib();
    }
  }
]);
})();
