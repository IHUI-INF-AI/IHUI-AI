# IHUI 桌面操控与官方 OpenAI Skydive 功能对照(2026-12-24)

> 平台范围:IHUI Windows 桌面端(平台独占);官方 Skydive 以 2026-12-18 起提供的 Windows 版能力为参照。
> 官方依据:OpenAI Skydive 产品页 <https://openai.com/index/skydive/> 与帮助文档 <https://help.openai.com/en/articles/12809691-using-skydive-on-macos>(检索日期 2026-12-24)。官方页面与帮助文档可能随版本更新,本表只代表检索当时可确认的能力描述。
> 结论先说:**不是逐项一模一样**。本表把已对齐、部分对齐和未实现分开写,避免把"能做类似的事"说成"和官方完全一致"。

## 1. 逐项对照

状态口径:
- **已对齐**:用户可感知的主路径与关键边界都有 IHUI 实现,并有自动化或真实桌面验收。
- **部分对齐**:核心动作可用,但交互细节、适用范围或自动化程度与官方有明确差距。
- **暂未实现**:当前没有可交付的实现,不拿占位配置充数。
- **不适用**:与本项目零付费/无订阅额度约束冲突,或不属于桌面操控主链路。

| # | 官方 Skydive 能力 | 状态 | IHUI 现有实现(复用点) | 差距与边界 |
| --- | --- | --- | --- | --- |
| 1 | 入口:HUD 顶部居中、可拖到左/右上角、X 最小化、全局快捷键、侧栏入口 | **部分对齐** | 原生 HUD 窗口(`desktop_hud_window.rs` + `shell/desktop-hud.html/js`)默认顶部居中;HUD 可拖拽,收起时按窗口中心归类 `hud_corner`(center/left/right)持久化,下次唤起自动贴顶部左/右上角并留 14px 边距(窄屏/副屏钳制);`desktop_hud_action` 支持最小化/恢复;系统级 `Ctrl+Alt+H` 切换显隐(`lib.rs`,可用 `IHUI_DESKTOP_HUD_SHORTCUT` 覆盖);X 复用 `mark_dismissed`,再次显示清 dismissed。 | 贴角是"收起记忆、下次唤起贴角",不是拖动过程中实时磁吸;快捷键改写需环境变量,尚无设置面板;侧栏"停止/开始 Skydive"入口未做成独立菜单项。 |
| 2 | 同一会话文字与语音自由切换、随时静音/取消静音 | **部分对齐** | 实时语音流(`voice_stream.py` / `VoiceStreamClient` / `use-realtime-voice.ts`)与 HUD 文字输入共用同一会话状态;本批 HUD 扬声器旁新增麦克风按钮、HUD 事件 `desktop-hud-toggle-mute` 同步主窗;`useRealtimeVoice` 新增 `muted`/`toggleMute`,静音只停上行 PCM 不关连接;Web 实时语音胶囊同批补静音按钮。 | 官方 Mac 的 `Cmd+D` 语音/文字切换快捷键在 Windows 未定义等价键;HUD 文字框与语音输入目前是两条本地/模型入口,尚未做一键在两种输入间迁移草稿。静音状态只在当前语音会话内保持,不跨会话记忆。 |
| 3 | 实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作 | **部分对齐** | WGC 截屏 + `desktop_privacy` 隐私屏蔽 + 变化帧门控(`desktop_computer.rs` / `remote::capture` / 观察桥),支持指定 `displayIndex`;视觉模型可对当前屏幕与前台窗口给出小计划;`desktop_observe` 一次返回截图+前台窗口。 | 当前是"按需截屏+变化帧门控+语音预转写",不是官方那种持续视频流;多屏只支持逐屏指定,不会自动同时理解所有屏幕;主动动作仍依赖模型轮次/小计划触发,不是后台常驻看屏。 |
| 4 | 执行任务与"只教怎么做"两用 | **已对齐** | 四档模式 `standard` / `dry_run` / `step_confirm` / `guide`;十动作安全内核 + 窗口管理 + 控件标签点击;`guide` 只指不点,仍允许屏幕标注;`step_confirm` 每步本机确认。 | 这是 IHUI 已有的四档语义,比官方二选一更细;需注意模型在 `guide` 下不要误发键鼠动作,由安全门兜底。 |
| 5 | 屏幕标注:指针/箭头/图形/文字,保留到点 X 或说清除;悬停小 X 单独删;自定义背景/文字色 | **部分对齐** | `overlay_annotate` 支持 `box` / `spotlight` / `arrow` / `label`;`persist=true` 常驻(最多 12 条)、`overlay_clear` 与本地口令「清除标注/清除屏幕标注/清空标注/clear annotations」零模型清除;新增 `accentColor` / `textColor` / `backgroundColor` 自定义配色(仅接受 `#RGB`/`#RRGGBB`,覆盖框线/聚光/箭头/圆点与文字背景/字色);标注层点击穿透、从截屏排除。 | 仍只有四种图形,没有自由画笔;常驻标注不能悬停出现小 X 单独删,只能整批清除;常驻上限 12 条。 |
| 6 | 执行中打断或改方向 | **部分对齐** | HUD 急停按钮/恢复、双击 Esc(700ms 内)急停、`session_stop`/`session_resume`、语音流 `interrupt` 与本地快捷口令立即打断当前模型语音;急停/人工接管写入状态并阻断后续动作。 | 急停是硬停当前会话并要求确认恢复;官方式"说一句新方向就无缝改计划"在当前模型轮次边界内做,不是同一次动作流内无感改道。 |
| 7 | 停止:Stop 按钮、连按两次 Esc、快捷键、侧栏菜单 | **已对齐** | HUD 停止按钮、双击 Esc 急停、`session_stop` MCP、本机确认恢复;本批新增 `Ctrl+Alt+H` 显隐切换与 HUD 最小化/恢复。 | 侧栏独立菜单项未单列;Windows 双击 Esc 与 `Ctrl+Alt+H` 已可用,不依赖 Mac 键位。 |
| 8 | 人工接管:移动鼠标/开始打字立即暂停,停手后可继续 | **已对齐** | `desktop_privacy`/安全内核用 `GetLastInputInfo` 判物理接管,AI 注入带 `dwExtraInfo` 标记避免误判;接管后拒绝变更动作并返回 `USER_TAKEOVER`,恢复走 `session_resume` 本机确认。 | 与官方一致的"接管即暂停";恢复需要用户确认,比官方自动继续更保守。 |
| 9 | 操作速度三档(Deliberate/Balanced/Fast),模型速度与鼠标速度可独立调 | **部分对齐** | 本批新增 `desktop_skydive_settings.rs` + `skydive-settings.json`:三档持久化,连点/逐字输入/分段粘贴/默认拖拽节奏分档;HUD 速度徽章点击循环并即时生效;`desktop_computer.rs` 热路径统一读取。 | 操作速度已可用;模型速度档(Default/Fastest/Pro 500)与独立鼠标移动速度未做;暂未做设置面板,只能点 HUD 徽章循环三档。 |
| 10 | 自定义长期指令(影响所有会话) | **暂未实现** | 当前仅有 `SkydiveSettings.action_speed` 单一持久化字段;没有自定义指令输入框、存储字段与模型 prompt 注入。 | 不保留"存了但不用"的假字段;后续要做需同时补设置 UI、持久化、语音/快判 prompt 安全拼接与"不得覆盖安全规则"约束。 |
| 11 | 使用量与上下文提示(50% used 时提示开新会话) | **不适用** | 本项目零付费,不接官方订阅额度;语音会话有自己的上下文与历史裁剪(`_VOICE_HISTORY_TURNS = 12`),HUD 有操作统计看板。 | 官方订阅额度语义不照搬;可考虑后续加"本轮上下文接近上限/语音历史将裁剪"的本地提示,但与官方计费无关。 |
| 12 | 动作发出前实时安全检查;不可恢复动作暂停审批;拒绝有害指令 | **已对齐** | `desktop_computer.rs` 安全内核:总开关、四档模式、本机 `MessageBoxW` 确认、危险文本/组合键强制确认(20 秒窗口)、急停/接管检查、重复/循环守卫、窗口守卫、隐私输入拦截;MCP 高危审批仍在 `agent_loop_v2`。 | 官方是模型侧安全审核+用户审阅;IHUI 是"模型审批 + 原生本机确认 + 输入注入拦截"多重门,路径不同但目标一致;危险文本规则需持续维护。 |
| 13 | 隐私:不保存屏幕录制/音频/截图用于训练;安全标记可能保留摘要 | **已对齐** | 截屏走 WGC→staging,隐私应用由 `desktop_privacy` 屏蔽;桌面桥与 MCP 不把录音/整段视频落盘训练;标注层从截屏排除;日志只留动作摘要/时间线。 | 具体数据保留策略以 IHUI 隐私政策与部署配置为准;本仓库不声称与 OpenAI 的数据处理条款相同。 |
| 14 | 设置入口:HUD 更多菜单/侧栏设置查看快捷键、指令、速度 | **部分对齐** | HUD 内有速度徽章(三档持久化)、静音/急停/口令/统计/时间线/隐私等按钮,HUD 贴角位置也会持久化;快捷键支持环境变量覆盖。 | 缺少集中设置面板;没有自定义长期指令与"快捷键一览"页面。 |
| 15 | 平台:Windows 版可独立使用,不与 Mac 同时登录 | **已对齐** | IHUI 桌面端为 Windows Tauri 原生实现,不依赖 macOS;HUD、原生桥、WGC、UIA、安全内核均为 Windows 路径。 | 本项目不提供 Mac 版 Skydive 形态,不涉及跨 Mac 同时登录限制。 |

