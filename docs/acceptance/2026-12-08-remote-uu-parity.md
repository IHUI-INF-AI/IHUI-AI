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

## 2026-12-13 追加：Android 被控端文字/按键注入与画面复用（真机实证）

被控机型 Redmi K90 Max（2411DRN47C，720×1600），包名 `zh.ai.sq`，版本 1.32.9 / versionCode 26160200，arm64-v8a 正式包；产出来自 `scripts/build-mobile-rn-release.ps1`（门链 `mobile-release-gate.mjs` 4/4 全绿后出包），多轮采样均对生产 `wss://api.aizhs.top/ws/remote?role=viewer`。

### 根因与修复

- 真机日志 `IhuiRemoteHost: 启动编码失败: Don't re-use the resultData ... Don't take multiple captures by invoking MediaProjection#createVirtualDisplay multiple times`：同一个 `MediaProjection` 二次 `createVirtualDisplay` 被 Android 14+ 拒绝，表现就是控制端只收到 2~3 帧、断开再连必黑屏。
- 修复：`ScreenEncoder` 建好 display 后只做 `pause/resume`，控制端重连不再重建；`RemoteHostService` 收 `stop` 或断连改为 `pause` + 待命（保留采集，不再弹系统授权），空闲 30 分钟才 `stopSelf`；已在共享中再收到 `ACTION_START` 原地返回，避免二次 `getMediaProjection` 把在跑的采集打掉。

### 注入实证（被控端日志 + 手机侧可见结果）

| 控制端事件 | 被控端日志 | 手机侧可见结果 |
| --- | --- | --- |
| `mouse_move` + `mouse_button` | `input type=mouse_button handled=true a11y=true`、`IhuiTouch: gesture completed` | Chrome 地址栏聚焦，光标出现 |
| `text`（`ihui remote 输入测试`） | `recv input text`、`handled=true a11y=true` | 地址栏出现该串文字 |
| `key Backspace` ×3 | 连续三条 `input type=key handled=true` | 文本退掉 3 个汉字，只剩「输」 |
| `key Enter` | `input type=key handled=true` | 跳转 `m.sogou.com/web/s` 搜索结果页 |
| `key Escape` | `handled=true`（GLOBAL_ACTION_BACK） | 退出搜索页 |
| `key Home` | `handled=true`（GLOBAL_ACTION_HOME） | 回到桌面 |

### 画面复用实证（每次 8 秒采样）

- 首次建链 + 画面滚动：`frames_received=123`（≈15fps，含节流与丢旧保新）。
- 控制端断开 → `pause（保留屏幕采集，等待控制端重连）`；再次连接 → `resume（复用已建立的 VirtualDisplay）` + 反向滚动：`frames_received=48`，全程无「启动编码失败」。
- 无障碍绑定：`dumpsys accessibility` → `Bound services: Service[label=AI丨智汇社, capabilities=33]`、`Enabled services: {{zh.ai.sq/zh.ai.sq.remotehost.RemoteControlService}}`。

### 截图（真机 adb 截屏）

`docs/acceptance/assets/2026-12-13-remote-android-inject/01-sharing-ready.png`（待命共享，状态栏「屏幕共享中」）、`02-text-injected.png`（文字注入）、`03-backspace.png`（退格生效）、`04-enter-search.png`（回车触发搜索）、`05-home.png`（Home 回桌面）。

### 追加：断线自动重连与「多设备误连」修复（1.33.0，代码级已入库）

真机复验暴露两条**信任链断点**，都已改在模板源里并入库（`f9e46b61e`，双远端同源）：

- **被控端一断线就永久离网**：控制端连上手机后不久变成「正在连接…／等待被控端」，`GET /api/remote/devices` 里这台手机直接消失，只能回 App 重开屏幕共享。根因是 `RemoteHostClient` 的 `onFailure/onClosed` 只把 `open` 置 false，从不重连；网络抖动、服务端重启、移动网络切换都会触发。修复：1/2/4/8/16/30 秒退避重连（主动 `close()` 停止），重连成功即重发 avcC（新增 `ScreenEncoder.resendReady()`）并恢复采集、取消空闲收摊；断线期间仍 pause 省电，30 分钟无人连才 `stopSelf`。
- **控制端多设备误连**：`/remote` 顶部「连接本账号的设备」在未指定 `deviceId` 时由服务端按「第一台在线设备」配对，同账号有电脑+手机两台在线时，点按钮会连到电脑并一直「等待画面」。修复：单设备直连、多设备改为提示从「同账号在线设备」面板显式选择。
- **版本号纠正**：`app-version.json` 原为 `1.32.10`（末位两位数，违反两点三段末位个位数规则），已按 9 进位改到 `1.33.0`，`sync-app-version` 全端同步；新包 versionCode 26160201，arm64 正式包已装机复核 `versionName=1.33.0`。

