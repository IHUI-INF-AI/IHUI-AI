<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-->

# 总管主智能体 · 入口唯一性地图与收敛清单（2026-12-27）

> 承接 2026-12-09《总管主智能体能力与体验打磨审计》。本文只做**现读核对**（核对时 HEAD `b3a34dc57b`），不改业务代码。
> 目标：回答「总管入口有几个门、每个门通向哪、哪些属于重复、哪些还该收敛」。

## 结论速览

- **能力面没有缺口**：总管工具面（`apps/ai-service/app/agents/master.md`、`app/services/master_tools/`）覆盖增删改查、十种编排、运行操控、对话追溯、记忆、定时、工具包。
- **入口已经收敛成「一个对话入口 + 一个驾驶舱 + 一组深链」**，不是十几条平级入口。
- **上一轮口述的两条判断经现读纠正**：① `created-agents-*` 与 `MasterCreatedAgentsPanel` / `MasterRegistryConsole` 不是两代重复，是分层复用；② 总管组件无大块死代码（218 个非测试文件里只有 3 个零引用测试桩）。
- **真正的缺口只有一处（P1）**：智能体运营类页面（子智能体派单、编排监控、运行时可视化、活动时间线）没有被总管快捷入口收进来；且 Web 与 RN 的「更多」入口清单是两处各自硬编码，有漂移风险。

## 一、入口全景（现读）

### 1. 对话入口（唯一）

| 端 | 入口 | 承载 |
| --- | --- | --- |
| Web 桌面 | 侧栏快捷区「AI总管」→ `useAiPanelStore.openMaster()`（`apps/web/src/stores/ai-panel.ts`） | AI 面板总管模式 → `MasterAssistantPanel` |
| Web 桌面托盘 | `/master-float` | 悬浮窗，只同步 `masterSessionId` |
| 手机网页 | `/m/master` | 复用 `MasterChatPanel` + 同一份 `master-quick-links.ts` |
| RN | `MasterAgentChatScreen` / `MasterScreen` 等 12 屏 | `packages/app/src/features/master/`（82 个文件，共享包） |
| 小程序 | `pages/master` | 复用 `@ihui/rn-app/features/master/MasterScreen`，另有 `pkg-mirror/master*` 8 个、`pkg-user/master-*` 3 个 |

### 2. 驾驶舱与深链（唯一）

- 页面：`/master` → `MasterCockpit`（左「智能体库」`MasterCreatedAgentsPanel`，右「动态脉冲」`MasterPulseRail`）。
- 深链白名单（`apps/web/app/(main)/master/page.tsx`）：`artifacts`、`tasks`、`collab`、`health`、`schedule`、`ledger`、`expand`、`monetize`、`project` 共 9 个。
- 刻意不进白名单：`registry`（左栏就是智能体库）、`approvals`（统一走 `/master/approvals` 三端同一份屏，逐字输入名称确认）。

### 3. 快捷入口单一真相源（Web 侧）

`apps/web/src/components/master/master-quick-links.ts`，10 项：

- 常驻 4：当前对话产物 `?view=artifacts`、我的智能体 `/master`、我的任务 `?view=tasks`、待你确认 `/master/approvals`
- 「团队与人手」2：协作团队 `?view=collab`、扩编 `?view=expand`
- 「运营与计划」4：全员体检 `?view=health`、经营账本 `?view=ledger`、变现路径 `?view=monetize`、定时待办 `?view=schedule`

消费方：`MasterAssistantQuickLinks.tsx`（桌面 AI 面板）、`app/m/master/page.tsx`（手机网页）。RN 对应 `packages/app/src/features/master/master-screen-more-sheet.tsx` 的「更多」sheet（执行 / 运营 / 待办 / 观察 四组，回调式接线）。

### 4. 「全部功能」里的总管组

`apps/web/src/components/sidebar/nav-data.ts`：AI 总管组 2 项（`/master`、`/master/approvals`）；另有「计划与运行时」组（`/agent-plan`、`/plan/new`、`/agent-timeline`、`/agent-runtime`）。

### 5. 智能体运营旁路页（独立入口，未进总管快捷入口）

`/subagents`、`/subagents/dispatch`、`/subagents/topology`、`/orchestration`、`/agent-runtime`、`/agent-timeline`、`/agent-plan`、`/agent-plan/progress`、`/agent-workbench`、`/agents`、`/agents/categories`、`/agents/featured`、`/agents/stats`、`/teams`、`/super-agent`（已确认全部路由页面存在）。

各有独立后端（`/api/agents`、`/api/orchestration/*`、`/api/timeline`、`/api/agent-plan/*` 等），**不是重复页面，不能删**。

## 二、经现读纠正的两条判断（上一轮口述有误）

1. **不是两代重复**：`MasterCreatedAgentsPanel.tsx` 内部渲染 `CreatedAgentsUnified`；`MasterRegistryConsole.tsx` 的 `embedded` 模式里 `registry` 视图也是 `<MasterCreatedAgentsPanel />`。`created-agents-*` 全部是它的拆分件，属分层复用，无需合并。
2. **无大块死代码**：`apps/web/src/components/master` 非测试文件 218 个、约 1.66MB（另有 76 个测试文件）；按文件名全仓扫描仅 3 个零引用文件：`envelope-response.ts`、`intl-harness.tsx`、`search-input-stub.tsx`（测试辅助桩，先保留）。

## 三、真正的缺口与收敛清单（按优先级）

1. **P1 · 总管快捷入口没覆盖智能体运营四页**：`subagents / orchestration / runtime / timeline` 只能从侧栏「高级 AI 工具」或「全部功能」找。建议在「更多」里加一组「智能体运营」，直达这四页（Web 与 RN 同批，遵循跨端同批交付）。
2. **P1 · Web / RN 入口清单两处硬编码**：Web 在 `master-quick-links.ts`、RN 在 `master-screen-more-sheet.tsx`，键名/分组/文案各自维护。建议把「键 + 分组」沉淀到 `@ihui/shared` 单一真相源，两端各自映射路由/图标/回调。
3. **P2 · 巨组件**：`MasterTeamsPanel.tsx` 47KB、`WebMasterTasksPanel.tsx` 27KB、`created-agents-source.ts` 23KB、`MasterCockpit.tsx` 20KB，按 ≤250 行约束继续拆（O76 遗留）。
4. **P2 · 实时感与自治可感知**：运行中脉冲、派活进度时间线、预演确认卡、失败三选一（重试 / 换人 / 接手）卡片化。
5. **P3 · 三端对齐**：新增总管入口必须 Web + RN + 小程序同批；本次仅盘点，未动代码，避免半成品。

