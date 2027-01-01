<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 2026-12-29 远程控制与远程电源收尾验收记录

## 结论摘要

- 已修复并提交被控端 `host_caps` 永不上报缺陷：`apps/desktop/remote-host/host.py`（提交 `c8497b764b`）。修复后生产 `/api/remote/devices` 对 `lichunchuan-desktop` 返回 `powerMode=simulate`、`actions=lock,sleep,shutdown,reboot`。
- 已在真机 Android（WIKO JLG-AN00，Android 14，720×1612）上复验：远程控制列表、设备实时预览（约 59 FPS）、电源按钮、关机二次确认弹窗（延时 15 秒、确认短语校验）、模拟关机倒计时与取消操作。
- 生产 API 实测模拟关机全链路：创建 intent → 30 秒倒计时 → `/api/remote/devices` 返回 `powerState=power_countdown` → 取消后恢复 `online`、`lastPowerAction=shutdown`、`lastPowerErrorCode=null`；管理员远程电源审计页已有新记录（截图 `p14-admin-remote-power-audit-prod.png`）。
- 真机预览依赖已在本机基础 Python 环境补齐（`av`、`dxcam`、`mss`、`aiortc`、`soundcard`、`opencv-python-headless`）；补依赖后 `LICHUNCHUAN 桌面` 预览编码正常（`h264_nvenc 640x268@60`、59 FPS）。
- 本机 C 盘 BitLocker 实测状态：`Conversion Status: Fully Decrypted`、`Protection Status: Protection Off`、`Key Protectors: None Found`，因此当前不存在 BitLocker 预启动解锁阻塞。

## 真机与生产证据

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 被控端电源能力上报 | `powerMode=simulate`、`actions=lock,sleep,shutdown,reboot` | `apps/desktop/remote-host/host.py` 修复 + 生产接口返回值 |
| 真机远程设备列表与电源按钮 | 显示 `LICHUNCHUAN 桌面`、`锁定/睡眠/关机/重启` | `rn-android-remote-power-list.png`、`rn-android-remote-power-actions.png` |
| 真机实时预览 | `LICHUNCHUAN 桌面` 59 FPS，`ADMIN-PC 桌面` 52 FPS | `rn-android-remote-preview-59fps.png` |
| 关机二次确认弹窗 | 标题与确认短语输入框显示正常 | `rn-android-remote-power-shutdown-dialog.png` |
| 模拟关机倒计时与取消 | 真机显示「将在 24 秒后执行关机」与「取消操作」；API 取消后恢复在线 | `rn-android-remote-power-shutdown-countdown.png`、生产接口与审计记录 |
| 管理员审计页 | 生产页面可见审计记录 | `p14-admin-remote-power-audit-prod.png` |
| 真机扫码入口 | 相机权限弹窗与扫码取景页可打开 | `rn-android-remote-scan-permission.png`、`rn-android-remote-scan-camera.png` |
| 真机 Web 协助码页 | `/remote` 在真机 WebView 正常显示连接入口与同账号在线设备 | `rn-android-web-remote-pairing.png` |

## 测试与检查

- `python -m py_compile apps/desktop/remote-host/host.py`：通过。
- `python -m unittest apps/desktop/remote-host/test_power.py`：19 项通过。
- 生产接口 `/api/remote/devices`、`power-intents`、`power`、`power/cancel`、管理员审计接口：本轮实测通过。
- 既有复核记录：共享层 17 项、Web 接线 16 项、API 远程/电源 26 项、RN 相关单测与真机走查见前序记录。

## WebView2 远控复验（2026-12-29 补充）

- 使用本仓 release 开发端复制出的独立标识 `com.ihui.desktop.dvy1` 测试实例（独立 WebView2 数据目录、单实例锁，不接触生产客户端 `com.ihui.desktop`），通过停靠浏览器 CDP 打开生产 `https://fast.aizhs.top:8443/remote`，以管理员短期令牌走同源 SSO 兑换登录，不触碰密码与验证码。
- 本地 simulate 被控端（设备 `lichunchuan-desktop`，6000×1440 桌面上报编码 1280×536）在线后，在页面点击设备卡片进入远控：页面显示「远程控制 / 断开 / 画质 / 文件 / 剪贴板 / 声音 / 终端 / 小窗 / 手柄 / 更多 / 直连传输中」，画布为 1280×536，实时显示被控桌面真实画面；工具条「直连传输中」、缩放 100% 与底部「缩小 / 放大 / 复位 / 键盘」均正常。点击「断开」后「直连传输中」消失，会话正常退出。
- 证据：`docs/audits/assets/2026-12-29-closeout/webview2-remote-session.png`（隔离开发端 WebView2 实际远控画面截图）。

## 弱网端到端实测（RP-23，2026-12-29 补充）

