# dsh-scope-graph 视觉与交互规范

本文件是 UI 的视觉与交互事实源，行为与数据以 [requirements.md](requirements.md) 为准；两者冲突时先改需求文档。

## 依据与约束

- 目标稿：仓库根目录的 `design.pen`（提交 8786be2），三个 frame 分别是 Scope Board、Card Detail、Root Picker Dialog；设计稿只画了深色，本规范负责映射到宿主两套主题。
- 主界面挂在 DSH 原生左侧栏条目（`sidebar.panellist`，order 5，标题 `dsh-scope-graph`）与主区键控面板（`main`）上；面板占满主区，插件不注册 better-sidebar 标签页。
- 只使用宿主主题 token，不写死颜色，不引入自定义主题或新依赖；样式集中在 `client/app.css`，组件只写 `sg-*` 类名，颜色通过 `.sg-root` 的 `--sg-*` 别名引用 `--dsw-*`；只有坐标、尺寸、状态色这类动态值走内联 `style`。
- 图标是 vendored 的 lucide SVG path，来源、快照与许可见 [icons.md](icons.md)。
- 宿主 token 取值以 DSH 仓库的 `packages/client/ui-theme/src/styles/design-platform.css`、`base.css`、`gradient-shadow-text.css` 为准；浅色定义在 `design-platform.css` 167–266 行，深色在 285–379 行。
- 设计稿里的十六进制值只作为对照记录，实现一律写 `var(--dsw-*)` 或基于它们派生。

## 颜色 token

| 用途 | 设计稿参考值 | 实现取值 |
| --- | --- | --- |
| 看板底 | `#121316` | `var(--dsw-alias-bg-base)` |
| 左栏底 | `#17181C` | `var(--dsw-specific-sidebar-fill)` |
| 泳道底 | `#15171B` | 深色 `color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base))`；浅色 `color-mix(in srgb, var(--dsw-alias-label-primary) 5%, var(--dsw-alias-bg-base))` |
| 卡片底 | `#23252B` | 深色 `color-mix(in srgb, var(--dsw-alias-label-primary) 9%, var(--dsw-alias-bg-base))`；浅色 `var(--dsw-alias-bg-base)` |
| chip、图标按钮、状态选择器底 | `#1E2128` | `transparent`，用 1px `var(--dsw-alias-border-l1)` 表达边界 |
| 悬停底 | 无 | `var(--dsw-alias-interactive-bg-hover)` |
| 常规边框 | `#2C2F37` | `var(--dsw-alias-border-l1)` |
| 强边框 | `#3A3E48` | `var(--dsw-alias-border-l2)` |
| 主文字 | `#ECEDEF` | `var(--dsw-alias-label-primary)` |
| 次文字 | `#9BA3AE` | `var(--dsw-alias-label-secondary)` |
| 弱文字 | `#6D747F` | `var(--dsw-alias-label-tertiary)` |
| 强调、进行中 | `#6BA6F0` | `var(--dsw-alias-state-business-primary)` |
| 可开始、成功 | `#4CC38A` | `var(--dsw-alias-state-success-primary)` |
| 阻塞、警告 | `#E0A458` | `var(--dsw-alias-state-warn-primary)` |
| 完成（scope） | `#4CC38A` | `var(--dsw-alias-state-success-primary)` |
| 放弃（scope） | `#EF5F65` | `var(--dsw-alias-state-error-primary)` |
| 已归档标记 | `#8A9099` | `var(--dsw-alias-label-tertiary)` |
| 错误、危险 | `#EF5F65` | `var(--dsw-alias-state-error-primary)` |
| 待办、空闲 | 无 | `var(--dsw-alias-state-idle-primary)` |
| 主按钮底 | `#ECEDEF` | `var(--dsw-alias-brand-primary)` |
| 主按钮文字 | `#15171B` | `var(--dsw-alias-bg-base)` |
| 连线 | `#4E5A6E` | `color-mix(in srgb, var(--dsw-alias-label-tertiary) 55%, transparent)` |
| 高亮连线 | 无 | `var(--dsw-alias-state-business-primary)` |
| 骨架屏 | 无 | `var(--dsw-alias-bg-skeleton)` |

设计稿里 chip 与图标按钮用 `#1E2128` 的抬升底，但宿主两套主题的 `bg-layer` 在浅色下与底色相同，抬升底无法通用，因此统一改成 `transparent` 加 1px 边框，再用悬停底色表达可点。

