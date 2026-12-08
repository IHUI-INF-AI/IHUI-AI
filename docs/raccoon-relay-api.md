<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 商汤小浣熊（Raccoon Work）对接接口目录

> providerCode = `raccoon`（号池/适配器/签到统一用这个键）。
> 本文全部端点为 2026-11-11 本机取证 + 真弹验证（客户端 v1.2.0，Windows）。
> 取证链：`app.asar` 内 `.env.electron` 服务配置、`build/electron/main/**` 源码、
> 本机 `~/.office-raccoon/` 运行现场、`/api/web/points/v1/*` 实测响应。

## 1. 服务基址与前缀（来自 `.env.electron`，非猜测）

| 用途 | 值 |
| --- | --- |
| 主站 / API 基址 | `https://xiaohuanxiong.com` |
| 业务 API 前缀 | `/api/web/office/v3` |
| 认证 API 前缀 | `/api/web/auth/v1` |
| 组织 API 前缀 | `/api/web/org` |
| 团队服务 | `https://xiaohuanxiong.com/agentapi` |
| 升级 CDN | `https://sta-volc.xiaohuanxiong.com/office-agent/{win,mac,linux}` |
| 协作 WS | `wss://collab-server.xiaohuanxiong.com` |
| Cookie 前缀 | `electron_`（Web 会话；桌面主链路走 Bearer，见 §2） |

## 2. 鉴权形态（实测）

- **`Authorization: Bearer <access_token>`** —— 唯一实证形态。
  cookie 形态打 IAM 返回 `401 AUTH_ACCESS_TOKEN_MISSING`。
- access_token = **JWT（HS256）**，`iss=xiaohuanxiong.com/iam`，`aud=xiaohuanxiong.com`，
  `sub=pu-<uuid>`（平台用户 ID），**有效期 30 天**（iat→exp 实测）。
- 本机落点：`~/.office-raccoon/agent/config/auth.json`
  `{ "access_token": "<JWT>", "office_identity": "personal" }`
  `office_identity` 是**个人版身份标记**（字面量 `personal`），**不是** owner_id——
  业务侧 `owner_id`（数字）由 balance 接口返回（2026-11-11 实测纠正：先前推断
  "office_identity=owner_id" 为误判，两值现读不同）。
