<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 签到零客户端收口报告（2026-12-07）

> 目标：全平台签到不再依赖本机客户端；卸载客户端后照样跑；能自动签到的全部签掉；不能签的给出上游证据，不用“再登录一次”糊弄。
> 执行环境：Windows 服务器 `D:\IHUI-AI` / 生产 `D:\DevEnv\ihui-prod`；AI 服务 `IHUI-AI-SERVICE`（127.0.0.1:8803），API 生产 GREEN（127.0.0.1:8843）。

## 一、这次真正改掉的东西

### 1. 豆包：桌面客户端写腿换成“网页内发起”写腿

**事实**：豆包写接口 `POST /alice/ug/campaign/landing/checkin` 裸 HTTP 恒 `710010702`；不是频控，是缺 `msToken + a_bogus` 页面签名。桌面客户端 `f6O` 模块只在 `Doubao.exe` 的 bundle；网页 `/chat/` 没有这个模块。

**新路径**：
- 网页 `https://www.doubao.com/pc/agent-explore` 会加载 `incentiveTaskUgCampaignApiService`；
- 该模块暴露 `GetCampaignV3Detail` / `DailyCheckIn`，由页面请求层现算签名；
- 服务端无头 Chromium 注入号池 cookie 后直接调用该模块，不启动 `Doubao.exe`。

**已验证**：多次返回 `code=0`、`reward=400`、`checked_in=true`；一个账号实测连续签到 10/14 天。

**落地文件**：
- `scripts/doubao-web-checkin.mjs`（生产 `D:\DevEnv\ihui-prod\scripts\doubao-web-checkin.mjs`）
- `apps/ai-service/app/services/doubao_client_leg.py`（已改为只调网页写腿，不再拉起客户端）
- `apps/ai-service/app/services/checkin_doubao.py`（`DOUBAO_WEB_WRITE_LEG=1` 默认开；成功回写 `code=0/http_status=200`）

**运行边界**：每次使用临时空白 user-data-dir，退出即删；不读取、不复制用户 Chrome 配置，不依赖用户已打开窗口。Node 用 `D:\DevEnv\runtimes\node\node.exe`，Chromium 用 Playwright 缓存绝对路径；服务以 SYSTEM 运行也能找到。

### 2. Raccoon：映射缺口补上

`apps/api/src/services/relay-account-pool-checkin-sync.ts` 的 `PROVIDER_TO_CHECKIN` 原来 `raccoon: null`，但 Python `checkin_raccoon.py` 和 `_POOL_PLATFORMS` 都支持。已改为 `raccoon: 'raccoon'`（仓库与生产 `dist` 同步改），并把 3 个号池号重新绑回签到面。实测 3/3 返回 `今日额度已发放(幂等 granted=false)`，当前余额分别 850 / 627 / 1574。

### 3. Trae：17 个号池号全部进入签到面

原来签到侧 12 个启用，5 个号池号因缺 `deviceId/machineId` 被 `internal_checkin_pool` 拒绝；其中不少指纹其实还在签到行 `device_map` 里。已从签到行回填号池设备指纹，再重推凭证；实测 17/17 全部成功（1 个 `claim_ok`，其余 `skip_already`）。

### 4. MiniMax / ZCode：独立签到面重新启用

- MiniMax 工作号 id=47：今日 3 次成功但 `enabled=false`；已启用为 `manual/checkin_only`，不再被号池停用联动误关。
- ZCode 4 个账号：今日均有成功记录但全部 `enabled=false`；已启用为 `manual/checkin_only`，避免号池 401 把签到侧一起关掉。
- 这两个平台不绑定号池后再同步，避免下一轮 reconcile 又把它们关掉。

### 5. 签到重新启用时清墓碑

`checkin_store.apply_pool_state` 原来 `state=enabled` 只改 `enabled=true`，不清 `device_map.pool_deleted_at`；已补：启用时删除 `pool_deleted_at`。否则号池恢复了，签到侧永远带“已删除”标记。

## 二、当前真实结果（2026-12-07 23:5x，最新一条记录口径）

| 平台 | 签到启用 | 最新成功 | 最新失败 | 失败原因 |
|---|---:|---:|---:|---|
| Trae | 17 | 17 | 0 | — |
| Raccoon | 3 | 3 | 0 | — |
| MiniMax | 1 | 1 | 0 | 今日已签（幂等） |
| ZCode | 4 | 4 | 0 | 无可领计划（今日已领/未下发） |
| WorkBuddy | 5 | 4 | 1 | `ok502...` 0/360 积分 + HTTP 401，刷新返回 false，死号 |
| 豆包 | 9 | 6 | 3 | 2 个 `19390097993` 网页 API 仍 `710010702`；`李总` detail `710010702` |
| Qoder | 15 | 0（请求 15/15 均 200） | 15 | 15 个全部 `campaigns:[]` / “活动未下发或已结束”；不是 token 失效 |