## 四、本轮处置

- **P1-1 已落地（2026-12-27，提交 `9352348746`，三端同批）**：总管「更多」新增一组「智能体运营」——
  - Web：`apps/web/src/components/master/master-quick-links.ts` 的 `MASTER_QUICK_LINKS` 增 4 项（subagents `/subagents`、orchestration `/orchestration`、agentRuntime `/agent-runtime`、agentTimeline `/agent-timeline`），`MASTER_MORE_GROUPS` 增 `groupAgentOps` 组（顺序：团队与人手 → 智能体运营 → 运营与计划）；消费方 `MasterAssistantPanel` 与 `/m/master` 自动生效，未另建入口清单。
  - 共享包 `packages/app/src/features/master/`：`MasterMoreSheet` 增 4 个可选回调 + 5 个文案 props（不注入就不出）与 `agentOps` 分组；`master-screen-types.ts`、`master-screen-overlays.tsx` 透传。
  - RN 宿主 `apps/mobile-rn/src/screens/MasterScreen.tsx` 注入 `Subagents / AiOrchestration / AgentRuntime / AgentTimeline` 四个原生路由；小程序 `apps/miniapp-taro/src/pages/master/index.tsx` 注入四个分包页面。
  - i18n：web 五语言 `masterQuickLinks` + shared 五语言 `master.more` 各增 5 个键。
  - 验证：共享包 master 测试 4 passed；web `MasterAssistantPanel` 8 passed；`@ihui/i18n` 131 passed；web tsc 0 错；真实页面（桌面 AI 面板总管模式 + `/m/master`）截图确认「智能体运营」组与四个入口，点「子智能体派单」落在 `/subagents`。
- **P1-2 已落地（2026-12-27，提交 `c8abc9ffbd`，三端同批）**：总管入口的「键 + 分组」上收 `@ihui/shared` 单一真相源——
  - 新增 `packages/shared/src/master/entry-catalog.ts`：入口键全集 20 枚（`MASTER_ENTRY_KEYS`）、Web 快捷入口有序键表（`MASTER_QUICK_LINK_KEYS`）、常驻四键（`MASTER_PINNED_KEYS`）、Web「更多」三组（`MASTER_MORE_GROUPS`）、手机端「更多」抽屉五组（`MASTER_SHEET_GROUPS`），自 `packages/shared/src/master/index.ts` 导出。
  - Web `master-quick-links.ts` 改为从 shared 键表派生，本文件只留 href / testId / 图标 / 文案键映射；`MASTER_PINNED_KEYS` 与 `MASTER_MORE_GROUPS` 直接取 shared；`MasterAssistantQuickLinks` 与 `/m/master` 零改动、页面展示零变化。
  - RN/小程序 `MasterMoreSheet` 改为按 shared `MASTER_SHEET_GROUPS` 渲染分组，只按 key 登记回调 / 图标 / 角标，原有分组、顺序、文案与角标逻辑全部保留。
  - 测试：新增 `packages/shared/src/master/__tests__/entry-catalog.test.ts` 5 条（键全集无重复、两端清单只引用已登记键、Web 三组恰好覆盖非驻留入口、手机端五组覆盖除 artifacts 外全部入口、两端「智能体运营」组键一致）；`@ihui/rn-app` master-more 4 文件 29 passed、web `MasterAssistantPanel` 通过、本地化守卫 `master-quick-links` 用例通过；真实页面截图确认桌面总管面板与 `/m/master`「更多」菜单与上一轮一致。
- **P2-4-a 已落地（2026-12-27，提交 `a9c117baa2`，Web 驾驶舱动态栏补三选一）**：P2-4 四项里「预演确认卡」（`MasterDispatchPlanCard.tsx`）与「运行中脉冲」（`MasterPulseActiveRuns`）此前已有，本轮把缺口「失败三选一」在 Web 驾驶舱动态栏补齐并抽公共件——
  - 新增 `apps/web/src/components/master/master-run-recovery-actions.tsx`：公共件 `MasterRunRecoveryActions`（+ `MasterRunRecoveryKind`），样式取原会话任务坞三按钮同一份 class，文案复用既有 i18n `masterSessionTasks` 的 retry / reassign / takeover，零新增文案键。
  - `MasterSessionTaskRow.tsx` 改调公共件（行为不变）；`MasterPulseRecentRuns.tsx` 失败行在报错下摆三枚按钮（`data-testid="master-recent-run-recovery"`），点击走既有 `buildRunFollowupText` 生成人话 → 既有 `askMaster` 塞进总管队列并开 AI 面板 → 成功 toast 用既有 handed* 文案；成功行/已停行不摆。
  - `use-master-run-pulse.ts` 的 `MasterPulseRun` 补映射后端本就返回的 `goal` 字段。
  - 未新增后端接口/HTTP 动作：三选一沿用既有做法给总管队列塞人话，由总管按 `run_retry`（含 `reassignTo`）/ `run_cancel` 工具链去办；RN 任务屏早已用同一 `buildRunFollowupText` 实现，本轮为 Web 补齐同口径。
  - 测试：`MasterPulseRail.test.tsx` + `MasterSessionTasks.test.tsx` 合计 34 passed；临时排除他席坏文件跑 web tsc，本轮 5 文件 0 条；真实页面（localhost:8801/master，系统管理员，1280×960，点页头「动态」页签）两条失败运行行下方真实出现「原样重试 / 换人重跑 / 我接手」。
