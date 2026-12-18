<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# EdgeOne ↔ Cloudflare 自动切换方案（2026-12-06）

> 结论先说：**腾讯 EdgeOne 没有故障，是账号欠费 17 元导致站点被平台暂停**。2026-12-03 08:25 站点被置为 `paused`，三个加速域名全部 `offline`；08:45 `www` 的 DNS 被改回 Cloudflare 隧道橙云。之后公网入口一直走 CF 跨境回源，实测首屏 2–20 秒、偶发 502。

## 1. 现场证据（2026-12-06 22:39–23:10）

| 面 | 现读 |
| --- | --- |
| Tencent EO 站点 | `Paused=true`、`ActiveStatus=paused`、`PlanType=plan-free`，最后修改 `2026-12-03T00:25:52Z`（北京 08:25） |
| EO 加速域名 | `www` / `aizhs.top` / `api` 全部 `DomainStatus=offline`；`www` 证书 `deployed`，2027-01-16 到期 |
| EO 接入点 | `www.aizhs.top.eo.dnse0.com` → NXDOMAIN |
| Cloudflare DNS | `www` CNAME 于 `2026-12-03T00:45:34Z`（北京 08:45）改回 `b3888e68-….cfargotunnel.com`，`proxied=true` |
| 实测 | `www` 首页 TLS 6.98s / 总 20.2s，IPv4 复测 502；`/api/health` 30s 超时；本机源站 `127.0.0.1:8801` 200 / 11ms |
| 腾讯云余额 | **-17.00 元**（欠费 17 元，`IsAllowArrears=false`） |
| EO 写操作 | `ModifyZoneStatus Paused=false` → `ResourceUnavailable: 资源不可用`（欠费冻结） |

判定：这不是“EdgeOne 加速不好使”，是 **EdgeOne 被欠费停用 + 流量已切走**。不结清欠费，任何脚本都无法把 EO 拉起来；结清后本方案会自动恢复并切回。

## 2. 两个边缘的定位

| 边缘 | 角色 | 形态 | 实测 |
| --- | --- | --- | --- |
| EdgeOne（`www.aizhs.top.eo.dnse0.com`，灰云 CNAME） | 主用 | 国内节点，源站直填家宽公网 IP:8801，免费版不限流量/请求 | 历史 0.4–0.6s |
| Cloudflare Tunnel（`b3888e68-….cfargotunnel.com`，橙云） | 兜底 | 跨境回源到本机 cloudflared，再进 8801 | 2–20s，偶发 502 |

只切 **`www.aizhs.top` 一条 CNAME**。以下一律不动：

- `api.aizhs.top` / `sso.aizhs.top`：WebSocket 必须留在 Cloudflare（RP-7 实测 EO 免费版 `wss` 返回 404）。
- `bsm` / `ai` / `file`：各有独立入口，不参与本次切换。
- 裸域 `aizhs.top`：保持 CF 308 → www，最稳；真要迁 EO，需先把它的源站从旧 IP `175.17.193.167` 改成现出口 `139.212.92.123`。

## 3. 自动切换判据

### 3.1 探针

- 目标：`https://www.aizhs.top/api/health?edge_probe=<ts>`，校验 HTTP 200 且 body 含 `"status":"ok"`。
- 采样：每个 IP 2 次，最多 2 个 IP，共 4 次；取成功样本中位耗时。
- EO 探针：先 DoH 解析 `www.aizhs.top.eo.dnse0.com`，再带 `SNI/Host=www.aizhs.top` 直连 EO 节点 IP。
- CF 探针：CF 模式下用 DoH 解析 `www` 当前 A 记录直连；EO 模式下用 state 缓存的最后已知 CF IP（此时 `www` 已指向 EO，不能再用 DoH 取 CF IP）。
- 控制探针：`baidu.com` + `cloud.tencent.com` 至少一条可达；都不可达判“本地断网”，不切换。
- 源站探针：`http://127.0.0.1:8801/api/health` 必须 200 + `status=ok`；源站不健康不切。

### 3.2 档位

| 档位 | 定义 |
| --- | --- |
| EO 健康 | ≥2/3 成功，中位 ≤ 1.5s |
| EO 变慢 | ≥2/3 成功，中位 > 1.5s |
| EO 断流 | <2/3 成功（含 NXDOMAIN / TLS 失败 / 超时） |
| CF 健康 | ≥2/3 成功，中位 ≤ 6s |
| CF 断流 | <2/3 成功 |

### 3.3 切回 EdgeOne（CF → EO）