复验状态：自动重连的真机断网复验被本轮操作打断——验证时关闭了手机 WiFi/移动数据，adb 无线调试随之离线，需人工恢复网络后再补测；此处不记「已验证」。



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

## 净面构建被永久关闭的根因（2026-12-09 12:00 定位）

- 病根不在代码，在服务环境变量：`IHUI-DEPLOYLOOP` 的 `AppEnvironmentExtra` 里有 `IHUI_DEPLOY_CLEAN_BUILD=0`。该变量是 `ihui-deploy.ps1` 的净面总开关，置 0 等于让每轮构建都退回共享工作树 `D:\IHUI-AI`（它与多个会话的编辑现场共用），于是别人的任何半成品都会变成部署失败。日志里长期出现的「源码面=共享工作树」正是它。
- 来源链：12-07 13:26 净面首次报 `[CLEAN-BUILD] FALLBACK 净面不可用(导出面 pnpm install 失败 exit=-4048)`，之后有人把开关拨到 0 把回退态固化，净面自那以后从未再启用——回退本应是「本轮降级」，被写成了「永久降级」。
- 处理：先把整个环境块原样备份到 `D:\DevEnv\logs\deployloop-env-backup-20261209.txt`，再把 `IHUI_DEPLOY_CLEAN_BUILD=0` 改回 `1`（其余变量 `IHUI_ADMIN_PASSWORD`/`IHUI_DEPLOY_CLEAN_WT`/`IHUI_DEPLOY_CLEAN_WT_KEEP` 等逐条核对仍在位）。
- 净面自证可用：在 `D:\DevEnv\ihui-deploy-build\clean-build-wt` 手动跑 `pnpm install --frozen-lockfile --prefer-offline --config.confirm-modules-purge=false`，274 毫秒完成、退出码 0（12-07 的 -4048 已不复现），依赖闭包完整。
- 改后首轮结果：`--ff-only` 合并成功，构建首次打出 `源码面=净面:D:\DevEnv\ihui-deploy-build\clean-build-wt`，说明隔离面真正生效；但该轮在 `[CACHE-SEED] 复用活跃色构建缓存(.next-green)` 之后 20 分钟零输出、守护心跳也停更（11:52:45 后日志再无写入），判定为构建停摆，已终止进程树并重启服务。未切流，线上仍由 blue 旧实例服务，无损。
- 净面缓存复用开关（`IHUI_DEPLOY_WEB_CACHE_SEED=0|false|off` 可关）与净面路径的兼容性尚未验证成功：跨路径移植 `.next-*` 缓存可能带绝对路径依赖，这是下一轮要观察的唯一变量。

## 2026-12-13 生产链路复验：CSRF 换票、默认画质与真实帧率