## 2. 本批落地的四项复用与验证

1. **操作速度三档**:新增 `apps/desktop/src-tauri/src/desktop_skydive_settings.rs`,复用 `desktop_computer.rs` 的连点、键盘输入、文本分段、拖拽默认时长四条热路径与现有 HUD 动作通道,不改网页十动作契约。
2. **麦克风静音**:复用 `use-realtime-voice.ts` 的采集上行门控与 `desktop-hud-voice.ts` 的事件订阅模式,新增 `onDesktopHudToggleMute`,HUD 与 Web 胶囊共用同一静音状态;不改实时语音协议帧格式。
3. **常驻标注与清除**:复用 `desktop_annotation_overlay.rs` 的覆盖层窗口、`post_action` 脚本注入与 `desktop_quick_commands.rs` 的本地口令分发;新增 `overlay_clear` 会话动作并接入既有 MCP `desktop_act` 白名单,不新增工具名。
4. **HUD 全局快捷键**:复用 `desktop_hud_window.rs` 的 `mark_dismissed` / `ensure_hud_window` 显隐路径,在 `lib.rs` 启动钩子里注册 `Ctrl+Alt+H`;失败只告警不阻断应用启动。

验证读数(2026-12-24 现读,第一批):
- Rust 7 个桌面模块单测 109 项通过,另 2 项真实桌面 E2E 默认忽略;真实窗口 E2E 1 项通过(含贴右/贴右下回读)。
- Web `use-realtime-voice` hook 测试 12 项通过(新增"静音切换不关闭语音连接")。
- AI 服务四个桌面测试文件 35 项通过(含 `overlay_clear` 路由与 `persist` schema)。
- 动作契约守门 20 项、动作清单 10 个、桌面通道注册表 34/34、HUD/标注/统计脚本 `node --check` 全部通过。

