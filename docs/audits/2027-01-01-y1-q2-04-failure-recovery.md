<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q2-04 失败三选一贯通验收（2027-01-01）

## 结论

失败任务的三条恢复路统一为**「原样重试 / 换人重跑 / 改要求」**，Web、移动端（RN 共享屏 + 移动宿主）与悬浮窗三端一致：

- **单一文案源**：`buildRunFollowupText` 新增 `modify` 类型与 `revisedGoal` 参数；用户改写后的新要求写进给总管的同一句人话，指令继续走既有总管对话/队列，不另造派单逻辑。
- **Web 全入口统一**：任务面板、会话任务坞（悬浮窗同源）、驾驶舱动态栏「最近运行」、活动流面板失败行均复用同一公共组件 `MasterRunRecoveryActions`；点「改要求」原地展开输入框并预填原目标，空内容不能提交，提交时把 `(run, 'modify', 新要求)` 交给宿主；取消收起不发送。
- **悬浮窗与主窗口同源**：`/master-float` 状态条活动流失败行接入同一恢复动作，提交后入总管 followup 队列由已打开的对话面板消费，不另开全局面板盖住悬浮窗。
- **移动端与小程序同批**：新增 RN 共享组件 `master-run-recovery-actions.tsx`，任务卡与 `MasterActivitySheet` 抽屉统一三选一；移动宿主走既有导航预填输入框，小程序宿主走既有事件预填，均不自动发送。
- **词条与路由词库**：五语言补齐 `master.followup.modify`、`masterTasks.modify*`（4 键）、Web `masterSessionTasks.modify*` 与 `handedModifyDesc`（5 键），静态紧凑表同步；小程序 7 份离线词包由隔离索引同源重生成。真实验收时发现 `/master-float` 路由词库映射漏了 `masterPending` / `masterPulse`，在 `route-ns-map.json` 补齐后悬浮窗控制台无缺词报错。
- **保留兼容**：`takeover` 仍在 `RunFollowupKind` 与 `buildRunFollowupText` 中兼容旧调用与历史文案；界面三选一不再出现「我接手」。

## 真实页面证据

- `docs/audits/2027-01-01-y1-q2-04-master-activity-recovery.png`：真实内置浏览器 1280×960，`/master` 顶部状态条点开「总管现在在替我干什么」→「24h 失败」显示真实失败运行「端到端旅程测试员」，失败行给出「原样重试 / 换人重跑 / 改要求」三枚按钮。
- `docs/audits/2027-01-01-y1-q2-04-master-activity-modify.png`：活动流失败行点「改要求」后原地展开输入框，预填原目标「请执行端到端旅程实测任务：回复「旅程执行完成」」，下方为「按新要求重跑 / 取消」。
- `docs/audits/2027-01-01-y1-q2-04-master-float-modify.png`：真实内置浏览器打开 `/master-float` 悬浮窗页面，状态条失败徽章点开活动流并展开「改要求」编辑态，证明悬浮窗与主窗口同一套入口。
- 验收中还实际清空输入框确认「按新要求重跑」不可提交，再点「取消」收起编辑框未发送；控制台缺词报错清零。验收完成已关闭临时悬浮窗标签，保留用户原有总管标签页。

## 验证与回归

- Web 单测：`WebMasterTasksPanel.recap.test.tsx`、`MasterStatusBar.test.tsx`、`master-followup.test.ts`、`shared-master-tasks-texts.test.ts` 4 文件 23 项通过；`MasterSessionTasks.test.tsx` 12 项通过；`MasterPulseRail.test.tsx` 26 项通过；`MasterCockpit.test.tsx` + `master-cockpit-panes.test.tsx` 通过。
- RN 单测：`MasterTasksScreen.control.test.tsx`、`MasterTasksScreen.recap.test.tsx`、`master-activity-sheet.test.tsx` 3 文件 15 项通过。
- 共享层单测：`run-followup-i18n.test.ts` + `run-followup.test.ts` 7 项通过（17 键五语言含 `modify`，改要求指令带新要求）。
- 守门：`check-rn-ui-single-source --worktree` 与 `check-no-divider --worktree` 通过。
- 说明：本轮未跑全量 Web/RN 类型检查与全量测试；落库时发现工作树混有并行会话的未提交样式改动，本票相关文件全部以当前 HEAD 为底重建干净 blob，只保留本票改动，不覆盖并行工作树。
