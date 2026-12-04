# dsh-scope-graph 需求（冻结版）

本文件冻结 dsh-scope-graph 的需求。它定义插件要交付的当前行为与结构约束，不定义实现细节与视觉设计。数据布局、文件格式、状态、工具与静态约定段以本文件为唯一事实源；后续改动先改本文件。

## 定位

dsh-scope-graph 是 DeepSeek Harness（DSH）的插件：为一个在插件设置中配置的 `root` 目录提供跨会话的 scope 与卡片管理。

人通过 DSH 左侧栏的插件条目打开主区面板，浏览 scope、卡片与 notes，回忆“现在做到哪、下一步是什么”；agent 通过工具读写同一批 YAML 与 Markdown 文件。插件不保存会话副本，不注入 scope 内容，不使用 inbox 或 gate 之类的中间机制。

## 非目标

以下能力永久不做，也不是 v1 之后的计划：

- 多人协作与远程共享。
- 自动拆卡、自动判定卡片是否完成。
- 自动执行或定时执行卡片。
- 跨工作区统一图。
- 跨 scope 依赖。
- 与 DSH 的 goal、todo 集成或互相替代。它们是完成卡片的可选手段，与本插件正交。
- 记录会话、建立会话与 scope/card 的绑定。卡片可以跨会话；经验由人写入 notes。

## 概念

- **Scope**：一个可独立收敛的工作单元，有标题与一个状态，可归档；scope 的目标由标题表达。
- **Card**：scope 内的最小可验收步骤，有唯一 `description`、状态与 `depends-on`；`done` 与 `dropped` 是唯一终态。
- **Note**：一条当前事实的索引条目；正文可以是一个 Markdown 文件。
- **派生状态**：`blocked`（存在未满足的上游）、`ready`（无未满足上游且状态为 `todo`）。

结构不变量：

1. scope id 与 card id 在创建时自动生成，创建后不变；scope id 在 root 内唯一，card id 在 scope 内唯一。
2. `depends-on` 只引用同一 scope 内的 card；卡片图是 DAG；不存在悬空引用。
3. 归档只由目录位置判定：scope 位于 `archived/` 即已归档；`scope.yaml` 的 `state` 不含 `archived`。
4. scope 的状态与归档只看 scope 自身，不检查卡片状态：`abandoned` 的 scope 允许带着未完结卡片归档。
5. 卡片状态与依赖解耦：`depends-on` 只用于展示与派生 `blocked` / `ready`，不限制任何状态迁移，丢弃卡片也不检查下游。
6. `notes.file` 必须位于本 scope 的 `notes/` 下、是扁平 `.md` 文件名且存在；同一文件最多被一条 note 引用。
7. 结构校验失败时插件不覆盖文件，保留原内容并报告错误。
8. 插件不校验操作者身份。UI 与工具可以执行同样的操作，约定由静态约定段与 `scope_doc` 承载。
9. scope 归档前状态必须为 `done` 或 `abandoned`。

## 目录布局

`root` 在插件设置中配置，没有默认值。首次使用时 UI 提示选择目录。设置 root 时路径必须已存在且是目录；工具与 UI 共用这一校验，非法路径不写入 profile。已配置但当前不可用的 root，所有数据工具报 `root-not-found` 或 `root-not-directory`，不伪装成空数据。

目录位置是 scope 归档与否的唯一判定；`scope.yaml` 的 `state` 只描述生命周期结果。

```text
<root>/
├─ scopes/
│  └─ <scope-id>/
│     ├─ scope.yaml
│     ├─ notes/
│     │  └─ <file>.md
│     └─ cards/
│        └─ <card-id>.yaml
└─ archived/
   └─ <scope-id>/
      ├─ scope.yaml
      ├─ notes/
      └─ cards/
         └─ <card-id>.yaml
```

scope 归档时整个目录移动到 `archived/`，内部结构不变，`scope.yaml` 不改写；卡片不再归档，`done` 与 `dropped` 就是终态。notes 文件随 scope 目录移动。

## 文件格式

所有 YAML 使用 kebab-case 键名，`version: 1`。日期使用带时区的 ISO 8601 字符串。

### scope.yaml

