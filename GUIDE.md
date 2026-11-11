# Scope Graph 指南

## format

数据在插件设置的 `root` 目录：

```text
<root>/
├─ scopes/<scope-id>/
│  ├─ scope.yaml
│  ├─ notes/<file>.md
│  └─ cards/<card-id>.yaml
│     └─ archived/<card-id>.yaml
└─ archived/<scope-id>/...
```

`scope.yaml` 字段：`version`、`id`、`title`、`goal`、`state`、`created`、`done-criteria`、`non-goals`、`notes`。`state` 取 `active`、`paused`、`done`、`abandoned`、`archived`。

`card.yaml` 字段：`version`、`id`、`scope`、`title`、`state`、`created`、`goal`、`done-criteria`、`depends-on`、`notes`。`state` 取 `todo`、`doing`、`review`、`done`、`dropped`、`archived`。

`depends-on` 只引用同一 scope 的卡片；图必须无环。依赖满足的条件是上游为 `done` 或 `archived`。

`id` 匹配 `[a-z0-9][a-z0-9-]*`，创建后不改。scope id 在 root 内唯一，card id 在 scope 内唯一。

归档：卡片移到 `cards/archived/` 且 `state: archived`，要求归档前为 `done` 或 `dropped`；scope 移到 `archived/` 且 `state: archived`，要求全部卡片已归档且状态为 `done` 或 `abandoned`。归档不记录前一状态。

## notes

一条 note 只记一个当前事实。同一事实只写一处：scope 级事实放 `scope.yaml` 的 notes，卡级事实放该卡的 notes。

notes 条目有三种形式：

- `一条事实`：一句话，无正文文件。
- `{summary, file}`：一句话索引加正文文件。
- `{file}`：只有正文文件。

正文文件位于 `<scope>/notes/`，是扁平 `.md` 文件名。正文是事实的家；YAML 中的 summary 只做索引，不重复正文。

写作规则：

- 只写当前成立的事实与决策，不写变更叙事、时间戳、工具调用流水。
- 决策保留选了什么、为什么、否掉了什么。
- 事实被推翻时就地改写或删除，不追加更正条目。
- 每条用完整命题，不用装饰性强调。
