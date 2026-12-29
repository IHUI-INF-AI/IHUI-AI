<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 总管主通用智能体 · 控制面交付说明（2026-11-28）

## 交付范围

本分支 `feat/ma-api` 已把「总管」落到可运行代码，而不是提示词方案：

- 总管人格：`apps/ai-service/app/agents/master.md`，服务端固定注入；`POST /api/v1/ai/master/chat` 不接受客户端改人格或工具面。
- 固定四工具：`agent_registry`（注册表治理）、`agent_ops`（派发/运行控制）、`master_memory`（user/team 长期记忆）、`create_artifact`（把已确认内容落成当前对话产物）。
- 运行控制面：`run_pause` / `run_resume` / `run_talk` 对 master 自己派发的 `single` run 真实可用；`run_stop` / `run_cancel` 保留终态停止语义。
- 三层治理：注册表定义（system/personal/team scope + 版本 + 内置保护）、运行账本（`agent_runs` / `agent_run_events`）、审批（删除/回滚/清理必须人工 typedName 确认）。

## 2026-11-29 两级编排：对话任务 → 每任务再拆 subagent

`agent_ops.dispatch` 新增 `hierarchical`，补上「总管先拆多个对话任务，每个对话任务自己再拆多个 subagent」的两层结构：

- 第一层用 `TaskDecomposer` 只拆 1–6 个「对话任务」，每个任务是一个可独立推进的目标；
- 第二层每个对话任务调用一次 `run_decomposed`，独立拆最多 10 个 subagent（默认 5），并带独立 namespace `conv-N`，把 `st-1` 改写成 `conv-1-st-1`，依赖、执行序、并行批次和全局黑板 key 同步隔离，避免并发撞 key；
- 每个对话任务落一条独立子 run：`parentRunId` 指向父 run，`mode=decomposed`，`metadata.conversationTaskIndex` / `conversationTaskId` / `leadAgent` 标出层级；「我的任务」里会多出这些子 run，界面用「对话任务」徽标区分；
- 父 run 在账本里仍落 `decomposed`（DB mode 是封闭枚举，不为一个编排变体改表），真实请求模式记在 `metadata.requestedMode=hierarchical`；
- 父 run 的顶层 `steps` 每个对话任务一项，带 `runId`（对应子 run）和 `children`（该任务拆出的 subagent 明细）；顶层只做按任务汇总，给总管留二次汇总空间；
- 对话任务之间最多 3 路并发，避免每个任务内部再 fan-out 子 agent 时把模型配额和工具体打满；
- 总管人格增加任务难度路由：单点小改用 single；需要多角色、长链路、可并行的交付默认 hierarchical；用户明确说「只用一个 agent / 不要拆」才不拆。

## 2026-11-28 架构更正:总管是 AI 面板,不是独立页面

用户明确否决了"单独做一个 `/master` 页面"的形态。当前定稿:

- 左侧菜单栏在「新建任务」上方新增「AI总管」按钮(`SidebarQuickActions`)。
- 点击后打开**现有** AI 面板,把面板主体切到 `MasterAssistantPanel`,并落到 `/master` 当前对话产物。
  顶栏、左栏、右侧 AI 面板三层都保留,不新开独立总管页。
- 右侧工作展示区按面板分: `/master` = **当前对话产物**(本次总管对话真正落盘的交付物),
  `/master/agents` = **我的智能体**(当前账号创建的全部可复用定义),
  `/master/tasks` = **我的任务**(当前账号发起过的全部运行),
  `/master/approvals` = 待你确认。
- 2026-11-29 三次定档:原「今日 / 八卡」默认工作台不再作为 `/master` 落地页。
  用户点 AI总管后要看到的是**当前对话产物**,不是通用工作台;八卡能力入口保留在
  `apps/web/src/config/start-services.ts`;`MasterWorkbenchPanel` 源文件已于 2026-12-16
  按零引用死代码清理删除,不再占据总管默认面。
