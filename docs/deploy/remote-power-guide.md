# 远程电源与远程开机交付手册（RP-59～RP-67）

> 适用范围：IHUI AI 远程控制（Python 独立被控端 v1）。
> 状态：代码与单测已落地并部署到生产；当前处于模拟灰度——服务端 `IHUI_REMOTE_POWER_SERVER=1` 已启用、本机被控端 `PowerMode=simulate`（不执行真实电源动作），已实测关机倒计时取消与审计写入；未执行真实关机/重启/睡眠/锁屏、真实跨机 WOL 与多引擎安全软件扫描。

## 1. 能力边界（先读）

- 默认关闭：服务端需 `IHUI_REMOTE_POWER_SERVER=1`；被控端 `PowerMode` 默认 `off`，可用 `IHUI_REMOTE_NO_POWER=1` 强制关闭（最高优先，压过 live）。
- 动作：锁定、睡眠、关机、重启；休眠属于“明确不支持 v1 的自动能力”——只有本机已启用休眠并上报能力后才显示入口，否则提示先在本地「电源选项」手工开启。
- 被控端范围：v1 仅 Python 独立被控端（`host.py` / `daemon.py`）具备电源能力；Tauri 桌面端明确不支持远程电源，也不会作为 WOL 中继。
- 防休眠默认「仅远控中保持在线」（`during_remote`），只保持系统不休眠；显示器默认允许自动关闭，若需要 DXCam 抓屏请显式传 `-KeepDisplayAwake`。
- 二次确认：先申请一次性 intent（60 秒有效，绑定账号+设备+动作），再提交执行；前端还要求输入共享确认短语，例如「确认关机」；非锁定动作支持 5–120 秒延时（默认 15 秒）与倒计时内取消。
- 安全底线：被控端只允许 `shutdown.exe /s` 或 `/r` 且不带 `/f`；不绕过锁屏、不强制结束程序、不执行任意命令；休眠不自动调用 `powercfg /h`。
- 账号隔离：所有 HTTP/WS 操作按登录用户校验设备归属，非本人设备返回 404，不泄露设备是否存在。

## 2. 组件与数据

- 共享契约单一来源：`packages/shared/src/constants/remote-power.ts`（动作/状态/模式/错误码/确认短语/中文展示）。
- 数据库：`remote_host_power`（主机电源快照与最近状态，不存 token/密码/完整 IP）与 `remote_power_audit`（审计：requestId、userId、deviceId、action、status、errorCode、delaySec、relayDeviceId、时间）。
- 幂等迁移文件：`packages/database/drizzle/20261228090000_remote_power.sql`。**上线前由数据库负责人在维护窗口执行**；本次交付未连接生产库、未执行迁移。
- 服务端：`apps/api/src/services/remote-power.ts`（状态机、限流/冷却、intent、WOL 中继、审计）、`apps/api/src/services/remote-power-persistence.ts`，WS 接线在 `apps/api/src/plugins/ws-remote.ts`，HTTP 接线在 `apps/api/src/routes/remote-devices.ts`。
- 被控端：`apps/desktop/remote-host/power.py`、`host.py`、`daemon.py`、`cred_store.py`；测试 `test_power.py`。
- 启动与轮换脚本：`scripts/remote-host-start.ps1`、`scripts/remote-host-refresh-token.mjs`；Web 交互 `apps/web/app/(main)/remote/**`；RN/小程序共享屏 `apps/mobile-rn/src/screens/RemoteScreen.tsx`（小程序 `pkg-mirror3/remote` 直接镜像 RN 屏）。

## 3. 配置开关

### 服务端

| 配置 | 默认 | 说明 |
| --- | --- | --- |
| `IHUI_REMOTE_POWER_SERVER` | 未设置=关 | 仅 `1` 时开放 `/api/remote/wake`、`/power-intents`、`/power`、`/power/cancel` 与管理员审计接口；关闭时返回 409 `power_disabled`。设备列表与主机票保持可用。 |