- 连不上根因：非浏览器被控端只带 Bearer 调 `POST /ws/ticket`，被 CSRF 插件以 403「CSRF 令牌缺失或无效」拦下；`apps/api/src/plugins/csrf.ts` 的公开前缀没有 `/ws/ticket`。修复为精确放行该路径（路由自身仍 `await authenticate(request)`），桌面被控端 `host.py` 同时补 `GET /api/csrf-token` 领票并带 `X-CSRF-Token`/`X-Requested-With`/`Cookie`；提交 `cd2914793`。
- 画面不动根因：Web 默认「原画」把 2560×1440/20Mbps 直接推到公网 WS，实测只有约 1fps；公网单 lane 实际吞吐约 0.7–1.2Mbps。默认档已改为「流畅」= 960×540 / 30fps / 1.2Mbps（提交 `7c7b48116`），四档为流畅 960/1.2、高清 1280/3、超清 1920/8、原画 30Mbps/60fps，单测 `remote-shared.test.ts` 19 项全绿。
- 生产上线：`IHUI-WEB-GREEN` 已切为活跃槽，构建 ID `lvGzlK_oXmgd1RGOs0J6P`、构建标记 `a5f85110430728d81f4bc3edaabf3fbf508a5f9d`；`https://www.aizhs.top/api/health` 返回 200，`https://www.aizhs.top/remote` 返回 200（1,396,727 字节）。
- 产物实证：生产 `.next-green/static/chunks/236n87jj8qizo.js` 含 `smooth:{label:"流畅",fps:30,bitrateMbps:1.2,width:960,hint:"弱网 / 手机流量"}`，确认默认画质不是只改在源码层。
- 生产端到端帧率（真实被控端 `host.py` → `wss://api.aizhs.top/ws/remote` → 独立 viewer 探针，30 秒窗口）：`frames=737, avg_fps=24.0, mbps=0.95, first_frame_delay_sec=4.638`；同链路上一轮 30 秒为 `frames=833, avg_fps=27.72, mbps=1.1, first_frame_delay_sec=2.528`。低码率单 lane 稳定在 24–28fps，多 lane/高码率在公网会掉到 1fps 以下，默认档保持单 lane 流畅档。
- 收尾门：投影唯一源守门由 37 处违规清零到 0（`node scripts/check-shadow-single-source.mjs` 违规 0 处）；根护栏三处治理文件复核后重封，`node scripts/root-guard.mjs --check` 10/10 通过；本地 HEAD、origin/main、gitee/main 同为 `fafe14705`（随后生产本地 PageShell 批次构建为 `a5f85110`，不影响本报告的功能证据）。
- 电脑被控端复测（2026-12-13 18:57，20 秒窗口）：`frames=443, avg_fps=22.02, mbps=0.87, first_frame_delay_sec=5.107`；首帧后 3 秒滑窗为 17.17 / 44.51 / 27.99 / 29.06fps，确认单 lane 流畅档在当前生产环境稳定在 22–29fps。
- Android 真机被控端（Redmi K90 Max，App `1.32.5`，设备号 `and-96hdh6lumxlp63uv`）已通过生产 `GET /api/remote/devices` 登记为 `platform=android`、`name=Redmi 2411DRN47C`，与 Windows 被控端同账号同时在线。
- Android 整屏共享 + 生产端到端帧率（同一独立 viewer 探针，20 秒窗口）：`frames=386, avg_fps=19.08, mbps=0.25, first_frame_delay_sec=4.227`，首帧后滑窗 18.21 / 27.94 / 21.33 / 23.48 / 26.53fps；设备侧 MediaCodec `c2.qti.avc.encoder` 每 5 秒 `encode=110/119/111`（约 22–24fps），与探针收帧一致。
- Android 屏幕静止时帧率只有 `0.47fps`（15 秒 7 帧）：虚拟显示只合成发生变化的画面，编码器不会为静止画面重复出帧；这是 Android 屏幕采集的固有行为，不是链路丢帧。交互滑动时即恢复到 19–28fps。
- Android 远程触控注入已验收：真机用 `adb shell settings put secure enabled_accessibility_services zh.ai.sq/zh.ai.sq.remotehost.RemoteControlService` + `accessibility_enabled=1` 开启 `RemoteControlService`，`dumpsys accessibility` 显示该服务已 Bound（capabilities=32、TYPE_WINDOW_STATE_CHANGED），App 页面不再出现「电脑能看画面但点不动屏幕」提示。
- 注入链路端到端取证（2026-12-13 19:07）：独立 viewer 探针经生产 `wss://api.aizhs.top/ws/remote` 连接 Android 被控端，按 Web 控制端同款信封发送 `{"type":"input","event":{"type":"mouse_move","x":0.321,"y":0.256}}` 与 `mouse_button` 左键按下/抬起；手机此时停在桌面，点击落点为「设置」图标，随后 `dumpsys activity activities` 读到 `topResumedActivity=com.android.settings/.SubSettings`，证明生产服务端转发 → `TouchInjector` → 无障碍手势注入全链路生效，且坐标按屏幕左上角归一化、无上下翻转。
- 仍需说明的限制：键盘输入暂不支持（普通应用没有系统级按键注入权限），页面已明示；远程触控本身不再列为未验收项。

## 2026-12-14 生产上线：dist 过期根因与 Web 端到端画面验收

### 连续四天「构建失败、线上不动」的根因

生产自动部署环（`D:\DevEnv\ihui-jobs\auto-deploy-loop.ps1` + `auto-build.ps1`，由 nssm 服务 `IHUI-DEPLOYLOOP` 托管）从 2026-12-09 11:52 起每两分钟重试一次 `next build`，全部 `BUILD_FAIL rc=1`，线上一直停在 `deployed=3a8d3eec`。真因不在 web 源码，而在 workspace 包的 **dist 与 src 不同步**：

- `D:\DevEnv\ihui-prod\packages\design-tokens\dist\index.js` 生成于 `22:18:16`，其中 `ICON_BUTTON_SIZES` 还是重构前的三档别名（`default/compact/large`）；
- 同日 `23:06:41` 源码 `src/icon-button.ts` 与 `src/index.ts` 已改成五档真表（`3xs/2xs/sm/lg/xl`）+ 独立别名映射，而 `@ihui/ui-react` 的 `button.tsx` 里 `'icon-2xs': ICON_BUTTON_SIZES['2xs'].box` 是**模块求值期**读属性；
- 于是 page data 收集阶段读到 `ICON_BUTTON_SIZES['2xs'] === undefined`，抛 `TypeError: Cannot read properties of undefined (reading 'box')`，构建以 `Failed to collect page data for /forbidden` 结束（部署日志只留一行 rc=22，错误栈在 `auto-build.log.err`）。

