# AT6-P2-02 `agent_messages` 按天分区表 + Redis Streams 消费组 · 实现与验证记录

日期：2026-12-31　范围：消息传输层（PG 真相源 + Redis Streams 唤醒 + 消费组 worker 投递回收件箱）、内部 ops 异步发布接口、启动/关停接线。
原始验证数据：`docs/audits/agent-team-p2-02-verify-2026-12-31.json`。

## 1. 实现内容

| 层 | 文件 | 改动 |
|---|---|---|
| 数据库迁移 | `packages/database/drizzle/20261231180000_agent_messages.sql` | 新建按 `created_at` RANGE 分区的 `agent_messages`：`id`、`team_id`（FK→`agent_teams` ON DELETE CASCADE）、发送方/收件方 kind+id、`topic` varchar(128) 默认空、`kind`、`payload` jsonb、`status`（pending/delivered/failed/dead）、`idempotency_key`、`attempts`、`hop_depth`（0..3 CHECK）、`last_error`、`created_at`、`delivered_at`；主键 `(id, created_at)`；索引 `agent_messages_team_idem_idx`、`agent_messages_status_idx`、`agent_messages_team_to_idx`；默认分区 `agent_messages_default`；函数 `ensure_agent_messages_partition(p_day date)`、`ensure_agent_messages_partitions(days_ahead default 2, days_back default 0)`、`prune_agent_messages_partitions(keep_days default 90)`（只删 `agent_messages_YYYYMMDD` 形态）；迁移末尾自动补齐未来 2 天分区；整份 SQL 可重复执行 |
| Schema | `packages/database/src/schema/agent-messages.ts`、`packages/database/src/schema/index.ts`、`drizzle/meta/_journal.json` | Drizzle `agentMessages` 表与类型导出；迁移日志 idx=594（tag `20261231180000_agent_messages`，when 1798754400000） |
| 仓储 | `apps/api/src/db/agent-message-queries.ts` | `AgentMessageRepository` 接口与 `postgresAgentMessageRepository`：`insertBatch`（pending，ON CONFLICT DO NOTHING）、`findByKeys`、`findByIds`（时间窗裁剪分区）、`markDelivered`、`markFailed`（达上限置 dead）、`findRetryable`、`countByStatus`、`countPendingByRecipient`、`ensurePartitions`、`prunePartitions` |
| Redis Streams | `apps/api/src/services/agent-message-stream.ts` | 默认前缀 `ihui:agent-messages`、默认 8 分片（上限 256，`AGENT_MESSAGE_STREAM_SHARDS`）、`maxLen` 默认 1,000,000；`sha1(teamId)` 前 8 位取模选分片；流键 `${prefix}:s<N>`，消费组 `${prefix}:workers`，死信 `${prefix}:dead`；`ensureGroups/ensureGroupForShard/enqueue/readGroup(XREADGROUP)/ack/claimStale(XAUTOCLAIM)/deadLetter/stats(XLEN + XINFO GROUPS)`；XADD 只写 `id/teamId/createdAt`，正文不落 Redis（PG 是唯一真相源） |
| 编排 | `apps/api/src/services/agent-message-fabric-service.ts` | 状态机：`publishInboxBatch` 校验同团队、hopDepth 0..3、topic≤128 → 查重 → 预生成 `id/createdAt` 落 PG pending → 唤醒流（失败仅告警，靠回收兜底）→ 返回与收件箱同形 entry；`deliverEntries` 校验流条目（非法→死信+ACK）、按时间窗回查消息（查无→死信+ACK）、已投递/已死→ACK 跳过、pending/failed→分片写收件箱→`markDelivered`→ACK，失败 `markFailed` 达上限（默认 `AGENT_MESSAGE_MAX_ATTEMPTS=5`）标 dead+死信+ACK；`recoverPending`（默认阈值 30s）重排超时 pending/failed；`countQueuedByRecipient` 供背压合并队列积压；`stats()` 合并 PG 计数与流统计 |
| 运行时 | `apps/api/src/services/agent-message-fabric-runtime.ts` | `createAgentMessageFabricRuntime` 装配 stream+fabric；`getAgentMessageProducerRuntime` 用 WeakMap 按 Fastify 实例缓存生产者运行时，FAST_FAIL Redis 1 秒就绪等待；清理挂底层 `http.Server` 的 `close` 事件（懒创建时 Fastify 已 listening，不能再 `addHook('onClose')`） |
| 消费 worker | `apps/api/src/workers/agent-message-worker.ts` | `startAgentMessageWorker`：每分片独立阻塞连接跑 XREADGROUP 循环 → `deliverEntries` → XACK；周期 `XAUTOCLAIM` 认领空闲条目；NOGROUP 自动补建消费组；独立定时器周期 `recoverPending`；启动及每 6 小时调用 `ensurePartitions(2,0)` 滚动补齐未来 2 天日分区；`stop()` 清定时器、断连接、等待循环退出；`isRunning()` 供健康检查；`AGENT_MESSAGE_FABRIC_WORKER=false` 可关闭 |
| 服务层 | `apps/api/src/services/agent-team-service.ts`、`apps/api/src/db/agent-team-queries.ts` | 错误码新增 `MESSAGE_HOP_DEPTH_EXCEEDED`；批量项支持 `topic/hopDepth`；原 `sendInboxBatch` 校验/预扣/背压抽成 `prepareInboxBatch` + `shapeBatchResult` 供同步/异步共用；新增 `enqueueInboxBatch`：合并传输队列 pending/failed 到收件人积压判定（`assertRecipientBackpressure` 支持 `extraPending`），发布异常自动退还令牌；`InsertInboxInput` 支持可选 `id/createdAt` 以保留传输层预分配的幂等单位标识 |
| 内部 ops | `apps/api/src/routes/agent-teams-internal.ts` | 新增动作 `send_message_batch_async`（透传 `topic/hopDepth`，返回与同步批量同形 `{total,inserted,duplicated,items:[{index,idempotencyKey,duplicated,entry}]}`）与 `message_fabric_stats`；zod 字段 `topic(1..128)`、`hopDepth(0..3)` |
| 启动接线 | `apps/api/src/index.ts`、`apps/api/src/worker-entry.ts` | API 主进程与 worker 入口启动 `agentMessageWorker`，停机阶段调用 `stop()`；worker `/health` 纳入运行状态与 worker 计数 |