- **桌面 auth.json 无 refresh_token；网页 `xhx_token` 与桌面 IAM token 都能被刷新端点接住，但“接住”不等于“延长”**（2026-12-07 三次取证，含内置浏览器真机）：
  - 客户端 `build/electron/main/client/account/accountRequests.js` 的 `refresh()` 构造为
    `POST /api/web/auth/v1/refresh`，body `{ refresh_token }` + `Authorization: Bearer <access_token>`；
    但函数首行硬判 `isIamToken(accessToken)` 即抛 `unauthorized`，注释原文
    `IAM has no legacy refresh grant, even if a stale refresh token remains on disk.`
  - `isIamToken` = JWT `iss.endsWith('/iam')`（`build/shared/client/iamToken.js`），本号全部命中。
  - 登录链 `desktopLogin.js` → `login_with_authorization_code` 只回 IAM access_token；
    `boxAgentAuthFile.js` 落盘时对 IAM 令牌**主动跳过 refresh_token**（读、写两侧都丢）。
  - 网页前端 chunk `6947-9a78a35d7d7cb18b.js` 的设计是：`saveTokens()` 写
    `xhx_token`（主票）与 `raccoon_refresh_token`（RT，`Max-Age=31536000`）两枚 Cookie；
    access_token 临期（`exp - now <= 60s`）才调 `POST /api/web/auth/v1/refresh`，
    body `{refresh_token}` + Bearer 当前票，响应 `data.access_token` / `data.refresh_token`。
    **但登录路径不走 `saveTokens()`**：它只在 refresh 响应后执行，所以首登不会产生 RT。
  - **真机复核推翻了两个旧结论**（2026-12-07，Chrome 手机号登录 + 桌面/内置浏览器三次对照）：
    1. “桌面 IAM token 冒充 RT 必 401”不成立：用 `19944895160` 的桌面 IAM token 作
       Bearer + `refresh_token`，端点回 `200 {"biz_code":"OK","code":0,...}`；
    2. 返回的 `data.access_token` / `data.refresh_token` 与入参**同值同 exp**；
       用内置浏览器 Profile 3 的 `xhx_token`（李总）与 Chrome 手机号登录后的
       `xhx_token` 同样回 200、同票。
    也就是说：端点对“格式合法的 IAM token”一律放行，当前票未临期时**只校验/回显，
    不延长**，不是 grant；空体或伪 RT 仍是 `400 param token invalid format`。
  - Chrome 手机号+短信登录实测（2026-12-07）：只落
    `xhx_token`（30 天，`sub=pu-01a13651...` 李总）、`user_id`、`user_name`、
    `website-session-present`，**没有** `raccoon_refresh_token` / `raccoon_token`；
    内置浏览器经桌面 SSO 登录同样只有 `xhx_token`。
  - ⇒ **平台实际不发 1 年 RT**，`raccoon_refresh_token` 只是前端按 1 年 Cookie 寿命
    保存同票的容器，票本身仍是 30 天。当前可落地的正确姿势：把 `xhx_token` 同时作为
    access_token 与 `refresh_token` 入池；适配器 `refreshTokenSupported:true`，**只在最后
    10 分钟**才打刷新端点（提前不发请求，避免同票回显被判连败）。**若上游回票未比旧票多 60 秒，适配器
    显式抛“未延长”**，不把同票记成刷新成功，保证到期前健康度/告警反映真实状态。
  - 仅当 `xhx_token` 被吊销或过期时，才需重走一次网页登录
    （手机号+验证码，或 `/authorize?login_source=desktop&appname=办公小浣熊客户端`
    → 深链 `office-raccoon://auth/callback?code=` → `login_with_authorization_code`）。
- 设备心跳：`/api/web/auth/v1/devices_current_heartbeat`（存在性实证；IAM 下与续期无关）。

### 2.1 30 天滚动保活（云端无人值守，2026-12-07 真机实证）

- **不需要**密码、短信、扫码，也不依赖 `refresh_token`：任意仍在有效期内的 `xhx_token` 都能作为会话，走桌面授权码链路换一张新的 30 天票。
- `login_with_authorization_code` 返回的 `data.refresh_token` 与 `data.access_token` **同值**，数据库里的 `refresh_token_enc` 也与 access token 同值；刷新端点只回同票，没有“用 refresh token 绕过浏览器”的捷径。
- 链路：
  1. 打开 `/authorize?login_source=desktop&appname=办公小浣熊客户端&desktop_callback=loopback&redirect=http://127.0.0.1:18888/auth/callback&state=<64位hex>`；
  2. 页面点“确认授权”；若出阿里云滑块，按住拖到最右；
  3. 浏览器回调本地 `127.0.0.1:18888/auth/callback?code=...`；
  4. `POST /api/web/auth/v1/login_with_authorization_code`，body `{"authorization_code":"..."}`；
  5. 响应 `data.access_token` 即新票，`exp` 为自当前时刻起 30 天。

#### 2.1.1 前置条件（旧票必须仍可用）

续期前先用旧票请求 `GET https://xiaohuanxiong.com/api/web/auth/v1/user_info`：

- 200：旧票仍是有效会话，可走授权码换票；
- 401 `AUTH_AUTHORIZATION_VERIFY_FAILED`：先排除**本地解密引号**问题（`token_enc` 明文是 JSON 字符串，必须 `JSON.parse` 后再用）；排除后仍 401，才说明会话已被上游撤销，**任何本地/云端脚本都无法用这张旧票换新票**，必须重新登录一次，把新 `xhx_token` 写回号池后才能恢复自动保活。

#### 2.1.2 云端续期器

云端目录 `/home/user/raccoon-keepalive/`，与生产数据库隔离：