合计：**54 个签到启用，35 个最新成功，19 个失败**。失败不是“调度器没跑”：同日 `checkin_records` 有完整执行记录。

## 三、为什么 Qoder 不是代码能修的

官方文档明确：2026-11-19 10:00 起，Qoder 国际版“每日领取 100 Credits”只面向 **Pro 试用期 / Lite / Pro / Pro+ / Ultra 个人付费订阅**；体验版（免费）用户不再开放。当前 15 个号 `GET /sash/api/v1/me/campaigns` 返回 200，但 `campaigns` 为空；有号的响应里只有“新客首月 5 折 / Flova 活动”这类 `VIEW_DETAILS`，没有 `CLAIM_BENEFIT` 的每日 100。代码按 `actionType=CLAIM_BENEFIT + claimStatus=CLAIMABLE` 领，没活动就不伪造成功。

这不是“再登录一次”“换客户端”“加个 cookie”能解决的；要么账号变成 Pro 试用/付费，要么等官方重新开放免费层。零成本前提下，代码侧没有可领取对象。

官方依据：<http://docs.qoder.com/zh/events/100credits>

## 四、为什么 WorkBuddy `ok502` 不是代码能修的

- 号池 `0/360` 积分，`health_status=down`，`temp_unschedulable=true`，`unschedulableSource=manual`；
- 签到 401 `token 已过期或无权限`；手动 `refreshOne` 返回 `false`，`cred_version` 不变；
- 这是账号上游额度/权限终态，不是本机缺客户端。其余 4 个 WorkBuddy 号今日 4/4 成功（`skip_already`）。

## 五、豆包剩余 3 个失败的上游证据

- `19390097993`（两个号池行）：网页 API 的 `GetCampaignV3Detail` 能返回，`DailyCheckIn` 仍抛 `710010702`；换 `pc_incentive_task_mvp_v1` 也一样；不是本机客户端缺失，也不是没签名（同一页面、同一模块、其他号成功）。
- `李总`：`detail` 直接 `710010702`，连活动详情都读不到；属于账号/活动资格问题。
- 其余 6 个豆包号今日全部 `claim_ok`，包括此前 0 成功的号；说明写腿链路本身已通。

## 六、零人工/永久保活的实际边界

已经做到的：
- 签到调度器常驻，AI 服务 `Automatic`；每日 00:05/08:05 主窗口，Qoder/ZCode 有补跑；本机不需要开豆包客户端。
- 豆包写腿由服务端无头 Chromium 完成；卸载 `Doubao.exe` 不影响。
- Trae/Qoder/WorkBuddy/MiniMax/Raccoon/ZCode 的签到引擎都是服务端 HTTP，不依赖桌面程序进程。
- Raccoon/Trae 的同步缺口已补；MiniMax/ZCode 不再被号池停用误关。

做不到的（上游事实，不是没写代码）：
- Qoder 免费号没有每日 100 活动对象；
- WorkBuddy `ok502` 账号 0 积分 + 401 + 刷新失败；
- 豆包 3 个号被上游 `710010702` 拦截，换场景/换设备/重试都不放行；
- 所有这些都需要上游恢复资格、账号解封或付费订阅，代码不能凭空造出权益。

## 七、复现与运维命令

```powershell
# 豆包单号网页签到（无客户端）
node D:\IHUI-AI\scripts\doubao-web-checkin-batch.mjs --only=19944895160 --limit=1

# 豆包全量
node --env-file=D:\DevEnv\ihui-prod\apps\api\.env --import tsx D:\IHUI-AI\scripts\doubao-web-checkin-batch.mjs

# 全平台单号触发（走 AI 服务内部 pool-run）
node --env-file=D:\DevEnv\ihui-prod\apps\api\.env --import tsx D:\IHUI-AI\scripts\run-checkin-all.mjs trae

# 看最新每号结果
psql -h 127.0.0.1 -p 8810 -U ihui -d ihui_dev
```

## 八、零点自动批次实测（2026-12-08 00:05，非手动）

APScheduler 的 `checkin_daily_midnight` 实际在 00:11（jitter 后）起跑，逐号串行执行。截至 00:34 的记录：

