<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q4-01 四端 parity 验收（2027-01-02）

## 结论

移动端补齐总管工具面的原生入口，完成「我的智能体」抽屉页头「工作台」入口与共享工作台七页签、记忆写入/修改/忘记、会话改名，并在第四轮收口会把最后四个边界（`run_retry`、`handoff`、`tool_pack`、记忆单源）全部做成原生直接能力。口径沿用 `docs/audits/2026-12-30-总管能力面总审计.md` B2：**移动端直接入口 60/92（65.2%）→ 92/92（100%）**，半入口 0 个，仅对话 0 个。Web / 桌面悬浮窗 / RN / 小程序共用同一套 `packages/app` 共享屏与接口，“悬浮窗 420×640 纯对话壳”仍按设计减法，不复制主窗口导航。

## 缺口关闭对账

| 工具（动作数） | 前 → 后（直接入口） | 新增原生入口 |
| --- | --- | --- |
| `workspace_agents`（5） | 0 → 5 | 工作台智能体页签：清单 / 新建 / 修改 / 关联调度 / 删除 |
| `subagent_roles`（4） | 0 → 4 | 自定义角色页签：清单 / 新建 / 修改 / 删除 |
| `project_ops`（4） | 0 → 4 | 项目与运维页签：状态 / 服务健康 / 部署日志 / 受控部署（二次确认 + 理由） |
| `master_memory`（5） | 1 → 5 | 记忆抽屉新增写入 / 修改 / 忘记确认；`project_brief` 由项目与运维页签读取展示 |
| `company_ops`（17） | 14 → 17 | 公司待办页签：清单 / 认领 / 结清或忽略（均需确认） |
| `agent_registry`（12） | 10 → 12 | 定义注册表页签：克隆 / 回收站恢复（可在可用与回收站间切换） |
| `agent_ops`（20） | 15 → 20 | 运行页签：派发 / 查看产物 / 取消（二次确认）；会话历史行支持改名；失败卡原样重试 / 换人重跑直连 `POST /api/master/runs/:id/retry` 控制面 |
| `master_schedule`（5） | 5 → 5 | 既有定时屏不变 |
| `master_undo`（2） | 2 → 2 | 既有撤回条不变 |
| `agent_teams`（14） | 13 → 14 | 团队详情新增产物转交卡（选收件人 / 产物路径 / 可选摘要），直连 `POST /api/agent-teams/:id/handoffs`；旧「让总管统一协调」保留 |
| `tool_pack`（4） | 0 → 4 | 新增原生工具包面板：目录 list / 搜索 search / 参数结构 schema / 二次确认调用 call（Web 控制台「工具包」页签 + RN/小程序工作台「工具包」页签） |

合计：直接入口 92（12+20+14+5+4+5+5+17+4+2+4），半入口 0，仅对话 0，分母 92；另外 `create_artifact` 继续由对话产物面板承载，不计入 92 个动作。

## 实现要点

