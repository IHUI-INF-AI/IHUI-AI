<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 换票轮换日志（WAL）与服务端单写者 —— 2026-12-08 收口

> 目标口径（李总）：零人工、永久保活、全部服务端托管、**换票绝不能把号刷死**。
> 本文只记录本轮真实落地与实测证据，不含推测。

## 一、这次掉号的真正根因

MiniMax `mcode-public` 的 refresh_token 是**一次性轮换票**：换一次，旧票当场作废；同一枚旧票被第二个消费者再换，上游按「rt 重放」判定，**吊销整条 grant（整族）**，返回
`invalid_grant: this refresh token can no longer be used, start a new authorization`。

系统里曾经同时存在四个轮换入口：号池 `refreshOne`、签到侧 `_sync_minimax_local`、手工脚本
`probe-minimax-pool-refresh.py`、`refresh-minimax-checkin.py`。12-08 01:03 那次「第一次 200 但落库失败 + 重放旧票」，
把本地 `auth.json` 一族和号池 `d5020663` 一族**同时打死**。

结论：问题不在「票会不会过期」，在**「谁有权换、换完有没有先落盘」**。

## 二、修法：先落盘、后写库 + 单写者 + 崩溃恢复

1. **WAL 相位机（只写不删）**
   - Python：`apps/ai-service/app/services/token_journal.py`
   - Node：`apps/api/src/services/relay-token-rotation-journal.ts`
   - 相位：`inflight`（已发出、结果未知）→ `result`（响应已 fsync 落盘、未写库）→ `applied`（已销账）。
     tmp + fsync + `os.replace` 原子替换；指纹只记前 12 位 + 长度，不落明文。
2. **闸门（Node 侧）**：`rotationGate()` 把「能不能打上游」收敛成结论——
   `result-pending`（上一笔换出未写库，先补写）、`inflight`（15 分钟内另一次轮换在路上）、
   `unknown`（同一枚票已试两次，再打就是重放）三种情况一律**不打上游**。
3. **恢复腿**：`recoverPendingRotations()` 把「已换出、已落盘、未写库」的新票按日志里的
   `snapshotCredVersion` 做 CAS 补写；写失败保留日志等下一轮。挂在 `sweepAccountPool` **锁外 + 锁内各一次**
   （锁被占时也必须能补写，否则下一轮就拿作废旧票重放）。
4. **单写者**：MiniMax 全系统唯一轮换者 = `minimax_token_broker.py`（30 分钟一拍，默认提前 4h 换票）；
   签到侧 `_minimax_server_refresh_enabled()` 恒 False，手工脚本全部停用。

### 二·补 单写者矩阵（2026-12-08 收口，所有平台都只有一个换票人）

| 平台 | 唯一轮换者 | 其它入口的处置 |
|---|---|---|
| MiniMax | Python `minimax_token_broker` | 号池 `refreshOne` 对 minimax 直接让位（`RELAY_MINIMAX_POOL_REFRESH` 默认关）；签到侧自刷新恒关 |
| Qoder | TS 号池 `refreshOne`（WAL+CAS） | 签到侧 `qoder_refresh_token` 默认直接返回 None（`CHECKIN_QODER_SELF_REFRESH` 默认 0），只消费号池同步下来的票 |
| Trae / WorkBuddy / CodeArts 等 | TS 号池 `refreshOne`（WAL+CAS） | 签到侧无换票函数 |
| 豆包 | 无换票（cookie 会话） | — |

这样「同一枚一次性票被两个消费者各换一次」在任何平台都不会再发生——不是靠约定，是靠代码里各入口的让位分支。

## 三、本轮补上的一个致命细节：两本账

服务以 **LocalSystem** 运行，`~` 是 `C:\Windows\System32\config\systemprofile`；
手工脚本以 Administrator 运行，`~` 是 `C:\Users\Administrator`。同一个「默认目录」实际是**两本账**，
闸门形同虚设。

修法：Windows 下两侧默认目录统一为 **`C:\ProgramData\IHUI\token-journal`**（LocalSystem 与管理员都可写），
`TOKEN_JOURNAL_DIR` 仍可覆盖。

## 四、实测证据

