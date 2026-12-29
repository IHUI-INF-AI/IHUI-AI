<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Qoder 号池中继运行手册（2026-12-04 落成）

> 一句话：把 qoder 账号池里的千问4（Qwen4-Max）与 MiniMax 变成项目自有的 OpenAI 兼容模型源，
> 供 ai-service 总管（推理链路）使用；进程全部纳入本机生产栈自愈。

## 架构（四层，自下而上）

| 层 | 进程 | 端口 | 职责 |
| --- | --- | --- | --- |
| SDK 桥 | `scripts/qoder-chat-bridge.mjs`（由网关按需 spawn） | 127.0.0.1:38999 | 用 qoder 桌面端自带的 Agent SDK 发对话（worker 自签名，设备令牌直用） |
| 号池网关 | `apps/api/scripts/pool-mini-gateway.ts`（tsx 运行） | 127.0.0.1:8813 | OpenAI 兼容 `/v1/chat/completions` + `/v1/models`，按「最久未用优先」自动切换号池账号 |
| AI 服务 | `apps/ai-service`（uvicorn） | 127.0.0.1:8803 | `ihui_relay` provider 指向 8813；总管 `MASTER_CHAT_MODEL=ihui_relay/qoder/qmodel_latest` |
| 总管工具链 | `app/services/conversation.py` 文本协议 | — | 模型输出 `<tool_call>{...}</tool_call>`，宿主解析执行并以文本回灌（桥不支持原生 tools） |

## 模型与实测成本（2026-12-04）

| 模型 id | SDK 模型 | 实测耗时 | 扣分 |
| --- | --- | --- | --- |
| `qoder/qmodel_latest` | Qwen4-Max | 11-15s | ≈8.66 |
| `qoder/mmodel_latest` | MiniMax-M4 | 11s | ≈3.48（便宜一半以上，适合批量/简单任务） |
| `qoder/qmodel_38max` / `qoder/qfmodel` | 未单独验证 | — | — |

## 兜底链（2026-12-04 立）

总管主模型 `ihui_relay/qoder/qmodel_latest` 已配专有 fallback 链（`app/main.py` lifespan）：
`qmodel_latest` → `ihui_relay/qoder/mmodel_latest`（号池内换便宜模型）→ `agnes/agnes-3.0-flash`（免费代理最后兜底）。
即千问4 超时/限流时，总管的"脑子"仍留在自己的号池里，不会一跳就变成不认识的模型。

## 端口速查

- 8801 Web / 8802 API / 8803 ai-service / 8813 号池网关 / 38999 SDK 桥
- 桥只在第一次 8813 请求时拉起；网关重启会先探测并回收孤儿桥（`reapStaleBridge`）。

## 自愈（谁在管）

- `IHUI-Prod-Stack-Watchdog`（计划任务，每 1/5 分钟）→ `deploy/local-prod/ensure-prod-stack.ps1`
  - 原有 8801/8802/8803；**2026-12-04 起纳入 8813**（检测端口不在就用 `scripts/pool-gw-hidden.vbs` 隐藏拉起，零弹窗）
- 堵点自愈实测：杀掉网关 → 15 秒内被拉回、裸测 12 秒出字（Qwen4-Max）。
- 桥不需要单独守护：网关按需 spawn + 孤儿回收。

## 号池运营

- 表：`ai_relay_account_pool`（provider_code='qoder'），16 个号。
- 关键列：`temp_unschedulable`（坏号摘除）、`shared_to_ops`（是否进运营池调度）、`last_used_at`（切号依据）。
- 网关默认只选运营池号（owner IS NULL 或 shared_to_ops=true）。个人号要参与调度先置 `shared_to_ops=true`。
- 查状态：`node apps/api/scripts/qoder-pool-status.mjs`
- 摘坏号：`node apps/api/scripts/qoder-pool-suspend-exhausted.mjs`
- 凭证明文导出（敏感）：`.ihui-agent/tmp/qoder_all_creds.py` → `qoder-all-creds.json`

## 已知故障与修法（踩过的坑）

