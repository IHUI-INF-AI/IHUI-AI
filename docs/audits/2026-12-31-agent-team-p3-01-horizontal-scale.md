# AT6-P3-01 水平扩展（多进程 API + 8 worker 进程 + 连接池调优）· 实现与验证记录

日期：2026-12-31　范围：多 API 进程入口轮询、8 个独立 worker 进程按分片池各消费 1 片、PostgreSQL 连接池预算调优与真实压测验证。
原始压测数据：`docs/audits/agent-team-p3-01-acceptance-2026-12-31.json`；核对结果：`docs/audits/agent-team-p3-01-verify-2026-12-31.json`；压测摘要：`docs/audits/agent-team-p3-01-acceptance-2026-12-31.md`。

## 1. 实现内容

| 项 | 文件 / 位置 | 改动 |
|---|---|---|
| 多 API 入口轮询压测 | `apps/ai-service/app/scripts/loadtest_agent_team.py` | 新增纯函数 `resolve_api_urls(api_urls, fallback)`（逗号分隔、去空白、去重、空列表回落到 `--api-url`）；CLI 新增 `--api-urls`；`LoadTestRunner` 保存 `api_urls` 列表，`_ops` 每次内部 ops 请求按游标轮询分发到不同 API 实例（内部票仍每请求现签）；报告 `meta` 增加 `api_url` 与 `api_urls` 列表；单实例行为与旧版等价。 |
| 压测单测 | `apps/ai-service/tests/test_loadtest_agent_team.py` | 新增 `test_resolve_api_urls_round_robin_list`（多地址解析、去重、回落、CLI 参数），共 **17 条**纯函数测试全部通过（直接导入运行，避开本机 pytest 自动分布式插件卡住问题）；`py_compile` 通过。 |
| 连接池分工 | 临时编排脚本 `run_p3_01_acceptance.py`（工作区 `loadtest-tmp`，未入库） | 2 个纯 API 进程（`PORT=8899/8900`，`ENABLE_WORKER=false`，`DB_POOL_MAX=16`）+ 8 个独立 worker 进程（`AGENT_MESSAGE_WORKER_POOL_SIZE=8 / _INDEX=0..7`，`DB_POOL_MAX=4`，`AGENT_MESSAGE_STREAM_SHARDS=8`）；每个 worker 恰好负责 1 个分片，8 个消费者覆盖 0..7 全部流分片；共用同一开发库 PostgreSQL 与本机 Redis，Redis 前缀 `ihui:p3-01-accept-<stamp>` 隔离。 |

## 2. 连接池预算调优（实测发现与修正）

- **首次尝试失败（真实发现）**：按 API `DB_POOL_MAX=24` × 2 进程 + worker `DB_POOL_MAX=8` × 8 进程设置，预算 = 48 + 64 = **112** 个连接；开发库 `max_connections=100`（基线已有约 23 个其他服务连接），建队加成员并发时 API 日志出现 `PostgresError: sorry, too many clients already`（`code=53300`）并返回 500。
- **修正预算**：API 每进程 16、worker 每进程 4 → **64 个连接预算**；PG 为其他服务与超级用户保留至少 20 个连接（64 ≤ 100 − 20）。实测压测采集时 `pg_stat_activity` 当前库连接 **84 / 100**（含其他常驻服务约 20 个 + 本轮 64 个预算内的实际连接），剩余 16 个余量，满足预算检查 `pg_connections_under_budget=true`。
- **口径**：`pool_budget_connections = api_count × 16 + worker_count × 4`；判定要求 `预算 ≤ max_connections − 20` 且采集时 `当前连接数 ≤ max_connections − 5`。

## 3. 水平扩展验收实测

运行标识 `p31798698051`，时间 2026-12-31 14:31:17 → 14:34:39（UTC+8，压测脚本 201.27 秒；另含服务冷启动等待）。

| 套件 | 成功/应发 | 失败率 | 墙钟(秒) | 吞吐(条/秒) | 延迟 P50 / P95 / P99（毫秒） |
|---|---|---|---|---|---|
| setup（21 团队 + 10,021 成员，经 2 个 API 轮询） | 10,021/10,021 | 0.00% | 54.294 | 184.57 | 168.00 / 317.25 / 485.78 |
| heartbeat（10,000 席位首轮） | 10,000/10,000 | 0.00% | 0.608 | 16,443.54 | 176.39 / 220.25 / 226.05 |
| heartbeat_keepalive（4 轮续期） | 40,000/40,000 | 0.00% | 145.914 | 274.13 | 167.17 / 237.53 / 246.55 |
| **message_async（278 批 × 500 条）** | **132,000/132,000** | **0.00%** | **60.003** | **2,199.88** | **94.67 / 157.15 / 213.88** |