- **P2-4-b 已落地（2026-12-27，提交 `9bd0c56471`，派活进度时间线统一为一份公共件）**：P2-4 余项「派活进度时间线」此前只有「派单实况」抽屉里一份 `MasterDispatchTimeline`，运行步骤本身在 Web 三处各画各的（对话内任务坞日志纯文本只取最近 4 步、任务详情弹层卡片行耗时给毫秒数、我的任务展开行箭头行耗时四舍五入成 N 秒）——
  - 新增 `apps/web/src/components/master/master-run-step-timeline.tsx`：公共件 `MasterRunStepTimeline`（+ `MasterRunStepLike`）画「竖线 + 状态色点 + 智能体名 + 状态词 + 耗时」，缺名字走调用方兜底、缺状态/耗时不补造。
  - `master-utils.ts` 新增 `masterStatusDotStyle(status)`：色点语义档唯一取自共享层 `masterStatusTone`（在跑/等确认金、成功绿、没跑成红、其余中性灰），Web 只翻成 `master-*` 颜色令牌。
  - 三处消费方改走同一份：`MasterSessionTaskRow.tsx`（会话任务坞「日志」仍取最近 4 步，数据仍是 `/api/agent-registry/runs/{id}/logs` 的 step 日志）、`shared-master-tasks-run-detail.tsx`（任务详情「执行明细」）、`WebMasterTasksPanel.tsx`（我的任务展开行，移除随之不再用的 `ChevronRight` 导入）。
  - 复用既有实现零新增文案键：状态词走 `masterRunLabels`（`masterStatusLabelKey`）、智能体名走共享层 `agentDisplayName`（英文角色名译中文）、耗时走共享层 `@ihui/shared/master` 的 `executionDurationLabel`；未新增接口与 HTTP 动作。
  - 测试：新增 `master-run-step-timeline.test.tsx` 3 条（顺序/名字/状态/耗时、色点语义档、兜底与缺字段不补造），`MasterSessionTasks.test.tsx` 追加 1 条日志画成时间线；与 `SharedMasterTasksRunDetail.test.tsx`、`WebMasterTasksPanel.recap.test.tsx` 合计 4 文件 22 passed；隔离临时 tsconfig 跑 tsc 本轮 7 文件 0 条；真实页面（localhost:8801/master?view=tasks，系统管理员，1280×960）点「已成功 · 分别总结三份周报」详情，「执行明细」真实画出绿点竖线时间线（开发工程师 · 已成功 · 22 秒 / 26 秒 / 10 秒）。
- **P3 已落地（2026-12-27，三端入口逐项对账 + 小程序补漏）**：按共享入口目录 20 枚键（artifacts + 手机抽屉 19 枚）逐枚核对三端是否点到、落到真页面——
  - 对账结果：Web 桌面 14 枚快捷入口（常驻 4 + 更多三组）落到 `/master?view=*`、`/master/approvals`、`/subagents`、`/orchestration`、`/agent-runtime`、`/agent-timeline`，其余 6 枚由驾驶舱/会话条原生控件承载（值班汇报 `MasterReportInbox`、组织架构 `MasterOrgChart`、记忆/沟通偏好/操作记录三弹窗、历史对话 `MasterSessionHistoryDropdown`）；RN 的 15 个原生目标路由全部登记在 `RootNavigator`；小程序的 15 个分包页面全部登记在 `app.config.ts` 且页面文件均存在。
  - 查出并修掉的缺口：小程序宿主 `apps/miniapp-taro/src/pages/master/index.tsx` 漏传 `request`，而共享浮层 `master-screen-overlays.tsx` 用 `onOpenOperationLog={request ? toggleOperationLog : undefined}` 控行 → 小程序「更多」抽屉静默少一行「操作记录」；现补 `request={request}`（与 RN 宿主同一条 `masterChatRequest`），两端 19 项一致。RN 宿主本已传 `request`，其余入口三端无缺。
  - 防回归：新增 `packages/app/src/features/master/__tests__/master-more-all-entries.test.tsx` 4 条——共享分组 19 枚键与展示词一一对应且宿主给齐回调时一行不少；点「操作记录」先关抽屉再开审计面板；未注入时整行不出现、不留空按钮；RN 与小程序两个宿主源码必须含 19 项入口各自的 prop 注入标记（漏一行即红）。该文件 4 passed。
  - 新发现（P4 复核更正）：Web 手机网页版 `/m/master` 页头只有 14 枚快捷入口 + 「操作记录」。经现读，值班汇报与历史对话已由 `MasterChatPanel` 顶部 `MasterSessionBar` 承载（含 `MasterReportInbox` 与 `MasterSessionHistoryDropdown`），真正缺的是「记忆 / 沟通偏好 / 组织架构」3 项。
- **P4 已落地（2026-12-27，Web 手机网页版补齐观察与设置入口 + 页面自水合）**：
  - 新增 `apps/web/src/components/master/mobile-master-observe-section.tsx`（组件 `MobileMasterObserveSection`）并在 `apps/web/app/m/master/page.tsx` 的「更多」菜单末尾挂载：新增「观察与设置」分组，含「记忆」（复用 `MasterMemoryDialog`）、「沟通偏好」（复用 `MasterPersonaDialog` + `useMasterPersona`，仅在弹层打开时挂载取数 hook，不让进页面多打一发资料请求）、「组织架构」（`Link href="/master"`，落到总管工作台「智能体库」，组织视图就在该页切换；Web 没有独立组织架构路由，不另造第二份图表）。点任一项先收起「更多」菜单；弹层经 `createPortal` 挂到 `body`，菜单收起不会把弹层一起 `hidden`。
  - 顺手修掉真实回归：`apps/web/src/stores/ai-panel.ts` 于 2026-12-22 改为 `skipHydration` 后，`/m/master` 仍只等 `onFinishHydration`、自己不触发水合，脱离全局外壳先挂载时页面一直停在未水合（原 `page.test.tsx` 7 条全挂）。现页面 mount 时调用既有幂等入口 `hydrateAiPanelStore()`（不改 store、不新建第二套水合逻辑），原有 7 条 + 本轮新增 1 条全部恢复通过。
  - i18n：Web 五语言 `masterQuickLinks` 增 `observeGroup`（观察与设置）与 `observeOrg`（组织架构）；「记忆」「沟通偏好」复用已有 `masterCockpit.actionMemory` / `masterCockpit.personaTitle`，不新增重复文案。跨端核对：RN 与小程序 `MasterMoreSheet` 早已有「观察」组三枚入口，本轮只补 Web 手机网页端缺口，三端能力仍一致。
  - 测试：`apps/web/app/m/master/__tests__/page.test.tsx` 新增 1 条（观察与设置分组三入口、记忆/沟通偏好弹层开-关、菜单先收起），共 8 passed；隔离临时 tsconfig 跑 tsc 本轮 2 文件 0 条（其余 3 条为无关旧文件的第三方模块类型声明缺失）。真实页面验收（localhost:8801/m/master，390×844 手机视口，系统管理员登录态）：打开「更多」真实出现「观察与设置」分组三枚入口；点「记忆」弹出真实「总管记忆」弹层（442 条数据）；点「沟通偏好」弹出真实设置弹层（回答长短 / 主动程度 / 模型档位 / 称呼 / 保存）；点「组织架构」真实落到 `/master` 总管工作台「智能体库」。