```yaml
version: 1
id: s-4f2a9c
title: 登录模块重构
state: active            # active | paused | done | abandoned
created: 2026-11-12T01:30:00+08:00
non-goals:
  - 不改服务端协议
notes:
  - 只动客户端，不动协议。
  - summary: 认证方案取舍
    file: auth-tradeoff.md
```

### card.yaml

```yaml
version: 1
id: c-81b7de
scope: s-4f2a9c
title: 抽出 refreshToken 并补单测
state: doing             # todo | doing | review | done | dropped
created: 2026-11-12T01:30:00+08:00
description: 把 refreshToken 从 view-logic 迁到 logic/auth 并覆盖过期与并发
depends-on:
  - c-3c05aa
notes:
  - 决策：用事件回调而不是 Promise；原因是现有调用方都是事件驱动。
  - file: refresh-token-decision.md
```

`description` 描述这张卡要改成什么样，可以写多句；`title` 只作短名，出现在卡片图与列表里。改动清单、涉及文件与实现方案仍写 notes。卡片没有独立的验收标准字段：`description` 是“做成什么样”的唯一家，验收由人对照它判断。

### notes 条目

每条 note 是下列三种之一：

- 一个字符串：一句话事实，没有正文文件。
- `{summary, file}`：一句话索引加正文文件。
- `{file}`：只有正文文件。

`file` 是相对所在 scope 的 `notes/` 目录的扁平文件名，匹配 `[a-z0-9][a-z0-9-]*\.md`。禁止绝对路径、`..`、子目录与符号链接逃逸。正文文件是事实的家，YAML 中的 `summary` 只是一行索引，不重复正文。

### id 规则

- 匹配 `[a-z0-9][a-z0-9-]*`，不得以连字符开头或结尾；校验只按这条正则，不要求前缀。
- 新对象由插件在创建时生成，UI 与工具都不收 id：scope 用 `s-` 前缀，card 用 `c-` 前缀，后接 6 位十六进制随机后缀，如 `s-4f2a9c`、`c-81b7de`。
- 生成时检查占用，冲突就重新抽取；scope id 在 root 内唯一（含 `archived/`），card id 在 scope 内唯一。
- scope id 是目录名与 `scope.yaml` 中 `id` 的值；card id 是文件名与 `card.yaml` 中 `id` 的值。
- 标题可以修改，id 不可修改。重命名需要新建对象并迁移引用，v1 不提供。
- 标题与 `description` 承载语义，id 只是寻址用的稳定标识；新对象的 id 从创建结果里读。

## 状态

状态是写明的标签；插件只校验取值，不校验迁移顺序。UI 与工具都可以更改状态。

### Scope

| 状态 | 含义 |
|---|---|
| `active` | 正在推进 |
| `paused` | 主动搁置，保留在活跃列表 |
| `done` | 目标达成 |
| `abandoned` | 放弃，不再推进 |

### Card

| 状态 | 含义 |
|---|---|
| `todo` | 尚未开始 |
| `doing` | 正在推进 |
| `review` | 已提交，等待确认 |
| `done` | 已完成，人已确认 |
| `dropped` | 不做了 |

约定的推进路径是 `todo → doing → review → done`，但插件不阻止跳转，也不按上下游判定。`blocked` 与 `ready` 由 `depends-on` 派生，不写入文件，只服务于阅读：依赖满足的判定是上游状态为 `done`。

归档只改变目录位置，不改变 scope 的 `state`；归档后仍可读出它是 `done` 还是 `abandoned`。

## 工具

工具名使用 snake_case。读取类工具返回 YAML 解析结果与 notes 索引；note 正文由 `note_get` 读取，`read` 仍可用于其它文件。`card_list` 例外：默认返回调度视图，`detail` 为 true 时才返回完整字段。

