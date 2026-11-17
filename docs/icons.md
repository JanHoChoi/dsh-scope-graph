# 图标资源

`client/index.jsx` 的图标全部是 vendored 的 lucide 图标，不引入 npm 图标依赖；图标数据随客户端源码由 esbuild 打包进 `dist/client.js`。

## 来源

- 项目：lucide（<https://lucide.dev>），仓库 <https://github.com/lucide-icons/lucide>。
- 快照：提交 `c55aab36b553a7de50a0050e7042fd7b2d64664e`（2026-11-12，`main` 分支）。
- 上游尚未发布带语义版本号的包，`packages/lucide/package.json` 的版本仍是 `0.0.1` 占位，因此用快照提交号标识版本。
- 图标由 path 字符串与 rect 形状组成，存放在 `client/index.jsx` 的 `ICON_PATHS`，由 `svgIcon()` 渲染。

## 渲染约定

- 24×24 viewBox，`stroke-width: 2`，`currentColor`，圆头与圆角。
- 尺寸由调用处传入，当前使用 10–15。
- 新增图标时从 lucide 复制 path 与 rect 形状，不修改几何数据；同时更新本文件的快照提交号与清单。

## 清单

| 用途 | API 名 | lucide 图标 | 许可来源 |
| --- | --- | --- | --- |
| 新建 | `plus` | `plus` | Feather 衍生，MIT |
| 刷新 | `refresh` | `refresh-cw` | lucide 原创，ISC |
| doctor | `doctor` | `shield-check` | lucide 原创，ISC |
| 目录 | `folder` | `folder` | lucide 原创，ISC |
| 左侧栏入口 | `network` | `network` | lucide 原创，ISC |
| 复制 prompt | `clipboard` | `clipboard` | lucide 原创，ISC |
| 编辑 | `edit` | `edit-2` | Feather 衍生，MIT |
| 关闭 | `close` | `x` | Feather 衍生，MIT |
| 返回 | `back` | `chevron-left` | Feather 衍生，MIT |
| 右箭头 | `chevronRight` | `chevron-right` | Feather 衍生，MIT |
| 下箭头 | `chevronDown` | `chevron-down` | Feather 衍生，MIT |
| note 索引 | `quote` | `text-align-start` | lucide 原创，ISC |
| 完成 | `check` | `check` | Feather 衍生，MIT |
| 放弃与删除 | `trash` | `trash` | Feather 衍生，MIT |
| 归档 | `archive` | `archive` | lucide 原创，ISC |
| 暂停 | `pause` | `pause` | lucide 原创，ISC |
| 恢复 | `play` | `play` | lucide 原创，ISC |
| 适应画布 | `fit` | `maximize` | Feather 衍生，MIT |
| 缩小 | `minus` | `minus` | Feather 衍生，MIT |

## 许可

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

以下图标衍生自 Feather 项目，按 MIT 许可使用：`check`、`chevron-down`、`chevron-left`、`chevron-right`、`edit-2`、`maximize`、`minus`、`plus`、`trash`、`x`。

```text
The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
