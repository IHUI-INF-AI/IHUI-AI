# AT6-P2-04 观测看板（在线 / 吞吐 / p99 / 积压 / 死信）· 实现与验证记录

日期：2026-12-31　范围：Agent Team 运行观测的共享类型、数据库窗口查询与索引、聚合服务、公开/内部接口、Web 与 RN/小程序看板展示。
原始验证数据：`docs/audits/agent-team-p2-04-verify-2026-12-31.json`；真实页面截图：`docs/audits/agent-team-p2-04-observability-2026-12-31.png`。

## 1. 实现内容

| 层 | 文件 | 改动 |
|---|---|---|
| 共享契约 | `packages/shared/src/agent-teams/observability.ts`（新增） | 定义 `AgentTeamObservabilitySnapshot`（`generatedAt/windowSec/seats/throughput/latency/backlog/dead/streams/messages`）与展示格式化函数 `formatObservabilityRate`、`formatObservabilityLatency`、`formatObservabilityCount`；`packages/shared/src/agent-teams/index.ts` 导出 `./observability` |
| 数据库迁移 | `packages/database/drizzle/20261231190000_agent_messages_observability_index.sql`（新增）、`packages/database/drizzle/meta/_journal.json`、`packages/database/src/schema/agent-messages.ts` | 在按天分区的 `agent_messages` 上新建 `agent_messages_created_at_idx (created_at)` 分区索引；`_journal.json` 登记 idx 595；Drizzle schema 增加 `createdAtIdx`。已在开发库执行并确认索引传播到 `agent_messages_20261229/30/31`、`20270101/02`、`default` 全部分区 |
| 窗口统计查询 | `apps/api/src/db/agent-message-queries.ts` | 新增 `AgentMessageWindowStats` 与 `AgentMessageRepository.recentWindowStats(since)`：按 `created_at >= ISO 时间` 过滤，返回 `published/delivered/latencySamples/p50/p95/p99`（`percentile_cont` 计算 `delivered_at - created_at` 毫秒）；`agent-message-fabric.test.ts` 的 fake repo 补齐该方法 |
| 聚合服务 | `apps/api/src/services/agent-team-observability-service.ts`（新增） | `AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT=60`、`MAX=3600`；`normalizeObservabilityWindowSec` 非法/NaN 回落 60 并夹到 1..3600；`createAgentTeamObservabilityService` 提供 `snapshot({windowSec?, streamStats?})`；默认实例 `agentTeamObservabilityService`。在线席位 = `countInstances({})` 与 90 秒窗口 `onlineSince = now - 90s` 的 `countInstances`；吞吐 = 窗口内创建消息数与每秒速率；延迟 = 窗口内已投递消息端到端 P50/P95/P99；积压 = pending + failed；另给 `streamPending` 与 `streamLag`（lag 为空时以流 length 兜底）；死信区分 PG `messages.dead` 与死信流 `deadLength`；流统计给 `shards/activeShards/consumers/length/group`；消息给四状态计数 |
| 公共接口 | `apps/api/src/routes/agent-team.ts` | 新增 `GET /agent-teams/observability`（登录走现有 `requireRouteAuth`，`windowSec` zod coerce 1..3600 可选默认 60）；读取 `getAgentMessageProducerRuntime(server).stream.stats()` 后调用聚合服务返回 `success(snapshot)`；静态路径放在 `POST /agent-teams` 之前避免被 `/:id` 吞掉 |
| 内部运维接口 | `apps/api/src/routes/agent-teams-internal.ts` | 内部 ops 新增 `observability` 动作与 `windowSec` 字段，返回 `{ action: 'observability', result: snapshot }` |
| Web 端 | `apps/web/src/lib/agent-team.ts`、`apps/web/src/components/master/use-master-teams.ts`、`apps/web/src/components/master/master-teams-list.tsx` | 新增 `getAgentTeamObservability(windowSec?)`；hook 增加 observability 状态、`loadObservability`（busy 锁防重、失败写 `observabilityError`）、挂载加载、每 10 秒轮询（`document.hidden` 时跳过）、刷新按钮合并刷新；团队列表新增紧凑「运行观测」卡（在线席位 / 投递吞吐 / P99 延迟 / 消息积压 / 死信 + 流分片/活跃/消费者/滞后/待确认脚注，`data-testid="teams-observability"`，p99 > 1000ms 或 dead > 0 标红，无快照时显示加载/不可用文案） |
| RN / 小程序共享屏 | `packages/app/src/features/agent-teams/use-agent-teams.ts`、`packages/app/src/features/agent-teams/AgentTeamsScreen.tsx`、`apps/mobile-rn/src/screens/MasterTeamsScreen.tsx` | API 接口增加可选 `getObservability?()`；hook 增加 observability 状态、失败标记、10 秒轮询与刷新合并；新增 `ObservabilityCard`（5 指标弹性网格、流统计脚注、`testID="agent-teams-observability"`、加载/不可用兜底）；RN 的 `rnAgentTeamsApi.getObservability` 调 `/api/agent-teams/observability`；小程序 `apps/miniapp-taro/src/pkg-user/agent-teams/index.tsx` 复用该壳自动生效 |
| 文案 | `packages/i18n/messages/shared/{zh-CN,zh-TW,en,ja,ko}.json`、`packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json` | 共享 `agentTeamBoard.observability*` 与 Web `masterCockpit.teamsObservability*` 键补齐 5 种语言，JSON 校验通过；新增/改动文件已 Prettier 格式化 |

