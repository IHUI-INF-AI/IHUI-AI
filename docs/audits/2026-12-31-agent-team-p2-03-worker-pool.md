# AT6-P2-03 分片 worker 池（hash(team_id)）· 实现与验证记录

日期：2026-12-31　范围：消息传输层 worker 池分片归属（按 `hash(team_id)` 选流分片 → 按池槽位确定性分配），只消费本槽位分片、回收扫描按槽位过滤。
原始验证数据：`docs/audits/agent-team-p2-03-verify-2026-12-31.json`。

## 1. 实现内容

| 层 | 文件 | 改动 |
|---|---|---|
| 分片池配置 | `apps/api/src/services/agent-message-worker-pool.ts`（新增） | 纯函数模块：`resolveAgentMessageWorkerPoolConfig(env, totalShards)` 解析 `AGENT_MESSAGE_WORKER_POOL_SIZE`（默认 1，夹到总分片数）与 `AGENT_MESSAGE_WORKER_POOL_INDEX`（默认 0，越界/非法回落 0）；归属规则 `shard % poolSize === poolIndex`，全池各槽位分片并集为 `0..totalShards-1` 且互不重叠；`createAgentMessageWorkerPoolConfig` 供程序化覆盖；`isShardOwnedByWorker`；`workerPoolSlotForTeam(teamId, totalShards, poolSize)` 把 `streamShardForTeam`（sha1 前 8 位十六进制取模）再映射到池槽位 |
| worker | `apps/api/src/workers/agent-message-worker.ts` | `AgentMessageWorkerOptions` 新增 `poolSize?/poolIndex?`（缺省读环境变量）；`AgentMessageWorkerHandle` 新增 `ownedShards/poolSize/poolIndex`；只为本槽位负责的分片 `ensureGroupForShard` 并启动阻塞消费循环；默认消费者名带槽位标记 `agent-msg-<host>-<pid>-p{index}of{size}-<uuid8>`；回收扫描传 `shardFilter`（仅本槽位分片对应团队）与 `scanLimit = min(requeueLimit * poolSize, 5000)`；启动日志输出 `ownedShards/poolSize/poolIndex`；分区滚动补齐、XAUTOCLAIM、回收定时、stop/isRunning 保持原语义 |
| 回收过滤 | `apps/api/src/services/agent-message-fabric-service.ts` | `recoverPending` 新增可选 `shardFilter?: (teamId) => boolean` 与 `scanLimit?: number`：先从 PG 取放大后的候选（上限 5000），按团队过滤归属后按 `limit` 截断再入队；不传 `shardFilter` 时行为与 P2-02 逐字一致（只取 `limit`） |
| 测试 | `apps/api/tests/agent-message-worker-pool.test.ts`（新增）、`tests/agent-message-fabric.test.ts`（增 1 条） | 池配置/非法回落/槽位稳定/分片归属；分片池回收过滤、放大 scanLimit、limit 截断与无过滤旧行为 |

## 2. 语义口径

- **两级路由**：`team_id → sha1 前 8 位 % 总流分片数` 得到流分片（发布与消费两端同一函数，跨进程稳定）；`分片 % poolSize === poolIndex` 决定池内槽位。因此同一团队的全部消息固定落同一条流、固定由一个槽位消费。
- **池大小配置**：`AGENT_MESSAGE_WORKER_POOL_SIZE`（默认 1）与 `AGENT_MESSAGE_WORKER_POOL_INDEX`（默认 0）；池大小大于总分片数时自动收窄为总分片数，避免空槽位；槽位编号越界回落 0（启动日志会打印实际 `ownedShards` 便于核对）。
- **槽位内高可用**：同一槽位的多个进程仍共用同一个 Redis 消费组与相同分片集合，由消费组自动分担 + XAUTOCLAIM 认领兜底；跨槽位不会互相消费对方分片。
- **回收扫描不越权**：每个 worker 只把本槽位团队的 pending/failed 行重新 XADD 回对应分片流；不再出现多 worker 池重复回收全部团队消息。
- **部署形态**：`ENABLE_WORKER=false` 的纯 API 进程只生产；独立 worker 进程按槽位号 `0..poolSize-1` 各起一个（或同槽位多副本）。

## 3. 自动化回归

- API 单测 5 文件 **85 条全绿**：新增 `tests/agent-message-worker-pool.test.ts` 3 条（默认单槽全分片与 2/4 槽并集全覆盖不重叠；非法配置回落；团队槽位稳定与归属判定）；`tests/agent-message-fabric.test.ts` 9 条（原 8 条 + 新增回收过滤/scanLimit/limit 截断/无过滤旧行为 1 条）；`tests/agent-team-service.test.ts` 41 条；`tests/agent-team-inbox-batch.test.ts` 14 条；`tests/agent-teams-internal.test.ts` 18 条。
- 类型检查：`apps/api` 全量 `tsc --noEmit` 仍为 7 条既有无关报错（`chat.ts`、`store-session-vault`、`capability-app-actions`、`static-html-controls`），本次新增/改动文件 **0 报错**。
- 格式：新增/改动 TS/JSON 文件经 Prettier 格式化。

