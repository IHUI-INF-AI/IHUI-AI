# AT6-P3-02 六万席位压测（2,000 心跳/秒 + 5,000 消息/秒 + 6 万任务）· 实现与验证记录

日期：2026-12-31　范围：六万席位分层联邦建树、2,000 次/秒稳态心跳、5,000 条/秒异步消息发布与投递、6 万任务并发认领、真实 PostgreSQL / Redis 端到端核对。
原始压测数据：`docs/audits/agent-team-p3-02-acceptance-2026-12-31.json`；核对结果：`docs/audits/agent-team-p3-02-verify-2026-12-31.json`；压测摘要：`docs/audits/agent-team-p3-02-acceptance-2026-12-31.md`。

## 1. 实现内容

| 项 | 文件 / 位置 | 改动 |
|---|---|---|
| 联邦树建队与席位分配 | `apps/ai-service/app/scripts/loadtest_agent_team.py` | `plan_federated_layout` / `assign_federated_seat_teams` 按「1 总部 → 60 部门 → 1,000 小组 → 60 席位」生成 1,061 个团队（1+60+1,000），每小组直连 60 席位，单团队直连人数 ≤61（含 1 名人类 owner），满足单团队 ≤500 上限；压测入口支持 `--team-layout federated`。 |
| 稳态心跳限速与 2% 余量 | 同上 | `build_paced_beat_batches` 匀速铺开 `--hb-paced-rate` 心跳；`PACED_RATE_HEADROOM=0.02` 使目标 2,000 次/秒按 2,040 次/秒发车（122,400 条 / 60 秒），覆盖墙钟抖动后实测仍 ≥2,000；`run_heartbeat_paced` 记录目标与发车速率。 |
| 异步消息均衡批次 | 同上 | `plan_async_batches` 在「总条数 ≤ 团队数 × 单批上限」时按团队均摊、单批可含同成员多条消息；六万口径下发 306 条/批 × 1,000 批（306,000 条 = 5,100 条/秒 × 60 秒，含 2% 余量），100% 席位本人身份发送。 |
| 保活批次匀速摊开（本轮核心修复） | 同上 | 新增纯函数 `keepalive_batch_spacing(batch_count, interval_s)`；重写 `_heartbeat_keepalive_loop`：一轮 240 批（60,000 席 / 250 席每批）不再在 `--hb-interval` 到点时一次性并发 24 路打出，而是按 `interval / 批次数`（60 秒下 0.25 秒/批）逐批错峰发送，并发上限 ≤4；保持 8 秒窗口积压上限与整轮收尾语义，拖过 interval 时从当前时间重新计时、不追补旧账。 |
| 长连接保活 | 同上 | `httpx.AsyncClient` 设 `keepalive_expiry=3.0`，避免复用已被服务端按 5 秒空闲关闭的连接触发额外重连；压测任务服务 `loadtest_team_tasks_server.py` 设 `uvicorn.run(..., timeout_keep_alive=75)`。 |
| 审计参数摘要截断（本轮核心修复） | `apps/api/src/plugins/audit-logger.ts` | `buildParamSummary` 在 `rawValues=true`（站内 `/api`）分支调用新增的 `truncateLargeParamArrays`：单个数组超过 20 条时只保留前 3 条脱敏样本 + `{_truncated:true,_totalItems,_keptItems}` 截断标记；普通接口小数组原样保留。`audit_logs`（`plugins/audit.ts`）与 `audit_logs_chain`（`plugins/audit-logger.ts`）共用这一函数，单请求审计 JSONB 从数十 KB 降到 2KB 内，消除审计链串行锁下的写放大。 |
| 单测 | `apps/ai-service/tests/test_loadtest_agent_team.py`、`apps/api/tests/o5-open-surface-audit.test.ts` | Python 新增 `keepalive_batch_spacing` 均匀摊开与异常输入兜底用例，纯函数测试 **25 条全过**；API 新增站内 306 条 items 截断为 3 条样本 + 截断标记、小数组原样保留用例，目标测试文件 **10 条全过**。 |
| 验收编排 | 工作区 `loadtest-tmp/run_p3_02_acceptance.py`（临时编排，未入库） | 串行冷启动 2 个纯 API（8899/8900，`DB_POOL_MAX=5`、`CONTEXT_LEASE_POOL_MAX=12`，`ENABLE_WORKER=false`）+ 8 个独立 worker 进程（`DB_POOL_MAX=4`，16 分片各 1 消费槽位）+ 任务服务（8898，池 8）；`--hb-interval` 默认值由 30 秒改为 **60 秒**（六万席 1,000 次/秒匀速保活，90 秒在线窗口留 30 秒余量）；修复 `verify_hierarchy` 中 `0 or -1` 假值判断；串行起 API 避免冷启动竞争；默认 `--startup-timeout 2400`。 |

