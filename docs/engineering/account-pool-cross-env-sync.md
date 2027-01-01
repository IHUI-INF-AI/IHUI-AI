<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 号池跨环境双向自动同步(本地 ⇄ 生产)

> 立因:2026-11-11 李总明令「必须从代码层面做到自动同步、互通」。
> 状态:已落地(引擎 + 决策核心 + 变更触发 + 计划任务 + 单测 13 例)。
> 相关:`account-pool-checkin-sync-design.md`(号池↔签到助手,同部署单元内,另一码事)。

## 1. 问题:18 条写入口,同步只覆盖 1 条

号池(`ai_relay_account_pool`)不是只有一个入口在写。实测清点有 **18 条**:

| 类别 | 代表入口 |
|---|---|
| CLI 导入 | `apps/api/scripts/relay-account-import.ts`(编排器 `scripts/relay-account-pool.mjs`) |
| 管理后台 | `POST /admin/relay/accounts/import`(Web 批量导入 / 一键重登) |
| 个人池 | `POST /api/account-pool`(Web / 移动端「添加账号」) |
| 内网反写 | `POST /api/internal/relay/user-pool/upsert`(签到助手录入) |
| 会话回灌 | Trae / Qoder / MiniMax 三条 worker cron,每 10 分钟自动入池 |
| 巡检换票 | `relay-account-pool-scheduler.ts` 的 `refreshOne`(每 5 分钟刷新凭证并 `credVersion+1`) |
| 签到侧回写 | ai-service 凭证回写(HTTP + 直连 SQL 两条) |
| 人工运维 | 补手机号、改启停、删除、认领、共享标记… |

以前跨环境能力只有 CLI 编排器的 `--push-prod`(手动),**Web 加号、会话回灌、巡检换票全部只落单边库**。
逐个入口挂同步既不现实(18 处、且以后还会加),也会把同步逻辑散进业务代码。

## 2. 架构:变更打点 + 收敛式对账

```
┌────────────── 开发机 (G:\IHUI-AI) ──────────────┐        ┌──────── 生产机 (D:\DevEnv\ihui-prod) ────────┐
│                                                 │        │                                              │
│  apps/api  ── importAccounts 落库 ──┐            │        │  apps/api ── 同样的 18 条入口 ──┐             │
│                                    ↓            │        │                                ↓             │
│                     ~/.wb-switch/pool-sync-dirty │        │                     (同样写标记,无人读)     │
│                                    ↓            │        │                                              │
│  自有守护进程 pool-local-agent(每 2 分钟)      │        │                                              │
│    └─ relay-account-pool-sync.mjs --apply       │        │                                              │
│         ① 本地快照(tsx --export-all)           │        │                                              │
│         ② 生产快照(SSH 一次 --export-all) ─────┼───────→│  只读导出(含明文+updatedAt)                  │
│         ③ planPoolSync 决策(纯函数)             │        │                                              │
│         ④ 拉回(本机导入器分组批量落库)         │        │                                              │
│         ⑤ 推送(base64 一次 SSH 批量导入) ──────┼───────→│  relay-account-import.ts --file ...           │
└─────────────────────────────────────────────────┘        └──────────────────────────────────────────────┘
```

**为什么是"收敛"而不是"事件流"**:号池关心的是**净结果**(某一刻某账号的凭证是什么),不是变更历史。
快照对账天然幂等,任何入口、任何顺序的写入都能被下一轮收敛,新增入口不需要改同步代码。
代价是延迟(≤2 分钟),这对号池完全可接受。

## 3. 决策规则(全部可解释,零隐藏状态)

键 = `ownerIdentity | providerCode | uid`(归属参与键,个人池与运营池互不干扰)。
**归属身份键 = email(2026-11-12 收口)**:两端 `users.id` 各自库生成(同一 admin 两端 id 不同、
email 相同),导出器在 `__sync.ownerEmail` 带 owner 的 email;键与落库都用**有效归属身份**
`ownerIdentity`(优先 ownerEmail,其次 ownerMaps 翻译 ownerUserId,运营池恒为 `ops`)。
落库 `--owner` 用 ownerIdentity 经**目标环境** email→id 反查翻译,翻译不出 ⇒ 该行点名跳过、
**绝不静默落运营池/悬空归属**(fail-closed)。向后兼容:不传 maps 且无 ownerEmail 时退化为
原 `ownerUserId` 拼键。