- **入口**：`MasterAgentsSheet` 页头增加「工作台」按钮（`master.opsHub.entry`），由 `master-screen-overlays.tsx` 打开共享组件 `MasterOpsHubSheet`；RN 与小程序宿主共享同一 overlays，天然同批获得入口。
- **共享工作台**：`MasterOpsHubSheet.tsx` 七页签 —— 工作台智能体（`master-ops-agents-tab.tsx`）、自定义角色（`master-ops-roles-tab.tsx`）、项目与运维（`master-ops-projects-tab.tsx`）、公司待办（`master-ops-todos-tab.tsx`）、运行（`master-ops-runs-tab.tsx`）、定义注册表（`master-ops-registry-tab.tsx`）、工具包（`master-ops-tools-tab.tsx`，list / search / schema / call），取数集中在 `use-master-ops.ts` / `use-master-tools.ts`，表单与结果展示复用 `master-ops-field.tsx`。
- **记忆写改忘（单源）**：Web 与 RN 的 `use-master-memory.ts` 只读写 `/api/memory/layers` 引擎四层（semantic / episodic / procedural / user），写入、修改、忘记都走这一套接口；砍掉旧 `/api/memory` 混读、旧库分组与 `engine:` / `legacy:` 兼容标签，列表只认引擎层单一源。
- **会话改名**：`master-chat-feed.ts` 新增 `renameSessionById`（PATCH `/chat/sessions/:sid`，body `{title}`），`use-master-chat.ts` 更新会话列表标题；`MasterSessionRow` 增加行内编辑、保存/取消与错误提示；RN 总管、RN 单聊、小程序总管、小程序单聊四个宿主均注入 `onRenameSession`。
- **后端/API/AI 服务补齐**：
  - `apps/api/src/services/workspace-agent-link-service.ts` 新增 `syncLinkedDefinitionFromWorkspaceAgent`；`apps/api/src/routes/agents.ts` 的 `POST /agents` 支持 description/prompt/model，`PUT /agents/:agentId` 支持 `agentPrompt/agentModel` 并同步已绑定调度定义（失败仅记 warn）。
  - `apps/api/src/routes/memory.ts` 新增 `POST /api/memory/layers`（文本 1..2000，importance 0..1 可选）。
  - `apps/ai-service/app/api/v1/master_projects.py` 与 `apps/api/src/routes/master-projects.ts` 新增 `POST /projects/ops`（status / health / deploy_logs / deploy 白名单转发）。
  - `apps/ai-service/app/api/v1/master_runs.py` 与 `apps/api/src/routes/master-runs.ts` 新增 `POST /runs/dispatch`（必填 goal、可选 definitionId/name）与 `POST /runs/:id/cancel`；不存在定义映射 404 `AGENT_NOT_FOUND`，不存在运行映射 404 `AGENT_RUN_NOT_FOUND`。
- **翻译器修复**：`MasterTProvider` 挂载/切换语言时把当前翻译器同步到模块级 `registeredT`，卸载清理；修复 `formatOpsResult` 等非 React 上下文动作结果回退原始词条键（真实页面曾显示 `master.opsHub.projects.servicesOk`）的问题。
- **五语言词条**：`packages/i18n/messages/shared/{zh-CN,zh-TW,en,ja,ko}.json` 新增 `master.opsHub.*`、`master.items.rename*`、`master.chatFeed.renameFailed`。
- **二轮深度审计补修（2027-01-02）**：
  - 记忆抽屉：`MasterMemoryGroup` 增加唯一 `key`，展开状态、行内编辑与忘记确认按 `key + id` 隔离，修复引擎层与旧库同 scope 时 React key 冲突与联动；“忘记”只更新来源命中的分组，不再误删同 scope 另一组；改写保存时按服务端回执写入 `noise`（可清除旧标记）；引擎层失败但旧库有数据时仍显式报错；旧库分组补齐“旧版 · …”标签与来源提示（与 Web `pg:` / `redis:` 口径对齐）。
  - 项目与运维：切换项目读取档案前先清空旧档案，失败时同时清空并暴露错误，避免把上一个项目摘要挂在当前项目下；状态结果展示未提交改动数或“暂不可用”提示；项目白名单截断时显示提示；确认部署失败时保留部署表单与已填理由。
  - 工作台智能体：关联调度/删除失败的错误在表单关闭时也能在列表下方看到。
  - 定义注册表：切换“可用/回收站”时用请求序号丢弃晚到的旧响应，避免旧视图覆盖当前页签数据。
  - 五语言词条追加 `master.opsHub.projects.{dirty,dirtyUnavailable,truncated}`、`master.memory.{legacyLabel,legacyHint}`。
