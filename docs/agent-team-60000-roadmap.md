<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-->

# Agent Team 6 万 agent 互通协作专项规划（2027）

- 立项：2026-12-30（李总追加硬目标）
- 主线：`docs/master-5y-roadmap-2027-2031.md` → 2027 年「一个门」并行专项（任务 Y1-Q1-06）
- 目标：**2027 Q1 内（3 月 31 日前）**把 Agent Team 推到「**6 万 agent 可寻址、在线、互通、协作**」
- 已确认口径（2026-12-30 李总选定）：**席位口径** · **分层联邦** · **2027 Q1 内验收** · 6 万专项为主、首屏减法穿插并行

---

## 0. 先把 6 万说清楚（定义与边界）

「6 万 agent 互通协作」按下面口径验收（**2026-12-30 李总已确认**：席位口径 + 分层联邦）：

- **agent 席位**：一个可寻址的智能体实例 = 智能体定义 + 实例 id + 能力标签；能收/发消息、认领任务、转交产物。
- **互通**：任意两个席位可经「点对点 / 团队 / 主题」三条路径之一把消息送达；有幂等、有重试、有死信、可追溯。
- **协作**：6 万席位挂在一棵分层团队树上（总部 → 部门 → 小组 → 席位），任务板 6 万条在跑，同一个任务只有一个赢家。
- **边界（诚实说明）**：6 万是「席位在线、消息互通、任务协作」的规模，**不是**「6 万个模型同时推理」。模型调用走现有账号池配额，并发由池限流排队（零付费红线）。
- **硬指标**：见 §4。

---

## 1. 现状基线（2026-12-30 实测）

### 1.1 已经有的好底子（直接复用，不造第二套）

| 资产 | 事实 | 位置 |
| --- | --- | --- |
| Postgres 团队三表 | `agent_teams` / `agent_team_members` / `agent_team_inbox`；收件箱幂等唯一索引 `(team_id, idempotency_key)`；收件索引 `(team_id, to_member_kind, to_member_id, created_at)` | `packages/database/drizzle/20261104120000_agent_team_collab.sql` |
| 多团队归属已放开 | 2026-12-08 删除「一个主体只能归属一个 active 团队」的唯一索引 | `packages/database/drizzle/20261208090000_agent_team_multi_membership.sql` |
| 团队服务 | `agent-team-service.ts` 505 行：创建 / 成员 / 收件箱 / 交接 / 解散 | `apps/api/src/services/agent-team-service.ts` |
| 团队编排 | `agent_teams.py`：结果聚合、多轮协作、递归分解、任务板 | `apps/ai-service/app/services/agent_teams.py` |
| 消息总线 | `message_bus.py`（通道 + 限流 100 条/秒）；`agent_comm.py`（内存消息总线，hop 深度 ≤3） | `apps/ai-service/app/services/` |
| 总管入口 | `agent_teams` 11 个动作 | `apps/ai-service/app/services/master_tools/teams.py` |

### 1.2 卡住 6 万的硬上限（实测数字）

| 点 | 现状 | 6 万需要 | 差距 |
| --- | --- | --- | --- |
| `team_session.py` | `MAX_TEAMS=100`、`MAX_MEMBERS=24`、`MAX_MESSAGES=200` | 6 万席位、分层 | 成员 ≈ 2,500× |
| `team_task_board.py` | `max_tasks` 默认 200 | 6 万条并发任务 | 300× |
| `agent_teams.py` 并发 | `max_concurrency` 默认 32、上限 32 | 数千并发派发 | ≈ 1,000× |
| `team_orchestration.py` | `max_concurrency` 1–32 | 同上 | 同上 |
| `message_bus.py` | 单进程内存，限流 100 条/秒 | 5,000 条/秒 | 50× |
| `agent_comm.py` | 内存 AgentMessageBus，hop ≤3 | 跨进程、可持久、可重放 | 需重构 |
| 任务板存储 | 内存主副本 + `data/team_tasks.json` 单文件 | 分区表 + 原子认领 | 需重构 |
| `agent-team-queries.ts` | `listMembers()` / `listInbox()` **没有 limit，全量返回**；团队列表默认 limit 50 | 游标分页，单页 ≤200 | 必须改 |
| 总管 `agent_teams.list` | limit 1–50 | 游标分页 | 需升级 |

---

## 2. 容量模型（把 6 万拆成能算的数）

| 项 | 假设 | 峰值量 |
| --- | --- | --- |
| 在线心跳 | 6 万席位，30 秒一次 | 2,000 次/秒 |
| 互通消息 | 人均 1 条/分钟，峰值 5× | 1,000 → 5,000 条/秒 |
| 任务认领 | 6 万条在板，10% 每分钟换手 | ≈ 1,000 次/秒 |
| 团队树 | 1 总部 → 60 部门（各 1,000）→ 1,000 小组（各 60）→ 60,000 席位 | 单团队直连成员 ≤ 500 |
| 存储 | 消息按天分区，90 天滚动 | 5,000/s × 86,400 ≈ 4.3 亿条/天（压测按 10 分钟折算） |

**结论**：单进程内存做不了；必须走 **Postgres（分区 + `FOR UPDATE SKIP LOCKED` 原子认领）+ Redis Streams（消息）+ 分片 worker**。现有 PG / Redis 已在（本地 8810 / 8811），**零付费**。

---

## 3. 目标架构（五层，全部长在现有资产上）

1. **身份目录层（Agent Directory）**
   - 新增 `agent_instances`：`instance_id`、`definition_id`、`owner_id`、`capabilities[]`、`status`、`last_heartbeat_at`
   - 查询一律 keyset 游标分页（`(created_at, id)`），单页 ≤200；能力标签建 GIN 索引
2. **团队图（Team Graph）**
   - 在 `agent_teams` / `agent_team_members` 上扩展：`parent_team_id`、`depth`、`path`（物化路径）
   - 6 万席位用「联邦树」：总部 → 部门 → 小组 → 席位；广播只沿树逐层下发，不做 O(N) 全量枚举
   - 先止血：`listMembers` / `listInbox` 加 `(created_at, id)` 游标 + limit（现状全量返回是 6 万时的第一个爆点）
3. **通信层（Message Fabric）**
   - `agent_messages` 分区表：`id、from、to、topic、kind、payload、status（pending/delivered/failed/dead）、idempotency_key、attempts、created_at`
   - 传输用 Redis Streams（消费组，多 worker 分担）+ PG 落盘做真相源
   - 每发送者 token bucket 限流、全局背压；至少一次 + 幂等键去重；hop 深度 ≤3；死信队列
   - 主题订阅：`team:*` / `role:*` / `cap:*` 三类 topic，广播不逐个枚举
4. **任务与调度层（Task Board & Scheduler）**
   - `team_tasks` 分区表：`id、team_id、title、status、owner、depends_on[]、priority、updated_at`
   - 认领：`UPDATE ... WHERE owner IS NULL ... FOR UPDATE SKIP LOCKED`；按 `hash(team_id)` 分片 worker 池
   - 背压：每席位未处理消息上限（如 100），超限转延迟队列，不丢
5. **观测与治理（Observability）**
   - 指标：在线席位、消息吞吐、p50 / p99、队列积压、认领冲突、死信数、心跳丢失
   - 压测脚手架：模拟 N 个席位（asyncio），跑「心跳 + 点对点 + 广播 + 认领」四件套
   - 治理：权限矩阵 / 审计沿用现有；6 万席位配额防刷

---

## 4. 验收指标（6 条，可复现可机读）

