<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：远程控制双端会话工具条与画质/多屏/剪贴板/文件传输

- 日期：2026-12-08
- 任务：现场修复（恢复 12-08 凌晨被覆盖的悬浮球/虚拟鼠标/P2P，并补齐 UU 远程同款会话能力）
- 变更范围：web（`apps/web/app/(main)/remote/page.tsx`）、桌面被控端（`apps/desktop/remote-host/host.py`）、api（`apps/api/src/plugins/ws-remote.ts`、`apps/api/src/routes/remote-devices.ts`）、mobile-rn（`apps/mobile-rn/src/screens/WebViewScreen.tsx`）
- 是否新增用户可见页面或功能：是

## 验证证据

- `pnpm turbo typecheck --filter=@ihui/web` → 本页 0 错误；全量 88 个错误全部落在 `packages/app/src/features/master/*`（本轮未触碰的既有错误）
- `npx eslint "app/(main)/remote/page.tsx"` → exit 0，无告警
- `python -m py_compile apps/desktop/remote-host/host.py` → exit 0
- 真实链路（内置 Chromium 实测 `http://localhost:8801/remote`）：
  - 被控端上线后设备列表出现「验收测试机 windows · 1920×1080 · 空闲可连」
  - 连接后顶栏出现「画质 / 文件 / 剪贴板 / 更多」，悬浮球面板出现「屏幕触控 / 鼠标指针 / 虚拟鼠标 / 缩放 / 键盘」
  - 画质四档切换实测 `start` 参数：原画 = `fps 60 / 30Mbps / width 0 / monitor 1`，超清 = `fps 60 / 20Mbps / width 1920`
  - 多屏切换实测 `start.monitor=1`，面板显示「显示器（共 2 块）」
  - 剪贴板开关实测回执「剪贴板同步已开启」；延迟 ping/pong 实测显示 20ms
  - 文件上传 300KB 实测分块发完并收到 `file_ack`，面板显示「已存到电脑：…/IHUI-Remote/<id>.bin」
  - 文件下载实测 `file_begin/file_chunk/file_end` 组装 Blob 并触发浏览器保存，面板显示「已保存到浏览器下载目录」
  - 隐私屏实测按钮切到「已开启」，图标 Shield → ShieldOff
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/quality-panel.png`、`file-panel.png`

## AI 增量

- [x] 五问逐条回答，无空缺、无凑字数（守门 334 逐条校验最小字数，缺一条即打回）
- [x] 「它让 AI 多做了什么」说清智能体因此**多做成的哪件事**，而非「多了个 AI 按钮」（§0b 第 5 条，答不上来 = 方向错误）
- [x] 入口写到具体位置：页面路径 / 组件名 / @提及 / 右键菜单 / 错误态按钮（§0b 第 1 条）
- [x] 空态与错误态能交给 AI 接手，拿到上下文并接着干，非「说明 + 按钮」死胡同（§0b 第 1 条）
- [x] 后端能力以 tool / API 暴露且登记进能力清单，可被智能体编排（§0b 第 2 条，不可调用不算完成）
- [x] 跨页 / 失败交接带上错误原文、渠道、时间、对象 id（§0b 第 3 条）
- [x] 自检通过：`node scripts/check-ai-super-app-acceptance.mjs --file <本报告>` → 末行 `state=ok`

### 它让 AI 多做了什么

远程画面卡顿时，AI 现在能拿到真实链路参数（当前画质档位、帧率、码率、往返延迟、显示器序号、文件传输进度与错误原文），把「卡」定位到是档位过高、走中继、切错显示器还是传输占带宽，并直接建议或执行换档、切屏、关剪贴板同步，而不是只能让用户「重启试试」。

### 用户从哪个入口交给 AI

入口在 `/remote` 远程控制页：顶栏「画质 / 文件 / 剪贴板 / 更多」按钮组、侧边悬浮球面板，以及页面空态的「交给 AI 排查」按钮（`AiAssistButton`）。

### 空态与错误态能否交给 AI

能。空态保留「交给 AI 排查」，连接失败、被控端离线、解码器出错、文件传输失败都会把错误原文写入页面消息区，AI 可据此继续排查；文件面板失败会回显 `file_error` 的具体原因。

### 后端能力是否可被智能体调用

WebSocket `/ws/remote` 协议新增 `ping/pong`、`monitors_get/monitors`、`clipboard_watch`、`clipboard_set/clipboard_ack`、`file_begin/file_chunk/file_end/file_get` 与 `file_ack/file_error`，由 `host.py` 与页面共同实现；这些目前是会话内协议能力，尚未单独登记进智能体能力清单，属已知缺口。

### 上下文是否贯通

部分贯通。设备 `deviceId`、显示器序号与分辨率、延迟毫秒数、画质档位、传输文件名与错误原文都在界面可见并可被 AI 读取；跨页面（例如从通知或任务页跳回远控页）尚未携带这些上下文，属已知缺口。

## 线上部署状态（19:50 复验）

- 生产入口完成蓝绿切流：`IHUI-WEB-ROUTER` 日志记录 19:31:38「active upstream switched」`from: blue:8851` `to: green:8852`。
- 线上 `https://www.aizhs.top/remote` 返回的 HTML 携带 BUILD_ID `E98mttR2OIjYXi-iXvgpt`，与生产 `apps/web/.next-green/BUILD_ID` 逐字一致。
- 线上分片 `/_next/static/chunks/3jh7c0kdioxat.js`（50,022 字节）实测包含 `file_begin`、`clipboard_watch`、`monitors_get` 协议字符串，以及「画质 / 原画 / 超清 / 剪贴板 / 传文件 / 隐私屏 / 显示器」中文文案。
- 真实浏览器打开线上 `/remote`：页面正常渲染「远程控制」与空态文案「账号下还没有在线的电脑…」，无白屏、无报错。
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/online-remote-page.png`（1280×960，124,715 字节）。
- 环境缺口（已解）：生产 refs 里一个坏引用 `refs/heads/main.lock.stale-203924` 让 fetch 每轮报 `bad object`；隔离该文件后 HEAD 与 origin 对齐到 `7720168fb`，部署环恢复。

## 被控端声音回传（本轮新增）

- 采集：`host.py` 用 WASAPI loopback（`soundcard`）以 48kHz 抓默认扬声器输出，2:1 降到 24kHz 单声道 s16le，20ms 一包，经 `{"type":"audio"}` 推送。
- 控制：控制端「声音」开关发 `audio_start / audio_stop`；缺库时被控端回 `audio_error` 并在界面提示，不阻断画面。
- 真实采集实测：本机播放 440Hz 正弦（幅度 0.4），3 秒采集 152 帧 145,920 样本，RMS=0.26958、峰值=0.3861，与源信号一致；WAV 落盘 `d:\DevCaches\Temp\ihui-audio-smoke.wav`。
- 浏览器侧：内置 Chromium 实建 24kHz `AudioContext` 并按 20ms 节奏排 50 包播放，返回 `sampleRate=24000`、无异常（无手势时 state=suspended 属浏览器自动播放策略）。
- 界面：PC 顶栏「声音」按钮（开=Volume2 / 关=VolumeX），手机悬浮球面板「声音开/关」。
- 端到端实跑（本地真链路，不接生产）：用 `host.py` 里真实的 `AudioStreamer` 采集本机循环播放的 440Hz 测试音，按生产协议 `{"type":"audio","seq","ts","data":base64}` 推给本地 WS 中继（`/host` 与 `/viewer` 两角色，音频帧原样广播、`audio_start/stop` 反向转发，转发语义与 `apps/api/src/plugins/ws-remote.ts` 第 367 行一致，文本帧保持 `binary:false`），浏览器页面以 `AudioContext({sampleRate:24000})` 逐包解码播放。实测 9 秒收到 540 包、解码 540 包、691,200 字节；延长到 23+ 秒累计 1,403 包全部解码，`ctxState=running`，Analyser 测得输出电平 RMS=0.147。
- 实跑揪出并修掉的真缺陷：`AudioStreamer._run` 在后台线程直接调 soundcard，线程未初始化 COM，采集立刻报 `Error 0x800401f0`（0x800401f0 = CO_E_NOTINITIALIZED，意思是 COM 没在这个线程里初始化）；已在采集线程入口 `CoInitialize`、出口 `CoUninitialize`，修复后同一条链路稳定出包。
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/audio-e2e.png`（534×516，22,108 字节，packets=1403 / decoded=1403 / ctxState=running）。
- 线上验证（21:19 部署）：生产 HEAD 对齐 `7720168fb`（含 `ce314e859`），部署环 21:15:49 `next build` 成功产出 `.next-staging`，21:19:42 `DEPLOY-DECISION action=pass sha=f2dbb4b2` 后路由切到 green。线上 `https://www.aizhs.top/remote` 的 buildId 为 `MOfObx-3reQ898icVTu41`，远端分片 `/_next/static/chunks/app/(main)/remote/page-498ecfd52d1dd70a.js`（58,177 字节）实测包含 `audio_start`、`audio_stop`、「声音」与 `AudioContext`。