- **三轮深度审计补修（2027-01-02）**：
  - 列表刷新防倒灌：`useMasterMemory`、`useMasterWorkspaceAgents`、`useMasterCustomRoles`、`useMasterProjects`、`useMasterTodos`、`useMasterRuns` 统一加请求序号守卫，晚到的旧刷新响应直接丢弃，不再覆盖较新的列表数据；`loadBrief` 与智能体 `loadDetail` 增加独立序号，并发读取两个项目/两个智能体详情时旧响应不会串到当前项目或当前表单。
  - 智能体详情加载：新增 `detailBusyId`，加载期间禁用编辑按钮并显示“加载中…”，`loadDetail` 开始前清旧错误；失败时在列表处显示错误。
  - 定义注册表切视图竞态：克隆/恢复请求期间切到“可用/回收站”时，用最新视图的 `refresh` 回调重取列表，不再把新克隆的可用定义塞进回收站列表；克隆在可用视图即时插入，回收站视图不再混入可用条目；操作进行中禁用视图切换、刷新与其它条目按钮。
  - 记忆改写回执：仅当服务端明确返回布尔 `noise` 时更新标记，回执缺省该字段时保留原标记，不再误清空。
  - 工作台智能体/自定义角色：列表动作错误（接调度、删除）改为独立 `actionError`，表单打开时也固定显示在列表下方，不再被表单错误区遮住。
  - 新增回归测试 7 条：并发项目档案、克隆切视图、可用视图克隆、详情并发加载、运行列表晚到旧响应各 1 条，记忆并发刷新与 `noise` 缺省保留各 1 条；`master-ops-q4-01.test.ts` 同步修正“回收站克隆不应插入回收站列表”的断言。

- **四轮收口：剩余四个边界全部原生化（2027-01-02）**：
  - `run_retry` 原生直连：ai-service `POST /ai/master/runs/{run_id}/retry` 增加 `RunRetryRequest(reassignTo?: str)`；Node `POST /api/master/runs/:id/retry` 白名单放行 `retry` 并校验 `reassignTo`（trim 1..128）。Web `MasterRunRecoveryActions` 传入 `runId` 后「原样重试」直接调用控制面、「换人重跑」展开内联表单提交并通知宿主刷新，失败用 `describeRunControlError` 显示人话；无 `runId` 的旧调用仍保留原 followup 行为。RN 共享组件支持可选 `onRetryRun`，宿主已注入直连回调；修复任务卡只有 `onRetryRun` 时恢复按钮不可见的边界（外层条件改为 `onFollowupRun || onRetryRun`，无 `onFollowup` 时隐藏「改要求」）。RN 错误码映射到 `masterTasks.error*` 人话。小程序宿主同样注入 `onRetryRun`。
  - `handoff` 原生转交：Node `POST /api/agent-teams/:id/handoffs` 的 `sha256` 改为可选（非空才做 409 完整性校验，回执仍写入服务端实算摘要），`fromMember` 省略时默认当前登录人；内部路由仍必填 `sha256`。Web 新增 `handoffAgentTeam` 封装与 `MasterTeamHandoffCard`（收件人下拉、产物路径、可选摘要、非法摘要本地禁用提交、幂等键 `handoff_${createClientId()}`），接入团队详情；RN `AgentTeamsApi.handoffTeam` + hook `handleHandoff` + 团队屏转交卡，宿主 `MasterTeamsScreen` 已注入真实 API；小程序壳同源继承。
  - `tool_pack` 原生工具包：ai-service 新增 `app/api/v1/master_tool_pack.py`（`POST /ai/master/tool-pack`，白名单动作 list / search / schema / call，参数校验与错误码映射）；Node 新增 `routes/master-tool-pack.ts`（透传身份、白名单与 1..100 limit 截断，上游不可达 502）。Web 新增 `callMasterToolPack` 与 `MasterToolPackPanel`（目录 / 搜索 / 参数结构 / 二次确认调用并展示结果），注册进「工具包」控制台页签；RN 新增 `useMasterToolPack` 与 `MasterOpsToolsTab`，接入工作台第七页签 `tools`。
  - 记忆单源：Web `use-master-memory.ts` 与 RN `use-master-memory.ts` 只调用 `/api/memory/layers`（GET/POST/PATCH/DELETE），删除旧 `/api/memory` 混读、旧库分组与 `engine:` / `legacy:` 键控；`master-memory-model.ts` 与 `master-screen-types.ts` 的 `layer` 改为必填，忘记确认按 `(layer, id)` 双参调用。
  - 回归：Web `MasterMemoryPanel.test.tsx`、`MasterPulseRail.test.tsx`、`MasterSessionTasks.test.tsx`、`WebMasterTasksPanel.recap.test.tsx`、`MasterToolPackPanel.test.tsx`、`master-team-handoff.test.tsx` 全过（后两文件 6 条、`MasterSessionTasks` 12 条、`WebMasterTasksPanel.recap` 4 条）；API `master-runs-proxy.test.ts`、`master-tool-pack-proxy.test.ts`、`agent-team-handoff.test.ts` 共 **21 passed**；ai-service `pytest tests/test_master_runs.py tests/test_master_tool_pack.py -q` **35 passed**；RN `packages/app` 11 个测试文件 **53 passed**（含 `master-ops-tools.test.ts`、`MasterTasksScreen.control.test.tsx`、`use-agent-teams.test.tsx`）。

