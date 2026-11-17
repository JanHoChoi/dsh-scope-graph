# dsh-scope-graph 视觉与交互规范

本文件是 UI 的视觉与交互事实源，行为与数据以 [requirements.md](requirements.md) 为准；两者冲突时先改需求文档。

## 依据与约束

- 目标稿：仓库根目录的 `design.pen` 只覆盖早期的分层看板与状态分组稿，已被“活跃卡 + 史行”的依赖图取代；当前视觉以本文件为准。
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
| 结构线（分隔线、卡片边框） | `#2C2F37` | `color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent)` |
| 强结构线（悬停边框、输入框、弹窗） | `#3A3E48` | `color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent)` |
| 浅层面（史行、空态块、分段控件底） | `#1E2128` | 浅色 4%、深色 6% 的 `label-primary` 混色 |
| 抬升面（悬停底） | 无 | 浅色 7%、深色 10% 的 `label-primary` 混色 |
| 卡片底 | `#23252B` | 浅色 `var(--dsw-alias-bg-base)`；深色 9% 混色 |
| 主文字 | `#ECEDEF` | `var(--dsw-alias-label-primary)` |
| 次文字 | `#9BA3AE` | `var(--dsw-alias-label-secondary)` |
| 弱文字 | `#6D747F` | `var(--dsw-alias-label-tertiary)` |
| 强调、进行中 | `#6BA6F0` | `var(--dsw-alias-state-business-primary)` |
| 可开始、成功、done | `#4CC38A` | `var(--dsw-alias-state-success-primary)` |
| 阻塞、警告、review | `#E0A458` | `var(--dsw-alias-state-warn-primary)` |
| 放弃、错误、dropped | `#EF5F65` | `var(--dsw-alias-state-error-primary)` |
| 待办、空闲 | 无 | `var(--dsw-alias-state-idle-primary)` |
| 主按钮底 | `#ECEDEF` | `var(--dsw-alias-brand-primary)` |
| 主按钮文字 | `#15171B` | `var(--dsw-alias-bg-base)` |
| 依赖连线 | `#4E5A6E` | `color-mix(in srgb, var(--dsw-alias-label-primary) 25%, transparent)` |
| 高亮连线 | 无 | `var(--dsw-alias-state-business-primary)` |
| 卡片阴影 | 无 | `0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent)` |
| 抬升阴影 | 无 | `0 4px 14px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent)` |
| 骨架屏 | 无 | `var(--dsw-alias-bg-skeleton)` |

浅色主题里 `--dsw-alias-bg-layer-1/2/3` 与 `bg-base` 同为 `neutral-bluish-00`，层级不能靠 layer 底色区分，因此层面与结构线都用 `label-primary` 的低比例混色表达：深色下卡片比史行再亮一档，浅色下史行压灰、卡片保持白色。主题切换由宿主的 `body[data-ds-dark-theme]` 驱动，深色覆盖写在 `client/app.css` 的 `[data-ds-dark-theme] .sg-root` 里，判断不进 JS。

`.sg-root` 定义一层别名并映射到上表 token：`--sg-ink`、`--sg-ink-2`、`--sg-ink-3`、`--sg-rule`、`--sg-rule-2`、`--sg-surface`、`--sg-surface-2`、`--sg-card-bg`、`--sg-shadow`、`--sg-shadow-raised`、`--sg-bg`、`--sg-sidebar`、`--sg-accent`、`--sg-success`、`--sg-warn`、`--sg-error`、`--sg-hover`、`--sg-active`、`--sg-mask`、`--sg-brand`、`--sg-skeleton`、`--sg-elevation`、`--sg-font-mono`；组件样式只引用别名，不直接写 `--dsw-*`。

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

- 不再有状态 pill：scope 状态在标题右侧用 6px 圆点 + 12px 英文值；卡片状态在卡片首行用 6px 圆点 + 11px 英文值。状态色只染圆点与该行文字。
- 已归档 scope 用 `archive` 图标 + `archived` 取代状态圆点与状态色，整体用弱文字色；左栏归档项只显示 5px 灰点与单行标题，溢出时用 tooltip 补全，不重复卡片数。
- 卡片首行左侧是状态，右侧是等宽 id；`doing` 与 `review` 的完整卡在左边框内再加一条 2px 状态色脊线，标出“正在做、待确认”，其余状态不画脊线。
- 史行（`done` / `dropped`）只用 11px 状态图标表达终态：`done` 用对勾、`dropped` 用叉，标题染次文字色；完整状态文字在详情提供。
- 派生状态（`blocked` / `ready`）不在卡片面与史行显示；「开始」按钮在上游未完成时置灰并说明，已覆盖阻塞语义。
- 已完结卡不使用整体透明度，避免小字对比度不足。
- 说明文案用中文；状态 id、卡片 id、文件名才用等宽字体。