**测试口径与环境边界**：云主机侧测试容器无 `CAP_NET_ADMIN`（`tc qdisc add` 与 `ip link add ifb0` 均返回 `Operation not permitted`，内核也未装载 `sch_netem` 模块），因此**未能使用 Linux 内核 `tc netem` 做系统级注入**。本轮采用云主机上的**用户态传输层弱网代理**：客户端经代理连接真实生产 `wss://fast.aizhs.top:8443/ws/remote?role=viewer&token=…&deviceId=lichunchuan-desktop`，向生产房间里的真实 Python 被控端发 `start`（8 Mbps、30 fps、1280 宽、AVCC），代理对下行字节做令牌桶限速、双向各加 `RTT/2` 延迟；丢包以「随机丢弃 5% 下行视频帧消息」在 WebSocket 应用层模拟（不是 TCP 丢包，不会破坏 TLS）。每项采集 12 秒；应用层 `ping` 的 pong 与视频帧共用同一 WebSocket/TCP 连接，饱和时限速排队会抬高观测 RTT，表中 `RTT` 是包含排队等待的端到端应用层往返，不是纯链路 RTT。

| 场景（8 Mbps 推流源） | 首帧 ms | 帧数 | 平均帧率 | 平均码率 Mbps | 帧间隔 p50/p95/max ms | 应用层 RTT 均值/最大 ms | 5% 帧丢弃数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 直连生产基线（无代理） | 231 | 354 | 30.14 | 7.925 | 29.2 / 80.5 / 150.9 | 78.0 / 106.8 | 0 |
| 5 Mbps，RTT 0，5% 丢帧 | 616 | 216 | 18.97 | 4.988 | 53.9 / 76.6 / 336.6 | 1655.8 / 3486.9 | 12 |
| 1 Mbps，RTT 0，5% 丢帧 | 1235 | 48 | 4.46 | 1.062 | 266.9 / 553.1 / 1501.4 | 3986.4 / 8977.5 | 1 |
| 5 Mbps，RTT 150ms，0% 丢帧 | 1627 | 127 | 12.21 | 3.127 | 76.0 / 79.4 / 263.4 | 2724.5 / 5845.8 | 0 |
| 5 Mbps，RTT 300ms，0% 丢帧 | 1634 | 67 | 6.42 | 1.582 | 151.2 / 154.7 / 305.6 | 3217.6 / 6944.1 | 0 |
| 5 Mbps，RTT 150ms，5% 丢帧 | 1411 | 135 | 12.74 | 3.091 | 76.0 / 76.9 / 216.1 | 2389.3 / 4959.9 | 8 |
| 5 Mbps，RTT 300ms，5% 丢帧 | 1668 | 67 | 6.42 | 1.598 | 151.2 / 153.7 / 290.2 | 3316.9 / 8196.4 | 5 |
| 1 Mbps，RTT 150ms，0% 丢帧 | 1995 | 42 | 4.25 | 1.010 | 75.9 / 576.7 / 1883.1 | 3637.6 / 8587.8 | 0 |
| 1 Mbps，RTT 300ms，0% 丢帧 | 4900 | 28 | 3.94 | 0.857 | 151.5 / 554.9 / 669.8 | 2263.3 / 4018.3 | 0 |
| 1 Mbps，RTT 150ms，5% 丢帧 | 1809 | 42 | 4.12 | 1.007 | 170.1 / 550.9 / 1469.5 | 2915.1 / 7393.1 | 2 |
| 1 Mbps，RTT 300ms，5% 丢帧 | 2145 | 36 | 3.58 | 0.859 | 152.1 / 608.7 / 1542.8 | 3053.8 / 6604.0 | 4 |

- 基线直连达到 30.14 fps / 7.925 Mbps，首帧 231 ms，链路应用层 RTT 均值 78 ms，`paired/monitors/ready` 均正常收到，无断线。
- 1 Mbps 限速下实测吞吐稳定贴近上限（0.857～1.062 Mbps），但帧率降到约 3.6～4.5 fps、最大帧间隔 0.67～1.88 s；5 Mbps 下实际约 1.58～3.13 Mbps、6.4～12.7 fps（RTT 0 时约 19 fps）。本轮弱网探针是**固定 8 Mbps、不执行自动降档的裸 WebSocket 客户端**，因此读数反映高码率源在弱网链路下的背压表现（被控端侧靠发送背压被动压低产出）；产品 Web/RN 页面已有独立的自适应画质控制器（共享层 `evaluateRemoteQuality`：连续低质量降档、连续健康升档、8 秒冷却、手动锁定后跳过，默认档 1.2 Mbps 流畅），本轮没有通过真实页面在弱网下复验该控制器的端到端表现，不能把上述固定源读数当成产品自适应结果。
- 5% 帧丢弃下连接未中断，仍能持续收到帧与心跳；所有弱网场景首帧均到达，未出现会话掉线。
- 本次未完成的内核级 `tc netem` 复测（需具备 `CAP_NET_ADMIN` 的宿主机或独立测试机）已于 2027-01-01 在下节补齐，不能用本节的用户态代理读数冒充内核级系统实测。

## Linux 内核 tc netem 弱网复测（2027-01-01 补充，RP-23）