**第二批(2026-12-24,原地扩展):HUD 贴角记忆 + 标注自定义配色**
- **HUD 贴角记忆**:扩展现有 `desktop_skydive_settings.rs` 增加 `hud_corner` 持久化,`desktop_hud_window.rs` 抽出 `classify_hud_corner` / `hud_position_for_corner`,收起前记住拖到的左/右/居中角落,下次唤起按记忆贴顶并保留边距;兼容旧设置文件缺字段,窄屏/负坐标副屏钳制在屏内。未新增 Tauri 命令或权限。
- **标注自定义配色**:扩展 `desktop_annotation_overlay.rs` 的 `AnnotationSpec` 与 `color_param` 严格校验(`#RGB`/`#RRGGBB`),透传 `accentColor/textColor/backgroundColor` 到现有 `desktop-annotation.js` 的框/聚光/箭头/圆点/文字标签;MCP `overlay_annotate` schema 同批补三色属性并去掉 `overlay_clear` 重复枚举。未新增桌面动作或工具名。
- 第二批验证现读:Rust 7 模块单测 **115 passed, 2 ignored**(`desktop_skydive_settings` 5、`desktop_annotation_overlay` 5、`desktop_hud_window` 13、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4);AI 服务四文件 **35 passed**;动作契约守门 20 项、桌面通道注册表 34/34、`node --check` 通过;内置浏览器真实打开标注预览 `?preview=custom` 确认计算样式与截图生效。

## 3. 仍未补齐的差距(不藏着)

按对"像官方一样顺手"的影响排序:
1. **连续看屏与边说边执行**:当前依赖截屏触发与静音后提交 turn,不是官方持续视频流/边说边动手;这是架构级差距,需要独立的常驻视觉流与增量动作调度,不能靠改一两个按钮伪装。
2. **集中设置面板与自定义指令**:速度目前只能点 HUD 徽章循环;自定义长期指令尚未实现;快捷键只能环境变量覆盖。后续应做一个原生/Web 共用的设置面板,统一速度、指令、快捷键与隐私说明。
3. **标注交互余项**:自定义配色已补齐;仍不能悬停单条删除、没有自由画笔、只有四种图形,常驻上限 12 条。
4. **模型速度档与鼠标速度**:与操作速度独立的两类调节未做;模型档位需先确认本地模型/通道能力,不能照搬官方 Pro 500 订阅语义。
5. **侧栏菜单**:HUD 贴角记忆已补齐;侧栏没有独立 Start/Stop Skydive 菜单项。
6. **多屏连续理解**:只能按 `displayIndex` 逐屏观察,不能同时持续理解多块屏幕。

在补齐第 1、2 项与标注交互余项之前,对外只能表述为"已覆盖 Skydive 的主路径并补齐操作速度/静音/标注清除/全局快捷键/HUD 贴角记忆/标注自定义配色,但未与官方逐项一致"。