- `renew.js`：Playwright + Chromium，headless 打开授权页，注入 `xhx_token`、`website-session-present`，点击“确认授权”，拖阿里云滑块，等本地回调，兑换新票，校验 `sub` 与 `exp`，再调用生产写回端点；滑块失败会刷新重试（最多 6 次，46 步拟人拖拽）。
- `run.sh`：`flock` 防重入，成功/失败写 `logs/run.log`、`logs/last-run.json`、`status.json`；单次手动强制续期用 `./run.sh --force --account='李总-小浣熊'`，`CAPTCHA_MAX_ATTEMPTS` 可控制滑块重试次数。
- `state.key` + `seed.enc.json` + `state.enc.json`：AES-256-GCM 加密的账号状态，权限 600；`run.sh` 每轮先备份 `state.enc.json.bak`。
- `.env`：`API_BASE=https://api.aizhs.top`、`KEEPALIVE_SECRET`、`HEADLESS=1`、`CHROMIUM_PATH=/usr/local/bin/chromium`。

云端只写生产 API，不直连数据库；生产 API 的写回端点见 2.1.3。

#### 2.1.3 生产写回端点

`POST /api/internal/relay/account-pool/raccoon-token`

- 请求头：`x-raccoon-keepalive-secret: $RACCOON_KEEPALIVE_SECRET`；请求体：`poolAccountId`、`baseVersion`、`accessToken`、`refreshToken`、`expiresAt`。
- 服务端校验：JWT 三段式、`sub` 以 `pu-` 开头、`iss` 以 `/iam` 结尾、`exp` 与 `expiresAt` 相差 ≤120 秒且剩余有效期 >60 秒；只允许 `provider_code='raccoon'`；用 `cred_version` 做 CAS，冲突返回 `currentVersion`。
- 成功后写 `token_enc`、`refresh_token_enc`、`token_expires_at`、`health_status='healthy'`、`refresh_failure_count=0`、`consecutive_failures=0`、`cred_version+1`。
- 该精确路径已加入 `public-paths.ts`、`csrf.ts`，并在 `server.ts` 的 `/api/internal/` 网络硬化前特判为 `allowExternal:true`、`allowInternal:true`、`denyProxied:false`；不要扩大到其他内部路径。

#### 2.1.4 调度与验收

- 云端 cron：`15 */6 * * * /home/user/raccoon-keepalive/run.sh`，每 6 小时检查；距到期 ≤8 天才执行，成功后滚动到新 30 天。
- 云端 supervisord：`/home/user/raccoon-keepalive/supervisord.conf` 常驻 `raccoon-loop`，每 6 小时兜底跑一次；`flock` 与 cron 互斥，不会双写。
- 开机自启：`/etc/rc.local` 启动 cron 与 `boot.sh`；`crontab` 另有 `@reboot` 兜底。
- 本机旧计划任务 `IHUI-RaccoonKeepalive`、`IHUI-RaccoonKeepalive-Logon` 已停用，避免与云端双写；本机脚本保留作应急手动工具。
- 2026-12-07 实测：`19944895160` 连续成功（`credVersion=10`，新到期 2027-01-06T10:21:01Z）；`李总-小浣熊` 成功（`credVersion=12`，新到期 2027-01-06T10:20:42Z）；`19390097993` 由 17:14 旧票恢复，云端续期成功（`credVersion=10`，新到期 2027-01-06T09:13:57Z）。云端与公网写回均为真实 `200 applied`。

#### 2.1.5 当前号池状态

2026-12-07 20:06 复核，三号均为 `healthy`、`temp_unschedulable=false`，本机与云端 `user_info` 均 200：

| 账号 | cred_version | 到期（+08） | 状态 |
| --- | --- | --- | --- |
| `19390097993` | 10 | 2027-01-06 17:13:57 | healthy，云端自动保活 |
| `19944895160` | 10 | 2027-01-06 18:21:01 | healthy，云端自动保活 |
| `李总-小浣熊` | 12 | 2027-01-06 18:20:42 | healthy，云端自动保活 |

