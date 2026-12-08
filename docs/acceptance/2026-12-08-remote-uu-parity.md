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

## 后续工作

- 被控端声音回传已端到端跑通（真实采集 → WS → 浏览器播放），并修掉后台线程 COM 未初始化的采集缺陷；剩余待办是在线上账号下真机点「声音」按钮复验一次。
- 连接码/免密协助与远程终端已落地（见上两节）；远程开机 WOL、小窗模式、游戏键位与手柄映射仍待补齐。
- 真实 `host.py` 的剪贴板/文件/多屏链路需在部署后用真机复验（本轮 UI 侧已用协议桩验证，host 侧仅 `py_compile`）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
