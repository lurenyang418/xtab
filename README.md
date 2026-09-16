# PinTab

一个简洁高效的新标签页扩展，让你快速访问常用搜索引擎和快捷方式。

## 功能特性

- 🔍 **自定义搜索引擎** - 添加和管理多个搜索引擎，随时切换
- ⚡ **快速快捷方式** - 一键访问常用网站，提高浏览效率
- 🎨 **简洁设计** - 克制、居中、干净的界面设计
- 📱 **响应式布局** - 完美支持各种屏幕尺寸

## 使用方法

1. **打开管理面板** - 点击右上角的管理按钮（∞）
2. **添加搜索引擎** - 输入引擎名称和搜索 URL（需包含 `{query}` 占位符）
3. **添加快捷方式** - 输入网站标题和 URL
4. **调整顺序** - 在管理面板中可上移/下移快捷方式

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
⚠️ 你主动提交搜索时，搜索词会按当前选择的搜索引擎发送到对应网站
✅ 所有配置都存储在你的浏览器本地
✅ 扩展不需要 host 权限，除搜索跳转外不主动联网

## 许可证

MIT