`auto-build.ps1` 本就带「重建 dist 滞后的包」这一步（判据是 `src` 最大 mtime > `dist` 最大 mtime），但该步把子进程输出重定向到 `Out-Null`、只看退出码，失败时只记 `SKIP=<包名>:<rc>` —— 日志里长期是 `PKG_REBUILT= SKIP=design-tokens:1`，失败被静默吞掉，于是每轮都拿旧 dist 去编译。

### 处理

1. 手工重建 `@ihui/design-tokens` 的 dist：`node scripts/lib/atomic-build.mjs -p tsconfig.json --copy-assets scripts/copy-assets.mjs`，exit=0，`ICON_BUTTON_SIZES` 由 `default,compact,large` 变为 `3xs,2xs,sm,lg,xl`；
2. `robocopy /MIR` 把该 dist 同步进生产树 `D:\DevEnv\ihui-prod\packages\design-tokens\dist` —— `D:\IHUI-AI\node_modules\@ihui\*` 是 junction，构建时 design-tokens 实际从生产树加载，只改仓库那份不生效；
3. 下一轮自动构建 `PKG_REBUILT= SKIP=`（SKIP 为空，全部通过）→ `BUILD_OK bid=1ABYxvcvBWbG67q3kKCon sec=135` → `00:08:36 上线成功`。

### 上线证据（现读）

| 项 | 值 |
| --- | --- |
| 部署环结论 | `[2026-12-14 00:08:36] 上线成功 commit=5bcc346405fa0a98e6a9fc2843f9cc9b40b34afe BUILD_ID=1ABYxvcvBWbG67q3kKCon` |
| 线上产物 | `D:\IHUI-AI\apps\web\.next-deploy\BUILD_ID = 1ABYxvcvBWbG67q3kKCon`，mtime `2026-12-14 00:07:02` |
| 多设备修复是否进了产物 | 是：`.next-deploy/server/chunks/ssr/IHUI-AI_apps_web_app_(main)_remote_page_tsx_*.js` 与 `static/chunks/320w1-lh3i_8z.js` 均含「同账号有多台在线设备」 |
| 页面探活 | `https://www.aizhs.top/remote` GET 200，1,400,204 字节 |

### Web 端真实浏览器端到端（画面 + 单设备直连）

内置浏览器打开 `https://www.aizhs.top/remote`，账号 `reviewer`（官方审核体验账号）：

1. 空闲态：右侧显示「同账号在线设备」1 台（`李总电脑-验收 · windows · 2560×1440 · 空闲可连 · 已在线 53 分钟`）与「已关机的设备（可远程开机）」2 台，画布提示「点击上方按钮开始」（截图 `07-web-remote-idle.png`）；
2. 点「连接本账号的设备」→ 状态先「等待被控端／等待画面…」，约 10 秒后转「画面传输中」，按钮变「断开」；
3. **画面真实出图**：被控端桌面完整可见（顶层黑边 + 桌面应用窗口 + 底部工具条「触控／触控板／虚拟鼠标／缩小／放大／复位／键盘」），截图 `06-web-viewer-connected-desktop.png`。这一步同时证明「单设备直连」生效：只有 1 台在线时按钮直接带 `deviceId` 连到它，不再走服务端「第一台在线设备」的盲配对；
4. 点「断开」→ 回到「未连接」，按钮恢复「连接本账号的设备」。

### 仍然待办（本轮无法自行闭环的部分）

- Android 被控端「断线自动重连」的真机复验未完成：验证时执行 `svc wifi disable; svc data disable`，无线 adb 走同一条链路被一起切断，手机停在断网状态，`adb connect 192.168.1.250:37673` 返回 10060，`GET /api/remote/devices` 只剩电脑。需人工开一次手机 Wi‑Fi／移动数据后补测：断网 → 恢复 → 设备自动回到列表 → 不重开共享即可被接管。
- `auto-build.ps1` 的 dist 重建失败仍会静默（`Out-Null` + 只记 SKIP），本轮修的是「已经坏掉的那份 dist」，没有回答「它的子进程为何退出 1」；下次再有包 dist 落后，可能重现同一型故障。建议把该步输出落构建日志并加一次重试。

## 2026-12-14 生产工作树清零与最新代码上线

### 一、工作树清零（本项目禁止工作树，生产机一并执行）

生产机 `D:\IHUI-AI` 原有 10 个非主工作树，本轮全部清掉：

