<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：总管智能体三项收尾——角色落库、记忆 agent 作用域、派单实况真 SSE

- 日期：2026-12-07
- 任务：现场修复（无台账编号；总管智能体八项补齐的遗留三件）
- 变更范围：packages/database（新表 `subagent_custom_roles` + 迁移 `20261207013000`）、apps/api（角色 CRUD 走库、`GET /subagents/:id/messages/stream`）、apps/ai-service（`master_memory` 的 `scope=agent`、工具描述）、apps/web（EventSource 订阅 + 轮询兜底）、scripts（staged typecheck 门 OOM 修复）
- 是否新增用户可见页面或功能：否（能力补齐与体验升级，无新页面）

## 验证证据

- `cd apps/api && pnpm exec vitest run tests/*subagent*` → `Test Files 24 passed (24)`，含新增 SSE 流 4 例（真 fastify + 真 HTTP 流）
- `cd apps/web && vitest run src/components/master/__tests__` → `Test Files 16 passed (16)`
- `cd apps/ai-service && .venv/Scripts/python -m pytest tests/test_master_memory_tool.py tests/test_subagent_roles_tool.py -q` → `19 passed`
- 守门：`node scripts/check-staged-typecheck.mjs --staged` → `✅ staged typecheck 全部通过 (3 个 package, 16 个文件)`
- 守门：提交时 `@ihui/database` 条件重建 → `tsc --build --force` 退出码 0
- 真实链路：计划任务 `IHUI-API-Emergency` 重启生产 api（8802）后，`/api/subagents/xxx/messages/stream` 由旧的 404 变为 401；以真实管理员 JWT 请求不存在的派单 id → `404 {"code":404,"message":"派单不存在"}`，574ms 返回、不挂连接；`/api/subagents/all` 200
- 真实库冒烟：新增/列表/重名 409/更新/跨租户 404/删除全通过；唯一索引 `ux_subagent_custom_roles_owner_role` 生效

## AI 增量

- [x] 五问逐条回答，无空缺、无凑字数
- [x] 「它让 AI 多做了什么」说清智能体因此多做成的哪件事
- [x] 入口写到具体位置
- [x] 空态与错误态能交给 AI 接手
- [x] 后端能力以 tool / API 暴露且登记进能力清单
- [x] 跨页 / 失败交接带上错误原文、渠道、时间、对象 id
- [x] 自检通过：`node scripts/check-ai-super-app-acceptance.mjs --file <本报告>` → `state=ok`

### 它让 AI 多做了什么

总管此前只能使用代码里写死的子智能体角色，现在用户自建的角色落进 Postgres，重启和换进程仍在；`master_memory` 的 agent 作用域接通后，总管能按某个子智能体的维度存取它自己的长期记忆，而不是所有记忆混在用户维度；派单实况从「每 2 秒问一次接口」变成「服务端变了才推」，并发多人查看同一条派单时不再线性放大请求。

### 用户从哪个入口交给 AI

Web 总管面板的派单检查器（`MasterDispatchInspector` 组件的 `DispatchDetail`，展开某条派单即建立流）；管理员在子智能体管理页的自定义角色表单（角色名 + 系统提示 + 技能，`requireAdminRouteGuard` 保护），保存后即落库。

### 空态与错误态能否交给 AI

SSE 断线时前端主动关闭并回调收口，随即回落原来的自适应轮询兜底，不会卡在空白；派单被淘汰时服务端推 `gone` 帧，前端回列表并可按 id 重新发起，错误语义与 HTTP 404 一致。

### 后端能力是否可被智能体调用

`master_memory` 工具新增 `scope=agent`（必填 `scopeId`，写入 `metadata.scope=agent` 与 agent 标识）；子智能体角色增删改查经 `subagent_roles` 工具调用，`persistence` 已声明为 `database`；`GET /api/subagents/:id/messages/stream` 为浏览器消费的只读路由，鉴权与归属判定复用现有 JWT + `ownsDispatchById`。

### 上下文是否贯通

SSE 每帧带 `dispatchId`、`status`、`updatedAt`、`stepCount` 与完整 `messages`；`done` 帧带终态 `status`，`gone` 帧带 `dispatchId`；前端断线回落轮询后继续用同一 id 拉取，跨页交接不缺对象标识。

## 本批增量（同日第二批：体验与一致性）

- 派单状态跨端单源：`packages/shared/src/subagents/dispatch-status.ts` 新增十态文案、语义 tone、终态与活跃判据；web `MasterDispatchInspector`、`SubagentDetailClient` 与 RN `SubagentsScreen` 三处本地状态表全部收口，五个扩展态不再裸显英文；五语言补齐 queued/interrupted/preempted/quotaExceeded 四个词条。证据：shared 单测 5 例；`pnpm turbo typecheck --filter=@ihui/web` 7/7 绿。
- 移动端派单详情：新增 `SubagentDispatchDetailScreen`（状态徽章/目标/实况消息/取消二次确认，非终态 3s 轮询、终态自动停），`RootNavigator` 注册 `SubagentDispatchDetail`，列表卡片可点入；`@ihui/api-client` 补 `getSubagentDispatchMessages`；状态展示抽到 `screens/subagents-status.ts` 两屏共用。证据：RN `tsc --noEmit` 绿、改动文件 eslint 绿。
- web 派单详情三段 Tab + 步骤时间轴：`MasterDispatchInspector` 详情从长滚动拆为「概览（DAG+配额）/ 步骤时间轴 / 消息」；新增 `MasterDispatchTimeline`，`buildTimelineEvents` 纯函数把「派单创建 + 每条真实消息」按时间排序，时间戳非法的事件跳过、不编造状态变更时刻。证据：时间轴单测 6 例、inspector 4 例全过。
- 智能体体检：`master-agent-health.ts` 判据（近 7 天样本 ≥3 且成功率 <50% 判「需关注」；最近派单 ≥14 天判「沉睡」；从未派单不评价），卡片角标 + 描边高亮 + 列表顶部摘要条，两处消费同一判据。证据：单测 7 例。
- Ctrl+U 可发现性：侧栏 AI 总管入口展开态常驻 `Ctrl+U` kbd 角标，折叠态 tooltip 一并带出。
- 顺手修 HEAD 存量类型错：`admin/settings/user` 三处 layout 的 `split('/')[0]` 补 `?? ''`，repo-wiki 页面测试删未使用 `fireEvent` 导入——非本批引入，但挡住全量 typecheck 验证。
- 文案修正：`subagent_roles.py` 的 docstring 与工具描述从「角色只存在进程里、重启即失」改为「落 Postgres，重启与多实例保留；写操作走管理员面」。

## 后续工作

- 小程序端派单列表尚未接体检角标与派单详情（RN 已完成；小程序与 RN 共用 `packages/app` 共享屏，需另一批接入）。
- 步骤时间轴若要展示「步骤耗时」，需后端在消息契约里补 `stepName/durationMs`；现有契约只有 `timestamp` 与 `fromAgent/toAgent`，客户端不推算、不造数。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