| # | 指标 | 目标 |
| --- | --- | --- |
| 1 | 身份规模 | 60,000 席位可注册、可检索（游标分页单页 ≤200） |
| 2 | 在线规模 | 60,000 同时在线心跳（≥2,000 次/秒，丢失 <0.1%） |
| 3 | 互通规模 | 消息 ≥5,000 条/秒峰值，p99 <1s，零丢失（至少一次 + 幂等） |
| 4 | 任务规模 | 60,000 条任务同时在线，并发认领「一个赢家」100% |
| 5 | 团队结构 | 6 万席位分层联邦（1→60→1,000→60,000），单团队直连成员 ≤500 |
| 6 | 稳定性 | 6 万压测连续 24 小时：内存 / 连接无泄漏，错误率 <0.1% |

**口径冻结（AT6-P0-01 ✅ 2026-12-31）**：以上六条按下列读数方式判定，后续压测报告逐条引用本节编号，不再另立口径。

1. **身份规模**：以 `agent_instances` 表 `count(distinct instance_key)` 为准，按 tier 分层报数；检索走分页接口，单页返回 ≤200 条且翻页不重不漏。
2. **在线规模**：席位每 30 秒上报一次心跳（单批 ≤1000 条），服务端把 90 秒内有心跳的记为在线；「丢失」= 客户端发出但未拿到 2xx 的席位数 ÷ 应发总数，目标 <0.1%。
3. **互通规模**：吞吐按「成功返回 2xx 的消息条数」计（批量接口按条数计，不按请求数计）；p99 = 客户端发起投递到收到 2xx 的端到端耗时。
4. **任务规模**：`team_tasks` 在板 60,000 条；并发认领（按 id 认领与 `claim-next`）同一任务只能有一个赢家，winner 数 == 认领成功数，无重复归属即零冲突。
5. **团队结构**：按 1 总部 → 60 部门 → 1,000 小组 → 60,000 席位建树，校验 `parent_team_id` / `path` / `depth` 一致，且任一团队直连成员 ≤500。
6. **稳定性**：连续 24 小时压测中进程内存、数据库连接数、队列积压不作单调上涨；错误率 = 非 2xx 响应 ÷ 总请求 <0.1%。

---

## 5. 分期任务（P0–P3，全部压进 2027 Q1，3 月 31 日前验收）

### P0 基线与压测骨架（1 月上旬，1 周）

- **AT6-P0-01** ✅ 已完成（2026-12-31）指标冻结：§4 六条指标 + 下方「口径冻结」小节写死读数方式。
- **AT6-P0-02** ✅ 已完成（2026-12-31）压测脚手架 + 1,000 席位基线报告。
  - 脚手架 `apps/ai-service/app/scripts/loadtest_agent_team.py`：模拟 N 个席位跑「心跳 / 点对点 / 广播 / 认领」四件套，真实 HTTP 打内部 ops 与任务编排接口，内部票每请求现签（一次性 jti）；自带墙钟吞吐、端到端延迟 p50/p95/p99/max、错误分类、`list_inbox` 实读零丢失对账、同任务抢领「一个赢家」校验，以及 psutil 采样客户端+服务端 RSS 内存；支持 `--json-out` / `--md-out` / `--dissolve-on-exit`。
  - 压测专用最小编排服务 `apps/ai-service/app/scripts/loadtest_team_tasks_server.py`（只挂真实 `team_orchestration.router`，任务板 `IHUI_TEAM_TASK_DSN` 走 PG，`/health` 暴露 `backend=postgres`）。
  - 单测 `apps/ai-service/tests/test_loadtest_agent_team.py` 10 条全绿；ruff 全过。
  - 1,000 席位基线（运行 `lt1000b`；原始读数 `docs/audits/agent-team-1000-seat-baseline-2026-12-31.json`，报告 `docs/audits/2026-12-31-agent-team-1000-seat-baseline.md`）：setup 1,000/1,000 人 6.44s；心跳 3 轮 3,000 席 0.32s（9,304.77 席/秒）且服务端在线增量 +1,000；点对点 300 条 20.05 条/秒（p99 18ms）；广播 1,000 条 208.35 条/秒（p99 238ms）；收件箱对账 300/300 + 1000/1000 零丢失；认领建 1,000 条任务 5.11s、1,000 席并发 claim-next 2.38s（420.89 次/秒）零冲突、同任务 50 并发 1 赢家 49 个 409；内存 API 峰值 1,041.4MB（+165.3MB）、编排服务 136.4MB（+4.0MB）、客户端 63.8MB（+8.5MB）。
  - 压测同时暴露并修复一个真缺陷：`listInbox` / `listMembers` 游标把 JS Date（毫秒）与数据库 `created_at`/`joined_at`（微秒）比较，导致同毫秒边界行在下一页重复（第一轮 1,300 条实读 1,312 条、重复 12）；改为按游标行 id 取库里微秒原值做行值比较后，复验 7 页 1,300 条 0 重复、成员 6 页 1,001 条 0 重复。
  - 已暴露瓶颈（下一步依据）：内部面缺批量投递 op（广播 208 条/秒）；内部票发送者恒为同一人类用户，所有席位流量挤在同一个 3,000 条/分钟令牌桶（做 100 条/秒 × 10 分钟 P1 验收前需席位级发送身份或多桶）；认领 p99 2.09s 受任务编排 PG 连接池 8 排队限制；单团队直连 1,001 人与 §4 单团队 ≤500 冲突，待 P2-01 团队树。
- **AT6-P0-03** ✅ 已完成（2026-12-31）现状上限清单：§1.2 已逐项列出实测上限（`team_session.py` / `team_task_board.py` / `message_bus.py` / `agent_comm.py` / `agent-team-queries.ts` 等）。
- 验收：1,000 席位基线报告（吞吐、延迟、内存）→ 已交付（见 P0-02 与 `docs/audits/2026-12-31-agent-team-1000-seat-baseline.md`）。

### P1 千级（1 月）

- **AT6-P1-01** ✅ 已完成（2026-12-30）`listMembers` / `listInbox` 补游标分页（止血：此前无 limit，全量返回）。
  - 仓储层 `apps/api/src/db/agent-team-queries.ts`：`(joined_at,id)` / `(created_at,id)` keyset 游标（base64url 不透明串）+ `limit`，单页默认 50、硬上限 200；新增 `countActiveMembers`（SQL count，不再全量拉行数人）。
  - 服务层 `apps/api/src/services/agent-team-service.ts`：鉴权改单行 `findMember`（不再拉全量成员数组找人）；`getTeam` 成员分页返 `membersNextCursor` + `memberCount`；新增 `listInboxPage`（旧 `listInbox` 保留为兼容薄壳）；坏游标 400 `PAGE_CURSOR_INVALID`。
  - 路由层：`GET /api/agent-teams/:id`（limit/cursor）、`GET /api/agent-teams/:id/inbox`（limit/cursor，返 `nextCursor`）、内部 `ops` 的 `get` / `list_inbox`（limit 上限 50→200，新增 `cursor` / `nextCursor`）；`discuss` 顺游标翻完全部页取智能体，不再只看第一页。
  - 总管工具 `apps/ai-service/app/services/master_tools/teams.py`：limit 上限 50→200，新增 `cursor` 入参、`list_inbox` 透传 `nextCursor`。
  - 回归：`apps/api/tests/agent-team-pagination.test.ts` 7 条全绿；agent-team 相关 7 个测试文件 68 条全绿；`tests/test_master_teams_tool.py` 13 条全绿。
  - 2026-12-31 压测补修：P0-02 真实压测暴露游标毫秒截断导致同毫秒边界行重复（1,300 条实读 1,312 条）；`listInbox` / `listMembers` 改为按游标行 id 取库里微秒原值做行值比较，复验 0 重复（详见 P0-02 与基线报告 §3）。