- `/master` 的产物归属链:总管 `masterSessionId` → 父 run → `parentRunId` 子 run → 各 run 的
  `sessionId` → `artifact.json.session_id`。只过滤当前 owner 的产物;没有会话、没有产物都走空态,
  绝不回落到全局产物列表。
- 总管 AI 面板有四枚入口:当前对话产物 / 我的智能体 / 我的任务 / 待你确认。
- `/master/agents` 不是项目原有的「智能体」/AI 应用商店,也不是 `agent-registry` 模板卡片墙。
  只放 `GET /api/agent-registry/definitions?mine=1` 按创建者归属列出的自建定义,
  可停用/启用,删除走预检 → 审批 → typedName 确认;内置定义保护,不提供删除。
- `/master/tasks` 只放 `GET /api/agent-registry/runs?limit=100` 的当前账号全部运行,
  不再传 `sessionId`,所以不按哪一次总管对话裁剪。
  进行中(`queued/running/paused/blocked`)带圆形旋转动画;`succeeded/failed/canceled/timeout`
  统一归入「已完成」。
  旧的「任务运行」独立页并进本页:卡住的任务在「按编号精确控制」里暂停/继续/补话。
- `/master`、`/master/agents`、`/master/tasks` 都不注册为侧栏一级导航项;顶栏标签分别为
  「AI总管」/「我的智能体」/「我的任务」,`/master/approvals` 为「待你确认」。
- 旧的 `MasterRegistryConsole` 保留 `embedded` 模式:只画工作区面板,不画顶部菜单栏和左栏导航;
  embedded 的 artifacts / registry / tasks / approvals 四个视图分别渲染当前对话产物、智能体定义、任务列表和审批。
- 视觉半径统一按 `packages/design-tokens/src/radius.js` 的角色档取用，不再写任意值：
  控件/页签/按钮/标签/徽标 6px（md），卡片/下拉 8px（lg），面板/弹窗/身份卡 12px（xl），
  聊天气泡 16px（2xl）；只有 ≤8px 的状态点和装饰线保留纯圆，容器不再使用 `rounded-full`。


## 本轮提交

| 提交 | 内容 |
| --- | --- |
| `6f738f8f` | pause/resume/talk 控制面与真库 checkpoint 续跑 |
| `7578e954` | 续跑重建控制面登记 + 账本 seq 分页 |
| `eedb4238` | `ihui/` 前缀路由到 `ihui_relay` + 解析测试 |
| `4e238484` | 早停无 eager checkpoint 时继续等 paused 收口 |
| `e72d825c` | Windows Proactor 下回执/归位/删除/清理全部走同步 PG |
| `8e7a4d52` | 跨实例 `run_talk` Redis steer 队列 |
| `6f1dc7d6` | multi 模式 pause/resume 边界文档 |
| `3ea5d78e` | 总管默认对话模型走统一解析入口 |
| `8da8b516` | 跨实例 steer/早停/默认模型/多模式边界记录 |
| `84e58981` | PG async 分支用例固定 event loop 形态 |
| `bcdf906c` | 显式 run pause/resume/talk/stop HTTP 控制面 + Next 同源 rewrite |
| `05fa4f1a` | Web 总管控制台接入 run 暂停/续跑/停止/注入提示 |

## 真实运行证据

### 同进程 pause / talk / resume

run `663bdfc9-a037-4f77-867f-29d51312e792`：

- `run_talk` → `steered / delivery=next_iteration`，LLM 第 3 轮看到提示；
- `run_pause` → `paused / checkpointId=1073495699c44a7195cabaa3c8382d62 / runStatus=paused`；
- dispatch → `status=paused / iterations=4 / output=已完成的步骤 4`；
- `run_resume` → `resumed / completed / iterations=5 / output=pause-resume-e2e-finished`；
- 真库终态 `succeeded`；事件 `running → step ×4 → paused → running → step → succeeded`。

### 跨进程续跑

run `985b4abc-8103-4232-814f-5c9fb848be8a`：

- phase A 暂停后进程退出，phase B 只凭真库 paused checkpoint 调 `run_resume`；
- 无进程内控制记录仍成功恢复，最终 `succeeded`，事件 seq 1–9 无重号。