浅色主题里 `--dsw-alias-bg-layer-1/2/3` 与 `bg-base` 同为 `neutral-bluish-00`，所以层级不能靠 layer 底色区分。泳道与卡片用 `label-primary` 的低比例混色表达：深色下卡片比泳道再亮一档，浅色下泳道压灰、卡片保持白色，两种主题都是“卡片浮在泳道上”。主题切换由宿主的 `body[data-ds-dark-theme]` 驱动，两套混色比例写在 `client/app.css` 的同名属性选择器里，判断不再进 JS。

`.sg-root` 定义一层别名并映射到上表 token：`--sg-ink`、`--sg-ink-2`、`--sg-ink-3`、`--sg-line`、`--sg-line-2`、`--sg-bg`、`--sg-sidebar`、`--sg-accent`、`--sg-success`、`--sg-warn`、`--sg-error`、`--sg-hover`、`--sg-active`、`--sg-mask`、`--sg-brand`、`--sg-skeleton`、`--sg-elevation`、`--sg-font-mono`；组件样式只引用别名，不直接写 `--dsw-*`。

不覆盖宿主滚动条，沿用宿主默认样式。

## 状态语义

状态一律“颜色 + 文字”双编码，不允许只靠颜色区分。

| 对象 | 状态 | 文案 | 颜色 token |
| --- | --- | --- | --- |
| Scope | `active` | active | `--dsw-alias-state-business-primary` |
| Scope | `paused` | paused | `--dsw-alias-state-warn-primary` |
| Scope | `done` | done | `--dsw-alias-state-success-primary` |
| Scope | `abandoned` | abandoned | `--dsw-alias-state-error-primary` |
| Card | `todo` | todo | `--dsw-alias-state-idle-primary` |
| Card | `doing` | doing | `--dsw-alias-state-business-primary` |
| Card | `review` | review | `--dsw-alias-state-warn-primary` |
| Card | `done` | done | `--dsw-alias-state-success-primary` |
| Card | `dropped` | dropped | `--dsw-alias-state-error-primary` |

- scope 的完成与放弃使用结果色；归档优先级更高，已归档 scope 用中性 `archived` 标记取代状态色与状态 pill。左栏归档项压成灰点 + 单行标题，溢出时用 tooltip 补全标题，不重复卡片数。
- scope 与卡片的状态文案都直接使用英文状态值：scope 为 `active`、`paused`、`done`、`abandoned`，卡片为 `todo`、`doing`、`review`、`done`、`dropped`；状态操作按钮与计数文案仍用中文。
- 派生状态（`blocked` / `ready`）不在卡片面与详情显示；「开始」按钮在上游未完成时置灰并说明，已覆盖阻塞语义。
- 已完结指 `done` 或 `dropped`；这两种卡片整卡不再降低透明度，只用弱化标题色（`label-secondary`）表达，避免小字对比度不足。
- 状态 pill：底 `color-mix(in srgb, <状态色> 14%, transparent)`，边框 `color-mix(in srgb, <状态色> 40%, transparent)`，文字用状态色；圆角 20，内边距 3px 8px，字号 11。卡片详情不用 pill，用状态点 + 英文状态值。
- 说明文案用中文；状态 id、卡片 id、文件名才用等宽字体。

## 版式与尺寸

间距刻度：4、6、8、10、12、14、18、24。圆角：卡片、泳道、按钮、输入框 8；文件 chip 4；状态 pill 20；左栏 scope 项 8。

| 元素 | 尺寸 |
| --- | --- |
| 左栏 | 宽 216，内边距 14px 12px，纵向间距 14，右侧 1px 分隔线 |
| 左栏 scope 项 | 内边距 8px 10px，间距 5，圆角 8；选中态底 `color-mix(in srgb, var(--dsw-alias-label-primary) 7%, var(--dsw-specific-sidebar-fill))` + 1px 强边框 |
| 主区头部 | 内边距 15px 18px，间距 10，底部 1px 分隔线 |
| 主区内容 | 内边距 14px 18px，间距 12 |
| 泳道 | 宽 188，圆角 8，1px 常规边框；泳道内卡片从 9px 处开始 |
| 泳道间距 | 28（相邻卡片右边缘到左边缘 46） |
| 卡片 | 宽 170，高 138，内边距 10px 12px，间距 6，圆角 8，1px 边框；同列卡片间距 32（预留悬停操作条） |
| 卡片内容 | 状态行、13px 标题（2 行）、11px 描述（2 行）、元信息行；标题与描述超出 2 行省略 |
| 泳道头 | 高 16，间距 6，距泳道顶 9、左 9 |
| 泳道高度 | 取所有泳道内容高度的最大值，最后一列要计入“新建下游卡片”占位块（88 高） |
| 卡片图高度 | 等于泳道高度，最小 200；整页纵向滚动，图内只横向滚动 |
| 主区放下 3 列所需宽度 | 656（泳道 188 × 3 + 间距 28 × 2 + 内容内边距 36）；不足时卡片图横向滚动，不缩放、不压缩卡片 |