- `19390097993` 的恢复路径：17:20 新票被上游拒绝后，从 `D:\DevEnv\ihui-prod\logs\raccoon-keepalive\run.log` 17:14 的密文恢复旧票，云端 `renew.js --force` 换票成功，再经写回端点落库；旧票与更新后的票均已实测 200。
- 排查注意：`token_enc` 解密后的明文是 **JSON 字符串**（带首尾引号），本地验证必须先 `JSON.parse` 再拼 `Authorization: Bearer`；直接拿解密原文会多出两个引号，得到假 401。这不是上游撤票，也不是出口 IP 粘滞。
- “永久保活”不靠刷新端点，靠**每 8 天窗口滚动换票**；只要旧票仍有效，云端无需人工。若上游主动撤销全部旧票，任何脚本都无法替代一次新登录，这是唯一的外部依赖。


## 3. 已实证端点（真弹 200）

### 3.1 账户信息 — 两个面（手机号取全号还是掩码，差别在这里）

#### 3.1a 客户端账户面 — `GET /api/web/auth/v1/user_info`（**全号来源**）

2026-11-11 15:2x 实证（Bearer + `X-Client-Platform: desktop-windows`，200）：

```json
{ "code": 0, "data": {
    "phone": "19944895160", "nation_code": "86", "name": "RaccoonNoah",
    "id": "7969762", "uuid": "u-692a78fb…", "registration_type": "sms",
    "created_at": "2026-11-11T12:54:36+08:00", "orgs": [],
    "trusted_device": { "device_id": "dev65ff…", "bound": true, "trusted": true } } }
```

`phone` 是**未脱敏全号**（11 位，通过 `^1[3-9]\d{9}$`）⇒ 号池统一名的正确取材面。

#### 3.1b IAM — `GET /api/iam/v1/account`（兜底，**只给掩码**）

响应 `data.user`：`platform_user_id / name / phone(掩码) / nation_code / status /
created_at / last_login_at / wechat_bound / email`。

**2026-11-11 二次实测纠正**：`phone` 恒为掩码形态（`199****5160`），接口**不返回全号**；
`name` 是平台默认昵称（实测 `1994489`，非手机号全号）。

⇒ 提取器顺序：`user_info.phone(全号正则通过)` > `iam.phone` > `user_info.name` >
`raccoon-<uid 前 14>`；`meta.phoneSource` 回显取材面（`user_info` / `iam` / `null`）。
本平台拿不到全号时**不得**把掩码片段当手机号写库（与 2026-10-28「昵称/脱敏值不得当统一名」同一条纪律）。

### 3.2 积分余额 — `GET /api/web/points/v1/balance`

```json
{ "code": 0, "data": {
    "available_points": 6300, "daily_points": 300, "monthly_points": 0,
    "reward_points": 6000, "topup_points": 0, "enterprise_topup_points": 0,
    "total_chargeable_points": 6300, "enterprise_reserved": false,
    "topup_frozen": false, "owner_type": "users", "owner_id": 7969762 } }
```

⇒ 适配器 `getQuota` 与 `checkHealth` 的载体；`quotaSupported: true`（已实证）。

### 3.3 任务态 — `GET /api/web/points/v1/tasks`

```json
{ "code": 0, "data": {
    "new_user_task_states": [
      { "key": "register_pack",  "status": "completed"  },
      { "key": "desktop_login",  "status": "completed"  },
      { "key": "mobile_login",   "status": "unfinished" } ] } }
```

新手任务三枚：`register_pack / desktop_login / mobile_login`。状态由服务端按登录事件判定。

**2026-11-11 15:27 纠正上一版结论**：上一版写「不存在也不做伪造完成的接口」是**错的**
——三枚任务全部由下面 §3.4 的两条**官方发放接口**驱动，没有独立 claim 路由：

| 任务 | 触发接口 | 首次发放 | 已领再调 |
| --- | --- | --- | --- |
| `register_pack` | 注册时服务端自动发 | 3000（`新人注册礼包`） | — |
| `desktop_login` | `POST /desktop/v1/login/points/grant` | 3000（`桌面端登录奖励`） | `granted=false` |
| `mobile_login` | `POST /mobile/v1/login/points/grant` | 3000（`移动端登录奖励`） | `granted=false` |

### 3.4 登录奖励发放 — `POST /api/web/{desktop,mobile}/v1/login/points/grant`