- **环境**：GitHub Actions 托管 Ubuntu runner（内核 `7.0.0-1024-azure`，`sch_netem` 可用）；在独立网络命名空间 `netem` 内建 veth 10.200.0.1/10.200.0.2，对 veth 两端各施加 `tc netem`（带宽 5/1 Mbit、双向 half-RTT 75/150ms、丢包 0/5%），不改 runner 主网卡；经 netns 出网连接真实生产 `wss://fast.aizhs.top:8443/ws/remote?role=viewer&deviceId=lichunchuan-desktop`（生产在线 Python 被控端）。每次采集 12 秒；测试客户端为裸 WebSocket 固定 8 Mbps / 30 fps / 1280 宽（产品被控端现行版本会强制最低 60 fps），不执行自动降档。
- **补测**：第一次矩阵运行 `53037289669` 中 `netem_1mbps_rtt300_loss0` 因连接握手超时失败；第二次运行 `53038188944` 将连接超时放宽到 60 秒并重试后成功。下表合并两次运行，12 个组合全部有读数。原始读数与运行日志存 `docs/audits/assets/2027-01-01-netem/`（`netem-matrix-results.jsonl`、`netem-matrix-run.log`、`netem-rerun-results.jsonl`、`netem-rerun.log`）。应用层 RTT 为同一条 WebSocket 上 `ping/pong` 往返，饱和时包含视频排队等待，不是纯链路 RTT。

| 场景（8 Mbps 固定推流源） | 首帧 ms | 帧数 | 平均帧率 | 平均码率 Mbps | 帧间隔 p50/p95/max ms | 应用层 RTT 均值/最大 ms |
| --- | --- | --- | --- | --- | --- | --- |
| 直连基线（无 netem） | 1169 | 651 | 60.10 | 8.031 | 16.1 / 25.5 / 199.2 | 281.9 / 768.7 |
| 5 Mbit，RTT 0，丢包 5% | 1121 | 52 | 4.86 | 0.661 | 208.5 / 406.9 / 619.8 | 4766.6 / 9212.9 |
| 1 Mbit，RTT 0，丢包 5% | 1182 | 46 | 4.18 | 0.570 | 258.9 / 482.2 / 613.0 | 9299.5 / 9299.5 |
| 5 Mbit，RTT 150ms，丢包 0% | 1544 | 360 | 34.59 | 4.628 | 26.3 / 33.5 / 297.3 | 3154.9 / 5286.0 |
| 5 Mbit，RTT 300ms，丢包 0% | 1501 | 341 | 32.40 | 4.335 | 26.3 / 35.9 / 426.3 | 3732.9 / 5933.9 |
| 5 Mbit，RTT 150ms，丢包 5% | 2521 | 23 | 2.33 | 0.325 | 390.9 / 729.6 / 923.5 | 448.1 / 448.1 |
| 5 Mbit，RTT 300ms，丢包 5% | 2584 | 13 | 1.34 | 0.194 | 772.4 / 1296.1 / 1509.1 | 607.2 / 607.2 |
| 1 Mbit，RTT 150ms，丢包 0% | 1550 | 77 | 7.28 | 0.984 | 131.5 / 167.4 / 836.7 | 2999.8 / 5497.2 |
| 1 Mbit，RTT 300ms，丢包 0%（补测） | 2325 | 71 | 7.29 | 0.986 | 137.4 / 179.3 / 824.7 | 2858.6 / 5033.5 |
| 1 Mbit，RTT 150ms，丢包 5% | 2097 | 22 | 2.17 | 0.303 | 441.8 / 801.6 / 1244.3 | 498.0 / 498.0 |
| 1 Mbit，RTT 300ms，丢包 5% | 3161 | 15 | 1.66 | 0.237 | 549.7 / 1482.8 / 1812.6 | 593.8 / 593.8 |
| 1 Mbit，RTT 150ms，丢包 0%，1.2 Mbps 流畅档（60 fps / 960 宽） | 870 | 513 | 46.02 | 0.926 | 21.3 / 47.8 / 287.0 | 1740.7 / 2863.0 |

- 直连基线 60.10 fps / 8.031 Mbps；5 Mbit 且 0% 丢包在 RTT 150/300ms 下分别保持 34.59/32.40 fps、4.628/4.335 Mbps，首帧约 1.5 秒；1 Mbit 且 0% 丢包在 RTT 150/300ms 下为 7.28/7.29 fps、0.984/0.986 Mbps。
- 一旦叠加 5% 包丢弃，TCP 吞吐明显受挫：5 Mbit 下 1.34–4.86 fps / 0.194–0.661 Mbps，1 Mbit 下 1.66–4.18 fps / 0.237–0.570 Mbps；全部场景仍保持连接并持续收到帧与心跳，首帧均到达，未出现会话掉线。
- 1.2 Mbps 流畅档请求（60 fps / 960 宽）在 1 Mbit + 150ms + 0% 丢包下实测 46.02 fps / 0.926 Mbps，首帧 870ms，帧间隔 p95 47.8ms、最大 287ms。
- **口径**：本轮仍是固定码率裸 WebSocket 客户端，不执行自动降档；不能把固定 8 Mbps 源在 1 Mbit 下的 7.28 fps 当作产品自适应后的最终状态。产品 Web/RN 页面的自适应画质控制器未在本轮内核 netem 下做真实页面端到端复验，保持上文原有边界说明。至此 RP-23 唯一剩余外部项“Linux tc netem 内核级弱网复测”已补齐。