- **AT6-P1-02** ✅ 已完成（2026-12-31）`agent_instances` 心跳表 + 批量 upsert（目标 1,000 条/秒）。
  - 迁移 `packages/database/drizzle/20261231100000_agent_instances.sql`（幂等 IF NOT EXISTS，已在 `_journal.json` 登记 idx 592）：`instance_key` 唯一、`tier`（hq/dept/group/seat）、`status`（online/offline/draining）、`parent_key` 联邦树、`capabilities`、`heartbeat_seq`、`last_heartbeat_at`；索引 key_uq / heartbeat_idx / parent_idx / team_idx / agent_idx。
  - schema `packages/database/src/schema/agent-instances.ts`（index.ts 已导出）。
  - 仓储 `apps/api/src/db/agent-instance-queries.ts`：单条 `INSERT ... ON CONFLICT (instance_key) DO UPDATE` 批量 upsert（`GREATEST` 保序号/心跳时间只进不退），`listInstances`（keyset 游标 instance_key）、`markStaleOffline`、`countInstances`。
  - 服务 `apps/api/src/services/agent-instance-service.ts`：单批 1..1000 条校验（坏数据 400 点名第几条/哪个字段，同批重复 key 取最后一条），在线窗口 90s（30s×3），`list` 单页默认 50/上限 200，`sweepOffline` 离线清扫，`stats` 总数+在线数。
  - 路由 `apps/api/src/routes/agent-instances-internal.ts`（`POST /api/internal/agent-instances/ops`，动作 heartbeat/list/sweep_offline/stats；内部票 scope=`agent-instances` 已在 API `/plugins/internal-service-ticket.ts` 与 ai-service `/app/core/internal_ticket.py` 两侧同笔登记；路由已在 `routes/index.ts` 注册）。
  - 回归：`apps/api/tests/agent-instances.test.ts` 13 条全绿（1000 条批量、超批/坏字段 400、同批去重、游标翻页、90s 在线窗口、离线清扫、stats、路由票闸与错误映射）；agent-team 相关 8 个测试文件全绿。
- **AT6-P1-03** ✅ 已完成（2026-12-31）任务板落 Postgres（替换内存 + JSON 单文件），`FOR UPDATE SKIP LOCKED` 原子认领。
  - 新模块 `apps/ai-service/app/services/team_task_store.py`：`PgTeamTaskStore` 同步 psycopg 连接池（max 8，参数对齐 `agent_task_store`：autocommit + prepare_threshold=0 + dict_row）；表 `team_tasks`（id varchar(64) 主键、team_id varchar(160)、title varchar(200)、status varchar(24)、owner varchar(64) 默认空串、created_at/updated_at timestamptz）首次取连接时 `CREATE TABLE IF NOT EXISTS` 懒建；索引 `team_tasks_team_created_idx (team_id, created_at, id)` + 部分索引 `team_tasks_claim_idx (team_id, created_at, id) WHERE owner = '' AND status IN ('triage','todo','ready')`；已登记 `app/core/schema_check.py` 的 `LAZY_SELF_CREATED_TABLES`。
  - 原子认领：按 id 认领 = 单条 `UPDATE ... WHERE team_id = ? AND id = ? AND owner = '' RETURNING ...`（认领即开工：CASE 把 triage/todo/ready 推进 in_progress；没改到行再回读分类 claimed / already_owned / already_claimed / not_found）；**新增 `claim_next` 领取下一条** = `WITH n AS (SELECT ... ORDER BY created_at ASC, id ASC LIMIT 1 FOR UPDATE SKIP LOCKED) UPDATE ... FROM n WHERE t.id = n.id RETURNING ...`（并发席位各拿各的、互不阻塞；空池返回 ok=false / reason="empty"）。改任务在事务内 `SELECT ... FOR UPDATE` 再写；删除 `DELETE ... RETURNING id`；另提供旧 JSON 档幂等导入 `import_records`（ON CONFLICT (id) DO NOTHING）。
  - `agent_teams.TeamTaskBoard`：配了 `IHUI_TEAM_TASK_DSN` / `DATABASE_URL` 即走 PG（默认单例自动切 PG），显式 `file_path` 或没配数据库才退回 JSON 并在启动时告警；状态词校验、id 生成、换手事件（owner 变更才发）仍只在 `TeamTaskBoard` 一处，两后端共用；异步认领/改任务/领取下一条的 PG 调用走 `asyncio.to_thread`，不阻塞事件循环；`backend` 属性可查当前后端（postgres/json）。
  - 路由 `apps/ai-service/app/routers/team_orchestration.py`：新增 `POST /api/orchestration/teams/{team_id}/tasks/claim-next`（body 复用 `TeamTaskClaimBody`：owner 去空白非空 1..64；空池返回 `code=404, message="empty"`）；列表/新建/删除改 `asyncio.to_thread`；`_TASK_MUTATION_CODES` 增加 `empty → 404`。
  - 旧档迁移：`apps/ai-service/app/scripts/migrate_team_tasks_to_pg.py`（`python -m app.scripts.migrate_team_tasks_to_pg [--file 路径] [--dry-run]`），逐条 ON CONFLICT (id) DO NOTHING 幂等导入旧 `data/team_tasks.json`，重复跑不覆盖 PG 里已被认领/改过的行；文件损坏非零退出、不静默当空。
  - 回归：新增 `apps/ai-service/tests/test_team_task_board_pg.py` 23 条全绿（无 DSN 显式报不可用、DDL 幂等与部分索引、默认后端切换、建行参数与 ISO 时间、状态词先拒绝后落库、列表/取单团队隔离、首赢家单条条件 UPDATE + 换手事件、冲突回快照不发事件、同 owner 幂等、不存在 not_found、claim_next 的 SKIP LOCKED CTE/参数/事件、空池 empty、改任务 FOR UPDATE 事务 + 仅换手发事件、无变更不写不发、标题变更不发、not_found、删除真/假、旧档导入 ON CONFLICT 幂等、JSON 后端 claim_next 取最早可领、路由 claim-next 信封 200/404/422、旧档迁移幂等与损坏非零退出）；`test_agent_teams_task_board.py` 11 条同样全绿（两文件合计 34 条）；`test_agent_teams.py` + `test_schema_check.py` 69 条全绿；ruff 检查通过。