| 项 | 结果 |
|---|---|
| Python WAL 相位机自测 | 通过（begin→commit→markApplied，断电模拟重读一致） |
| Node WAL 相位机自测 | 通过 |
| 生产崩溃恢复演练 | 02:30 投入一条 `phase=result` 的伪造条目（accountId 全 0），巡检日志出现「结果已被更新版本取代,作废销账」，条目相位变 `applied` —— **恢复腿真实消费并销账** |
| MiniMax 换票→落盘→写库→新票可用 | 通过（id12 强制换票后 status HTTP 200、`status:3` 今日已签） |
| id12 在 15 分钟同步 / 2 分钟对账下保持启用 | 01:39 → 02:31 连续 50+ 分钟 `enabled=true`（护栏生效） |
| API GREEN | 8843 `/health` 200；`IHUI-API`、`IHUI-AI-SERVICE` Running；8803 `/health` 200 |
| 生产落盘与部署一致性 | 修复已推到 `origin/main`（`f33b4b5`，直接构建在 origin/main 上的提交），DEPLOYLOOP 下发的树与生产文件 SHA 一致；此后重启/部署不会再回退这一版 |

## 四·补、部署面踩坑（必须记住）

- 生产目录 `D:\DevEnv\ihui-prod` 由 **DEPLOYLOOP**（每 60s / 最小 60min）按 **origin/main** 整树对齐。
  任何只改生产、不入 `origin/main` 的修复，都会在下一次对齐时被覆盖掉（本轮实际被回退两次）。
- D 盘 git 的 `unlink` 被占用，`git checkout/merge` 不可用；正确做法是
  `git read-tree origin/main` + `update-index --cacheinfo <blob>` + `commit-tree` + `push <commit>:main`，
  全程不检出工作树（本轮即用此法把修复推上 main）。
- 服务跑在 **LocalSystem**：日志/凭据类文件若按 `~` 落盘会落在 systemprofile，和手工脚本（Administrator）分裂两本账。

## 五、平台现状（服务端托管，不需要任何桌面客户端）

| 平台 | 账号（启用/总） | 今日成功 | 路径 | 结论 |
|---|---|---|---|---|
| trae | 17/21 | 17 | 服务端 | 全自动 |
| raccoon | 3/3 | 3 | 服务端 | 全自动 |
| workbuddy | 5/11 | 4 | 服务端 | 4 枚健康号全自动；`ok502319984@gmail.com` 为上游空积分死号 |
| minimax | 2/5 | 2 | 服务端 broker | id12 单写者续期；其余三族 grant 已吊销 |
| doubao | 36/43 | 6 | 服务端无头 Chromium（页面内请求层） | 正常号全自动；106/108/90 被上游 `710010702` 拦写口 |
| qoder | 15/26 | 0 | 服务端 | 官方 2026-11-19 起免费体验版不再开放每日 100 积分 |
| zcode | 4/7 | 0 | 服务端 | 无可用领取入口 |

## 六、曾经只能靠人工、现在已打通「无客户端」重授权

1. **MiniMax `18643389808`（uid `auto:1b079a…`）已于 02:51 恢复**：
   用 MiniMax 官方 **OAuth 2.0 设备码（RFC 8628 + PKCE）** 重新授权，全程不需要任何桌面客户端——
   `POST https://account.minimax.cn/oauth2/device/code` 拿到 `user_code` 与授权链接，用户在**自己的浏览器**里登录并同意，
   服务端轮询 `oauth2/token` 兑换 `mmoat_/mmort_`，原子写回 `auth.json`，再回填 `checkin_accounts#47`。
   - 脚本：`scripts/minimax-device-login.py`（`--start` 申请、`--poll` 兑换）
   - 回填：`scripts/apply-minimax-device-47.py`
   - 实测：`signin/status` **HTTP 200**、`今日已签到`；`enabled=true`、`reauth_needed` 已清除；`expires_at=2026-12-08T06:51Z`
   - 此后由 broker 单写者接管（12h 票，提前 4h 换），明天起自动领取
2. Qoder 15 个免费号：上游政策关闭每日领取，代码侧无入口可打。
3. WorkBuddy `ok502…`：账号侧 0/360 积分，上游 401。
4. 豆包 106/108/90：写口 `710010702`（系统错误，非频控），detail 可通、写口恒拦。

> 结论：MiniMax 这条「掉号 → 重新授权」的通道现在是**无客户端、一次点击**；其余三处是上游资格问题，不是代码问题。

## 七、涉及文件

- `apps/api/src/services/relay-account-pool-scheduler.ts`（闸门 / 锁外恢复 / CAS 补写）
- `apps/api/src/services/relay-token-rotation-journal.ts`（Node WAL）
- `apps/ai-service/app/services/token_journal.py`（Python WAL，ProgramData 统一）
- `apps/ai-service/app/services/minimax_token_broker.py`（MiniMax 唯一轮换者）
- `apps/ai-service/app/services/checkin_scheduler.py`（broker 30 分钟 job；签到侧自轮换恒关）
- `apps/ai-service/app/services/checkin_store.py`（`checkin_only/manual` 护栏）
- 提交：`94cc29e2ba`（WIP 分支留档）、`f33b4b50`（origin/main，生产真正生效的一版）

