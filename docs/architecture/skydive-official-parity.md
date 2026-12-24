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
| 1 | 入口:HUD 顶部居中、可拖到左/右上角、X 最小化、全局快捷键、侧栏入口 | **部分对齐** | 原生 HUD 窗口(`desktop_hud_window.rs` + `shell/desktop-hud.html/js`)默认顶部居中;HUD 可拖拽,收起时按窗口中心归类 `hud_corner`(center/left/right)持久化,下次唤起自动贴顶部左/右上角并留 14px 边距(窄屏/副屏钳制);`desktop_hud_action` 支持最小化/恢复;系统级快捷键默认 `Ctrl+Alt+H`,可在设置页改键并运行时重注册(`lib.rs` + `desktop_hud_window::apply_hud_shortcut`);X 复用 `mark_dismissed`,再次显示清 dismissed;HUD 齿轮按钮与侧栏头像菜单「桌面操控」组(打开协作条/桌面操控设置/停止/恢复)都能进设置与急停(第四批)。 | 贴角是"收起记忆、下次唤起贴角",不是拖动过程中实时磁吸。 |
| 2 | 同一会话文字与语音自由切换、随时静音/取消静音 | **部分对齐** | 实时语音流(`voice_stream.py` / `VoiceStreamClient` / `use-realtime-voice.ts`)与 HUD 文字输入共用同一会话状态;本批 HUD 扬声器旁新增麦克风按钮、HUD 事件 `desktop-hud-toggle-mute` 同步主窗;`useRealtimeVoice` 新增 `muted`/`toggleMute`,静音只停上行 PCM 不关连接;Web 实时语音胶囊同批补静音按钮;第九批新增“语音转写→对话框草稿”:Web 胶囊有转写文字时显示「转成文字草稿」按钮(结束本轮语音、经既有 `ihui:hud-ask` 事件把原文放进对话框输入框,不自动发送),HUD 口令栏新增「转草稿」按钮与 `Ctrl+Enter`(命令框已输入文字优先,否则取刚才的语音转写/聆听字幕,经既有 `desktop_hud_ask` 投进主窗对话框);第十批给 VoiceStream 新增 `text` 文字回合帧,Web 胶囊会话中可切「打字说一句」直接发送文字(跳过 STT,沿用同一会话上下文,可打断进行中的语音回合),并把同窗格主输入框草稿只读带入胶囊输入框后按回车/发送按钮发送;第十一批在 HUD 本地文字框旁新增「发给语音」按钮(仅语音会话 listening/thinking/speaking 时可用,`Shift+Enter` 同效),经既有 `desktop_hud_action` 的 `voice-text:` 窄桥投给主窗 `desktop-hud-voice-text` 事件,复用 `useRealtimeVoice.sendText` 与 VoiceStream `text` 帧,与说话共用同一会话上下文且不抢主窗焦点。 | 官方 Mac 的 `Cmd+D` 语音/文字切换快捷键在 Windows 未定义等价键;第十批文字回合只在 Web 胶囊内可用,主窗草稿带入不会自动发送也不会清空主输入框(需要在胶囊里再按发送);HUD 文字框只在语音会话进行时显示「发给语音」,未开场时仍按本地口令或转草稿处理;静音状态只在当前语音会话内保持,不跨会话记忆。 |
| 3 | 实时看屏:持续视频流理解,可跨应用/多屏并主动找时机动作 | **部分对齐** | WGC 截屏 + `desktop_privacy` 隐私屏蔽 + 变化帧门控(`desktop_computer.rs` / `remote::capture` / 观察桥),支持指定 `displayIndex`;视觉模型可对当前屏幕与前台窗口给出小计划;`desktop_observe` 一次返回截图+前台窗口。 | 当前是"按需截屏+变化帧门控+语音预转写",不是官方那种持续视频流;多屏只支持逐屏指定,不会自动同时理解所有屏幕;主动动作仍依赖模型轮次/小计划触发,不是后台常驻看屏。 |
| 4 | 执行任务与"只教怎么做"两用 | **已对齐** | 四档模式 `standard` / `dry_run` / `step_confirm` / `guide`;十动作安全内核 + 窗口管理 + 控件标签点击;`guide` 只指不点,仍允许屏幕标注;`step_confirm` 每步本机确认。 | 这是 IHUI 已有的四档语义,比官方二选一更细;需注意模型在 `guide` 下不要误发键鼠动作,由安全门兜底。 |
| 5 | 屏幕标注:指针/箭头/图形/文字,保留到点 X 或说清除;悬停小 X 单独删;自定义背景/文字色 | **部分对齐** | `overlay_annotate` 支持 `box` / `spotlight` / `arrow` / `label` / `freehand`(自由画笔,2–400 个轨迹点,相邻点中位二次曲线平滑);`persist=true` 常驻(最多 24 条)、`overlay_clear` 与本地口令「清除标注/清除屏幕标注/清空标注/clear annotations」零模型清除;常驻标注悬停其小 × 时临时关闭点击穿透、点 × 经既有 `desktop_hud_action("annotation-remove:<id>")` 单条删除,移出恢复穿透;新增 `accentColor` / `textColor` / `backgroundColor` 自定义配色(仅接受 `#RGB`/`#RRGGBB`,覆盖框线/聚光/箭头/画笔/圆点与文字背景/字色);标注层默认点击穿透、从截屏排除。 | 功能面已覆盖自由画笔、悬停单删与 24 条常驻上限;但真实 Tauri 窗口里用鼠标悬停并点击小 × 的端到端验收尚未实机跑过,目前证据是 Rust 命中单测 7 项 + 内置浏览器真实预览截图(两条标注点 × 只删当前一条);官方未给常驻条数,24 条为本项目自定上限。 |
| 6 | 执行中打断或改方向 | **部分对齐** | HUD 急停按钮/恢复、双击 Esc(700ms 内)急停、`session_stop`/`session_resume`、语音流 `interrupt` 与本地快捷口令立即打断当前模型语音;急停/人工接管写入状态并阻断后续动作。 | 急停是硬停当前会话并要求确认恢复;官方式"说一句新方向就无缝改计划"在当前模型轮次边界内做,不是同一次动作流内无感改道。 |
| 7 | 停止:Stop 按钮、连按两次 Esc、快捷键、侧栏菜单 | **已对齐** | HUD 停止按钮、双击 Esc 急停、`session_stop` MCP、本机确认恢复;第四批侧栏头像菜单新增独立「停止桌面操控 / 恢复桌面操控」菜单项(仅桌面壳显示,复用 `desktop_hud_action` 的 `stop`/`resume`);`Ctrl+Alt+H` 及自定义快捷键显隐协作条。 | 侧栏四项与 HUD 共用同一状态机;Windows 双击 Esc 已可用,不依赖 Mac 键位。 |
| 8 | 人工接管:移动鼠标/开始打字立即暂停,停手后可继续 | **已对齐** | `desktop_privacy`/安全内核用 `GetLastInputInfo` 判物理接管,AI 注入带 `dwExtraInfo` 标记避免误判;接管后拒绝变更动作并返回 `USER_TAKEOVER`,恢复走 `session_resume` 本机确认。 | 与官方一致的"接管即暂停";恢复需要用户确认,比官方自动继续更保守。 |
| 9 | 操作速度三档(Deliberate/Balanced/Fast),模型速度与鼠标速度可独立调 | **部分对齐** | `desktop_skydive_settings.rs` + `skydive-settings.json`:三档持久化,连点/逐字输入/分段粘贴/默认拖拽节奏分档;HUD 速度徽章点击循环并即时生效;集中设置面板可直观选择三档并保存;第四批新增独立鼠标速度三档 `PointerSpeed`(slow/standard/fast),只缩放 `drag_duration_ms` 默认拖拽/滑动时长(慢 1.5×、标准 1×、快 0.6×,限制 80–3000ms),显式 `durationMs` 仍以模型指定为准;`desktop_computer.rs` 热路径统一读取。 | 操作速度与鼠标速度已可用且互不绑定;模型速度档(Default/Fastest/Pro 500)未做,其中 Pro 500 属订阅付费语义,按零付费铁律不照搬。 |
| 10 | 自定义长期指令(影响所有会话) | **部分对齐** | 设置窗口可填写并保存自定义长期指令(`SkydiveSettings.custom_instructions`,统一换行/去空白/上限 1200 字);实时语音启动帧随 `customInstructions` 带上去,服务端按会话绑定:直连模型拼进 system prompt 末尾并写明"仅作偏好补充、不得覆盖安全/工具/权限规则,与当轮冲突以当轮为准",引擎回落路径包在本轮输入前;第四批网页文字对话三条主链路(首答 `send-message.ts`、追问续答 `send-answer.ts`、断流续传 `resume-stream.ts`)同批通过共享 `desktop-custom-instructions.ts` 读取同一份设置并包成带边界的偏好补充段,非桌面端/旧壳返回空串不改变请求体;第六批独立写作助手 7 项功能(流式标题/润色/标签/摘要 + SEO/封面/批量分析端点)与 IDE 行内改写(`use-inline-edit.ts`)全部接入同一 helper,流式经 `extraBody.systemPrompt`、发布端点经可选 `system_prompt`(API 客户端透传至 ai-service,请求模型限长 4000 字)附加,非桌面端请求体保持原样;第七批 Best-of-N 统一通道(`apps/web/src/api/best-of-api.ts` 的 `runBestOfN`)读取同一 helper,非空时在任务前插入标准 `system` 消息,空指令保持原请求体,覆盖 `/polish`、`/btw`、`/side`、`/commit`、`/goal`、分支试跑与仓库 wiki;第八批把同一 helper 接入自媒体斜杠命令:`tryHandleSelfMediaSlash` 对 `/wechat-article`、`/koubo-script` 在指令非空时写请求体 `system_prompt`,空指令不写 key;ai-service `self_media.py` 两个请求模型新增可选 `system_prompt`(限长 4000 字),公众号文章生成把补充段拼到 `WECHAT_SYSTEM_PROMPT` 末尾,口播稿生成经 `koubo_workflow_service.run` 透传,`koubo_workflow.py` 把补充段带入 LangGraph 状态并在 hot_scan 选题与 write_articles 写稿两节点拼到各自 system 提示词末尾,空串保持原 prompt 不变。 | 已覆盖实时语音、网页文字对话主链路、独立写作助手 7 项功能、IDE 行内改写、Best-of-N 零散工具通道与自媒体 `/wechat-article`/`/koubo-script` 专用生成;其它未核对端点如有需要按同一 `system_prompt` 约定补齐。 |
| 11 | 使用量与上下文提示(50% used 时提示开新会话) | **不适用** | 本项目零付费,不接官方订阅额度;语音会话有自己的上下文与历史裁剪(`_VOICE_HISTORY_TURNS = 12`),HUD 有操作统计看板。 | 官方订阅额度语义不照搬;可考虑后续加"本轮上下文接近上限/语音历史将裁剪"的本地提示,但与官方计费无关。 |
| 12 | 动作发出前实时安全检查;不可恢复动作暂停审批;拒绝有害指令 | **已对齐** | `desktop_computer.rs` 安全内核:总开关、四档模式、本机 `MessageBoxW` 确认、危险文本/组合键强制确认(20 秒窗口)、急停/接管检查、重复/循环守卫、窗口守卫、隐私输入拦截;MCP 高危审批仍在 `agent_loop_v2`。 | 官方是模型侧安全审核+用户审阅;IHUI 是"模型审批 + 原生本机确认 + 输入注入拦截"多重门,路径不同但目标一致;危险文本规则需持续维护。 |
| 13 | 隐私:不保存屏幕录制/音频/截图用于训练;安全标记可能保留摘要 | **已对齐** | 截屏走 WGC→staging,隐私应用由 `desktop_privacy` 屏蔽;桌面桥与 MCP 不把录音/整段视频落盘训练;标注层从截屏排除;日志只留动作摘要/时间线。 | 具体数据保留策略以 IHUI 隐私政策与部署配置为准;本仓库不声称与 OpenAI 的数据处理条款相同。 |
| 14 | 设置入口:HUD 更多菜单/侧栏设置查看快捷键、指令、速度 | **已对齐** | 本地设置窗口 `desktop-skydive-settings`(页面 `shell/desktop-settings.html/js`,能力 `capabilities/desktop-settings.json`)可从 HUD 齿轮按钮与侧栏头像菜单「桌面操控设置」打开(第四批给默认能力补 `allow-desktop-hud-action`);一页管理操作速度三档、鼠标速度三档、协作条位置、自定义长期指令(带字数计数与仅本机保存说明)、快捷键(点击后直接按新组合键录制,保存时经 `shortcut:<原文>` 注册新键成功后注销旧键,保存后立即生效,仍保留 `Esc Esc` 急停说明)。 | 仅 Windows 桌面端(平台独占);快捷键录制支持 Ctrl/Alt/Shift + A-Z、0-9、F1–F24,至少需 Ctrl 或 Alt。 |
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