## Web 同档位 ABR 与拥塞即时降码率补齐（2027-01-01 补充）

- **发现的缺口**：Web 远程页默认把档位控制器 `floor/ceiling` 同时锁在 `uhd`（保留李总要求的 1080p60 清晰度下限），导致 `evaluateRemoteQuality` 实际空转；同时 Web 页未接入共享同档 ABR，`viewer_congested` 控制消息也被忽略。弱网下只能等被控端发送背压被动掉帧，只有 RN 原生远控具备档内码率自适应。
- **共享层**：`packages/shared/src/constants/remote-quality-controller.ts` 新增 `REMOTE_BITRATE_WARMUP_MS`（10 秒）与 `REMOTE_BITRATE_EVAL_INTERVAL_MS`（1 秒）作为 Web / RN 唯一来源；RN `NativeRemoteControlScreen.tsx` 删除端内重复常量并改引共享层，不改变既有 ABR 判据（0.72 收缩、1.25 抬回、1.5Mbps 下限、12 秒恢复冷却）。
- **Web 接线**：`apps/web/app/(main)/remote/page.tsx` 接入共享 `createRemoteBitrateState` / `evaluateRemoteBitrate`：仅 streaming 且页面可见时按 10 秒预热、每秒最多一次评估；码率变化只改 `start.bitrateMbps` 并带 `rebuild=true` 让被控端真正应用新码率（AVCC 单改码率由编码线程原地换编码器，不重建采集/缩放/转色管线），fps/宽度/当前画质档位保持不变；手动选档、恢复本地偏好与断开会话时把 ABR 重置为该档位完整码率。`use-remote-control-handler.ts` 增加 `viewer_congested` 分支，调用共享 `reduceRemoteBitrateNow`，不等预热与冷却立即收一档。
- **流畅档 1.2Mbps 一致性修复（同日追加）**：旧 `createRemoteBitrateState(maxMbps)` 把 `capMbps` 与 `maxMbps` 都强制抬到 1.5Mbps 下限，导致流畅档（档位起播 1.2Mbps）在 RN 原生远控实际按 1.5Mbps 起播、与 Web 端 1.2Mbps 起播不一致；现改为以档位起播码率为上限，档位值本身低于 1.5Mbps 时保持 1.2Mbps 且不再下调，其余档位仍守 1.5Mbps 下限。
- **中继安全码率上限统一（同日追加）**：被控端 `host.py` 对非 P2P 直连请求本来就会把编码码率封顶到 8Mbps，但 Web 远控原画档（30Mbps）之前把 30Mbps 直接发给被控端，ABR 也从 30 开始做 30→21.6→15.55→11.2→8.06→5.76 多轮无效收缩（前几轮被控端仍按 8Mbps 编码，只有低于 8 才真正降码率）；现共享层新增 `REMOTE_RELAY_SAFE_BITRATE_MBPS=8` 与 `remoteEffectiveBitrateMbps(预设码率, direct)`，RN `nativeStartBitrateMbps` 委托同一函数，Web 在 `applyPreset/恢复偏好/断开会话/ABR 收放` 与 `setLinkState` 链路切换（直连放开完整码率、回落封顶 8Mbps 且不抬高已降码率）以及 `sendStart` 发送口统一按当前链路封顶；原画 30Mbps 只在 P2P 直连时放开，中继默认按 8Mbps 起播与 ABR 收缩，消除与被控端实际编码上限的错位。
- **被控端原地换编码器契约（同日复核）**：`b17a8aca67` 将被控端 AVCC 码率切换改为 `CapturePipeline.request_bitrate()` 在编码线程原地重建 H.264 编码器并补发 ready，不拆采集/缩放/转色管线；Web ABR 仍以 `sendStart(true, true)` 的 `bitrateMbps` 触发该契约，fps/宽度/显示器不变时命中 `bitrate_only`，fMP4 或改分辨率/帧率时才整管线重建。Web 接线测试新增契约锁，防止两端再次错位。
- **验证**：共享控制器单测 16/16（含共享预热/节拍常量、流畅档 1.2Mbps 与中继 8Mbps/P2P 30Mbps 口径用例）、Web 四套远程接线测试 37/37（画质接线 9/9、连接 12/12、P2P 直连延迟 12/12、60fps 光标 4/4；其中 `remote-60fps-cursor-wiring.test.ts` 的过期断言已同步到现行并行缩放辅助函数 `_can_parallel_scale` / `_resize_rgb_split_into` / `_resize_rgb_thirds_into` 与两条管线 `if not self.client_cursor:` 守卫）、移动端原生远控回归测试 24/24 全部通过；改动文件 ESLint 0 错误（`page.tsx` 仅既有 `tr` 依赖 warning）；Web 全量 `tsc --noEmit` 的既有存量错误不涉及本次改动文件。
- **边界**：本次是代码接线与单元/接线测试补齐，仍没有在 Linux 内核 `tc netem` 下用真实 Web 页面跑端到端弱网复验；上表固定码率裸 WebSocket 读数不作为 Web ABR 自适应后的效果结论。