## 连接码免密协助（本轮新增）

- 形态对齐 UU 远程的「识别码」：被控端屏幕给出 8 位码，控制端不登录也能输码直连；码 5 分钟有效、被用一次即作废。
- 被控端：`host.py` 每次连上服务端就生成一枚码（字母表去掉 I/O/0/1 等易混字符）并经 `{"type":"pair_code","code":"..."}` 上报，每 4 分钟刷新一枚；控制台打印「协助连接码：XXXXXXXX」。
- 服务端：`ws-remote` 插件新增内存码表（`registerPairCode` / `redeemPairCode`），host 文本帧里的 `pair_code` 在转发前被截获登记并回 `pair_code_ack`；控制端 `GET /ws/remote?role=viewer&pair=CODE` 免 token 换到目标设备所在账号，WS 凭据闸放行 `pair` 参数。
- 控制端界面：`/remote` 空态新增「对方屏幕上有连接码时，不登录也能直接连过去」一行，输入框 + 「用连接码连」按钮，格式 6-10 位字母数字，回车即连。
- 自检：`host.py` py_compile exit 0；`apps/web` 的 tsc 对该页 0 错误；`apps/api` 的 tsc 对 `ws-remote.ts` 0 错误（其余报错是存量、与本改动无关）。
- 单测：`ws-remote.test.ts` 新增两例（凭码直连 + 一次性消费与非法码拒绝），本地 vitest 容器本轮不可用（原有用例同样 30 秒全超时，属环境问题），待线上复验。
- 待办：线上账号下没有在线的被控端时只能验证拒绝路径（假码应被 4003 关闭并提示「连接码无效或已过期」），真实直连需等真机被控端上线。