发布延迟补充：平均 101.30 毫秒，最大单批 368.65 毫秒；278/278 个请求全部成功，零 429、零 5xx。本轮并发 24、每批 500 条，实际请求节拍 4.63 次/秒，分布在 2 个 API 进程（内部 ops 游标轮询）。

### 端到端核对

- **在线规模**：服务端读数 `total=10000, online=10000, onlineWindowMs=90000`，4 轮心跳续期 40,000/40,000 全成功，`all_online=true`。
- **异步投递**：132,000 条全部 `delivered`；`pending=0 / failed=0 / dead=0`；等待投递完成 78.35 秒，之后等待 Redis 消费组 ACK 排空 8.57 秒（8 个分片 PEL 待确认全部归 0，`pending_by_shard=[0,0,0,0,0,0,0,0]`）。
- **收件箱逐条对账**：21 个团队、678 页，找到 132,000/132,000 条，缺失 0、发送者身份不符 0。
- **数据库核对**：`agent_messages` 132,000 条全部 delivered；`agent_team_inbox` 132,000；`agent_team_members` 10,021；席位本人发送 132,000；`agent_instances` 席位总数 10,000、90 秒在线 10,000。
- **Redis 流**：8 个分片每片恰好 1 个消费者（`pool=0/8..7/8` 各负责 1 片），`pending=0、lag=0`，死信流长度 0。
- **连接池**：预算 64 / PG 上限 100，采集时 84 个连接，余量 16，`connections_within_budget=true`。
- **清理**：`teams_left=0`、`seats_left=0`、`redis_keys_left=0`；临时 API 8899/8900 与 8 个 worker 进程均已停止。

### 16 项检查（全部 `true`，`ok=true`）

`setup_zero_loss`、`heartbeat_zero_loss`、`publish_zero_loss`、`online_target_met`、`throughput_target_met`、`publish_p99_under_1s`、`async_drained`、`zero_loss_inbox`、`db_all_delivered`、`db_inbox_equals_delivered`、`redis_no_pending`、`redis_ack_drained_eventually`、`multi_api_healthy`、`workers_cover_all_shards`、`redis_single_consumer_per_shard`、`pg_connections_under_budget`。

## 4. 发现与后续注意

- **分片哈希冷热不均（P3-02 要先解决）**：21 个团队按 `sha1(teamId) % 8` 落到 8 个分片时，本轮分片 3 承担 **35,964 条（27.2%）**、分片 1 为 **0 条**，其余多在 6,201–25,060 条；最热分片决定了投递排空耗时（78.35 秒），也是单分片 worker 消费上限所在。6 万席位对应 121 个团队时分布会更均匀，但 P3-02 的 5,000 条/秒目标需要提前评估：增加分片数/worker 数、或按团队哈希槽位再平衡，避免单个 worker 成为瓶颈。
- **多进程同机验证边界**：本轮用同机 2 个 API 进程 + 8 个 worker 进程模拟多实例；跨机部署依赖共享 PostgreSQL 与 Redis，worker 消费者名已带 `hostname()-pid-pNofM-random`，Redis 消费组可跨机共享。尚未做真实第二台主机联调。
- **冷启动耗时**：2 个 API + 8 个 worker 同时用 `tsx` 冷启动在本机约需 10 分钟（磁盘/CPU 竞争），仅影响验收准备时间，不影响压测口径；生产应走构建产物或单进程复用。
- **后续**：AT6-P3-02 6 万席位压测（120 团队或 21 队扩展、2,000 心跳/秒、5,000 消息/秒、6 万任务）、AT6-P3-03 24 小时稳定性、AT6-P3-04 6 万验收报告。

## 5. 产物路径

- 代码：`apps/ai-service/app/scripts/loadtest_agent_team.py`、`apps/ai-service/tests/test_loadtest_agent_team.py`
- 压测原始 JSON：`docs/audits/agent-team-p3-01-acceptance-2026-12-31.json`
- 核对 JSON：`docs/audits/agent-team-p3-01-verify-2026-12-31.json`
- 压测摘要 Markdown：`docs/audits/agent-team-p3-01-acceptance-2026-12-31.md`
