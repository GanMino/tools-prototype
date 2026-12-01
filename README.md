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

## 预览

截图见 `screenshots/` 目录。

## License

待定（如需开源可加 MIT）。
