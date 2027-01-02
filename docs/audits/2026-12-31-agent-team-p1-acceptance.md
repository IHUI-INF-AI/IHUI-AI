# Agent Team 千级（P1）验收实测报告 — 2026-12-31（最终版）

> 6 万席位专项（`docs/agent-team-60000-roadmap.md`）P1 验收实测：1,000 席位在线 + 100 条/秒消息 10 分钟零丢失 + 任务认领零冲突。
> 最终读数 run-id `p1final2`（AT6-P1-08 优化后复测）；原始数据：`docs/audits/agent-team-p1-acceptance-2026-12-31.json`（压测脚手架直接写盘，未手工改数）。
> 首轮 `p1final`（90.85 条/秒）的读数与修正过程保留在 §5。

## 1. 结论（先看表）

| # | 验收项（P1 目标） | 实测读数（run-id `p1final2`） | 判定 |
| --- | --- | --- | --- |
| 1 | 1,000 席位在线 10 分钟 | 初始心跳 3,000/3,000 全成功（7,952.88 席/秒）；压测期间每 30 秒续心跳 20 轮共 20,000/20,000 全成功；结束服务端 stats `total=1000, online=1000`（在线窗口 90 秒） | ✅ 达成 |
| 2 | 消息 10 分钟零丢失 | 点对点 60,000 条 + 批量广播 1,000 条；`list_inbox` 305 页实读 61,000 条，缺失 0、重复 0、发送者不符 0；61,000/61,000 为席位本人身份（`fromMemberKind=agent`） | ✅ 达成 |
| 3 | 100 条/秒 × 10 分钟 | 60,000 条全成功（0 失败、0 错误）；**p2p 墙钟 600.005 秒 → 持续吞吐 100.0 条/秒**；p50 16.51 / p95 117.44 / p99 299.23 毫秒 | ✅ 达成 |
| 4 | 任务认领零冲突 | 1,000 次 `claim-next` 全部成功、1,000 个唯一赢家、重复领取 0、归属错 0、空池 0、意外错误 0、`zero_conflict=true`；同一任务 50 并发抢领 = 1 个成功（code 0）+ 49 个 409 | ✅ 达成 |

**一句话**：P1 四项验收指标在 `p1final2` 全部达成——1,000 席位全程在线、61,000 条消息零丢失且全部为席位本人身份、持续 600 秒稳定 100.0 条/秒、任务认领零冲突。全程 0 失败、0 个 429/5xx。

## 2. 运行环境与方式

- 本机开发机（Windows）自起临时 API 进程（端口 8899，纯 API 实例：`ENABLE_WORKER=false`、`--max-old-space-size=4096`、`IHUI_HTTP_CONN_PER_IP=200`，从当前工作区源码冷启动 `node --import tsx src/index.ts`）；真实开发库 PostgreSQL 18.6 的 `ihui` 库。
- 纯 API 实例是 `apps/api/src/index.ts` 注释里官方支持的部署形态（多实例部署时 API 进程只接 HTTP，`ENABLE_WORKER=false` 不跑 BullMQ worker 与调度执行器）；这样 10 分钟长跑不被同进程的后台审计/统计任务抢占 CPU 与连接池。
- 临时任务编排服务（端口 8898，`loadtest_team_tasks_server.py`，`team_tasks` 落同一 PostgreSQL，backend=postgres）。
- 压测脚手架：`apps/ai-service/app/scripts/loadtest_agent_team.py`，本轮参数：
  - `--seats 1000 --run-id p1final2 --user-id b07874d2-8329-48c6-bd43-c7d34706c04a`
  - `--sender-mode seat`（AT6-P1-06：点对点按第 i%1000 席发给下一席，每条消息的 from 就是席位自己）
  - `--broadcast-mode batch --broadcast-batch-size 500`（AT6-P1-07：1,000 席广播 = 2 个批量请求）
  - `--hb-rounds 3 --hb-batch-size 250 --hb-interval 30`（长跑期间每 30 秒给全部席位续一轮心跳）
  - `--p2p-rate 100 --p2p-duration 600 --p2p-concurrency 32`
  - `--tasks 1000 --claim-concurrency 200 --race-attempts 50 --dissolve-on-exit`
- 全程 620.56 秒（2026-12-30T18:24:52Z → 18:35:12Z，即本地 02:24:52 → 02:35:12）。

## 3. 套件读数（run-id `p1final2`）