## 版式与尺寸

间距刻度：2、4、6、8、10、12、14、18、24、28；2 只用于工具栏这类贴边内边距，1–2px 留给描边与脊线。圆角：卡片、史行 8；按钮、输入框、图标按钮、分段控件 7；左栏条目与工具行 6；画布工具、卡内按钮 5；文件 chip 4；空态块 10；弹窗 12；状态圆点 50%。

| 元素 | 尺寸 |
| --- | --- |
| 左栏 | 宽 216，内边距 14px 12px，纵向间距 12，右侧 1px 结构线 |
| 左栏 scope 项 | 内边距 8px 10px，间距 4，圆角 6；选中态 2px 强调色左脊 + 4% 浅层面 |
| 主区头部 | 内边距 16px 18px 12px，间距 8，底部 1px 结构线 |
| 主区内容 | 内边距 14px 18px 18px，间距 12 |
| 卡片 | 宽 170，高 144，内边距 10px 12px，间距 6，圆角 8，1px 结构线 |
| 史行 | 宽 170，高 44，内边距 0 12px，圆角 8 |
| 依赖图间距 | 同列 40（给悬停快捷条留出高度），列间 52，外边距 9 |
| 状态视图 | 列宽 170，列间 64，列头 26，行间 40（同样给快捷条留高度），按内容高度 280–560 |
| 初始视口 | 缩放 1.0，内边距 28；整图放得下居中，放不下从左上开始 |
| 缩放范围 | 0.4–1.6；「适应」按全图缩放 |
| 迷你地图 | 108 × 70，卡片数 ≥ 6 时显示 |
| 画布工具栏 | 左下角，24 × 24 按钮 + 2 内边距 |
| 详情两列 | 容器宽 ≥ 1040 时启用，右列 288，列间 32；描述最大 72ch |

- 响应式：容器宽度 ≥ 880 时显示左栏（216）加主区；< 880 时左栏收起，scope 选择改成顶部标签条（每项显示状态点、名称，有待办时追加“N 待办”，可横向滚动），目录与 doctor 入口留在标签条右侧，主区占满宽度。宽度用 `ResizeObserver` 监听容器，浏览器内置 API，不引入依赖。
- 面板高宽由宿主主区决定（高度占满，不做整页滚动），下方尺寸与断点按面板容器宽度生效；面板切走后组件卸载，重新进入时回到第一个活跃 scope。
- 空态、加载、错误与 doctor banner 不得改变上面的尺寸与断点。

按钮：高度 28（内边距 0 11px），圆角 7，字号 12；主按钮 600 字重，次按钮 500。图标按钮 26 × 26（左栏内 22 × 22），图标 12–13。输入框内边距 6px 8px，字号 12，圆角 7，底 `bg-base`，边框强结构线。

## 字体层级

宿主最小字号 token 是 11px，正文不小于 11px。

| 层级 | 用法 | 字号 / 字重 / 行高 |
| --- | --- | --- |
| 板级标题 | scope 标题、详情页卡片标题 | 20 / 600 / 1.3（字号对齐 `--dsw-font-l-20`） |
| 弹窗标题、空态标题 | 对话框与空态 | 15 / 600 / 1.4 |
| 区块标题 | “卡片图”“描述”“依赖关系”“Notes”、左栏选中项 | 12 / 600 / 1.5 |
| 卡片标题、scope 名 | 卡片名、左栏 scope 名 | 13 / 600 / 1.35 |
| 左栏未选中项 | scope 名 | 13 / 500 / 1.35 |
| 正文 | 详情描述、notes 正文、依赖行 | 13 / 400 / 1.65 |
| 卡片描述、元信息、说明 | 卡片 description、计数、时间、说明 | 11 / 400 / 1.5 |
| notes 摘要 | note 一行摘要 | 12 / 400 / 1.5 |
| 等宽元信息 | 卡片 id、依赖 id、文件名、目录路径 | 11 / 400 / 1.4，字体 `var(--ds-font-family-code)` |
| 按钮文字 | 全部按钮 | 12 / 500，主按钮 600 |
| 状态文字 | scope 状态 12，卡片状态 11 | 400 |