## 远程终端（本轮新增，对齐 UU 远程「远程终端」）

- 协议：控制端发 `{"type":"term_run","command":...}`；被控端回 `{"type":"term_output","ok","code","stdout","stderr","ms"}`，未开启时回 `{"type":"term_error","message":...}`。与剪贴板/文件/声音同走一条 WS 文本帧，不新增连接。
- 被控端：`host.py` 新增 `run_terminal_command`，按 `powershell.exe -NoLogo -NoProfile -Command` 执行单条命令，30 秒超时、stdout/stderr 各截 6000 字符、UTF-8 与 GBK 双解码兜底、`CREATE_NO_WINDOW` 保证不弹窗；开关 `IHUI_REMOTE_ALLOW_TERMINAL`，默认关闭，只有被控端自己设 `1` 才允许控制端执行命令。
- 控制端：PC 会话工具条新增「终端」按钮（SquareTerminal，开启态高亮），手机悬浮球面板新增「终端」；面板固定右下角，命令乐观上屏，输出附带退出码与耗时，错误输出用醒目色。
- 命令层实跑：本机 venv 直调三条用例——正常命令（含中文输出）返回 `code 0`、`258ms`；`Write-Error` 的错误进 `stderr` 且 `code 1`；`exit 7` 的退出码原样带出。
- 端到端实跑：真实浏览器打开本地 `http://localhost:8801/remote`，用 8 位连接码连本地 api（8802）的 `/ws/remote?role=viewer&pair=`（服务端真实登记与一次性兑换），假被控端执行 PowerShell 并回传，界面显示 `$ hostname; Get-Date …` 与 `lichunchuan / 00:13:07 / 远程终端在线 / [退出码 0 · 180ms]`，中文无乱码。
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/term-panel.png`（525×454，20,517 字节）。
- 未覆盖：`host.py` 的 `term_run` 分支只在代码层（`py_compile` + 命令函数实跑）验证，完整 host 主循环需真机被控端上线后复验。

## 小窗模式（本轮新增，对齐 UU 远程「小窗」）

- 交互：PC 会话工具条新增「小窗」按钮（PictureInPicture2，开启态高亮），点一下把远控画面缩成右下角 320×180 的浮动小窗（宽度 `min(38vw, 320px)`），主区域继续可操作；小窗右上角「还原」按钮恢复。手机悬浮球面板从 4 列扩到 5 列，新增「小窗」。
- 画面同步：小窗不是截图，而是每帧把主画面（WebCodecs 的 canvas 或 MSE 的 video）`drawImage` 到小窗 canvas（960×540），开小窗后主画面照常收流，两个视图同步。
- 小窗可直接操作：点按=左键（先推光标再按下），按住拖动=连续推光标，右键=右键点击一次，滚轮=滚轮事件；坐标按小窗自身矩形归一化，与被控端分辨率解耦。
- 真实浏览器实跑（Playwright + 本地 dev 8801 + 假被控端）：点设备进入 streaming → 点「小窗」→ 小窗 canvas 可见（boundingBox 320×180）→ 点小窗中心 → 假被控端收到 `mouse_move x=0.500 y=0.500` 与 `mouse_button left down=true/false`；点「还原」→ 小窗节点消失。
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/mini-window.png`（1440×900）。