1. **网关起不来：`Cannot find package .../zod/index.js`（ERR_MODULE_NOT_FOUND）**
   - 根因：pnpm 硬链接残缺（`.pnpm/zod@4.6.7/node_modules/zod` 只剩 4 个目录、无 package.json），
     一般是历史上某次 `pnpm install` 被中断留下的半成品。
   - 修：`cd C:\IHUI-AI; pnpm install --filter @ihui/api --frozen-lockfile --prefer-offline`
   - 补丁脚本：`node scripts/ops/patch-pnpm-junction-fallback.mjs --check|--apply`（本机已是补丁态）。

2. **ie. `relay egress blocked`（SSRF 守卫恒拦本机桥）**
   - 已在 `relay-egress-guard.ts` 加回环白名单；`.env` 需 `RELAY_EGRESS_ALLOW_LOOPBACK_PORTS=38999`。

3. **桥 `inflight` 卡满（4/4 不释放）**
   - 根因：SDK `runQuery` 不响应中止。已在桥内加硬超时闸（`REQUEST_TIMEOUT_MS`+3s 强制 504 并 release）。
   - 默认超时 90s；不要改回 180s。

4. **ai-service 一次对话拖 600s**
   - 根因：默认 30s 超时 + 2 次重试。已由 `provider_caps.py` 的 `ihui_relay` 条目覆盖（180s、0 重试）。
   - 网关侧桥不可达、桥侧账号耗尽时，请直接看 8813 日志。

5. **模型自介串台（回答"我是 Agnes-3.0-flash"）**
   - 根因：旧方案把工具轮整体切 agnes。已废弃；工具轮决策者必须是千问4 本身（文本协议）。

6. **号池同步（自有守护 `pool-local-agent`，每 2 分钟；原 IHUI-Pool-Sync 计划任务已退役）连续失败**
   - 踩过两次：
     - `pool-sync-hidden.vbs` 指向 `D:\caches\node-portable`（已被清理）→ 2026-12-04 改为系统 `C:\Program Files\nodejs\node.exe`；
     - `ssh.aizhs.top` 主机密钥变更（2026-11-29 之后）→ `known_hosts` 旧记录挡住，sync 全部"生产快照导出失败(退出码 255)"。
       处理：备份 `known_hosts` → `ssh-keygen -R ssh.aizhs.top` → `ssh -o StrictHostKeyChecking=accept-new ssh.aizhs.top 'echo ok'` 自动收录新 key。
       旧指纹（备份 `known_hosts.bak-20261204`）：ED25519 `SHA256:0f977g7/MdRbflXH27hBTY48hwfVd+4vZxt7lhGU22c`；
       新指纹：ED25519 `SHA256:ur1rSm+rZW4SL+3SIhJD1tQQs7BHxghNI5hTaMiMoSw`。
   - 验证：`tail C:\IHUI-AI\.tmp\pool-sync.log`，正常行 `sync ok 本地=77 生产=77 ... 失败推=0 失败拉=0`。

## 验收命令（照抄可跑）

```powershell
# 1) 端口全景
cmd /c "netstat -ano | findstr LISTENING | findstr /R "":8813 :8803 :38999"""

# 2) 网关裸测（约 12-15s，返回"接通"+Qwen4-Max）
& 'C:\IHUI-AI\apps\ai-service\.venv\Scripts\python.exe' 'C:\IHUI-AI\.ihui-agent\tmp\test_gw_direct.py'

# 3) 总管两场景（纯对话 + 工具轮，各 20-45s）
& 'C:\IHUI-AI\apps\ai-service\.venv\Scripts\python.exe' 'C:\IHUI-AI\.ihui-agent\tmp\test_master_chat.py'

# 4) 流式端点（验证 <tool_call> 标记不泄漏）
& 'C:\IHUI-AI\apps\ai-service\.venv\Scripts\python.exe' 'C:\IHUI-AI\.ihui-agent\tmp\test_master_stream.py'
```

## 环境变量（相关）

