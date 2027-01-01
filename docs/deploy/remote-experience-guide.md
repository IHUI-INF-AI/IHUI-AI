<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 远程控制体验补齐交付手册（远程体验 P1–P7）

> 适用范围：IHUI AI 远程控制（Web `/remote`、RN `RemoteScreen`/`RemotePreview`、小程序 `@rn-shells/RemoteScreen` 源码镜像、桌面端被控端）。
> 本手册只记录远程连接、画质、文件/剪贴板、配对引导与界面易用性；不涉及设备电源能力。
> 最后更新：2027-01-01。

- **应用内更新同样携带内置被控端**：`release-desktop.yml` 的 Stage v2 runtime resources 会把 `bundle-remote-host` 复制到 `remote-host/` 并校验 `python.exe`、`host.py` 存在；Tauri 的 6 条远控命令也已在 `build.rs` 命令表与 `capabilities/default.json` 的 `allow-*` 中放行，远程页（`https://www.aizhs.top`）可直接调用。

## 1. 当前已完成（已入主线，双远端同 SHA）

### P1 连接稳定性与弱网重连
- 共享策略文件：`packages/shared/src/constants/remote-connection.ts`
  - 重连退避 `1s → 2s → 4s → 8s` 封顶 10 秒，带 ±20% 抖动；
  - 连接状态机纯函数、心跳超时常量 6 秒、p2p 断开宽限 2 秒、输入队列上限 200 条；
  - 有界输入队列：断线暂存、超限丢最旧、连接恢复按序冲刷、主动断开清空。
- Web 远程连接 `apps/web/app/(main)/remote/use-remote-connection.ts`：
  - 断线重连改用共享退避，并递增重试计数；
  - 票据模式通道 OPEN 但超过心跳阈值无 pong 时主动关闭并交给退避重连；
  - P2P 已接管时心跳超时不误杀直连画面。
- P2P 信令 `use-remote-p2p-signaling.ts`：`disconnected` 给 2 秒自愈宽限，恢复 connected 不回落中继，超时才回落。
- RN 预览 `apps/mobile-rn/src/components/remote/RemotePreview.tsx`：重试复用共享退避，成功进入 streaming 后复位计数，离开预览后重置。
- 共享层测试：`packages/shared/src/constants/__tests__/remote-connection.test.ts`（4 项）。
- Web 接线测试：`apps/web/src/app-tests/remote-connection-wiring.test.ts`（3 项）。

### P2 画质与延迟自适应
- 共享控制器：`packages/shared/src/constants/remote-quality-controller.ts`
  - 档位控制器：连续 2 个低帧/高 RTT 窗口降一档；连续 3 个健康窗口升一档；切换后 8 秒冷却防振荡；手动选档锁定后自动档位评估全部跳过。Web 控制台默认从超清档起步、上限与下限均为超清档，保住 1080p60 清晰度下限。
  - 同档位 ABR：不改分辨率与帧率档位，连续 2 个低帧窗口按 0.72 收缩码率、恢复稳定后连续 4 个健康窗口并过 12 秒冷却才按 1.25 抬回，常规档位下限 1.5Mbps；流畅档起播码率本身是 1.2Mbps（低于下限）时按 1.2Mbps 起播且不再下调，Web / RN 口径一致；中继上报 `viewer_congested` 时不等预热与冷却立即收一档。预热窗口（10 秒）与评估节拍（1 秒）也统一在共享层，Web / RN 禁止另写判据。
  - 链路安全上限：`REMOTE_RELAY_SAFE_BITRATE_MBPS=8` 与 `remoteEffectiveBitrateMbps(预设码率, direct)` 统一在共享层，与被控端 `host.py` 的 `RELAY_SAFE_BITRATE_MBPS / p2p_direct` 8Mbps 安全档同口径。非 P2P 直连（中继/协商中/回落）所有档位封顶 8Mbps，原画档 30Mbps 只有 P2P 直连才放开；Web 远端页在 `setLinkState` 切换链路时同步重置 ABR 上限（直连放开完整码率、回落封顶 8Mbps 且不抬高已收下来的低码率），`use-remote-p2p-signaling.ts` 的 `start` 发送口再按当前 `linkRef` 封顶一次，RN `nativeStartBitrateMbps` 委托给同一共享函数。