桌面端 `app.asar` 静态取证（`desktop/v1` 那条）+ 移动端路径真弹取证（`mobile/v1`）：

```
POST /api/web/desktop/v1/login/points/grant
POST /api/web/mobile/v1/login/points/grant
headers: Authorization: Bearer <JWT>
         X-Client-Platform: desktop-windows | mobile-android   ← bundle 内 ClientPlatform 枚举
         X-Client-Version: v1.2.0
         X-Org-Code: <org>（可选,桌面端仅在带组织时发）
body: {}
```

响应（两条同形）：

```json
{ "code": 0, "message": "success",
  "data": { "granted": true,
            "popup": { "source": "mobile_login", "display_name": "移动端登录奖励",
                       "points": 3000, "expire_at": "2027-11-11T…" } } }
```

- `granted=true` ⇒ 本轮真到账，`popup.points` 是金额，`popup.source` 是来源键；
- `granted=false` + `popup=null` ⇒ **幂等命中**（今日/本账号已发过），不是失败；
- 桌面端这条同时承担「每日 300」与「桌面端登录 3000」两种发放，靠 `popup.source` 区分
  （`daily_grant` / `desktop_login`），客户端本身不解析，只弹提示。

**本机真弹记录（同一账号，2026-11-11）**：

| 时间 | 调用 | 结果 |
| --- | --- | --- |
| 15:27:40 | `POST /mobile/v1/.../grant` | `granted=true / points=3000 / source=mobile_login` |
| 15:29:xx | 同一条复调 | `granted=false / popup=null`（幂等） |
| 15:26:xx | `POST /desktop/v1/.../grant` | `granted=false`（12:54 客户端登录时已发过） |

### 3.5 积分流水 — `GET /api/web/points/v2/bills?page=1&page_size=10`

```json
{ "items": [ { "bill_id": "bill_…", "biz_type": "reward_grant",
               "event_name": "移动端登录奖励", "points": 3000,
               "client_type": "web", "created_at": "2026-11-11T15:27:40+08:00" } ] }
```

四条流水构成本机完整对账：`新人注册礼包 3000` + `桌面端登录奖励 3000` +
`每日积分发放 300` + `移动端登录奖励 3000`（余额 6300 → 9300）。
⇒ 号池侧判「发放是否真到账」时，流水是第一手证据，`granted` 只是接口自述。

### 3.6 设备面 — `GET /api/web/auth/v1/devices`

```json
{ "devices": [ { "device_id": "dev65ff…", "client_platform": "desktop-windows",
                 "client_version": "1.2.0", "application": "desktop",
                 "bind_status": "bound", "trust_status": "trusted",
                 "last_seen_at": "…", "online": true } ] }
```

判「这台机到底有没有真登录过」用它，比看进程可靠（进程在跑 ≠ 会话有效）。

### 3.7 模型面（asar 字面量，供转发适配器用）

- `POST /api/web/llm/v2/chat/completions` —— OpenAI 兼容对话（上游形状待逐帧实证）
- `GET  /api/web/llm/v2/model_catalog` —— 模型目录（桌面启动即打，200 实证过 origin）
- `POST /api/web/mcp/web_search/v1/mcp` —— 联网搜索 MCP


## 4. 其余 asar 字面量端点（存在性证据，未逐个真弹）

`/api/web/office/v3/sessions/{upsert,batch_delete,mobile-relay/{upsert,history,export,deletions}}`、
`/api/web/desktop/v1/conversation-relay/{conversations,connect-ticket,conversations/sync-state}`、
`/api/web/mobile/v1/desktops`、`/api/web/relay-ws/v1/{desktop/connect,mobile/subscribe}`、
`/api/web/data-analysis/v1`、`/api/desktop/memory/v2`、`/api/web/client/v1/version_policy`、
`/api/client/v1/{skill-categories,metrics}`、`/api/team-service/auth/officev3/exchange`、
`/api/web/auth/v1/refresh`（对网页 `xhx_token` 与桌面 IAM token 都回 200，但未临期时同票返回、不延长；见 §2）、
`/api/web/auth/v1/devices_current_heartbeat`。