## 2. 语义口径

- **PG 真相源 + Redis 只做唤醒**：消息正文和状态都在 PG；Redis Stream 条目只带 `id/teamId/createdAt`，即使 Redis 丢数据或不可用，`recoverPending` 也能把 PG 里超时的 pending/failed 重新入队。
- **最终幂等闸门仍是收件箱唯一索引**：`agent_team_inbox(team_id, idempotency_key)`；发布层 `findByKeys` 预查重复并返回既有收件箱行（未投递时用消息行合成 entry），投递层用 `ON CONFLICT DO NOTHING`，重复唤醒/回收重排不会产生重复收件箱条目。
- **至少一次投递**：worker 处理成功后 ACK；worker 崩溃留下的 PEL 条目由其他/重启 worker 用 `XAUTOCLAIM` 认领；重投对已 delivered 消息直接 ACK 跳过。
- **死信**：流条目缺字段/查无消息/投递重试达上限（默认 5 次）进入死信流 `${prefix}:dead` 并 ACK，不再无限重试；`stats()` 的 `streams.deadLength` 与 PG `messages.dead` 分别可见。
- **背压**：收件人未读收件箱 + 传输队列中 pending/failed 条数合并计算；满 100 整次请求 429 `INBOX_RECIPIENT_BACKPRESSURED`，不静默丢消息。
- **分区滚动**：迁移补齐未来 2 天；worker 启动及每 6 小时幂等执行 `ensurePartitions(2,0)`；`prune_agent_messages_partitions(keep_days)` 只删按日分区形态的旧分区，默认分区与手工分区不受影响。
- **主题字段**：`topic`（`team:*` / `role:*` / `cap:*` 预留）本阶段仅存储与校验长度，主题订阅路由器尚未实现（后续任务）。