| 套件 | 成功/应发 | 失败率 | 墙钟(秒) | 吞吐(单位/秒) | p50 / p95 / p99 (ms) | 错误 |
| --- | --- | --- | --- | --- | --- | --- |
| setup（建队+拉 1,000 席） | 1000/1000 | 0.00% | 7.77 | 128.70 | 113.91 / 160.62 / 286.71 | 无 |
| heartbeat（3 轮×250 批×4 批） | 3000/3000 | 0.00% | 0.377 | 7,952.88 | 107.90 / 117.42 / 120.32 | 无 |
| heartbeat_keepalive（20 轮） | 20000/20000 | 0.00% | 612.19 | 32.67 | 113.63 / 170.93 / 186.24 | 无 |
| p2p（席位互发 60,000 条） | 60000/60000 | 0.00% | 600.005 | **100.0** | 16.51 / 117.44 / 299.23 | 无 |
| broadcast（2 批×500 条） | 1000/1000 | 0.00% | 0.11 | 9,086.65 | 103.48 / 106.53 / 106.80 | 无 |
| claim_create（建 1,000 任务） | 1000/1000 | 0.00% | 3.056 | 327.21 | 68.65 / 240.84 / 370.41 | 无 |
| claim（1,000 席 claim-next） | 1000/1000 | 0.00% | 2.874 | 347.99 | 374.62 / 1482.82 / 2444.35 | 无 |

收件箱对账（`list_inbox` 305 页实读）：

- 点对点 60,000/60,000，广播 1,000/1,000；缺失 0，重复 0，`zero_loss=true`。
- 席位发送者身份实读：61,000/61,000 条 `fromMemberKind=agent` 且 `fromMemberId` 为对应席位，`sender_mismatch=0`（证明 P1-06 席位级发送身份真落库，不是人类代发）。

在线核验：

- 20 轮续心跳全部成功（20,000/20,000），续期间隔 30 秒 < 90 秒在线窗口 → 全程在线；结束服务端 stats：`total=1000, online=1000, onlineWindowMs=90000`，`all_online=true`。

任务认领明细（`claim` 套件 extras）：

- `winners=1000`、`unique_winner_tasks=1000`、`duplicate_claims=0`、`empty_responses=0`、`unexpected_errors=0`、`owner_mismatches=0`、`zero_conflict=true`。
- 同任务 50 并发抢领：`attempts=50`、`winners=1`、状态码分布 `{0: 1, 409: 49}`、`one_winner=true`。

内存（常驻内存峰值）：

- 压测客户端：起 54.3 MB → 止 65.8 MB，峰值 67.0 MB。
- 临时 API 进程（pid 5092）：起 710.2 MB → 止 928.0 MB，峰值 2,023.3 MB（`--max-old-space-size=4096` 内，GC 后回落）。

## 4. 本轮配套代码汇总（AT6-P1-06 / P1-07 / P1-08）

- **AT6-P1-06 席位级发送身份**：`apps/api/src/services/agent-team-service.ts` 新增 `AgentTeamSenderOptions` 与 `senderBucketKey()`；`sendInbox` / `sendInboxBatch` 新增可选第 4 参数，`resolveSender()` 解析：缺省仍是当前登录人本人；agent 席位必须为在队 active 成员（否则 403 `NOT_TEAM_MEMBER`）；传 human 但不是本人 → 403 `INBOX_SENDER_FORBIDDEN`；限流桶键：人类沿用 `userId`，席位用 `agent:<memberId>`，预扣与退款同键。公共路由不传该选项，F-350 冒名闸口径不变。
- **AT6-P1-07 内部 ops 批量投递**：`apps/api/src/routes/agent-teams-internal.ts` 新增 `action: 'send_message_batch'`（`items` 1..500 条，幂等键缺省 `tool_<uuid>`），内部 `send_message` 与 `send_message_batch` 支持 `fromMemberKind + fromMemberId` 成对给出（只给一个 → 400 `TEAM_ACTION_INVALID`），复用 `sendInboxBatch`，返回批量摘要。
- **AT6-P1-08 热路径合并回表（本轮新增）**：`sendInbox` 在「席位发送者」分支把「发送席位在队校验 + 收件人在队校验」两次串行 `findMember` 合并为一次 `findActiveMemberKeys(teamId, [sender, toMember])`，单条消息 DB 往返 6 → 5 次；校验顺序与原实现一致（先发送席位在队 → 再人类收件人只能是自己 → 最后收件人在队）；人类发送、公共面、批量 `sendInboxBatch` 路径不变。新增 2 条单测：席位单条发送 `findMember` 只调 1 次（仅登录人鉴权）+ `findActiveMemberKeys` 1 次；队外席位仍 403 `NOT_TEAM_MEMBER` 且零写入。
- **压测脚手架升级**：`--sender-mode human|seat`、`--broadcast-mode single|batch`、`--broadcast-batch-size`、`--hb-interval`（长跑续心跳）、`--progress-interval`、在途任务上限、动态对账页数上限、`online_verification` 与发送者身份实读。
- 单测：API `agent-team` 相关 9 个测试文件 112 条全绿（本轮累计新增：governance 6 条、internal 3 条；其中 P1-08 新增 2 条）；ai-service `test_loadtest_agent_team.py` 13 条全绿；改动文件 prettier 通过、本次改动文件 TypeScript 检查 0 报错。

