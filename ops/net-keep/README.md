<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# ops/net-keep — 本机联网守护（NetKeep）

本目录是 IHUI-AI 桌面机「联网自愈 + 国际线路自动择优」体系的**唯一真源**（single source of truth）。
机器上 `C:\ProgramData\ihui-net-proxy` 与 `C:\ProgramData\ihui-net-heal` 里的脚本都是本目录的部署副本，
改脚本只改这里，然后跑 `proxy/install-tasks.ps1` 重新部署（见「部署 / 恢复」）。

体系的目标（李总定的口径，零付费）：

- 国内流量永远直连，不受任何代理影响；
- 国外流量有两条线，谁实测快走谁——**WARP 隧道** 与 **免费节点池（sing-box，127.0.0.1:7890）**；
- 节点池自动从全网公开免费订阅源抓取、测速、补充；坏了自己修，修不好自动退回 WARP，绝不断网。

---

## 1. 目录 ↔ 机器部署位置

| 仓库（本目录）                      | 机器上的部署位置                                         | 说明                                                                                                                                     |
| ----------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `proxy/proxy-guard.ps1`             | `C:\ProgramData\ihui-net-proxy\proxy-guard.ps1`          | 看门狗（每 2 分钟）                                                                                                                      |
| `proxy/line-race.ps1`               | `…\ihui-net-proxy\line-race.ps1`                         | 两条国际线路择优（每 10 分钟）                                                                                                           |
| `proxy/node-race.ps1`               | `…\ihui-net-proxy\node-race.ps1`                         | 15 个节点实测吞吐、固定最快节点（每 15 分钟）                                                                                            |
| `proxy/warp-heal.ps1`               | `…\ihui-net-proxy\warp-heal.ps1`                         | WARP 健康自检 / 接入点轮换（每 15 分钟）                                                                                                 |
| `proxy/node-speed-test.ps1`         | `…\ihui-net-proxy\node-speed-test.ps1`                   | 手动测速小工具                                                                                                                           |
| `proxy/config.json`                 | `…\ihui-net-proxy\config.json`                           | sing-box 配置种子（15 个节点槽 + 分流规则；运行中由 harvest 更新）                                                                       |
| `proxy/harvest/harvest.py`          | `…\ihui-net-proxy\harvest\harvest.py`                    | 全网免费节点抓取（每小时）                                                                                                               |
| `proxy/harvest/discover.py`         | `…\ihui-net-proxy\harvest\discover.py`                   | 订阅源自动发现（每天）                                                                                                                   |
| `proxy/harvest/selftest.py`         | `…\ihui-net-proxy\harvest\selftest.py`                   | harvest 解析自测                                                                                                                         |
| `proxy/harvest/sources.txt`         | `…\ihui-net-proxy\harvest\sources.txt`                   | 70 个公开免费订阅源                                                                                                                      |
| `proxy/install-tasks.ps1`           | `…\ihui-net-proxy\install-tasks.ps1`                     | **唯一部署 + 任务注册入口**                                                                                                              |
| `heal/net-guard.ps1`                | `C:\ProgramData\ihui-net-heal\net-guard.ps1`             | WARP 基础自愈（每 5 分钟）                                                                                                               |
| `heal/net-boot-heal.ps1`            | `…\ihui-net-heal\net-boot-heal.ps1`                      | 开机自愈（开机 15s）                                                                                                                     |
| `heal/net-baseline-guard.ps1`       | `…\ihui-net-heal\net-baseline-guard.ps1`                 | 排除表 / NRPT / 网卡基线守护（每 30 分钟）                                                                                               |
| `heal/baseline/warp-exclude.txt`    | `…\ihui-net-heal\baseline\warp-exclude.txt`              | WARP 排除表基线（4643 条国内段 + CF 段）                                                                                                 |
| `heal/baseline/rpt-baseline.reg.gz` | 部署时解压为 `…\ihui-net-heal\baseline\rpt-baseline.reg` | 被墙域名 NRPT 基线（约 4300 条，整表重建用）；原文件 3.3MB 超仓内单文件门限，故以 gzip（约 215KB）入仓，install-tasks.ps1 部署时自动解压 |
| `heal/baseline/rpt-domains.txt`     | `…\ihui-net-heal\baseline\rpt-domains.txt`               | NRPT 域名清单（可读版）                                                                                                                  |

不在仓库里的机器文件（运行态，`install-tasks.ps1` 不碰）：`sing-box.exe`、`geoip-cn.srs`、`geosite-cn.srs`、
`cache.db`、`*.log`、`*-state.json`、`harvest/seen.json`、`harvest/pending.json`、`harvest.lock`。

---

## 2. 体系怎么运转

### 2.1 两条国际线路