## 4. 真库真流端到端验证（开发库 `ihui` + 真 Redis + 临时纯 API 8899 + 双独立 worker 进程）

环境：临时纯 API `PORT=8899 ENABLE_WORKER=false IHUI_HTTP_CONN_PER_IP=200 AGENT_MESSAGE_STREAM_PREFIX=ihui:p2-03-verify AGENT_MESSAGE_STREAM_SHARDS=4`；两个独立 worker 进程（`node --import tsx`）各带 `AGENT_MESSAGE_WORKER_POOL_SIZE=2`、`AGENT_MESSAGE_WORKER_POOL_INDEX=0` / `1`，隔离前缀与 4 分片与 API 相同。

| # | 检查 | 结果 |
|---|---|---|
| 1 | 建团队直到 4 个分片每片至少 2 个团队 | 共 13 个团队（按 `hash(team_id)%4` 分布：分片 0/1/2/3 = 4/2/3/4），为各片团队各建 1 个 agent 席位 |
| 2 | 每团队异步发布 2 条消息 | 共 26 条，全部 `inserted`、`pending=26`；4 条分片流 XLEN 分别为 8/4/6/8，与 Python 独立 sha1 计算逐片一致（验证发布端 `hash(team_id)` 路由） |
| 3 | 启动槽位 0 / 槽位 1 worker | 槽位 0 输出 `owned=[0,2]`、消费者名 `...-p0of2-...`；槽位 1 输出 `owned=[1,3]`、消费者名 `...-p1of2-...` |
| 4 | 全量投递 | `delivered=26, pending=0, failed=0, dead=0`；4 条流 pending 均为 0、每条流消费组仅 1 个消费者；`XINFO CONSUMERS` 核对分片 0/2 的消费者名等于槽位 0 worker、分片 1/3 等于槽位 1 worker |
| 5 | 收件箱与 PG 对账 | 13 个席位各 2 条、id 与发布响应一致、正文一致、未读；PG `GROUP BY status` = `delivered=26, attempts min/max=1/1, delivered_at 非空 26` |
| 6 | 停掉槽位 1 worker | 槽位 1 进程退出后，分别向分片 0 团队与分片 1 团队各发 1 条异步消息 |
| 7 | 停机期间分片归属隔离 | 分片 0 消息被槽位 0 正常投递（`delivered=27`、seatA 收件箱 3 条且含新条目）；分片 1 消息留在流中 `pending=1`、seatB 收件箱仍 2 条未收到；流长度分片 0=9、分片 1=5（各自预期 +1） |
| 8 | 重启槽位 1 worker | 重启后自动补投分片 1 积压消息：`delivered=28, pending=0, failed=0, dead=0`，seatB 收件箱 3 条且正文/ID 匹配 |

补充读数：两个 `tsx` 临时 worker 进程冷启动合计约 20.76 秒（脚本计时，含 Node 模块加载与依赖装配）；26 条消息在消费者就绪后约 3.37 秒内完成投递（0.25 秒轮询粒度），本项验证目标是分片归属与故障隔离，不作为吞吐基准（吞吐/尾延迟验收在 P2 验收与 P3 压测中计量）。

## 5. 清理

验证脚本 `finally` 自动清理并复查：`agent_messages` / `agent_teams` / `agent_team_inbox` / `agent_team_members` 四表均 0 行；隔离前缀的 `ihui:p2-03-verify:s0..s3` 与 `:dead` 五个 Redis 键均不存在；两个 worker 进程已终止；临时 API（8899）已停止、8899 无监听。原有 8801/8802/8803 开发服务未触碰。

## 6. 复跑要点

1. 先完成 AT6-P2-02 迁移（`agent_messages` 分区表已在开发库）。
2. 起临时纯 API：`apps/api` 下设置 `PORT=8899`、`ENABLE_WORKER=false`、`IHUI_HTTP_CONN_PER_IP=200`、`AGENT_MESSAGE_STREAM_PREFIX=<隔离前缀>`、`AGENT_MESSAGE_STREAM_SHARDS=4`，运行 `node --max-old-space-size=4096 --import tsx src/index.ts` 并等 `/health`。
3. 起两个独立 worker 进程，除同样的隔离前缀/分片数外分别设置 `AGENT_MESSAGE_WORKER_POOL_SIZE=2`、`AGENT_MESSAGE_WORKER_POOL_INDEX=0` 与 `=1`；确认启动日志 `ownedShards` 为 `[0,2]` / `[1,3]`。
4. 用内部票调 `/api/internal/agent-teams/ops` 建团队到覆盖 4 个分片，异步发布 2 条/团队，通过 `message_fabric_stats`、`XINFO CONSUMERS`、`list_inbox`、SQL 对账；停掉槽位 1 复验分片 0 照常投递、分片 1 留队，重启槽位 1 复验补投。
5. 结束停 worker/API，清理验证团队关联的 `agent_messages` / `agent_team_inbox` / `agent_team_members` / `agent_teams` 行并 DEL 隔离前缀的 `s0..s3` 与 `dead` 键。