字体族沿用宿主 `--dsw-font-family`（不重新声明）。数字统一 `font-variant-numeric: tabular-nums`。

## Scope 头部

- 标题 20/600 + 状态圆点与英文状态值。
- 右侧动作分三组，组间用 1px、16px 高的分隔线隔开：第一组是暂停/恢复（双态）、标记完成、放弃 scope；第二组是归档 scope（已归档时换成染危险色的删除）；第三组是刷新与 doctor。全部是 26px 图标按钮，默认无边框，悬停才出边框与底色；没有“更多操作”菜单。
- 元信息行 11px：创建日期、“N 张卡 · M 已完成”、有 `review` 卡片时追加“N 待确认”（染警告色）、“N 条 note”；右侧只有“写 note”（写 scope 级 note）与“新建卡片”（无依赖新建）。

## 卡片图

- 依赖视图（默认）：一列一层，从左到右排；活跃卡是完整卡，`done` / `dropped` 收成史行；依赖边从上游右边缘连到下游左边缘，1px 弱色贝塞尔，不画箭头；悬停、聚焦或选中卡片的上下游边用强调色 1.5px。
- 完整卡结构：首行状态点 + 状态值（左）与等宽 id（右，溢出省略）；标题 13/600 最多 2 行；描述 11px 最多 2 行；底部“无上游 / 上游 N”与编辑、复制两个 20px 图标按钮。
- 史行结构：11px 状态图标 + 11px 标题单行；点击进详情，tooltip 给出完整标题、id 与状态。
- 悬停：边框变强、阴影抬升、卡片标题染强调色；不做位移，避免指针在 1px 边界抖动。卡片下方 6px 处浮出“+ 上游 / + 下游”快捷条（`sg-card-quick`，高 20px 的小按钮、浅层面 + 阴影），完整卡与史行都有；快捷条绝对定位、不占节点高度，外层留 6px 触发带保证从卡片移到按钮不掉悬停。
- 选中：1px 强调色边框，再用 `box-shadow: 0 0 0 1px` 同色补足视觉 2px，不能改 `border-width`（会挤动内容）。焦点环 2px 强调色。
- 平移、缩放 0.4–1.6、节点可拖拽；拖拽位置只在当前会话内保留，卡片集合或依赖变化后重新按 dagre 布局。
- 打开图时保持 1.0 的阅读比例：整图放得下就居中，放不下就从左上开始，先读第一列。左下角「适应 / 缩小 / 放大」三个按钮；「适应」按全图缩放，允许低于 1.0。
- 卡片数 ≥ 6 时右下角显示迷你地图，可拖动与点击定位；卡片少于 6 张时不显示，避免遮挡。
- 状态视图：三列（可开始、进行中、等待前置），列头 12px 标题 + 11px 计数，列头下 1px 结构线；不画连线；已完结收进下方折叠区，一行一条。
- 空态：浅层面块（最大宽 460）+ 空态标题 + 一句说明 + 主按钮；不放虚线框。
- 背景不画点阵或网格，靠卡片、史行与连线区分层级；层级不再用逐层染色表达。

## 卡片详情

- 面包屑 12px（“scope 名 / 卡片图 / 卡片详情”），标题 20/600 + 状态圆点与英文状态值。
- 动作组：开始（`todo` → `doing`，上游未完成时置灰；`dropped` 时变成恢复）、标记完成（`doing` / `review` → `done`，`review` 时文案“确认完成”）、丢弃（任意 → `dropped`，有未完成下游时置灰）。三个按钮是图标 + 文字，高 26；当前该做的那一个染目标状态色（开始染进行中色、完成染成功色、恢复染空闲色），其余为中性。分隔线后是修改与复制 prompt 两个 26px 图标按钮。
- 丢弃是状态流转（对标 scope 的放弃），不染危险色、不弹确认；归档与删除 scope 才弹确认。
- 元信息行：等宽 id chip、note 数、上游与下游数。
- 正文在容器 ≥ 1040 时分两列：左列是描述（13px/1.65，最大 72ch）与 Notes，右列 288 是依赖关系（上游、下游上下两段，各带“新建上游 / 新建下游”入口）。< 1040 时单列，顺序为描述、依赖关系、Notes。
- 依赖行点击就地展开描述与 note 数，并提供“打开详情”入口，不直接跳转。
- 错误提示显示在正文顶部；不再有底部操作栏，“写 note”放在 Notes 区头部。
- 已完结卡的三个状态动作都不可用（40% 透明度 + tooltip 说明原因）。