### 续跑后二次暂停

run `7f6b1b67-1910-41de-bfde-2c6de871593a`：

- 第一次暂停 iteration 1/2，续跑中再次暂停 iteration 3/4，再续跑完成；
- 真库 11 条事件 `running → step×2 → paused → running → step×2 → paused → running → step → succeeded`；
- 4 份 checkpoint 的 eager/boundary、owner 全部正确。

### 早停边界

run `fd0534b0-37b4-46c8-8b92-847db0b4b021`：

- `run_pause` 在早轮触发，返回 `paused`；dispatch 返回 `status=paused / iterations=1`；
- `run_resume` 最终 `succeeded`；事件 `running → step → paused → running → step×3 → succeeded`。

### 跨实例 steer

run `bdcb3255-6d65-497e-8ea0-77d9a8c2b717`：

- 控制进程 B 调 `run_talk`，本进程没有该 run 控制句柄；
- B 返回 `outcome=queued / delivery=next_iteration / remote=true`；
- 执行进程 A 的 watcher 消费 Redis 队列，A 第 3 轮 LLM 输入出现“请补充风险点”；
- 最终 `succeeded`。

### Windows checkpoint 真库分支

probe `e41afe2b8e734080957dcb3ae041fc44`：

- `record_tool_receipt` 真库落盘，fresh manager 读回 `resume_receipts.rev=1`；
- `reconcile_for_resume` 把 running 归位 paused，`applied=true`；
- `delete_checkpoint` 真删；同一 manager 写、另一个 fresh manager 读，证明不是内存假象。

### 真实 HTTP 总管对话

`POST /api/v1/ai/master/chat`，不传 `model`：

- 返回 `persona=master`、`tools=["agent_registry","agent_ops","master_memory"]`；
- `model=agnes-2.5-flash`，`final_response` 为真实文本；
- 不再落到 `@cf/zai-org/glm-4.7-flash` 的 429 免费链。

真实工具调用也跑通：同一端点发“列出当前所有可派发的智能体”，intent 判为 `tool_use`，
第 1 轮调用 `agent_registry.list`（`isDispatchable=true`，耗时 235ms），第 2 轮返回
10 个可派发智能体的名字与 ID；`iterations=2 / model=agnes-2.5-flash`，不是桩。

真实派发也跑通：同一端点发“用 agent_ops 派发 coder 执行最小任务，只输出 READY”，
第 1 轮调用 `agent_ops.dispatch`（耗时 2547ms），真实建 run
`96988744-aa8b-49b8-83ab-8b8ebb39b016`，coder 返回 `succeeded / output=READY / 1 轮`；
master 第 2 轮把 runId 带回。真库 `agent_runs` 终态 `succeeded`，事件 seq 1–2。

### 显式运行控制 HTTP 面

`bcdf906c` 把确定性控制动作从“只有 LLM 会调工具”提升为显式同源 API：

- `POST /api/v1/ai/master/runs/{runId}/pause`
- `POST /api/v1/ai/master/runs/{runId}/resume`
- `POST /api/v1/ai/master/runs/{runId}/talk`，body `{"message":"..."}`
- `POST /api/v1/ai/master/runs/{runId}/stop`

四个端点都复用全局 `agent_ops_tool`，不新增第二套执行语义；身份只从请求 JWT/cookie
取，body 不能自报 `user_id`。Next 侧加 `/api/master/runs/:path*` rewrite，浏览器同源
带 `auth_token` cookie 直达 AI 服务。

真实 HTTP 链路（不是 TestClient mock）：

- master chat 发“用 agent_ops 派发 coder 执行短任务，只输出 READY”，使用
  `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` 避开 agnes 免费额度 429；
- 建 run `85ccf6f4-06f0-4c0c-863b-8cf8e35056ee`，`POST /pause` 返回
  `outcome=paused / checkpointId=ddcb6f63e04c40f38f4b16eed86bccb2 / runStatus=paused`；