## 3. 自动化回归

- API 单测 4 文件 **81 条全绿**：`tests/agent-message-fabric.test.ts` 8 条（分片/配置、发布落 pending+唤醒+重放、hopDepth>3/跨团队 400 零写入、Redis 唤醒失败仍受理且 `recoverPending` 重排、投递写回收件箱+ACK+重复跳过、查无消息死信、失败→failed 不 ACK→达上限 dead+死信+ACK、回收过滤与 limit/stats）；`tests/agent-team-service.test.ts` 41 条；`tests/agent-team-inbox-batch.test.ts` 14 条（含 4 条 `enqueueInboxBatch`：校验与 topic/hopDepth 透传不写本地收件箱、hopDepth>3 拒绝、发布器异常退款令牌、队列积压计入背压 429）；`tests/agent-teams-internal.test.ts` 18 条（含 3 条异步动作透传与响应、hopDepth=4 zod 400 不触达服务层、`message_fabric_stats` 原样返回）。
- 类型检查：`apps/api` 全量 `tsc --noEmit` 仅剩 7 条既有无关报错（`chat.ts`、`store-session-vault`、`capability-app-actions`、`static-html-controls`），本次新增/改动文件 **0 报错**。
- 格式：新增/改动 TS/JSON 文件均经 Prettier 格式化。

## 4. 真库真流端到端验证（开发库 `ihui` + 真 Redis + 临时纯 API 8899 + 独立 worker 进程）

迁移 `20261231180000_agent_messages.sql` 在开发库连续执行两遍均成功、对象清单一致：父表 `agent_messages` relkind `p`、分区键 `RANGE (created_at)`；日分区 `agent_messages_20261231`、`agent_messages_20270101`、`agent_messages_20270102` 与默认分区 `agent_messages_default` 及各自索引均在位。

临时 API：`PORT=8899 ENABLE_WORKER=false IHUI_HTTP_CONN_PER_IP=200 AGENT_MESSAGE_STREAM_PREFIX=ihui:p2-02-verify AGENT_MESSAGE_STREAM_SHARDS=4 node --max-old-space-size=4096 --import tsx src/index.ts`（隐藏窗口）；独立 worker 进程用同一隔离前缀启动 `startAgentMessageWorker`（`blockMs=200, batchSize=50, claimIdleMs=2000, claimEveryMs=1500, requeueEveryMs=5000, requeueAfterMs=30000, maxAttempts=2`）。经内部票（scope `agent-teams`）调用 `/api/internal/agent-teams/ops` 与 psycopg/redis-py 直接核对：