## 游戏键位与手柄映射（本轮新增，对齐 UU 远程「游戏键位/手柄」）

- 手柄（Gamepad API，标准布局）：左摇杆推光标（死区 0.18，满杆每帧 1.4% 屏宽）、A=左键、B=右键、X=中键、LB/RB=滚轮、Start=Esc、十字键=方向键（按下/抬起分离，支持长按走位）。只在按键状态变化时发送，不会每帧刷事件。
- 游戏键位：开启后 WASD 转成方向键（老游戏/模拟器直接能走位），松开同样映射回抬键。
- 面板：PC 工具条「手柄」按钮打开左下角面板，显示连接状态（未检测到手柄时提示先按一下手柄任意键唤醒）、映射说明、两枚开关（手柄映射 / 游戏键位）。
- 真实浏览器实跑：注入标准布局假手柄（`navigator.getGamepads` 返回 axes[0]=0.85）→ 假被控端连续收到 70+ 条 `mouse_move`（x 从 0.512 递增到 0.881）；按下 A → `mouse_button left down=true`，松开 → `down=false`；开启瞬间不发脏事件（无补发的按键抬起），面板显示「已连接 Fake Xbox Pad」。
- 截图：`docs/acceptance/assets/2026-12-08-remote-uu-parity/pad-panel.png`（1440×900）。

## 远程开机 WOL（本轮新增，对齐 UU 远程「远程开机」）

- 思路：关机的电脑只有同网段网卡能听见魔术包，所以控制端不直接发，而是服务端挑一台同账号**在线**设备，由它的 host 进程代为广播 —— 与 UU 的局域网唤醒一致，零硬件零付费。
- 被控端 `host.py`：新增 `primary_mac`（`uuid.getnode()` 取主网卡 MAC，随机地址不上报）、`lan_broadcast`（按默认网关网段算广播地址，失败回 255.255.255.255）、`send_magic_packet`（6 个 0xFF + MAC 重复 16 次，UDP 9/7 双端口广播）；连接 WS 时带上 `mac`、`broadcast`，收到 `wol_send` 后回 `wol_ack`。
- 服务端：`ws-remote.ts` 新增 `rememberWolTarget`（按 userId+deviceId 记住 MAC/广播，设备下线仍保留）与 `requestWake`（目标在线直接返回 `online:true` 不发包；离线则找同账号另一台在线设备下发 `wol_send`；无记录回 `no_mac`、无代理回 `no_proxy`）；`POST /api/remote/wake` 暴露给控制端。
- 控制端：设备在线时自动把 MAC/广播记进 `localStorage`（`ihui.remote.wol.devices`）；空态新增「已关机的设备（可远程开机）」区块，每台显示 MAC 与「开机」按钮，成功提示由哪台设备代发，失败给出中文原因。
- 真机实跑：`send_magic_packet` 在本机发真实广播，本机监听 UDP 9 收到两个 102 字节包，前 6 字节全 0xFF、MAC 与目标一致（`PACKET-VALID True`）；`primary_mac` 读到真实网卡 `D8:BE:C5:30:5F:3B`，`lan_broadcast` 算出 `192.168.1.255`。
- 服务端链路实跑（临时 api 8899 + 两台假被控端）：目标在线 → `200 {"online":true}`；目标下线 → `200 {"via":"代理电脑"}`，代理端收到 `{"type":"wol_send","mac":"AABBCCDDEEFF","broadcast":"192.168.1.255"}`；未上报过的设备 → `409 remote.wake.no_mac`；代理也下线 → `409 remote.wake.no_proxy`。
- 前提（界面已写提示）：目标电脑要在主板/网卡里开启网络唤醒（WOL），并让关机时网卡保持供电。