- 真库状态 `paused` 后 `POST /resume` 返回 `outcome=resumed / result.status=completed /
  runStatus=succeeded / output=READY / iterations=2 / durationMs=1266`；
- 真库终态 `succeeded`，事件 seq 1–4；同一 master 请求最后带回 runId 与 final_response。

同一端点的错误映射也实测：对已完成 run 调 `/pause` 返回 `409 /
AGENT_RUN_ALREADY_TERMINAL`；对已 canceled run 调 `/stop` 返回
`outcome=already_terminal / runStatus=canceled`。长任务在轮次边界前暂停会返回
`outcome=pause_requested / runStatus=running`，调用方必须继续轮询账本；客户端提前断开
HTTP 连接会让服务端取消正在执行的派发 run，这是长请求的既有语义，不是控制面伪造。

### UI

`/master` 页面用真实 Edge + 测试库 admin 登录态验收：11 个注册表定义、`coder` 运行统计可见；
本轮用 fresh token 重跑，`/api/agent-registry/definitions` 与 `/approvals` 均返回 200，
截图 `ma-api-e2e/master-authenticated.png` 已刷新。页面仍带 Next dev 模式的 `16 Issues` 浮层，
属于开发模式提示，不影响注册表数据加载。

`05fa4f1a` 在同一页面加入 `MasterRunControlPanel`：粘贴 runId 后可暂停、续跑、停止，
并可给运行中的 run 注入一条中途提示；结果区只显示后端返回的 `outcome / runStatus /
checkpointId / detail`，不在前端伪造状态。

真实 Edge 验收 `ma-api-e2e/w2-run-control-playwright.py`：

- `/master` 200，面板可见；
- 输入已完成 run `85ccf6f4-06f0-4c0c-863b-8cf8e35056ee` 点“停止”，
  `POST /api/master/runs/{runId}/stop` 经 Next rewrite 返回
  `200 / outcome=already_terminal / status=succeeded`，页面显示同一结果；
- 同 run 点“暂停”，`POST /pause` 返回 `409 / AGENT_RUN_ALREADY_TERMINAL`，
  页面显示错误码而不是成功；
- 截图 `ma-api-e2e/master-run-control.png`。

页面仍有既有的 `missing ) after argument list` console error 与 `16 Issues` dev 浮层，
本轮没有把它归因于运行控制面板；面板的输入、按钮、请求与错误展示已实际跑通。

## 2026-11-28 产品化：总管身份头与用户自定义名字

产品名固定为「总管」，但每个用户可以给自己的总智能体改名：

- `GET/PUT/DELETE /api/master/profile`：登录用户读取、设置、恢复默认名。
  存储复用 `user_preferences(group='master_profile', key='display_name')`，零新表。
- 名字限制 24 字符，只收中英文、数字、空格、下划线、中间点；换行/引号等会被 400 拒绝，
  避免名字拼进 system prompt 时形成指令分隔符。
- `POST /api/v1/ai/master/chat` 新增可选 `master_name`；服务端只把它追加为“显示名”，
  明确声明“不改变人格、工具边界或审批纪律”。四工具、`master.md` 人格仍由服务端固定。
- Web 新组件 `MasterIdentityHeader`：深色渐变身份头、头像首字、在线状态、注册表/待审批统计、
  内联重命名与恢复默认；名字写入后下一轮对话即用新名字自称。
- `/master` 页按控制台语义重排：身份头 → 对话 → 运行控制 → 注册表；聊天增加空态建议词与
  彩色状态；运行控制按暂停/续跑/停止分色。
- 2026-11-29 收口：总管对话的输入框与消息流直接复用 `MessageInput` / `MessageList`
  （与 AI 面板、新建任务面板同一套共用件），总管只通过空态附加槽多几句开屏提示语；
  不再维护独立的气泡渲染和 composer。附件入口保留共用件的按钮，但总管接口暂不消费附件，
  UI 会明确提示改用文字描述。
