<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 智汇AI 鸿蒙适配工程

当前阶段（2027-01-01）：**ArkTS ArkWeb 壳 + HarmonyOS Push Kit 原生桥**。这不是 RNOH 完成态，但推送、深链、登录态转交三条链路已经按可替换容器的方式定型。

## 工程结构

| 位置                                               | 作用                                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `AppScope/app.json5`                               | bundleName `zh.ai.sq.hm`（AGC APP ID `6917623203991477542`），versionName 1.28.6 |
| `entry/src/main/ets/pages/Index.ets`               | ArkWeb 加载 `https://www.aizhs.top`，页面加载完成与前台定时驱动推送登记          |
| `entry/src/main/ets/entryability/EntryAbility.ets` | 申请通知权限（拒绝后弹出可关闭的说明框并可跳转系统通知管理页）、`pushService.getToken()`（失败无限退避重试）、解析通知点击 Want；主页 skill 同时声明 `ohos.want.action.home` 与旧版 `action.system.home`，显式 `singleton` |
| `entry/src/main/ets/abilities/PushMessageAbility.ets` | 独立 `action.ohos.push.listener` 监听入口：官方要求 `tokenUpdate` 只能注册在唯一声明该 action 的 UIAbility 中；收到新 token 后写共享 `AppStorage` 并立即通过共享 `PushBridge` 上报，应用未运行被系统拉起时也能更新服务端登记 |
| `entry/src/main/ets/push/PushBridge.ets`           | 读取 ArkWeb Cookie 罐的 `auth_token`，把 Harmony Push token 登记到设备表，并从系统 API 读取真实设备型号、系统版本与安装包版本；用 Preferences 持久化上次成功登记的 token 与待注销的历史 token，跨重启清理系统换发后的旧 token，失败后每 10 秒冷却重试直到服务端确认；Index 与 PushMessageAbility 共用同一实例；注销时中止在途登记、抑制旧会话回弹，只有 2xx/404 才算完成，失败交给 H5 轮询自动重试 |
| `entry/src/main/ets/push/PushPolicy.ets`           | 通知点击跳转链接白名单：只允许 `https://www.aizhs.top` 与 `https://fast.aizhs.top:8443` 两个自有来源 |
| `entry/src/main/module.json5`                      | 网络权限、主页 skill（`ohos.want.action.home` + `action.system.home`，无 uris）、`PushMessageAbility` 的 `action.ohos.push.listener`（无 uris）、`ihui.push.open` / `ihui://push` 深链 |

## 推送链路

