<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 中转号池异常账号收口报告（2026-12-07 最终版）

## 结论

截至 2026-12-07 22:55，模型中转号池已完成本轮可执行范围内的收口：

- **55 个启用中转号，54 个 healthy，0 个 unknown，1 个 down（WorkBuddy 零额度）**。
- **10 个中转号停用**：均为上游额度/余额/鉴权终态，继续调度只会把 401/402 打到用户请求上。
- **7 个应用商店号独立保留**，不属于模型中转池，`unknown` 是正常状态。
- 当前表共 72 行，不是本轮早先的 86 行：巡检的跨池重复自愈按 `provider_code + uid` 合并了 **14 条同账号旧行**（保留最健康/最新凭据的幸存行），没有保留重复副本；这是代码既定行为，不是人工删库。

## 最终平台分布

| 平台 | 启用 | healthy | down/temp | 停用 | 说明 |
|---|---:|---:|---:|---:|---|
| CodeArts | 2 | 2 | 0 | 0 | 静态 AK/SK，不依赖客户端 |
| Cursor | 1 | 1 | 0 | 0 | 官方 refresh_token 已实测 200 |
| 豆包 | 10 | 10 | 0 | 0 | `9c80` 重复行已从同账号有效行克隆并复检通过 |
| Loomy | 2 | 2 | 0 | 2 | 2 个实弹 chat 200；2 个 402 余额不足已停用 |
| MiniMax | 0 | 0 | 0 | 2 | 唯一启用号实弹 chat 401，已停用 |
| Qoder | 15 | 15 | 0 | 1 | 便携 SDK + 桥恢复；1 个 credit limit |
| 小浣熊 | 3 | 3 | 0 | 0 | refresh_token 通道可用 |
| Trae | 17 | 17 | 0 | 0 | cookie 失效时用 access token 走 IDE 自证 |
| WorkBuddy | 5 | 4 | 1 | 2 | `ok502` 真实 0/360 积分；其余 4 个额度为正 |
| ZCode | 0 | 0 | 0 | 2 | billing 200 是假阳性，实弹 chat 401 |
| **合计** | **55** | **54** | **1** | **10** | 另有 7 个应用商店号 |

## 本轮真正修掉的问题

### 1. 巡检 worker 不跑：主控变量 + 蓝绿双实例

生产 API 的 `IHUI-API-GREEN` 和 `IHUI-API-BLUE` 两个 wrapper 都已补：

```powershell
$env:RELAY_POOL_WORKER_PRIMARY = 'true'
```

但随后发现 **blue 和 green 两个 API 进程同时运行**，blue 先拿到 PostgreSQL advisory lock `20261207/1`，green 只能 standby；green 还带着自己的后台 worker，形成重复实例。已停止 `IHUI-API-GREEN`，当前仅保留 `IHUI-API-BLUE`（Automatic）对外服务，`http://127.0.0.1:8842/health` 正常，`pg_locks` 中主控锁由 blue 持有。

这一步解决的是“转发正常但巡检没人跑”的假活状态；只改环境变量、不收敛双实例，仍会回到 standby。

### 2. Trae：cookie 401 不再直接判死

`trae-adapter.ts` 的 `checkHealth` 已改为：

- 有 cookie 时仍先试 `GetUserToken`；
- cookie 返回 401/403，但行内还有 access token 时，不再立即 `authFailed`，继续走 IDE 的 `model_list` / `ent_usage` 自证；
- 只有没有 access token 时，才保留原来的 cookie 判死结论。

生产与仓库同步修改：

- `D:\DevEnv\ihui-prod\apps\api\src\services\upstream-adapters\trae-adapter.ts`
- `D:\IHUI-AI\apps\api\src\services\upstream-adapters\trae-adapter.ts`

改后直接 import 生产源码实测 `#1`、Trae 号 A、Trae 号 B 均 `{"ok":true}`；17 个启用 Trae 已全部 healthy。

### 3. 豆包重复会话行 `9c80`

`9c80aead-2315-42ef-9b97-eb9c26540ac4` 是 同账号的重复会话行。第一次克隆时源行凭据未刷新，`account/info` 仍回 `error_code=13`；随后从同账号健康行 `1a19f01f-c9f7-447d-b3d1-a81a5d94e033` 重新克隆 `token_enc / cookies_enc / secrets_enc / device_id / machine_id` 并复检，返回 `{"ok":true}`。当前豆包 10/10 healthy。

### 4. ZCode：不要被 billing/balance 200 骗

把 4 个停用 ZCode 重新做 `checkHealth` 时，billing/balance 全部 200，但用同一张票直接打 chat：

- Trae 号 B：401「登录状态已过期」
- `zcode`：401「token expired or incorrect」
- `zcode:cn`（3 条中 2 条）：401「令牌已过期或验证不正确」

因此 4 个全部重新停用。**ZCode 的 billing/balance 只能证明套餐查询可用，不能证明对话票可用**，不能作为唯一健康判据。

### 5. Loomy / MiniMax：用实弹 chat 代替模型目录判活

