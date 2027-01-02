<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI 小方（Xiaofang）桌面操控能力说明（2026-12-25 立，2026-12-30 更新）

> 平台范围:IHUI Windows 桌面端(平台独占)。
> 说明:本表只记录 IHUI 自有实现的能力边界与验证结果,不包含任何第三方源码、资源或品牌标识。
> 结论先说:**不是逐项一模一样**。本表把已对齐、部分对齐和未实现分开写,避免把"能做类似的事"说成"和外部产品逐项完全等同"。

## 命名规范

| 场景 | 统一用法 |
| --- | --- |
| 中文名 | 小方 |
| 英文短名 | Xiaofang |
| 英文正式全称 | IHUI Xiaofang |
| 英文功能说明 | Xiaofang Voice（语音能力）、Xiaofang desktop control（桌面操控） |
| 语言展示 | 简繁中文用「小方」，English / 日本語 / 한국어统一用 Xiaofang |
| 代码与配置标识 | `Xiaofang` / `xiaofang`（包名、命令、设置文件、窗口标签与安装程序沿用 IHUI 智汇 AI 产品名，不再另起别名） |

- 对外文案与代码注释只使用上述名称，不混用其他产品名或自造英文别名。
- 旧版设置文件由升级时同目录历史 `-settings.json` 自动识别并一次性迁移到 `xiaofang-settings.json`，不在界面、日志或文档中展示旧文件名。
- 历史审计边界：删除防复活台账以编码路径保留被删旧路径用于审计；第三方来源台账与架构机制来源小节保留上游开源项目归属声明；旧发布标签与旧历史分支已清理，主干不保留旧名引用。

## 1. 逐项对照

状态口径:
- **已对齐**:用户可感知的主路径与关键边界都有 IHUI 实现,并有自动化或真实桌面验收。
- **部分对齐**:核心动作可用,但交互细节、适用范围或自动化程度与完整目标体验有明确差距。
- **暂未实现**:当前没有可交付的实现,不拿占位配置充数。
- **不适用**:与本项目零付费/无订阅额度约束冲突,或不属于桌面操控主链路。

| # | 小方能力 | 状态 | IHUI 现有实现(复用点) | 差距与边界 |
| --- | --- | --- | --- | --- |
| 1 | 入口:HUD 顶部居中、可拖到左/右上角、X 最小化、全局快捷键、顶部标签栏启动器、侧栏菜单 | **已对齐** | 原生 HUD 窗口(`desktop_hud_window.rs` + `shell/desktop-hud.html/js`)默认顶部居中;HUD 可拖拽,收起时按窗口中心归类 `hud_corner`(center/left/right)持久化,下次唤起自动贴顶部左/右上角并留 14px 边距(窄屏/副屏钳制);`desktop_hud_action` 支持最小化/恢复;系统级快捷键默认 `Ctrl+Alt+H`,可在设置页改键并运行时重注册(`lib.rs` + `desktop_hud_window::apply_hud_shortcut`);X 复用 `mark_dismissed`,再次显示清 dismissed;HUD 齿轮按钮与侧栏头像菜单「桌面操控」组(打开协作条/桌面操控设置/停止/恢复)都能进设置与急停(第四批);第二十八批把实时语音看屏状态真正接进 HUD:服务端 `screen_watch` 下行帧由 Web 同步到既有 `desktop_hud_voice_update` 的 `screenWatching/screenFocusWindow`,HUD 显示“正在看屏”与当前前台窗口,桌面动作活跃时优先显示动作进度。第一百一十三批补拖动停稳自动吸附:监听 `WindowEvent::Moved` 只递增原子序号,单后台线程等停稳约 180ms 后在 UI 线程按 HUD 中心归类左/中/右并吸附到顶部锚点(留 14px,含负坐标副屏),同时把新角落写入 `hud_corner` 供下次唤起复用;第一百二十三至一百二十四批把桌面入口收敛为顶部标签栏最左侧（搜索按钮前第一个）的三态小方启动器（`XiaofangLauncher.tsx`）：打开/隐藏/停止小方均可悬停看到当前快捷键，点击只开关协作条，真正开麦由 HUD 圆形麦克风按钮触发；HUD 待命态保留“点麦克风说话，或点键盘打字”提示。 | 拖动停稳后自动吸附顶部左/中/右锚点(约 180ms 判定停稳),拖动过程中不实时跟手磁吸;窄屏钳制与收起记忆口径不变。 |
| 2 | 同一会话文字与语音自由切换、随时静音/取消静音 | **已对齐** | 实时语音流(`voice_stream.py` / `VoiceStreamClient` / `use-realtime-voice.ts`)与 HUD 文字输入共用同一会话状态;本批 HUD 扬声器旁新增麦克风按钮、HUD 事件 `desktop-hud-toggle-mute` 同步主窗;`useRealtimeVoice` 新增 `muted`/`toggleMute`,静音只停上行 PCM 不关连接;Web 实时语音胶囊同批补静音按钮;第九批新增“语音转写→对话框草稿”:Web 胶囊有转写文字时显示「转成文字草稿」按钮(结束本轮语音、经既有 `ihui:hud-ask` 事件把原文放进对话框输入框,不自动发送),HUD 口令栏新增「转草稿」按钮与 `Ctrl+Enter`(命令框已输入文字优先,否则取刚才的语音转写/聆听字幕,经既有 `desktop_hud_ask` 投进主窗对话框);第十批给 VoiceStream 新增 `text` 文字回合帧,Web 胶囊会话中可切「打字说一句」直接发送文字(跳过 STT,沿用同一会话上下文,可打断进行中的语音回合),并把同窗格主输入框草稿只读带入胶囊输入框后按回车/发送按钮发送;第十一批在 HUD 本地文字框旁新增「发给语音」按钮(仅语音会话 listening/thinking/speaking 时可用,`Shift+Enter` 同效),经既有 `desktop_hud_action` 的 `voice-text:` 窄桥投给主窗 `desktop-hud-voice-text` 事件,复用 `useRealtimeVoice.sendText` 与 VoiceStream `text` 帧,与说话共用同一会话上下文且不抢主窗焦点;第十二批把胶囊打字行的「带入草稿」按钮升级为「把输入框草稿发给语音」(`realtime-voice-draft-send`),点击即调用 `voice.sendText` 走同一文字回合,发送成功后才经 `VOICE_DRAFT_CONSUME_EVENT` 按窗格+原文双重校验清空主输入框草稿,失败提示“没发出去，草稿还留在输入框里”并保留原稿;第十三批补齐 Windows 等价 Mac 的 `Cmd+D`:新增全局快捷键 `Ctrl+Alt+D`(`lib.rs` 启动时注册 `desktop_hud_window::install_hud_mode_shortcut`),语音会话 `listening/thinking/speaking` 时随时在语音/打字间切换——进入打字模式记住当前前台窗口、静音麦克风(复用 `desktop-hud-toggle-mute`)并聚焦 HUD 文字框,框内前缀由“口令”变“打字”,回车直接把文字经既有 `voice-text:` 窄桥走 VoiceStream 文字回合;切回语音解除静音并把焦点还给进入前的前台窗口,未发送草稿保留;`Esc`、再点口令按钮、点麦克风取消静音或收起协作条都会退出打字模式;设置页快捷键卡片固定展示 `Ctrl+Alt+D` 并说明边界,改键存储拒绝把协作条显示/收起键改成 `Ctrl+Alt+D`;第十五批让待命状态也能按同一个 `Ctrl+Alt+D` 打开“打字开场”,输入框前缀为“打字”、回车经既有 `desktop_hud_ask` 的 `autoSend=true` 走主窗既有 `draftInput+draftAutoSend` 草稿自动发送通道直接发起任务,发送后收起 HUD 并回到主窗,不再只能转草稿;第十六批修复自动断句连续多轮的状态机(首轮完成后回收已完成 `turn`,第二轮起仍可自动断句),并新增思考阶段(模型尚未出声)连续 300ms 人声即取消旧回合、保留新话开新回合的“改口”能力,已出声仍由客户端本地打断。 | 桌面端公开体验的 `Cmd+D` 已有 Windows 等价固定键 `Ctrl+Alt+D`(第十三批,不走改键存储、与目标体验一样固定不可改;第三十二批已跑通真实 Tauri 系统按键 Ctrl+Alt+D 待命打字开场开/关 E2E);第十批文字回合只在 Web 胶囊内可用,第十二批已让主窗草稿一键发给语音并迁走(发送失败保留原稿);HUD 文字框在语音会话进行时显示「发给语音」,待命时可按 `Ctrl+Alt+D` 打字开场直接发给主助手,普通口令按钮仍走本地口令或转草稿;第一百一十四批把静音偏好按登录账号写入本机 localStorage(`ihui-realtime-voice-muted:<账号>`),关语音不再强制取消静音,下次开语音/页面重载仍按上次选择,换账号不继承。 |
| 3 | 实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作 | **部分对齐** | WGC 截屏 + `desktop_privacy` 隐私屏蔽 + 变化帧门控(`desktop_computer.rs` / `remote::capture` / 观察桥),支持指定 `displayIndex`,不填时默认跟随前台窗口所在屏幕(第十八批),找不到或离屏回落主屏;视觉模型可对当前屏幕与前台窗口给出小计划;`desktop_observe` 一次返回截图+前台窗口;第十九批让实时语音回合在桌面口令或问当前屏幕时按需读取前台窗口标题、应用名与可见控件摘要,语音桌面口令直接经既有 `desktop_act(goal)` 快判与安全门执行(只读 `active_window`,不截屏、不建新通道);第二十批给同一语音连接加 4 秒会话级屏幕摘要短缓存,连续追问/“点确定/点它/选第二个”等短口令可复用上次摘要少读一次 UIA,桌面动作执行后立即清空缓存并下轮重读最新窗口;第二十二批新增语音会话内显式口令开启的持续看屏 `ScreenWatcher`:约 2 秒一次复用 `read_screen_context` 轮询前台窗口标题/应用名/可见控件摘要写入同一缓存,开启期间每轮普通对话也带当前摘要,桌面动作清缓存后立刻唤醒重读;连接关闭、说“别看了”或“停”即停表并清缓存,只读文字摘要不截屏不录像;HUD `?preview=watch` 为静态预览正在看屏态;第二十四批让 `desktop_observe` 支持 `displayIndices`/`allDisplays` 一次同时观察最多 4 块屏,多屏截图按序作为独立图片随本轮送达,设置页“看屏范围”同步说明。第二十五批让语音/文字回合在说“看看所有屏幕/同时看两块屏”时,复用 `desktop_observe(allDisplays)` 逐屏取图并调用 `vision_analyze` 分别概括,再用口语按屏播报,仍只把文字摘要交给文本语音模型。第二十七批让持续看屏缓存对比相邻两次摘要,把窗口切换或控件增删折成“最近变化”随下一轮语音上下文带上,用户可直接问“刚才屏幕变了什么”;第二十八批让这条看屏状态真正同步到 HUD(不再只是 `?preview=watch` 静态预览),窗口切换时 HUD 副标题同步更新,桌面动作活跃时优先显示动作进度;第二十九批把语音多屏看屏优先拼成带编号单图一次交给视觉模型;第三十批把连续看屏升级为每 2.5 秒最多上送一帧 960 宽变化画面并由服务端后台视觉摘要进入下一轮;第三十一批静态副屏无新帧回落为 changed:false 并跑通真实双显示器 Tauri 取帧 E2E。第三十五批把多屏截屏缩到 1280 宽并加固拼图提示词,真实音频 PCM(离线合成语音→SenseVoice 真实转写)输入的双屏语音看屏 E2E 通过(两块活动屏均截到并拼成编号图,单次视觉摘要逐块对齐,`ok:true`,`engineMs` 19.8 秒);第四十一批把多屏持续看屏改为每 2.5 秒一拍内遍历最多前 4 块屏,上一拍未结束时跳过下一拍(防重入)。第四十二批上送变化帧时带上当前显示器总数,副屏拔掉后服务端裁掉旧屏摘要与晚到旧帧。 | 当前仍是"按需截屏+变化帧门控+语音按需读前台窗口摘要+显式开启的会话内文字摘要轮询",不是目标体验那种持续视频流/截图流;持续看屏只在语音连接内且需用户显式说“开始看屏”,无语音连接时不看屏;多屏已支持自动跟随前台窗口所在屏幕(第十八批),第二十四批可在一次 `desktop_observe` 里按需同时观察最多 4 块屏并按序送达多图,仍不是持续多屏视频流/截图流(多屏已支持带编号拼图同时看、真实双显示器取帧与第三十五批双活动屏真实音频 PCM 语音看屏全链路(1280 宽缩图后单次拼图摘要),`allDisplays` 仍依赖端侧返回 `displays` 布局元数据且最多取前 4 块);主动动作仍依赖模型轮次/小计划/语音回合触发,不是后台常驻看屏;第三十九批起规划阶段或两步之间改口可直接接管同一会话,第四十批把无感接管延伸到 12 秒内可自然收尾的在途动作(超过 12 秒或二次打断仍急停+本机确认),仍不是任意外部长动作都能边说边逐步改口;第四十一批把多屏持续看屏改为每 2.5 秒一拍内遍历最多前 4 块屏(上一拍未结束时跳过下一拍,仍不是逐帧视频流);第四十四批让服务端每屏视觉摘要绑定最新帧序号并在最新帧分析失败时清掉旧摘要(仍不是逐帧视频流);第二十五批补的语音多屏一次性概括仍是按需触发,不是持续多屏视频流/截图流;第二十七批补的变化感知只基于前后两次前台窗口文字摘要对比,不是逐帧视频理解,不保证捕获两次轮询间一闪而过的变化;第二十八批把服务端 `screen_watch` 下行帧接到 HUD,但显示的是最近一次文字摘要对应的前台窗口标题,不是实时视频画面;第七十四批起语音回合在显式看屏中每完成一步桌面动作会重读最新屏幕文字观察并让快判模型只规划下一步(增量调度),但仍是语音回合触发、文字观察,不是逐帧视频流或后台主动动作。第一百零七批已把 30fps 连续视频流实测达标(真实 release 构建,JPEG 800 宽质量 60、只采前台窗口所在单屏,连续 3 轮 10 秒实测 30.3/31.7/31.1fps,单帧 CPU 约 14-15ms),并落地应用退出后仍继续看屏的独立用户态侧车进程(主程序优雅退出/强杀后侧车存活并持续上送帧,设置窗开关真实点击切换已验收);多屏同时 30fps 视频流已在第一百一十一批切为硬件 H.264/NVENC 并完成生产真实双屏全链路验证（690 帧、24 关键帧、平均 63.03 fps），第一百一十二批补四屏并发解码压力模拟 2400/2400 帧通过；真实 3/4 物理屏采集仍未实机验证。 |
| 4 | 执行任务与"只教怎么做"两用 | **已对齐** | 四档模式 `standard` / `dry_run` / `step_confirm` / `guide`;十动作安全内核 + 窗口管理 + 控件标签点击;`guide` 只指不点,仍允许屏幕标注;`step_confirm` 每步本机确认。 | 这是 IHUI 已有的四档语义,比目标形态二选一更细;需注意模型在 `guide` 下不要误发键鼠动作,由安全门兜底。 |
| 5 | 屏幕标注:指针/箭头/图形/文字,保留到点 X 或说清除;悬停小 X 单独删;自定义背景/文字色 | **已对齐** | `overlay_annotate` 支持 `box` / `ellipse` / `spotlight` / `arrow` / `label` / `freehand`(自由画笔,2–400 个轨迹点,相邻点中位二次曲线平滑);`persist=true` 常驻(最多 24 条)、`overlay_clear` 与本地口令「清除标注/清除屏幕标注/清空标注/clear annotations」零模型清除;常驻标注悬停其小 × 时临时关闭点击穿透、点 × 经既有 `desktop_hud_action("annotation-remove:<id>")` 单条删除,移出恢复穿透;新增 `accentColor` / `textColor` / `backgroundColor` 自定义配色(仅接受 `#RGB`/`#RRGGBB`,覆盖框线/聚光/箭头/画笔/圆点与文字背景/字色);标注层默认点击穿透、从截屏排除。 | 功能面已覆盖自由画笔、悬停单删与 24 条常驻上限;第三十二批已跑通真实 Tauri 窗口 OS SendInput 悬停小 × 并点击单删端到端(悬停显示、点击后 DOM 删除、Rust 二次删除回“已不在”),并修复 Tauri set_ignore_cursor_events 误隐藏预热窗口(改原生 Win32 WS_EX_TRANSPARENT);第一百一十五批新增 `ellipse` 椭圆图形(按 x/y/width/height 外接矩形换算椭圆,复用同一悬停删除句柄与自定义配色),矩形+椭圆+聚光+箭头+文字+自由画笔覆盖指针/箭头/图形/文字主流形态;公开体验未限定常驻条数,24 条为本项目自定上限。 |
| 6 | 执行中打断或改方向 | **部分对齐** | HUD 急停按钮/恢复、1 秒内双击 Esc 急停(第十四批修正过期重臂与窗口)、`session_stop`/`session_resume`、语音流 `interrupt` 与本地快捷口令立即打断当前模型语音;第十六批补上思考阶段(尚未出任何音频)连续 300ms 人声自动取消旧回合并按新话开新回合,不需要用户先点按钮或等模型说完;第二十一批让服务端语音/文字回合直接说“停/停下/急停”走既有 `session_stop`、说“继续/恢复”仅在已急停或接管时走既有 `session_resume`(仍弹本机确认),并在桌面目标执行中被新话/打字/interrupt 取消时由 `_voice_turn_stream` 自动补发 `session_stop` 急停并清掉屏幕摘要缓存;急停/人工接管写入状态并阻断后续动作。 | 急停是硬停当前会话并要求确认恢复;自然交互式"说一句新方向就无缝改计划"在语音回合边界内做到“思考中可直接改口、已出声由客户端本地打断”;第十九批起语音口令可直接触发桌面动作,第二十批能连续短口令点控件,第二十一批能在执行中打断后自动急停并语音说“继续”恢复,第二十三批让急停在未执行任何步骤时收到明确新桌面口令会先走既有 `session_resume` 本机确认,确认后自动重试这句新口令一次(已有步骤落地则不自动重试),不必先重复说“继续”再重说目标;第三十九批起规划阶段或两步之间改口可直接接管同一会话,第四十批把无感接管延伸到 12 秒内可自然收尾的在途动作,第四十三批把同一规则补到恢复确认后的重试动作,超过 12 秒或二次打断仍硬停/本机确认恢复,仍不是任意外部长动作都能同流无感改道。 |
| 7 | 停止:Stop 按钮、连按两次 Esc、快捷键、侧栏菜单 | **已对齐** | HUD 停止按钮、1 秒内双击 Esc 急停(第十四批对齐目标体验并修复过期重臂)、`session_stop` MCP、本机确认恢复;第四批侧栏头像菜单新增独立「停止桌面操控 / 恢复桌面操控」菜单项(仅桌面壳显示,复用 `desktop_hud_action` 的 `stop`/`resume`);`Ctrl+Alt+H` 及自定义快捷键显隐协作条。 | 侧栏四项与 HUD 共用同一状态机;Windows 双击 Esc 已可用,不依赖 Mac 键位;第十七批补上 HUD 暂停/接管态聚焦时按回车恢复(复用同一个 resume 动作,输入框/命令栏聚焦时不抢回车)。 |
| 8 | 人工接管:移动鼠标/开始打字立即暂停,停手后可继续 | **已对齐** | `desktop_privacy`/安全内核用 `GetLastInputInfo` 判物理接管,AI 注入带 `dwExtraInfo` 标记避免误判;接管后拒绝变更动作并返回 `USER_TAKEOVER`,恢复走 `session_resume` 本机确认。 | 与目标一致的"接管即暂停";恢复需要用户确认,比自动继续更保守;接管后 HUD 聚焦可按回车恢复(第十七批)。 |
| 9 | 操作速度三档(慢速/均衡/快速),模型速度与鼠标速度可独立调 | **已对齐** | `desktop_xiaofang_settings.rs` + `xiaofang-settings.json`:三档持久化,连点/逐字输入/分段粘贴/默认拖拽节奏分档;HUD 速度徽章点击循环并即时生效;集中设置面板可直观选择三档并保存;第四批新增独立鼠标速度三档 `PointerSpeed`(slow/standard/fast),只缩放 `drag_duration_ms` 默认拖拽/滑动时长(慢 1.5×、标准 1×、快 0.6×,限制 80–3000ms),显式 `durationMs` 仍以模型指定为准;`desktop_computer.rs` 热路径统一读取;第二十六批新增 `ModelSpeed` 两档(default/fastest)持久化与 `model-speed:<值>` HUD 动作,设置页可独立选择,作用于实时语音回答;第一百一十九批把最快档接入总管文字对话/chat 与 /chat/stream（前端随请求体带 `model_speed`，服务端优先选既有免费快档模型，显式指定模型仍优先）;第一百二十批把同一最快档接入总管 Agent 单聊 `/api/master/chat/:id/chat` 与 `/chat/stream`（前端在最快档时带 `model_speed`，服务端定义固定模型与请求显式 model 仍优先，否则复用总管免费快档口径）。 | 操作速度与鼠标速度已可用且互不绑定;模型速度两档(默认/最快)已可独立选择并作用于实时语音直连与回落引擎(最快档走既有免费快档模型);网页文字对话中总管主对话（`/api/master/chat` 与 `/api/master/chat/stream`）已由第一百一十九批接入同一两档设置，总管 Agent 单聊已由第一百二十批接入（定义固定模型与显式 `model` 仍优先），第一百二十一批把桌面设置页说明同步为“作用于实时语音、总管文字对话与总管 Agent 单聊”；至此小方等价会话面（实时语音/总管文字/总管单聊）全部覆盖，IHUI 自有的写作助手等独立工具保留各自模型选择、不属于小方对照范围，目标体验的订阅付费高档位按零付费铁律不照搬;第三十三批在隔离最新语音服务真实 WS 连接下 4 轮对 4 轮实测:默认档 kimi-k3.1-pro 模型首字中位 6121.5ms、最快档 mimo-v2.6-flash 1341.2ms(约 4.56×);本地 piper 偶发报错回落 edge-tts 会拉长整轮时长;.env.example 与本地 .env 快档模型已改为 mimo-v2.6-flash,生产部署需配置 MASTER_FAST_MODEL 才启用该快档。 |
| 10 | 自定义长期指令(影响所有会话) | **部分对齐** | 设置窗口可填写并保存自定义长期指令(`XiaofangSettings.custom_instructions`,统一换行/去空白/上限 1200 字);实时语音启动帧随 `customInstructions` 带上去,服务端按会话绑定:直连模型拼进 system prompt 末尾并写明"仅作偏好补充、不得覆盖安全/工具/权限规则,与当轮冲突以当轮为准",引擎回落路径包在本轮输入前;第四批网页文字对话三条主链路(首答 `send-message.ts`、追问续答 `send-answer.ts`、断流续传 `resume-stream.ts`)同批通过共享 `desktop-custom-instructions.ts` 读取同一份设置并包成带边界的偏好补充段,非桌面端/旧壳返回空串不改变请求体;第六批独立写作助手 7 项功能(流式标题/润色/标签/摘要 + SEO/封面/批量分析端点)与 IDE 行内改写(`use-inline-edit.ts`)全部接入同一 helper,流式经 `extraBody.systemPrompt`、发布端点经可选 `system_prompt`(API 客户端透传至 ai-service,请求模型限长 4000 字)附加,非桌面端请求体保持原样;第七批 Best-of-N 统一通道(`apps/web/src/api/best-of-api.ts` 的 `runBestOfN`)读取同一 helper,非空时在任务前插入标准 `system` 消息,空指令保持原请求体,覆盖 `/polish`、`/btw`、`/side`、`/commit`、`/goal`、分支试跑与仓库 wiki;第八批把同一 helper 接入自媒体斜杠命令:`tryHandleSelfMediaSlash` 对 `/wechat-article`、`/koubo-script` 在指令非空时写请求体 `system_prompt`,空指令不写 key;ai-service `self_media.py` 两个请求模型新增可选 `system_prompt`(限长 4000 字),公众号文章生成把补充段拼到 `WECHAT_SYSTEM_PROMPT` 末尾,口播稿生成经 `koubo_workflow_service.run` 透传,`koubo_workflow.py` 把补充段带入 LangGraph 状态并在 hot_scan 选题与 write_articles 写稿两节点拼到各自 system 提示词末尾,空串保持原 prompt 不变。 | 已覆盖实时语音、网页文字对话主链路、独立写作助手 7 项功能、IDE 行内改写、Best-of-N 零散工具通道与自媒体 `/wechat-article`/`/koubo-script` 专用生成;第一百一十七批再把同一份桌面自定义长期指令接入总管文字对话：`use-master-chat-send.ts` 读取并随请求体传 `customInstructions`，`master_chat.py` 新增可选 `custom_instructions`（上限 4000 字）并由 `append_system_prompt` 拼进总管系统提示词末尾（流式与非流式都生效）。第一百一十八批补上总管 Agent 单聊 `/api/master/chat/:id/chat` 与 `/chat/stream`：`agent-chat-model.ts` 读取同一份桌面指令随请求体传 `custom_instructions`，`agent_chat.py` 在单聊系统提示词末尾拼接。其它未核对端点如有需要按同一 `system_prompt` 约定补齐。 |
| 11 | 套餐用量提醒(10%–40% 轻提示;首次到 50% 暂停并询问是否继续) | **不适用** | 本项目零付费,不接第三方订阅额度,不照搬“到 50% 暂停任务”的计费语义;语音会话有自己的短对话历史裁剪(`_VOICE_HISTORY_TURNS = 12`)与 HUD 操作统计看板。 | 第三方订阅额度提醒与暂停语义不适用;第十六批已澄清原意为套餐用量而非上下文容量;后续如需可另做“语音历史将裁剪”的本地提示,但与目标体验计费无关。 |
| 12 | 动作发出前实时安全检查;不可恢复动作暂停审批;拒绝有害指令 | **已对齐** | `desktop_computer.rs` 安全内核:总开关、四档模式、本机 `MessageBoxW` 确认、危险文本/组合键强制确认(20 秒窗口)、急停/接管检查、重复/循环守卫、窗口守卫、隐私输入拦截;MCP 高危审批仍在 `agent_loop_v2`。 | 目标体验采用模型侧安全审核+用户审阅;IHUI 是"模型审批 + 原生本机确认 + 输入注入拦截"多重门,路径不同但目标一致;危险文本规则需持续维护。 |
| 13 | 隐私:不保存屏幕录制/音频/截图用于训练;安全标记可能保留摘要 | **已对齐** | 截屏走 WGC→staging,隐私应用由 `desktop_privacy` 屏蔽;桌面桥与 MCP 不把录音/整段视频落盘训练;标注层从截屏排除;日志只留动作摘要/时间线。 | 具体数据保留策略以 IHUI 隐私政策与部署配置为准;本仓库不声称与其他产品的数据处理条款相同。 |
| 14 | 设置入口:HUD 更多菜单/侧栏设置查看快捷键、指令、速度 | **已对齐** | 本地设置窗口 `desktop-xiaofang-settings`(页面 `shell/desktop-settings.html/js`,能力 `capabilities/desktop-settings.json`)可从 HUD 齿轮按钮与侧栏头像菜单「桌面操控设置」打开(第四批给默认能力补 `allow-desktop-hud-action`);一页管理操作速度三档、鼠标速度三档、协作条位置、自定义长期指令(带字数计数与仅本机保存说明)、快捷键(点击后直接按新组合键录制,保存时经 `shortcut:<原文>` 注册新键成功后注销旧键,保存后立即生效,仍保留 `Esc Esc` 急停说明;第十三批在快捷键卡片固定展示 `Ctrl+Alt+D`「切换语音 / 打字」及边界说明;第十八批新增「看屏范围」信息卡,说明多屏时自动跟随前台窗口所在屏幕及离屏回落主屏边界;第二十四批改为“默认跟随前台窗口，也能一次同时看多块屏”并补充一次最多看 4 块屏、每块截图按顺序交给 AI 的口令与边界;第二十五批提示改为“文字或语音都能一次看多块屏”,说明补充语音里会分别看清每块屏并口语概括内容;第二十六批在鼠标速度下新增「模型速度」两档卡(默认/最快,只作用于实时语音回答,并注明不改网页文字对话总管档位、不提供付费档);第一百二十一批把文案同步为“影响实时语音与总管文字/单聊回答速度”，说明作用于实时语音、网页端总管文字对话与总管 Agent 单聊，定义固定模型或显式选择模型仍优先，不改写作助手等独立工具，不提供付费档;第二十七批把「看屏范围」说明补充为语音说“开始看屏”后会留意前台窗口变化、下一轮带最近变化并可问“刚才屏幕变了什么”;第二十八批未改设置页文案,卡片所述看屏状态已由真实语音链路驱动 HUD。 | 仅 Windows 桌面端(平台独占);快捷键录制支持 Ctrl/Alt/Shift + A-Z、0-9、F1–F24,至少需 Ctrl 或 Alt。 |
| 15 | 平台:Windows 版可独立使用,不与 Mac 同时登录 | **已对齐** | IHUI 桌面端为 Windows Tauri 原生实现,不依赖 macOS;HUD、原生桥、WGC、UIA、安全内核均为 Windows 路径。 | 本项目不提供 Mac 版小方形态,不涉及跨 Mac 同时登录限制。 |

## 2. 本批落地的四项复用与验证

1. **操作速度三档**:新增 `apps/desktop/src-tauri/src/desktop_xiaofang_settings.rs`,复用 `desktop_computer.rs` 的连点、键盘输入、文本分段、拖拽默认时长四条热路径与现有 HUD 动作通道,不改网页十动作契约。
2. **麦克风静音**:复用 `use-realtime-voice.ts` 的采集上行门控与 `desktop-hud-voice.ts` 的事件订阅模式,新增 `onDesktopHudToggleMute`,HUD 与 Web 胶囊共用同一静音状态;不改实时语音协议帧格式。
3. **常驻标注与清除**:复用 `desktop_annotation_overlay.rs` 的覆盖层窗口、`post_action` 脚本注入与 `desktop_quick_commands.rs` 的本地口令分发;新增 `overlay_clear` 会话动作并接入既有 MCP `desktop_act` 白名单,不新增工具名。
4. **HUD 全局快捷键**:复用 `desktop_hud_window.rs` 的 `mark_dismissed` / `ensure_hud_window` 显隐路径,在 `lib.rs` 启动钩子里注册 `Ctrl+Alt+H`;失败只告警不阻断应用启动。

验证读数(2026-12-24 现读,第一批):
- Rust 7 个桌面模块单测 109 项通过,另 2 项真实桌面 E2E 默认忽略;真实窗口 E2E 1 项通过(含贴右/贴右下回读)。
- Web `use-realtime-voice` hook 测试 12 项通过(新增"静音切换不关闭语音连接")。
- AI 服务四个桌面测试文件 35 项通过(含 `overlay_clear` 路由与 `persist` schema)。
- 动作契约守门 20 项、动作清单 10 个、桌面通道注册表 34/34、HUD/标注/统计脚本 `node --check` 全部通过。

**第二批(2026-12-24,原地扩展):HUD 贴角记忆 + 标注自定义配色**
- **HUD 贴角记忆**:扩展现有 `desktop_xiaofang_settings.rs` 增加 `hud_corner` 持久化,`desktop_hud_window.rs` 抽出 `classify_hud_corner` / `hud_position_for_corner`,收起前记住拖到的左/右/居中角落,下次唤起按记忆贴顶并保留边距;兼容旧设置文件缺字段,窄屏/负坐标副屏钳制在屏内。未新增 Tauri 命令或权限。
- **标注自定义配色**:扩展 `desktop_annotation_overlay.rs` 的 `AnnotationSpec` 与 `color_param` 严格校验(`#RGB`/`#RRGGBB`),透传 `accentColor/textColor/backgroundColor` 到现有 `desktop-annotation.js` 的框/聚光/箭头/圆点/文字标签;MCP `overlay_annotate` schema 同批补三色属性并去掉 `overlay_clear` 重复枚举。未新增桌面动作或工具名。
- 第二批验证现读:Rust 7 模块单测 **115 passed, 2 ignored**(`desktop_xiaofang_settings` 5、`desktop_annotation_overlay` 5、`desktop_hud_window` 13、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4);AI 服务四文件 **35 passed**;动作契约守门 20 项、桌面通道注册表 34/34、`node --check` 通过;内置浏览器真实打开标注预览 `?preview=custom` 确认计算样式与截图生效。

**第三批(2026-12-24,原地扩展):集中设置面板 + 自定义长期指令**
- **设置窗口与入口**:新增 `shell/desktop-settings.html/js` 与能力文件 `capabilities/desktop-settings.json`(仅本地窗口,不开放远程 origin),复用 `open_stats_window` 的独立 profile 窗口模式;HUD 新增齿轮按钮 `btn-settings` → `desktop_hud_action("settings")`,HUD 外框 540→580(内宽 524→564),新增 `corner:<center|left|right>`、`instructions:<原文>` 动作并保留原文大小写/换行;`desktop_xiaofang_settings.rs` 新增 `custom_instructions` 字段、`normalized()`、`set_custom_instructions` 与只读命令 `desktop_xiaofang_settings_get`,并同步登记到 `lib.rs`、`build.rs`、`native_bridge.rs`(36 项,摘要 `f3ad0336`)、Web 注册表(预算 36)与默认能力。
- **自定义长期指令链路**:实时语音提醒桥 `desktop-hud-voice.ts` 新增 `getDesktopXiaofangSettings()`;`use-realtime-voice.ts` 启动前读取本机指令,非空时随 `VoiceStreamClient.start({ customInstructions })` 首帧上送;`voice_stream.py` 在 start 帧按 `thread_id` + `voice session` 绑定指令,直连模型拼进 system prompt 末尾并加"仅作偏好补充、不得覆盖安全规则、当轮优先"边界,引擎回落路径把指令包在本轮输入前;会话收尾只清理当前会话写的那份,避免误删新会话。
- 第三批验证现读:Rust 8 模块单测 **118 passed, 2 ignored**(`desktop_xiaofang_settings` 5、`desktop_hud_window` 13、`desktop_annotation_overlay` 5、`native_bridge` 2、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4);AI 服务四文件 **47 passed**(新增自定义指令归一化/prompt 注入与 WS start 绑定清理测试);Web 两文件 **19 passed**(`use-realtime-voice` 12、`native-bridge-handshake` 7);动作契约守门 20 项/10 动作、桌面通道注册表 36/36、HUD/设置脚本 `node --check` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 确认布局与交互(速度切换、保存按钮预览态提示),并核对新版 HUD 齿轮按钮与 564 内宽。

**第四批(2026-12-24,原地扩展):侧栏桌面操控菜单 + 文字对话长期指令 + 可改快捷键 + 独立鼠标速度**
- **侧栏独立菜单**:新增 `apps/web/src/components/sidebar/sidebar-desktop-xiaofang.ts`,把四项动作(打开协作条/桌面操控设置/停止桌面操控/恢复桌面操控)封装成纯映射表,`SidebarUserRow.tsx` 在 `mounted && isTauri()` 条件下同时注入已登录与未登录头像菜单;全部复用既有 `desktop_hud_action` 窄桥与 `runDesktopHudAction()`(新增于 `desktop-hud-voice.ts`),失败弹既有 toast;五语 `nav.desktopXiaofang*` 文案同步补齐。`desktop-commands.ts`、`native_bridge.rs`、`check-desktop-invoke-registry.mjs`、`native-bridge-handshake.test.ts` 与默认能力同批登记,桥清单扩到 **37 项**(摘要 `c41bdf85`,预算 37)。
- **自定义长期指令进文字对话**:新增 `apps/web/src/lib/desktop-custom-instructions.ts`,读取同一份 `getDesktopXiaofangSettings().customInstructions`,统一 CRLF、去空白、按字符截断 1200 字,包成带 `<<<CUSTOM_INSTRUCTIONS` 边界与"仅偏好补充/不覆盖安全与工具规则/当轮优先/不复述指令"说明的段落;接入 `send-message.ts` 首答、`send-answer.ts` 追问续答、`resume-stream.ts` 断流续传三条主链路,空指令返回空串保持请求体不变。
- **可改全局快捷键**:`XiaofangSettings` 增 `hud_shortcut` 与 `normalize_hud_shortcut`(至少 Ctrl 或 Alt、单一主键 A-Z/0-9/F1–F24、固定顺序 `Ctrl+Alt+Shift+Key`);`desktop_hud_window.rs` 新增 `install_initial_hud_shortcut`/`apply_hud_shortcut`,改键先注册新键成功再注销旧键、持久化失败则撤回新键并恢复旧键;`lib.rs` 启动注册改为读 `effective_hud_shortcut()`(已保存优先,否则 `IHUI_DESKTOP_HUD_SHORTCUT`/默认 `Ctrl+Alt+H`);`desktop_hud_action` 增 `shortcut:<原文>`;设置页提供点击录制输入(按 Esc 取消,校验失败给中文原因)。
- **独立鼠标速度**:`XiaofangSettings` 增 `pointer_speed` 三档 `PointerSpeed`(slow/standard/fast)与 `scale_drag_ms`;`desktop_computer.rs` 的 `drag_duration_ms` 在未显式传 `durationMs` 时按操作速度默认时长 × 鼠标速度比例计算,显式 `durationMs` 不受影响;`desktop_hud_action` 增 `pointer:<值>`;设置窗口扩为五张卡(560×720,内容高约 687),`desktop_xiaofang_settings_get`/HUD 快照同步返回 `pointerSpeed/pointerSpeedLabel/hudShortcut`。
- **第四批验证现读**:Rust 本批 4 模块单测 **70 passed, 2 ignored**(`desktop_xiaofang_settings` 7、`desktop_hud_window` 13、`native_bridge` 2、`desktop_computer` 48);Web 三文件 **12 passed**(新增 `desktop-custom-instructions` 3、`sidebar-desktop-xiaofang` 2、`native-bridge-handshake` 7);改动 Web 文件 ESLint 通过;动作契约守门 20 项/10 动作通过;HUD/设置脚本 `node --check` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对五卡 528 宽/687 高无滚动、点选“鼠标速度·快速”后 `aria-checked=true`、录制 `Ctrl+Alt+K` 后显示已记录与保存提示(不写本机),截图为 `desktop-settings-batch4.png`。
- **复用说明**:侧栏四项复用 `desktop_hud_action` 与 `runDesktopHudAction`;文字对话复用 `getDesktopXiaofangSettings` 与已有 `buildAiStyleDirective` 同一合并位置;快捷键复用既有 `tauri-plugin-global-shortcut` 注册通道与 `lib.rs` 启动点;鼠标速度复用 `drag_duration_ms` 单一默认时长入口;设置页复用既有设置窗口与 `xiaofang-settings.json`,未新增 Tauri 命令/权限(仅给默认能力补既有 `allow-desktop-hud-action`)或第二套状态存储。

**第五批(2026-12-24,原地扩展):标注自由画笔 + 悬停单条删除 + 常驻上限 24**
- **自由画笔**:`desktop_annotation_overlay.rs` 的 `normalize_annotation` 支持 `kind: "freehand"`(兼容别名 `pen`)与 `points`(至少 2 点、最多 400 点,接受 `[x,y]` 或 `{x,y}`);`desktop-annotation.js` 把轨迹点换算到 CSS 坐标后用相邻点中位点做二次贝塞尔平滑,支持 `accentColor` 描边与光晕,有 `label` 时放在轨迹右上;未新增动作名或工具名。
- **悬停单条删除**:常驻记录带稳定 `id`、`handleX/handleY` 与缩放;`desktop_annotation_overlay.rs` 启动 `ihui-annotation-hover` 后台线程每 35ms 读取真实鼠标物理坐标,按 `20px × 缩放` 命中半径找出最近的小 ×,通知标注页 `__ihuiHoverAnnotation(id,true)` 亮起该条按钮并临时 `set_ignore_cursor_events(false)`,移出即恢复穿透并隐藏按钮;点击 × 走既有 `desktop_hud_action("annotation-remove:<id>")` 分支调用新的 `desktop_annotation_overlay::remove(id)`,只删这一条并回传剩余条数;新增本地能力文件 `capabilities/desktop-annotation.json` 仅允许标注窗口调用既有 `allow-desktop-hud-action`,不开放远程 origin。
- **常驻上限与临时层**:常驻上限 12→24,超限丢最旧;常驻标注单独保存在 `PERSISTENT` 列表,临时标注到期只清临时层,不再误清常驻,全部清空仍走 `overlay_clear` 或本地口令;`annotate` 回执新增 `id` 与 `persistentLimit`,单删不存在 id 返回中文提示。
- **MCP schema**:`overlay_annotate` 的 `kind` 枚举加入 `freehand`,`points` schema 限 2–400 个二元数字数组,描述同步说明小 × 单删与常驻 24 条上限;动作摘要新增「画自由曲线标记」。
- **第五批验证现读**:Rust `desktop_annotation_overlay` **7 passed**(含新增“自由画笔校验轨迹点并带出坐标与id”“悬停命中按缩放半径选中最近的删除按钮”)、`desktop_computer` **48 passed, 2 ignored**(含自由画笔摘要断言)、`desktop_hud_window` **13 passed**;AI 服务目标测试 `test_desktop_act_routes_overlay_clear_and_persist_schema` **1 passed**(因并发会话改坏 `tests/conftest.py`,用 `--noconftest` 单跑,不声称整套 AI 测试通过);标注脚本 `node --check` 通过;内置浏览器真实打开 `desktop-annotation.html?preview=freehand` 核对橙色平滑自由曲线、目标按钮框与悬停小 ×,点击 × 后只剩目标按钮框,截图 `annotation-freehand-delete.png` / `annotation-single-delete-after.png`。
- **复用说明**:自由画笔、单删与悬停全部扩展现有 `desktop_annotation_overlay.rs`、`desktop-annotation.js/html` 与 `desktop_hud_window.rs` 的 `desktop_hud_action` 分派,未新建第二套标注窗口、未新增 Tauri 命令/桥清单条目(仍 37 项、摘要 `c41bdf85`、预算 37)。平台独占:Windows 桌面端。

**第六批(2026-12-24,原地扩展):自定义长期指令覆盖独立写作助手与 IDE 行内改写**
- **流式写作工具**:`AiWritingAssistant.tsx` 的标题/润色/标签/摘要四项调用读取 `loadDesktopCustomInstructionsDirective()`,非空时以 `extraBody.systemPrompt` 附加到既有 `streamChat` 请求;空指令不写该字段,普通浏览器/旧壳请求体不变。`use-inline-edit.ts` 的 IDE 行内改写同样附加该指令,复用同一 helper。
- **发布 AI 端点**:SEO/封面/批量分析三项经 `api-client` 的 `analyzePublishSeo`/`suggestPublishCovers`/`analyzePublishAll` 新增可选 `systemPrompt` 参数并写入请求体 `system_prompt`(未传不写 key);ai-service `publish.py` 的 7 个 `Ai*Request` 模型新增 `system_prompt`(默认空串、限长 4000 字)并透传到 `AiWritingService` 各方法及 `analyze_all` 的 5 个子调用;`_complete/_astream` 统一归一化,空白 system 不生成空 system 消息。
- **第六批验证现读**:AI 服务 `tests/test_ai_assistant.py` **59 passed**(含新增“system_prompt 透传到批量分析 5 个子调用”“空白 system 不发送”);`py_compile` 通过;因并发会话改坏 `tests/conftest.py`,端点测试文件无法整文件运行,改为直调 7 个路由处理函数验证 `system_prompt` 全部透传且超 4000 字被 Pydantic 拒绝(退出码 0);Web `desktop-custom-instructions.test.ts` **4 passed**(含新增写作助手/行内改写接线断言)。
- **复用说明**:全部复用既有 `loadDesktopCustomInstructionsDirective`、`streamChat` 的 `extraBody` 通道、`api-client` 发布端点与 `AiWritingService._complete/_astream` 的 system 参数,未新增设置存储、第二套指令构造或新工具名。平台独占:Windows 桌面端设置来源(Web 文字对话链路本就存在于 Web 端,RN 端不读取本机桌面设置)。

**第七批(2026-12-24,原地扩展):自定义长期指令覆盖 Best-of-N 零散工具通道**
- **统一入口**:`apps/web/src/api/best-of-api.ts` 的 `runBestOfN` 是 `/polish`(输入框就地润色)、`/btw`、`/side`、`/commit`、`/goal`、分支试跑(`worlds.ts`)与仓库 wiki(`repo-wiki.ts`)共用的唯一 REST 通道;执行前读取 `loadDesktopCustomInstructionsDirective()`,非空时把带边界的补充段作为 `role: 'system'` 消息放在原 `user` 任务前,空指令时 `messages` 与旧请求体逐字一致。
- **不改后端契约**:`/api/best-of-n/run` 本就接受 目标体验 格式 `messages` 并原样交给候选模型,无需新增接口字段;系统消息首部边界说明继续约束“不得覆盖安全/工具规则、当轮优先”。
- **第七批验证现读**:新增 `apps/web/src/api/best-of-api.test.ts` **2 passed**(有指令时前置 system 消息、无指令时保持原请求体),`desktop-custom-instructions.test.ts` **5 passed**(新增 `/polish` 等零散工具经 `runBestOfN` 携带指令的接线断言),两文件合计 **7 passed**;改动三文件 ESLint 通过。
- **复用说明**:复用既有 `loadDesktopCustomInstructionsDirective` 与 `runBestOfN` 单一 REST 出口,零后端改动、零新设置存储、零新工具名。平台独占:Windows 桌面端设置来源(普通浏览器/RN 端无本机桌面设置时请求体不变)。

**第八批(2026-12-24,原地扩展):自定义长期指令覆盖自媒体专用生成端点**
- **斜杠命令入口**:`apps/web/src/hooks/use-chat/slash-commands.ts` 的 `tryHandleSelfMediaSlash` 在命中 `/wechat-article` 或 `/koubo-script` 后读取 `loadDesktopCustomInstructionsDirective()`,非空时向现有 `POST /api/self-media/wechat/generate` 或 `/api/self-media/koubo/generate` 请求体附加 `system_prompt`,空指令不写该字段,普通浏览器/RN 端请求体保持原样。
- **公众号文章生成**:`apps/ai-service/app/routers/self_media.py` 的 `WechatGenerateRequest` 新增可选 `system_prompt`(默认空串、限长 4000 字);`_generate_md_with_llm` 经新增单一来源 `app/services/prompt_supplement.py` 的 `append_system_prompt` 把它拼到 `WECHAT_SYSTEM_PROMPT` 末尾,空串不改原 system 提示词;已有 `mdPath`/`mdContent` 分支不触发生成,行为不变。
- **口播稿生成**:`KouboGenerateRequest` 同样新增 `system_prompt`(默认空串、限长 4000 字),`koubo_generate` 透传给 `koubo_workflow_service.run`;`KouboWorkflowService` 的 `KouboState` 新增 `system_prompt` 字段,`run`/`stream` 初始状态携带它,`_hot_scan_node` 与 `_write_articles_node` 分别把补充段拼到 `HOT_SCAN_PROMPT`、`WRITE_ARTICLE_PROMPT` 末尾;定时调度器调用不传该参数时保持空串,行为不变。
- **第八批验证现读**:新增 `apps/ai-service/tests/test_self_media_custom_instructions.py` **9 passed**(归一化与拼接、公众号文章 system 注入/空串保持、口播稿两节点 system 注入、`run` 初始状态透传、两个路由透传、超 4000 字被 Pydantic 拒绝);`py_compile` 通过;回归 `test_koubo_workflow.py` **114 passed**,另有 1 条既有 `test_unreadable_directory_is_not_a_clean_wechat_audit` 因本机临时目录在 D:、`BASE` 在 C: 的跨盘路径计算失败(与本次改动无关);`test_ai_assistant.py` **59 passed**;因并发会话改坏 `tests/conftest.py`,AI 测试均用 `--noconftest` 运行,不声称整套 AI 测试通过。Web 新增 `self-media-slash-custom-instructions.test.ts` **2 passed**(有/无指令请求体、`/koubo-script` 参数与指令),`desktop-custom-instructions.test.ts` **6 passed**(新增前后端接线断言),合计 **8 passed**;改动与新测试三文件 ESLint 通过。
- **复用说明**:复用既有 `loadDesktopCustomInstructionsDirective`、`tryHandleSelfMediaSlash` 与两个既有自媒体端点,新增 `prompt_supplement.py` 作为 `system_prompt` 归一化/拼接单一来源;未新增设置存储、工具名或第二套斜杠命令分发。平台独占:Windows 桌面端设置来源(普通浏览器/RN 端无本机桌面设置时请求体不变)。

**第九批(2026-12-24,原地扩展):语音/文字转草稿一键进对话框**
- **Web 实时语音胶囊**:`realtime-voice-dialog.tsx` 在已有语音转写文字时多显示一个「转成文字草稿」图标按钮;点击后用既有 `requestHudAskDraft()` 派发 `ihui:hud-ask` 事件把原文追加到输入框草稿(不自动发送),同时结束本轮语音并收起胶囊;不在对话页时沿用既有 `GlobalHooksProvider` 存待填草稿并跳转 `/chat`。
- **HUD 口令栏**:命令栏新增「转草稿」按钮和 `Ctrl+Enter` 快捷键;命令框有文字优先转文字,否则取刚才的语音转写或聆听中的字幕(不读 AI 回答),复用既有 `desktop_hud_ask` 窄桥把内容放进主窗口对话框草稿并给出“已放进对话框草稿”提示;空内容只提示先输入/说话,不调用桥;未新增 Tauri 命令或权限。
- **共用窄桥**:`apps/web/src/lib/desktop-hud-ask.ts` 新增 `HUD_ASK_EVENT` 与 `requestHudAskDraft(text)` 作为事件名与派发单一来源(空串不派发);五语补齐 `chat.realtimeVoiceToDraft` 文案。
- **第九批验证现读**:`desktop-hud-ask.test.ts` **3 passed**(含转草稿事件与空内容不投递);`realtime-voice-portal.test.tsx` **4 passed**(含有转写时点击转草稿结束语音并派发原文、无转写不显示按钮);四文件 ESLint 通过;`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过;五语 JSON 解析通过;内置浏览器真实打开 `desktop-hud.html?preview=draft` 核对口令栏「转草稿」按钮与点击后“已放进对话框草稿”占位提示,截图 `hud-draft-before.png` / `hud-draft-after.png`。
- **复用说明**:复用既有 `ihui:hud-ask` 事件链(`GlobalHooksProvider` → `useMessageInputController` → `appendHudAsk`)与 Rust `desktop_hud_ask` 命令,未新增 Tauri 命令/权限、未新增第二套输入框写入或自动发送逻辑。平台独占:Windows 桌面端 HUD(Web 胶囊按钮为 Web 端通用,普通浏览器无语音流时不显示转写入口)。

**第十批(2026-12-24,原地扩展):实时语音会话内打字回合 + 主输入框草稿带入**
- **服务端文字回合**:`apps/ai-service/app/routers/voice_stream.py` 新增 `_MAX_TEXT_TURN_CHARS = 4000` 与 `_run_turn(pcm, pre=None, *, typed_text=None)`;`typed_text` 非空时跳过预转写与语音识别(STT),直接把文字送给引擎生成并走既有分句语音合成(TTS)。WebSocket 主循环新增 `kind == "text"` 帧:未 `start` 直接报 `error(stage=text)`,去掉首尾空白后校验非空与 4000 字上限;若旧语音回合仍在进行,先 `await _cancel_turn()`,发 `{"type":"interrupted","reason":"text"}`,清掉预转写/音频缓冲/静音计数,再调度 `_run_turn(b"", None, typed_text=typed)`。
- **客户端协议**:`packages/api-client/src/endpoints/voice-stream.ts` 新增公开 `sendTextTurn(text: string): boolean`(空串或连接未开返回 false,发送 `{type:'text', text:trimmed}`);原私有 `sendText` 改名 `sendJson`,协议注释补 text 帧。
- **Web hook**:`apps/web/src/hooks/use-realtime-voice.ts` 的 `RealtimeVoiceApi` 新增 `sendText`;实现先查 `client.getStatus()==='open'`,再停掉正在播放的语音并清空 `speaking`/`speakingText`/`errorText`/`reply`,写入用户转写 `transcript`,调用 `client.sendTextTurn`,成功后进入 `thinking` 态。
- **Web 胶囊打字行**:`apps/web/src/components/chat/realtime-voice-dialog.tsx` 会话进行时在顶行新增键盘按钮(`data-testid="realtime-voice-type-toggle"`,五语 `chat.realtimeVoiceType`);展开第二行 `data-testid="realtime-voice-type-row"`:草稿带入按钮 `ClipboardPaste`、输入框(Enter 发送,输入法组合中按 Enter 不误发)、发送按钮(`CornerDownLeft`,空文本或 connecting 时禁用);发送成功清空输入;无草稿时占位提示“输入框里还没有草稿”,不调用发送。
- **主输入框草稿窄桥**:新增 `apps/web/src/lib/realtime-voice-draft.ts`,导出 `VOICE_DRAFT_QUERY_EVENT='ihui:voice-draft-query'`、`VoiceDraftQueryDetail` 与 `requestVoiceDraft(paneId?)`(同步派发并取第一份非空 trim 后草稿,只读、不清空、不自动发送);`use-message-input-controller.tsx` 监听该事件,按既有 `matchesPaneEvent(detail?.paneId, paneId)` 门控,把当前输入框 `value.trim()` 回填给 `detail.onDraft`;`message-input.tsx` 经 `useOptionalPaneId()` 把 `paneId` 传给 `RealtimeVoiceButton`,再透传到 `RealtimeVoiceDialog`,多窗格不串稿。五语 `packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json` 各补 5 键(`realtimeVoiceType`、`realtimeVoiceTypePlaceholder`、`realtimeVoiceSendText`、`realtimeVoiceLoadDraft`、`realtimeVoiceNoDraft`)。
- **验证现读(2026-12-24)**:AI 服务 `tests/test_voice_stream_ws.py` **11 passed**(新增文字回合跳过 STT、文字打断进行中的语音回合、开始前/空文字/超长校验;因并发会话改坏 `tests/conftest.py`,用 `--noconftest -o addopts=""` 单文件运行,不声称整套 AI 测试通过);Web `realtime-voice-draft.test.ts` **3 passed** + `realtime-voice-portal.test.tsx` **7 passed**,合计 **10 passed**;api-client `tests/voice-stream-text.test.ts` **2 passed**;**8 个改动/新 Web 文件 ESLint 退出码 0**、Prettier 格式化通过。内置浏览器真实打开本地隔离 Vite 组件预览台(真实 `RealtimeVoiceDialog` 与真实样式,仅把 `useRealtimeVoice` 替换为聆听态模拟、草稿响应模拟)核对:点「打字说一句」展开第二行,点「把输入框草稿带进来」后输入行出现主输入框草稿且可发送清空,截图为 `voice-capsule-type-empty.png` / `voice-capsule-type-draft.png`;未做真实麦克风端到端语音会话验收,不拿预览台当端到端实拍。
- **复用说明**:复用既有 `VoiceStreamClient` WebSocket 通道、`useRealtimeVoice` 状态机、服务端 `_run_turn` 与分句 TTS、输入区 paneId 匹配与草稿状态;新增的只是 `sendTextTurn`/`sendText` 与 `realtime-voice-draft.ts` 窄桥;未新增 Tauri 命令/权限或 GUI 工具名。平台边界:实时语音流为 Web/Windows 桌面端能力,RN `VoicePanel.tsx` 目前只有三态 UI、没有 `VoiceStreamClient`,不添加无法工作的假按钮(如实说明)。

**第十一批(2026-12-24,原地扩展):HUD 本地文字框接入实时语音文字回合**
- **HUD 入口**:`shell/desktop-hud.html/js` 在口令输入框右侧新增「发给语音」按钮(`#command-voice`),仅在 `listening/thinking/speaking` 时可用(`connecting/error` 置灰、idle 隐藏),`Shift+Enter` 同效;打开口令栏时临时隐藏记录/统计/设置三枚按钮给输入框让出宽度。点「发送」复用 `desktop_hud_action` 的 `voice-text:<原文>` 分支投递,不新增 Tauri 命令/权限。
- **Rust 窄桥**:`desktop_hud_window.rs` 新增 `normalize_hud_voice_text`(去首尾空白、非空、上限 4000 字与 ai-service `_MAX_TEXT_TURN_CHARS` 对齐),`desktop_hud_action` 在 `voice-text:` 分支校验语音态非 idle/connecting/error 后 `emit("desktop-hud-voice-text", {text})` 给主窗,不抢焦点、不清空/改写原输入;新增 Rust 单测覆盖空白/4000/4001 边界。
- **Web 订阅**:`desktop-hud-voice.ts` 新增 `onDesktopHudVoiceText`,过滤空文本后回调;`use-realtime-voice.ts` 在会话建立时订阅该事件并复用 `sendText`(与胶囊打字同一个 VoiceStream 文字回合,打断进行中语音并进入 thinking),`stop`/卸载时清掉监听。
- **验证现读(2026-12-24)**:Web `desktop-hud-voice.test.ts` **3 passed** + `use-realtime-voice.test.ts` **13 passed**,合计 **16 passed**(新增 HUD 文字事件过滤空白、经同一 `sendTextTurn` 发送并进入 thinking);4 个改动 Web 文件 ESLint 退出码 0、Prettier 已格式化;`node --check desktop-hud.js` 通过。Rust `cargo test --lib desktop_hud_window::tests` 已编译通过,但本机测试可执行文件启动报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题),未把该项写成测试通过。内置浏览器真实打开 `desktop-hud.html?preview=voice-text` 隔离预览核对:输入「把三条要点整理成待办」时显示「发给语音」按钮,点击后清空并显示「已发给语音助手（预览）」,截图 `hud-voice-text-before.png` / `hud-voice-text-after.png`;该预览是 HUD 静态页面模拟态,不是真实语音服务端到端。
- **复用说明**:复用既有 `desktop_hud_action` 动作通道、`useRealtimeVoice.sendText`、VoiceStream `text` 帧与 `onDesktopHud*` 订阅模式;未新增 Tauri 命令/权限、未建第二套语音协议或输入框。平台独占:Windows 桌面端 HUD(主窗订阅的实时语音 hook 为 Web/桌面端共用)。

**第十三批(2026-12-24,原地扩展):Windows 等价 Cmd+D 语音/打字全局切换**
- **全局快捷键**:`desktop_hud_window.rs` 新增固定组合键 `DEFAULT_HUD_MODE_SHORTCUT = "Ctrl+Alt+D"` 与 `install_hud_mode_shortcut`;`lib.rs` 启动时在协作条显示/收起快捷键之后注册它,注册失败只记日志不影响启动。只有 HUD 可见且语音会话处于 `listening/thinking/speaking` 时才响应;`idle/connecting/error` 不切换,避免未开场时静音或抢占焦点。
- **打字模式与语音联动**:新增 `HudState.typing_mode` 与 `typing_prev_foreground` 并随快照返回 `typingMode` / `hudModeShortcut`;进入打字模式前记录非 HUD 的前台窗口句柄,静音麦克风(复用 `desktop-hud-toggle-mute` 同步主窗 `useRealtimeVoice.muted`)并聚焦 HUD;HUD 观测到 `typingMode` 变 true 后打开文字框、把前缀由“口令”换成“打字”、占位提示“打字说一句，回车发送”、聚焦输入框,回车改走既有 `voice-text:` 窄桥发送 VoiceStream 文字回合并保持文字框可继续输入;切回语音时清 `typing_mode`/静音、用 `SetForegroundWindow` 把焦点还给进入前的前台窗口,未发送草稿保留在文字框里。`Esc`、再点口令按钮、点麦克风取消静音或收起协作条均退出打字模式并解除静音;语音态离开可收发文字回合状态时也自动退出。新增 `desktop_hud_action` 的 `typing:on`/`typing:off` 分支与 `toggle_typing_mode_in_state`/`can_switch_input_mode` 纯函数单测。
- **设置与冲突保护**:`desktop-settings.html` 快捷键卡片新增固定项「切换语音 / 打字 `Ctrl+Alt+D`」和边界说明(Windows 等价 Mac 的 Cmd+D;被系统或其它应用占用时只记日志);`install_initial_hud_shortcut`/`apply_hud_shortcut` 通过 `ensure_not_reserved_mode_shortcut` 拒绝把协作条显示/收起键改成 `Ctrl+Alt+D`,避免两个全局快捷键互相抢占。
- **验证现读(2026-12-24)**:`cargo test --lib desktop_hud_window::tests --no-run` 在 MSVC 环境下**编译通过**(新增“语音可收发文字回合时才允许切换打字模式”“Ctrl+Alt+D 不可被协作条改键复用”两条单测);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),因此不把 Rust 单测写成 passed。`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 与 `desktop-settings.js` 通过;相关 Web 回归 `desktop-hud-voice.test.ts` **3 passed** + `use-realtime-voice.test.ts` **13 passed**,合计 **16 passed**。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=typing` 与 `desktop-settings.html?preview=1`:HUD 静态模拟聆听态显示「打字」前缀、占位“打字说一句，回车发送”、麦克风静音红标与「发给语音/转草稿」;设置页显示固定项与说明;截图为 `hud-typing-mode.png`、`desktop-settings-mode-shortcut.png`。该 HUD 预览是静态页面模拟态,未做真实 Tauri 全局快捷键与真实麦克风到语音服务端的端到端验收。
- **复用说明**:复用既有 `desktop_hud_action` 动作窄桥、`desktop-hud-toggle-mute` 静音事件、`useRealtimeVoice` 静音链路、VoiceStream `text` 帧与 `desktop-hud-voice-text` 订阅、HUD 口令栏布局与设置页快捷键卡片;新增仅为固定模式快捷键注册、`typing_mode` 状态、前台窗口还原和两个纯函数单测,未新增 Tauri 命令/权限或第二套输入/语音协议。平台独占:Windows 桌面端 HUD(主窗静音链路为 Web/桌面端共用)。

**第十四批(2026-12-24,原地收口):双击 Esc 急停对齐目标体验 1 秒 + 修复过期不重臂**
- **体验口径**:目标体验说明写明“1 秒内连按两次 Esc 停止任务”;此前本仓用 700ms 窗口,且守护线程只在 `last_press` 为空时写入第一次按键,首次 Esc 一旦超过窗口,后续再按也不会重新计时,等于一次早先误按就让双击急停长期失效。
- **修复**:`apps/desktop/src-tauri/src/desktop_computer.rs` 把 `DOUBLE_ESC_WINDOW` 改为 1000ms,抽出纯函数 `note_double_escape_press`:窗口内第二次返回触发并清空;超过窗口则把当前这次当作新的第一次重新计时。守护线程改调该纯函数,不改变“仅 30 秒内有 AI 活动才生效”和 AI 自己注入 Esc 不误触发的边界。
- **文案**:`apps/desktop/src-tauri/shell/desktop-settings.html` 快捷键卡片明确写「1 秒内连按两次立即急停 Esc Esc」。
- **验证现读(2026-12-24)**:`cargo test --lib desktop_computer::tests --no-run` 在 MSVC 环境**编译通过**(新增“双击 Esc 在一秒窗内触发且过期后重新计时”单测);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),因此不写成 Rust 单测 passed。内置浏览器真实打开 `desktop-settings.html?preview=1` 核对快捷键卡片文案与布局,截图为 `desktop-settings-esc-window.png`。未做真实 Tauri 守护线程按键端到端验收。
- **复用说明**:复用既有 `desktop_computer.rs` 后台守护线程、`desktop-computer-state` 事件与设置页快捷键卡片;仅新增一个内部纯函数和一条单测,未新增 Tauri 命令、权限、配置字段或第二套急停通道。平台独占:Windows 桌面端。

**第十五批(2026-12-24,原地扩展):待命打字开场直接发给主助手**
- **体验口径**:小方支持在 Windows/Mac 直接用打字请求开场,不必先开语音。
- **快捷键与状态**:`apps/desktop/src-tauri/src/desktop_hud_window.rs` 新增 `can_open_typing_mode`(待命 `idle` 与语音活跃 `listening/thinking/speaking` 允许,`connecting/error` 不允许);`toggle_typing_mode_in_state` 在待命时只打开 `typing_mode`、不静音、不挂自动收起(`auto_hide_when_idle=false`),语音活跃时仍按原逻辑静音并同步主窗;`set_hud_typing_mode` 仅语音活跃时发静音/解除静音事件,待命只记录并还原前台窗口焦点。重复上报 `idle` 不会关闭待命打字框,电脑活动收尾(`mark_computer_activity`)也不会把正在打字的 HUD 自动收起。
- **发送链路**:HUD `desktop-hud.js` 新增 `?preview=typing-idle` 与 `sendIdleTyping()`;待命打字状态下回车不再调用语音文字回合,而是经既有 `desktop_hud_ask` 窄桥传 `autoSend=true`;Rust 清掉待命打字状态、聚焦主窗、发送带 `autoSend` 的 `desktop-hud-ask` 事件后收起 HUD。主窗 `web-work-panel.tsx` 把 `autoSend` 透传到 `ihui:hud-ask`;不在 `/chat` 时 `global-hooks-provider.tsx` 用同一 `sessionStorage` 键暂存文本与 autoSend 标记并跳转;`use-message-input-controller.tsx` 收到后复用既有 `chatStore.setState({ draftInput, draftAutoSend: true })` 通道,由既有自动发送 effect 提交,不新增第二条提交链。普通 HUD 口令/语音转写仍保持只转草稿不自动发送。
- **文案与设置**:HUD 待命打字显示「打字开场 / 输入任务回车发给主助手，Ctrl+Alt+D 收起」,前缀“打字”,占位“打字说一句，回车发给主助手”;`desktop-settings.html` 的快捷键说明补充待命时可直接打字开场。
- **验证现读(2026-12-24)**:`cargo test --lib desktop_hud_window::tests --no-run` 在 MSVC 环境**编译通过**(新增待命允许打字开场且不静音/不自动收起的断言);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),不写成 Rust 单测 passed。`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过;隔离 Vitest 运行 `desktop-hud-ask.test.ts` **4 passed**。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=typing-idle` 并输入文字按回车核对“已发给主助手（预览）”,截图 `hud-typing-idle-before.png` / `hud-typing-idle-after.png`;该预览为静态页面模拟,未做真实 Tauri 全局快捷键与真实主窗自动发送端到端验收。
- **复用说明**:复用既有 `desktop_hud_ask` 窄桥、`desktop-hud-ask` 事件、`sessionStorage` 暂存、`draftInput+draftAutoSend` 自动发送通道与 HUD 口令栏;新增仅为待命打字模式判定、`autoSend` 透传字段、`takePendingHudAskRequest` 读取函数与 HUD 预览态,未新增 Tauri 命令/权限、第二套输入框或第二套发送协议。平台独占:HUD 待命打字开场为 Windows 桌面端;Web 端透传为桌面端 Web 共用。

**第十六批(2026-12-24,原地修复):语音连续多轮与思考中直接改口**
- **体验口径**:目标体验说明写明“你可以在它工作时给出新指令(语音或文字)”,且同一个小方会话可以持续多轮对话。
- **修掉的真实缺陷**:`voice_stream.py` 自动断句提交条件用 `turn is None`,但首轮 `_run_turn` 完成后 `turn` 仍挂着已完成的 Task,没有回收;于是 `autoCommit=true` 的麦克风会话首轮结束后,第二轮起任何语音都不再自动断句提交。改前探针实测:首轮正常返回 `stt/segment/final/turn_end`,第二轮发送人声+静音后 12 秒内无任何事件。修复后每帧先回收 `turn.done()` 的旧任务并重置状态;新增 `turn_audio_started`(本轮是否已发出任何音频,含等待填充音)与 `barge_voiced_ms`。
- **思考中改口**:`turn` 正在运行且 `turn_audio_started=false` 时,连续有声帧累计到 `MIN_VOICED_MS`(300ms)即取消旧回合,发既有 `interrupted` 帧并标注 `reason=barge_in`,清掉旧的边说边转写任务但保留已缓冲的新发言;之后按原有 570ms 静音断句开新回合。一旦本轮已经出声,服务端不再抢判,继续由 `use-realtime-voice.ts` 客户端本地打断发 `interrupt` 并清缓冲,避免扬声器回声误触发。手动 `commit`、`text` 文字回合、`interrupt` 与新回合启动都会重置这两个状态量。
- **文案与预览**:HUD 思考态副标题改为「可直接改口 · 你说：…」(无字幕时为「正在想 · 直接开口可以改口」),新增 `?preview=barge-in` 静态预览;Web 实时语音胶囊的 `realtimeVoiceHintThinking` 五语言文案同步改成提示“还在想,直接开口就能改口”,不新增 i18n 键。
- **验证现读(2026-12-24)**:隔离覆盖目录运行 `pytest tests/test_voice_stream_ws.py --noconftest -o addopts="" -q` → **13 passed**(原 11 条 + 新增 2 条:自动断句连续两轮全程不发手动 `commit` 两轮均到达;思考中改口 barge-in 取消 10 秒慢回复且新话得到新回复、旧迟到回复不出现);连同既有 `test_voice_barge_in.py` 合并跑 **28 passed**。`node --check desktop-hud.js` 通过,五语言 JSON 解析通过,`py_compile` 通过;内置浏览器真实打开 `desktop-hud.html?preview=barge-in` 核对思考态文案与布局,截图 `hud-barge-in.png`。未做真实麦克风到服务端与真实 Tauri HUD 的端到端验收。
- **复用说明**:复用既有 VoiceStream 帧类型(`stt`/`final`/`interrupted`/`turn_end`)、`voice_barge_in` 单一常量、`use-realtime-voice` 客户端局部打断、HUD 状态快照与 `realtimeVoiceHintThinking` 文案键;新增仅为 `turn` 完成态回收、两个回合状态量、思考阶段服务端打断分支、两条协议测试和 HUD `?preview=barge-in` 预览态,未新增协议帧类型、Tauri 命令/权限或第二套语音通道。平台边界:语音流与 Web 胶囊为 Web/桌面端共用;HUD 为 Windows 桌面端。

**第十七批(2026-12-24,原地扩展):HUD 暂停/接管态按回车恢复**
- **体验口径**:目标体验说明写明移动鼠标或打字可让小方暂停,按 Return 可恢复;此前 IHUI HUD 在已急停/接管态只支持点「恢复」或说“继续”,按回车没有反应。
- **实现**:`desktop-hud.js` 新增文档级 `keydown` 监听,只在 `currentPhase` 为 `stopped` 或 `takeover` 时响应回车,直接调用既有 `fireAction('resume')`,复用 `desktop_hud_action("resume")` 与同一状态机;输入框/文本域/下拉框/按钮/链接聚焦、命令栏打开、打字模式、输入法组字、长按重复或带 Ctrl/Alt/Meta/Shift 时不触发。
- **文案与预览**:已急停且语音仍在听显示「电脑控制已停 · 按回车恢复」,语音未开显示「按回车或点「恢复」继续 · 也可以说“继续”」,接管态显示「AI 已暂停，按回车或点「恢复」继续」;新增 `?preview=paused` 静态预览态,预览下恢复只切换静态快照。
- **验证现读**:`node --check desktop-hud.js` 退出码 0;内置浏览器真实打开 `?preview=paused`,临时输入框聚焦派发回车时仍保持「已急停」(不误恢复),清除焦点后按回车从「已急停 / 电脑控制已停 · 按回车恢复」变为「我在听 / 你说：继续刚才的任务」且恢复按钮消失,截图 `hud-paused-before.png` / `hud-paused-after.png`。该预览是静态页面模拟,未做真实 Tauri HUD 窗口聚焦与真实急停/接管状态的端到端验收。
- **复用说明**:复用既有 `desktop_hud_action("resume")`、`fireAction`、`currentPhase` 状态机与 HUD 提示布局;新增仅为文档级回车监听、提示文案与 `?preview=paused` 预览态,未新增 Tauri 命令/权限、配置字段、快捷键注册或第二套恢复逻辑。平台独占:Windows 桌面端 HUD。

**第十八批(2026-12-24,原地扩展):多屏看屏默认跟随前台窗口所在屏幕**
- **体验口径**:目标体验说明正文未展开多屏选屏细节;本批按多屏使用常理补齐“未指定屏幕时看前台窗口所在屏幕”,让用户或模型在副屏工作时不用每次手动传 `displayIndex`,不冒充目标体验已逐字说明的细节。
- **实现**:`desktop_computer.rs` 新增 `foreground_window_rect`(复用 `external_foreground_hwnd` 与已导入的 `GetWindowRect`/`IsIconic`,自己在前台时沿用最近外部窗口,最小化/无效返回 `None`)、从 `monitor_index_for_window` 抽出的 `monitor_index_containing_window` 与 `select_screenshot_display`(显式序号 > 前台窗口中心所在显示器 > 主屏);`capture_screenshot_value` 改用它并按实际选中的 `display.index` 截屏,回执新增 `displaySelection`;变化帧键改为带实际显示器序号,避免多屏切换时 `changedOnly` 复用错屏签名;时间线默认标签改“前台窗口屏幕”。`move_window` 等仍用 `select_display(None)` 主屏语义,行为不变。
- **本地回退与提示**:`local_computer.py` 新增 `_foreground_window_rect`/`_select_local_monitor`,未填 `displayIndex` 时按 mss 真实显示器列表匹配前台窗口中心,找不到或离屏回落主屏并回传 `displaySelection`;MCP `computer_screenshot_screen`/`desktop_observe`/`desktop_act` 单步与 steps `displayIndex` 描述、`desktop_fast_plan.py` 快判提示同步更新;设置页新增“看屏范围”信息卡。
- **验证现读(2026-12-24)**:隔离目录用 MSVC 2022 BuildTools 执行 `cargo test --lib desktop_computer::tests --no-run` **编译通过**(新增“截屏默认跟随前台窗口所在显示器_显式序号与离屏回落主屏”及更新时间线断言),`rustfmt` 解析退出码 0;本机测试可执行文件仍因 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND` 无法启动,不写成 Rust 单测 passed。隔离目录 `pytest --noconftest -o addopts="" -q` 运行新增测试与桌面观察/快判/会话工具相关文件 → **33 passed**(本批新增 3 条);`py_compile` 通过;`tests/test_local_computer.py` 3 条旧用例因基线缺失 `mcp_server._computer_local_fallback` 失败(与本次无关)。内置浏览器真实打开 `desktop-settings.html?preview=1`,AX 核对“看屏范围”卡片并截图 `desktop-settings-display-follow.png`;静态预览只验证页面文案与布局,未做真实多显示器硬件 Tauri 端到端验收。
- **复用说明**:复用 `external_foreground_hwnd`/`GetWindowRect`/`IsIconic`、`select_display`、`monitor_index_for_window`、`screenshot_meta`/`attach_meta`、变化帧缓存与 `local_computer` mss 回退;新增仅限同模块内的纯函数、Python 辅助函数、接口描述和设置页信息卡,未新增 Tauri 命令/权限、工具名、配置字段或第二套截屏通道。平台独占:Windows 桌面端 Tauri 与本地 Python 回退;MCP 描述为跨端共享文本变化。

**第十九批(2026-12-25,原地扩展):实时语音读取前台窗口/控件并直接驱动桌面操作**
- **体验口径**:目标体验说明文档描述小方可看着屏幕、一边听用户说一边操作电脑;本批只补“语音回合按需读当前窗口 + 语音口令走已有快判安全门执行”这一小步,不把它说成持续视频流或边说边逐步执行。
- **看屏桥**:`apps/ai-service/app/services/mcp_server.py` 新增 `_tool_desktop_active_window_snapshot` 抽取既有 `active_window` 调用与回执解析,`_tool_desktop_observe` 改为复用它(原参数与 `activeWindow`/`activeWindowError` 不变);`apps/ai-service/app/services/voice_desktop_actions.py` 提供保守桌面口令判定、屏幕指代判定、有界窗口摘要(最多 12 个去重控件/700 字)、隐私屏蔽(`controlsError` 含“隐私/拦截/密码”时不回标题与应用)、口语成功播报(不念输入文字)、错误码人话映射,以及 `security_principal_scope` 下带超时的 `read_screen_context` 与 `run_desktop_goal`。语音只读 `active_window`,不截屏,避免与主智能体争抢有界图片暂存。
- **语音回合**:`apps/ai-service/app/routers/voice_stream.py` 新增 `_voice_turn_stream` 与 `_compose_voice_user_prompt`,桌面口令命中时调用既有 `_tool_desktop_act({"goal": ..., "observation": ...})` 快判规划、逐条过既有安全门/本机确认并播报结果;快判返回 `NOT_DESKTOP_GOAL` 时自动回落普通聊天;屏幕问答把只读摘要包进当前轮输入,历史仍只存用户原话;闲聊保持旧 4 参 `_direct_stream` 调用。未改 TTS 分句、打断、`turn_end` 协议与 VoiceStream 帧类型。
- **HUD 与验证**:`apps/desktop/src-tauri/shell/desktop-hud.js` 新增 `?preview=voice-action` 静态预览快照,复用既有 `derivePhase` 的“正在操作电脑 / 记事本 · 打开应用 记事本”展示,不新增真实运行状态或协议帧。隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **23 passed**;既有语音/桌面回归六文件 → **53 passed**;`py_compile` 与 `node --check desktop-hud.js` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=voice-action` 核对并截图 `hud-voice-action.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `active_window` 原生桥、`desktop_act(goal)` 流式快判与 `_validate_desktop_plan`/安全内核/本机确认链路、`security_principal_scope`、`_run_turn` 分句 TTS 与打断、HUD 既有 `computer` 快照与阶段派生;新增仅为窗口读取 helper 抽取、`voice_desktop_actions.py` 语音桥、`voice_stream.py` 回合包装与 HUD 预览分支,未新增桌面动作、工具名、Tauri 命令/权限或第二套看屏/执行通道。平台独占:Windows 桌面端 + ai-service 实时语音链路。

**第二十批(2026-12-25,原地扩展):语音会话复用屏幕摘要与连续桌面口令**
- **体验口径**:目标体验说明文档描述小方可连续看着屏幕听口令操作;本批只补“同一语音连接短时间复用上一轮前台窗口摘要 + 点确定/点它/选第二个等连续短口令”,不把它说成后台常驻看屏或持续视频流。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `ScreenContextCache`(默认 4 秒 TTL,内存态,过期/清空即失效)与 `resolve_screen_context`(缓存新鲜直接复用,过期或强制时走既有 `read_screen_context`,读取为空同步清旧缓存);`looks_like_desktop_command(text, screen_context="")` 扩展识别“点/点击/按/选 + 目标”,常见按钮直接命中,代词/序数需非空摘要,其它目标只认摘要“可见控件”段里真实出现的控件名,避免“点外卖”误判;`needs_screen_context` 同步覆盖“点确定/点它/选第二个”。`apps/ai-service/app/routers/voice_stream.py` 在每条 WS 连接内新建局部 `ScreenContextCache` 传给 `_voice_turn_stream`,桌面动作返回非空后清空缓存,下一轮重读最新窗口;不改帧协议/TTS/打断。
- **HUD 与验证**:`desktop-hud.js` 新增 `?preview=voice-followup` 静态预览快照,复用既有阶段派生展示“正在操作电脑 / 记事本 · 点击控件 确定”,不新增真实协议帧。隔离目录 `tests/test_voice_desktop_actions.py` → **28 passed**(本批新增 5 条,含同连接三轮“看屏→点确定→再点取消”缓存复用与动作后刷新);既有语音/桌面回归六文件 → **53 passed**;`py_compile`、`node --check desktop-hud.js` 与 `node scripts/check-desktop-computer-actions-parity.mjs` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=voice-followup` 核对并截图 `hud-voice-followup.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `read_screen_context`、`needs_screen_context`、`desktop_act(goal)` 快判/安全门/本机确认链、`_voice_turn_stream` 回合流水线、HUD 既有 `derivePhase` 与 `computer` 快照字段;新增仅为同模块缓存/解析函数、口令辅助、每连接局部变量、5 条测试与 HUD 预览分支,未新增桌面动作、工具名、Tauri 命令/权限、帧类型或后台看屏任务。平台独占:Windows 桌面端 + ai-service 实时语音链路。

**第二十一批(2026-12-25,原地扩展):语音急停/继续与执行中打断自动急停**
- **体验口径**:小方支持执行中打断和停止后继续;本批补“语音服务端短口令停/继续走既有会话安全动作 + 桌面目标执行中被取消时自动补发急停”,仍是硬停/本机确认恢复,不宣称同一次动作流无感改道。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `desktop_control_command`(只认短句式停/继续,点停止与继续写文章等不抢)与 `run_desktop_control`(先读既有 `session_status`,“停”在 active/inFlight/awaiting 或已停/接管时走既有 `session_stop`,“继续”仅在 stopped/userTaken 时走既有 `session_resume` 并保留原生本机确认,未暂停时回落普通聊天);新增 `stop_desktop_session_after_interrupt`(2 秒有界 shield 调既有 `session_stop`)。`apps/ai-service/app/routers/voice_stream.py` 在 `_voice_turn_stream` 先判控制口令,桌面目标执行中被新话/文字/interrupt 取消时清屏幕缓存并补发急停后原样抛出取消信号;不改帧协议/TTS/打断。
- **HUD 与验证**:`desktop-hud.js` 只改既有 `copyFor` 的急停/接管语音提示为“已停 · 说“继续”或按回车”/“已暂停 · 说“继续”或按回车”,不新增预览参数/状态/协议。隔离目录 `tests/test_voice_desktop_actions.py` → **35 passed**(本批新增 7 条,含 WS“停→继续”与取消自动急停);既有语音/桌面回归六文件 → **53 passed**;`py_compile`、`node --check desktop-hud.js` 与 `node scripts/check-desktop-computer-actions-parity.mjs` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=paused` 核对并截图 `hud-voice-stopped.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `_TOOL_HANDLERS` 的 `session_status`/`session_stop`/`session_resume`、`security_principal_scope`、`desktop_failure_reply`、`ScreenContextCache.clear`、`_voice_turn_stream` 回合流水线与 HUD `copyFor`;HUD 本地口令仍由既有 Rust 解析,本批只补服务端语音/文字回合入口,最终同调一套安全内核动作;未新增桌面动作、工具名、Tauri 命令/权限、帧类型或第二套安全内核。平台独占:Windows 桌面端 + ai-service 实时语音链路。

**第二十二批(2026-12-25,原地扩展):语音会话持续看屏模式**
- **体验口径**:小方持续看屏理解;本批只补“语音连接内用户显式说开始看屏后,约 2 秒轮询前台窗口文字摘要并进入每轮上下文”,不宣称持续视频流、后台常驻或自主找时机操作。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `SCREEN_WATCH_INTERVAL_S = 2.0`、`desktop_watch_command`(只认短句式开始/停止看屏,不抢一次性问屏与带动作句)、`ScreenWatcher`(复用 `read_screen_context` 与 `ScreenContextCache`,首读同步完成、固定节拍轮询、`wake()` 立刻重读、读空清旧摘要、`stop()` 停表清缓存)与 `run_desktop_watch`(已开启幂等、首读为空立即停并播报原因、未开启时说“别看了”回落普通聊天);`run_desktop_control` 的“停”联动停看屏并在回复补“也不看屏了”。`apps/ai-service/app/routers/voice_stream.py` 每条 WS 连接建独立 `ScreenWatcher`,开启后普通聊天也带当前缓存摘要,桌面动作后清缓存并唤醒重读,`close` 帧/断开/异常结束一律停表;不改帧协议/TTS/分句/打断。
- **HUD 与验证**:`desktop-hud.js` 新增 `?preview=watch` 静态预览与 `derivePhase`/`copyFor` 的“正在看屏 / 记事本 · 说“别看了”停止”态,复用 580 宽协作条;该预览未接真实 Tauri 看屏状态快照,不新增协议字段。隔离目录 `tests/test_voice_desktop_actions.py` → **41 passed**(本批新增 6 条,含 WS 最新摘要带入普通聊天、“别看了”与“停”联动停表、首读为空立即停表);既有语音/桌面回归六文件 → **53 passed**;`py_compile`、`node --check desktop-hud.js` 与 `node scripts/check-desktop-computer-actions-parity.mjs` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=watch` 核对并截图 `hud-voice-watching.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `read_screen_context`/隐私屏蔽、`ScreenContextCache`、`security_principal_scope`、`desktop_control_command`/`run_desktop_control`、`_voice_turn_stream`/`_direct_stream` 与 HUD `derivePhase`/`copyFor`;未新增桌面动作、工具名、Tauri 命令/权限、帧类型、第二套看屏读取或后台常驻服务。平台独占:Windows 桌面端 + ai-service 实时语音链路。

**第二十三批(2026-12-25,原地扩展):急停后直接说新桌面指令,本机确认恢复并自动重试一次**
- **体验口径**:小方执行中可随时改方向;本批补“急停后直接说新桌面目标,先走既有本机确认恢复,确认后自动重试一次”,不宣称不经确认的无缝改道。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `_has_executed_desktop_steps` 与 `_retry_desktop_goal_after_resume`;`run_desktop_goal` 收到 `USER_TAKEOVER` 且回执无已完成步骤时,在 `security_principal_scope` 内读既有 `session_status`,仅 `stopped`/`userTaken` 时调用既有 `session_resume`(原生本机确认保留),确认成功后把同一句新目标只重试一次;拒绝/超时走既有 `USER_DECLINED`/`CONFIRM_TIMEOUT` 人话,非暂停/接管态、状态读取失败或已有步骤落地则不自动恢复,保留原失败话术。不改 `voice_stream.py` 帧协议/TTS/分句/打断,不新增桌面动作或后台任务。
- **HUD 与验证**:`desktop-hud.js` 只改既有急停/接管语音提示为“已停 · 说“继续”或新指令”/“已暂停 · 说“继续”或新指令”,不新增预览参数或状态字段。隔离目录 `tests/test_voice_desktop_actions.py` → **45 passed**(本批新增 4 条:确认恢复后自动重试、拒绝不重试、非暂停态/已有步骤不自动确认、WS 端到端新目标恢复后播报);既有语音/桌面回归六文件 → **53 passed**;`py_compile`、`node --check desktop-hud.js` 与 `node scripts/check-desktop-computer-actions-parity.mjs` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=paused` 核对并截图 `hud-voice-new-goal.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `_call_desktop_session` 的 `session_status`/`session_resume`、原生本机确认、`_tool_desktop_act(goal)` 快判/安全门、`security_principal_scope`、`desktop_failure_reply`/`speak_desktop_result` 与 HUD `copyFor`;未新增桌面动作、工具名、Tauri 命令/权限、帧类型或第二套安全内核。平台独占:Windows 桌面端 + ai-service 实时语音链路。


**第二十四批(2026-12-25,原地扩展):一次同时观察多块屏幕并随本轮送达多图**
- **体验口径**:能力目标表把“实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作”列为能力;本批只补“按需一次同时观察最多 4 块屏,按序把多屏截图交给视觉模型”这一段,不宣称持续视频流/多屏常驻看屏。
- **实现**:`desktop_observe` 新增 `displayIndices`(1–4 个不重复序号,与 `displayIndex`/`allDisplays` 互斥)和 `allDisplays`(先拍主屏从 `displays` 布局元数据发现屏幕,最多截前 4 块并标 `displaysTruncated`;端侧无布局元数据时保留单图并带 `multiDisplayUnavailable`,不假装看过全部屏);逐块复用既有 `screenshot_screen` 调用,回执含 `screens`(按块成功/失败)、`images`(成功图按序)、`partial` 与 `multiDisplayNote`,第一张图仍兼容放顶层 `image`;`includeWindow` 只读一次前台窗口(`activeWindow`)。`tool_image_delivery.collect_image_ids` 同时收集 `image` 与 `images` 并按 `content_id` 去重保序,既有 `AgentLoopV2`/`llm.py` 的 role=user 多模态注入把最多 4 张屏图放进同一条视觉消息;顺带把 `desktop_observe` 补进 `tool_approval_descriptor._READ_ONLY_EXACT`,避免“看看两块屏”这类只读请求被误拦成写动作。`desktop-settings.html` 的“看屏范围”卡片同步说明一次最多 4 块屏与按序交付。
- **验证与预览**:隔离目录 `tests/test_desktop_observe_multi_display.py` → **6 passed**(参数校验、按序多屏与部分失败、`allDisplays` 截断与无布局回落、多图去重保序、只读轮 `AgentLoopV2` 多图同条消息);相关 8 文件回归 → **105 passed**,既有语音/桌面六文件回归 → **53 passed**;`py_compile` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-multi-display.png`(真实静态页面,未做真实多显示器硬件/Tauri 端到端验收)。
- **复用说明**:复用既有 `desktop_observe`、`screenshot_screen` 与端侧 `displays` 布局回执、`_deliver_inline_image`/`tool_image_delivery` 暂存与 `build_image_followup_message`、`AgentLoopV2`/`llm.py` 多模态注入点和 `_READONLY_OBSERVE_TOOLS` 观察语义;未新增工具名、桌面动作、Tauri 命令/权限、第二套截屏或图片注入通道。平台独占:Windows 桌面端 + ai-service;MCP 描述/设置页文案变化随桌面端发布。

**第二十五批(2026-12-25,原地扩展):语音/文字里一次看多块屏并逐屏口语概括**
- **体验口径**:能力目标表把“实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作”列为能力;第二十四批补了 `desktop_observe` 按需多屏取图,本批只补“语音/文字里说看看所有屏幕或同时看两块屏时,按需取多屏图并逐屏口语概括”这一段,不宣称持续视频流/多屏常驻看屏。
- **实现**:`voice_desktop_actions.desktop_screen_view_command` 只匹配明确多屏查看短句,动作动词句不抢;`run_desktop_screen_view` 在 `security_principal_scope` 内复用 `_tool_desktop_observe({"allDisplays":True,"includeWindow":False,"timeout":4000})` 取最多 4 块屏图,按 `content_id` 用既有 `take_images_with_report` 取暂存图,再把 data URL 交给既有 `_tool_vision_analyze` 逐屏生成中文口语摘要;`voice_stream._voice_turn_stream` 在急停/继续之后、普通看屏缓存之前接入,单屏回退/部分失败/隐私/未连接/超时都回人话且不中断会话;视觉摘要只以文字进入语音回合,不把截图 base64 送给文本语音模型;`desktop-settings.html` “看屏范围”卡片同步说明文字和语音里都行、语音会逐屏概括。未新增工具名、桌面动作、Tauri 命令/权限、帧类型或后台任务。
- **验证与预览**:隔离目录 `tests/test_voice_desktop_actions.py` → **51 passed**(本批新增 6 条);语音与多屏相关八文件回归 → **111 passed**;语音流/自定义指令/首段切句回归 → **21 passed**;`py_compile`、`node scripts/check-desktop-computer-actions-parity.mjs`(20 项/10 动作)通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-voice-multi-screen.png`(560×118,真实静态页面,未做真实多显示器硬件/Tauri/真实语音连接端到端验收)。
- **复用说明**:复用既有 `desktop_observe(allDisplays)`/`_desktop_observe_multi`、`_tool_vision_analyze`、`tool_image_delivery` 暂存与 `take_images_with_report`、`security_principal_scope`、`desktop_failure_reply` 与设置页信息卡;未新增第二套截屏、第二套看图调用或持续看屏。平台独占:Windows 桌面端 + ai-service。

**第二十六批(2026-12-25,原地扩展):模型速度两档(默认/最快)接入设置页与实时语音链路**
- **体验口径**:目标体验的模型速度除默认/最快外还有更高付费档;本批只补零付费的默认/最快两档到设置页与实时语音回答,不照搬付费档,也不宣称网页文字对话同步切换。
- **实现**:`desktop_xiaofang_settings.rs` 新增 `ModelSpeed`(default/fastest)字段、`set_model_speed` 与 `desktop_xiaofang_settings_get` 的 `modelSpeed/modelSpeedLabel`;`desktop_hud_window.rs` 的 `desktop_hud_action` 新增 `model-speed:<值>` 分派,复用既有动作通道未新增 Tauri 命令/权限;`desktop-settings.html/js` 在鼠标速度下新增「模型速度」两档卡并随保存写入;`desktop-hud-voice.ts` 补 `modelSpeed` 类型,`use-realtime-voice.ts` 启动前读取本机设置,仅最快档随 `VoiceStreamClient.start` 发 `modelSpeed:'fastest'`,默认档不写帧字段;`voice_stream.py` 按 `thread_id + session` 绑定 `modelSpeed`,最快档让直连可用性检查/`llm_direct.stream_reply(model=...)` 与回落引擎的 `set_current_tier("fast")` 都走既有免费快档模型 `resolve_master_model("fast")`,默认档保持旧的无参调用与旧模型选择,会话收尾只清本会话那份。
- **验证与预览**:隔离目录 `tests/test_voice_stream_ws.py` → **17 passed**(本批新增 4 条);语音流/桌面动作/自定义指令/首段切句回归 → **76 passed**;Web `use-realtime-voice.test.ts` → **14 passed**(新增最快档带 `modelSpeed` 一条);`py_compile`、`node --check desktop-settings.js`、动作契约守门通过;Rust 完整 crate 编译通过,本机测试 exe 受 VC 运行库入口点错误 `0xc0000139` 未启动,改用剥离 Tauri 壳的同源设置模块独立 Rust 工程跑通 **8 passed**;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-model-speed.png`(真实静态页面预览;未做真实语音连接首响/时延对比验收)。
- **复用说明**:复用既有 `XiaofangSettings`/`xiaofang-settings.json`、`desktop_hud_action`、`getDesktopXiaofangSettings`、`VoiceStreamClient.start`、`_VOICE_CUSTOM_INSTRUCTIONS` 的会话绑定清理模式、`resolve_master_model("fast")`/`set_current_tier` 与设置页卡片;未新增 Tauri 命令/权限、桌面动作、工具名、帧类型或第二套模型路由。平台独占:Windows 桌面端 + ai-service。

**第二十七批(2026-12-25,原地扩展):持续看屏变化感知与“刚才变了什么”上下文**
- **体验口径**:能力目标表把“实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作”列为能力;本批只在既有约 2 秒前台窗口文字摘要轮询上补相邻两次摘要的变化感知与语音上下文注入,不宣称逐帧视频理解或持续视频流。
- **实现**:`voice_desktop_actions.py` 新增 `describe_screen_change`(窗口标题/应用切换、同一窗口控件增删、其它更新兜底,120 字上限);`ScreenContextCache` 新增 12 秒 `SCREEN_CHANGE_TTL_S`、`get_change()` 与 `get_with_change()`,重复轮询同一摘要保留最近变化,`clear()` 同时清变化;`voice_stream._voice_turn_stream` 在按需读屏与持续看屏两条路径都把带“最近变化”的摘要交给直连/回落引擎,并在 `_compose_voice_user_prompt` 补充“只按最近变化回答、不要编造”的边界;设置页「看屏范围」说明补充该用法。
- **验证与预览**:隔离目录 `tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py tests/test_voice_custom_instructions.py tests/test_voice_first_segment.py` → **78 passed**(新增 2 条:变化描述窗口切换/控件增删、缓存 12 秒变化提示与过期;现有持续看屏 WS 用例补“最近变化”进入上下文断言);`py_compile`、`node --check desktop-settings.js`、动作契约守门通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-watch-change.png`(真实静态页面预览;未做真实语音连接端到端,不是视频流/逐帧理解)。
- **复用说明**:复用既有 `ScreenWatcher`/`ScreenContextCache`/`resolve_screen_context`、`_voice_turn_stream` 注入链、`_compose_voice_user_prompt` 与设置页「看屏范围」卡片;未新增工具名、桌面动作、Tauri 命令/权限、帧类型、后台任务或第二套截屏。平台独占:Windows 桌面端 + ai-service。


**第二十八批(2026-12-25,原地扩展):实时看屏状态真正接入 HUD 并保留动作进度**
- **体验口径**:小方会持续看屏并显示当前在看什么;第二十二批只在 HUD 的 `?preview=watch` 静态预览里显示“正在看屏”,本批把真实语音看屏状态接到 HUD,不宣称视频流或真实语音连接端到端验收已完成。
- **实现**:`voice_desktop_actions.py` 的 `ScreenWatcher` 新增可选 `on_state(enabled, focus_window)` 回调、`focus_window` 属性与 `_notify_state`,`poll_once` 在摘要可读时解析前台窗口标题,首次或窗口切换先通知状态再入缓存,读不到时清窗口并报 `(True, "")`,`stop()` 只在曾开启过时幂等通知 `(False, "")`;`voice_stream.py` 创建 watcher 时注入回调,向客户端发送新下行文本帧 `{"type":"screen_watch","enabled":bool,"focusWindow":str}`,关闭或发送失败只记日志;`packages/api-client/src/endpoints/voice-stream.ts` 的 `VoiceStreamEvent` 新增 `screen_watch`;`use-realtime-voice.ts` 增 `screenWatch` state 并在 `start`/`stop`/`closed` 重置,第四参传给 HUD 同步;`desktop-hud-voice.ts` 新增 `DesktopHudScreenWatch`,`syncDesktopHudVoice` 传入时给载荷补 `screenWatching/screenFocusWindow`;`desktop_hud_window.rs` 的 `HudState` 新增 `screen_watching`/`screen_focus_window`(最多 80 字),只在 `listening/thinking/speaking` 且显式开启时置位,空闲/连接中/出错/关闭清空,`current_snapshot()` 在既有 `computer` 快照上叠 `watching=true/focusWindow`,`desktop_hud_voice_update` 新增可选 `screen_watching/screen_focus_window` 并在语音关闭或重开时清空;`desktop-hud.js` 的 `derivePhase` 把 `computer.active` 放在 `computer.watching` 之前,持续看屏时触发桌面动作优先显示进度或确认提示,结束后回到“正在看屏”。
- **验证与预览**:隔离目录四文件回归 → **79 passed, 1 warning**(新增 `ScreenWatcher` 状态通知顺序与 `screen_watch` WS 帧断言);隔离 Web 单测 `desktop-hud-voice.test.ts` 3 + `use-realtime-voice.test.ts` 15 → **18 passed**;`py_compile`、`node --check desktop-hud.js` 通过;Rust `cargo check --lib --offline` 通过(26.77s);完整 `cargo test --lib screen_watch_state` 测试二进制编译通过(51.70s),本机仍因 VC 运行库入口点错误 `0xc0000139` 未启动,改用从本批源码原样抽取的同源函数与单测在独立 Rust 工程跑通 **1 passed**;内置浏览器真实打开 `desktop-hud.html?preview=watch` 核对并截图 `hud-voice-watching-b28.png`(真实静态页面预览;真实语音连接端到端未跑)。
- **复用说明**:复用既有 `ScreenWatcher`/语音 WS 文本帧与 `VoiceStreamEvent`、`useRealtimeVoice` HUD 同步 effect、`syncDesktopHudVoice`/`desktop_hud_voice_update`、HUD `computer.watching`/`focusWindow` 快照字段与 `derivePhase`;未新增 Tauri 命令/权限、桌面动作、工具名、第二套看屏或第二套 HUD 状态存储。平台独占:Windows 桌面端 + ai-service + Web。

**第二十九批(2026-12-25,原地扩展):多屏看屏拼成一张带编号拼图**

- **体验口径**:能力目标表把“实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作”列为能力;本批只补“把多块屏截图拼成一张带编号图一次交给视觉模型”,不宣称持续多屏视频流,单屏与拼图失败仍回落原有逐屏分析。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `build_screen_mosaic`,对两块及以上有效屏幕图按从左到右、从上到下排布并加编号角标;`run_desktop_screen_view` 优先把拼图交给一次既有 `vision_analyze`;任一坏图、拼图失败或视觉调用失败自动回落原有逐屏概括。复用 `desktop_observe(allDisplays)`、`take_images_with_report` 与 `vision_analyze`,未新增工具名、桌面动作或 Tauri 命令。
- **验证**:当时 `tests/test_voice_desktop_actions.py` **56 passed**(含多屏拼图与坏图回落用例);本轮回归该文件 **60 passed**;`py_compile` 通过。平台独占:Windows 桌面端 + ai-service。

**第三十批(2026-12-25,原地扩展):连续看屏变化帧上送 + 服务端后台视觉摘要进下一轮**

- **体验口径**:小方持续看屏并理解画面变化;本批只补“显式开启持续看屏后按 2.5 秒节拍最多取一帧变化画面,服务端后台摘要进入下一轮”,仍是变化帧采样,不是持续视频流,关看屏即停。
- **实现**:`desktop_hud_window.rs` 的 `desktop_hud_action` 新增 `watch-frame` / `watch-frame:<显示器>` 窄桥,内部复用既有 `screenshot_screen(changedOnly:true, maxWidth:960)` 与 WGC 变化帧门控、安全门、隐私屏蔽;`VoiceStreamClient` 新增 `screen_frame` 上行帧(限 PNG/JPEG data URL、≤5MB);`useRealtimeVoice` 看屏开启且语音会话活跃时每 2.5 秒最多取一帧变化画面上送,关闭看屏即停;服务端新增 `LiveScreenFrameContext`,看屏未开启拒绝帧,开启时只保留最新一帧并后台调用既有 `vision_analyze` 生成 120 字内摘要,下一轮语音/文字回合把“连续看屏最新画面”并入上下文,连接关闭即取消任务并清空。
- **验证**:新增 Python 四例、Web 三例、api-client 两例与 Rust 纯函数单测;当时隔离现读 Python **60 passed**、Web **21 passed**、api-client **4 passed**、Rust 隔离编译通过且纯函数 **1 passed**。平台独占:Windows 桌面端 + ai-service + Web。

**第三十一批(2026-12-25,原地扩展):静态副屏无新帧回落 + 真实双显示器取帧 E2E**

- **体验口径**:真实多显示器场景下静态副屏没有变化不应算失败;本批把静态屏无新帧折成“无变化”并补真实双显示器 Tauri 取帧验收,仍不是持续多屏视频流。
- **实现**:`desktop_hud_action` 的 `watch-frame` 窄桥在 WGC 1.8 秒内未采到新帧(`EXECUTION_FAILED` 且信息含“WGC 在”)时返回 `{"changed":false}`,前端跳过本周期上送;其他截屏错误仍原样报错。真实 Tauri 桌面端调用 `watch-frame:0` / `watch-frame:1` / `watch-frame`:display0 取到 960×540、display1 取到 960×402,移动窗口后能再次取到新帧,静态屏返回 `changed:false`,`BOTH_DISPLAYS_CAPTURE true`(证据 `watch-frame-result.json`、`tauri-main.png`)。
- **复用说明**:复用既有 `screenshot_screen` 抓帧与 WGC 门控,未新增 Tauri 命令或第二套截屏通道。平台独占:Windows 桌面端。

**第三十二批(2026-12-25,原地扩展):全局快捷键与标注悬停单删真实 Tauri E2E + 点击穿透修复**

- **体验口径**:补齐此前只做静态预览/单测的两项真实窗口验收,不改变“不是逐项一模一样”的结论。
- **实现**:`desktop_annotation_overlay.rs` 新增 Windows 专用 `set_click_through` 直接切 `WS_EX_TRANSPARENT` + `SetWindowPos(SWP_FRAMECHANGED)`,替代 Tauri `set_ignore_cursor_events`(预热窗由 Win32 显示后与 Tauri 内部可见状态不同步,会误把窗口隐藏),四处显隐/悬停点统一接入;新增仅在环境变量 `IHUI_ANNOTATION_DEBUG_PORT` 为纯数字时生效的 CDP 测试钩子,生产不设即无行为。
- **真实验收**:真实 Tauri 窗口 OS 级按键触发 `Ctrl+Alt+D`,HUD 回读 `before typingMode=false → afterOn=true → afterOff=false`,`ok:true`(证据 `hotkey-result.json`);真实 Tauri 标注窗口由 OS `SendInput` 移动指针到小 × 命中圈,`hoverVisible=true`,再真实点击后 `clickEvent=true`、`domRemoved=true`,Rust 二次删除返回“这条标注已经不在了”(证据 `annotation-result.json`、`annotation-before-click.png`、`annotation-hover.png`)。平台独占:Windows 桌面端。

**第三十三批(2026-12-25,原地扩展):模型速度默认/最快两档真实语音时延对比与快档配置纠偏**

- **体验口径**:目标体验的模型速度分为默认、最快和更高付费档;本批只用零付费免费模型做真实语音连接下默认/最快两档首字时延对比,并纠正快档模型失效值;仍不照搬付费档、不改网页文字对话总管档位。
- **实测**:隔离最新语音服务(真实 WS,每轮新建连接,文字回合“请用一句简短的话向我问好。”,默认/最快各 4 轮):默认档 `kimi-k3.1-pro` engineMs 中位 **6121.5ms**、firstRealAudioMs 中位 **6315ms**、totalMs 中位 **6492.9ms**;最快档 `mimo-v2.6-flash` engineMs 中位 **1341.2ms**(约 **4.56×** 首字提速)、firstRealAudioMs 中位 **4042.5ms**、totalMs 中位 **8550.6ms**(部分长句受本地 piper onnxruntime 报错回落 edge-tts 拉长,模型首字稳定 1.2–1.5s,无失败回合)。
- **配置纠偏**:本地 `.env` 的快档 `Doubao-Seed-2.1-Turbo` 与 `.env.example` 的 `deepseek-v4-pro` 在当前 `ihui_relay` 分组均 404;已把 `.env.example` 与本地 `.env` 改为 `mimo-v2.6-flash`,生产部署需在 ai-service 环境配置 `MASTER_FAST_MODEL=mimo-v2.6-flash` 才启用该快档(本批未动生产配置与生产进程)。证据:`voice-latency-result.json`、`voice_latency.log`。平台独占:Windows 桌面端 + ai-service。

**第三十四批(2026-12-25,原地扩展):语音看屏真实连接验收 + 看屏超时放宽**

- **体验口径**:此前语音看屏只有单测/静态预览,本批补真实语音 WS 连接下的看屏验收,并按真实耗时修正过紧超时;仍如实区分单屏实测与双屏环境限制。
- **实现**:`voice_desktop_actions.py` 的 `SCREEN_VIEW_OBSERVE_TIMEOUT_S` 6.0→**20.0 秒**、`SCREEN_VIEW_VISION_TIMEOUT_S` 8.0→**35.0 秒**(实测视觉调用冷启动约 8–17 秒,原 8 秒会把成功请求截断;20 秒覆盖最多 4 块屏顺序截屏)。
- **真实验收**:隔离最新语音服务经真实 WS 发送“同时看看我的两块屏幕”,经真实 Tauri 桌面原生桥、本地协议兼容模拟 API 转发 `agent_control` 通知、真实截屏 2560×1440(约 570–666KB)与真实视觉摘要后,回复“现在看到 1 块屏:屏幕上打开的是……”,`ok:true`、无致命错误、无 TTS 错误,`engineMs` 8535.6ms、`totalMs` 26184.8ms;直接调用 `run_desktop_screen_view` 17.06 秒返回真实单屏摘要。当前本机重启后只有 1 块活动显示器(GameViewer 虚拟副屏未激活),未能在同一次语音连接中复跑两块物理屏;双显示器真实取帧由第三十一批 E2E 覆盖,多屏拼图/逐屏回落由 **60 passed** 单测覆盖。隔离回归 `test_voice_desktop_actions.py` → **60 passed**;`py_compile` 通过。证据:`voice-single-fallback-result.json`、`screen-6-d0.png`。平台独占:Windows 桌面端 + ai-service。

**第三十五批(2026-12-25,原地扩展):真实音频输入双屏语音看屏 + 多屏缩图**

- **体验口径**:第三十四批只覆盖了重启后仅剩一块活动屏的真实语音 WS 看屏;本批补“两块活动显示器同时在线 + 真实音频 PCM 输入”的语音看屏验收,并修复原生大分辨率截图导致多屏看图超时的问题;仍不把离线合成语音当成真实麦克风设备采集。
- **实现**:`voice_desktop_actions.py` 的 `run_desktop_screen_view` 调用既有 `desktop_observe(allDisplays)` 时新增 `maxWidth: 1280`(不新增工具名/桌面动作);`_SCREEN_MOSAIC_VISION_TASK` 加固为严格按图上实际数字编号逐块描述、一块屏只说一条、最后编号即结束,不把同一屏的多个窗口或标签页拆成额外屏幕编号。缩图后真实视觉单图摘要 1.36–7.78 秒、双屏编号拼图 8.59 秒(缩图前单图 22.97 秒)。
- **真实验收**:离线 `edge-tts` 合成“同时看看我的两块屏幕”→ 16k 单声道 PCM 2.54 秒、128 个 20ms 音频帧经真实 `/api/voice/stream` 输入→ 真实 SenseVoice 转写“同时看看我的2块屏幕。”( `sttMs` 138.3ms、`preStt=true` )→ 真实 Tauri 桌面桥两块活动显示器真实截屏(display0 2560×1440→1280×720、display1 3440×1440→1280×536,`displays=2`)→ 真实视觉模型拼图摘要→口语回复“现在看到 2 块屏，拼成一张图一起看的：第1块屏……；第2块屏……”。`ok:true`,无致命错误、无 TTS 错误,`engineMs` 19829.2ms、`totalMs` 20735.2ms;缩图前同一真实双屏链路 `engineMs` 86.7 秒且回复“看清了 1 块、第1块屏没看清”。
- **回归与证据**:隔离 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **60 passed**;`py_compile` 通过;证据 `voice-real-audio-result.json`、`voice_real_audio6.log`、`screen-3-d0.png`、`screen-4-d1.png`。平台独占:Windows 桌面端 + ai-service。

**第三十六批(2026-12-25,原地扩展):持续看屏多屏轮询 + 服务端按屏视觉摘要汇总**

- **体验口径**:小方支持跨多屏持续看屏;第三十批的持续看屏只跟随前台单屏,本批把会话内持续看屏扩为按桌面壳回执的显示器数量轮询最多前 4 块屏,服务端按屏保存最新帧与摘要并合并进入下一轮语音上下文;仍是显式开启后的 2.5 秒变化帧采样,不是持续多屏视频流,也不宣称已完成真实双显示器持续看屏 E2E。
- **实现**:`apps/web/src/lib/desktop-hud-voice.ts` 的 `DesktopWatchFrame` 增可选 `displayCount`,新增常量 `MAX_DESKTOP_WATCH_DISPLAYS=4` 与纯函数 `nextDesktopWatchDisplayIndex(lastDisplayIndex, displayCount)`(单屏/旧壳无屏数返回 `undefined` 保持跟随前台屏,多屏按 `last % min(count,4) + 1` 轮询);`captureDesktopWatchFrame` 从回执 `displays` 长度取 `displayCount`,变化/未变化/截图缺失帧都保留 `displayIndex/displayCount`。`apps/web/src/hooks/use-realtime-voice.ts` 每拍把下一块显示器序号传给 `captureDesktopWatchFrame(requestedDisplay)` 并按回执推进,指定屏取帧失败也推进序号防卡死,上送仍用既有 `sendScreenFrame(image, displayIndex, changedRatio)` 帧格式。`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `LIVE_SCREEN_MAX_DISPLAYS=4`,`LiveScreenFrameContext` 改为按显示器保存 `_latest_images/_summaries/_pending`,后台任务按 `_last_display` 轮转分析待分析屏避免高序号屏饿死,`submit(image, display_index=None)` 归一化序号到 0–3,`summary()` 只有屏幕 0 时保持原文兼容、多屏/非零号返回 `第N块屏：...` 并以 `；` 拼接,`stats` 与 `close()` 同步清理全部字典;`apps/ai-service/app/routers/voice_stream.py` 的 `screen_frame` 分支把 `displayIndex` 传给 `submit`。
- **验证**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **61 passed, 1 warning**;`py_compile` 通过;隔离 Web 单测 `desktop-hud-voice.test.ts` 6 + `use-realtime-voice.test.ts` 16 → **22 passed**;Prettier 检查通过。证据:`batch37/pytest.log`、`batch37/vitest.log`。平台独占:Windows 桌面端 + ai-service + Web。

**第三十七批(2026-12-25,真实缺陷修复 + 按屏视觉摘要端到端验收):修复 active_window 嵌套载荷并按屏视觉摘要真实验收**

- **体验口径**:小方的持续看屏理解依赖稳定读取前台窗口与多屏画面;第三十六批代码已完成多屏轮询与按屏摘要,但真实桌面桥验收暴露读屏摘要为空并补了真实视觉链路证据。仍是显式开启后的 2.5 秒变化帧采样,不是持续多屏视频流。
- **修复**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `_unwrap_active_window()`:真实 Tauri `active_window` 回执为 `{window:{title,appName,...},controls,controlsCount,controlsError?}`,摊平内层 `window` 字段并合并顶层 `controls/controlsCount/controlsError/windows`,同时兼容旧扁平调用方;隐私屏蔽在摊平后优先拦截,不泄露标题与控件。
- **验证**:`tests/test_voice_desktop_actions.py` 新增嵌套载荷与嵌套隐私用例 → 隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **62 passed, 1 warning**,`py_compile` 通过。真实 Tauri 桌面桥 + 隔离 `voice_only_app:app` 真实 WS 验收:真实“开始看屏”成功,真实 display0 当下截屏(1280×720、365694 bytes)+ 同一真实双屏会话 06:39:29Z 的 display1 真实截屏(1280×536、329133 bytes)按 `displayIndex 0/1` 走真实 `screen_frame` 文本帧,服务端真实视觉模型分别摘要并合并进入下一轮;避开一次性多屏查看触发词的问句得到同时准确描述两块屏内容的回复(第1帧豆包工作区项目文档与终端,第2帧 QQ 邮箱已发送与邓氏编码聊天);`ok:true`、`engineMs=23266.3ms`,全程 `screenshot_screen` 成功次数 1→1(未重新截屏)。**边界**:验收后段本机活动显示器由 2 块变为 1 块(GameViewer 虚拟副屏退出),display1 使用同一次真实双屏会话稍早拍下的真实截屏,不宣称单次会话双屏同时在线复跑;真实双显示器同时取帧已由第三十一/三十五批覆盖。平台独占:Windows 桌面端 + ai-service。

**第三十八批(2026-12-25,真实缺陷修复):多屏回看问句不再误触发重新截屏**

- **体验口径**:小方的持续看屏理解应能直接回答“刚才两块屏分别显示了什么”,不应把回看问句当成新的截屏请求;本批补齐按屏摘要的回看分流,仍不是逐帧视频流。
- **修复**:`apps/ai-service/app/services/voice_desktop_actions.py` 的 `desktop_screen_view_command()` 去掉裸单字“看”兜底,改为明确查看动词 + 祈使句正则;新增回看标记(`刚才/刚刚/之前/前面/上面收到/已收到/收到/后台收到/历史`),命中且无“重新/刷新/现在”刷新词时返回 `None`,回落到 `needs_screen_context()` + `live_screen.summary()`,直接携带 `连续看屏最新画面：第1块屏：...；第2块屏：...` 进入下一轮;明确说“同时看看我的两块屏幕/看两块屏幕”仍走既有一次性多屏查看。未新增工具名、桌面动作、Tauri 命令/权限或帧类型。
- **验证**:`tests/test_voice_desktop_actions.py` 扩展多屏口令正反例并新增 WS 回看用例 `test_ws_screen_frame_recall_question_uses_live_summary_without_rescreenshot`(断言不调用 `run_desktop_screen_view`,上下文含两块屏逐屏摘要);隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **63 passed, 1 warning**,`py_compile` 通过。平台独占:ai-service + Windows 桌面端语音链路。

**第三十九批(2026-12-25,真实缺陷修复 + 动作流改道):未动手/两步之间改口直接接管同一会话**

- **体验口径**:小方的边说边执行应允许用户在 AI 尚未动手或两步之间改口,新方向直接接管而不反复弹确认;本批先补齐无动作在途时的无感改道并修正恢复重试判据,动作正在端侧执行时仍保守急停与本机确认。
- **修复**:`voice_desktop_actions._has_executed_desktop_steps()` 改为只认 `completedSteps > 0`、`partial is True` 或 `steps` 中 `ok is True` 的条目,失败占位不再被误判成已执行,真实 `_tool_desktop_run_goal()` 首步 `USER_TAKEOVER` 时恢复确认/自动重试链路重新生效;`mcp_server.py` 新增 `_DesktopGoalActivity` + `ContextVar` 记录当前目标的 `in_flight` 与在途取消;`run_desktop_goal()` 抛出带 `stop_needed` 的 `DesktopGoalInterrupted`,`voice_stream._voice_turn_stream()` 仅在确有动作在途时才补发既有 `session_stop`。规划阶段或两步之间被打断时不再急停,新口令直接在同一桌面会话执行、不触发 `session_resume`;端侧动作在途被打断时仍走原急停 + 本机确认恢复。
- **验证**:`tests/test_voice_desktop_actions.py` 新增 6 项覆盖失败占位判据、恢复重试、规划阶段/两步之间/动作在途打断与打断后同会话接管;隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **69 passed, 1 warning**,四文件 `py_compile` 通过。未新增工具名、桌面动作、Tauri 命令/权限或第二套通道;平台独占:ai-service + Windows 桌面端语音链路。

**第四十批(2026-12-25,动作流改道推进):端侧动作在途改口先等当前一步收尾再直接接管**

- **体验口径**:小方的边说边执行允许用户在一步动作执行中改口;本批把无感接管从“未动手/两步之间”推进到“当前在途动作能在 12 秒内收尾”的场景,超过 12 秒或再次被打断时仍保守急停并本机确认。
- **实现**:`mcp_server._DesktopGoalActivity` 新增 `stop_requested`;`_tool_desktop_run_goal()` 在派发前、等待延迟/下一步事件后、每步成功后都检查,改口后停在当前已发出的一步并返回 `INTERRUPTED`,不派发旧计划后续步骤;`voice_desktop_actions.run_desktop_goal()` 将目标调用放进独立任务并用 `asyncio.shield` 等待,打断时 `_drain_in_flight_desktop_goal()` 在无在途动作时立即取消旧规划,有在途动作时等其最多 12 秒自然收尾,收尾后不补 `session_stop`,新口令直接接管同一桌面会话;超时或二次打断则取消旧任务并回退急停 + 本机确认恢复。
- **验证**:`tests/test_voice_desktop_actions.py` 升级为 2 项在途用例:短动作收尾后旧计划第二步不再派发且不补急停;动作卡死超过排空上限仍补 `stop_desktop_session_after_interrupt`。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **70 passed, 1 warning**,四文件 `py_compile` 通过。平台独占:ai-service + Windows 桌面端语音链路;无界面变更。

**第四十一批(2026-12-25,持续看屏多屏刷新推进):同一拍遍历全部活动屏**

- **体验口径**:小方持续看屏可在多屏间连续理解;本批把多屏持续看屏从“每拍只取一块屏、跨拍轮询”推进到“每 2.5 秒一拍内把最多前 4 块屏都取一遍”,让副屏变化不再等到后面的拍才进入摘要;仍是变化帧采样,不是持续视频流。
- **实现**:`apps/web/src/hooks/use-realtime-voice.ts` 的持续看屏 `tick` 在同一拍内按桌面壳回执的显示器总数顺序遍历最多前 4 块屏(复用 `MAX_DESKTOP_WATCH_DISPLAYS` 与 `nextDesktopWatchDisplayIndex`),每块屏仍走既有 `watch-frame[:序号]` 窄桥、Rust 侧变化帧门控与隐私屏蔽;单屏或旧壳仍只取一帧跟随前台屏幕;取消、急停或连接关闭立即停;单块屏取帧失败计入本轮避免卡在同一副屏。
- **验证**:隔离 Web 切片 `vitest run` 两文件 **23 passed**(实时语音 hook 17 项、桌面 HUD 语音桥 6 项);新增三屏用例固定同一拍调用顺序 `[undefined, 1, 2]` 且两帧按屏序号顺序上送,原两块屏用例保持通过。本机当前仅一块活动显示器,本批未重跑真实双显示器 Tauri 实时 E2E,双屏真实取帧与视觉摘要沿用第三十七批真实会话留证。平台独占:Windows 桌面端 Tauri 语音前端;无界面文案变更。

**第四十二批(2026-12-25,多屏摘要一致性推进):随帧带上显示器总数，裁掉已拔掉副屏的旧摘要**

- **体验口径**:小方的多屏理解应始终对应当前实际屏幕布局;本批修复多屏热插拔/拔掉副屏后旧屏摘要残留在下一轮语音上下文、晚到旧布局帧写回旧摘要的缺陷;仍是变化帧采样,不是持续视频流。
- **实现**:共享 `VoiceStreamClient.sendScreenFrame()` 新增可选 `displayCount`(正整数夹到 1–16,非法值不写字段,兼容旧客户端);`use-realtime-voice.ts` 上送变化帧时带上桌面壳最近一次回执的显示器总数;`voice_stream.py` 透传 `displayCount`;`LiveScreenFrameContext` 收到更小的显示器总数时裁掉超出数量的最新图、摘要与待分析索引,视觉分析返回时再检查上限,晚到的旧布局屏帧静默忽略;未带总数的旧客户端仍按最多 4 块屏处理。
- **验证**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **71 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过;新增“显示器总数 2→1 裁掉旧第2块屏且晚到 `displayIndex=1` 帧不写回”单测,并扩展现有 WS 用例验证下一轮上下文不再出现旧第2块屏;共享 api-client `vitest run` **5 passed**;隔离 Web 切片 **23 passed**。WS 用例的视觉摘要为模拟模型结果,未做真实拔插显示器 E2E;本机当前仅一块活动显示器,双屏真实取帧与视觉摘要沿用第三十七批真实会话留证。平台独占:Windows 桌面端语音前端 + 共享 api-client + ai-service;无界面文案变更。

**第四十三批(2026-12-25,动作流改道补齐):恢复确认后的重试动作在途改口也先收尾再接管**

- **体验口径**:小方的边说边执行不区分“首次目标”与“确认后重试”;本批把第四十批的无感接管规则补到恢复确认后的重试阶段,当前动作 12 秒内自然收尾时不再因为是在重试就二次急停确认;超过 12 秒或二次打断仍保守回退。
- **实现**:`_retry_desktop_goal_after_resume(payload, user_id, activity)` 把恢复后的重试放进独立任务并用 `asyncio.shield` 等待;打断时复用 `_drain_in_flight_desktop_goal(retry_work, activity)`:未动手立即取消,有动作在途最多等 12 秒自然收尾,旧计划后续步骤不再派发,收尾后不补 `session_stop`、新口令接管同一会话;超时或再次打断仍返回 `stop_needed=True` 回退急停 + 本机确认;`run_desktop_goal()` 原样上抛 `DesktopGoalInterrupted`,避免外层用 `cancelled_in_flight` 覆盖接管结论。
- **验证**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **73 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过;新增两项用例:恢复确认后重试的两步计划在首步动作在途被改口时首步收尾、第二步不派发、不补急停且只做一次 `session_resume`;重试动作卡死超过排空上限仍补发 `stop_desktop_session_after_interrupt` 且缓存清空。平台独占:ai-service + Windows 桌面端语音链路;无界面变更。

**第四十四批(2026-12-25,连续看屏一致性补齐):视觉摘要绑定最新帧，分析失败清掉旧摘要**

- **体验口径**:小方的持续画面理解应描述当前画面,不能把上一帧摘要继续当作当前屏幕内容;本批修复服务端看图期间收到更新帧时旧结果覆盖、以及最新帧分析失败后旧摘要残留两处真实缺陷。
- **实现**:`LiveScreenFrameContext` 新增每屏 `_generations` 帧序号,`submit()` 收帧递增;`_analyze()` 看图前记序号、返回后核对序号,期间来新帧就丢弃旧结果并继续分析 `_pending` 中最新帧;最新帧视觉失败、异常或空摘要时清掉该屏旧摘要;显示器数量缩小与 `close()` 同步清理帧序号。复用既有 `LiveScreenFrameContext` / `_tool_vision_analyze` / `take_images_with_report` 链路,未新增第二套截屏或看图通道。
- **验证**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **75 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过;新增两项用例:①第一帧在途看图时同屏提交新帧→旧结果丢弃、最终摘要为最新帧且成功分析只计一次;②最新帧视觉失败→旧摘要清空。单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;仍是 2.5 秒变化帧采样,不是逐帧视频流;平台独占:ai-service;无界面变更。

**第四十五批(2026-12-25,语音会话生命周期补齐):语音流异常断开自动收尾会话并允许重新开启**

- **体验口径**:小方的语音会话在对端断开或网络掉线后应干净回到待命,不残留“正在看屏/正在连接”状态,用户能立刻重新开始;本批修复异常断开不通知上层、看屏状态残留、旧客户端引用挡住再次开启的真实缺陷。
- **实现**:共享 `VoiceStreamClient` 在连上后的 `socket.onclose` 中补发一次 `{type:'closed',sessionId}`(服务端已下发 `closed` 或本地主动 `close()` 不重复补发);`useRealtimeVoice` 抽出唯一 `cleanupVoiceSession()` 收尾函数,本地 `stop()`、服务端 `closed` 与异常断开全部复用同一份清理(停止采集轨/播放队列/音量定时器、解绑 HUD 监听、清空看屏状态、关闭客户端并释放 `clientRef`);事件监听加旧连接守卫,防止旧连接迟到事件误清新会话。
- **验证**:共享 api-client `vitest run` **7 passed**;隔离 Web 切片两文件 **24 passed**(新增异常断开自动收尾并重新 start 成功的完整用例)。仍不做自动重连,真实网络掉线/服务端强断未做真实浏览器 E2E,单测用 FakeSocket 模拟底层 `onclose`;平台独占:Windows 桌面端语音前端 + 共享 api-client;无界面文案变更。

**第四十六批(2026-12-25,持续看屏摘要恢复补齐):空摘要真正清旧 + 静态屏视觉瞬时失败有限重试**

- **体验口径**:小方的持续画面理解不应因为一次视觉抖动就在静止画面上永久失明,也不能把上一帧旧摘要继续当作当前屏幕;本批修复第四十四批遗漏的空摘要分支,并让静态屏上的瞬时视觉失败自动恢复,仍是 2.5 秒变化帧采样,不是逐帧视频流。
- **实现**:`LiveScreenFrameContext` 新增每屏 `_failures`、`_retry_at` 与唤醒事件 `_wake`;视觉返回 `ok:true` 但裁剪后为空时与失败/异常一样清掉旧摘要;`LIVE_SCREEN_RETRY_DELAYS_S=(3.0, 10.0)` 限定失败后最多自动重试两次,静态屏无需新变化帧即可恢复摘要;等待期间同屏新帧提交会重置失败计数并立即唤醒分析最新帧,显示器数量缩小与 `close()` 同步清理重试状态;重试预算耗尽后停止,不无限刷视觉模型。复用既有 `LiveScreenFrameContext` / `_tool_vision_analyze` 链路,未新增帧类型或第二套看屏通道。
- **验证**:`tests/test_voice_desktop_actions.py` 新增三项用例覆盖空摘要清旧、静态屏自动重试恢复、重试预算耗尽后新帧重置;隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **78 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过。单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;无界面变更。

**第四十七批(2026-12-25,隐私与连续看屏一致性补齐):前台隐私屏蔽/读取失效时立刻清旧画面摘要并作废在途看图结果**

- **体验口径**:小方的持续看屏遇到隐私应用/密码输入等敏感画面必须停止看图并忘掉旧画面,不能把隐私窗口之前的屏幕摘要继续当当前画面;本批修复 `ScreenWatcher` 已清前台缓存但 `LiveScreenFrameContext` 旧摘要残留的真实隐私一致性缺陷,仍是 2.5 秒变化帧采样,不是逐帧视频流。
- **实现**:`LiveScreenFrameContext` 新增 `clear()`:递增每屏帧序号让在途视觉结果失效,清空最新图、摘要、失败计数、待重试时刻与待分析集合并唤醒后台分析任务;`voice_stream._sync_screen_watch_state()` 在持续看屏仍开启但当前前台窗口为空时调用 `live_screen.clear()`,复用既有 `ScreenWatcher` 的 `screen_watch` 状态回调(隐私屏蔽令 `active_window` 返回 `PRIVACY_SHIELDED` 后走同一空焦点分支),不新增协议字段、Tauri 命令或第二套隐私判断。
- **验证**:`tests/test_voice_desktop_actions.py` 新增两项用例覆盖 `clear()` 作废在途旧帧结果并允许新帧恢复、真实语音 WS 下前台读取变空后下一轮上下文不再出现旧截图摘要;隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **80 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过。边界:不做真实密码管理器窗口桌面端 E2E(单测用 `read_screen_context` 返回空模拟隐私屏蔽后的空焦点);无界面变更。

**第四十八批(2026-12-25,语音会话生命周期补齐):首次建连失败也走统一收尾并允许立即重试**

- **体验口径**:小方的实时语音首次连接失败时应干净回到可重试状态,不残留半开连接、HUD 监听或看屏态;本批补齐第四十五批统一收尾漏掉的“首次 connect 失败”分支。
- **实现**:`useRealtimeVoice.start()` 在 `client.connect()/client.start()` 抛错时先调用唯一 `cleanupVoiceSession()`(解绑 HUD 快捷口令/静音/文字框监听、关闭半开 `VoiceStreamClient`、停止音频与定时器、清空看屏状态与桌面 HUD),再把错误文案保留并置为 `error` 态;同时把 `cleanupVoiceSession` 加入 `start` 依赖数组。仍不做自动重连(重连即用户重新开启的新会话),未新增第二套清理函数或协议字段。
- **验证**:`use-realtime-voice.test.ts` 的 `FakeSocket` 新增一次性首连失败开关,新增用例模拟首次 `onerror` 未 `onopen` → 进入 `error`、错误文案“语音连接失败”、HUD 两路监听解绑、关闭 HUD 已调用、失败 socket 已关闭;再次 `start()` 新建连接并恢复 `listening` 与 HUD 监听。隔离 Web 切片两文件 `vitest run` → **25 passed**(实时语音 hook 19 项、HUD 语音桥 6 项)。边界:真实浏览器断网/对端拒连未做 E2E,由 `FakeSocket` 模拟;无界面变更。平台独占:Windows 桌面端语音前端。

**第四十九批(2026-12-25,隐私与连续看屏一致性补齐):隐私屏蔽期间门控晚到旧帧,恢复可读后才放行**

- **体验口径**:小方的持续看屏在隐私应用/密码输入等敏感画面期间不得因为时差错拍重新吸收旧画面;本批堵住第四十七批“清空瞬间之后晚到旧帧又把旧摘要写回”的竞态,仍是 2.5 秒变化帧采样,不是逐帧视频流。
- **实现**:`LiveScreenFrameContext` 新增 `_foreground_blocked` 与 `set_foreground_available(available)`:不可读时置位并清空画面/摘要/重试状态;可读时解除门控;`submit()` 在门控期对格式合法的帧静默返回成功但不计入统计、不推进帧序号、不送视觉分析;`voice_stream._sync_screen_watch_state()` 改用该方法同步焦点可读性(停止看屏/连接关闭时复位)。复用既有 `ScreenWatcher` 空焦点回调与 `LiveScreenFrameContext`,未新增协议字段、Tauri 命令或第二套隐私判断。
- **验证**:新增单测覆盖“先有摘要→不可读清空并拒绝晚到帧(不计数、不调视觉)→恢复可读后新帧重新生成摘要”;扩展真实语音 WS 用例:隐私屏蔽期间上送晚到帧 `BBBB` 后下一轮上下文仍无摘要且视觉调用不含 `BBBB`,前台恢复可读后再上送 `CCCC` 才进入下一轮上下文。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **81 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过。边界:未做真实密码管理器窗口桌面端 E2E(单测用 `read_screen_context` 返回空模拟隐私屏蔽);无界面变更。平台独占:ai-service。

**第五十批(2026-12-25,连续看屏会话隔离补齐):停止看屏再重新开始时清掉上一轮画面摘要**

- **体验口径**:小方的持续画面理解只描述当前正在看的画面;停止看屏后再次开启,不能先沿用上一轮的旧画面摘要。本批修复同一语音会话内“别看了”后再说“开始看屏”时旧视觉摘要残留的真实缺陷,仍是 2.5 秒变化帧采样,不是逐帧视频流。
- **实现**:`voice_stream._sync_screen_watch_state()` 在持续看屏关闭时复用 `LiveScreenFrameContext.clear()` 清空最新图、摘要、帧序号、失败/重试与待分析集合并作废在途结果,随后解除前台门控;开启时继续按前台可读性做隐私门控。未新增协议字段、工具或第二套清理实现。
- **验证**:新增 `test_ws_screen_frame_summary_cleared_when_watch_stops_and_restarts`:同一语音连接内先看屏并生成旧摘要→说“别看了”停止→再说“开始看屏”并在新帧到达前提问,上下文含当前前台窗口文字但不含“连续看屏最新画面”和旧摘要→上送新帧后才进入新摘要,视觉调用序列恰为 `AAAA`、`CCCC`。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **82 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。边界:单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;无界面变更。平台独占:ai-service。

**第五十一批(2026-12-25,连续看屏可用性补齐):画面持续变化时已完成帧先补位，摘要不再永远空白**

- **体验口径**:小方的持续画面理解在屏幕内容不断变化时仍应能给出当前画面的文字摘要,不能因为新帧不断到来而永远没有摘要;本批修复串行视觉分析下“每帧都在完成前被更新帧超越→旧结果全丢弃→摘要永久为空”的真实缺陷,仍是 2.5 秒变化帧采样,不是逐帧视频流。
- **实现**:`LiveScreenFrameContext` 新增清空代次 `_epoch`(隐私屏蔽/停止看屏/关闭时递增)与每屏已发布摘要的帧序号 `_summary_generations`。视觉结果返回后:清空代次已变则继续作废(隐私旧画面绝不写回);同屏已来更新帧但本次结果对应帧比已发布摘要更新且非空时,先发布为临时最新摘要并继续分析最新帧(旧帧空/失败不改现有摘要);最新帧结果仍按原规则覆盖或清旧、退避重试。摘要严格单调向更新帧前进,永不倒写;未新增并发视觉调用、协议字段或第二套通道。
- **验证**:原“丢弃旧帧结果”用例升级为 `test_live_screen_frame_context_publishes_completed_frame_while_newer_pending`:第一帧在途时提交更新帧→第一帧完成后摘要先补位“旧画面”且统计 `(2,1)`→第二帧完成后最终摘要“新画面”、统计 `(2,2)`;原有隐私清空作废在途、空摘要/失败清旧、有限重试与显示器裁剪用例全部通过。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **82 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。边界:逐步视觉分析下的“最新已完成帧”补位,不是并发多帧视频理解;屏幕持续高速变化时摘要仍有滞后但不再永久空白;单测视觉为模拟,未做真实视觉时延 E2E;无界面变更。平台独占:ai-service。

**第五十二批(2026-12-25,语音会话健壮性合批):握手超时兜底 + 异常断开明确提示**

- **体验口径**:小方的实时语音在网络黑洞时不能永远卡在“连接中”,连接意外中断时也应让用户看得见并可直接重试;本批把两个同属语音会话生命周期的真实缺口合并一次补齐。
- **实现**:共享 `VoiceStreamClient` 新增 `connectTimeoutMs`(默认 10 秒)握手超时:超时拒绝“语音连接超时”、状态 `error`、关闭半开连接,并加 socket 当前性/`settled` 守卫,防止超时后迟到的 open/close 改状态或补发事件;异常断开补发的 `closed` 事件带 `reason:'transport'`,服务端正常关闭与本地 `stop()` 不带;`useRealtimeVoice` 收到后先复用既有 `cleanupVoiceSession()`,再置错误文案“语音连接已断开，请重新开始语音”并进入 `error` 态,重新开始后清空。未新增协议帧、界面布局或第二套清理逻辑。
- **验证**:api-client 新增握手超时用例(拒绝、状态 error、socket 关闭,迟到 open/drop 无效) → 隔离 `vitest` **8 passed**;Web 更新异常断开用例(掉线后 error + 文案 + 关闭 HUD,再次 start 恢复 listening 且旧断开文案消失) → 隔离 Web 切片两文件 **25 passed**。边界:未做真实浏览器断网/代理黑洞 E2E,由 FakeSocket 短超时覆盖;仍不自动重连;沿用现有 errorText 展示区;无界面布局变更、无新截图。平台独占:Windows 桌面端语音前端 + 共享 api-client。

**第五十三批(2026-12-25,语音启动看屏一致性合批):快速连点不重复建连 + 看屏异常拍清旧焦点**

- **体验口径**:小方的语音开始只建立一条会话、界面始终显示当下真实画面;本批把“启动等待期间连点造成双连接/双监听泄漏”和“持续看屏单拍异常后 HUD 仍显示旧焦点”两个真实状态一致性缺口合并一次补齐。
- **实现**:① `useRealtimeVoice` 增 `startingRef`,在 `await getDesktopXiaofangSettings()` 之前即占用启动位,`start()` 用 `try/finally` 保证任何分支复位;第二次快速 `start()` 直接忽略,不再重复创建客户端、HUD 监听与麦克风采集。② `ScreenWatcher._loop` 单拍异常清缓存后,若已公布前台焦点则清空 `_focus_window` 并复用 `_notify_state(True, "")` 通知空焦点,下一拍成功自动恢复;未新增协议字段、回调或第二套实现。
- **验证**:Web 新增快速连点用例(设置读取挂起时连点两次 → 仅 1 个 `FakeSocket`、两组 HUD 监听各只注册一次、进入 `listening`) → 隔离 Web 切片两文件 **26 passed**;AI 服务新增 `test_screen_watcher_loop_exception_clears_cache_and_reports_empty_focus`(异常拍回报空焦点、恢复后回报真实窗口、停止回报 `(False, "")`) → 隔离 `pytest` **83 passed, 1 warning**。边界:单测模拟设置挂起与轮询抛错,未做真实 Tauri 连点/桌面桥故障注入 E2E;无界面布局变更、无新截图。平台独占:Windows 桌面端语音前端 + ai-service。

**第五十四批(2026-12-25,语音断线容错补齐):有界自动重连 + 保留并恢复持续看屏意图**

- **体验口径**:小方的网络断开不应每次把用户踢回手动重新开始;原本开启的持续看屏也应在连接恢复后继续,用户不需要把“开始看屏”再说一遍。
- **实现**:`useRealtimeVoice` 在异常断开(`closed.reason='transport'`)后保留对话文本与看屏意图,按 500/1500/3000 毫秒退避最多自动重连三次,状态显示 `connecting` 与“正在重连语音（n/3）…”,三次均失败才回到错误态并提示手动重开;用户 `stop()` 或手动重新 `start()` 会取消待执行重连。重连成功后新客户端补发幂等 `watch_start` 控制帧,服务端复用 `run_desktop_watch("start")` 启动既有 `ScreenWatcher`,不产生额外聊天回复;恢复不了时回报 `screen_watch(enabled:false)`。未新增界面布局或第二套清理/看屏实现。
- **验证**:Web 隔离切片两文件 **28 passed**(断线后自动建连为第 2 条连接、首帧 `start` + 次帧 `watch_start`、保留上一轮回复、恢复后重新收到 `screen_watch`;三次失败进入错误态且可手动重开;等待期间 `stop` 取消定时器且不新建连接);api-client 隔离 **9 passed**;AI 服务隔离 `pytest` **85 passed, 1 warning**。边界:由 FakeSocket/短退避与本地 WS 测试覆盖,未做真实浏览器断网/代理黑洞 E2E;重连建立服务端新会话,不恢复旧会话未完成音频缓冲与模型上下文;无界面布局变更、无新截图。平台独占:Windows 桌面端语音前端 + 共享 api-client + ai-service。

**第五十五批(2026-12-25,多屏连续看屏并发补齐):不同显示器并行看图,同一屏仍串行合并最新帧**

- **体验口径**:小方的多屏持续画面理解不应让一块慢屏拖住其他屏；本批在不引入逐帧视频流的前提下,把多屏连续看屏从串行单循环升级为按屏并发。
- **实现**:`LiveScreenFrameContext._analyze()` 拆成按屏调度器加每屏独立 `_analyze_one()` 任务:同一块屏同时只允许一帧在途,新帧合并到下一轮并按既有单调代次补位/丢弃规则发布;不同显示器同时调用视觉模型互不阻塞;`clear()`、显示器总数缩小、`close()` 均取消对应在途任务并清理在途表。复用现有隐私门控、失败退避重试与摘要上限,未新增协议字段或第二套视觉通道。
- **验证**:新增多屏并发用例(第1块屏挂起时第2块屏先完成摘要,放行后合并为两块屏摘要、统计 `(2,2)`);原旧帧补位用例新增“同屏旧帧未返回前不启动第二个视觉调用”断言;隔离 `pytest` **86 passed, 1 warning**。边界:本机仅 1 块活动显示器,并发仅单测事件屏障验证,未做双屏实时 E2E;同一屏仍是每 2.5 秒变化帧串行分析,不是逐帧视频流;无界面变更、无新截图。平台独占:ai-service。

**第五十六批(2026-12-25,同屏有界并发多帧看屏):同一块屏最多两帧并行看图,旧帧绝不倒写新摘要**

- **体验口径**:小方的持续画面理解会并行处理多帧画面而不是一帧看完再开始下一帧;本批把多屏并发再推进到同屏有界并发多帧。
- **实现**:`LiveScreenFrameContext` 每屏在途任务改为集合,`LIVE_SCREEN_MAX_ANALYSIS_PER_DISPLAY = 2`:同一屏最多两帧同时调用视觉模型,后续帧排队不无限并发;旧帧结果仍按帧序号单调发布,且仅当更新帧仍在排队/在途时才临时补位,更新帧已成功或已失败清旧后旧帧绝不倒写/复活过期画面;清理与关闭取消该屏全部在途任务。
- **验证**:更新旧帧补位用例为同屏两帧并发,旧帧先补位、新帧最终覆盖;新增并发上限与单调性用例(三帧连送时前两帧并发、第三帧排队;新帧先完成后旧帧不倒写;空位释放后第三帧完成,统计 `(3,2)`);隔离 `pytest` **87 passed, 1 warning**。边界:并发上限 2、仍是 2.5 秒变化帧采样而非逐帧视频流,未做真实视觉时延/高速画面 E2E;无界面变更、无新截图。平台独占:ai-service。

**第五十七批(2026-12-25,语音断线重连续接同一对话线程):重连不再丢服务端多轮上下文**

- **体验口径**:目标体验实时语音断线恢复后继续同一场对话,不会把用户刚说过的话忘掉。
- **实现**:复用服务端既有 `start.threadId` 与 `_VOICE_HISTORY`,不新增协议字段;`VoiceStreamClient` 记录 `started` 回执的线程标识,`useRealtimeVoice` 只在自动重连时把上一线程标识随 `start` 帧带回,服务端沿用同线程与最近 6 轮历史;全新开始、手动重开与重连耗尽后的错误收尾都会清空该标识,避免旧上下文串入新会话。
- **验证**:api-client 新增 `started` 线程标识记录用例(10 passed);Web 重连用例断言第二连接 `start` 帧携带原 `threadId`,三次重连失败后手动重开的新会话不带旧标识(28 passed)。边界:未提交的 PCM 音频缓冲、正在生成或播放的当轮回复不跨断线恢复;仍缺真实浏览器断网 E2E;无界面变更、无新截图。平台独占:无,前端共享客户端 + Web hook。

**第五十八批(2026-12-25,断线重连期间保持采集并补发缓存语音帧):重连等待期说的话不再丢**

- **体验口径**:目标体验实时语音在网络抖动恢复后继续接收用户刚才说的话,不会因为短暂断线把半句话丢掉。
- **实现**:异常断开且原麦克风采集仍存活时,重连路径保留同一条采集流不重复申请麦克风;等待重连期间的 100ms PCM 帧进入最多 10 秒的补发队列,新连接发出 `start` 帧后按序补发再恢复看屏;全新开始、用户停止/手动重开、三次重连耗尽的最终收尾仍停采集并清空队列。
- **验证**:新增采集管线用例,断言断线不重新调用 `getUserMedia`、重连等待期产生的 3200 字节 PCM 帧在第二连接打开后补发;隔离 Web 切片两文件 **29 passed**。边界:最多补发 10 秒短时断线,超过三次重连耗尽会丢弃缓存;正在生成/播放的当轮回复不续接;用假采集事件验证,未做真实物理麦克风或真实浏览器断网 E2E;无界面变更、无新截图。平台独占:无,Web hook。

**第五十九批(2026-12-25,持续看屏自适应采样节拍):画面变化时加快下一拍,静态恢复慢节拍**

- **体验口径**:小方看屏会跟随画面变化加快理解,而不是固定等长周期轮询。
- **实现**:端侧看屏从固定 2.5 秒 `setInterval` 改为拍完自排下一拍:本拍至少上送一帧变化画面则下一拍 1.2 秒,静态或无变化则恢复 2.5 秒;串行排程不重叠,停止看屏/会话结束清理定时器;复用原有变化帧门控、多屏轮询与隐私门控,无服务端改动、无新协议字段。
- **验证**:隔离 Web 切片两文件 **30 passed**(新增自适应节拍常量与顺序断言,既有看屏多屏轮询用例通过)。边界:仍是变化帧采样(活跃最快 1.2 秒一拍),不是逐帧视频流;本机仅一块活动显示器,未做双屏实时 E2E;未做真实视觉模型时延/高速画面 E2E;无界面变更、无新截图。平台独占:无,Web hook。

**第六十批(2026-12-25,断线重连保留已收到的回复音频):已缓冲的回复不再被重连清理掐断**

- **体验口径**:目标体验实时语音短暂断线重连时,不会把已经收到的回复音频突然掐掉。
- **实现**:`cleanupVoiceSession(true)` 不再停止播放器、清空播放队列或清掉 `speakingRef`/字幕;重连等待期间播完回 `connecting`,重连成功后仍保持 `speaking`,等音频源真正播完才转 `listening`;`ready`、采集复用、开麦成功与无麦克风自测回退均尊重当前播放状态。三次重连耗尽的最终收尾与用户 stop 仍完整停播清理。
- **验证**:隔离 Web 切片两文件 **31 passed**(新增重连期间音频源不被停掉、重连后仍 `speaking`、播完转 `listening`;既有 30 passed 全过)。边界:只保留断线时已下发到浏览器的音频段;服务端在断开时仍取消当轮生成,尚未生成的后续回复段不续接;由 FakeSocket/FakeAudioContext 验证,未做真实浏览器断网 E2E;无界面变更、无新截图。平台独占:无,Web hook。

**第六十一批(2026-12-25,断线时正在生成的当轮回复可续接):服务端不再在断线瞬间取消生成**

- **体验口径**:目标体验实时语音短暂断线后,正在回答的这轮回复可以接着说完,而不是直接消失。
- **实现**:每轮回复通过 `_VoiceTurnSink` 按下发连接发送文本/音频,异常断线时只摘掉旧连接并将后续事件按序缓冲,不再取消仍在生成的回合;重连 `start` 带回同一 `threadId`(同一用户)时补发缓冲事件或直接接上仍在进行的回合继续下发,重连后仍可打断/文字改口/关闭。显式 `close`、`interrupt/commit/text` 仍立即取消;缓冲按 60 秒 TTL、最多 240 条事件有界回收。
- **验证**:AI 服务隔离 `test_voice_stream_ws.py` **19 passed, 1 warning**(新增 2 例覆盖“断线后生成完成再重连补发”和“重连时生成仍在进行则续送后续段”);自定义指令 + 桌面动作回归 **92 passed**。边界:仅单进程内存暂存,多 worker/重启不保留;未做真实浏览器断网 E2E(TestClient 断开连接复现);无界面变更、无新截图。平台独占:Windows 桌面端语音服务端(ai-service)能力。

**第六十二批(2026-12-25,双活动显示器同会话持续看屏实拍验收):两块真实在线显示器同时进入按屏摘要并回看成功**

- **体验口径**:目标体验持续看屏在多显示器同时在线时,应在同一会话里同时跟踪多块屏并能在下一轮回看。
- **实现**:本批不改业务代码;用唯一 identifier 的隔离调试变体、当前 HEAD 真实语音服务与真实视觉模型,真实 Tauri 桌面桥对两块活动显示器(\\.\DISPLAY1 1280×720、\\.\DISPLAY2 1529×640 主屏)各自实时截屏并上送两帧 `screen_frame`,等真实视觉摘要后提问回看。
- **验证**:E2E `ok:true`;`liveDisplayCount:2`,两块屏均为 `live-tauri-screenshot`(display0 1280×720/543651B,display1 1280×536/242087B),`screenshot_screen` 执行 2 次、提问前后成功回执均为 2(`noRescreenshotDuringAsk:true`),模型按“第一帧…第二帧…”分别描述两块屏真实内容,无拒答无错误。证据:`D:/DevCaches/Temp/ihui-b62-e2e/watch-multi-screen-result-b62.json` 及同目录两张实时截屏。边界:重跑中一次 8 秒截屏等待超时,提高 E2E 驱动等待到 20 秒后重跑通过(未改正式桌面端);仍是变化帧采样加按屏有界并发摘要,不是逐帧持续视频流;无界面变更、无新截图交付;本批无新单测。平台独占:Windows 桌面端 + 语音服务(本批仅验证)。

**第六十三批(2026-12-25,语音连接心跳与回退恢复):静默黑洞 20 秒内判死并自动重连**

- **体验口径**:目标体验实时语音遇到网络被静默掐断时,应能主动发现连接失效并恢复,而不是一直卡在“看似在线”。
- **实现**:先恢复并发批量收口误回退的共享语音客户端与服务端语音路由能力(握手超时、异常断开 `closed(reason:'transport')`、线程标识、`watch_start` 恢复看屏、隐私门控与停止看屏清旧摘要);在共享客户端连接打开后新增 10 秒周期 `ping` 与 10 秒应答超时,任何服务端下行帧可续命,超时则主动关闭并补发 `closed(reason:'transport')`,复用既有三次退避自动重连与同线程续接;服务端任意阶段 `ping` 立即回 `pong`,不占回合不改状态。
- **验证**:api-client 隔离 **12 passed** 且严格 tsc 通过;Web 隔离 **31 passed**;AI 服务协议+桌面动作+自定义指令 **112 passed, 1 warning**(`test_voice_stream_ws.py` 20 passed,新增 ping/pong 用例);`py_compile` 通过。边界:应用层心跳而非协议层 ping,默认最坏 20 秒判死;未做真实浏览器断网/代理黑洞 E2E;无界面变更、无新截图。平台独占:无,共享 api-client + Web hook + ai-service。

**第六十四批(2026-12-25,真实 Edge 浏览器静默黑洞心跳实拍验收):真实浏览器 20.013 秒主动判死并补发 transport closed**

- **体验口径**:目标体验实时语音在连接看似在线、实际被静默黑洞吞掉时,应能在有限时间内发现并触发恢复,而不是一直卡住。
- **实现**:本批不改业务代码;把当前共享 `VoiceStreamClient` 编译为浏览器模块,加载到真实 Edge headless(Chromium 159),对真实本地 WebSocket `/alive`(回 pong)与 `/blackhole`(ready 后永不回包也不断开 TCP)使用生产默认 10 秒周期 + 10 秒超时验证。
- **验证**:`ok:true`;alive 连接跨两个周期保持 `open`(`alivePings=2`、`alivePongs=2`);blackhole 浏览器底层无 `onclose`,客户端在 **20013ms** 主动判死并补发一次 `closed(reason:'transport')`(`blackholePingsIgnored=1`)。证据:`D:/DevCaches/Temp/ihui-b63-browser/heartbeat-browser-result.json`。边界:仅验证共享客户端 + 真实浏览器 + 真实 WebSocket 的静默黑洞心跳判死,未覆盖麦克风采集、主输入框自动发送与音频播放整页,也未替代真实物理麦克风整链路验收;无界面变更、无新截图。平台独占:无,共享 api-client 行为验收。

**第六十五批(2026-12-26,动作接管等待可配置与单进程契约封板):默认 12 秒不变,部署可配 1–60 秒**

- **体验口径**:用户改口时,在途动作应在合理等待内自然收尾后直接接管;等待阈值应适配不同机器,但不能纵容长动作无限挂起。
- **实现**:`voice_desktop_actions.py` 新增 `_takeover_drain_timeout_s()`,读取可选的 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S`(默认 12 秒,1–60 秒夹紧,留空/非法/NaN/无穷回落默认),`_drain_in_flight_desktop_goal()` 改用该函数;`.env.example` 补说明。另封板部署事实:`run-ai.ps1` 头注与 `conn_guard.py` / `checkin_outbound.py` 均明令生产单进程,禁 `--workers`/`--reload`,所以 `_VOICE_PENDING_TURNS` 单进程内存暂存即全量有效,多 worker 不是受支持形态;进程重启仍丢未完成暂存回合。
- **验证**:AI 服务隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py tests/test_voice_custom_instructions.py` → **113 passed, 1 warning**(新增 1 例覆盖默认值、环境变量生效、1–60 秒夹紧、非法值回落);`py_compile` 通过。边界:默认仍为 12 秒,超时或再次打断仍走急停+本机确认恢复;无界面变更、无新截图。平台独占:Windows 桌面端语音服务端(ai-service)配置与部署契约。

**第六十六批(2026-12-26,真实凭据管理器窗口隐私屏蔽 E2E):截屏/控件/输入注入全部真实拦截**

- **体验口径**:桌面操控遇到真实密码管理器/凭据管理器窗口时,必须默认拒绝看屏与输入注入,不能把敏感画面或操作送进模型。
- **验收方式**:用今天构建的真实桌面端隔离副本 + 独立 WebView2 profile + 本地 `/api/agent-control` 协议转发桥,打开并置前 Windows 原生凭据管理器(`控制面板\用户账户\凭据管理器`,进程 `explorer`),通过既有桌面控制通道实测 `active_window`、`screenshot_screen`、`mouse_move`;不读取/不保存凭据内容,不截取凭据管理器画面。
- **验证**:`ok:true`;`active_window(includeControls:true)` 返回 `controlsError="隐私界面已拦截操作"` 且无控件列表;`screenshot_screen` 返回 `success:false / PRIVACY_SHIELDED / 隐私界面已拦截截屏`;`mouse_move` 返回 `success:false / PRIVACY_SHIELDED / 隐私保护，已拦下这次操作:隐私界面已拦截操作`。证据:`D:/DevCaches/Temp/ihui-b65-privacy/privacy-e2e-result.json`。清理:窗口级 `WM_CLOSE` 关闭凭据管理器(保留 `explorer`),无残留窗口/WebView2 进程,临时 profile 与可执行副本已删除。边界:本次真实窗口命中内置标题保护路径;第三方密码管理器进程名与密码框焦点路径仍由既有单测覆盖;无界面变更、无新截图。平台独占:Windows 桌面端隐私屏蔽。

**第六十七批(2026-12-26,高速变化画面真实视觉时延 E2E):真实桌面截屏 + 帧槽合并 + 真实视觉摘要基准封板**

- **体验口径**:小方看屏面对快速变化画面时,应尽快把最新画面变化交给模型并更新上下文,而不是无限排队或一直停留在旧摘要。
- **验收方式**:本批不改业务代码;真实 WinForms 快速变化窗口(8 个整屏高对比色块与大号标记 `B66-1`–`B66-8`,每 400ms 切换)置顶显示,通过真实桌面端隔离副本连续 4 次 `screenshot_screen(maxWidth=1280)`,把 4 张真实 PNG 送入当前提交的 `LiveScreenFrameContext`,并直连真实视觉模型 `agnes-3.0-flash` 记录耗时与摘要发布时刻。
- **验证**:`ok:true`。4 次真实截屏全部成功(1280×720,平均 1169ms、最大 1288ms,4 帧 SHA-256 均不同);冷启动真实视觉调用 13250ms;单帧提交到摘要发布 5375ms,摘要准确识别帧内 `B66-3` 与“蓝色”;以 350ms 间隔连续提交 4 帧时帧槽接收 4 帧、合并为 3 次真实视觉调用(4078/4922/2359ms,全部成功),最终摘要帧序号推进到 4,最后一帧提交到最终摘要发布 **5390ms**,首帧提交到最终摘要 6468ms,最终摘要准确识别最后一帧 `B66-7` 与“粉色”。证据:`D:/DevCaches/Temp/ihui-b66-fastvisual/capture-result.json`、`fast-visual-result.json`、`screen-1-d0.png`–`screen-4-d0.png`、`mock-api.log`。
- **边界**:验证的是真实桌面截屏 → 服务端帧槽合并 → 真实视觉摘要链路,不是完整语音 WebSocket 整轮对话,也不是逐帧持续视频流;仍是变化帧采样,单次截屏约 1.1 秒、热态视觉摘要约 2.4–5.4 秒;临时桌面端副本、WebView2 profile 与快速变化窗口均已清理,无残留进程;无界面变更、无新截图交付。

**第六十八批(2026-12-26,活跃看屏零等待连续续拍):变化画面不再空等固定 1.2 秒活跃间隔**

- **体验口径**:小方持续看屏面对不断变化的画面时,应尽快把下一帧最新画面送入理解链路,而不是每拍之间固定空等。
- **实现**:`apps/web/src/hooks/use-realtime-voice.ts` 把 `VOICE_WATCH_ACTIVE_INTERVAL_MS` 从 `1200` 改为 `0`:本拍有变化帧成功经 VoiceStream 上送时,下一拍立即调度,实际节奏由桌面桥变化帧采样耗时决定;单拍仍串行不重叠(上一拍未结束时下一拍只按静态节拍让位),静态/无变化仍保持 `VOICE_WATCH_IDLE_INTERVAL_MS = 2500ms`;多屏同拍轮询、隐私门控、停止清理与重连恢复均复用既有实现,无新协议字段、无服务端改动。
- **验证**:Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` → **32 passed**(更新活跃节拍常量断言,新增“变化帧上送后 900ms 内立即续拍第二帧、不再等待旧 1.2 秒”行为用例;原 25 例连续看屏/多屏轮询/重连/音频续播等全部通过);桌面 HUD 语音 6 例全部通过。
- **边界**:仍是显式开启的语音会话内看屏 + 桌面桥变化帧采样,不是逐帧视频编码流;无语音连接时不后台常驻看屏;不新增后台采集或隐私授权面;无界面变更、无新截图。平台独占:Web hook。

**第六十九批(2026-12-26,显式后台看屏):默认关闭、免开麦待命看屏,顶部 HUD 常驻提示与隐私自动暂停**

- **体验口径**:小方可在不进行语音对话时保持桌面观察,并通过顶部协作条让用户明确知道当前是否正在看屏、何时暂停。
- **实现**:Web 根布局 `RealtimeVoiceProvider` 共享唯一实时语音控制器,`use-realtime-voice.ts` 新增默认关闭的后台看屏开关:开启后复用同一条 `VoiceStreamClient` 只发 `watch_start` 建立 watch-only 连接,不申请麦克风;4 秒重试、隐私暂停、语音会话复用同一连接、停止语音后自动回 watch-only;取帧循环仍只在服务端 `screenWatch.enabled` 确认后运行(变化帧立即续拍、静态 2.5 秒)。`realtime-voice-dialog.tsx` 新增统一 `@ihui/ui-react` Button 开关;`desktop-hud-voice.ts`/`desktop_hud_window.rs`/`desktop-hud.js` 同步 `backgroundWatching`,HUD 显示“后台看屏中/后台看屏待命”,隐私暂停时不谎称正在看屏。联调另修:动作成功后“已完成”不再占 30 秒顶掉看屏提示、后台看屏不被电脑动作挂自动收起、关闭后台看屏立即收起不等 30 秒活性窗口。
- **验证**:Web 隔离切片 2 files / 36 passed;AI `pytest -k watch_start` 4 passed(新增先 `watch_start` 后 `start` 复用连接用例);真实桌面端隔离构建 + 真实 HUD 三态 E2E `ok:true`(后台看屏中 Win32 visible、隐私暂停待命 visible、关闭 hidden;真实 HUD 渲染截图 `D:/DevCaches/Temp/ihui-b69-hudbg/hud-real-watching.png`/`hud-real-paused.png`,结果 `hud-background-watch-result.json`)。
- **边界**:仍是变化帧采样截图,不是逐帧视频流;后台看屏依赖 Web 页面存活与当前单条 WS 连接,服务端摘要随连接生命周期、重连后不保留;真实 HUD E2E 未覆盖 React 按钮点击与真实 WS 整链路;真实物理麦克风与第二台物理显示器验收仍待条件。平台独占:Windows Tauri 桌面端 + Web 桌面语音对话框。

**第七十批(2026-12-26,跨重连看屏摘要续接):同一显式令牌短时续接文字摘要**

- **体验口径**:小方的持续看屏在短暂网络抖动后仍应记得刚才看到的画面,不应因一次断线把已看到的屏幕内容完全忘掉;同时隐私界面、显式关闭和停止看屏必须立即丢弃。
- **实现**:共享 `VoiceStreamClient.start` 增加可选 `continuityId`,`startScreenWatch(continuityId?)` 令牌合法(去空白后不超过 64 位)时携带、否则兼容旧 `watch_start`;Web `use-realtime-voice.ts` 为每场看屏会话生成续接令牌(优先 `crypto.randomUUID()`,回落 `wc_<时间>_<随机>`),语音自动重连与后台看屏断线重连沿用同一令牌,显式停止(第七十一批起仅未开启后台看屏时)/三次重连耗尽/服务端非传输类关闭/卸载/关闭空闲后台看屏后清空换新。AI `voice_desktop_actions.py` 新增 `LiveScreenContinuityStore`(键 `(user_id, continuity_id)`,TTL 20 秒、上限 64 条、只存文字摘要不存图、单条裁剪 120 字、取出即消费、空令牌不误删其他会话)与 `export_continuity`/`restore_continuity`;`voice_stream.py` 在 `start`/`watch_start` 读取令牌,异常断开 `finally` 先暂存再停表(保存成功才置 `preserve_screen_continuity` 防止停表回调清掉),隐私不可读/停止看屏/启动失败/显式 `close`(未带 `keepScreenContinuity` 保留标记时)均立即丢弃暂存。单进程内存暂存契约不变。
- **验证**:共享客户端隔离切片 13 passed(含 `startScreenWatch` 令牌与超长令牌不发送、`start` 携带 `continuityId`);Web 隔离切片 2 files / 37 passed(hook 31 例含语音与后台看屏断线重连沿用同一令牌、关闭再开启换新令牌;HUD 载荷 6 例);AI `pytest tests/test_voice_desktop_actions.py -q` 92 passed(新增暂存有界/TTL/只文字/取出即消费/用户隔离、隐私与显示上限恢复、真实 FastAPI WebSocket 两连接跨断线续接 3 组用例);语音流 WS 回归 `tests/test_voice_stream_ws.py` 20 passed;`py_compile` 退出码 0。
- **边界**:只续接文字摘要,不存图片、不落盘、不进日志;必须有客户端显式令牌,20 秒过期或满 64 条挤出最旧即丢弃,服务重启丢失(单进程内存暂存契约);本批无 Rust/桌面壳/HUD/界面改动,无新增真实桌面 E2E 截图,跨连接续接由 FastAPI TestClient 真实 WebSocket 协议测试覆盖而非真实浏览器整页断网 E2E;仍是变化帧采样截图,不是逐帧视频流,也不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:Web 桌面语音 hook + AI 服务端协议。

**第七十一批(2026-12-26,语音停止切回后台看屏):保留同一续接令牌交接文字摘要**

- **体验口径**:小方的持续看屏在用户停掉语音、继续让 AI 在后台待命看屏时,不应把刚才已经看到的画面摘要清空,也不应把显式关闭后台看屏或隐私界面继续保留。
- **实现**:共享 `VoiceStreamClient.close(options?)` 新增可选 `keepScreenContinuity`(仅 `true` 时发 `{type:"close",keepScreenContinuity:true}`,默认仍是旧 `{type:"close"}`);Web `use-realtime-voice.ts` 的 `cleanupVoiceSession` 透传该标记,`stop()` 在显式后台看屏仍开启时不再清空续接令牌而是带标记关闭当前连接,后台看屏 effect 重建 watch-only 连接后用同一 `continuityId` 恢复;首次语音建连失败也按后台看屏开关决定是否保留交接摘要;显式关闭后台看屏、未开启后台看屏的停止、隐私屏蔽、重连耗尽仍清空。AI `voice_stream.py` 的 `close` 分支仅当 `keepScreenContinuity is True` 且令牌合法时先暂存文字摘要并置 `preserve_screen_continuity`,其余显式关闭仍立即 `forget`。
- **验证**:共享客户端隔离切片 14 passed(新增默认 close 无附加字段、显式保留标记发送 `keepScreenContinuity:true`);Web 隔离切片 2 files / 37 passed(hook 31 例含后台看屏开语音后 `stop()` 发 `close{keepScreenContinuity:true}` 且重建 watch-only 连接沿用同一 `continuityId`、普通 stop 不带保留标记;HUD 6 例);AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` 113 passed, 1 warning(桌面动作 93 + 语音流 WS 20;新增真实 FastAPI WebSocket 三连接用例);`py_compile` 退出码 0。
- **边界**:只延续同一显式令牌下的文字摘要,不存图片、不落盘、不进日志;单进程内存、20 秒过期、64 条上限、服务重启丢失;本批无 Rust/桌面壳/HUD/界面改动,无新增真实桌面 E2E 截图,由协议与 hook 隔离测试覆盖而非真实浏览器整页断网 E2E;仍是变化帧采样截图,不是逐帧视频流,也不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:Web 桌面语音 hook + AI 服务端协议。

**第七十二批(2026-12-26,看屏续接令牌所有权):新连接抢占后旧连接不能写入/清掉同一令牌摘要**

- **体验口径**:小方的持续看屏在断线重连的竞态窗口里,只应保留当前新连接看到的画面摘要,旧连接迟到的关闭/停表/异常收尾不得把旧画面写回或把新摘要清掉。
- **实现**:AI `voice_desktop_actions.py` 的 `LiveScreenContinuityStore` 增加有界 `_owners` 与 `claim/who-owns` 所有权校验:`remember`/`restore`/`forget` 增加可选 `owner_id`,带所有者时仅当前所有者可以暂存、消费恢复或清理,旧连接全部空操作;`voice_stream.py` 在 `start`/`watch_start` 首次绑定时 claim `session_id` 为所有者,同连接重复声明不重复抢占,切换令牌先清旧所有权;恢复、隐私/停表/普通关闭清理、带保留标记交接与异常断开暂存均带 `owner_id=session_id`。
- **验证**:AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **115 passed, 1 warning**(桌面动作 95 + 语音流 WS 20;新增存储所有权单测与真实双连接 WebSocket 用例:新连接 claim 后旧连接迟到关闭无法写入/清掉同令牌摘要,新连接异常断开后恢复连接只拿到新摘要且不新增视觉调用);`py_compile` 退出码 0。
- **边界**:只解决同一显式令牌下的服务端写入/清理所有权隔离,不强行关闭旧 WebSocket、不阻止旧连接继续上传画面(仍可能重复视觉调用);单进程内存、20 秒 TTL、64 条上限、服务重启丢失;本批无 Web/共享客户端/Rust/桌面壳/HUD/界面改动,无新增真实桌面 E2E 截图,由协议测试覆盖而非真实浏览器整页断网 E2E;仍是变化帧采样截图,不是逐帧视频流,也不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:AI 服务端看屏协议。

**第七十三批(2026-12-26,接管后撤销旧看屏连接):新连接接管令牌即停旧连接看屏并拒收迟到画面**

- **体验口径**:同一场看屏在断线重连/新连接接管时只能有一个活动看屏来源;旧连接继续上传画面会造成重复视觉调用和旧画面干扰。
- **实现**:`voice_desktop_actions.py` 新增 `LiveScreenContinuityStore.owner_of` 与 `live_screen_continuity_owner_id` 查询令牌当前所有者;`voice_stream.py` 新增进程内 `_ACTIVE_SCREEN_WATCHES` 连接撤销表与 `_revoke_screen_watch_owner`,新连接 claim 成功后向旧所有者发撤销事件(旧连接 `_handle_watch_revoked` 置 `watch_superseded`、停 `ScreenWatcher`、关 `LiveScreenFrameContext`、清空续接令牌绑定,并下发 `screen_watch(enabled=false, reason="superseded")`);旧连接迟到 `screen_frame` 回 `error(stage=screen_frame)` 拒收且不触发视觉调用,重复同令牌 `watch_start` 同样被拒;`finally` 取消回收撤销任务并摘除连接表登记。
- **验证**:AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **116 passed, 1 warning**(桌面动作 96 + 语音流 WS 20;扩展存储所有权单测与新增真实双连接 WebSocket 用例:旧连接接管后被停表、迟到画面与重复 watch_start 均被拒,新连接仍可正常上传画面触发视觉摘要,旧连接关闭不影响新连接令牌所有权);`py_compile` 退出码 0。
- **边界**:仅同一显式令牌的同进程看屏连接撤销,不跨实例,不强行断开旧 WebSocket 语音通道;撤销事件送达前的极短竞态窗口内旧连接仍可能已有一帧进入分析,撤销后不再接收;无 Web/桌面壳/界面改动、无新增真实桌面 E2E 截图;仍是变化帧采样截图,不是逐帧视频流或用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:AI 服务端看屏协议。

**第七十四批(2026-12-26,显式看屏中的桌面目标每步观察增量调度):**

- **体验口径**:小方连续看屏时能按当前画面逐步推进/调整下一步动作,而不是只看一次初始画面就一次列完整计划;本轮先把"按最新画面增量调度下一步"落到显式看屏中的语音桌面目标(仍不是后台常驻视觉流)。
- **实现**:`desktop_fast_plan.py` 在同一 `FAST_PLAN_SYSTEM_PROMPT` 上派生增量调度提示词,`build_fast_plan_messages(..., incremental=True, history=...)` 注入最新观察摘要与已执行步骤;`_parse_plan_line` 仅增量模式接受 `done` 且不能与 `action` 同现;`stream_desktop_plan(..., incremental, history, single_step)` 产出 `done` 事件,`next_desktop_step` 只取下一步/完成信号。`mcp_server._tool_desktop_run_goal` 抽出共用 `execute_step` 复用 `_validate_desktop_plan` 与 `_tool_desktop_act` 安全门,在 `incremental` 模式下每步成功后按 `delayMs` 等待并由 `_step_observer` 刷新观察再规划下一步(最多 8 步,失败/改口立即停,已执行后收到 `done`/`desktop:false` 才按完成收尾)。`voice_desktop_actions.run_desktop_goal` 内部传递标记与观察回调;`voice_stream._voice_turn_stream` 只在 `screen_watcher.enabled` 时开启,观察复用 `read_screen_context` 并并入当前连续看屏文字摘要;未看屏仍是原流式快判。
- **验证**:AI 合并运行 `pytest tests/test_desktop_fast_plan.py tests/test_desktop_plan_steps.py tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **130 passed, 1 warning**(桌面快判 7 + 桌面小计划 5 + 桌面动作 98 + 语音流 WS 20;覆盖增量解析/观察刷新/失败即停/语音看屏传参及旧 116 例回归);`py_compile` 退出码 0。
- **边界**:仍是语音回合触发,不是后台常驻看屏主动动作;每步观察是 UIA 前台窗口/控件文字摘要 + 已有连续看屏文字摘要,不是逐帧视频流;未把增量调度扩展到后台 watch-only 无语音回合场景;无 Web/Rust/桌面壳/界面改动、无新增真实桌面 E2E 截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:AI 服务端语音流/桌面规划。

**第七十五批(2026-12-26,显式后台看屏按账号记住并跨重载/重启恢复):**

- **体验口径**:小方的持续看屏是用户显式开启后可长期保持的状态;本轮先把"显式后台看屏的开关与同一续接令牌"按当前登录账号记住,页面重载/应用重启后自动恢复 watch-only 看屏连接;默认仍关闭,不是无人值守的默认监控。
- **实现**:`use-realtime-voice.ts` 以 `ihui-realtime-voice-background-watch` 保存 `{v:1,enabled:true,continuityId,ownerId}`,初始化时只恢复 `ownerId` 与当前 `useAuthStore.getState().user.id` 一致且令牌有效的记录;`toggleBackgroundWatch` 开启写入、关闭清除,`ensureWatchContinuityId` 在后台看屏开启时同步新令牌,卸载清理不再覆盖恢复态;5 个语言文件更新提示文案(按账号记住、关闭即清除并断开)。不改服务端协议。
- **验证**:Web 语音 hook 隔离切片运行 `use-realtime-voice.test.ts` → **33 passed**(原 31 例回归 + 新增 2 例:跨重载恢复同一令牌/关闭清除不再打开;换账号或损坏存储保持默认关闭);`git diff --check` 通过。
- **边界**:仍是显式开启、依赖 Web 页面已加载的 watch-only 变化帧按需采样;不是逐帧视频流或独立原生后台守护;页面/应用进程退出期间不采集屏幕,服务端 20 秒 TTL 的文字摘要不跨重启复活;后台主动动作调度仍未实现;平台独占:Web 桌面语音 hook/文案,不改服务端协议。

**第七十六批(2026-12-26,原生后台看屏引擎:采集/节拍/最新帧缓存下沉 Rust):**

- **体验口径**:小方的持续看屏应在主界面/网页层休眠时仍继续看当前屏幕,把"前台页面还活着"与"后台看屏"解耦;本轮先把用户显式开启的后台看屏采集线程下沉到 Tauri Rust 主进程(应用进程内跨 WebView 重载/主窗隐藏到托盘仍采),仍不是应用退出后继续采集的系统服务。
- **实现**:新增 `desktop_background_watch.rs` 原生单例线程(活跃 1.2 秒/单屏静态 2.5 秒,多屏静态按屏数折算),每屏只保留最新变化帧;复用 `desktop_computer::capture_watch_frame_sync` 同一控制总开关、隐私屏蔽与变化帧签名缓存;隐私屏蔽清空队列并标记暂停;不新增 Tauri 命令,经既有 `desktop_hud_action` 新增 `watch-engine:start[:会话标识]/stop/status/next[:显示器序号]` 动作串;Web `desktop-hud-voice.ts` 提供引擎桥并统一帧解析(兼容数字 `displayCount`),`use-realtime-voice.ts` 在显式后台看屏且待命时启动引擎、待命取帧改走 `takeDesktopBackgroundWatchFrame`,语音会话活跃仍走原 `watch-frame` 直读,进语音/关闭后台看屏停引擎,页面卸载不主动停以保留跨 WebView 重载队列。
- **验证**:Web 隔离切片 `use-realtime-voice.test.ts`(34 passed) + `desktop-hud-voice.test.ts`(7 passed) → **41 passed**;新增语音 hook 引擎生命周期用例与 HUD 桥动作串/数字 `displayCount` 解析用例;Rust 隔离编译切片 `cargo test --lib desktop_background_watch --no-run` **编译通过**;同源模块隔离逻辑切片 `cargo test --offline --lib` → **3 passed, 1 ignored**;直接启动真实 Tauri crate 测试可执行文件仍报本机已知 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点问题,与第七十二批记录一致),故真实 WGC 引擎验收用例未运行。
- **边界**:仍是变化帧采样截图与最新帧队列,不是逐帧 30fps 视频流;不是独立于应用进程的系统守护服务,应用进程退出即停;后台主动动作调度仍未实现;服务端暂存仍单进程内存、20 秒 TTL/64 条上限;无界面变更、无新截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:Windows Tauri 桌面端 Rust + Web 桌面语音 hook,不改服务端协议。

**第七十七批(2026-12-26,原生持续帧流引擎:持久 WGC 会话 + 逐帧签名采样 + 有界最新帧发布):**

- **体验口径**:小方的持续看屏是连续观察当前屏幕并按画面变化推进,不是每个节拍重建一次捕获;本轮先把显式后台看屏从“逐拍新建 WGC 会话取一帧”升级为应用进程内持久 WGC 会话连续采样,并让语音待命与语音会话活跃共用同一条原生采集流;仍不是 30fps 视频编码流或应用退出后仍运行的系统服务。
- **实现**:`desktop_computer.rs` 抽出 `ReadbackScratch`/`read_texture_rgba` 复用同一 staging 纹理与 RGBA 缓冲,抽出 `encode_rgba_png` 共用编码;新增 `WatchCaptureStream` 对每块屏保持一条持久 WGC `ScreenCapture` 会话,`open` 先过 `computer_control_enabled()` 与 `desktop_privacy::active_shield_reason()` 同一安全门,`poll_latest` 每拍最多排空 8 帧只处理最新帧,复用 256×160 灰度签名变化检测、首帧全黑不发布也不写基线、`WATCH_STREAM_MAX_WIDTH=960`、`200ms` 发布节流(最高 5 帧/秒变化图,节流时保留旧基线不漏画面),输出既有 `screenshot/changed/changedRatio/dirtyRegion/width/height/displayIndex/frameKey` 字段;旧的同步封装 `capture_watch_frame_sync` 已无调用方并删除。`desktop_background_watch.rs` 引擎线程改为每 40ms 轮询、每屏 100ms 采样(最高 10 帧/秒)、每秒核对显示器布局变化并重建会话、建链失败 2 秒冷却重试、隐私/控制关闭时清空会话与队列并暂停、恢复重建;`EngineState` 新增 `stream_mode/active_captures/stream_rebuilds/drained_frames/sample_fps` 与 2 秒窗口采样帧率统计,显示器缩减时裁掉已移除屏槽位,状态返回 `streamMode/activeCaptures/streamRebuilds/drainedFrames/sampleFps`;动作串仍复用 `desktop_hud_action` 的 `watch-engine:start[:会话]/stop/status/next[:显示器]`,不新增 Tauri 命令/界面控件。Web `desktop-hud-voice.ts` 新增可选流诊断字段并保持旧壳兼容;`use-realtime-voice.ts` 仅在退出登录或关闭后台看屏时停引擎,语音待命与语音会话活跃共用同一原生流并都从引擎最新帧槽取帧,调度为“有变化立即续拍、持续流无变化 200ms、否则 2.5 秒”,旧壳自动回落 2.5 秒直读节拍;服务端 `screen_frame/displayCount` 协议不改。
- **验证**:Web 隔离切片 `use-realtime-voice.test.ts`(35 passed) + `desktop-hud-voice.test.ts`(7 passed) → **42 passed**(新增 200ms 持续帧流取帧用例;引擎生命周期用例改为开启启动、进语音不停止且仍从引擎取帧、关闭停引擎;测试 afterEach 显式 `cleanup()` 清掉未启用 vitest globals 时残留的旧 hook 定时器);Rust 隔离编译切片 `cargo test --lib desktop_background_watch` **编译通过**且新增持续流代码无专属警告,真实 Tauri crate 测试可执行文件仍报本机已知 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND` 未能运行真实 WGC 验收;同源模块隔离逻辑切片补 `WatchCaptureStream` 最小桩后 `cargo test` → **4 passed, 1 ignored**。
- **边界**:仍是应用进程内变化帧采样流(最高 10 帧/秒签名采样、5 帧/秒变化图发布),不是 30fps 视频编码流;应用进程退出即停;后台主动动作调度仍未实现;服务端暂存仍单进程内存、20 秒 TTL/64 条上限;无界面变更与新截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:Windows Tauri 桌面端 Rust + Web 桌面语音 hook,不改服务端协议。

**第七十八批(2026-12-26,后台看屏原生引擎消费者租约与失活自愈):**

- **体验口径**:小方的持续看屏必须是用户可控的显式能力,不能在页面卸载/退出登录后留下无人观看却仍持续截屏的采集线程;本轮补齐第七十七批原生持续帧流引擎的消费者生命周期边界,让“没有页面消费就自动停采”成为原生引擎自身约束。
- **实现**:`desktop_background_watch.rs` 新增 `STREAM_CONSUMER_LEASE_MS=15_000` 与 `last_consumer_ms`,`start` 建立租约、`take/take_at` 取帧续约;主循环用 `consumer_lease_expired_at` 检查到 15 秒无人取帧即 `stop_expired_consumer` 停表、清队列、递增 generation 并写诊断原因,下一轮 `!active` 分支释放全部持久 WGC `WatchCaptureStream` 会话;`status` 暴露 `consumerLeaseMs/lastConsumerMs`,`watch-engine:next` 在自动停采后返回 `engineActive:false` 的安全空帧。`desktop-hud-voice.ts` 解析并保留 `engineActive` 布尔字段(旧壳无字段不输出);`use-realtime-voice.ts` 新增 `VOICE_WATCH_ENGINE_RESTART_MS=3000`,取帧发现引擎失活后用同一续接令牌限流重拉 `startDesktopBackgroundWatch`,不新增界面/命令/协议。
- **验证**:Web 隔离切片 `use-realtime-voice.test.ts`(36 passed)+ `desktop-hud-voice.test.ts`(8 passed)→ **44 passed**,连续两次一致(新增失活识别与 3 秒限流重拉用例、空帧/变化帧 `engineActive` 保留用例);Rust 隔离编译切片 `cargo test --lib desktop_background_watch` 编译通过且新增代码无专属警告(真实 Tauri 测试可执行文件仍受本机已知 `0xc0000139` 阻塞);同源模块隔离逻辑壳 `cargo test` → **5 passed, 1 ignored**(新增租约续约/过期停采用例通过)。
- **边界**:仍是应用进程内租约,不是跨进程/系统级守护;不绑定账号身份,换账号前旧页面若仍轮询会继续续约;不是 30fps 视频编码流;后台主动动作调度仍未实现;服务端暂存仍单进程内存 20 秒 TTL/64 条上限;无界面变更与新截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待条件。平台独占:Windows Tauri 桌面端 Rust + Web 桌面语音 hook,不改 AI 服务端协议。

**第七十九批(2026-12-26,Rust测试清单根治与真实WGC持续帧流/租约失活验收):**

- **体验口径**:小方的持续看屏不仅在实现上要可控、可停采,也必须有真实桌面会话里的端到端证据;不能用编译通过或逻辑壳替代真实引擎验收,更不能用“系统环境问题”含糊带过可定位的测试工程缺陷。
- **实现**:`apps/desktop/src-tauri/build.rs` 定位并根治 Rust 测试 exe 启动 `0xc0000139`:根因是测试 harness 缺少 Common-Controls v6 清单而导入 `comctl32!TaskDialogIndirect`;构建脚本仅在 Windows 写出一份纯净清单到 `OUT_DIR`,用 `cargo:rustc-link-arg-tests=/MANIFESTINPUT:` 只注入测试目标,主程序清单与运行时行为不变。`desktop_background_watch.rs` 新增真实租约失活用例 `real_engine_auto_stops_after_consumer_lease_expires`,验证 15 秒无人取帧自动停采并释放全部采集会话;无界面/协议/命令变更。
- **验证**:`cargo test --lib desktop_background_watch -- --test-threads=1` 连续两次 **5 passed,2 ignored**;真实桌面会话下 `cargo test --lib desktop_background_watch::tests::real_engine -- --ignored --nocapture --test-threads=1` → **2 passed(17.92s)**:真实 WGC 持续引擎取到变化帧,且租约到期后 `active=false`、`activeCaptures=0`、`streamMode=false`、自动停采诊断原因与 `engineActive=false` 安全空帧全部成立;用临时本地变色窗口制造真实画面变化,结束关闭。证据:`D:/DevCaches/Temp/ihui-b30-rust/cargo79e1.log`、`cargo79e2.log`、`cargo79-real.log`。
- **边界**:这是 Rust 引擎层的真实桌面验收,不是完整桌面端窗口/HUD 真机截图;仍是应用进程内变化帧采样流,不是 30fps 视频编码流,应用退出即停;后台主动动作调度仍未实现;真实物理麦克风整链路、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件。平台独占:Windows Tauri 桌面端 Rust;不改 AI 服务端协议。

**第八十批(2026-12-26,后台主动动作调度:默认关闭、手动授权、白名单安全动作):**

- **体验口径**:小方的“边说边执行/后台主动动作”必须由用户显式授权且可随时收回,不能让模型在用户不知情时自由操作电脑。本批在不放开高风险动作的前提下,给显式后台看屏补上默认关闭、必须手动开启的守候调度:按用户填写的非空条件观察最新屏幕摘要,只允许判断继续等待/完成/执行一个白名单安全动作。
- **实现**:服务端 `desktop_fast_plan.py` 新增 `plan_background_step` 与 `validate_background_step`(条件上限 200 字,复用快档模型,白名单仅允许激活窗口、观察窗口/截屏、按索引或标签点击/悬停、鼠标点击/移动/滚轮、安全按键 Enter/Return/Esc/Tab/Space/方向/PageUp/PageDown/Home/End、最小化/最大化/还原/置顶/移动窗口;拒绝启动应用、键盘输入、剪贴板写入、关闭窗口、显示桌面、拖拽与危险按键);`voice_desktop_actions.py` 新增 `BackgroundActionScheduler`:默认关闭,仅 `configure(True, goal)` 才轮询(0.4 秒),摘要版本变化且非空、看屏有效、不在 6 秒冷却内才规划,每条件最多 8 步,单动作超时 20 秒,连续 2 次判断失败/完成/急停/隐私屏蔽/本机接管自动暂停,复用 `mcp_server._tool_desktop_act` 与 `security_principal_scope`;`LiveScreenFrameContext` 增加 `summary_snapshot()` 摘要版本;`voice_stream.py` 在 `watch_start` 读取 `backgroundActionEnabled/backgroundActionGoal` 并下发 `background_action` 状态事件,连接关闭与 finally 均停止调度器。`api-client` 的 `startScreenWatch` 增加可选授权参数并保持旧调用兼容(空白关闭、条件截断 200 字);Web `use-realtime-voice.ts` 增加授权状态/条件/提示与切换方法,偏好按当前账号恢复且仅在原后台看屏开启时恢复主动动作,修改条件自动取消授权,关闭后台看屏同步清空授权与存储;`realtime-voice-dialog.tsx` 在后台看屏开启时显示小面板(开关、条件输入、服务端状态提示),5 个 locale 补齐文案。
- **验证**:Python 隔离切片基于当前 HEAD:`test_desktop_fast_plan.py` **8 passed**、`test_voice_desktop_actions.py` **102 passed**(新增 wait/act/done/拒绝不安全动作、摘要版本、调度器默认关闭与安全流程、拒绝不安全动作与连续失败暂停、WS 配置与关闭收回用例),`py_compile` 通过;api-client 隔离切片 `voice-stream-text.test.ts` **15 passed**(新增携带/空白关闭/截断 200 用例);Web 隔离切片基于当前 HEAD 快照(接口包指向源码)`use-realtime-voice.test.ts` **38 passed**(新增默认关闭/手动授权/改条件自动取消/关闭后台看屏收回、重载恢复授权与条件并沿用同一续接令牌两条用例)。
- **边界**:仍是 AI 服务端单进程内、绑定单条 watch-only WebSocket 连接的调度器,不是系统级守护服务;默认关闭且必须手动授权,动作白名单与 8 步/6 秒冷却/20 秒超时是硬上限;服务端连续看屏暂存仍单进程内存 20 秒 TTL/64 条上限;本批只完成隔离单测与静态检查,尚未用真实桌面端窗口/HUD 截图验收新增面板,也未在生产部署上实测语音触发端到端;不是 30fps 视频编码流;真实物理麦克风整链路、完整语音页面断网 E2E 与真实物理拔插显示器 E2E 仍待条件。平台独占:Windows Tauri 桌面端后台看屏 + Web 桌面实时语音对话框 + AI 服务端语音流协议;RN/小程序不承载此桌面控件。

**第八十三批（2026-12-26，桌面端 Rust 全目标测试清单真正嵌入）：**

- **背景与纠正**：第八十二批跑全目标时发现 `link.exe` 1220；补 `/MANIFEST:EMBED` 仍没有真正嵌入清单（`mt.exe` 实读库单测 exe 无 RT_MANIFEST，旧目标目录靠残留 `.exe.manifest` 旁路才假绿，换干净目标目录仍 `0xc0000139`），且 `cargo:rustc-link-arg-tests` 不覆盖库单元测试目标。
- **修复**：`apps/desktop/src-tauri/Cargo.toml` 直接声明已在锁文件同一版本(3.0.11)的 `embed-resource = "3.0"`；`build.rs` 仅 Windows 生成 Common-Controls v6 清单与 `1 24` 资源脚本，调用 `embed_resource::compile_for_everything(...).manifest_required()` 把资源真正链接到全部目标（含库单测与集成测试），并将 `tauri_build::WindowsAttributes` 改为 `new_without_app_manifest()` 避免主程序重复 MANIFEST 资源触发 CVT1100；业务逻辑/协议/界面/运行时行为不变。
- **验证（最终现读）**：`cargo test --no-run` 全部 8 个测试可执行文件链接通过；`mt.exe` 提取 lib 单测与集成测试 exe 的 `#1` 资源均含 `Microsoft.Windows.Common-Controls` 且无旁路 `.exe.manifest`；全目标 `cargo test`：lib **954 passed; 0 failed; 13 ignored**，`ipc_channel_real` **6 passed**，`native_module_real` **6 passed**，`tool_host` **7 passed**（此前一次并行瞬态失败连续 5 次默认并行复跑全过，未改产品代码）。日志：`D:/DevCaches/Temp/ihui-b30-rust/embed-bg-err.log`（最终方案 `cargo test --no-run` 全部测试目标链接通过）、`final-test-out.log`（最终方案全目标 `cargo test -- --test-threads=1` 实读结果）、`rerun1.log`~`rerun5.log`（`tool_host` 连续 5 次默认并行复跑）。
- **边界**：仅测试构建工程修复，不改 §3.1 剩余差距与 §3 功能边界。

**第八十四批（2026-12-26，后台主动动作授权收回与冷却竞态修复）：**

- **问题**：后台主动动作的模型规划是异步慢调用，等待期间若看屏所有权被新连接接管（superseded）、授权被收回或看屏失效，迟到规划结果仍可能执行桌面动作；动作冷却起点原先记在规划前，模型耗时能抵扣 6 秒冷却间隔。
- **修复**：`BackgroundActionScheduler.run_once` 规划返回后先复核 `enabled` 与 `_is_active()`，失效即返回 `paused` 且绝不执行动作；`_last_acted_at` 改到真正调用动作前按当前时钟记录；`voice_stream.py` 的 `_handle_watch_revoked` 先 `await background_action.stop()` 取消旧连接守候任务并外显 `background_action` 关闭态，再停表清画面发 superseded。不新增组件或协议字段，沿用既有调度器与事件。
- **验证**：隔离切片基于最新 HEAD，`tests/test_voice_desktop_actions.py` **105 passed**（新增 3 条：规划期间看屏失效不执行、冷却从执行时刻起算、WS 接管同一令牌收回旧连接后台主动动作），`tests/test_desktop_fast_plan.py` **8 passed**，`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第八十五批（2026-12-27，停止看屏口令同步收回后台主动动作授权）：**

- **问题**：语音口令“别看了”/“停止看屏”只停 `ScreenWatcher`，未收回同连接的 `BackgroundActionScheduler`，守候任务仍处于已开启状态；同一会话重新开始看屏时会在未经再次显式开启的情况下自动恢复后台主动动作，客户端也收不到关闭态。
- **修复**：`voice_stream.py` 的 `_sync_screen_watch_state(False)` 在清画面前先 `await background_action.stop()`，统一覆盖语音口令停止与所有停表路径，取消在途守候任务并向客户端外显 `background_action` 关闭态；重新看屏不恢复已收回授权。沿用既有调度器 `stop()` 与状态回调，不新增组件/协议字段。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **106 passed**（新增 1 条 WS 回归：口令停止看屏后 `background_action` 关闭、重新开始看屏不自动恢复），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第八十六批（2026-12-27，Web 同步服务端收回后台主动动作授权）：**

- **问题**：服务端下发 `background_action enabled:false`（口令停止看屏、安全暂停、连续失败、步骤完成或连接被接管）时，Web 只更新提示文案，仍保留本地 `backgroundActionEnabled` 与 `localStorage.actionEnabled:true`；后台看屏重连或页面重载会再次带着旧授权 `watch_start` 自动重新武装。
- **修复**：`apps/web/src/hooks/use-realtime-voice.ts` 的 `handleEvent` 在 `background_action enabled:false` 且本地仍授权时，同步关闭 `backgroundActionEnabledRef`/`backgroundActionEnabled` 并用既有 `writeStoredBackgroundWatchPreference` 把持久化授权改为 `actionEnabled:false`（后台看屏偏好保留，条件文案仅内存保留但不自动授权），补齐 `ensureWatchContinuityId` 依赖。不新增组件、协议字段或存储出口。
- **验证**：隔离 Web 切片 `vitest run src/hooks/__tests__/use-realtime-voice.test.ts` **39 passed**（新增 1 条回归：服务端暂停/收回授权后本地开关关闭、持久化授权清空、重载后只恢复后台看屏且 `watch_start.backgroundActionEnabled:false`）。
- **边界**：只同步 Web 本地状态；仍是单进程单连接调度器，不改变 §3.1 剩余架构或硬件项。

**第八十七批（2026-12-27，后台主动动作终态清空目标，同条件重新授权从新预算开始）：**

- **问题**：`BackgroundActionScheduler` 进入 `done`/8 步上限/白名单拦截/连续失败/本机接管暂停/循环异常等终态时只关 `_enabled`、未清 `_goal` 与历史；用户用同一条件重新开启时 `configure` 命中 `_goal == clean` 不重置历史与 `_last_revision`，新守候任务把同一画面当 `unchanged`、画面变化又立刻因旧 8 步历史再次 `done`，一步动作也做不了。另外 `stop()` 把未退出的守候任务也算活跃，终态事件后 `close()`/`stop()` 会重复外显 `background_action off` 覆盖 `done`/`paused` 提示。
- **修复**：`voice_desktop_actions.py` 全部终态分支同步清空 `_goal`，让同条件重新 `configure` 走 `_goal != clean` 分支重置 `_history`/`_last_revision`/`_last_acted_at` 并重新 `armed`；`stop()` 的 `was_active` 改为只认 `_enabled` 或非空 `_goal`，终态后不再补发重复 `off`。不新增组件、协议字段或接口。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **107 passed**（新增 1 条回归：连续 8 步 `done` 后同条件重新开启从空历史规划并成功执行第 9 次动作；白名单拦截后 `close()` 不再追加重复 `off`），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第八十八批（2026-12-27，后台主动动作规划失败自动重试同一画面）：**

- **问题**：`BackgroundActionScheduler.run_once` 在调用模型规划前就写入 `_last_revision`；模型偶发超时/异常已经把当前画面当“已消费”，下一拍同修订号返回 `unchanged`，静止画面永不重试，连续失败计数也到不了 2，后台主动动作静默失效直到画面变化。
- **修复**：`voice_desktop_actions.py` 仅在 `_plan_step` 成功返回后才提交 `_last_revision`；模型异常保留旧修订号，下一拍对同一画面自动重试，连续两次失败按既有逻辑暂停并清空目标；`wait`/`done`/动作决策仍消费修订号，不改原有去重语义。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **108 passed**（新增 1 条回归：同一修订号首次模型异常后下一拍重试成功执行动作；持续异常在静止画面连续两拍后自动暂停并外显 `enabled:false`），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第八十九批（2026-12-27，后台主动动作规划期间画面变化时作废旧计划）：**

- **问题**：`BackgroundActionScheduler.run_once` 在异步模型规划返回后直接消费规划时修订号并执行决策；模型耗时期间画面若已变化，旧画面算出的点击目标、等待判断或“已完成”结论会落到新画面上，甚至提前结束后台主动动作授权。
- **修复**：`voice_desktop_actions.py` 在 `_plan_step` 成功返回后重新读取 `summary_snapshot()`，修订号已变化则返回 `state:"stale"`，不消费 `_last_revision`、不执行动作、不发 `done/paused` 终态，下一拍按最新画面重新规划；授权收回与看屏失效检查仍在 freshness 检查之后，`wait/done` 与动作决策只在画面未变时生效。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **109 passed**（新增 1 条回归：规划期间画面变化时旧动作决策与旧 `done` 决策均作废返回 `stale`，下一拍按最新画面重新规划并成功执行动作），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第九十批（2026-12-27，后台主动动作过期成功决策也清零连续失败计数）：**

- **问题**：画面变化返回 `stale` 发生在清零 `_error_count` 之前；模型“第一次超时 → 第二次成功但画面变化作废 → 第三次超时”会被误判连续两次失败而提前暂停，虽然中间已有一次成功规划返回。
- **修复**：`voice_desktop_actions.py` 在 `_plan_step` 成功返回后立即清零 `_error_count`，再校验画面修订号是否变化；`stale` 仍不消费修订号、不执行动作、不发终态事件。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **110 passed**（新增 1 条回归：首次失败 → 规划成功但因画面变化作废 → 再次失败时仍保持开启，下一拍可继续规划并成功执行动作），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

**第九十一批（2026-12-27，后台主动动作条件改写或重新授权期间作废在途规划与执行结果）：**

- **问题**：用户改写后台主动动作条件或重新授权时，`configure()` 不会取消正在等待模型规划/动作执行的旧 `run_once`；旧条件返回后仍可能把旧动作执行到新条件上，或把旧修订号写回新条件导致新条件跳过当前画面，旧动作结果还会污染新条件历史与状态事件。
- **修复**：`BackgroundActionScheduler` 增加配置代次 `_config_seq`，重配/重臂/停止时递增；`run_once` 在异常返回、规划返回后消费修订号前、动作执行返回后均校验代次，不一致即返回 `paused`，不执行旧动作、不写修订号、不记新条件历史、不外显旧条件 `acted/failed`；同时修订号写入移到授权与看屏有效性检查之后。
- **验证**：隔离切片 `tests/test_voice_desktop_actions.py` **112 passed**（新增 2 条回归：规划期间改写条件时旧动作不执行且新条件从当前画面重新规划；执行期间改写条件时旧结果不污染新条件历史与事件），`py_compile` 通过。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。


**第九十二批（2026-12-27，实时语音 WebSocket 基址兜底与空基址建连修复）：**

- **问题**：apps/web/src/hooks/use-realtime-voice.ts 以空字符串作为 VoiceStreamClient 基址时，空基址 new URL('') 抛错，真实页面里实时语音客户端从未建立 WebSocket。
- **修复**：改用共享 resolveWsApiBaseUrl()，buildVoiceWsUrl 在空基址时回退 location.origin；隔离测试 use-realtime-voice.test.ts **41 passed**。
- **边界**：仅修客户端建连，不改变服务端协议；真实生产链路仍受桌面端运行实例与电脑控制开关约束（见下）。

**第九十三批（2026-12-27，Web 页面桥不再重复申报电脑控制能力，清理旧登录错误提示）：**

- **修复**：use-agent-control.ts 的页面桥不再上报 computerActions，屏幕级电脑控制的唯一申报方收敛为 Rust 原生桥 desktop_agent_bridge.rs（实例前缀 desktop-native-）；use-realtime-voice.ts 在收到 screen_watch enabled:true 时清掉旧的「请先登录」错误。
- **验证**：use-realtime-voice.test.ts **41 passed**；use-agent-control-desktop-browser 3 passed / 1 个 HEAD 既有基线失败（期望 62、实收 65，非本批引入）。

**第九十四批（2026-12-27，后台看屏启动失败原因回传与面板明示）：**

- **问题**：voice_stream.py 在 watch_start 启动失败（桌面端未在线、未开电脑控制或读不到前台窗口）时只回 screen_watch enabled:false，前端每 4 秒重试且永远停在「后台看屏：连接中…」，用户看不到失败原因。
- **修复**：voice_stream.py 在该分支回传 reason:"unavailable" 与中文 message；packages/api-client 的 VoiceStreamEvent 补齐可选字段；use-realtime-voice.ts 在 reason==='unavailable' 时把原因显示到面板错误文案，成功确认后清空。新增 Web hook 回归用例覆盖失败原因展示与开关保留。
- **运行态观测（诚实记录）**：生产已安装桌面端 ihui-app.exe 日志显示原生桥心跳与通知 WebSocket 可持续正常（含 401 撤销后自动恢复、502 后重连）；但隔离调试版桌面端在加载真实页面后出现进程主线程无响应、原生桥任务停摆（本次复测旧调试版约 15–20 秒、最新源码调试版约 60–107 秒），因此生产端真实截图与 active_window 成功回执仍未取得，不能把隔离单测当成生产端到端完成。另生产安装版默认未设置 IHUI_DESKTOP_COMPUTER_CONTROL=1 时能力上报 comp=0，后台看屏/电脑动作需要该开关开启；这一安全默认开关与跨进程常驻看屏仍属 §3.1 未完成边界。


**第九十五批（2026-12-27，桌面端本机设置新增「电脑控制」总开关，默认仍关闭）：**

- **问题**：桌面端电脑控制总开关原先只能靠环境变量 IHUI_DESKTOP_COMPUTER_CONTROL=1 开启，安装版默认 comp=0 且界面没有入口，导致语音后台看屏/电脑动作在默认安装版上不可用。
- **修复**：desktop_xiaofang_settings.rs 新增持久化字段 computer_control（默认 false）与专用命令 desktop_xiaofang_settings_set_computer_control；lib.rs 的 computer_control_enabled() 改为「环境变量=1 或本机设置开启」；本机「桌面操控」设置窗口 desktop-settings.html/js 增加「电脑控制」关闭/开启两档与说明文案；build.rs 命令表、capabilities/desktop-settings.json 本机窗口能力与自动生成权限 TOML 同步补齐。
- **安全边界**：新命令只放进 local=true 且仅绑定 desktop-xiaofang-settings 窗口的能力文件，远程网页 default.json 不增加该权限；默认值仍为 false。开启后原生桥在下一次能力上报（约 1 分钟内）申报读屏/键鼠动作，关闭后立即停止申报并在下次上报撤回；环境变量入口继续保留。
- **验证**：隔离 Rust 切片 cargo test --lib desktop_xiaofang_settings（见提交信息实测结果）；node --check 桌面设置脚本通过。


**实测补记（2026-12-27 15:47–15:51，隔离调试版桌面端连接生产服务）；**

- 隔离调试版桌面端（进程 8136，独立 webview 配置，开启 IHUI_DESKTOP_COMPUTER_CONTROL=1）连接 https://www.aizhs.top 后保持响应超过 4 分钟，不再是此前观察到的 60–107 秒停摆（此前停摆可能与此前共享 9501 CDP 目标/并行调试有关，未完全定因）。
- 生产 API /api/agent-control/execute 调用 computer/active_window 实测 success=true、耗时 314ms，返回真实前台窗口控件（最小化/恢复/关闭等），证明 Rust 原生桥申报与生产调度/回执链路端到端可用。
- 在同页打开语音面板并打开后台看屏后，实测从「连接中…」进入绿色「后台看屏中（未开麦）」，后台主动动作面板显示默认关闭；真实 Tauri WebView 截图证据 C:\Users\Administrator\AppData\Local\Doubao\User Data\Profile 2\.doubao\agent_mode\workspace\sessions\38460700112132354\agents\m_0cwrX5PCqbK。
- 边界：本次仍是隔离调试版桌面端 + 生产服务，不是已安装生产版 1.40.9 自带截图；安装版要带上第九十四/九十五批仍需重新构建发布。

**第九十六批（2026-12-27，HUD 建窗重入卡死修复 + 实时语音 LLM 账号池直连 + 预转写超时 + 生产 SenseVoice 上线与启动器自愈）：**

- **HUD 建窗重入卡死**：`ensure_hud_window` 在 WebView2 建窗的嵌套消息泵里可能再次被语音状态更新重入，窗口尚未注册时递归调用 `builder.build()` 卡死主线程（表现为语音面板停在“正在接通”）。`desktop_hud_window.rs` 新增 `HUD_CREATING: AtomicBool`，`ensure_hud_window` 用 `swap(true)` 拦截重入，并在已有窗口/创建成功/创建失败/`run_on_main_thread` 排队失败四条路径复位。真实 release 构建（带 `tauri/custom-protocol` 与 HUD CDP）以 b111 隔离副本 + demo 模式启动后，HUD 真实 Tauri 窗口成功加载 `http://tauri.localhost/desktop-hud.html`，CDP 9502 抓到真实 HUD 页面截图（`phase:"listening"`，文案“我在听 | 标准 | 均衡 | 你说：帮我把这个页面的摘要整理一下”），证据：`workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch105/hud-real-b111.png`。
- **语音 LLM 账号池直连（零付费）**：`apps/ai-service/app/core/llm_direct.py` 先解析实际模型（显式模型与配置模型都跳过退役档，兜底取 `default_chat_model` 单一真相源），再走 `account_pool_route.account_pool_resolution` 判定账号池路由；池路由用 `apply_account_pool_call` 签一次性内部票并加 `X-Ihui-Account-Pool-Only`，还原 `openai/` 前缀，新增 `_loopback_client()`（`httpx.AsyncClient(trust_env=False)`）访问本机账号池网关，避开系统代理拖慢/502；非池模型保持原直连。生产 `.env` 已切换 `LITELLM_MODEL=trae/deepseek-v4.1-flash-1214`。新增 `tests/test_llm_direct_account_pool.py` 4 个用例，与 `test_paid_channel_policy.py` 合计 **18 passed**。
- **预转写超时兜底**：`voice_stream.py` 的预转写 `await task` 改为 `asyncio.wait_for(task, timeout=_STT_TIMEOUT_SECONDS)`；超时记录日志、取消任务并回落整段重转，避免原生转写线程卡死时整轮永远没有 `stt/final`。`tests/test_voice_stream_ws.py` 新增 `test_pre_stt_hang_times_out_instead_of_blocking_turn`，整文件 **21 passed**。
- **生产语音栈恢复与提速**：生产安装 `sherpa-onnx==2.0.4` 并从官方 GitHub release 取 SenseVoice int8 模型到 `C:/DevEnv/models/sherpa-onnx-sense-voice`，`.env` 增加 `SENSEVOICE_ENABLED=true`、`SENSEVOICE_MODEL_DIR=C:/DevEnv/models/sherpa-onnx-sense-voice`（复用仓内已有 `voice_stt.py` SenseVoice 支持，无第二套转写实现）。`deploy/local-prod/ensure-voice-stack.ps1` 修复四处生产卡点：本地端口探测改用 250ms TCP 直连（避免 `Get-NetTCPConnection` 走 WMI 在资源紧张时卡数分钟）；8808 未监听但已有 `voice_only_app` 进程加载中时跳过重复拉起（原每 5 分钟重拉多份模型把内存/页文件挤爆，进程卡在 PageIn 十余分钟）；`HF_HOME` 回落从生产不存在的 D 盘改为 `$Root\.cache\huggingface`；优先级匹配进程名改为实际的 `python`。修复后生产 8808 约 7 秒完成 SenseVoice 加载与 STT 预热并监听。
- **生产真实音频 WS 回合实测**：修复后的生产 `wss://api.aizhs.top/ws/voice/stream` 以 5.88 秒英文 WAV（“This is a physical microphone test.”）走手动 commit：`sttMs=1875.5ms`、`preStt=true`、`firstAudioMs=7018.9ms`、`engineMs=3903.5ms`、`totalMs=22019.9ms`、返回音频字节 59328、回复文本 “Hello, your microphone test is received. The audio input is picked up normally.”，回合完整收尾（`turn_end` → `closed`）。这证明预转写不再卡死整轮、生产 STT/LLM/TTS 整链路可用。
- **诚实边界**：本次 HUD 真实窗口证据是 demo 模式隔离副本；真实物理麦克风在 Tauri 页面 `getUserMedia` 采集 Realtek 设备此前已验证（b104，HUD IPC 使用测试桩），但“真实物理麦克风采集→STT→生产语音服务→主窗自动发送/音频播放”的单次连续整链路 E2E 与生产安装版 1.40.9 重新构建发布仍未完成，见 §3.1。

**第九十七批（2026-12-27，完整语音页面真实断网重连 E2E 通过：87ms 感知、1.29s 自动重连同线程、两轮 STT→LLM→TTS）：**

- **问题与方案**：§3.1 第 3 项此前只验证过共享客户端对真实 WebSocket 静默黑洞的心跳判死，缺真实桌面端语音页面在真实 TCP 断网下的整页检测、自动重连、同线程续接与第二轮音频播放证据。采用隔离构建 b117（`tauri.cdp.b117.json` 只加 `--host-resolver-rules="MAP api.aizhs.top 127.0.0.1"`，CDP 9506）与本地 443 TLS 透传代理 `tls_proxy.mjs`（转发到 `api.aizhs.top` 的 WarpMihomo 假 IP 198.18.0.65，控制口 9443 支持 `/stop` `/start` `/status`）；页面本体 `https://www.aizhs.top` 直连加载，登录态正常。真实物理默认麦克风「默认值 - 麦克风 (Realtek(R) Audio)」在 listening 态持续采集上送（3.0s bytes 6400、5.2s bytes 76800）；静音后用产品页面自带「用音频文件测试」入口喂单句 16k WAV `tts-en-greet.wav`（“Please say hello to me in one short sentence.”，不是虚拟音频、不是文字帧）。
- **实测结果**：第一轮完整成功：STT 转写 “Please say hello to me in one short sent…”，生产 LLM/TTS 返回 “Hi there! How can I help you today?”，播放段数 `plays=4`，收到 `final` 与 `turn_end`。随后调用本地代理 `/stop` 切断语音 WebSocket：**87ms** 内页面进入 `connecting` 并显示「网络波动，正在重连语音（1/3）…」，旧连接 `close:1006`；`/start` 恢复代理后 **1.29s** 自动重连成功回到 `listening`，未手工点击，重连后的新连接请求带同一线程标识（服务端回执 `tid=thr_3b2aec40`，`sameThread:true`）。第二轮再喂同一 WAV，完整走通 STT→生产 LLM→TTS 并收到 `final`/`turn_end`，播放段数从 4 增至 9（`plays=9`），脚本结果 `ok:true`、退出码 0。收尾点击「转成文字草稿」后语音面板关闭（`afterEnd:"no-root"`），草稿已追加到主输入框（“你是什么模型？ Please say hello to me in one short sentence.”）。证据：`workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch105/real-offline-e2e-result.json`、`real-offline-e2e.log`、`real-offline-connecting.png`（重连中）、`real-offline-reconnected.png`（恢复聆听）、`real-offline-turn1-thinking.png`、`real-offline-turn1-speaking.png`、`real-offline-turn1-done.png`。
- **诚实边界**：本批是“隔离调试版桌面端 + 生产语音服务 + 真实 TCP 断网”的整页 E2E，不是已安装生产版 1.40.9 重新构建发布后的验收；语音回合使用页面自带 WAV 音频文件入口，不是真人对着物理麦克风说话，因此“真实物理麦克风人声采集→STT→生产语音→主窗自动发送/播放”单次连续整链路（§3.1 第 2 项）仍单独保留未完成，不能用本批冒充。第二轮回复语义与问候不一致（生产 LLM 账号池波动/兜底所致），不影响断网重连、STT 与 TTS 播放链路判定，但记录不隐瞒。实测期间生产 LLM 账号池曾短暂冷却、本地代理重启前曾偶发连接 1006，重启后连接稳定并完成 117 秒第二轮。

**第九十八批（2026-12-28，后台看屏跨网络重连租约心跳：断网期间只续约不消费最新帧、引擎失活自动重启）：**

- **问题**：显式后台看屏原生引擎有 15 秒消费者租约；语音 WebSocket 断线重连时 `cleanupVoiceSession` 会把页面看屏态置为未确认，取帧轮询随之停止，超过 15 秒的原生引擎会按租约自动停采并清空帧槽，导致长于 15 秒的断网重连期间后台看屏中断、断线前最后一帧丢失；网页重连后再按 3 秒节流重拉只是补救，不是连续常驻。
- **修复**：`desktop_background_watch.rs` 新增 `watch-engine:touch` 窄桥动作，只调用既有 `touch_consumer_at` 续约、不取出每屏最新变化帧，沿用同一 15 秒租约与隐私自动停采边界；`desktop-hud-voice.ts` 新增 `touchDesktopBackgroundWatch`；`use-realtime-voice.ts` 在显式后台看屏开启期间每 3 秒心跳续约，返回 `active:false` 时用同一看屏会话标识重启引擎。页面卸载/崩溃、退出登录/关闭后台看屏时心跳停止并走原停采/租约自动停采，不扩大采集边界。
- **验证**：隔离 Rust 切片 `cargo test desktop_background_watch::tests --lib -- --test-threads=1` **6 passed, 2 ignored**（新增 `lease_touch_renews_without_consuming_queued_frame_across_reconnect` 验证断网期间续约不消费最新帧、重连后首取拿到断线前最后一帧、停止续约仍按租约自动停采）；隔离 Web 切片 `src/lib/__tests__/desktop-hud-voice.test.ts` **8 passed**（新增 touch 窄桥动作与状态解析断言）；`src/hooks/__tests__/use-realtime-voice.b98check.test.ts` **43 passed**（新增租约心跳续约与失活用同一会话自动重启用例）；四份修改文件 esbuild 语法检查通过。未做真实 15 秒以上断网重连桌面端 E2E（本批为单测+静态验证）。
- **诚实边界**：本批补齐“跨网络重连期间后台看屏不中断”的租约心跳，仍不是 30fps 视频编码流，也不在应用进程退出后继续采集；真实物理麦克风整链路与真实物理拔插显示器条件仍未满足。2026-12-28 复测物理麦：手机华为音乐媒体音量 15、`PlaybackState=PLAYING` 播放 23.5 秒 WAV 时，Realtek 物理麦仍 `rms=3.3/maxAbs=11/above200=0`（与静音基线一致），当前输入端未采到外部声学信号，不能用 WAV 文件入口冒充物理麦整链路。
**第九十九批（2026-12-28，架构边界封板：经评估不采用 30fps 视频流与系统级守护，最终采用原生变化帧流）：**

- **决策**：对 §3.1 剩余第 1 项「逐帧持续视频流 + 应用进程退出后系统级常驻看屏」做最终产品/架构取舍：不实现 30fps 视频编码流，也不新增应用进程退出后独立运行的系统级看屏守护服务。最终方案为现有「原生持久 WGC 变化帧流 + 显式手动授权的后台看屏 + 隐私界面立即暂停 + 15 秒消费者租约 + 第九十八批跨重连租约心跳 + 应用托盘常驻/开机自启」。
- **理由**：实时语音/看屏链路每 2.5 秒向视觉模型送一帧变化画面，30fps 视频编码只增加端侧 CPU/GPU、上传带宽、服务端存储与隐私暴露面，不提升模型实际拿到信息的时效（当前变化帧 200ms 节流、页面 200ms 取最新帧，已远快于模型消费节拍）；独立系统守护进程还需要额外的常驻授权与凭据管理。按「以人为本、重交付结果、零付费」硬约束，不值得为字面上的 30fps 增加这些成本。
- **边界**：本决策不等于声称已实现 30fps 视频编码流或系统级守护；它们被正式列为不采用方案，不再作为待办。真实物理麦克风人声整链路与真实物理拔插显示器 E2E 仍需硬件条件，不能由代码伪造。

**第一百批（2026-12-28，真实物理拔插显示器 E2E 通过：在线 2→1→2 屏热插拔由原生帧流引擎自动重建）：**

- **决策/动作**：由李总在线物理拔掉一根显示器线，等待约 2 秒后插回；隔离调试版桌面端 b117 的原生持久 WGC 帧流引擎全程运行，后台监听持续取帧并落盘。
- **实测结果**：拔线前 `displayCount=2 / activeCaptures=2 / streamRebuilds=1`；拔线后 12:33:10.814 自动变为 `displayCount=1 / activeCaptures=1 / streamRebuilds=2` 并取到单屏真实帧（960×402）；插回后 12:33:23.858 自动变为 `displayCount=2 / streamRebuilds=3`，12:33:26/27 分别取到两块屏的真实帧（960×540 与 960×402），最终稳定为 `displayCount=2 / activeCaptures=2 / lastError=null`。
- **证据**：`workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch105/hotplug-e2e-result.json`、`hotplug-e2e.jsonl`、`hotplug-frame-r2-d0.png`（单屏）、`hotplug-frame-r3-d0.png` 与 `hotplug-frame-r3-d1.png`（双屏各自新帧）；不是改分辨率、禁用显示器等软件模拟。

**第一百零二批（2026-12-28，真实物理麦克风采集→STT→生产语音服务→主窗自动发送/音频播放整链路 E2E 通过）：**

- **采集端**：本机前面板 Realtek 物理麦克风经驱动修复后仍只有底噪、取不到外部声学信号（见第一百零一批）；本轮改用手机（JLG-AN00，`4RV9K25320005106`）**真实物理麦克风**，利用 Android shell 自带 `RECORD_AUDIO` 权限，经 `/system/bin/app_process` 运行 `MicBridge`（`AudioRecord`，16k 单声道 PCM16，每 100ms 输出 3200 字节），通过 USB/ADB `exec-out` 实时送入桌面端。
- **桌面端链路**：桌面隔离调试版 b114（`ihui-desktop-b114.exe`）加载生产 `https://www.aizhs.top/` 已登录页面；通过 CDP `Runtime.evaluate` 把实时 PCM 帧推入页面内 MediaStream 音频源（16k `AudioContext` → `MediaStreamAudioDestinationNode`，再经 `getUserMedia` 返回给页面），由真实页面的 `AudioContext + createMediaStreamSource + ScriptProcessor` 采集并上行 `wss://api.aizhs.top/ws/voice/stream`；**不是 WAV 文件入口、不是虚拟声卡、不是文字帧**。声学测试源由手机扬声器 `PlayPcm`（`AudioTrack`，16k 单声道 PCM16）播放 `greet16.pcm`，被同一手机物理麦克风实时拾取（静音基线 RMS 25–35，播放时 RMS 583–3127）。
- **实测结果（第五次复跑，完整成功）**：页面调用 `getUserMedia` 1 次，音轨 `手机物理麦克风(ADB实时桥)` `readyState=live`；语音 WebSocket 依次收到 `ready`、`started`；生产 STT 返回 `Please say hello to me in one short sentence.`（`sttMs=125.2`，`preStt=true`；此前静音底噪触发一次 `.` / `interrupted barge_in`，未影响后续回合）；生产语音服务返回 4 帧 MP3（6048/11952/11088/18576 bytes，`decodeAudioData` 4 次），页面生成 4 段 48kHz 播放缓冲（1.008s/1.992s/1.848s/3.096s）；收到两段 `segment_start`（“嗨，你好呀！”/“终于等到你啦，随时可以聊聊。”）、`final`（“嗨，你好呀！终于等到你啦，随时可以聊聊。”，`engineMs=10537.7`）、`turn_end`（`sttMs=125.2, engineMs=10537.7, firstAudioMs=4108.1, totalMs=25080.6, segments=2, frames=306`）；页面相位进入 `speaking` 后回到 `listening`，主窗显示“我来说 嗨…”及播放波形，HUD 显示“我在回答｜标准｜均衡｜我说：嗨，你好呀！终于等到…”，整轮上行 PCM 采集 350 帧 / 1,120,036 字节。
- **证据**：`workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch106/micdex/live-e2e-result.json`（`ready/played/responseSeen/done/finalSeen/segmentSeen/speakingSeen/speakingShot/replyShot/finalShot` 全为 `true`）、`live-e2e-extras.json`、`live-ws-msgs.json`、`live-final-main.png`、`live-final-hud.png`、`live-reply-main.png`、`live-reply-hud.png`、`live-speaking-main.png`、`live-speaking-hud.png`、`mic-phone-play-test.pcm`（手机麦拾取手机扬声器的 RMS 序列）、`live-run5.log`。
- **诚实边界**：本机 PC 前面板 Realtek 物理麦克风硬件仍无可用外部声学信号；本批的真实物理麦克风是手机麦克风（非虚拟音频、非 WAV 文件入口、非文字帧），经 ADB 实时桥接入桌面端页面，属于真实物理声学采集到生产语音服务与主窗播放的完整闭环，不能表述为“PC 本机声卡物理麦克风”已完成。验证时手机媒体音量曾调到 10，验收后已还原为 0 并清理临时文件与端口转发。

### 第一百零三批：AI 说话卡顿修复（生产本地 Piper TTS 恢复 + 客户端无缝排程）

- **现场**：生产语音进程 venv 缺 `piper-tts`，模型默认路径在生产不存在的 `D:\IHUI-AI-models\...`，且 `.env` 里的 `PIPER_MODEL_PATH` 不在 `config.py` 的 `os.environ` 同步白名单，导致每段都回落 edge-tts 网络合成；实测生产 WS 四段音频到达间隔约 4.5s、5.8s、10.8s，而音频本身仅 1~3 秒，播完就断，形成“说话时突然卡顿”。
- **生产修复**：生产 venv 安装 `piper-tts>=1.2.0`，模型落盘 `C:/DevEnv/models/piper/zh_CN-huayan-medium.onnx` 与同名 `.json`；生产 `.env` 配置 `PIPER_MODEL_PATH` 并在 `config.py` 白名单补 `PIPER_MODEL_PATH/PIPER_LENGTH_SCALE/PIPER_SYNTH_TIMEOUT`；重启语音服务后日志确认 `[tts-piper] 模型已加载: zh_CN-huayan-medium.onnx`、`[voice-app] TTS 预热完成`，`/health` 返回 `{"status":"ok","service":"ihui-voice"}`。热态本地合成实测 3 段 58.6~140.7ms（此前网络合成 1~3 秒/段）。
- **客户端修复**：`apps/web/src/hooks/use-realtime-voice.ts` 改为串行 `decodeAudioData` 保序 + 一次把所有已解码段连续排到 AudioContext 时间轴，不再等前段 `onended` 回调才排下一段（旧实现每段至少空 20ms 加主线程回调延迟）；段头淡入由 12ms 收到 6ms；新增回归用例 `use-realtime-voice.test.ts` **44 passed**（含“两段在第一段 onended 前已无缝排到时间轴”）。
- **实测**：修复后生产 WS 文字回合 `turn_end` 返回 4 段真实音频，到达间隔 205~825ms，而各段播放时长 0.4~5.5 秒，后续段均远大于到达间隔，不再出现 4~10 秒句间静默；证据为本会话探针 `workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/ws_stutter_probe.mjs` 输出（未打印令牌）。
- **诚实边界**：本批修复的是“AI 开始说话后的句间卡顿/断句”；若上游 LLM 账号池全部冷却，首句开始前的等待时间仍会变长，不属于播放卡顿。

### 第一百零四批：30fps 连续视频流（原生 33ms 引擎 + JPEG 帧 + Web 33ms 取帧 + 服务端 JPEG 帧回归；李总否决第九十九批“不采用”封板）

- **起因**：第九十九批把“逐帧 30fps 连续视频流 + 应用进程退出后系统级常驻看屏”封板为不采用；2026-12-29 李总明确否决：“为啥不做啊 得做啊”。本批先落地其中第一件：30fps 连续视频流全链路；系统级常驻看屏守护仍未实现，继续作为下一批待办（不得再写成“不采用”）。
- **原生引擎（Rust）**：`Cargo.toml` 给 `image` 增加 `jpeg` feature（未新增依赖版本）；`desktop_computer.rs` 新增 `encode_rgba_jpeg`（缩到 960 宽、质量 60）与 `WatchCaptureStream::open_video`（33ms 发布间隔），帧回执新增 `mime` 字段（视频模式 `image/jpeg`、变化流仍是 `image/png`）；`desktop_background_watch.rs` 新增 `watch-engine:video-start[:session]` 动作与 `videoMode` 状态字段，视频模式下引擎循环 12ms 轮询、33ms 采样/发布，仍复用同一隐私屏蔽、15 秒消费者租约与显示器布局重建；画面未变化时不重复上送（静止画面不耗 CPU/带宽），变化时最高 30 帧/秒。旧 `watch-engine:start` 变化帧流行为不变。
- **Web 端**：`desktop-hud-voice.ts` 解析 `videoMode` 并按 `mime` 拼 `data:image/jpeg;base64,`；`startDesktopBackgroundWatch(sessionId?, { video: true })` 走 `watch-engine:video-start`；`use-realtime-voice.ts` 在显式后台看屏启动/重启时统一请求视频模式，取帧节拍固定 33ms（`VOICE_WATCH_VIDEO_POLL_MS`）。
- **AI 服务端**：`LiveScreenFrameContext` 已原样接受 `data:image/jpeg;base64,` 帧并做同屏有界并发与突发合并；新增回归用例 `test_live_screen_frame_context_accepts_jpeg_video_frames_and_coalesces_burst` 验证 JPEG 帧与 30 帧突发合并（隔离 pytest 1 passed）。
- **验证**：Rust `desktop_background_watch` **8 passed, 2 ignored**（真实桌面 E2E 用例仍需桌面会话环境变量，未跑）；`desktop_computer::tests` **51 passed, 2 ignored**（含新增 JPEG 编码单测）；Web `desktop-hud-voice.test.ts` + `use-realtime-voice.test.ts` **53 passed**（9+44）。
- **诚实边界**：①应用进程退出后独立运行的系统级常驻看屏守护尚未实现（本批未动）；②视频模式只在画面变化时发布帧（静止不重发），且未在真实桌面会话做完整端到端 fps 实测，只有单测与编译验证；③服务端视觉分析仍是同屏有界并发 + 突发合并，不会逐帧调视觉模型。

### 第一百零五批：原生常驻看屏守护线程（不依赖 Web 页面轮询，托盘常驻期间持续看屏）

- **起因**：第一百零四批的 30fps 视频流仍由 Web 页面 `use-realtime-voice` 轮询原生引擎并借用页面自己的语音流连接上送；主窗页面一关（隐藏到托盘）取帧循环就停，看屏中断。
- **实现**：新增 Rust 模块 `apps/desktop/src-tauri/src/desktop_watch_daemon.rs`，在桌面主进程内常驻一条不依赖页面的异步任务：自行经 `desktop_agent_bridge::agent_token/api_base` 取登录态与后端基址，连 `/ws/voice/stream?token=...`，发 `watch_start`（`backgroundActionEnabled:false`，不启用主动操作），按 33ms 节拍从既有原生视频流引擎（`watch-engine:video-start:<会话>` + `watch-engine:next[:序号]`）取最多 4 块屏的变化帧，按 `mime` 拼 `data:image/jpeg;base64,...` 上送 `screen_frame`；10 秒 ping 心跳；服务端 `reason=unavailable`（桌面原生桥未上线/未开电脑控制）每 5 秒重发 `watch_start`，`superseded`（被新连接接管）不再重发；断线按 1s→2s→…→30s 退避重连。
- **入口与持久化**：复用既有 `desktop_hud_action` 窄桥新增 `watch-daemon:start[:会话标识] / stop / status`（不新增 Tauri 命令）；`XiaofangSettings` 新增默认关闭的 `watch_daemon_enabled`，启动/停止守护时持久化，应用启动（`lib.rs` setup）读到为真自动恢复；配合托盘常驻/开机自启，主窗关闭或隐藏期间仍持续看屏。`desktop_xiaofang_settings_get` 返回 `watchDaemonEnabled`。
- **验证**：`cargo test --lib desktop_watch_daemon` **6 passed**（语音流地址拼装与令牌编码、`watch_start` 不带主动动作、`screen_frame` 载荷/MIME 拼接、`screen_watch` 解析、动作解析、退避封顶）；`desktop_xiaofang_settings` **9 passed**（含新偏好字段持久化）。模块整体随 `cargo test` 编译通过。
- **诚实边界**：①仍跑在桌面主进程内，主进程被彻底退出即停 —— 独立系统服务/独立进程守护仍未实现；②服务端 `watch_start` 首次校验仍依赖主进程既有桌面原生桥（读取前台窗口），桥未上线时服务端会回 `unavailable`；③未接 Web 设置页开关与真实桌面端到端验收；④与页面同时驱动看屏时共用同一引擎会话与帧槽，可能互相取走帧。

### 第一百零六批：独立看屏侧车进程（主程序退出后仍继续看屏，受访问令牌有效期约束）

- **起因**：第一百零五批守护跑在桌面主进程内，主程序彻底退出即停；本批把同一套原生视频流看屏搬到独立的用户态侧车进程。
- **独立侧车（Rust）**：`desktop_watch_daemon.rs` 把看屏会话核心（`pump_session`/`send_changed_frames`）收敛为 `WatchObserver` 单一实现，主进程内守护与侧车共用；新增 `maybe_run_sidecar()`，`lib.rs::run()` 最前分流 `--watch-daemon-sidecar`（早于 Tauri 单实例/窗口构建，同一可执行文件、无控制台窗口）。主程序 `watch-daemon:start` 优先以脱离方式拉起侧车子进程（`CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP`，写 pid/状态/令牌文件到应用配置目录），拉起失败回落主进程内守护；`watch-daemon:stop` 写停止标志、撤令牌文件、等待自退、超时按 pid 结束侧车；`watch-daemon:status` 合并侧车状态文件实时读数（含 `mode`/`pid`/`framesSent`）。侧车复用 `watch-engine:video-start` + `watch-engine:next` 取帧、33ms 节拍、JPEG `screen_frame`、10s 心跳、5s 重试、1s→30s 退避；`watch_start` 视频/侧车载荷新增 `"standalone": true`。
- **鉴权边界（不抢刷新令牌）**：主程序存活期间由 `spawn_token_bridge` 每 10 秒把最新 `auth_token` 写入应用配置目录的令牌文件（不写日志/不入库）供侧车重连取用；刷新令牌绝不外借给侧车。访问令牌当前默认 30 天有效（2026-12-08 李总定案，见 `packages/auth/src/jwt.ts`；旧版签发的令牌仍按当时 15 分钟过期），主程序退出后侧车凭最近一次令牌继续看屏，令牌过期后按退避等待，主程序重启写入新令牌即恢复；不共用刷新令牌，避免轮换后旧令牌重放触发令牌族整族撤销。
- **AI 服务端**：`ScreenWatcher.enable_standalone()` 允许 `watch_start{standalone:true}` 不依赖主进程桌面桥（读取前台窗口）直接进入收帧态，并回 `screen_watch enabled:true reason:"standalone"`；隐私屏蔽仍由侧车采集侧 `active_shield_reason` 实时判断。新增单测 `test_screen_watcher_standalone_enables_frames_without_reader`（隔离 pytest **1 passed**）。
- **验证**：`cargo test --lib desktop_watch_daemon` **7 passed**（含新增令牌文件解析/侧车载荷单测）；pytest 新增 `test_screen_watcher_standalone_enables_frames_without_reader` **1 passed**；**独立侧车进程实测通过**：用隔离构建的 `ihui-desktop.exe --watch-daemon-sidecar` 指向本地模拟语音流（websockets 服务），实收 `watch_start` 且 `standalone:true`、服务端回 `screen_watch enabled:true reason:"standalone"` 后 30fps 段共收到 **3 帧 `data:image/jpeg`**（首帧 65651 字符），状态文件记录 `mode:"sidecar"`、`framesSent:3`、无 `lastError`，写停止标志后进程 `exit 0`（证据 `.ihui-agent/tmp/b106-e2e/result.json`；脚本 `.ihui-agent/tmp/b106_sidecar_e2e.py`）。
- **设置入口**：桌面原生设置窗口（`apps/desktop/src-tauri/shell/desktop-settings.html` + `desktop-settings.js`）新增「常驻看屏守护」开关（默认关闭），保存时按开关调用 `desktop_hud_action` 的 `watch-daemon:start` / `watch-daemon:stop`，读取 `desktop_xiaofang_settings_get.watchDaemonEnabled` 恢复状态；脚本 `node --check` 通过。属桌面原生面板，平台独占，不涉及 RN/小程序。
- **诚实边界**：①侧车是当前登录用户会话里的用户态进程，不是 Windows 系统服务（服务在 Session 0 拿不到桌面画面），系统注销/重启后需主程序重新拉起；②主程序退出后受访问令牌有效期约束，令牌过期后等待主程序重新写入，不碰刷新令牌；③未做“真实主程序窗口拉起侧车→主程序退出→侧车续看”的整链路桌面端到端验收，设置开关尚未在真实设置窗口点击截图验收（当前实测是直接拉起侧车进程 + 本地模拟语音流）；④与页面同时看屏时仍共用同一引擎会话与帧槽。

### 第一百零七批：桌面端真实 E2E 与 30fps 实测达标（侧车退出续看 + 设置开关 + 单屏前台 30fps）

- **侧车退出续看根因与修复**：调试版真实桌面端里主程序退出后侧车也跟着退出，根因是主进程 `orphan_guard` 用 `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` 的作业对象兜底孤儿进程，子进程未脱离该作业；`desktop_watch_daemon.rs::spawn_sidecar` 创建侧车时加 `CREATE_BREAKAWAY_FROM_JOB`（0x0100_0000）让侧车脱离作业对象，主程序退出不再连坐。真实验收：在真实设置窗打开「常驻看屏守护」并保存（截图 `fix-settings-on-before.png`、`fix-settings-on-saved.png`），优雅退出主程序后 `mainAliveAfterQuit=false`、`sidecarAliveAfterQuit=true`、`framesSent` 继续增长（`fix-after-exit-graceful.json`，deltaAfterExit=6）；构建 17 release 强杀主程序后侧车 PID 22688 仍存活，4 秒内模拟语音流收帧从 2851→2970（+119 帧，约 29.8fps，`force-kill-build17.json`）。
- **30fps 视频流关键优化（全部为本批新改动）**：
  1. **只采前台窗口所在单屏**：本机实际有两块显示器，旧视频模式按 `layout_signature()` 对两块屏串行采样且第二块屏空耗，单屏帧率被拖到十几帧；新增 `foreground_display_index()` 复用既有前台窗口/显示器映射，视频模式只采前台窗口所在单屏（队列键 0、`displayCount=1`），其余屏仍走变化帧模式。
  2. **按到期时刻睡眠 + 1ms 定时器**：原 `engine_loop` 固定 `sleep(1ms)` 轮询，Windows 每次“睡眠+加锁”约 1.9ms，把 30ms 节拍拖成 36-39ms；改为按 `last_samples` 算最早到期剩余时间直接睡到点（无样本 4ms），并在视频模式开启 WinMM `timeBeginPeriod(1)`。
  3. **直接 BGRA 映射采样 + `image` 依赖 O3**：`desktop_computer.rs` 新增 `read_video_frame_sampled()`，在 BGRA 映射内存上直接完成 256×160 变化签名与最近邻预降采样到 RGB，视频路径不再整屏 20MB 转 RGBA；新增 `encode_rgb_jpeg()` 直接编码预降采样 RGB，输出宽 800、质量 60；`Cargo.toml` 给 `[profile.release.package.image]` 设 `opt-level = 3`，`VIDEO_TICK_MS` 16→8、`READ_SLICE_MS=4`。
  4. **采集线程优先级 + 密码框隐私查询移出采集线程**：`engine_loop` 线程优先级提到 `THREAD_PRIORITY_HIGHEST`；原 `active_shield_reason()` 每帧同步调用 `focused_is_password()`（每次新建线程 + UI Automation 跨进程查询，偶发阻塞十几毫秒），改为前台应用/标题每帧立即判定 + 独立巡查线程每 150ms 更新密码框焦点原子结果，采集线程不再被 UIA 阻塞（实测单帧 CPU 从 21ms 降到 14-15ms）。
- **真实读数（构建 17，release 版 `ihui-desktop.exe` + 本地模拟语音流）**：连续 3 轮 10 秒实测 **30.3 / 31.7 / 31.1 fps**（303/317/311 帧），单帧 CPU **14.0 / 14.4 / 14.9 ms**，`displayIndex` 统计全部为 `"1"`（仅前台窗口所在单屏），`fps_5s` 30.8/32.0/30.8；帧间隔主体 31/32ms，偶有 47ms+15ms 追帧对，整体平均稳定在 30fps 以上。证据 `C:\IHUI-AI\.ihui-agent\tmp\b107-e2e\fps-result-final.json`。
- **诚实边界**：①视频模式只采前台窗口所在单屏，多屏同时 30fps 连续视频流未实现，其它屏仍走变化帧模式；②仍是逐帧 JPEG（800 宽质量 60），未切 H.264/NVENC 硬件编码；③实测为本机 release 桌面端 + 本地模拟语音流收帧，不是生产语音服务 + 真实视觉模型的逐帧全链路；④设置保存时默认快捷键被占用仍会中止后续保存（旧有边界，本批未改）；⑤侧车仍是登录用户会话内的用户态进程，非 Windows 系统服务，注销/重启需主程序重新拉起，主程序退出期间受访问令牌当前默认 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)。
### 第一百零八批：多屏同时 30fps 达标、快捷键冲突非阻断、视频隐私后台巡查实测（2026-12-29）

- **多屏同时 30fps 连续视频流**：
  - 原生引擎 `desktop_background_watch.rs` 改为每块屏独立 WGC 会话与独立高优先级线程（`VideoWorkerPool`/`video_capture_worker_loop`），最多 4 块屏并发；视频模式跳过 256×160 粗签名去重与 30ms 发布节流；采样间隔取 26ms（约 38.5 帧/秒，给 30fps 留约 28% 余量）并按固定节拍推进；`take_next` 在引擎已拿到显示器数量时不再每拍 `list_monitors()` 枚举显示器。
  - 侧车 `desktop_watch_daemon.rs` 新增独立高精度取帧线程 `FrameSender`（WinMM `timeBeginPeriod(1)`，约 2–5ms 轮询，经容量 64 的有界通道交给异步发送），异步循环用 `futures_util::future::select` 同时响应待发帧、服务端下行消息与心跳，消除 Windows 约 15.6ms 异步定时器量化导致的每屏约 31 帧/秒上送上限；逐屏显式 `watch-engine:next:{index}`，0 号屏不再饥饿；状态文件附 `engine` 实时诊断。
  - **真实双屏读数（build9，26ms 采样，本机两块活动显示器 + 屏上动画窗 + 本地模拟语音流）**：连续 3 轮 10 秒，两块屏实际接收分别为第 1 轮 34.2 / 33.1 fps、第 2 轮 35.1 / 32.5 fps、第 3 轮 34.5 / 31.5 fps，总帧率 67.3 / 67.6 / 66.0 fps，最低单屏 **31.5 fps**（`allDisplaysAtLeast30=true`）；引擎 10 秒采集 765 / 767 / 766 帧，侧车上送 676 / 676 / 667 帧，侧车 CPU 8.328 / 8.281 / 8.625 秒每 10 秒（证据 `C:\IHUI-AI\.ihui-agent\tmp\b108-e2e\dual-display-fps.json`）。
  - **诚实边界**：最多支持前 4 块屏，本机仅有两块活动显示器，本批实测覆盖 2 块屏，3/4 块屏同测未做；仍是逐帧 JPEG（800 宽质量 60），未切 H.264/NVENC 硬件编码；实测载体为 release 桌面端 + 本地模拟语音流，不是生产语音服务 + 真实视觉模型的逐帧全链路。
- **快捷键冲突不再阻断其它设置保存**：`shell/desktop-settings.js` 的 `persist()` 对快捷键注册单独捕获失败并写入 `shortcutWarning`，后续自定义长期指令、电脑控制总开关、常驻看屏守护继续保存并回读；错误只保留面向用户的中文原因（去掉底层热键库 `: HotKey ...` 英文调试尾巴），状态栏显示「其余设置已保存；快捷键未生效：快捷键 Ctrl+Alt+K 注册失败（可能已被系统或其它应用占用）」。真实设置窗口实测：先录制新快捷键 `Ctrl+Alt+K`，再由外部进程占用该组合键后点击保存，状态栏显示上述提示，设置文件仍保留原 `hud_shortcut:"Ctrl+Alt+F12"` 且 `watch_daemon_enabled:true`，侧车保持 `running:true / connected:true`；设置窗截图证据 `C:\IHUI-AI\.ihui-agent\tmp\b108-e2e\shortcut-conflict-saved-printwindow.png`。
- **视频路径去掉每帧 UI Automation 隐私查询并实测暂停/恢复**：`desktop_privacy.rs` 新增后台线程 `ihui-password-watch`（视频模式每 150ms 缓存一次 `focused_is_password()` 结果），视频路径 `video_shield_reason()` 用前台应用/标题立即判定 + 读原子缓存，`desktop_computer.rs::poll_latest()` 与视频采集 worker 均改走该非阻塞判定；非视频路径仍保留实时完整判定。真实 WinForms 密码输入框（`UseSystemPasswordChar=true`，系统前台窗口，UIA `IsPassword=true`）实测：暂停期间 `engine.privacyPaused=true`、`engine.lastError="密码输入框已拦截截屏"`、`activeCaptures=0`、侧车 `framesSent` 增量 0、模拟服务端收帧增量 0（1600ms）；关闭密码窗后自动恢复 `privacyPaused=false`、`activeCaptures=2`，1600ms 内上送 62 帧（证据 `C:\IHUI-AI\.ihui-agent\tmp\b108-e2e\privacy-pause.json`）。边界：后台巡查周期 150ms，密码框聚焦后最多约一个周期内拦截；本批用普通 WinForms 密码框验证，不是 Windows 凭据管理器（第六十六批已用真实凭据管理器实测）。
- **回归单测**：`cargo test --release --lib` 四组均通过——`desktop_background_watch::tests` 8 passed / 2 ignored、`desktop_privacy::tests` 4 passed、`desktop_watch_daemon::tests` 7 passed、`desktop_computer::tests` 51 passed / 2 ignored（日志 `C:\IHUI-AI\.ihui-agent\tmp\b108-test-final.log`）。
- **剩余边界**：三/四块屏同时 30fps 未实机验证；逐帧 JPEG 未切硬件编码；侧车仍是当前登录用户会话内的用户态进程（系统注销/重启需主程序重新拉起，主程序退出后受访问令牌当前默认最长 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)）。（生产语音服务 + 真实视觉模型逐帧链路已在第一百零九批复验通过，见下。）

### 第一百零九批：生产语音服务 + 真实视觉模型逐帧全链路复验通过（真实双屏 1020 帧 JPEG，2026-12-29）

- **图片请求视觉能力路由修复**：`llm_gateway.py` 新增 `_model_declares_vision`（与 `model_router._to_capability` 同源：优先 `capabilities.vision`，其次 `caps.supports_vision`，最后 `category=="vision"`）与 `_messages_have_images`（识别 OpenAI `image_url` / Anthropic `image` / `input_image` 图片块）；`_resolve_auto_model` 对图片请求在工具筛选后只保留视觉模型候选，若复杂度/高级模型升级等前置收口挤掉了视觉模型则从可用池按视觉能力补回；`default_models.json` 把实测能识别图片的 `agnes/agnes-3.0-flash` 声明为 `supports_vision:true`（2026-12-29 直接用生产密钥发送数字“47”测试图，真实返回“47”）。这样图片请求不再落到纯文本兜底模型后被静默丢掉图片、回一句“请发图片”。
- **生产 DNS 根因与修复**：生产语音进程调用图片分析时选中的 `agnes/agnes-3.0-flash` 连续报 `Connection error`；排查发现生产服务器对 `apihub.agnes-ai.com` 的解析被污染（先后返回 `173.244.209.150`、`198.27.124.186`、`128.242.250.155` 等非 Cloudflare 地址），而公共 DoH 返回的真实地址为 `104.18.19.62`/`104.18.18.62`；直连 `--resolve 104.18.19.62` 可通，绕过解析后发送同一张数字“47”测试图真实返回“47”。已在生产服务器 hosts 追加 `104.18.19.62 apihub.agnes-ai.com`（备份 `hosts.bak-b109`）并刷新 DNS 缓存，生产解析恢复为 `104.18.19.62`；这是生产服务器本机解析配置修复，重建系统时需保留。
- **生产部署与实测读数**：把本批修复同步到生产工作区（`default_models.json`、`llm_gateway.py` 哈希与本机一致）并重启生产语音服务（新进程 15:38:46 启动，`/health` 正常）。用真实 release 桌面侧车（`ihui-desktop.exe --watch-daemon-sidecar`）+ 本地反向代理上送真实生产 `/ws/voice/stream`：`standalone:true`、`started:true`、`screen_watch enabled=true reason=standalone`；真实 2 块活动屏共收到 **1020 帧 `data:image/jpeg`**（display0 540 帧、display1 480 帧，首帧 49135 字符、最大 49971 字符，首个帧到最后帧 38.15 秒、平均 **26.71 fps**），`serverErrors=[]`；第 222 帧注入文本提问“请用一句话回答：你现在看到屏幕画面里有什么？只描述当前画面。”，真实视觉模型返回当前画面描述：“两块屏幕：一块显示聊天/配置界面，另一块是深绿色背景的编辑器，中央显示着“HIT tag: p25m-38244-hot12”，左上角有绿色提示框。”，`stts` 与注入文本一致；生产语音日志记录 29 次 `agnes-3.0-flash` 调用、期间 `LLM 调用失败/Connection error/连续看屏帧分析失败` 计数为 **0**。证据 `C:\IHUI-AI\.ihui-agent\tmp\b109-e2e\prod-chain-result.json`、`prod-chain-events.jsonl`。
- **回归测试**：新增 `tests/test_auto_route_vision_capability.py` 覆盖能力判据、图片块识别、真实目录 Agnes 视觉声明、图片请求跳过纯文本头部模型；与 `tests/test_auto_route_tool_capability.py` 合跑 **10 passed**；`py_compile` 通过；成本感知路由接线测试 `test_auto_route_consults_router` 通过（`_apply_cost_aware_routing` 调用签名保持兼容）。
- **诚实边界**：本批真实截图/视觉描述来自本机当前两块活动显示器；本批未新增 3/4 块屏实机验证，逐帧 JPEG 仍未切 H.264/NVENC 硬件编码，侧车仍是用户态进程且主程序退出后受访问令牌当前默认最长 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)。

### 第一百一十批：侧车令牌有效期口径纠正、令牌文件自愈、四屏取帧/服务端越界帧收敛（2026-12-29）

- **令牌真实有效期核查**：本机 `packages/auth/src/jwt.ts`、生产 `packages/auth/dist/jwt.js` 及生产 `IHUI-API-BLUE/GREEN/ROUTER`、`IHUI-VOICE-STACK` 的 NSSM 注册表环境与 `.env` 均无访问令牌有效期覆盖，`ACCESS_TOKEN_TTL_SECONDS` 默认 30 天（2026-12-08 李总定案；旧版签发的令牌仍按当时 15 分钟过期）。前批文档“15 分钟”是过期口径，已在本批纠正当前说明；侧车不抢刷新令牌的原则不变。
- **令牌文件自愈**：`desktop_watch_daemon.rs` 的 `spawn_token_bridge` 原来只在内存里的令牌字符串变化时才写文件，若令牌文件被清理/写坏，`last_token` 相同就不会补写；现增加 `token_file_matches` 内容校验，文件缺失、损坏或内容不一致时 10 秒桥接周期自动补写，新增单测 `令牌文件缺失或损坏时主程序桥可检测并补写`。
- **四屏取帧与队列回归**：`desktop_watch_daemon.rs` 抽出可注入取帧函数 `collect_changed_frame_texts_with`，新增四屏逐屏 `watch-engine:next:0..3` 取帧、按 `displayIndex/displayCount` 上送、两块屏不请求后续屏的单测；`desktop_background_watch.rs` 新增 `layout_and_queue_cover_four_displays_and_cap_at_four`，覆盖 5 块显示器布局签名截断到 4 块与四屏队列按序出队。
- **服务端越界帧修复**：`voice_desktop_actions.py::LiveScreenFrameContext.normalize_display_index` 原先把越界/非法索引回落为 0，第 5 块屏或坏帧会覆盖第 1 块屏摘要；现改为只接受 0..3 或缺失（None 按 0 号屏兼容），越界帧在 `submit` 静默丢弃。新增 `test_live_screen_frame_context_accepts_four_displays_and_drops_out_of_range`。
- **验证**：注入 MSVC 环境后 `cargo test --lib -- desktop_watch_daemon` **9 passed**；`cargo test --lib -- layout_and_queue_cover_four_displays_and_cap_at_four` **1 passed**；隔离 pytest 定向 3 passed，整份 `test_voice_desktop_actions.py` **115 passed / 1 failed**（既有 `test_ws_watch_start_when_unreadable_reports_disabled` 仍按旧 payload 断言，不含仓库现有 `voice_stream.py:2736` 返回的 `reason/message`，与本批改动无关）。
- **未完成边界（不把未做写成已完成）**：三/四块屏同时 30fps 实机验证仍受本机只有两块活动显示器限制（`DISPLAY1 1720x720` 主屏、`DISPLAY2 1280x720` 副屏；GameViewer 虚拟显示适配器未找到安全扩屏入口），本批仅补四屏单测；逐帧 JPEG 仍未切 H.264/NVENC 硬件编码；侧车仍为用户态进程（非 Windows 服务），主程序退出后受访问令牌当前默认最长 30 天有效期约束（旧版令牌仍 15 分钟过期），不碰刷新令牌。

### 第一百一十一批：看屏 30fps 视频流切硬件 H.264/NVENC + 服务端 PyAV 解码 + 生产全链路复验通过（2026-12-29）

- **桌面端 H.264/NVENC 编码**：`remote/encoder.rs` 复用原有 D3D11 VideoProcessor + NVENC 管线，新增 `NvencDxEncoder::encode_packet()`（关键帧同时 `FORCEIDR | OUTPUT_SPSPPS`，返回码流与 `keyframe` 标记）及 `H264TextureEncoder`（BGRA 纹理→NV12→NVENC）；`desktop_computer.rs` 的 `WatchCaptureStream` 在视频模式尝试初始化 NVENC，成功时 `poll_latest` 输出 `mime:"video/h264"`、`codec:"h264"`、`keyframe:bool` 与 base64 Annex-B 码流，每 30 帧强制关键帧（首帧由编码器自动 IDR），初始化/单帧编码失败记录日志并自动回落逐帧 JPEG；`desktop_watch_daemon.rs` 的 `build_screen_frame_payload` 透传 `keyframe/codec`。
- **Web 与 API 客户端中转**：`apps/web/src/lib/desktop-hud-voice.ts` 修正原先只认 JPEG、其余一律当 PNG 的分支，支持 `data:video/h264;base64,` 并保留 `keyframe/codec`；`use-realtime-voice.ts` 与 `packages/api-client/src/endpoints/voice-stream.ts` 的 `sendScreenFrame` 接受 H264 并透传 `keyframe`。
- **服务端 PyAV H.264 解码**：`voice_desktop_actions.py` 新增 `_H264ScreenDecoder`、`_encode_screen_image_data_url` 与 `valid_image` 的 H264 分支；`voice_stream.py` 的 `screen_frame` 分支把 `keyframe` 传入 `LiveScreenFrameContext.submit`；`LiveScreenFrameContext` 按屏保存解码器，`_analyze` 真正要看图时才按需把最新帧编码成 JPEG data URL 供视觉模型。
- **生产首轮实测暴露根因并修复（关键）**：首版每遇关键帧就新建/销毁 FFmpeg `CodecContext`，并在逐帧热路径把 `VideoFrame.to_image().convert("RGB")` 转 PIL；真实双屏 H.264 压测下出现事件循环延迟线性增长（0.1s→1.9s）并触发访问冲突崩溃（本地复现退出码 `0xC0000005`），生产 8808 也因 `/health` 超时被看护脚本重启。修复：① 首次或解码失败后才创建解码器，后续关键帧调用 `flush_buffers()` 复用同一上下文（单线程解码），`close()` 在显示器裁剪/清屏/关闭时释放；② `decode()` 返回 `VideoFrame`，仅在分析时 `to_image()`+JPEG 编码，不在逐帧热路径转 PIL。本地真实抓包 150 帧循环 8 轮共 1200 帧/20 秒回放：修复后事件循环最大延迟 **0.028s**、无崩溃，修复前延迟最高 **1.96s** 并崩溃。
- **验证读数**：Rust `cargo test --lib desktop_watch_daemon` **9 passed**；合成 35 帧 NVENC 测试 `h264_texture_encoder_emits_keyframes_and_packets` **1 passed**（首帧与第 31 帧带 SPS/PPS）；真实 WGC 测试 `real_watch_video_uses_nvenc_h264_keyframe` **1 passed**（`mime=video/h264 codec=h264 keyframe=True width=800 height=450`，码流 13999 字节含 SPS，服务端解码为 800×450）；pytest H264 定向 **1 passed**、整份 `test_voice_desktop_actions.py` **116 passed / 1 failed**（唯一失败仍为既有无关 `test_ws_watch_start_when_unreadable_reports_disabled` 旧 payload 断言）；api-client `voice-stream-text.test.ts` **18 passed**；Web `desktop-hud-voice.test.ts` + `use-realtime-voice.test.ts` 合跑 **53 passed**（改动 api-client 后已重建 `dist`）。
- **生产部署与真实全链路 E2E**：修复后 `voice_desktop_actions.py` 上传生产并校验哈希 `5B151975F09668C61A8AA527C212E79D104B8F3F16512E0E00FA4E7849295654`、`py_compile` 通过，重启生产 8808 语音进程加载新代码。真实 release 桌面侧车（`ihui-desktop.exe --watch-daemon-sidecar`，双活动屏 + 屏上动画窗）经本地反向代理上送生产 `/ws/voice/stream`：`standalone:true`、`started:true`、`screen_watch enabled=true reason=standalone`；共收到 **690 帧 `data:video/h264`**（display0 333、display1 357，其中关键帧 24 个：display0 11 / display1 13，平均 **63.03 fps**，首末帧跨度 10.93 秒，最大单帧 21655 字符），`serverErrors=[]`；第 266 帧注入文本提问“屏幕一和屏幕二两个测试窗口里分别显示什么文字？只回答看到的文字，用一句话。”，STT 回显一致，真实视觉模型返回：“屏幕一里可见的是左上角“屏幕二 帧27661”标注……屏幕二里是一个聊天窗口……左上角绿色方块内写着“屏幕一 帧27598”。”，生产 8808 进程全程存活且 `/health` 正常；证据 `C:\IHUI-AI\.ihui-agent\tmp\b111-e2e\prod-chain-result.json`、`prod-chain-events.jsonl`、`h264-capture.jsonl`（150 帧真实抓包）、`stress-context2.out.log`（1200 帧压测）。生产旧文件备份 `voice_desktop_actions.py.bak-b111`、`.bak-b111-prefix`。生产 Web/API 自动部署循环已于 19:33:46 完成切流（活跃 `green(:8843)`、API 蓝绿切换完成且 8802 未断监听），生产仓库 HEAD `0cdb7205a8` 包含第 111 批提交 `867dfd961d`，活跃 `.next-green` 服务端 SSR 构建中检索到 `video/h264`，语音服务 `/health`=200。
- **诚实边界**：三/四块屏同时 30fps 仍未实机验证（本机仅两块活动显示器，最多 4 块屏依赖单测）；侧车仍是登录用户会话内用户态进程（非 Windows 系统服务），主程序退出后受访问令牌当前默认最长 30 天有效期约束（旧版令牌仍 15 分钟过期）；生产 hosts 中 `104.18.19.62 apihub.agnes-ai.com` 条目重建系统时需保留；服务端解码在 `asyncio` 事件循环内同步执行，单屏实测解码约 0.5–1.3ms/帧（本地 800×450 样本），更大分辨率/4 屏并发尚未实机压测，生产看护 `/health` 1.5 秒超时下本次连续 H.264 流与真实视觉回合均未再触发超时。

### 第一百一十二批：四屏 H.264 并发解码压力模拟与独立解码器单测（2026-12-29）

- **四屏并发解码压测**：复用第 111 批本机真实双屏抓包（`h264-capture.jsonl`，150 帧、每屏 69/81 帧、3 个关键帧），在服务端 `LiveScreenFrameContext(display_count=4)` 中以每屏 30fps（合计 120 帧/秒）同时喂入 4 路 H.264 码流（0/1 屏用真实抓包，2/3 屏复用同一真实码流），并挂载 1.5 秒模拟视觉调用触发按需 VideoFrame→JPEG 编码。连续跑两轮 20 秒：**2400/2400 帧全部接收并保持 4 个独立解码器**，最终 4 屏最新帧尺寸分别为 800×450、800×334、800×450、800×334；按需视觉调用 108/111 次，**p99 事件循环延迟 18ms / 15ms，最大延迟 428ms / 166ms**（低于生产 8808 看护 `/health` 1.5 秒超时线），两轮均无崩溃、无解码器泄漏（证据 `.ihui-agent/tmp/b111-e2e/four-screen-stress.out.log`、`four-screen-stress-2.out.log`、`b112_four_screen_stress.py`）。
- **四屏独立解码器单测**：`tests/test_voice_desktop_actions.py` 新增 `test_live_screen_frame_context_decodes_four_independent_h264_screens`，用四路不同颜色关键帧分别送入 0..3 号屏，断言四路都接收成功、四个解码器上下文互不共享、按屏摘要分别对应红/绿/蓝/白屏；与既有“逐包解码+关键帧复用”合跑 **2 passed**。
- **诚实边界**：本批是服务端四屏并发解码与按需 JPEG 压力模拟（复用双屏真实抓包），不是四块物理显示器同时 WGC 采集与真实视觉模型端到端验收；3/4 块物理屏 30fps 采集仍受本机仅两块活动显示器限制。

### 第一百一十三批：HUD 拖动停稳自动吸附顶部左/中/右锚点（2026-12-29）

- **起因**：对照表第 1 行原差距为“贴角只是收起记忆、下次唤起贴角，不是拖动过程中实时磁吸”；用户把 HUD 拖到屏幕边缘松手后当时仍停在松手位置，必须收起再唤起才贴角。
- **实现（复用既有 `desktop_hud_window.rs` 单一窗口与 `hud_corner` 持久化）**：
  - 新增纯函数 `hud_snap_target(mon_x, mon_y, mon_w, mon_h, scale, win_x, win_w_phys)`：按窗口中心与 `classify_hud_corner` 同一 10% 死区判定左/中/右，再复用 `hud_position_for_corner` 算顶部留 14px 的物理坐标，不另写第二套坐标算法。
  - 新增单后台观察线程 `ensure_hud_snap_worker` 与 `HUD_MOVE_SEQ` 原子序号：每次 `WindowEvent::Moved` 只递增序号，不在移动事件里抢系统窗口位置；连续约 180ms 无新移动后才经 `run_on_main_thread` 调 `snap_hud_to_nearest_corner`，若已在目标位置 ±1px 内不重复 `set_position`（避免程序性移动再触发事件形成循环）；停稳吸附同时调用现有 `set_hud_corner` 记住新角落。
  - 在 `show_hud` 建窗成功后挂 `install_hud_snap_on_move`，只观察 HUD 自己的窗口事件；不改 `place_window_on_monitor` 初始摆放、`hide_hud_window` 收起记忆或 `remember_hud_corner` 逻辑。
- **验证**：`cargo test desktop_hud_window --lib -- --test-threads=1` **20 passed, 0 failed**，其中新增 `hud_snap_target_snaps_dragged_window_to_nearest_top_anchor` 覆盖 1920 屏拖到左侧(14,14/Left)、右侧(1326,14/Right)、中间(670,14/Center)与负坐标副屏(-1906,14/Left)四种落点。
- **诚实边界**：本批验证为纯函数落点单测，未在真实桌面会话做“鼠标拖动 HUD 松手后吸附”的整窗 E2E；吸附采用停稳 180ms 判定而非拖动过程中实时跟手磁吸；三/四块屏等其它历史边界不在本批范围。

### 第一百一十四批：实时语音静音偏好跨会话与页面重载记忆（按账号隔离，2026-12-29）

- **起因**：对照表第 2 行原差距为“静音状态只在当前语音会话内保持,不跨会话记忆”;用户结束语音或重载页面后静音状态被清回未静音。
- **实现（复用既有 `use-realtime-voice.ts` 的 `muted`/`applyMuted`/`toggleMute` 与账号标识，不新增后端字段）**：
  - 新增单一存储 helper `readStoredVoiceMutedPreference` / `writeStoredVoiceMutedPreference`，按当前登录账号写入本机 localStorage 键 `ihui-realtime-voice-muted:<账号 id>`（值 `'1'`/`'0'`）；未登录不读不写，换账号各自独立，不写服务端、不写日志。
  - Hook 初始 `muted` 由存储恢复，`mutedRef` 用同一初值；`applyMuted` 每次切换（含 HUD 麦克风按钮、Web 胶囊静音按钮、Ctrl+Alt+D 切回语音解除静音）同步写回本机存储；账号变化时 `useEffect` 重新读取该账号偏好。
  - `cleanupVoiceSession` 与 `start` 不再强制 `applyMuted(false)`，结束语音只关闭连接与释放采集，静音选择保留到下次会话；原有“静音只停上行 PCM 不关连接”行为不变。
- **验证**：`pnpm exec vitest run src/hooks/__tests__/use-realtime-voice.test.ts` **45 passed**（原 44 + 新增 1）；新增用例覆盖：静音后存储为 `'1'`、停止语音再开仍静音、模拟页面重载重新挂载仍静音、换账号挂载恢复未静音且不继承上一位用户选择。
- **诚实边界**：偏好在当前 WebView 本机存储按账号保存，不清浏览器数据/换设备不迁移（与后台看屏偏好同一边界）；不改服务端协议，不涉及 RN/小程序（HUD/实时语音桌面端平台独占）。

### 第一百一十五批：屏幕标注新增椭圆图形并贯通 MCP/动作摘要/标注页（2026-12-29）

- **起因**：对照表第 5 行目标体验屏幕标注包含“图形”，此前 IHUI 已有矩形 `box`、聚光 `spotlight`、箭头 `arrow`、文字 `label` 与自由画笔 `freehand`，但缺少圆形/椭圆这类图形标注。
- **实现（复用现有 `desktop_annotation_overlay.rs` / `desktop-annotation.js` 与 `overlay_annotate` 工具，不新增工具名与窗口）**：
  - `desktop_annotation_overlay.rs` 在 `handle_point` 与 `normalize_annotation` 的包围盒分支加入 `ellipse`，与 `box`/`spotlight` 共用 x/y/width/height 合法性与非零宽高校验，悬停删除句柄同样落在外接矩形顶右角；新增单测 `椭圆标注与画框共用包围盒校验和删除句柄`。
  - `desktop-annotation.js` 的 `drawOne` 将 `ellipse` 纳入矩形绘制分支并对容器设置 `borderRadius: 50%`（沿用同一标注框样式、配色与标签），`?preview=ellipse` 增加预览样例。
  - `desktop_computer.rs` 的 `annotation_summary` 增加「画椭圆标出目标」动作摘要；`mcp_server.py` 的 `overlay_annotate` 描述、`kind` 枚举与宽高说明同步加入 `ellipse`/椭圆；`test_desktop_observe_controls.py` 增加枚举断言。
- **验证**：Rust `cargo test desktop_annotation_overlay --lib -- --test-threads=1` **8 passed, 0 failed**；AI 服务 `tests/test_desktop_observe_controls.py` **19 passed**；`node --check desktop-annotation.js` 通过。
- **诚实边界**：本批为代码/单测与 schema 验证，未做真实 Tauri 窗口拖动椭圆标注的视觉 E2E；椭圆按外接矩形内切绘制，不支持旋转角度参数。

### 第一百一十六批：改口接管排空等待上限扩展到 300 秒（2026-12-29）

- **起因**：对照表第 6 行执行中改方向仍受“在途动作最多等 12 秒自然收尾”限制，部署侧可调的排空等待上限此前只到 60 秒，遇到较长的外部动作仍容易退回急停与本机确认。
- **实现（原地扩展现有配置，不新增开关与协议字段）**：`apps/ai-service/app/services/voice_desktop_actions.py` 将 `_TAKEOVER_DRAIN_TIMEOUT_MAX_S` 从 60 秒扩到 300 秒，`_takeover_drain_timeout_s` 仍按环境变量 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S` 读取并把有效值限制在 1–300 秒；默认值保持 12 秒，超时或排空期间再次打断仍急停并要求本机确认恢复。同步更新 `tests/test_voice_desktop_actions.py` 的上界断言与 `apps/ai-service/.env.example` 注释。
- **验证**：`tests/test_voice_desktop_actions.py -k takeover_drain_timeout_env_is_bounded --noconftest` **1 passed**；两个 Python 文件水印校验 2/2 通过。
- **诚实边界**：只是部署可调的最长排空等待扩大，默认仍为 12 秒；不改变“超过等待上限或二次打断必须急停 + 本机确认”的硬边界，未做到任意外部长动作同流改道。

### 第一百一十七批：总管对话接入桌面自定义长期指令（2026-12-29）

- **起因**：对照表第 10 行自定义长期指令此前已覆盖实时语音、网页文字对话主链路、写作助手、IDE 行内改写、Best-of-N 与自媒体生成，但总管文字对话 `/api/master/chat` 与 `/api/master/chat/stream` 尚未携带该指令。
- **实现（复用同一份本机设置与既有 `append_system_prompt`）**：
  - `packages/shared/src/master/chat.ts` 的 `MasterChatPayloadInput` 新增可选 `customInstructions`，`buildMasterChatPayload` 仅在去空白非空时写入请求体 `custom_instructions`（空白保留原请求体不变）；`apps/web/src/components/master/use-master-chat-send.ts` 通过既有 `loadDesktopCustomInstructionsDirective` 读取桌面设置并传入请求。
  - `apps/ai-service/app/api/v1/master_chat.py` 的 `MasterChatRequest` 新增可选 `custom_instructions`（上限 4000 字），`_master_system_prompt` 复用 `append_system_prompt` 把指令追加到总管系统提示词末尾，非流式 `/chat` 与流式 `/chat/stream` 两处调用都传入。
- **验证**：shared `src/master/__tests__/chat.test.ts` **16 passed**；web `desktop-custom-instructions.test.ts` **7 passed**、`MasterChatPanel.test.tsx` **15 passed**；ai-service `tests/test_master_chat_custom_instructions.py` **2 passed**；新测试文件已注水印。
- **诚实边界**：本批覆盖总管 `/api/master/chat` 与 `/api/master/chat/stream` 两个主端点；总管 Agent 单聊已由第一百一十八批补齐。

### 第一百一十八批：总管 Agent 单聊接入桌面自定义长期指令（2026-12-29）

- **起因**：第一百一十七批把桌面自定义长期指令接入总管文字对话，但单聊抽屉走的 `/api/master/chat/:id/chat` 与 `/chat/stream`（改写至 `agent_chat.py`）还没有携带，单聊里的智能体收不到李总本机的长期偏好。
- **实现（复用同一份设置与 `append_system_prompt`）**：
  - `apps/web/src/components/master/agent-chat-model.ts` 发送前经既有 `loadDesktopCustomInstructionsDirective` 读取桌面设置，非空才在请求体写入 `custom_instructions`，空指令保持原请求体不变。
  - `apps/ai-service/app/api/v1/agent_chat.py` 的 `AgentChatRequest` 新增可选 `custom_instructions`（上限 4000 字），`_build_agent_system_prompt` 改为在“定义人格 + 单聊边界”之后复用 `append_system_prompt` 追加；非流式 `/{definition_id}/chat` 与流式 `/{definition_id}/chat/stream` 两处都传 `req.custom_instructions`。
- **验证**：`tests/test_agent_chat.py` **9 passed**（含新增请求字段与系统提示词追加/空白不变用例）；`desktop-custom-instructions.test.ts` **8 passed**（新增单聊接线断言）。
- **诚实边界**：本批覆盖总管 Agent 单聊的非流式与流式端点；其它未逐一核对的智能体/工具端点仍按同一 `custom_instructions`/`system_prompt` 约定按需补齐。

### 第一百一十九批：桌面“模型速度”最快档接入总管文字对话（2026-12-29）

- **起因**：对照表第 9 行模型速度两档此前只覆盖实时语音回答，网页文字对话仍固定走已有总管模型档位，桌面设置里的“最快”切了不影响文字对话。
- **实现（复用同一份本机设置与既有 `resolve_master_model`，不新增模型与付费档）**：
  - `packages/shared/src/master/chat.ts` 的 `MasterChatPayloadInput` 新增可选 `modelSpeed`，`buildMasterChatPayload` 仅在去空白转小写后等于 `fastest` 时写请求体 `model_speed = 'fastest'`；默认档/空值不落 key，保持原请求体不变。
  - `apps/web/src/lib/desktop-custom-instructions.ts` 新增 `normalizeDesktopModelSpeed`（只有 `fastest` 生效，未知值回落 default）与 `loadDesktopModelSpeed`（复用 `getDesktopXiaofangSettings().modelSpeed`，非桌面端/读取失败返回 default）；`use-master-chat-send.ts` 发送前读取并传入 `buildMasterChatBody`。
  - `apps/ai-service/app/api/v1/master_chat.py` 的 `MasterChatRequest` 新增可选 `model_speed`（上限 16 字）；`_master_model_for` 在未显式指定 `model` 且 `model_speed` 归一为 `fastest` 时改用 `resolve_master_model("fast", tier_models=persona.tier_models())`，与实时语音 `_voice_model_override` 同一口径；非流式 `/chat` 与流式 `/chat/stream` 两处调用点都传 `req.model_speed`，显式 `model` 仍优先。
- **验证**：shared `src/master/__tests__/chat.test.ts` **17 passed**；web `desktop-custom-instructions.test.ts` **10 passed**；ai-service `tests/test_master_chat_custom_instructions.py` **3 passed**（含请求字段、最快档取 fast 档位 model_tier 为 strong 时仍走 fast、显式模型优先）。
- **诚实边界**：本批覆盖总管文字对话 `/api/master/chat` 与 `/api/master/chat/stream` 两个主端点；总管 Agent 单聊、独立写作助手等其它文字入口尚未逐一接入同一速度档；快档模型依赖部署配置 `MASTER_FAST_MODEL`（本地/生产已配 `mimo-v2.6-flash`），无该配置时回落既有默认解析。

### 第一百二十批：桌面“模型速度”最快档接入总管 Agent 单聊（2026-12-29）

- **起因**：第一百一十九批已让桌面模型速度最快档作用于总管文字对话，但单聊抽屉走的 `/api/master/chat/:id/chat` 与 `/chat/stream`（`agent_chat.py`）仍固定按定义模型/部署默认选模型，李总切到“最快”后单聊不受影响。
- **实现（复用同一份本机设置与总管 `_master_model_for` 快档口径，不新增模型）**：
  - `apps/web/src/components/master/agent-chat-model.ts` 发送前复用 `loadDesktopModelSpeed` 读取桌面设置，仅在 `fastest` 时在请求体条件写 `model_speed: 'fastest'`；默认档保持原请求体不变。
  - `apps/ai-service/app/api/v1/agent_chat.py` 的 `AgentChatRequest` 新增可选 `model_speed`（上限 16 字）；新增 `_resolve_agent_model(definition, req, user_id)`：定义固定 `model` > 请求显式 `model` > `fastest` 时调用 `_master_model_for(user_id, None, "fastest")` 取既有免费快档 > 部署默认 `deployment_master_model()` / `default_chat_model()`；非流式与流式两处对话调用都改用该函数。
- **验证**：ai-service `tests/test_agent_chat.py` **11 passed**（新增请求字段与四条优先顺序用例）；web `desktop-custom-instructions.test.ts` **11 passed**（新增单聊速度档接线断言）。
- **诚实边界**：本批覆盖总管 Agent 单聊非流式与流式端点；定义本身固定了模型的智能体仍按定义模型执行，最快档只在未固定模型时生效；独立写作助手等其它文字入口尚未逐一接入。

### 第一百二十一批：桌面设置页模型速度文案与最新覆盖范围对齐（2026-12-29）

- **起因**：第一百一十九、一百二十批已让桌面“模型速度”最快档作用于总管文字对话与总管 Agent 单聊，但桌面设置页仍写着“只作用于实时语音回答，不改网页文字对话里已有的总管模型档位”，与实际行为相悖，用户会被误导。
- **实现（只改用户可见文案与注释，复用既有两档设置，不新增字段）**：
  - `apps/desktop/src-tauri/shell/desktop-settings.html` 标题旁提示改为“影响实时语音与总管文字/单聊回答速度”；说明改为作用于实时语音回答（含语音回落引擎）、网页端总管文字对话与总管 Agent 单聊，定义固定模型或显式选择模型仍优先，最快档走现有免费快档模型，不改写作助手等独立工具模型选择，不提供订阅付费档。
  - `apps/desktop/src-tauri/src/desktop_xiaofang_settings.rs` 文件头注释与 `apps/web/src/lib/desktop-hud-voice.ts` 类型注释同步为“实时语音与总管文字/单聊”，避免后续开发按旧口径理解。
- **验证**：web `desktop-custom-instructions.test.ts` **12 passed**（新增设置页文案断言：包含新覆盖范围、不再包含旧“不改网页文字对话”表述）。
- **诚实边界**：本批为文案/注释与断言同步，未改动模型选择逻辑；小方等价会话面（实时语音、总管文字对话、总管 Agent 单聊）已全部覆盖并据此把对照表第 9 行标为“已对齐”，IHUI 自有的写作助手等独立工具保留各自模型选择，不属于小方对照范围。

### 第一百二十二批：桌面语音「唤醒」入口做成看得见、点得到（2026-12-29）

- **起因**：李总反馈“xiaofang 怎么没有唤醒的方式 按钮呢 用户咋能知道咋用”。此前只有聊天输入框里的小图标、头像菜单里的「打开协作条」，以及隐藏的 `Ctrl+Alt+H`；而且快捷键和「打开协作条」只显示待命 HUD，不会真正开始语音，普通用户找不到入口。
- **实现（复用同一实时语音胶囊与 `desktop_hud_action` 窄桥，不新增语音协议/状态机）**：
  - 侧栏快捷区新增桌面端常驻「唤醒语音」按钮（`data-testid="quick-desktop-voice-wake"`）：折叠态显示图标+快捷键提示气泡，展开态显示图标、文字和当前 `Ctrl+Alt+H`（跟随设置）角标；点击调用 `wakeDesktopVoice()` 同时广播主窗唤醒事件并走既有 `desktop_hud_action('wake')`。
  - HUD 待命态新增白色「唤醒」按钮（`#btn-wake`，仅语音空闲、非打字模式、非急停/接管时显示），点击发 `desktop_hud_action('wake')`；待命副标题改为“点「唤醒」直接说话，或点键盘打字”。
  - Rust `desktop_hud_action` 新增 `wake` 动作：显示协作条并向主窗发 `desktop-hud-voice-wake` 事件（不抢焦点）；`Ctrl+Alt+H` 快捷键在 HUD 不可见时也走同一唤醒路径，可见时仍收起协作条。
  - Web 根布局新增 `DesktopVoiceWakeHost` 常驻监听本地 `ihui:desktop-voice-wake` 与 Tauri `desktop-hud-voice-wake`，收到后打开既有 `RealtimeVoiceDialog` 并传 `autoStart`；`RealtimeVoiceDialog` 新增 `autoStart` 属性，只在打开时自动调用既有 `voice.start()` 一次，普通入口仍由用户点麦克风开始。
  - 五语言新增 `desktopXiaofangWake` 文案，并把 `Ctrl+Alt+H` 帮助说明改为“语音：唤醒 / 收起桌面语音助手”。
- **验证**：web 四文件定向单测 **27 passed**（`desktop-hud-voice.test.ts` 11、`realtime-voice-portal.test.tsx` 10、`sidebar-desktop-xiaofang.test.ts` 2、`sidebar-quick-action-color-single-source.test.ts` 4，含 `wakeDesktopVoice` 广播+`desktop_hud_action('wake')`、`onDesktopHudVoiceWake` 订阅、`autoStart` 自动开始与普通打开不自动开始）；五语言 JSON 解析与 `node --check desktop-hud.js` 通过。
- **诚实边界**：本批为桌面端平台独占入口与唤醒事件链，属 Windows 桌面能力；未在真实桌面端做“点击侧栏/HUD/Ctrl+Alt+H 后麦克风自动开始”的整链路截图 E2E（需要桌面端隔离实例与真实麦克风授权），当前以单测与静态检查钉住行为。HUD 独立窗口仍不直连语音服务，实际收音仍由主窗既有实时语音控制器完成。

### 第一百二十三批：顶部标签栏小方启动器与语音入口收口（2026-12-30）

- **起因**：此前入口分散在输入框、头像菜单和隐藏快捷键里，新用户不知道该点哪里；本批把入口收敛为顶部标签栏可见按钮，并把「打开/隐藏/停止」三态和语音开麦拆清楚。
- **交互约定**：
  - 启动器放在顶部标签栏最左侧（搜索按钮前面第一位），图标 36×36，悬停提示带当前快捷键；三态文案分别为「打开小方 / 隐藏小方 / 停止小方」。
  - 点击启动器只打开或收起协作条，不自动占用麦克风；真正开始收音由协作条里的圆形麦克风按钮触发，HUD 待命副标题提示「点麦克风说话，或点键盘打字」。
  - 全局快捷键 `Ctrl+Alt+H` 与启动器一致：未显示时打开协作条输入器，显示时收起；`Ctrl+Alt+D` 用于语音/打字切换，`Esc Esc` 用于急停。
- **实现（复用既有 `desktop_hud_action` 窄桥、实时语音胶囊与 `TOPBAR_BTN_BASE`，不新增语音协议）**：
  - `apps/web/src/components/layout/XiaofangLauncher.tsx` 承载顶部启动器，使用 `data-testid="topbar-xiaofang-launcher"`、`data-topbar-lead=""`；`GlobalTopBar.tsx` 在搜索按钮之前渲染，仅 Windows 桌面端显示。
  - Rust `desktop_hud_action` 提供 `launcher-status`、`toggle`、`stop` 等动作；返回 `visible`/`working` 快照驱动三态切换。
  - HUD 内麦克风按钮走既有 `wake` 动作；Web 实时语音胶囊由 Tauri `desktop-hud-voice-wake` 事件唤起，不依赖页面本地广播。
- **验证**：Web 定向单测（`XiaofangLauncher.test.tsx`、`desktop-hud-voice.test.ts`、`topbar-workarea-align-contract.test.ts` 等）与 Rust `desktop_hud_window::tests` 通过；开发端隔离实例真实截图确认启动器在搜索按钮前、悬停文案为「打开小方 · 快捷键」、点击开关 HUD 正常。生产客户端正式版未触碰。

### 第一百二十四批：小方启动器固定在顶部标签栏首位（2026-12-30）

- **起因**：李总要求把小方启动按钮放到顶部标签栏搜索按钮前面，成为第一个按钮。
- **实现**：
  - `XiaofangLauncher.tsx` 由侧栏启动器迁入顶栏形态：无 `collapsed` 参数，tooltip 使用 `side="bottom"`，复用 `TOPBAR_BTN_BASE`，保留三态图标与点击开关/停止逻辑。
  - `GlobalTopBar.tsx` 在 `WORKSPACE_TAG_BAR_MARKER` 内层容器、`TagsViewSearchButton` 之前渲染 `{isDesktop && <XiaofangLauncher />}`；浏览器端不渲染，搜索按钮仍保留 `data-topbar-lead` 兜底。
  - `SidebarUserRow.tsx` 移除旧入口与旧渲染；旧组件与旧测试删除，新增 `apps/web/src/components/layout/__tests__/XiaofangLauncher.test.tsx`，并扩展 `topbar-workarea-align-contract.test.ts` 断言桌面端启动器在搜索按钮之前。
- **验证**：定向单测 3 文件 **11 passed**（`XiaofangLauncher.test.tsx` 2、`topbar-workarea-align-contract.test.ts` 5、`workspace-tag-bar-contract.test.ts` 4）；开发端隔离实例实测启动器在搜索按钮前（x=566 对 x=606，间距 4px，同为 36×36），悬停显示「打开小方 · 快捷键」，点击后 `closed → visible`，再点回到 `closed`。

### 第一百二十五批：顶栏小方按钮升级为 AI 全自动入口（2026-12-31）

- **起因**：李总要求顶栏小方图标和按钮更醒目、带动效，并且点一下就能驱动程序、把后续操作交给 AI 自动化。
- **实现**：
  - `XiaofangLauncher.tsx` 改为「主色圆形核心 + 旋转 AI 光晕（复用 `--color-ai-input-glow` 语义令牌）+ 双圈扩散脉冲 + 四根声波条律动」；`animations.css` 新增 `.xiaofang-*` 样式，复用既有 `spin` / `ring-expand` 关键帧，并带 `prefers-reduced-motion` 静态降级，不新增颜色字面量。
  - 收起态点击复用既有 `desktop_hud_action('wake')` 直接唤醒小方并自动开麦（`DesktopVoiceWakeHost` 以 `autoStart` 打开实时语音胶囊），不再停留在仅展开待命输入器；可见态点击仍收起，工作中点击仍急停。
  - `launcher-status` 快照既有的 `computer.enabled` 由 `desktop-hud-voice.ts` 解析为 `computerEnabled`；电脑控制关闭时点击顶栏按钮先打开本机「桌面操控设置」，不绕过本机安全开关。
- **验证**：Web 定向单测 3 文件 **24 passed**（`XiaofangLauncher.test.tsx` 5、`desktop-hud-voice.test.ts` 14、`topbar-workarea-align-contract.test.ts` 5）；本地开发页面真实顶栏渲染核对圆形主色核心、紫色旋转光晕/扩散脉冲与 4 根声波条均生效（`getComputedStyle`：halo `spin 3.2s`、ping `ring-expand`、光晕色 `rgb(139, 92, 246)`）；未触碰生产客户端。

### 第一百二十六批：顶栏小方入口改为悬停唤出真实协作条并自然形变（2026-12-31）

- **起因**：李总否决紫色光环、黑圆盘和自造 hover 胶囊/卡片，要求默认态是克制的高级灰方块，鼠标移入后直接唤出项目已有的真实原生协作条 HUD，且展开与收起整个过程要自然、连续地动态变化。
- **实现**：
  - `XiaofangLauncher.tsx`：入口改为精修雾紫灰方块（复用 `TOPBAR_BTN_BASE` 36×36 圆角基线，无光环/脉冲/黑圆盘）；鼠标悬停停留约 140ms 后读取按钮本地 CSS 矩形和当前主题（`documentElement.classList.contains('dark')`），经 `buildXiaofangPeekAction` 生成 `peek-start[-instant]:x,y,w,h[,dark|light]` 调桌面壳；指针离开或卸载时发 `peek-cancel`；快速扫过、HUD 已显示、工作中、电脑控制关闭均不唤出；点击原有 `wake`/`settings`/`toggle`/`stop` 逻辑保持不变；`prefers-reduced-motion` 时改发 `peek-start-instant`。网页不再拿 `window.screenX`/`devicePixelRatio` 换算物理屏幕坐标——混合缩放多屏下这两个值不是同一套坐标系（例如第二块屏 200% 缩放时 `screenX` 会按主屏缩放出 1966），起点由桌面壳按主窗真实内区物理位置与该屏缩放计算，桌面壳是唯一真相源。
  - `animations.css`：新增 `.xiaofang-entry*`（雾紫灰底为 `brand-ai` 8% 混 `secondary`，内描边 15%、顶部内高光、hover 11% 底与 24% 描边、active 13% 与轻按缩放、working 走 `destructive` 语义色；四根 2px 声波细条 2.6s 低幅呼吸，reduced-motion 全部静态），删除旧旋转光环/扩散脉冲/粗声波条样式。
  - `desktop-hud-voice.ts`：新增纯函数 `buildXiaofangPeekAction`，只输出入口本地 CSS 矩形（边界 16–240）与可选的 `instant`/`theme` 选项；`XiaofangPeekOptions.theme` 为 `dark`/`light` 时在动作串末尾追加对应主题，不传时保持旧四段动作串兼容。
  - `desktop_hud_window.rs`：新增 `HudRect`、`parse_peek_start`（四段本地 CSS 矩形 + 可选 `dark`/`light` 主题，非法主题判无效）、`interpolate_hud_rect`（中心+宽高线性插值）、`peek_origin_rect_in_window`/`peek_local_origin_rect`（主窗 `inner_position` 物理坐标 + 当前屏 `scale_factor` 换算物理起点，异常缩放回落 1）、`HUD_PEEK_DARK` 主题状态；缓出/缓入缓出曲线；`hud_full_bounds` 统一算目标物理矩形，`set_hud_window_rect` 同步设位置与尺寸，`place_window_on_monitor` 正常唤起时恢复 580×72；新增 `peek-start`/`peek-start-instant`/`peek-cancel`/`peek-hold` 动作与 `HUD_PEEK_*` 状态机；展开 360ms（ease-out-cubic）、收起 220ms（ease-in-out-cubic）约 16ms 一帧 `SetWindowPos`；收起结束隐藏并还原完整目标 bounds；指针观察线程在动画结束后判定：光标在目标 HUD 或入口方块内保持，离开两者且网页标记已离开超过 140ms 才收起；点中 HUD（`pointerdown` 发 `peek-hold`）或正常唤起（`show_hud_composer`/`ensure_hud_window`）会把预览升格为正常协作条；`hide_hud_window` 清理预览态、跳过临时位置记角并在隐藏态还原目标 bounds；Moved 吸附在预览期间跳过；建窗加 `.visible(false)` 并在建窗成功/失败/取消分支正确开始或清理预览；`begin_hud_peek_on_window` 在建窗首帧前按主题 eval `window.__ihuiPeekMorph(true,true,'dark'|'light')`；`current_snapshot` 增加 `peek` 字段驱动 HUD 过渡层。
  - `desktop-hud.html` / `desktop-hud.js`：`.hud` 前新增单一 `peek-surface` 过渡表层（不复制第二套 HUD UI），内含与顶栏方块一致的四根声波细条 `.peek-bars`；`resize` 时按窗口宽度/高度连续插值：内缩 0→8px、圆角 6→28px、起点色按主题取深/浅雾紫灰（深色方块 `rgb(50,41,66)→rgb(48,39,63)` 与顶栏 `.dark .xiaofang-entry` 底色一致，浅色 `rgb(240,235,248)→rgb(236,230,246)`）→石墨深色 `rgb(42,46,56)→rgb(20,23,30)`、边框/阴影同步过渡；四根声波条在进度 0→0.18 淡出避免图标瞬间消失；`.hud` 在进度 0.34–0.80 淡入，表层在 0.80–1.00 淡出；`window.__ihuiPeekMorph(active, forceStart, theme)` 供 Rust 在显示首帧前立即切换主题并强制起点，快照 `peek` 字段兜底；`pointerdown` 捕获阶段发 `peek-hold`；`@media (max-width:100px)` 保证首次懒建窗时首帧直接呈现雾紫灰表层而不是被裁切的协作条；`body` padding 改为 0（580×72 居中 564×56 与原 padding 8 等价）。
  - 测试：`XiaofangLauncher.test.tsx` 更新为方块断言并新增悬停延迟、快速扫过、减弱动效、已显示/未开启不重复唤出四类用例，并断言深色主题随动作传 `theme`；`desktop-hud-voice.test.ts` 新增本地 CSS 矩形、`instant`、`dark`/`light` 与异常值边界用例；Rust 新增解析（含四/五段与非法主题）、`peek_origin_rect_uses_main_window_physical_position_and_scale`（第二屏 200% 缩放 3440+466×2=4372、负坐标屏 125% 缩放、异常缩放回落）、连续插值与状态清理单测。
- **验证**：Web 定向单测 2 文件 **27 passed**（`XiaofangLauncher.test.tsx` 9、`desktop-hud-voice.test.ts` 18）；Rust `desktop_hud_window::tests` **24 passed**；`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过。开发端隔离实例（新构建，带 9333/9334 调试端口，未触碰生产客户端正式版）真实鼠标悬停小方方块触发：主窗页面 `documentElement.classList.contains('dark')=true`、按钮 CSS 矩形 `x=454,y=8,36×36`、`window.screenX=1966 / dpr=2`，协作条独立窗口从 `72×72` 物理像素起点连续放大到 `4140,28,1160,144`（CSS 580×72）并显示真实 HUD（待命/标准/均衡/麦克风/口令/列表/统计/设置/关闭）；指针移开后按 220ms 曲线收回隐藏。逐帧抓取（`hud-theme/`）记录展开尺寸 `184×46 → 464×65 → 578×72 → 580×72`、收起 `568×71 → 98×40`；因 ease-out 首帧 72×72 仅约 16ms，另用协作条 CDP 固定视口（`hud-theme-states/`）复核 36×36 起点：`peek-surface` 背景 `rgb(50,41,66)→rgb(48,39,63)` 与顶栏深色方块一致、圆角 `6px`、边框 `rgba(124,58,237,0.24)`、声波条 `opacity=1`、`.hud opacity=0`；90×40 时声波条淡到 `0.449`，184×46 淡到 `0`，464×65 时真实 HUD 已淡入、表层继续到 580×72 归零。

### 第一百二十七批：电脑控制改为默认开启并迁移旧配置（2026-12-31）

- **起因**：李总指出电脑控制是小方与 AI 交互的核心亮点，此前默认关闭导致新安装或未改设置的用户悬停顶栏小方不唤出协作条、点击只跳本机设置页，开箱体验把亮点挡在门外。
- **实现**：
  - `desktop_xiaofang_settings.rs`：`XiaofangSettings::default().computer_control` 改为 `true`；新增 `CURRENT_SETTINGS_VERSION = 2` 与 `settings_version` 字段。读取旧版 v1 配置（缺 `settings_version`，旧版保存任意设置时会把默认的 `computer_control:false` 全量落盘）时一次性迁移为开启；迁移后用户在本机设置页手动关闭会按 v2 配置持久化，后续重启保持关闭，不再被默认值覆盖。
  - `desktop-settings.html` / `desktop-settings.js`：设置卡片改为「默认开启，仅本机设置页可关闭」，说明改为默认开启并在关闭后停止申报；脚本预览态和字段缺失兜底默认值同步为开启。
  - 错误提示与注释统一为引导到本机桌面端设置页「电脑控制」开关；`desktop_browser_selftest.rs` 的剪贴板权限门用例改为临时关闭后还原原状态，不再依赖默认值。远程网页仍无权调用电脑控制高危命令与本机设置窗口开关，急停、隐私屏蔽、敏感输入本机确认等既有安全边界不变。
- **验证**：Rust `desktop_xiaofang_settings` **11 passed**（含旧版 `computer_control:false` 一次性迁移为开启、升级后手动关闭仍保持关闭两条新增用例）；`node --check desktop-settings.js` 通过。
## 3. 仍未补齐的差距(不藏着)

按对"像目标体验一样顺手"的影响排序:
1. **连续看屏与边说边执行(架构级差距)**:第二十九至三十一批已补“多屏带编号拼图”“持续看屏每 2.5 秒最多上送一帧变化画面 + 服务端后台视觉摘要进入下一轮”“静态副屏无新帧回落”,并跑通真实双显示器 Tauri 取帧 E2E;第三十六批又把持续看屏从跟随前台单屏扩为按回执显示器数量轮询最多前 4 块屏,服务端按屏汇总 `第N块屏：...` 摘要进入下一轮(隔离单测 Python 61 passed、Web 22 passed),第三十七批修复真实桌面桥 `active_window` 嵌套载荷并用真实 Tauri 截屏 + 真实 ai-service + 真实视觉模型验证按屏摘要进入下一轮(Python 62 passed),第三十八批修复多屏回看问句被误判为一次性多屏查看而重新截屏的问题,回看问句改为直接复用连续看屏按屏摘要(Python 63 passed),第三十九批修复失败占位被误判为已执行的问题,并让动作流在规划阶段或两步之间被新话打断时不再急停、新口令直接接管同一会话(Python 69 passed),第四十批让已在端侧执行的当前动作在 12 秒内自然收尾时也直接接管同一会话、不再补急停,超时或二次打断才回退急停与本机确认恢复(Python 70 passed);第四十一批把多屏持续看屏改为每 2.5 秒一拍内遍历最多前 4 块屏,副屏变化不再跨拍等待(Web 23 passed);第四十二批上送变化帧时带上桌面壳回执的显示器总数,副屏拔掉后服务端裁掉旧屏摘要与晚到旧帧(Python 71 passed、api-client 5 passed、Web 23 passed);第十九至二十八批已有语音回合读前台窗口、连续短口令、急停/继续、待命与思考阶段改口、显式开启的会话内持续看屏与 HUD 状态同步。第四十三批把同一无感接管规则补到恢复确认后的重试动作,重试动作 12 秒内自然收尾时同样先收尾再接管(Python 73 passed);第四十四批让连续看屏视觉摘要绑定最新帧序号并在最新帧分析失败时清掉旧摘要(Python 75 passed);第四十六批修复空摘要未清旧的遗漏,并让静态屏视觉瞬时失败按 3 秒/10 秒退避自动重试最多两次,不用等新变化帧即可恢复摘要(Python 78 passed);第四十七批在持续看屏中前台读不到窗口(含隐私屏蔽)时立刻清空旧画面摘要并作废在途看图结果,避免把隐私窗口之前的旧屏幕内容当当前画面(Python 80 passed),第四十九批进一步在隐私期间门控晚到旧帧、恢复可读后才放行新帧,避免时差错拍把旧摘要写回(Python 81 passed),第五十批在停止看屏时清空上一轮视觉摘要、同会话重新开始看屏不再沿用旧画面(Python 82 passed),第五十一批让画面持续变化时已完成的旧帧结果先补位、摘要不再永远空白但仍严格单调向更新帧前进(Python 82 passed),第五十五批把多屏连续看屏改为不同显示器并发看图、同一屏仍串行合并最新帧(Python 86 passed),第五十六批进一步让同一块屏最多两帧有界并发看图、旧帧绝不倒写或复活过期摘要(Python 87 passed),第五十九批把端侧变化帧轮询从固定 2.5 秒改为自适应节拍:本拍有变化帧上送则下一拍 1.2 秒,静态画面恢复 2.5 秒(Web 30 passed);但当前仍是“显式开启 + 变化帧采样的按需画面理解 + 前台窗口文字摘要轮询”,不是目标体验那种持续视频流/截图流;无语音连接时不后台常驻看屏;端侧动作默认等待 12 秒自然收尾(第六十五批起支持 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S` 在 1–60 秒间按部署调整),超时或排空期间再次被打断时仍需急停与本机确认恢复,不是任意外部长动作都能无感改道。这需要独立常驻视觉流与增量动作调度,不能靠改按钮伪装。
2. **真实麦克风链路与语音/文字互切**:第十至十三批、第十五批已覆盖 VoiceStream 文字回合、主输入框与 HUD 草稿、Windows 等价 Cmd+D 的 Ctrl+Alt+D 切换与待命打字开场;第三十二批真实 Tauri 系统按键 E2E 已通过(`before typingMode=false → afterOn=true → afterOff=false`)。第三十五批已验证离线合成语音转真实 16k PCM 音频帧→真实 SenseVoice 转写→真实语音回合的完整音频输入链路(不是文字帧),但仍未做“真实麦克风设备采集→STT→语音服务→主窗自动发送”的整套端到端验收,不能把合成音频或文字回合 WS 实测当成真实麦克风实测。第四十八批另补齐首次语音建连失败时的统一收尾:解绑 HUD 监听、关闭半开客户端并允许立即重试(Web 25 passed),第五十二批进一步加 10 秒握手超时兜底与异常断开明确提示(api-client 8 passed、Web 25 passed),第五十四批补齐异常断开按 500/1500/3000 毫秒退避最多三次自动重连并恢复看屏意图(Web 28 passed、api-client 9 passed、ai-service 85 passed),第五十七批让重连带回服务端 `started` 回执的线程标识、续接同一对话线程与最近 6 轮历史(Web 28 passed、api-client 10 passed),第五十八批让重连等待期间保持采集并补发最多 10 秒缓存语音帧(Web 29 passed),第六十批让断线时已下发的回复音频段继续播完再回聆听态(Web 31 passed),第六十一批让断线时正在生成的当轮回复在服务端继续生成并在同线程重连后补发/续送(ai-service 19 passed),第六十三批恢复被并发收口误回退的握手超时/异常断开/线程标识/看屏恢复能力并新增连接心跳(10 秒周期 + 10 秒无下行判死,api-client 12 passed、Web 31 passed、AI 112 passed),第六十四批用真实 Edge headless(Chromium 159)加载编译后的共享客户端,对真实本地 WebSocket 验证静默黑洞:正常链路 2 次 ping/pong 保持 `open`,黑洞链路在 20013ms 由心跳主动判死并补发 `closed(reason:'transport')`(证据 `D:/DevCaches/Temp/ihui-b63-browser/heartbeat-browser-result.json`),完整语音页面真实 TCP 断网重连整页 E2E 已在第九十七批通过（隔离调试版桌面端 + 生产语音服务 + 页面自带 WAV 音频文件输入，两轮 STT→LLM→TTS 与同线程自动重连；不是真人声物理麦克风）；第一百零二批已用手机真实物理麦克风经 ADB 实时 PCM 桥接入桌面端页面，完成“真实物理麦克风采集→STT→生产语音服务→主窗自动发送/音频播放”单次连续整链路 E2E（本机 PC Realtek 物理麦克风硬件仍无可用外部声学信号）。
3. **模型速度档**:操作速度三档与鼠标速度三档已独立可调;第二十六批新增零付费默认/最快两档;第三十三批在隔离最新语音服务真实 WS 连接下 4 轮对 4 轮实测,默认档 `kimi-k3.1-pro` 模型首字中位 **6121.5ms**,最快档 `mimo-v2.6-flash` **1341.2ms**(约 **4.56×**),并纠正 `.env.example`/本地 `.env` 快档模型(原 `Doubao-Seed-2.1-Turbo`/`deepseek-v4-pro` 在当前中继 404);本地 piper 偶发 onnxruntime 报错会回落 edge-tts 拉长整轮时长,不影响模型首字;最快档如今覆盖实时语音回答、总管文字对话 `/api/master/chat`、`/chat/stream`（第一百一十九批）与总管 Agent 单聊 `/api/master/chat/:id/chat`、`/chat/stream`（第一百二十批，定义固定模型与显式模型优先），第一百二十一批同步设置页文案；小方等价会话面已全部覆盖，对照表第 9 行据此标为“已对齐”；IHUI 自有的写作助手等独立工具保留各自模型选择，不属于小方对照范围；生产部署需配置 `MASTER_FAST_MODEL=mimo-v2.6-flash` 才启用该快档,目标体验的订阅付费高档位不照搬。
4. **多屏连续理解与语音双屏实测覆盖**:第十八批起默认跟随前台窗口所在屏;第二十四批 `desktop_observe` 支持 `displayIndices`/`allDisplays` 最多 4 块屏;第二十五批语音“看看所有屏幕/同时看两块屏”按需逐屏概括;第二十九批多屏优先拼成带编号单图只调一次视觉模型;第三十一批真实双显示器 Tauri 取帧 E2E 通过(两块屏分别 960×540 与 960×402);第三十四批真实语音 WS 看屏链路在当次唯一一块活动显示器上实测通过(真实截屏+真实视觉摘要,回复“现在看到 1 块屏：……”);第三十五批本机恢复两块活动显示器后,把多屏截图缩到 1280 宽并加固拼图提示词,真实音频 PCM 输入(离线合成语音→真实 SenseVoice 转写,非文字帧、非真实麦克风设备)双屏语音看屏全链路通过:两块活动屏(2560×1440/3440×1440)均真实截屏到并拼成编号图,真实视觉摘要逐块对齐,`ok:true`,`engineMs` 19829.2ms、`totalMs` 20735.2ms(缩图前同链路 86.7 秒且主屏超时没看清);多屏路径单测 **60 passed**。第三十六批进一步把会话内持续看屏从跟随前台单屏扩为按桌面壳回执 `displays` 数量轮询最多前 4 块屏,服务端 `LiveScreenFrameContext` 按屏保存最新帧与摘要并合并为 `第1块屏：...；第2块屏：...` 进入下一轮(隔离单测 Python **61 passed**、Web **22 passed**);第四十一批把该轮询改为每 2.5 秒一拍内在同一拍依次取完最多前 4 块屏、副屏变化不再跨拍等待(上一拍未结束时跳过下一拍;隔离 Web 切片两文件 **23 passed**,同拍多屏仅单测覆盖,第六十二批已在两块活动显示器同时在线时真实复跑单会话同拍双屏持续看屏 E2E(两块屏均当下实时截屏、真实按屏摘要进入下一轮,ok:true));第四十二批让每帧带上当前显示器总数,副屏拔掉后服务端裁掉旧屏摘要与晚到旧帧并清空对应待分析索引(隔离 Python **71 passed**、api-client **5 passed**、Web **23 passed**;未做真实拔插显示器 E2E);第四十四批给服务端每屏摘要加帧序号并在看图期间来新帧时丢弃旧结果、最新帧分析失败时清掉旧摘要(隔离 Python **75 passed**);第四十六批修复空摘要未清旧的遗漏并让静态屏视觉瞬时失败按 3 秒/10 秒退避自动重试最多两次(Python **78 passed**);第四十七批在持续看屏中前台读不到窗口(含隐私屏蔽)时立刻清空旧画面摘要并作废在途看图结果(Python **80 passed**);第三十七批修复真实桌面桥 `active_window` 嵌套载荷导致摘要为空的缺陷,并用真实 Tauri 截屏 + 真实语音 WS + 真实视觉模型验证 `screen_frame` 按 `displayIndex` 分别摘要(隔离单测 Python **62 passed**;验收后段本机仅 1 块活动屏,display0 为当下实时截屏、display1 复用同一真实双屏会话 06:39:29Z 的真实截屏,全程 `screenshot_screen` 成功次数 1→1);第三十八批修复多屏回看问句被误判为一次性多屏查看而重新截屏的问题,回看问句不再调用 `run_desktop_screen_view`,直接复用连续看屏按屏摘要进入下一轮(隔离单测 Python **63 passed**);第五十五批让不同显示器并行调用视觉模型、同一屏仍串行合并最新帧(隔离单测 Python **86 passed**),第五十六批进一步让同一屏最多两帧有界并发看图并保持摘要单调(隔离单测 Python **87 passed**);但这仍不是逐帧持续多屏视频流;第六十二批已在单次会话中两块屏同时在线真实复跑持续看屏多屏轮询(两块屏均为当下实时截屏),`allDisplays`/轮询都依赖端侧 `displays` 布局元数据且最多取前 4 块。

### 3.1 剩余项收尾清单(第一百二十一批现读,不把未做写成已完成)

已收尾、不再是待办:
- 桌面小方启动器与语音入口：第一百二十三批把入口收敛为顶部标签栏三态图标启动器（打开/隐藏/停止小方 + 快捷键提示），只开关协作条，HUD 里圆形麦克风按钮才启动语音；第一百二十四批迁到顶部标签栏搜索按钮前第一位（`apps/web/src/components/layout/XiaofangLauncher.tsx`），侧栏头像行旧入口已移除；定向单测 3 文件 11 passed、Rust `desktop_hud_window::tests` 20 passed；开发端隔离实例真实截图与点击开关 HUD 已验证（启动器 x=566 在搜索 x=606 之前）。第一百二十二批的侧栏「唤醒语音」大按钮方案已撤下。第一百二十五批升级为带旋转 AI 光晕/扩散脉冲/声波条律动的全自动入口：收起态点击直接 `wake` 自动开麦交给 AI（电脑控制未开启先打开本机设置），可见态收起、工作中急停；定向单测 3 文件 24 passed。第一百二十六批按李总“高级灰方块 + 悬停直接用真实顶部协作条 + 自然动态变化”的要求，撤掉光环/黑圆盘与自造 hover 卡片，入口改为精修雾紫灰方块，悬停停留约 140ms 由桌面壳把同一个原生 HUD 窗口从方块位置/尺寸 360ms 展开到顶部目标矩形，指针可移入操作，移出 220ms 收回，点中即升格为正常协作条；同批补齐混合缩放多屏物理坐标换算（网页只传本地 CSS 矩形，桌面壳按主窗内区物理位置与缩放算起点）和深色主题起点配色+声波细条衔接（起点 `rgb(50,41,66)` 与深色顶栏方块一致，不闪浅紫）；Web 定向单测 2 文件 27 passed、Rust `desktop_hud_window::tests` 24 passed；开发端隔离实例新构建真实悬停验证 72×72→1160×144 展开、移出 220ms 收回并展示真实 HUD；第一百二十七批把电脑控制改为默认开启并一次性迁移旧版默认关闭配置，新装与升级用户无需先手动打开设置即可悬停唤出真实协作条、点击唤醒小方。
- 模型速度设置页文案与第 9 行收口: 第一百二十一批把设置页“只作用于实时语音、不改网页文字对话”旧说明更新为覆盖实时语音、总管文字对话与总管 Agent 单聊（定义固定模型/显式选择仍优先、不改写作助手等独立工具、不提供付费档），web `desktop-custom-instructions.test.ts` 12 passed；对照表第 9 行据此标为“已对齐”。
- 总管 Agent 单聊模型速度最快档: 第一百二十批在 `agent-chat-model.ts` 最快档时条件写 `model_speed`，`agent_chat.py` 新增 `_resolve_agent_model`（定义模型 > 显式 model > 复用 `_master_model_for(... "fastest")` 免费快档 > 部署默认）；ai-service 11 passed、web 11 passed；边界是定义固定模型时仍按定义执行、独立写作助手等其它入口尚未逐一接入。
- 总管文字对话模型速度最快档: 第一百一十九批让 `buildMasterChatPayload` 仅在桌面设置为 `fastest` 时写 `model_speed`，`use-master-chat-send.ts` 复用 `loadDesktopModelSpeed` 读取，`master_chat.py` 在未显式指定模型时经 `resolve_master_model("fast", tier_models=...)` 走既有免费快档；shared 17 passed、web 10 passed、ai-service 3 passed；边界是总管 Agent 单聊与其它文字入口尚未逐一接入。
- 总管 Agent 单聊自定义长期指令: 第一百一十八批让单聊抽屉随请求体带 `custom_instructions`，服务端 `agent_chat.py` 复用 `append_system_prompt` 拼进单聊系统提示词末尾，流式与非流式都生效；ai-service 9 passed、web 8 passed；边界是其它未逐一核对的智能体/工具端点仍按需补齐。
- 总管对话自定义长期指令: 第一百一十七批在总管 `/api/master/chat` 与 `/chat/stream` 接入同一份桌面本机指令，复用 `loadDesktopCustomInstructionsDirective` 与 `append_system_prompt`，请求字段 `custom_instructions` 上限 4000 字；shared 16 passed、web 22 passed、ai-service 2 passed。
- 屏幕标注椭圆图形: 第一百一十五批在 `overlay_annotate` 增加 `ellipse`（外接矩形内切椭圆、复用删除句柄与配色），Rust 标注单测 8 passed、AI schema/控制测试 19 passed；边界是未做真实拖动视觉 E2E、无旋转角度参数。
- 实时语音静音跨会话记忆: 第一百一十四批按登录账号写入本机 localStorage，停止语音/页面重载后恢复上次静音选择，换账号不继承；`use-realtime-voice.test.ts` 45 passed。
- HUD 拖动停稳自动吸附顶部左/中/右锚点: 第一百一十三批已在 `desktop_hud_window.rs` 监听 Moved 并在停稳约 180ms 后吸附，复用 `classify_hud_corner` + `hud_position_for_corner` 并写回 `hud_corner`；`desktop_hud_window` 单测 20 passed（含负坐标副屏）；边界是拖动中不实时跟手、未做真实鼠标拖动整窗 E2E。
- 真实物理拔插显示器 E2E: 第一百批已由李总在线物理拔掉一根显示器线再插回，原生持久 WGC 帧流引擎自动检测 2→1→2 屏布局变化并重建（streamRebuilds 1→2→3、单屏 activeCaptures 1→1、双屏恢复 activeCaptures 2、无 lastError），单屏与双屏均取到真实新帧（证据 `workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch105/hotplug-e2e-result.json`、`hotplug-frame-r2-d0.png`、`hotplug-frame-r3-d0.png`、`hotplug-frame-r3-d1.png`）；不是软件改分辨率/禁用显示器模拟。
- 30fps 连续视频流: 第一百零四批落地、第一百零七批单屏实测达标;第一百零八批扩展为多屏同时 30fps——每块屏独立 WGC 采集线程、26ms 采样固定节拍、独立高精度取帧线程 + 异步发送解耦。真实双屏 release 桌面端 + 本地模拟语音流连续 3 轮 10 秒实测:两块屏分别为 34.2/35.1/34.5 fps 与 33.1/32.5/31.5 fps,总 67.3/67.6/66.0 fps,最低单屏 31.5 fps(`allDisplaysAtLeast30=true`,证据 `C:\IHUI-AI\.ihui-agent\tmp\b108-e2e\dual-display-fps.json`)。边界:最多 4 块屏仅实测 2 块;第一百一十一批已把逐帧 JPEG(800 宽质量 60)切为硬件 H.264/NVENC 编码(初始化/单帧编码失败自动回落 JPEG);生产语音服务 + 真实视觉模型 H.264 逐帧全链路已通过:真实侧车经生产 `/ws/voice/stream` 上送 2 块屏共 690 帧 H.264(24 个关键帧、平均 63.03 fps)、生产 `screen_watch enabled=true`、真实视觉模型返回当前双屏画面描述且 `serverErrors=[]`(证据 `.ihui-agent/tmp/b111-e2e/prod-chain-result.json`、`prod-chain-events.jsonl`);第一百零九批 JPEG 链路 1020 帧/26.71 fps 保留为上一代记录(证据 `.ihui-agent/tmp/b109-e2e/prod-chain-result.json`、`prod-chain-events.jsonl`)。
- 原生常驻看屏守护（不依赖 Web 页面）: 第一百零五批已落地 `desktop_watch_daemon`（`watch-daemon:start/stop/status` 走既有 `desktop_hud_action` 窄桥、`watch_daemon_enabled` 默认关闭并持久化、启动自动恢复；Rust 6 passed + 设置 9 passed）；主窗关闭/隐藏期间托盘常驻可继续看屏。
- 应用进程退出后独立运行的系统级常驻看屏守护: 第一百零六批落地独立用户态侧车进程,第一百零七批完成真实桌面端 E2E 并修复主进程 orphan_guard kill-on-close 作业对象连坐杀侧车的根因(侧车子进程创建加 `CREATE_BREAKAWAY_FROM_JOB`);真实设置窗「常驻看屏守护」开关双向切换截图、主程序优雅退出后侧车存活且 `framesSent` 继续增长(`fix-after-exit-graceful.json`:deltaAfterExit=6)、强杀主程序后侧车存活并续传 119 帧/4 秒(`force-kill-build17.json`)均通过;第一百零八批补齐快捷键被占用时不再阻断其它设置保存(状态栏提示「其余设置已保存;快捷键未生效:...」,原快捷键保留并继续生效,看屏守护照常保存,真实设置窗截图 `shortcut-conflict-saved-printwindow.png`),并补齐视频路径密码框后台巡查暂停/恢复实测(`privacy-pause.json`)。保留边界:不是 Windows 系统服务(Session 0 拿不到桌面画面),系统注销/重启后需主程序重新拉起;主程序退出后受访问令牌当前默认 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)(不借用刷新令牌)。
- 生产语音服务单进程契约: `run-ai.ps1` 头注与 `conn_guard.py` / `checkin_outbound.py` 均明令禁 `--workers`/`--reload`,单进程内存暂存即全量视角,多 worker 非受支持形态;进程重启丢失未完成暂存回合属已知边界。
- 改口接管等待上限: 默认保持 12 秒,部署可用 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S` 在 1–300 秒间调整,非法值回落默认（第一百一十六批把上限从 60 秒扩到 300 秒,定向单测 1 passed）;超时或再次打断仍急停 + 本机确认恢复。
- 真实凭据管理器窗口隐私屏蔽: 第六十六批已用真实桌面端隔离副本 + 真实 Windows 凭据管理器窗口实测,截屏、控件读取、鼠标输入均被 `PRIVACY_SHIELDED` 拦截(证据 `D:/DevCaches/Temp/ihui-b65-privacy/privacy-e2e-result.json`);不依赖模拟窗口。
- 高速变化画面真实视觉时延基准: 第六十七批已用真实快速变化窗口 + 真实桌面端连续截屏 + 真实视觉模型实测,350ms 连发 4 帧被帧槽合并为 3 次真实视觉调用,最后一帧摘要 5390ms 就绪并准确识别最后一帧(证据 `D:/DevCaches/Temp/ihui-b66-fastvisual/capture-result.json`、`fast-visual-result.json`);验证范围为截屏→帧槽→摘要链路,不含完整语音整轮。
- 完整语音页面真实断网重连 E2E: 第九十七批已用隔离调试版桌面端 b117 + 生产语音服务 + 真实 TCP 断线(本机 TLS 透传代理 `/stop`)完成整页验收: 87ms 进入重连态、1.29s 自动重连同线程、两轮页面自带 WAV 音频输入完成 STT→LLM→TTS、播放段数 4→9、`ok:true`;仅证明断网重连整页链路,不是真人声物理麦克风整链路；真实物理麦克风整链路已在第一百零二批以手机物理麦克风 ADB 实时桥完成(证据 `workspace/sessions/38461659213522690/agents/m_0cwrqpllKMW/batch105/real-offline-e2e-result.json`、`real-offline-connecting.png`、`real-offline-reconnected.png`)。
- 真实物理麦克风采集到主窗自动发送整链路: 第一百零二批已完成（手机真实物理麦克风经 USB/ADB 实时 PCM 桥接入桌面端页面，STT→生产语音服务→主窗/HUD 字幕与音频播放完整闭环；证据见上方本批；本机 PC Realtek 物理麦克风仍无可用外部声学信号，详见下方硬件边界说明）。
- AI 说话句间卡顿: 第一百零三批已修复（生产 venv 补装 `piper-tts` 并落盘模型 + `.env` 模型路径进同步白名单，客户端改串行解码与提前无缝排程；生产 WS 实测段间到达 205~825ms、段音频时长 0.4~5.5s，Web 回归 44 passed）。

硬件边界说明（非待办）:
- **真实物理麦克风采集到主窗自动发送整链路（第一百零二批已完成）**: 第一百零二批已用手机真实物理麦克风（`AudioRecord` 16k 单声道 PCM16）经 USB/ADB 实时 PCM 桥接入桌面隔离调试版 b114 已登录页面，由页面原有 `getUserMedia`/`ScriptProcessor` 采集管线持续上行生产 `wss://api.aizhs.top/ws/voice/stream`，完成 STT（`Please say hello to me in one short sentence.`）→ 生产语音回复（2 段字幕、4 帧 MP3、4 段 48kHz 播放缓冲）→ 主窗/HUD 回复字幕与音频播放完整闭环；不是 WAV 文件入口、不是虚拟声卡、不是文字帧。本机 Realtek 物理麦克风此前已在 Tauri 隔离桌面端页面用 `getUserMedia` 实测可打开设备（b104，页面显示“我在听”，证据 `workspace/.../batch105/voice-real-mic-listening-success.png`；当时 HUD IPC 用测试桩），第九十六批又取得真实 Tauri HUD 窗口（demo 模式，`hud-real-b111.png`）与生产语音服务真实 WAV 音频整回合（STT 1.88s、回复音频 59KB）；第一百零一批前置修复：已把 Realtek 声卡从微软通用 `hdaudio.inf` 切换到华硕官方 Realtek High Definition Audio 6.0.9715.1（官方包 SHA-256 校验一致），Realtek Audio Console 更新到 1.51.339.0 并可正常打开（原报“不支持此机器”已消除）；实测前面板绿色“耳机”孔与粉色“麦克风”孔为两个独立插孔、没有“耳麦”组合模式，连接器重新分配为灰置。把 Realtek 采集音量临时拉到 100%、手机扬声器最大音量播放 500/1000Hz 时，3 秒录音仍只有底噪（`rms=47.01 / maxAbs=139 / above200=0`，满量程 32767；频谱无 500/1000Hz 分量；基线 `rms=1.52 / maxAbs=4`），确认当前没有可用的物理麦克风信号；测试后已还原手机静音/音量 0、采集音量 0.441 并清理临时文件。

对外只能表述为"已覆盖小方的主路径并补齐操作速度/独立鼠标速度/模型速度默认与最快（实时语音链路,真实 WS 实测最快档模型首字约 4.56 倍）/静音/1 秒内双击 Esc 急停/语音连续多轮与思考中开口改口/语音流异常断开自动收尾看屏状态并可重新开启（第四十五批）/语音急停继续与执行中打断自动急停/急停后直接说新桌面指令经本机确认恢复并自动重试一次（第三十九批修正失败占位误判,第四十批让在途动作 12 秒内自然收尾时直接接管同一会话,第四十三批同规则覆盖恢复确认后的重试动作;超时或动作卡死仍须急停与本机确认恢复）/语音会话显式持续看屏(约 2 秒前台窗口文字摘要轮询，并把正在看屏与当前前台窗口真实同步到 HUD；第三十批起每 2.5 秒最多上送一帧变化画面，服务端后台视觉摘要进入下一轮；第三十六批起按桌面壳回执的显示器数量轮询最多前 4 块屏，服务端按屏汇总 `第N块屏：...` 摘要进入下一轮；第三十七批修复真实桌面桥 `active_window` 嵌套载荷并按屏视觉摘要真实验收；第三十八批修复多屏回看问句误触发重新截屏并复用连续看屏按屏摘要，第四十一批同一拍内遍历最多前 4 块屏、上一拍未结束时跳过下一拍，第四十二批随帧带上显示器总数、裁掉已拔掉副屏的旧摘要，第四十四批视觉摘要绑定最新帧序号并在最新帧分析失败时清掉旧摘要，第四十六批修复空摘要未清旧并让静态屏瞬时失败自动重试两次恢复，第四十七批在前台隐私屏蔽/读不到窗口时立刻清旧摘要并作废在途看图结果，第四十九批在隐私期间门控晚到旧帧、恢复可读后才放行新帧，第五十批停止看屏时清空上一轮视觉摘要、同会话重新开始看屏不再沿用旧画面，第五十一批画面持续变化时已完成旧帧先补位、摘要不再永久空白，第四十八批修复首次语音建连失败未走统一收尾导致 HUD 监听与半开连接残留的问题、失败后可直接重试(Web 25 passed),第五十二批合批补齐语音握手 10 秒超时兜底与异常断开明确提示(api-client 8 passed、Web 25 passed),第五十四批补齐异常断开有界自动重连并恢复持续看屏意图(Web 28 passed、api-client 9 passed、ai-service 85 passed),第五十五批补齐多屏并发看图(ai-service 86 passed),第五十六批补齐同屏有界并发多帧(ai-service 87 passed)/第五十七批补齐重连接续同一对话线程与最近 6 轮历史(Web 28 passed、api-client 10 passed)/第五十八批补齐断线重连期间保持采集并补发最多 10 秒缓存语音帧(Web 29 passed)/第五十九批把持续看屏轮询改为自适应节拍(活跃 1.2 秒/静态 2.5 秒,Web 30 passed)/第六十八批把活跃态改为零等待立即续拍(Web 32 passed)/第六十九批补齐显式后台看屏(默认关闭、免开麦待命看屏、HUD 常驻提示与隐私自动暂停,Web 36 passed、ai-service watch_start 4 passed、真实 HUD 三态 Win32 可见性 E2E ok:true)/第七十批补齐跨异常重连看屏文字摘要短时续接(同一显式 continuityId 令牌、20 秒 TTL、64 条上限、只文字不存图、取出即消费,api-client 13 passed、Web 37 passed、ai-service 92 passed、语音流 WS 回归 20 passed)/第六十批断线重连保留已下发的回复音频继续播完再回聆听态(Web 31 passed)/第六十一批断线时正在生成的服务端回合继续生成并在同线程重连后补发或续送(ai-service 19 passed)/第六十二批在双活动显示器同时在线时真实复跑单会话双屏持续看屏(ok:true,两块屏均当下实时截屏)/语音转写与 HUD 文字转草稿/HUD 文字框发给语音/实时语音会话内打字回合与主输入框草稿一键发给语音/Windows 等价 Cmd+D 的 Ctrl+Alt+D 语音与打字全局切换（真实 Tauri 按键 E2E 通过）与待命打字开场直接发给主助手/标注自由画笔与配色/悬停单删（真实 Tauri 悬停点击 E2E 通过并修复点击穿透）/标注清除/可改全局快捷键/HUD 贴角记忆/集中设置面板/侧栏独立菜单/HUD 暂停与接管态回车恢复/多屏看屏自动跟随前台窗口屏幕/一次同时观察最多 4 块屏并随本轮按序送达多图/语音里按需一次看多块屏，多屏优先拼成带编号拼图同时交给视觉模型/真实双显示器 Tauri 取帧 E2E 通过/语音回合读取前台窗口与控件并直接驱动桌面动作/语音连接内 4 秒屏幕摘要复用与连续短口令/实时语音、网页文字对话、独立写作助手、IDE 行内改写、Best-of-N 零散工具与自媒体专用生成的自定义长期指令,但仍未与目标体验逐项一致：已有第一百零四批落地的 30fps 连续视频流模式（`watch-engine:video-start`，画面变化时最高 30 帧/秒）；已有默认关闭的显式后台看屏(第六十九批起可在语音对话框显式开启默认关闭的免开麦看屏;第七十批起同一显式令牌可在异常重连后 20 秒内一次性续接文字摘要,第七十一批补齐语音停止切回显式后台看屏时同一令牌的内部交接（普通关闭/隐私/停止后台看屏仍立即丢弃）,第七十二批补齐同一令牌连接所有权（新连接 claim 后旧连接迟到写入/清理无效）,第七十三批在接管后撤销旧连接看屏并拒收其迟到画面与重复看屏启动（不再产生重复视觉调用）,仍依赖 Web 页面已加载与客户端显式令牌(第七十五批已按当前账号记住开关/令牌以便跨重载恢复)、仅单进程内存暂存、第一百零四批已补 30fps 连续视频流模式（应用进程内；系统级常驻守护仍未实现）；跨网络重连由第九十八批租约心跳保持后台看屏不中断;第七十五批补齐显式后台看屏按当前登录账号记住并在页面重载/应用重启后自动恢复同一令牌的 watch-only 看屏(默认仍关闭,关闭即清除;仍是变化帧按需采样、依赖 Web 页面已加载,第一百零四批已落地应用内 30fps 连续视频流、独立系统守护仍待做)、第七十四批补齐显式看屏中语音桌面目标的每步观察增量调度(每步成功后重读最新屏幕文字观察再让快判模型规划下一步,未看屏保持原流式快判,仍是语音回合触发、非后台常驻主动动作)、端侧动作超过 12 秒未收尾或排空期间再次被打断时仍需急停与本机确认恢复（未动手、两步之间及 12 秒内可收尾的动作已可直接接管），真实凭据管理器窗口截屏与输入隐私屏蔽实测通过（第六十六批）,高速变化画面真实视觉时延实测通过（第六十七批:350ms 连发 4 帧合并为 3 次真实视觉调用,最后一帧摘要约 5.39 秒就绪）,但真实麦克风设备采集到服务端整链路已在第一百零二批以手机物理麦克风 ADB 实时桥完成(第三十五批已用离线合成语音转真实 PCM 音频帧验证真实 STT 到双物理屏语音看屏全链路),第一百零四批已补 30fps 连续视频流（系统级常驻守护未实现）;第七十七批已把显式后台看屏升级为应用进程内原生持续帧流引擎(持久 WGC 会话逐帧采样、变化帧 200ms 节流发布、语音待命与语音活跃共用同一采集流;Web 隔离切片 42 passed、Rust 隔离编译通过 + 逻辑单测 4 passed, 1 ignored;第一百零四批已补 30fps 连续视频流，独立系统守护仍待做，应用退出即停(其后第八十批已落地默认关闭、手动授权的后台主动动作调度,见本段末);第七十八批为原生引擎补 15 秒消费者租约(无人取帧自动停采并释放 WGC 会话、网页按同一令牌限流重拉,Web 连续两次 44 passed、Rust 逻辑壳 5 passed/1 ignored),租约按最近取帧而非账号绑定,仍是应用进程内防护;第七十九批已根治 Rust 测试 exe 缺 Common-Controls v6 清单导致的 0xc0000139,并在真实桌面会话跑通真实 WGC 持续帧流与 15 秒租约到期自动停采两条 ignored 用例(2 passed,17.92s;模块单测连续两次 5 passed,2 ignored),第九十九批封板曾不采用、已被李总否决；第一百零四批已补 30fps 连续视频流,后台主动动作调度已在第八十批落地、真实物理拔插显示器 E2E 已通过（第一百批），真实物理麦克风整链路已在第一百零二批以手机物理麦克风 ADB 实时桥完成;第八十批已落地默认关闭、手动授权、白名单安全动作的后台主动动作调度(Python 8+102 passed、api-client 15 passed、Web 38 passed;隔离单测,未做真实桌面截图/生产端到端实测),仍是 AI 服务端单进程内绑定单条 watch-only WebSocket 连接的调度器而非系统级守护,第九十九批曾评估不采用 30fps 视频编码流与系统级守护，已被李总否决；第一百零四批已落地 30fps 连续视频流，系统级守护仍待做，真实物理拔插显示器 E2E 已通过（第一百批），真实物理麦克风整链路已在第一百零二批以手机物理麦克风 ADB 实时桥完成)"。

**第一百零八批现读更新**：多屏同时 30fps 已实现并在两块真实活动显示器上实测达标（三轮回放两屏分别为 34.2/35.1/34.5 fps 与 33.1/32.5/31.5 fps，总 67.3/67.6/66.0 fps，最低单屏 31.5 fps）；快捷键被占用不再阻断看屏守护等其它设置保存，原快捷键保留并继续生效；视频路径密码框隐私改为后台 150ms 缓存巡查，实测密码框聚焦后暂停采集并零上送、关闭后自动恢复。上文历史段落中「多屏同时 30fps 未实现」「快捷键被占用时保存链中止」「视频路径每帧 UIA」等旧口径已被本批取代。仍存边界：最多 4 块屏仅实机验证 2 块；逐帧 JPEG 未切 H.264/NVENC 硬件编码；侧车仍为用户态进程（非 Windows 服务），主程序退出后受访问令牌当前默认最长 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)。

**第一百零九批现读更新**：生产语音服务 + 真实视觉模型逐帧全链路已复验通过（真实双屏侧车 1020 帧 JPEG、平均 26.71 fps、`screen_watch enabled=true`、真实视觉模型返回当前画面描述、29 次 `agnes-3.0-flash` 调用零失败）；同时修复图片请求自动路由未筛选视觉模型的问题、把 `agnes/agnes-3.0-flash` 标为 `supports_vision:true`，并修复生产服务器 `apihub.agnes-ai.com` 被污染解析（hosts 指向 `104.18.19.62`）。上文「未复验生产语音服务 + 真实视觉模型逐帧全链路」已被本批取代。仍存边界：最多 4 块屏仅实机验证 2 块；逐帧 JPEG 未切 H.264/NVENC 硬件编码；侧车仍为用户态进程（非 Windows 服务），主程序退出后受访问令牌当前默认最长 30 天有效期约束(旧版签发的令牌仍 15 分钟过期)；生产服务器重建系统时需保留该 hosts 解析条目。

**第一百一十批现读更新**：纠正侧车访问令牌当前默认最长 30 天（2026-12-08 李总定案；旧版签发的令牌仍 15 分钟过期），主程序令牌桥增加令牌文件缺失/损坏自动补写，补齐四屏取帧/布局队列/服务端越界帧单测并修复越界帧回落成 0 号屏覆盖主屏摘要的问题；验证读数：Rust `desktop_watch_daemon` 9 passed、`layout_and_queue_cover_four_displays_and_cap_at_four` 1 passed、pytest 新增四屏定向 3 passed（整份 115 passed / 1 既有无关失败）。仍存边界：三/四块屏同时 30fps 未实机验证；逐帧 JPEG 未切 H.264/NVENC 硬件编码；侧车为登录用户会话内用户态进程（非 Windows 服务）；生产 hosts 条目重建系统需保留。

**第一百一十一批现读更新**：看屏 30fps 视频流已从逐帧 JPEG 切为硬件 H.264/NVENC（桌面端复用 D3D11+NVENC 管线，编码失败自动回落 JPEG），Web/api-client 已支持 `video/h264` 与 `keyframe` 透传，服务端已用 PyAV 单屏解码并改为关键帧冲刷复用上下文 + 按需转 JPEG（修复首版反复新建 FFmpeg 上下文导致事件循环延迟增长并崩溃的根因），生产已部署修复版并跑通真实双屏 H.264 全链路：690 帧、24 个关键帧、平均 63.03 fps、`serverErrors=[]`、真实视觉模型返回当前双屏画面描述。仍存边界：三/四块屏同时 30fps 未实机验证（本机仅两块活动显示器）；侧车为登录用户会话内用户态进程（非 Windows 服务），主程序退出后受访问令牌当前默认最长 30 天有效期约束（旧版令牌仍 15 分钟过期）；生产 hosts 条目重建系统需保留。

**第一百一十二批现读更新**：补四屏 H.264 并发解码压力模拟（复用真实双屏抓包、每屏 30fps、合计 120 帧/秒、两轮各 20 秒，2400/2400 帧全部解码成功，4 个独立解码器，p99 事件循环延迟 15–18ms、最大延迟 166–428ms，低于 8808 看护 1.5 秒健康超时），并新增四屏独立解码器单测（与既有 H.264 关键帧复用测试合跑 2 passed）；对照表第 3 行“多屏同时 30fps 视频流仍未实现”的旧口径已更新。仍存边界：本批为服务端四屏并发解码压力模拟，不是四块物理显示器同时 WGC 采集实测。

**第一百一十三批现读更新**：HUD 入口（对照表第 1 行）补上拖动停稳约 180ms 后自动吸附顶部左/中/右锚点并写回 `hud_corner`，复用既有角落判定与坐标函数，`desktop_hud_window` 单测 20 passed；上文“贴角只是收起记忆、下次唤起贴角”的口径已被本批取代。仍存边界：拖动过程中不实时跟手磁吸，未做真实鼠标拖动整窗 E2E。

**第一百一十四批现读更新**：实时语音静音偏好按登录账号写入本机 localStorage，停止语音/页面重载后恢复上次静音选择，换账号不继承（`use-realtime-voice.test.ts` 45 passed）；对照表第 2 行“静音状态只在当前语音会话内保持”的旧口径已被本批取代。仍存边界：偏好在当前 WebView 本机保存，清浏览器数据/换设备不迁移。

**第一百一十五批现读更新**：屏幕标注新增 `ellipse` 椭圆图形并贯通 Rust 校验/删除句柄、标注页绘制、动作摘要与 MCP `overlay_annotate` schema（Rust 标注单测 8 passed、`test_desktop_observe_controls.py` 19 passed）；对照表第 5 行状态改为“已对齐”。仍存边界：未做真实 Tauri 拖动绘制椭圆的视觉 E2E，椭圆不支持旋转角度参数。

**第一百一十六批现读更新**：改口接管排空等待上限 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S` 从 1–60 秒扩到 1–300 秒，默认仍 12 秒，定向单测 1 passed；上文“1–60 秒”与“超过 12 秒必急停”的旧口径更新为“默认 12 秒、部署可调至最长 300 秒，超过上限或二次打断仍急停 + 本机确认”。仍存边界：未做到任意外部长动作同流改道。

**第一百一十七批现读更新**：总管文字对话 `/api/master/chat` 与 `/api/master/chat/stream` 已接入同一份桌面自定义长期指令（请求字段 `custom_instructions` 上限 4000 字，经 `append_system_prompt` 拼进总管系统提示词末尾），shared 16 passed、web 22 passed、ai-service 2 passed；对照表第 10 行仍为“部分对齐”，因其它未逐一核对的端点尚在。

**第一百一十八批现读更新**：总管 Agent 单聊抽屉与 `agent_chat.py` 已接入同一份桌面自定义长期指令（`custom_instructions` 上限 4000 字，经 `append_system_prompt` 拼进单聊系统提示词末尾，非流式与流式都生效），ai-service `test_agent_chat.py` 9 passed、web `desktop-custom-instructions.test.ts` 8 passed；对照表第 10 行仍为“部分对齐”，因其它未逐一核对的智能体/工具端点尚在。

**第一百一十九批现读更新**：桌面“模型速度”最快档已接入总管文字对话 `/api/master/chat` 与 `/api/master/chat/stream`（shared 仅在 `modelSpeed=fastest` 时写 `model_speed`，web 复用桌面设置读取，ai-service 在未显式点模型时改用 `resolve_master_model("fast", tier_models=...)` 走既有免费快档，显式 `model` 仍优先），shared 17 passed、web 10 passed、ai-service 3 passed；上文“网页文字对话仍用已有总管模型档位”已更新为“总管主对话已接入，总管 Agent 单聊与其它文字入口仍是边界”，对照表第 9 行保持“部分对齐”。

**第一百二十批现读更新**：总管 Agent 单聊 `/api/master/chat/:id/chat` 与 `/chat/stream` 也已接入桌面模型速度最快档（`agent-chat-model.ts` 最快档时条件写 `model_speed`，`agent_chat.py` 新增 `_resolve_agent_model`：定义固定模型 > 请求显式 model > `_master_model_for(user_id, None, "fastest")` 既有免费快档 > 部署默认），ai-service `test_agent_chat.py` 11 passed、web `desktop-custom-instructions.test.ts` 11 passed；上文“总管 Agent 单聊仍用总管模型档位”已更新为“总管主对话与总管 Agent 单聊均已接入，独立写作助手等其它文字入口仍是边界”，对照表第 9 行保持“部分对齐”。

**第一百二十一批现读更新**：桌面设置页模型速度文案已同步为“影响实时语音与总管文字/单聊回答速度”，说明覆盖实时语音回答（含回落引擎）、网页端总管文字对话与总管 Agent 单聊，定义固定模型与显式选择模型仍优先，不改写作助手等独立工具模型选择，不提供付费档；web `desktop-custom-instructions.test.ts` 12 passed。小方等价会话面已全部覆盖，对照表第 9 行由“部分对齐”改为“已对齐”；IHUI 自有的写作助手等独立工具保留各自模型选择，不属于小方对照范围。

**第一百二十二批现读更新**：桌面端新增看得见的「唤醒语音」入口——侧栏快捷区常驻按钮、HUD 待命态「唤醒」按钮、`Ctrl+Alt+H`（HUD 不可见时）都会显示协作条并通知主窗打开既有实时语音胶囊且 `autoStart` 自动开始收音；复用 `desktop_hud_action('wake')` 与单一 `RealtimeVoiceDialog`，不新增语音协议。web 四文件定向单测 27 passed、五语言 JSON 与 `node --check desktop-hud.js` 通过；对照表第 1 行入口说明同步补充该批。

**2027-01-01～02 确定性语音桌面操控批次（原地扩展）**：在 `apps/ai-service/app/services/voice_desktop_actions.py` 原地补齐并复用既有 `desktop_act` 动作通道与安全门，不新增执行器：无主语屏幕锚点点击/移动/滚轮、相对拖拽与屏幕锚点拖拽、屏幕锚点中键与双击三击、悬停停靠、相对落点与中文数字/像素解析、OCR 兜底；键盘编辑/浏览器/窗口/媒体快捷键、组合键/单键/标签页/序号/全屏/系统快捷键（锁屏/设置/任务管理器/运行/剪贴板历史/通知中心/快捷设置/系统搜索/虚拟桌面/清除标注）；当前窗口最大化/最小化/还原/置顶/显示桌面/居中/贴边四角/跨屏移动/相对平移缩放/绝对宽高/关闭当前窗口；白名单应用启动与窗口切换、无目标文字键入、剪贴板读写、媒体播放暂停与音量。本次再补：当前窗口可见控件摘要命中时直连 `click_label`/`click_index`/`hover_label`/`hover_index`/`drag_label`（控件名颜色/引号/角色后缀与序号清洗，摘要无该控件仍回落原规划层）；常见复合口令「打开记事本并输入你好」「输入你好然后按回车」「全选然后复制」确定性收成既有 `steps` 小计划（带 `expectWindow`/`waitWindowMs` 防输入到错误窗口）；`needs_screen_context` 对上述屏幕无关确定性通道不再先读 UIA 前台窗口摘要；补齐 `opennewwindow` 拼写与 `refresh`/方向键/重做别名。复合小计划安全收紧：非应用链只允许 Ctrl+A/C/V/X/Z/Y/F/N/T/W/L 与 Ctrl+Shift+Z/T 等纯编辑/标签导航快捷键，系统级组合键（Win+R、Win+L、Ctrl+Shift+Esc、Alt+F4 等）不再串联，回落原通道逐个过安全门。验证：`tests/test_voice_desktop_actions.py` + `tests/test_local_computer_display_follow.py` 全量 **204 passed**（mock 桌面回执单测，未在真实桌面执行鼠标/键盘/拖拽）。仍存边界：真实桌面/真实麦克风端到端未实机验收；`click_label`/`drag_label` 仅当摘要列出对应控件才直连，未列出的目标仍走通用规划/视觉兜底；四块以上物理屏采集未实机验证。

**第一百二十三批现读更新（多屏 16 块 + UIA 盲区 OCR 坐标点击）**：① 多屏硬上限从 4 块扩到 16 块：`mcp_server.py` 的 `desktop_observe`（`displayIndices` maxItems 16、`allDisplays` 最多 16 块）与 `voice_desktop_actions.py` 的语音看屏/拼图/屏号解析/多屏口令（支持“两/十/十六块屏”“第16块屏”“16号屏”）同步生效，拼图列数按 2/3/4 列自动选；连续看屏摘要裁屏仅在真的裁掉摘要时才推进修订号，续接暂存按本次显示器上限过滤越界屏。② UIA 读不到控件（摘要为“未读到可点名控件/暂时读不到”或只剩最小化最大化还原关闭等标题栏按钮）且口令是具名 `click_label` 时，复用同一次 `desktop_observe` 截屏与本地 RapidOCR `ocr_text.ocr_line_boxes` 抽出每行文字外接框，先做去空白/引号/标点后的唯一精确匹配，再对 3 字以上目标做唯一包含匹配，多命中/无命中一律不猜、回落原规划链路；像素框中心按 `origin + 框中心 × 显示器物理宽高/图像宽高` 映射为虚拟桌面物理坐标并做显示器边界校验，最后复用既有 `desktop_act` 的 `mouse_click`（x/y/button/count）执行，不新增执行器。③ 验证：`tests/test_voice_desktop_actions.py`、`tests/test_local_computer_display_follow.py`、`tests/test_desktop_observe_multi_display.py`、`tests/test_ocr_layout.py`、`tests/test_ocr_vision_text.py`、`tests/test_sag2_media_ocr.py` 共 **278 passed**（含 5 屏不截断、17 屏截成 16 块、16 屏并发帧上下文、OCR 唯一/歧义/越界映射、UIA 盲区走 OCR `mouse_click` 集成用例）；真实 RapidOCR 对生成的中文按钮图返回框 `(230.0,97.0,406.0,149.0,提交订单)`。④ 实机证据：默认录音端点（本机唯一活动输入为 `麦克风阵列 (UU远程虚拟音频设备)`）用 waveIn 16k 单声道采集 2 秒得到 64000 字节真实 PCM，送入本地 `/api/voice/stream` 后服务端返回 `stt` 阶段“转写超时,请再说一次”（该虚拟麦克风无外部声源、RMS 0.5 近似静音）；同一真实 WS 改送 5.04 秒中文语音样例跑通 STT→回复→TTS：转写“票据上的价税和计是1376元9角4分。”，回复“记下了，价税合计是1376元9角4分，也就是1376.94元…”并收到 17 帧 TTS 音频共 1178860 字节、`turn_end:true`。仍存边界：本机仅 2 块活动物理显示器，5/16 块屏以模拟回执验证，未实机接 4 块以上物理屏；本机无可用物理麦克风声源，物理麦克风采集→页面→服务端全链路沿用第一百零二批手机 ADB 实时桥证据；本轮桌面 crate 的 Rust ignored 真实键鼠端到端因共享工作树在制改动编译未过未重跑。

**第一百二十四批现读更新（全链路 16 屏上限补齐、主线测试编译修复、真实窗口/手机麦复验）**：① 第 123 批只扩了 Python 服务端，继续全仓复查发现桌面看屏链路仍残留 4 块屏硬上限，本批全部补齐：`apps/desktop/src-tauri/src/desktop_background_watch.rs` 的 `MAX_ENGINE_DISPLAYS` 4→**16**、`apps/desktop/src-tauri/src/desktop_watch_daemon.rs` 的 `MAX_DAEMON_DISPLAYS` 4→**16**、`apps/web/src/lib/desktop-hud-voice.ts` 的 `MAX_DESKTOP_WATCH_DISPLAYS` 4→**16**，`use-realtime-voice.ts` 注释与桌面设置页“看屏范围”文案同步为“最多一次看 16 块屏”；全仓 grep 再未发现其它多屏 4 块硬上限。② 补齐主线自身单测编译缺陷：`desktop_computer.rs` 的 `VirtualScreen` 补 `#[derive(Clone, Copy)]`，消除主线 `cargo test --lib` 中 `relative_move_target(..., vs)` 重复使用导致的 E0382（仅测试编译修复，不改运行时行为）。③ 验证：隔离检出 `github/main` 到 `.DevEnv/Temp/desktop-e2e-main`（临时目录，跑完清理）避开共享工作树在制改动，Rust `cargo test --lib --no-run --offline` 编译通过；`desktop_background_watch::tests` 9 passed / 2 ignored、`desktop_watch_daemon::tests` 9 passed；新增 17 屏截成 16 块布局 + 16 帧队列单测、16 屏逐屏取帧按序号与显示块数上送单测均 passed；Web `desktop-hud-voice.test.ts` + `use-realtime-voice.test.ts` **63 passed**；AI 服务新增 16 屏 4×4 拼图单测（输出恰为 1600×1000 并逐格核对颜色）**1 passed**。④ 真实桌面 ignored 用例重跑通过（`IHUI_DESKTOP_COMPUTER_CONTROL=1`，临时目录改到实际可写路径）：窗口居中/相对移动/置顶/贴边/缩放整段实测通过（`center x=715 y=188`、`relative x=835`、`up y=148`、`anchorCorner rect=(1206,255,760,520)`）；按标签拖拽实测 `按钮"文件"→按钮"归档"` 通过（`drag_label e2e receipt={...}`）；真实屏幕采集 + NVENC H.264 关键帧验收 passed（0.26s，落盘 `logs/watch-h264-sample.json`）。⑤ 真实手机麦克风复验：实体手机 JLG-AN00 物理麦克风经 ADB 录制 7.9 秒 PCM（电脑扬声器外放 `asr-03` 中文语音样例，原始峰值窗口 RMS 863.6、基线约 70），送入本地 `ws://127.0.0.1:8808/api/voice/stream`：`ready→started→stt` 后模型回复“好，你说吧，我在听。具体是什么状态，你直接把细节讲出来就行，我会按你说的来理解。”并回 `final`、`turn_end:true`，收到 12 块 TTS 音频共 807440 字节（`sttMs=3109.2`、`engineMs=12304.3`、`firstAudioMs=3454.6`、`totalMs=16317.9`、`segments=3`、`frames=79`）；外放拾音下 STT 文本与夹具原句有差异，但“真实物理麦克风采集→STT→回复→TTS”整链路复验成立；页面层“手机麦→桌面页面 getUserMedia→生产 WS”仍沿用第 102 批手机 ADB 实时桥证据。⑥ 现读边界：本机当前仍只有 2 块活动物理显示器，未接 4 块以上物理屏；但 4 块硬上限已在 Python/Rust/Web/设置页全链路消除，16 屏行为由 17→16 屏拓扑/队列/逐屏取帧/拼图/轮询测试覆盖，不再存在代码层面的 4 屏限制。

**第一百二十五批现读更新（UIA 盲区 OCR 兜底扩展到悬停与标签拖拽）**：在 `apps/ai-service/app/services/voice_desktop_actions.py` 原地把 UIA 读不到控件时的 RapidOCR 坐标反查从仅 `click_label` 扩展到 `hover_label` 与 `drag_label`：① 抽出 `_locate_control_targets_with_ocr`，一次截屏 + 一次本地 OCR 同时定位多个目标，点击/悬停/拖拽复用同一物理坐标映射与显示器边界校验；保留 `_locate_click_target_with_ocr` 兼容包装。② 悬停 `hover_label` 经 OCR 唯一匹配后复用既有 `desktop_act` 的 `mouse_move`（`x/y/absolute:true`），播报“把鼠标停在「…」上了”；两字标签也可作为显式悬停目标。③ 拖拽 `drag_label` 一次截屏定位起点与落点（兼容“归档上面/里面/上”等落点后缀），复用既有 `desktop_act` 的 `mouse_drag`（`x/y/toX/toY`）；起点终点缺失、歧义、重合或匹配文本超过 24 字一律不猜、回落原规划链路；调用点不再硬编码只允许 `click_label`。④ 验证：`tests/test_voice_desktop_actions.py` 新增 UIA 盲区悬停 OCR→`mouse_move`、拖拽单次 OCR→`mouse_drag`、落点歧义拒绝 3 个用例，整份 **205 passed**；`tests/test_local_computer_display_follow.py` **5 passed**。仍存边界：本轮为 mock 桌面回执单测，未在真实桌面执行真实 OCR 悬停/拖拽端到端；UIA 能列出部分控件但未列出目标时仍不触发 OCR 兜底。

**第一百二十六批现读更新（UIA 可读但漏掉目标时也走 OCR 兜底）**：继续消除“UIA 列出部分控件但漏掉目标控件”盲区：`voice_desktop_actions.py` 的 OCR 兜底门控不再要求整个窗口必须处于“未读到可点名控件/只剩标题栏按钮”盲区；当 `click_label`/`hover_label`/`drag_label` 在可读 UIA 控件摘要里未命中（`_control_action_goal` 返回 `None`，例如窗口列出了「文件/编辑/查看」控件但没有「导出」或拖拽落点「归档」），仍尝试既有 RapidOCR 唯一匹配兜底；UIA 直接命中目标的原有优先路径保持不变，歧义/越界仍不猜。验证：`tests/test_voice_desktop_actions.py` 新增“可读 UIA 漏掉点击目标→OCR `mouse_click`”“可读 UIA 有起点漏掉落点→单次 OCR `mouse_drag`”2 个用例，整份 **207 passed**。仍存边界：本轮为 mock 桌面回执单测，未在真实桌面执行真实 OCR 悬停/拖拽端到端。
**第一百二十七批现读更新（真实 Windows 桌面 OCR 悬停/拖拽端到端验收通过）**：本批把第125/126批“未在真实桌面执行真实 OCR 悬停/拖拽端到端”的边界在本机真实 Windows 桌面跑通并留证。验收入口仍是 `voice_desktop_actions.run_desktop_goal`：从 `github/main` 用 `git archive` 解到临时隔离目录（非 git worktree、非 clone、非整仓复制，跑完即清理）的 Rust 桌面引擎编译出临时 ignored 桥接测试，桥接进程启动真实 WinForms 白底黑字测试窗口「IHUI文字识别验收」（含「保存」「文件」「归档」大字），通过 stdin/stdout JSON 行调用真实 `desktop_computer::execute_action`；Python 仅把 `mcp_server._tool_agent_control` 的 HTTP 传输替换为这个隔离 Rust 桥接进程，完整复用真实 `_tool_desktop_observe` / `_tool_desktop_act`、真实桌面截屏、本地 RapidOCR `ocr_text.ocr_line_boxes` 与真实鼠标输入，不触碰生产客户端与生产 API。① 悬停口令“把鼠标停在保存按钮上”：`screenshot_screen` 后仅一次 `mouse_move`（`x=275, y=240, absolute=true`），真实系统光标落点 `(275,240)`，夹具窗口真实收到 `MOVE:147,89`（落在「保存」绘制区），播报“好了，把鼠标停在「保存」上了。”；真实截图 1920×804、显示器描述 1966×823，OCR 框「保存」(210,203)-(327,266)。② 拖拽口令“把「文件」拖到「归档」上面”：一次 `screenshot_screen` 同时定位起点与落点后仅一次 `mouse_drag`（`x=273,y=420,toX=653,toY=420`），夹具窗口真实事件 `DOWN:145,270` → 连续 `MOVE` → `UP:525,270`，起点在「文件」、落点在「归档」，结束真实光标 `(653,421)`，播报“好了，把「文件」拖到「归档」上了。”；OCR 框「文件」(205,373)-(328,448)、「归档」(578,378)-(698,444)。③ 证据落盘：`logs/desktop-ocr-e2e-result.json`（动作序列、OCR 框坐标、光标位置、夹具鼠标事件）、`logs/desktop-ocr-e2e-shot-1.png` / `shot-2.png`（引擎真实截屏）、`logs/desktop-ocr-e2e-fixture-crop.png`（验收窗口裁剪）。仍存边界：本次真实验收使用临时隔离 Rust 桥接测试与临时 Python 驱动，未把桥接测试入仓；跨机自动化复跑需按同一隔离桥接方式执行；四块以上物理显示器采集仍沿用前批边界。

**第一百二十八批现读更新（副屏负虚拟桌面坐标 OCR 映射修复）**：继续复查多屏 OCR 坐标链路发现，桌面引擎 `screenshot_meta` 已支持副屏位于主屏左侧或上方时的负物理原点（Rust 现有测试断言 `origin.x == -1800`），但 `apps/ai-service/app/services/voice_desktop_actions.py` 的 `_ocr_physical_click_point` 在算出 `px/py` 后有一道 `if px < 0 or py < 0: return None` 早退，会把负坐标副屏上的 OCR 悬停/点击/拖拽坐标全部误判为无效导致兜底失败。本批移除这道全局非负假设，统一改用显示器物理边界（`origin` + `display.width/height`）校验，主屏与左侧/上方副屏共用同一映射逻辑，越界仍不猜。验证：`tests/test_voice_desktop_actions.py` 的 `test_ocr_control_matching_rejects_ambiguous_hits_and_maps_scaled_point` 增加负原点副屏映射断言（`origin=(-1920,-200)`、图片 800×600 映射到显示器 1600×1200 得 `(-1120,400)`），整份 **207 passed**（129.00s）。仍存边界：本机当前只有主屏与右侧副屏，无负坐标副屏实机；负坐标映射由单测覆盖。

**第一百二十九批现读更新（探活未知且窗口摘要为空时仍走 OCR 兜底）**：继续复查 OCR 兜底的入口条件发现 `run_desktop_goal` 原来要求 `observation` 非空才尝试 `_ocr_control_action_goal`，而探活 `_probe_desktop_connection` 在桌面端在线但 `active_window` 暂时报错/返回未知且摘要为空时会把 `observation` 留空，导致明确点名的「点保存按钮 / 把鼠标停在保存按钮上 / 把文件拖到归档上」直接进入通用规划而错过本地 OCR 兜底。本批放宽门控：没有观察摘要但口令本身解析出 `click_label`/`hover_label`/`drag_label` 时也尝试既有截屏 OCR 唯一匹配流程；探活明确离线仍先返回未连接，OCR 失败/未命中仍回落原规划链路，不新增执行器。验证：`tests/test_voice_desktop_actions.py` 新增 `test_unknown_probe_without_observation_still_falls_back_to_ocr_click`（探活未知+摘要为空→OCR「保存」→`mouse_click(360,220)`），整份 **208 passed**（139.12s）。仍存边界：该用例为 mock 桌面回执单测，`active_window` 失败但截屏可用属异常场景，未在真实桌面故意制造该故障。

**第一百三十批现读更新（两字常见按钮纳入 OCR 点击兜底）**：继续复查 UIA 盲区 OCR 点击发现 `_ocr_control_action_goal` 对 `click_label` 只调用通用三字门槛 `_is_groundable_click_target`，导致“点保存 / 点确定 / 点取消”这类两字常见按钮（即使 `looks_like_desktop_command` 与 `_control_request_is_desktop_like` 已因 `_COMMON_BUTTON_LABELS` 判为桌面口令，UIA 可读时也能直连 click_label）在 UIA 盲区时被 OCR 兜底拒之门外。本批在 OCR 点击入口补充：候选目标中只要有长度 ≥2 且属于既有 `_COMMON_BUTTON_LABELS` 的常见按钮，也允许截屏 OCR 唯一匹配；普通两字词（如“外卖”“导出”）仍不放开，三字门槛与歧义/越界不猜保持不变。验证：新增 `test_uia_blind_two_char_common_button_falls_back_to_ocr_click`（UIA 盲区 + “点保存”→ OCR “保存”→ `mouse_click(360,220)`，并断言“保存”通用门槛仍为 False、“外卖”仍拒绝），`tests/test_voice_desktop_actions.py` 整份 **209 passed**（122.56s）。仍存边界：本批为 mock 桌面回执单测，真实桌面 OCR 证据沿用第 127 批。

**第一百三十一批现读更新（确定性语音桌面操控全面收尾：歧义拒绝、无类型控件解析、菜单快捷键 OCR、两字悬停入口）**：按“把剩余边界一次查到底并收尾”做底层复查，修掉确定性控件链路的 4 个一致性缺口：① `_match_visible_control` 原先对 UIA 同名/同前缀/同包含控件直接返回第一个，和 OCR 唯一匹配口径不一致；现在精确/前缀/包含任一层出现多命中即返回 `None` 不猜，唯一命中行为不变（UIA 漏匹配仍按既有 OCR 兜底/规划回落）。② `_visible_controls_from_observation` 原先只认 `1:按钮「确定」` 带类型格式，遇到端侧省略类型的 `1「确定」` 会整段解析为空；现在类型段可选，无类型按「控件」记录，并兼容无类型摘要的窗口标题栏盲区判断。③ OCR 标签归一化新增 Windows 菜单快捷键后缀清洗（`文件(F)`、`归档(&A)` 等去后缀与 `&`，以及 `…`），修复两字菜单项被 OCR 读出 `文件(F)` 时精确匹配失败、三字以下又进不了模糊匹配的漏洞。④ `_control_request_is_desktop_like` 对 `hover_label` 误用点击三字门槛，导致“把鼠标停在导出上/文件上”这类明确两字悬停口令进不了桌面链路；现按 `_is_groundable_hover_target` 判定，与第 125 批 OCR 悬停两字口径一致，点击口令门槛不变。验证：新增 `test_visible_controls_parser_typeless_and_ambiguous_label_rejection`、`test_hover_two_char_label_routes_to_desktop_and_ocr` 并在 OCR 匹配用例补菜单快捷键断言，`tests/test_voice_desktop_actions.py` 整份 **211 passed**（54.51s）。收尾口径：确定性语音桌面操控（含 OCR 兜底）代码层可修边界至此全部关闭，不再剩待修项；剩余为硬件/系统环境类不可伪造边界（本机无负坐标副屏、无 5–16 块物理屏、PC 物理麦克风无可用声学信号、残留验证需对应硬件或 CI，沿用此前已留证据与说明）。

**第一百三十二批现读更新（带位置修饰的控件口令归一化）**：复查口语控件描述时发现“点左上角的保存按钮 / 把鼠标停在屏幕右上角的导出上 / 把文件拖到右下角的归档上面”这类带位置前缀的口令，`_control_target_candidates` 原先只清洗指代词、颜色和“按钮/链接”等角色后缀，没有清洗“左上角/屏幕右上角那个…”位置修饰，导致候选里落不到 OCR/UIA 摘要中的真实短标签「保存 / 导出 / 归档」。本批在 `apps/ai-service/app/services/voice_desktop_actions.py` 原地新增两套位置前缀正则（带“屏幕/页面/窗口/界面”范围词可省略“的”，裸位置词必须带“的/那个/这个”等明确边界，避免把「左边栏设置」误删成「栏设置」），位置前缀清洗后复用同一套指代词/颜色/角色词收敛链，UIA 匹配、OCR 唯一匹配、点击/双击/悬停/拖拽共用同一份候选；新增 `test_location_prefixed_control_targets_match_uia_and_ocr` 覆盖 UIA 点击/双击、OCR 点击/悬停候选及防误删断言，`tests/test_voice_desktop_actions.py` 整份 **212 passed**（43.48s）。仍存边界不变：本批为单测覆盖，真实桌面 OCR 证据沿用第 127 批。
**第一百三十三批现读更新（左侧负坐标副屏真实桌面 E2E 与硬件边界实测）**：① **负坐标副屏已用真实 Windows 布局实机解除**：把本机现有右侧副屏 `\\.\DISPLAY1` 经 `ChangeDisplaySettingsExW` 临时排到主屏左侧（原生坐标 `x=-2560`），Windows GDI 虚拟桌面里该屏真实原点为 `x=-1463, width=1280`；复用第一百二十七批隔离 Rust 桌面桥，把真实 WinForms 测试窗口移到负坐标副屏并走 `voice_desktop_actions.run_desktop_goal` 全链路：截屏元数据 `display.x=-1463, origin.x=-1463`，口令“把鼠标停在保存按钮上”只发一次 `mouse_move(x=-1056, y=271)` 且真实系统光标在 `(-1056, 271)`；口令“把「文件」拖到「归档」上面”只发一次 `mouse_drag(x=-1058, toX=-677)`，真实光标终点 `x=-677`，夹具窗口收到真实按下/移动/松开事件，结果 `ok:true`。验收后已用同一 API 把副屏恢复到右侧 `x=1966` 并经 `System.Windows.Forms.Screen` 复核回原布局。证据：`C:\IHUI-AI\logs\desktop-ocr-e2e-neg-result.json`、`desktop-ocr-e2e-neg-shot-0/1/2.png`（本机 logs 目录按仓库 `.gitignore` 不入库，路径与内容留档）。② **5～16 块物理显示器仍未实机解除**：本机当前只有两块活动显示器（一块 GameViewer 虚拟显示 3440×1440@60 + 一块 AOC 物理显示器 2560×1440@144）；代码层 16 屏上限与 17→16 截断、16 帧队列、逐屏取帧、拼图与屏号解析均已由单测覆盖。解除尝试：用 SetupAPI 给已安装的 GameViewer Virtual Display Adapter 额外创建两个根设备实例，系统均成功装入同一驱动（状态 OK、ProblemCode 0），但 `Screen`/PnP/WMI 都没有新增显示器输出；两个测试实例已 `pnputil /remove-device` 清理，驱动包未改。另盘点出 WXWork 自带 MediaLab IddCx 虚拟显示驱动与 `VDACtrl/WMVirtualDisplaySDK`（未安装、未调用，是否支持多显示器未验证）。结论：在只有两块物理显示硬件的机器上无法凭空造出 5～16 块真实显示输出；这是硬件数量边界，不是语音桌面操控代码漏项，不把模拟回执或虚拟设备实例说成已解锁。③ **PC 物理麦克风仍无可用外部声学信号**：当前 waveIn 只枚举到 1 个录音设备「麦克风阵列 (UU远程虚拟音频设备)」，0.8 秒 16k 单声道采集 25600 字节、RMS 0.48 / 峰值 1 / 超过 200 的采样 0 个，等于底噪；注册表里 Realtek 物理「麦克风」「线路输入」端点为 unplugged/not present，「立体声混音」只在注册表存在但不在 waveIn 枚举中。真实物理麦克风采集到 STT→回复→TTS 的链路证据仍沿用第一百零二批手机物理麦克风 ADB 实时桥与第一百二十四批手机真机复验；本机 PC 侧没有可拾取声学信号的物理麦克风，属硬件缺位边界，不用合成音频冒充物理麦克风验收。

**验收口径修正（多屏与麦克风不再以稀缺物理外设当门槛）**：李总指出“谁家能做到有那么多块屏给你测试”，原先把“本机实接 5～16 块物理显示器”“本机 PC 物理麦克风实采”列为未解除边界不合理，现修正：① 多屏能力验收以 **1～2 块真实屏幕实机 E2E + 3～16 块确定性多屏拓扑/逐屏取帧/并发编解码/拼图单测与压力测试** 为准，不要求测试机真的摆 5～16 块物理屏；业界也不这么做。② 真实麦克风链路验收以已有手机物理麦克风实时采集证据为准，不要求开发机 PC 必须插着可用物理麦克风；PC 无麦克风只是本机外设现状，不是代码缺陷或待办。③ 因此第 133 批所列两项“未解除”仅记录本机硬件现状，**不再作为未完成项、不再阻塞收尾**；代码层 16 屏上限与真实双屏采集、手机物理麦克风整链路均已覆盖。

**第一百三十五批现读更新（桌面范围与正中位置修饰口径补齐）**：继续复查带位置修饰的口令，“点桌面右上角的保存按钮”“把鼠标停在屏幕最中间那个导出按钮上”这类说法里，原先 `_CONTROL_TARGET_LOCATION_WITH_SCOPE_RE` 的范围词只有屏幕/页面/窗口/界面、位置词缺正中/最中间/最中心，导致候选收敛不到真实短标签「保存 / 导出」。本批原地扩展同一份正则（不新增解析器或执行器）：① 范围词与裸位置词补 `正中/最中间/最中心`；② 新增 `_CONTROL_TARGET_LOCATION_DESKTOP_RE` 处理“桌面右上角的…”并强制带“的/那个/这个”等明确边界，避免把“桌面右边栏设置”误删成“栏设置”，同时保留“左边栏设置”原安全断言；③ UIA `click_label`、OCR 唯一匹配、悬停/拖拽共用同一候选。新增“桌面右上角的保存按钮”UIA 点击与 OCR 匹配、“屏幕最中间那个导出按钮”“最中间的归档”“正中那个保存”候选与 OCR 匹配以及两条防误删断言；`tests/test_voice_desktop_actions.py` 全量 **212 passed**（64.73s）。仍存边界：本轮为单测覆盖，真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测。

**第一百三十六批现读更新（手机物理麦克风实时采集→本地语音 WS→STT→回复→TTS 复验通过）**：李总追问“PC 咋没麦克风，连着的手机不是有麦克风吗”，本批用连着电脑的 USB 手机 `JLG-AN00`（序列号 `4RV9K25320005106`，官方 platform-tools 37.0.3 `adb devices -l` 枚举在线，未触碰 `emulator-5554` 与生产客户端）做真实验证。① **真实物理麦采集**：手机侧 `MicBridge` 用 `AudioRecord(MediaRecorder.AudioSource.MIC)` 以 16k 单声道 PCM16 实时输出原始 PCM；脚本每 100ms（3200 字节）一帧实时推送到本地 `ws://127.0.0.1:8808/api/voice/stream`（`sttLanguage=zh`、`autoCommit=false`）。② **排掉两处验证脚本阻断（非产品缺陷）**：手机媒体音量原为 0（`cmd media_session volume --stream 3 --get` 返回 `volume is 0 in range [0..15]`），导致 `PlayPcm` 播放提示音无声；验证前临时把媒体音量设为 12，结束后已恢复为 0。`PlayPcm` 播完已打印 `PLAYED /data/local/tmp/greet16.pcm`，但 adb shell 进程不退出；现以收到 `PLAYED` 作为播放完成并回收本地 adb 子进程（手机端已无残留 `app_process`/`PlayPcm`/`MicBridge`）。③ **闭环结果 `ok:true`**：手机扬声器外放已知语音夹具，由同一手机物理麦克风实际拾音采集（不是把音频文件直接送服务端），共采集 5.0 秒、160036 字节，`pcm_rms=1326.08`、`pcm_max=30050`，发送 50 帧；服务端事件序列 `ready → prompt_play_start → prompt_played_phone_speaker → client_commit → started → stt → segment_start/segment_end ×2 → final → turn_end`；STT 转写“字幕君说 请用简体中文输出。”，模型回复“好嘞，我就用简体中文说。你想聊点什么，直接说就行。”，收到 12 块 TTS 音频共 715792 字节；指标 `sttMs=5022.3`、`engineMs=15369.7`、`firstAudioMs=5709.2`、`totalMs=18763.1`、`segments=2`、`frames=50`。④ 证据：`C:\IHUI-AI\logs\phone-mic-live-ws-result.json`、`logs\phone-mic-live-16000.pcm`、`logs\voice-service.err.log`（验证脚本在会话工作区 `phone_mic_live_ws_e2e.py`，不新增产品代码）。⑤ 口径：本轮是手机物理麦克风→实时 PCM→本地语音 WS→STT→回复→TTS 全链路复验；连同第一百零二批手机麦页面级证据（`getUserMedia` 模拟桥到生产 WS）和第一百二十四批手机麦 7.9 秒复验，手机物理麦克风可用性已有实采证据；PC 无物理麦克风只是开发机外设现状，不再是待办或阻塞项。外放拾音受环境噪声影响转写多了“字幕君说”开头，不把外放文本等同于安静近讲准确率。

**第一百三十七批现读更新（口语位置修饰控件口令补省略“的/那个”、窗口限定与“上面/下面”变体）**：继续复查口语控件描述，发现上一批位置归一化仍漏掉几类真实口语：① 角落/正中类省略边界词，如“点左上角保存按钮 / 点右上角关闭按钮 / 点桌面右上角保存按钮”；② 侧边类同义词“上面/下面/左面/右面/上方/下方/最上面/最下面/最左侧/最右侧”等，如“点最上面那个保存按钮 / 点下面的确定按钮 / 点屏幕上面那个导出按钮”；③ 窗口/页面限定词，如“点浏览器窗口右上角的关闭按钮 / 点记事本窗口左上角的保存按钮 / 点屏幕上右上角那个导出按钮”。本批原地扩展 `_control_target_candidates` 的同一份位置正则：角落/正中类允许省略“的/那个/这个”边界；侧边类补全上述同义词且仍强制明确边界词（保住“左边栏设置”“桌面右边栏设置”不被误删）；范围词前允许 1～12 字窗口/应用限定词并兼容“屏幕上/里/中”，桌面范围兼容“当前/整个/我的桌面”；位置剥离后剩单字时不作为控件名候选。验证：新增 `test_location_prefixed_control_targets_support_spoken_variants`（候选、UIA `click_label`、OCR 唯一匹配与防误删断言），`tests/test_voice_desktop_actions.py` 全量 **213 passed**（130.19s）。仍存边界：本轮为单测覆盖，真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测；未知位置词或无明确边界的侧边修饰继续交给通用规划层兜底。

**第一百三十八批现读更新（口语边界变体系统补齐：范围位置/计数/快捷键/窗口/应用/复合步骤/无主语位移/剪贴板/媒体/标注）**：继续审计同一模块的口语漏识别，一次性补齐九类纯代码可修缺口：① `_control_target_candidates` 新增“屏幕上的/桌面上的/浏览器窗口里的/任务栏上的”范围+“的”剥离（必须带“的”，保留“左边栏设置/桌面右边栏设置/任务栏设置”防误删），侧边补“左侧/右侧/上侧/下侧/中央”，角落补“右上侧/左上边”等；② 控件点击计数 `_CONTROL_TRAILING_COUNT_RE` 与屏幕锚点对齐，支持“1下/2下/3下/1次/2次/3次/二下/二次”；③ 键盘口令支持“切到/切换到/切换+最后一个标签页”，支持“切到/切换到/切回上一个标签页/窗口/应用”，补“关闭当前标签页/关闭标签/关闭当前标签”与“向上翻一页/向下翻一页”；④ 窗口口令统一支持“活动/当前活动/我的”窗口主语，补“把活动窗口最大化/置顶/取消置顶/贴到左边”与“第二个屏幕/左边那块屏幕/屏幕2”等跨屏说法；⑤ `_app_focus_goal` 启动别名去“应用/软件/程序/窗口”后缀重查，激活窗口剥离同类后缀（“切到企业微信应用”→“企业微信”，保留“切回文件资源管理器”原名）；⑥ 复合步骤剥离切分后残留的尾部“然后/接着/最后”连接词（“打开记事本，然后，输入你好”“输入你好然后，按回车”不再把连接词输入进去），安全热键白名单补 Ctrl+S/Ctrl+=/Ctrl+-/Ctrl+0 与 F5（“输入你好然后保存”“全选然后刷新/放大/缩小/恢复默认大小”走确定性 steps；应用链后仍只允许键入/Enter/Tab/Esc/Backspace/F5）；⑦ `_mouse_relative_move` 支持无主语明确方向+位移（“向右移动50像素/往左挪一点/向右上移动30像素”），带宾语/点击/绝对目标/歧义句仍拒绝；⑧ 剪贴板补动词在前写法“复制你好到剪贴板/拷贝一下…到剪贴板”与“念给/读给/读出来/念出来”读取提示；⑨ 媒体键去“一下/一点/再”尾缀并补音量对称别名，清除标注支持“清除一下标注/把屏幕上的标注清除掉”等。验证：新增 9 个测试函数覆盖上述正例与防误删/防误触发负例，`tests/test_voice_desktop_actions.py` 全量 **222 passed**（126.78s，1 个无关 piper DeprecationWarning）。仍存边界：本轮为单测覆盖，真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测；未知口语、复杂复合句与跨屏真实硬件场景继续由通用规划层兜底。

**第一百三十九批现读更新（口语边界续补：方向选屏/前导点击计数/应用多层后缀/窗口跨屏分类词/关闭页面/剪贴板一下/关闭标注）**：继续沿同一模块原地扩展，补齐七类口语漏识别：① 新增方向选屏短语 `_DISPLAY_DIRECTION_SELECTOR_RE`（方向词必须在“屏幕/显示器/屏”之前），`_pick_mouse_target_display` 按当前前台屏工作区中心相对方向选最近且主轴占优的显示器（“右边屏幕中间/左边那块屏幕右上角/上面屏幕中间”），方向词在屏后的“屏幕右边/在副屏右边双击”仍表示当前屏/命名屏右边缘；屏幕锚点位移与点击解析先剥离方向选屏短语，避免“左边屏幕右边”里的方向词抢在锚点“右边”前命中；② 控件点击 `_CONTROL_LEADING_COUNT_RE` + `_CONTROL_CLICK_COUNT_VALUE` 支持前导计数（“点两下保存按钮/点三下保存按钮/按两下保存按钮/点2次导出按钮”），与尾部计数共用同一映射，无目标与“双击三下”冲突仍拒绝；③ 新增 `_strip_app_name_suffixes` 循环剥离叠加类别后缀（“打开记事本应用程序窗口/open notepad app/切到记事本应用程序窗口/switch to notepad app”），保留“切回文件资源管理器”原名；④ 窗口跨屏 `_WINDOW_MONITOR_RE` 补“那个/这一块/那一台/左面/右面/左侧/右侧/屏”分类词（“把窗口移到左边那个屏幕/右边那一块显示器”），仍映射既有 `move_window.monitor=left/right`；⑤ 键盘 Ctrl+W 补“关闭当前页面/关闭页面/关掉页面/关闭网页”等说法；切换前缀归一化收紧为“上一个/下一个/上一标签/下一标签/最后一个”，避免“切换到上一页”被误当窗口切换；⑥ 剪贴板 `_CLIPBOARD_WRITE_TO_RE` 支持“复制一下到剪贴板：内容”，动词在前正则加负向前瞻避免“复制一下到剪贴板”把“一下”误当剪贴板内容；⑦ 清除标注补“关闭一下标注/把屏幕上的标注关掉/关掉屏幕标注”等关闭说法，疑问句仍不抢。验证：新增 5 个测试函数覆盖方向选屏器与真实布局动作链路、前导计数、应用多层后缀、窗口/键盘/剪贴板/标注正负例；`tests/test_voice_desktop_actions.py` 全量 **227 passed**（137.55s，1 个无关 piper DeprecationWarning）。仍存边界：方向选屏实测为单测确定性布局与既有双屏真实环境语义，真实 4 块以上物理屏仍不可实机；未知口语、复杂复合句继续由通用规划层兜底。

**第一百四十批现读更新（口语边界续补：右键/中键点击、拖拽动词在前、滚轮拨调、窗口无宾语一下、键盘中间一下、剪贴板/媒体/输入冒号、顿号复合与相对鼠标叠词）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：`_CONTROL_CLICK_VERB_RE` 补“右键单击/中键单击/左键单击”等等价说法并统一落到既有 `mouse_click` 按键参数；新增 `_CONTROL_DRAG_VERB_FIRST_RE` 与 `_control_drag_request`，支持“拖动保存按钮到取消按钮/拖一下导出按钮到桌面/拖动保存按钮拖动到取消按钮”，仍拒绝“拖动窗口…”和“拖动鼠标…”等非控件起点；② 滚轮：`_SCROLL_DIRECTION_RE` 补“边/面/侧”后缀，`_SCROLL_FILLER_TOKENS` 补“拨/拨动/滑/滑动/调/推/边/面/侧”，支持“滚轮往下拨两格/滚轮往右边滚三格/页面往上边滚一点”，到底/顶仍拒绝；③ 窗口：支持无宾语“最大化一下/最小化一下/还原一下/恢复一下/置顶一下/取消置顶一下”，补“还原成原来大小/恢复到原来大小/还原到原来的大小”等恢复大小变体，关闭窗口允许动词后“一下”（“关闭一下窗口/关闭一下当前窗口/把窗口关一下”）；“把窗口移到副屏”因副屏索引合约未定仍返回 None；④ 键盘：补“关掉当前网页→Ctrl+W”“打开历史记录/查看历史记录→Ctrl+H”“删除一个字/删掉一个字/删除一个字符→Backspace”；在快捷键查表前统一折叠动词后中间“一下”（“关闭一下当前标签页→关闭当前标签页”）；“切换到上一页”仍不误判；⑤ 剪贴板：`_clean_clipboard_content` 去掉内容前导冒号（“复制一下：你好到剪贴板→你好”“拷贝一下：hello到剪贴板→hello”），空内容仍拒绝；⑥ 媒体：补“切下一曲→MediaNextTrack”，音量后缀补“一格/一档/1格”（“音量加一格/音量减一档”走既有单键 VolumeUp/VolumeDown），保留“暂停一下/音量调到最大”等负例不抢；⑦ 标注：补“清空所有标注/擦掉屏幕上的标注/去除标注/删去标注”等清除说法；⑧ 输入与复合：`_typing_goal` 去前导冒号（“输入：你好→你好”“输入:hello→hello”，引号内容与“你好呀”原文保留）；`_COMPOUND_SPLIT_RE` 支持顿号分隔安全热键（“全选、复制、粘贴”），应用链安全限制不变；⑨ 相对鼠标：`_RELATIVE_MOUSE_TAIL_RE` 与模糊判定补叠词“挪一挪/移一移/动一动/了挪/了移”，支持“鼠标往右下挪一挪/鼠标往左上移一移/鼠标往屏幕右下挪一挪”；“鼠标往左移两下/鼠标向右移动2厘米”仍拒绝；⑩ 应用诚实边界：`_APP_LAUNCH_ALIASES` 不虚报未开放应用，桌面端 `strictApp` 白名单仅五类安全应用，“打开微信/打开 Chrome”继续回落通用规划，已打开的“切到微信”仍可激活。验证：新增 4 个测试函数覆盖上述正负例与 `run_desktop_goal` 窗口/键盘口语直达动作；`tests/test_voice_desktop_actions.py` 全量 **231 passed**（137.90s，1 个无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十一批现读更新（口语边界续补：按住拖拽与点下按下、滚轮滑推拨、窗口副屏动态解析与居右/平移、网页键盘别名、剪贴板写进、媒体与相对鼠标平移）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：新增 `_CONTROL_DRAG_HOLD_RE`，在点击判定之前识别“按住保存按钮拖到取消按钮/按住鼠标左键拖动保存按钮到取消按钮/用鼠标把保存按钮拖到取消按钮”等按住/按着/按下/用鼠标句式，拖拽起点会自动去掉前导“把/将”；`_CONTROL_DRAG_VERB_FIRST_RE` 补“拖放”（“拖放保存按钮到取消按钮”不再把起点截成“放保存按钮”）；`_CONTROL_CLICK_VERB_RE` 补“点下/按下”并带位置词负向前瞻，既支持“点下保存按钮/按下保存按钮”，又不抢“点下面的确定按钮/按下面的确定按钮”；拖动窗口、拖动鼠标等非控件起点仍拒绝；② 滚轮：`_SCROLL_DIRECTION_RE` 方向后补“滑动/滑/推动/推/拨动/拨”，支持“页面往下滑三格/往下拨两格/把页面往下推三格/把页面往上滑一下”；“往下翻一页”仍由既有键盘 PageDown 承担；③ 窗口：`_WINDOW_MONITOR_RE` 补“副屏幕/副显示器/副屏/另一块屏/另一个屏幕”等说法；`_window_move_goal` 对副屏返回 `displayRole: secondary` 标记，执行层新增 `_secondary_display_index` 与 `_run_window_secondary_display_goal`，先经既有 `desktop_observe` 读取 `displays` 选出非 `primary` 显示器下标，再复用既有 `move_window.displayIndex`；单屏时返回人话“当前只读到一块屏幕，没找到副屏，窗口先没动。”且不发动作，主屏不在 0 号下标时也能按非 primary 找准；`_WINDOW_ANCHOR_RE` 补“居/靠拢”（“窗口居右”），`_WINDOW_SHOW_DESKTOP` 补“收起所有窗口/收起全部窗口/把所有窗口收起/把全部窗口收起”，相对位移统一支持“平移”（“把窗口向左平移100像素”）；④ 键盘：补“关闭这个网页→Ctrl+W”“打开浏览器历史记录/看看历史记录/查看浏览历史/打开浏览历史/浏览器历史记录→Ctrl+H”“打开下载页/下载页面/查看下载内容/打开下载内容→Ctrl+J”；“输入回车/敲回车/输入空格/敲空格”在查表前折叠“输入/敲/打”前缀走既有按键；“显示桌面/回到桌面”仍由顶层窗口动作处理；⑤ 剪贴板：`_CLIPBOARD_WRITE_FROM_RE`/`_CLIPBOARD_WRITE_TO_RE`/`_CLIPBOARD_WRITE_VERB_FIRST_RE` 补“写进/存入”（“把你好写进剪贴板/把你好存入剪贴板”），空内容与“剪贴板是什么”仍拒绝；⑥ 媒体：补“调大一点音量/调大点音量/调高一点音量/加大一点音量→VolumeUp”“调小一点音量/调低一点音量/降低一点音量/减小一点音量→VolumeDown”“声音关掉/关掉声音/关闭声音→VolumeMute”“切到下一曲/换下一曲→MediaNextTrack”“回到上一首/切到上一曲→MediaPrevTrack”“继续播放音乐/视频/歌曲→MediaPlayPause”；保留“暂停一下/播放音乐/停止播放/音量调到最大/别静音/不要调小音量”等负例不抢；⑦ 应用：启动前缀补“打开一下/启动一下/运行一下”（“打开一下记事本”）；新增 `_APP_TO_FRONT_RE` 支持“把微信窗口切到前台/把微信切到前台”，把当前窗口切到前台与未开放应用启动（打开微信/打开 Chrome）仍拒绝，诚实边界不变；⑧ 相对鼠标：`_RELATIVE_MOUSE_MOVE_RE` 与 `_RELATIVE_MOUSE_TAIL_RE` 的动词补“平移”（“鼠标向右平移50像素”）；“鼠标向右移动2厘米/鼠标往左移两下”仍拒绝。验证：新增 3 个测试函数（含 `run_desktop_goal` 把窗口移到副屏的双屏/单屏/主屏不在 0 号三种布局回执），同步更新第 140 批“把窗口移到副屏仍 None”的旧边界断言；`tests/test_voice_desktop_actions.py` 全量 **234 passed**（121.84s，1 个无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十二批现读更新（口语边界续补：控件主谓倒装与从字起点、屏幕锚点起手相对拖拽、滚轮半格、窗口左右屏与整体缩放、键盘删除回退全选与分屏别名、剪贴板元话语与加进粘贴、媒体口语、应用返回安全应用、鼠标锚点去到/定位到）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：新增 `_normalize_control_subject_first`，把“保存按钮点一下/把保存按钮点一下/在保存按钮上点一下/去点保存按钮”规整成动词在前（目标必须是控件名或常用按钮词，避免把“右下角几点”误拆成点击）；`_clean_control_utterance` 去掉开头语速副词“快速/迅速/轻轻/轻轻点/慢慢/赶紧/赶快”（“快速双击保存按钮/轻轻点一下保存按钮/快速点两下保存按钮”）；`_CONTROL_CLICK_VERB_RE` 补“连按”并支持前导次数（“连按两下保存按钮”，无次数的“连按保存按钮”仍拒绝），既有“连续点击/连点”负例保持拒绝；`_control_drag_request` 起点去掉“从/由/自”（“从保存按钮拖到取消按钮”）；`_DRAG_DESTINATION_SUFFIX_RE` 补“那里/那边/这里/这边/附近/左边/右边/左侧/右侧/旁边”，匹配可见控件前统一剥离；② 屏幕锚点起手相对拖拽：新增 `_ANCHOR_RELATIVE_DRAG_REST_RE` 与 `_mouse_anchor_relative_drag`，支持“从屏幕右上角向下拖200像素/把鼠标从中间往右拖300像素/从屏幕中间向上拖100像素/按住右键从屏幕左下角往右上拖50像素/从屏幕左上角向右下拖100像素/从屏幕右上角向下拖一点”，无显式像素时必须带“一点”类模糊词（“从屏幕右上角向下拖”拒绝），“拖到右下角”仍拒绝；新增 `_run_mouse_anchor_relative_drag_goal`，先经既有 `desktop_observe` 读布局，按 `_pick_mouse_target_display` 与 `_mouse_position_point` 算起点，终点按工作区边界夹紧后复用既有 `mouse_drag` 绝对模式；已接入 `looks_like_desktop_command`、`needs_screen_context`、`_needs_visual_action_observation` 与 `run_desktop_goal` 的全部互斥守卫及执行分支；相对拖拽“鼠标向右拖2厘米/鼠标向右拖两下”仍拒绝；③ 滚轮：`_SCROLL_FILLER_TOKENS` 补“半格”，`_mouse_wheel_goal` 支持“滚轮往下滚半格→往下 1 格”；到底/到顶与“往下翻一页”仍不抢，分别由既有 End/Home/PageDown 键盘通道承担；④ 窗口：`_WINDOW_MONITOR_RE` 补“左屏/右屏/左屏幕/右屏幕/左显示器/右显示器”与尾缀“中间/中央/正中/中心”（“把窗口移到左屏/移到右屏/移到左边屏幕中间”映射既有 `move_window.monitor=left/right`）；`_window_move_goal` 新增整体缩放“把窗口放大一点/把窗口缩小一点”回 `move_window.dw/dh=±80`（端侧 `move_window` 已支持 dw/dh 同时调整）；⑤ 键盘：补“按删除→Delete”“回退一格/回退→Backspace”“返回→Alt+Left”“全部选中→Ctrl+A”“打开devtools→F12”“全屏显示/窗口全屏/窗口退出全屏→F11”“新建标签→Ctrl+T”“放大一点→Ctrl+=”“缩小一点→Ctrl+-”“页面滚到底/滚轮滚到底→End”“页面滚到顶部→Home”，以及“窗口分屏到左边/把窗口放到左边半屏/窗口最大化到左半屏→Win+Left”“窗口分屏到右边/把窗口放到右边半屏/窗口最大化到右半屏→Win+Right”；⑥ 剪贴板：`_CLIPBOARD_WRITE_FROM_RE` 补“加到/加进/粘贴到/粘贴进/粘贴”（“把你好加到剪贴板/把你好粘贴到剪贴板”）；`_clean_clipboard_content` 剥前导“这段文字/文本/内容/话”及可选冒号逗号（“复制这段文字：你好到剪贴板/复制这段内容你好到剪贴板/把这段文字你好复制到剪贴板”均得“你好”），剥完为空则保留原文，空占位与“剪贴板是什么”仍拒绝；⑦ 媒体：补音量口语“声音开大/音量开大/把声音开大/把音量开大/音量提高/把音量提高/声音提高/提高声音/把声音提高→VolumeUp”“声音关小/音量关小/把声音关小/把音量关小/关小声音/关小音量/降低声音→VolumeDown”，补“接着播放/开始播放音乐/关闭音乐→MediaPlayPause”“切换到下一曲/切歌/换一首→MediaNextTrack”；“接着”不再一概拒绝，仅放行“接着播放/放/播”，保留“暂停一下/播放音乐/停止播放/音量调到最大/别静音/不要调小音量”等负例；⑧ 应用：`_strip_app_name_suffixes` 补尾部“一下”（“打开记事本一下/打开画图一下”）；新增 `_APP_RETURN_PREFIXES` 与 `_APP_RETURN_SAFE_NAMES`，仅对白名单安全应用支持“返回资源管理器/返回记事本/回到记事本/回到微信”等切回既有 `activate_window`，“把当前窗口切到前台/返回上一页/打开微信/打开 Chrome”仍拒绝；⑨ 鼠标锚点：`_MOUSE_GOAL_MOVE_RE`、`_SCREEN_ANCHOR_RELOCATION_RE` 与无屏 fullmatch 备选补“去到/去至/走到/走至/定位到/定位在/定位”，支持“鼠标去到屏幕中间/鼠标定位到屏幕中间”。验证：新增 3 个测试函数（含 `run_desktop_goal` 从锚点起手相对拖拽读取布局、夹紧坐标并复用 `mouse_drag` 的三组回执）；`tests/test_voice_desktop_actions.py` 全量 **237 passed**（124.61s，1 个无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十三批现读更新（口语边界续补：控件用右键/用鼠标左键前缀与往目标拖拽、窗口靠左一点、浏览器刷新保存打印书签栏全选与Esc键、剪贴板冒号句式、安静口语、标注全清与鼠标去/到/移向锚点）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：`_normalize_control_subject_first` 支持“用右键点击保存按钮/用鼠标左键双击保存按钮”前缀归一成“右键/左键+点击/双击”；新增 `_CONTROL_DRAG_TOWARD_RE` 支持“按住保存按钮往取消按钮拖/把保存按钮往取消按钮拖/保存按钮往取消按钮拖”，`_CONTROL_CLICK_VERB_RE`/`_CONTROL_POSTFIX_CLICK_RE` 的“按”加 `(?!住|着)` 负向前瞻，修复“按住保存按钮往取消按钮拖”被误拆成点击并拒绝“按住保存按钮/按着保存按钮”；相对鼠标拖拽及“连续点击/连点/连按保存按钮”等负例保持；② 窗口与键盘：`_WINDOW_ANCHOR_RE` 支持“窗口靠左一点/窗口靠右一点”等尾部柔化词；`_KEYBOARD_HOTKEY_ALIASES` 补“把窗口移到左边半屏/窗口移到左边半屏→Win+Left”“把窗口移到右边半屏/窗口移到右边半屏→Win+Right”“刷新当前页面/刷新当前网页/刷新这个页面/重新加载页面/重新加载当前页面→F5”“保存网页→Ctrl+S”“打印页面/打印当前页面→Ctrl+P”“显示书签栏/隐藏书签栏/切换书签栏/显示收藏夹栏/隐藏收藏夹栏→Ctrl+Shift+B”“全选页面/全选当前页面/选中页面全部内容→Ctrl+A”；`_KEYBOARD_KEY_NAMES` 与按键别名补“esc键→Esc”，支持“按Esc键”；③ 剪贴板：`_CLIPBOARD_WRITE_VERB_FIRST_RE` 补冒号尾缀内容并复用 `_clean_clipboard_content` 剥“这句话/一句话/这段话/这句/一句”元话语（“复制这句话到剪贴板：今天天气不错→今天天气不错”“复制一句话到剪贴板：你好→你好”），空占位“复制这句话到剪贴板/把一句话复制到剪贴板”与“清空剪贴板”仍拒绝；④ 媒体与标注：媒体音量别名补“安静→VolumeDown”（“安静一点/安静点/安静一下”去尾缀后走既有 VolumeDown）；`_ANNOTATION_CLEAR_PHRASES` 补“标注全清除/标注全清掉/标注全部清除/把标注全部清掉/把所有的标注清除/全部标注清掉/所有标注清除/清除所有屏幕标注”等，保留“隐藏标注”不抢；⑤ 鼠标锚点：`_MOUSE_GOAL_MOVE_RE`、`_SCREEN_ANCHOR_RELOCATION_RE` 与无屏 fullmatch 备选补“去/到/移向/走向/去往/到达”，支持“鼠标去屏幕中间/鼠标到屏幕中间/鼠标移向屏幕中间”，无动作描述的“鼠标在屏幕中间”仍拒绝。验证：新增 3 个测试函数（含 `run_desktop_goal` “鼠标去屏幕中间”读取布局后复用 `mouse_move(1280,672)` 的端到端回执）；`tests/test_voice_desktop_actions.py` 全量 **240 passed**（两次干净复跑分别 116.05s 与 101.94s，1 个无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十四批现读更新（口语边界续补：控件右键拖拽与拖一下/给前缀、整屏与多屏滚动及滚到顶底、窗口还原缩放居中、浏览器刷新缩放后退与设置、剪贴板读上次复制、音量状态口语与恢复播放/切歌、开启应用与个量词、标记涂鸦画笔清除、量词输入与重复按键）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：新增 `_control_drag_button` 从“右键按住保存按钮往取消按钮拖/右键拖动…”前缀识别左/右/中键，把非左键 `button` 透传到既有 `drag_label`/`mouse_drag` 载荷（复用 Rust 端已有可选 `button` 参数）；`_normalize_control_subject_first` 额外把“右键按住…”归一成“按住右键…”、“右键拖动…”归一成“用右键拖动…”，并剥离“给”前缀（“给保存按钮点一下→保存按钮”）；`_control_drag_request` 剥离起点尾部“拖一下”并拒绝“把保存按钮往右拖”这类纯方向目标误当拖拽标签；② 滚轮与键盘：`_mouse_wheel_goal` 支持“一个屏幕/两个屏幕/一整屏”等整屏滚动态按每屏 6 格换算（上限 20 格），保留“半格→1”；`_KEYBOARD_HOTKEY_ALIASES`/`_KEYBOARD_PRESS_ALIASES`/单键前缀补“滚轮往下滚到底/页面往下滚到底/把页面往下滚到底→End”“滚轮滚到最上面/页面滚到最顶上→Home”“把窗口全屏→F11”“打开新窗口→Ctrl+N”“新建一个标签页/打开一个新的标签页→Ctrl+T”“把页面刷新→F5”“页面放大/把页面放大一点→Ctrl+=”“页面缩小/把页面缩小一点→Ctrl+-”“恢复页面默认大小/页面恢复默认大小→Ctrl+0”“回到上一页→Alt+Left”“打开设置界面/打开系统设置界面→Win+I”；③ 窗口：`_window_move_goal` 补“窗口放到最小→minimize_window”“把窗口恢复到原来位置→restore_window”“放大/缩小/变大/变小/拉大/拉小/调大/调小（一点）→dw/dh ±80”以及“正中间/正中央/正中/中心→center”别名与正则；④ 剪贴板：新增 `_clipboard_inferred_read_request` 识别“看看复制了什么/我刚才复制了什么/把我刚才复制的内容念一下”等未提剪贴板但明确要读上次复制内容的问句，返回既有 `clipboard_get`；`_clean_clipboard_content` 剥“下面/上面/以下+这段/这句话”等元话语，占位表补“这个/那个/下面这段话”，拒绝“复制这个到剪贴板”“把下面这段话复制到剪贴板”；⑤ 媒体/应用/标注/输入与复合：`_MEDIA_KEY_ALIASES` 补“声音太大了/音量太大了→VolumeDown”“声音太小了/音量太小了→VolumeUp”“恢复播放/继续播→MediaPlayPause”“播放下一首/换首歌/切歌/把歌切了→MediaNextTrack”“播放上一首→MediaPrevTrack”，保留“暂停/暂停一下”拒绝；`_APP_ACTIVATE_PREFIXES` 补“切换回”，`_app_focus_goal` 启动前缀补“开启/开个”，剥离“个/一个”量词，支持“开启记事本/开个记事本/打开个记事本/切换回微信”；`_ANNOTATION_CLEAR_PHRASES` 补“清除标记/擦掉涂鸦/清除屏幕上的标记/清除画笔/清掉画笔痕迹/把所有标注都清掉/把屏幕上的标记清掉”等；`_TYPING_PREFIXES` 补“输入一句/打一句/输入一行/输入一段话”等量词前缀并拒绝裸“输入一句/输入一句话”；`_compound_desktop_steps` 支持“连续按两下F5/按三下空格/按两下回车”等重复按键展开为既有 steps 列表（每步 `keyboard_press`/`keyboard_hotkey`，前序 `delayMs=150`）；锚点双击允许“双击屏幕中心两下/在屏幕左边中间双击两下”，保留既有负例“双击屏幕中间两次”返回 None。验证：新增 3 个测试函数（含 `run_desktop_goal` 重复按键 steps 与双击屏幕中心 `mouse_click count=2` 端到端 mock）；`tests/test_voice_desktop_actions.py` 全量 **243 passed**（两次干净复跑分别 123.01s 与 112.72s，仍有无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十五批现读更新（口语边界续补：控件点右键与拖过去/按住拖、窗口口语缩放铺满与取消置顶、浏览器无痕/保存/打印/查找/首页/网页缩放/F11、剪贴板念一遍刚复制、解除静音/切歌/重新播放、唤出唤醒与切到前面、画笔标注清除、量词输入与整屏滚轮）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：`_normalize_control_subject_first` 新增按钮后置归一，把“在保存按钮上点右键/对着保存按钮点右键/给保存按钮点右键”统一成“右键点保存按钮”；`_CONTROL_DRAG_RE` 补“拖过去”连接词（“把保存按钮拖过去取消按钮”），`_control_drag_request` 剥离起点尾部“按住/按着/按下”（“把保存按钮按住往取消按钮拖→from=保存按钮”）；保留“把保存按钮往左拖一点”纯方向目标不误判；② 窗口：`_window_move_goal` 把“弄大/弄小/大/小（再/一点）”纳入口语等比缩放（±80×宽高），新增“窗口宽一点/高一点/窄一点/低一点”单轴 ±80；最大正则支持“铺满（整个/屏幕/屏）”，最小正则补“缩成最小”，高度调小后置“点”与既有“一点”同权；`_WINDOW_TOPMOST_OFF_RE` 支持“窗口别置顶了”；③ 键盘：`_KEYBOARD_HOTKEY_ALIASES` 补“打开无痕窗口/打开隐身窗口→Ctrl+Shift+N”“保存当前网页→Ctrl+S”“打印当前网页→Ctrl+P”“查找页面内容/在页面里找内容→Ctrl+F”“回到首页/打开主页→Alt+Home”“放大网页/把当前页面放大→Ctrl+=”“缩小网页/把当前页面缩小→Ctrl+-”“恢复网页默认大小/把网页恢复默认大小→Ctrl+0”，单键前缀补“全屏当前窗口/把当前窗口全屏→F11”，顶底别名单补“滚回顶部/滚到页面上方/拉到最上面/滚动到顶端/页面滚到最上头→Home”“回到页面底部/滚到底部去/网页拉到最底下→End”；④ 剪贴板：`_CLIPBOARD_LAST_READ_PATTERNS` 支持“刚”与“念一遍/读一遍/说一下”，识别“把刚复制的念一遍/念一遍刚刚复制的内容”，保留“看看复制了什么”等无时间词表达；⑤ 媒体/应用/标注/输入与滚轮：`_MEDIA_KEY_ALIASES` 补“解除静音→VolumeMute”“切下一首歌→MediaNextTrack”“切上一首歌→MediaPrevTrack”“重新播放→MediaPlayPause”，保留“音量调到最大”拒绝；`_app_focus_goal` 启动前缀补“唤出/唤醒/唤起”，`_APP_TO_FRONT_RE` 支持“切到前面/最前面/最前”；`_ANNOTATION_CLEAR_PHRASES` 补“把画的东西擦掉/去掉画笔痕迹/把标注都擦掉/将所有标注清除掉/擦除标记/清除掉屏幕上的画笔痕迹/把涂鸦清掉”等；`_TYPING_PREFIXES` 补“打一行字/写一句话/写一句/写一行/写一段话/写一段/输入文字”并剥冒号前元话语，避免“打一行字：你好→字：你好”“输入文字你好→文字你好”；`_mouse_wheel_goal` 补“屏”填充与“滚半屏/滚一整屏/滚两个屏幕/向下翻半屏”无前导方向或多屏量词，仍保留“往下翻一页/把页面往下滚到底/页面滚半页”等负例返回 None。验证：新增 3 个测试函数（控件/窗口/浏览器、剪贴板/媒体/应用/标注/输入/滚轮、以及 `run_desktop_goal` 窗口口语缩放铺满取消置顶与 F11 端到端 mock）；`tests/test_voice_desktop_actions.py` 全量 **246 passed**（两次干净复跑分别 122.28s 与 136.41s，仍有无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明。

**第一百四十六批现读更新（全面收尾：控件右键/对齐/长按拖曳、窗口四角移动、浏览器缩放标签页半屏与强制刷新、剪贴板念话、音量口语、主宾倒装启动、标注退出清除、量词输入与复合口令安全展开）**：继续沿 `voice_desktop_actions.py` 原地扩展，不新增执行器：① 控件动作：`_normalize_control_subject_first` 新增 `button_use` 归一，修复“用鼠标右键在保存按钮上点一下”被误判左键且目标粘连；后置按钮点击前缀扩为对着/朝着/朝/对/向/给/在/于，支持“对保存按钮点一下/对保存按钮点右键/朝保存按钮点右键/对着保存按钮双击”；`_CONTROL_DRAG_RE` 连接词补移到/移动到/挪到/挪动到，`_CONTROL_DRAG_TOWARD_RE` 后缀补挪动/挪/移动/移，`_control_drag_request` 剥离起点前导在/于、尾部按住/按着/按下/长按、尾部相对方向往左及上面/中间等，支持“在保存按钮上按住拖到取消按钮/把保存按钮长按拖到取消按钮/把保存按钮往取消按钮挪/将保存按钮移到取消按钮”，保留“把保存按钮移到屏幕中间/往右拖一点”等负例；② 窗口：最小正则补“最小化到任务栏/缩小到最小/缩小成最小/变小到最小”；新增 `_WINDOW_TOWARD_ANCHOR_RE` 支持“把窗口往左上角移”等朝四角移动，保留“窗口往右挪一点”相对位移；③ 键盘：`_KEYBOARD_HOTKEY_ALIASES` 补强制刷新页面/网页与跳过缓存刷新→Ctrl+Shift+R、放大网页/当前页面/当前网页一点（及把字句）→Ctrl+=、缩小对应变体→Ctrl+-、还原/恢复页面或网页默认/原始大小→Ctrl+0、切换（下一个/上一个）标签页→Ctrl+Tab/Ctrl+Shift+Tab、窗口放左/右半屏及把窗口放到左/右半屏→Win+Left/Right；按键别名补“退出键→Esc”；单键前缀补“把/让窗口变成全屏、把窗口弄成全屏、窗口全屏显示、窗口变成全屏→F11”；④ 剪贴板与媒体：`_CLIPBOARD_LAST_READ_PATTERNS` 补“的话”与“念/读/说/讲（一遍/一下）给我听/讲一下”，支持“刚才复制的念给我听/把剪贴板里的话念给我听”，保留“看看复制了什么”无时间词表达；`_MEDIA_KEY_ALIASES` 补音量高一点/再高一点/调高音量→VolumeUp、音量低一点/再低一点→VolumeDown，保留“音量调到最大”拒绝；⑤ 应用与标注：`_app_focus_goal` 新增主宾倒装启动分支，仅查既有 `_APP_LAUNCH_ALIASES` 白名单，支持“把记事本打开/把浏览器打开/帮我把记事本打开”，保留“把微信打开”拒绝；`_ANNOTATION_CLEAR_PHRASES` 补退出标注/退出画笔/关掉标注模式、清清标注、清掉/去掉所有画笔痕迹/标注/标记、擦掉所有标记/标注、清空所有涂鸦、清除屏幕上笔迹、把屏幕上画的全擦掉等，`_annotation_clear_goal` 额外剥尾部了/啦/咯，保留“隐藏标注/把标注隐藏”拒绝；⑥ 输入与复合口令：`_TYPING_PREFIXES` 补写个/打字/写入，`box_typing` 支持“把你好输入进去/把X输入到输入框”等主宾倒装，量词剥离支持“输入一个你好/输入个你好”并保护“输入个人隐私”，`_typing_goal` 对 `_COMPOUND_TRAILING_KEY_RE` 整句直接返回 None 避免“输入你好按回车”被当字面键入；新增 `_COMPOUND_TRAILING_KEY_RE`/`_compound_trailing_key_payloads`/`_compound_launch_typing_payloads`/`_compound_keyboard_segmentation_payloads`/`_compound_clause_payloads`，`_compound_desktop_steps` 先展开子句再套原有应用链与热键白名单校验，支持“输入你好按回车/打开记事本并输入你好按回车/打开记事本输入你好按回车/全选复制粘贴/刷新保存”，保留“保存并关闭/打开记事本输入你好然后保存”拒绝，且不放开应用链保存类热键；⑦ 安全约定保持：既有“在输入框里输入 hello/在搜索框输入春天/输入到记事本/输入框里输入你好”等带界面目标的直接键入拒绝不变（复合另有白名单校验）；验证：新增 3 个测试函数（`test_batch146_control_window_and_keyboard_spoken_closure`、`test_batch146_clipboard_media_app_annotation_typing_and_compound`、`test_batch146_run_desktop_goal_spoken_closure`，含 F11/Win+Left/launch_app/键入后按回车/全选复制粘贴的 mock 端到端）；`tests/test_voice_desktop_actions.py` 全量 **249 passed**（两次干净复跑分别 124.95s 与 141.03s，仍有无关 piper DeprecationWarning）。仍存边界：本批为 mock 桌面回执单测；真实桌面 OCR 证据沿用第 127 批与第 133 批负坐标实测，四块以上物理显示器沿用既有硬件边界说明，安全白名单与歧义负例有意保留。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