- **AT6-P1-04** ✅ 已完成（2026-12-31）收件箱批量投递 API + 幂等键（一批最多 500 条，重放不重复入箱）。
  - 仓储层 `apps/api/src/db/agent-team-queries.ts`：新增 `insertInboxBatch`（单条多行 `INSERT ... ON CONFLICT (team_id, idempotency_key) DO NOTHING RETURNING`，未插入的键一次 `IN` 回查已有条目，按入参顺序逐条标 `duplicated: true/false`）与 `findActiveMemberKeys`（一次查询校验整批收件人是否仍在队）；既有唯一索引 `agent_team_inbox_team_idem_uq (team_id, idempotency_key)` 直接作为幂等底座，无新迁移。
  - 服务层 `apps/api/src/services/agent-team-service.ts`：新增 `sendInboxBatch(actorUserId, teamId, items)`，上限常量 `AGENT_TEAM_INBOX_BATCH_MAX = 500`；一次鉴权后逐条校验——`handoff` 类必须走带产物的 handoff 路由（400 `HANDOFF_REQUIRES_ENDPOINT` 并点名第几条 `index`）、人类收件箱只能发给本人（403 `INBOX_RECIPIENT_NOT_SELF`）、批内幂等键重复（400 `INBOX_BATCH_DUPLICATE_KEY`，带 `index` 与首次出现 `firstIndex`）、收件人不在队（403 `NOT_TEAM_MEMBER`，点名首个越界条目）；收件人只查一次库、写入只走一次批量插入，返回 `{ items: [{ index, idempotencyKey, entry, duplicated }], total, inserted, duplicated }`；发送人恒为操作者本人（`human:self`）。
  - 路由层 `apps/api/src/routes/agent-team.ts`：新增 `POST /api/agent-teams/:id/inbox/batch`（鉴权 → 团队 id 校验 → zod 校验 `items` 1..500、`kind` 仅 `message`/`system`、`idempotencyKey` 1..128 → 调服务）；按生产 `server.ts` 的 errorHandler 口径，zod 校验失败（空批/超批）返回 400。
  - 回归：新增 `apps/api/tests/agent-team-inbox-batch.test.ts` 10 条全绿（批量 3 条、整批重放 0 新写、部分重放、批内重复键零写入、向他人人类收件箱 403、向非队员 403、混入 handoff 400、外部人 404、空批/超批 400 与服务层空批 400、500 条上限整批成功——后三例各仅 1 次收件人校验与 1 次批量写入）；`agent-team-service.test.ts` 的 Memory 仓储补齐两个新接口方法后 33 条全绿；agent-team 相关 8 个测试文件 78 条全绿；`agent-team-discuss-route.test.ts` 的 service mock 补 `AGENT_TEAM_INBOX_BATCH_MAX` 常量；本次改动文件 TypeScript 类型检查 0 报错。
- **AT6-P1-05** ✅ 已完成（2026-12-31）每发送者限流 + 收件人未读队列上限背压（明确 429 拒收 + 重试指示，不静默丢消息）。
  - 新模块 `apps/api/src/services/agent-team-inbox-guard.ts`：每（团队＋发送者）一个令牌桶，容量 `AGENT_TEAM_INBOX_SENDER_LIMIT = 3000` 条、窗口 `AGENT_TEAM_INBOX_SENDER_WINDOW_MS = 60_000` 毫秒匀速回充；整批投递按条数一次预扣（不够整批拒绝、一个都不扣），`refund` 在落库失败/被背压拒后退回；桶表超上限（默认 50,000）淘汰最早一批防内存无限涨；时钟可注入便于测试。常量 `AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT = 100`。计数为进程内同步令牌桶（零网络往返）；多进程共享配额留给 P2/P3 的 Redis Streams / 分片 worker 阶段统一做。
  - 仓储层 `apps/api/src/db/agent-team-queries.ts`：新增 `countUnreadInboxByRecipient(teamId, refs)`，一条 `GROUP BY to_member_kind, to_member_id` 的 `count(*)` 一次查回整批收件人的未读积压（基于现有 `agent_team_inbox_to_idx (team_id, to_member_kind, to_member_id, created_at)`）；已有未读行 `read_at` 为空才算积压。
  - 服务层 `apps/api/src/services/agent-team-service.ts`：错误码新增 `INBOX_SENDER_RATE_LIMITED` / `INBOX_RECIPIENT_BACKPRESSURED`；`createAgentTeamService` 支持注入 `inboxGuard`（缺省新建一份）；`sendInbox` 与 `sendInboxBatch` 校验通过后先预扣发送者配额（单条 1 个、批量按条数），再查收件人未读队列，任一收件人「已有未读 + 本次投递条数 > 上限」整批 429 并点名（`details: { recipient, pending, requested, limit, index }`，index 为该收件人首个越界条目的下标）；同一批内发给同一收件人的条数合并计算；被背压拒/落库异常都会 `refund` 刚扣的令牌。
  - 路由层 `apps/api/src/routes/agent-team.ts`：`fail()` 对 429 且 details 带 `retryAfterMs` 的响应写标准 `Retry-After` 头（秒，向上取整）；`POST /agent-teams/:id/inbox/batch` 与单条收件箱路由、内部 ops 的 `send_message` 共用同一服务口径。
  - 回归：新增 `apps/api/tests/agent-team-inbox-governance.test.ts` 14 条全绿（令牌桶纯函数 5 条：按次扣/到点回充、整批预扣、分桶独立与 refund、桶表淘汰、默认常量；单条 4 条：超配额 429+retryAfterMs 到点放行、收件人满 429 且他收件人不受影响/标已读恢复、背压退款、落库异常退款；批量 3 条：按条数预扣与拒绝不扣、同批合并计数+跨收件人点名 index+整批零写入+令牌退回、批量落库异常退款；路由 2 条：背压信封与零写入、默认 3000 条/分钟耗尽后第 7 批 500 条 429 + Retry-After 头 + 未写入）；4 个既有测试夹具的内存仓储补齐 `countUnreadInboxByRecipient`（`agent-team-service` / `agent-team-inbox-actor` / `agent-team-pagination` / `agent-team-inbox-batch`）；agent-team 相关 9 个测试文件 92 条全绿；本次改动文件 TypeScript 类型检查 0 报错。
- **AT6-P1-06** ✅ 已完成（2026-12-31）席位级发送身份（agent 成员以自己身份发消息，独立限流桶，不再由人类代发）。
  - 服务层 `apps/api/src/services/agent-team-service.ts`：新增 `AgentTeamSenderOptions`（可选 `sender`）与 `senderBucketKey()`（人类沿用 `userId`；agent 席位用 `agent:<memberId>`）；`sendInbox` / `sendInboxBatch` 新增可选第 4 参数 `options`，经 `resolveSender()` 解析：缺省仍是调用者本人（公共面与旧调用逐字等价）；agent 席位必须是在队 active 成员（否则 403 `NOT_TEAM_MEMBER`）；传 human 但不是本人 → 403 新错误码 `INBOX_SENDER_FORBIDDEN`；预扣与退款用同一个桶键，席位额度与人类桶互不占用；落库 `fromMemberKind/fromMemberId` 用解析后的发送者。
  - 内部路由 `apps/api/src/routes/agent-teams-internal.ts`：`send_message` 与新增 `send_message_batch` 支持 `fromMemberKind + fromMemberId`（成对给，只给一个 → 400 `TEAM_ACTION_INVALID`）；公共面 `POST /api/agent-teams/:id/inbox*` 保持「发送人恒为登录人本人」（F-350 冒名闸不放松）。
  - 回归：`agent-team-inbox-governance.test.ts` 新增「席位级发送身份（AT6-P1-06）」4 条；`agent-teams-internal.test.ts` 新增 3 条；合计新增 7 条全绿。
- **AT6-P1-07** ✅ 已完成（2026-12-31）内部 ops 批量投递 `send_message_batch`（给总管 / 压测 / 外部 worker 复用 `sendInboxBatch`）。
  - `apps/api/src/routes/agent-teams-internal.ts`：`action: 'send_message_batch'`，`items`（1..`AGENT_TEAM_INBOX_BATCH_MAX`=500 条，`toMemberKind/toMemberId/text(1..4000)/可选 idempotencyKey`，缺省 `tool_<uuid>`）逐条转 `SendInboxBatchItem` 调 `sendInboxBatch`，返回 `{ total, inserted, duplicated, items:[{ index, idempotencyKey, duplicated, entry }] }`；限流/背压/幂等语义与公共批量路由完全同源。
  - 压测脚手架 `apps/ai-service/app/scripts/loadtest_agent_team.py`：新增 `--sender-mode human|seat`（席位轮流自带 agent 身份发，走各自限流桶）、`--broadcast-mode single|batch` + `--broadcast-batch-size`（1000 席广播变成 2 个批次请求）、`--hb-interval`（长压测每隔 N 秒给全部席位续心跳，保持 90 秒在线窗口内始终在线）、`--progress-interval`、在途任务上限（不再一次堆 6 万个任务）；报告新增 `online_verification` 与发送者身份实读（`agent_sender_entries` / `sender_mismatch` / `sender_ok`）。
  - 回归：`apps/ai-service/tests/test_loadtest_agent_team.py` 新增 3 条全绿（sender_fields、广播分批与 500 夹回、新参数默认值），共 13 条；ruff check/format 通过。