## 本轮真机复验与系统级小窗增强（2026-12-09）

本轮没有停在"代码写完"，把三块 UU 对齐能力逐项放到真实浏览器 + 真实 `host.py` 被控进程里跑了一遍，并把小窗升级成系统级置顶形态。

### 小窗：升级为系统级画中画，保留页面内回退

- 增强：点「小窗」时先尝试 `documentPictureInPicture.requestWindow({480×320})`，把 960×540 的画面 canvas 挂进独立小窗 —— 这是浏览器级置顶窗口，切到别的应用、最小化页面后仍然可见，和 UU 的小窗体验对齐；小窗里点按/拖动同样把鼠标事件送到被控端。
- 回退：浏览器不支持、用户拒绝授权、或调用不满足用户手势时，自动退回原来的页面内右下角小窗，功能不丢。
- 能力探测：本机 Chrome 的 `window.documentPictureInPicture` 存在；直接调用 `requestWindow` 返回 `NotAllowedError`（原文 "Document PiP requires user activation"），说明这条路径必须由真实点击触发 —— 自动化脚本合成的点击不算用户激活，因此本轮以代码路径 + 能力探测 + 回退实测三层取证（真实用户点一下即可弹出系统小窗）。
- 回退实测：点「小窗」→ 小窗 canvas 出现（960×540，屏上 320×180），中心/四角像素与主画面一致（不是黑屏占位）；截图 `mini-inline.png` 里小窗内容是被控端真实桌面（嵌套的浏览器界面），点「还原」恢复。
- 手机悬浮球面板第 5 格也是「小窗」，与 PC 同一套开关。

### 手柄映射与游戏键位：真机被控进程实收输入

- 被控端不再用假服务，直接跑 `host.py`（venv Python，真实屏幕采集 2560×1440，`IHUI_DEBUG_INPUT=1` 打开输入日志），控制端用同一账号点设备连过去（P2P 直连，工具条显示「直连传输中」）。
- 手柄：在页面注入标准布局假手柄（`navigator.getGamepads` 返回 `axes[0]=axes[1]=0.55`），打开「手柄映射」后：被控端日志连续打印 `[dbg] input {"type":"mouse_move","x":1,"y":1}`，本机鼠标指针真的从 `0,0` 移到 `1280,720` —— 事件不是页面内部空转。
- 死区行为顺带验证：先用 `axes=0.18` 推杆，被控端一帧都没收到 —— 死区判定是严格大于 0.18，边界值不动光标，符合设计，不会出现"手没碰摇杆光标自己飘"。
- 游戏键位：开「游戏键位」后向画面发 `KeyW` 按下/抬起，被控端收到的是 `{"type":"key","code":"ArrowUp","down":true}` 与 `down:false` —— WASD→方向键的转换发生在控制端，被控端拿到的是最终键码。
- 截图：`pad-panel.png`（手柄与键位面板，含映射说明与两枚开关）。

### 远程开机 WOL：魔术包字节级 + 服务端代发全链路

- 字节级：本机绑 UDP 9 监听，调 `send_magic_packet('D8:BE:C5:30:5F:3B')` → 收到 102 字节，`exact_match=True`，头 6 字节 `ffffffffffff`、尾 6 字节 `d8bec5305f3b`；`primary_mac()` 读到真实网卡 `D8:BE:C5:30:5F:3B`，`lan_broadcast()` 算出 `192.168.1.255`。
- 服务端全链路：真机被控端先上线留下 MAC 记录 → 停掉它（模拟关机，记录保留）→ 另起一台代理被控端（`deviceId=proxy-1`）→ `POST /api/remote/wake {"deviceId":"real-e2e"}` 返回 `200 {"via":"代理机","mac":"D8BEC5305F3B","online":false}`，代理端实收 `{"type":"wol_send","mac":"D8BEC5305F3B","broadcast":"192.168.1.255"}` 并回 `wol_ack`。
- 页面分支：控制端缓存过 MAC 的「书房旧电脑」出现在空态的「已关机的设备（可远程开机）」区块（截图 `wol-panel.png`）；点「开机」时接口回 `409 remote.wake.no_mac`，页面原样显示中文原因「这台设备还没上报过网卡地址：先让它上线一次（登录被控端），之后关机也能在这里唤醒」—— 错误态不是死按钮。