- Loomy 2 个启用号 `qwen3.8-flash` 实弹均 200，回复“通”；第 3 个实弹 402「积分余额不足」，已停用。
- MiniMax 唯一启用号实弹 401 `authorized_error`，已停用。
- 这类平台如果只看模型目录，会把“能查目录、不能出话”判成 healthy；本轮用 chat 端点复核后再决定启用/停用。

### 6. WorkBuddy：`ok502` 是真实零额度

`ok502` 邮箱号行 `34a39782-1599-47e0-8c18-918ff4eff1ca` 当前：

- `0 / 360` credits，used `360`，ratio `1`，Free 套餐；
- 模型目录端点仍 200，但实际对话会 429/14018；
- 已设 `health_status=down`、`temp_unschedulable=true`、`unschedulableSource=manual`。

其余 4 个 WorkBuddy 额度：`1391/2000`、`3684/3684`、`2410/3855`、`2420/3917`，均 healthy。零成本无法补 0 积分，这是唯一一个“启用但不可调度”的真实额度边界，不是 token 刷新能修的。

## 无客户端运行：哪些能，哪些不能

### 能由服务端续期、无需本机客户端

- **Cursor**：官方 OAuth refresh_token，实测 200，不轮换 refresh_token。
- **Trae**：cookie 失效时 access token IDE 自证；refresh 走 `ExchangeToken`，必要时用 `/trae/api/v3/oauth/GetRefreshToken` 重签。
- **Qoder**：生产已放便携 SDK，桥自动预热，不需要 Qoder 桌面端。
- **小浣熊**：refresh_token 通道可用。
- **WorkBuddy**：服务端 refresh 端点可用；4 个有额度号不依赖客户端。
- **CodeArts 2 个**：静态 AK/SK，无 refresh，无到期。

`probeKeepAliveClientStates()` 在本机无客户端时实测返回：

```json
{"trae":false,"qoder":false,"minimax":false}
```

调度器据此允许服务端接管，不再因为“量不到客户端”而永久让位。

### 不能凭空续期、只能靠上游长期会话或重新授权

- **豆包 10 个**：适配器 `refreshTokenSupported:false`，没有服务端 refresh 端点；`account/info` 响应不带 `Set-Cookie`，读取不会延长会话。当前全部 healthy，但上游会话到期/注销后，代码无法凭空生成新 sessionid。
- **Loomy 2 个**：`refreshTokenSupported:false`，不透明会话票，无服务端 refresh。当前实弹 200，但属于长会话型。
- **ZCode / MiniMax / OpenCode / Qoder 额度号 / WorkBuddy 欠费号**：不是 refresh 逻辑问题，是上游 401/402/额度终态；零成本不能补余额，也不能用代码把已吊销的 grant 复活。

因此“正常到期自动续期不需要人、不需要客户端”已经做到；**“上游主动注销、改协议、封号、欠费也绝对永久”不是代码能保证的**。要跨过这个边界，只能换长期 API Key，或接受一次重新授权/充值。

## 复核 SQL

```sql
-- 模型中转池：当前应为 55 enabled / 54 healthy / 1 down / 10 disabled
select
  count(*) filter (where is_enabled) as enabled_relay,
  count(*) filter (where is_enabled and health_status = 'healthy') as healthy,
  count(*) filter (where is_enabled and health_status = 'unknown') as unknown,
  count(*) filter (where is_enabled and health_status = 'down') as down,
  count(*) filter (where is_enabled and temp_unschedulable) as temp_off,
  count(*) filter (where not is_enabled) as disabled_relay
from ai_relay_account_pool
where provider_code not in
  ('google-play','honor-store','huawei-agc','oppo-store','vivo-store','xiaomi-store','yyb-store');
```

本轮复核结果：`55 | 54 | 0 | 1 | 1 | 10`。

主控锁与生产健康：

```powershell
$env:PGPASSWORD='***'
& 'D:\DevEnv\runtimes\pgsql\bin\psql.exe' -w -h 127.0.0.1 -p 8810 -U ihui -d ihui_dev `
  -c "select pid,granted,classid,objid from pg_locks where locktype='advisory' and classid=20261207;"
(Invoke-WebRequest -Uri 'http://127.0.0.1:8842/health' -UseBasicParsing).Content
```

Qoder 桥端口是随机本地端口，不要写死；从 `qoder-chat-bridge` 进程命令行和 `netstat -ano` 查实际监听。

## 清理与边界

- 本轮临时探针脚本已从生产 `apps/api` 根目录删除，未留下 `refresh-one-test.mjs` 等文件。
- 没有创建数据库备份；所有状态写回均为直接更新，符合既有约束。
- 生产当前只保留 `IHUI-API-BLUE` 一个 API 进程；`IHUI-API-GREEN` 已停止（Manual），避免双 worker 和双后台任务。
- `WorkBuddy ok502` 仍是唯一启用但不可调度的号；`Loomy 2`、`豆包 10` 属于长会话型，无服务端 refresh；这两类边界不应再被“全绿”报表掩盖。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