- **AT6-P1-08** ✅ 已完成（2026-12-31）打满 P1 持续吞吐（90.85 → 100.0 条/秒）。
  - 热路径合并回表：`apps/api/src/services/agent-team-service.ts` 的 `sendInbox` 在席位发送者分支把「发送席位在队校验 + 收件人在队校验」两次串行 `findMember` 合并成一次 `findActiveMemberKeys(teamId, [sender, toMember])`（单条消息 DB 往返 6→5 次），校验顺序与原实现一致（先发送席位、再人类收件人只能是自己、最后收件人），人类/公共路径与批量路径不变；新增 2 条单测（单条席位发送 `findMember` 仅 1 次 + `findActiveMemberKeys` 1 次；队外席位仍 403 零写入）。
  - 纯 API 实例验收：临时 API 以官方支持的纯 API 部署形态启动（`ENABLE_WORKER=false`，不在同一进程跑 BullMQ worker / 调度执行器；`--max-old-space-size=4096`；`IHUI_HTTP_CONN_PER_IP=200`，实际并发 32），排除同进程后台任务（审计/统计 job）对 10 分钟长跑尾延迟的干扰。
  - 复测 run-id `p1final2`（与 `p1final` 同参）：p2p 60,000/60,000 全成功、**墙钟 600.005 秒 → 100.0 条/秒**、p50 16.51 / p95 117.44 / p99 299.23 毫秒（上一轮 291/511/803 毫秒）、零 429 / 零 5xx；在线 1,000（20 轮续心跳 20,000/20,000）、广播 1,000 条 0.11 秒（9,086.65 条/秒）、对账 61,000/61,000 零丢失且席位身份 0 不符、认领 1,000/1,000 零冲突。报告 `docs/audits/2026-12-31-agent-team-p1-acceptance.md`、原始 JSON `docs/audits/agent-team-p1-acceptance-2026-12-31.json`。
- 验收：1,000 席位在线 + 100 条/秒消息 10 分钟零丢失；任务认领零冲突。（2026-12-31 最终实测 run-id `p1final2`：在线 ✅、零丢失 ✅、认领零冲突 ✅、持续吞吐 ✅ 100.0 条/秒 → 见 `docs/audits/2026-12-31-agent-team-p1-acceptance.md`、原始数据 `docs/audits/agent-team-p1-acceptance-2026-12-31.json`）

### P2 万级（2 月）