## RP-21 / RP-22 复核销项（2027-01-01）

- **RP-21（P5 设备配对与新手引导）**：真机扫码权限弹窗、扫码取景页、真机 Web `/remote` 协助码页、设备列表与实时预览均有真机实拍截图；李总个人安卓手机已于 2026-12-29 实际扫码配对成功（生产 `/api/remote/devices` 当时返回 `lichunchuan-desktop online=True viewers=1`，随后完成 DXGI / P2P / 60fps / 单光标修复，详见上文两节）。剩余外部项“真实扫码配对”已完成。
- **RP-22（P6 界面易用性、状态反馈与无障碍）**：真机 Android（WIKO JLG-AN00，Android 14，720×1612）实拍截图覆盖远程设备列表、实时预览、电源按钮、关机确认弹窗、关机倒计时与取消、扫码权限/取景页、Web 协助码页，证据位于 `docs/audits/assets/2026-12-29-closeout/`：`rn-android-remote-power-list.png`、`rn-android-remote-power-actions.png`、`rn-android-remote-preview-59fps.png`、`rn-android-remote-power-shutdown-dialog.png`、`rn-android-remote-power-shutdown-countdown.png`、`rn-android-remote-scan-permission.png`、`rn-android-remote-scan-camera.png`、`rn-android-web-remote-pairing.png`；RN 相关单测与历史组件真机走查记录见上文“既有复核记录”。剩余外部项“真实移动端布局截图验收与历史组件真机走查”按现有真机证据复核完成。

## 安卓 APK 更新「弹窗出现但 0% 不下载」根治与 1.43.3 发布（2026-12-29 补充）

- **根因**：`apps/mobile-rn/src/lib/npm-mirror-download.ts` 的 XHR Range 传输在收到非 206（如镜像包 404）时先 `xhr.abort()` 再 settle 错误，`abort()` 同步触发 `onabort` 把 Promise 提前结算为 `DownloadCancelledError`，上层 `downloadApk` 误判为“用户按了取消”，直接终止整条更新链，不再回退快来源 ⇒ 窗口弹出但进度永远 0%。
- **客户端修复**：先以真实 HTTP 错误结算 Promise 再中止 XHR；`apps/mobile-rn/src/lib/apk-update.ts` 为 npm 镜像腿加 3 秒首字节看门狗，并把取消守卫限定为“用户真取消（state 已离开 downloading）”，内部超时/取消仍继续回退混合腿、快腿与 旧平台 腿。
- **发布门禁**：`scripts/publish-mobile-apk.mjs` 新增 `verifyNpmMirrorLeg`，发布翻指针/登记 app_versions 前必须校验 npmmirror CDN 上包内文件名、版本、体积与 APK 首段字节逐字节一致；不通过即以 2 退出并阻止发布。该门禁已同步到生产发布脚本。
- **测试**：`scripts/tests/publish-mobile-apk.test.mjs` 13/13 通过（T17 覆盖 404/文件名不符/字节不符拒绝与正常放行）；`npm-mirror-download.test.ts` 17/17 通过（新增 404 不得抛取消错误回归）；`apk-update.test.ts` 39/39 通过（新增内部取消仍回退并安装成功用例）。移动端 typecheck 仍有 156 条既有无关类型存量，本次改动文件无错误；构建使用 `-SkipGate` 并在产物验收、回读基址、签名与 ABI 门正常通过。
- **1.43.3 发布结果**：APK 72,922,804 字节，SHA256 `e9ac73ef13a3fd249be2681ed3fad987df7365d9b9848fb003120b75e1791f86`，versionCode `104303000`；`@ihui-ai/mobile-apk@1.43.3` 已发布且 npmmirror CDN 整包 SHA-256 一致；生产 `latest` 已切到 1.43.3/104303000，`check-update` 返回 `hasUpdate=true`，固定地址 302 指向 `https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.43.3-104303000.apk`，站点腿与 npm 镜像首段 Range 均实测 HTTP 206。

## 个人安卓手机扫码配对后「延迟几百毫秒、无法控制」根治（2026-12-29 补充）