| 线路            | 载体                                                                                                                        | 国内流量                           | 观测/开关                                                                                |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| WARP 线（兜底） | Cloudflare WARP（TunnelOnly，MASQUE）+ 排除表放行国内段                                                                     | 直连                               | `line-race` 测速 `warpMbps`；系统代理关                                                  |
| 节点线          | sing-box 常驻 `127.0.0.1:7890`（mixed 口）/ `127.0.0.1:9090`（管理口）；`route.final = auto`（selector，15 槽 `n01`–`n15`） | `geosite-cn` / `geoip-cn` → direct | `line-race` 测速 `nodeMbps`；系统代理开（`ProxyEnable=1`，`ProxyServer=127.0.0.1:7890`） |

`line-race.ps1` 每 10 分钟两条线各测两次取大值，**差距 ≥2 倍才切换**（滞回防抖）；节点线 <5 Mbps
时立刻催一次节点测速（8 分钟冷却）。系统代理开关只影响走系统代理的浏览器类程序，其它程序默认走 WARP。

### 2.2 10 个计划任务（全部 SYSTEM / 隐藏 / 串行 IgnoreNew）

| 任务                 | 频率                               | 脚本                                                       | 执行上限 |
| -------------------- | ---------------------------------- | ---------------------------------------------------------- | -------- |
| `NetKeep-Proxy`      | 开机 +20s                          | `sing-box.exe run -c config.json`（常驻，崩溃重启 999 次） | 无       |
| `NetKeep-ProxyGuard` | 每 2 分钟（+开机 1 分钟）          | `proxy-guard.ps1`                                          | 2 分钟   |
| `NetKeep-Race`       | 每 10 分钟（:x2:30）               | `line-race.ps1`                                            | 5 分钟   |
| `NetKeep-NodeRace`   | 每 15 分钟（:09/:24/:39/:54:30）   | `node-race.ps1`                                            | 5 分钟   |
| `NetKeep-Harvest`    | 每小时（:44:42）                   | `harvest/harvest.py`                                       | 60 分钟  |
| `NetKeep-WarpHeal`   | 每 15 分钟（:14/:29/:44/:59:21）   | `warp-heal.ps1`                                            | 25 分钟  |
| `NetKeep-Discover`   | 每天 11:47:20                      | `harvest/discover.py`                                      | 15 分钟  |
| `NetKeep-Guard`      | 每 5 分钟（:x3/:x8:18）+ 登录      | `net-guard.ps1`                                            | 5 分钟   |
| `NetKeep-Baseline`   | 每 30 分钟（:18/:48:49）+ 开机 45s | `net-baseline-guard.ps1`                                   | 15 分钟  |
| `NetKeep-BootHeal`   | 开机 +15s                          | `net-boot-heal.ps1`                                        | 25 分钟  |

> 任务名一律 `NetKeep-*`：`IHUI-*` 前缀会被仓库里的计划任务防回潮脚本按 `IHUI*` 通配清掉（历史教训）。
> 所有周期触发器**不带 Duration**（无限重复）。旧版曾给 Race / NodeRace 写 30 天重复窗口，
> 到期会静默停摆——已根治；`deploy/win/ihui-deploy.ps1` 里还留有一段「剥 `<Duration>`」的兜底。

### 2.3 关键机制

- **看门狗 `proxy-guard.ps1`**：先看 14000 端口 / `harvest.lock` 是否被后台测速抓取占着（占着就跳过，不判故障；
  若是被超时终止的测速遗留孤儿实例则清掉后照常检查）→ 探 7890（子进程硬超时 9s、连试 3 次）→ 失败即杀旧
  sing-box 等它真退（让出端口与 `cache.db` 锁）→ 重启 `NetKeep-Proxy` → 还不通就立刻催一次 `NetKeep-NodeRace`；
  连续 4 次失败关系统代理退回 WARP；恢复后自动回开。每步覆盖写 `guard-step.txt`（卡在哪一步看它）。
- **节点择优 `node-race.ps1`**：起临时 sing-box（127.0.0.1:14000）逐个实测 15 槽下载吞吐，把 `auto` 固定到最快槽；
  整轮 235 秒时间预算（上限 5 分钟），到点按已测成绩结算；起手/收尾清残留测速实例。
- **抓取 `harvest.py`**：70 源 → 解析 vless/vmess/trojan/ss → TCP 可达 → 出网验证 + 实测速度 → ≥3 Mbps 就替换最差槽位
  （每轮最多进 5 个）→ `taskkill sing-box` → 重拉 `NetKeep-Proxy` → 催 `NodeRace`。
  并发抓不到的源逐个慢速补抓，但**限时**：总预算 `SLOW_BUDGET=900` 秒、单次超时 `SLOW_TIMEOUT=12` 秒，每补一个源就
  `utime(harvest.lock)` 刷新锁龄（本轮确实还在跑）；到预算就放弃剩余源继续走后面的解析/测速，绝不让补抓把 60 分钟任务上限撑爆。
  开跑时若发现 `harvest.lock` 还在、但写锁的 pid 已经不在了（上轮被上限杀掉没删锁）→ 记日志、清残留锁继续，不会整小时跳过。
