<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 全平台签到保活收口（2026-12-08 11:15）

> 目标：零人工、服务端托管、卸载本机客户端不影响、换票不点死号。
> 环境：`D:\IHUI-AI` / 生产 `D:\DevEnv\ihui-prod`；AI 服务 `IHUI-AI-SERVICE` 8803；API BLUE 8842；DB `ihui_dev@127.0.0.1:8810`。

## 一、今天真正补上的永久保活能力

### 1. Trae：设备级假签到根因 + 换票覆盖根因，双根因都修了

- **根因 A：号池多号共用 device_id**。Trae 每日领取按设备维度幂等；同一 `device_id` 下只有第一个号能真领，其余号返回 `9095 当前设备今日已经签到`，旧代码记成 `skip_already` 假成功。
- **根因 B：号池换票重推 `device_map` 会整包覆盖签到侧 per-uid 设备记录**。即使一时隔离成功，下一次换票同步又把 17 个号打回共享 `pool_device_id`，第二天继续假成功。
- **修复**（`checkin_store.py`，commit `4d21cd2591`）：
  - 新建 Trae 账号或历史缺 per-uid 记录的号，自动按 `uid` 派生 15 位独立 `device_id` + 64 位 `session_id`，`rotated=True`；
  - 号池换票重推时做顶层字段合并，保留既有 per-uid 设备记录，不再整包覆盖。
- **实测**：用临时号走 `create_account`，自动得到 `device_id=398841151871789`、`rotated=true`、15 位；删除临时行。正式 17 个启用 Trae 号复查：`17/17 有独立记录、17 个互不相同、17/17 rotated=true`。
- **调度**：Trae 从主批次/08:05 拆出，独立 `10:30` 窗口 + `13:30` 补跑，避开 10:05 Qoder 批互斥。生产已注册 `checkin_daily_trae=30 10 * * *`、`checkin_daily_trae_retry=30 13 * * *`。
- **换票防重放**（commit `6bb775c26b`）：转发层 `doRefreshRowInPlace` 在账号锁内回读 `credVersion`，锁内旧 RT 重放直接返回最新行，不再拿已消费旧票打上游。

### 2. Raccoon：云主机守护从主配置迁到 include，平台重写主配置也不丢

- `/runtime/vm_supervisor/services/raccoon-keepalive.conf` 独立程序段，主配置 `[include]` 自动加载；
- `sudo supervisorctl -c /etc/mcp-vm/supervisord.conf status raccoon-keepalive` => `RUNNING pid 835`；
- 3/3 号云端 status 均 `ok`，到期 2027-01-06，滚动授权续 30 天。

### 3. 豆包：1 小时 `security_token_beat` 心跳 + 网页内写腿

- 心跳端点 `POST accounts.doubao.com/passport/doubao/security_token_beat/`，带 cookie + `x-tt-passport-csrf-token`（可为空）返回 `200 success`；生产 1 小时一轮，启动后 90 秒补轮。
- 写接口 `710010702` 不是缺签名：网页 `/pc/agent-explore` 的 `DailyCheckIn` 由页面 JS 现算签名，实测仍被拦；说明是账号级写口封禁，不是代码没补签名。
- 服务端无头 Chromium 临时 profile，不读用户 Chrome 配置；`Doubao.exe` 卸载不影响。

### 4. WorkBuddy / MiniMax / Qoder / ZCode 服务端续期

- WorkBuddy `refreshOne` 实测可推进 `cred_version`（#57 97→98），但账号本身 1001，不是票时间到期；
- MiniMax broker 每 30 分钟一拍、提前 4h 换票，09:45 #12 `expires_in=43200 rotated_rt=True`；
- Qoder token 到期 2027-01-06、RT 2027-10/11；无每日 100 活动对象，不是 token 死；
- ZCode JWT 无 exp，4/4 `ok=True code=0 无可领计划`。

## 二、当前真实结果（最新一条记录口径）