- 响应式：容器宽度 ≥ 880 时显示左栏（216）加主区；< 880 时左栏收起，scope 选择改成顶部横排条（每项显示状态点、名称与“N 卡 · M 待办”，可横向滚动），root 路径与 doctor 入口留在顶部工具条，主区占满宽度。宽度用 `ResizeObserver` 监听容器，浏览器内置 API，不引入依赖。
- 面板高宽由宿主主区决定（高度占满，不做整页滚动），下方尺寸与断点按面板容器宽度生效；面板切走后组件卸载，重新进入时回到第一个活跃 scope。
- 空态、加载、错误与 doctor banner 由 polish-states 定稿，但不得改变上面的尺寸与断点。

按钮：高度 30（内边距 6px 12px），圆角 8，字号 12；主按钮 600 字重，次按钮 500。图标按钮 26 × 26（左栏内 22 × 22），图标 12。输入框内边距 6px 8px，字号 12，圆角 8，底 `bg-base`，边框 `border-l2`。

## 字体层级

宿主最小字号 token 是 11px，设计稿里的 9–10.5px 统一上移到 11px；正文不小于 11px。

| 层级 | 用法 | 字号 / 字重 / 行高 |
| --- | --- | --- |
| 板级标题 | scope 标题、详情页卡片标题 | 20 / 600 / 1.3（字号对齐 `--dsw-font-l-20`） |
| 区块标题 | “卡片图”“Notes”“依赖关系” | 12 / 600 / 1.4 |
| 卡片标题、左栏选中项 | 卡片名、scope 名 | 13 / 600 / 1.35 |
| 左栏未选中项 | scope 名 | 13 / 500 / 1.35 |
| 正文 | 详情描述、notes 正文、依赖行 | 13 / 400 / 1.6 |
| 卡片描述、元信息 | 卡片 description、计数、时间、说明 | 11 / 400 / 1.5 |
| notes 摘要 | note 一行摘要 | 12 / 400 / 1.5 |
| 等宽元信息 | 卡片 id、依赖 id、文件名 | 11 / 400 / 1.4，字体 `var(--ds-font-family-code)` |
| 按钮文字 | 全部按钮 | 12 / 500，主按钮 600 |
| 状态药丸 | scope、卡片状态与派生状态 | 11 / 400 |

字体族沿用宿主 `--dsw-font-family`（不重新声明）。

## Scope 头部

- 标题 20/600、scope 状态 pill（状态点 + 英文状态值 + 状态色）、标题栏图标按钮（暂停/恢复、标记完成、放弃、归档、删除、刷新、doctor）；没有“更多操作”菜单。
- 元信息行 11px：创建日期、“N 张卡 · M 已完成”、有 `review` 卡片时追加“N 待确认”、“N 条 note”；右侧只有“写 note”，「新建卡片」入口只在卡片图（空态与“新建下游卡片”占位块）。

## 卡片图