- 2026-11-29 二次收口：新增 `ChatStreamPanel` 作为「流式消息区 + AI 输入框」的唯一共享壳，
  主聊天 `ChatPaneBody`、AI 侧栏主体、工作台新建任务、总管对话四处统一走这一件；
  宿主只传数据、会话回调与少量插槽（工具面板/状态栏/弹窗），不再各自拼
  `<MessageList>` + `<MessageInput>` 布局。`AiSidePanel` 浮窗折叠态因为只有输入条、
  没有消息流，仍直接用共用 `MessageInput`，不算第二套聊天面。
- 浏览器不发送 `X-Tenant-Id`，`/api/master/profile` 与 `/api/agent-registry` 加入租户豁免；
  两者都不在免登录清单，鉴权仍由路由自身强制。

真实 Edge 验收 `ma-api-e2e/w3-master-redesign.py`：

- 页面加载出身份头（默认「总管」）、对话、运行控制、注册表，注册表 15 条、待审批 1 条；
- 点“重命名”输入「智汇总管」保存，页面立即换名；刷新后仍显示「智汇总管」，
  证明名字来自 `/api/master/profile` 的持久化而不是前端内存；
- 点“恢复默认「总管」”回到默认名；测试后数据库已复原为 `display_name=总管`；
- 截图 `ma-api-e2e/master-redesign-hero-custom.png` / `master-redesign-full.png`。

## 2026-11-29 当前对话产物验收

- 新增 `GET /api/master/artifacts?sessionId=<masterSessionId>`：父 run 按 `metadata.masterSessionId`，
  子 run 按 `parentRunId` 补齐，再用 run 的 `sessionId` 白名单过滤 `tmp/artifacts`。
  `artifact.json.session_id` 不在白名单、owner 不是当前账号的产物一律不返回。
- 修复 `artifactsRootDir()` 的路径段数错误：旧实现从 `src/routes/artifacts.ts` 只上跳 4 级，
  实际落到 `apps/tmp/artifacts`，与 ai-service 写的仓库根 `tmp/artifacts` 不是同一目录；
  现按文件路径上跳 5 级，并保留 `ARTIFACTS_DIR` 覆盖。
- Web 右侧默认面改为 `MasterConversationArtifactsPanel`：显示产物名、类型、版本、产出智能体、
  时间、下载入口；`masterSessionId` 为空显示“还没有开始本次对话”，有会话无产物显示“这次对话还没有产物”，
  每 5 秒自动刷新；不再回落到全局产物列表。
- 浏览器实测：点击 `quick-master` → `/master` 右侧出现“当前对话产物”面；发送一条消息后
  真实接口返回 1 件产物并渲染；截图 `ma-api-e2e/master-artifact-after-click.png`。
- 2026-11-29 15:15 真实产物收口：总管工具面加入 `create_artifact`，总管可直接把已确认内容
  落成当前会话产物；子智能体运行时也补上了 `call_tool(user_id, session_id)` 注入，避免
  `create_artifact` 因缺少会话/归属而无法落盘。内置 worker 种子增加只读工具与
  `create_artifact`（不放 admin-only 的 write_file/run_command，避免派发时权限错）。
- 真实验收会话 `conv-1795907713`：`POST /api/v1/ai/master/chat`（模型 `agnes/agnes-3.0-flash`）
  纯文本请求生成 1 件 doc；`GET /api/master/artifacts?sessionId=conv-1795907713` 返回
  `total: 1`、`name: 总管真实产物截图`、`agent_name: 总管`、`run_count: 0`。
- Playwright 从首页真实点击 `quick-master`，真实登录、真实 `/api/master/chat`，只把请求模型
  注入当前可用的 `agnes`（默认 Cloudflare 免费额度已耗尽），产物卡片由真实接口轮询长出；
  截图 `ma-api-e2e/master-real-artifact-after-click.png`，右侧裁剪
  `ma-api-e2e/master-real-artifact-right.png`，`page errors: []`。
- 测试：Web master 9 文件 `22 passed`；API artifact 套件 `28 passed`；Python
  `test_master_ops_tool.py` `27 passed`；Web/API typecheck 均通过。

## 测试门禁

