# dsh-scope-graph

[![CI](https://github.com/JanHoChoi/dsh-scope-graph/actions/workflows/ci.yml/badge.svg)](https://github.com/JanHoChoi/dsh-scope-graph/actions/workflows/ci.yml)

DeepSeek Harness(DSH)插件：为插件设置中配置的 `root` 目录提供跨会话的 scope 与卡片管理。

人通过 DSH 左侧栏的插件条目打开主区面板，浏览 scope、卡片与 notes，回忆“现在做到哪、下一步是什么”；agent 通过工具读写同一批 YAML 与 Markdown 文件。

## 安装与构建

- DSH 版本要求 `>=0.2.2-rc.1`，见 `package.json` 的 `engines`。
- 客户端入口指向 `dist/client.js`，该产物不入库。克隆后必须先构建，否则客户端标签页无法加载：

  ```sh
  npm install
  npm run build
  ```

- 开发时用 `npm run watch` 监听 `client/` 重新打包。
- 运行测试用 `npm test`，走 Node 内置测试运行器。

运行时数据存放在插件设置的 `root` 目录，不在本仓库内。

## 文档

- [GUIDE.md](GUIDE.md)：数据格式、notes 写作规则、卡片工作流。
- [docs/requirements.md](docs/requirements.md)：需求唯一事实源，改行为前先改它。
- [docs/ui-design.md](docs/ui-design.md)：界面设计。
- [docs/icons.md](docs/icons.md)：图标约定。

## 许可证

[MIT](LICENSE)。
