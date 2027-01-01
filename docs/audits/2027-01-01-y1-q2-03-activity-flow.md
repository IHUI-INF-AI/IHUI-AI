<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
# Y1-Q2-03 状态条升级验收（2027-01-01）

## 结论

「总管现在在替我干什么」从三格只能看数字的状态条，升级为**可点开的活动流**：

- **Web 驾驶舱页头状态条**：在跑 / 待确认 / 24h 失败三枚徽章变为可点击按钮（空闲状态也可点），点开后在原位弹出「总管现在在替我干什么」面板，三组明细可切换；全部数据复用状态条本来就在读的同一份运行快照与统一待确认队列，不新增任何请求。
  - **在跑**：列出最多 6 条运行，显示执行者、状态、已跑时长与原目标；点行或用「查看全部」进入既有任务出口并带上 `statusGroup` / `runId`。
  - **待确认**：直接复用统一待拍板队列 `MasterPendingQueue` 的紧凑形态（最多 5 条，含行内确认 / 驳回），下方「查看全部」去 `/master/approvals`。
  - **24h 失败**：列出近 24 小时失败运行，显示执行者、失败时间与失败原因；无原因时明确显示「没有返回失败原因」，不空白冒充。
  - 活动流只提供明细与出口，不另造第二套运行控制逻辑；运行账本刷新沿既有 `refreshMasterRunPulse` / `refreshMasterPendingCount`。
- **RN 共享屏与小程序**：`MasterPulseStatusRow` 传入 `onOpenActivity` 后，整行升级为活动流入口，右侧保留独立刷新按钮；点开 `MasterActivitySheet` 抽屉，可按「在跑 / 待确认 / 24h 失败」切换，展示同一份 `useMasterPulse` 运行行明细；待确认组给出数量并一键去已有的「待你确认」屏。`useMasterPulse` 扩展同源 `items`，失败或读不到时清空，不沿用旧行冒充。
- **五语言词条**：Web `masterStatusBar.activity*` 11 个键、共享 `master.pulse.activity*` 14 个键全部补齐 zh-CN / zh-TW / en / ja / ko，并重新生成小程序 7 份派生离线包。

## 真实页面证据

- `docs/audits/2027-01-01-y1-q2-03-master-activity-panel.png`：真实内置浏览器 1280×960 截图，`/master` 页头状态条显示「24 小时失败 1」，点开后弹出「总管现在在替我干什么」，三组计数为在跑 0 / 待确认 0 / 24h 失败 1，失败明细显示「端到端旅程测试员 · 没跑成 · 01/01 02:49」及真实失败原因「子智能体没有产出结果：PaidChannelNotAuthorizedError…」，底部有「查看全部」出口。
- 验收过程中重复打开的标签页已清理，只保留当前总管驾驶舱一页。

## 实现拆分

- **Web**：
  - 新增 `apps/web/src/components/master/MasterActivityPanel.tsx`（活动流面板，复用 `PortalPanel`、`MasterPendingQueue`、`runAgentLabel` / `elapsedText` / `masterStatusLabelKey`）。
  - `MasterStatusBar.tsx` 三枚徽章与空闲态改为按钮，接入 `useMasterPendingQueue` 同一份队列快照与面板；新增可选 `onOpenActivity` 回调，由 `MasterCockpit` 注入既有任务 / 审批去向；悬浮窗等无工作区宿主不传时仍可展开只读明细。
  - `master-pulse-helpers.ts` 抽出「在跑」「24 小时失败」唯一判据 `isActiveRunStatus` / `isRecentFailedRun`，`use-master-run-pulse.ts` 与面板共用，避免两套判据漂移。
- **RN / 小程序共享屏**：
  - 新增 `packages/app/src/features/master/MasterActivitySheet.tsx` 与样式文件 `master-activity-sheet-styles.ts`。
  - `master-pulse-status-row.tsx` 新增 `onOpenActivity` 入口并保留独立刷新按钮；`MasterScreen.tsx` 挂载活动流抽屉并复用既有 `onOpenTasks` / `onOpenApprovals` 出口。
  - `use-master-pulse.ts` 增加同源 `items` 与 `isMasterPulseActiveRun` / `isMasterPulseRecentFailure` 唯一判据；`master-screen-types.ts` 导出 `MasterScreenPulse` 并补 `items?` 兼容旧宿主。
- **词条**：Web 五语言词库 + shared 五语言词库新增活动流文案；`scripts/gen-i18n-compressed.mjs` 重新生成小程序派生词表。

## 验证与回归

- Web 单测：`MasterStatusBar.test.tsx` 7 项通过（含点开三组明细切换、查看全部回调）；`MasterCockpit.test.tsx` + `master-cockpit-panes.test.tsx` 37 项通过。
- RN / 共享屏单测：`master-activity-sheet.test.tsx` 2 项通过；`use-master-pulse.test.ts` + `master-pulse-status-row.test.tsx` 6 项通过。
- 真实浏览器验收：`/master` 页头状态条徽章带 `aria-haspopup="dialog"`，点击后 `data-testid="master-activity-panel"` 出现且 `role="dialog"`，真实失败运行数据与原因正确渲染。
- 说明：本轮未跑全量 Web/RN 类型检查与全量测试；已如实列出针对本次改动的单测与真实页面证据。后续若李总需要对 Y1-Q2-04（失败三选一贯通）继续推进，可按路线图接着做。

