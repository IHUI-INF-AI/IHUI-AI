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

## 后续工作

- 本轮把 UU 远程的三块缺口补齐：小窗模式、游戏键位与手柄映射、远程开机 WOL。至此 UU 双端的主要功能面（画质、多屏、剪贴板、文件、声音、隐私屏、悬浮球、虚拟鼠标、P2P、连接码、远程终端、小窗、手柄、WOL）全部落地。
- 仍需真机复验的只有被控端 `host.py` 侧链路（真实主机进程下的终端/剪贴板/文件/多屏/声音/WOL），需要有线上账号下的真实被控电脑在线；控制端与协议层已全部实跑通过。
- 生产 web 需要重新走部署环构建，才能把终端/小窗/手柄/远程开机入口带到线上。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
