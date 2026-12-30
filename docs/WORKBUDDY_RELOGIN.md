<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# WorkBuddy 号池重登规范（唯一正确路径）

> 2026-12-30 李总定规。根因：为 `18643389808` 重登时先抓了网页控制台 Cookie，白费一次短信验证码，才改成插件授权登录。以后**不许再发生**。

## 铁律

1. **WorkBuddy 号池重登只走插件授权登录**：一个手机号收 **一次**短信验证码，拿回 `accessToken`（28 天）+ `refreshToken`（30 天，刷新时会轮换）后入池。
2. **严禁用网页控制台 Cookie 当号池凭据**：`session` / `session_2` / `_pre_auth_session` 这类 Cookie 只能调 `/console/accounts` 和模型目录，调 `/v2/chat/completions` 恒 401，刷新链也不认。API 已在导入入口硬拒收（`apps/api/src/services/relay-account-format.ts` → `isWorkBuddyWebConsoleCookieCredential`），不用再试。
3. **一账号一次验证码**：拿到插件授权链接后直接在该页走「手机号 → 获取验证码 → 填码登录」，中间不要切去登录网页控制台。
4. **不花钱**：API 密钥页需要付费套餐，零付费红线不碰；额度用尽就等官方重置/自然恢复，不买加量包。

## 标准操作（一条命令）

```powershell
cd C:\IHUI-AI
node scripts/relay-account-pool.mjs --from workbuddy --plugin-login
```

执行后终端会打印一条 `授权链接: https://www.workbuddy.cn/login?...`：

1. 在已打开的浏览器里访问该链接；
2. 输入要重登的 **手机号**，收 **一次**短信验证码完成登录/授权；
3. 脚本每 1.5 秒轮询，最多等 5 分钟，拿到令牌后会自动：
   - 校验存在 `refreshToken`（缺了直接拒绝入池，不造残缺号）；
   - 调模型目录接口确认令牌被业务网关接受（避免把网页 Cookie 那种废票写进去）；
   - 默认导入本地号池并同步到生产号池（`--dry-run` 只预检，`--no-sync-prod` 只导本地）；
   - 只打印 uid/名称/有效期/指纹，**不回显令牌**。

常见附加参数：`--dry-run`（只看导入载荷）、`--no-health`、`--owner <uuid>`、`--ops-pool`。

## 已有账号重登（401 修复）

- 对 `down / 401` 的号，直接跑上面的命令，在授权页填该号手机号 + 一次验证码即可；服务端按 uid 更新凭证并重置健康状态。
- 若本机 WorkBuddy 桌面版正跑着且已登录目标号，也可用 `node scripts/relay-account-pool.mjs --from workbuddy`（免验证码，但依赖桌面客户端登录态）；**不要**为了重登去操作李总正在用的「智汇AI」生产客户端。
- 重登完成后用生产 admin 查询额度与健康；`401` 消失且 quota 能读即登录修复，剩余积分以当时上游返回为准。

## 相关实现（单一真相源）

| 文件 | 作用 |
| --- | --- |
| `scripts/lib/workbuddy-plugin-login.mjs` | 插件 OAuth 登录（state → 轮询 token → account → models 校验） |
| `scripts/lib/workbuddy-auth-extract.mjs` | 本机桌面客户端登录态提取（另一入口，仅在桌面已登录时用） |
| `scripts/relay-account-pool.mjs` | 统一导入编排器（`--from workbuddy --plugin-login` 接线处） |
| `apps/api/src/services/relay-account-format.ts` | 导入格式识别 + 网页控制台 Cookie 拒收闸门 |
| `apps/api/tests/relay-account-import-format.test.ts` | 拒收回归测试 |
| `scripts/tests/workbuddy-plugin-login.test.mjs` | 插件登录协议/单验证码流程测试 |