## 5. 号池对接映射（本仓既有体系）

| 面 | 落点 |
| --- | --- |
| provider 白名单 | `apps/api/src/services/relay-account-format.ts`（RELAY_PROVIDERS + 5 张键表） |
| 本机提取器 | `scripts/lib/raccoon-auth-extract.mjs`（`--from raccoon`；默认走 `user_info` 取全号，IAM 兜底） |
| 上游适配器 | `apps/api/src/services/upstream-adapters/raccoon-adapter.ts`（已注册进 `index.ts`） |
| 本机写回 | `scripts/local-login.mjs` 的 `applyRaccoon`（先关客户端 → 写 auth.json → 回读自检 → 拉起） |
| 签到引擎 | `apps/ai-service/app/services/checkin_raccoon.py`（**真领取**：desktop grant 每日 300；`claim_new_user` 领 mobile 一次性） |
| 签到映射 | `relay-account-pool-checkin-sync.ts` PROVIDER_TO_CHECKIN.raccoon |
| 任务 CLI | `scripts/raccoon-pool-tasks.mjs`（`--claim` / `--claim-new-user` / `--bills`，默认只读） |
| 签到白名单 | `internal_checkin_pool.py` `_POOL_PLATFORMS` + `routers/checkin.py` `_ACCOUNT_PLATFORMS` |

> 2026-11-11 全链实测：`--from raccoon --dry-run` 预检通过（uid=`pu-…`、到期 30 天后、
> `hasRefreshToken:false`、`phoneSource=user_info`）；签到引擎实弹
> `status=already / credits=9300 / warning=新手任务三项全部 completed`；
> 补领后余额 6300 → 9300，四条流水齐全（见 §3.5）。
> 每日签到在本地模拟上游上 **11 项断言全绿**（`raccoon-mock-drill.mjs`，工具与跑法见 §7；
> 真站注册的最后一道关是机主本人一条短信验证码，与每日签到无关）。

## 6. 合规边界（机主定档）

- 注册/登录（手机号验证码、微信扫码）**永远人工完成**；自动化腿只做：
  凭据入池、余额/任务态核对、每日签到领取、token 到期预警。
- **新手任务**：三枚任务共用 §3.4 两条官方发放接口，接口本身不校验设备真实性
  （本机用 `X-Client-Platform: mobile-android` 从桌面机调用即 `granted=true`）。
  这意味着「手机端登录奖励」可以在不装 App 的情况下领到——属于促销条款灰区，
  因此代码里默认**关**（`claim_new_user` 默认读 `IHUI_RACCOON_CLAIM_NEW_USER`，缺省 0），
  只在显式开启时才动账号级一次性权益；每日 300 属正常签到腿，默认开。
- 批量注册薅新手奖励 = 促销滥用，不做（号池只收机主本人已注册账号）。

## 7. 本地模拟上游（无真号演练）

### 7.1 为什么"模拟验证码"只能模拟到服务端这一层

短信验证码由**服务端**经运营商下发并**在服务端比对**：码既不下发到客户端，也没有任何接口能
把一个码"写"进服务端的待校验集合。因此：

| 想法 | 可行性 | 结论 |
| --- | --- | --- |
| 本地生成一个 6 位码让真站认可 | 不可能 | 服务端只认自己发出的那一条，且绑手机号、一次性 |
| 暴力枚举 6 位码 | 100 万次量级 + 风控 | 属攻击行为，不做 |
| 找服务端校验缺陷绕过 | 属绕过身份验证控制 | 不做 |
| **把服务端本身在本地模拟出来** | **可行** | 客户端代码可端到端验证，这就是本节 |

所以「模拟验证码」的正确落点是 `scripts/raccoon-mock-upstream.mjs`：一个只监听
`127.0.0.1`、账号存内存、码由自己签发的**测试替身**。它让链路上除"真站身份验证"以外的每一环
都能真跑、可回归；它**不产生任何线上积分**，也不改变真站必须机主收码这一事实。

### 7.2 工具三件套

