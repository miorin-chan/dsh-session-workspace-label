# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.local.md)记录开发与验证规则。

## 接入与卸载

[客户端入口](../src/client/index.tsx)在 `sidebar.session.row.trailing` 与 `sidebar.session.row.hover`
读取原生浏览区声明的视图存储。
仅 `groupBy` 为 `flat` 时渲染。存储不匹配时跳过对应注册，避免改变其他浏览区。
两处共用 `useWorkspaces` 的工作区目录索引。
每个目录快照只扫描一次，在目录就绪后区分默认工作区、普通工作区和未分组。

「常驻会话」为普通平铺行调用 `dsh-session-workspace-label.flat-workspace`，
传入 `sessionId` 和 `surface`（`trailing` 或 `hover`）。
两条路径共享组件和样式。`shell.overlay` 挂载一份样式表，只有含副标题的行采用双行网格。
停用成员时工厂、插槽和样式随插件卸载。

## 升级核对

运行 `npm test` 和 `npm run check` 验证组件、注册与卸载。
升级 DSH 时核对 `createWorkspaceViewStore` 的持久化键和 `SessionNodeItem` 中状态、标题、时间容器、操作栏的顺序。
在侧栏分别启停副标题、会话列表视图和常驻会话，核对长标题、时间、悬停操作与全名，再切回分组并检查搜索和常驻区。