- 聚焦 Python 回归：`185 passed`（master 全套 + orchestrator + checkpoint + cancel bus，含 `test_master_runs.py` 3 项与自定义名 2 项）。
- 既有 pause/runtime 回归：`147 passed`（`test_pause_resume_65` + `test_durable_resume_84` + runtime + runtime_router）。
- 跨进程崩溃/回执恢复：`test_agent_crossprocess_resume.py` `10 passed`（子进程 stdin 置 DEVNULL，修掉 Windows 下 pytest 采集句柄失效）。
- `test_llm_gateway.py`：`122 passed`。
- ruff：本轮改动 Python 文件全过。
- API `pnpm --filter @ihui/api typecheck`：通过。
- API 总管名字路由测试：`master-profile.test.ts` `4 passed`（默认名 / PUT 持久化 / 注入形状拒绝 / DELETE 复位）。
- Web 组件测试：master 9 个文件 `22 passed`（含当前对话产物 2 + 我的任务 2）。
- 对话面统一回归：`ChatStreamPanel` 契约 3 项、master 8 文件 20 项、ChatPaneBody 6 文件 25 项、
  AiSidePanel 挂载/分屏/工具域 5 文件 59 项、工作台壳接线 10 项，共 `117 passed`。
- 统一对话面 E2E：`chat-surfaces-shared-check.js` 实测 `/chat` 的 AI 面板只有 1 个 textarea、
  1 个共用发送钮，`/chat/workbench` 只有 1 个新建任务壳、1 个欢迎面、1 个 textarea、
  1 个发送钮，`page errors: []`；截图 `chat-panel-shared.png`、`workbench-newtask-shared.png`。
- 工作台整合 E2E：`master-workbench-integration.js` 实测 `/workspace` 点击 AI总管落到 `/master`、
  八卡与今日队列可见、`/master/agents` 与 `/master/tasks` 往返、`/start 200 → /master` 重定向；截图
  `ma-api-e2e/master-workbench-integrated.png`、`master-my-tasks.png`、`master-my-agents.png`。
- Web `pnpm --filter @ihui/web typecheck`：通过；新增组件 eslint 通过。
- 真库注册表集成：`AGENT_REGISTRY_REAL_DB=1` 下 `7 passed`。
- 真库 PostgreSQL 18：`ihui_agent_test_fresh`。

## 边界与未落点

- `run_pause` / `run_resume` 只支持 `mode=single`；multi 显式 `AGENT_RUN_PAUSE_UNSUPPORTED`，原因与后续门槛见 `docs/MASTER-MULTI-BOUNDARY.md`。
- `run_stop` 到轮次边界，工具批中途不硬砍。
- 跨实例 steer 依赖执行进程 watcher 在跑；执行进程已退出时仍回退 `wake_session`。
- `master_memory` 的 agent 作用域仍未开放；agent 记忆不是长期 DB 权威。
- `ihui/glm-5.3` 路由已通，但上游返回 “No active subscription found for this group”；默认可用档为 `agnes/agnes-2.5-flash`。

## 复跑入口

```powershell
$env:PYTHONPATH="D:\IHUI-Work\ma-api\apps\ai-service"
$env:CORS_ORIGIN="http://localhost:8801"
C:\IHUI-AI\apps\ai-service\.venv\Scripts\python.exe -m pytest `
  D:\IHUI-Work\ma-api\apps\ai-service\tests\test_master_*.py `
  D:\IHUI-Work\ma-api\apps\ai-service\tests\test_agent_orchestrator.py `
  D:\IHUI-Work\ma-api\apps\ai-service\tests\test_agent_checkpoint*.py `
  D:\IHUI-Work\ma-api\apps\ai-service\tests\test_agent_run_cancel_bus.py -q -n 0
```

真库 E2E 脚本位于 `C:\Users\Administrator\IHUI-pnpm\ma-api-e2e\`：
`pause_resume_e2e.py`、`cross_process_resume.py`、`pause_resume_double_e2e.py`、`early_pause_e2e.py`、`cross_steer_executor.py` + `cross_steer_controller.py`、`checkpoint_ops_probe.py`。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