- Web 远程页 `apps/web/app/(main)/remote/page.tsx` 已接入：流传输中每秒按实际 fps 评估档位与同档 ABR，用户手动选档仍走 `lockRemoteQuality`；码率/档位变化时重新发 `start`（`rebuild=true`）让被控端重建编码管线；页面隐藏不评估。
- 控制消息 `use-remote-control-handler.ts` 已接入 `viewer_congested`，中继发送缓冲首次超限立即调用共享 `reduceRemoteBitrateNow` 降码率。
- RN 原生远控 `packages/app/src/features/remote-control/NativeRemoteControlScreen.tsx` 复用同一套共享 ABR、共享预热/评估常量与共享中继安全上限。
- 共享层测试：`packages/shared/src/constants/__tests__/remote-quality-controller.test.ts`（16 项）。
- Web 接线测试：`apps/web/src/app-tests/remote-quality-wiring.test.ts`（8 项）。

### P3 文件传输加固
- 共享边界：`packages/shared/src/constants/remote-file-transfer.ts`
  - 单文件上限 200MB、分块 64KB、文件名清洗（去路径分隔符/保留字符/首尾点号，截断，空值回落）。
- Web 上传 `apps/web/app/(main)/remote/use-remote-actions.ts`：
  - 按 64KB `File.slice()` 流式读取，不再把整文件读进内存；
  - 发送前用共享大小与文件名清洗函数。
- 被控端 `apps/desktop/remote-host/host.py`：
  - 上传先写 `.part` 临时文件，严格 base64 校验与累计 200MB 上限；
  - `file_end` 校验声明长度后才 `os.replace` 原子改名；
  - 失败、超限、断线清理 `.part`；唯一安全落盘路径不覆盖已有文件；
  - Web `file_ack` 失败时不再误显示已保存。
- 共享层测试：`packages/shared/src/constants/__tests__/remote-file-transfer.test.ts`（2 项）与 `packages/shared/src/utils/__tests__/sha256.test.ts`（2 项）。
- Web 接线测试：`apps/web/src/app-tests/remote-file-upload-wiring.test.ts`（3 项）。
- 增量 SHA-256 端到端校验已完成：
  - 上传：Web 边读 64KB 分片边计算哈希，`file_end` 携带摘要；被控端边写 `.part` 边算 SHA-256，摘要不一致删除临时文件并返回「文件校验失败，请重试」；无摘要的旧客户端保持兼容。
  - 下载：被控端流式读文件时同步计算 SHA-256 并随 `file_end` 下发；Web 边收分片边算摘要，并校验累计字节数与最终摘要，不一致不触发浏览器保存并提示重试；无摘要旧被控端兼容。
