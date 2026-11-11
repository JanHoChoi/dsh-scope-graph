# AGENTS.md — dsh-scope-graph

dsh-scope-graph 是 DeepSeek Harness（DSH）插件：在用户配置的 `root` 目录里管理跨会话的 scope 与卡片。本仓库是独立 git 仓库，不属于 `dev-workspace`。

## 事实源

- 需求、数据格式、状态、工具、UI 与验收标准以 [docs/requirements.md](docs/requirements.md) 为唯一事实源。
- 改行为前先改需求文档；实现与文档冲突时，按文档修正实现。

## 仓库结构

- `docs/requirements.md`：冻结需求。

## 提交规范

使用 Conventional Commits；格式部分用英文，其余一律用中文。

- 格式：`<type>(<scope>): <中文描述>`。
- `type`：`feat`、`fix`、`docs`、`refactor`、`test`、`chore`、`perf`、`build`。
- `scope` 可选，用英文小写，如 `host`、`client`、`docs`。
- 描述、正文与 footer 用中文；一次提交只做一件事。
- 示例：`feat(host): 增加 scope_create 工具`。
- 提交前运行 `git diff --check`。

## 文档规范

- 中文用全角标点；中英文、中文与数字之间加一个半角空格。
- 中文引号用“”，不使用全角直角引号。
- 文档用相对 Markdown 链接。
- 记录当前约定；同一事实只保留一个家。

## 运行与数据

- 运行时数据在用户配置的 `root` 目录，不在本仓库内；不要提交真实 scope 数据。
- DSH 基线为 0.2.2-rc.1；better-sidebar 为可选依赖，缺失时只停用标签页。