### 被控端

| 配置/参数 | 默认 | 说明 |
| --- | --- | --- |
| `-PowerMode off\|simulate\|live` 或 `IHUI_REMOTE_POWER_MODE` | `off` | 推荐先在 `simulate` 验证链路（不调用系统命令）；`live` 才允许真实系统动作。显式改电源配置时脚本会先停再配置，保存后需重新启动。 |
| `IHUI_REMOTE_NO_POWER=1` | 未设置 | 最高优先的紧急关闭闸：无论模式为何，一律按 `off` 处理。 |
| `-AntiSleepPolicy during_remote\|always\|off` 或 `IHUI_REMOTE_ANTI_SLEEP_POLICY` | `during_remote` | 只保持系统在线，不阻止显示器关闭；`always` 为常驻保持在线。 |
| `-KeepDisplayAwake` 或 `IHUI_REMOTE_KEEP_DISPLAY=1` | 关 | 仅在确有 DXCam 抓屏需求时开启，避免远程结束后显示器常亮。 |
| `%USERPROFILE%\.ihui\remote-host-cred.json` | DPAPI 加密 | Windows CurrentUser DPAPI 加密，临时文件原子替换并仅当前用户 ACL；旧明文可用 `cred_store.py --migrate` 迁移。凭据不进入命令行参数、日志或仓库。 |

## 4. 硬件与系统前置（逐项人工确认）

- 网卡：当前实测机型有线网卡 `Intel(R) Ethernet Controller (3) I225-V`，`*WakeOnMagicPacket=启用`、`powercfg /devicequery` 支持唤醒；但 `wake_armed` 尚无网卡，需要在「设备管理器 → 网卡属性 → 电源管理」人工勾选“允许此设备唤醒计算机”及“只允许幻数据包唤醒”。
- BIOS/UEFI：需人工开启 Wake on LAN / Power On by PCI-E（不同主板叫法不同），当前未改动 BIOS。
- 网络：需要一台与目标机**同一局域网（同一网段）**的在线被控端作为 WOL 中继；当前生产设备列表仅 `admin-pc-desktop` 一台，无第二台中继，真实跨机 WOL 验收尚未执行。
- 睡眠/休眠：系统支持 S3 睡眠；休眠当前未启用（v1 不自动开启，需本地「电源选项」或管理员手工启用后才会上报可用）。
- 自动登录：既有 `AutoAdminLogon=1` 保持原样（按已接受边界 D2，不修改、不写入文档密码）。
- BitLocker：当前会话非管理员，BitLocker 状态未判定；启用远程电源前请在管理员终端执行 `manage-bde -status` 人工确认恢复密钥可用，且关机/重启不会造成无法解锁。**本轮未改 BitLocker、未判定其状态。**
- 权限：当前会话 `SeShutdownPrivilege` 为 Disabled，真实 `live` 动作需在已登录桌面会话和足够权限下验证；不绕过系统锁屏或提权。

## 5. 安装、升级、状态与卸载（Windows）

以下命令都需要在仓库根目录的 PowerShell 7 中执行，且先确认脚本存在。**本次交付没有实际启用 live 或重启被控端。**

```powershell
# 查看当前状态（开机自启、看护任务、电源配置、进程、日志位置）
pwsh -File scripts\remote-host-start.ps1 -Status

# 首次/重新写入登录凭据并安装开机自启（凭据走 DPAPI 标准输入，默认电源关闭）
pwsh -File scripts\remote-host-start.ps1 -Setup -InstallAutostart

# 更新已有被控端电源配置（先停再配置；建议先 simulate，不要直接 live）
pwsh -File scripts\remote-host-start.ps1 -PowerMode simulate -AntiSleepPolicy during_remote

# 仅当需要抓屏常亮时追加；一般不要开启
pwsh -File scripts\remote-host-start.ps1 -PowerMode simulate -KeepDisplayAwake

# 停止被控端
pwsh -File scripts\remote-host-start.ps1 -Stop

# 卸载开机自启（不删除凭据与代码）
pwsh -File scripts\remote-host-start.ps1 -UninstallAutostart

# 刷新主机 token（读取走 cred_store 摘要，新 token 走标准输入，保留电源配置）
node scripts\remote-host-refresh-token.mjs --if-needed
```