- 上传背压：WebSocket 发送缓冲 `bufferedAmount` 超过 512KB 时暂停切下一分片，每 16ms 等待排空，最长等 30 秒；断线立即中止并提示「文件传输失败」，避免弱网下分片堆积吃爆标签页内存。
- 上传取消失败清理：等待排空超过 30 秒也算失败，Web 会发 `file_cancel` 通知被控端立即删除 `.part` 临时文件；被控端对超过 120 秒没有新分片的上传也会自动清理，连接结束时统一兜底清理，避免留下半截文件。
- 下载流式落盘：支持 File System Access API 的浏览器（Chrome/Edge/WebView2）在点击下载时弹出保存位置选择，选好后边收分片边写盘，不再把整文件堆在内存；用户取消选择不发请求，校验失败会中止写入并提示，成功后提示「已保存到所选位置」；不支持的浏览器自动退回原来的 Blob 下载。
- 上传暂停/继续/取消：状态条在上传中提供「暂停/继续/取消上传」按钮；暂停时 WSS 不再发送新分片，被控端标记 `paused` 跳过 120 秒空闲清理，继续后从当前分片接着传，取消立即通知 `file_cancel` 删除 `.part`；五语文案补齐。
- 上传窗口 ACK：被控端每收满约 256KB 回传 `file_progress` 已收字节数，Web 每 4 个 64KB 分片等待确认后再继续下一窗口，30 秒未确认按失败中止并通知取消，避免只靠浏览器本地缓冲判断导致对端积压。
- 下载取消：下载中状态条提供「取消下载」按钮，点击后通知被控端 `file_cancel` 立即停止读取发送，Web 中止已打开的写入流并清空下载引用；被控端每块前后检查取消事件，取消后不再继续发分片。
- 另修正五语上传暂停/继续/取消与下载取消文案归位到 `remoteUi` 命名空间，避免错挂到附件命名空间导致界面取不到文案。
- 下载暂停/继续：下载中状态条提供「暂停下载/继续下载」与「取消下载」按钮；暂停时发送 `file_pause`，被控端在每块发送前等待恢复事件，不再继续读文件与发分片；继续后从下一块接着发送，已写入内容不丢。
- 上传跨连接断点续传：每个上传生成 `resume_key`，被控端在连接断开时保留未完成的 `.part` 与哈希状态 10 分钟；Web 断线后最多等 60 秒自动重连，重发 `file_begin` 带同一 `resume_key`，被控端用 `file_begin_ack` 返回已落盘偏移，Web 按偏移重建增量哈希并从该偏移继续发送；旧被控端不返回偏移时 3 秒后自动从 0 重传，保证兼容。
- 无障碍检查（代码级）：远程新增引导/协助码/状态条按钮均补 `focus-visible` 焦点环，协助码二维码提供 `role="img"` 与可访问名称，状态条用 `role="status"` + `aria-live`，RN 扫码屏取消按钮与权限按钮有可访问名称。仓库三道无障碍门实测通过：`check-shared-screen-a11y`（412 文件 1/1 命名）、`check-shared-component-a11y`（28 文件）、`check-top50-screen-a11y`（50 屏 53/53 命名）；新增远程无障碍接线测试 3 项通过。
- 小程序镜像源码已补齐：新增 `apps/miniapp-taro/src/pkg-mirror3/remote-assist-scan/index.tsx` 镜像 RN `RemoteAssistScanScreen`，同步登记到 `app.config.ts`、`rn-compat/route-map.generated.ts` 与 `constants/ui-routes.generated.ts`，并重生成 `types/rn-shells.generated.d.ts`；`node scripts/check-rn-compat-coverage.mjs` 对 HEAD 实测通过（C1–C10 全 0 缺口，路由↔页配对 493/493，本次新增缺键 0）。按偏好未执行小程序编译与产物验证。
- 真实环境证据已补齐（2027-01-01 复核）：云主机用户态代理矩阵与内核 `tc netem` 12 组读数见 `docs/audits/2026-12-29-remote-closeout-report.md`；WebView2 远控复验截图 `docs/audits/assets/2026-12-29-closeout/webview2-remote-session.png`；安卓真机 WIKO JLG-AN00（Android 14）扫码取景、设备列表、实时预览、电源弹窗与倒计时、Web 协助码页截图见同目录 `rn-android-*.png`。

### P4 剪贴板同步边界
- 共享边界：`packages/shared/src/constants/remote-clipboard.ts`（256K 字符上限、空值拒绝、变化去重判断）。
- 被控端 `host.py`：写入拒绝超限/空内容、成功写入后记录 last 防回声循环、返回明确 `too_large/empty/write_failed`；轮询按上限过滤。
- Web 发送/接收/错误映射三处接入共享边界，五语文案补齐 `clipboardTooLarge`。
- 共享层测试：`packages/shared/src/constants/__tests__/remote-clipboard.test.ts`（2 项）。
- Web 接线测试：`apps/web/src/app-tests/remote-clipboard-wiring.test.ts`（3 项）。
- 尚未完成：剪贴板图片/文件同步（当前明确只支持纯文本）、多控制端抢占策略。

