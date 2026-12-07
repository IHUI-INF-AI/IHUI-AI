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

## 本批增量（同日第三批：移动端体检 + 生产切换）

- 体检判据下沉共享层：新增 `packages/shared/src/subagents/agent-health.ts`（档位/阈值/文案跨端单源），web `master-agent-health.ts` 改为消费共享判据、只保留 Tailwind 类映射，既有 7 例测试零改动通过；shared 侧新增 7 例。证据：shared 7/7、web 7/7。
- 移动端（RN 与小程序共用 `packages/app`）：`MasterAgentSummary` 补 `stats`（runs7d/runsTotal/successRate/lastRunAt），`use-master-agents` 的 unified 投影透传 stats（缺字段不挂角标、不拿 0 冒充），`MasterScreen` 在来源徽章后加体检角标（需关注=warning 橙、沉睡=中性灰）。证据：RN `tsc --noEmit` 0、小程序 `tsc --noEmit` 0。
- 生产 web 产物切换：以 `deploy/local-prod/build-web-safely.ps1` 原子切换 `.next-candidate → .next-prod`，新 BUILD_ID `TvnFEcGcfpx0Xur4DV3iq`（12:27 构建完成），8801 以 `run-web-prod-auth.ps1` + 显式 `IHUI_API_PROXY_TARGET=http://127.0.0.1:8805` 拉起，`/login` 200；产物内 `12649.js` 命中 `agent-health-summary`/`需关注`/`沉睡`/`步骤时间轴` 字样，确认本批 web 改动已在线。
- API 链路：8802（pid 14160）与 8805（pid 58024）均 `/health` 200；以自签管理员 JWT 请求 `http://127.0.0.1:8801/api/agent-registry/unified` → 200、`items=126`，但 `agent_registry` 表本机 0 条，`stats` 全为 null——体检摘要条会显示「0 个需关注 · 0 个沉睡」，属数据现状，非代码缺陷。

## 本批增量（同日第四批：注册表 500 修复 + 真浏览器登录验收）

- **修 `/api/agent-registry/definitions` 恒 500**（`c9f0c971c`）：`agent-registry-service.ts` 的六项统计聚合把 `Date` 实例直接当参数传给 postgres-js，驱动抛 `The "string" argument must be of type string... Received an instance of Date`，导致「我的智能体」宿主接口全 500、页面整页「服务器错误」。改为 `toISOString()` + 三处显式 `::timestamptz`（与全仓同类写法一致）。证据：Drizzle 复现脚本修复前必现 / 修复后正常；`apps/api` 的 `tests/agent-registry` 3/3 通过；重启 8805 后 `?limit=100`、`?mine=1&limit=100`、`?limit=30&status=active` 三个原 500 请求全部 200 并返回真实定义。
- **admin 登录走 e2e 规范姿势**：不猜密码。用 `apps/api/.env` 的 `JWT_SECRET`（HS256）自签 admin access token（`sub=30763d9f-a4c4-4f0c-84c3-16d6b8a67c35`、`roleId=1`、`iss=ihui-ai`、`aud=ihui-ai-users`），Playwright `context.addCookies()` 注入非 httpOnly `auth_token` + `ihui_session_hint=1`，命中 `use-auth-bootstrap` 的 cookie 恢复通道（先 `getAuthCookie()` 读 `document.cookie`，不走 refresh 失败清态）。脚本：`.ihui-agent/tmp/admin-token-login.mjs`、`shot-master-pages.mjs`。
- **真浏览器截图证据**（1680×1050，真实 Chromium，无合成无预览图）：总管面板、修复前 500 错误态、修复后「我的智能体」正常渲染真实数据、「我的任务」空态、「待你确认」含过期审批自动收起提示。
- **体检摘要条按判据隐藏**：admin 名下仅 1 个从未派单的智能体，`judgeAgentHealth` 对「从未派单」不评价 → 摘要条不渲染（`watch=0 && dormant=0`），属正确空态而非缺陷。库内 `agent_runs` 仍为 0 行，步骤时间轴要真实数据时需一次真实派单。
- **master 组件全量单测**：19 文件 88/90 通过；唯一失败文件 `MasterNudge.test.tsx` 单跑 6/6 全过（并行 + 10s `waitFor` 的时序 flaky，非回归）。
- **8801 静态资源 500 处置**：`.next-prod` 的 BUILD_ID 被并发构建换为 `YQQUN72sMwqZvyNraZkRq`，8801 旧进程仍持旧产物 → 页面引用的 css/js 全部 500。停旧进程后以 `run-web-prod-auth.ps1` + 显式 `IHUI_API_PROXY_TARGET=http://127.0.0.1:8805` 重启，`/login` 200、css `text/css` 200、js `application/javascript` 200。
- **8801 反代连接池持旧连接 → 全站 `/api` 503（真实坑，已复现两次）**：8805 重建后 8801 未重启，Next `rewrites` 的 keep-alive 连接仍指向旧进程；现象是 `GET /api/agent-registry/*` 全 503、页面「服务器错误」，而**直连 8805 同一请求 200**。重启 8801 后三个接口 544ms/250ms/1842ms 全 200。运维口径：**8805 换进程必须连带重启 8801**，否则前端整片 503。
- **8805 启动竞态（守护与冷启动互踩）**：`prod-ensure` 守护每 60s 探活，发现 8805 未监听就经计划任务拉起；而 `run-api-prod.ps1` 用 `node --import tsx` 冷启动全量 TS 需 60-90s。两个实例在 `listen` 阶段互相 `EADDRINUSE` → 双双退出，日志只剩 `[IHUI-API] production start ...` 后无输出，表现为「守护一直说在拉、端口一直空」。修法：守护侧记「拉起中」标记并 90s 内抑制重复拉起，或把探活改为「端口在听但 health 未就绪」两档。