## 2. 失败轮根因与修复闭环

- **第四轮失败（run-id `p321798718012`）**：27 项检查 26 项通过，唯一 `publish_p99_under_1s=false`（P95 1,844.04ms、P99 3,011.16ms、max 3,711.59ms；P50 154.19ms、avg 484.69ms），吞吐 5,093.24 条/秒、心跳 2,039.32 次/秒均达标。
- **根因一：保活惊群写风暴**。API 日志按 5 秒桶聚合显示，发布窗口毛刺（20:23:35–40、20:24:05–20）与 30 秒一次的保活轮精确重合：每轮 240 批（60,000 席 × 250 席）在约 4.5 秒内并发打到两个 API，同时叠加 2,000 次/秒稳态心跳与 5,000 条/秒消息写路径，令 PostgreSQL 出现 1.3–2.5 秒级跨表停顿（`agent_instances` / `audit_logs` / `begin` / `users` 慢 SQL），消息发布池等待叠成 3 秒尾延迟。
- **根因二：审计链写放大**。压测期间的每个 POST `/api` 请求会同时写 `audit_logs`（`plugins/audit.ts`）与 `audit_logs_chain`（`plugins/audit-logger.ts`），两者对站内请求都用 `buildParamSummary(rawValues=true)` 完整落库请求体；消息批次单请求 306 条 items、心跳批次单请求 250 条 beats，单条审计 JSONB 达 60–100KB；且 `audit_logs_chain` 在事务内持 `pg_advisory_xact_lock` 串行写入，写风暴时审计事务占满 API 连接池、堵塞业务查询。
- **修复闭环**：① 保活按 0.25 秒/批匀速摊到 60 秒；② 保活间隔 30 秒 → 60 秒，保持 90 秒在线窗口内 30 秒余量；③ `buildParamSummary` 对超大批量数组只落脱敏样本 + 截断标记（总条数仍可审计），从根上压低两条审计链的 JSONB 体积与锁占用；④ 保留 2% 发车余量、均衡批次、连接池预算 74、`timeout_keep_alive=75` 等配套修复。
- **修复效果（同口径实测）**：`message_async` P99 由第四轮 3,011.16ms 降至 **370.00ms**（-87.7%），P95 由 1,844.04ms 降至 164.02ms，max 由 3,711.59ms 降至 469.43ms；吞吐 5,100.46 条/秒（第四轮 5,093.24 条/秒），心跳稳态 2,036.33 次/秒（第四轮 2,039.32 次/秒）。

## 3. 六万席位压测实测

运行标识 `p321798722673`，压测时间 2026-12-31 21:18:28 → 21:32:53（UTC+8，压测脚本 865.45 秒）；API 冷启动 21:11:27 → 21:17:52（8899 用时 3 分 14 秒、8900 用时 3 分 11 秒）；验收全流程 21:11:27 → 21:32:59 完成并清理。

压测配置：`--seats 60000 --rate 5000 --duration 60 --hb-paced-rate 2000 --hb-paced-duration 60 --hb-interval 60 --tasks 60000 --workers 8 --shards 16`，2 个 API 轮询分发，消息 1,000 批 × 306 条（每批上限 500 条），心跳保活 8 轮 × 240 批 × 250 席，任务认领 `--claim-concurrency 200`、抢领 50 次。