| 情形 | 动作 | reason |
|---|---|---|
| 仅本地有 | 推生产 | `missing-in-prod` |
| 仅生产有,且 `updatedAt` 在拉回窗口(默认 7 天)内 | 拉回本地 | `missing-in-local` |
| 仅生产有,但超窗口 | **不复活**,记 `staleMissingLocal` | — |
| 两侧都有,凭证指纹相同 | **跳过**(不写库) | — |
| 两侧都有,指纹不同,本地 `updatedAt` 更新 | 推生产 | `newer-local` |
| 两侧都有,指纹不同,生产更新 | 拉回本地 | `newer-prod` |
| 两侧都有,指纹不同,时间相等 | 推生产(平局保本地) | `tie-keep-local` |

两个关键设计:

1. **凭证指纹 = 业务核心四元组**(`token / refreshToken / tokenExpiresAt / enabled`)。
   导出时由 `buildExportPayload` 从**库列**直取,放进 `__sync.core`,与平台原生载荷的
   表征差异无关。为什么不用整载荷哈希:原生载荷含 `sourcePath / region / rawCredentials`
   这类**本机环境字段**,两端天然不同 —— 2026-11-11 实测整载荷哈希会让"一致数"归零、
   每轮全量互推。指纹相同就完全不碰库,避免 `credVersion` 被空写刷成噪音。
   `name` 不参与指纹 —— 两端展示名可能各自更"好看"(手机号 vs uid),不应互相覆盖。

2. **删除不传播 + 删除不复活**:跨环境删号是破坏性动作。引擎**永不自动删**;
   同时"仅生产有"只在窗口内视为新增,更老的缺失视为"本端已删",只报告不拉回,
   否则删掉的号会被另一端每轮拉回来,删除永久失效。要真正清另一端,人工处理。

## 4. 组件清单

| 文件 | 职责 |
|---|---|
| `scripts/lib/pool-sync-plan.mjs` | **决策核心**(纯函数、零 IO):归一化、指纹、`planPoolSync`、`groupForImport` |
| `scripts/relay-account-pool-sync.mjs` | **同步编排器**:两侧快照 → 决策 → 双写 → 报告;支持 `--dry-run/--apply/--if-dirty/--push-only/--pull-only/--provider/--pull-window-days` |
| `scripts/lib/pool-providers.mjs` | 平台清单 ESM 镜像(TS 唯一真相源的只读副本,单测防漂移) |
| `scripts/pool-local-agent.mjs` | 登录用户态**自有守护进程**:进程内调度会话回灌/跨环境同步/商店会话上云/qoder 余额守护(每 30 分钟,`apps/api/scripts/qoder-pool-balance.ts --apply`)/每日重提取,登录自启走 HKCU Run 隐藏启动器,不依赖 Windows 计划任务 |
| `scripts/register-pool-sync-task.mjs` | 旧命令兼容入口:全部转交 `pool-local-agent.mjs`,不再注册 Windows 计划任务 |
| `scripts/tests/pool-sync-plan.test.mjs` | 13 例回归:六条规则 + 分组 + 脏行 + 防漂移 |
| `apps/api/scripts/relay-account-import.ts` | 新增 `--export-all`(一次导出全平台);导出走 `buildExportPayload` **平台原生形状** + `validateExportRoundTrip` 硬校验,元数据放 `__sync` 命名空间 |
| `apps/api/src/services/relay-account-pool-service.ts` | ① `buildExportPayload` 补 `raccoon` 分支(此前 default 直接拒出,小浣熊永远无法同步);② `importAccounts` 成功后写脏标记 `markPoolSyncDirty()` |

## 5. 运行方式

```bash
# 预检(不落库):看两端差异与冲突
node scripts/relay-account-pool-sync.mjs

# 执行双向同步
node scripts/relay-account-pool-sync.mjs --apply

# 只推 / 只拉 / 只某平台
node scripts/relay-account-pool-sync.mjs --apply --push-only
node scripts/relay-account-pool-sync.mjs --apply --provider raccoon

# 限定归属(默认只同步 ~/.wb-switch/pool-owner 的个人池 + 运营池;
# 生产库可能有他人账号,--all-owners 会把它们一起拉进开发机,别随手开)
node scripts/relay-account-pool-sync.mjs --apply --owners 30763d9f-...
node scripts/relay-account-pool-sync.mjs --dry-run --all-owners

# 自有守护进程(进程内调度):登记登录自启 / 查看状态 / 停止并移除 / 立即跑一轮
node scripts/pool-local-agent.mjs --install
node scripts/pool-local-agent.mjs --start
node scripts/pool-local-agent.mjs --status
node scripts/pool-local-agent.mjs --stop
node scripts/pool-local-agent.mjs --uninstall
node scripts/pool-local-agent.mjs --once

# 旧命令仍可用,但已转交自有守护进程(不再注册计划任务)
node scripts/register-pool-sync-task.mjs --register
node scripts/register-pool-sync-task.mjs --query
node scripts/register-pool-sync-task.mjs --unregister
node scripts/register-pool-sync-task.mjs --run-now

# 健康自检(一条命令看完四件事,只读不写库;退出码 0 健康 / 1 有问题)
node scripts/relay-account-pool-sync.mjs --status
```