**第三批(2026-12-24,原地扩展):集中设置面板 + 自定义长期指令**
- **设置窗口与入口**:新增 `shell/desktop-settings.html/js` 与能力文件 `capabilities/desktop-settings.json`(仅本地窗口,不开放远程 origin),复用 `open_stats_window` 的独立 profile 窗口模式;HUD 新增齿轮按钮 `btn-settings` → `desktop_hud_action("settings")`,HUD 外框 540→580(内宽 524→564),新增 `corner:<center|left|right>`、`instructions:<原文>` 动作并保留原文大小写/换行;`desktop_skydive_settings.rs` 新增 `custom_instructions` 字段、`normalized()`、`set_custom_instructions` 与只读命令 `desktop_skydive_settings_get`,并同步登记到 `lib.rs`、`build.rs`、`native_bridge.rs`(36 项,摘要 `f3ad0336`)、Web 注册表(预算 36)与默认能力。
- **自定义长期指令链路**:实时语音提醒桥 `desktop-hud-voice.ts` 新增 `getDesktopSkydiveSettings()`;`use-realtime-voice.ts` 启动前读取本机指令,非空时随 `VoiceStreamClient.start({ customInstructions })` 首帧上送;`voice_stream.py` 在 start 帧按 `thread_id` + `voice session` 绑定指令,直连模型拼进 system prompt 末尾并加"仅作偏好补充、不得覆盖安全规则、当轮优先"边界,引擎回落路径把指令包在本轮输入前;会话收尾只清理当前会话写的那份,避免误删新会话。
- 第三批验证现读:Rust 8 模块单测 **118 passed, 2 ignored**(`desktop_skydive_settings` 5、`desktop_hud_window` 13、`desktop_annotation_overlay` 5、`native_bridge` 2、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4);AI 服务四文件 **47 passed**(新增自定义指令归一化/prompt 注入与 WS start 绑定清理测试);Web 两文件 **19 passed**(`use-realtime-voice` 12、`native-bridge-handshake` 7);动作契约守门 20 项/10 动作、桌面通道注册表 36/36、HUD/设置脚本 `node --check` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 确认布局与交互(速度切换、保存按钮预览态提示),并核对新版 HUD 齿轮按钮与 564 内宽。