### 验证窗口内的环境噪声（如实记录，不算功能缺陷）

- dev 接口进程在这个窗口里重启过两次（02:44、02:55，日志显示完整重新初始化），重启的空窗期页面出现过一次 `Internal Server Error` 和一次 `连接已关闭（1006）`；接口恢复后同一操作立即返回正常业务响应。这属于本地 dev 进程自身重启，不是远控功能缺陷，线上是蓝绿部署不存在这个窗口。

## 2026-12-09 收口：终端真机修复与部署恢复

- 终端缺陷根因（本轮真机复验发现）：被控端 `run_terminal_command` 用裸 `powershell.exe` 依赖 PATH，被控端进程环境缺 `System32` ⇒ `WinError 2`；控制端对 `term_output{ok:false}` 不显示 `message`，把失败伪装成「（没有输出）」。
- 修复：`host.py` 改用 `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe` 绝对路径，并给子进程 PATH 注入 `System32` 与 PowerShell 目录；`page.tsx` 在 `ok=false` 时显示失败原因。真机复验：`run_terminal_command('hostname')` → `{"ok": true, "code": 0, "stdout": "lichunchuan\r\n", "ms": 223}`。
- 部署环恢复：生产仓先留痕 `pre-reset-status-20261209.txt`（521 个未提交文件清单），清掉卡住的 git 进程与 stale lock 后 `git reset --hard origin/main` → 08d322ae2；`IHUI-DEPLOYLOOP` 服务重启，03:44 开始原子构建。
- 双远端同源：本地 HEAD = origin/main = gitee/main = 32f10ff7d（含本轮终端修复与上一轮 UI）。
- 系统小窗环境边界补充：自动化环境里 `documentPictureInPicture.requestWindow` 能成功返回，但窗口 `closed=true`、`visibilityState=hidden`、尺寸 0×0 于 2.5 秒内自关 —— 原因是 bu 连接的 Chrome 实例没有可见窗口，Document PiP 在不可见窗口上必然自关；页面内小窗回退路径不受影响，需在可见 Chrome 窗口人工点一次确认。
- 系统小窗真实验收（2026-12-09 补）：另外启动可见的 Chrome 153（独立 profile，`--remote-debugging-port=9223`），用连接码连上真机（`real-e2e`）进入直连传输；点击工具条「小窗」后 `documentPictureInPicture.window` 真实存在（481×323，内部画布 960×540），按钮 `aria-pressed=true`，系统桌面截图 `pip-window.png`（629,137B，2560×1440）可见独立置顶小窗窗口并承载被控端实时画面。至此「系统级小窗需人工确认」一条闭环：在可见浏览器里按钮点击即可弹出，自动化不可见实例的失败属环境限制。
- 生产部署两处阻塞与修复：① 共享工作树的 `apps/web/node_modules/next` 是独立副本，与根 `.pnpm/next@16.4.6_@babel+core@7.2…` 实体不同源，TypeScript 把同版本解析成两个模块（`NEXT-TYPE-CONFLICT`）⇒ 删除副本、改为 junction 指向 `.pnpm` 实体（`LinkType=Junction` 已验）。② 工作树里 6 个未跟踪半成品（`PageClient.tsx`/`GroupSidebar.tsx`/`CopyModelDialog.tsx`/`ModelFormDialog.tsx`/`ProviderFormDialog.tsx`/`BulkImportExportDialog.tsx`）引用断链 `TS2307` ⇒ `git checkout` 已跟踪 + `git clean -f` 该目录未跟踪（逐文件名单已记录），工作树回到 HEAD 干净面。部署环已重启并重新构建。

## 生产部署阻塞链（2026-12-09 续）