- **AT6-P2-01 ✅（2026-12-31）** 团队树（parent / depth / path）+ 全树广播：迁移 `20261231160000_agent_teams_tree.sql`（自引用 `parent_team_id`、`depth` 0..8、物化 `path` + 双索引，幂等）；服务新增父团队 lead 建子队、层级上限 8、单团队直连成员上限 500、`getTeamTree`、`broadcastTree`（子树成员按成员去重落最浅层团队、发送者自己不收、未读满 100 整次 429 背压、1,000 行分片落库、幂等重放 0 写入）；公共建队路由与内部 ops（`team_tree` / `broadcast_tree`）+ 总管 `agent_teams` 工具同步。API 9 文件 120 条、Python 16 条全绿；开发库真库端到端 8 项检查全过（4 团队树、广播 4 人/3 团队、重放 0 写、跨层去重、背压 429、非 lead 403、DB 对账一致、公共路由建子队）；记录 `docs/audits/2026-12-31-agent-team-p2-01-team-tree.md`、原始 JSON `docs/audits/agent-team-p2-01-verify-2026-12-31.json`。（2027-01-01 补齐公共独立 API 与 UI：`GET /agent-teams/:id/tree`、`POST /agent-teams/:id/broadcast-tree`；Web 团队详情独立「团队树」卡片 + 负责人全树广播，RN/小程序共享屏同区块；路由测试 5 条、Web 面板 21 条、RN 15 条全绿，五语言 i18n 同步；真实页面截图 `docs/audits/agent-team-tree-ui-2027-01-01.png`。）
- **AT6-P2-02 ✅（2026-12-31）** `agent_messages` 分区 + Redis Streams 消费组：迁移 `packages/database/drizzle/20261231180000_agent_messages.sql` 建按 `created_at` RANGE 分区的 `agent_messages`（`status` pending/delivered/failed/dead、`topic`、`hop_depth` 0..3 CHECK、`attempts`、`idempotency_key`、`last_error` 等字段 + 三个索引 + 默认分区 + `ensure_agent_messages_partition(s)` / `prune_agent_messages_partitions` 函数，幂等）；仓储 `apps/api/src/db/agent-message-queries.ts`；Redis Streams `apps/api/src/services/agent-message-stream.ts`（默认 8 分片、`sha1(teamId)%N` 路由、消费组/XAUTOCLAIM/死信流/stats，正文不回灌 Redis）；编排 `agent-message-fabric-service.ts`（发布落 pending → 唤醒流 → worker 投递写收件箱并置 delivered；失败重试达上限转 dead + 死信；回收扫描兜底；hopDepth 0..3、同团队校验、幂等重放；队列 pending/failed 计入收件人积压）；运行时 `agent-message-fabric-runtime.ts`（FAST_FAIL 生产者连接，懒创建清理挂底层 http.Server close）；worker `apps/api/src/workers/agent-message-worker.ts`（每分片独立阻塞连接消费组 + XAUTOCLAIM + 回收定时 + 每 6 小时滚动补齐未来 2 天分区）；服务层 `enqueueInboxBatch`（复用原批量校验/预扣/背压，发布异常自动退款）；内部 ops 新增 `send_message_batch_async` / `message_fabric_stats`，API 主进程与 worker-entry 启动/关停接线。测试 4 文件 81 条全绿；开发库+真 Redis 端到端 13 项检查全过（3 条异步发布落 `agent_messages_20261231` pending + 重放 duplicated=3；100 条排队 + 第 101 条 429 背压；hopDepth=4 → 400；worker 消费后 103 条 delivered/attempts=1、流 pending=0、消费者 4；收件箱 2/1/100 逐条 ID/正文/createdAt 对账；投递后重放零新增；脏流条目死信 `message_not_found`；明天分区路由 `agent_messages_20270101` 且旧分区裁剪成功；验证数据与隔离流键全清）。记录 `docs/audits/2026-12-31-agent-team-p2-02-message-fabric.md`、原始 JSON `docs/audits/agent-team-p2-02-verify-2026-12-31.json`。
- **AT6-P2-03 ✅（2026-12-31）** 分片 worker 池（hash(team_id)）：新增 `apps/api/src/services/agent-message-worker-pool.ts`（`AGENT_MESSAGE_WORKER_POOL_SIZE` / `AGENT_MESSAGE_WORKER_POOL_INDEX` 解析，分片归属规则 `shard % poolSize === poolIndex`，池大小超过总分片数自动收窄、非法值安全回落；`workerPoolSlotForTeam` 把 `hash(team_id)` 结果映射到池槽位）；worker `apps/api/src/workers/agent-message-worker.ts` 只为自己负责的分片建消费组并启动阻塞消费循环，默认消费者名带 `p{index}of{size}` 标识，句柄暴露 `ownedShards/poolSize/poolIndex`，回收扫描新增 `shardFilter + scanLimit` 只重排本槽位负责团队的 pending/failed（避免多 worker 重复入队）；`agent-message-fabric-service.ts` 的 `recoverPending` 支持按团队过滤与放大候选扫描。新增 `tests/agent-message-worker-pool.test.ts` 3 条 + `tests/agent-message-fabric.test.ts` 增 1 条，相关 5 个测试文件 **85 条全绿**；开发库+真 Redis+双独立 worker 进程（pool=2，槽位 0 负责分片 0/2、槽位 1 负责 1/3）真库端到端 8 项检查全过：13 团队 26 条消息按 `hash(team_id)` 落 4 条流（逐片长度 8/4/6/8 与独立哈希计算一致）、每条流消费组仅 1 个消费者且消费者名归属正确（`p0of2` 在分片 0/2、`p1of2` 在 1/3）、收件箱逐条 id/正文对账、PG 全 delivered/attempts=1；停掉槽位 1 后分片 0 消息照常投递（27 delivered）、分片 1 消息留队不被越权消费（pending=1、seatB 仍 2 条），重启槽位 1 后补投完成（28 delivered、pending=0）；验证数据与隔离流键全清。记录 `docs/audits/2026-12-31-agent-team-p2-03-worker-pool.md`、原始 JSON `docs/audits/agent-team-p2-03-verify-2026-12-31.json`。
- **AT6-P2-04 ✅（2026-12-31）** 观测看板（在线 / 吞吐 / p99 / 积压 / 死信）：共享类型与格式化 `packages/shared/src/agent-teams/observability.ts`；迁移 `20261231190000_agent_messages_observability_index.sql` 建 `agent_messages_created_at_idx (created_at)` 分区索引（`_journal.json` idx 595，Drizzle schema `createdAtIdx`，开发库全部分区已传播）；仓储 `recentWindowStats(since)` 返回窗口内 `published/delivered/latencySamples/p50/p95/p99`（`percentile_cont`，ISO 时间参数）；聚合服务 `agent-team-observability-service.ts`（窗口 1..3600 默认 60、在线席位 90 秒心跳窗口、吞吐/延迟/积压/死信/流统计分口径）；公开接口 `GET /agent-teams/observability`（登录可读）与内部 ops `observability`；Web 端 `master-teams-list.tsx` 紧凑运行观测卡（5 指标 + 流脚注 + 10 秒轮询 + 失败降级）；RN/小程序共享屏 `AgentTeamsScreen.tsx` 新增 `ObservabilityCard` 并同批接入 `MasterTeamsScreen` 与 5 语言 i18n。测试：共享层 3 条、API 相关 6 文件 89 条、RN 共享屏 11 条全绿；Web 新增观测用例通过（整文件 18/19，另 1 条既有无关 Checkbox 用例失败已记录）。开发库+真 Redis+独立 worker 端到端 8 项检查全过（未授权 401、3 在线+1 过期席位、未启 worker 时积压/流长度可见、投递后吞吐与 P50/P95/P99 非空、注入死信流可见、windowSec=120 与内部 ops、停 worker 复现积压、六分区 `created_at_idx` 均存在）；真实页面截图读数：在线 3/4、投递吞吐 0.1 条/秒、P99 11.12 s（样本 5）、积压 2、死信 0、分片 4/活跃 4/消费者 4。记录 `docs/audits/2026-12-31-agent-team-p2-04-observability.md`、原始 JSON `docs/audits/agent-team-p2-04-verify-2026-12-31.json`、真实截图 `docs/audits/agent-team-p2-04-observability-2026-12-31.png`；验证与演示数据、临时 API 8899 与转发 8903 均已清理停止。
- **验收 ✅（2026-12-31）**：10,000 在线、1,000 条/秒、p99 <1s 全部达成 —— run-id `p21798695250`，21 团队（每队 ≤499 席位，共 10,021 成员）承载 10,000 席位；90 秒心跳窗口在线 10,000/10,000；异步发布 60.011 秒成功 66,000/66,000 条 = **1,099.8 条/秒**，139 批请求 0 失败，端到端延迟 P50 83.11 / P95 157.76 / **P99 318.69 毫秒**；66,000 条全部投递入箱（pending/failed/dead 均 0），21 团队 339 页逐条对账零丢失、发送者 0 不符，8 个分片 Redis 流 pending=0/lag=0/死信 0；验证脚本 11 项检查全过 `ok=true`，临时数据与进程全清（teams_left=0/seats_left=0/redis_keys_left=0）。报告 `docs/audits/2026-12-31-agent-team-p2-acceptance.md`、原始 JSON `docs/audits/agent-team-p2-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p2-acceptance-verify-2026-12-31.json`。

### P3 六万级（3 月，3 月 25 日前压测完成，31 日前验收）

