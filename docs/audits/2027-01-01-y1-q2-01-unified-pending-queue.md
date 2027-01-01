<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q2-01 待你拍板统一队列验收（2027-01-01）

## 结论

审批单、总管动作确认（记忆/删除预检/取消定时）与运行中待决策全部收进同一个队列：`GET /api/master/pending-decisions`。首屏「今日待你拍板」、`/master/approvals` 整页、侧栏通知与全局角标消费同一份数据；可确认项可直接在首屏或整页点「确认 / 驳回」，运行中项点「去处理」切到对应会话。确认请求始终携带预检时生成的动作参数（如 `typedName`），不开放任意覆盖入口，保持「绑定预检内容」的安全语义。

## 真实页面证据

- 首屏有待确认行：`docs/audits/2027-01-01-y1-q2-01-master-pending-first-screen.png`（1345×642，真实内置浏览器截取；第一块显示「1 件待你确认」，行内展示类型标签「智能体审批」、标题、摘要与「驳回 / 确认」，左侧总管面板同步提醒有 1 件删除申请压着）。
- 整页待拍板：`docs/audits/2027-01-01-y1-q2-01-master-approvals-page.png`（同视口；顶部「全部 1 / 待确认 1 / 进行中 0」筛选，行内带详情说明与一键操作）。
- 真实点击「驳回」后的空态：`docs/audits/2027-01-01-y1-q2-01-master-approvals-empty.png`（行从列表消失，计数归 0，空态说明后续统一承接删除预检、记忆确认、取消定时和运行中审批）。

验收数据的来源是真实业务流：临时创建一条智能体定义，经 `precheck-delete` → `DELETE /definitions/:id` 生成真实删除审批单，页面显示待拍板行；在真实页面点击「驳回」后接口状态变为 `rejected`、列表归零。验收完成后临时智能体及两条测试审批记录已从本地开发库清除，不残留测试数据。

## 实现拆分

- 后端（ai-service）：`master_tool_confirmation.py` 持久化预览与待确认记录；新增 `app/api/v1/master_confirmations.py` 暴露列举/确认/驳回接口并注册到 v1 路由；21 项测试通过。
- 聚合接口（API）：新增 `apps/api/src/routes/master-decisions.ts`，`GET /api/master/pending-decisions` 合并 registry 审批、总管待确认与运行中待决策并返回三类计数；工具确认/驳回代理到 ai-service；路由已注册。
- 共享层：`packages/shared/src/utils/master-pending.ts` 统一定义条目类型、类型标签键与响应规整函数，Web / RN / 小程序共用。
- Web：新增 `MasterPendingQueue.tsx` 与 `master-pending-actions.ts`；首屏 `MasterCockpitHome.tsx` 嵌队列前 2 条；`SharedMasterApprovalsView.tsx` 改为统一队列 + 全部/待确认/进行中筛选 + 刷新 + 行内一键处理；`NotificationCenter.tsx` 的待决策条目支持类型标签与跳转；`SidebarUserRow.tsx` 合并展示统一队列；`use-master-pending-count.ts` 改读聚合接口并导出 `useMasterPendingQueue`。
- 跨端同批：RN 共享屏 `MasterApprovalsScreen.tsx` 支持 `unifiedItems` 与行内确认/驳回/去处理，`apps/mobile-rn` 宿主拉聚合接口并提交；小程序 `master-approvals` 页面同批接入聚合接口。
- 文案：`packages/i18n/messages/{web,shared}` 五语言新增 `masterPending` 词条并生成 7 份派生离线包；`apps/web/src/i18n/route-ns-map.json` 已重新生成，把 `masterPending` 预载到 `/master`、`/master/approvals`、`/m/master`（真实浏览器首次验收时因缺该映射出现「文案暂不可用」，补齐后重新截图确认正常）。

## 验证与回归

- ai-service：`pytest tests/test_master_tool_confirmation.py` 21 项通过。
- Web：统一队列/审批页/钩子/通知 16 项通过；`MasterCockpit.test.tsx` 35 项通过；路由文案测试 6 项通过。
- RN：`MasterApprovalsScreen.test.tsx` 6 项通过（含统一队列行内确认、驳回、运行中切会话）。
- 类型检查：本次新增/改动文件的类型检查无新增报错。
- 真实接口：管理员实测 `GET /api/master/pending-decisions?limit=5` 在有数据的验收阶段返回 1 条 registry 审批，驳回、清理后回到 0 条。