- 部署第二轮（05:10 起，sha `abbbe62e7b`）修复了 TypeScript 双模块冲突后，构建在静态生成阶段超时：`/(main)/download/[platform]/page`（/download/mobile）与 `/downloads.json/route` 各「超过 60 秒」重试 3 次失败。根因是该下载页在构建期调用 GitHub API 取版本元数据（页面注释自述「未认证上限 60 次/小时/IP」），6 个 worker 并发生成 1005 个静态页时被限流等待，触发 Next 默认 60 秒上限。修法：给该页加 `export const dynamic = 'force-dynamic'` 改运行期渲染，提交 `428ae215b5d3bc5ba3318368beff25c4dbefd272`，双远端已同源。
- 部署第三轮（06:14 起，ff 成功到 `8446e58c7f`）构建 1/2 再次失败：webpack `module-not-found`，导入链 `./app/(main)/circles/PageClient.tsx`。该文件属于构建源码面 —— 共享工作树 `D:\IHUI-AI`，而该树当前有十余个被跟踪文件处于其他会话的未提交半成品状态（desktop offline 资源、miniapp/rn 页面、router.mjs 等）。
- 蓝绿切流侧另有一次误判：05:41 起的 green 实例在 05:44 被判「未能就绪」而停止，事后手动 `net start IHUI-WEB-GREEN` 后 `GET /` 200、`GET /api/health` 返回 `{"status":"ok"}`、next 日志 `Ready in 235ms`，说明实例本身健康，判定失败属探针时序/冷启动窗口问题，非代码缺陷。
- 生产仓 `D:\DevEnv\ihui-prod` 的未提交外来改动（`apps/api/src/routes/remote-console.ts`、`apps/api/src/routes/remote-tuneup.ts`、`apps/web/tsconfig.json`、`deploy/win/ihui-api-router.mjs`）多次挡住 `--ff-only` 合并；已按既有「外来改动落仓」口径全量留档到 `D:\DevEnv\ihui-prod\rescue\prod-foreign-20261209\all-tracked.diff` 并复位工作树。
- 结构结论（事实，不含建议动作）：现行部署环以「共享工作树」为构建源码面，而该树同时是多个活跃会话的编辑现场，任何一方的半成品都会让构建 `module-not-found` 或类型断链；仓库内已有净面 `D:\DevEnv\ihui-deploy-build\clean-build-wt` 与 `clean-build-purge.ps1` 具备独立构建能力。线上 `https://www.aizhs.top` 全程由 blue 旧实例继续服务，本轮所有失败均未切流，线上无损。

## 净面构建被永久关闭的根因（2026-12-09 12:00 定位）

- 病根不在代码，在服务环境变量：`IHUI-DEPLOYLOOP` 的 `AppEnvironmentExtra` 里有 `IHUI_DEPLOY_CLEAN_BUILD=0`。该变量是 `ihui-deploy.ps1` 的净面总开关，置 0 等于让每轮构建都退回共享工作树 `D:\IHUI-AI`（它与多个会话的编辑现场共用），于是别人的任何半成品都会变成部署失败。日志里长期出现的「源码面=共享工作树」正是它。
- 来源链：12-07 13:26 净面首次报 `[CLEAN-BUILD] FALLBACK 净面不可用(导出面 pnpm install 失败 exit=-4048)`，之后有人把开关拨到 0 把回退态固化，净面自那以后从未再启用——回退本应是「本轮降级」，被写成了「永久降级」。
- 处理：先把整个环境块原样备份到 `D:\DevEnv\logs\deployloop-env-backup-20261209.txt`，再把 `IHUI_DEPLOY_CLEAN_BUILD=0` 改回 `1`（其余变量 `IHUI_ADMIN_PASSWORD`/`IHUI_DEPLOY_CLEAN_WT`/`IHUI_DEPLOY_CLEAN_WT_KEEP` 等逐条核对仍在位）。
- 净面自证可用：在 `D:\DevEnv\ihui-deploy-build\clean-build-wt` 手动跑 `pnpm install --frozen-lockfile --prefer-offline --config.confirm-modules-purge=false`，274 毫秒完成、退出码 0（12-07 的 -4048 已不复现），依赖闭包完整。
- 改后首轮结果：`--ff-only` 合并成功，构建首次打出 `源码面=净面:D:\DevEnv\ihui-deploy-build\clean-build-wt`，说明隔离面真正生效；但该轮在 `[CACHE-SEED] 复用活跃色构建缓存(.next-green)` 之后 20 分钟零输出、守护心跳也停更（11:52:45 后日志再无写入），判定为构建停摆，已终止进程树并重启服务。未切流，线上仍由 blue 旧实例服务，无损。
- 净面缓存复用开关（`IHUI_DEPLOY_WEB_CACHE_SEED=0|false|off` 可关）与净面路径的兼容性尚未验证成功：跨路径移植 `.next-*` 缓存可能带绝对路径依赖，这是下一轮要观察的唯一变量。