| 平台 | 自动批次记录 | 成功 | 失败 |
|---|---:|---:|---:|
| Trae | 17 | 17 | 0 |
| Raccoon | 3 | 3 | 0 |
| MiniMax | 1 | 1 | 0 |
| WorkBuddy | 4 | 4 | 0（`ok502` 冷却，未重打） |
| 豆包 | 8 | 4 | 4（旧进程的“网页写腿无输出”） |
| Qoder | 0 | 0 | 0（Qoder 独立 job 在 10:05） |

豆包这 4 个空输出暴露了两个并发窗口问题，已修：
- 结果同时写 `--output-file`，Python 以文件为兜底，不再把“stdout 被截断”当成无结果；
- `subprocess.run` 显式 `encoding='utf-8', errors='replace'`，解决 Windows 默认 GBK 解码中文 JSON 触发 `UnicodeDecodeError`、误报“网页写腿无输出”；
- Chromium 改 `--remote-debugging-port=0`，由浏览器自己选空闲端口并读 `DevToolsActivePort`，避免并发时随机端口撞车；
- 详情判已签改读 `checked_in_today`（原来只读 `checked_in`，导致已签号再次 POST 得到 710010702）；
- 调度入口加 `has_success_today`，同一账号今天已有成功记录就直接 `skip_already`，防止启动补偿把已成功写成失败。

修复后单号复测已不再“空输出”，失败会带真实上游 `710010702`；不是把失败伪装成成功。

## 九、2026-12-08 01:10 继续修复

### 豆包 24 小时滚动口径（本轮新增）

91（15754320340）与 113（15643495081）在 12-07 23:47 / 23:54 成功，12-08 00:05 后 detail 显示 `checked_in_today:false`、`last_checkin_date:2026-12-07`、`task_status:1`，但 `DailyCheckIn` 恒 `710010702`。历史记录显示它们 12-07 白天一直失败，直到 23:39/23:54 才成功，符合上游 24 小时滚动口径，不是零点没重置。

已加 `checkin_store.last_success_at` 与调度入口 24 小时判重：距上次真实成功不足 24 小时直接 `skip_already`，不再对同一个号撞写口。实测 91、113 均返回“按豆包上游 24 小时口径跳过”；下一次真实领取在 23:47 / 23:54 之后。

### 网页写腿空输出彻底修掉

`subprocess.run` 的 stdout 解码改为显式 UTF-8 + `errors='replace'`；106（19390097993）复测不再出现“网页写腿无输出”，而是真实返回 `710010702`。这说明此前的空输出是 Windows GBK 解码异常，不是账号成功或网络成功。

### Qoder 继续排查结论

对 5、14 两个号同时直连 `openapi.qoder.com.cn` 与 `openapi.qoder.sh`：CN 均 200，但只有订阅折扣/Flova 两个 `VIEW_DETAILS` 活动；国际站对这两张 CN 票返回 `TOKEN_EXPIRE / token is not active`。把号 5 的完整 `Cosy-MachineToken + Cosy-MachineType + code` 复制给缺设备头的号 14，活动清单没有变化。Qoder 15 个免费号没有每日 100 的 `CLAIM_BENEFIT` 对象，仍是上游资格问题。

### MiniMax 续期现状（必须如实记录）

MiniMax 的 refresh token 是**单次使用**：换票成功一次后旧票立即失效。本轮 01:03 的续期测试中，号池票换票返回过 200，但落库前进程异常，随后重放旧票得到 `invalid_grant: this refresh token can no longer be used`；`auth.json` 及 14 个历史备份全部同样失效。当前 access token 仍可使用到 2026-12-08 07:30，但 07:30 后需要重新授权一次，服务端已无法用旧 refresh token 续期。这是本轮唯一的凭证损失，已停止继续重放。

### WorkBuddy

号池只有 5 个 WorkBuddy 号：4 个健康（token 2027-01 到期，池侧可续），`ok502319984@gmail.com` 为 0/360 额度、401、10 年冷却，且没有可替换的备用凭据。不是缺客户端。

## 十、服务状态

- `IHUI-AI-SERVICE` Running / Automatic，8803 健康 200。
- `IHUI-API-GREEN` Running / Automatic，8843 健康 200；`IHUI-API-BLUE` Stopped / Manual（已收敛，避免蓝绿双活漂移）。
- `IHUI-API-ROUTER` Running / Automatic。
- 本次未创建任何数据库备份；直接改文件并保留最终结果。

---

**结论**：豆包“无客户端写签到”已从 0 打通到 6/9，Raccoon 3/3、Trae 17/17、MiniMax 1/1、ZCode 4/4、WorkBuddy 4/5；Qoder 15 个和 WorkBuddy 1 个、豆包 3 个是上游资格/死号/风控终态，不能用代码伪造成功。签到调度已全量覆盖 54 个启用账号，卸载客户端不影响服务端引擎。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