全部满足才切：

1. EO 站点未 `paused`、`www` 为 `online`、证书 `deployed` 且剩余 ≥ 7 天；
2. EO 接入点 CNAME 能解析出 A 记录；
3. 腾讯云余额 ≥ 0（欠费时平台冻结写操作）；
4. EO 连续 3 轮健康（默认 3 分钟一轮 ⇒ 至少 9 分钟）；
5. CF 不是“健康且更快”：CF 变慢/断流，或 EO 中位 ≤ CF 中位 × 0.7；
6. 距上次切换 ≥ 60 分钟，当日晋升 ≤ 3 次；
7. 本机源站健康、外网控制探针可达。

**紧急通道**：CF 连续 2 轮断流且 EO 本轮健康 ⇒ 立即切，不等 9 分钟。

### 3.4 切回 Cloudflare（EO → CF）

任一满足：

1. EO 连续 2 轮断流；
2. EO 站点 `paused` / 域名 `offline` / CNAME NXDOMAIN 连续 2 轮；
3. EO 连续 3 轮变慢，且 CF 不是断流；
4. 腾讯云余额 < 0（欠费会随时停服，先撤）；
5. EO 套餐不是 `plan-free`（防误购付费套餐，零成本闸）；
6. 证书未 `deployed` 或 7 天内到期。

距上次切换 ≥ 10 分钟；真故障可忽略冷却，但连续切换仍有滞回。

### 3.5 不切换

- 本机源站不健康（先修源站）；
- 本机外网控制探针不可达（可能本地断网，量不到边缘）；
- 两个边缘都断流（切了也一样，只告警）；
- `.ihui-agent/state/edge-switch.hold` 存在（人工检修）；
- `www` 的 CNAME 被人工改到既不是 EO 也不是 CF 隧道（记录为 `other`）：只记 `dns-unexpected`，不自动覆盖，避免和人工操作打架。

## 4. 切换动作与回滚

1. 读 CF 当前 `www` CNAME，备份到 `edge-switch-backup.json`；
2. PATCH 记录：
   - EO：`content=www.aizhs.top.eo.dnse0.com`、`proxied=false`、`ttl=60`；
   - CF：`content=b3888e68-….cfargotunnel.com`、`proxied=true`、`ttl=1`；
3. 轮询 API 记录生效（≤120s）；
4. 公网实测：DoH 解析必须落到目标边缘 IP（切 EO 校验 `*.eo.dnse0.com` 的 A 记录，切 CF 校验不是 EO IP），再按 IP + SNI `www.aizhs.top` 探测 3 次，要求 ≥2 次 200 + `status=ok`（CF 允许 `slow`）；这样不会把本地 DNS 缓存下 CF 的 200 误判成 EO 切换成功。
5. 验证不过 ⇒ 写回备份记录并告警；
6. 成功后更新 state、计数、发一封“已切换”邮件。

## 5. 告警纪律

只发真实状态变化/真故障：

- 切换成功（info/warning）；
- 切换失败已回滚（critical）；
- 两个边缘都断流（critical，30 分钟去重）；
- 腾讯云欠费（critical，24 小时去重）；
- EO 被停用/域名 offline（critical，24 小时去重）；
- 守护自身运行失败（critical，6 小时去重，如 CF Token 失效/API 权限变更）。

不对“变慢”“未判定”单独发信，避免误报。同一 `alert-id` 默认 6 小时去重；欠费/停用 24 小时。

## 6. 运行与人工控制

| 操作 | 命令 |
| --- | --- |
| 手动跑一轮 | `node ops/edge/edge-switch-guard.mjs --once` |
| 演练（不写 DNS） | `node ops/edge/edge-switch-guard.mjs --dry-run` |
| 只看状态 | `node ops/edge/edge-switch-guard.mjs --status` |
| 强制切 EO/CF | `node ops/edge/edge-switch-guard.mjs --force=eo` / `--force=cf` |
| 暂停自动切换 | 新建 `D:\IHUI-AI\.ihui-agent\state\edge-switch.hold` |
| 恢复自动切换 | 删除该 hold 文件 |
| 自检 | `node ops/edge/edge-switch-guard.mjs --self-test` |

计划任务：`IHUI-EDGE-SWITCH`，每 3 分钟，SYSTEM，`IgnoreNew`，通过 `edge-switch-hidden.vbs` 隐藏窗口。

状态/日志：

- `D:\IHUI-AI\.ihui-agent\state\edge-switch-state.json`
- `D:\IHUI-AI\.ihui-agent\state\edge-switch-backup.json`
- `D:\IHUI-AI\logs\edge-switch.log`