| 工具 | 作用 |
|---|---|
| `scope_list` | 列出 root 下的 scope 与状态 |
| `scope_get` | 读取一个 scope 的字段与 notes 索引 |
| `scope_create` | 新建 scope 目录与 `scope.yaml`；id 由 Host 生成 |
| `scope_update` | 修改 scope 字段，包括状态 |
| `scope_archive` | 把 scope 目录移动到 `archived/`；只要求 scope 状态为 `done` 或 `abandoned`，卡片状态不影响归档；不改写 `state` |
| `scope_delete` | 删除 `archived/` 下的 scope 及其 `cards/` 与 `notes/`；其他 scope 不受影响 |
| `card_list` | 列出一个 scope 的卡片调度视图（id、标题、状态、ready、blocked、depends-on），可按键状态过滤与限条数；正文与 notes 索引用 `card_get` |
| `card_get` | 读取一张卡的字段与 notes 索引 |
| `card_create` | 新建卡片并校验 `depends-on`；id 由 Host 生成 |
| `card_update` | 修改卡片字段、状态与 `depends-on` |
| `card_split` | 把一张卡拆成多张，保持 DAG 并重定向下游依赖；拆出的卡 id 由 Host 生成 |
| `note_write` | 写入 note 正文文件并在 scope 或 card 上增加引用 |
| `note_get` | 按 scope 与文件名读取被引用的 note 正文，返回 owner 与绝对路径；拒绝越权文件名、未引用文件与缺失文件 |
| `scope_doc` | 读取插件内置文档；topic 为 `notes`、`format` 或 `workflow`，不传返回目录 |
| `scope_config` | 无参数只读；带 root 时校验必须是已存在目录，并通过 configEditor 持久化到 profile 配置 |
| `scope_doctor` | 校验 root 下的结构与引用，返回带文件路径的错误 |

依赖边通过 `card_create` / `card_update` 的 `depends-on` 字段维护；`card_split` 会重定向下游边并保持无环、无悬空。

## 人的干预

插件没有 inbox、gate 或审批对象。执行中发现新问题时，当场调用 `card_create` 或 `card_split` 并补依赖边：

- 阻塞当前卡的新卡，放在当前卡的上游；
- 当前卡的后续工作，放在下游。

人可以在任何时候修改任何字段、状态或 notes，也可以通过 UI 执行同一操作。插件不区分“仅人”与“允许 agent”的动作；哪些操作需要先问用户，由静态约定段与人的习惯决定。

卡片的重入信息以 notes 为准。人结束一段工作前，应把决策、读过的文件、commit、未决问题与下一步写进 notes；插件不保存会话副本。

### 人工确认

工具不区分“仅人”与“允许 agent”的动作；确认点由静态约定段与 `GUIDE.md` 的 `workflow` 节承载。默认约定：

- 卡片状态由人推进，agent 只写开工这一步：开工时把卡片从 `todo` 置为 `doing`；卡片已是 `doing` 就保持不动，处于 `review`、`done`、`dropped` 时先问人。完成后不置 `review` 或 `done`，只停下回报改动、证据与风险；人对照 `description` 判断，自己把卡片推进到下一个状态。确认没有任何自动判据。
- 一条用户指令默认只推进一张卡。“从 X 开始”表示把 X 做完并回报；“继续”表示推进下一张；只有人明确说“不用确认”“一路做完”时才允许连续推进。
- 新建 scope 或开始一轮优化前，先确认目标、范围与是否建卡；目标含糊时先问清，不替人推断方向，也不先做审计或计划再让人接受。
- 提交的回复包含改动、证据、否掉的方案、下一张卡与风险；未确认前不触碰下游卡。
- 写操作都要停下确认；只读检查不推进卡片，不设其他例外。
- 静态约定段只放一行指针，完整规则以 `GUIDE.md` 的 `workflow` 节为唯一事实源。

## 上下文

插件只注册一段静态约定段，不注入 scope 内容，不注册全局索引段。

### 静态约定段

注册为 system prompt section，order 约 3300，位于各工具守则之后、`TOOLS_SDK` 之前。仅在已配置 `root` 且工具已注册时渲染，否则返回空串。配置项 `prompt.conventions` 默认开启。

