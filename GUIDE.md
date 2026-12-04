# Scope Graph 指南

## format

数据在插件设置的 `root` 目录：

```text
<root>/
├─ scopes/<scope-id>/
│  ├─ scope.yaml
│  ├─ notes/<file>.md
│  └─ cards/<card-id>.yaml
└─ archived/<scope-id>/...
```

设置 root 时路径必须已存在且是目录；工具与 UI 都不会保存无效路径。root 配置存在但当前不可用时，数据工具报 `root-not-found` 或 `root-not-directory`，不会返回空列表。

`scope.yaml` 字段：`version`、`id`、`title`、`state`、`created`、`non-goals`、`notes`。`state` 取 `active`、`paused`、`done`、`abandoned`。

`card.yaml` 字段：`version`、`id`、`scope`、`title`、`state`、`created`、`description`、`depends-on`、`notes`。`state` 取 `todo`、`doing`、`review`、`done`、`dropped`。`done` 与 `dropped` 是终态，卡片没有归档状态。

卡片 `description` 说明要改成什么样，可以写多句；`title` 只作短名。改动清单与实现方案写 notes。卡片没有验收标准字段，`description` 就是验收依据，由人判断。

`depends-on` 只引用同一 scope 的卡片；图必须无环。依赖满足的条件是上游为 `done`，这只影响 `blocked` / `ready` 的展示，不限制任何状态变更：任何卡片都可以随时开始、完成或丢弃。

`id` 匹配 `[a-z0-9][a-z0-9-]*`，校验只按这条正则，不要求前缀。新对象由插件在创建时生成：scope 用 `s-` 前缀，card 用 `c-` 前缀，后接 6 位随机十六进制。创建工具不收 id 参数，建完从返回值里取。id 创建后不改；scope id 在 root 内唯一，card id 在 scope 内唯一。标题与 `description` 承载语义，id 只用来寻址。

归档：把 scope 目录移到 `archived/`，只要求 scope 状态为 `done` 或 `abandoned`；卡片状态不影响归档，`abandoned` 的 scope 可以带着未完结卡片归档。归档只改变目录位置，不改 `state`；目录位置即归档状态。卡片没有归档操作。

删除：只有 `archived/` 下的 scope 可以删除，`cards/` 与 `notes/` 一并移除，不可恢复。

## notes

一条 note 只记一个当前事实。同一事实只写一处：scope 级事实放 `scope.yaml` 的 notes，卡级事实放该卡的 notes。

notes 条目有三种形式：

- `一条事实`：一句话，无正文文件。
- `{summary, file}`：一句话索引加正文文件。
- `{file}`：只有正文文件。

正文文件位于 `<scope>/notes/`，是扁平 `.md` 文件名。正文是事实的家；YAML 中的 summary 只做索引，不重复正文。读取正文用 `note_get(scope, file)`，返回正文、owner 与绝对路径；不要自行拼接 root 或 scope 目录。

写作规则：

- 只写当前成立的事实与决策，不写变更叙事、时间戳、工具调用流水。
- 决策保留选了什么、为什么、否掉了什么。
- 事实被推翻时就地改写或删除，不追加更正条目。
- 每条用完整命题，不用装饰性强调。

## workflow

卡片状态由人推进，agent 只写开工这一步：开工时把卡片从 `todo` 置为 `doing`；卡片已是 `doing` 就保持不动，处于 `review` / `done` / `dropped` 时先问人。完成后不置 `review` 或 `done`，停下回报，由人对照 `description` 判断并自己把卡片推进到下一个状态。确认没有自动判据。

一条用户指令默认只推进一张卡：

- “从 X 开始”：把 X 开工置 `doing`，做完并回报。
- “继续”：推进下一张，同样先置 `doing`；上一张的状态由人自己改。
- 只有人明确说“不用确认”“一路做完”时，才允许连续推进多张卡。

新建 scope 或开始一轮优化前，先确认目标、范围与是否建卡；目标含糊时先问清。不替人推断优化方向，也不先做审计或计划再让人接受。

提交时回复要给出四件事：改了什么、证据（测试、截图或文件）、否掉的方案、下一张卡与风险。未确认前不碰下游卡；发现新问题照旧当场 `card_create` 或 `card_split` 补依赖边，但不顺手置 `doing` 或推进状态。

写操作都要停下确认；只读检查不推进卡片，所以没有例外清单。人也可以直接改文件或界面，agent 看不到“仅人”的动作，开工前先读状态。

正例：

- 用户说“从 c-81b7de 开始”：只做 c-81b7de，开工置 `doing`，回报改动、证据与风险后停下；不把卡片置为 `review` 或 `done`。
- 用户说“继续”：推进下一张；上一张由人自己改成 `done`。
- 用户说“新建 scope，优化插件”：先问“具体优化哪一块”，确认目标与范围后再建卡。

反例：

- 用户说“从 c-81b7de 开始”，卡片却一直停在 `todo`，开工没置 `doing`。
- 用户说“从 c-81b7de 开始”，却自行把卡片置为 `review` 或 `done`。
- 用户说“从 c-81b7de 开始”，却把后面几张卡一起做到 `done`。
- 没有确认就把下游卡从 `todo` 改成 `doing`。
- 把“这个改动很小”当作免确认的理由。
- 没问方向就审计全仓库、建好整套卡，再让人接受计划。