## 7. 欠费结清后的恢复（唯一阻塞点）

当前腾讯云余额 **-17.00 元**，EO 写操作被冻结。结清入口（控制台，需李总本人操作）：

- 充值：`https://console.cloud.tencent.com/expense/recharge`
- 欠费总览：`https://console.cloud.tencent.com/expense/overview`

结清后：

```powershell
node D:\IHUI-AI\ops\edge\resume-eo.mjs
```

它会依次：查余额 → `ModifyZoneStatus Paused=false` → 等域名 `online` → 等 CNAME 可解析 → `repair-eo-origin --apply` 同步源站 → `edge-switch-guard --force=eo` 切 DNS 并验证。任一步失败即停，不会把 DNS 切到不可用的 EO。

即使不跑这条命令，计划任务也会在余额 ≥ 0 后自动尝试恢复（`ModifyZoneStatus`），下一轮满足 3 连健康后自动切回。

## 8. 零成本边界

- EdgeOne 免费版官方口径：**不限流量、不限请求、长期有效、无超额费用**；本方案只使用免费版，不购买任何套餐/增值包。
- 欠费 17 元来自腾讯云账户既有账单，账单明细里的产品是 **COS 标准存储 / COS 流量**（资源 `ihui-genapp-assets`），不是 EdgeOne 免费版产生的流量费。结清它是为了让账号恢复“非欠费”状态，不新增任何付费套餐。
- 若未来 EO 站点 `PlanType` 不是 `plan-free`，守护会立即切回 CF 并告警，防止误购付费套餐。

## 9. 剩余风险与后续

1. **短信通道**：同一腾讯云账号欠费，短信发送也可能被限制；登录验证码受影响。结清欠费后一并恢复。
2. **COS 持续计费**：账单明细指向 `ihui-genapp-assets` 的 COS 标准存储/流量。结清欠费只能解除冻结，不能阻止下月继续产生几元到十几元账单。要真正零成本，需把该桶的静态资源迁到 Cloudflare R2（10GB 免费）或本机/CDN，再删除 COS 桶；这是独立于 EO 的下一件事。
3. **CF 跨境抖动**：在 EO 恢复前，www 仍可能 2–20s / 502；api 与 WebSocket 同样走 CF，无法零成本消除跨境段。
4. **裸域 EO 源站**：`aizhs.top` 的 EO 源站仍是旧 IP `175.17.193.167`，若以后要把裸域也切 EO，先改成当前出口 `139.212.92.123`。
5. **证书**：`www` EO 免费证书 2027-01-16 到期；到期前 30 天需确认自动续期，守护在剩余 <7 天时会切回 CF 并告警。
6. **家宽出口漂移**：`repair-eo-origin.mjs --apply` 已在 git-guardian 漂移分支自愈；恢复器在切回前也会再同步一次。

## 10. COS 退役（把欠费根因彻底删掉）

2026-12-06 23:46 起执行，2026-12-07 00:00 完成主要动作：

1. **停写并恢复 R2-only 备份**：`IHUI-GENAPP-ASSET-BACKUP` 已重新启用，仓库与生产两份 `gen-app-assets-backup.ps1` 都只备份到 Cloudflare R2（10GB 免费层），没有任何 COS 目标。
2. **COS 对象已清空**：欠费状态下 `DeleteObject` 仍可用，桶内 11 个对象 / 约 523.5MiB（含旧 APK、探针、一张真实资产）已全部删除；真实资产在 R2 有同 SHA-256 副本。旧 APK 备份不再保留，生产 APK 下载走站点 CDN 腿，不走 COS。
3. **空桶待删**：`DeleteBucket` 仍返回 `451 UnavailableForLegalReasons`；补缴 17 元后在腾讯云控制台删除空桶即可，空桶没有对象存储费。
4. **rclone COS 远端已移除**：`rclone listremotes` 只剩 `r2:`；`retire-cos.ps1` 已删除，不再保留任何 COS 迁移入口。
5. **零扣费哨兵**：`IHUI-ZERO-SPEND-GUARD` 每 10 分钟读一次账户余额，写 `D:\IHUI-AI\.ihui-agent\state\zero-spend-state.json`；欠费或余额比基线下降 0.01 元时写 `zero-spend-alert.json`。
6. **补缴二维码**：`D:\IHUI-AI\ops\edge\tencent-recharge-17.png`（扫码进腾讯云官方充值页，只充 17.00 元，不买套餐）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