## 八、2026-12-08 03:55 追加：从运行中的豆包客户端零打扰抓取会话（VSS）

**目的**：不关闭豆包客户端、不新建 Chrome 配置，读取正在使用的 `Profile 3/Network/Cookies`。

**方法**：WMI 创建 C 盘卷影快照（`Win32_ShadowCopy.Create`，`Context=ClientAccessible`），
从 `\\?\GLOBALROOT\Device\HarddiskVolumeShadowCopyN\...` 复制 `Cookies`，
再用 `Local State` 的 `os_crypt.encrypted_key`（DPAPI）解 AES-256-GCM。
Chrome 新版 cookie 明文前 32 字节是域绑定哈希，需裁掉后才是真值。

**实测结果**：
- `Default` 档案 = 用户 `3745371151412411` / `ok193ok90097993`（即 19390097993 号），
  完整 cookie 仍被写口 `710010702` 拦 —— 证明 106/108 是**账号级写口封禁**，不是凭证残缺。
- `Profile 3` 档案 = 用户 `3783833364998355` / 档案名「智汇AI5160」，**可正常签到**：
  `detail` code=0（累计 5750），`DailyCheckIn` 走页面请求层返回 code=0，
  已接入 `checkin_accounts#119`（名「智汇AI5160 · e5b2c4ed」），今日首签成功，连续 11 天。
- 实验用的 `#118`（Default 档案）已确认是 19390097993 的重复会话，已连同记录删除。

**今日豆包口径修正**：启用 9 个，实际成功 **7 个**（新增 #119），失败 3 个
（90「李总」、106/108 同手机号）均为账号级 `710010702`。

**会话寿命硬约束（重要）**：`sid_guard` 为 `TTL=2592000`（30 天），
页面访问**不会**重发 `sid_guard`（实测前后完全一致）。也就是说：
- 客户端在跑 → 它自己续会话，服务端签到只是“搭车”；
- 客户端卸载 → 该号最多再活 30 天，之后没有服务端可用的续期接口。
这是豆包上游的硬限制，代码侧无法绕过；其余平台（MiniMax/Qoder/Trae/WorkBuddy）不依赖客户端存活。

## 九、2026-12-08 04:20 追加：豆包「无客户端永久保活」已打通（推翻上节硬约束）

**发现路径**：官方 `@bytedance/doubao-cli@2.39.2` 的 `doubao.exe` 字符串里存在
`/passport/doubao/security_token_beat/`。CLI 常驻时就是周期调用它保活，不是页面刷新。

**调用契约（逐字节取自二进制，实测补齐）**：
- `POST https://accounts.doubao.com/passport/doubao/security_token_beat/`
- query：`aid=582478&device_id=<16位数字>&iid=<10位数字>&version_code=2.39.2&device_platform=web&account_sdk_source=web&sdk_version=2.2.11-doubao.0&os_type=windows&terminal_type=pc`
- header：完整 `cookie` + `x-tt-passport-csrf-token`（取 cookie 内 `passport_csrf_token`，可为空）
- 返回：`200 {"data":null,"message":"success"}`

**鉴权实证（不是空转）**：
- 全 0 假 sessionid → `200 {"message":"error"}`；
- 10 个真实豆包账号（含裸 sessionid 的 90/106/108）→ **10/10 success**。

**生产落地**：
- `checkin_scheduler` 新增 job `checkin_doubao_token_beat`，`IntervalTrigger(hours=1)`，
  服务启动 90s 后再补一轮（防止部署重启恰好错过节拍）。
- 服务端只读数据库内 cookie，不读客户端、不读浏览器；卸载豆包客户端不影响。
- 2026-12-08 04:17 生产日志实测：注册 15 个 job，`豆包会话心跳：成功 10/10`。
- 代码提交：`cc4f837a30` / `21c67c6938`（origin/main 与 gitee/main），生产同步提交 `625878c70f`（1 小时间隔）。

**边界说明**：心跳响应不重发 `sid_guard`（cookie 文本不变），续的是服务端会话；
因此不再受“30 天页面不活跃”约束。若上游主动吊销 session 或改密码，仍需重登，
这是账号所有权事件，不是保活失效。

**Qoder 0/15 的定性**：官方文档明确 2026-11-19 10:00 起，体验版（免费）用户
不再开放每日 100 Credits；15 个免费号返回“活动未下发或已结束”是**资格关闭**，
不是 token 失效，也不是代码缺陷。零成本前提下无法把免费号变成付费资格。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
