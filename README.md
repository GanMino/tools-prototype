# 工具集 · SAKUGA TOOLBOX

基于 [sakuga-vfx](https://github.com/finktheartist/sakuga-vfx) 魔改的二次元漫画作画风在线工具集合（原塞尔达 8-BIT 像素风版本保留在 `feat_Zelda` 分支）。

## 功能

| 工具 | 说明 |
| --- | --- |
| JSON 格式化 | 格式化 / 压缩 / 校验 JSON |
| URL 编解码 | URL 编码（encodeURIComponent）与解码 |
| Base64 编解码 | Base64 编码与解码，支持中文 UTF-8 |
| 时间戳转换 | Unix 时间戳（秒）与日期时间互转 |
| WebSocket | WebSocket 连接与消息收发调试 |
| MQTT | MQTT 订阅 / 发布调试（WebSocket 连接） |
| UUID 生成 | 批量生成 UUID v4 |
| 哈希计算 | MD5 / SHA-1 / SHA-256 / SHA-512 |
| 正则测试 | 正则匹配与高亮测试 |
| 颜色转换 | HEX / RGB / HSL 互转 |
| 二维码生成 | 文本 / 网址生成二维码，可下载 PNG |
| JWT 解析 | 解析 JWT 的 Header 与 Payload |
| URL 解析器 | 解析 URL 组成与查询参数 |
| HMAC 计算 | HMAC-MD5 / SHA1 / SHA256 / SHA512 |
| 进制转换 | 二进制 / 八进制 / 十进制 / 十六进制互转 |
| 字符统计 | 字符 / 单词 / 行 / 字节 / 中文字数统计 |
| 大小写转换 | 大写 / 小写 / 首字母 / 反转 |
| 随机密码 | 生成强随机密码 |
| Cron 调试 | Linux / Spring / Quartz 定时表达式解析与下次执行时间 |
| JSON ↔ YAML | JSON 与 YAML 双向转换 |
| JSON ↔ CSV | JSON 对象数组与 CSV 表格互转 |
| HTML 实体 | HTML 特殊字符编码与解码 |
| 人民币大写 | 数字金额转中文大写 |
| 图片转 Base64 | 图片与 Base64 互转（本地处理） |
| Markdown 预览 | Markdown 实时预览 |
| SQL 格式化 | SQL 语句格式化（多方言） |
| 文本 Diff 对比 | 两段文本差异对比 |
| 二维码解码 | 识别二维码图片内容 |
| curl 解析 | curl 命令与请求结构双向转换 |
| AES 加解密 | AES 对称加解密（CBC/ECB） |
| 密码强度 | 密码强度检测与改进建议 |
| JSON → TS | JSON 转 TypeScript 接口 |
| 文本去重排序 | 按行去重 / 排序 / 反转 / 去空行 |
| 随机数/字符串 | 随机整数与随机字符串生成 |
| 条形码生成 | 文本生成 CODE128 条形码（可下载 SVG） |
| JSON → 实体类 | JSON 转 Java / Kotlin / Go / Python 实体类 |
| SQL 建表 → Java | CREATE TABLE 转 Java / MyBatis-Plus 实体类 |
| Properties ↔ YAML | Spring 配置文件双向互转 |
| 命名风格转换 | 驼峰 / 帕斯卡 / 下划线 / 短横线批量互转 |
| 雪花 ID / ObjectId | 解析 Snowflake 64位 ID 与 MongoDB ObjectId |
| 日期计算与时区 | 日期加减、时间差值、多时区实时对照 |
| IP / 子网计算 | CIDR 网段、掩码、可用主机范围计算 |
| chmod 权限计算 | Linux 755 ↔ rwxr-xr-x 交互计算 |
| 国密 SM2/SM3/SM4 | 国密 SM3 摘要、SM4 对称与 SM2 非对称加解密 |
| RSA 密钥 / 加解密 | 原生 Web Crypto 生成 PEM 密钥对、加解密与签名验签 |
| Bcrypt 哈希校验 | Bcrypt 哈希生成与明文比对校验 |
| JWT 生成 / 签名 | HS256 / HS384 / HS512 JWT 签名生成（联动解析） |
| 文件哈希校验 | 本地计算文件 MD5 / SHA-1 / SHA-256 / SHA-512 与比对 |
| TOTP 动态码 | 2FA 双因素认证动态验证码（带倒计时与 URI） |
| Unicode / 中文转义 | `\uXXXX` / HTML 实体 / UTF-8 Hex 双向转义 |
| 汉字转拼音 | 汉字全拼 / 首字母 / 声调配置转换 |
| 简繁转换 | 简体中文 ↔ 标准繁体 / 台湾 / 香港词汇 |
| 身份证解析与校验 | GB 11643 校验码、归属地、生日、性别与测试号生成 |
| Mock 数据生成 | 批量生成中文仿真测试数据（JSON / CSV / SQL） |
| 全角 ↔ 半角 | 全角/半角字符与中英文标点互转 |
| 图片压缩 / 转格式 | Canvas 本地压缩、缩放与 PNG/JPEG/WebP 互转 |
| CSS 渐变 / 阴影 | 可视化调节 linear/radial 渐变与 box-shadow |
| px ↔ rem / vw | 按基准字号与视口宽度批量换算 CSS 单位 |
| User-Agent 解析 | 识别浏览器、内核、操作系统与设备型号 |
| HTTP 状态码 | 1xx–5xx 标准 HTTP 状态码速查 |
| MIME 类型速查 | 常见文件扩展名 ↔ Content-Type 速查 |
| 常用端口速查 | 开发运维常用服务默认端口速查 |
| 常用正则库 | 高频校验正则速查，支持一键填入正则测试器 |

## 特点

- ✨ Sakuga 漫画作画风：弹簧物理反馈、冲击爆裂、斩击/扬尘粒子与漫画拟声词（`ドン!`、`ズザッ`、`カチッ`）
- 📱 PC / 手机双端自适应，输入区 / 展示区双栏全高布局（桌面左右、手机上下）
- 🔒 纯前端实现，数据全程在浏览器本地处理，不上传服务器
- ⭐ 工具收藏 / 最近使用（localStorage 本地记忆）
- ☀️ 亮色白纸 / 暗色深夜作画台双主题切换（Canvas 特效调色板同步切换）
- 📴 PWA 离线可用（Service Worker 缓存）
- ⚡ CDN 依赖库按需加载（首屏不加载 mqtt / crypto-js 等大库）

## 运行

依赖任意一个静态文件服务器，推荐 Python 3 自带的：

```bash
python3 server.py
# 浏览器打开 http://127.0.0.1:4180/
```

也可以直接用 npx serve、VS Code Live Server 等托管本目录。

## 技术栈

- 原生 HTML + CSS + JavaScript + Web Components（无构建步骤）
- 魔改自 `finktheartist/sakuga-vfx`：去重共享 `sakuga/core.js` + `sakuga/components.js`（按钮、输入框、复选框、下拉选择、标签页、Toast）
- 模块化工具包：`tools/registry.js` + `backend.js` / `crypto.js` / `text.js` / `frontend.js` / `reference.js`（共 63 款工具）

## 预览

截图见 `screenshots/` 目录。

## License

待定（如需开源可加 MIT）。
