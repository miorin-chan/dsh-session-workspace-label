# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.md)记录开发与验证规则。

## 接入与卸载

[客户端入口](../src/client/index.tsx)在 `sidebar.session.row.trailing` 与 `sidebar.session.row.hover`
读取原生浏览区声明的视图存储。
仅 `groupBy` 为 `flat` 时渲染。存储不匹配时跳过对应注册，避免改变其他浏览区。
两处共用 `useWorkspaces` 的工作区目录索引。
每个目录快照只扫描一次，在目录就绪后区分默认工作区、普通工作区和未分组。

「常驻会话」和「查看归档会话」都使用[共享会话列表](../../../packages/dsh-session-list/docs/README.md)。
列表同步两个原生插槽，沿用组件、语言和视图存储。
共享列表按 `dsh-session-workspace-label.flat-workspace` 识别副标题，在顶部常驻区同时隐藏副标题和悬浮内容。
原有同名工厂仍可供直接调用，当前列表只使用行插槽。
`shell.overlay` 挂载一份样式表，只有含副标题的行采用双行网格。
副标题挂载时给所在的行加上 `data-dsh-session-workspace-row`，卸载时移除，样式表按它识别这些行。
双行网格中标题占满第一行，第二行左侧保留工作区。
悬停、键盘聚焦或打开菜单时，操作按钮出现在第二行右侧并隐藏时间与其余尾部标记。
停用成员时工厂、插槽和样式随插件卸载。

## 升级核对

运行 `pnpm test` 和 `pnpm run check` 验证组件、注册与卸载。
升级 DSH 时核对 `createWorkspaceViewStore` 的持久化键、`SessionNodeItem` 中状态、标题、时间容器、
操作栏的顺序，以及 `[data-slot]` / `[data-slot-item]` 内联包装和菜单打开标记（`_menuOpen` / `aria-expanded`）。
在侧栏分别启停副标题、会话列表视图和常驻会话，核对长标题、时间、悬停操作与全名，再切回分组并检查搜索和常驻区。