| 平台 | 启用 | 最新成功 | 失败 | 结论 |
|---|---:|---:|---:|---|
| Trae | 17 | 15 | 2 | #30 `1001`、#53 `4014`；RT `401 20101 refresh token is invalid`，access token 仍有效到 12-21，零成本无短信/RT 通道复活 |
| Raccoon | 3 | 3 | 0 | 云端 2027-01-06 |
| MiniMax | 2 | 2 | 0 | broker 自动续期 |
| ZCode | 4 | 4 | 0 | 无可领计划，非失败 |
| WorkBuddy | 5 | 4 | 1 | #57 `ok502` 0/360、401/1001；换票成功但上游仍拒，账号级终态 |
| 豆包 | 10 | 7 | 3 | #90 `710010702`；#106/#108 网页内 `DailyCheckIn` 仍 `710010702`，账号级写口封禁 |
| Qoder | 15 | 0 | 15 | 15/15 `campaigns:[]` / 活动未下发；官方免费 100 活动已结束，零成本无领取对象 |

合计：**56 个启用，35 个最新成功，21 个上游不可用**（Qoder 15 + 豆包 3 + Trae 2 + WorkBuddy 1）。

## 三、卸载客户端后哪些平台真能跑

| 平台 | 是否依赖桌面客户端 | 依据 |
|---|---|---|
| Trae | 否 | 服务端 JWT/RT + 设备证明；签到设备 per-uid 独立，换票走 pool 设备证明 |
| 豆包 | 否 | cookie + 心跳；写腿用无头 Chromium |
| WorkBuddy | 否 | 服务端 RT 刷新；客户端只影响镜像采纳，不影响池刷新 |
| MiniMax | 否 | broker 服务端换票 |
| Qoder | 否 | 服务端 token 直连 |
| Raccoon | 否 | 云主机 supervisord 常驻 |
| ZCode | 否 | JWT 直连 |

## 四、为什么剩下 21 个不是“再写点代码”

- **Qoder 15 个**：`GET /sash/api/v1/me/campaigns` 200，但 `campaigns=[]` 或只有 `VIEW_DETAILS`，没有 `CLAIM_BENEFIT + CLAIMABLE`。官方免费 100 Credits 活动 2025-07-30 结束，2026-11-19 起国际版免费层也不再开放。代码不能凭空造权益。
- **Trae #30/#53**：`ExchangeToken(DeviceProof)` 返回 `HTTP 401`、业务码 `20101 refresh token is invalid`；access token 仍有效到 12-21，但 RT 已被上游吊销。设备指纹恢复旧值重试仍 401，证明不是本次设备改造刷死，而是历史 RT 已死。零成本无短信/新 RT 通道。
- **WorkBuddy #57**：`ok502319984@gmail.com`，0/360 额度、1001/401；`refreshOne` 成功推进版本后，签到侧拿到新票仍 1001。账号级封禁/额度终态。
- **豆包 #90/#106/#108**：网页 UI 点“立即签到”也返回 `710010702`；同一页面其他号成功，排除缺签名/缺客户端。属于账号写口风控。

## 五、复验命令

```powershell
# AI 服务健康
Invoke-WebRequest http://127.0.0.1:8803/health

# Trae 设备隔离
psql -h 127.0.0.1 -p 8810 -U ihui -d ihui_dev -c "select count(*) total,count(*) filter (where (device_map ? (device_map->>'uid'))) has_rec,count(distinct jsonb_extract_path_text(device_map,device_map->>'uid','device_id')) devs from checkin_accounts where platform='trae' and enabled;"

# Trae 调度
Select-String D:\DevEnv\logs\svc-ai-nssm-err.log -Pattern 'checkin_daily_trae'

# Raccoon 云端
ssh 云主机 'sudo supervisorctl -c /etc/mcp-vm/supervisord.conf status raccoon-keepalive'
```

## 六、结论

能自动续期的活号已经全部服务端化，卸载客户端不影响；设备隔离和换票覆盖两个根因已修到“新建号自动隔离、换票后不丢”。

剩下的 21 个是上游资格/封禁/额度终态：Qoder 活动结束、Trae 两枚 RT 被吊销、WorkBuddy 一枚额度归零、豆包三枚写口封禁。零成本、无人工前提下，代码侧没有可执行路径；唯一恢复方式是账号侧重新授权/解封/付费，不属于“再开发一个自动保活功能”能解决的范畴。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