- **现场结论**：李总使用个人安卓手机扫码配对成功（生产 `/api/remote/devices` 显示 `lichunchuan-desktop online=True viewers=1`），但远控延迟高达几百毫秒、画面卡顿无法操作。被控端日志 `host-scan4.log` 显示：`抓屏后端：GDI 3440x1440`、`编码器 h264_nvenc 960x402@30 1.2Mbps`，实际发送只有 `3.0/6.6/9.8/9.9 fps`；同时 `收到 P2P offer：稳定优先，P2P 已禁用，继续走中继通道`，所有视频与输入流量都绕 Cloudflare 中继，且 `wss://api.aizhs.top` 握手多次超时。
- **根因一（采集帧率）**：之前为避免 DXGI 锁屏卡死，`CapturePipeline` 被改成纯 Win32 GDI 抓屏。本机 3440×1440 实测 `GdiCapturer.grab()` 90–120ms/帧（其中 BitBlt 本身 60–72ms），`StretchBlt` 直接缩到 960×402 也要 50–90ms，整条管线只有 3–10fps，手机侧自然觉得画面迟滞不可控。
  - 修复：`CapturePipeline` 恢复 DXGI（dxcam）主抓屏 + GDI 兜底；`IHUI_CAPTURE=gdi` 可人工强制回退。实测整条采集编码管线：DXGI 抓帧平均 4.04ms、缩放与转 YUV 4.03ms、NVENC 编码 1.45ms，单帧工作耗时平均 9.52ms；`CapturePipeline(30,1.2,960,0)` 输出 30.6fps / 1254kbps。
- **根因二（直连被禁用）**：`IHUI_REMOTE_P2P` 默认值为 0，手机与电脑即便同局域网也只能走云端中继；本机到 `api.aizhs.top` TLS 握手约 0.4s，中继路径往返时延达数百毫秒。
  - 修复：`remote_p2p_enabled()` 将 P2P 默认改为开启（仍支持 `IHUI_REMOTE_P2P=0` 关闭）；防火墙检查移到后台线程不阻塞启动；ICE 候选收集等待由 4 秒缩短为 2 秒。
  - 生产 WS 信令实测（Python aiortc 探针 `test_remote_p2p.py`）：P2P 协商成功，video/input DataChannel 均 open，视频 30.0 帧/秒，帧延迟最小/平均/最大 1.2/2.2/7.5ms，P2P 控制通道往返延迟实测 1.35ms。
- **根因三（延迟读数误导）**：即使 P2P 已接管，原页面仍每 2 秒用中继 WebSocket 的 ping/pong 更新延迟，把经云端中继的几百毫秒显示出来，且真实直连时没有自己的延迟探针。
  - 修复：被控端 `P2PSession` 响应 DataChannel 内 `__rtt_ping` 并回 `__rtt_pong`（不注入键鼠事件）；Web 端 P2P 连通后每 2 秒在 input DataChannel 上探测真实 UDP 往返延迟，断开回退中继时清空并恢复中继读数；`use-remote-control-handler` 在 `link === 'p2p'` 时忽略中继 pong，避免覆盖真实直连延迟；`closeP2P` 同时清空延迟读数。
- **测试**：新增 `apps/web/src/app-tests/remote-p2p-direct-latency-wiring.test.ts`（2 项）与既有 `remote-connection-wiring.test.ts`（5 项）全部通过；4 个改动 Web 文件 ESLint 0 error；Web typecheck 仅剩仓库既有无关存量错误，本次改动文件无错误；`host.py` 语法与运行验证通过，被控端已重启加载最新 DXGI + P2P + RTT 探针版本，当前协助码 `BXBWJ5MW`，新二维码已生成并解码校验一致。
- **实测结果**：被控端日志已确认 `抓屏后端：DXGI 3440x1440`、`编码器 h264_nvenc 960x402@30 1.2Mbps`，P2P 协商在 2 秒 ICE 等待后 `complete` 并 `connected`；端到端探针最新读数 `p2p rtt ms=1.35`、`p2p units/s=30.0`、视频帧延迟平均 2.2ms。最终手机手感由李总重新扫码后反馈验收；生产 Web 页面部署前需先推广本次 Web 延迟显示修复。

## 个人安卓手机远控 60 帧 + 单一准确虚拟光标修复（2026-12-29 补充）

- **30 帧根因**：Web 端四档画质预设（`QUALITY_PRESETS`）原本全是 30fps，被控端 `--fps` 默认 30，且旧推流管线收到参数变化时会忽略 `fps`，导致单改前端也切不到 60。修复：四档统一 `fps: 60`；`host.py` CLI 默认 60；`Fmp4Pipeline` 分片周期按 60fps 排程；前端 `sendStart(force, true)` 在配对成功、主机重新上线、切换画质/显示器时携带 `rebuild: true`，被控端只在 `rebuild` 时停旧管线重建，并允许原地切换 `clientCursor`。
- **两个鼠标 / 点偏根因**：被控端每帧把系统光标画进视频，同时前端触控又叠了一个本地大光标；旧虚拟鼠标模式发相对位移 `mouse_rel`，且指针起点固定 0.5/0.5 不与真实光标同步；双屏环境下 `move_pointer`/`mouse_rel` 按 6000×1440 虚拟桌面并集换算，主屏中心会被算到 x=3000（正确应为 1720）。
  - 坐标修复：新增 `monitor_bounds(index)`/`monitor_point(nx, ny, monitor)`，`move_pointer`、`mouse_rel`、`apply_input` 全部按当前显示器坐标换算；`CursorOverlay.draw`/`draw_cursor` 支持显示器原点偏移。
  - 单光标修复：`CapturePipeline` 新增 `client_cursor` 参数，触屏设备（`isCoarsePointerDevice()` 统一判据）连入时被控端不在视频里画系统光标；GDI 主路径、mss 回退路径与 `Fmp4Pipeline` 三条抓屏路径均加 `if not self.client_cursor` 守卫，并新增三条路径单测锁住。
  - 输入修复：触控长按、轻点、虚拟鼠标/触控板移动均先以本地大光标位置发绝对 `mouse_move`，再发按下/抬起，不再发 `mouse_rel`；轻点抬手前先 `placeCursor` + 绝对移动再点击，保证大光标、被控端光标和点击落点同一坐标。