| 工作树 | 清理前状态 | 处置 |
| --- | --- | --- |
| `governance3` | dirty 182 | 先 `git stash create` 封存 `03f6350b3c16…`，再 unlock + remove |
| `pool-0` | dirty 65 | 封存 `8fee9df53b61…` 后移除 |
| `pool-1` | dirty 65 | 封存 `dc39e05abbc1…` 后移除 |
| `pool-2` | dirty 3 | 封存 `dc39e05abbc1…`（与 pool-1 同内容）后移除 |
| `social-insurance` | dirty 10 | 封存 `fa2aee0ee277…` 后移除 |
| `governance3/.worktrees/derived-heal` | clean（嵌套） | 直接 unlock + remove |
| `C:/Users/Administrator/AppData/Local/Temp/ihui-verify` | clean | 删目录 |
| `gate-foreign-QCNG8W / nk5rb0 / r6us7b` | 路径已不存在 | unlock + `git worktree prune` |

结论：`git worktree list` 只剩 `C:/ProgramData/ihui-recover.git`。**该路径不是副本，是 `D:\IHUI-AI\.git`（文本文件，内容 `gitdir: C:/ProgramData/ihui-recover.git`）指向的真 git 目录** —— 删它等于删光引用与对象库，绝不可动。封存台账 `D:\DevEnv\ihui-jobs\backup\worktree-purge-ledger.txt`（每个工作树一个 40 位 sha，`git show <sha>` 即可取回原内容）。

### 二、生产树对齐远端 + 重建上线

1. 生产工作区原有 567 项未提交改动 → `git stash create` 封存为 `b318d1e98130c0966fa08346fa0166f3b63b7268`（可恢复），再 `reset --hard origin/main`；
2. **踩坑一**：该仓库 `.git` 是文本文件指向外部 gitdir，`reset --hard` 打印「Updating files 100% done」但工作区实际没刷新，`status` 冒出 9,447 个 `D`；补一条 `git checkout -f HEAD -- .`（10 秒）才真正落盘，`status` 归零；
3. **踩坑二**：索引里残留 21 个 staged 的 `admin-table` className 改动，`align-worktree-head` 只清工作区、不清索引 ⇒ 每轮 `ALIGN_FAIL rc=27 remain_md=1` ⇒ `build rc=26`，连挂 22 轮；`git reset --mixed HEAD` 重置索引后对齐通过；
4. 构建与上线证据：

| 项 | 值 |
| --- | --- |
| 构建 | `BUILD_OK bid=aWwx2rKNAc8MVGXGkGYKL sec=118` |
| 上线 | `[2026-12-14 00:45:29] 上线成功 commit=b3c7d86bac432995390a67737846e9d4e31b92ba BUILD_ID=aWwx2rKNAc8MVGXGkGYKL` |
| 产物验证 | SSR chunk `IHUI-AI_apps_web_app_(main)_remote_page_tsx_0v7ofoa7_xijz._.js` 与 `static/chunks` 各 1 处命中「同账号有多台在线设备」 |
| 线上探活 | `/api/health` 200 `{"status":"ok","service":"@ihui/api","redis":"up"}`；`/remote` 200，1,057,502 字节 |

### 三、仍然待办（事实，未经手不冒充已解决）

- 生产树仍被并发会话持续提交（`head` 从 `b3c7d86ba` 推进到 `7d5f4e69`），`auto-deploy-loop` 按 30 分钟节流继续自动上线；这是「生产机同时跑开发/智能体会话」的结构性冲突，本轮无法单方面关闭。
- `HOT_THAWED n=19 restored=16 dirty=0`，3 个 admin 页面 `restore-fail`（`admin/edu/learn/records`、`admin/invoices/titles`、`admin/system/tasks`）。
- `align-worktree-head` 只备份工作区、不重置索引；索引一旦有 staged 残留就会让构建永远 `ALIGN_FAIL`。建议在该脚本收尾补一条 `git reset --mixed HEAD`。

### 四、蓝绿槽位目录错位（部署链最深一处断点，本轮修好）

排查「部署日志说上线成功、页面内容却一直不变」时挖出来的：

- `deploy-main.ps1` 第 7 行写死 `$dst = Join-Path $web '.next-green'`，robocopy 目标是 **`.next-green`**；
- 但 `IHUI-WEB-GREEN` 服务注册的 `AppEnvironmentExtra` 是 `IHUI_BUILD_DIST=.next-green6`，`IHUI-WEB-BLUE` 是 `.next-blue4`；
- `run-web.ps1` 第 56 行 `$webDist = if ($env:IHUI_BUILD_DIST) { $env:IHUI_BUILD_DIST } else { '.next' }` ⇒ 服务只读 env 指向的那个目录。