- 日志：`%USERPROFILE%\.ihui\logs\remote-host.log`、`%USERPROFILE%\.ihui\logs\remote-host.err.log`；脚本错误日志同目录。查看日志时不要粘贴包含 token/配对码的整段原文到工单或聊天。
- 检查凭据摘要（不打印 token）：`apps\desktop\remote-host\.venv\Scripts\python.exe apps\desktop\remote-host\cred_store.py --summary-json`。
- 迁移旧明文凭据：`...\python.exe apps\desktop\remote-host\cred_store.py --migrate`。

## 6. 灰度与回滚

### 建议灰度顺序（每一步需负责人批准后执行）

1. 合并代码但保持 `IHUI_REMOTE_POWER_SERVER` 未设置；被控端 `off`，确认普通远程控制与设备列表不受影响。
2. 在维护窗口执行幂等数据库迁移，核对两张新表存在。
3. 服务端开启 `IHUI_REMOTE_POWER_SERVER=1`，先只将单台被控端设为 `-PowerMode simulate`，验证二次确认、倒计时、取消、审计与错误提示；不执行真实关机。
4. 观察 24 小时心跳/重连/内存/日志/误报，再由李总确认是否切 `live` 与默认开启。
5. 真实 `live` 动作与真实跨机 WOL 必须在独立验收窗口、在有人可物理接触目标机的前提下进行。

### 回滚（任一异常立即执行）

1. **最快速断电闸**：设置环境变量 `IHUI_REMOTE_NO_POWER=1`（或把被控端配置改为 `-PowerMode off`），重启/刷新被控端状态。
2. **服务端回滚**：移除或置空 `IHUI_REMOTE_POWER_SERVER`（非 `1` 即关闭电源/唤醒/审计接口，返回 409 `power_disabled`），重启 API 服务。
3. **前端回滚**：无需单独回滚；Web/RN 收到 `power_disabled` 会按业务中文提示，普通远程控制继续可用。
4. **数据库回滚**：两张表为新增表，不修改既有表；回滚版本可保留表（无副作用）或由数据库负责人在备份确认后人工删除。禁止未经备份直接删表。
5. **被控端卸载**：`pwsh -File scripts\remote-host-start.ps1 -Stop`，再 `-UninstallAutostart`；如需清除凭据，先由管理员确认无其他依赖再人工删除 `%USERPROFILE%\.ihui\remote-host-cred.json`。

## 7. 安全与审计

- 威胁防护已在服务端/被控端实现：账号归属校验、一次性 intent（60s TTL、单次使用、动作绑定）、设备互斥、30 秒冷却、每分钟 6 次限流、确认短语与延时、取消窗口、只读管理员审计。
- 管理员审计查询（只读）：`GET /api/admin/remote-power/audit`，需系统管理员权限；支持 `userId/deviceId/action/status/limit` 查询参数，`limit` 上限 200、默认 50；服务端开关关闭时返回 409 `power_disabled`。只返回审计业务字段，不返回凭据、完整 IP 或堆栈。
- 审计查看入口（**平台独占:Web 管理端**）：Web 后台「运营管理 → 远程电源审计」页面，可按动作/状态筛选、刷新与查看最近 200 条记录；中文业务动作、状态与错误说明均来自共享常量与五语文案。RN/小程序不提供后台审计入口。
- 安全软件边界：当前实测仅 Windows Defender 启用且实时保护开启，无火绒/360/腾讯电脑管家；多引擎零误报扫描属于后续验收窗口事项（按已接受 D7，本轮不安装第三方安全软件、不关闭/加白）。**不得把“仅 Defender 通过”写成“多引擎零误报已通过”。**