| # | 检查 | 结果 |
|---|---|---|
| 1 | 建团队 + 3 个 agent 席位 | 通过 |
| 2 | 异步发布 3 条（`topic=team:alpha`、`hopDepth=2`） | `total=3, inserted=3, duplicated=0`；返回 3 个不同 `entry.id/createdAt` |
| 3 | 发布后立即查 PG | 3 行 `status=pending`、`topic=team:alpha`、`hop_depth=2`、`tableoid=agent_messages_20261231`（命中当日分区） |
| 4 | 同批同幂等键立即重放 | `inserted=0, duplicated=3`，返回的 3 个 id 与首次完全一致；PG 仍 3 行；流长度 3 无重复入队 |
| 5 | 队列级背压 | 给 seat_c 异步批量排 100 条成功；第 101 条 → HTTP **429** `INBOX_RECIPIENT_BACKPRESSURED` |
| 6 | hopDepth 越界 | `hopDepth=4` → HTTP **400**（zod 拦截，未触达服务层） |
| 7 | worker 启动前 stats | `messages.pending=103, delivered=0`；流总长度 103，pending=0 |
| 8 | 独立 worker 消费 | 103 条全部投递：`messages.delivered=103, pending=0, failed=0, dead=0`；流 pending=0，消费者总数 4（4 分片各 1） |
| 9 | 收件箱逐条对账 | seat_a 2 条、seat_b 1 条、seat_c 100 条；seat_a/seat_b 的 `id` 与发布返回一致、`text` 一致、`createdAt` 完全相等、未读 |
| 10 | 消息状态机对账 | PG `GROUP BY status`：`delivered=103`，`min(attempts)=max(attempts)=1`，`delivered_at` 103 条全非空 |
| 11 | 投递完成后重放同批幂等键 | `inserted=0, duplicated=3`，返回既有 entry id；PG 仍 103 行零新增 |
| 12 | 死信路径 | 往 `s0` 流注入不存在的 messageId 脏条目 → worker 转入 `${prefix}:dead` 并 ACK；死信 1 条，`reason=message_not_found`，messageId 一致 |
| 13 | 分区滚动与裁剪 | 明天分区 `agent_messages_20270101` 路由命中（`tableoid` 一致）；建临时旧分区 `agent_messages_20250101` 后 `prune_agent_messages_partitions(90)` 返回 dropped=1 且旧分区已不存在 |

验证期间发现并修复两处缺陷：
1. `getAgentMessageProducerRuntime` 原本在首个异步请求到达时懒创建并调用 `server.addHook('onClose', …)`，此时 Fastify 已 listening 会抛 `FST_ERR_INSTANCE_ALREADY_LISTENING`（HTTP 500）；改为把清理挂在底层 `http.Server` 的 `close` 事件上，并补上 worker 启动/每 6 小时滚动补齐分区的维护定时器，最终代码重跑 13 项全过。
2. 验证初期 worker 为了测回收把 `requeueAfterMs` 设成 1 秒，导致正常投递前的待处理行被回收扫描重复 XADD（流长度 103→365，pending 峰值 215，最终仍全部 ACK）；生产默认 `requeueAfterMs=30s`，属至少一次投递的预期冗余，最终验证改用 30s 阈值确认主路径流长度精确 103。

## 5. 清理

验证结束的 `finally` 自动清理并复查：`agent_messages` / `agent_teams` / `agent_team_inbox` / `agent_team_members` 四表均 0 行；隔离前缀的 `ihui:p2-02-verify:s0..s3` 与 `:dead` 五个 Redis 键已删除且不存在；独立 worker 进程已终止；临时 API（8899）已停止、8899 无监听。原有 8801/8802/8803 开发服务未触碰。

## 6. 复跑要点

1. 对目标库执行 `packages/database/drizzle/20261231180000_agent_messages.sql`（可重复执行，会建未来 2 天日分区）。
2. 起临时纯 API：`apps/api` 下设置 `PORT=8899`、`ENABLE_WORKER=false`、`IHUI_HTTP_CONN_PER_IP=200`、`AGENT_MESSAGE_STREAM_PREFIX=<隔离前缀>`、`AGENT_MESSAGE_STREAM_SHARDS=4`，运行 `node --max-old-space-size=4096 --import tsx src/index.ts`，等 `GET /health` 返回 `{"status":"ok"}`。
3. 另起独立 worker 进程调用 `startAgentMessageWorker`（mock Fastify 形态 `{ redis, log }` 即可），使用同样的隔离前缀与分片数。
4. 用内部票调 `/api/internal/agent-teams/ops`：`create` → `add_member` → `send_message_batch_async`（验证 pending、duplicated、背压 429、hopDepth 400）→ `message_fabric_stats` → 放行 worker 消费 → `list_inbox` 对账 → XADD 脏条目测死信 → SQL 测分区路由与裁剪。
5. 结束清理 `agent_messages` / `agent_team_inbox` / `agent_team_members` / `agent_teams` 中验证数据、DEL 隔离前缀的 `s0..s3` 与 `dead` 键，并停掉临时 API 与 worker。