1. 鸿蒙侧 `pushService.getToken()` 拿 HarmonyOS Push token，存入 `AppStorage('ihui_push_token')`；启动时若因网络或 Push 服务未就绪导致 `getToken()` 失败或返回空串，按 3/6/9/12/15/18… 秒递增退避、最长 30 秒持续重试直到成功，成功即清零重试计数，不再在 5 次后放弃导致整场会话没有 token。`EntryAbility` 只在启动取 token；API 23 及以上的 `pushService.on('tokenUpdate')` 按官方清单要求注册在独立且唯一的 `PushMessageAbility`（声明 `action.ohos.push.listener`，skills 无 uris），系统因跨国家/地区等原因更新 token 时写入同一 `AppStorage` 并立即用共享 `PushBridge` 上报服务端（低版本系统继续依赖下次启动 `getToken()` 取新值）。
2. `Index.ets` 在页面加载完成、Push token 就绪以及前台每 3 秒调用 `PushBridge.sync()`，覆盖单页应用内登录不重载页面的情况；`PushBridge` 用 `WebCookieManager.fetchCookie` 读取 Web 的 httpOnly `auth_token` Cookie。
3. `PushBridge` 以 `Authorization: Bearer <auth_token>`（原生请求只带 Cookie 会被 CSRF 校验返回 403）和 `pushProvider='huawei-harmony'`、`deviceType='harmony'` 调用 `https://api.aizhs.top/api/push/devices/register`；`manufacturer/deviceModel/osVersion` 取自 `deviceInfo`，`appVersion` 取自 `bundleManager.getBundleInfoForSelfSync`，不再写死；按 Push token + 会话内存去重，Cookie 轮换后自动重新登记。检测到 Push Kit 换了新 token 时，先把旧 token 放进 Preferences 持久化的待注销队列，再登记新 token；每次前台同步按 10 秒冷却重试旧 token 注销（2xx 或服务端 404 才移出队列，网络失败跨重启继续保留），旧 token 清理失败不阻塞新 token 登记。上次成功登记的 token 用 Preferences（`ihui_push_state`）持久化，应用重启后系统换发 token 也能清理旧登记；内存先切到新 token 避免每 3 秒重复注销，登记成功后只持久化当前仍是系统最新 token 的值。
4. 服务端 `push-provider.ts` 走华为 v3：`https://push-api.cloud.huawei.com/v3/{projectId}/messages:send`，`push-type: 0`，`notification.category` 按消息类型传 `WORK`/`IM`，未传时回落 `MARKETING`。HarmonyOS 5+ 仅支持服务账号 JWT 鉴权（OAuth Access Token 会返回 80200001）；HTTP 400/401 等非 2xx 响应也先解析 JSON 业务响应码，保留 `code`/`illegalTokens` 明细；JWT 过期（80200003/80200005）且可重签时清缓存、间隔 1 秒重签并重试一次；`80100000` 部分成功必须解析 `msg` 且 `success=1 && failure=0` 才视为送达。失效 token 判据单一真相源为 `apps/api/src/services/push-token-error.ts`：Harmony `80300007/80100000` 只有在 `illegalTokens` 明确出现 `tokenFormatError` 或 `tokenPlatformNotSupport` 时才停用设备，`noPushTypeRight/noRight` 等全局配置错误不再误杀全部设备。
5. 点击通知时，`clickAction={actionType:1, action:'ihui.push.open', uri:'ihui://push', data:{clickUrl}}`，`EntryAbility.onCreate/onNewWant` 先确认 `clickUrl` 是字符串、且属于智汇AI 自有站点白名单后才把链接写入 `AppStorage`；`Index.ets` 监听变更并在首屏加载完成后补跳一次，冷启动与后台唤醒都能进入目标页。页面仍在加载（`loading=true`）时到达的目标页会先保留、不提前 `loadUrl`，等首屏 `onPageEnd` 再跳；`loadUrl` 抛错时同样保留待跳链接，避免深链被吞掉。

## 上架前必须补齐

1. **AGC 鸿蒙应用**：已在当前账号 `186******08` 创建 `智汇AI鸿蒙版`（APP ID `6917623203991477542`，包名 `zh.ai.sq.hm`，项目 `智汇AI社区（IHUI AI）` / `461323198430636223`）。注意包名不能含保留词 `harmony`，旧骨架的 `zh.ai.sq.harmony` 已改掉；不要复用 Android `zh.ai.sq`，也不要用元服务 `com.atomicservice.6917590713932983607`。
2. **agconnect-services.json**：创建鸿蒙应用后从 AGC 下载，放到 `entry/src/main/resources/rawfile/agconnect-services.json`；该文件含 client_id/app_id，不进 Git。
3. **签名材料**：当前仓库内 `build-profile.json5` 不写入签名材料（`.certs/` 不入库）；本机使用本地签名材料临时配置完成调试签名构建，正式上架仍须在 DevEco / AGC 配置 release 签名并上传正式证书。
4. **DevEco / hvigor**：本机已部署命令行工具链 `C:\IHUI-Build\harmony-devtools\26.0.1.450\command-line-tools` 并跑通 `hvigorw assembleHap`；`node scripts/harmony-build.mjs --json` 仍按标准 DevEco 安装环境审计，可能把未装 DevEco Studio GUI 标为 missing，正式发布建议在 DevEco Studio 复核构建配置。
5. **自分类权益**：Android 与 Harmony 端的 `IM`（即时聊天）与 `WORK`（工作事项提醒）自分类权益已获批，服务端仅对真实业务类型传这两个类别，其余回落 `MARKETING`（2027-01-01 已按真实业务类型接入，见 `apps/api/src/services/push-provider.ts`）。
6. **证书指纹**：AGC 已保存正式签名 SHA256 `62:b0:ff:...:25:14`，HMS Android 与鸿蒙 Push 共用同一套签名主体。