- **P2-3-a 已落地（2026-12-27，`MasterCockpit.tsx` 拆到 ≤250 行）**：
  - `apps/web/src/components/master/MasterCockpit.tsx` 由 369 行 / 20KB 收到 244 行，只留页面入口、原封不动的 9 项 `dynamic()` 按需加载清单与加载策略、弹层编排；状态 / 副作用 / 深链同步 / 进页自动开面板 / 右栏拖拽迁入新 `use-master-cockpit-state.ts`（186 行，`useMasterCockpitState`，类型 `MasterCockpitInitialView` 同步迁入）；两栏骨架抽成新 `master-cockpit-panes.tsx`（81 行纯视图 `MasterCockpitPanes`，逐字保留 `data-master-panes` / `data-compact` / `data-pane` / `--pane-right` 与窄屏页签互斥 class、`MasterPaneHandle` 接线）。未新增接口、文案键、状态源或第二套视图；曾尝试把 `dynamic()` 定义也拆到独立文件，会让单测里的懒加载组件停在 loading 占位，已回退为定义留在 `MasterCockpit.tsx`（与拆分前完全一致）。
  - 验证：新增 `master-cockpit-panes.test.tsx` 2 passed（宽屏非紧凑档两栏 + 分隔条 + 右栏宽度变量；紧凑档页签互斥用 `hidden` 保留实例且不渲染分隔条）；顺手修正 `master-workspace-embedded.test.ts` 里过时的静态断言（原期待 `from './master-cockpit-workspace'`，现状早已是 `import('./master-cockpit-workspace')` 动态导入），该文件 5 passed；隔离临时 tsconfig 检查本轮三个源文件 0 条错误。既有 `MasterCockpit.test.tsx` 30 条中 17 条在本机工作树存在基线失败（这些用例同步 `getByTestId` 取 `next/dynamic` 懒加载内容，取未改的 HEAD 原版单条对拍同样失败，与本次拆分无关，本轮未改该测试），其余 13 条静态状态 / 页头 / 菜单用例通过。
  - 真实页面验收（`localhost:8801/master`，1280×960，系统管理员）：页头「更多操作」展开项目 / 记忆 / 偏好 / 工作台 / 操作记录菜单；点「记忆」真实弹出「总管记忆」弹层（442 条、语义记忆 292 条）；关弹层后点「动态」页签只显示动态栏（`data-pane=pulse`、aside 显示 / section 隐藏），点「智能体」切回库；点页头「运营」进入 `data-master-workspace-host` 总管工作区（体检页签），Esc 退出回到两栏。验收时开发服务器曾因共享工作树 `packages/design-tokens/dist` 旧构建缺新增导出 `closeButtonBaseClass` 等而全站 500，重跑 `pnpm --filter @ihui/design-tokens build` 原子换入新 dist 后恢复（只重建忽略产物，未改源码）。
- **P2-3-b 已落地（2026-12-27，`WebMasterTasksPanel.tsx` 684 行拆到 240 行）**：
  - 主组件 `apps/web/src/components/master/WebMasterTasksPanel.tsx` 由 684 行 / 27KB 收到 240 行，只留宿主 props、空态 / 加载 / 错误、搜索与统计条、列表编排；`WebMasterTaskStatusGroup` 仍从本文件 re-export，既有 3 处引用零改动。
  - 新 `web-master-tasks-model.ts`（172 行）：状态组类型与匹配表、状态色映射、相对时间 `shortTime`、标题截断、执行者名、在跑优先排序、五档统计、层级排除 + 状态组 + 关键词筛选、五组分组，全部纯函数。
  - 新 `use-web-master-tasks.ts`（149 行）：查询词 / 展开任务 / 步骤缓存 / 控制与对话忙碌态 / 报错态，`control` / `talk` / `toggle` 回调与 `stats` / `visible` / `groups` / `empty` / `groupEmpty` 派生值；不新增接口或第二套状态源。
  - 新 `web-master-task-card.tsx`（250 行）：单条任务卡（状态徽章、时间、产物、报错、补一句话输入、步骤时间线、失败三选一 + 复盘、暂停 / 继续 / 停止 / 详情 / 展开）；`canControl` / `canTalk` 显式守卫保持「宿主没接回调就不出对应按钮」原行为。
  - 新 `web-master-tasks-hierarchy.tsx`（106 行）承接「总管派发 · 任务分解」层级卡；新 `web-master-task-status-badge.tsx`（19 行）承接共用状态徽章；样式类名、文案键与时间线接线逐字保留。
  - 测试：原 `WebMasterTasksPanel.recap.test.tsx` 4 passed 原样通过；新增 `web-master-tasks-model.test.ts` 5 条（排序 / 统计 / 层级排除 + 状态组 + 关键词筛选 / 五组分组 / 标题截断）与 `WebMasterTasksPanel.interactions.test.tsx` 3 条（未接回调不出控制与对话按钮、点暂停交回 runId + pause、点展开经 onLoadSteps 取步骤并画出时间线）共 8 passed；隔离临时 tsconfig 检查本轮 6 个源文件 0 条错误。
  - 真实页面验收（`localhost:8801/master?view=tasks`，1280×960，系统管理员）：任务页正常出统计条（进行中 11 / 等你确认 0 / 已成功 37 / 失败 24 / 取消超时 21 / 共 93）、分组卡片与「暂停 / 停止 / 补一句话 / 详情」操作；点首条「详情」真实弹出「任务详情」弹层（含执行明细与「控制这条任务」入口），拆分后视觉与交互无变化。