**第四批(2026-12-24,原地扩展):侧栏桌面操控菜单 + 文字对话长期指令 + 可改快捷键 + 独立鼠标速度**
- **侧栏独立菜单**:新增 `apps/web/src/components/sidebar/sidebar-desktop-skydive.ts`,把四项动作(打开协作条/桌面操控设置/停止桌面操控/恢复桌面操控)封装成纯映射表,`SidebarUserRow.tsx` 在 `mounted && isTauri()` 条件下同时注入已登录与未登录头像菜单;全部复用既有 `desktop_hud_action` 窄桥与 `runDesktopHudAction()`(新增于 `desktop-hud-voice.ts`),失败弹既有 toast;五语 `nav.desktopSkydive*` 文案同步补齐。`desktop-commands.ts`、`native_bridge.rs`、`check-desktop-invoke-registry.mjs`、`native-bridge-handshake.test.ts` 与默认能力同批登记,桥清单扩到 **37 项**(摘要 `c41bdf85`,预算 37)。
- **自定义长期指令进文字对话**:新增 `apps/web/src/lib/desktop-custom-instructions.ts`,读取同一份 `getDesktopSkydiveSettings().customInstructions`,统一 CRLF、去空白、按字符截断 1200 字,包成带 `<<<CUSTOM_INSTRUCTIONS` 边界与"仅偏好补充/不覆盖安全与工具规则/当轮优先/不复述指令"说明的段落;接入 `send-message.ts` 首答、`send-answer.ts` 追问续答、`resume-stream.ts` 断流续传三条主链路,空指令返回空串保持请求体不变。
- **可改全局快捷键**:`SkydiveSettings` 增 `hud_shortcut` 与 `normalize_hud_shortcut`(至少 Ctrl 或 Alt、单一主键 A-Z/0-9/F1–F24、固定顺序 `Ctrl+Alt+Shift+Key`);`desktop_hud_window.rs` 新增 `install_initial_hud_shortcut`/`apply_hud_shortcut`,改键先注册新键成功再注销旧键、持久化失败则撤回新键并恢复旧键;`lib.rs` 启动注册改为读 `effective_hud_shortcut()`(已保存优先,否则 `IHUI_DESKTOP_HUD_SHORTCUT`/默认 `Ctrl+Alt+H`);`desktop_hud_action` 增 `shortcut:<原文>`;设置页提供点击录制输入(按 Esc 取消,校验失败给中文原因)。
- **独立鼠标速度**:`SkydiveSettings` 增 `pointer_speed` 三档 `PointerSpeed`(slow/standard/fast)与 `scale_drag_ms`;`desktop_computer.rs` 的 `drag_duration_ms` 在未显式传 `durationMs` 时按操作速度默认时长 × 鼠标速度比例计算,显式 `durationMs` 不受影响;`desktop_hud_action` 增 `pointer:<值>`;设置窗口扩为五张卡(560×720,内容高约 687),`desktop_skydive_settings_get`/HUD 快照同步返回 `pointerSpeed/pointerSpeedLabel/hudShortcut`。
- **第四批验证现读**:Rust 本批 4 模块单测 **70 passed, 2 ignored**(`desktop_skydive_settings` 7、`desktop_hud_window` 13、`native_bridge` 2、`desktop_computer` 48);Web 三文件 **12 passed**(新增 `desktop-custom-instructions` 3、`sidebar-desktop-skydive` 2、`native-bridge-handshake` 7);改动 Web 文件 ESLint 通过;动作契约守门 20 项/10 动作通过;HUD/设置脚本 `node --check` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对五卡 528 宽/687 高无滚动、点选“鼠标速度·快速”后 `aria-checked=true`、录制 `Ctrl+Alt+K` 后显示已记录与保存提示(不写本机),截图为 `desktop-settings-batch4.png`。
- **复用说明**:侧栏四项复用 `desktop_hud_action` 与 `runDesktopHudAction`;文字对话复用 `getDesktopSkydiveSettings` 与已有 `buildAiStyleDirective` 同一合并位置;快捷键复用既有 `tauri-plugin-global-shortcut` 注册通道与 `lib.rs` 启动点;鼠标速度复用 `drag_duration_ms` 单一默认时长入口;设置页复用既有设置窗口与 `skydive-settings.json`,未新增 Tauri 命令/权限(仅给默认能力补既有 `allow-desktop-hud-action`)或第二套状态存储。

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
- **不改后端契约**:`/api/best-of-n/run` 本就接受 OpenAI 格式 `messages` 并原样交给候选模型,无需新增接口字段;系统消息首部边界说明继续约束“不得覆盖安全/工具规则、当轮优先”。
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