## 真实页面与接口证据

> 说明：完整 Expo web `App.tsx` 启动挂起/白屏，本次以临时预览入口直接渲染真实共享组件 `MasterOpsHubSheet` 与 `MasterMemorySheet`，请求经本地代理（127.0.0.1:8170 → API 8802）携带管理员内置浏览器登录态转发到真实本地服务，数据不是 mock。临时预览壳与代理已停用/删除，`apps/mobile-rn/App.tsx` 已从备份恢复，临时同步目录已还原。

- `docs/audits/2027-01-02-y1-q4-01-master-ops-agents.png`（430×900）：工作台智能体页签真实读到「数据助手」、描述与「已接调度：ws-884705b2」，有新建/修改/删除/刷新。
- `docs/audits/2027-01-02-y1-q4-01-master-ops-projects.png`：项目与运维页签真实读到白名单 `ai-service`、`IHUI-AI`，分支 main、head `98fb3a06c340`；点击「服务健康」返回「全部服务正常 / 接口服务：正常 / 智能服务：正常 / 网页服务：正常」。
- `docs/audits/2027-01-02-y1-q4-01-master-ops-runs.png`：运行页签真实列出最近运行（`e2e-journey-0101` 等）、派发表单；点击「查看产物」显示「这次运行没有产物」。
- `docs/audits/2027-01-02-y1-q4-01-master-memory.png`：总管记忆抽屉真实读到 48 条（语义记忆 27、用户画像 21），在输入框写入临时记忆「Q4-01验收临时记忆-请勿保留」后清单增至 49 条；点修改改为「Q4-01验收临时记忆-已修改」并保存；点忘记出现「忘记后总管不会再想起这条，确定吗？」确认条，确认后回到 48 条且临时记忆消失（无测试残留）。
- `docs/audits/2027-01-02-y1-q4-01-master-ops-entry-click.png`：在真实页面点击「我的智能体」抽屉页头「工作台」按钮，抽屉关闭并打开「总管工作台」六页签（工作台智能体 / 自定义角色 / 项目与运维 / 公司待办 / 运行 / 定义），首屏真实列出工作台智能体「数据助手」两条（已接调度 `ws-d418ce9c`、`ws-884705b2`）。
- 另经真实页面核对：自定义角色页签空态 + 新建角色；公司待办页签空态「共 0 条待办」；定义页签真实列出「数据助手」「验收临时助手」「端到端旅程测试员」及「克隆一份」；项目与运维页签点击「服务健康」真实返回三服务正常。

真实 HTTP 联调（`<local-ws>/smoke-q4-01.mjs`，短期管理员令牌，基址 `http://127.0.0.1:8802`）：`GET/POST/PATCH/DELETE /api/memory/layers` 均 200（测试记忆自动清理）；`POST /api/master/projects/ops {action:'health'}` 200 且三服务全 ok；`{action:'deploy_logs'}` 200 `{available:false,lines:[]}`；非法 action 400；`POST /api/master/runs/dispatch {goal:'   '}` 400；不存在的 definitionId `11111111-1111-4111-8111-111111111111` 返回 **404** `AGENT_NOT_FOUND`（AI 服务重启加载修复后复测）；取消该不存在运行 UUID 返回 **404** `AGENT_RUN_NOT_FOUND`。

## 验证与回归