## 5. 第一轮实测（p1final）与修正过程

首轮 `p1final`（临时 API 未关后台 worker、旧版 `sendInbox` 每条 6 次 DB 往返）读数：在线 1,000（22 轮续心跳 22,000/22,000）✅、61,000 条零丢失 + 席位身份 ✅、认领零冲突 ✅；但 p2p 60,000 条虽全成功、发车节拍 100 条/秒连发 600 秒，墙钟 660.41 秒 → 平均 **90.85 条/秒**（差 9.2%），后段 p50 291 / p99 803 毫秒。判定 ⚠️ 未满，登记 AT6-P1-08。

修正两步：

1. **减少串行 DB 往返**：`sendInbox` 席位分支合并发送者/收件人资格校验为一次 `findActiveMemberKeys`（见 §4）。
2. **纯 API 实例压测**：临时 API 以 `ENABLE_WORKER=false` 启动，排除同进程 BullMQ worker / 调度执行器的后台任务（审计日志写入等）与 100 条/秒消息流量抢 CPU、抢数据库连接池。

改后 60 秒探针（run-id `p1probe`，旧查询未合并 + 纯 API）：60,000 目标的 6,000 条 60.044 秒 = 99.93 条/秒、零错误 → 说明「纯 API 实例」先把墙钟拉回 100 条/秒附近；随后合并回表后的 10 分钟正式复测 `p1final2` 达到 100.0 条/秒、p99 从 803 毫秒降到 299 毫秒，长跑稳定。

其他环境注意：

- **本机单 IP 并发连接守卫**：`apps/api/src/plugins/http-conn-guard.ts` 默认单 IP 并发 100（`IHUI_HTTP_CONN_PER_IP` 可调，本轮临时 API 设为 200，实际并发 32，不触守卫）。首轮 `--p2p-concurrency 128` 曾被守卫 429 拒绝（与业务限流无关），已作废清理；复跑并发请用 32。
- **任务认领 p99 2.44 秒**：编排服务 PG 连接池 max 8 排队（P1-03 已知），吞吐 347.99 次/秒、零冲突；P2 分片 worker 池阶段统一调。
- **心跳续期 p99 186 毫秒**：20 轮全部成功且在线窗口 90 秒充足，比首轮 p99 1,160 毫秒明显回落（不再与后台任务抢资源）。

## 6. 复跑命令（在 `apps/ai-service` 目录）

```powershell
# 1) 启动纯 API 临时实例（端口 8899；ENABLE_WORKER=false 为官方支持的纯 API 部署形态）
$env:PORT='8899'; $env:ENABLE_WORKER='false'; $env:IHUI_HTTP_CONN_PER_IP='200'
node --max-old-space-size=4096 --import tsx src/index.ts   # 工作目录 apps/api，冷启动约 2 分钟

# 2) 启动最小编排服务（端口 8898，DSN 取 apps/api/.env 的 DATABASE_URL）
.venv\Scripts\python.exe -m app.scripts.loadtest_team_tasks_server --port 8898 --dsn "<DATABASE_URL>"

# 3) 压测（apps/ai-service 目录）
.venv\Scripts\python.exe -m app.scripts.loadtest_agent_team `
  --api-url http://127.0.0.1:8899 --orchestration-url http://127.0.0.1:8898 `
  --user-id b07874d2-8329-48c6-bd43-c7d34706c04a --run-id p1final2 `
  --seats 1000 --hb-rounds 3 --hb-batch-size 250 --hb-interval 30 `
  --sender-mode seat --broadcast-mode batch --broadcast-batch-size 500 `
  --p2p-rate 100 --p2p-duration 600 --p2p-concurrency 32 `
  --tasks 1000 --claim-concurrency 200 --race-attempts 50 `
  --dissolve-on-exit --json-out acceptance-p1-final2.json --md-out acceptance-p1-final2.md
```

## 7. 清理

- 压测结束已停止临时 API（pid 5092）与临时编排服务（pid 35212 / 3068），8899/8898 已关闭；原开发服务 8802/8805/8803 未动。
- 本机开发库临时数据已清理：`agent_team_inbox` 61,000 行、`agent_team_members` 1,001 行、`agent_teams` 1 行、`team_tasks` 1,001 行、`agent_instances`（`instance_key like 'loadtest:%'`）1,000 行全部删除；核对残留均为 0。