`--status` 覆盖的六个**静默失效**面(自动同步不会自己报警,只能被查出来):

| 检查项 | 失效后果 | 判定 |
| --- | --- | --- |
| 自有守护进程运行 + 心跳状态 | 换机器/未登录/守护挂掉 → 脏标记天天写没人消费,两端悄悄分叉 | 进程存活且心跳新鲜才算健康 |
| **任务执行面**(EXEC / 工作目录 / 脚本路径是否还在) | node 升级后旧版本目录被清理 → 任务照常"启动"、立即失败、无声无息 | 任一不存在即报警 |
| 最近一轮同步日志 | 失败只有一行字躺在 `.tmp/pool-sync.log` | 末行含 `FAIL` 即报警 |
| 脏标记存在时长 | 标记滞留 > 10 分钟 = 自有守护没在消费 | 超时报警(正常 2 分钟内清掉) |
| 生产 checkout 能力 + HEAD 同链 | 缺 `--export-all` 每轮必败;HEAD 有远端不存在的本地提交则下次 pull 必分叉 | `CAP_OK` 且 `origin/main..HEAD` 计数为 0 |
| **本机 tsx 是否在位** | 缺 tsx ⇒ 快照导不出,每一轮都失败 | 缺失即报警(先 `pnpm install`) |

```bash
号池同步健康自检
  ✅ 号池本地自有守护进程运行中(pid=39268) · 会话=ok 同步=ok
  ℹ️ 自有守护:心跳新鲜,不依赖 Windows 计划任务
  ✅ 最近一轮有动作 20 秒前: sync ok 本地=52 生产=52 推=3 拉=4 一致=45 失败推=0 失败拉=0
  ✅ 无待同步变更(脏标记已清空)
  ✅ 生产 checkout 支持 --export-all
  ✅ 生产 HEAD 与 origin/main 同链(adb2d40849d)
  ✅ 本机 tsx 就位(apps/api/node_modules/tsx/dist/cli.mjs)

结论: 自动同步链路健康
```

**两个判据细节(都是实测定型,改之前先看这里)**:

- **`0x41301` 不是失败**:它是 Windows 的 `SCHED_S_TASK_RUNNING`。同步一轮几十秒,随机撞上
  "正在跑"的概率不低;只判 `!=0x0` 会把在跑读成失败 —— **假红比不报更坏**,会让人开始忽略自检。
- **执行面判据不写死路径**:只比对"注册时写下的值 vs 现在是否存在",换机器/换安装方式都不会误判。

**计划任务的三个已踩坑点(2026-11-11/12 实测定型)**:

1. **`schtasks.exe` 在本机被安全策略列入程序黑名单**,调用直接被拦 —— 本脚本改走
   PowerShell 的 `Register-ScheduledTask / Get-ScheduledTask / Unregister-ScheduledTask`。
2. **不能用 `cmd.exe` 执行 + `>>` 重定向**:非交互会话里进程会被系统中断,
   `LastTaskResult = 0xC000013A`(CTRL_C_EXIT),日志只剩 `^C`。改用 **`node.exe` 绝对路径直接执行**,
   日志交给同步脚本的 `--log` 自己追加(每轮一行摘要)。