## 3. 仍未补齐的差距(不藏着)

按对"像官方一样顺手"的影响排序:
1. **连续看屏与边说边执行**:当前依赖截屏触发与静音后提交 turn,不是官方持续视频流/边说边动手;这是架构级差距,需要独立的常驻视觉流与增量动作调度,不能靠改一两个按钮伪装。
2. **语音/文字互切还不够彻底**:第十批已补 VoiceStream 文字回合(Web 胶囊内可打字发送、可打断旧语音回合)与主输入框草稿只读带入,第十一批已把 HUD 本地文字框接入同一文字回合;但主输入框草稿带入后仍需在胶囊里按回车/发送按钮,不会自动发送,也不清空主输入框;Windows 等价 `Cmd+D` 全局切换键仍未做。
3. **标注交互实机验收余项**:自由画笔、悬停小 × 单删、24 条常驻上限已实现并有单测与浏览器真实预览;真实 Tauri 窗口里鼠标悬停命中并点击小 × 的端到端验收尚未实机跑过。
4. **模型速度档**:操作速度与鼠标速度已可独立调;官方模型速度档(Default/Fastest/Pro 500)未做,其中 Pro 500 属订阅付费语义,按零付费铁律不照搬。
5. **多屏连续理解**:只能按 `displayIndex` 逐屏观察,不能同时持续理解多块屏幕。

对外只能表述为"已覆盖 Skydive 的主路径并补齐操作速度/独立鼠标速度/静音/语音转写与 HUD 文字转草稿/HUD 文字框发给语音/实时语音会话内打字回合与主输入框草稿带入/标注自由画笔与配色/悬停单删/标注清除/可改全局快捷键/HUD 贴角记忆/集中设置面板/侧栏独立菜单/实时语音、网页文字对话、独立写作助手、IDE 行内改写、Best-of-N 零散工具与自媒体专用生成的自定义长期指令,但仍未与官方逐项一致"。