### P5 配对与新手引导
- 共享规则：`packages/shared/src/constants/remote-pairing.ts`（连接码去空白转大写、6–10 位字母数字校验、5 分钟有效期常量）；Web 连接 hook 已接入。
- 新手引导组件：`apps/web/app/(main)/remote/components/remote-connect-guide.tsx`，无在线设备且空闲/异常时显示三步引导 + 刷新设备按钮；五语文案补齐。
- 被控电脑端新增协助码卡片：轮询 `GET /remote/pair-code/active` 返回本人最新有效协助码（只回本人账号），展示大号等宽协助码、设备名、剩余秒数倒计时与复制按钮；无有效码时不占位。
- RN 设备总览空态同步补齐三步连接指引（同账号登录待命 / 直接点设备 / 协助码连接）与「刷新在线设备列表」按钮，与 Web 文案口径一致。
- Rust 桌面被控端已接入协助码：WS 连接建立后立即上报 8 位大写协助码，每 4 分钟自动轮换（服务端 5 分钟有效），字符集与 Python 被控端一致（去掉 I/O/0/1），附单元测试校验格式。
- 被控电脑端协助码卡片已内置本地二维码（`qrcode.react` 的 `QRCodeSVG`，白底黑码，内容为 8 位协助码），手机扫一扫可直接识别；二维码与协助码同步轮换。
- RN 已新增原生扫码入口「扫一扫协助码」：`RemoteAssistScanScreen` 用相机识别电脑端协助码二维码（兼容纯 8 位码或带 pairCode 参数的链接），自动横屏进入远控页；Web `/remote?pairCode=XXXX` 识别后自动填充并连接一次，用户不用手输。
- 已完成（2027-01-01 复核）：李总个人安卓手机已实际扫码配对成功（生产 `/api/remote/devices` 显示 `lichunchuan-desktop online=True viewers=1`，详见收尾报告）；小程序按偏好只做镜像源码同步，不跑编译验证。

### P6 界面易用性
- 新增共享界面偏好：`packages/shared/src/constants/remote-preferences.ts`（仅白名单化保存画质与触控模式，不保存 token/连接码/剪贴板）。
- Web 远程页已记住手动画质与触控模式并在下次进入恢复；浏览器禁用存储时静默降级。
- 设备列表首屏失败不再空白：提示 + 手动刷新按钮，回到前台立即刷新，失败退避封顶 12 秒，避免重复并发请求。
- 新增统一连接状态条 `remote-connection-status-bar.tsx`：非沉浸视图一行展示连接阶段（连接中/等待/直连/中继/断开）、当前画质、延迟毫秒数和文件传输进度，使用 `role="status"` + `aria-live="polite"` 播报连接状态。
- 已完成复核（2027-01-01）：移动端布局截图验收与历史组件真机走查按 `docs/audits/assets/2026-12-29-closeout/` 真机截图及收尾报告“既有复核记录”销项；无障碍检查为代码级门禁 + 接线测试（焦点环/aria/三道无障碍门/3 项接线测试），未另做真人键盘全链路走查。