- `apps/api/.env`：`QODER_APP_DIR`、`QODER_BRIDGE_HOST=127.0.0.1`、`QODER_BRIDGE_PORT=38999`、`RELAY_EGRESS_ALLOW_LOOPBACK_PORTS=38999`
- `apps/ai-service/.env`：`MASTER_CHAT_MODEL=ihui_relay/qoder/qmodel_latest`；`LLM_PROVIDERS` 含 `ihui_relay|http://127.0.0.1:8813/v1|sk-...`（凭证明文，勿外传）
- 桥参数：`REQUEST_TIMEOUT_MS`（默认 90000）、`MAX_CONCURRENCY`（默认 4）

## 夜间补丁（2026-12-04 21:00-21:40）

- 签到同步 401 根因：ai-service 全局 JWTAuthMiddleware 先于路由生效，`/internal/checkin/` 下的请求没有用户 Bearer 一律 401（Authentication required），内部票永远到不了路由层。已在 `app/core/jwt_auth.py` 的 `_ALWAYS_PUBLIC` 放行 `/internal/checkin/`（该 router 六个端点首行全部 `_require_internal`，鉴权责任在路由层，fail-closed 不变）。修后重推 61 条 pending 清掉 56，qoder 16 号全部清空；剩 5 条 trae 的“未知错误”属另一问题（缺设备指纹，日志见 `Trae 号缺设备指纹,拒绝其签到`）。
- 签到总闸已开：`apps/ai-service/.env` 增加 `CHECKIN_CRON_ENABLED=true`，重启后注册 13 个 job（00:05/08:05/10:05 qoder 签到、11:00/12:30 qoder 补跑、08:10 积分快照等）。手动 pool-run 实测 200（qoder 侧回“活动未下发或已结束”，晚间属正常）。
- pool-run 寻址口径：body 里的 `uid` 是 identityKey（Qoder UID UUID），不是手机号；带 `poolAccountId` 最稳。`pool-status` 必须带 uid。
- 文本协议工具调用增强：千问4 偶尔输出 Anthropic 风格 XML（tool_call 内嵌 function=NAME 与 parameter=KEY 子标签），已加 `_TEXT_TOOL_CALL_XML_RE` 两路解析 + `_strip_all_tool_markup` 统一剥除 + 协议提示明确禁 XML；arguments 单键 JSON 自动展开。实测流式 stage 帧 tool_call/tool_result 正常、无标记泄漏。
- 网关日志：`pool-gw-hidden.vbs` 改走 `pool-gw.cmd`，node 输出落 `.ihui-agent/state/pool-gw.log`（此前无日志，崩溃不可见）。桥的孤儿回收日志同在此文件（`[qoder-bridge] ready pid=...`）。
- 网关死后手动拉起：`wscript //B C:\IHUI-AI\scripts\pool-gw-hidden.vbs`，约 10-15 秒后 `netstat | findstr :8813` 可见 LISTENING；watchdog 每 5 分钟兜底。
- 本地 8801 Web 当前是另一开发会话的 dev server（`.deploy.lock` mode=dev 持锁，watchdog 按设计不抢 8801）；prod `.next` 缺件需 `build-web-safely.ps1` 重构建才能恢复 prod 模式。总管对话的页面入口建议直接用线上站或桌面端薄壳。
### 夜间第二轮补丁（2026-12-04 22:00-22:20）