- **WARP 自愈 `warp-heal.ps1`**：WARP 必须 `Status update: Connected` + 实测 ≥15 Mbps（两次取大，不等 `unstable` 字样）；
  不达标先原地重连（等 90 秒）再轮换接入点；失败冷却 20 分钟×次数（封顶 120 分钟）；全候选不行时切回相对最好的。
  抓取 / 节点测速占用带宽时（`harvest.lock` 或 14000 口）整轮跳过，**测速中途只要抓到它们起来也立刻作废本轮**（结果不可信，不动 WARP）。
  **18 分钟自设预算**（2026-12-26 23:54 实撞后新增）：任务时限 25 分钟，实测单个候选（改点 + 重连 + 测两次）最慢吃掉 11 分钟，
  所以本轮到 18 分钟就不再开新候选（剩余不足 4 分钟直接停）、先做收尾重连；换点前把 `rotating:true` 写进 `warp-heal-state.json`、
  收尾清掉——万一这轮还是被时限硬杀，下一轮开头看到 `rotating:true` 会先把接入点还原成 `lastEp` 再重连；
  开跑先清「写锁 pid 已不在」的残留 `warp-heal.lock`（否则其它守护还要多让路 15 分钟）。
- **自愈互斥锁 `warp-heal.lock`**（2026-12-26 21:44 实撞后新增）：`warp-heal.ps1` 一动手（重连 / 换点 / 测速）就在
  `C:\ProgramData\ihui-net-proxy\warp-heal.lock` 落锁、每步刷新、结束（含提前退出）删除；
  `net-guard.ps1`（5 分钟）、`net-baseline-guard.ps1`（30 分钟）与 `net-boot-heal.ps1`（开机观察 15 分钟）在调 `Repair-Warp` /
  重建排除表之前先看这把锁（存在且 15 分钟内）→ 让路只写日志，不重启 `CloudflareWARP` 服务、不 `disconnect`、不 `tunnel ip reset`。
  此前没有这把锁：warp-heal 换点断开 WARP 的空档被另两个守护当成「WARP 未就绪」抢着重启服务 + 断开兜底，
  3 个候选接入点全被自己的守护打断成「连接失败」，隧道被丢在坏接入点上。
- **基线守护 `net-baseline-guard.ps1`**：WARP 服务/模式（TunnelOnly）/排除表（对齐 `warp-exclude.txt`，缺就按基线重建）/
  NRPT（`IHUI-CFDNS`，少于 4300 条或类型坏→ 按 `rpt-baseline.reg`（仓内存 .reg.gz，部署时解压）整表重建）/ 网卡速率双工/选择性暂停 等。

---

## 3. 部署 / 恢复（换机、重装、重建）