## 2. 语义口径

- **窗口**：默认近 60 秒，`windowSec` 允许 1..3600；非法值统一回落 60，不向调用方报参数错误。
- **在线席位**：`online` 只统计 `last_heartbeat_at >= now - 90s` 的实例；`total` 为全部登记实例，用于同时识别「登记了但失联」的席位。
- **吞吐**：`published` 是窗口内创建的 `agent_messages` 行数，`delivered` 是窗口内创建且至少一次投递的条数，两者都换算为每秒速率。
- **延迟**：统计窗口内创建且 `delivered_at` 非空的消息，计算 `delivered_at - created_at` 的毫秒分位数（P50/P95/P99）；样本为 0 时三值返回 `null`，界面显示「—」。
- **积压与流**：`backlog.pending` / `failed` 来自 PG；`streamPending` 来自 Redis 消费组 PEL 待确认数；`streamLag` 来自流长度与消费组已读位置差值，读不到滞后时以流长度兜底，避免丢信号。
- **死信**：`dead.messages` 是 PG 状态为 dead 的条数，`dead.streamEntries` 是 Redis 死信流长度，两套口径分开展示，不混加。
- **读权限**：公开观测接口需登录（沿用现有路由守卫），返回平台级聚合，不暴露单条消息正文；尚未按管理员角色进一步收紧，后续可按部署需要增加角色门。

## 3. 自动化回归

- 共享层：`packages/shared/src/__tests__/agent-teams-observability.test.ts` 3 条通过（快照格式化与边界值）。
- API：相关 6 个测试文件 **89 条全绿**：新增 `tests/agent-team-observability.test.ts` 3 条；`tests/agent-teams-internal.test.ts` 19 条（含 observability ops 用例）；`tests/agent-message-fabric.test.ts` 9 条；`tests/agent-team-service.test.ts` 41 条；`tests/agent-message-worker-pool.test.ts` 3 条；`tests/agent-team-inbox-batch.test.ts` 14 条。
- 类型检查：`apps/api` 全量 `tsc --noEmit` 仍为 7 条既有无关报错（`chat.ts`、`store-session-vault` 3 条+未用变量、`capability-app-actions`、`static-html-controls`），本次新增文件 0 报错；`packages/shared` tsc 仅既有 master 测试报错，本轮文件 0 报错。
- RN / 小程序共享屏：`use-agent-teams.test.tsx` 7 条全绿（含观测成功与失败降级 2 条）、`agent-teams-discuss.test.tsx` 4 条全绿（含观测卡 1 条），合计 11 条。
- Web：`MasterTeamsPanel.test.tsx` 新增「展示运行观测」用例通过；整文件 18/19 通过，唯一失败为既有无关用例「默认让收件智能体立刻执行」（`toggle.checked` 为 undefined，疑 Checkbox 组件改动，非本轮观测改动引起），记录在案由对应负责人处理。

## 4. 真库真 Redis 端到端验证（开发库 `ihui` + 真 Redis + 临时纯 API 8899 + 独立 worker）

脚本 `verify_p2_04.py`：临时 API `PORT=8899 ENABLE_WORKER=false IHUI_HTTP_CONN_PER_IP=200 AGENT_MESSAGE_STREAM_PREFIX=ihui:p2-04-verify AGENT_MESSAGE_STREAM_SHARDS=4`；独立 worker 复用 `run_p2_03_worker.ts`（`POOL_SIZE=1 / INDEX=0`）。**8 项检查全过，`ok=true`**：