```text
## Scope Graph

本机启用了 scope-graph。数据在插件设置的 root 目录（不是当前会话的 cwd）：scope 与卡片是 YAML，note 正文用 note_get 读取。也可以直接编辑文件，改完用 scope_doctor 校验；格式细节见 scope_doc()。

工具：
- 读：scope_list、scope_get、card_list（调度视图：id／标题／状态／依赖）、card_get（单卡正文与 notes 索引）、note_get（note 正文）、scope_doc
- 写：scope_create、scope_update、scope_archive、scope_delete、card_create、card_update、card_split、note_write
- 校验：scope_doctor
- 配置：scope_config（无参数读取；带 root 是写入，必须指向已存在目录）
依赖边用 card_update 的 depends-on 字段补。

规则：
- 开工前先读当前 scope 与 card；卡可跨会话，重入信息以 card 的 notes 为准。
- card_list 只给调度视图（id／标题／状态／ready／blocked／依赖），不含 description 与 notes 索引；要看正文用 card_get 单卡取，不要为了读正文拉整张表。
- 新建 scope 或开始优化前先确认目标与范围；含糊先问，不替人定方向，不先替人做审计与计划。
- state 只在开工时写：把卡片从 todo 置为 doing（已是 doing 就不动），完成不改状态，回报改动、证据与风险并停下；一次只推进一张卡，细节见 scope_doc('workflow')。
- 新发现当场 card_create 或 card_split，并补依赖边：阻塞当前卡的放上游，后续工作放下游。
- 读取 note 正文用 note_get，不要从 DSH 配置目录推导 scope root。
- 写 notes 前先读 scope_doc('notes')；概要：一条一个事实，同一事实不写两处，正文放 notes/ 文件，YAML 只留一行索引。
- scope id 与 card id 在创建时生成，不可改；改标题不动 id。
```

### 渐进式披露

插件包内附 `GUIDE.md`，包含 `format`（文件格式与结构规则）、`notes`（notes 写作标准）与 `workflow`（人工确认与推进粒度）三节。`scope_doc(topic)` 读取对应正文；不传 topic 返回目录。静态约定段只保留摘要与指针。

notes 标准的核心：一条 note 只记一个当前事实；同一事实不写两处；决策保留“选了什么、为什么、否掉了什么”；不写变更叙事、时间戳与工具调用流水；事实被推翻时就地改写或删除。完整正文以 `GUIDE.md` 为唯一事实源。

## UI

主界面是 DSH 原生的左侧栏条目与主区面板，通过客户端服务 `slots` 的 `sidebar.panellist` 与 `main` 两个槽注册：

```ts
ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist',
  id: 'scope-graph',
  order: 5,
  label: () => 'dsh-scope-graph',
}, PanelIcon)))

ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
  name: 'main',
  key: 'scope-graph',
  inject: () => ({ ctx }),
}, ScopeBoardView)))
```