- 总管模型降级链：FallbackRouter 给 `ihui_relay/qoder/qmodel_latest` 配了专有链 `["ihui_relay/qoder/mmodel_latest"]`。千问4 全线失败（额度耗尽 / 上游 5xx / 桥断）时自动用同号池的 MiniMax-M4 兜底，不需要任何额外 key。实测：模拟主模型 502 后真实落到 mmodel_latest 并返回内容；正常路径不受影响。
- XML 变体二解析：千问4 还会输出无等号形态（function 名在标签内 + 压平的 parameter 序列，或 parameter 带 name=）。已加 `_TEXT_TOOL_CALL_XML2_RE`、`_TEXT_TOOL_PARAM_ANY_RE`、`_TEXT_TOOL_PARAM_PLAIN_RE`，四种形态单测全通过，剥除后正文为空。协议提示补了「工具名必须照抄清单，不得自造 Bash / 终端」的硬约束。
- 网关启动器：`pool-gw-hidden.vbs` 里的 `cmd` 改成绝对路径 `C:\Windows\System32\cmd.exe`（wscript 环境 PATH 不可靠）。验证链路 vbs → cmd → tsx → node 正常。
- 运维口径（重要）：重启 8803 不要手动 pythonw 起 —— ensure-prod-stack 的 dedupe 会把它判成「非契约 host 形态」并杀掉。唯一入口是 `deploy\local-prod\run-ai-prod.ps1` 或 `ensure-prod-stack.ps1`。
- 网关「起不动」的假象：8813 已有实例监听时，新实例 EADDRINUSE 后会静默 exit 0（pool-gw-boot.log 里 node_exit=0）。先 netstat 看端口，不要盲目重启。
- 测试用 session 要动态生成号：固定 session 会把历史的错误工具调用（如 Bash）带进上下文，模型会模仿自己上次的失败记录。

## 夜间第三轮补丁（2026-12-04 22:15-23:10）

这一轮的触发：总管 UI 上第二轮（工具结果回灌后）模型调用失败，一路查下去是四个叠加缺陷。

### 1) 网关流式半包把整个进程掀翻（已修，pool-mini-gateway.ts）

现象：号池网关收到流式请求，上游在首帧后掐断（undici `terminated`），catch 里 `json(res, 500, ...)`
在响应头已发出后再次 `writeHead` → `ERR_HTTP_HEADERS_SENT` 未捕获 → **node 进程直接退出**（boot 日志
`node_exit=3`）。12 个号池账号共用一个网关进程，网关一死全线 `Connection error`。

修法三处：

- `json()` 加幂等守卫：`res.headersSent || res.writableEnded` 时只 `end()` 不再写头；
- 流式 `reader.read()` 循环单独 try/catch：断流只 `console.warn('[pool-mini-gateway] 上游流式中断: ...')`
  并收尾，异常不再上抛；catch 块里已发头只收尾不追加 JSON；
- 进程级 `uncaughtException` / `unhandledRejection` / `server.on('clientError')` 兜底记日志，
  单个请求异常不再拖垮整条号池。

判据：直连流式测试（`test_gw_stream.py`）能收到 `上游流式中断: terminated` 警告且 `/healthz` 仍 200。

### 2) 号池模型（ihui_relay）彻底改走非流式（已修，conversation.py）

桥到 qoder 上游的 SSE 在首帧（空 role 帧）后必被掐断，真流式对它等于 100% 失败；非流式链路实测稳定。
`conversation.py` 的工具循环里：`tool_round_model` 以 `ihui_relay/` 开头时，即使调用方要逐字
（`on_token` 非空）也走 `llm_gateway.complete()` 非流式，拿到全文后**先剥工具标记**
（`_strip_all_tool_markup`，文本协议下正文里带 `<tool_call>` 块）再一次性交给 `on_token`。
前端照常按 token 帧渲染，只是不再逐字。其它 provider 保持真流式。

实测：总管流式 88.9 秒完成两轮工具（agent_registry 297ms + agent_ops 359ms），
模型 qmodel_latest，回答含"注册表 0 条 vs 工作台 126 个"的对比与下一步建议，无标记泄漏。

### 3) 桥反复崩：可观测 + 活性探针（已修，qoder-bridge-client.ts）

现象：桥进程（Electron 子进程）平均每 4 分钟死一次，`pool-gw.log` 里只见"发现孤儿桥…回收后重拉"，
**死因完全不可见**——stderr 只留在内存 `errTail`（12 行环形），ensure 失败才回放。

两处改动：

- stderr 原样落网关日志：`console.error('[qoder-bridge:stderr]', redactCredentialText(s).slice(0, 500))`；
- `ensureQoderBridge()` 在返回缓存端点前先 `GET /healthz`（1.2s 超时）：不通即
  `console.warn('[qoder-bridge] 健康探针失败,作废端点并重建')` → `endpoint = null` → 重拉。
  此前 `if (endpoint) return endpoint` 不验活，桥僵死/被杀后仍返回失效端点，请求全撞 `fetch failed`。