## 弹窗

- 遮罩用 `bg-mask-2`，面板 12 圆角、强结构线边框、`elevation-panel` 阴影，宽 `min(440px, 100%)`，内边距 16px 18px，间距 12。
- 标题行右侧是关闭按钮；说明文字单独一行，12px、次文字色。
- 破坏性确认（归档、删除 scope）写明影响，确认按钮才染危险色。

## 动效与可访问性

- 只做 120ms 的 `ease` 过渡：悬停底色、边框、阴影、选中描边与快捷条的淡入。列表渲染、刷新、加载、视图切换不做动画。
- 入场动效：弹窗遮罩 120ms 淡入、面板 140ms 上移 4px 淡入；加载骨架用一条 1.4s 循环的高光扫过（`sg-shimmer`），不用“加载中…”文本。
- 尊重系统“减少动态效果”设置：`client/app.css` 里用 `@media (prefers-reduced-motion: reduce)` 关掉上面全部过渡、位移与动画，不改变任何布局，也不依赖 JS 判断。
- 没有纯颜色编码的信息；状态圆点旁边必须有文字，史行的状态文字在详情提供。
- 键盘：卡片可聚焦，聚焦时用 2px `state-business-primary` 轮廓；史行是原生按钮；Enter 与空格进入详情；Esc 关闭对话框与状态选择器；按钮沿用宿主默认聚焦样式。

## 图标操作

- 左侧栏条目图标由宿主渲染，使用 lucide `network`，尺寸随宿主（16 或 18），不额外加容器；条目文字即 `dsh-scope-graph`。
- 可用状态：恢复/暂停中，`active` 显示暂停、点击置 `paused`，`paused`、`done`、`abandoned` 显示恢复、点击置 `active`；标记完成仅 `active`、`paused`；放弃在 `active`、`paused`、`done`；归档在 `done`、`abandoned` 且全部卡片终态。不可用时按钮 40% 透明度、`cursor: not-allowed`，使用 `aria-disabled` 而非原生 `disabled`，保证 tooltip 可见。
- tooltip 写行为或原因：可用时写“把 scope 状态设为 …”或“把 scope 目录移到 archived/”；不可用时写“当前状态为「…」，不能…”或“仍有 N 张卡片未完结”；已归档写“已归档 scope 不可修改状态”。
- 恢复/暂停、标记完成与放弃不弹二次确认；删除 scope 与归档 scope 仍弹确认对话框。

## 落地约定

- 颜色只允许写 `var(--dsw-*)` 或由它们构成的 `color-mix()`；新增颜色前先查宿主 token 表。
- 字号只用 20、15、13、12、11；不得再出现 9px、10px、10.5px 的文本。
- 间距只用上表刻度，不加任意值。
- 保持一份样式表：`client/app.css` 由 esbuild 以字符串打进 bundle，插件激活时注入单个 `<style data-scope-graph>`；hover、focus-visible、禁用态用 CSS 伪类，不再用 React 状态模拟。
- 动态值只走内联 `style`：节点坐标与尺寸、状态色（`--sg-tone`）、状态视图画布高度、骨架条宽度；其余属性一律落在类名里。
- 客户端组件全部用 JSX（esbuild automatic runtime，`react/jsx-runtime` 由宿主提供）；卡片节点拆成 `CardNode`（完整卡）与 `StubNode`（史行），列头是 `GroupHead`。
- 卡片与史行尺寸在 `client/graph.js` 的 `NODE_SIZE`（170 × 144）与 `STUB_SIZE`（170 × 44）；响应式断点 `DUAL_PANE_MIN = 880`、详情分栏断点 `DETAIL_SPLIT_MIN = 1040`。客户端由 `scripts/build.mjs`（esbuild）打包成 `dist/client.js`，文件名与路径变化不改变本节约定。

## 不做

- 拖拽编排落盘、缩放控件以外的视图操作、甘特图、复杂筛选与排序。
- 自定义主题、浅色单独配色、点阵或网格背景。
- 复杂动画系统与页面级过渡。
- 卡片面显示派生状态 pill、依赖箭头或按层染色。