- 左侧栏条目位于“插件”与“自动化任务”之间，标题固定为 `dsh-scope-graph`；点击条目把主区切换到 scope 面板。条目与主面板使用同一个 id。
- 面板占满主区，读取 root 下的全部 scope，不绑定单个会话；没有打开会话时也能用。
- 插件声明注入 `slots`，不注册 better-sidebar 标签页，也不调用它的服务。
- 面板包含：scope 列表（活跃与归档）、卡片图、卡片详情、notes 索引与链接、`scope_doctor` 错误、未配置 root 时的目录选择入口。卡片图有依赖与状态两个视图；依赖视图里活跃卡是完整卡，`done` 与 `dropped` 收成压缩史行；状态视图只放 `todo`、`doing`、`review`，已完结收进折叠区；不出现“层”概念与基于层的入口。
- 点击带文件的 note 或校验报告里的文件路径时，用系统默认关联应用打开对应文件；服务端只允许打开 root 内的普通文件，越界或不存在时报错且不启动应用。
- scope 头部同时提供“写 note”与“新建卡片”：前者写 scope 级 note，后者是无依赖新建入口；卡片图的空态里也有同一个新建入口。
- `review` 状态的卡片在详情标题行显示“确认完成”动作（对勾图标 + 文字），点击后置为 `done`；scope 头部显示待确认卡片数量。
- 卡片详情的依赖关系在容器宽 ≥ 1040 时放进右栏 288 宽的上游与下游两段，窄宽改为单列并排在描述之后；点击上游/下游行就地展开描述与摘要，并提供“打开详情”入口，不直接跳转；两段头部各提供“新建上游 / 新建下游”入口，建立“建卡 + 补当前卡依赖”两步写。
- 卡片状态切换用标题行三个图标加文字的动作按钮完成：开始（`todo` → `doing`）、标记完成（`doing` / `review` → `done`）、丢弃（任意状态 → `dropped`）。三者的可用性只看卡片自身状态，不看上下游；上下游只影响 `blocked` / `ready` 与状态视图的分组展示。丢弃与放弃 scope 同级，是状态流转，不弹二次确认、不染危险色；`dropped` 卡片可恢复为 `todo`（开始位置变成恢复按钮，对标 scope 的 `abandoned` → `active`）；其余反向迁移界面不提供。
- 已归档 scope 以中性 `archived` 标记取代状态圆点与状态色；左栏归档项只显示单行标题（溢出省略，悬停显示完整标题），不再重复卡片数与 `archived` 文字。归档与否由 `archived` 标志派生。
- scope 与卡片的状态文本都直接使用英文状态值：scope 为 `active`、`paused`、`done`、`abandoned`，卡片为 `todo`、`doing`、`review`、`done`、`dropped`；状态操作按钮与计数文案仍用中文。
- scope 标题栏常显“标记完成”与“放弃 scope”图标按钮；可用时 tooltip 说明动作，不可用时置灰并由 tooltip 说明原因。
- 标记完成仅在 `active` 或 `paused` 可用，点击直接把状态设为 `done`，不弹二次确认。
- 放弃 scope 在 `active`、`paused`、`done` 可用，点击直接把状态设为 `abandoned`，不弹二次确认；已归档 scope 的 `state` 只读。
- scope 标题栏还提供恢复/暂停双态按钮与归档按钮：`active` 显示暂停，点击置 `paused`；`paused`、`done`、`abandoned` 显示恢复，点击置 `active`；归档仅在状态为 `done` 或 `abandoned` 时可用，不检查卡片状态；不可用时置灰并由 tooltip 说明原因。
- scope 的 `⋯` 菜单已移除；新建 scope 与选择数据目录只在左侧栏提供入口。
- 已归档 scope 的删除入口使用垃圾桶图标并染危险色，保留二次确认；删除后该 scope 的卡片与 notes 一并移除。
- 左下角 doctor 校验整个 root；scope 标题栏的 doctor 只校验当前 scope，两份报告分别保留，标题区分“全部”与“当前 scope”。
- v1 只注册一个左侧栏条目与一个主区面板，不注册更多入口；不做拖拽排版、甘特图与复杂筛选。
- 新建入口有三处：scope 头部的无依赖新建、卡片悬停时浮出的“+ 上游 / + 下游”快捷条（完整卡与史行都有）、卡片详情依赖区的“新建上游 / 新建下游”。新建上游是“建卡 + 补当前卡依赖”两步写，第二步失败时提示手动补边。
- 新建 scope 与新建卡片的弹窗只收标题与描述，不收 id 与 `depends-on`：id 由 Host 生成并随创建结果返回；依赖边由入口决定——新建下游让新卡依赖锚点卡，新建上游在建完后把锚点卡挂到新卡，无依赖入口不加边。建完 scope 自动选中新 scope，建完卡片自动选中新卡片。
- 状态视图按 `depends-on` 派生分组为可开始、进行中、等待前置；两种视图都走 React Flow、共用同一个卡片组件（同样支持平移/缩放/拖拽），状态视图不画依赖边；视图选择只影响展示，不改变数据。
- 卡片图撑满主区剩余高度：首次进入与切换 scope 时按 1.0 的可读比例打开（整图放得下居中，放不下从左上开始），图比视口大时靠平移、迷你地图与“适应”按钮看全；“适应”按全图缩放，允许低于 1.0；画布提供“适应 / 缩小 / 放大”三个按钮，迷你地图在卡片数不少于 6 时出现。
- 依赖（DAG）视图渲染 root 下全部卡片，依赖关系完整可见：活跃卡是 170 × 144 的完整卡，`done` / `dropped` 收成 170 × 44 的史行（状态图标 + 标题，点击进详情）；状态视图仍把已完结收进折叠区。
- 卡片底部有复制 prompt 按钮：只带 scope / 卡片的标题与 id，以及“先读 scope_get / card_get、开工置 doing、完成后不改状态、回报并停下”的约定，不复制描述。
- 完整卡的底部右侧固定两个图标按钮：编辑（铅笔）与复制 prompt（剪贴板）。编辑弹窗可改标题与 `description`，`id` 只读，保存走 `card_update`；史行本身不带这两个按钮，编辑与复制在详情里完成，但悬停时同样有“+ 上游 / + 下游”快捷条。
- 卡片详情标题行提供同样的编辑与复制 prompt 入口，行为与卡片节点一致：复制内容相同，编辑打开同一个弹窗；复制成功与失败都有即时反馈。


## 校验

`scope_doctor` 与 UI 使用同一套校验。校验只读，不自动修复，不覆盖文件。