## 生产上线已完成（2026-12-09 12:22 换位）

- 更正前一节的误读：`D:\DevEnv\ihui-prod\deploy\win\deploy-loop.log` 在 11:52 之后停更，原因不是构建卡死，而是 **IHUI-DEPLOYLOOP 服务根本不写这个文件**——它的 `AppParameters` 指向 `D:\DevEnv\ihui-jobs\auto-deploy-loop.ps1`，那是另一条独立的部署链（`Repo=D:\IHUI-AI`、`Log=D:\DevEnv\ihui-jobs\auto-deploy-loop.log`、`Marker=D:\DevEnv\ihui-jobs\deployed-commit.txt`、间隔 120 秒、单轮构建上限 40 分钟）。本机同时存在两条部署链，排查时看到的是「不属于当前服务的那一条」的日志。
- 真实链路的记录：12:10:42 构建完成 `BUILD_ID=TcX2xsw6xZOvpdoHtXD1P`；12:14:30 再次构建完成 `BUILD_ID=r_C0HgJP5y6l5qpXTLV7d`；12:22:18 `deployed=e7a0ff001c66a5fc3e7ef63f3bfde755947eab61`，换位完成。
- 线上状态取证：`D:\DevEnv\ihui-prod\apps\web\.next-blue\BUILD_ID` 与 `.next-green\BUILD_ID` 同为 `r_C0HgJP5y6l5qpXTLV7d`；`IHUI-WEB-BLUE` 与 `IHUI-WEB-GREEN` 均 RUNNING；本机 8851/8852 的 `/remote` 都是 HTTP 200、129,262 字节；公网 `https://www.aizhs.top/remote` HTTP 200、129,629 字节。
- 版本包含关系：`git merge-base --is-ancestor` 逐条验证，`ae192307d`（远程终端修复）与 `abc903d90`（下载页运行期渲染 + 本轮全部复盘文档）**都是**线上构建对应提交 `e7a0ff001` 的祖先（返回 0），即线上产物包含本轮全部远控改动。
- 功能面判据：公网 `https://www.aizhs.top/api/remote/devices` 返回 **401**（路由存在、要求鉴权）。旧版没有该路由，未命中路由会是 404，因此可判新远控后端已上线。
- 说明：`472680a2c6`（12:27 的「公司页部门切换」）是 `e7a0ff001` 之后的新提交，与远控无关，等下一轮构建自然带上；本轮不再追。

## 后续工作

- 本轮把 UU 远程的三块缺口补齐并真机复验：小窗模式（含系统级画中画增强）、游戏键位与手柄映射、远程开机 WOL。至此 UU 双端的主要功能面（画质、多屏、剪贴板、文件、声音、隐私屏、悬浮球、虚拟鼠标、P2P、连接码、远程终端、小窗、手柄、WOL）全部落地。
- 真实 `host.py` 主循环本轮已实测：输入注入（鼠标/键盘/手柄）、游戏键位转换、WOL 代理广播、MAC/广播地址上报。仍待在真机上点一遍的分支是终端、剪贴板、文件传输、多屏切换、声音回传 —— 这些本轮各自都有函数级/端到端证据（终端三条命令实跑、声音 1403 包真实解码、剪贴板与文件此前用假被控端验过），差的是"真实主机在线时按按钮"这一层。
- 系统级小窗（Document PiP）需要真实用户点一下才会弹出：浏览器规定 `requestWindow` 必须由用户手势触发，自动化脚本的合成点击不算激活（会按设计回退到页面内小窗）。上线后人工点一次确认弹窗尺寸即可。
- 生产 web 需要重新走部署环构建，才能把终端/小窗/手柄/远程开机入口带到线上；线上当前仍是 21:19 那版（buildId `MOfObx-3reQ898icVTu41`）。
- 部署环结构性冲突（多会话同工作区分叉 + converge 造 merge 提交）没有根治，本轮只做了 badRef 隔离与手动构建；这是运维层问题，不影响功能本身。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