### 4) 网关启动必须脱离会话进程树（运维口径）

用 `& wscript //B scripts\pool-gw-hidden.vbs`（PowerShell 同步调用）起的网关，会在调用会话结束时
随进程树被回收——`pool-gw-boot.log` 只有 boot/cwd、没有 node_exit，8813 静默消失。
唯一正确起法：`Start-Process wscript.exe -ArgumentList '//B','C:\IHUI-AI\scripts\pool-gw-hidden.vbs' -WindowStyle Hidden`
（与 `ensure-prod-stack.ps1` 同款），或直接等 watchdog 那轮 tick。

### 5) PostgreSQL recovery 期间的全线假象（排障口径）

`ai-prod.err.log` 出现 `asyncpg.exceptions.CannotConnectNowError: the database system is in recovery mode`
时，ai-service 的 memory、agent_registry 等一切依赖 DB 的能力都会报
`All connection attempts failed` / `STORAGE_UNAVAILABLE`，**看起来像 ai-service 或 8802 挂了，其实是 PG 在重放 WAL**。
正确处置：轮询 `psql -c "select 1"` 等恢复（本次 10 秒），**不要**重启 ai-service 掩盖；
`Get-Service postgresql-x64-18` 显示 Running 不代表可连接。

### 本轮端口事故时间线（复盘用）

- 22:15:07 网关流式半包崩溃（node_exit=3），ai-service 降级链全部撞 500；
- 22:15-22:18 ai-service 因上游全挂 + PG recovery 报大量连接错误，进程后来退出；
- 22:17 watchdog 拉起 ai-service（ok）；22:22 watchdog 拉起 api（无输出，实际未起监听）；
- 22:21 手动 Start-Process 起网关（存活至今）；
- 22:27 手动起 8802（tsx 冷启动约 60 秒才 LISTENING，60 秒内别判死）；
- 22:50 前后 PG 进入 recovery，22:58 恢复。

## 夜间第四轮补丁（2026-12-04 23:00-23:40）：桥崩溃的三个真因

第三轮补上了观测，这一轮把桥"每几分钟死一次"的成因拆开，三个叠加：

### 1) 端口竞争（exit code=4）

`reapStaleBridge` 对旧桥 SIGTERM 后只固定等 1.5 秒就 spawn 新桥；Electron 退出远慢于 1.5 秒，
新桥 `server.on('error')` 收到 EADDRINUSE 直接 `process.exit(4)`。日志形态：
`桥进程退出 code=4 signal=null uptime=0s`。
修法：新增 `waitPortFree(port, 12000)`，用 `net.createServer().listen(port)` 轮询探测端口真正空闲
（400ms 一次，最多 12 秒）再 spawn。

### 2) 并发压垮 SDK worker（exit code=1）

4 路并发同时打桥，桥 ready 后 6-8 秒 `exit code=1`，4 个请求全 `fetch failed`。
修法两层：
- 桥侧 `QODER_BRIDGE_MAX_CONCURRENCY=1`（spawn 时默认注入，串行化 SDK 会话）；
- 网关侧全局并发闸 `POOL_GATEWAY_MAX_CONCURRENCY=2`（默认 2，多余请求在网关排队，
  而不是压到桥上）。

实测 4 路并发（修复后）：**4/4 成功**，严格排队，完成时刻 8.7 / 16.4 / 24.7 / 32.7 秒，
模型均 Qwen4-Max。修复前同一测试 0/4。

### 3) 空闲崩溃完全静默

旧代码 `proc.on('exit')` 只在有 ensure 在等 Promise 时才回放 errTail；空闲崩溃没有任何日志，
只剩"下次请求重拉"的假象。修法：exit 无条件 `console.warn`，带 code/signal/
`uptime=<秒>s`/stderr 尾部。

### 4) 网关连接级重试（fetch failed 不再一撞就死）