- YAML 可解析，`version` 受支持。
- 必填字段齐全，类型正确；未知字段作为警告报告。
- id 与文件名一致，符合 id 规则；scope id 在 root 内唯一，card id 在 scope 内唯一。
- `depends-on` 指向的卡片存在，不指向自身，不跨 scope；图中无环。
- 状态值在四个枚举内；`archived/` 下的 scope 状态必须为 `done` 或 `abandoned`。
- scope 归档时状态为 `done` 或 `abandoned`。
- notes 引用的文件存在、路径安全、后缀为 `.md`；同一文件没有被多条 note 引用；`notes/` 中没有未被引用的孤儿文件时给出警告。
- 每条错误包含文件路径、字段或对象、原因。

## 持久化与并发

- Host 是插件自身的唯一写入者；人也可能直接编辑文件。写入使用临时文件加原子 rename。
- 写入前重新读取目标文件并比较内容哈希（或 mtime 与大小）；文件在读取后被外部修改时拒绝写入并报告冲突，不静默覆盖。
- 监听文件变化，外部编辑后刷新 UI 与缓存；解析失败的文件保持原样并显示错误。
- 不保存历史、`updated` 或操作日志。覆盖式改写 notes 会丢失旧文本，这是明确接受的取舍。

## 运行环境与兼容

- DSH 0.2.2-rc.1 及以上的 web 与 desktop profile。
- `slots` 是必需的客户端服务；插件不依赖 better-sidebar。
- 纯本地运行，不联网，不存凭据。
- 运行时依赖仅 `yaml` 解析库；Host 半以普通 JavaScript 交付，无需构建；客户端源码在 `client/`（ES Module + JSX），用 esbuild 的 automatic runtime 打成单个 `dist/client.js`（`react` 与 `react/jsx-runtime` 由宿主提供，构建脚本为 `scripts/build.mjs`）。
- Windows 优先，路径处理兼容 macOS 与 Linux。
- 卸载插件后，root 下的文件保持可读；插件不删除用户数据。
- 1000 张卡片以内，列表、依赖视图与 `scope_doctor` 保持可用。

## 验收标准

1. 在空目录配置 root，创建一个 scope、5 张卡与 3 条依赖边；重启 DSH 后 UI 与文件一致。
2. 在会话 A 创建卡片，在会话 B 读取同一张卡并继续；卡上没有会话记录，notes 足以恢复上下文。
3. 执行中发现问题，调用 `card_create` 或 `card_split` 并补边；图仍无环、无悬空；不存在 inbox。
4. 手工编辑 YAML 后运行 `scope_doctor`，合法修改通过；非法修改报出文件路径且原文件未被覆盖。
5. scope 状态为 `done` 或 `abandoned` 后即可归档，与卡片状态无关（`abandoned` 的 scope 可以带着未完结卡片归档）；归档只改目录位置，不改 `state`；卡片没有归档状态。
6. 左侧栏出现 `dsh-scope-graph` 条目，点击后主区显示 scope 与卡片；未安装 better-sidebar 时条目与面板照常可用，宿主正常启动；点击带文件的 note 或校验报告里的文件路径时，用系统默认关联应用打开对应文件，root 之外的文件被拒绝。
7. `scope_config` 能读回 root；设置不存在的路径或文件路径时拒绝且配置不变；已配置 root 时静态约定段出现；未配置时不出现；不存在全局索引段；`scope_doc('notes')` 返回 notes 标准；`scope_doc('workflow')` 返回人工确认规则。
8. UI 与工具并发写同一文件时，冲突被报告，没有静默覆盖。
9. 按 `workflow` 约定执行：一张卡开工置 `doing`，做完只回报、不改卡片状态，人自己推进；未确认不推进下游。
10. 已归档 scope 可删除，`cards/` 与 `notes/` 一并移除；未归档 scope 的删除请求被拒绝。
11. 新建 scope 与卡片不输入 id；生成的 id 形如 `s-4f2a9c`、`c-81b7de`，同一 root 内不重复；UI 建完自动选中新对象。
12. `note_get` 能读取 scope 或 card 引用的正文并返回 owner；未引用、缺失或非法文件名被拒绝；任意数据工具在 root 不存在或不是目录时报明确错误，不返回空列表。

## 待定

- npm 包发布信息与发布流程。