### P8 桌面端内置优化被控端（2026-12-31）
- 普通用户安装并登录桌面端后，自动待命优先拉起安装包内置的 Python 被控端（与高负载压测验证过的 `host.py` 同一份源码），Rust 原生待命只在引擎不可用/启动失败时兜底：
  - `scripts/desktop-remote-host-bundle.mjs` 把 Python 3.12 运行时、依赖与 `host.py`/`power.py`/`cred_store.py`/`heartbeat_bus.py` 组装到 `apps/desktop/src-tauri/bundle-remote-host`（已被 `.gitignore` 忽略，构建前按内容摘要幂等重建）；
  - `tauri.conf.json` 的 `beforeBuildCommand` 已接入构建脚本，`bundle.resources` 把它映射到安装目录 `resource_dir/remote-host`；GitHub Windows 构建工作流会先装 Python 3.12 并通过 `IHUI_BUNDLE_PYTHON` 指向它；
  - Rust 侧 `src/remote/engine.rs` 提供 `remote_host_engine_status/ensure/stop` 三条 Tauri 命令：主机票由 Web 向 `/remote/host-ticket` 换取（30 天有效）后只经标准输入交给子进程，不落盘不进命令行；子进程无控制台窗口并继承桌面端 Job Object，桌面端退出自动清理；心跳/协助码写入桌面端自己的 `app_local_data_dir/remote-host`，不覆盖独立安装版被控端；
  - Web 侧 `apps/web/src/lib/remote-host-engine.ts` 是唯一调用封装；`auto-host-standby.tsx` 先走内置引擎，第 25 天按 Rust 返回的进程启动时刻提前续票平滑重启；`use-remote-host-devices.ts` 的手动开关与状态轮询统一走同一引擎。
- 稳定/速度：内置引擎固定 `--fps 60 --bitrate 8 --lanes 3`，完整具备 P2P、真实系统光标与文件/剪贴板能力；Rust 引擎经 `app_local_data_dir/remote-host/runtime` 的稳定目录联接启动内置运行时（自动更新换版本后仍指向同一条解释器路径），`host.py` 启动时静默自检入站 UDP 规则 `IHUI-Remote-P2P-UDP`：当前进程已有管理员权限时直接补齐/修正规则；普通权限**全程零点击、绝不弹 UAC**，P2P 由 answer 发出前的标准 STUN 出站预热争取直连（多轮补发维持防火墙出站映射，最多约 10 秒），打不通由控制端看门狗自动回落中继，远控功能照常可用。

## 2. 验证命令

```powershell
# 共享层单测
cd C:\DevEnv\ihui-prod\packages\shared
pnpm exec vitest run src/constants/__tests__/remote-connection.test.ts src/constants/__tests__/remote-quality-controller.test.ts src/constants/__tests__/remote-clipboard.test.ts src/constants/__tests__/remote-file-transfer.test.ts src/constants/__tests__/remote-pairing.test.ts src/constants/__tests__/remote-preferences.test.ts

# Web 远程接线测试
cd C:\DevEnv\ihui-prod\apps\web
pnpm exec vitest run src/app-tests/remote-connection-wiring.test.ts src/app-tests/remote-quality-wiring.test.ts src/app-tests/remote-clipboard-wiring.test.ts src/app-tests/remote-file-upload-wiring.test.ts src/app-tests/remote-connect-guide-wiring.test.ts src/app-tests/remote-pairing-wiring.test.ts src/app-tests/remote-preferences-wiring.test.ts

# 被控端语法检查
cd C:\DevEnv\ihui-prod
python -m py_compile apps/desktop/remote-host/host.py
```

## 3. 已知边界与验收注意

- 真实弱网（云主机用户态代理 + GitHub Actions Linux 内核 `tc netem` 12 组）、WebView2 与安卓真机证据均已归档（见 `docs/audits/2026-12-29-remote-closeout-report.md` 与 `docs/audits/assets/2026-12-29-closeout/`）；其中自适应画质控制器未在内核 netem 下做真实页面端到端复验，不能把固定 8 Mbps 测试客户端读数当作产品自适应后的最终状态，也不把单测通过写成 P1–P7 全部外部验收通过。
- 小程序只做同步源码改动，按偏好不执行编译与产物验证。
- 远端双仓库必须同 SHA：提交后核对 `origin/main` 与 `github/main`。
- 涉及设备电源控制的计划不在本手册范围内，继续按独立交接条目处理。
- 回滚：本轮改动均为增量代码，无数据库结构变更；回退对应提交即可恢复旧行为。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