- **P2-3-c 已落地（2026-12-27，`MasterTeamsPanel.tsx` 1094 行拆到 48 行）**：
  - 主组件 `apps/web/src/components/master/MasterTeamsPanel.tsx` 由 1094 行 / 48KB 收到 48 行，只保留原 props 接口（`className` / `onAfterHandoff`）、总管协调提示词交接与列表 / 详情路由；对外导出零改动。
  - 新 `master-teams-model.ts`（98 行纯函数）：时间与字节格式兜底、成员 / 通讯显示名、默认收件人选取、通讯类型文案表、5 秒轮询常量、团队总览统计、本人 / lead 标已读权限与未读判定。
  - 新 `use-master-teams.ts`（271 行）承接团队列表、智能体选项、详情成员、建队、解散、拉人 / 移人、返回列表与可拉智能体过滤；新 `use-master-team-inbox.ts`（247 行）承接流水状态、5 秒静默轮询、发送（默认派单 / 仅留言）、全队研讨、单条 / 全部标已读与共享提示文案（`setNotice` 仍由外层统一持有，不另起第二套提示状态）。
  - 新 `master-team-members-card.tsx`（141 行）、`master-team-inbox-card.tsx`（175 行）、`master-team-inbox-list.tsx`（118 行）、`master-team-detail.tsx`（69 行）、`master-teams-list.tsx`（190 行）：逐字保留原 class、DOM 顺序、文案键、`isOwnUnread` / `isDispatchFailed` 共享判据、`ConfirmDialog` 与 5 秒轮询接线。
  - 测试：既有 `MasterTeamsPanel.test.tsx` 18 条原样全通；新增 `master-teams-model.test.ts` 4 条（总览统计 / 默认收件人 / 已读权限与未读判定 / 显示名与格式兜底）共 22 passed；隔离临时 tsconfig 检查本轮 9 个源文件 0 条错误；Prettier 检查通过。
  - 真实页面验收（`localhost:8801/master?view=collab`，系统管理员）：协作团队页签正常渲染，空态文案与建队输入框可见；输入临时团队名时「建队」按钮由禁用变可用、清空后恢复，点刷新触发真实拉取并回到空态无报错。当前本地账号下无协作团队数据，未新建 / 解散任何数据；成员、收件箱、发送、研讨、解散等详情交互由上述 18 条既有组件测试覆盖。
- **P2-3-d 已落地（2026-12-27，`created-agents-source.ts` 483 行拆到 160 行）**：
  - 主文件 `apps/web/src/components/master/created-agents-source.ts` 由 483 行 / 23KB 收到 160 行，只保留提示文案键、界面状态、`useAgentCatalog` 接线与统一返回对象；对外导出 `useCreatedAgentsSource` / `CreatedAgentsSource` 与 `BulkActionReceipt` / `BulkActionReceiptItem` 类型零改动（类型经 `created-agents-source-contracts.ts` 原样 re-export），调用方 `created-agents-data.ts` / `created-agents-actions.ts` / `created-agents-delete-actions.ts` 零改动。
  - 新 `created-agents-source-contracts.ts`（27 行）：`BulkActionReceiptItem` / `BulkActionReceipt` 与 `CreatedAgentsSourceView` 契约类型。
  - 新 `created-agents-source-model.ts`（61 行纯函数）：统一清单明细补齐目标收集 `collectUnifiedDetailTargets`、失效明细筛选 `staleUnifiedDetailIds`（缓存命中 / updatedAt 匹配 / 失败 60 秒冷却）、新建请求体 `buildCreateAgentPayload`（trim 与默认值、团队范围才带 teamId）。
  - 新 `created-agents-source-feed.ts`（217 行）：`useCreatedAgentsSourceFeed` 承接注册表定义与统一清单取数、JSON 同比防重渲染、100 条上限、`?status=deleted` 回收站取数、并发 6 批补齐明细、15 秒 / 5 秒轮询与 `master:registry-changed` 监听；原轮询与请求参数逐字保留。
  - 新 `created-agents-source-shortcuts.ts`（100 行）：`useCreatedAgentsSourceShortcuts` 承接 `master:open-definition`、`?edit=`、`?talk=`（打开单聊后摘参数）与 `master:talk-definition` 四个直达入口，字段与失败处理原样保留。
  - 新 `created-agents-source-create.ts`（76 行）：`useCreatedAgentsSourceCreate` 承接新建提交流程（`masterAgentSlug` 生成机器名、清空旧提示、记录 `justCreated`、关闭弹层、刷新列表与统一清单、失败文案），依赖与行为不变。
  - 对拍：拆分前 77 个对外返回字段与拆分后（主文件显式字段 + feed 返回字段）完全一致，无缺无多；未新增接口、文案键、状态源或第二套逻辑。
  - 测试：新增 `__tests__/created-agents-source-model.test.ts` 5 条全过（明细目标与工作台兜底、注册表优先保留 updatedAt、失效筛选与 60 秒冷却、新建请求体个人 / 团队与空值约定）；既有 `MasterCreatedAgentsPanel.test.tsx` 52 条中 50 passed / 2 failed，与改动前基线逐条一致（两条既有失败：「卡片显示近 7 天消耗积分，消耗为 0 时不展示」找不到目标文案、「子智能体角色能就地编辑」停在正在读取角色内容；本轮未改这两处实现），其余 created-agents 相关测试 40 条通过（`created-agents-delete-dialogs.test.tsx` 6 条因既有测试缺 `NextIntlClientProvider` 报错，与本轮无关）；隔离临时 tsconfig 检查本轮 9 个源文件，改动文件 0 条错误（仅 3 条 `src/lib/heic-preview.ts` / `tiff-preview.ts` 既有第三方模块声明缺失）；Prettier 检查通过。
  - 真实页面验收（`localhost:8801/master`，1280×960，系统管理员）：智能体库正常加载，头部总账「共 168 个 · 注册表 27 · 工作台 141 · 子智能体角色 0」，自建清单 15 条正常渲染卡片与操作按钮；切到「全部（三套）」显「全部 168 / 能派活 41」等分组并正常列出注册表来源行，切回「在用的」恢复清单；未新建或删除任何真实数据。截图存工作区 `p8/screenshot-created-agents-panel.png`。