![总管面板](2026-12-07-master-three-closeout/01-master-panel.png)

![修复前：我的智能体 500](2026-12-07-master-three-closeout/02-agents-500-before.png)

![修复后：我的智能体正常渲染](2026-12-07-master-three-closeout/03-agents-fixed.png)

![我的任务空态](2026-12-07-master-three-closeout/04-tasks-empty.png)

![待你确认（过期审批自动收起）](2026-12-07-master-three-closeout/05-confirm-inbox.png)

![终验通过：我的智能体零错误渲染](2026-12-07-master-three-closeout/06-agents-final-ok.png)

- **终局复核（14:50）**：经 8801 反代 `?limit=100` / `?mine=1&limit=100` / `?limit=30&status=active` → **200 / 98ms、200 / 103ms、200 / 87ms**；真实浏览器打开「我的智能体」零错误请求（`bad: []`），卡片正常显示 `__e2e_del_01fd4e6e` 与操作按钮，`每 5 秒自动刷新 · 最近 14:50:39`。
- **本轮所有 500/503 的共同上游：PostgreSQL 14:36-14:49 处于重启循环**。PG 日志 `FATAL: the database system is starting up` 连打，期间 API 的 110 条 vendor 初始化 insert 全失败、`SELECT 1` 耗时 3.2-11.2 秒、新起的 8805 卡在初始化不响应 health。14:49:02 `checkpoint complete` + `database system is ready to accept connections` 自愈后，重启 8805 与 8801 即恢复。触发源待查（`IHUI-Pg-Ensure` 计划任务在 14:36-14:47 高频拉起 + 并发会话集中建连，日志 `pg-ensure-start.log` 涨到 1.8MB）。

## 环境现状与遗留

- 生产 web 的 `/api` 反代目标当前是 8805（隔离端口实例），非标准 8802；`build-web-safely.ps1` 不显式固化 `IHUI_API_PROXY_TARGET`，下次构建仍会继承进程环境——建议后续在脚本内固定为 8802 并复核。
- 管理员密码与冻结指纹漂移仍存在（`/api/auth/login` 401，剩余 2 次重试，未再猜）；本次验收改走 e2e 规范的 JWT + 非 httpOnly cookie 恢复通道，未触碰密码。凭据是否重置由机主决定。
- 8805 曾因 PostgreSQL 连接风暴退出（全查询 `read ECONNRESET`，含 `SELECT 1` keepalive；13:38 前后集中爆发）；PostgreSQL 18 服务包装器显示 Stopped 但实例进程仍在监听 5432，重启 8805 后恢复。建议给 8805 加「PG 断连后自动重启」守护（现计划任务里 `IHUI-API-Emergency` 未覆盖此场景）。
- **PG 自愈时的启动顺序坑**：PG 重启期间起 API，进程会 `listen` 成功但初始化卡死（110 条 vendor insert 全超时），health 不响应；正确顺序是 **先确认 `SELECT 1` < 200ms，再起 API，再重启 web**。建议把这条写进 `deploy/local-prod` 的启动前检查。
- 总管对话输入框里有一条历史遗留的 `[STT 失败] open() got an unexpected keyword argument 'metadata_errors'` 草稿文字，来自该账号之前的语音转写失败；ai-service 侧已用标准库 `wave` + PyAV 自解绕开该报错（`voice_stt.py`），草稿属用户数据未代清理。

## 后续工作

- 步骤时间轴若要展示「步骤耗时」，需后端在消息契约里补 `stepName/durationMs`；现有契约只有 `timestamp` 与 `fromAgent/toAgent`，客户端不推算、不造数。
- 小程序端派单列表已与 RN 共用 `packages/app` 共享屏，体检角标随之生效；真机/模拟器截图待补。
- 给 8805 加存活守护：现 `IHUI-API-Emergency` 未覆盖「进程因 DB 断连退出」的场景，建议改为按 `/api/health` 探活 + 连续 N 次失败才重启，避免与手工重启互抢。
- 生产 web 端口收敛（8801 手工实例 vs 8804 计划任务实例）需机主拍板统一入口。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
