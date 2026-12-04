# PinTab

一个简洁高效的新标签页扩展，让你快速访问常用搜索引擎和快捷方式。

## 功能特性

- 🔍 **自定义搜索引擎** - 支持预设一键添加、简写前缀（如 `g` / `d`）、`Tab` 轮换与网址直达
- ⚡ **快捷方式管理** - 支持自定义图标 / Emoji、配色、拖拽排序、右键菜单、`Alt+1~9` 快捷键与新标签页打开
- ✨ **AI 快问与 Prompt 模板** - 支持 `Shift+Enter` / `?` 问 AI、本地 Prompt 前缀（如 `tr` / `cmd`），并支持可选配置 OpenAI 兼容 / 本地 Ollama 接口原地流式快答
- 📝 **临时便签 & 主题切换** - 右上角 `Alt+N` 呼出本地便签，支持浅色 / 深色 / 跟随系统三态主题
- 📱 **响应式布局** - 适配桌面与移动视口

## 使用方法

1. **打开管理面板** - 点击右上角的管理图标按钮
2. **添加搜索引擎** - 可从常用预设一键填充，或手动输入名称、简写和搜索 URL（需包含 `{query}` 占位符）
3. **添加快捷方式** - 输入标题、URL，以及可选的 Emoji 图标与配色
4. **调整顺序** - 可在管理面板或主页直接拖拽排序，或在面板中使用上移 / 下移按钮
5. **AI 与便签** - `Shift + Enter` 或输入 `? 问题`、`tr 文本` 可直接问 AI；`Alt + N` 打开临时便签

## 功能示例

**搜索引擎**

- Google: `https://www.google.com/search?q={query}`
- DuckDuckGo: `https://duckduckgo.com/?q={query}`
- Bing: `https://www.bing.com/search?q={query}`

**快捷方式**

- Gmail: `https://mail.google.com/`
- Outlook: `https://outlook.live.com/`
- GitHub: `https://github.com/`

## 浏览器支持

- Chrome/Edge (Manifest V3)
- Firefox 142+ (Manifest V2)

## Firefox 发布

GitHub Actions 会在推送 `v*` 版本标签或手动触发工作流时构建并提交 Firefox 版本到 Mozilla Add-ons（AMO）。

发布前需要在 GitHub 仓库的 Actions secrets 中配置：

- `AMO_API_KEY` - AMO API 的 JWT issuer
- `AMO_API_SECRET` - AMO API 的 JWT secret

首次发布使用 `amo-metadata.json` 提供 AMO listing 元数据。发布版本必须同时更新 `package.json` 和 `wxt.config.ts` 中的版本号，并推送对应标签，例如 `v0.2.1`。AMO 审核仍由 Mozilla 负责，Action 只负责提交。

源代码包可使用 Node.js 22、`npm ci` 和 `npm run zip:firefox` 复现 Firefox 构建。发布前请在 Firefox 中手动验证新标签页、搜索、快捷方式和配置导入导出流程。

## 隐私政策

✅ PinTab 不进行遥测、分析或后台数据收集
⚠️ 你主动提交搜索或使用网页 AI 时，输入内容会发送到你所选择的对应网站
✅ 所有配置、Prompt、便签与可选 API Key 均仅存储在你的浏览器本地（导出配置时会自动脱敏 API Key）
✅ 默认仅请求 `storage` 权限；原地 AI 快答（BYOK / Ollama）仅在你主动配置并触发时按需申请对应域名的可选权限

## 许可证

MIT