- packages/app 总管相关 7 个测试文件：**39/39 通过**（二轮后为 32/32，三轮新增 7 条回归：`master-memory-hook-audit.test.ts` 5 条、`master-ops-projects-audit.test.ts` 7 条，另含原有的 `master-ops-q4-01.test.ts`、`master-memory-sheet-search.test.tsx`、`master-memory-persona.test.ts`、`MasterAgentCreateSheet.test.tsx`、`master-more-all-entries.test.tsx`）。
- apps/api `master-runs-proxy.test.ts`：**8/8 通过**。
- apps/ai-service `pytest tests/test_master_projects_api.py tests/test_master_runs.py -q`：**8 passed**；`pytest tests/test_project_ops_tool.py tests/test_master_projects_api.py -q`：**22 passed**。
- 类型检查：packages/app `tsc --noEmit` 仍为全仓存量错误、`features/master` 相关 0 行（三轮补修后复跑确认）；apps/api `tsc --noEmit`（`NODE_OPTIONS=--max-old-space-size=8192`）此前 38 行存量错误、相关文件 0 行。
- 水印：本次新增/修改的 31 个源文件 `node scripts/watermark.mjs verify --worktree` 全部覆盖（`master-i18n.tsx` 已补注水印）；三轮补修的 8 个文件 `prettier --check` 与 `watermark.mjs verify --worktree` 全部通过。
- 四轮前状态说明：当轮未执行有副作用操作：未真实派发运行、未真实删除/改名智能体或对话（第五轮已在生产真实执行失败运行的重试，见下节）。`project_ops.status` 在本地巨大脏工作树曾因多条 git 命令累计超 30s，已修复并补 2 条单测：`_git()` 加 `--no-optional-locks`（status 超时 2s、其他查询 2.5s），`_repo_info()` 区分超时与 0 脏改动（新增 `dirtyAvailable`，超时时 `dirtyCount=None`、`dirtySample=[]` 并附 `note` 说明），`handle()` 的 status 改为与部署信息、服务健康并发读取；本地巨大脏工作树实测 `handle({'action':'status'})` 耗时 **1.07s**，`pytest tests/test_project_ops_tool.py tests/test_master_projects_api.py -q` **22 passed**。

## 已知边界

- 动作入口边界：移动端 **92 / 92 个动作已有原生直接入口（100%）**，半入口 0，仅对话 0；`run_retry`、`handoff`、`tool_pack` 均已原生化，`create_artifact` 仍由对话产物面板承载。
- 记忆数据源：记忆抽屉只显示引擎四层单一源（`/api/memory/layers`），不再混读旧 `/api/memory` 分组，也不保留旧库分组兼容标签；旧库历史数据由后端独立兼容，不在前端混排。
- 悬浮窗继续按 420×640 纯对话壳设计减法（只装语音、状态条、撤回条与对话），不复制主窗口导航。
- 线上发布：已随主线经生产机 `IHUI-DEPLOYLOOP` 自动部署并经远程实测核验。2027-01-02 09:34:56 生产 HEAD 到 `24b065f6040a2e54267f33b3e17766e039131eca`，`git merge-base --is-ancestor bde3a1791c1a8709fbbcc3f88caac7bf5c782fc5 HEAD` 退出码 0（本轮 `project_ops.status` 修复与 Q4-01 合并在祖先链内）；09:39 实测 `POST http://127.0.0.1:8802/api/master/projects/ops {"action":"status"}` HTTP 200、耗时 1.961s（正值另一次蓝绿切换窗口；09:27 同接口为 0.432s）、`dirtyAvailable=true`、`dirtyCount=76`；`POST /api/master/runs/11111111-1111-4111-8111-111111111111/cancel` 返回 HTTP 404、0.325s、`detail.code=AGENT_RUN_NOT_FOUND`；蓝绿状态文件 09:38:46 切到 active=blue，三服务健康均为 ok。部署循环仍在持续跟随主线，其他会话在飞改动与全仓存量门禁不属于本次修复范围。

