<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q3-02 组织图可点验收（2027-01-01）

## 结论

总管「我的智能体 → 组织」视图里，每只下属智能体现在**整行可点**，点名字、头像、说明或右侧箭头任意位置都会打开已有的履历抽屉；抽屉底栏本来就带「派一件活」和「单聊」，这次把入口文案从「对话」统一成「单聊」。没有另造第二套详情页或动作路由：

- **复用既有履历抽屉**：Web `MasterOrgChart.tsx` 原本每行右侧只有一个小眼睛按钮可打开 `MasterAgentBriefDrawer`；现在把整行改成 `<button type="button">`，整行热区都调用既有 `setBriefOpen(true)`，右侧换成 `ChevronRight` 作为可点提示。管理动作（编辑 / 停用 / 删除）仍留在清单视图，不在组织图里重复长一套。
- **单一派活判据**：`packages/shared/src/agent-registry/view.ts` 新增 `canDispatchUnifiedAgent`，注册表条目可派活、工作台条目需要 `dispatchable === true`、自定义子智能体角色不可派活。Web 履历抽屉与 RN / 小程序组织详情共用这一份判据，避免两端各自判断漂移。
- **RN / 小程序共享组织屏**：`packages/app/src/features/master/MasterOrgScreen.tsx` 详情页现在始终展示智能体详情头部，并在按钮行给出「派活」（可派活且宿主注入回调时）和「单聊」（有定义 id 且宿主注入回调时）。之前没有运行记录时只剩空态，看不到派活 / 单聊；这次把动作按钮与运行记录空态拆开，没跑过活也能直接派活或单聊。没有定义 id 的子智能体角色仍显示「还没有可查的履历」且列表行不可点。
- **移动宿主接线**：`apps/mobile-rn/src/screens/MasterOrgScreen.tsx` 注入两个既有出口——单聊走 `navigation.navigate('MasterAgentChat', { agentId: definitionId, name })`；派活走 `navigation.navigate('Master', { prefill: '@' + name + ' ', prefillToken: Date.now() })`，复用 `MasterScreen` 已有预填输入框逻辑，不自动发送。小程序组织页直接复用该 RN 壳，rn-compat 的 `navigate` 会按既有路由表带参到 `MasterAgentChat` / `Master`。
- **五语言词条同步**：Web 与 shared 的 `zh-CN` / `zh-TW` / `en` / `ja` / `ko` 同步更新组织页摘要、行无障碍名称、履历入口文案；Web 抽屉底栏「对话」统一成「单聊」，shared 新增 `dispatch` / `chat` / `dispatchA11y` / `chatA11y` 四个词条。

## 真实页面证据

- `docs/audits/2027-01-01-y1-q3-02-master-org-view.png`：真实内置浏览器 `/master` → 智能体 → 全部（三套）→ 组织，整页显示摘要「点一只就能看详情、派活或单聊。」与三行组织条目，行内不再是单独小眼睛而是整行可点（右侧箭头提示）。
- `docs/audits/2027-01-01-y1-q3-02-master-org-brief.png`：点组织图里「端到端旅程测试员」整行，打开既有履历抽屉「端到端旅程测试员的履历」，底栏可见「派一件活」「单聊」「去任务页看全部」。实测点「派一件活」会展开「派活给『端到端旅程测试员』」输入框（占位文案「要它做什么？写完回车直接交给总管派发」）；为避免发出真实任务，验收只确认打开输入框，没有输入或发送，随后按 Esc 收起抽屉并恢复浏览器原视口。
- 截图时临时把内置浏览器视口放大到 1300×1100 以完整收纳组织图与抽屉，验收后已恢复原视口。

## 验证与回归

- 共享层：`packages/shared/src/agent-registry/__tests__/view.test.ts` 27 项通过（新增 `canDispatchUnifiedAgent` 覆盖注册表 / 工作台可派与不可派 / 子角色）。
- RN / 小程序共享屏：`packages/app/src/features/master/__tests__/MasterOrgScreen.test.tsx` 与 `master-org-meta.test.ts` 共 7 项通过；覆盖没跑过活也能看到并点派活 / 单聊、没接调度只给单聊、没有定义 id 的角色行不可点。
- Web：`MasterOrgChart.test.tsx` 3 项通过（含点整行打开履历抽屉回归）、`MasterAgentBriefDrawer.test.tsx` 16 项通过（含点「单聊」切到单聊抽屉）；`MasterCreatedAgentsPanel.test.tsx -t "组织视图"` 6 项通过（51 项因过滤跳过，未跑完整文件）。
- 说明：本轮未跑全量 Web / RN 类型检查与全量测试；当前工作树混有并行会话未提交改动，本票文件在落库时以主线 HEAD 为底干净重建只叠加本票改动，不覆盖他人的工作树修改；小程序 7 份派生 i18n 离线包由隔离索引从干净词表重生成并用 `check-miniapp-generated --staged --group i18n` 复核。