- **验证证据**：
  - `test_remote_input.py` 5/5 通过（主屏中心 (1720,720)、副屏中心 (4720,720)、`apply_input monitor=1` 落到 (4720,720)、P2P 默认开启、三条抓屏路径 `client_cursor` 守卫）。
  - `remote-60fps-cursor-wiring.test.ts` 4/4 通过；P2P 端到端探针实测 `60.0 units/s`、RTT `1.32ms`、帧延迟均值 `1.8ms`。
  - 带 DPI 感知的输入探针：P2P 发 `mouse_move x=0.25,y=0.5`，1.2 秒后物理光标实测 `[860,720]` 与预期完全一致。
  - 生产部署：2026-12-29 14:31:34 完成，`HEAD=58dbfa0ed3`，Web 活跃 green `:8852`、API 活跃 green `:8843`；新分片 `/next/static/chunks/00e53d0z6huv9.js` 含 `clientCursor=1`、`rebuild=1`、`fps:60`，公网 `https://fast.aizhs.top:8443` 返回 200。
  - 回退抓屏守卫补丁与单测已提交并同步双远端：本地 `origin/main == 旧平台/main == a2aa0c3ccee8d4c58d5c175f068df17c8ff0f55f`。
  - 本机被控端进程已于 15:38:44 重启为 PID 20820，加载最新 `requested_fps` 最低 60 帧强制与 `mss` 回退守卫；沿用已保存的协助码 `MRR94FSN`，个人安卓手机退出并重新进入远控页加载新 Web 分片后即可同时吃到前端 60 与后端最低 60 双重保障，由李总肉眼验收单光标与 60 帧。
- **最低 60 帧端到端实测（当日 15:39）**：用探针故意向生产被控端发送 `start fps=30`，实际 P2P 视频输出 `units/s=60.0`、RTT `1.13ms`、帧延迟均值 `1.4ms`（样本 18），证明旧缓存页面即使误传 30 帧也会被新被控端拉回 60 帧。
- **30 帧残留根因（当日 15:xx 追加根治）**：生产上线后排查发现 `apps/web/app/(main)/remote/page.tsx` 里 `qualityRef` 的初始值仍是 `{ fps: 30, bitrateMbps: 1.2, width: 960 }`；用户未手动切换画质或首次连接时，`sendStart` 读取该初始值仍会向被控端请求 30 帧。修复：`qualityRef` 直接读取 `QUALITY_PRESETS.smooth`（60 帧）为单一来源；被控端新增 `requested_fps()` 对所有 `start`/重建请求强制下限 60 帧，旧缓存控制端误传 30 也会被拉回 60。单测新增最低 60 帧断言（`test_remote_input.py` 6/6 通过），前端接线锁新增「页面不得再出现 `fps: 30`」断言（4/4 通过），提交 `a9d840cec6` 已同步双远端。
- **生产复验（15:29）**：生产部署完成并记绿色态 `a3d9719066`（包含 `a9d840cec6` 与 `9dabca675b`），Web 活跃 green `:8852`、API 活跃 green `:8843`；绿色实例 `/remote` 的 HTML 已引用新分片 `/_next/static/chunks/3cdqsa91umdr1.js`，公网返回 200、129590 字节，实测 `fps:30` 0 处、`fps:60` 4 处、`clientCursor=true`、`rebuild=true`。部署途中主线其他会话提交的重复 JSX 属性与多处 `Button` 错误导入阻塞了类型检查/推送门，已一并修正同步双远端。

## 原画档 60 帧 + 低延迟彻底收敛（2026-12-29 17:17 生产上线）