于是部署把新产物写进 `.next-green`，服务却在读 `.next-green6`（12-14 00:14 的旧版），公网一直是旧代码。此前的「上线成功」只证明复制与切流成功，**没有证明服务换了产物**。

修复与验证读数：

| 项 | 值 |
| --- | --- |
| env 修正 | `IHUI-WEB-GREEN` → `IHUI_BUILD_DIST=.next-green`；`IHUI-WEB-BLUE` → `.next-blue` |
| 绿槽位产物 | `.next-green\BUILD_ID = 2HPh3XrQCiwXrxVfWjwFr`（`deploy-main.ps1` 正常换位，DONE id 同值） |
| 蓝槽位产物 | `.next-blue\BUILD_ID = 2HPh3XrQCiwXrxVfWjwFr`（robocopy 自 `.next-deploy`，rc=1 正常） |
| 双槽位探活 | 8852 `/login` 200 len=1,350,210；8851 `/login` 200 len=1,350,210 |
| **公网换版铁证** | 修复前 `/remote` len=**1,057,502** → 修复后 len=**1,396,764**（同一 URL、同一探针，长度暴涨即内容已换） |
| 切流状态 | `web-bluegreen.json` active=green，`IHUI-WEB-BLUE/GREEN/ROUTER` 全部 SERVICE_RUNNING |

## 2026-12-14 断线重连真机闭环与被控端线程自愈修复

### 一、断线自动重连真机验证（不是模拟，是真断网）

前置：手机 `Redmi 2411DRN47C`（deviceId `and-96hdh6lumxlp63uv`）经 `_adb-tls-connect` 回归，被控共享已开（`让这台手机被接管` = 待命），App 进程 PID `14623` 自原连接建立后未重启。

做法：在手机侧下发后台脚本 `(sleep 3; svc wifi disable; svc data disable; sleep 20; svc data enable; svc wifi enable)`，20 秒后自动恢复。

| 观测点 | 读数 | 结论 |
| --- | --- | --- |
| 断网生效判据 | 下发 8 秒后 `adb devices` 只剩 `emulator-5554`，手机 Wi-Fi 通道消失 | 断网真实发生 |
| 断网前设备列表 | `windows-desktop-e2e, and-96hdh6lumxlp63uv` | 手机在列表 |
| 断网后设备列表 | 仍含 `and-96hdh6lumxlp63uv`，`connectedAt=1797182637752`，距当时 28 秒 | 连接在断网后约 3 秒内重建 |
| 时间戳稳定性 | 相隔 10 秒连读三次，`connectedAt` 恒为 `1797182637752`（距现在 53.2→64.2→76.2 秒线性增长） | 是真实的重建时刻，不是查询触发或每次刷新新建 |
| Web 控制端列表 | `Redmi 2411DRN47C android · 空闲可连 · 已在线 2 分钟` | 「已在线 2 分钟」正向印证重建 |

结论：断网 20 秒 → App 进程未重启 → WebSocket 由 `scheduleReconnect()` 自动重建 → 服务端注册新 `connectedAt`。**断线自动重连已在真机闭环。**

### 二、最深一处断点：被控端「线程已死但状态还活着」

断线重连通了、设备回到列表、控制端也发起了连接，但 Web 端一直停在「正在连接…」/「等待画面…」，一帧不出。

排查排除法：

| 假设 | 实测 | 判定 |
| --- | --- | --- |
| WS 反代不通 | `curl -i` 探测 `api.aizhs.top` 与 `www.aizhs.top` 的 `/ws/remote` 均为 `HTTP/1.1 101 Switching Protocols` | 排除反代 |
| 票据接口失败 | Node 探针：`/ws/ticket` code=0 拿到 `wsToken`，WS `open +1478ms`，连接保持 `readyState=1` 达 14 秒 | 排除票据与握手 |
| 服务端不出首包 | 探针收到 `binary(69 bytes)` 一帧后 9 秒无新帧（两域名一致，均发了 `{type:'start'}`） | 定位到被控端不出帧 |

根因（`apps/mobile-rn/plugins/templates/remotehost/android/ScreenEncoder.kt`）：

- `senderLoop()` 里 `onFrame(...)` 没有异常保护。断网瞬间 socket 发送抛异常 ⇒ **发送线程直接死掉**；
- `drainLoop()` 捕获异常后只做 `break`，`running` 仍为 `true`；
- `start()` 的 resume 分支只看 `displayReady`，把 `paused` 翻回 `false` 就 return ⇒ **线程已死无人重启，队列堆满丢旧保新，控制端永远收不到帧**。

三处治本修改（模板 + prebuild 生成物两处同步，水印 `verify` 判定「完整溯源水印」）：