| 套件 | 成功/应发 | 失败率 | 墙钟(秒) | 吞吐(条或次/秒) | 延迟 P50 / P95 / P99（毫秒） | 最大(毫秒) |
|---|---|---|---|---|---|---|
| setup（1,061 个团队建树 + 席位入组） | 61,061/61,061 | 0.00% | 269.255 | 226.78 | 97.75 / 205.27 / 325.94 | 720.46 |
| heartbeat（60,000 席首轮） | 60,000/60,000 | 0.00% | 3.072 | 19,532.77 | 285.41 / 371.74 / 394.89 | 411.76 |
| heartbeat_paced（稳态 2,000 次/秒，2% 余量） | 122,400/122,400 | 0.00% | 60.108 | **2,036.33** | 34.76 / 57.95 / 80.86 | 188.70 |
| heartbeat_keepalive（8 轮保活，60 秒/轮匀速） | 532,500/532,500 | 0.00% | 592.57 | 898.63 | 63.74 / 207.60 / 417.58 | 1,124.24 |
| **message_async（1,000 批 × 306 条）** | **306,000/306,000** | **0.00%** | **59.995** | **5,100.46** | **70.49 / 164.02 / 370.00** | **469.43** |
| claim_create（6 万任务建行） | 60,000/60,000 | 0.00% | 200.510 | 299.24 | 126.67 / 687.87 / 1,244.13 | 3,208.21 |
| claim（6 万席位并发认领） | 60,000/60,000 | 0.00% | 210.884 | 284.52 | 414.23 / 2,387.04 / 4,059.07 | 9,493.90 |

补充读数：全部套件 `errors={}`，零 429、零 5xx；`heartbeat_paced` 发车速率 2,040 次/秒、490/490 请求成功；`message_async` 1,000/1,000 请求成功、涉及 1,000 个小组团队、发送者模式 `seat`；`heartbeat_keepalive` 2,130/2,130 请求成功、8 轮、间隔 60 秒；`claim` 赢家 60,000、唯一赢家任务 60,000、重复认领 0、空响应 0、意外错误 0、归属人不符 0、`zero_conflict=true`，同任务 50 次抢领恰好 1 个赢家 + 49 个 409。

### 端到端核对

- **分层联邦树**：1 总部（depth=0，`47b0db77-856d-47a1-99ba-c179e7d3e743`）→ 60 部门（depth=1）→ 1,000 小组（depth=2），全部 `parent_team_id` / `path` / `depth` 校验通过；1,061 个团队直连成员最大 61（≤500），每个小组恰好 60 个席位成员。
- **身份规模**：`agent_team_members` 61,061 人，其中智能体席位 60,000 且去重后 60,000；`agent_instances` 席位 60,000、90 秒在线 60,000。
- **分页核验**：团队 `88a9c8ad-44b5-4fb7-8f3f-df7e2fe7863c` 以 `limit=20` 翻 4 页，`[20,20,20,1]` 共 60/60 名智能体，缺失 0。
- **消息投递**：`async_delivery` 306,000 条全部 `delivered`、`pending=0 / failed=0 / dead=0`，等待投递排空 40.86 秒；1,061 个团队、2,061 页收件箱逐条实读 306,000/306,000，缺失 0、发送者身份不符 0；`agent_messages` 306,000 条全 delivered，`agent_team_inbox` 306,000 条，席位本人发送 306,000 条。
- **Redis Streams**：16 个分片长度 15,606–24,450，每片恰好 1 个消费者、`pending=0`、`lag=0`，死信流长度 0；消费组 ACK 排空等待 0.06 秒（`pending_by_shard` 16 项全 0）。
- **任务规模**：`team_tasks` 60,001 条（60,000 条席位任务 + 1 条抢领任务）全部已认领且 `in_progress`，去重归属人 60,000。
- **连接池**：预算 74（2 个 API ×（主池 5 + 上下文租约池 12）= 34，8 个 worker × 4 = 32，任务服务 8）；PG 上限 100，采集时 75 个连接，余量 25，`connections_within_budget=true`。
- **内存采样**：客户端 81.5 → 292.3 MB（峰值 310.5 MB，增量 210.8 MB）；API 8899 进程 841.4 → 1,401.5 MB（峰值 1,409.3 MB，增量 560.1 MB）；API 8900 进程 1,095.6 → 935.2 MB（峰值 1,641.3 MB，增量 -160.4 MB）。
- **清理**：`teams_left=0`、`members_left=0`、`seats_left=0`、`tasks_left=0`、`redis_keys_left=0`；临时 API 8899/8900、任务服务 8898 与 8 个 worker 进程均已停止，端口已释放。

### 27 项检查（全部 `true`，`ok=true`）