- **P9 已落地（2026-12-27，「我的智能体」首屏加载态修正，避免未取数就误报空态）**：
  - 问题来自 P8 真实页面验收观察：总账已读出「共 168 个」后，自建清单区曾短暂显示「还没有你自己的智能体」，随后才变成 15 条卡片；根因是 `created-agents-source-feed.ts` 把 `loading` 初始值设成 `false`，首拍取数尚未发出/返回前先按空清单渲染，把「还没读到」误说成「一个都没有」。
  - 只改一处状态初值：`apps/web/src/components/master/created-agents-source-feed.ts` 中 `useState(false)` → `useState(true)`，首帧即呈现「正在读取你创建的智能体…」，实际 `load` 完成后照旧在 `finally` 关掉（失败时也照旧关闭并交给既有错误提示），不新增接口、文案键、字段或第二套状态源；`created-agents-data` / `actions` / `delete-actions` 等调用方零改动。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` 新增 1 条首帧静态渲染断言（含「正在读取你创建的智能体」、不含「还没有你自己的智能体」）；该文件 53 条中 51 passed / 2 failed，与 P8 基线相比只多了本轮新增通过项，2 条既有失败未变；Prettier 通过；隔离临时 tsconfig 检查本轮源文件 0 条错误（仅 3 条既有 `heic-preview.ts` / `tiff-preview.ts` 第三方模块声明缺失）。
  - 真实页面验收（`localhost:8801/master`，1280×960，系统管理员）：新开标签首屏确实显示「正在读取你创建的智能体…」且刷新按钮转圈、不再出现误报空态，等待数据返回后正常显示总账 168 与自建清单卡片；原总管标签也确认已加载完成。截图存工作区 `p9/screenshot-loading-state.png` 与 `p9/screenshot-loaded-state.png`。
- **P10 已落地（2026-12-27，「我的智能体」加载态升级为共享 Skeleton 骨架卡片）**：
  - `apps/web/src/components/master/MasterCreatedAgentsPanel.tsx`（223 行，仍 ≤250 行）加载分支由一行居中文字升级为 4 张双列卡片骨架（`@md:grid-cols-2`），复用 `@ihui/ui-react` 的共享 `Skeleton` 组件与既有 `bg-master-canvas` / `border-line-container` 卡片容器，不新增第二套骨架实现或样式令牌；外层 `role="status"`、`aria-busy="true"`、`sr-only` 保留「正在读取你创建的智能体…」读屏文案，骨架网格标 `aria-hidden="true"`。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` 首帧回归断言补充 `role="status"`、`aria-busy="true"`、`animate-pulse` 校验；完整 53 条仍 51 passed / 2 failed（两条既有基线未变）；隔离临时 tsconfig 检查本轮 2 个源文件 0 条错误（仅 3 条既有 `heic-preview.ts` / `tiff-preview.ts` 第三方声明缺失）；Prettier 通过。
  - 真实页面验收（`localhost:8801/master`，系统管理员）：重载首屏断言 `loading=true`、`empty=false`、页面存在 79 个骨架脉冲节点（4 张卡片骨架），等待后正常显示总账 168 与自建清单卡片，无回归；改动后正常态截图存工作区 `p10/screenshot-loaded-state.png`。