| # | 检查 | 结果 |
|---|---|---|
| 1 | 未带令牌访问公开观测接口 | 401，未泄漏运行数据 |
| 2 | 在线席位与 90 秒窗口 | 播种 3 个在线 + 1 个过期心跳（5 分钟前）；快照 `online=3, total=4` 与 DB 对账一致 |
| 3 | 未启动 worker 时积压与流长度可见 | 发送 5 条异步消息：`pending=5`、`backlog.total=5`、流 `length=5`、`consumers=0`、`streamLag=5` |
| 4 | 启动 worker 后吞吐与延迟分位可见 | 投递 5 条后 `delivered=5`、`latencySamples=5`、P50/P95/P99 均非空；`consumers=4`、`activeShards=4`、`streamPending=0`、`streamLag=0`（worker tsx 冷启动约 14.5 秒，本轮样本延迟即此冷启动时长） |
| 5 | 死信可见 | 向消费流注入无效条目后死信流 `xlen=1`，快照 `dead.streamEntries=1`、`dead.messages=0` |
| 6 | 窗口参数与内部 ops | 公开接口 `windowSec=120` 与内部 ops `observability` 均正常返回 `online=3,total=4` |
| 7 | 停 worker 再发 2 条 | `pending=2`、`backlog.total=2`、`streamLag=2`，流长度 8（首批 5 + 新增 2 + 注入死信 1） |
| 8 | `created_at` 分区索引 | `agent_messages_20261229/30/31`、`20270101/02`、`default` 六个分区均存在 `created_at_idx` |

补充读数（`finalSnapshot`）：`published=7, delivered=5, publishedPerSec=0.12, deliveredPerSec=0.08, p50/p95/p99=14522ms, backlog.pending=2, dead.messages=0, dead.streamEntries=1`（验证用注入死信），随后全部验证数据与隔离 Redis 键已清理。

## 5. 真实界面截图验收

- 截图文件：`docs/audits/agent-team-p2-04-observability-2026-12-31.png`（内置浏览器真实页面 1280×961，非示意图）。
- 截图场景：临时 API 8899（同代码同库）+ 本机只读转发端口 8903，向开发库播种 1 个团队「内容生产线-观测演示」、4 个席位（3 个在线 + 1 个过期）、5 条消息经独立 worker 真实投递后再发 2 条留队；页面读数：**在线席位 3（共 4 席位 · 90 秒内活跃）、投递吞吐 0.1 条/秒（发布 0.1 条/秒）、P99 延迟 11.12 s（样本 5 条）、消息积压 2（待处理 2 · 失败 0）、死信 0（死信流 0 条）、分片 4 · 活跃 4 · 消费者 4 · 流滞后 2 · 待确认 0**，与接口快照一致。
- 说明：现有共享开发服务器 8802 是较早启动的进程，未加载本轮新增观测路由；本轮未重启/未改动 8801/8802，截图改用临时 API 8899 与本机转发端口 8903 完成，截图后已关闭这两个临时进程并清理演示数据（团队 1、成员 2、收件箱 5、消息 7、席位 4、Redis 键 4 个 `ihui:p2-04-shot*`）。

## 6. 已知限制与后续

- Web 端挂载即拉取并每 10 秒轮询，多管理员同时打开时会对 `recentWindowStats` 形成约 6 次/分钟/人的查询压力；本轮只加 `created_at` 索引，未做缓存或预聚合，进入万级压测（P2 验收）前应补 TTL 缓存或定时汇总。
- 公开观测接口是登录可读的平台级聚合，尚未限制为管理员角色；如需对普通用户隐藏运行数据，可增加角色门。
- 本轮只完成 P2-04 观测能力；P2 验收（10,000 在线、1,000 条/秒、p99 < 1s）与 P3-01 水平扩展、P3-02 6 万席位压测、P3-03 24 小时稳定性、P3-04 6 万验收报告仍未开工。

## 7. 清理与现场

演示数据、验证数据与临时端口均已清理：`agent_messages` / `agent_teams` / `agent_team_inbox` / `agent_team_members` 中演示与验证行删除；`agent_instances` 中 `p2-04-shot-inst-*` / `p2-04-shot-agent-*` 删除；Redis `ihui:p2-04-shot*` 与 `ihui:p2-04-verify:*` 键删除；临时 API 8899、本机转发 8903 已停止且端口无监听；内置浏览器临时标签已关闭；开发服务器 8801/8802/8803 未触碰。