- **五轮收口（2027-01-02）：重试异步排队生产闭环、首屏文案源修复与生产实测**
  - 首屏占位根因与修复：生产边缘 `app-keys.json` 的 `/master` 路由命名空间白名单过期，边缘 i18n 裁剪丢 `master.starters` 等词条，首屏出现 2 个「文案暂不可用」按钮；已用最新 route-ns-map 重新生成 `deploy/win/public-edge/i18n-trim/app-keys.json` 并同步生产边缘（builtAt 2027-01-02T06:27:25.142Z，409738B、426 路由、`/master` 112 个命名空间）。复测边缘 `https://fast.aizhs.top:8443/master` HTML：`查报错`/`查改动`/`理明天` 各出现 1 次，`文案暂不可用` 出现 0 次（HTTP 200，110829 字节，411ms）。
  - 重试异步排队第一层（提交 `c3a2b8f56a`）：`apps/ai-service/app/api/v1/master_runs.py` 的 retry 路由向控制面传 `extra={"background": True}`；`ops.py` `_retry_run(background=True)` 给旧快照补 `retry_payload["async"]=True`；`deploy/win/lib/upstream-timeout.mjs` 把 `/api/master/runs/{id}/retry` 列入 180s 长超时；配套测试 `test_master_ops_retry_reassign.py`、`test_master_runs.py`、`upstream-timeout.test.mjs`。
  - 二次缺陷根因（提交 `768c21dc0c`）：`ops.py` 的 `_build_payload` 只放行公开工具 INPUT_SCHEMA 的 `_ALLOWED_ARGS`，内部 `background` 在进入 `_retry_run` 前被丢弃，生产重试仍同步跑完整个智能体循环（实测约 10.9–11.3 秒、返回 `status=completed`）；修复为只对 `action == "run_retry"` 放行内部布尔键 `background`（仍不进入模型可见 INPUT_SCHEMA，其他 action 一律拒收），新增 `test_http_background_flag_survives_payload_build`。本地 `pytest tests/test_master_ops_retry_reassign.py tests/test_master_runs.py` **16 passed**。
  - 生产实测：修复前两次 `POST /api/master/runs/63693f99-832d-4df7-a3ab-7c066e68a603/retry` 分别约 10.9s / 11.3s 且 `status=completed`（run `69bb60c6-72f5-4455-b827-8ffe02c304a3` / `7fac89f4-0658-48f6-ad9d-bd9bbb8a2d62`）；修复部署并 `Restart-Service IHUI-AI-SERVICE -Force` 后同接口 HTTP 200、**970ms**、`newRunId=62dae500-b866-4e4a-bec9-877446f1931c`、`status=queued`、`runStatus=queued`、`async=true`，证明请求立即返回排队态。远程复核：生产 HEAD 为 `5c957d33c4e1948374ff6459f252f95e16c4fa0d`（含 `768c21dc0c`），`ops.py` 磁盘 blob 哈希与 HEAD 树一致且含 `internal_retry_background`；`IHUI-AI-SERVICE` 健康 200，`8851`、`8852`、`8813`、`8802` 探活均 200。
  - 五语言与共享词条（提交 `97268e1c90`）：补齐重试换人表单、团队通讯等 5 语言词条（zh-CN / zh-TW / en / ja / ko 相对 zh-CN 缺 0 多 0）；RN/小程序共享组件复用同一词条源。相关 RN 11 个测试文件 53 passed、Web 6 个测试文件全过、API 3 个测试文件 21 passed、ai-service tool_pack/runs 35 passed（第四轮回归）。
  - 生产 API 冒烟（短期管理员令牌，不落盘）：`agent_teams.handoff` 真实写入 entry `f4e9da5b-45ac-4bb7-8000-43c11bae65da`（幂等键 `acceptance-handoff-20270102-1`）并生成产物 `C:\DevEnv\ihui-prod\apps\api\.ihui-agent\team-artifacts\acceptance\handoff-demo.txt`（152B，SHA-256 `036f364343983b2cfa22c227e47d7555d488af2f40293f695cffbbfd406218c5`）；`tool_pack` list / search / schema / call 冒烟通过；`/api/memory/layers` 200。
  - 截图说明（2027-01-02 第六轮重拍）：四边界真实页面截图保存于 `docs/audits/2027-01-02-four-boundaries-*.png`，均在生产构建 `https://fast.aizhs.top:8443/master` 内置浏览器 1280×960 实拍并已覆盖首轮旧图：`...-master-home.png`（首屏三条开口示例「查报错」「查改动」「理明天」正常，无「文案暂不可用」）；`...-memory-layers.png`（总管记忆：253 条总览 / 载入 100 条 / 语义、情景、程序、用户画像四层，统一 `/api/memory/layers` 单源）；`...-team-handoff.png`（协作团队「总管四边界验收组」产物转交表单与团队通讯「产物转交」回执，标注 `acceptance/handoff-demo.txt (152 B)`）；`...-tool-pack.png`（工具包搜索 `api_endpoints_search`、入参结构与调用表单）；`...-tool-pack-result.png`（二次确认后真实调用结果 `ok=true / count=3 / total=6434`）；`...-run-reassign.png`（我的任务失败卡「原样重试 / 换人重跑」与换人内联表单）。截图在边缘 `app-keys.json` 刷新后重拍，页面文案无占位，不改变以上接口与源码验收结论。