桥回收/重建的那几秒，请求会撞 `fetch failed` / `ECONNREFUSED` / `socket hang up` —— 连接级错误，
请求没到达模型、没花钱。网关按 1.8s / 3s / 7s 退避重试三次。
`terminated`（流式半包）**不在重试之列**：它已经花掉一次生成，重发等于双倍扣分，交 ai-service 降级链。

### 5) 成本口径（别被 credits 骗）

同一句"只回xx"，Qwen4 有的单扣 7.71 分、有的只扣 0.39 分 —— 差异来自账号倍率/新号首单，
**不是模型差价**。同账号同题对比才有意义：Qwen4-Max ≈7.7 分 / 8.7 秒，
MiniMax-M4 ≈3.45 分 / 8.1 秒（省 55%）。当前默认仍是 Qwen4，MiniMax 作降级位。

### 6) 实测基线（2026-12-04 23:35）

- 网关直连 qmodel："接通"，7.71 分，10 秒内；
- 网关 4 路并发：4/4，wall 32.8 秒；
- 总管流式（两轮工具）：26.5 秒，agent_registry 297ms，模型 qmodel_latest，无标记泄漏；
- 总管非流式：11.6 秒自我介绍 / 27 秒工具回答。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 夜间第五轮补丁（23:10-23:30）：dev server 崩溃与三服务恢复

### 事故时间线
- 23:09 另一会话 node 进程启动（run-start-dev 链路）。
- 23:11 web dev server（PID 25464）崩溃成僵尸，8801 掉线，浏览器显示"无法访问此网站"。
- 23:13 按官方入口 `pnpm run dev:safe` 重启 —— 失败：`Start-Process cmd /c pnpm` 的 PATH 不含沙箱 pnpm（本机 pnpm 只存在于豆包 sandbox_runtime 的 node 目录里，cmd 的系统 PATH 没有它），web/api 下载链路全部 `'pnpm' 不是内部或外部命令`。
- 23:15 run-start-dev 连锁把 api/ai-service 也重启，随后 web 因 pnpm 找不到 exit 1，三服务齐挂。
- 23:16 改用三个 prod 启动器（run-ai-prod / run-api-prod / run-web-prod）拉起。
- 23:20 8802/8803/8813 全部恢复；8801 由另一会话用 `next start`（.workbuddy 的 node 22.22.2）以 prod 模式恢复（pid 25020，监听 0.0.0.0:8801）。
- 23:22 全链路验证：非流式 13s（200/qmodel_latest）、流式 10s（6 帧、token 干净）、页面 200。

### 五条教训
1. **Start-Process cmd /c 起 pnpm 必失败**：本机 pnpm 只在 `C:\Users\Administrator\AppData\Local\Doubao\User Data\sandbox_runtime\bases\fa694f517e5995233c80a9a8db5212c2\node\` 里。要起 dev server 只能在 PowerShell（PATH 含沙箱）里直接 `pnpm run dev:safe`，或显式把沙箱 node 目录加进子进程 PATH。
2. **端口检测不能只匹配 `127.0.0.1:0`**：8801 监听 `0.0.0.0:0`，精确匹配会误报 DOWN。判活统一用「`:端口` + LISTENING」或直接 HTTP 探。
3. **dev 锁 mode=dev 时 watchdog 跳过 web**：dev server 崩了没有兜底，只能人工拉。`dev:safe` 的僵尸 PID 清理有效（25464 已 gone）。建议：watchdog 在 dev 锁下也探 8801，DOWN 时拉起 dev。
4. **8801 当前是 next start（prod 模式）跑无 BUILD_ID 的旧产物**：能服务但可复现性差；等另一会话 build 完成、锁释放后应重建再交付。
5. **ai-service 重启后 JWT 三通道全部通过**：证明 conversation.py 的 relay_no_stream 改动在新进程真实生效。

### 当前服务状态（23:25 实测）
8801 200（next start, pid 25020）/ 8802 200 / 8803 200 / 8813 200 / PG Running / watchdog Ready（每 6 分钟一轮，web 因 dev 锁跳过）。