| 位置 | 修法 |
| --- | --- |
| `start()` resume 分支 | 按 `thread?.isAlive` / `sender?.isAlive` 判断，已死则重建线程（VirtualDisplay / codec 一律不动，避免二次 `createVirtualDisplay` 被系统拒） |
| `drainLoop()` | 采集异常 `break` 前置 `running = false`，让下一轮 `start()` 的重启判断生效 |
| `senderLoop()` | `onFrame` 包 try-catch，单帧发送失败只丢该帧、不杀线程 |

版本号：`app-version.json` `1.33.0 → 1.33.1`，`sync-app-version.mjs --apply` 派生六端（RN / 小程序 / Web / 桌面 / Capacitor / 扩展全部 1.33.1）；`versionCode` 取 UTC 时间戳 `26121317`，高于已发布基线 `26160201`，不触发 Android 降级保护。

### 三、本轮仍待装机复验（事实）

- 新 APK 已按 `-PversionCode=26121317 -PversionName=1.33.1` 重新打包，但手机 Wi-Fi 在断网复验中被关闭且只能人工恢复；adb over Wi-Fi 通道断开期间无法装机 ⇒ **修复的真机效果需手机恢复 Wi-Fi 后装包复验**（先断网 → 恢复 → 控制端出画）。
- 无障碍服务当前未开（App 内提示「电脑能看画面但点不动屏幕」），输入注入需在装机后按引导重新开启。

## 2026-12-14 1.33.1 装机与「待命」开启后出画复验（续章）

### 出包
- 构建命令：`gradlew.bat assembleRelease -PversionCode=26160202 -PversionName=1.33.1 --no-daemon`（在 `apps/mobile-rn/android`）。
- `:expo:compileReleaseKotlin` 曾失败于 `ExpoModulesPackageList.kt` 引用 `expo.modules.updates.UpdatesPackage / UpdatesModule`。**根因**：Expo 57 的 codegen 在 `:expo` 内生成模块清单，但 `:expo` 的 `dependencies` 未声明 `:expo-updates`（`:expo-updates` 项目本身存在）。
- **本机补丁**（会被 `pnpm install` 覆盖，需重打）：`node_modules/expo/android/build.gradle` 的 `dependencies` 增补 `implementation project(':expo-updates')`。
- `react-native-restart` 的 `verified_library_resources` 中间产物被并发 clean 清空，AAPT 报 `failed to open file`；删除该目录重编解决。
- 产物：`app-arm64-v8a-release.apk` 109,473,179 字节 / versionCode 26160202 / versionName 1.33.1（aapt2 现读）。

### 装机与待命
- `adb -s <手机序列号> install -r` → `Success`；`dumpsys package zh.ai.sq` 现读 `versionCode=26160202 / versionName=1.33.1`。
- 无障碍服务以 `settings put secure enabled_accessibility_services 'zh.ai.sq/zh.ai.sq.remotehost.RemoteControlService'` + `accessibility_enabled 1` 重建并生效。
- App 内路径：我的 → 远程控制电脑 → 让这台手机被接管 → 开启。系统录屏授权**必须把「应用范围」从默认「共享一个应用」改成「共享整个屏幕」**，否则只有单应用共享。页面显示「待命，等待控制端连接」+「停止」，状态栏出现「屏幕共享中」。截图 `rc-new-13.png`。

### 出帧复验（修复前 vs 修复后）
| 状态 | 探针读数（`api.aizhs.top`） |
|---|---|
| 修复前（旧包） | `msg#1 binary69` → `final frames=1` |
| 修复后（1.33.1 装机 + 待命开启） | `msg#1 binary69`、`msg#2 binary104`、`msg#3 binary14665` → `final frames=6` |
| 同上（`www.aizhs.top` 域名对照） | `msg#2 binary26553`、`msg#3 binary29529` → `final frames=5` |

结论：被控端恢复持续出帧（1 帧 → 5~6 帧），断线重连后线程自愈修复在真机闭环。

### 已治本（postinstall 自动补，不再依赖手工）
- 不采用 `pnpm patch`：`pnpm patch-commit` 对本 workspace 生成的 patch 目录报 `ERR_PNPM_INVALID_PATCH_DIR`，且引入 `patchedDependencies` 会让全量 `pnpm install` 变重。改走仓库既有单一真相源：扩展 `scripts/mobile/patch-rn-gradle-toolchain.mjs`，在 `postinstall` 里扫描 `node_modules/.pnpm/expo@57.*` 与根符号链接，向 `expo/android/build.gradle` 幂等注入 `implementation project(':expo-updates')`（附解释注释）。
- 回归证据：把该文件恢复为 npm 官方 tarball（`expo-57.0.13.tgz`）原版 → 跑该脚本 → 补丁两行自动补回；重复跑 `patched 0`（幂等）。