- **口径更新（历史记录）**：2026-12-29 当时曾被并发提交改为 P2P 默认关闭；后续提交 `09dcadef62` / `356708b00e` 已恢复并锁定为 **P2P 默认开启，可用 `IHUI_REMOTE_P2P=0` 显式关闭**（现行 `host.py` 与 `test_remote_input.py` 均按默认开启校验）。
- **原画 30 帧根因**：`Fmp4Pipeline` 与 `CapturePipeline`（AVCC）原先都是单线程抓屏、缩放、转色、编码串行；3440×1440 原画 fMP4 走旧 PyAV RGB24 路径仅约 33–35fps，AVCC 原画约 28–30fps；缩放档使用 `cv2.INTER_AREA`，3440→1920 预处理过慢，1080p 档仅 36–45fps。
- **延迟高根因**：API 中继 `broadcastFrame` 对每个 viewer 无背压检查，手机链路稍慢时 Node 发送缓冲持续堆积，曾测得 `transport_ms p50=3245ms / p95=5498ms` 而服务端仍继续灌新帧；同时 Web MSE 队列上限 120 片（约 2 秒）、追帧阈值 0.4 秒，额外增加显示延迟。
- **被控端修复（`apps/desktop/remote-host/host.py`）**：fMP4 管线新增 `_run_cv2_loop` 抓屏/缩放/cv2 RGB→I420 生产者与 `av.VideoFrame` + NVENC 消费者双线程，队列 `maxsize=3` 满则丢旧；AVCC 管线改 cv2 预处理线程 + `avcc_worker` 编码线程，`enc_q maxsize=3` 满则丢旧；全部缩放改用 `INTER_LINEAR`；`Fmp4Pipeline.frames` 队列 240→8；保留无 cv2 回退。实测日志：原画 fMP4 3440×1440@30Mbps 首轮 57.0fps 后连续 60.2/60.1/60.0/60.0/59.8/59.7fps；AVCC 原画连续 60.4/60.3/60.0/60.1/59.8/60.0/59.9fps；1080p 档双线性后连续 60fps。
- **API 背压修复（`apps/api/src/plugins/ws-remote.ts`）**：新增 `VIEWER_SEND_BUFFER_LIMIT = 512 * 1024`；`broadcastFrame` 中 `viewer.bufferedAmount` 超过 512KB 时直接丢弃当前视频帧，避免旧帧越积越多。
- **Web MSE 延迟收敛**：`use-remote-video-receiver.ts` 的 `mseQueueRef` 上限 120→24 片（约 0.4 秒），超限丢最旧；`use-remote-mse-decoder.ts` 追帧阈值 0.4→0.25 秒，追到 `end-0.15`。
- **提交与双远端**：`d309290cdc`（原画双线程编码+背压+MSE 收敛，同时把 `test_remote_input.py` 的 P2P 默认关闭断言同步）；`dea6b9060f`（补齐 `finAccounting` 18 条五语词条，解除生产 Web i18n 预检阻塞）；`3ff4b2b63d`（修复生产构建 5 处并发类型错误）。均已进入生产 HEAD `3d9239e19087b5ffef492138d98811d55e658ded`，`origin/main == 旧平台/main` 当前已推进到并发后续提交，但 `3d9239e190` 已部署。
- **测试**：Python `test_remote_input.py` 6/6；API `ws-remote.test.ts` 7/7；Web `remote-60fps-cursor-wiring` / `remote-quality-wiring` / `remote-connection-wiring` 11/11；`remote-shared.test.ts` 中 11 项 `friendlyError` 失败为并发既有问题，未计入本轮通过数。
- **生产部署结果（17:17:13）**：`deploy-loop.log` 记录 `=== 部署完成,HEAD=3d9239e190 活跃组=win(8801/8802/8803) ===`；Web 活跃 green（8852），API 活跃 blue（8842），生产 `apps/web/.next-green/IHUI_BUILD_SHA` 现读 `3d9239e19087b5ffef492138d98811d55e658ded`，生产 API 源码 `apps/api/src/plugins/ws-remote.ts` 含 `VIEWER_SEND_BUFFER_LIMIT` 与 `viewer.bufferedAmount` 检查；`www.aizhs.top/remote` 返回 200 且外壳带 `data-remote-build="uu-5"`。部署状态文件 `.ihui-agent/state/last-green.json` 仍显示旧 `5ddd848ed5`，与部署日志/活动槽位不一致，已记录待后续复核，不把它当部署成功凭据。
- **本机被控端**：PID 22844（`pythonw`，16:12 启动）加载本轮最新 `host.py`，日志 `host-live3.log` 连续 60fps 实测后进入空闲保活（0fps，3 lanes）。新协助码已于 17:19 现读为 `JCYL7ZFY` 并生成 `pair-qr-JCYL7ZFY.png`（2320×2320，已解码校验一致）；待李总个人安卓手机重新扫码实测原画档帧率/延迟/单光标。

## 未完成的外部依赖项（未伪造通过）

1. **O51 国内安卓厂商推送凭据与真机到达**：本机、生产环境与 APK 内均没有华为/个推等服务端凭据（仅有 FCM 配置），无法完成真实厂商通道到达验收；需补充服务端凭据或确认只需 FCM。
2. **RP-67 真实 live 电源动作**：涉及真实锁屏/睡眠/关机/重启与倒计时取消，必须在李总在场并确认恢复方案后逐项执行；本轮只做了 `simulate`，没有触发真实关机/重启。
3. **RP-67 真实 WOL**：需要第二台同局域网常开中继设备，并在 BIOS/网卡开启网络唤醒；本机被控端日志显示 `休眠=未启用；唤醒网卡=未探测到 广播=未探测到`。
4. **RP-67 多引擎安全软件零误报扫描**：本机未安装火绒/360/腾讯电脑管家，按既定边界未安装第三方安全软件，故未做多引擎扫描。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