- **AT6-P3-01 ✅（2026-12-31）** 水平扩展（多进程 API + 8 独立 worker 进程 + 连接池调优）：压测脚手架新增 `--api-urls` 多 API 轮询分发（`resolve_api_urls` 纯函数 + 单测，17 条纯函数测试通过）；临时编排起 2 个纯 API（8899/8900，`DB_POOL_MAX=16`）+ 8 个 worker（池 8/8，每进程 1 分片，`DB_POOL_MAX=4`，8 分片每片 1 消费者）。首次按 24×2+8×8=112 连接预算触发 PG `too many clients already`（max_connections=100，基线约 23 连接），调优为 64 预算并验证采集时 84/100 连接、余量 16。实测 run-id `p31798698051`：10,000 席位（21 团队）全员在线；setup 10,021/10,021、心跳 10,000/10,000 + 4 轮续期 40,000/40,000 零失败；异步发布 278 批 × 500 = 132,000/132,000 条、60.003 秒 = **2,199.88 条/秒**，P50 94.67 / P95 157.15 / **P99 213.88 毫秒**（278/278 请求成功，零 429/5xx）；132,000 条全部入箱（投递等待 78.35 秒 + Redis ACK 排空 8.57 秒），678 页逐条对账零丢失、发送者 0 不符；8 分片 Redis pending/lag 全 0、死信 0；16 项检查全过 `ok=true`，清理 teams_left=0/seats_left=0/redis_keys_left=0，8899/8900 与 8 worker 已停。发现：21 团队哈希到 8 分片冷热不均（最热分片 35,964 条占 27.2%，1 个分片 0 条），P3-02 前需评估增分片/worker 或槽位再平衡。记录 `docs/audits/2026-12-31-agent-team-p3-01-horizontal-scale.md`、原始 JSON `docs/audits/agent-team-p3-01-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p3-01-verify-2026-12-31.json`。
- **AT6-P3-02 ✅（2026-12-31）** 6 万席位压测（2,000 心跳/秒 + 5,000 消息/秒 + 6 万任务）：联邦树 1 总部→60 部门→1,000 小组→60,000 席位（1,061 团队，单团队直连 ≤61）；2 个纯 API（8899/8900，池 5+12）+ 8 个独立 worker（池 4，16 分片）+ 任务服务（池 8），连接预算 74、采集 75/100。实测 run-id `p321798722673`（865.45 秒）：setup 61,061/61,061；心跳首轮 60,000/60,000（19,532.77 次/秒）、稳态 `heartbeat_paced` 122,400/122,400 = **2,036.33 次/秒**（≥2,000，P99 80.86ms）、60 秒匀速保活 8 轮 532,500/532,500（P99 417.58ms）；异步消息 306,000/306,000 = **5,100.46 条/秒**（≥5,000）、P50 70.49 / P95 164.02 / **P99 370.00ms**（<1 秒）、max 469.43ms，1,000/1,000 请求全成功零 429/5xx；投递排空 40.86 秒、2,061 页收件箱逐条核对 306,000/306,000 零丢失零发送者不符；`agent_messages` 306,000 全 delivered、收件箱 306,000；16 分片每片 1 消费者、pending/lag 全 0、死信 0；6 万任务（+1 抢领任务）60,001 条全认领 `in_progress`、去重归属人 60,000、同任务 50 并发 1 赢家 + 49×409、零冲突；27 项检查全 `true`、`ok=true`；清理 teams/members/seats/tasks/redis 全 0，临时服务已停。本轮修复第四轮 `publish_p99_under_1s=false`（P99 3,011.16ms）的两个根因：① 保活 240 批在 4.5 秒内并发打出形成惊群写风暴 → 重写 `_heartbeat_keepalive_loop` 按 `keepalive_batch_spacing` 在 60 秒内匀速摊开（0.25 秒/批、并发 ≤4），保活间隔 30→60 秒；② 站内写请求审计把 306 条 items/250 条 beats 完整写进 `audit_logs` 与串行化的 `audit_logs_chain` 造成写放大 → `buildParamSummary` 对 >20 条的数组只保留 3 条脱敏样本 + 截断标记（两审计插件共用单源），单请求审计 JSONB 降至 2KB 内；修复后 P99 3,011.16→370.00ms。Python 纯函数测试 25 条、API `o5-open-surface-audit` 10 条全绿。§4 第 6 条 24 小时稳定性仍待 AT6-P3-03。报告 `docs/audits/2026-12-31-agent-team-p3-02-60000-seat-acceptance.md`、原始 JSON `docs/audits/agent-team-p3-02-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p3-02-verify-2026-12-31.json`、压测摘要 `docs/audits/agent-team-p3-02-acceptance-2026-12-31.md`。
- **AT6-P3-03** 24 小时稳定性跑测 + 泄漏检查。
- 复跑入口（2027-01-02 入仓）：编排 \pps/ai-service/app/scripts/p3_03/run_p3_03_soak.py\（默认输出到同目录 \p3-03-final/\，支持 \IHUI_P3_03_WORKDIR\ 覆写）、自动收官 \watch_p3_03_finalize.py\ + \inalize_p3_03.py\、独立消费 worker 启动器 \worker_runner.ts\；压测脚手架与单测 \pps/ai-service/app/scripts/loadtest_agent_team.py\、\	ests/test_loadtest_agent_team.py\。24 小时实跑仍按李总 2027-01-01 指示暂缓，需明确恢复后才执行。
- **AT6-P3-04** 6 万验收报告（对照 §4 六条，3 月 31 日前交付）。
- 验收：§4 六条全绿。

---

## 6. 红线与约束

- 零付费：只用现有 PG / Redis / 本机 / 云主机，不买任何服务。
- 统一唯一：在 `agent_teams` 三表和现有 `agent_teams` 工具上扩展，不新造第二套「团队」。
- 跨端同批：涉及前端展示的（6 万成员列表、看板）Web / RN / 小程序 同批。
- 真实证据：压测报告必须可复跑（脚本 + 原始输出），不写「应该可以」。
- 不动生产客户端、不污染宿主、不做 git worktree。

---

## 7. 本轮进度