- **P11 已落地（2026-12-27，「我的智能体」切换页签不串旧清单、旧请求晚回不覆盖新页签）**：
  - 问题：`CreatedAgentsHeader.switchView` 只改 `view`、清勾选与回执，不清上一页签的 `definitions`，也不进入读取态；切到「回收站」或「在用的」后、新请求返回前，旧页签卡片会短暂挂在当前页签下；且 `created-agents-source-feed.ts` 没有请求序号，较早发出的请求若晚回可能把新页签清单覆盖回去。
  - 改动：`apps/web/src/components/master/created-agents-header.tsx` 的 `switchView` 在页签真正变化时清错误、清空上页签清单并进入 `loading`，复用既有骨架加载分支；`created-agents-source-feed.ts` 新增 `clearDefinitions()` 同步清状态与同比基准 `definitionsRef`（否则清空后首拍内容相同会被误判「没变化」而不写回），并新增 `loadSeqRef` 请求序号：只有最新序号请求能写定义/报错/关 loading，旧请求晚回直接丢弃。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` 新增 1 条带延迟闸门的回归「切到回收站先收起在用的清单并显示读取骨架，不让旧数据串页签」，并修正回收站 mock 按 `status=deleted` 返回一条已删除定义；该文件 54 条中 52 passed / 2 failed（两条既有基线不变，较 P10 只多新增通过项）；Prettier 检查通过；隔离临时 tsconfig 检查改动源文件 0 条错误（仅 3 条既有 `heic-preview.ts` / `tiff-preview.ts` 第三方声明缺失）。
  - 真实页面验收（`localhost:8801/master`，内置浏览器，系统管理员）：在「在用的」已加载 15 条卡片后真实点击「回收站」，MutationObserver 记录到切换帧序列：`在用的`（旧卡片在屏、骨架脉冲 37、无读取文案）→ `回收站`（`role=status[aria-busy=true]`、出现「正在读取你创建的智能体」、骨架脉冲 77、旧卡片已消失）→ 读取完成后「回收站是空的」；采集到 `readingFrames=1`、`readingWithOldCard=0`、`readingWithSkeleton=1`，切前切后均无旧卡片串页签。未新建、删除或修改任何真实数据。
- **P12 已落地（2026-12-27，「全部（三套）」首次汇总加载态复用共用卡片骨架，骨架收敛单一来源）**：
  - 问题：P10 把「我的智能体」首屏加载升级成卡片骨架后，「全部（三套）」首次汇总仍是一行孤立文字；两处加载态各写一套也会漂移，违背统一唯一铁律。
  - 改动：`created-agents-card-meta.tsx` 新增导出 `CreatedAgentsLoadingSkeleton`，复用 `@ihui/ui-react` 的 `Skeleton` 与既有卡片容器，统一提供 `role="status"`、`aria-busy="true"`、`sr-only` 读屏文案与 4 张双列卡片骨架；`MasterCreatedAgentsPanel.tsx` 原内联骨架改为调用该组件（保留 `pt-5` 间距不变），`created-agents-unified.tsx` 首次汇总分支由孤立文字 `<p>` 改为调用同一组件，文案沿用原有「正在把三套体系的智能体汇到一起…」。不新增接口、文案键或第二套骨架样式。
  - 测试：`created-agents-unified-org-search.test.tsx` 新增 1 条「首次汇总还在路上时显示共用卡片骨架」断言 `role=status`、`aria-busy=true`、读屏文案与 `.animate-pulse` 存在，该文件 5 passed；`MasterCreatedAgentsPanel.test.tsx` 仍 52 passed / 2 failed（两条既有基线不变）；Prettier 通过；隔离临时 tsconfig 检查本轮 3 个源文件 0 条新错误（仅 3 条既有 `heic-preview.ts` / `tiff-preview.ts` 第三方声明缺失）。
  - 真实页面验收（`localhost:8801/master`，内置浏览器，系统管理员）：切到「全部（三套）」正常渲染清单/组织切换、状态档「全部 168 / 能派活 41 / 已停用 0 / 最新一次跑挂 4」与分组卡片；切回「在用的」恢复 15 条自建清单；未新建、删除或修改任何真实数据。截图存工作区 `p12/screenshot-all-view.png`。
- **P13 已落地（2026-12-27，搜索无结果空态就地一键恢复）**：
  - 问题：「我的智能体」与「全部（三套）」搜索无结果时，文案写着「换个词，或清空搜索看全部」，但空态里只有一句话，没有恢复动作；用户得回头自己找搜索框上的清除控件，视线与手指都要绕一圈。
  - 改动：`created-agents-card-meta.tsx` 新增共享空态组件 `CreatedAgentsNoMatch`（文本沿用原 `py-10 text-center text-size-label leading-5 text-master-ink-faint`，动作复用 `MasterButton size="caption"`），由 `MasterCreatedAgentsPanel.tsx` 与 `created-agents-unified.tsx` 共同消费；按钮文案复用已有 `masterReport.clearSearch` 五语言词条（清空搜索 / 清空搜尋 / Clear search / 検索をクリア / 검색 지우기），不新增文案键。`MasterCreatedAgentsPanel` 无结果时点「清空搜索」清空 `keyword`；`created-agents-unified.tsx` 组织与清单视图无结果时同样清空 `keyword`，清单视图仅因状态档为空时给「全部」按钮复用 `createdAgentsAll.filterAll` 恢复全部档；无关键字且全量本来为空时只给说明、不出现无意义按钮，不新增接口或状态源。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` 新增 1 条「我的智能体搜索无结果时就地一键清空搜索」；`created-agents-unified-org-search.test.tsx` 新增/加强 2 条（组织视图无结果清空搜索、清单视图筛选无结果清空搜索）。两个文件合跑 61 条：59 passed / 2 failed（仍是两条既有基线：「近 7 天积分」与「子智能体角色就地编辑」，本轮未触碰）；Prettier 检查通过；隔离临时 tsconfig 检查本轮 3 个源文件 0 条错误（整体日志另有 10 条并发文件既有错误，均不在本轮文件）。
  - 真实页面验收（`localhost:8801/master`，内置浏览器，1280×960，系统管理员）：在「我的智能体」搜索框输入「没有这个人」后显示空态说明与居中「清空搜索」按钮，截图存工作区 `p13/screenshot-no-match-clear.png`；真实点击空态里的「清空搜索」后输入框恢复为空、无结果提示消失、总账恢复「共 168 个」并回到正常清单；未新建、删除或修改任何真实数据。
- **P14 已落地（2026-12-27，「我的任务」搜索无结果就地「看全部」恢复）**：
  - 问题：「我的任务」搜索无结果只剩一句「没有匹配的任务」，没有恢复动作，和 P13 修过的「我的智能体」空态死胡同同类；用户只能回头找搜索框上的清除控件或手动删字。
  - 改动：`WebMasterTasksPanel.tsx` 新增可选 `showAllLabel?: string` 属性（不传不出按钮，兼容既有调用），无结果空态复用 `@ihui/ui-react` 的 `Button variant="outline" size="sm"`，点击 `model.setQuery('')` 清空关键字恢复任务清单；`SharedMasterTasksView.tsx` 透传 `sharedMasterTasks.viewAll` 五语言现成文案「看全部」，不新增接口、文案键或第二套空态样式。实测发现给任务搜索输入框加 Esc 清空会被总管工作区 `useLayerEscape` 的 window 捕获阶段监听先消费（按 Esc 会关闭整个工作区），因此未保留该 Esc 改动，避免与总管层级 Esc 冲突。
  - 测试：`WebMasterTasksPanel.interactions.test.tsx` 新增 1 条「搜索无结果时就地给出「看全部」，点击清空关键字恢复任务列表」，该文件 4 passed；Prettier 通过；隔离临时 tsconfig 检查本轮 3 个文件 0 条错误。
  - 真实页面验收（`localhost:8801/master?view=tasks`，内置浏览器，837×537，系统管理员）：任务搜索框输入「没有这个人」后显示「没有匹配的任务」与「看全部」按钮，截图存工作区 `p14/screenshot-tasks-no-match.png`；真实点击空态按钮后输入框恢复为空、无结果提示消失、任务清单恢复（共 93 条）；未新建、删除或修改任何真实数据。