## 构建（装好 DevEco 后）

```powershell
# 只做工程配置审计（无需 DevEco）
node scripts/harmony-build.mjs --json

# DevEco Studio 打开 apps/mobile-rn/harmony
# Build > Build Hap(s)/APP(s) > Build Hap(s)
```

产物默认在 `entry/build/default/outputs/default/entry-default-signed.hap`。当前仓库没有 `.hap`，不能把 WebView 壳当作鸿蒙完成态。

## 下一阶段（RNOH）

1. `apps/mobile-rn/package.json` 接入 `react-native-harmony` / `@rnoh` 运行时；
2. 用 RNOH 容器替换 `pages/Index.ets`，复用 `src/` 业务代码；
3. 保留 `PushBridge` 的 `huawei-harmony` 登记协议，只替换 UI 容器；
4. 产出 `.hap` 后登记 `app_versions` 的 `harmony` 平台，并补商店端点探测。

## 已知边界

- `zh.ai.sq.hm` 是 AGC 已登记的 HarmonyOS 应用包名；Android 仍是 `zh.ai.sq`，两者不能相同。
- Web 登录凭据由服务端写入 httpOnly Cookie（`auth_token`），页面 JS 与 `localStorage['ihui-auth']` 都读不到 token；`PushBridge` 从 ArkWeb Cookie 罐读取。Web 若调整 Cookie 名或所属域，必须同步修改 `PushBridge.ets` 的 `authTokenFromCookies` / `WEB_BASE`。
- Web 退出登录联动已打通：页面退出前调用 `window.ihuiHarmonyPush.unregister()`（Web 新包在 auth store 调用；容器在页面加载完成后还会注入 fetch 钩子兜底旧 Web 包），原生用当前 Cookie 里的 `auth_token` 调 `/push/devices/unregister`，并对同一会话抑制定时重新登记；重新登录 Cookie 轮换后恢复登记。因 ArkWeb 同步代理不会把 Promise 原样交给 H5，桥返回状态码（`1`=注销中、`2`=本次会话已完成、`0`=无可注销 token），页面轮询到非 `1` 后再发 `/api/auth/logout`。原生注销开始即置 `logoutInProgress` 并中止在途登记请求（迟到的登记成功回调一律忽略），避免迟到的登记把设备重新写回 active；只有服务端返回 2xx 或 404（登记已不存在）才置完成，网络失败、5xx、401 保持未完成，Web 的 50ms 轮询会自动重试，注销等待截止时间 6 秒覆盖单次 1.5 秒超时后再重试的窗口，避免 Web 提前吊销会话导致重试请求被 401 拒绝。服务端 `/api/auth/logout-all` 也已同步停用该用户全部 `device_tokens`；2027-01-01 已核对生产部署：Web 构建产物包含 `ihuiHarmonyPush` 注销桥，API 与 Web 进程启动时间均晚于相应改动时间，该联动已在线生效。2027-01-01 模拟器实测：退出前 `is_active=true`，页面发起退出请求后 `is_active=false`，等待 7 秒定时同步周期未回弹；重新 SSO 登录后 7 秒内自动恢复 `is_active=true`。
- 2027-01-01 实测：在官方 HarmonyOS 7.0.0(26.0.1) 本地模拟器 + 调试签名 Profile 下，不依赖 `agconnect-services.json` 即可让 `getToken()` 返回 112 位 Push Token，并经生产 v3 通道到达通知栏；`agconnect-services.json` 仍是正式上架配置项，不要用 Android 的文件冒充鸿蒙配置。点击通知的 `clickAction(actionType=1)` 会以 `action=ihui.push.open`、`uri=ihui://push` 拉起 EntryAbility，`data.clickUrl` 位于 `want.parameters.clickUrl`；冷启动点击通知进入目标页已实测通过，应用退到后台后从通知栏点击也能直接进入 `/about` 目标页，应用处于前台时从通知栏点击同样经 `onNewWant` 进入 `/about`（2027-01-01 均已实测）。另实测：鸿蒙 WebView 内完成生产 SSO 登录后，设备 token 先被后台停用，重新启动应用即自动以原生 Bearer 登记把 `is_active` 重新置为 true，随后生产推送经 `huawei-harmony` 成功到达通知栏；最终干净包上报真实设备型号/系统版本/安装包版本（模拟器实测 `model=emulator`、`os=emulator 7.0.0.131(SP2DEVC00E999R4P11)`、`app=1.28.6`）并保持 `register ok code=200`。2027-01-01 加入 `tokenUpdate` 监听后的干净包启动日志确认系统侧 `tokenUpdate registed success`、应用侧 `tokenUpdate listener registered`，随后仍 `register ok code=200`。同日的临时调试包通过 `deleteToken()` 后重新 `getToken()` 模拟系统轮换 token：旧 token 在服务器设备表中变为 `is_active=false`、新 112 位 token 登记为 `is_active=true`，日志出现 `stale unregister ok code=200`；验证后已恢复干净代码并重新构建安装最终包。另用临时调试包模拟启动时 `getToken()` 连续失败两次：日志记录 `simulated getToken failure remaining=1` 与 `push token retry scheduled attempt=1 delayMs=3000`，约 9 秒后成功取到 112 位 token 并 `register ok code=200`；验证后已恢复干净退避重试代码并重装最终包。另用临时调试包在首屏仍在加载时写入待跳目标页：日志出现 `simulate pending push during loading=true` 和 `push deeplink deferred while loading`，首屏加载完成后自动进入 `/about`；验证后已恢复干净代码并重建最终包。2027-01-01 再加入跨重启旧 token 清理：临时调试包在应用重启启动阶段先 `deleteToken()` 再 `getToken()` 模拟系统换发新 token，日志出现 `push state loaded token length=112`，生产设备表中旧 token 变为 `is_active=false`、新 112 位 token 为 `is_active=true`；验证后已恢复干净代码并重建最终包。同日实测通知权限拒绝引导：在系统通知管理页关闭本应用通知后启动最终包，日志出现 `notification permission not granted: 1600004 Notification disabled` 与 `notification permission guide shown`，页面弹出「开启通知权限」说明框；点「去开启」进入系统通知管理半模态页，重新打开允许通知并确认，再次启动不再弹引导且推送登记仍 `register ok code=200`。同日加入通知点击链接白名单校验：临时调试包模拟 `https://www.aizhs.top.evil.example/phish` 被拒绝，日志出现 `push click url rejected` 且无待跳链接；恢复干净代码重装最终包后，生产推送 `clickUrl=https://www.aizhs.top/about` 在应用被强停的冷启动状态下仍能送达通知栏，点击后日志出现 `push deeplink navigate url=https://www.aizhs.top/about` 并进入关于智汇AI 页面。同日最终干净包（含 token 持久化与链接白名单）在模拟器重启后继续回归前台/后台点击：应用在前台时点 `https://www.aizhs.top/` 通知回到首页（日志 `push deeplink navigate url=https://www.aizhs.top/`），退到后台后点 `https://www.aizhs.top/about` 通知进入关于智汇AI（日志 `push deeplink navigate url=https://www.aizhs.top/about`）；`apps/api` 全部 12 个推送相关单测文件 66 个用例通过。另在 `EntryAbility.capturePushWant` 对 `want.parameters.clickUrl` 增加非字符串类型过滤，防止显式 Want 传入异常类型时调用字符串方法抛错；加固后的最终包重新安装启动仍 `register ok code=200`。2027-01-01 进一步补齐持续可靠性：`getToken()` 失败或返回空串改为无限重试（3/6/9/... 秒，最长 30 秒），临时调试包模拟连续 6 次失败（超过旧上限 5 次）日志出现 attempt=2~6 与 delayMs=6000~18000，随后成功取到 112 位 token 并 `register ok code=200`，验证后恢复最终干净包；历史 token 待注销队列改为 Preferences 持久化并按 10 秒冷却重试，模拟写入待清理假 token 后首次网络超时仍保留队列，重试成功后服务端 404 确认并清空为 `[]`，最终干净包启动日志出现 `pending stale push tokens loaded count=0` 与 `register ok code=200`。API 侧新增单一真相源 `apps/api/src/services/push-token-error.ts`，管理端与业务自动推送统一识别华为 v1/Harmony v3 `80300007`（所有 Token 无效）并停用失效设备，同时修正 Harmony 凭据失败错误信息匹配为永久无通道，相关单测通过。
- 2027-01-01 推送链路穷尽审计补充：① 清单改为官方要求的独立 `PushMessageAbility`（`action.ohos.push.listener`、`singleton`、`exported:false`、无 uris），`EntryAbility` 不再注册 `tokenUpdate`；`PushMessageAbility` 收到新 token 时写 `AppStorage` 并调用与 `Index` 共享的 `PushBridge` 立即上报，应用被系统拉起时也能更新服务端。② 主页 skill 改用 API19+ 官方 `ohos.want.action.home` 并保留旧 `action.system.home` 兼容，EntryAbility 显式 `singleton`；用桌面图标冷启动与 `aa start` 均验证可用。③ 原生注销竞态修复：置 `logoutInProgress`、中止在途登记请求并忽略迟到成功回调；只认 2xx/404 完成，失败保持未完成由 Web 轮询重试。④ 服务端按官方响应码细分 Harmony 失效 token，HTTP 非 2xx 也解析业务码，JWT 过期清缓存重签重试一次，`80100000` 按 success/failure 判定。最终干净包 `entry-signed-clean-push-audit-final.hap` 已用官方命令行工具构建并安装到本地 HarmonyOS 7.0.0(26.0.1) 模拟器：`bm dump` 可见 `PushMessageAbility`、`action.ohos.push.listener`、`ohos.want.action.home`、`action.system.home`、`ihui.push.open`；`aa start` 冷启动后日志两次 `register ok code=200`，页面加载正常。服务端 12 个推送相关测试文件 72 个用例全部通过。边界：模拟器无法人工制造真实 Push Kit 跨地区系统广播，但 2027-01-01 已在官方 HarmonyOS 模拟器上用临时诊断包完成三项实测并全部恢复干净代码重装最终包：① 临时把 `PushMessageAbility` 设为 exported 后用 `aa start` 单独冷启动（不启动 EntryAbility/Index），日志 `tokenUpdate listener registered`；在 Ability 内真实 `deleteToken()`→`getToken()` 得到新 112 位 token 后调用同一 `tokenUpdateCallback`，日志 `push token updated length=112`、`registering model=emulator`、`register ok code=200`、`stale unregister ok code=200`，生产设备表旧 token 停用、新 token 激活。② 登记在途竞态诊断包在 `registering` 发出后调用 `unregister()`，日志依次 `simulate race unregister state=1`、`register response ignored during logout code=0`、`unregister ok code=200`、轮询状态 `state@900ms=2`/`state@3000ms=2`，证明迟到登记被忽略且注销完成态稳定。③ 弱网诊断包把注销 URL 临时切到不可达地址，日志先 `unregister failed: Operation timeout`、期间轮询持续 `state=1` 未误报完成，切回真实地址后重试 `unregister ok code=200`、`state=2`；据此把 Web 等待截止从 3 秒调到 6 秒并补单测，Web 鸿蒙注销桥 8 个用例通过。三项诊断完成后已从提交版本恢复鸿蒙源码、重建并安装 `entry-signed-clean-push-audit-final2.hap`，干净包启动日志 `push token acquired length=112`、`register ok code=200`，生产设备表 `harmony` 4 条仅 1 条 active 且更新时间刷新。生产部署后按 `memberIds` 做在线推送验收时发现：同一用户名下有 FCM 设备且 `oauth2.googleapis.com` 连接超时，会让 FCM 换取 access token 抛异常并拖垮整批推送返回 504；已改为返回该条 `success:false` 并补单测，待随下一次主干部署上线。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