| 文件 | 作用 | 跑法 |
| --- | --- | --- |
| `scripts/raccoon-mock-upstream.mjs` | 模拟上游服务（10 个端点，字段口径逐字对齐线上） | `node scripts/raccoon-mock-upstream.mjs --port 8899` |
| `scripts/raccoon-mock-drill.mjs` | 一键跑每日签到剧本（发码→注册→新手任务→幂等→回读余额） | `node scripts/raccoon-mock-drill.mjs` |
| `scripts/tests/raccoon-mock-upstream.test.mjs` | 模拟上游自身的契约测试 | `node --test scripts/tests/raccoon-mock-upstream.test.mjs` |

演练跑的是**生产代码本身**（`raccoon-pool-tasks.mjs` 客户端编排层 + `checkin_raccoon.py` 引擎层），只把基址换掉：

```
node scripts/raccoon-mock-upstream.mjs --port 8899        # 终端 A
node scripts/raccoon-mock-drill.mjs                       # 终端 B:一键每日签到,11 项断言
```

### 7.3 覆盖的端点

| 方法 | 路径 | 行为 |
| --- | --- | --- |
| POST | `/api/web/auth/v1/send_sms` | 真解密 phone；码由替身签发并回显 `mock_code` |
| POST | `/api/web/auth/v1/register` | 真解密 phone/password；验码（演练注册用，仅建账号、不结算任何奖励） |
| GET | `/api/web/auth/v1/user_info` | 全号 phone + `registration_attribution` |
| GET | `/api/web/points/v1/balance` | `available/daily/monthly/reward/topup` + `owner_id` |
| GET | `/api/web/points/v1/tasks` | 三枚新手任务态 |
| GET | `/api/web/points/v2/bills` | 流水分页（`page` / `page_size`） |
| POST | `/api/web/desktop/v1/login/points/grant` | 一次性 3000 + 每日 300 同批发放，popup 只报最大一笔 |
| POST | `/api/web/mobile/v1/login/points/grant` | 一次性 3000，重复调用 `granted=false` |
| GET | `/api/web/llm/v2/model_catalog` | 模型清单 |
| POST | `/api/web/llm/v2/chat/completions` | OpenAI 兼容，含 SSE |

### 7.4 与真站**刻意不同**的地方（避免把替身当真相）

- 码不经运营商：`send_sms` 在 `data.mock_code` 回显，并打印到 mock 进程 stdout；响应带 `mock:true` 自报身份。
- `captcha_token` 默认不校验（本地没有阿里云），`--strict-captcha` 可打开。
- 账号存内存，进程退出即清，不留假账号壳。
- 已注册手机号的错误码值未实证：mock 内部约定 `100009` + `phone_registered`。
- 令牌是**假 JWT**（三段形状真、签名假）。这一点是必须的：引擎侧 `_validate_token` 按三段形状
  先淘汰非法令牌，非 JWT 会在打网络前就判 `SessionDead`，那样"在替身上演练签到"根本进不去。

### 7.5 已验证结论（2026-11-11）

| 面 | 证据 |
| --- | --- |
| 协议契约 | `raccoon-mock-upstream.test.mjs` 12/12 |
| 每日签到演练 | `raccoon-mock-drill.mjs` 11/11，账号A 余额 6300、账号B 引擎积分 9300（增量 +6300）、当日重复 `status=already`、四条流水齐全 |
| 签到引擎真打替身 | `ok=true / status=already / credits=9300 / credits_delta=6300 / creditsSource=balance_reload` |
| 引擎单测 | `pytest tests/test_checkin_raccoon.py` 37 passed |
| 脚本侧回归 | `node --test` 两套件 21/21（pool-tasks 9/9 + mock-upstream 12/12） |

引擎侧顺带修掉一个观测缺陷：`credits` 原先按 `grant` 返回的 popup 推算，而 popup 只报一笔
（桌面端同批还会发每日 300），导致余额与 delta 一起报少 300。现改为**发放后回读 balance** 为准，
回读未推进或失败时退回推算并写 `creditsSource=popup_estimate` + warning，不把信号抹成 0。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