- 一列一层依赖：第 1 层无上游，最后一层无下游；每列是一个泳道，泳道头写“第 N 层”与“N 张”，卡片在泳道内从上到下排列。区域头部在有 `review` 卡片时显示“N 张待确认”，卡片状态行显示 `review`。
- 卡片结构：第一行左侧 11px 等宽 id（溢出省略），右侧 5px 状态点 + 11px 英文状态值（用状态色）；第二行 13px 标题（600 字重、0.2px 字距、1.4 行高，最多 2 行，悬停时染 `state-business-primary`）；第三行起 11px 描述正文（最多 2 行）。卡片面不显示派生 pill 与上游依赖。tooltip 只放完整标题与完整描述，不重复 id 与状态；派生状态仍出现在详情与图例。卡片底部右侧固定两个 20px 图标按钮：编辑（铅笔）与复制 prompt（剪贴板），编辑弹窗可改标题与描述，id 只读。
- 卡片可点击进入详情；悬停时底色加深、边框变强并高亮上下游连线，键盘 Tab 可聚焦，Enter 或空格进入详情。
- 选中或进入详情的卡片：1px 边框换成 `state-business-primary`，并用 `box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary)` 补足视觉 2px，不能用改 `border-width` 的方式（会挤动内容）。
- 连线：从上游卡片右边缘中点到下游卡片左边缘中点，三次贝塞尔，控制点水平偏移 23；默认 1px 弱色，悬停、聚焦或选中卡片的上下游连线用 `state-business-primary` 且 1.5px。不画箭头。终态卡（`done`、`dropped`）不进泳道，也不画指向它们的依赖边。
- 已完结折叠区：卡片图下方一行“已完结 · N”，默认收起，展开后列出一行一张：状态点 + 13px 标题 + 11px 等宽 id + 状态文案，点击进入详情；没有终态卡时不显示这一行。
- 背景：不再重复父容器底色，不画点阵；用泳道底与边框区分。设计稿的点阵背景在浅色下几乎不可见，已废弃。
- 层级不再用逐层染色表达；层级由列位置与泳道头表达，避免与状态色抢注意力。
- 空列（某层没有卡片）不渲染泳道；最后一层末尾放“新建下游卡片”占位块：170 × 88，圆角 8，虚线强边框，居中放加号与两行说明（11px），点击预填当前 scope，并把该泳道现有卡片 id 自动填进 `depends-on`。
- 卡片图横向滚动，不提供缩放、拖拽或适应宽度；滚动容器保留 1px 边框与 8 圆角。纵向由主区整页滚动，图内不再有纵向滚动条。

## 卡片详情

- 详情是独立视图，与卡片图互斥：进入后主区整块换成详情，顶部是带返回箭头面包屑（“scope 名 / 卡片图 / 卡片详情”）；底部工作台里不再把详情挂到图下面。
- 头部：面包屑 12px、标题 20/600、状态（6px 状态点 + 12px 英文状态值，用状态色）。标题行右侧分两组 26px 图标按钮，中间用 1px、16px 高的分隔线隔开：内容组是修改（铅笔）与复制 prompt（剪贴板），复制成功后图标换成对勾并保持约 1.6s，失败时图标染 `--sg-error`，tooltip 同步写“复制失败”；状态组是开始（`todo` → `doing`，上游未完成时置灰并说明；`dropped` 时同位置变成“恢复”，点击恢复为 `todo`）、打勾（`doing` → `done`，`review` 时文案“确认完成”）、垃圾桶（任意 → `dropped`，有未完成下游时置灰并说明）。垃圾桶是状态流转（对标 scope 的放弃），不染危险色、不弹确认。不再显示派生 pill。
- 正文分区：描述（13px 正文）、依赖关系（左右两栏：左“上游 · N”、右“下游 · N”，每栏最小 220px、窄宽折行；点击行就地展开目标与“note N 条”，并提供“打开详情”入口，不直接跳转）、Notes（摘要 12px + 文件 chip 或“内联” + 右侧箭头；带文件的整行可点开）。不提供“同 scope 其他卡片”区块，详情只聚焦当前卡片。
- 数据模型没有验收标准字段，卡片只有 `description`；验收由人对照描述判断，所以不画可勾选复选框，也不显示条目数；设计稿里的“验收 1/3”与“创建于”需要新增字段，属于非目标。
- 底部操作栏固定在详情底部：只放错误提示与“写 note”；状态切换全部在标题行的图标按钮完成，不再有状态选择器与主按钮。卡片没有归档按钮。
- 归档 scope、删除 scope 属于破坏性操作：点击后弹确认对话框，写明影响（例如“会永久移除卡片与 notes”），确认后才提交；放弃 scope、标记完成与丢弃卡片是状态流转，不弹确认。失败时在操作附近显示错误，不放到顶部工具条。
- 返回卡片图时保留纵向滚动位置与选中卡片。
- 未配置 root 时用独立对话框（设计稿 03）：标题“Scope Graph · 设置 root”、说明文字、目录行（未选择目录 + “浏览…”）、“纯本地，不联网”提示、底部“取消”“选择目录”；关闭或取消后主区保留“还没有选择数据目录”的引导面板。

## 动效与可访问性