### 错误码与业务中文（摘要，完整映射见共享常量）

| 错误码 | 业务中文（错误码内部使用，界面已转中文） |
| --- | --- |
| `unauthorized` | 登录状态已失效，请重新登录后再操作 |
| `device_not_found` | 没有找到这台设备，或当前账号无权操作 |
| `device_offline` | 设备当前离线，无法执行该电源操作 |
| `power_disabled` | 这台电脑尚未开启远程电源能力，请在本地安装脚本中显式启用 |
| `hibernate_not_enabled` | 这台电脑尚未启用系统休眠；请在本地「电源选项」中手工启用后再试 |
| `intent_expired` / `intent_used` / `intent_invalid` / `intent_mismatch` | 确认已过期/已使用/失效或不匹配，请重新发起 |
| `device_busy` / `cooldown_active` / `rate_limited` | 已有操作进行中 / 操作过于频繁 / 次数过多，稍后再试 |
| `too_late` / `no_active_request` | 已进入执行阶段无法取消 / 当前没有可取消的操作 |
| `host_unreachable` / `cancel_failed` | 连接不上被控端 / 取消指令下发失败 |
| `permission_denied` / `privilege_required` / `os_command_failed` | 无权限 / 被控端权限不足 / 系统执行失败 |
| `wol_not_supported` / `no_mac` / `no_relay` / `relay_offline` / `relay_failed` / `target_timeout` | 未开启 WOL / 未上报网卡 / 无同局域网中继 / 中继离线 / 发送失败 / 90 秒内未上线 |
| `invalid_request` / `network_error` / `timeout` | 请求格式错误 / 网络异常 / 请求超时 |

## 8. 验证命令与当前验收状态

```powershell
# API 远程电源相关 5 个测试文件（本机实测 27 项通过）
cd apps\api
npx vitest run src/services/__tests__/remote-power.test.ts src/plugins/__tests__/ws-remote-power.test.ts src/routes/__tests__/remote-power-routes.test.ts src/plugins/__tests__/ws-remote.test.ts src/routes/__tests__/remote-host-ticket-sanitizer.test.ts

# 共享层契约 + 五语键完整性（7 项通过）
cd packages\shared
pnpm exec vitest run src/constants/__tests__/remote-power.test.ts

# RN 电源面板组件（4 项通过）
cd ..\..\apps\mobile-rn
pnpm exec vitest run src/components/remote/__tests__/remote-power-panel.test.tsx

# Web 远程电源组件接线锁（4 项通过）
cd ..\web
pnpm exec vitest run src/app-tests/remote-power-wiring.test.ts

# 被控端 Python 单测（本机实测 19 项通过）
cd ..\..
python -m unittest apps\desktop\remote-host\test_power.py -v

# 语法检查
python -m py_compile apps\desktop\remote-host\power.py apps\desktop\remote-host\host.py apps\desktop\remote-host\daemon.py apps\desktop\remote-host\cred_store.py
node --check scripts\remote-host-refresh-token.mjs
```

- 已通过：上述 API 测试（27 项）、共享层测试（7 项）、RN 组件测试（4 项）、Web 接线测试（4 项）、管理员导航相关测试（19 项）、Python 单测（19 项）、语法检查、本机 DPAPI 临时文件迁移演练（不泄漏 token）。
- 已通过但非完整验收：Web 页面类型检查中远程相关文件无新增错误（全仓存在并发基线错误）；RN 类型检查中本次远程文件无新增错误（全仓存在基线错误）；未完成真实浏览器/真机截图验收。
- 待后续验收窗口：灰度启用与 24 小时观察、真实 Web/RN/小程序截图与真机点击、真实关机/重启/睡眠/锁屏、真实 WOL（需第二台同 LAN 中继与 BIOS/网卡人工开启）、BitLocker 判定、多引擎零误报扫描。