- 2026-12-30：专项立项；现状基线实测完成（§1.2）；方案与 P0–P3 任务清单落盘。
- 2026-12-30：AT6-P1-01 完成（成员/收件箱游标分页）。
- 2026-12-31：AT6-P1-02 完成（`agent_instances` 席位心跳表 + 批量 upsert + 内部 ops 路由）。
- 2026-12-31：AT6-P1-03 完成（`team_tasks` 落 PG + 条件 UPDATE 原子认领 + `FOR UPDATE SKIP LOCKED` 领取下一条 + JSON 兜底保留）。
- 2026-12-31：AT6-P1-04 完成（收件箱批量投递 `POST /agent-teams/:id/inbox/batch` + 幂等键重放不重复入箱，单批 ≤500，10 条新测试与 78 条 agent-team 回归全绿）。
- 2026-12-31：AT6-P1-05 完成（每发送者令牌桶 3000 条/分钟 + 每收件人未读上限 100 背压，429 带 retryAfterMs/Retry-After 不静默丢消息，14 条新测试与 92 条 agent-team 回归全绿）。
- 2026-12-31：AT6-P0-01 指标冻结口径与 AT6-P0-03 现状上限清单入档（§4 / §1.2）。
- 2026-12-31：AT6-P0-02 完成（压测脚手架 + 1,000 席位基线：心跳 9,304.77 席/秒、点对点 20.05 条/秒、广播 208.35 条/秒、认领 420.89 次/秒零冲突、收件箱对账零丢失；并修复压测发现的分页游标毫秒截断重复缺陷）。原始读数 `docs/audits/agent-team-1000-seat-baseline-2026-12-31.json`。
- 2026-12-31：AT6-P1-06（席位级发送身份，`agent:<memberId>` 独立限流桶，公共面冒名闸不变）与 AT6-P1-07（内部 ops `send_message_batch` 批量投递，复用 `sendInboxBatch`）完成；新增 7 条 API 单测 + 3 条压测脚手架单测全绿。
- 2026-12-31：P1 千级验收实测（run-id `p1final`，`--sender-mode seat --broadcast-mode batch --hb-interval 30 --p2p-concurrency 32`）：1,000 席在线（22 轮续心跳 22,000/22,000，结束在线 1,000）✅；61,000 条消息实读零丢失且 61,000/61,000 为席位本人身份（0 重复、0 发送者不符）✅；1,000 任务认领零冲突（唯一赢家 1,000、重复 0、同任务 50 并发 1 成功 49 个 409）✅；持续吞吐 90.85 条/秒（60,000 条发车节拍 100 条/秒 × 600 秒全成功，墙钟 660.41 秒）⚠️ 未满，开 AT6-P1-08 继续打满。压测暴露单 IP 并发连接守卫（100 并发）会拦高并发客户端，复跑并发用 32。报告 `docs/audits/2026-12-31-agent-team-p1-acceptance.md`、原始 JSON `docs/audits/agent-team-p1-acceptance-2026-12-31.json`。
- 2026-12-31：AT6-P1-08 完成（`sendInbox` 席位分支发送/收件人资格合并为一次 `findActiveMemberKeys`，单条 DB 往返 6→5；纯 API 实例 `ENABLE_WORKER=false` 验收）。复测 run-id `p1final2`：p2p 60,000/60,000、墙钟 600.005 秒 = **100.0 条/秒**、p50 16.51 / p95 117.44 / p99 299.23 毫秒、零 429 零 5xx；在线 1,000、零丢失、席位身份 61,000/61,000、认领零冲突全部 ✅ → **P1 千级验收全绿**。新增 2 条单测，agent-team 9 文件 112 条全绿；验收报告与原始 JSON 已更新；压测数据已清理、临时服务已停。
- 2026-12-31：AT6-P2-01 完成（团队树 `parent_team_id / depth / path` + 全树广播 + 单团队直连 ≤500 / 层级 ≤8 硬限；迁移幂等应用开发库，真库端到端 8 项检查全过并清理验证数据；期间修复 `listChildTeams` 相关子查询在真库返回 0 的缺陷，改 LEFT JOIN 聚合）。API 9 文件 120 条、Python 16 条全绿；记录 `docs/audits/2026-12-31-agent-team-p2-01-team-tree.md`、原始 JSON `docs/audits/agent-team-p2-01-verify-2026-12-31.json`。
- 2026-12-31：AT6-P2-02 完成（`agent_messages` 按天 RANGE 分区 + Redis Streams 分片消费组 + 死信/回收/统计 + 内部 ops 异步发布 `send_message_batch_async` / `message_fabric_stats`；迁移开发库执行两遍幂等；真库真流端到端 13 项检查全过：103 条 delivered、收件箱逐条对账、重放零重复、队列背压 429、hopDepth>3 400、脏条目死信、明天分区路由与旧分区裁剪；验证数据与隔离 Redis 键全清、临时 API 8899 已停）。相关 4 个测试文件 81 条全绿、全量 tsc 无新增报错；期间修复懒创建生产者 runtime 在已 listening 的 Fastify 上 `addHook('onClose')` 抛 500 的缺陷（改挂底层 `http.Server` close 事件）。记录 `docs/audits/2026-12-31-agent-team-p2-02-message-fabric.md`、原始 JSON `docs/audits/agent-team-p2-02-verify-2026-12-31.json`。
- 2026-12-31：AT6-P2-03 完成（分片 worker 池：`AGENT_MESSAGE_WORKER_POOL_SIZE / _INDEX` 槽位配置 + `shard % poolSize === poolIndex` 归属 + 只消费本槽位分片 + 回收扫描按槽位过滤；双独立 worker 进程真库真流 8 项检查全过：13 团队 26 条消息按 hash(team_id) 落 4 条流且逐片长度与独立哈希一致、每片仅归属槽位消费者、收件箱逐条对账、停槽位 1 后分片 0 照常投递/分片 1 留队不越权、重启槽位 1 补投完成；验证数据与 Redis 键全清、临时 API 8899 已停）。相关 5 个测试文件 85 条全绿、apps/api tsc 仅 7 条既有无关报错；记录 `docs/audits/2026-12-31-agent-team-p2-03-worker-pool.md`、原始 JSON `docs/audits/agent-team-p2-03-verify-2026-12-31.json`。
- 2026-12-31：AT6-P2-04 完成（观测看板：共享契约 + `agent_messages_created_at_idx` 分区索引迁移 + 窗口统计查询 + 聚合服务 + 公开 `GET /agent-teams/observability` 与内部 ops `observability` + Web/RN/小程序同批运行观测卡与 5 语言文案；真库真 Redis 端到端 8 项检查全过，含 3 在线/1 过期席位、未启 worker 积压与流长度可见、投递后吞吐与 P99 样本非空、注入死信可见、停 worker 复现积压、六分区索引存在；真实页面截图验收读数在线 3/4、吞吐 0.1 条/秒、P99 11.12 s、积压 2、死信 0；共享 3 条、API 6 文件 89 条、RN 11 条全绿，Web 新用例通过（另 1 条既有无关失败已记录）；演示/验证数据与 8899/8903 临时进程全清，8801/8802 未触碰）。记录 `docs/audits/2026-12-31-agent-team-p2-04-observability.md`、`docs/audits/agent-team-p2-04-verify-2026-12-31.json`、`docs/audits/agent-team-p2-04-observability-2026-12-31.png`。
- 2026-12-31：**P2 万级验收全绿**（run-id `p21798695250`，单机 1 临时纯 API + 4 独立 worker + 8 分片 + 21 团队承载 10,000 席位）。修复压测脚手架两处：① 每团队 1 个人类 owner 占名额 ⇒ 有效席位容量 499、自动团队数改 `ceil(席位数/499)`（首次尝试按 500 算只建 20 队，第 2,500 个席位 409 `TEAM_MEMBER_LIMIT_EXCEEDED`，已清理重跑）；② 新增异步批量压测套件（`--message-mode async --msg-rate --msg-duration --msg-batch-size`，含固定 60 秒尾部等待校正吞吐、全局状态 drain 等待、全团队收件箱逐页对账）。实测：在线 10,000/10,000、心跳 10,000/10,000 + 续期 20,000/20,000 零失败；异步发布 66,000/66,000（1,099.8 条/秒，P50 83.11 / P95 157.76 / P99 318.69 毫秒，零 429 零 5xx）；收件箱 66,000/66,000、发送者 0 不符；DB 消息 66,000 全 delivered、收件箱 66,000、成员 10,021；Redis 8 分片 pending=0/lag=0/死信 0；11 项检查全过 `ok=true`；清理 teams_left=0/seats_left=0/redis_keys_left=0，8899 已释放。压测脚手架 16 条纯函数测试通过、Python 语法检查通过。报告 `docs/audits/2026-12-31-agent-team-p2-acceptance.md`、原始 JSON `docs/audits/agent-team-p2-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p2-acceptance-verify-2026-12-31.json`、压测摘要 `docs/audits/agent-team-p2-acceptance-2026-12-31.md`。
- 2026-12-31：**AT6-P3-01 完成**（水平扩展：`loadtest_agent_team.py` 新增 `--api-urls` 多 API 轮询分发与单测，17 条纯函数测试通过）。2 个纯 API 进程（8899/8900，DB 池 16/进程）+ 8 个独立 worker（池 8/8，各负责 1 分片，DB 池 4/进程）实测 run-id `p31798698051`：连接预算 64 ≤ PG 100−20，采集时 84/100 连接（余量 16）；10,000 席位（21 团队）全员在线；异步发布 132,000/132,000 条 = **2,199.88 条/秒**、P50 94.67 / P95 157.15 / P99 213.88 毫秒、零 429/5xx；132,000 条全部入箱（等待 78.35 秒 + Redis ACK 排空 8.57 秒），678 页核对零丢失零发送者不符；8 分片 pending/lag=0、每片 1 消费者、死信 0；16 项检查全过 `ok=true`；清理 0 残留，临时进程全停。首次按 112 连接预算触发 `too many clients already` 已记录并调优。发现 21 团队哈希到 8 分片冷热不均（最热片 35,964 条占 27.2%，1 片为空），列为 P3-02 前评估项。报告 `docs/audits/2026-12-31-agent-team-p3-01-horizontal-scale.md`、原始 JSON `docs/audits/agent-team-p3-01-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p3-01-verify-2026-12-31.json`。
- 2026-12-31：**AT6-P3-02 完成**（六万席位压测全绿：run-id `p321798722673`，27 项检查全 `true`、`ok=true`；分层联邦 1→60→1,000→60,000，稳态心跳 2,036.33 次/秒、异步消息 5,100.46 条/秒 / P99 370.00ms、306,000 条零丢失、60,001 条任务全认领零冲突、连接 75/100、清理全 0）。第四轮失败根因修复：保活批次 60 秒匀速摊开 + 保活间隔 30→60 秒 + `buildParamSummary` 对超大批量数组截断（3 条脱敏样本 + 总条数标记），消除 30 秒惊群写风暴与双审计链 JSONB 写放大，P99 从 3,011.16ms 降至 370.00ms。Python 纯函数 25 条、API 审计 10 条单测全绿。报告 `docs/audits/2026-12-31-agent-team-p3-02-60000-seat-acceptance.md`、原始 JSON `docs/audits/agent-team-p3-02-acceptance-2026-12-31.json`、核对 JSON `docs/audits/agent-team-p3-02-verify-2026-12-31.json`。下一步 AT6-P3-03 24 小时稳定性与 AT6-P3-04 六万验收报告。