- **P15 已落地（2026-12-27，「我的智能体」搜索命中计数徽章改为可读文案）**：
  - 问题：「我的智能体」一搜关键字，标题旁徽章只剩 `10/15` 这种裸分数，不说明分子分母各是什么；而「全部（三套）」同位置早已用「筛出 x/y 个」，两处口径不一致，第一次看的人容易把 `10/15` 误读成总数或版本号。
  - 改动：`MasterCreatedAgentsPanel.tsx` 增加 `useTranslations('createdAgentsAll')`，有关键字时徽章复用现成 `createdAgentsAll.hitCount` 五语言词条（筛出 {shown}/{total} 个 / 篩出 {shown}/{total} 個 / {shown}/{total} matched / {shown}/{total} 件 / {shown}/{total}개 표시），无关键字时继续显示总数，不新增文案键、接口或第二套样式。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` 新增 1 条「我的智能体按关键字筛选时计数徽章写出「筛出」含义，不只显示裸分数」，该文件 56 条中 54 passed / 2 failed（两条既有基线不变）；Prettier 通过；隔离临时 tsconfig 检查本轮源文件 0 条错误（仅有既有 `tiff-preview.ts` 的 `utif` 声明缺失）。
  - 真实页面验收（`localhost:8801/master`，内置浏览器，837×537，系统管理员）：在「我的智能体」搜索框输入「报表」后，标题旁徽章显示「筛出 10/15 个」，共 15 条中命中 10 条；截图存工作区 `p15/screenshot-search-hit-count.png`；验收后已清空搜索框，未新建、删除或修改任何真实数据。
- **P16 已落地（2026-12-27，回收站空态给出回到「在用的」入口）**：
  - 问题：回收站为空时只有「回收站是空的」说明，没有下一步动作，是死胡同；用户要回在用清单只能自己回头找页签。
  - 改动：`created-agents-data.ts` 抽出唯一 `switchCreatedAgentsView(ctx, view)`（切换时清勾选/批量回执，真正换页才清错误、清旧清单、进读取态），`created-agents-header.tsx` 页签与 `MasterCreatedAgentsPanel.tsx` 回收站空态共用这一份逻辑；空态动作复用 `MasterButton size="caption"` + `ArrowRight` 图标 + 现成 `createdAgents.tabActive` 文案「在用的」，`created-agents-card-meta.tsx` 的 `EmptyState` 动作容器由 `mt-4 w-full` 改为 `mt-4 flex justify-center` 让按钮居中。不新增接口、文案键或第二套按钮样式。
  - 测试：`MasterCreatedAgentsPanel.test.tsx` mock 增加可开关的空回收站返回，并新增「回收站为空时给出「在用的」恢复入口，点击回到在用清单」；该文件 57 passed。
  - 真实页面验收（`localhost:8801/master`，内置浏览器，837×537，系统管理员）：切「回收站」显示「回收站是空的」与居中「在用的 →」按钮（截图 `p16/screenshot-recycle-empty-back.png`）；真实点击后回到在用清单、「回收站是空的」消失，清单正常显示；未新建、删除或修改任何真实数据。
- **P17 已落地（2026-12-27，搜索无结果清空后焦点回到搜索框）**：
  - 问题：点完空态里的「清空搜索 / 看全部」后按钮自身卸载，焦点掉到页面空白，键盘或读屏用户要重新从页头找搜索框。
  - 改动：`MasterCreatedAgentsPanel.tsx`、`created-agents-unified.tsx`、`WebMasterTasksPanel.tsx` 的 `SearchInput` 接 `useRef<HTMLInputElement>`，清空动作改走统一的 `clearSearch`（清关键字后 `.focus()`）；`created-agents-unified-toolbar.tsx` 的 `UnifiedSearchRow` 增加可选 `inputRef` 透传给共享 `SearchInput`。单测替身 `search-input-stub.tsx` 改为 `forwardRef` 挂到真实 `<input>`，不改任何业务 props。
  - 测试：`MasterCreatedAgentsPanel.test.tsx`、`created-agents-unified-org-search.test.tsx`、`WebMasterTasksPanel.interactions.test.tsx` 均补断言 `document.activeElement` 为搜索框；三个文件分别 57 / 6 / 5 passed。
  - 真实页面验收（`localhost:8801/master`，837×537）：我的智能体输入「没有这个人」后点空态「清空搜索」，输入值恢复为空且 `document.activeElement` 的 `aria-label` 为「搜索智能体」；任务页点空态「看全部」后输入值为空且 `document.activeElement` 的 placeholder 为「搜索任务」；均未修改真实业务数据。
- **P18 已落地（2026-12-27，任务搜索时收起不匹配的层级卡）**：
  - 问题：任务页搜索无结果时，上方仍挂着与关键字无关的「总管派发 · 任务分解」层级卡，空态出现时页面仍被无关卡占据；清空搜索后层级卡应自然回来。
  - 改动：`WebMasterTasksPanel.tsx` 将层级卡条件由 `{hierarchy ? ... : null}` 改为 `{hierarchy && !model.trimmedQuery ? ... : null}`，只在无搜索关键字时展示，不改数据、接口或其他视图。
  - 测试：`WebMasterTasksPanel.interactions.test.tsx` 新增「搜索任务时先收起不匹配的「总管派发 · 任务分解」层级卡，清空后恢复」，该文件 5 passed。
  - 真实页面验收（`localhost:8801/master?view=tasks`，837×537）：任务搜索输入「没有这个人」时层级卡隐藏、出现「没有匹配的任务」与「看全部」（截图 `p16/screenshot-tasks-search-hides-hierarchy.png`）；点击「看全部」后层级卡恢复、焦点回搜索框；未修改任何真实任务。
- **P19 已落地（2026-12-27，清理总管单测既有基线并修角色编辑重复取数）**：
  - 问题与修复：① `master-role-edit-dialog.tsx` 的详情 `useEffect` 依赖不稳定翻译函数 `t`，编辑输入引发重渲染时重复取数并闪回「正在读取角色内容…」；改为先取稳定文案 `roleLoadFailedText` 并以其为依赖。② `MasterCreatedAgentsPanel.test.tsx` 的消耗文案断言过期，更新为现行 `agentCard.cost7d` 的「近 7 天用 8.5 智汇值」。③ `created-agents-delete-dialogs.test.tsx` 补与其他总管测试一致的 `next-intl` mock。④ `MasterCockpit.test.tsx` 补 `next/dynamic` 替身：按动态导入目标名直接返回已加载组件，避免单测没有 Next 懒加载运行时导致 30 条同步断言撞 loading 占位。
  - 验证：`MasterCreatedAgentsPanel.test.tsx` 57 passed、`created-agents-unified-org-search.test.tsx` 6 passed、`WebMasterTasksPanel.interactions.test.tsx` 5 passed、`created-agents-delete-dialogs.test.tsx` 6 passed、`MasterCockpit.test.tsx` 30 passed；Prettier 检查通过；隔离临时 tsconfig 检查本轮 8 个源文件 0 条错误（另有既有 `heic-preview.ts` / `tiff-preview.ts` 第三方声明缺失 3 条，不在本轮文件）。
- **收尾结论（2026-12-27）**：本文清单 P1–P19 已全部落地、测试通过、真实页面验收并记入本文；总管入口收敛与体验打磨后续清单清零。全程未新增接口、五语言文案键或第二套共享组件。