## 第七轮深度加固（2027-01-02，提交 `d691a7f94ee44739f831fc10cebccfcc1a72b60c`）

- 工具包（Web `MasterToolPackPanel` / RN `master-ops-tools-tab` + `use-master-tools`）：二次确认改为固化 `tool + args` 快照，确认/执行期间禁用工具、参数、搜索结果选择与结构工具选择；取消清空快照，执行开始清空旧结果；list / search / schema / call 四路请求增加请求序号守卫，旧响应晚到直接忽略，不覆盖新结果；新搜索或新结构请求先清旧结果。RN 失败时保留确认态与快照可原样重试。
- 团队产物转交（Web `master-team-handoff-card` / RN `use-agent-teams` + `AgentTeamsScreen`）：按 `teamId + 收件人 + 路径 + sha256(小写)` 签名复用同一幂等键，失败重试不换键，成功后清空，换路径/收件人换新键；请求期间禁用输入与选择；Web 用 `teamIdRef` 防切队后旧请求回写新表单，`refreshInbox` 单独异常捕获，刷新失败不把已成功转交改判失败；RN `onHandoff` 返回 `Promise<boolean>`，转交屏仅成功才清空路径与摘要，失败保留输入，新增 `agent-teams-handoff-screen.test.tsx` 钉住该行为。
- 失败任务恢复动作（Web `master-run-recovery-actions`）：`await onRetried?.()` 移入独立异常捕获，重试成功但宿主刷新失败仍显示成功回执、不误报「重试失败」；换人输入框请求期间禁用；新增 `master-run-recovery-actions.test.tsx`。
- 记忆面板：`MasterMemoryPanel` 顶部注释由「同时读两个源」改为只读写 `/api/memory/layers` 单一源，去掉旧 `/api/memory` 旧库分组描述。
- 测试与静态检查（最终代码复跑）：Web 定向 4 文件 **21 passed**（工具包 4、团队转交 4、恢复动作 1、会话任务 12）；RN 定向 3 文件 **11 passed**（工具包 Hook 3、团队 Hook 7、转交屏 1）；更广回归 Web 7 文件 68 passed、RN 6 文件 29 passed；14 个改动/测试文件 ESLint **exit 0**；Web `tsc --noEmit` 与 `packages/app` `tsc --noEmit` 触碰文件无新增报错（本地脏工作树存量 `padX/padY` 与历史错误不属本次）。
- 上线核验（2027-01-02 17:31）：生产自动部署循环从入库源干净导出构建合并提交 `248406d3532e6df6d759369b1294a12b8a22c5cd`（含 `d691a7f94e` 与 `3f6a0989ca`）并切换活跃 Web；部署日志 `PREBUILD OK target=blue:248406d353`、`EDGE-PROMOTE js/css OK build=blue:248406d353`、健康门禁 web/api/llm 全 pass。远程复核：生产 HEAD `93b720c43c` 已含 `d691a7f94e`、`3f6a0989ca` 为祖先；`8813/health`、`8802/health`、`8851`、`8852` 均 200；公网边缘 `https://fast.aizhs.top:8443/master` HTTP 200、110829 字节、0 个「文案暂不可用」、3 个 starter。注意：生产工作树保留的是部署前旧树且带 staged 差异（部署构建取 git 树干净导出，不取工作树），因此上线以部署决策与 promote 的 build id / 运行服务探活为准，不把工作树旧文件误判成未上线。
- 外部边界不混记：RN / 小程序真实运行时截图尚未采集，不冒充完成；`AT6-P3-03` 六万席位 24 小时压测为李总暂缓项；远程控制电源等计划明确待李总发话后开发，均不属四边界。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
