<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 签到号池抢救收口（Trae #30/#53、WorkBuddy #57）

时间：2026-12-08 12:xx（Asia/Shanghai）

## 一、WorkBuddy #57：已救活认证，活动未开不是死号

#57 的真实 issuer 是 `https://www.workbuddy.ai/auth/realms/copilot`，属于 **WorkBuddy AI 国际站**，不是 `www.workbuddy.cn` / `copilot.tencent.com` 的 CN 站账号。

实测：
- `GET https://www.workbuddy.ai/console/account` → HTTP 200，uid `51872886-54fd-4463-a710-eae083418d31`，uin `450700080117`。
- `POST https://www.workbuddy.ai/billing/meter/checkin-status` → HTTP 200，`active:false`、`today_checked_in:false`。
- `POST https://www.workbuddy.ai/billing/meter/daily-checkin` → HTTP 400，`code=10001`，`msg=签到活动未开启或已过期`。
- 同一 token 打 CN 站仍 401/1001；那是域名错配，不是 token 失效。

代码已修并部署到生产：
- `checkin_workbuddy.py` 新增 `WB_AI_BASE`、`workbuddy_is_ai_account`、`workbuddy_token_endpoint`、`workbuddy_web_endpoint`，按 JWT issuer 分流 `.ai`。
- 新增 `_workbuddy_activity_closed()`，识别 `10001` 且 msg 含“活动未开启/已过期”，不再误判成“今日已签到”或死号。
- 单测 54 passed，ruff 通过；生产文件 hash `6DA73CC081EB743995D345A44ADA4E9D7B7A3C7665CEF71504D53318E32AC2F4`，`IHUI-AI-SERVICE` 已重启，8803/8842 health 200。
- 用生产代码 + #57 真实 token 复验，返回 `code=10001` 业务失败，认证正确；`active=true` 后同一函数会自动领取，无需再改代码。

## 二、Trae #30/#53：所有刷新通道已穷尽，只剩一次真实登录

已逐条实测：

| 通道 | #30 | #53 |
|---|---|---|
| `GetUserInfo` + access token | 200 | 200 |
| `CheckLogin` + `x-cloudide-token` | `IsLogin:false`、无 `BoundDeviceID` | 同左 |
| 新端点 `/trae/api/v3/oauth/ExchangeToken` + EC `DeviceProof` | `20101 refresh token is invalid` | `20101 refresh token is invalid` |
| 旧端点 `/cloudide/api/v3/trae/oauth/ExchangeToken` | `20101` | `20101` |
| 旧版 JWT 端点 `/trae/api/v3/oauth/ExchangeToken`（`ClientSecret:"-"`、带 `UserID`/`ClientID` 变体） | 全部 `20101` | 同左 |
| 备用 RT：被停用 #10（同 uid `2187400009507360`，name `180******69`） | `20101` | — |
| `GetUserToken` 换出的 #53 新 token | — | 签到仍 `1001`，`CheckLogin:false` |
| 本机/备份/Chrome/WebView 会话 | 无 #30 | 无 #53 |

结论：**#30/#53 的 refresh token 已在上游被注销**，不是端点、DeviceProof、设备材料或代码问题；服务端无法凭空生成 auth code。任何“再换一次票”都会得到 20101。

唯一真实入口是 **auth-code 重绑**（客户端同款协议）：浏览器登录一次 → `AuthCode` → `ExchangeToken` 把该号重新绑定到本机设备 → 新 RT 永久落池，后续由调度器静默续期，不再需要客户端。

已现成脚本：
```powershell
cd D:\IHUI-AI
node apps/api/node_modules/tsx/dist/cli.mjs scripts/trae-rebind-by-authorize.mjs --uid 2187400009507360
node apps/api/node_modules/tsx/dist/cli.mjs scripts/trae-rebind-by-authorize.mjs --uid 269808002414240
```
脚本会打开 Trae 授权页；若浏览器已有该号会话会直接回调，没有则登录一次（#30 真实手机 `180******69`，#53 真实手机 `199******87`）。成功后自动写回 `ai_relay_account_pool`，无需常驻客户端。

## 三、已落库/已生效

- #9 新 RT `48VK2AmU2Y__VlXjBaSYB1mQmQLMtuRYloMj0Au6f6c=.18ef2a598e3a6170` 已写回：
  - `ai_relay_account_pool.id=c5dc2cf9-18be-4af2-94bd-a942e17c408b`，`cred_version=54`，`refresh_expires_at=2027-06-06`。
  - `checkin_accounts.id=9` 的 `device_map.refresh_token` 同值，`pool_cred_version=54`。
- WorkBuddy 停用号实测：#28（`19390097993 · 70b09b74`）令牌仍活，返回“今日已签到”；但它与已启用 #55 同 identity，不能净增名额。#6/#20/#45/#70/#71 均 401，无法复活。
- 生产 8803/8842 health 200；WorkBuddy `.ai` 分流已生效。

## 四、当前口径

- WorkBuddy #57：认证已恢复；`.ai` 活动 `active=false`，今日不可领，活动开启后自动领。
- Trae #30/#53：未死号，但 RT 已被上游注销；必须各做一次真实登录才能恢复，登录后永久自动续期。
- 其余平台基线不变：Raccoon 3/3、MiniMax 2/2、ZCode 4/4、豆包 7/10、Qoder 15 个无 `CLAIM_BENEFIT`。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