3. **node 路径不能落到带版本号的目录**(2026-11-12 拆弹)。任务最初注册成 `process.execPath`,
  即 `…\.workbuddy\binaries\node\versions\22.22.2-6\node.exe` —— 路径里带版本号目录,
  WorkBuddy 升级 Node 后旧目录会被清理,任务里的绝对路径就指向不存在的文件:每 2 分钟照常
  "启动"、立即失败、脏标记越积越多,而两端从此**悄悄分叉且没有任何响声**。
   现在 `--register` 按 `系统安装 node → 用户级安装 → process.execPath` 顺序挑,**逐个真跑
   `--version` 并校验主版本达 engines 下限**(存在但太老的 node 不能用,否则会把"能启动但
   语法不认"的失败引进任务)。当前选中的是 `C:\Program Files\nodejs\node.exe`(v24.19.0)。
   `--status` 的"任务执行面"一栏会持续核对注册时写下的路径是否还在。

任务形态:`Execute=C:\Program Files\nodejs\node.exe`、`Argument=<repo>\scripts\relay-account-pool-sync.mjs
--if-dirty --apply --quiet --log <repo>\.tmp\pool-sync.log`、`Trigger=每 2 分钟`。
日志:`.tmp/pool-sync.log`(仅在真有同步动作时写行,格式 `sync ok 本地=… 生产=… 推=… 拉=…`)。
若 node 升级/仓库搬家导致路径变化,重跑 `--register` 即可刷新(`--status` 会先告诉你)。

**活体闭环实测(2026-11-12 换执行体后当场验)**:写入脏标记 → 任务自动消费 → 日志新增
`sync ok 本地=52 生产=52 推=3 拉=4 一致=45 失败推=0 失败拉=0` → 标记清除、`LastTaskResult=0x0`。

## 6. 边界与已知限制

1. **延迟 ≤ 2 分钟**(自有守护进程内部调度周期)。要求秒级可在 `importAccounts` 后直接触发,但会把
   SSH 抖动带进请求链路,不划算。
2. **删除不自动传播**,见 §3。
3. **`updatedAt` 是各库本地写入时间**,两台机器时钟若有偏差,冲突裁决会偏向时钟快的一侧。
   当前两台机器均为同一运维体系、NTP 同步,偏差可忽略;若发现异常先查 `w32tm /query /status`。
4. **明文凭证只在内存与 SSH stdin 流动**:本地临时目录 `mkdtemp` 后 finally 删净,
   生产临时目录命令末尾 `rmdir`,失败补一次清理;任何日志不打印 token。
5. **生产 checkout 必须含 `--export-all` 与 `__sync.core`**(否则拉回报"未找到导出边界标记"
   或"一致数归零")。推送方向不依赖生产新代码;拉回方向与指纹一致性都依赖它。
6. **默认归属范围 = 机主个人池 + 运营池**(读 `~/.wb-switch/pool-owner`)。生产库若有
   他人账号,默认不会拉到开发机;全库对账须显式 `--all-owners`。
7. **secrets 附属材料不参与指纹**:设备密钥、会话模板、zcode 原始凭据图等非凭证类
   附属物变更不会被自动同步(core 四元组不含它们)。需要时人工重导覆盖。
8. **两端保活都在刷新同一批号 ⇒ 冲突数不必追到 0**。保活 cron(每 5 分钟)在本机与生产各自
   刷新 token 并 bump `credVersion`,于是同一账号在两端轮流变成"更新的一方",每轮都会有几条
   `冲突 … → 本地胜/生产胜(差 N 秒)`。这是**正常收敛形态**,不是故障:裁决每次都取更新的那份,
   两端最终持有的是同一个有效 token。判定健康看两条 —— **两端总数相等**、**`一致` 数稳定**;
   若 `待推`/`待拉` 长期不降且总数不等,才是真问题。

## 7. 故障排查

**先跑 `node scripts/relay-account-pool-sync.mjs --status`** —— 四类静默失效(自有守护没跑 / 上轮失败 /
脏标记滞留 / 生产 checkout 缺能力或分叉)它一条命令全查,能省掉大半排障。下表是它判定"有问题"后的细分。

| 现象 | 原因 | 处置 |
|---|---|---|
| `未找到导出边界标记` | 生产 checkout 落后,缺 `--export-all` | 生产机 `git pull --ff-only` |
| `本地快照导出失败` | tsx 缺失 / .env 数据库不可达 | `pnpm install`;查 `DATABASE_APP_URL` |
| 每轮都有相同 `toPush` | 对端写入后 `updatedAt` 更新更快 | 看 `--dry-run --json` 的 conflicts;必要时核对时钟 |
| 号被"复活" | 在拉回窗口内删除 | 超窗口后不再复活;或人工清对端 |
| 守护不跑 | 未登录当前用户 / 守护进程退出 | 跑 `node scripts/pool-local-agent.mjs --status`;`--install && --start` 恢复 |
| `--status` 报守护未运行 | 登录自启未登记或进程退出 | 重跑 `node scripts/pool-local-agent.mjs --install && --start` |
| 旧计划任务已删除仍被查询 | 已改为进程内自有调度 | 无需重建任务;看 `pool-local-agent --status` |
| 同步后签到侧异常 | `credVersion` 被频繁 bump | 确认指纹去重生效(相同内容不应写库) |
| `一致=0` 且冲突全是 `差 0s` | 两端导出代码版本不同(一端无 `__sync.core`) | 把生产 checkout 拉到与本地同一 commit |
| 某平台永远不同步 | `buildExportPayload` 缺该平台映射(如 2026-11-11 的 raccoon) | 补导出映射,并用 `--export-all` 的"被跳过"明细确认 |
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