- 只做 120ms 的 `ease` 过渡：悬停底色、边框与选中描边。列表渲染、刷新、加载、视图切换不做动画。
- 交互反馈：卡片 hover 上移 1px 并加一层基于 `--sg-ink` 的柔和阴影，选中时改用强调色描边加同色光晕；按钮、图标按钮、左栏条目、note 行、doctor 卡片 hover 时染 `--sg-hover` 并加深边框；文字型按钮 hover 加下划线。
- 入场动效：弹窗遮罩 120ms 淡入、面板 140ms 上移 4px 淡入；加载骨架用一条 1.4s 循环的高光扫过（`sg-shimmer`），不用“加载中…”文本。
- 尊重系统“减少动态效果”设置：`client/app.css` 里用 `@media (prefers-reduced-motion: reduce)` 关掉上面全部过渡、位移与动画，不改变任何布局，也不依赖 JS 判断。
- 没有纯颜色编码的信息；状态点旁边必须有文字。
- 键盘：卡片可聚焦，聚焦时用 2px `state-business-primary` 轮廓（`:focus-visible`）；按钮沿用宿主默认聚焦样式；Enter 与空格触发主要动作；Esc 关闭对话框与状态选择器。
- 加载用 `bg-skeleton` 的占位块，不用“加载中…”文本；空态、错误态在 polish-states 里定稿。

## 图标操作

- 左侧栏条目图标由宿主渲染，使用 lucide `network`，尺寸随宿主（16 或 18），不额外加容器；条目文字即 `dsh-scope-graph`。
- scope 标题栏常显一组 26px 图标按钮：恢复/暂停（双态）、标记完成、放弃 scope、归档 scope；已归档 scope 额外显示红色垃圾桶的删除按钮，非当前状态可用的按钮置灰。
- 可用状态：恢复/暂停中，`active` 显示暂停、点击置 `paused`，`paused`、`done`、`abandoned` 显示恢复、点击置 `active`；标记完成仅 `active`、`paused`；放弃在 `active`、`paused`、`done`；归档在 `done`、`abandoned` 且全部卡片终态。不可用时按钮 40% 透明度、`cursor: not-allowed`，使用 `aria-disabled` 而非原生 `disabled`，保证 tooltip 可见。
- tooltip 写行为或原因：可用时写“把 scope 状态设为 …”或“把 scope 目录移到 archived/”；不可用时写“当前状态为「…」，不能…”或“仍有 N 张卡片未完结”；已归档写“已归档 scope 不可修改状态”。
- 恢复/暂停、标记完成与放弃不弹二次确认；删除 scope 与归档 scope 仍弹确认对话框。
- `⋯` 菜单已移除，新建 scope 与选择数据目录只在左侧栏提供。

## 落地约定

- 颜色只允许写 `var(--dsw-*)` 或由它们构成的 `color-mix()`；新增颜色前先查宿主 token 表。
- 字号用上表数值；不得再出现 9px、10px、10.5px 的文本。
- 间距只用上表刻度，不加任意值。
- 保持一份样式表：`client/app.css` 由 esbuild 以字符串打进 bundle，插件激活时注入单个 `<style data-scope-graph>`；hover、focus-visible、禁用态用 CSS 伪类，不再用 React 状态模拟。
- 动态值只走内联 `style`：卡片与泳道的坐标、泳道高度、状态色、骨架条宽度；其余属性一律落在类名里。
- 客户端组件全部用 JSX（esbuild automatic runtime，`react/jsx-runtime` 由宿主提供）；不保留 `React.createElement` 别名，图标由 `svgIcon()` 组件渲染。
- `client/index.jsx` 用 `CARD` 常量承载卡片与泳道尺寸（`width: 170, height: 118, lane: 188, laneGap: 28, cardGap: 10, pad: 9, head: 22, tile: 88, minHeight: 200`），`DUAL_PANE_MIN = 880` 承载响应式断点，字号与颜色从本文件的取值直接落到样式对象；客户端由 `scripts/build.mjs`（esbuild）打包成 `dist/client.js`，文件名与路径变化不改变本节约定。

## 不做

- 拖拽编排、缩放控件、甘特图、复杂筛选与排序。
- 自定义主题、浅色单独配色、点阵或网格背景。
- 复杂动画系统与页面级过渡。

- DAG 与状态视图都用 React Flow 渲染、共用同一个卡片组件：卡片（含已完结）悬停都会显示 + 前置 / + 后置；状态视图按三列分组且不画连线；画布可平移、缩放（0.4–1.6）、节点可拖拽，初次进入与切换 scope 时 fitView；拖拽位置只在当前会话内保留，卡片集合或依赖变化后重新按 dagre 布局。