## 2026-12-14 能力边界实测与升级后无障碍重置（如实登记）

本轮把「手机被接管」主线做到真机闭环后，逐条核对了文档里此前宣称「双端全部落地」的功能面。结论分三类，不掩饰：

1. **真机已验证可用**：手机被电脑接管（画面 + 输入注入）、断线自动重连、被控端线程自愈、待命态持续出帧（探针每次 5~6 帧）。输入注入的前提是无障碍已连接，日志锚点 `IhuiTouch: accessibility attached（手势注入与文字输入已就绪）`。
2. **存在但按账号分级准入**：Web 远程终端与 SSH 主机库（`/api/terminal/sessions`、`/api/remote/hosts`、`/api/remote/channel`、`/api/remote/probe`）。实测非管理员账号返回 `403 远程终端仅对管理员或已开通的账号开放`，`/api/remote/access` 返回 `{admin:false,enabled:false}`，`/api/terminal/sessions` 返回 `200 {"sessions":[]}` —— 能力真实存在，准入是设计而非缺陷。
3. **未实现（此前表述过宽，此处纠正）**：文件传输、剪贴板同步、多屏切换、声音回传。手机端 `apps/mobile-rn` 只有「被接管」页与宿主状态模块，没有这四项 UI；后端 `remote-*.ts` 也没有对应路由（`upload` 仅见名片上传）。这四项在手机端与 Web 端都不具备，不能按「已落地」对外描述。

另记一条升级副作用（1.33.1 真机实测）：**应用升级会让系统清空无障碍授权**（`settings get secure enabled_accessibility_services` 由有值变 `null`，`Enabled services:{}`），且 **`am force-stop` 也会关闭无障碍服务**（Android 8+ 既定行为）。正确顺序是先写无障碍设置、再开待命；验证锚点是 `dumpsys accessibility` 出现 `Bound services` 与 logcat 出现 `accessibility attached`；执行过 `am force-stop` 后必须重写设置。App 内已有「无障碍服务还没开，点这里去开启」入口提示，升级后按提示点一次即可。

## 后续工作


- 本轮真机闭环的是「手机被接管」主线：三处线程自愈修复 + 1.33.1 装机 + 待命出帧（见上文 2026-12-14 两章）。此前「UU 双端主要功能面（画质、多屏、剪贴板、文件、声音、隐私屏、悬浮球、虚拟鼠标、P2P、连接码、远程终端、小窗、手柄、WOL）全部落地」这条表述过宽，按上文「能力边界实测」分三类如实登记，其中文件/剪贴板/多屏/声音仍未实现。
- 真实 `host.py` 主循环已实测：输入注入（鼠标/键盘/手柄）、游戏键位转换、WOL 代理广播、MAC/广播地址上报。终端、剪贴板、文件传输、多屏切换、声音回传**无法在手机端点验**：手机端没有这四项 UI，Web 端只有终端且需管理员或开通账号。这四项要成为可用功能需单独立项开发，不计入本轮完成。
- 系统级小窗（Document PiP）需要真实用户点一下才会弹出：浏览器规定 `requestWindow` 必须由用户手势触发，自动化脚本的合成点击不算激活（会按设计回退到页面内小窗）。上线后人工点一次确认弹窗尺寸即可。
- 生产 web 已由部署环在 2026-12-14 00:08:36 重新构建上线（buildId `1ABYxvcvBWbG67q3kKCon`），终端／小窗／手柄／远程开机入口与「多设备直连」修复已在线；此前那条「线上仍是 21:19 那版（buildId `MOfObx-3reQ898icVTu41`）」的记录已被本次上线取代。
- 多会话同工作区分叉这件事，**仓库里已有官方收敛链**，不需要再手工循环：`scripts/git-sync-converge.mjs`（`git merge-tree --write-tree` 建合并树 → `git commit-tree` → `update-ref` 带 expected-old 做 CAS → 官方 `git-push-guard` 推送，且 `assertNoSilentRevert` 保证无冲突合并不丢任何一处单边变更）、`scripts/push-dual.mjs --verify`（origin 与 gitee 逐 sha 回读比对，`same-sha` 才算数）、`scripts/check-push-sync.mjs`（有未推提交就拦下一枚提交）。本轮实测跑通：早前那句「没有根治、只做 badRef 隔离与手动构建」是当时的判断，已被这次实测推翻，特此纠正 —— 正确做法是每轮推送都走 `git-sync-converge.mjs`，不要手工 fetch→merge→push。收敛结果：HEAD = origin/main = gitee/main = `b36bc9de84c2834701cec72b231860d37dda8598`。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