`setup_zero_loss`、`hierarchy_tree_valid`、`seats_registered_60000`、`member_pagination_verified`、`heartbeat_zero_loss`、`heartbeat_paced_zero_loss`、`heartbeat_paced_rate_met`、`publish_zero_loss`、`online_target_met`、`throughput_target_met`、`publish_p99_under_1s`、`async_drained`、`zero_loss_inbox`、`db_all_delivered`、`db_inbox_equals_delivered`、`claim_create_zero_loss`、`claim_unique_winners`、`claim_race_one_winner`、`tasks_60000_claimed_in_db`、`redis_no_pending`、`redis_ack_drained_eventually`、`multi_api_healthy`、`task_server_healthy`、`workers_cover_all_shards`、`redis_single_consumer_per_shard`、`pg_connections_under_budget`、`cleanup_all_zero`。

## 4. 对照路线图 §4 六条指标

| # | 指标 | 目标 | 本轮实测 | 判定 |
|---|---|---|---|---|
| 1 | 身份规模 | 60,000 席位可注册、可检索（单页 ≤200） | 席位 60,000、去重 60,000；`limit=20` 翻页 60/60 不重不漏 | 达标（P3-02 覆盖） |
| 2 | 在线规模 | 60,000 同时在线；心跳 ≥2,000 次/秒；丢失 <0.1% | 在线 60,000/60,000；稳态 2,036.33 次/秒；心跳失败 0 | 达标（P3-02 覆盖） |
| 3 | 互通规模 | 消息 ≥5,000 条/秒；P99 <1s；零丢失 | 5,100.46 条/秒；P99 370.00ms；306,000/306,000 零丢失 | 达标（P3-02 覆盖） |
| 4 | 任务规模 | 60,000 条在板；并发认领一个赢家 100% | 60,001 条全认领、零重复；50 并发抢领 1 赢家 + 49×409 | 达标（P3-02 覆盖） |
| 5 | 团队结构 | 1 → 60 → 1,000 → 60,000；单团队直连 ≤500 | 1→60→1,000 树校验通过；最大直连 61；每小组 60 席 | 达标（P3-02 覆盖） |
| 6 | 稳定性 | 连续 24 小时：内存 / 连接无泄漏，错误率 <0.1% | 待 **AT6-P3-03** 执行（本轮为约 14.4 分钟压测，无泄漏结论仅覆盖本轮） | 待 P3-03 |

## 5. 发现与后续注意

- **任务认领延迟是下一处可优化点**：`claim_create` P99 1,244ms、`claim` P99 4,059ms（均值 693ms、最大 9.49 秒），吞吐 284–299 次/秒，虽不影响 P3-02 验收判定（任务规模按零冲突/唯一赢家判定），但若后续要打高「每秒认领次数」，应优先评估任务板连接池 8 → 16/32、批量 `claim-next` 或按团队分片任务存储，避免 200 并发争抢同一 `FOR UPDATE SKIP LOCKED` 队列。
- **审计截断的边界**：仅当单个数组 >20 条时截断为前 3 条样本 + 截断标记，`_totalItems` 保留总条数；单条/小批量写接口审计形态不变。读端若需逐条审计批量报文，应查业务单据表（`agent_messages` 等）而非审计 metadata。
- **冷启动**：两个 API 串行冷启动各约 3 分 10 秒（`tsx` 直接跑 src），仅影响验收准备，不影响压测吞吐；生产建议走构建产物。
- **验收边界**：本轮完成 **AT6-P3-02 六万席位压测**；路线图 §4 第 6 条 24 小时稳定性归 **AT6-P3-03**，六万总验收报告归 **AT6-P3-04**，均尚未执行。

## 6. 产物路径

- 代码：`apps/ai-service/app/scripts/loadtest_agent_team.py`、`apps/ai-service/app/scripts/loadtest_team_tasks_server.py`、`apps/ai-service/tests/test_loadtest_agent_team.py`、`apps/api/src/plugins/audit-logger.ts`、`apps/api/tests/o5-open-surface-audit.test.ts`
- 压测原始 JSON：`docs/audits/agent-team-p3-02-acceptance-2026-12-31.json`
- 核对 JSON：`docs/audits/agent-team-p3-02-verify-2026-12-31.json`
- 压测摘要 Markdown：`docs/audits/agent-team-p3-02-acceptance-2026-12-31.md`