管理员或 SYSTEM 身份：

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File ops\net-keep\proxy\install-tasks.ps1
```

脚本会先把本目录的脚本/基线拷到 `C:\ProgramData\ihui-net-proxy` 与 `C:\ProgramData\ihui-net-heal`
（`config.json` 只在目标缺失时播种，运行态文件不碰），再注册 10 个 `NetKeep-*` 任务，日志写
`C:\ProgramData\ihui-net-proxy\install-tasks.log`（末行 `DONE` 才算成功，逐任务有 `OK … | next=…`）。
只注册任务、不覆盖脚本：加 `-SkipCopy`。

前置（机器级，不在本仓库内，换机时要另装）：
`Cloudflare WARP`（TunnelOnly）、`sing-box.exe` v1.14.11 与 `geoip-cn.srs`/`geosite-cn.srs` 放在 `C:\ProgramData\ihui-net-proxy\`、
Python 3 在 `C:\Users\admin\AppData\Local\Programs\Python\Python315\python.exe`。

---

## 4. 自检（出问题先看这些）

| 看什么                  | 位置                                                                            |
| ----------------------- | ------------------------------------------------------------------------------- |
| 看门狗日志 / 进度记号   | `C:\ProgramData\ihui-net-proxy\guard.log`、`guard-step.txt`、`guard-state.json` |
| 线路择优结论            | `line-race.log`、`line-race-state.json`（`mode` = warp / node）                 |
| 节点测速成绩 / 当前选中 | `node-race.log`、`node-race-state.json`                                         |
| 抓取结果                | `harvest\harvest.log`、`harvest\harvest-state.json`、`harvest.lock`             |
| WARP 自愈               | `warp-heal.log`、`warp-heal-state.json`；`warp-cli --accept-tos status`         |
| WARP 基线               | `C:\ProgramData\ihui-net-heal\net-baseline.log`、`baseline-state.json`          |
| 内核日志                | `sing-box.log`                                                                  |

端口：7890（mixed）、9090（clash API）、14000（测速临时实例）。

---

## 5. 踩过的坑（别再试）

- **绝不要把节点 IP 加进 WARP 排除表**（2026-12-26 19:31 事故）：绝大多数免费节点只有经 WARP 才出得去；
  给 12 个节点 IP 加 /32 排除后节点线测速全 0、7890/9090 一度无响应。（v2rayN/其它工具踩过的同型坑）
- `warp-cli tunnel ip add-range / remove-range` 会让 WARP 变 "Settings Changed"→ 断线重连 30–65 秒，期间直连也断；
  批量改完要 `warp-cli --accept-tos connect` 显式拉起。
- WARP 建隧道常要 40–50 秒（排除表大）：判活别用 30 秒内的短超时，`warp-heal` 重连后等 90 秒。
- WARP 状态字符串必须判 `Status update: Connected`（`Disconnected` 里也含 connected 字样），别只看 `unstable`。
- 多实例争 `cache.db`（bbolt flock）会互等卡死：重启 sing-box 前先杀旧进程并等它真退。
- 别用 `IHUI-*` 当任务名（仓库防回潮脚本按 `IHUI*` 通配清理）。
- **三个守护不许同时动 WARP**（2026-12-26 21:44–21:57 实撞）：`warp-heal` 换点期间 `net-guard` / `net-baseline-guard`
  冲进来重启服务并断开兜底，把 3 个候选接入点全部打成「连接失败」；且当时 `NetKeep-WarpHeal` 执行上限只有 12 分钟，
  3 候选 × 90 秒重连等待还没走到收尾就被任务计划程序杀掉（`warp-heal.log` 没有收尾行、`warp-heal-state.json` 没更新）。
  已治：`warp-heal.lock` 互斥（见 2.3）+ 测速中途 busy 复检 + WarpHeal 上限放宽到 25 分钟。
- **harvest 慢速补抓不能无上限**（2026-12-26 21:48 实况）：56 个源并发没抓到 → 逐个慢速补抓，原来单次 30 秒超时 × 3 次重试 ×
  56 源最坏 88 分钟，把 60 分钟任务上限撑爆；被上限杀掉后 `harvest.lock` 留在原地，下一小时整轮抓取会按「锁未过期」
  直接跳过，期间 `warp-heal` / `line-race` / `proxy-guard` 还都因为锁龄 <45 分钟一直让路。已治：补抓总预算 900 秒 + 单次超时 12 秒 +
  每补一个源刷新锁龄 + 开跑先清「写锁 pid 已不在」的残留锁（见 2.3）。
- **warp-heal 轮换接入点必须自带预算**（2026-12-26 23:29–23:54 实撞）：上限放宽到 25 分钟后，第 2 轮换点（3 个候选，
  最慢一个耗 11 分钟）还是跑满 24 分钟，23:53 刚开始收尾重连就被 25 分钟时限截断（`LastTaskResult=267014`）——
  无收尾日志、`warp-heal-state.json` 没落盘、`warp-heal.lock` 残留、接入点停在半路的候选上。
  已治：18 分钟自设预算（剩不足 4 分钟不再开新候选）+ 换点前落盘 `rotating:true` / 收尾清掉 +
  下轮开头按 `rotating` 还原 `lastEp` + 开跑清死锁（见 2.3）。
- **开机自愈也要看自愈锁**（2026-12-27 00:18 重启时发现）：`net-boot-heal.ps1` 开机观察 15 分钟里每 10 秒巡检、
  见到 WARP 没连上（≥60 秒）或断网就调 `Repair-Warp`（disconnect/重启 `CloudflareWARP` 服务/断开兜底），
  原先不看 `warp-heal.lock`——开机观察期与 `NetKeep-WarpHeal` 撞上时会把换点再打断一遍。已治：加同款 `Test-HealBusy`，
  观察期 3 处调 `Repair-Warp` 前都先看锁，忙就让路（见 2.3）。
- 机器高负载（内存吃紧/大量进程）时，SYSTEM 计划任务启动会慢到几十秒甚至超时被杀（`LastTaskResult=267014`）——
  先看机器负载，别误判成脚本坏了。
- 原 `urltest` 按延迟选节点会挑到延迟低但吞吐 0.2 Mbps 的坏节点（如 n13），已废弃，改为实测吞吐的 selector。
- 自己搭 VLESS Worker（CF 1101）、WARP WireGuard、4 路并发、CDN 前置 vless、卫星免费 — 都已实测死路。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
