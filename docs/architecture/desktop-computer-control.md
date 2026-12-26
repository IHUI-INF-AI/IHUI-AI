<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 桌面电脑控制(原生安全内核)

> 平台独占:**Windows 桌面端**。
> 2026-12-23 立。Web / RN 只共享动作契约与语音状态契约,不承载桌面执行逻辑。

## 1. 定位

AI 通过已有的 `computer_*` MCP 工具(见 `apps/ai-service/app/services/mcp_server.py`)向桌面端下发键鼠/截屏指令。此前由 Tauri 页面桥(`apps/web/src/hooks/use-agent-control.ts`)调用 enigo 执行;2026-12-23 起由 Rust 原生桥(`apps/desktop/src-tauri/src/desktop_agent_bridge.rs`)接管:

```
ai-service computer_* 工具
        ↓ POST /api/agent-control/execute(category=computer, action, params)
apps/api 择端(逐动作匹配 + 原生桥优先)
        ↓ WS agent.action
桌面端原生桥 desktop_agent_bridge
        ↓ category=computer
desktop_computer 安全内核
        ├─ 总开关 / 四档模式 / 物理接管 / 双击 Esc 急停 / 本机确认框
        ├─ Win32 SendInput(带 AI dwExtraInfo 标记)
        ├─ WGC 截屏(remote::capture::ScreenCapture → staging → PNG)
        └─ 既有 Tauri active_window / clipboard_get / clipboard_set
```

网页内动作仍走 `embedded_browser_agent.rs` 的 65 个 DOM 动作;桌面外部应用走本内核。同一总控两个执行器,不另起第二套浏览器动作。

## 2. 动作契约(单一真相源)

`COMPUTER_ACTIONS` 在三个执行面逐字一致,由 `scripts/check-desktop-computer-actions-parity.mjs` 守门:

| 动作 | 类型 | 说明 |
| --- | --- | --- |
| `screenshot_screen` | 只读 | WGC 截屏,支持 `displayIndex` 与 `region`,返回 `{ screenshot: base64-png }` |
| `active_window` | 只读 | 复用既有 Tauri `active_window` 命令 |
| `clipboard_get` | 只读 | 复用既有 `clipboard_get`(读取仍受总开关保护) |
| `mouse_move` | 变更 | `SendInput` 绝对/相对移动 |
| `mouse_click` | 变更 | 左/右/中键,1–10 次点击 |
| `mouse_scroll` | 变更 | `deltaY` 正数向上、负数向下,`deltaX` 正数向右、负数向左,单位均为滚轮格(原生侧 ×120 发 `SendInput`) |
| `keyboard_type` | 变更 | Unicode `KEYEVENTF_UNICODE` 逐字符输入,支持中文与 emoji |
| `keyboard_press` | 变更 | 单键或 `Ctrl+C` 这种组合字符串 |
| `keyboard_hotkey` | 变更 | 组合键数组,顺序按下、逆序释放 |
| `clipboard_set` | 变更 | 复用既有 `clipboard_set` |

`computer_keyboard_press` 也兼容组合字符串(原来只认单键),`keyboard_hotkey` 支持 `"Ctrl+Shift+A"` 单字符串拆分。

## 3. 安全内核

- **总开关**:沿用 `IHUI_DESKTOP_COMPUTER_CONTROL=1`(默认关)。未开时原生桥上报 `computerActions: []`,API 不会把指令投给本实例;所有动作返回 `COMPUTER_CONTROL_REQUIRED`。
- **四档模式**:环境变量 `IHUI_DESKTOP_COMPUTER_MODE`,默认 `standard`。
  - `guide`:只允许截屏/活动窗口/读剪贴板,变更动作返回 `GUIDE_ONLY` 并给出指引,不代操作。
  - `dry_run`:只读放行,变更动作返回 `DRY_RUN`,不执行。
  - `step_confirm`:每个变更动作都弹本机原生确认框。
  - `standard`:普通动作直接执行;敏感文本/危险组合键仍强制本机确认。
- **敏感文本**:`keyboard_type` 命中发送/删除/清空/格式化/付款/支付/转账/发送/提交/密码/验证码/私钥/助记词/银行卡等中英文关键词时,必须本机确认。
- **危险组合键**:`Win+L/R/D/E/X`、`Alt+F4`、`Ctrl+Shift+Esc`、单按 `Delete` 必须本机确认。
- **本机确认框**:`MessageBoxW` 原生模态框(置顶、默认按钮“否”、20 秒超时自动 `WM_CLOSE`)。只能由真实桌面用户点击;模型、MCP、合成输入不能代批。确认框返回三种结局(允许 / 点了“否” / 20 秒无人操作超时),取消原因分别记录为“你在本机确认框点了‘否’”与“确认框 20 秒没人操作，已自动取消”;HUD 标题同步显示剩余秒数,超时结果标记为 `timed_out`。
- **物理接管**:用 `GetLastInputInfo` 在两次 AI 动作之间检测真实鼠标/键盘输入;一旦发现即转 `USER_TAKEOVER`,后续动作全部拒绝,必须用户显式恢复。AI 自己的 `SendInput` 带统一 `dwExtraInfo` 标记(`AI_INPUT_MARKER = 0x49485549`),动作收尾等 55ms 记录基线,避免误判。
- **双击 Esc 急停**:守护线程 `GetAsyncKeyState(VK_ESCAPE)` 检测 1 秒内连按两次 Esc;首次 Esc 超过 1 秒时按新的第一次重新计时,避免早先一次误按让急停失效。仅在 30 秒内有 AI 活动时生效,不乱停正常应用。触发后置 `stopped` 并向前端广播 `desktop-computer-state`。
- **控制命令**:`computer_control_status`、`computer_control_resume`、`computer_control_stop`(Tauri IPC)。

## 4. 错误码与回执

原生桥把 `desktop_computer` 的结构化错误码原样回执(白名单见 `is_known_error_code`):

`USER_TAKEOVER` · `AWAITING_USER` · `USER_DECLINED` · `COMPUTER_CONTROL_REQUIRED` · `GUIDE_ONLY` · `DRY_RUN` · `DUPLICATE_ACTION` · `LOOP_DETECTED` · `WINDOW_MISMATCH` · `WINDOW_NOT_FOUND` · `WINDOW_ACTIVATE_FAILED` · `ELEMENT_NOT_FOUND` · `PARAM_INVALID` · `UNSUPPORTED_ACTION` · `EXECUTION_FAILED`

其余错误一律收敛为 `EXECUTION_FAILED`,不泄漏内部实现细节。

## 5. 择端规则

`apps/api/src/routes/agent-control.ts`:

- `category=computer` 与 `desktop_browser` 一样逐动作校验申报清单,旧壳/未开总开关不会收到指令。
- 双桥(原生 + 页面)同时在线时,90 秒优先窗口内优先 Rust 原生桥;原生桥失联超过窗口才回落页面桥,不会钉死死 socket。

## 6. 机制来源与 clean-room 声明

本模块**没有复制**任何上游源码,仅吸收以下开源项目的机制思想:

- **DeskDive**(<https://github.com/lymvista/DeskDive>,Apache-2.0 OR MIT):四档执行模式、单一控制权、物理输入接管、危险动作本机确认、AI 输入标记区分自身注入、无进展/重复守卫的启发。
- **Freefall**(<https://github.com/walidboulanouar/freefall>,MIT):流式一行一动作、每步过安全门、双击 Esc 急停的范式启发(本仓仅先落地执行侧安全内核,规划侧仍走 IHUI 自有网关)。
- **Opensky**(<https://github.com/saadkamal/opensky>,MIT):仅在确有损失时询问、Stop 一步可达的产品原则启发。

全部 Rust / TypeScript / 脚本代码由本仓基于既有 `operator.rs`、`remote/capture.rs`、`embedded_browser_agent.rs` 独立实现。登记见 `config/third-party-provenance/mechanisms.json`。

## 7. 桌面协作条 HUD

`desktop_hud_window.rs` + 本地静态页面 `shell/desktop-hud.html` / `desktop-hud.js` 提供 Skydive 类顶部悬浮胶囊:

- **窗口形态**:580×72 逻辑像素(页面内宽 564;随操作记录/统计/设置等按钮逐步加宽),默认目标显示器顶部水平居中;置顶、不进任务栏、不抢焦点(复用 `browser_pip_window` 的 `apply_pip_window_styles` / `show_pip_window_without_activating`);Windows 下用 `WDA_EXCLUDEFROMCAPTURE` 从截屏/录屏排除,避免模型截到协作条;独立 WebView2 profile `desktop-hud-profile` 避免与主窗/画中画抢默认用户数据目录。
- **贴角记忆**:用户把 HUD 拖到左侧或右侧后,收起时由 `remember_hud_corner` 按窗口中心与当前显示器中心比较归类为 `left / right / center`(居中 10% 死区避免小抖动粘角),只改变时写入 `skydive-settings.json` 的 `hud_corner`;下次唤起 `place_window_on_monitor` 按记忆贴顶部左/右上角并保留 14px 边距,窄屏与负坐标副屏自动收进屏内;默认仍居中。
- **状态与动作**:支持 `listening / thinking / speaking / working / awaiting / takeover / stopped / error / idle` 九态、7 根音量声纹、模式标签;`awaiting` 与本机 `MessageBoxW` 安全确认框同生命周期(`status_json().awaiting`);按钮提供恢复、急停、收起、查看操作记录。急停直连 `desktop_computer::stop()`,恢复调用 `desktop_computer::resume()`,查看操作记录会还原并聚焦主窗口、发出 `desktop-ai-timeline-open` 事件打开现有 `DockAiTimelineModal`;语音已结束且电脑未在操作时恢复后自动收起。
- **自动收起**:语音结束当下若电脑仍在操作活跃窗口内,先保留 HUD;`desktop_hud_window` 的后台半秒巡检在活跃窗口结束且没有急停/接管/等待确认时自动隐藏,不会把一条静止的「待命」胶囊长期留在桌面上。手动点「收起」或从托盘/按钮「显示」后不触发自动隐藏,下一次语音活跃态照常自动弹出。**非语音入口**(文本对话等)触发电脑操作时也会经 `notify_computer_activity` 自动弹出 HUD,不抢焦点,并同样在操作活跃窗口结束后自动收起。
- **实时字幕**:`desktop_hud_voice_update` 可选 `caption` 字段携带当前一句(聆听/思考时是用户说的,回答时是 AI 正在答的),Rust 侧折叠空白并截断 120 字,空闲/关闭时清空;HUD 在状态副标题里以「你说：… / 我说：…」单行省略展示,不改变胶囊尺寸。
- **最近动作、结果与待确认**:`desktop_computer::status_json()` 新增 `lastAction`(最近一次动作中文摘要,如「在 (935, 479) 左键 点击」「滚动鼠标 竖向 -3 格」;动作真正开始前就先写入,执行/截屏期间 HUD 即显示当前这一步并清掉上一笔结果)、`lastOutcome`(`ok` 成功 / `blocked` 被仅指引或预演模式挡下 / `declined` 李总在本机确认框取消 / `timed_out` 确认框 20 秒无人操作自动取消 / `failed` 执行失败)、`lastReason`(未成功时的一句话原因,错误码统一翻成人话,不暴露内部细节)、`pendingAction`(正在等待本机确认框批准的动作摘要,确认框关闭/超时即清空)、`pendingSecondsLeft`(距确认框自动取消还剩多少秒,向上取整)与 `inFlight`(当前动作是否仍在执行;结束后转 `false`,让 HUD 分清“正在操作”与“刚做完”)与 `focusWindow`(动作开始/被挡下时前台窗口的简短标签:优先窗口标题、没有标题时用应用名,去控制字符并截断 24 字;只在本地 HUD 显示,不写入操作时间线,避免把文档标题带进导出记录);`active` 窗口外或恢复后自动清空。HUD 的「正在操作电脑」态按结果分别显示:`ok` 且 `inFlight=false` 显示「已完成 / 动作」并停下行进声纹,`ok` 且仍在执行显示「正在操作电脑 / 动作」,`blocked` 显示「没有执行 / 未执行：…」,`declined` 显示「已取消 / 未执行：…」,`timed_out` 显示「没等到确认 / 未执行：…」,`failed` 显示「操作没成功 / 原因」,不再用上一笔成功动作冒充当前状态;有 `focusWindow` 时副标题以「窗口 · 动作/待确认：…」标出在哪里操作;同时按结果切换主题色(`failed` 红、`declined`/`timed_out` 琥珀、`blocked` 中性灰、`ok` 保持蓝色)并停掉完成后的流动声纹;「等你确认」态标题显示剩余秒数(如「等你确认 18 秒」),副标题优先显示「待确认：…」。被模式挡下或取消的动作不计入成功动作,仅作短暂结果反馈并继续受急停/重试安全门约束。
- **IPC 窄桥**:`desktop_hud_voice_update(state, volume, caption?)`、`desktop_hud_model_usage_update(...)`、`desktop_hud_voice_close`、`desktop_hud_status`、`desktop_hud_action(action=stop|resume|hide|show|timeline|stats|settings|mute|speed:|corner:|instructions:|mode:)`、`desktop_skydive_settings_get`;远程能力表只放行语音同步、模型用量、关闭与只读设置读取四条窄桥,急停/恢复/收起/打开操作记录/保存设置仅本地 HUD 或设置窗口能力可调。
- **Web 接线**:`apps/web/src/lib/desktop-hud-voice.ts` 动态加载 Tauri invoke,非 Tauri 环境静默 no-op;`use-realtime-voice.ts` 在状态/音量/当前一句字幕变化时同步、停止/卸载时关闭,启动前用 `getDesktopSkydiveSettings()` 读取自定义长期指令并随 `start` 帧上送,不另建第二套语音状态机。
- **集中设置窗口**:`desktop-skydive-settings` 独立本地窗口(页面 `shell/desktop-settings.html/js`,能力 `capabilities/desktop-settings.json`,独立 profile `desktop-skydive-settings-profile`)从 HUD 齿轮按钮打开;一页管理操作速度三档、协作条位置、自定义长期指令(1200 字计数)与快捷键一览,底部显示“仅保存在本机”与保存状态;`desktop_hud_action` 新增 `corner:/instructions:` 保存到现有 `skydive-settings.json`。
- **演示取证**:仅 `IHUI_DESKTOP_HUD_DEMO=1` 时启动模拟循环,生产不设变量不启动。

### 7.1 AI 指针高亮层

`desktop_cursor_overlay.rs` + `shell/desktop-cursor.html` / `desktop-cursor.js` 让用户看见 AI 的手落在屏幕哪里(Skydive 类可见反馈):

- **触发面**:只在 `desktop_computer::execute_mutating` 的 `mouse_move`、`mouse_click`、`mouse_scroll` 真正执行成功后调用 `desktop_cursor_overlay::pulse(kind, x, y)`;只读动作、被安全门拒绝的动作、`dry_run`/`guide` 均不亮。
- **窗口形态**:72×72 逻辑像素透明置顶小窗 `desktop-cursor-overlay`,以动作点为中心定位(按 `monitor_from_point` 取动作点所在显示器缩放,兼容多显示器混合 DPI);复用 `browser_pip_window::apply_pip_window_styles` / `show_pip_window_without_activating`,设置 `set_ignore_cursor_events(true)` 鼠标穿透,复用 `desktop_hud_window::exclude_from_capture` 从截屏排除,独立 WebView2 profile `desktop-cursor-overlay-profile`。
- **视觉**:点击为天蓝水波双环 + 白芯,滚动为紫色双环 + 上下箭头,移动为绿色小环;单次约 700ms 后由 Rust 隐藏,连续动作按 `SEQ` 合并不提前熄灭。
- **零 IPC 面**:不新增 Tauri 命令、权限或远程能力,网页/模型无法直接触发;AppHandle 未初始化(单测)时脉冲为静默空操作。
- **取证**:`file:///C:/IHUI-AI/apps/desktop/src-tauri/shell/desktop-cursor.html?preview=click` 可本地预览。

### 7.2 动作写入已有「AI 操作记录」时间线

桌面电脑控制不另建审计界面,直接复用 `embedded_browser_agent_tools` 的 AI 操作时间线(60 条上限、落盘文件、现有 `DockAiTimelineModal` 的搜索/时间筛选/失败筛选/导出全部自动生效):

- **单一真相源**:`record_action` 抽出 `record_action_with_target`,浏览器动作照旧走 `safe_target`,桌面动作走 `desktop_computer::timeline_target`;两者写同一份时间线、同一套序号与落盘实现。
- **动作名**:统一加 `computer_` 前缀(`computer_mouse_click`、`computer_keyboard_type` 等 10 个),五语词条补在 `packages/i18n/messages/web/{zh-CN,zh-TW,en,ja,ko}.json` 的 `aiAction` 段。
- **目标摘要与隐私**:只记屏幕编号、坐标与鼠标键、滚轮格数、按键/组合键名;`keyboard_type` 的输入文本、`clipboard_set` 的剪贴板内容、`clipboard_get` 的读取内容一律不记,失败原因只写统一人话文案,不泄漏内部报错。
- **成功与未执行都留痕**:只读成功、变更成功、被仅指引/预演模式挡下(`GUIDE_ONLY`/`DRY_RUN`)、本机确认框取消(`USER_DECLINED`)、执行失败(`EXECUTION_FAILED` 等)都会写入,失败条目在现有弹层里自然落入「失败」筛选。

### 7.3 AI 屏幕标注层(overlay_annotate)

`desktop_annotation_overlay.rs` + `shell/desktop-annotation.html` / `desktop-annotation.js` 让 AI 不只动手,还能在真实屏幕上直接指出目标(Skydive 类「边想边指」):

- **窗口形态**:全虚拟屏幕覆盖的透明置顶窗口 `desktop-annotation-overlay`(用 `GetSystemMetrics` 的 `SM_XVIRTUALSCREEN/SM_YVIRTUALSCREEN/SM_CXVIRTUALSCREEN/SM_CYVIRTUALSCREEN` 覆盖多显示器),鼠标穿透、不抢焦点、不进任务栏;复用 `exclude_from_capture` 从截屏排除,不会污染模型下一帧截图;独立 WebView2 profile `desktop-annotation-overlay-profile`。
- **标注类型**:`box` 画框、`spotlight` 高亮圈、`arrow` 箭头(含箭头头部)、`label` 文字标注、`freehand` 自由画笔(2–400 个轨迹点,别名 `pen`,相邻点中位点二次曲线平滑);文案最多 60 字。默认 `persist=false` 显示 2600ms(800–8000ms)后自动消失,新临时标注覆盖旧临时标注,临时标注到期只清临时层;传 `persist=true` 时常驻保留(最多 24 条,超限丢最旧,可叠加),直到单条点 ×、说「清除标注」或调用 `overlay_clear`;保持旧点击穿透、独立 profile 与截屏排除不变。
- **悬停单条删除**:每条常驻标注分配稳定 `id`,Rust 按类型计算删除小 × 的屏幕物理坐标 `handleX/handleY`;后台线程每 35ms 读取真实鼠标物理坐标,按 `20px × 缩放` 命中半径选中最近的小 ×,通知标注页只显示该条 `.ann-delete` 并临时 `set_ignore_cursor_events(false)`,鼠标移出马上恢复穿透并隐藏按钮;点 × 经既有 `desktop_hud_action("annotation-remove:<id>")` 调到 `desktop_annotation_overlay::remove(id)`,只删这一条并恢复无标注时的穿透/隐藏;不存在的 id 返回「这条标注已经不在了」。
- **自定义配色**:`overlay_annotate` 可选 `accentColor`(框线/聚光边框/箭头/自由画笔/圆点强调色)、`textColor`(标注文字色)、`backgroundColor`(标注文字背景色),只接受 `#RGB` / `#RRGGBB`(Rust 侧拒绝 `red`、`#12`、`url(x)` 等任意 CSS 字符串后再透传给标注页);不传时保持原有蓝/琥珀默认配色,`desktop-annotation.js` 在框、聚光、箭头、自由画笔、圆点与文字标签上统一应用。
- **清除入口**:模型可经 `desktop_act` / `overlay_clear` 清除全部屏幕标注;用户可对桌面协作条说「清除标注 / 清除屏幕标注 / 清空标注 / clear annotations」,走本地快捷口令零模型延迟并写入 HUD 与操作时间线;清除不受急停/接管阻断(只清覆盖层,不动键鼠与 AI 会话)。
- **坐标换算**:工具参数与模型截图使用同一套真实屏幕物理像素;标注页按窗口原点 `originX/originY` 与缩放 `scale` 换算到自身 CSS 坐标,单显示器与同缩放多显示器一致;单条删除小 × 也按同一缩放换算命中半径。
- **入口**:由 `desktop_computer::execute_session_action("overlay_annotate", params)` 调用;急停或用户接管状态下拒绝(`USER_TAKEOVER`);不改键鼠状态,guide(只指不点)模式也允许;动作摘要写入 HUD(`在屏幕上画框标出目标：…`/`在屏幕上画自由曲线标记：…`),成功/失败写入现有 AI 操作时间线。
- **IPC 边界**:不新增 Tauri 命令或桥清单条目,网页与模型仍只能经 agent-control → MCP `overlay_annotate` 触发;新增 `capabilities/desktop-annotation.json` 仅对本地标注窗口开放既有 `allow-desktop-hud-action`,供点小 × 时调用 `annotation-remove:<id>`,不开放远程 origin。
- **取证**:`file:///C:/IHUI-AI/apps/desktop/src-tauri/shell/desktop-annotation.html?preview=box|spotlight|arrow|label|custom|freehand` 可本地预览(`custom` 展示自定义橙色框与深色文字标签,`freehand` 展示目标按钮框 + 平滑橙色自由曲线 + 悬停小 ×,点 × 只删曲线保留按钮框)。

### 7.4 桌面协作条六个 MCP 工具(大总管入口)

底层全部复用现有 `agent_control` 的 `computer` 分类与原生桥,不另建指令通道:

| 工具 | 作用 | 安全级别 |
| --- | --- | --- |
| `desktop_observe` | 组合 `screenshot_screen` + 前台 `active_window`,一次看清屏幕和目标窗口 | 只读观察豁免审批 |
| `desktop_act` | 按白名单转发一条桌面动作(`COMPUTER_ACTIONS` 10 项 + `overlay_annotate`、`session_*`);另可传 `steps` 一次提交最多 8 步小计划(见 8.7) | 高危审批;未知动作直接 `UNSUPPORTED_ACTION` |
| `overlay_annotate` | 在真实屏幕上画框/高亮/箭头/文字/自由画笔,默认自动消失;传 `persist:true` 可常驻(最多 24 条,悬停小 × 单删) | 不改键鼠状态,管理员可用 |
| `overlay_clear` | 立即清除屏幕上全部常驻与临时标注 | 不改键鼠状态,管理员可用 |
| `session_status` | 读取模式/急停/接管/当前动作等会话状态 | 只读观察豁免审批 |
| `session_resume` | 恢复被急停或接管的会话;原生侧弹本机确认框,必须用户在电脑前点“是”,模型不能自批 | 高危审批 + 本机确认 |
| `session_stop` | 立即急停并停止 HUD 流动 | 高危审批 |

- **原生动作隔离**:`COMPUTER_ACTIONS` 仍保持 10 项(Web 页面桥只实现这 10 项,不改 `ComputerControlActionType`);`DESKTOP_SESSION_ACTIONS` 单独列 5 项原生会话动作(`overlay_annotate`、`overlay_clear`、`session_status`、`session_resume`、`session_stop`),`reported_actions()` 在总开关开启时上报两表合并 15 项,`status_json()` 额外返回 `sessionActions`。原生桥按动作命中分派 `execute_session_action` 或 `execute_action`。
- **MCP 注册**:六枚工具定义与 `_TOOL_HANDLERS` 写入 `mcp_server.py`,并进入 `_ADMIN_ONLY_TOOLS`;`agent_loop_v2` 把 `desktop_`、`session_` 前缀并入高危族,但 `desktop_observe` / `session_status` 在只读观察豁免表内(同批更新 `test_readonly_observe_tools.py` 与 `plan_mode.READONLY_TOOLS`)。
- **危险动作边界**:`desktop_act` 转发到原生侧后仍走四档模式、本机确认框、物理接管、双击 Esc 急停;输入动作不做自动重试。

### 7.5 变化帧门控与缩略截图(screenshot_screen)

抓屏不再每次把整张 PNG 原样塞给模型,改走 DeskDive FrameGate 式思路:

- **缩略输出**:`screenshot_screen` 新增 `maxWidth`(160–2560,默认原尺寸),按最大宽度等比缩小后仍输出 PNG,返回体附带 `width`/`height`;不传 `maxWidth` 且 `changedOnly=false` 时仍只返回 `{screenshot}`,兼容旧调用。
- **画面签名**:`frame_signature_from_rgba` 把画面采样为 256×160 灰度点阵,`compare_frame_signatures` 按 16×16 小格比对(单像素差阈值 14、每格至少 6 个像素变化),算出变化比例和源像素脏矩形(`dirtyRegion: [x, y, w, h]`)。
- **按需查看**:`changedOnly=true` 时,同一 `frameKey`(屏幕/区域/最大宽度)首次或画面变化才返回截图,并附 `changed: true`、`changedRatio`、`dirtyRegion`、`frameKey`;画面没变返回 `screenshot: null`、`changed: false` 与提示「画面没有变化，无需重复查看」,省掉重复截图和模型额度。缓存最多保留 32 个 `frameKey`。
- **MCP 透传**:`desktop_observe` 工具 schema 增 `changedOnly`(默认 false)与 `maxWidth` 两个参数,处理器原样透传给原生 `screenshot_screen`。
- **重复动作守卫**:变更类动作执行成功后在 600ms 窗口内记录「动作名 + 参数」摘要;同摘要动作再次到来时直接返回 `DUPLICATE_ACTION`(HUD 显示「同一个动作刚做过，已忽略这次重复调用」并写入时间线),避免模型或调用方在收到回执前重复点击/输入。只读观察和截图不受影响。

## 8. 本地快捷命令执行链路与 Windows 控件定位(平台独占:Windows 桌面端)

`desktop_quick_commands.rs` 是 Skydive 类「先本地动手、解析不了再问模型」的确定层;`desktop_uia.rs` 用 Windows UI Automation 读取前台窗口控件树。

- **支持**:截图(可指定屏幕)、上下左右滚动(可带行数/一屏)、翻页与首尾导航(上一页/下一页/回到顶部/到底部)、刷新/全屏/缩放/前进后退/标签切换、窗口左右贴靠(左半屏/右半屏)、四角分屏(窗口放左上角/右上角/左下角/右下角)、移动鼠标到坐标、鼠标相对移动(向右/左/上/下移动 N 像素)、鼠标相对拖拽(把鼠标向右/左/上/下拖 N 像素)、拖拽与相对拖拽支持左/中/右键、窗口切换(下一个窗口 Alt+Tab / 上一个窗口反向 Alt+Shift+Tab)与任务视图(切换窗口/任务视图)、媒体播放与音量控制(播放/暂停播放、下一首/上一首、静音、音量加/减)、点击控件(按第 N 个或标签，支持左/中/右键与单击/双击/三击)、按标签点击、悬停到控件(按标签或序号定位后只移指针不点击)、输入文本、写剪贴板(「把“…”复制到剪贴板」)、常用编辑与浏览器快捷键别名(复制/粘贴/剪切/全选/撤销/重做/保存/新建/查找/打印/另存为/打开文件/新建窗口/纯文本粘贴/新标签页/重新打开标签页/强制刷新/历史记录/地址栏/下载内容/添加书签/开发者工具/第 1-9 个标签页切换/回车/取消/空格/退格/制表符/上下左右方向键)、组合键/单键、打开应用、关闭/最小化/最大化/还原窗口、显示桌面、停止。
- **唤醒词与前缀**:剥离「小汇/智汇/ihui/嘿/请/帮我」等口头前缀与句末标点;多步口令还剥离句首「首先/先/再」这类连接词,「先打开记事本，再输入 你好」「首先截图然后最小化窗口」与无连接词写法等价,命令正文中的「先/再」保持原样。
- **本地执行**:`desktop_quick_command_execute(text)` 解析后零模型调用交给 `desktop_computer::execute_quick_action` → `execute_action` 全量安全门(总开关/四档模式/急停/接管/危险确认/物理接管/重复守卫/时间线);「停」直接触发急停。未匹配返回 `matched:false` 交回模型,不执行任何副作用。
- **桌面动作**:在网页十动作与四个会话动作之外提供 15 个本地快捷动作 `launch_app` / `activate_window` / `click_index` / `click_label` / `hover_label` / `hover_index` / `close_window` / `minimize_window` / `maximize_window` / `restore_window` / `topmost_window` / `move_window` / `show_desktop` / `mouse_drag` / `drag_label`(只进 `DESKTOP_QUICK_ACTIONS`,不改变 `COMPUTER_ACTIONS` 十动作契约)。应用名在解析与执行两端共用 `safe_app_name`(白名单短名称 + `ShellExecuteW open`,拒绝路径/URL/命令分隔符/危险关键词);控件点击经独立 MTA 线程 `IUIAutomation` 读取当前外部前台窗口最多 60 个可点控件,按 `index` 或标签(完全匹配 > 前缀 > 包含,取最短)取包围盒中心再走真实鼠标注入;`drag_label` 用同一套控件定位解析起点与终点标签(或终点坐标)再走 `drag_pointer` 拖拽;窗口关闭/最小化/最大化/还原只作用于 `LAST_EXTERNAL_FOREGROUND` 记录的非自身进程前台窗口,避免把 HUD 自己当目标;`topmost_window` 置顶/取消置顶/切换当前窗口,`move_window` 移动或调整当前窗口位置与尺寸(`x`/`y`/`width`/`height`,或 `center` 在当前显示器工作区居中、`dx`/`dy` 相对当前窗口平移、`dw`/`dh` 相对增减宽高,或 `anchor`(`left`/`right`/`top`/`bottom`/`top-left`/`top-right`/`bottom-left`/`bottom-right`)贴齐当前显示器工作区边缘并保持大小,可与 `width`/`height`/`dw`/`dh` 组合,或 `monitor`/`displayIndex` 跨显示器移动并居中;`center` 与 `monitor`/`displayIndex` 都可与 `width`/`height` 组合成居中/跨屏并改大小;`anchor` 与 `center`/`monitor`/`displayIndex`/`x`/`y`/`dx`/`dy` 互斥)并保证至少 120×60 留在屏幕可见区域;`close_window` 命中危险确认。
- **等待新窗口就绪**:`launch_app` 调 `ShellExecuteW` 后最多等 2500ms(每 80ms 复查)直到前台切到新的外部窗口;等待期间 HUD 显示「正在操作电脑 / 等“记事本”窗口打开」,急停或人工接管立即中止;回执附带 `windowReady`,尽量让「打开记事本，然后输入 你好」在应用窗口就绪后再走下一步;超时照常返回成功但 `windowReady=false`,不改变原口令链的成败语义。
- **安全**:删除/清空/格式化/关机/重启/付款/转账/密码/验证码/私钥/提交/发送/终端/命令行/控制面板等危险关键词直接返回未匹配,交回模型与确认流;解析结果不拼 shell 命令。
- **IPC 与界面**:`desktop_quick_command_parse(text)` 只解析;`desktop_quick_command_execute(text)` 仅本地 `desktop-hud.json` 能力放行,remote `default.json` 不授权。HUD 胶囊新增「口令」按钮,点开切换为单行输入框(Enter 执行、Esc 收起、未匹配在占位文案提示),执行结果复用 HUD 状态轮询显示;`?preview=command` 供真实浏览器外观验收。

### 8.1 截屏隐私屏蔽(平台独占:Windows 桌面端)

`desktop_privacy.rs` 给 `screenshot_screen` 加端侧硬闸门:每次截屏前现读外部前台窗口的进程名、标题与键盘焦点,命中任一条件就返回 `PRIVACY_SHIELDED` 并拒绝抓屏,模型没有任何关闭或降级参数。

- **内置应用黑名单**:1Password、Bitwarden、KeePass/KeePassXC、LastPass、Dashlane、NordPass、Keeper、Enpass、RoboForm、Proton Pass、Authenticator 以及 Windows 凭据/安全提示宿主(`credentialuibroker`、`logonui`、`securityhealthhost` 等),按进程基名小写比较。
- **内置标题关键词**:密码管理器/密码库/凭据管理器/credential manager/password manager、各品牌名、authenticator/身份验证器、两步验证/双重验证、恢复代码/recovery codes。
- **密码输入框检测**:`desktop_uia::focused_is_password()` 在独立 MTA 线程调 `IUIAutomation::GetFocusedElement().CurrentIsPassword()`,任意应用里焦点落在密码框即拒绝截屏。
- **自定义排除**:环境变量 `IHUI_DESKTOP_PRIVACY_APPS`(进程名)与 `IHUI_DESKTOP_PRIVACY_TITLES`(标题关键词),支持中英文逗号、分号、换行分隔。
- **HUD 表现**:`outcome=blocked` 时优先显示具体原因(例如「隐私应用已拦截截屏」「密码输入框已拦截截屏」);`?preview=privacy` 供真实浏览器外观验收。
- **动作注入同样拦截**:见 8.9,隐私应用/隐私标题/密码输入框前不仅不能截屏,也不能注入键鼠、文本或剪贴板。

### 8.2 多步口令链(平台独占:Windows 桌面端)

`desktop_quick_commands::parse_chain` 让一句本地口令按 Freefall 式「一行一动作、每步过闸门」顺序执行,最多 5 步,全程零模型调用。

- **切分**:按「然后 / 接着 / 并且 / 再 / 并 / 分号 / 逗号」切段;只有全部分段都能解析成安全捷径才成立,否则退回单句解析(如「输入你好，世界」仍按一整段文本输入)。
- **安全**:整句先过危险关键词拒绝;任一分段含「停止」、无法解析、超过 5 步或包含未知动作时整条链不成立,绝不半截执行。每个分段执行时都重新走 `execute_action` 全量安全门(总开关/模式/急停/接管/危险确认/重复守卫/时间线)。
- **失败即停**:顺序执行中某一步失败或被拦就立即停下,返回 `{matched,executed,kind:"chain",totalSteps,completedSteps,partial,steps[],failedStep,errorCode,message}`,未执行的步骤不补跑;每步都在「AI 操作记录」里留独立条目(含耗时)。
- **HUD**:口令占位与 `?preview=command` 示例改为「打开记事本，然后输入 你好」,执行期间 HUD 按状态轮询显示当前步骤(含等新窗口态 `?preview=launch`),失败时显示该步人话原因。

### 8.3 输入失败还原(平台独占:Windows 桌面端)

`desktop_computer.rs` 的输入注入失败保护:当 `SendInput` 只接受了批次里的一部分事件时,自动把可能停在按下态的系统输入松开,避免 Ctrl/Alt/Shift/Win 卡键或鼠标键粘住。

- **组合键/单键**:`press_combo` 失败时逆序抬起已解析的全部按键,并兜底抬起四个修饰键;`keyboard_press` 单键失败补发该键抬起事件。
- **文本输入**:按「按下/抬起」成对发送 Unicode 事件;分批中途失败时按 `SendInput` 已接受数量判断是否停在奇数按下态,补发对应字符抬起事件;逐字延时模式同样处理。
- **鼠标点击**:`click_pointer` 批次失败时补发对应鼠标键抬起事件。
- **回执与 HUD**:错误详情追加「已松开按键/鼠标」,HUD 失败原因直接显示「操作没成功，已松开鼠标」等人话,AI 操作记录保留原始错误与还原说明;`?preview=rollback` 供真实浏览器外观验收。
- **边界**:不自动删除已成功输入的文本、不回滚已点出的界面改动——急停/物理接管可能正是用户要接手,自动退格反而会误删用户内容。

### 8.4 多显示器布局、混合 DPI 与局部坐标(平台独占:Windows 桌面端)

- **单一显示器描述源**:`remote/capture.rs` 的 `MonitorDescriptor` 统一输出 `index/name/x/y/width/height/workX/workY/workWidth/workHeight/dpiX/dpiY/scalePercent/primary`,由 `EnumDisplayMonitors` + `GetMonitorInfoW` + `GetDpiForMonitor(MDT_EFFECTIVE_DPI)` 现读;进程启动显式 Per-Monitor V2 DPI 感知,所有数值均为物理像素。
- **虚拟桌面同源**:`desktop_computer::virtual_screen()` 由激活显示器矩形并集推导(无显示器时才回退 `GetSystemMetrics`),点击校验、`SendInput` 归一化坐标和 WGC 截图坐标处于同一物理像素坐标系。
- **截屏回执元数据**:`screenshot_screen`/`desktop_observe` 回执附带 `display`、`displayIndex`、`origin`(返回截图左上角的虚拟桌面坐标,区域裁剪时含裁剪偏移)、`coordinateSpace: virtual-desktop-physical-pixels` 与全部 `displays` 布局;`changedOnly` 无变化帧和降采样截图同样携带。
- **按显示器局部坐标操作**:`mouse_move`/`mouse_click`/`mouse_scroll` 可带 `displayIndex`,此时 `x/y` 按该显示器内局部像素解释并自动换算为虚拟桌面坐标,越界返回 `PARAM_INVALID`;不填时保持原虚拟桌面坐标语义。`desktop_act` MCP schema 已同步该参数。
- **测试**:覆盖默认选主屏与序号越界、局部坐标换算与越界拒绝、虚拟桌面并集推导、截屏元数据/裁剪原点、DPI 百分比换算。

### 8.5 动作延迟与成功率统计看板(平台独占:Windows 桌面端)

`desktop_computer.rs` 在动作收尾的统一出口 `record_timeline` 处同步累计本机统计,`status_json().metrics` 对外提供只读快照;HUD 统计按钮打开独立本地窗口。

- **口径**:每个经安全内核处理的桌面动作(含只读、变更、`overlay_annotate`)按结果归入 `ok` / `blocked`(安全门/模式/重复守卫拦下) / `declined`(用户取消) / `timed_out`(确认超时) / `failed`;成功率 = `ok / total`,拦截、取消、超时都计入分母,不粉饰。统计自本次桌面端启动起累计。
- **延迟指标**:记录每类动作 `total_ms`/`max_ms`,并保留最近最多 256 条耗时样本计算 `avgMs` 与 `p95Ms`(样本按升序取 `ceil(n*0.95)` 分位);整体指标由各动作样本合并计算,不另存第二份。
- **数据结构**:`ActionMetric` + `percentile_ms` + 动作中文名 `action_label` + `metrics_json_from`,输出 `{sinceMs,total,ok,blocked,declined,timedOut,failed,successRate,avgMs,p95Ms,maxMs,actions[]}`,动作按次数降序、同次数按动作名排序。
- **界面与数据源**:`shell/desktop-stats.html/.js` 轮询复用既有 `desktop_hud_status` 的 `computer.metrics`,不新增远程 IPC;`capabilities/desktop-stats.json` 只对本地 `desktop-stats` 窗口放行 `desktop-hud-status`;HUD 新增统计图标按钮(`fireAction('stats')`),由 `desktop_hud_window::open_stats_window` 创建/聚焦独立 profile 窗口。`?preview=1` 用静态样例验收布局。全程本机计算,不调用模型、不产生费用。
- **边界**:动作指标只统计桌面电脑控制动作;模型 token、延迟与成本已在 8.20 按对话层真实上报单独统计,缺报时保持空值不估算,两者不混算。

### 8.6 连续重复动作循环守卫(平台独占:Windows 桌面端)

`desktop_computer.rs` 的 `LoopGuardState` 在 600ms 重复守卫之外补一层防死循环护栏:模型或以模型为代表的调用方在同一个界面反复点同一个按钮/输入同一段文字时,不会无限重试。

- **规则**:`mouse_move`、`mouse_scroll` 与只读动作不计数;其余变更动作按「动作名 + 参数」摘要连续计数(只读截图/观察穿插其间不清零)。同一摘要在 12 秒窗口内累计到 5 次,第 6 次直接返回 `LOOP_DETECTED`(HUD 人话原因「动作重复太多次，已拦下」),计入 `blocked` 与时间线,不注入键鼠。
- **重置**:执行任一不同的变更动作、滚动/移动鼠标动作、或 `resume()` 恢复会话都会清空连续计数;窗口过期后重新从 1 计数。摘要只在内存中保留,不落盘、不外传参数原文(避免输入文本/剪贴板内容泄漏)。
- **可观测**:`status_json().loopGuard` 暴露 `limit`、`windowMs` 与当前 `repeatCount`,HUD/排障页可现读;`?preview=loop` 供真实浏览器验收拦截态外观。

### 8.7 桌面小计划 steps(Freefall 流式执行,平台独占:Windows 桌面端)

`desktop_act` 在单步 `action` 之外支持 `steps` 数组:模型一次提交最多 8 步连续桌面动作,由 MCP 层逐条转发给现有 `agent_control` → 原生桌面内核,不新增工具名、不扩工具面、不绕过任何安全门。

- **全有或全无校验**:`_validate_desktop_plan` 先检查整串:`steps` 非空、最多 8 步、每步必须是对象且动作在白名单内、禁止嵌套 `steps`、`delayMs` 只能是 0–3000 整数且整单等待合计 ≤10000ms;任一步不合法整单拒绝(`PARAM_INVALID`),一步都不执行。`action` 与 `steps` 只能二选一。
- **逐条过安全门**:每步单独调用 `_tool_desktop_act`,因此原生侧四档模式、急停/接管、危险文本/组合键本机确认、600ms 重复守卫、循环守卫、隐私屏蔽、输入失败还原与时间线/统计全部逐条生效;模型不能借批量提交跳过确认。
- **失败即停**:任一步返回 `ok:false` 立即停止,不补跑后续步骤;回执返回 `{ok:false,mode:"steps",totalSteps,completedSteps,partial,failedStep,failedAction,error,errorCode,steps[]}`,其中 `steps` 记录每步 `{index,action,ok,result|error,errorCode}`;全部成功返回 `ok:true,completedSteps=totalSteps,partial:false`。
- **节奏**:每步可带 `delayMs`(该步成功后等待再走下一步,最后一步忽略),只用于给界面切换留时间,不替代状态观察;单步行为与旧版 `desktop_act({action,...})` 完全兼容。
- **窗口前置守卫**:单步与 `steps` 的每一步都可带 `expectWindow`,原生侧在动手前核对当前外部前台窗口(见 8.8),不匹配整步拦下且不做任何键鼠注入。

### 8.8 动作前置窗口守卫 expectWindow(平台独占:Windows 桌面端)

`desktop_computer.rs` 在动作进入重复/循环/模式/确认链路之前增加一层目标窗口校验,防止模型按旧截图操作时点到/输入到已经切走的窗口。

- **参数**:`desktop_act`(单步与 `steps` 每步)可选 `expectWindow` 字符串,最长 80 字、不能为空;只对变更动作生效,只读观察与 `overlay_annotate` 忽略该参数。
- **判定**:`current_target_window()` 取当前真正要操作的外部前台窗口(标题 + 应用名);若前台是协作条本进程,则回落到记住的上一个外部窗口标题。`window_matches_expectation` 忽略大小写,窗口标题或应用名包含期望文本即放行,否则返回 `WINDOW_MISMATCH`(计入 `blocked` 与时间线,不弹确认、不注入键鼠、不消耗物理接管基线)。
- **等窗口出现**:`waitWindowMs`(可选整数 0–5000,必须与 `expectWindow` 同用)允许在首次不匹配后每 120ms 复查一次,直到目标窗口出现或超时;等待期间 HUD 显示「正在操作电脑 / 等“记事本”窗口出现」,急停或人工接管会立即中止等待并记 `USER_TAKEOVER`;超时仍不匹配返回 `WINDOW_MISMATCH` 并把等待毫秒数写进错误信息。`waitWindowMs` 只省去固定 `delayMs`,不放宽任何安全门。
- **HUD 与界面**:HUD 人话原因「窗口跟预期不一致，已停手」;`?preview=mismatch` 展示拦截态,`?preview=wait` 展示等窗口态。MCP `desktop_act` schema 单步与 `steps` 都暴露 `expectWindow` 与 `waitWindowMs`。

### 8.9 隐私窗口动作注入拦截(平台独占:Windows 桌面端)

`desktop_privacy.rs` 的隐私判定从「截屏前拒绝抓屏」扩展到「键鼠/文本/剪贴板注入前拒绝动手」,模型参数同样无法关闭,防止截屏被挡后改用盲打/盲点绕过。

- **覆盖动作**:`mouse_move`、`mouse_click`、`mouse_scroll`、`keyboard_type`、`keyboard_press`、`keyboard_hotkey`、`clipboard_set`,以及本地快捷动作 `click_index`/`click_label`/`hover_label`/`hover_index`;`launch_app`/窗口管理/只读观察与 `overlay_annotate` 不在其列,仍可执行。
- **复用同一判定**:`desktop_privacy::active_input_shield_reason()` 复用 `shield_kind`/`matched_app`/`matched_title` 与 `desktop_uia::focused_is_password()`,命中进程名、标题关键词或焦点密码框即返回 `PRIVACY_SHIELDED`;`shield_reason_for`(截屏)与 `input_shield_reason_for`(动作)共享同一判定,只区分人话文案「已拦截截屏」/「已拦截操作」。
- **拦截位置**:`execute_action` 在 `begin_action()` 之后、`expectWindow`/重复守卫/循环守卫/模式确认之前执行,命中即记录 `blocked` + 时间线,不弹确认、不注入任何输入;通用兜底文案改为「隐私保护，已停手」。
- **HUD**:`?preview=privacy-action` 展示「没有执行 / 隐私应用已拦截操作 / 1Password」态。

### 8.10 HUD 本地切换电脑控制模式(平台独占:Windows 桌面端)

`desktop_computer` 的四档模式默认读环境变量 `IHUI_DESKTOP_COMPUTER_MODE`,现在李总可以在协作条上直接点模式徽章切换,不必改环境变量重启。

- **切换顺序**:标准 `standard` → 逐步确认 `step_confirm` → 预演 `dry_run` → 仅指引 `guide` → 标准;点击徽章或键盘 Enter/空格触发,实时显示当前模式。
- **本地专属**:只经本地 HUD 能力 `desktop_hud_action` 的 `mode:<模式名>` 分支调用 `set_control_mode`;该命令不在 remote/MCP 能力面里,模型无法自行切到更宽松的模式。运行期覆盖本次进程,重启后回到环境变量配置。
- **结构**:`ControlMode::parse` 统一模式名解析(支持 `-`/`_` 与 `normal`/`guidance` 等别名),`MODE_OVERRIDE` 只存运行期选择;`?preview=mode` 展示「逐步确认」徽章态。

### 8.11 桌面观察附带可点控件列表(平台独占:Windows 桌面端)

`desktop_observe` 和 `desktop_act({action:"active_window"})` 支持可选 `includeControls: true`,复用 `desktop_uia::elements_for_window` 读取当前外部前台窗口最多 60 个可点控件,让模型从「猜坐标」升级为按标签和中心点精确定位。

- **返回字段**:`activeWindow.controls[]` 每项包含从 1 开始的 `index`、控件标签 `name`、中文类型 `type`(按钮/输入框/链接/菜单项等)、屏幕物理像素包围盒 `bounds{x,y,width,height}` 与中心点 `center{x,y}`;`controlsCount` 给出数量。
- **隐私同源**:列控件前先走 `desktop_privacy::active_input_shield_reason()`;命中隐私应用/隐私标题/密码输入框时不返回控件,只在 `controlsError` 写人话原因,和截屏屏蔽共用同一套判定。
- **无副作用**:仍属只读观察,不触发急停/接管之外的任何输入;`desktop_observe` 把 `includeControls` 只转给 `active_window` 不传给截屏。

### 8.12 模型按控件标签/序号点击(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划都开放 `click_label` 和 `click_index`,与 `desktop_observe(includeControls:true)` 返回的控件列表配合:模型不必猜坐标,按标签或序号就能点击。

- **参数**:`click_label` 传 `label`(控件可见文字,最多 24 字,匹配顺序为完全匹配→前缀→包含→同类取最短);`click_index` 传 `index`(1-99,对应观察列表从 1 开始的序号)和可选 `double`(是否双击)。
- **安全门同源**:两条动作直接复用已有的本地口令执行实现 `execute_action`,照样经过急停/人工接管、`expectWindow`/`waitWindowMs`、重复与循环守卫、隐私输入拦截、四档控制模式与本机确认,没有另开绕过通道。
- **范围**:仅桌面 MCP `desktop_act` 白名单与 schema 开放;三处 `computer_*` 工具动作清单不变,`scripts/check-desktop-computer-actions-parity.mjs` 仍为 10 个。

### 8.13 按控件点击支持等控件出现 waitControlMs(平台独占:Windows 桌面端)

`click_label`、`click_index`、`hover_label` 和 `hover_index` 支持可选 `waitControlMs`(0-5000 毫秒):点完一个按钮后弹窗/新面板的控件可能稍后才出现,模型无需靠猜时间或重复调用,等目标控件出现再点。

- **等待行为**:首次找不到控件或前台窗口暂时不可用时,每 120 毫秒复查一次;期间 HUD 状态显示「等“确定”控件出现」或「等第 N 个控件出现」。等待期间急停/人工接管立即中止并返回 `USER_TAKEOVER`。
- **超时语义**:到时限仍找不到返回 `ELEMENT_NOT_FOUND`,消息附「已等 N 毫秒」;正常定位成功则点中心点,和原来完全一致。
- **安全门不变**:该参数只延长定位等待,仍先过隐私输入拦截、`expectWindow`/`waitWindowMs`、重复与循环守卫、四档控制模式与本机确认,再进入执行;非 `click_label`/`click_index`/`hover_label`/`hover_index` 传非零值直接 `PARAM_INVALID`。
- **预览**:HUD 新增 `?preview=wait-control` 展示「待命 / 等“确定”控件出现」。

### 8.14 模型打开安全白名单应用 launch_app(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划开放 `launch_app`,让模型可以自己打开内置白名单应用,再配合 `desktop_observe(includeControls)`、`click_label` 和 `keyboard_type` 完成整条操作链。

- **白名单**:只允许 记事本/notepad、计算器/calc、画图/mspaint、资源管理器/explorer、浏览器/edge/msedge;其他名称返回 `PARAM_INVALID`,不会调用系统打开任意程序。
- **服务端强制**:MCP 转发 `launch_app` 时由服务端强制写入 `strictApp: true` 并由原生侧再校验一次,模型传 `strictApp:false` 会被覆盖,不能绕过;本地快捷命令入口保持原有行为不受影响。
- **打开后等窗口**:沿用 8.2 的实现,`ShellExecuteW` 后最多等 2500ms 直到前台切到新外部窗口,回执 `windowReady` 表示是否就绪;下一步可配 `expectWindow` + `waitWindowMs` 或 `waitControlMs` 继续操作。

### 8.15 模型切换到指定窗口 activate_window(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划开放 `activate_window`,解决此前只能观察/操作当前前台窗口、无法把已打开的其他窗口切到前台的问题。

- **入参**:`window` 必填,可见窗口标题或应用名(忽略大小写),去空白后不超过 60 字;超限或缺失返回 `PARAM_INVALID`。
- **候选枚举**:只枚举可见、有标题、且不属于本进程的顶层窗口,进程名复用 `lib.rs` 的 `process_name_for_pid`(不另写一套进程查询)。
- **匹配优先级**:标题完全匹配 > 应用名完全匹配 > 标题包含 > 应用名包含,同一档取标题最短的窗口;找不到返回 `WINDOW_NOT_FOUND`,不动任何窗口。
- **切前台**:最小化窗口先 `SW_RESTORE`;直接 `SetForegroundWindow` 不成功时,复用当前前台与目标窗口线程输入做 `AttachThreadInput`,再 `BringWindowToTop` / `SetForegroundWindow` / `SetFocus`,最后分离线程输入;800ms 内每 40ms 复查 `GetForegroundWindow`,仍未切到目标返回 `WINDOW_ACTIVATE_FAILED`。
- **回执与安全门**:成功返回 `{activated, appName, windowId, foreground:true}`,并刷新记住的外部前台窗口供后续动作与 `expectWindow` 使用;仍走总开关、白名单、隐私输入拦截、`expectWindow`/`waitWindowMs`、重复与循环守卫、四档模式和本机确认,错误码归 `blocked`。
- **预览**:HUD 新增 `?preview=activate` 展示「待命 / 切到窗口“记事本”」。

### 8.16 观察时列出已打开窗口 includeWindows(平台独占:Windows 桌面端)

`desktop_observe` 与 `active_window` 新增可选布尔参数 `includeWindows`(默认 false),让模型在调用 `activate_window` 前先知道桌面上有哪些可见窗口,不用猜标题。

- **复用枚举**:直接复用 8.15 的 `visible_top_level_windows()`,只列可见、有标题、非本进程的顶层窗口,不另写第二套窗口遍历。
- **回执结构**:在 `activeWindow` 对象上附加 `openWindows` 数组(`{title, appName, windowId}`,标题截断到 80 字)、`openWindowsCount` 总数与 `openWindowsTruncated` 是否超过 40 个;最多返回前 40 个窗口,避免上下文被长列表占满。
- **只读与边界**:只返回窗口标题、应用名与句柄,不读窗口内容、不截屏、不注入输入;仍受总开关和急停/接管状态约束,但作为只读观察不弹本机确认。MCP `desktop_observe` 不会把 `includeWindows` 传给截屏动作,只在 `active_window` 上透传。
- **截屏被隐私屏蔽时仍给窗口信息**:即使截屏因隐私保护失败(`PRIVACY_SHIELDED`),`desktop_observe` 仍会继续请求 `active_window` 并附上 `activeWindow`(含 `includeWindows` 列表),模型能知道当前或可切换的窗口,但看不到屏幕内容和控件列表。

### 8.17 模型窗口管理 close_window / minimize_window / maximize_window / show_desktop(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划开放四个已有本地快捷动作,补齐"切窗口—最小化/最大化—关闭—回到桌面"的窗口管理闭环。

- **复用实现**:直接复用 `desktop_computer.rs` 的 `window_control`(关闭/最小化/最大化,作用于 `LAST_EXTERNAL_FOREGROUND` 记录的非自身进程外部前台窗口)与 `show_desktop`(发送 `Win+D`),不新增第二套窗口操作代码。
- **入参与回执**:四个动作都不需要额外参数;成功返回 `{windowAction: 动作名}`。没有可操作外部窗口时返回 `NO_FOREGROUND_WINDOW`(当前没有可操作的前台窗口)。
- **安全门**:仍走总开关、白名单、`expectWindow`/`waitWindowMs`、重复与循环守卫、四档模式和隐私输入拦截;`close_window` 命中危险动作,默认模式下也必须由李总在本机确认框批准,模型不能自批;`show_desktop` 只发送系统显示桌面组合键,不改文件或剪贴板。
- **建议用法**:窗口管理动作前先 `desktop_observe(includeWindows)` 确认目标,或用 `expectWindow` 绑定当前窗口;切到别的窗口可用 `activate_window`,再执行 `minimize_window` / `maximize_window` / `close_window`。

### 8.18 模型拖拽 mouse_drag(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划新增原生扩展动作 `mouse_drag`,补上拖选文字、拖动滚动条、拖放文件/窗口等只有按下—移动—松开才能完成的交互。

- **入参**:起点沿用 `x`/`y`(支持 `displayIndex` 局部坐标),终点为 `toX`/`toY`(与起点同一坐标系);`button` 支持 `left`/`right`/`middle`(默认 `left`);`durationMs` 可选 100–3000 毫秒(默认 350),越大移动越慢。
- **执行方式**:复用现有 `normalized_abs` 与 `mouse_input`,移到起点 → 按下 → 每约 16ms 平滑移动一步 → 松开;起点到终点的坐标都会按虚拟桌面范围校验并拒绝越界。
- **失败安全**:任一步发送失败都会补发一次抬起事件,回执「操作没成功，已松开鼠标」,避免鼠标键粘住;仍经过总开关、白名单、隐私输入拦截、`expectWindow`/`waitWindowMs`、重复与循环守卫、四档模式与本机确认。
- **不复用旧契约**:作为原生扩展动作放进 `DESKTOP_QUICK_ACTIONS`,不改变 Web/MCP 的 10 动作基础清单 `COMPUTER_ACTIONS`;由 MCP `desktop_act` 直接开放给模型。

### 8.19 点击连点与鼠标相对移动 count / absolute(平台独占:Windows 桌面端)

`desktop_act` 单步与 `steps` 小计划补齐两个端侧早已支持的鼠标参数,模型不用再靠重复步骤模拟双击或先查屏幕坐标再微调指针。

- **`mouse_click.count`**:1–10 的连点次数(默认 1;2 即双击、3 即三击);端侧已有 `clamp(1, 10)` 保护,时间线也会显示“点击 2 次”。
- **`mouse_move.absolute`**:默认 `true` 按绝对坐标 `x`/`y` 移动;传 `false` 时 `x`/`y` 变为相对当前位置的横纵位移(正右正下、负左负上),时间线显示“相对移动 (dx, dy)”。带 `displayIndex` 时只对绝对移动有意义。
- **复用实现**:端侧 `execute_mutating` 早已支持 `count` 与 `absolute`,本次只开放 MCP schema、时间线描述与单测,不新增第二套鼠标输入代码,也不改变 `COMPUTER_ACTIONS` 十动作契约。

### 8.20 模型真实 token/延迟/成本统计(平台独占:Windows 桌面端)

桌面统计窗口不再只统计本机动作,新增「模型调用（真实上报）」区块:只吃后端回复流收尾处 `usage` 帧的真实数值,不估算、不补零。

- **数据来源**:Web 对话层 `send-message.ts` / `send-answer.ts` 的 `onUsage` 回调调用 `reportDesktopModelUsage` → Tauri 窄桥命令 `desktop_hud_model_usage_update`,转发 `promptTokens`/`completionTokens`/`totalTokens`/`reasoningTokens`/`timing.firstTokenMs`/`timing.durationMs`/`costUsd`/`model`;普通浏览器 no-op,旧桌面壳无该命令时静默降级,不影响对话链路。
- **汇总口径**:Rust 侧 `ModelUsageStats` 只在内存累计(进程启动起),保留最近 256 条首字与总耗时样本计算平均/P95;`totalTokens` 缺报时用输入+输出兜底;成本三态:`costUsd` 为 null 时保持 `costUsd:null` 并计缺报次数,不把没上报当作 0 元。
- **展示**:统计窗口(780×760)在结果分布下方显示调用次数、输入/输出 token、平均首字/平均总耗时、累计成本(上报值)与最近模型;`desktop-stats.html?preview=1` 带静态样例可独立验版。远端桥暴露面预算 33→34,仅增这一条数值命令,不扩文件/键鼠等高危面。
- **验证**:Rust 单测覆盖汇总/缺报成本/样本上限;Web `desktop-hud-usage.test.ts` 覆盖原样转发与无效 token 不发送;真实预览截图 `desktop-stats-model-usage.png`。

### 8.21 本地快捷命令支持切到窗口 activate_window(平台独占:Windows 桌面端)

HUD 本地口令条新增窗口切换口令,不调用模型即可把已有窗口切到前台。

- **口令形态**:`切到窗口 记事本`、`切换到“记事本”窗口`、`激活 记事本`、`switch to notepad`;支持 `打开记事本，然后切到窗口 记事本` 多步口令链。
- **安全复用**:解析出的 `activate_window` 复用 8.15 已实现的窗口匹配与切前台逻辑,窗口名复用 `safe_app_name`(拒绝路径/URL/命令分隔符/危险关键词与“上一个窗口/下一个窗口”这类无具体目标的说法),仍受总开关、四档模式、急停/接管约束。
- **HUD 提示**:未命中本地口令时占位提示补充“切到窗口 记事本”。

### 8.22 HUD 本地口令未命中转交对话输入框 desktop_hud_ask(平台独占:Windows 桌面端)

HUD 本地口令栏不再把听不懂的话留在原地:未命中时自动送到主窗口对话输入框,由用户确认后自行发送。

- **Rust 窄桥**:新命令 `desktop_hud_ask(text)` 只校验非空且不超过 2000 字、取消主窗口最小化并投递 `desktop-hud-ask` 事件(载荷 `{ text }`),不自动发送、不执行任何动作;旧壳缺命令时 HUD 回落到原占位提示。
- **Web 消费**:`web-work-panel` 的 Tauri 监听把事件转成站内 `ihui:hud-ask`;`GlobalHooksProvider` 在非对话页先存 `sessionStorage` 再 `router.push('/chat')`;`use-message-input-controller` 只在根窗格(`matchesPaneEvent`)把原话追加到输入框并聚焦,已有相同内容不重复追加、不改空草稿;不新增第二个输入框或聊天入口。
- **验证**:Rust `normalizes_hud_ask_and_rejects_empty_or_overlong`;Web `desktop-hud-ask.test.ts`;HUD 脚本语法检查;真实预览 `desktop-hud.html?preview=ask` 显示「没听懂，已放进对话框」。

### 8.23 本地快捷命令支持拖拽 mouse_drag(平台独占:Windows 桌面端)

HUD 本地口令条新增坐标拖拽口令,不调用模型即可完成拖选文字、拖动滚动条/文件等交互。

- **口令形态**:`从 100 200 拖到 300 400`、`拖拽 (100, 200) 到 (300, 400)`、`drag 100 200 to 300 400`;支持负坐标(多显示器虚拟桌面),也支持多步口令链中的拖拽段。
- **边界**:必须恰好四个坐标(起止各两点),起点终点重合或坐标超过 100000 一律拒绝;执行复用已有 `mouse_drag` 动作与安全内核,仍受屏幕边界、隐私输入拦截、四档模式与确认约束。
- **验证**:Rust `parses_drag_coordinates_and_rejects_incomplete_points`;动作契约守门 20 项。

### 8.24 本地快捷命令支持坐标点击 mouse_click(平台独占:Windows 桌面端)

HUD 本地口令条新增坐标点击口令,不调用模型即可按屏幕坐标单击/双击/三击或右键点击。

- **口令形态**:`点击 100 200`、`双击 (100, 200)`、`右键点击 300 400`、`三击 10 20`、`right click -100 200`;支持负坐标与多步口令链中的点击段。
- **边界**:必须恰好两个坐标数字;只有一个数字的「点击第 2 个」仍按控件序号处理,不会被坐标点击抢走;按键由“右键/中键”决定,次数由“双击/三击”决定;执行复用已有 `mouse_click` 动作与安全内核,仍受屏幕边界、隐私输入拦截、四档模式与确认约束。
- **口令链拆分修正**:`split_chain_segments` 不再拆分引号/括号内的逗号、分号与连接词,因此 `点击 (100, 200)，然后最小化窗口` 会正确拆成两步,不会把后半句吞掉。
- **验证**:Rust `parses_coordinate_click_with_button_and_count`;相关安全内核单测 75 passed;动作契约守门 20 项。

### 8.25 独立快判模型 + 流式规划 desktop_act(goal)(平台独占:Windows 桌面端)

`desktop_act` 新增可选 `goal` 入参:由独立快判模型边生成边解析 JSON 动作行,每凑齐一行就过现有安全门执行一步,不再要求主模型一次看完整个计划或端侧新增第二套执行通道。

- **模型复用**:`fast_plan_model()` 直接调用 `resolve_master_model("fast")`(优先 `MASTER_FAST_MODEL`),底层复用 `llm_gateway.astream(temperature=0, max_tokens=700)`,不新建模型配置或网关。
- **流式解析**:`stream_desktop_plan` 先发 `start` 事件,按换行切分模型增量;忽略空行与代码围栏;`{"desktop":false,"reason":"..."}` 抛 `NOT_DESKTOP_GOAL`;非法 JSON、缺 `action`、嵌套 `steps`、超过 8 步、无任何动作分别给出 `PLAN_FORMAT_INVALID`/`PLAN_TOO_MANY_STEPS`/`PLAN_EMPTY`;`session_resume`/`session_stop` 与会话控制动作一律拒绝(`PLAN_ACTION_BLOCKED`),动作必须在 `_DESKTOP_ACT_ALLOWED_ACTIONS` 内。
- **逐条过安全门与失败即停**:`_tool_desktop_run_goal` 每收到一步先复用 `_validate_desktop_plan([step])` 复核参数,再调用 `_tool_desktop_act({action, ...})` 走既有总开关、隐私拦截、`expectWindow`、四档模式与本机确认;某步失败、格式错或模型异常立即停止,返回 `{mode:"goal", plannedBy:"fast", model, totalSteps, completedSteps, partial, failedStep, failedAction, errorCode, steps}`;`completedSteps` 只计已成功步数,失败步保留在 `steps` 尾部,上一步的 `delayMs` 只在其成功且确有待执行下一步时生效。
- **参数互斥**:`goal` 不能同时与 `action`/`steps` 出现,否则返回 `PARAM_INVALID`;goal 1–500 字,observation 最多 1500 字。
- **验证**:`test_desktop_fast_plan.py` 覆盖快档模型选择、跨分片按行解析、非桌面目标拒绝、格式/非法动作/超 8 步/空计划、逐条执行与失败即停、参数冲突、schema 暴露与网关复用;桌面相关 Python 测试合计 27 passed。

### 8.26 本地视觉模型消息转换与 Qwen3-VL 目录支持(平台独占:Windows 桌面端)

桌面截图经 `tool_image_delivery` 以 OpenAI 多模态 `content` 数组送达;此前 `OllamaProvider` 只按纯文本转发,本地视觉模型看不到图。本次补齐本地视觉链路,让离线看屏幕可用。

- **消息转换**:`OllamaProvider._to_ollama_messages` 拆分多模态内容:文本分片(含 `input_text`)合并为字符串,`image_url`/`input_image` 的 data URL 去前缀成纯 base64 放进 Ollama `message.images`;远程 http(s) 图片不代抓(防 SSRF 入口),已有 `images` 原样保留;tool 消息与 `tool_calls` 仍按原规则转换,不受影响。
- **模型目录**:`default_models.json` 新增 `qwen-local/qwen3-vl:2b`(输入价 0,`supports_vision`/`supports_tools` 为 true,上下文 32768);`QwenLocalProvider.SUPPORTED_MODELS` 补 `qwen3-vl:2b`/`qwen3-vl:4b`,仍复用其 ChatML stop tokens 与 `num_ctx=32768`。
- **本机模型落地**:`qwen3-vl:2b` 权重与配置已按官方 manifest 落盘到本机 Ollama(`qwen3-vl:2b`,约 1.8GB,sha256 校验通过),本机 `/api/tags` 现含 `qwen3-vl:2b`;默认模型选择不变,配置 `qwen-local/qwen3-vl:2b`(或 `qwen3-vl:2b`)即可使用。
- **验证**:`test_ollama_vision_messages.py` 5 项覆盖文本/多图拆分、远程 URL 不代抓、已有 images 保留、tool/tool_calls 回归、qwen-local 视觉 payload 与免费目录项;`test_model_catalog`/`test_local_providers`/`test_ais_012_ollama_stream_error` 合计 129 passed;`py_compile` 通过。真实视觉端到端(`QwenLocalProvider` OpenAI 多模态 content 数组 + data URL 截图 → Ollama `qwen3-vl:2b`):非流式正确回答「智汇AI 4257 / 红色圆形、蓝色矩形」(usage 1123/153),流式正确回答「4257」(usage 1101/56)。

### 8.27 语音说本地快捷口令直达 HUD 执行并打断模型语音(平台独占:Windows 桌面端)

实时语音对话中用户说「打开记事本 / 截图 / 向下滚动 / 停」这类本地快捷口令,以前只会交给语音模型变成一轮普通问答。本次让本地确定层直接命中执行,并立刻打断本轮模型语音,不新增第二套口令解析器或桌面动作通道。

- **状态记录**:`desktop_hud_window.rs` 的 `HudState` 新增 `voice_transcript`(仅 `thinking` 阶段记录用户转写,空闲清空)与 `voice_command_seq`(新一轮或转写变化时递增,同一轮 10Hz 重复同步不重复递增),随 `desktop_hud_status` 快照返回 `voiceTranscript`/`voiceCommandSeq`。
- **HUD 本地拦截**:`shell/desktop-hud.js` 轮询快照时按序号去重,先用现有 `desktop_quick_command_parse` 纯解析判定是否命中;命中后调用新增窄桥 `desktop_hud_voice_quick_match` 通知主窗口,再调用现有 `desktop_quick_command_execute` 执行(仍走完整安全内核、隐私与模式门控);未命中则保持原模型对话路径。该解析与执行只在 HUD 本地窗口能力 `capabilities/desktop-hud.json` 中授权,不放进远程主窗 `default.json`。
- **主窗口打断**:Web `onDesktopHudVoiceQuickMatch` 监听 `desktop-hud-voice-quick-match` 空信号;`use-realtime-voice.ts` 收到后立刻停掉在播音频、清空 AI 字幕、发送 `interrupt` 并回到聆听态,停止/卸载时清理监听。命中时模型可能已开始生成,但本地口令立即执行且模型语音被取消,不宣称零模型调用。
- **验证**:Rust `desktop_hud_window` 10 项(含新增 `records_voice_transcript_once_per_thinking_turn`)、`desktop_quick_commands` 18 项、`desktop_computer` 39 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 75 项通过;Web `use-realtime-voice`/`desktop-hud-voice` 定向单测 2 文件 13 项通过;`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。

### 8.28 本地快捷口令支持剪贴板写入与常用编辑快捷键别名(平台独占:Windows 桌面端)

HUD 本地口令与语音本地口令共用的 `desktop_quick_commands.rs` 解析器新增两类自然说法,底层复用既有 `clipboard_set` / `keyboard_hotkey` / `keyboard_press` 动作与完整安全内核,不新增桌面动作或第二套执行通道。

- **剪贴板写入**:支持「把“…”复制到剪贴板」「将…复制/拷贝到剪贴板」「复制到剪贴板：…」「复制 … 到剪贴板」及英文「copy … to clipboard」「copy to clipboard …」,映射到既有 `clipboard_set`(参数 `content`)。正文去首尾空白/冒号并剥成对引号;空正文或超过 `MAX_TYPE_CHARS` 拒绝;含密码/验证码/发送等危险或敏感关键词时仍按既有解析拒绝、交回模型确认。`desktop_computer.rs` 的 `is_quick_action` 白名单纳入 `clipboard_set`,执行仍走总开关/四档模式/急停/接管/危险确认/隐私守卫/时间线,时间线不记录剪贴板原文;正文含逗号或连接词时 `parse_chain` 走单句兜底,保住整段不拆链。
- **编辑快捷键别名**:整句精确匹配「复制/拷贝/copy→Ctrl+C、粘贴/贴上/paste→Ctrl+V、剪切/剪下/cut→Ctrl+X、全选/select all→Ctrl+A、撤销/撤回/undo→Ctrl+Z、重做/恢复/redo→Ctrl+Y、保存/save→Ctrl+S、新建/new→Ctrl+N、查找/find→Ctrl+F、打印/print→Ctrl+P」以及「回车/换行/enter/return→Enter、取消/取消键/esc/escape→Esc、空格/空格键/space→Space、退格/退格键/backspace→Backspace、制表符/tab→Tab」,复用既有 `Hotkey`/`PressKey` 映射;「按 Ctrl+A」「按回车」等旧口令保持不变。单个「复制」只走 Ctrl+C,只有明确提到「剪贴板」才写系统剪贴板。
- **验证**:Rust `desktop_quick_commands` 19 项(新增 `parses_shortcut_aliases_and_clipboard_set`)、`desktop_computer` 39 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 76 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批为本地口令解析与动作白名单扩展,无界面样式变化,未改 HUD/Web 视图。

### 8.29 本地快捷口令支持翻页导航、刷新缩放与标签切换别名(平台独占:Windows 桌面端)

延续 §8.28 的整句快捷键别名,继续把语音/口令里高频的阅读与浏览控制收进本地确定层;仍复用既有 `PressKey`/`Hotkey` → `keyboard_press`/`keyboard_hotkey` 动作与完整安全内核,不新增桌面动作、不新增执行通道,也不改变任何界面样式。

- **翻页与首尾导航**:「上一页 / 向上翻页 / 往上翻一页 / 往前翻一页 / page up / pgup」→ `PageUp`;「下一页 / 向下翻页 / 往下翻一页 / 往后翻一页 / page down / pgdn」→ `PageDown`;「回到顶部 / 到顶部 / 滚到顶部 / 去顶部 / 顶部 / top」→ `Home`;「回到底部 / 到底部 / 滚到底部 / 去底部 / 底部 / bottom」→ `End`。「回到桌面」仍优先命中显示桌面,不受影响。
- **刷新与全屏**:「刷新 / 刷新页面 / 重新加载 / refresh / reload」→ `F5`;「全屏 / 退出全屏 / 切换全屏 / fullscreen」→ `F11`(同一键由应用自行切换进出全屏)。
- **缩放**:「放大 / 放大页面 / zoom in」→ `Ctrl+=`;「缩小 / 缩小页面 / zoom out」→ `Ctrl+-`;「默认大小 / 恢复默认大小 / 原始大小 / 实际大小 / zoom reset」→ `Ctrl+0`。避开危险关键词「重置」,不使用「重置缩放」说法。
- **前进后退与标签切换**:「后退 / 返回上一页 / go back」→ `Alt+Left`;「前进 / 前进一页 / go forward」→ `Alt+Right`;「下一个标签页 / 下一个标签 / 下一标签页 / next tab」→ `Ctrl+Tab`;「上一个标签页 / 上一个标签 / 上一标签页 / previous tab」→ `Ctrl+Shift+Tab`。以上均为整句精确匹配,未命中不吞普通话语,交回模型。
- **验证**:Rust `desktop_quick_commands` 20 项(新增 `parses_navigation_zoom_and_tab_aliases`,并校验多步链可用)、`desktop_computer` 39 项(补 `PageUp/PageDown/Home/End/F5/F11/=/ -/0` 虚拟键解析断言)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 77 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批为本地口令解析扩展,无界面样式变化,未改 HUD/Web 视图。

### 8.30 本地快捷口令支持移动鼠标到坐标与窗口左右贴靠(平台独占:Windows 桌面端)

本批把「先把指针移到目标位置」和「把当前窗口贴到屏幕左边/右边」两类常用桌面动作收进本地确定层;复用既有 `mouse_move`(十个标准电脑动作之一)与 `keyboard_hotkey` 动作、完整安全内核,不新增桌面动作类型,不改变 Web/MCP 十动作契约与界面样式。

- **移动鼠标**:新增 `QuickCommand::MouseMove { x, y }`,识别「移动鼠标到 100 200」「把鼠标移到 (100, -200)」「把指针移动到 (0, 0)」「move mouse to 300 400」等说法,要求恰好两个绝对坐标(支持负数与多显示器虚拟桌面),映射为 `mouse_move`(`x`/`y`/`absolute:true`)。`desktop_computer.rs` 的 `is_quick_action` 白名单纳入既有 `mouse_move`;执行仍走屏幕边界校验 `resolve_point`、总开关、四档模式、急停/接管、重复与循环守卫、时间线,并触发既有指针高亮反馈。
- **语义不抢活**:口令含「拖/点/击/滚/click/drag/scroll」时不由鼠标移动接管,仍交给既有拖拽、坐标点击、滚动解析器;坐标数量不是恰好两个时返回未匹配,交回模型,不猜测。
- **窗口左右贴靠**:在整句快捷键别名中新增「左半屏 / 放到左半屏 / 贴到左边 / 贴靠左边 / 窗口放左边 / 向左分屏」→ `Win+Left`,「右半屏 / 放到右半屏 / 贴到右边 / 贴靠右边 / 窗口放右边 / 向右分屏」→ `Win+Right`;复用 `keyboard_hotkey` 与危险组合键检查,不新增窗口管理动作。
- **验证**:Rust `desktop_quick_commands` 21 项(新增 `parses_mouse_move_and_window_snap_aliases`,覆盖多步链「移动鼠标到 100 200，然后点击 100 200」、语义不抢活与非法坐标)、`desktop_computer` 39 项(补 `is_quick_action("mouse_move")` 断言)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 78 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批为本地口令解析与动作白名单扩展,无界面样式变化,未改 HUD/Web 视图。

### 8.31 统计看板新增本地快捷口令（零模型）统计(平台独占:Windows 桌面端)

把「先本地动手」的确定层命中与执行结果纳入已有桌面操作统计窗口,让用户一眼看到本地口令处理了多少次、成功多少、是否多步链;只读复用现有 `desktop_hud_status` 快照,不新增 Tauri 命令、IPC 权限或远程暴露面。

- **状态统计**:`desktop_computer.rs` 的 `RuntimeState` 新增 `quick_usage: QuickCommandUsage`,提供 `record_quick_command(kind, outcome, chain)`,只累计命中次数 `total`、执行成功 `ok`、未执行 `notExecuted`、多步链 `chains` 以及最近类型 `lastKind` 与结果 `lastOutcome`(固定动作类型字符串,如 `launch_app`/`press_key`/`chain`,绝不记录用户口令原文或输入文本);`status_json()` 新增 `quickUsage` 字段,`resume()` 不清理这些累计统计(与动作指标、模型用量同口径:自本次启动起累计)。
- **记录点**:`desktop_quick_commands.rs` 的 `execute_single_command` 在急停与动作成功时记 `ok`、被安全门拦下/失败时记 `not_executed`;`execute_quick_chain` 在全部成功记 `ok`、部分完成记 `partial`、一步未成记 `not_executed`;解析未命中的口令不计数,避免把普通对话算成本地命中。
- **统计窗口**:`shell/desktop-stats.html` / `desktop-stats.js` 在结果分布下方新增「本地快捷口令（零模型）」紧凑卡片,四格展示命中次数、执行成功、未执行(拦截/失败)、多步口令链,右上角显示「最近：单键 · 成功 · 未调用模型」(类型映射为中文标签);无记录时显示空态说明。`?preview=1` 提供样例数据(命中 18、成功 16、未执行 2、多步链 3)供真实浏览器截图验收。
- **验证**:Rust `desktop_quick_commands` 21 项、`desktop_computer` 40 项(新增 `本地快捷口令统计记录命中成功未执行与多步链`)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 79 项通过;`node --check` 检查 `desktop-stats.js`/`desktop-hud.js` 通过;动作契约守门 20 项、桌面通道注册表 34/34 通过;用内置浏览器真实打开 `?preview=1` 截图验收(`desktop-stats-quick-usage.png`,930×740)。

### 8.32 本地快捷口令支持相对移动鼠标与窗口切换快捷键(平台独占:Windows 桌面端)

在 §8.30 绝对坐标移动的基础上补齐「小幅微调指针」和「切换窗口」两类高频说法;继续复用既有 `mouse_move` 与 `keyboard_hotkey` 动作和完整安全内核,不新增桌面动作类型,不改变 Web/MCP 十动作契约与界面样式。

- **相对移动鼠标**:新增 `QuickCommand::MouseMoveRelative { dx, dy }`,识别「鼠标向右移动 50」「把指针往左移 30 像素」「鼠标向下移动 20」「move mouse up 15」等单方向说法,要求没有「到 / to」、方向唯一且恰好一个 1..=10000 的像素距离,映射为 `mouse_move`(`absolute:false`,右/下为正、左/上为负)。带「到」的继续走 §8.30 绝对坐标;拖拽/点击/滚动不抢活;步数超限、无方向或多方向歧义一律返回未匹配交回模型。
- **窗口切换与任务视图**:整句快捷键别名新增「切换窗口 / 下一个窗口 / 上一个窗口 / switch window / next window」→ `Alt+Tab`,「任务视图 / 所有窗口 / task view」→ `Win+Tab`;复用 `keyboard_hotkey` 与既有危险组合键检查。
- **多步链兼容**:`parse_chain` 单句兜底名单纳入 `MouseMoveRelative`,「鼠标向右移动 50，然后点击 100 200」可作为两步链顺序执行,每步仍单独过安全门。
- **验证**:Rust `desktop_quick_commands` 22 项(新增 `parses_relative_mouse_move_and_window_switch_aliases`,覆盖四方向、绝对/相对互不抢占、超限与歧义拒绝、多步链与窗口切换别名)、`desktop_computer` 40 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 80 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批为本地口令解析扩展,无界面样式变化,未改 HUD/Web 视图。

### 8.33 本地快捷口令支持媒体播放与音量控制(平台独占:Windows 桌面端)

补齐看视频/听歌时最常用的免模型语音口令,继续复用既有 `keyboard_press` 动作和完整安全内核,不新增桌面动作类型,不改 Web/MCP 十动作契约。

- **媒体与音量别名**:「播放 / 暂停播放 / 播放暂停 / 播放暂停键 / 播放/暂停 / 暂停/播放 / play / play pause / pause playback」→ `MediaPlayPause`;「下一首 / 下一曲 / 下一首歌 / next track / next song」→ `MediaNextTrack`;「上一首 / 上一曲 / 上一首歌 / previous track / prev track / previous song」→ `MediaPrevTrack`;「静音 / 取消静音 / 切换静音 / mute / unmute / toggle mute」→ `VolumeMute`;「音量加 / 音量增大 / 增大音量 / 调大音量 / 大点声 / volume up」→ `VolumeUp`;「音量减 / 音量减小 / 减小音量 / 调小音量 / 小点声 / volume down」→ `VolumeDown`。
- **安全边界**:整句「暂停 / pause / 停 / stop」仍是最高优先级急停,不会被媒体键别名抢走;必须说「暂停播放」或「播放/暂停」才走媒体键;带否定/程度词的长句(如「别静音」「音量加到最大」)保持未匹配交回模型。
- **按键解析**:`desktop_computer.rs` 的 `parse_vk` 新增 `MediaPlayPause(0xB3)` / `MediaNextTrack(0xB0)` / `MediaPrevTrack(0xB1)` / `VolumeMute(0xAD)` / `VolumeUp(0xAF)` / `VolumeDown(0xAE)` 六个扩展键(带 `KEYEVENTF_EXTENDEDKEY`),HUD 与时间线动作描述显示为「播放/暂停」「下一首」「上一首」「静音」「音量加」「音量减」。
- **验证**:Rust `desktop_quick_commands` 23 项(新增 `parses_media_and_volume_aliases`,覆盖媒体/音量别名、暂停仍走急停、否定长句拒绝、多步链)、`desktop_computer` 40 项(含媒体键虚拟键码与动作中文描述断言)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 81 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.34 本地快捷口令多步链支持「先/首先/再」自然连接词(平台独占:Windows 桌面端)

语音说多步口令时最常见的「先……再……」表述此前会因为句首「先」「再」不在唤醒词剥离表里而整条链解析失败,只能照稿念「打开记事本，然后输入 你好」;本批在现有前缀剥离层补齐口语连接词,不改动作与安全内核。

- **前缀剥离**:`strip_wake_words` 的中文前缀新增「首先 / 先 / 再」,长词「首先」优先于「先」;只在整句开头或分段开头剥离,循环处理后继续复用既有唤醒词与句末标点规则。
- **效果**:「先打开记事本，再输入 你好」拆成 `LaunchApp("记事本")` + `TypeText("你好")`;「首先截图然后最小化窗口」拆成 `Screenshot(None)` + `MinimizeWindow`;「打开记事本，再输入 你好」同样可解析;整句只剩「先」或「再」时返回未匹配,不执行任何副作用。
- **不误伤正文**:「输入 先再看看」虽然含分隔字「再」,仍经既有单句正文兜底原样返回 `TypeText("先再看看")`,不拆分、不改字;每步继续单独过安全门与失败即停。
- **验证**:Rust `desktop_quick_commands` 24 项(新增 `parses_natural_chain_with_leading_connectors`)、`desktop_computer` 40 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 82 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.35 本地快捷口令支持还原窗口(平台独占:Windows 桌面端)

补齐「最大化之后恢复原大小」的高频操作,新增本地快捷动作 `restore_window`,仍只作用于非自身进程的外部前台窗口,并走完整安全内核与危险确认规则。

- **口令识别**:「还原 / 还原窗口 / 还原当前窗口 / 恢复窗口 / 复原窗口 / 取消最大化 / 退出最大化 / restore / restore window / unmaximize」→ `QuickCommand::RestoreWindow`,映射 `restore_window`;整句「恢复」仍是编辑快捷键重做,不会被本动作抢走。
- **原生执行**:`window_control` 新增 `SW_RESTORE`,对 `LAST_EXTERNAL_FOREGROUND` 记录的外部前台窗口执行还原,不把 HUD 自己当目标;动作清单、HUD/时间线中文描述均为「还原窗口 / 还原当前窗口」。
- **契约边界**:仅加入 `DESKTOP_QUICK_ACTIONS`(12 个),不改变 `COMPUTER_ACTIONS` 十动作清单与 Web/MCP 工具契约;是否允许执行继续受总开关、四档模式、急停、接管、危险确认、重复守卫约束。
- **验证**:Rust `desktop_quick_commands` 24 项、`desktop_computer` 40 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 82 项通过(含还原窗口口令解析、动作映射白名单与中文描述断言);动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.36 本地快捷口令支持相对当前鼠标位置拖拽(平台独占:Windows 桌面端)

在既有坐标拖拽之外补齐「按住鼠标向右拖 100 像素」这类相对拖拽,复用同一 `mouse_drag` 动作与安全内核,不新增桌面动作类型,不改 Web/MCP 十动作契约。

- **口令识别**:新增 `QuickCommand::DragRelative { dx, dy }`,识别「把鼠标向右拖 100 像素」「按住鼠标往左拖动 30 像素」「鼠标向上拖 25」「drag mouse down 40」等单方向说法,要求提到鼠标/指针/光标且含「拖/drag」、无「到/to」、方向唯一且恰好一个 1..=10000 的像素距离;右/下为正、左/上为负。
- **单源复用**:把相对移动与相对拖拽的方向/距离解析抽成共享 `relative_offset`(含「左右/右左/上下/下上」摇摆方向拒绝),不复制两套判据;带「到」的继续走原有绝对坐标拖拽,`parse_chain` 单句兜底纳入 `DragRelative`,可组成「鼠标向右拖动 100 像素，然后点击 100 200」两步链逐步过安全门。
- **原生执行**:`mouse_drag` 新增 `relative:true` + `dx/dy` 参数,执行时用 `GetCursorPos` 读当前鼠标位置作为起点,复用 `relative_drag_target` + 既有虚拟桌面边界校验算出终点再走 `drag_pointer`;`dx/dy` 不能同时为 0、绝对值不超过 10000 像素,终点越界直接拦截。HUD/时间线描述为「拖拽鼠标 相对位移 横向 N 像素 / 纵向 M 像素」。
- **验证**:Rust `desktop_quick_commands` 25 项(新增 `parses_relative_mouse_drag`,覆盖四方向、英文、带「到」仍走绝对、缺鼠标/无距离/0/10001/摇摆方向拒绝、两步链与动作映射)、`desktop_computer` 40 项(新增相对拖拽终点/越界/NaN 与描述断言)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 83 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.37 本地快捷口令补方向键与浏览器/编辑快捷键别名(平台独占:Windows 桌面端)

补齐语音操控光标移动与浏览器常用操作的高频说法,全部复用现有 `keyboard_press` / `keyboard_hotkey` 动作与安全内核,不新增动作类型、不改 Web/MCP 十动作契约。

- **方向键**:「上箭头 / 向上箭头 / 上方向键 / 向上方向键 / up arrow / arrow up」→ `Up`;「下箭头 / 向下方向键 / down arrow」→ `Down`;「左箭头 / 向左方向键 / left arrow」→ `Left`;「右箭头 / 向右方向键 / right arrow」→ `Right`;经 `parse_vk` 映射为四个扩展方向键(0x26/0x28/0x25/0x27),与单独说「向上翻页/回到顶部」互不抢占。
- **编辑与浏览器**:「另存为 / 保存为 / save as」→ `Ctrl+Shift+S`;「粘贴纯文本 / 粘贴为纯文本 / 纯文本粘贴 / paste as plain text」→ `Ctrl+Shift+V`;「新标签页 / 新建标签页 / 打开新标签页 / new tab」→ `Ctrl+T`;「历史记录 / 浏览历史 / history」→ `Ctrl+H`;「强制刷新 / 硬刷新 / hard refresh」→ `Ctrl+Shift+R`;普通「刷新」仍是 `F5`,不被强制刷新抢走。
- **多步链**:别名与其它口令一样可进 `parse_chain`,如「新标签页，然后粘贴纯文本」两步依次执行,每步单独过安全门。
- **验证**:Rust `desktop_quick_commands` 26 项(新增 `parses_arrow_keys_and_browser_shortcuts`,覆盖方向键中英文、浏览器/编辑别名、刷新不被抢走与两步链)、`desktop_computer` 40 项(补四个方向键虚拟键码断言)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 84 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.38 本地快捷口令支持窗口四角分屏(平台独占:Windows 桌面端)

补齐「窗口放到四个角」的口语说法,不改桌面动作与安全内核,展开为 Windows 原生两步 `Win+方向键` 组合键执行。

- **口令识别**:整句「左上角 / 左上分屏 / 窗口放左上角 / 把窗口放到左上角 / top left / snap top-left」等四角别名(中英文)由多步解析入口展开成两步 `keyboard_hotkey`:左上 `Win+Left`→`Win+Up`,右上 `Win+Right`→`Win+Up`,左下 `Win+Left`→`Win+Down`,右下 `Win+Right`→`Win+Down`。
- **边界**:只在整句精确命中时展开,「点击左上角」仍按按标签点击处理,「左上角，然后最小化窗口」不会误吞成贴靠;两步各自单独过 `execute_quick_action` 完整安全门(急停/接管/重复守卫/时间线),任一步被拦即停止。
- **验证**:Rust `desktop_quick_commands` 27 项(新增 `parses_snap_corner_chain`,覆盖四角别名、中英文、点击不抢占与混句拒绝)、`desktop_computer` 40 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 85 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.39 本地快捷口令修正上一个窗口反向切换并补恢复标签页(平台独占:Windows 桌面端)

修正窗口切换方向别名:此前「上一个窗口」与「下一个窗口」同映射 `Alt+Tab`,无法反向切换;本批按 Windows 标准区分方向,并补一个安全的标签页恢复别名,不新增动作类型。

- **窗口方向**:「切换窗口 / 下一个窗口 / 下一个应用 / switch window / next window / next app」→ `Alt+Tab`;「上一个窗口 / 上一个应用 / previous window / prev window / previous app」→ `Alt+Shift+Tab`(标准反向切换)。「切到上一个窗口」这类无具体目标说法仍被 `activate_window` 拒绝,只走方向组合键。
- **恢复标签页**:「重新打开标签页 / 重新打开关闭的标签页 / 恢复关闭的标签页 / reopen tab / reopen closed tab」→ `Ctrl+Shift+T`,误关标签页可零模型找回;不加入关闭标签页等破坏性别名。
- **验证**:Rust `desktop_quick_commands` 27 项(相对鼠标/窗口切换测试补上一个窗口 Alt+Shift+Tab 与重新打开关闭标签页断言、动作映射表补两条)、`desktop_computer` 40 项、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 85 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.40 控件点击支持左右中键与多击(平台独占:Windows 桌面端)

此前按标签/序号点控件固定为左键单击,右键菜单、双击打开文件等常见桌面操作只能回落到模型或坐标猜点。本批把按键与连击次数下沉到既有 `click_index` / `click_label` 两个动作,不新增动作名、不改十动作网页契约。

- **支持口令**:「右键点击“保存”按钮」「右键点击确定」「双击“文件”」「中键点击新建标签页按钮」「右键点击第 2 个」「双击第 12 个」「right click item 3」;坐标点击继续走 `mouse_click`,口径与控件点击一致(左/中/右键与 1-3 次点击)。
- **参数契约**:`click_index` / `click_label` 在原有字段上新增可选 `button`(`left`/`right`/`middle`,默认 `left`)与 `count`(1-3,默认 1),同时保留 `double` 布尔值兼容旧调用;`count` 与 `double` 同时出现时以 `count` 为准。参数在原生执行入口统一校验,未知按键或越界次数返回 `PARAM_INVALID`。
- **安全边界**:仍走原有点击前隐私应用/密码框拦截、急停/接管、四档模式、窗口守卫与时间线;不新增动作白名单,右键菜单出现后的下一步仍需单独过安全门。
- **文案与回执**:HUD 动作描述按实际按键和次数说人话(点击/双击/三击/右键点击/中键点击),默认左键单击文案保持原样;回执新增 `button`/`count`,保留 `double`。
- **验证**:`desktop_quick_commands` 测试覆盖中英文右键序号、右键标签、双击标签、中键标签;`desktop_computer` 覆盖参数校验与默认/右/中/双击描述;全部桌面模块单测与动作契约守门通过。本批无界面样式变化。

### 8.41 按标签悬停控件 `hover_label`(平台独占:Windows 桌面端)

此前只能点击控件或用坐标移动鼠标,想触发按钮提示、下拉菜单或悬浮操作条时只能猜坐标。本批在本地快捷动作里新增 `hover_label`:按控件标签定位后只把鼠标移过去,不点击、不按键。

- **支持口令**:「把鼠标移到“保存”按钮上」「把鼠标移到保存按钮上」「鼠标悬停在“设置”上」「悬停到新建标签页按钮」「hover over “Save” button」「move mouse over Save button」;带坐标数字的「移动鼠标到 100 200」仍走原 `mouse_move`,不会被悬停抢走。
- **参数与回执**:`hover_label` 接收 `label`(控件可见文字,最多 24 字,匹配顺序沿用完全匹配→前缀→包含→同类取最短)与可选 `waitControlMs`(0-5000 毫秒);回执返回 `hovered`/`controlType`/`x`/`y`,不产生点击。
- **复用现有实现**:控件定位复用 `click_label` 的独立 MTA 线程 `IUIAutomation` 查找与等待逻辑,鼠标移动复用现有 `move_pointer` 与指针高亮层;没有另写第二套控件查找或鼠标注入。动作名加入 `DESKTOP_QUICK_ACTIONS`(共 11 个),不改变网页十动作契约;`desktop_act` 单步与 `steps` 小计划、快判提示词、统计看板标签同步开放。
- **安全边界**:与点击同一套安全内核——隐私应用/密码框拦截、急停/人工接管、四档模式、窗口守卫、时间线;悬停只移指针,不触发点击,也不进循环守卫(与 `mouse_move` 一致);`click_label` 同时收紧为必须含点击动词,普通带引号句子不再被误判成点击。
- **验证**:Rust 5 个桌面模块单测全部通过;AI 服务 `desktop_act` 转发与 schema 测试通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.42 按序号悬停控件 `hover_index`(平台独占:Windows 桌面端)

§8.41 只能按标签悬停;模型从 `desktop_observe(includeControls:true)` 已拿到控件序号、或界面文字重复/不可读时,按序号悬停更稳。本批新增 `hover_index`,与 `click_index` 使用同一套序号口径(1-99)。

- **支持口令**:「把鼠标移到第 2 个控件上」「悬停第 3 个」「悬停到第 12 个按钮上」「hover over item 3」「move mouse over control 4」「hover index 5」;`悬停第 100 个` 越界不被快捷口令接管,交回模型。
- **参数与回执**:`hover_index` 接收 `index`(1-99)与可选 `waitControlMs`(0-5000 毫秒);回执返回 `hovered`/`controlType`/`index`/`x`/`y`,不点击。
- **复用现有实现**:控件定位、等待与悬停移指针统一收敛到 `hover_control_center` 辅助函数,`hover_label`/`hover_index` 共用;底层继续复用 `click_index` 的 `IUIAutomation` 控件查找与 `move_pointer`/指针高亮层。动作名加入 `DESKTOP_QUICK_ACTIONS`(共 12 个),不改变网页 `COMPUTER_ACTIONS` 十动作契约;`desktop_act` 单步与 `steps`、schema、快判提示词、统计看板标签同步开放。
- **安全边界**:与 `hover_label` 完全相同——隐私拦截、急停/接管、四档模式、窗口守卫、时间线;悬停不进循环守卫;同时 `hover_label` 拒收「第 N 个」类未解析序号串,避免被误当成控件标签。
- **验证**:Rust 5 个桌面模块单测全部通过;AI 服务 `desktop_act` 转发与 schema 测试通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.43 拖拽支持左右中键(平台独占:Windows 桌面端)

`mouse_drag` 原生侧早已支持 `button` 参数,但本地快捷口令解析出来的拖拽只发默认左键,右键旋转/中键平移等场景仍要回落模型或坐标。本批把拖拽按键从口令解析到回执显示打通。

- **支持口令**:「按住右键把鼠标向右拖 50 像素」「用中键从 100 200 拖到 300 400」「右键拖 100 200 到 300 400」「right drag 100 200 to 300 400」「right drag mouse down 40」;普通「把鼠标向右拖 100 像素」仍按左键,「向右」方向词不会被误判成右键。
- **参数与回执**:绝对与相对拖拽都新增 `button`(`left`/`right`/`middle`,默认 `left`);本地口令的 JSON 与 `mouse_drag` 动作参数同步携带,原生侧继续复用现有 `drag_pointer` 与 `mouse_button_flags` 按键校验,未知按键返回 `PARAM_INVALID`。
- **文案与契约**:HUD 描述按实际按键说人话(拖拽鼠标/右键拖拽鼠标/中键拖拽鼠标),默认左键文案不变;不新增动作名、不改变 `DESKTOP_QUICK_ACTIONS` 数量与网页十动作契约;MCP schema 的 `button` 说明与快判提示词同步标注拖拽可用。
- **安全边界**:仍走原有隐私应用/密码框拦截、急停/接管、四档模式、窗口守卫、重复与循环守卫、时间线;鼠标按下后任一步失败都会补发抬起,避免按键粘住。
- **验证**:Rust 5 个桌面模块单测全部通过;AI 服务 `desktop_act` 拖拽测试与 schema 断言通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.44 窗口置顶与位置/尺寸调整(平台独占:Windows 桌面端)

窗口管理此前只有关闭/最小化/最大化/还原和四角贴靠,缺少「临时置顶」与「精确挪动/改大小」。本批新增 `topmost_window` 与 `move_window` 两个本地快捷动作,仍只作用于 `LAST_EXTERNAL_FOREGROUND` 记录的外部前台窗口,不操作 HUD 自身。

- **支持口令**:置顶类「把窗口置顶」「取消窗口置顶」「切换窗口置顶」「always on top」「pin window」「unpin window」;位置/大小类「把窗口移到 100 200」「窗口大小设为 800 600」「把窗口移到 100 200 大小 800 600」「move window to 100 200」「resize window to 800 600」。须出现「窗口/window」或整句就是置顶口令,「把消息置顶」不会被误吞;含拖拽/点击/滚动词的句子不按窗口调整解析。
- **原生执行**:`topmost_window` 用 `GetWindowLongPtrW(GWL_EXSTYLE)` 读取 `WS_EX_TOPMOST`,再以 `SetWindowPos(HWND_TOPMOST/HWND_NOTOPMOST, SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE)` 置顶/取消/切换,不抢前台、不动窗口位置;回执 `{windowAction,enabled,wasEnabled}`。`move_window` 可选 `x`/`y`/`width`/`height`(至少给一项,未给字段沿用当前值;宽高限 100-10000,所有值须为整数),最大化/最小化窗口会先还原再调整;以 `SetWindowPos(SWP_NOZORDER|SWP_NOACTIVATE)` 落位并保留置顶状态,位置收敛到虚拟桌面内、至少 120×60 留在可见区域;回执 `{windowAction,x,y,width,height}`。
- **复用与契约**:两个动作加入 `DESKTOP_QUICK_ACTIONS`(共 14 个),复用 `external_foreground_hwnd`、`virtual_screen`、`last_action`/时间线/统计/HUD 同一安全内核与中文描述;HUD 文案分别为「把当前窗口置顶 / 取消当前窗口置顶 / 切换当前窗口置顶」和「把当前窗口移到 (x, y) / 大小 宽×高」;不改变网页 `COMPUTER_ACTIONS` 十动作清单。MCP `desktop_act` 白名单、单步与 `steps` 枚举、schema(`enabled`/`width`/`height` 与 `x`/`y` 说明)、快判提示词、统计看板标签同步补齐,并顺手补上此前 §8.35 漏登记的 `restore_window` 在 MCP 白名单/枚举/提示词中的接线。
- **安全边界**:两项动作不进隐私输入拦截(不输入文字)、`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`。
- **验证**:Rust 5 个桌面模块单测合计 91 项通过(新增窗口置顶/位置尺寸参数校验与描述断言);AI 服务观察/小计划/快判测试 23 项通过(新增 `test_desktop_act_routes_window_topmost_and_move_schema`);动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.45 按控件标签拖拽 `drag_label`(平台独占:Windows 桌面端)

坐标拖拽和相对拖拽只能凭坐标猜起点;拖文件到文件夹、拖条目排序等场景用控件可见文字更稳。本批新增 `drag_label`,起点与终点都从前台窗口控件树解析,终点也可直接给坐标。

- **支持口令**:「把“文件”拖到“归档”」「从“草稿”拖到“归档”」「右键拖动“文件”到“归档”」「把“文件”拖到 300 400」「drag "File" to "Archive"」「drag "File" to 300 400」;引导词（把/从/拖动/右键拖/right drag）与「按钮/控件/图标/选项」等泛称后缀会被清理,引号里文字保持原样;窗口拖动（如「拖动窗口到右边」）、鼠标悬停（「把鼠标拖到“保存”按钮上」）和「把“文件”拖到“回收站”」这类命中危险词的口令不接管,仍交回模型/确认流。
- **参数与回执**:`drag_label` 接收 `fromLabel`(必填,最多 24 字)、`toLabel`(目标控件标签,最多 24 字)或 `toX`/`toY`(目标坐标)二选一,可选 `button`(left/right/middle,默认 left)、`durationMs`(100-3000 毫秒,默认 350)与 `waitControlMs`(0-5000 毫秒);回执返回 `{dragged,fromControlType,x,y,toX,toY,toLabel?,toControlType?,button,durationMs}`。`toLabel` 与 `toX/toY` 同时给、起点终点相同、缺目标都返回 `PARAM_INVALID`。
- **边界与复用**:起点与终点标签复用 `click_label` 的 `wait_for_click_control`/`IUIAutomation` 控件树与 `validate_point`;拖拽复用 `mouse_drag` 的 `drag_pointer`(失败补发抬起,不粘键);终点坐标继续走 `resolve_named_point` 的显示器换算与边界校验。终点标签只解析当前同一个前台窗口内的控件,跨应用/跨窗口目标请改用坐标并配合 `expectWindow` 窗口守卫。
- **安全与契约**:加入 `DESKTOP_QUICK_ACTIONS`(共 15 个),进入隐私输入拦截、急停/接管、四档模式、窗口守卫、重复与循环守卫、时间线/统计;HUD/时间线中文描述为「拖拽“文件”到“归档”」「右键拖拽“文件”到(300, 400)」「控件“文件” → 控件“归档”」;MCP `desktop_act` 白名单、单步与 `steps` 枚举、schema（`fromLabel`/`toLabel` 及 `toX`/`toY`/`durationMs`/`waitControlMs` 描述）、快判提示词、统计看板标签同步接入,不改变网页十动作契约。
- **验证**:Rust 5 个桌面模块单测合计 93 项通过(新增按标签拖拽解析/参数校验/安全归类断言);AI 服务观察/小计划/快判测试 24 项通过(新增 `test_desktop_act_routes_drag_label_and_schema`);动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。
- **真实桌面端到端验收**:新增默认忽略的 `按标签拖拽真实窗口端到端验收`——由独立 PowerShell WinForms 进程显示含两个真实按钮「文件」「归档」的窗口并置前,`drag_label` 经 UIAutomation 找到两控件后用 SendInput 真拖,夹具日志收到 `DOWN:Left` 与 OLE 拖放数据 `DROP:文件`,回执为 `{dragged:"文件",toLabel:"归档",fromControlType:"按钮",toControlType:"按钮",durationMs:450}`;手动运行 1 passed(约 1.45 秒)。

### 8.46 浏览器标签页、地址栏与文件快捷键别名(平台独占:Windows 桌面端)

延续 §8.37/§8.39 的整句快捷键别名,把浏览器与编辑器里高频、语义确定的导航类操作继续收进本地确定层;只复用既有 `Hotkey`/`PressKey` → `keyboard_hotkey`/`keyboard_press` 动作与完整安全内核,不新增桌面动作或执行通道,也不改变界面样式。

- **新增别名**:「打开文件 / open file」→ `Ctrl+O`;「新建窗口 / 新窗口 / open new window / new window」→ `Ctrl+N`;「地址栏 / 聚焦地址栏 / 打开地址栏 / focus address bar / address bar」→ `Ctrl+L`;「下载内容 / 打开下载 / 查看下载 / downloads」→ `Ctrl+J`;「添加书签 / 收藏当前页 / 收藏这个页面 / bookmark this page」→ `Ctrl+D`;「开发者工具 / 打开开发者工具 / devtools / developer tools」→ `F12`。
- **标签页序号切换**:「第一个标签页 / 第 1 个标签页 / 标签页 1 / first tab」到「第九个标签页 / 第 9 个标签页 / 标签页 9 / tab 9」分别映射 `Ctrl+1` 到 `Ctrl+9`,「最后一个标签页 / last tab」映射 `Ctrl+9`;支持可选前缀「切换到 / 切到 / 转到 / switch to / go to」并忽略空白,如「切换到第 3 个标签页」「go to tab 4」;第 10 个及以上不接管。
- **安全边界**:遵守 §8.39 的决定,「关闭标签页 / 关闭当前标签页」等破坏性别名仍不进入本地捷径;「关闭所有标签页」被既有危险词拦截;仍可进入 `parse_chain` 多步链并逐句过安全门。
- **验证**:Rust `desktop_quick_commands` 32 项、`desktop_computer` 44 项通过(另有 1 项真实桌面端到端验收默认忽略,本轮手动运行通过)、`desktop_hud_window` 10 项、`desktop_privacy` 4 项、`desktop_uia` 4 项合计 94 项通过(新增 `parses_browser_tab_and_file_shortcut_aliases`,覆盖新增别名、序号与中英文写法、破坏性操作拒绝);AI 服务观察/小计划/快判测试 24 项通过;动作契约守门 20 项、桌面通道注册表 34/34 通过。本批无界面样式变化。

### 8.47 窗口居中与相对移动(平台独占:Windows 桌面端)

§8.44 的 `move_window` 只能填绝对像素坐标,用户说「窗口居中」「把窗口向右移 120」仍要自己算坐标。本批原地扩展同一个 `move_window` 动作与 `WindowMoveSpec`,不新增桌面动作、不改动网页十动作契约,也不改变界面样式。

- **支持口令**:居中类「把窗口居中 / 窗口居中 / 居中当前窗口 / 把窗口移到屏幕中央 / 把窗口放到屏幕正中间 / center window / center the current window」;相对移动类「把窗口向右移 120 / 把窗口向左移动 80 / 窗口往下挪 50 像素 / 窗口向上移 40 / move window right 120」。居中只认明确提到「窗口/window」的固定说法;相对移动复用鼠标相对移动的 `relative_offset` 方向与幅度口径(一次 1-10000 的正整数),带「到/to」的绝对定位、含鼠标/指针的句子、含多个方向词或「居中/同时/并/然后」的复合句都不接管;含方向词的整句也不再被原绝对坐标解析误吞成 `x/y`。
- **原生执行与几何**:`WindowMoveSpec` 新增可选 `dx`/`dy`(非 0、-10000 到 10000 的整数)与 `center`(布尔值);`center=true` 时可同时给 `width`/`height`,但不能与 `x`/`y`/`dx`/`dy` 同用;绝对位置与相对位移只能给一种。`monitor_work_area_for_window` 按窗口中心点所在显示器选工作区(跨屏/离屏回落主屏、再回落第一台),`window_move_bounds` 在所选工作区内居中(避开任务栏)或按 `dx`/`dy` 平移,最终仍收敛到虚拟桌面内保证至少 120×60 可见;最大化/最小化窗口先还原。回执在原有 `{windowAction,x,y,width,height}` 基础上按需附带 `"center":true` 或 `dx`/`dy`;HUD/时间线描述为「把当前窗口居中，大小 800×600」「把当前窗口向右移 100 像素」「把当前窗口向左移 30 像素，向下移 50 像素」。
- **复用与契约**:仍是 `DESKTOP_QUICK_ACTIONS` 15 个动作里的同一个 `move_window`,复用 `external_foreground_hwnd`、`virtual_screen_from_monitors`、`list_monitors`、安全内核、时间线/统计与中文描述;MCP `desktop_act` 单步与 `steps` 两套 schema 同批补 `center`/`dx`/`dy` 字段和说明,动作描述与快判提示词同步更新。本地快捷口令仍走既有 `MoveWindow` 枚举,不增加新动作或新通道。
- **安全边界**:不涉及文字输入,不进隐私输入拦截,`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`。
- **验证**:Rust 5 个桌面模块单测合计 96 项通过——`desktop_quick_commands` 33、`desktop_computer` 45(另 2 项真实桌面端到端验收默认忽略)、`desktop_hud_window` 10、`desktop_privacy` 4、`desktop_uia` 4;新增 `parses_window_center_and_relative_move`、`窗口居中与相对移动参数校验和几何计算`,并扩充 `窗口置顶与位置尺寸动作参数校验和描述`。AI 服务观察/小计划/快判测试 25 项通过(新增 `test_desktop_act_routes_window_center_and_relative_schema`);动作契约守门 20 项、桌面通道注册表 34/34 通过。
- **真实桌面端到端验收**:新增默认忽略的 `窗口居中与相对移动真实窗口端到端验收`——独立 PowerShell WinForms 进程显示 520×360 窗口并置前,依次执行本地口令「把窗口居中」「把窗口向右移 120」「窗口向上移 40」;回执为居中 `x=592,y=136,width=536,height=399`、右移 `x=712,y=136`、上移 `x=712,y=96`,回读真实窗口矩形 `(712, 96, 536, 399)` 与回执一致;手动运行 1 passed(约 0.55 秒)。

### 8.48 窗口跨显示器移动(平台独占:Windows 桌面端)

§8.47 的窗口居中与相对移动只作用于窗口当前所在显示器。本批原地扩展同一个 `move_window` 动作与 `WindowMoveSpec`,支持把当前窗口移到目标显示器工作区并居中,不新增桌面动作、不改动网页十动作契约,也不改变界面样式。

- **支持口令**:按方向「把窗口移到下一块屏幕 / 把窗口移到下一个显示器 / 把窗口移到另一块屏幕 / move window to next monitor」「把窗口移到上一块屏幕 / 上一台显示器 / move window to previous monitor」「把窗口移到主屏 / 把窗口移回主显示器 / move window to primary monitor」「把窗口移到左边的显示器 / 窗口移到左侧屏幕 / move window to left monitor」「把窗口移到右边的显示器 / 窗口移到右侧屏幕 / move window to right monitor」;按编号「把窗口移到第 2 块屏幕 / 第二台显示器 / 2号屏 / 显示器 3 / 屏幕2 / move window to display 2 / second monitor / 3rd screen」(1 基转 0 基,范围 1-16)。要求同时提到窗口与屏幕/显示器,并按上下文关键词拒收鼠标/指针、拖/点/击/滚、居中/center、大小/宽高/resize、同时/并/然后与多方向摇摆句;「把窗口移到屏幕中央」仍走 §8.47 的居中,不被本批误吞。鼠标句如「把鼠标移到下一块屏幕」沿用既有悬停口令语义,不误判为窗口移动。
- **原生目标选择**:`MonitorMoveTarget` 解析 `next`/`prev`(兼容 `previous`)/`primary`(兼容 `main`)/`left`/`right`;`WindowMoveSpec` 新增 `monitor` 与 `display_index`(0-15),两者互斥;`monitor`/`displayIndex` 不能与 `x`/`y`/`dx`/`dy`/`center` 同用,允许同时给 `width`/`height`。`resolve_move_target_monitor` 对 `displayIndex` 复用 `select_display`(越界报参数错误)、`primary` 复用 `select_display(None)`,对 `next`/`prev` 按显示器枚举顺序首尾循环(单屏时报「当前只有一台显示器，没有下一块/上一块屏幕可移」),对 `left`/`right` 以当前显示器与候选显示器中心水平距离最近、垂直距离次选,只选严格位于目标一侧的屏幕(没有则报「窗口左边/右边没有其他显示器」)。目标工作区复用 `monitor_work_area`,窗口在该工作区内居中并保留原宽高或新宽高,仍收敛到虚拟桌面保证至少 120×60 可见;最大化/最小化窗口先还原。
- **回执与描述**:回执在原有 `{windowAction,x,y,width,height}` 基础上按需附带请求字段 `"monitor"` 或 `"displayIndex"`,目标存在时附带 `"targetDisplayIndex"`(实际目标显示器索引,0 基);HUD/时间线描述为「把当前窗口移到下一块屏幕」「把当前窗口移到主屏」「把当前窗口移到第 2 块屏幕」「把当前窗口移到下一块屏幕，大小 800×600」。
- **复用与契约**:仍是 `DESKTOP_QUICK_ACTIONS` 15 个动作里的同一个 `move_window`,复用 `list_monitors`、`monitor_work_area`、`monitor_index_for_window`、`select_display`、安全内核、时间线/统计与中文描述;本地口令仍走既有 `MoveWindow` 枚举并只在单句白名单加入 `MoveWindowToMonitor`/`MoveWindowToDisplay`,不增加新动作或新通道;MCP `desktop_act` 单步与 `steps` 两套 schema 同批补 `monitor`/扩展 `displayIndex` 说明,动作描述与快判提示词同步更新。
- **安全边界**:不涉及文字输入,不进隐私输入拦截,`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`,单屏找不到下一块/上一块屏或左右无其他显示器返回明确错误。
- **验证**:Rust 5 个桌面模块单测合计 98 项通过——`desktop_quick_commands` 34、`desktop_computer` 46(另 2 项真实桌面端到端验收默认忽略)、`desktop_hud_window` 10、`desktop_privacy` 4、`desktop_uia` 4;新增 `parses_window_monitor_move_aliases`、`窗口跨显示器移动参数校验与目标选择`,并扩充 `窗口居中与相对移动真实窗口端到端验收`。AI 服务观察/小计划/快判测试 26 项通过(新增 `test_desktop_act_routes_window_monitor_move_schema`);动作契约守门 20 项、桌面通道注册表 34/34 通过。
- **真实桌面端到端验收**:扩展默认忽略的 `窗口居中与相对移动真实窗口端到端验收`,在原「居中 → 右移 120 → 上移 40」后追加本地口令「把窗口移到主屏」;主屏回执为 `{"height":399,"monitor":"primary","targetDisplayIndex":1,"width":536,"windowAction":"move_window","x":592,"y":136}`,回读真实窗口矩形 `(592, 136, 536, 399)` 与回执一致;手动运行 1 passed(约 0.66 秒)。

### 8.49 窗口相对改大小(平台独占:Windows 桌面端)

§8.44/§8.47/§8.48 的 `move_window` 只能填绝对宽高或移动位置,用户说「把窗口加宽 120」「窗口变矮 50」还得自己换算目标尺寸。本批原地扩展同一个 `move_window` 与 `WindowMoveSpec`,支持按当前窗口尺寸相对增减宽高,不新增桌面动作、不改动网页十动作契约,也不改变界面样式。

- **支持口令**:中文单维「把窗口加宽 120 / 窗口加宽 120 像素 / 窗口变窄 80 / 把窗口宽度增加 100 / 把窗口宽度减少 50 像素 / 把窗口变宽一百(支持中文数字)」「把窗口加高 100 / 窗口高度增加 80 / 窗口变矮 50 / 把窗口高度减少 60」;中文同一句宽高各一次「把窗口加宽 120，加高 80」「把窗口宽度加 100，高度加 50」;英文「widen window by 120 / narrow window by 80 / increase window height by 100 / shrink window height by 40」。要求同时提到窗口/window;带「到/至/to/设为/set」的绝对改大小、含鼠标/指针/拖/点/击/滚、居中/center、屏幕/显示器、移动/挪/位置、然后/并/同时/接着或最小化/最大化/关闭/置顶/还原等复合动作的句子都不接管;同一维度同时出现加宽与变窄(方向摇摆)直接拒绝交回模型。
- **原生换算与几何**:`WindowMoveSpec` 新增可选 `dw`/`dh`(非 0、-10000 到 10000 的整数);`dw`/`dh` 不能与 `width`/`height` 同用,可与 `x`/`y`/`dx`/`dy`/`center`/`monitor`/`displayIndex` 同用。`apply_relative_window_size` 在读取当前真实窗口尺寸后把 `dw`/`dh` 换算成最终 `width`/`height`(在现有尺寸上加减并把结果夹在 100-10000),后续复用同一套居中、跨屏目标选择、可见范围收敛与最大化/最小化先还原逻辑;回执保留请求字段 `"dw"`/`"dh"` 与最终 `{x,y,width,height}`;HUD/时间线描述为「把当前窗口加宽 120 像素」「把当前窗口变窄 80 像素」「把当前窗口加高 50 像素」「把当前窗口变矮 40 像素」「把当前窗口加宽 120 像素，加高 80 像素」。
- **复用与契约**:仍是 `DESKTOP_QUICK_ACTIONS` 15 个动作里的同一个 `move_window`,本地口令走既有 `MoveWindow` 语义并新增 `ResizeWindow { dw, dh }` 映射到 `move_window.dw/dh`,复用 `optional_relative_window_offset`、`window_move_bounds`、安全内核、时间线/统计与中文描述;MCP `desktop_act` 单步与 `steps` 两套 schema 同批补 `dw`/`dh` 字段与说明,动作描述与快判提示词同步更新。
- **安全边界**:不涉及文字输入,不进隐私输入拦截,`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`。
- **验证**:Rust 5 个桌面模块单测合计 100 项通过——`desktop_quick_commands` 35、`desktop_computer` 47(另 2 项真实桌面端到端验收默认忽略)、`desktop_hud_window` 10、`desktop_privacy` 4、`desktop_uia` 4;新增 `parses_window_relative_resize_aliases`、`窗口相对尺寸调整参数校验与几何计算`,并扩充 `窗口居中与相对移动真实窗口端到端验收`。AI 服务观察/小计划/快判测试 27 项通过(新增 `test_desktop_act_routes_window_relative_resize_schema`);动作契约守门 20 项、桌面通道注册表 34/34 通过。
- **真实桌面端到端验收**:在 `窗口居中与相对移动真实窗口端到端验收` 的「移到主屏」后追加本地口令「把窗口加宽 120，加高 80」;改大小回执为 `{"dh":80,"dw":120,"height":479,"width":656,"windowAction":"move_window","x":592,"y":136}`,回读真实窗口矩形 `(592, 136, 656, 479)` 与回执一致;手动运行 1 passed(约 0.57 秒)。

### 8.50 窗口居中或跨屏并改大小组合口令(平台独占:Windows 桌面端)

§8.44 的绝对大小无坐标口令只认宽高,用户说「把窗口居中，大小设为 800 600」会被当成只改大小而悄悄丢掉居中语义;「把窗口移到主屏，大小设为 800 600」则整句拒绝交回模型。原生 `move_window` 本就允许 `center` + `width`/`height` 与 `monitor`/`displayIndex` + `width`/`height` 组合,本批只原地扩展本地快捷口令解析,新增 `QuickCommand::LayoutWindow { center, monitor, display, width, height }`,仍映射到同一个 `move_window`,不新增桌面动作、不改 MCP schema、不改网页十动作契约,也不改变界面样式。

- **支持口令**:居中并改大小「把窗口居中并设为 800×600 / 窗口居中，大小 800 600 / 居中当前窗口并调整大小为 800x600 / 把窗口居中并调整到 1024 768 / 窗口在屏幕中央并设置大小 700 500 / center window and resize to 800 600」;目标显示器并改大小「把窗口移到主屏，大小设为 800 600 / 把窗口移到主屏并设为 1200×800 / 把窗口移到下一块屏幕，大小 800 600 / move window to primary monitor and resize to 800 600 / move window to next monitor and set size 1024x768 / 把窗口移到第 2 块屏幕，大小设为 800 600 / 把窗口移到显示器 3，大小设为 900 600 / 把窗口移到2号屏，大小 800x600」。宽高必须是 100-10000 的一对整数;带「居中/屏幕中央/center」与「大小/尺寸/宽/高/设为/设置/调整/×/x 连接/size/resize/width/height」等大小信号;编号显示器同时带尺寸时的 3 个数字会按目标显示器编号跳过第一个,仍读到宽高对。
- **边界与防吞语义**:夹带鼠标/指针/拖/点/击/滚、相对位移方向词、相对改大小词、最小化/最大化/关闭/置顶/还原/切换窗口/截屏/截图/输入/打开等动作的句子不接管;缺宽高、超范围、格式不完整都不猜。`parse_window_monitor` 同步拒绝夹带尺寸信号或多余数字的方向目标句,`parse_window_bounds` 同步拒绝含居中/屏幕/显示器/主屏/monitor/display/screen 的句子,避免组合不成立时只取其中大小而悄悄丢掉居中或跨屏语义;既有的纯居中、纯跨屏、纯绝对坐标/大小口令保持原结果不变。
- **原生几何与描述**:复用现有 `move_window` 的目标显示器选择(`select_display`、`monitor_work_area`、`resolve_move_target_monitor`)、窗口尺寸校验(100-10000)、居中与可见范围收敛、最大化/最小化先还原逻辑;回执按请求附带 `center:true` 或 `monitor`/`displayIndex`/`targetDisplayIndex` 与最终 `{x,y,width,height}`;既有动作描述已覆盖「把当前窗口居中，大小 800×600」「把当前窗口移到下一块屏幕，大小 800×600」等组合。
- **复用与契约**:解析复用 `detect_window_monitor_target`(从原 `parse_window_monitor` 原样抽出,纯跨屏与组合口令共用一份目标识别)、`numbered_display_index`、`extract_signed_numbers`、`has_dimension_pair_marker`;原生侧复用既有窗口动作,不改 MCP 两套 schema、不改快判提示词、不改 HUD/统计脚本。
- **安全边界**:不涉及文字输入,不进隐私输入拦截,`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`。
- **验证**:Rust 5 个桌面模块单测合计 101 项通过——`desktop_quick_commands` 36(新增 `parses_window_center_or_monitor_with_size_aliases`)、`desktop_computer` 47(另 2 项真实桌面端到端验收默认忽略)、`desktop_hud_window` 10、`desktop_privacy` 4、`desktop_uia` 4;扩充 `窗口居中与相对移动真实窗口端到端验收`,在相对改大小之后追加「把窗口居中并设为 700 500」与「把窗口移到主屏，大小设为 760 520」两步真实窗口执行;动作契约守门与桌面通道注册表复核通过(本批未动 AI 服务与网页动作契约,AI 测试沿用上一批 27 项通过读数)。
- **真实桌面端到端验收**:在 `窗口居中与相对移动真实窗口端到端验收` 中,居中并改大小回执为 `{"center":true,"height":500,"width":700,"windowAction":"move_window","x":510,"y":86}`,移到主屏并改大小回执为 `{"height":520,"monitor":"primary","targetDisplayIndex":1,"width":760,"windowAction":"move_window","x":480,"y":76}`;结束回读真实窗口矩形 `(480, 76, 760, 520)` 与回执一致;手动运行 1 passed(约 8.85 秒,含真实窗口夹具启动与聚焦)。

### 8.51 窗口贴边/贴角对齐并保持大小(平台独占:Windows 桌面端)

§8.44/§8.47/§8.48 的 `move_window` 只能手算坐标、居中或跨屏,用户说「把窗口对齐到屏幕右边」「窗口靠到左上角」还得自己输入像素。本批原地扩展同一个 `move_window` 与 `WindowMoveSpec`,支持把当前窗口贴齐当前显示器工作区的四条边和四个角并保持原大小,不新增桌面动作、不改网页十动作契约、不引入 Electron、不整包 fork,也不改变界面样式。

- **支持口令**:贴边「把窗口对齐到屏幕左边 / 右边 / 顶部 / 底部」「把窗口靠到屏幕右边并保持大小」「把窗口贴到屏幕左边，保持大小不变」「窗口对齐屏幕左边并保持大小」「把窗口贴齐屏幕顶部，保持窗口大小」;贴角「把窗口对齐到屏幕左上角 / 右上角 / 左下角 / 右下角」「窗口贴到右上角」;英文「align window to left edge / right edge of the screen / top edge / bottom edge / top left corner / bottom-right corner」「snap window to left edge without resizing」「dock window to right edge and keep size」「align window to the left edge and keep window size」;贴边/贴角同时改大小「把窗口对齐到屏幕左边并设为 800 600」「窗口贴到右下角，大小 700 500」「align window to right edge and resize to 800 600」。
- **边界与防吞语义**:要求同时出现窗口/window 与对齐/贴齐/靠齐/贴边/snap/dock 语义;夹带鼠标/指针/拖/点/击/滚、居中、相对位移、相对改大小、数字尺寸之外的其它动作、同时要求同轴相反两边、或者方向与屏幕/显示器组合产生跨屏歧义且不成立时都不猜。既有的「贴到左边」「左半屏」等分屏快捷键仍命中 `hotkey`;明确说「把窗口对齐到左边屏幕 / align window to left monitor」仍按既有 `MoveWindowToMonitor` 跨显示器移动处理,不被贴边对齐劫持。
- **原生几何**:新增 `WindowAnchor` 八方向枚举,解析兼容 `top_left`/大写/`left-top` 等别名,规范值 `left`/`right`/`top`/`bottom`/`top-left`/`top-right`/`bottom-left`/`bottom-right`;`WindowMoveSpec` 新增可选 `anchor`,`parse_window_move_spec` 校验 `anchor` 与 `center`/`monitor`/`displayIndex`/`x`/`y`/`dx`/`dy` 互斥,可与 `width`/`height`/`dw`/`dh` 组合;`window_move_bounds` 对贴边固定一条边、对贴角同时固定两条边,另一轴保留当前位置并收敛进当前显示器工作区,`dw`/`dh` 先经既有 `apply_relative_window_size` 换算后再贴边;回执在 `{windowAction,x,y,width,height}` 基础上附带 `"anchor"`,HUD/时间线描述为「把当前窗口对齐到屏幕左边」「把当前窗口对齐到屏幕左上角」「把当前窗口对齐到屏幕右边，大小 800×600」。
- **复用与契约**:仍是 `DESKTOP_QUICK_ACTIONS` 15 个动作里的同一个 `move_window`,复用 `external_foreground_hwnd`、`monitor_work_area`、`window_move_bounds`、`apply_relative_window_size`、安全内核、时间线/统计与中文描述;本地口令新增 `AnchorWindow { anchor }` 并扩展 `LayoutWindow` 支持 `anchor` + 绝对宽高,映射到同一个 `move_window.anchor`;MCP `desktop_act` 单步与 `steps` 两套 schema 同批新增 `anchor` 枚举并注明与 `monitor` 等互斥,动作描述与快判提示词同步更新。
- **安全边界**:不涉及文字输入,不进隐私输入拦截,`waitControlMs` 不适用;仍受总开关、四档模式、急停、人工接管、窗口守卫与重复/循环守卫约束;参数非法返回 `PARAM_INVALID`,没有外部前台窗口返回 `NO_FOREGROUND_WINDOW`。
- **验证**:Rust 5 个桌面模块单测合计 103 项通过(另 2 项真实桌面端到端验收默认忽略)——`desktop_quick_commands` 37(新增 `parses_window_edge_anchor_aliases` 并扩充 `parses_window_center_or_monitor_with_size_aliases`)、`desktop_computer` 48(新增 `窗口贴边对齐参数校验与几何计算`)、`desktop_hud_window` 10、`desktop_privacy` 4、`desktop_uia` 4;AI 服务观察/小计划/快判测试 28 项通过(新增 `test_desktop_act_routes_window_anchor_schema`);动作契约守门 20 项(动作清单 10 个)、桌面通道注册表 34/34、HUD 统计脚本 `node --check` 通过。
- **真实桌面端到端验收**:在 `窗口居中与相对移动真实窗口端到端验收` 末尾追加本地口令「把窗口对齐到屏幕右边」与「把窗口对齐到屏幕右下角」;贴右回执为 `{"anchor":"right","height":520,"width":760,"windowAction":"move_window","x":960,"y":76}`,贴右下角回执为 `{"anchor":"bottom-right","height":520,"width":760,"windowAction":"move_window","x":960,"y":152}`;结束回读真实窗口矩形 `(960, 152, 760, 520)` 与回执一致;手动运行 1 passed(约 0.57 秒)。

### 8.52 官方 Skydive 对齐第一批:操作速度、静音、清除标注、HUD 全局快捷键(平台独占:Windows 桌面端)

按官方 OpenAI Skydive 帮助文档逐项对照(完整对照与剩余差距见 `docs/architecture/skydive-official-parity.md`),本批原地补齐四项已有界面的缺口,不引入 Electron、不整包 fork、不新增桌面动作契约(网页十动作不变),统一复用现有 HUD、语音流与标注层:

- **操作速度三档**:新增 `desktop_skydive_settings.rs`,持久化 `action_speed`(默认 `balanced`)到 `<app_config_dir>/skydive-settings.json`,启动 `init` 读盘、热路径只读内存;`deliberate`/`balanced`/`fast` 分别控制连点间隔 40/18/8ms、打字逐字延迟 18/4/0ms、分段粘贴间隔 12/4/0ms、拖拽默认时长 600/350/200ms。HUD 标题旁速度徽章点击循环三档(或 `fireAction('speed:<值>')` 直设),回执即时刷新;`overlay_clear` 与只读观察不受速度影响。
- **麦克风静音**:HUD 语音活跃时显示麦克风按钮,点击翻转静音并经 `desktop-hud-toggle-mute` 事件同步主窗;Web `useRealtimeVoice` 新增 `muted`/`toggleMute`,静音时采集回调直接丢弃上行帧并清零音量,不关闭语音连接、不打断 AI 当前任务;对话胶囊同批补静音按钮;语音会话结束或切换活跃态自动解除静音;`desktop-hud-voice.ts` 新增 `onDesktopHudToggleMute` 统一订阅,供 HUD 与胶囊共用一份状态出口。
- **常驻标注与清除**:`overlay_annotate` 新增可选 `persist`(默认 false),常驻标注最多 12 条叠加保留;新增会话动作/本地口令「清除标注」清除全部标注,`DESKTOP_SESSION_ACTIONS` 4→5、MCP `desktop_act` 白名单与 schema 同批加入 `overlay_clear`,不新增工具名。
- **HUD 全局快捷键**:启动时注册系统级 `Ctrl+Alt+H` 切换 HUD 显隐(`IHUI_DESKTOP_HUD_SHORTCUT` 可覆盖,注册失败只记日志不阻断启动);隐藏复用现有 `mark_dismissed`,再次显示清 dismissed 并 `ensure_hud_window`,与 X 最小化、双击 Esc 急停共存。
- **HUD 宽度**:随静音按钮与速度徽章,窗口宽 492→540、页面内宽 476→524,保持顶部居中与拖拽/贴角不变。
- **验证**:Rust 7 个模块单测 109 项通过(另 2 项真实窗口端到端验收默认忽略)——`desktop_skydive_settings` 2、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_hud_window` 10、`desktop_annotation_overlay` 4、`desktop_privacy` 4、`desktop_uia` 4;真实窗口 E2E 1 项通过(含贴右/贴右下回读);Web 实时语音 hook 测试 12 项通过(新增静音切换不关闭连接断言);AI 服务四文件测试 35 项通过(含新增 `test_desktop_act_routes_overlay_clear_and_persist_schema`);HUD/标注/统计脚本 `node --check`、动作契约守门 20 项(动作 10 个)、桌面通道注册表 34/34 通过。
- **已知边界(第一批收官时口径;设置面板与自定义指令的语音注入已在 §8.54 补齐,其余仍缺)**:连续视频流式看屏、边说边执行、自由绘图与悬停单独删、模型速度档、用量阈值提示、独立鼠标速度仍未实现;详见官方对照文档。

### 8.53 官方 Skydive 对齐第二批:HUD 贴角记忆、标注自定义配色(平台独占:Windows 桌面端)

沿官方对照表第二、三、九项继续原地补齐,不新增 Tauri 命令/能力、不改网页十动作契约:

- **HUD 贴角记忆**:`desktop_skydive_settings.rs` 的 `SkydiveSettings` 新增 `hud_corner`(`center/left/right`,默认 `center`,兼容旧配置缺字段);`desktop_hud_window.rs` 抽出纯函数 `classify_hud_corner` 与 `hud_position_for_corner`,收起前 `remember_hud_corner` 按窗口中心相对当前显示器中心归类(10% 死区),只在角落变化时落盘;下次唤起复用 `place_window_on_monitor` 按 `hud_corner` 贴顶左/右并留 14px 边距,窄屏/负坐标副屏钳制在屏内。`desktop_skydive_settings` 新增 3 项单测(旧配置回落居中、三种角落解析、持久化),`desktop_hud_window` 新增 3 项单测(左右角坐标、窄屏钳制、位置归类)。
- **标注自定义配色**:`desktop_annotation_overlay.rs` 为 `AnnotationSpec` 增加 `accent_color / text_color / background_color`,统一 `color_param` 值校验,只放行 `#RGB` / `#RRGGBB` 并转小写;`payload`/回执透传三色;`desktop-annotation.js` 增加 `hexRgb/rgbaOf/colorOf`,在框、聚光、箭头(线+箭头与光晕)、圆点、文字标签(背景/字色/描边)上应用,预览新增 `?preview=custom`。MCP `overlay_annotate` schema 增加三色属性(`pattern` 与 Rust 校验一致),同时去掉 `desktop_act` 枚举里重复的 `overlay_clear`。不触碰标注层点击穿透、截屏排除与零 IPC 边界。
- **验证(2026-12-24 现读)**:Rust 7 个桌面模块单测 **115 passed, 2 ignored**——`desktop_skydive_settings` 5、`desktop_annotation_overlay` 5、`desktop_hud_window` 13、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4;AI 服务四文件测试 **35 passed**;`node --check` 标注脚本通过;动作契约守门 20 项(动作 10 个)、桌面通道注册表 34/34 通过;内置浏览器真实打开 `desktop-annotation.html?preview=custom` 读取计算样式确认橙色框与深色文字标签生效并截图验收。
- **复用说明**:未新建第二套设置或标注通道,全部扩展现有 `desktop_skydive_settings` 持久化、`desktop_hud_window` 定位/收起路径、`desktop_annotation_overlay` 参数校验与 `desktop-annotation.js` 渲染层;未新增 Tauri 命令、能力权限或桌面动作。

### 8.54 官方 Skydive 对齐第三批:集中设置面板与自定义长期指令(平台独占:Windows 桌面端)

沿官方对照表第 9、10、14 项继续原地补齐,不改网页十动作契约,不新增模型工具名:

- **设置窗口**:新增 `shell/desktop-settings.html/js` 与 `capabilities/desktop-settings.json`(仅 `desktop-skydive-settings` 本地窗口,不开放远程 origin);复用 `open_stats_window` 的独立 profile 窗口模式新增 `open_settings_window`;HUD 末尾新增齿轮按钮 `btn-settings`(外框 540→580、内宽 524→564),调用 `desktop_hud_action("settings")`。页面在 `?preview=1` 下展示示例数据且不写入本机设置,真实窗口通过 `desktop_skydive_settings_get` 读、经 `desktop_hud_action` 的 `speed:<值>` / `corner:<值>` / `instructions:<原文>` 保存。
- **持久化与边界**:`desktop_skydive_settings.rs` 的 `SkydiveSettings` 新增 `custom_instructions`(默认空字符串,兼容旧配置缺字段),`normalized()` 统一 `\r\n`/`\r` 换行、去首尾空白并截断到 1200 字,`set_custom_instructions` 写盘;新增只读命令 `desktop_skydive_settings_get` 返回 `actionSpeed/actionSpeedLabel/hudCorner/customInstructions`,同步登记到 `lib.rs`、`build.rs` 命令表、`native_bridge.rs`(36 项,摘要 `f3ad0336`)、Web 注册表(预算 36)与默认能力。`desktop_hud_action` 的匹配改用小写副本,但 `instructions:` 正文从原始 `raw` 切片,保留大小写与换行。
- **自定义长期指令注入**:`desktop-hud-voice.ts` 新增 `getDesktopSkydiveSettings()` 只读桥;`use-realtime-voice.ts` 启动连接前读取本机指令,非空时随 `VoiceStreamClient.start({ autoCommit: true, customInstructions })` 首帧上送(类型同批补进 `packages/api-client` 的 `voice-stream.ts`);`voice_stream.py` 的 `start` 帧按 `thread_id` 绑定指令并记录所属语音会话,退出时只清自己写的那份;直连模型把指令拼进 system prompt 末尾并写明“仅作偏好补充、不得覆盖身份/安全/工具/权限规则、与当轮冲突以当轮为准”,引擎回落路径把指令包在本轮输入前;指令文本不写日志。
- **验证(2026-12-24 现读)**:Rust 8 模块单测 **118 passed, 2 ignored**——`desktop_skydive_settings` 5、`desktop_hud_window` 13、`desktop_annotation_overlay` 5、`native_bridge` 2、`desktop_quick_commands` 37、`desktop_computer` 48、`desktop_privacy` 4、`desktop_uia` 4;AI 服务四文件 **47 passed**(新增 `test_voice_custom_instructions.py` 5 项与 WS start 绑定/清理 1 项);Web 两文件 **19 passed**(`use-realtime-voice` 12 项含自定义指令入首帧断言、`native-bridge-handshake` 7 项);动作契约守门 20 项(动作 10 个)、桌面通道注册表 36/36、`node --check` 设置/HUD 脚本通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对 528 宽内容区与 597 高无滚动、切换“快速”后 `aria-checked=true` 且保存按钮给出预览态提示,并打开新版 HUD 预览确认 564 内宽、齿轮等 7 个按钮全部可见。
- **复用说明**:设置窗口复用现有 HUD 动作通道、`skydive-settings.json` 持久化与统计窗口的独立 profile 窗口模式;语音桥复用 `desktop-hud-voice.ts` 的动态 invoke 与探测方式;指令注入扩展现有 `_VOICE_LIGHT_SYSTEM_PROMPT` 拼接与 `_engine_prompt` 回落路径,未另建会话存储或第二套实时语音协议。

### 8.55 官方 Skydive 对齐第四批:侧栏桌面操控菜单、文字对话长期指令、可改快捷键、独立鼠标速度(平台独占:Windows 桌面端)

沿官方对照表第 1、7、9、10、14 项原地补齐,不改网页十动作契约,不新增模型工具名:

- **侧栏独立桌面操控菜单**:新增 `apps/web/src/components/sidebar/sidebar-desktop-skydive.ts`(四项纯映射:打开协作条/桌面操控设置/停止桌面操控/恢复桌面操控),`SidebarUserRow.tsx` 在 `mounted && isTauri()` 下同时注入已登录与未登录头像菜单,点击先关菜单再调既有 `desktop_hud_action`;`desktop-hud-voice.ts` 新增 `runDesktopHudAction(action)` 统一走 `invoke('desktop_hud_action', { action })` 并返回布尔,失败由侧栏已有 toast 提示。五语词典补 `nav.desktopSkydiveShow/Settings/Stop/Resume/Unavailable`;默认能力 `capabilities/default.json` 补既有 `allow-desktop-hud-action`,使主窗可调用同一动作入口。
- **自定义长期指令覆盖网页文字对话**:新增 `apps/web/src/lib/desktop-custom-instructions.ts`,复用 `getDesktopSkydiveSettings().customInstructions`,统一换行/去空白/按字符截断 1200 字,包成带边界与优先级说明的偏好补充段(不覆盖身份/安全/工具/权限,当轮优先,不复述指令本身);接入 `send-message.ts` 首答、`send-answer.ts` 追问续答、`resume-stream.ts` 断流续传三条主链路;非桌面端或旧壳返回空串,请求体与接线前一致。
- **可改全局快捷键**:`desktop_skydive_settings.rs` 增 `hud_shortcut` 与 `normalize_hud_shortcut`(至少 Ctrl 或 Alt、单一主键 A-Z/0-9/F1–F24、固定顺序 `Ctrl+Alt+Shift+Key`),`effective_hud_shortcut()` 优先用户保存值,否则 `IHUI_DESKTOP_HUD_SHORTCUT`/默认 `Ctrl+Alt+H`;`desktop_hud_window.rs` 新增 `install_initial_hud_shortcut`/`apply_hud_shortcut`,改键先注册新键成功后注销旧键,持久化失败撤回新键并恢复旧键;`lib.rs` 启动钩子改用该helper;`desktop_hud_action` 增 `shortcut:<原文>`(保留大小写);设置窗口快捷键卡改为点击录制(支持 Ctrl/Alt/Shift + 字母/数字/F1–F24,至少 Ctrl 或 Alt,Esc 取消)。
- **独立鼠标速度档**:`SkydiveSettings` 增 `pointer_speed` 三档 `PointerSpeed`(slow/standard/fast)与 `scale_drag_ms`(慢 1.5×、标准 1×、快 0.6×,限制 80–3000ms);`desktop_computer.rs` 的 `drag_duration_ms` 未显式传 `durationMs` 时按 `操作速度默认拖拽时长 × 鼠标速度比例` 计算,显式 `durationMs` 保持模型指定值;`desktop_hud_action` 增 `pointer:<值>`;设置窗口扩为五张卡(操作速度/鼠标速度/协作条位置/自定义长期指令/快捷键,窗口 560×720,页面内容高约 687 无滚动),`desktop_skydive_settings_get` 与 HUD 快照同批返回 `pointerSpeed/pointerSpeedLabel/hudShortcut`。
- **桥登记**:`desktop-commands.ts` 新增 `desktopHudAction: 'desktop_hud_action'`,同步 `native_bridge.rs`、`scripts/check-desktop-invoke-registry.mjs` 与 `native-bridge-handshake.test.ts`;桥清单 36→**37 项**,摘要 `f3ad0336`→`c41bdf85`,预算 37。未新增 Tauri 命令(复用既有 `desktop_hud_action`/`desktop_skydive_settings_get`)。
- **验证(2026-12-24 现读)**:Rust 本批 4 模块 **70 passed, 2 ignored**——`desktop_skydive_settings` 7、`desktop_hud_window` 13、`native_bridge` 2、`desktop_computer` 48;Web 三文件 **12 passed**(`desktop-custom-instructions` 3、`sidebar-desktop-skydive` 2、`native-bridge-handshake` 7),改动 Web 文件 ESLint 通过;动作契约守门 20 项/10 动作通过;HUD/设置脚本 `node --check` 通过;内置浏览器真实打开 `desktop-settings.html?preview=1`,核对五卡无滚动、点选鼠标速度“快速”与录制 `Ctrl+Alt+K` 均即时显示选中/已记录,截图为 `desktop-settings-batch4.png`。
- **复用说明**:侧栏四项复用 `desktop_hud_action`/`runDesktopHudAction`;文字对话复用 `getDesktopSkydiveSettings` 并接在 `buildAiStyleDirective` 同一系统提示词合并位置;快捷键复用既有 `tauri-plugin-global-shortcut` 通道与 `lib.rs` 启动注册点;鼠标速度复用 `drag_duration_ms` 单一默认时长入口;设置页复用既有设置窗口与 `skydive-settings.json`,未另建状态存储。平台独占:Windows 桌面端(Web 端桌面壳专属入口,RN 端不暴露桌面操控入口)。

### 8.56 官方 Skydive 对齐第五批:标注自由画笔、悬停小 × 单删、常驻上限 24(平台独占:Windows 桌面端)

沿官方对照表第 5 项原地补齐标注交互余项,复用现有标注窗口与 `desktop_hud_action`,不新增 Tauri 命令/模型工具名/桥清单条目:

- **自由画笔**:`desktop_annotation_overlay.rs` 的 `AnnotationSpec` 增 `points: Vec<(f64, f64)>`,`normalize_annotation` 支持 `kind: "freehand"`(兼容 `pen`),要求 2–400 个点并接受 `[x,y]` 或 `{x,y}` 两种输入,可省略 `x/y` 取首点;`payload()` 多返回 `points/id/handleX/handleY`;`desktop-annotation.js` 用相邻点中位点做二次贝塞尔平滑画 `path`,支持 `accentColor` 描边与光晕,`label` 放在轨迹右上;动作摘要新增「画自由曲线标记」。
- **悬停单条删除**:常驻列表 `PERSISTENT` 保存 `{id, scale, handle_x, handle_y}`,上限改为 `MAX_PERSISTENT = 24`,超限丢最旧;`handle_point()` 按类型算小 × 物理坐标(框/聚光取右上角,箭头取终点右上偏 14px,文字取左上偏 16px,画笔取轨迹包围盒右上);`init()` 启动 `ihui-annotation-hover` 线程每 35ms 用 `desktop_cursor_overlay::cursor_position()` 读取物理坐标,按 `DELETE_HIT_RADIUS_CSS(20px) × scale` 找最近小 ×,命中则 `eval(window.__ihuiHoverAnnotation(id,true))` 并 `set_ignore_cursor_events(false)`,移出恢复穿透并隐藏;`desktop-annotation.js` 只显示匹配 `data-ann-id` 的小 ×,点 × 先调 `desktop_hud_action({action:"annotation-remove:<id>"})`,旧壳/预览无 Tauri 时本地过滤该条;`desktop_hud_window.rs` 的 `desktop_hud_action` 新增 `annotation-remove:` 分支调用 `desktop_annotation_overlay::remove(id)`,返回 `{ok,removed,id,remaining}`。
- **状态与能力**:临时标注拆出 `TRANSIENT_DEADLINE`,到期只清临时层不再清常驻;没有常驻和临时标注时才恢复穿透并隐藏;新增 `capabilities/desktop-annotation.json` 仅向本地 `desktop-annotation-overlay` 窗口开放 `core:default` + `allow-desktop-hud-action`,不开放远程 origin;全清仍走 `overlay_clear`/本地口令。
- **MCP schema 与提示**:`mcp_server.py` 的 `overlay_annotate` 描述补自由画笔、小 × 单删与 24 条常驻上限,`kind.enum` 加 `freehand`,新增 `points` 数组 schema(2–400 项,每项两个数字),`x/y` 说明 freehand 可填首点;`test_desktop_observe_controls.py` 增 schema 断言。
- **验证(2026-12-24 现读)**:Rust `desktop_annotation_overlay` **7 passed**(新增“自由画笔校验轨迹点并带出坐标与id”“悬停命中按缩放半径选中最近的删除按钮”)、`desktop_computer` **48 passed, 2 ignored**(含自由画笔摘要断言)、`desktop_hud_window` **13 passed**;AI 服务 `test_desktop_act_routes_overlay_clear_and_persist_schema` **1 passed**(因并发会话改坏 `tests/conftest.py`,用 `--noconftest` 单跑,不声称整套 AI 测试通过);`node --check desktop-annotation.js` 通过;内置浏览器真实打开 `desktop-annotation.html?preview=freehand` 确认平滑橙色曲线+目标按钮框+悬停小 ×,点击 × 后只剩按钮框,截图 `annotation-freehand-delete.png` 与 `annotation-single-delete-after.png`。真实 Tauri 窗口的鼠标 hover 端到端尚未实机跑过。
- **复用说明**:自由画笔/悬停/单删全部扩展现有 `desktop_annotation_overlay.rs`、`desktop-annotation.js/html` 与 `desktop_hud_window.rs` 的 `desktop_hud_action`,未新建第二套标注窗、未新增 Tauri 命令/权限条目到桥清单(仍 37 项、摘要 `c41bdf85`、预算 37);仅新增标注页专属本地能力文件复用既有命令权限。平台独占:Windows 桌面端。

### 8.57 官方 Skydive 对齐第六批:自定义长期指令覆盖写作助手与行内改写(平台独占:Windows 桌面端设置来源)

沿官方对照表第 10 项原地扩展,复用现有 `loadDesktopCustomInstructionsDirective` 与 `streamChat`/发布端点通道,不新增设置存储或第二套指令构造:

- **写作助手流式四项**:`AiWritingAssistant.tsx` 的标题/润色/标签/摘要继续走既有 `streamChat`,执行前读取 `loadDesktopCustomInstructionsDirective()`,非空时以 `extraBody.systemPrompt` 附加;空指令不写该字段,普通浏览器/旧桌面壳请求体保持原样。
- **写作助手端点三项**:`AiWritingAssistant.tsx` 的 SEO/封面/批量分析把同一指令作为可选第四参数传给 `analyzePublishSeo` / `suggestPublishCovers` / `analyzePublishAll`;`packages/api-client/src/endpoints/publish.ts` 仅在非空时向请求体写 `system_prompt`,不传不写 key、旧调用方零变化。
- **IDE 行内改写**:`use-inline-edit.ts` 在调用 `streamChat` 前读取同一 helper,非空时以 `extraBody.systemPrompt` 附加;多轮上下文消息与 `metadata/workspacePath` 不变。
- **AI 服务透传**:`app/routers/publish.py` 的 7 个 `Ai*Request` 模型新增 `system_prompt: str = Field(default="", max_length=4000)`,路由把其传给 `AiWritingService` 对应方法;`ai_assistant.py` 各公开方法(含 `astream_*` 与 `analyze_all` 的 5 个子调用)新增可选 `system_prompt`,统一走 `_complete/_astream` 的 `_normalized_system_prompt`(去空白、空串不发 system 消息、最长 4000 字)。
- **验证(2026-12-24 现读)**:`tests/test_ai_assistant.py` **59 passed**(含新增批量分析 system_prompt 透传 5 子调用与空白 system 不发消息);`py_compile` 通过;因并发会话改坏 `tests/conftest.py`,`test_publish_ai_endpoints.py` 无法整文件运行,改为直调 7 个路由处理函数确认 `system_prompt` 全部透传且超 4000 字被 Pydantic 拒绝(退出码 0);Web `desktop-custom-instructions.test.ts` **4 passed**(含新增写作助手/行内改写接线断言)。
- **复用说明**:复用既有 `loadDesktopCustomInstructionsDirective`(同一份 `skydive-settings.json` 读取)、`streamChat` 的 `extraBody` 通道、`api-client` 发布端点和 `AiWritingService._complete/_astream` 的 system 参数;未新增设置存储、第二套指令文案或模型工具名。平台独占:Windows 桌面端设置来源;Web 文字对话/写作助手链路仍在 Web 端运行,RN 端不读取本机桌面设置。

### 8.58 官方 Skydive 对齐第七批:自定义长期指令覆盖 Best-of-N 零散工具(平台独占:Windows 桌面端设置来源)

沿官方对照表第 10 项补齐输入框零散工具,复用既有 `loadDesktopCustomInstructionsDirective` 与 `runBestOfN` 单一 REST 出口,零后端改动:

- **单一通道覆盖**:`apps/web/src/api/best-of-api.ts` 的 `runBestOfN` 为 `/polish`、`/btw`、`/side`、`/commit`、`/goal`、分支试跑(`worlds.ts`)和仓库 wiki(`repo-wiki.ts`)共用;执行前读取桌面自定义指令,非空时把 helper 生成的带边界补充段作为 `role: 'system'` 消息插在原 `user` 任务之前。
- **空指令兼容**:普通浏览器/旧桌面壳/RN 端无本机设置时返回空串,`messages` 仍为原来的单条 `user` 消息,`n`/`model` 等请求体字段不变。
- **服务端**:`POST /api/best-of-n/run` 接受标准 `messages` 并原样交给候选模型,不新增字段、不新增工具名。
- **验证(2026-12-24 现读)**:新增 `apps/web/src/api/best-of-api.test.ts` **2 passed**(有指令前置 system 消息、无指令原请求体不变);`desktop-custom-instructions.test.ts` **5 passed**(新增 `/polish`/`runBestOfN` 接线断言),合计 **7 passed**;改动三文件 ESLint 通过。
- **复用说明**:复用同一份桌面设置读取 helper 与 `runBestOfN` 统一通道,不新建第二套 Best-of-N 客户端;平台独占:Windows 桌面端设置来源。

### 8.59 官方 Skydive 对齐第八批:自定义长期指令覆盖自媒体专用生成(平台独占:Windows 桌面端设置来源)

沿官方对照表第 10 项继续扩展,复用既有桌面指令 helper 与自媒体斜杠命令,不新增设置存储或第二套分发:

- **斜杠命令**:`tryHandleSelfMediaSlash`(`/wechat-article`、`/koubo-script`)在命中后读取 `loadDesktopCustomInstructionsDirective()`,非空时把带边界的补充段作为 `system_prompt` 附加到既有两个自媒体生成请求体;空指令不写该字段,普通浏览器/RN 端请求体不变。
- **公众号文章生成**:`WechatGenerateRequest` 新增可选 `system_prompt`(默认空串、限长 4000 字);`_generate_md_with_llm` 经 `prompt_supplement.append_system_prompt` 把补充段拼到 `WECHAT_SYSTEM_PROMPT` 末尾,空串保持原提示词;已有 `mdPath`/`mdContent` 不入 LLM 的分支不变。
- **口播稿生成**:`KouboGenerateRequest` 新增同一可选字段,`koubo_generate` 透传给 `koubo_workflow_service.run`;`KouboState` 新增 `system_prompt`,`run`/`stream` 初始状态携带,`_hot_scan_node` 与 `_write_articles_node` 分别拼到 `HOT_SCAN_PROMPT`、`WRITE_ARTICLE_PROMPT` 末尾;调度器等既有调用不传时为空串,原 prompt 不变。
- **验证(2026-12-24 现读)**:新增 `tests/test_self_media_custom_instructions.py` **9 passed**;`py_compile` 通过;回归 `test_koubo_workflow.py` **114 passed**(另 1 条既有跨盘临时目录用例失败,与本次改动无关),`test_ai_assistant.py` **59 passed**;因并发会话改坏 `tests/conftest.py`,AI 测试用 `--noconftest` 运行。Web `self-media-slash-custom-instructions.test.ts` **2 passed**、`desktop-custom-instructions.test.ts` **6 passed**,合计 **8 passed**;改动与新测试三文件 ESLint 通过。
- **复用说明**:复用既有 `loadDesktopCustomInstructionsDirective`、`tryHandleSelfMediaSlash` 与两个自媒体端点;新增 `app/services/prompt_supplement.py` 作为可选 `system_prompt` 归一化/拼接的单一来源,未新增工具名、设置存储或第二套斜杠分发。平台独占:Windows 桌面端设置来源。

### 8.60 语音/文字转草稿一键进对话框(平台独占:Windows 桌面端 HUD + Web 语音胶囊)

沿官方对照表第 2 项继续缩小“语音与文字切换”差距,复用既有 `ihui:hud-ask` 事件与 `desktop_hud_ask` 窄桥,不新增 Tauri 命令或权限:

- **Web 语音胶囊转草稿**:`apps/web/src/components/chat/realtime-voice-dialog.tsx` 在 `voice.transcript` 非空时显示「转成文字草稿」按钮(`PenLine` 图标,`aria-label` 走五语 `chat.realtimeVoiceToDraft`);点击后调用 `requestHudAskDraft(heardText)` 派发既有 `ihui:hud-ask` 事件把原文追加到对话框输入框草稿(不自动发送),若语音仍在进行则 `voice.stop()` 并 `onClose()` 收起胶囊;不在对话页时由既有 `GlobalHooksProvider` 存待填草稿并跳转 `/chat`。
- **HUD 口令栏转草稿**:`apps/desktop/src-tauri/shell/desktop-hud.html/js` 在口令输入框右侧新增「转草稿」按钮(`#command-draft`),支持 `Ctrl+Enter`;`currentDraftSource()` 优先取命令框已输入文字,否则取 `voiceTranscript` 或 `listening/connecting` 阶段字幕(不读 AI 回答字幕);复用 `desktop_hud_ask` 放进主窗对话框草稿,空内容只提示先输入/说话,成功清空并提示“已放进对话框草稿”,失败保留提示重试;新增 `?preview=draft` 真实预览态。
- **共用窄桥**:`apps/web/src/lib/desktop-hud-ask.ts` 新增 `HUD_ASK_EVENT` 常量与 `requestHudAskDraft(text)`(空串/无 window 返回 false,不派发),作为事件名与派发的单一来源;五语 `web/*.json` 补 `chat.realtimeVoiceToDraft`。
- **验证(2026-12-24 现读)**:`desktop-hud-ask.test.ts` **3 passed**、`realtime-voice-portal.test.tsx` **4 passed**;四文件 ESLint 通过;`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 与五语 JSON 解析通过;内置浏览器真实打开 `desktop-hud.html?preview=draft` 核对「转草稿」按钮和点击后“已放进对话框草稿”占位提示,截图 `hud-draft-before.png` / `hud-draft-after.png`。
- **复用说明**:复用既有 `ihui:hud-ask` → `appendHudAsk` 输入框草稿链与 Rust `desktop_hud_ask`;未新增 Tauri 命令/权限、未新增第二套输入框写入或自动发送逻辑。平台独占:Windows 桌面端 HUD(Web 胶囊按钮为 Web 端通用,普通浏览器无语音流时不显示转写入口)。

### 8.61 官方 Skydive 对齐第十批:实时语音会话内打字回合 + 主输入框草稿带入(平台独占:Web/Windows 桌面端实时语音)

沿官方对照表第 2 项继续缩小“同一会话文字与语音自由切换”差距,复用既有 VoiceStream 通道、`useRealtimeVoice` 状态机、服务端 `_run_turn` 与分句 TTS、输入区 paneId 匹配:

- **服务端文字帧**:`apps/ai-service/app/routers/voice_stream.py` 新增 `_MAX_TEXT_TURN_CHARS = 4000`;`_run_turn(pcm, pre=None, *, typed_text=None)` 在 `typed_text` 非空时跳过预转写与 STT,直接送引擎生成并走既有分句 TTS。WebSocket 主循环新增 `kind == "text"` 分支:未 `start` 报 `error(stage=text)`,去首尾空白后校验非空与 4000 字上限;旧语音回合进行中先 `await _cancel_turn()` → 发 `{"type":"interrupted","reason":"text"}` → 清 `pre_stt`/音频缓冲/静音计数 → 调度 `_run_turn(b"", None, typed_text=typed)`。
- **客户端协议**:`packages/api-client/src/endpoints/voice-stream.ts` 新增公开 `sendTextTurn(text: string): boolean`(空串/未连接返回 false,发送 `{type:'text', text:trimmed}`);原私有 `sendText` 改名 `sendJson`,协议注释补 text 帧。
- **Web hook**:`apps/web/src/hooks/use-realtime-voice.ts` 的 `RealtimeVoiceApi` 新增 `sendText: (text:string)=>boolean`;实现先查 `client.getStatus()==='open'`,再 `stopAllAudio()`、清 `speaking`/`speakingText`/`errorText`/`reply`,设 `transcript`,调 `client.sendTextTurn`,成功后置 `thinking`。
- **Web 胶囊打字行**:`apps/web/src/components/chat/realtime-voice-dialog.tsx` 在会话进行时显示键盘切换按钮(`data-testid="realtime-voice-type-toggle"`,五语 `chat.realtimeVoiceType`);展开第二行 `data-testid="realtime-voice-type-row"`:草稿带入按钮 `ClipboardPaste`(`data-testid="realtime-voice-draft-load"`)、输入框(Enter 发送,输入法组合中按 Enter 不误发)、发送按钮(`CornerDownLeft`,空文本或 connecting 禁用)。发送成功清空输入;无草稿时占位提示“输入框里还没有草稿”,不调用发送。
- **主输入框草稿窄桥**:新增 `apps/web/src/lib/realtime-voice-draft.ts` 导出 `VOICE_DRAFT_QUERY_EVENT='ihui:voice-draft-query'`、`VoiceDraftQueryDetail`、`requestVoiceDraft(paneId?)`(同步派发并取第一份非空 trim 后草稿,只读、不清空、不自动发送);`use-message-input-controller.tsx` 监听该事件,按既有 `matchesPaneEvent(detail?.paneId, paneId)` 门控,把当前输入框 `value.trim()` 回填给 `detail.onDraft`;`message-input.tsx` 经 `useOptionalPaneId()` 把 `paneId` 传给 `RealtimeVoiceButton` 再透传 `RealtimeVoiceDialog`。五语 `web/{zh-CN,zh-TW,en,ja,ko}.json` 各补 5 键。
- **验证(2026-12-24 现读)**:AI 服务 `tests/test_voice_stream_ws.py` **11 passed**(新增文字回合跳过 STT、文字打断旧语音回合、开始前/空文字/超长校验;因并发会话改坏 `tests/conftest.py`,用 `--noconftest -o addopts=""` 单文件运行,不声称整套 AI 测试通过);Web `realtime-voice-draft.test.ts` **3 passed** + `realtime-voice-portal.test.tsx` **7 passed**(合计 **10 passed**);api-client `tests/voice-stream-text.test.ts` **2 passed**;8 个改动/新 Web 文件 ESLint 退出码 0、Prettier 通过。内置浏览器真实打开本地隔离 Vite 组件预览台(真实组件/真实样式,仅用聆听态模拟与草稿响应模拟)核对展开打字行、带入草稿后发送清空,截图 `voice-capsule-type-empty.png` / `voice-capsule-type-draft.png`;未做真实麦克风端到端语音会话验收。
- **复用说明**:复用既有 `VoiceStreamClient` WebSocket、`useRealtimeVoice` 状态机、服务端 `_run_turn` 与分句 TTS、输入区 paneId 匹配与草稿状态;新增的只是 `sendTextTurn`/`sendText` 与 `realtime-voice-draft.ts` 窄桥,未新增 Tauri 命令/权限或 GUI 工具名。平台边界:实时语音流属 Web/Windows 桌面端,RN `VoicePanel.tsx` 只有三态 UI、无 `VoiceStreamClient`,不添加假按钮。

### 8.62 官方 Skydive 对齐第十一批:HUD 本地文字框接入实时语音文字回合(平台独占:Windows 桌面端 HUD + Web 实时语音)

沿官方对照表第 2 项“同一会话文字与语音自由切换”继续收口,复用既有 `desktop_hud_action` 通道、`useRealtimeVoice.sendText` 与 VoiceStream `text` 帧,不新增 Tauri 命令、权限或第二套语音协议:

- **HUD 入口与布局**:`apps/desktop/src-tauri/shell/desktop-hud.html/js` 在本地口令输入框右侧新增「发给语音」按钮(`#command-voice`,标题提示 `Shift+Enter`),仅在语音会话 `listening/thinking/speaking` 时可用(idle 隐藏、connecting/error 置灰);口令输入框 `maxlength` 从 48 放宽到 4000(与文字回合上限一致);口令栏展开时临时隐藏记录/统计/设置三枚按钮给输入框让出宽度,静音/口令开关/急停/收起保留。点击或 `Shift+Enter` 调用既有 `desktop_hud_action` 的 `voice-text:<原文>` 分支,成功清空输入框并提示“已发给语音助手，等它回应”,失败保留原文并提示重试;本地口令(回车执行)和转草稿(`Ctrl+Enter`)原行为不变;新增 `?preview=voice-text` 静态预览态。
- **Rust 窄桥**:`apps/desktop/src-tauri/src/desktop_hud_window.rs` 新增 `normalize_hud_voice_text`(去首尾空白、非空、上限 4000 字与 ai-service `_MAX_TEXT_TURN_CHARS` 对齐);`desktop_hud_action` 的 `voice-text:` 分支检查 `HUD_STATE.voice_state`:idle 报“语音会话未开始”、connecting 报“语音还在连接，稍后再发”、error 报“语音出了点问题，先重试连接”,其余状态只校验文本并向主窗 `emit("desktop-hud-voice-text", {text})`,不切主窗焦点、不自动发送别的内容。
- **Web 订阅**:`apps/web/src/lib/desktop-hud-voice.ts` 新增 `onDesktopHudVoiceText(handler)`,过滤空白后回传文本;`apps/web/src/hooks/use-realtime-voice.ts` 在 `start` 建立客户端后订阅该事件,回调复用 `sendText`(与胶囊打字同一个 VoiceStream 文字回合:停播、清空旧回复、写 `transcript`、`sendTextTurn`、进入 `thinking`),`stop`/卸载时注销监听,旧壳或普通浏览器静默降级。
- **验证(2026-12-24 现读)**:Web `desktop-hud-voice.test.ts` **3 passed**(新增“订阅 HUD 文字事件并过滤空白内容”) + `use-realtime-voice.test.ts` **13 passed**(新增“HUD 本地文字框发来的文字走同一 VoiceStream 文字回合”),合计 **16 passed**;4 个改动/新 Web 文件 ESLint 退出码 0、Prettier 已格式化;`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过。Rust `cargo test --lib desktop_hud_window::tests` 已编译通过,但本机测试可执行文件启动报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),因此不把 Rust 单测写成 passed。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=voice-text`(模拟聆听态,仅验证 HUD 页面与按钮交互)核对:输入“把三条要点整理成待办”显示「发给语音」,点击后清空输入框并显示“已发给语音助手（预览）”,截图 `hud-voice-text-before.png` / `hud-voice-text-after.png`;未做真实麦克风到语音服务端的端到端验收,不把隔离预览当端到端实拍。
cargo test --lib desktop_background_watch
- **复用说明**:复用既有 `desktop_hud_action` 窄桥、`onDesktopHud*` 事件订阅模式、`useRealtimeVoice.sendText`、VoiceStream `text` 帧与现有 HUD 按钮/面板布局;未新增 Tauri 命令/权限、未建第二套语音客户端或输入框写入逻辑。平台边界:Windows 桌面端 HUD 与主窗实时语音 hook(Web/桌面端共用),RN `VoicePanel.tsx` 无 `VoiceStreamClient`,不加假入口。

### 8.63 官方 Skydive 对齐第十二批:主输入框草稿一键发给语音并清空(平台独占:Web 实时语音胶囊 + 主输入框,桌面端共用)

沿官方对照表第 2 项“同一会话文字与语音自由切换”继续收口,把第十批“草稿带入语音输入行后还要再按一次发送、且不清空主输入框”两步操作合成一步。复用既有 `ihui:voice-draft-query` 只读草稿桥、`useRealtimeVoice.sendText` 与 VoiceStream `text` 帧,只新增迁走回执事件与快照一致性校验,不新增 Tauri 命令、权限或第二套草稿状态:

- **草稿迁走契约**:`apps/web/src/lib/realtime-voice-draft.ts` 新增 `VOICE_DRAFT_CONSUME_EVENT='ihui:voice-draft-consume'`、`VoiceDraftConsumeDetail`、`consumeVoiceDraft(paneId, expectedText)`(派发迁走事件并由窗格回执确认)与 `matchesVoiceDraftSnapshot(current, expected)`(trim 后非空且全等);原查询事件 `requestVoiceDraft` 保持只读不变。
- **主输入框监听**:`apps/web/src/components/chat/use-message-input-controller.tsx` 在同一草稿桥 effect 内监听迁走事件,按 `matchesPaneEvent` 匹配窗格、再用 `matchesVoiceDraftSnapshot(value, expectedText)` 核对用户期间没有改动草稿后才 `setValue('')`、回调 `onConsumed` 并 `requestAnimationFrame` 触发自适应高度;窗格不匹配或原文已变一律拒绝清空。
- **胶囊一键发送**:`apps/web/src/components/chat/realtime-voice-dialog.tsx` 把 `loadComposerDraft` 改为 `sendComposerDraft`:connecting 时拒绝并提示;先只读查询草稿,空草稿提示 `realtimeVoiceNoDraft`;调用 `voice.sendText(draft)` 失败时提示“没发出去，草稿还留在输入框里”且不迁走草稿;成功后才 `consumeVoiceDraft(paneId, draft)`、清空本地打字行并设置占位提示“已把主输入框草稿发给语音助手”。按钮 `data-testid` 改为 `realtime-voice-draft-send`,无障碍名称改为“把输入框草稿发给语音”,沿用既有灯泡/键帽按钮样式与五语 i18n(删除 `realtimeVoiceLoadDraft`,新增 `realtimeVoiceSendDraft`/`realtimeVoiceDraftSendFailed`/`realtimeVoiceDraftSent`)。
- **验证(2026-12-24 现读)**:因共享工作树被并发会话改脏且 i18n 工作树版本与 HEAD 不一致,本批在 `apps/web/.batch12-tmp` 以源码/五语快照 + 真实 `@ihui/ui-react` 跑隔离 Vitest:`realtime-voice-draft.test.ts` **6 passed** + `realtime-voice-portal.test.tsx` **8 passed**,合计 **14 passed**;覆盖迁走事件仅在窗格回执后成功、无确认/空原文拒绝、快照不一致拒绝、一键发送并清空主输入框、发送失败保留草稿并提示、无草稿提示。改动与新增的 5 个 Web/测试文件 ESLint 退出码 0。内置浏览器真实打开 `http://localhost:8898/batch12-preview/index.html` 隔离预览页(渲染真实 `RealtimeVoiceDialog` 组件与真实样式,只把语音连接替换为聆听态模拟、主输入框接到页面底部模拟输入框):展开文字输入行时草稿按钮为“把输入框草稿发给语音”,底部模拟输入框显示“把三条要点整理成待办 / 待发送”;点击后胶囊进入“我想想”并显示该草稿,主输入框清空、状态变“已迁走”;截图 `voice-draft-send-before.png` / `voice-draft-send-after.png`。未做真实麦克风到语音服务端的端到端验收,不把隔离预览当端到端实拍。
- **复用说明**:复用既有 `ihui:voice-draft-query` 草稿桥、`useMessageInputController` 的 `matchesPaneEvent`/`setValue` 与自适应高度逻辑、`useRealtimeVoice.sendText`、VoiceStream `text` 帧、既有胶囊按钮与五语 i18n 结构;新增仅为 `VOICE_DRAFT_CONSUME_EVENT` 迁走回执与 `matchesVoiceDraftSnapshot` 校验,未建第二套草稿状态、语音客户端或 Tauri 命令。平台边界:Web 实时语音胶囊与主输入框 hooks(Web/Windows 桌面端共用),RN `VoicePanel.tsx` 无 `VoiceStreamClient`,不加假入口。

### 8.64 官方 Skydive 对齐第十三批:Windows 等价 Cmd+D 语音/打字全局切换(平台独占:Windows 桌面端 HUD)

沿官方对照表第 2 项“同一会话文字与语音自由切换”继续收口,补齐官方 Mac `Cmd+D` 在 Windows 的等价固定键 `Ctrl+Alt+D`。复用既有 `desktop_hud_action` 窄桥、`desktop-hud-toggle-mute` 静音事件、`useRealtimeVoice` 静音链路与 VoiceStream `text` 帧,不新增 Tauri 命令、权限或第二套语音协议:

- **全局快捷键注册**:`apps/desktop/src-tauri/src/desktop_hud_window.rs` 新增 `DEFAULT_HUD_MODE_SHORTCUT = "Ctrl+Alt+D"`、`install_hud_mode_shortcut`、`toggle_hud_input_mode_from_shortcut` 与 `can_switch_input_mode`;`lib.rs` 启动时在 `install_initial_hud_shortcut` 之后注册固定模式键,失败只记日志不阻断启动。仅当 HUD 可见且语音态为 `listening/thinking/speaking` 时切换;`idle/connecting/error` 不响应,避免未开场时锁静音或抢焦点(第十五批已扩展为待命时可按同一快捷键打字开场,见 8.66;`connecting/error` 仍不响应)。
- **状态与焦点还原**:`HudState` 新增 `typing_mode` 与 `typing_prev_foreground`;进入打字模式前用 `GetForegroundWindow` 记录非 HUD 的前台窗口,置 `typing_mode=true`、`muted=true`,经 `desktop-hud-toggle-mute` 同步主窗并 `set_focus` 给 HUD;切回语音时清 `typing_mode`/`muted` 并用 `SetForegroundWindow` 把焦点还给进入前窗口。`desktop_hud_action` 新增 `typing:on`/`typing:off` 动作;手动点麦克风取消静音、`Esc`、再点口令按钮、收起协作条、语音态离开可收发文字回合状态或 `desktop_hud_voice_close` 都会退出打字模式。快照新增 `typingMode` 与 `hudModeShortcut`。
- **HUD 交互**:`apps/desktop/src-tauri/shell/desktop-hud.js/html` 在 `applySnapshot` 监听 `typingMode` 变化:变 true 时打开口令栏、输入框前缀由“口令”改“打字”、占位“打字说一句，回车发送”、聚焦输入框;回车不再走本地口令而直接调用既有 `sendVoiceText()`(`voice-text:` 窄桥到 VoiceStream 文字回合),发送成功保持文字框可继续输入;变 false 时收起文字框、保留未发送草稿并恢复默认占位。`btnCommand` 在打字模式下变为“退出打字模式”并同步 `aria-label`/`title`;原语音模式下的本地口令回车、`Shift+Enter` 发给语音、`Ctrl+Enter` 转草稿不变。新增 `?preview=typing` 静态预览态(第十五批另加 `?preview=typing-idle` 待命打字开场预览态)。
- **设置页与冲突保护**:`apps/desktop/src-tauri/shell/desktop-settings.html` 快捷键卡片新增固定项「切换语音 / 打字 `Ctrl+Alt+D`」及边界说明;`install_initial_hud_shortcut`/`apply_hud_shortcut` 增加 `ensure_not_reserved_mode_shortcut`,拒绝把协作条显示/收起键改成 `Ctrl+Alt+D`,避免两个全局快捷键互抢注册。
- **验证(2026-12-24 现读)**:`cargo test --lib desktop_hud_window::tests --no-run` 在 MSVC 环境**编译通过**(新增“仅语音态 listening/thinking/speaking 允许切换打字模式并同步静音/解除静音”“Ctrl+Alt+D 不可被协作条改键复用”两条单测);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),因此不写成 Rust 单测 passed。`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 与 `desktop-settings.js` 通过;相关 Web 回归 `desktop-hud-voice.test.ts` **3 passed** + `use-realtime-voice.test.ts` **13 passed**,合计 **16 passed**。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=typing` 与 `desktop-settings.html?preview=1` 截图 `hud-typing-mode.png`、`desktop-settings-mode-shortcut.png`。该 HUD 预览为静态聆听态模拟,不是真实 Tauri 全局快捷键/真实语音服务端到端验收。
- **复用说明**:复用既有 `desktop_hud_action` 窄桥、`desktop-hud-toggle-mute` 静音事件、`useRealtimeVoice` 静音逻辑、`desktop-hud-voice-text` 与 VoiceStream `text` 帧、HUD 口令栏和设置页快捷键卡片;新增仅为固定模式快捷键注册、打字模式状态、前台窗口还原与两个纯函数单测,未新增 Tauri 命令/权限、第二套输入框或第二套语音协议。平台边界:Windows 桌面端 HUD(主窗静音链路为 Web/桌面端共用)。

### 8.65 官方 Skydive 对齐第十四批:双击 Esc 急停对齐 1 秒并修复计时重臂(平台独占:Windows 桌面端)

沿官方对照表第 7 项“停止:连按两次 Esc”对齐官方帮助的“1 秒内连按两次”,同时修复旧实现的一个真实安全缺陷。复用既有 `desktop_computer.rs` 守护线程、`desktop-computer-state` 事件与设置页快捷键卡片,不新增 Tauri 命令、权限或第二套急停通道:

- **旧缺陷**:`DOUBLE_ESC_WINDOW` 为 700ms,且守护线程只在 `last_press` 为空时记录第一次按下;首次 Esc 一旦超过窗口,`last_press` 仍保留旧时间,之后每次按下都因 `t.elapsed() > DOUBLE_ESC_WINDOW` 被忽略,双击急停会长期失效,只能等状态重置。
- **修复**:`DOUBLE_ESC_WINDOW` 改为 `Duration::from_millis(1000)`;抽出纯函数 `note_double_escape_press(last_press, now)`:窗口内第二次按下返回 true 并清空 `last_press`;超过窗口则把这次按下作为新的第一次写回，后续 1 秒内再按即可触发。守护线程改调该纯函数,继续遵循“30 秒内有 AI 活动才生效”与“AI 注入 Esc 不误停”边界。
- **文案**:`apps/desktop/src-tauri/shell/desktop-settings.html` 快捷键卡片文案改为「1 秒内连按两次立即急停」。
- **验证(2026-12-24 现读)**:`cargo test --lib desktop_computer::tests --no-run` 在 MSVC 环境**编译通过**(新增“双击 Esc 在一秒窗内触发且过期后重新计时”单测,覆盖 1001ms 过期后重臂、恰好 1000ms 触发);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),不写成 Rust 单测 passed。内置浏览器真实打开本地静态服务托管的 `desktop-settings.html?preview=1`,核对快捷键卡片显示「1 秒内连按两次立即急停 Esc Esc」且布局未挤压,截图 `desktop-settings-esc-window.png`。未做真实 Tauri 守护线程按键端到端验收。
- **复用说明**:复用既有 `desktop_computer.rs` 后台守护线程、`desktop-computer-state` 事件与设置页快捷键卡片;新增仅为 1 个内部纯函数、常量窗口调整和 1 条单测,未新增 Tauri 命令/权限、配置字段或第二套停止链路。平台独占:Windows 桌面端。

### 8.66 官方 Skydive 对齐第十五批:待命打字开场直接发给主助手(平台独占:Windows 桌面端 HUD + Web/桌面端草稿通道)

沿官方“Windows/Mac 可以直接用打字请求开场”口径,把第十三批的 `Ctrl+Alt+D` 从“语音会话内切换”扩展到“待命时直接打字开场”。复用既有 `desktop_hud_ask` 窄桥、`desktop-hud-ask` 事件、`sessionStorage` 暂存、`useChatStore` 的 `draftInput+draftAutoSend` 自动发送 effect 与 HUD 口令栏,不新增 Tauri 命令、权限或第二套发送协议:

- **待命打字状态**:`desktop_hud_window.rs` 新增 `can_open_typing_mode`(允许 `idle` 与语音活跃 `listening/thinking/speaking`,不允许 `connecting/error`);`toggle_typing_mode_in_state` 与 `set_hud_typing_mode` 在待命时只置 `typing_mode=true`、不静音、不发静音事件、置 `auto_hide_when_idle=false`,语音活跃时仍按原逻辑静音并同步主窗;重复上报 `idle` 保留待命打字框,`mark_computer_activity` 与半秒巡检也不会在打字开场期间自动收起 HUD;退出时还原进入前的前台窗口。
- **HUD 发送**:`desktop-hud.js` 在 `applySnapshot` 区分“语音内打字模式”和“待命打字开场”(`typingMode && !voiceActive`):待命时前缀仍为“打字”,占位“打字说一句，回车发给主助手”,状态文字“打字开场 / 输入任务回车发给主助手，Ctrl+Alt+D 收起”;回车调用新增 `sendIdleTyping()`,经 `desktop_hud_ask({text, autoSend:true})` 提交。Rust `desktop_hud_ask` 新增可选 `auto_send` 参数,`autoSend=true` 时清掉待命打字状态、取消自动收起、聚焦主窗并发送带 `autoSend` 的 `desktop-hud-ask` 事件,随后隐藏 HUD;普通 `autoSend=false`/缺省行为不变,仍只转草稿。
- **主窗通道**:`web-work-panel.tsx` 把 `desktop-hud-ask` 的 `autoSend` 透传到站内 `ihui:hud-ask` 事件;`global-hooks-provider.tsx` 在非 `/chat` 路由把文本与 `autoSend` 一起暂存到 `sessionStorage` 并跳转;`desktop-hud-ask.ts` 新增 `HUD_ASK_PENDING_AUTO_KEY`、`storePendingHudAsk(text, autoSend)` 与 `takePendingHudAskRequest()`;`use-message-input-controller.tsx` 收到 `autoSend=true` 时调用既有 `chatStore.setState({ draftInput, draftAutoSend: true })`,由既有自动发送 effect 提交,发送失败仍按既有逻辑回填草稿;默认 HUD 口令与语音转写仍只追加草稿不自动发送。
- **文案与预览**:`desktop-settings.html` 快捷键说明补充“协作条待命时按一下就能直接打字开场，回车把任务发给主助手”;`desktop-hud.js` 新增 `?preview=typing-idle` 静态模拟态(已加入 `previewMode` 判定),可真实在浏览器里输入文字按回车核对预览结果。
- **验证(2026-12-24 现读)**:`cargo test --lib desktop_hud_window::tests --no-run` 在 MSVC 环境**编译通过**(新增待命允许打字开场、不静音、不挂自动收起以及待命打字时电脑活动不收起的断言);本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),不写成 Rust 单测 passed。`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 通过;隔离 Vitest 运行 `desktop-hud-ask.test.ts` **4 passed**。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=typing-idle`,输入「帮我整理桌面上的文件」按回车后页面显示「已发给主助手（预览）」,截图 `hud-typing-idle-before.png` / `hud-typing-idle-after.png`;打开 `desktop-settings.html?preview=1` 核对新说明已渲染。该 HUD 预览为静态页面模拟,未做真实 Tauri 全局快捷键与主窗自动发送的端到端验收。
- **复用说明**:复用既有 `desktop_hud_ask` 窄桥、`desktop-hud-ask` 事件、`sessionStorage` 暂存、`draftInput+draftAutoSend` 自动发送 effect、`submitAndDismissLinkPreview` 与 HUD 口令栏;新增仅为待命打字判定、`autoSend` 参数/透传字段、`takePendingHudAskRequest` 读取函数和 `?preview=typing-idle` 预览态,未新增 Tauri 命令/权限、第二套输入框或第二套发送协议。平台边界:待命打字开场为 Windows 桌面端;主窗透传与草稿自动发送为 Web/桌面端共用。

### 8.67 官方 Skydive 对齐第十六批:语音连续多轮与思考中直接改口(平台独占:Windows 桌面端 HUD + 实时语音链路)

沿官方“你可以在它工作时给出新指令(语音或文字)”与同一会话连续对话口径,修复实时语音流 `voice_stream.py` 的状态机缺陷,并补上“AI 还在思考、尚未出声时用户再开口就能改口”。复用既有 VoiceStream 协议帧(`stt` / `final` / `interrupted` / `turn_end`)、既有能量 VAD 阈值 `VOICED_RMS_THRESHOLD`、节奏常量 `FRAME_HOP_MS` / `MIN_VOICED_MS` / `SEGMENT_TAIL_SILENCE_MS`、`use-realtime-voice.ts` 客户端局部打断与 HUD 状态快照,不新增协议帧类型、Tauri 命令或第二套语音通道:

- **旧缺陷(第一轮之后再说没反应)**:自动断句分支原来只在 `turn is None` 时提交,但首轮 `_run_turn` 任务自然结束后 `turn` 仍指向已完成的 Task 对象,没有清回 `None`;结果首轮之后的静音帧永远过不了 `turn is None`,`autoCommit=true` 的麦克风连续对话第二轮起不再自动开新回合。修复:每收到音频帧先把 `turn.done()` 的旧任务清成 `None` 并重置回合标志;`_run_turn` 内任何音频下发前记录 `turn_audio_started`(含等待填充音),开始新回合/手动 commit/文字回合/interrupt 时统一清零 `turn_audio_started` 与 `barge_voiced_ms`。
- **思考中改口**:当 `turn` 正在运行且 `turn_audio_started=false`(模型还没出任何声音,也没有回声问题)时,连续有声帧累计到 `MIN_VOICED_MS`(300ms)就取消旧回合,向客户端发 `{"type":"interrupted","reason":"barge_in"}` 并清掉边说边转写的旧任务;已缓冲的新发言保留,后面照常靠静音断句(570ms)开新回合。本轮一旦开始出声(`turn_audio_started=true`),服务端不再抢判,仍由客户端 `use-realtime-voice.ts` 的本地打断逻辑发 `interrupt` 并清空旧缓冲,避免把扬声器回声当成用户改口。
- **HUD/胶囊文案**:`desktop-hud.js` 思考态副标题改为「可直接改口 · 你说：…」(无字幕时为「正在想 · 直接开口可以改口」)并新增 `?preview=barge-in` 静态预览态(已加入 `previewMode` 判定);`packages/i18n/messages/web` 五种语言(`zh-CN` / `zh-TW` / `en` / `ja` / `ko`)的 `realtimeVoiceHintThinking` 同步改成提示“还在想,直接开口就能改口”,不新增文案键。
- **验证(2026-12-24 现读)**:隔离覆盖目录跑 `apps/ai-service/.venv/Scripts/python.exe -m pytest tests/test_voice_stream_ws.py --noconftest -o addopts="" -q` → **13 passed**(原 11 条 + 新增 2 条);连同既有 `tests/test_voice_barge_in.py` 合并跑为 **28 passed**。`test_auto_commit_runs_second_voice_turn_without_manual_commit` 两轮全程不发手动 `commit`,断言两轮 `stt` 与第二轮 `final` 都到达;`test_thinking_barge_in_cancels_reply_and_uses_new_speech` 首轮模型故意等 10 秒且不发音频,3 帧人声后收到 `interrupted(reason=barge_in)` 且新话拿到新回复,旧回合的迟到回复不出现。改前探针实测首轮结束后第二轮无任何事件返回。`node --check desktop-hud.js` 通过;五语言 JSON 解析通过;`py_compile` 通过。内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=barge-in`,核对思考态可见副标题为「可直接改口 · 你说：等等，先别发，改成只整理三行」(窄条按既有省略规则截断尾字,关键提示“可直接改口”在可见首位),截图 `hud-barge-in.png`。该预览为静态页面模拟,未做真实麦克风到语音服务端的端到端验收。
- **复用说明**:复用既有 VoiceStream 文本帧与 `interrupted` 帧、`voice_barge_in` 单一常量、`use-realtime-voice` 现有局部打断、HUD 状态快照与 `realtimeVoiceHintThinking` 文案键;新增仅为 `turn` 完成态回收、`turn_audio_started`/`barge_voiced_ms` 两个状态量、思考阶段服务端打断分支、两条协议测试和 `?preview=barge-in` 预览态,未新增 Tauri 命令/权限、协议帧类型或第二套语音/输入通道。平台边界:服务端语音流与 Web 语音胶囊为 Web/桌面端共用;HUD 预览为 Windows 桌面端。

### 8.68 官方 Skydive 对齐第十七批:HUD 暂停/接管态按回车恢复(平台独占:Windows 桌面端 HUD)

沿官方帮助“移动鼠标或打字可让 Skydive 暂停……按 Return 可恢复”的口径,在现有 HUD 协作条上补上暂停/接管后的键盘恢复入口。此前 HUD 提示只让用户点「恢复」或说“继续”,使用真键盘时按回车没有反应;本批不新增恢复通道,让键盘回车复用既有 `desktop_hud_action("resume")` 动作,与「恢复」按钮、侧栏菜单恢复、`session_resume` 走同一份状态机:

- **键盘恢复入口**:`apps/desktop/src-tauri/shell/desktop-hud.js` 新增文档级 `keydown` 监听,只在当前阶段为 `stopped`(已急停)或 `takeover`(你已接管)时生效;回车后调用既有 `fireAction('resume')`,不新增 Tauri 命令、权限或恢复接口。
- **防误触边界**:输入框 / 文本域 / 下拉框 / 按钮 / 链接聚焦时跳过,交给控件默认行为;命令栏打开(`hud.dataset.command === 'open'`)或打字模式(`lastTypingMode`)时不抢回车,中文输入法组字(`isComposing`)、长按重复(`repeat`)与带 Ctrl/Alt/Meta/Shift 修饰键时不触发,避免把输入、打字发送或组合键误当成恢复。
- **文案对齐**:HUD 已急停且语音仍在听时副标题改为「电脑控制已停 · 按回车恢复」;语音未开时改为「按回车或点「恢复」继续 · 也可以说“继续”」;接管态改为「AI 已暂停，按回车或点「恢复」继续」。
- **静态预览**:新增 `?preview=paused` 纳入 `previewMode`,展示“已急停 / 电脑控制已停 · 按回车恢复 / 恢复按钮”;预览态下 `fireAction('resume')` 只切换静态快照(显示“我在听 / 你说：继续刚才的任务”),用于真实浏览器核对布局与按键接线,不代表真实 Tauri 任务状态。
- **验证(2026-12-24 现读)**:`node --check apps/desktop/src-tauri/shell/desktop-hud.js` 退出码 0;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=paused`——先向临时输入框派发回车,页面仍保持「已急停」(不会误恢复);清除焦点后在文档主体按回车,AX 状态从「已急停 / 电脑控制已停 · 按回车恢复」变为「我在听 / 你说：继续刚才的任务」,恢复按钮消失并出现「立即急停」;截图为 `hud-paused-before.png` / `hud-paused-after.png`。该预览为静态页面模拟态,未做真实 Tauri HUD 窗口聚焦与真实急停/接管状态的端到端验收。
- **复用说明**:复用既有 `desktop_hud_action("resume")`、`fireAction`、`currentPhase` 状态机与 HUD 暂停/接管提示布局,新增的只是文档级回车监听、两条提示文案与 `?preview=paused` 预览态;未新增 Tauri 命令/权限、配置字段、快捷键注册或第二套恢复逻辑。平台独占:Windows 桌面端 HUD。

### 8.69 官方 Skydive 对齐第十八批:多屏看屏默认跟随前台窗口所在屏幕(平台独占:Windows 桌面端)

官方帮助未展开多屏选屏细节;本批按“用户正在看的屏幕就是前台窗口所在那块”补齐多屏连续性,让未指定 `displayIndex` 的截屏不再固定抓主屏。显式指定 `displayIndex` 的调用保持原语义,`move_window` 等窗口操作仍走 `select_display(None)` 的主屏语义,不互相影响:

- **原生截屏选屏**:`apps/desktop/src-tauri/src/desktop_computer.rs` 新增 `foreground_window_rect`(复用既有 `external_foreground_hwnd` 与已导入的 `GetWindowRect`/`IsIconic`;HUD/设置窗在前台时沿用最近一次外部前台窗口,最小化或拿不到宽高时返回 `None`)、`monitor_index_containing_window`(从既有 `monitor_index_for_window` 抽出,窗口中心未落在任何显示器时返回 `None`,后者继续回落主屏/第一台)与 `select_screenshot_display`:显式 `displayIndex` 按序号,不填时优先取前台窗口中心所在显示器,没有前台窗口或窗口离屏时回落主屏。`capture_screenshot_value` 改用该函数,仍把实际选中的 `display.index` 传给 `capture_frame(Some(...))`。
- **回执与变化帧**:截屏回执新增 `displaySelection` 字段(`foreground` / `explicit` / `primary`),`display`/`displayIndex` 仍是实际截中的那台;变化帧缓存键 `screenshot_frame_key` 改为带实际选中的显示器序号,避免多屏自动跟随切换显示器时 `changedOnly` 误用上一块屏的帧签名;时间线默认目标摘要由“主屏”改为“前台窗口屏幕”。
- **本地回退与协议**:`apps/ai-service/app/services/local_computer.py` 新增 `_foreground_window_rect`(Win32 `GetForegroundWindow`/`GetWindowRect`/`IsIconic`)与 `_select_local_monitor`(mss 第 0 项是全部屏幕并集,真实显示器从第 1 项开始;不填 `displayIndex` 时按窗口中心匹配显示器,否则回落序号 0,显式越界仍报 `BAD_PARAMS`),截屏回执同步带 `displaySelection`。`desktop_observe`、`computer_screenshot_screen`、`desktop_act` 单步与 `steps` 的 `displayIndex` 描述以及 `desktop_fast_plan.py` 快判提示同步改为“不填自动跟随前台窗口所在屏幕,找不到或离屏看主屏”,并去掉 `computer_screenshot_screen` 的 `default: 0`。
- **设置页说明**:`apps/desktop/src-tauri/shell/desktop-settings.html` 在“协作条位置”与“自定义长期指令”之间新增“看屏范围”信息卡,说明不指定屏幕时自动跟随前台窗口所在屏幕、找不到或离屏回落主屏、需要看另一块屏时在指令里指定第几块屏幕;不改任何设置字段或保存逻辑。
- **验证(2026-12-24 现读)**:隔离目录用 MSVC 2022 BuildTools 执行 `cargo test --lib desktop_computer::tests --no-run` **编译通过**(含新增用例“截屏默认跟随前台窗口所在显示器_显式序号与离屏回落主屏”及更新后的时间线断言);`rustfmt --edition 2021 --emit stdout` 解析退出码 0;本机测试可执行文件启动仍报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点环境问题,非用例断言失败),不写成 Rust 单测 passed。隔离目录运行 `pytest --noconftest -o addopts="" -q tests/test_local_computer_display_follow.py tests/test_desktop_observe_controls.py tests/test_desktop_fast_plan.py tests/test_desktop_session_tools.py` → **33 passed**(其中本批新增 3 条);`py_compile` 通过;`tests/test_local_computer.py` 3 条旧用例因当前 HEAD 已无 `mcp_server._computer_local_fallback` 而失败(基线既有,与本次改动无关)。内置浏览器真实打开本地静态服务托管的 `desktop-settings.html?preview=1`,AX 核对“看屏范围”标题、副标题与说明文案,截图 `desktop-settings-display-follow.png`;静态预览只验证页面布局与文案,未做真实多显示器硬件上的 Tauri 截屏端到端验收。
- **复用说明**:复用既有 `external_foreground_hwnd`、`GetWindowRect`/`IsIconic`、`select_display`、`monitor_index_for_window`、`screenshot_meta`/`attach_meta`、变化帧缓存、时间线摘要与 `local_computer` 的 mss 回退;本轮新增仅为同一模块内的 `foreground_window_rect`/`monitor_index_containing_window`/`select_screenshot_display`/`screenshot_frame_key`、Python `_foreground_window_rect`/`_select_local_monitor`、接口描述与设置页信息卡,未新增 Tauri 命令/权限、工具名、配置字段或第二套截屏通道。平台独占:Windows 桌面端 Tauri 与本地 Python 回退;Web/RN 仅共享 MCP 描述变化。

### 8.70 官方 Skydive 对齐第十九批:实时语音直接驱动桌面操作(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 的帮助文档描述“一边看屏幕一边说话动手”;本批先补最小可用的一步:语音回合不再是纯文本聊天,在命中桌面口令或询问当前屏幕时,先读一次前台窗口标题、应用名与可见控件摘要,桌面指令直接交给既有 `desktop_act(goal=...)` 快判规划、原生安全门与本机确认执行。本批不新建动作通道、工具名或 Tauri 命令,也不把截图 base64 塞给文本语音模型:

- **单一前台窗口读取出口**:`apps/ai-service/app/services/mcp_server.py` 新增 `_tool_desktop_active_window_snapshot(include_controls, include_windows, timeout)`,内部仍调既有 `_tool_agent_control("computer", "active_window", ...)` 并解析 `result.data`;`_tool_desktop_observe` 改为调用该 helper,参数透传与原回执字段 `activeWindow`/`activeWindowError` 保持不变。实时语音只读 `active_window`,刻意不调 `_tool_desktop_observe` 的截屏链路,避免与主智能体争抢有界图片暂存并多花截屏开销。
- **语音桌面桥**:新增 `apps/ai-service/app/services/voice_desktop_actions.py`,提供四段纯函数与两个绑定主体的调用:① `looks_like_desktop_command` 用口语桌面动词与显式提问词做保守启发式,过滤“怎么/如何/为什么/步骤是什么/？”等知识问答,但保留“能帮我打开记事本吗”这类客气祈使句;② `needs_screen_context` 只在桌面指令或明确指代当前屏幕/窗口/按钮/控件时触发读屏,普通闲聊不多付延迟;③ `summarize_active_window` 输出有界摘要(标题、应用名、最多 12 个去重可见控件及 `click_index` 序号,总长 700 字),遇到含“隐私/拦截/密码”的 `controlsError` 只回“当前窗口受隐私保护,不能读取窗口内容和控件”,不泄露标题、应用名或控件;④ `speak_desktop_result` 把成功回执的 `steps` 折成口语播报(最多念前 3 步、超出加“等共 N 步”),`keyboard_type` 只说“输入了文字”,不朗读输入内容;`desktop_failure_reply` 把错误码映射成人话并隐藏英文技术报错。`read_screen_context(user_id)` 在 `security_principal_scope` 内 2.6 秒总超时读取前台窗口,离线/超时/异常返回空串;`run_desktop_goal(goal, user_id, observation)` 绑定主体调用既有 `_tool_desktop_act({"goal": ..., "observation": ...})`,得到 `NOT_DESKTOP_GOAL` 返回 `None` 回落普通聊天,其它失败播报人话原因,取消信号原样抛出。
- **语音回合接线**:`apps/ai-service/app/routers/voice_stream.py` 新增 `_voice_turn_stream` 取代 `_run_turn` 里的直接调用:按需读一次前台窗口摘要,像桌面指令时先走 `run_desktop_goal`,成功/失败都直接把口语结果作为本轮回复走既有分句 TTS/打断/`turn_end` 协议;不是桌面指令则把只读屏幕摘要作为当前轮上下文包在用户原话前交给普通聊天(历史仍只存用户原话),闲聊保持原 4 参数 `_direct_stream` 调用以兼容旧测试夹具。长期指令、第一句抢占、填充音、取消与连续多轮逻辑全部复用既有 `_run_turn`,未改 VoiceStream 帧格式与 Rust 端协议。
- **HUD 预览与真实状态**:`apps/desktop/src-tauri/shell/desktop-hud.js` 只新增 `?preview=voice-action` 静态预览快照(思考态字幕 + 既有 `computer.active/inFlight/focusWindow` 字段),用于真实内置浏览器核对“正在操作电脑 / 记事本 · 打开应用 记事本”的既有阶段展示;真实运行时桌面动作仍由 Rust `desktop_computer` 广播 `desktop-computer-state`,HUD `derivePhase` 早已优先显示操作中状态,本批不新增协议帧。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **23 passed**(覆盖正反启发式、屏幕上下文正反例、隐私屏蔽、口语播报不念输入文字、错误码话术、主体绑定与观察透传、快判返回 `NOT_DESKTOP_GOAL` 回落、取消传播、画面读取失败返回空串、WS 文字回合桌面动作/屏幕问答/闲聊 4 参兼容/回落聊天/失败话术);既有相关回归 `test_voice_stream_ws.py`、`test_voice_custom_instructions.py`、`test_desktop_observe_controls.py`、`test_desktop_fast_plan.py`、`test_desktop_session_tools.py`、`test_desktop_plan_steps.py` 合计 **53 passed**;`py_compile` 与 `node --check desktop-hud.js` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=voice-action` 核对 HUD 操作中文案并截图 `hud-voice-action.png`。
- **复用说明**:复用既有 `_tool_agent_control("computer", "active_window")`、`_tool_desktop_act(goal)` → `desktop_fast_plan.stream_desktop_plan` 流式快判 → `_validate_desktop_plan` → 原生安全门/本机确认整条链、`security_principal_scope` 主体上下文、`_run_turn` 的 TTS/打断/`turn_end` 流水线、HUD 既有 `derivePhase` 与 `computer` 快照字段;新增仅为同一 `mcp_server` 内的 `_tool_desktop_active_window_snapshot` 抽取、一个语音桥模块、`voice_stream` 的回合包装和 HUD 静态预览分支,未新增桌面动作、工具名、Tauri 命令/权限、帧类型或第二套看屏/执行通道。**边界**:当前是按需读取前台窗口文本摘要,不是官方那种持续视频流/后台常驻看屏;语音口令仍是一次性交给既有快判执行,不支持执行途中边做边逐步改口;未做真实 Tauri 桌面 + 真实麦克风到服务端的端到端验收,预览截图只是 HUD 静态页面模拟态。

### 8.71 官方 Skydive 对齐第二十批:语音会话复用屏幕摘要与连续桌面口令(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 的“一边看屏一边连续说”在同一场会话里会反复追问或改口令;第十九批每轮语音都要重新读一次前台窗口,而且“点确定/点它”这类没有桌面动词的短口令进不了旧启发式。本批只做**会话级按需复用**与**连续短口令**,不新增后台轮询、截屏或视频流:

- **4 秒会话级短缓存**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `ScreenContextCache(ttl_s=4.0, clock=time.monotonic)`,只在内存保存最近一次前台窗口摘要与时间戳,`get()` 过期或空串自动返回空,`set("")`/`clear()` 立即清空;新增 `resolve_screen_context(text, user_id, cache=None, force=False)`,仍先经 `needs_screen_context` 判断,缓存新鲜时直接返回摘要不调 UIA 读取,过期、被清空或 `force=True` 时才走既有 `read_screen_context`;读取失败返回空串时同步清掉旧摘要,避免拿过期控件乱点。缓存不落盘、不跨连接共享。
- **语音连接局部生命周期**:`apps/ai-service/app/routers/voice_stream.py` 在 `voice_stream_ws` 建连接时新建一个 `ScreenContextCache`,传给 `_voice_turn_stream(..., screen_cache=None)`,连接关闭随局部变量释放,不引入全局字典、不改 VoiceStream 帧协议、TTS 分句、打断或 `turn_end`。同一连接内先说“我屏幕上现在是什么窗口”再看下一轮“点确定”,4 秒内复用上一轮摘要少读一次 UIA;一旦桌面动作返回非空结果(成功或失败)立即清空缓存,下一轮重新读取最新窗口状态;普通闲聊不读屏也不动缓存。
- **连续短口令**:`looks_like_desktop_command(text, screen_context="")` 保持旧单参调用兼容,在原桌面动词之外识别“点/点一下/点击/按/按一下/选/选择 + 目标”,并剥掉“然后/接着/最后/再/先”等连接词与“请/帮我”等礼貌前缀;常见确定性按钮(确定/取消/关闭/打开/保存/提交/发送/下一步/完成/返回/重试等)直接命中;代词或序数(它/这个/那个/第一个/第二个)必须有非空屏幕摘要才算,并交给既有快判安全门;其它目标(如“提交订单”)只在摘要“可见控件”段确实出现对应控件名(`「目标`)时才算,只在窗口标题里出现不算,因此“点外卖”仍是普通聊天,不会被误当点按钮。`needs_screen_context` 同口径提前识别“点确定/点它/选第二个”等仍先读一次屏,保证口令能拿到最新控件摘要。
- **HUD 预览**:`apps/desktop/src-tauri/shell/desktop-hud.js` 只新增 `?preview=voice-followup` 静态预览快照(思考态字幕“再点一下确定” + 既有 `computer.inFlight/focusWindow/lastAction` 字段),复用既有 `derivePhase` 展示“正在操作电脑 / 记事本 · 点击控件 确定”;真实运行时仍只消费 Rust 广播的 `desktop-computer-state`,不新增协议帧或状态字段。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **28 passed**(本批新增 5 条:连续短口令正反例与“点外卖”不误判、缓存 TTL/清除、`resolve_screen_context` 命中/清空/过期/闲聊不读屏、读取失败清旧缓存、WS 同连接三轮“看屏→点确定→再点取消”验证第二轮复用缓存且动作后重读);既有语音/桌面回归六文件(`test_voice_stream_ws.py`、`test_voice_custom_instructions.py`、`test_desktop_observe_controls.py`、`test_desktop_fast_plan.py`、`test_desktop_session_tools.py`、`test_desktop_plan_steps.py`)合计 **53 passed**;`py_compile` 与 `node --check desktop-hud.js` 通过;`node scripts/check-desktop-computer-actions-parity.mjs` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=voice-followup` 核对并截图 `hud-voice-followup.png`。
- **复用说明**:复用既有 `read_screen_context`(`active_window` 原生桥与 `security_principal_scope` 2.6 秒超时)、`needs_screen_context`、`run_desktop_goal` → `desktop_act(goal)` 流式快判/安全门/本机确认整条链、`_voice_turn_stream` 的 TTS/打断/`turn_end` 流水线、HUD 既有 `derivePhase` 与 `computer` 快照字段;新增仅为同模块内的 `ScreenContextCache`/`resolve_screen_context`、口令辅助函数、每连接局部缓存变量、5 条测试与 HUD 静态预览分支,未新增桌面动作、工具名、Tauri 命令/权限、帧类型、后台看屏任务或第二套执行通道。**边界**:仍是同一语音连接内 4 秒按需复用上一轮前台窗口文本摘要,不是常驻看屏/持续视频流,不支持执行途中边做边逐步改口,也没有多屏同时理解;未做真实 Tauri 桌面 + 真实麦克风到服务端的端到端验收,预览截图只是 HUD 静态模拟态。

### 8.72 官方 Skydive 对齐第二十一批:语音急停/继续与执行中打断自动急停(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 支持执行中打断、停止后继续;前二十批语音回合虽能被新话取消,但取消时不会给桌面安全内核补发急停,语音/文字路径也没有“停/继续”短口令。本批复用既有 `session_status` / `session_stop` / `session_resume` 三个桌面会话工具补上这两处缺口:

- **短口令单一出口**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `desktop_control_command`,只认短句式“停/停下/停一下/停止/停止操作/停手/别动/别动了/急停/暂停/stop”等急停词与“继续/恢复/继续操作/继续执行/恢复操作/恢复桌面操控/接着来/resume/continue”等恢复词,先剥礼貌前缀与句末标点,长度上限 24 字;“点停止”“停止播放”“继续写文章”等仍走点按钮或普通聊天,不抢语义。
- **语音直接急停/恢复**:`run_desktop_control` 在 `security_principal_scope` 内调用既有 `_TOOL_HANDLERS` 的 `session_status`(1.2 秒短门控):命中“停”时,已急停/接管回“已经停手了”,当前没在操作电脑回“现在没有在操作电脑，不用停”,确有 `active/inFlight/awaiting` 才调用既有 `session_stop` 并回“好了，已经停手了；弄完说“继续””;命中“继续”时只在 `stopped` 或 `userTaken` 为真才调用既有 `session_resume`(原生本机确认仍保留,不能由模型自行清掉急停或接管态),确认成功回“好了，继续操作电脑”,拒绝/超时走既有 `USER_DECLINED`/`CONFIRM_TIMEOUT` 人话;电脑没暂停时“继续”原样回落普通聊天,不劫持日常对话。
- **执行中打断自动急停**:`voice_stream.py` 的 `_voice_turn_stream` 先判控制口令再读屏;桌面目标路径 `await run_desktop_goal` 被新话改口(思考阶段 300ms 人声)、新文字帧或 `interrupt` 取消时,先清空屏幕摘要缓存,再用 2 秒有界 `asyncio.shield` 调 `stop_desktop_session_after_interrupt` 复用 `session_stop` 补一次急停,随后原样抛出取消信号让新回合立刻开始;下一轮说“继续”会走 `session_resume` 并弹本机确认。仍是硬停/确认恢复,不是官方同一次动作流内无缝改计划。
- **HUD 文案**:`apps/desktop/src-tauri/shell/desktop-hud.js` 只改既有 `copyFor` 的急停/接管文案:语音会话进行时提示“已停 · 说“继续”或按回车”与“已暂停 · 说“继续”或按回车”(复用既有 580 宽协作条并核对不截断);不新增预览参数、状态字段或协议帧。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **35 passed**(本批新增 7 条:短口令正反例、活动时急停→继续、未操作与未暂停/用户拒绝恢复、状态读取失败人话、`_voice_turn_stream` 取消时自动急停并清缓存、WS 同连接“停→继续”走既有会话工具、WS 未暂停时“继续”回落聊天);既有语音/桌面回归六文件合计 **53 passed**;`py_compile` 与 `node --check desktop-hud.js` 通过;桌面动作契约守门 20 项/10 动作通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=paused` 核对并截图 `hud-voice-stopped.png`。
- **复用说明**:复用既有 `_TOOL_HANDLERS` 的 `session_status`/`session_stop`/`session_resume`(内部仍走 `_tool_agent_control("computer", ...)` 与本机确认)、`security_principal_scope`、`desktop_failure_reply` 错误话术、`ScreenContextCache.clear`、`_voice_turn_stream` 回合流水线与 HUD 既有 `copyFor`;HUD 本地口令仍由既有 Rust 解析执行,本批只给服务端语音/文字回合补短口令入口,两侧最终都调用同一安全内核动作。新增仅为同模块控制口令与取消清理函数、`_voice_turn_stream` 分支、7 条测试与两处 HUD 文案,未新增桌面动作、工具名、Tauri 命令/权限、帧类型或第二套安全内核。**边界**:仍是硬停/本机确认恢复,不能在同一次桌面动作流中无感改道;未做真实 Tauri 桌面 + 真实麦克风到服务端的端到端验收,预览截图只是 HUD 静态模拟态。

### 8.73 官方 Skydive 对齐第二十二批:语音会话持续看屏模式(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 会持续看着屏幕;前二十一批只在语音口令/问屏时按需读一次前台窗口摘要。本批补上“语音会话内显式开启的持续看屏”:用户说“开始看屏/看着屏幕/持续看屏/盯着屏幕”后,同一语音连接约每 2 秒自动刷新一次当前前台窗口与可见控件摘要,开启期间每轮对话都带当前摘要,不再只靠关键词触发。

- **开启/停止口令单一出口**:`voice_desktop_actions.py` 新增 `desktop_watch_command`,只认短句式“看着屏幕/看着我的屏幕/开始看屏/开始看屏幕/持续看屏/持续看屏幕/盯着屏幕/一直看着屏幕/实时看屏/看住屏幕/watch screen/keep watching”与“别看了/不用看了/停止看屏/不要看屏幕/别看屏幕/不用看屏了/别盯着了/关掉看屏/stop watching”等,最多 24 字并先剥礼貌前缀和句末标点;“帮我看看屏幕上是什么”“看着屏幕点确定”等一次性问屏或带动作句不抢。未开启看屏时用户说“别看了”原样回落普通聊天,不劫持日常对话。
- **持续看屏器复用既有链路**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `ScreenWatcher`,复用既有 `read_screen_context`(既有 `active_window` 原生桥、`security_principal_scope`、隐私屏蔽、2.2 秒读取超时与 2.6 秒外层超时)和同一 `ScreenContextCache`;开启时同步完成首次读取并立即回话,之后按 `SCREEN_WATCH_INTERVAL_S = 2.0` 固定节拍轮询,读到摘要写入同一缓存、读不到或异常就清空旧摘要;只读前台窗口标题、应用名与最多 12 个可见控件文字,不截屏、不录像、不读键鼠。首次读不到(桌面端离线/电脑控制未开等)会停表并明确播报“现在读不到你的屏幕，先不看了；确认桌面端连着、电脑控制开着再跟我说“开始看屏”。”,不假装在看。
- **对话/动作/安全联动**:`voice_stream.py` 的 `_voice_turn_stream` 在开启看屏时,即使本轮不是桌面口令/问屏也把缓存摘要随普通聊天交给既有 `_direct_stream`;桌面动作成功后仍清空缓存,并调用 `screen_watcher.wake()` 立刻重读最新窗口(不等下一拍);用户说“停/急停”时 `run_desktop_control` 会先停看屏、清缓存,回复补“也不看屏了”;“继续”恢复电脑控制但不会自动恢复看屏,需重新说“开始看屏”;WebSocket 连接收到 `close` 帧、断开或异常结束时 `finally` 一律停表清缓存。看屏状态只活在当前语音连接内存里,不落盘、不跨连接。
- **HUD 静态预览**:`desktop-hud.js` 增加 `?preview=watch` 静态预览分支与既有 `derivePhase`/`copyFor` 的“正在看屏”态文案“记事本 · 说“别看了”停止”,复用既有 580 宽协作条;该预览是静态模拟态,当前未把服务端看屏开关接到 Tauri 运行态快照,仅用于核对文案与布局,不新增协议帧/状态字段。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **41 passed**(本批新增 6 条:短口令正反例、看屏器首读/唤醒重读/停表清缓存、开启/已开启/停止/首读为空、WS 持续看屏把最新摘要带进普通聊天且“别看了”停表、说“停”联动停看屏、首读为空立即停表);既有语音/桌面回归六文件合计 **53 passed**;`py_compile` 与 `node --check desktop-hud.js` 通过;桌面动作契约守门 20 项/10 动作通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=watch` 核对并截图 `hud-voice-watching.png`(580×72,文案未截断,静态模拟态)。
- **复用说明**:复用既有 `read_screen_context`、`ScreenContextCache`、`security_principal_scope`、`desktop_control_command`/`run_desktop_control`、`_voice_turn_stream`/`_direct_stream` 回合流水线、HUD `derivePhase`/`copyFor`;未新增桌面动作、工具名、Tauri 命令/权限、协议帧、第二套看屏读取或后台常驻服务。**边界**:仍是语音连接内、用户显式开启后的前台窗口文字摘要轮询,不是官方的持续视频流/截图流;无语音连接时不看屏,不同时理解多块屏幕,也不会在后台自行找时机操作;真实 Tauri 桌面+麦克风端到端验收仍未跑。

### 8.74 官方 Skydive 对齐第二十三批:急停后直接说新桌面指令,本机确认恢复并自动重试一次(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 在执行中能随时改方向;前二十二批打断后会先急停,语音里说新指令必须先说“继续”并本机确认恢复,再重新说一遍目标。本批补上“急停后直接说新桌面目标”:确认恢复后自动接上这句新指令,不必重复说两遍;仍是本机确认恢复,不是不经确认的无缝改道。

- **新口令自动接恢复**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `_has_executed_desktop_steps` 与 `_retry_desktop_goal_after_resume`;`run_desktop_goal` 收到既有 `desktop_act(goal)` 返回 `USER_TAKEOVER` 且回执没有任何已完成步骤时,在 `security_principal_scope` 内先读既有 `session_status`,仅当 `stopped` 或 `userTaken` 为真才调用既有 `session_resume`(原生本机确认保留,不会由模型自行清急停/接管态);确认成功后把同一句新目标只重试一次,成功照既有 `speak_desktop_result` 口语播报。拒绝/超时分别走既有 `USER_DECLINED`/`CONFIRM_TIMEOUT` 人话;状态并非暂停/接管、状态读取失败、或回执里已有动作步骤时不自动弹恢复确认,保留原失败话术,避免重复点击或输入。
- **HUD 文案**:`apps/desktop/src-tauri/shell/desktop-hud.js` 只改既有急停/接管语音提示为“已停 · 说“继续”或新指令”/“已暂停 · 说“继续”或新指令”,复用 580 宽协作条;不新增预览参数、状态字段或协议帧。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **45 passed**(本批新增 4 条:急停态确认恢复后自动重试一次、本机拒绝不重试、非暂停态与已有步骤不自动弹确认、WS 端到端急停后直接说新目标确认恢复并播报结果);既有语音/桌面回归六文件合计 **53 passed**;`py_compile`、`node --check desktop-hud.js` 与桌面动作契约守门 20 项/10 动作通过;内置浏览器真实打开本地静态服务托管的 `desktop-hud.html?preview=paused` 核对并截图 `hud-voice-new-goal.png`(静态模拟态,未做真实 Tauri+麦克风端到端验收)。
- **复用说明**:复用既有 `_call_desktop_session` 的 `session_status`/`session_resume`、原生本机确认、`_tool_desktop_act(goal)` 快判/安全门、`security_principal_scope`、`desktop_failure_reply`/`speak_desktop_result` 与 HUD `copyFor`;未新增桌面动作、工具名、Tauri 命令/权限、帧类型、第二套安全内核或后台任务。平台独占:Windows 桌面端 + ai-service 实时语音链路。

### 8.75 官方 Skydive 对齐第二十四批:一次同时观察多块屏幕并随本轮送达多图(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 能跨应用、多屏理解屏幕;此前只能一次看一块屏(默认跟随前台窗口所在屏,或显式指定 `displayIndex`)。本批在既有 `desktop_observe` 上原地扩展“一次调用看多块屏”,把每块屏截图按请求顺序作为独立图片随本轮送达模型,不新增工具名、桌面动作或 Tauri 命令,也不是持续视频流:

- **多屏参数与边界**:`apps/ai-service/app/services/mcp_server.py` 的 `desktop_observe` 新增 `displayIndices`(非空整数数组,1–4 项,取值 0–15,不可重复,与 `displayIndex`/`allDisplays` 互斥)与 `allDisplays`(布尔,默认 false,与 `displayIndex`/`displayIndices` 互斥)。`displayIndices` 按给定顺序逐块复用既有 `_tool_agent_control("computer", "screenshot_screen", {...,"displayIndex": idx})`;`allDisplays` 先拍主屏并从回执 `displays` 布局元数据发现屏幕总数,按 0–3 顺序最多截前 4 块,超过 4 块回执 `displaysTruncated=true`;端侧未返回 `displays` 布局时原样保留单图并带 `multiDisplay=false` 与 `multiDisplayUnavailable` 说明,不假装看过所有屏幕。默认不传这两个参数时保持原单屏行为与 `includeWindow`/`includeControls`/`includeWindows` 透传不变。
- **回执与按序多图**:多屏回执返回 `multiDisplay=true`、`displayIndices`、`screens`(每块含 `displayIndex`/`ok`,失败带 `error`/`errorCode`,成功带 `width`/`height`/`display`/`displaySelection`/`origin`/`coordinateSpace`/`image` 或 `imageError`)、`partial`(有成功也有失败)、`images`(成功屏图片元数据,严格按请求顺序)、兼容保留顶层 `image` 为第一张成功图,并附 `multiDisplayNote` 说明 screens 与 images 一一对应、动作需按各屏 `displayIndex`/坐标执行;`includeWindow` 仍只读一次前台窗口挂 `activeWindow`。全部屏失败时 `ok=false` 但仍保留 `displayIndices`/`screens` 方便排障。
- **多图随同一轮送达**:`apps/ai-service/app/services/tool_image_delivery.py` 的 `collect_image_ids` 扩展为同时识别单个 `image` 与 `images` 列表,按 `content_id` 全局去重并保持出现顺序;`agent_loop_v2.py` 与 `llm.py` 既有“本轮全部 tool 消息之后追加一条 role=user 多模态消息”的通道会自动把最多 4 块屏截图放进同一条视觉消息(`IMAGE_INLINE_BUDGET=4` 正好覆盖),不新增第二套图片通道;`peek_image_preview` 仍只取第一张。
- **只读轮次放行修正**:测试发现 `tool_approval_descriptor.py` 的只读清单漏了 `desktop_observe`,导致用户说“看看两块屏”这类纯查看请求被只读轮守卫误当成写动作拦下;本批把 `desktop_observe` 补进 `_READ_ONLY_EXACT`(该工具已属既有 `_READONLY_OBSERVE_TOOLS` 免审批观察工具),让自然语言“同时看两块屏”能正常进入多屏观察。
- **设置页文案**:`apps/desktop/src-tauri/shell/desktop-settings.html` 的“看屏范围”卡片副标题改为“默认跟随前台窗口，也能一次同时看多块屏”,说明补充可直接说“同时看两块屏/把所有屏幕都看一遍”、最多一次看 4 块、每块按顺序一起交给 AI、平时仍只看前台窗口所在那一块;不新增配置字段。
- **验证(2026-12-25 现读)**:隔离目录新测试 `tests/test_desktop_observe_multi_display.py` **6 passed**(schema 参数与描述、`displayIndices` 按序多屏与 `images` 顺序、`allDisplays` 发现 5 块截前 4 块并标截断、部分失败与全部失败及 8 种非法参数不触达端侧、`collect_image_ids` 多图去重保序、`AgentLoopV2` 在管理员角色与“看看两块屏”只读轮里把两张屏图放进同一条 user 视觉消息且 tool 正文不含 base64);相关回归 `test_desktop_observe_multi_display.py` + `test_desktop_observe_controls.py` + `test_local_computer_display_follow.py` + `test_screenshot_image_delivery.py` + `test_read_image_tool.py` + `test_readonly_observe_tools.py` + `test_desktop_session_tools.py` + `test_voice_desktop_actions.py` 合计 **105 passed**;既有语音/桌面六文件回归 **53 passed**;`py_compile` 通过;内置浏览器真实打开本地静态服务托管的 `desktop-settings.html?preview=1` 核对“看屏范围”新文案并截图 `desktop-settings-multi-display.png`。未做真实多显示器硬件上的 Tauri 截屏端到端验收,也未跑真实语音连接多屏截图端到端。
- **复用说明**:复用既有 `desktop_observe` 与 `_tool_agent_control("computer","screenshot_screen")`、端侧 `displays` 布局回执、`_deliver_inline_image`/`tool_image_delivery` 图片暂存与 `build_image_followup_message` 多模态注入、`AgentLoopV2`/`llm.py` 既有注入点、`_READONLY_OBSERVE_TOOLS` 观察工具语义与设置页信息卡;新增仅为同工具内的 `displayIndices`/`allDisplays` 参数、多屏回执组装与 `collect_image_ids` 对 `images` 列表的兼容,未新增工具名、桌面动作、Tauri 命令/权限、第二套截屏或图片注入通道。**边界**:仍是按需一次性观察(最多 4 块屏),不是官方持续视频流/截图流;`allDisplays` 依赖端侧返回 `displays` 布局元数据,不返回时只回单屏并明确标注;语音持续看屏 `ScreenWatcher` 仍只轮询前台窗口文字摘要,不读多屏也不截屏。

### 8.76 官方 Skydive 对齐第二十五批:语音里一次看多块屏并口语概括每块内容(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 能跨应用、多屏理解屏幕;第二十四批已让 `desktop_observe` 一次观察最多 4 块屏并把多张截图随本轮送达主模型,但语音回合此前只读前台窗口文字摘要,用户说“看看所有屏幕/同时看两块屏”仍只得到当前窗口的信息。本批复用`desktop_observe(allDisplays)`与`vision_analyze`,把多屏截图转成逐屏口语概括,不新增工具名、桌面动作、Tauri 命令或第二套图片通道,也不是持续视频流:

- **多屏口令识别**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `desktop_screen_view_command`:只认同时包含多屏范围词(所有/全部/每个/两块/多块/多屏等)、屏幕名词与查看动词的短句,例如“看看所有屏幕”“同时看两块屏”“把所有屏幕都看一遍”;含点击/打开/输入/拖动/截屏等动作动词的句子不抢,单屏问句(如“我屏幕上现在是什么窗口”)仍走原读屏上下文流程,急停/继续口令仍优先处理。
- **复用多屏观察与看图链路**:`apps/ai-service/app/routers/voice_stream.py` 的 `_voice_turn_stream` 在急停/继续判断之后、普通看屏缓存之前识别该口令,调用 `voice_desktop_actions.run_desktop_screen_view`;该函数在既有 `security_principal_scope(user_id)` 内调用既有 `mcp_server._tool_desktop_observe({"allDisplays": True, "includeWindow": False, "timeout": 4000})`,复用第二十四批 `_desktop_observe_multi` 的最多 4 块屏发现/截屏/暂存结果;再按屏用既有 `take_images_with_report` 取出暂存图片,把 data URL 交给既有 `mcp_server._tool_vision_analyze(image_url=..., task=...)` 生成中文口语摘要。视觉摘要只以文字回传语音回合,不把截图 base64 送进文本语音模型。
- **口语回执与失败边界**:全部看清时按屏播报“现在看到 N 块屏。第1块屏:…;第2块屏:…”;端侧没有 `displays` 布局元数据回退单图时播报“现在只能看到当前这一块屏幕:…”,不假装看过全部屏;部分屏看图失败时如实说“一共 N 块屏，看清了 M 块”。全部屏因隐私保护失败走既有 `PRIVACY_SHIELDED` 人话,桌面端未连/控制未开走既有 `TARGET_NOT_CONNECTED`/`COMPUTER_CONTROL_REQUIRED` 人话;观察超时 6 秒、单屏看图超时 8 秒,超时或异常都回可重试的人话且不中断语音会话;单屏摘要最多 80 字,失败屏不拖垮其他已看清的屏。
- **设置页文案**:`apps/desktop/src-tauri/shell/desktop-settings.html` 的“看屏范围”卡片提示改为“默认跟随前台窗口，文字或语音都能一次看多块屏”,说明补充“文字和语音里都行”、文字按序把截图交给 AI、语音里分别看清每块屏并口语概括内容;不新增配置字段。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **51 passed**(原 45 条 + 本批 6 条:多屏口令正反例、按序两屏取图并绑定用户、无布局回退单屏、隐私/部分看图失败、观察超时、WS 回合命中多屏口令后短路桌面与普通聊天);语音与多屏相关八文件回归 → **111 passed**;语音流/自定义指令/首段切句回归 → **21 passed**;`py_compile` 通过;`node scripts/check-desktop-computer-actions-parity.mjs` 通过(20 项检查、10 个动作);内置浏览器真实打开本地静态服务托管的 `desktop-settings.html?preview=1` 核对新文案并截图 `desktop-settings-voice-multi-screen.png`(560×118,真实静态页面,不是运行时语音/Tauri 截图)。未做真实多显示器硬件上的 Tauri 截屏端到端验收,未跑真实语音连接多屏看图端到端。
- **复用说明**:复用既有 `desktop_observe(allDisplays)`/`_desktop_observe_multi`、`_tool_vision_analyze`、`tool_image_delivery` 暂存与 `take_images_with_report`、`security_principal_scope`、`desktop_failure_reply`/既有失败话术与设置页信息卡;新增仅多屏语音口令识别、逐屏摘要编排与口语回执,未新增工具名、桌面动作、Tauri 命令/权限、帧类型、第二套截屏、第二套看图调用或后台任务。**边界**:仍是按需一次性多屏概括(最多 4 块屏,继承自 `allDisplays`),不是持续多屏视频流/截图流;语音持续看屏 `ScreenWatcher` 仍只轮询前台窗口文字摘要,不截屏。平台独占:Windows 桌面端 + ai-service。

### 8.77 官方 Skydive 对齐第二十六批:模型速度两档(默认/最快)接入设置页与实时语音链路(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 在操作速度三档之外还有模型速度 Default / Fastest / Pro 500;本批只补零付费的默认 / 最快两档,不照搬 Pro 500 订阅付费档,也不宣称网页文字对话同步切换:

- **设置与持久化**:`apps/desktop/src-tauri/src/desktop_skydive_settings.rs` 新增 `ModelSpeed` 枚举(default/fastest,默认 default,兼容旧设置文件缺字段回落默认)、`set_model_speed`,并在 `desktop_skydive_settings_get` 回执增加 `modelSpeed/modelSpeedLabel`;`desktop_hud_window.rs` 的 `desktop_hud_action` 新增 `model-speed:<值>` 分派,复用既有 HUD 动作通道,未新增 Tauri 命令或权限。
- **设置页**:`apps/desktop/src-tauri/shell/desktop-settings.html/js` 在鼠标速度下新增「模型速度」两档卡(默认/最快),保存时经 `desktop_hud_action` 写入 `model-speed:<值>`;页面说明写明只作用于实时语音回答(含语音回落引擎),不改网页文字对话里已有的总管模型档位,最快档走现有免费快档模型,不提供订阅付费档。
- **语音启动帧**:`apps/web/src/lib/desktop-hud-voice.ts` 补 `modelSpeed/modelSpeedLabel` 类型;`use-realtime-voice.ts` 启动前读取本机设置,仅最快档随 `VoiceStreamClient.start` 发送 `modelSpeed:'fastest'`,默认档不写该字段,旧协议与既有测试替身保持兼容;`packages/api-client/src/endpoints/voice-stream.ts` 的 start 入参同步补可选 `modelSpeed?: 'default' | 'fastest'`。
- **服务端选模型**:`apps/ai-service/app/routers/voice_stream.py` 按 `thread_id + voice session` 绑定 `_VOICE_MODEL_SPEED`,会话收尾只清本会话那份;最快档解析 `master_model_tier.resolve_master_model("fast")` 得到既有免费快档模型,直连可用性检查、`llm_direct.stream_reply(model=...)` 与本机保底判断都使用该模型;回落引擎路径在 `_voice_engine_prompt` 用 `set_current_tier("fast")` 打上快档上下文,结束后立即 reset;默认档保持旧的无参 `available()/stream_reply(messages)` 调用与旧选模型行为,解析快档失败也回落默认模型并写日志。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_stream_ws.py` → **17 passed**(本批新增 4 条:start 绑定/清理、值归一别名、最快档直连传快档模型且默认档旧签名不变、最快档回落引擎 fast 上下文并恢复 auto);语音流/桌面动作/自定义指令/首段切句回归 → **76 passed**;Web `use-realtime-voice.test.ts` → **14 passed**(新增最快档 start 帧带 `modelSpeed:'fastest'`、默认档不带);`py_compile`、`node --check desktop-settings.js`、动作契约守门通过。Rust 完整 crate `cargo test --lib` 编译通过;本机测试可执行因 VC 运行库入口点错误 `0xc0000139` 未能启动,改用剥离 Tauri 壳的同源设置模块独立 Rust 工程跑通 **8 passed**(含本批模型速度解析/别名/旧设置文件回落默认/持久化)。内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-model-speed.png`(真实静态页面预览;未做真实语音连接下的首响/时延对比验收)。
- **复用说明**:复用既有 `SkydiveSettings`/`skydive-settings.json`、`desktop_hud_action`、`getDesktopSkydiveSettings`、`VoiceStreamClient.start`、`_VOICE_CUSTOM_INSTRUCTIONS` 的 `thread_id + session` 绑定与清理模式、`resolve_master_model("fast")`/`set_current_tier` 与设置页卡片样式;未新增 Tauri 命令/权限、桌面动作、工具名、帧类型或第二套模型路由。平台独占:Windows 桌面端 + ai-service。

### 8.78 官方 Skydive 对齐第二十七批:持续看屏变化感知与“刚才变了什么”上下文(平台独占:Windows 桌面端 + ai-service)

官方 Skydive 能持续看屏理解变化;第二十二批的 `ScreenWatcher` 已按约 2 秒轮询前台窗口文字摘要,但只保存最新摘要,不告诉模型前后发生了什么变化。本批在既有 `ScreenContextCache` 和语音回合注入链路上原地扩展变化感知,不新增后台任务、协议帧、Tauri 命令或第二套看屏通道:

- **变化对比**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `describe_screen_change`:比较相邻两次只读摘要,前台窗口标题/应用切换时生成“前台窗口从「旧」切到「新」”,同一窗口里可见控件增删时生成“同一窗口里新增控件…，少了控件…”,其它摘要差异回落“屏幕里的内容有更新”,单句上限 120 字;只使用已经允许回传的摘要字段,不读额外屏幕内容。
- **短时记忆**:`ScreenContextCache` 新增 `get_change()`/`get_with_change()` 与 12 秒 `SCREEN_CHANGE_TTL_S`;`set()` 发现摘要变化时记录最近变化,同一摘要重复轮询不复位也不清掉变化提示,`clear()` 同时清空摘要与变化说明;`get()` 仍只返回纯摘要,不破坏连续短口令与既有调用。
- **语音回合注入**:`apps/ai-service/app/routers/voice_stream.py` 的 `_voice_turn_stream` 在按需读屏和持续看屏两条路径都优先用 `get_with_change()`,把“最近变化”附在当前屏幕观察末尾,并补一句“只按最近变化回答、别编造没看到的变化”的边界;观屏定时器、急停/继续、桌面动作清缓存后唤醒重读等流程不变。
- **设置页文案**:`apps/desktop/src-tauri/shell/desktop-settings.html` 的“看屏范围”卡片说明补充:语音里说“开始看屏”后会留意前台窗口变化,窗口切换或控件有变化时下一轮带上最近变化,可以直接问“刚才屏幕变了什么”,说“别看了”或“停”就停止。
- **验证(2026-12-25 现读)**:隔离目录 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py tests/test_voice_custom_instructions.py tests/test_voice_first_segment.py` → **78 passed**(新增变化描述窗口切换/控件增删、缓存 12 秒变化提示与过期 2 条;现有持续看屏 WS 用例补断言“最近变化”进入语音上下文);`py_compile`、`node --check desktop-settings.js`、动作契约守门通过;内置浏览器真实打开 `desktop-settings.html?preview=1` 核对并截图 `desktop-settings-watch-change.png`(真实静态页面预览;未做真实语音连接端到端,不是视频流/逐帧理解)。
- **复用说明**:复用既有 `ScreenWatcher`/`ScreenContextCache`/`resolve_screen_context`、`_voice_turn_stream` 语音上下文注入、`_compose_voice_user_prompt` 与设置页卡片;未新增工具名、桌面动作、Tauri 命令/权限、帧类型、后台定时器或第二套截屏。平台独占:Windows 桌面端 + ai-service。


### 8.79 官方 Skydive 对齐第二十八批:实时看屏状态真正接入 HUD 并保留动作进度(平台独占:Windows 桌面端 + ai-service + Web)

第二十二批的持续看屏只在 HUD 的 `?preview=watch` 静态预览里显示“正在看屏”,真实语音会话开启看屏后 Rust 侧 `HudState` 与 `current_snapshot()` 从未收到状态。本批沿既有语音流、`desktop_hud_voice_update` 与 HUD 快照原地打通真实链路,不新增 Tauri 命令、屏幕采集或第二套看屏通道:

- **看屏状态回调**:`apps/ai-service/app/services/voice_desktop_actions.py` 的 `ScreenWatcher` 新增可选 `on_state(enabled, focus_window)` 回调、`focus_window` 属性与 `_notify_state`(同步/异步回调都支持,异常只记日志不打断轮询);`poll_once` 读到摘要时解析前台窗口标题,首次或窗口切换时先通知状态再写缓存,读不到摘要时清空窗口并通知 `(True, "")`;`stop()` 只在曾宣告过开启状态时通知 `(False, "")`,重复停止不重复发帧。
- **服务端下行帧**:`apps/ai-service/app/routers/voice_stream.py` 创建 `ScreenWatcher` 时注入 `on_state=_sync_screen_watch_state`,向语音 WebSocket 客户端发送新的下行文本帧 `{"type":"screen_watch","enabled":bool,"focusWindow":str}`;连接关闭或发送失败只记日志,不影响会话收尾;协议注释同步登记 `screen_watch`。
- **跨端客户端与 Web 同步**:`packages/api-client/src/endpoints/voice-stream.ts` 的 `VoiceStreamEvent` 新增 `screen_watch` 事件;`apps/web/src/hooks/use-realtime-voice.ts` 新增 `screenWatch` state,收到帧即更新,`start`/`stop`/`closed` 重置,并把该状态作为第四参传给既有 HUD 同步函数;`apps/web/src/lib/desktop-hud-voice.ts` 新增 `DesktopHudScreenWatch`,`syncDesktopHudVoice(state, volume, caption?, screenWatch?)` 在传入时往既有 `desktop_hud_voice_update` 调用载荷补 `screenWatching` 与 `screenFocusWindow`,不传时保持旧载荷。
- **HUD 状态与叠加**:`apps/desktop/src-tauri/src/desktop_hud_window.rs` 的 `HudState` 新增 `screen_watching`、`screen_focus_window`(最多 80 字,去首尾空白),`apply_screen_watch_state` 只在语音处于 `listening`/`thinking`/`speaking` 且显式开启时置位,空闲/连接中/出错/关闭一律清空;`current_snapshot()` 在既有 `computer` 快照上叠加 `watching=true` 与当前 `focusWindow`,HUD 页面继续读原字段无需第二套显示分支;`desktop_hud_voice_update` 新增可选 `screen_watching`/`screen_focus_window`,语音关闭或重开时清空旧状态,避免残留过期窗口。
- **动作进度优先**:`apps/desktop/src-tauri/shell/desktop-hud.js` 的 `derivePhase` 把 `computer.active` 判断移到 `computer.watching` 之前,持续看屏期间一旦触发桌面动作,HUD 优先显示“正在操作…”进度或确认提示,动作结束后再回到“正在看屏”,不会被看屏态盖住。
- **验证(2026-12-25 现读)**:隔离目录四文件回归(`test_voice_desktop_actions.py`、`test_voice_stream_ws.py`、`test_voice_custom_instructions.py`、`test_voice_first_segment.py`)→ **79 passed, 1 warning**(新增 `ScreenWatcher` 开始/窗口切换/停止通知顺序测试,既有持续看屏 WS 用例补 `screen_watch` 帧断言);隔离 Web 单测(`desktop-hud-voice.test.ts` 3、`use-realtime-voice.test.ts` 15)→ **18 passed**;`py_compile`、`node --check desktop-hud.js` 通过;Rust 桌面端 `cargo check --lib --offline` 通过(26.77s);完整 `cargo test --lib screen_watch_state` 测试二进制编译通过(51.70s),本机仍因 VC 运行库入口点错误 `0xc0000139` 无法启动,改用从本批源码原样抽取的同源函数与单测在独立 Rust 工程跑通 **1 passed**;内置浏览器真实打开 `desktop-hud.html?preview=watch` 核对并截图 `hud-voice-watching-b28.png`(仍是静态页面预览,真实语音连接端到端未跑)。
- **复用说明**:复用既有 `ScreenWatcher`/`poll_once`/`stop`、语音 WebSocket 文本帧通道与 `VoiceStreamEvent`、`useRealtimeVoice` 的 HUD 同步 effect、`syncDesktopHudVoice`/`desktop_hud_voice_update`、HUD `computer.watching`/`focusWindow` 快照字段与 `derivePhase`;未新增 Tauri 命令/权限、桌面动作、工具名、第二套看屏或第二套 HUD 状态存储。平台独占:Windows 桌面端 + ai-service + Web。

### 8.80 官方 Skydive 对齐第二十九批:多屏看屏拼图与坏图回落(平台独占:Windows 桌面端 + ai-service)

第二十八批的多屏看屏只把截图按序逐块交给视觉模型,模型看不到屏幕布局关系。本批在既有语音看屏链路上原地补多屏拼图,不新增工具名、桌面动作或通道:

- **拼图复用点**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `build_screen_mosaic`,把两块及以上有效屏幕图按左到右、上到下拼成一张带编号的图,在 `run_desktop_screen_view` 中优先调用一次既有 `_tool_vision_analyze` 同时看全所有屏;任意一块坏图、拼图失败或视觉调用失败时自动回落原有逐屏分析,单屏行为不变。
- **数据面**:继续复用 `desktop_observe(allDisplays)`、`take_images_with_report` 与 `vision_analyze`,不改截图、暂存或工具协议。
- **验证**:`tests/test_voice_desktop_actions.py` 新增多屏拼图与坏图回落用例;本轮隔离目录复跑该文件 **60 passed**(2026-12-25 现读);`py_compile` 通过。

### 8.81 官方 Skydive 对齐第三十批:连续看屏变化帧按需上送 + 服务端后台视觉摘要(平台独占:Windows 桌面端 + ai-service + Web)

第二十二/二十七批的持续看屏只轮询前台窗口文字摘要,没有画面理解。本批沿既有语音流与 HUD 动作窄桥补“变化帧按需上送 + 服务端后台视觉摘要进入下一轮”,不新增 Tauri 命令、桌面动作或第二套截屏通道:

- **桌面取帧窄桥**:`apps/desktop/src-tauri/src/desktop_hud_window.rs` 的 `desktop_hud_action` 新增 `watch-frame` / `watch-frame:<显示器>` 分派,复用既有 `desktop_computer::execute_action("screenshot_screen", ...)` 并固定 `changedOnly:true`、`maxWidth:960`,直接复用 WGC 变化帧门控、隐私屏蔽与安全门。
- **客户端上送**:`packages/api-client/src/endpoints/voice-stream.ts` 新增 `screen_frame` 上行帧(限 PNG/JPEG data URL、≤5MB);`apps/web/src/hooks/use-realtime-voice.ts` 在持续看屏开启且语音会话活跃时每 2.5 秒最多取一帧变化画面上送,关闭看屏立即停止。
- **服务端上下文**:`apps/ai-service` 新增 `LiveScreenFrameContext`,看屏未开启时拒绝帧;开启时只保留最新一帧并在后台调用既有 `vision_analyze` 生成 120 字内摘要,下一轮语音/文字回合把“连续看屏最新画面”并入上下文;连接关闭即取消任务并清空。
- **验证**:Python 四例、Web 三例、api-client 两例与 Rust 纯函数单测;当时隔离现读 Python **60 passed**、Web **21 passed**、api-client **4 passed**、Rust 隔离编译通过且纯函数 **1 passed**。

### 8.82 官方 Skydive 对齐第三十一批:静态副屏无新帧回落为无变化 + 真实双显示器取帧 E2E(平台独占:Windows 桌面端)

- **静态屏回落**:`desktop_hud_window.rs` 的 `watch-frame` 窄桥在 WGC 1.8 秒内未采到新帧(`EXECUTION_FAILED` 且信息含“WGC 在”)时返回 `{"changed":false}`,由前端按“本周期画面没变”跳过上送;其它截屏错误仍原样报错,不吞异常。
- **真实双显示器验收(2026-12-25 04:09 本机现读)**:真实 Tauri 桌面端(`IHUI_STORE_EXTERNAL_BROWSER=1`、`IHUI_DESKTOP_COMPUTER_CONTROL=1`,CDP 连接真实窗口)调用 `desktop_hud_action` 的 `watch-frame:0` / `watch-frame:1` / `watch-frame`;两块真实显示器分别取到 **960×540**、**960×402** 的 PNG 变化帧,移动窗口后再次取到新帧,静态屏返回 `changed:false`,最终 `BOTH_DISPLAYS_CAPTURE true`。证据:`watch-frame-result.json`、`tauri-main.png`;本批复用同一 `screenshot_screen` 抓帧实现,没有单独第二套取帧代码。

### 8.83 官方 Skydive 对齐第三十二批:全局快捷键与标注悬停单删真实 Tauri 端到端 + 点击穿透修复(平台独占:Windows 桌面端)

- **快捷键真实端到端**:真实 Tauri 桌面端由 OS 级按键注入触发 `Ctrl+Alt+D`,HUD 状态回读 `before` 打字模式=false、`afterOn` 打字模式=true、`afterOff` 打字模式=false,`ok:true`(证据:`hotkey-result.json`);这条是待命态打字开场开/关真实链路,不是浏览器模拟按键。
- **标注点击穿透修复**:`desktop_annotation_overlay.rs` 新增 Windows 专用 `set_click_through`,直接切 `WS_EX_TRANSPARENT` 并 `SetWindowPos(SWP_FRAMECHANGED)`,替代 Tauri `set_ignore_cursor_events`(预热窗 `visible(false)` 建出后由 Win32 显示,状态不同步会误把窗口隐藏),四处显隐/悬停点统一改走该函数;新增仅在环境变量 `IHUI_ANNOTATION_DEBUG_PORT` 为纯数字时生效的标注层 CDP 测试钩子,生产不设即无行为。
- **标注真实端到端**:真实 Tauri 窗口创建常驻标注后,OS `SendInput` 把指针移到小 × 命中圈,标注页显示悬停删除按钮;再次真实点击后 DOM 列表删除该条,Rust 二次 `remove` 返回“这条标注已经不在了”,证明点击由真实鼠标事件命中单条删除;证据:`annotation-result.json`、`annotation-before-click.png`、`annotation-hover.png`(2026-12-25 现读 `ok:true`、`clickEvent:true`、`domRemoved:true`)。

### 8.84 官方 Skydive 对齐第三十三批:模型速度默认/最快两档真实语音时延对比与快档配置纠偏(平台独占:Windows 桌面端 + ai-service)

- **对比方法**:用隔离最新 ai-service 切片启动 `voice_only_app:app`(端口 8899),通过真实 `ws://127.0.0.1:8899/api/voice/stream` 交替跑默认/最快各 4 轮,每轮新建 WS,发送文字回合“请用一句简短的话向我问好。”,记录模型首字 `engineMs`、首段真实音频 `firstRealAudioMs` 与整轮 `totalMs`。
- **实测中位数**:
  - 默认档 `kimi-k3.1-pro`:engineMs `[6708.3, 9516.3, 5534.6, 5369]` → 中位 **6121.5ms**;firstRealAudioMs 中位 **6315ms**;totalMs 中位 **6492.9ms**。
  - 最快档(进程环境 `MASTER_FAST_MODEL=mimo-v2.6-flash`):engineMs `[1407.3, 1505.6, 1239.1, 1275.1]` → 中位 **1341.2ms**,约 **4.56 倍**首字提速;firstRealAudioMs 中位 **4042.5ms**;totalMs 中位 **8550.6ms**(部分长句受本地 piper onnxruntime 报错回落 edge-tts 拉长总时长,模型首字仍稳定 1.2–1.5s,无失败回合)。
- **配置纠偏**:实测发现本地 `.env` 与 `.env.example` 的 `MASTER_FAST_MODEL=Doubao-Seed-2.1-Turbo`/`deepseek-v4-pro` 在当前 `ihui_relay` 分组均 404;该分组 22 个可用模型中 `mimo-v2.6-flash` 流式首字 1.5–1.9s 最快可用。本批把 `.env.example` 与本地 `.env` 改为 `mimo-v2.6-flash`;生产部署若启用最快档需在对应 ai-service 环境配置同名变量,未在本批改动生产配置或重启生产进程。
- **验证证据**:`voice-latency-result.json`、`voice_latency.log`;对比脚本 `voice_latency.mjs`。

### 8.85 官方 Skydive 对齐第三十四批:语音看屏真实连接验收与看屏超时放宽(平台独占:Windows 桌面端 + ai-service)

- **超时放宽**:`voice_desktop_actions.py` 的 `SCREEN_VIEW_OBSERVE_TIMEOUT_S` 6.0→**20.0 秒**、`SCREEN_VIEW_VISION_TIMEOUT_S` 8.0→**35.0 秒**;原 8 秒视觉超时在本机冷启动路由+视觉模型(实测单次约 8–17 秒)时会把成功请求误判为失败,20 秒覆盖最多 4 块屏顺序截屏。
- **真实语音连接 E2E(单活动显示器)**:隔离最新语音服务经真实 WS 发送“同时看看我的两块屏幕”,服务端走 `desktop_observe(allDisplays)` → 真实 Tauri 桌面原生桥 → 本地协议兼容模拟 API(转发 `agent_control` 通知)→ 真实截屏 2560×1440(约 570–666KB)→ 真实视觉模型摘要 → 口语回复;最终回复“现在看到 1 块屏:屏幕上打开的是……”,`ok:true`,无致命错误、无 TTS 错误,最终 `engineMs` 8535.6ms、`totalMs` 26184.8ms;直接调用 `run_desktop_screen_view` 另测 17.06 秒返回真实单屏摘要。
- **为什么是单屏**:本机 2026-12-25 11:25 重启后当前仅 1 块活动显示器(GameViewer 虚拟副屏未激活),因此当次真实语音连接复测只覆盖 1 块真实屏;双显示器真实取帧由第三十一批真实 Tauri E2E 覆盖(display0 960×540、display1 960×402、`BOTH_DISPLAYS_CAPTURE true`),多屏拼图与逐屏/部分失败逻辑由 `test_voice_desktop_actions.py` **60 passed** 覆盖。未把单屏实测写成双物理屏语音全链路已验收。
- **验证证据**:`voice-single-fallback-result.json`、`screen-6-d0.png`、`probe_screen_view` 输出;隔离 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **60 passed**;`py_compile` 通过。

### 8.86 官方 Skydive 对齐第三十五批:真实音频输入双屏语音看屏 + 多屏缩图(平台独占:Windows 桌面端 + ai-service)

第三十四批已跑通单活动显示器上的真实语音 WS 看屏;随后本机恢复两块活动显示器,按原生分辨率(2560×1440 与 3440×1440)取图时,视觉模型单图摘要约 23 秒,双屏拼图及逐屏调用在 35 秒视觉超时内失败,回落成“看清了 1 块、第1块屏没看清”。本批原地补真实音频输入双屏验收与多屏缩图:

- **多屏缩图**:`run_desktop_screen_view` 调用既有 `desktop_observe(allDisplays)` 时新增 `maxWidth: 1280`(沿用 `desktop_observe` 已有参数,不新增工具/动作),两块屏截成 1280×720 与 1280×536 后再交拼图与视觉摘要;缩图后单图真实摘要 1.36–7.78 秒、双屏编号拼图 8.59 秒(缩图前单图 22.97 秒,双屏整轮 86.7 秒且主屏超时没看清)。
- **拼图提示词加固**:`_SCREEN_MOSAIC_VISION_TASK` 明确要求严格按图上实际数字编号逐块描述、一块屏只说一条、最后一个编号即结束,不要把同一块屏上的多个窗口或标签页拆成额外的“第3块屏”。
- **真实音频输入双屏 E2E**:离线 `edge-tts` 合成中文口令“同时看看我的两块屏幕”→ 16k 单声道 PCM 2.54 秒(128 个 20ms 音频帧,非文字帧、非真实麦克风采集)→ 真实 `/api/voice/stream` → 真实 SenseVoice 转写“同时看看我的2块屏幕。”( `sttMs` 138.3ms、`preStt=true` )→ 真实 Tauri 桌面桥两块活动显示器真实截屏(display0 `\\.\DISPLAY1` 2560×1440 缩为 1280×720、display1 `\\.\DISPLAY2` 3440×1440 缩为 1280×536,协议 `displays=2` )→ 真实视觉模型拼图摘要 → 口语回复“现在看到 2 块屏，拼成一张图一起看的：第1块屏……；第2块屏……”。E2E `ok:true`,无致命错误、无 TTS 错误,`engineMs` 19829.2ms、`totalMs` 20735.2ms;优化前同一真实双屏语音链路 `engineMs` 86.7 秒且回复“看清了 1 块、第1块屏没看清”。
- **验证与证据**:隔离 `pytest --noconftest -o addopts="" -q tests/test_voice_desktop_actions.py` → **60 passed**;`py_compile` 通过;证据 `voice-real-audio-result.json`、`voice_real_audio6.log`、`screen-3-d0.png`、`screen-4-d1.png`。**边界**:仍是显式口令触发的按需双屏看屏,不是持续多屏视频流;本轮输入是真实 PCM 音频流,但语音由离线合成产生,不是真实麦克风设备采集;真实麦克风到主窗自动发送仍未做。

### 8.87 官方 Skydive 对齐第三十六批:持续看屏多屏轮询与服务端按屏摘要汇总(平台独占:Windows 桌面端 + ai-service + Web)

- **背景**:第三十批的持续看屏每 2.5 秒只调用 `watch-frame` 跟随前台单屏;Tauri 侧 `desktop_hud_window.rs` 已有 `watch-frame` / `watch-frame:<显示器序号>` 窄桥且截屏回执带 `displays` 元数据与 `displayIndex`,Web 端 `captureDesktopWatchFrame(displayIndex?)` 也早已支持指定显示器;本批原地扩展轮询与服务端上下文,不改 Tauri 命令、不改 `screen_frame` 帧协议、不新增第二套看屏链路。
- **前端采集**:`apps/web/src/lib/desktop-hud-voice.ts` 的 `DesktopWatchFrame` 新增可选 `displayCount`;新增常量 `MAX_DESKTOP_WATCH_DISPLAYS=4` 与纯函数 `nextDesktopWatchDisplayIndex(lastDisplayIndex, displayCount)`(单屏或旧壳无屏数返回 `undefined` 保持跟随前台屏;多屏按 `last % min(count,4) + 1` 轮询);`captureDesktopWatchFrame` 从回执 `displays` 数组长度取 `displayCount`,变化帧、未变化帧与截图缺失帧都保留 `displayIndex/displayCount`,供下一拍推进。
- **前端轮询**:`apps/web/src/hooks/use-realtime-voice.ts` 新增 `watchDisplayCountRef`、`watchNextDisplayRef`,每次看屏节拍读取下一块显示器序号传给 `captureDesktopWatchFrame(requestedDisplay)`,依据回执 `displayIndex/displayCount` 推进下一拍;指定屏取帧失败(返回空)时也推进序号,避免卡在同一块副屏;上送仍走既有 `sendScreenFrame(image, displayIndex, changedRatio)`,帧格式未变;`start()` 与看屏 effect 建立时重置状态。
- **服务端按屏汇总**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `LIVE_SCREEN_MAX_DISPLAYS=4`;`LiveScreenFrameContext` 改为按显示器保存 `_latest_images`、`_summaries`、`_pending`,后台分析任务按 `_last_display` 轮转挑选待分析屏幕避免高序号屏饿死,`submit(image, display_index=None)` 把序号归一化到 0–3(否则按 0),`summary()` 在只有屏幕 0 时返回原文兼容旧行为,多屏或非零号屏返回 `第N块屏：...` 并以 `；` 拼接;`stats` 与 `close()` 同步清理全部字典;`apps/ai-service/app/routers/voice_stream.py` 的 `screen_frame` 分支把 `payload_obj.get("displayIndex")` 一并传给 `submit`。
- **测试与验证**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **61 passed, 1 warning**;`py_compile` 通过;新增 `test_live_screen_frame_context_combines_displays` 断言两块屏摘要精确合并为 `第1块屏：...；第2块屏：...` 且 `stats == (2,2)`,WS 用例传 `displayIndex: 1` 断言下一轮上下文含 `第2块屏：...`;隔离 Web 单测 `desktop-hud-voice.test.ts` 6 + `use-realtime-voice.test.ts` 16 → **22 passed**(含 `nextDesktopWatchDisplayIndex` 纯函数与两拍轮询调用参数断言),Prettier 检查通过。
- **边界**:本批只完成代码与隔离单测,未新增真实双显示器上的持续看屏多屏轮询 E2E;持续看屏仍是显式开启后的 2.5 秒变化帧采样,不是持续视频流,轮询上限为前 4 块屏;真实物理麦克风设备采集到主窗自动发送仍未做。
- **复用说明**:复用桌面壳既有 `watch-frame:<显示器序号>` 窄桥与 `displays` 回执、`captureDesktopWatchFrame`、VoiceStream 既有 `screen_frame` 文本帧、`LiveScreenFrameContext` 与既有 `vision_analyze`;未新增 Tauri 命令/权限、桌面动作、工具名或第二套看屏链路。平台独占:Windows 桌面端 + ai-service + Web。

### 8.88 官方 Skydive 对齐第三十七批:修复桌面桥 active_window 嵌套载荷 + 按屏视觉摘要端到端验收(平台独占:Windows 桌面端 + ai-service)

- **真实缺陷**:第三十六批复测真实 Tauri 桌面桥时发现,原生 `active_window` 回执的 `data` 形状是 `{"window":{"title","appName",...},"controls":[...],"controlsCount":N}`,而 `summarize_active_window()` 只读顶层 `title/appName`,导致 `read_screen_context()` 返回空、真实语音“开始看屏”固定回“现在读不到你的屏幕”。根因是旧单测与直接调用方都传扁平载荷,没覆盖真实桥的嵌套形态。
- **修复**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增唯一收敛 helper `_unwrap_active_window()`,在 `summarize_active_window()` 入口同时兼容真实桥嵌套载荷与旧扁平对象;内层 `window` 字段与顶层 `controls/controlsCount/controlsError/windows` 合并成一层,隐私屏蔽(`controlsError` 含“隐私/拦截/密码”)仍在摊平后优先生效,不泄露标题与控件。未新增桌面动作、工具名、Tauri 命令/权限或第二套看屏链路。
- **单测与回归**:`apps/ai-service/tests/test_voice_desktop_actions.py` 新增 `test_summarize_active_window_unwraps_desktop_bridge_nested_window`(含控件摘要与嵌套隐私屏蔽断言);隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **62 passed, 1 warning**,`py_compile` 通过。
- **真实端到端验收**:隔离最新 `voice_only_app:app` 经真实 `/api/voice/stream` WS 发送“开始看屏”成功开启 `ScreenWatcher`(回复“好,我盯着屏幕了;不想让我看就说‘别看了’。”);真实 Tauri 桌面桥 `active_window` 预热 128ms 返回“内置浏览器AI功能待开发点 - 豆包”/“智汇AI”;随后经真实 `screen_frame` 文本帧上送 `displayIndex 0/1` 两张真实 Tauri 截屏(display0 当下实时截屏 1280×720、365694 bytes;display1 为同一真实 Tauri 双屏会话 2026-12-25T06:39:29Z 拍下的真实截屏 1280×536、329133 bytes),服务端 `LiveScreenFrameContext` 独立跑真实视觉摘要合并为 `第1块屏：...；第2块屏：...`;故意避开“看/屏”等一次性多屏查看触发词的问句“刚才后台收到的第1帧和第2帧分别显示了什么?用口语简单说。”得到真实回复:第1帧为豆包工作区项目文档与终端验证截图,第2帧为 QQ 邮箱已发送工单与邓氏编码聊天;`ok:true`、`engineMs=23266.3ms`,全程 `screenshot_screen` 成功次数保持 1→1(仅验收前获取 display0 的那一次),证明回复确实来自按屏摘要而不是重新截屏。
- **验证边界(如实说明)**:验收期间本机活动显示器由 2 块变为 1 块(GameViewer 虚拟副屏中途退出),因此最后这次会话的 display0 是当下真实 Tauri 实时截屏,display1 复用同一次真实双屏会话稍早拍下的真实截屏,未伪称“单次会话里两块屏同时在线复跑”;两张均是真实 Tauri 截屏,未用示意图、模拟图或合成图。第三十一/三十五批已覆盖真实双显示器同时取帧与双屏语音看屏;本批补齐的是 `active_window` 真实桥载荷修复与 `screen_frame` 按屏视觉摘要进入下一轮的真实链路证据。持续看屏仍非逐帧视频流,上限仍为前 4 块屏,真实物理麦克风设备采集到主窗自动发送仍未做。

### 8.89 官方 Skydive 对齐第三十八批:多屏回看问句不再误触发重新截屏(平台独占:ai-service + Windows 桌面端语音链路)

- **真实缺陷**:第三十七批真实验收时为了不让提问被 `desktop_screen_view_command` 误判为一次性多屏查看,只能避开“看/屏”等词;根因是该函数把裸单字“看”当作查看动词,且不区分“现在再看一下”和“刚才看到的两块屏”,导致“刚才你看到两块屏幕上分别显示了什么”在持续看屏开启时仍会调用 `run_desktop_screen_view()` 重新截屏,既多等一次视觉摘要又丢掉此前按屏缓存。
- **修复**:`apps/ai-service/app/services/voice_desktop_actions.py` 的 `desktop_screen_view_command()` 去掉裸“看”子串兜底,改为明确的查看动词列表加“请/帮我/同时/现在/再/先 + 看 + 屏幕/两块/多屏”祈使句正则;同时新增回看标记(`刚才/刚刚/之前/前面/上面收到/已收到/收到/后台收到/历史`),命中且没有“重新/刷新/现在”明确刷新词时直接返回 `None`,让句子回落到既有 `needs_screen_context()` + `live_screen.summary()` 链路,直接带 `连续看屏最新画面：第1块屏：...；第2块屏：...` 给文本语音模型,不重新截屏。未新增工具名、桌面动作、Tauri 命令/权限或新帧类型。
- **测试**:`tests/test_voice_desktop_actions.py` 扩展 `test_desktop_screen_view_command_only_matches_multi_screen_view_requests`(保留“同时看两块屏/看看所有屏幕/看两块屏幕”等祈使句正例,新增四条回看问句反例);新增 `test_ws_screen_frame_recall_question_uses_live_summary_without_rescreenshot`,经真实 FastAPI WS、`screen_frame` 两屏帧与 `LiveScreenFrameContext` 后发“刚才你看到两块屏幕上分别显示了什么?用口语简单说。”,断言 `run_desktop_screen_view` 一次未调用,下一轮上下文含两条按屏视觉摘要。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **63 passed, 1 warning**,`py_compile` 通过。
- **边界**:本批是语言分流与上下文回归,不改变持续看屏的 2.5 秒变化帧采样机制与最多前 4 块屏上限;若用户明确说“现在重新看两块屏幕/刷新看看多屏”仍走既有一次性多屏查看,回看问句才复用连续看屏按屏摘要。

### 8.90 官方 Skydive 对齐第三十九批:动作流内未动手/两步之间改口直接接管同一会话 + 修复失败占位误判(平台独占:ai-service + Windows 桌面端语音链路)

- **真实缺陷一(失败占位被当成已执行)**:`_tool_desktop_run_goal()` 任一步失败时会把失败条目一并放进 `steps`;旧 `_has_executed_desktop_steps()` 只看 `steps` 非空,于是真实流程里首步就返回 `USER_TAKEOVER` 时也被判成“已有动作落地”,不会走既有的恢复确认与自动重试,和单测里裸 `USER_TAKEOVER` 的假设不一致。现改为只认成功落地证据(`completedSteps > 0`、`partial is True` 或 `steps` 中 `ok is True` 的条目),失败占位不再算已执行,有成功步骤时仍绝不自动重试,避免重复点击/输入。
- **真实缺陷二(没动手也被硬停)**:旧 `_voice_turn_stream()` 只要在 `run_desktop_goal()` 期间被新话/打字打断就无条件调用 `stop_desktop_session_after_interrupt()`,即使旧回合还停在快判规划阶段或已完成上一步、下一步尚未发出;端侧被置为 `stopped` 后,新口令又要 `session_resume` 本机确认,造成“没动手也得确认恢复”。
- **改道实现**:`mcp_server.py` 新增 `_DesktopGoalActivity` 与 `ContextVar`(`_DESKTOP_GOAL_ACTIVITY`),在 `_tool_desktop_run_goal()` 每次转发动作前后记录 `in_flight`/`started`/`completed`,若在等待端侧动作回执时被取消则标记 `cancelled_in_flight`;`voice_desktop_actions.run_desktop_goal()` 用 `DesktopGoalInterrupted(stop_needed=bool(cancelled_in_flight))` 把结论带给 `voice_stream.py`,`_voice_turn_stream()` 只在 `desktop_stop_needed=True`(含普通 `CancelledError` 的默认值)时补发既有 `session_stop`。因此打断发生在快判规划阶段或两步之间(无动作在途)时不发急停,新口令直接接管同一桌面会话,无需再弹本机确认恢复;动作正在端侧执行时仍保守补急停并保留既有本机确认恢复/重试链路,恢复确认后的再次执行同样受该活动标记保护。
- **测试**:`tests/test_voice_desktop_actions.py` 新增 6 项:`_has_executed_desktop_steps` 仅认成功步骤、带失败占位条目的 `USER_TAKEOVER` 仍走恢复确认并重试一次、规划阶段打断不补急停、两步之间打断不补急停、端侧动作在途打断仍补急停、规划阶段打断后下一条新方向直接在同一会话执行且无 `session_resume`;隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **69 passed, 1 warning**,四文件 `py_compile` 通过。
- **边界(如实说明)**:未新增工具名、桌面动作、Tauri 命令/权限或第二套动作通道;有动作正在端侧执行时仍无法无感改道,必须急停并由本机确认恢复;本批为服务端语音/快判链路回归,不改 HUD 或桌面界面。

### 8.91 官方 Skydive 对齐第四十批:端侧动作在途改口先等当前一步收尾再直接接管(平台独占:ai-service + Windows 桌面端语音链路)

- **真实缺陷**:第三十九批只做到“未动手或两步之间改口直接接管”;一旦旧回合已把一步动作发给端侧且正在等待回执,新话打断仍立刻急停并要本机确认恢复。根因是 `run_desktop_goal()` 直接 `await` 整个目标调用,任务取消会连在途动作的等待一起丢掉,既不知道当前动作何时结束,也没有让旧计划在下一步前收住的开关。
- **实现**:`mcp_server._DesktopGoalActivity` 新增 `stop_requested`;`_tool_desktop_run_goal()` 在转发每一步前、等待延迟/下一步事件后、每步成功后都检查该标记,一旦用户改口就停在当前已发出的那一步并返回 `INTERRUPTED`,不再派发旧计划的后续步骤。`voice_desktop_actions.run_desktop_goal()` 把目标调用放进独立任务并用 `asyncio.shield` 等待;被打断时新增 `_drain_in_flight_desktop_goal()`:未动手立即取消旧规划;若当前有动作在途,允许它在 `_TAKEOVER_DRAIN_TIMEOUT_S`(12 秒)内自然收尾,收尾后不补 `session_stop`,新口令直接接管同一桌面会话;若超过 12 秒仍未结束(或排空期间再次被打断),立即取消旧任务并返回 `stop_needed=True`,语音层照旧补发 `session_stop` 并走本机确认恢复。恢复确认后的重试仍受既有活动标记与兜底急停保护。
- **测试**:`tests/test_voice_desktop_actions.py` 将原“在途打断必急停”用例升级为两项:①在途短动作 20ms 内收尾时旧计划第二步不再派发、不补急停、缓存清空;②在途动作卡死超过排空上限时仍调用 `stop_desktop_session_after_interrupt`。连同既有 68 项隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **70 passed, 1 warning**,四文件 `py_compile` 通过。
- **边界(如实说明)**:只在当前动作能于 12 秒内自然收尾时实现动作在途改口的无确认接管;动作超过 12 秒或再次被打断时保守回退到既有急停 + 本机确认恢复;不新增工具名、桌面动作、Tauri 命令/权限或第二套动作通道;本批为服务端语音/快判链路改动,无界面变更。

### 8.92 官方 Skydive 对齐第四十一批:持续看屏同一拍遍历多屏(平台独占:Windows 桌面端 Tauri 语音前端)

- **真实缺陷**:第三十六批多屏持续看屏虽覆盖前 4 块屏,但每 2.5 秒一拍只取一块屏并轮转,两块屏时每块屏 5 秒、四块屏时每块屏 10 秒才刷新一次,副屏变化要等到后面的拍才上送。
- **实现**:`apps/web/src/hooks/use-realtime-voice.ts` 的持续看屏 `tick` 改为每 2.5 秒一拍内在同一拍里按桌面壳回执的显示器总数遍历最多前 4 块屏(复用 `MAX_DESKTOP_WATCH_DISPLAYS` 单一常量与 `nextDesktopWatchDisplayIndex`),每块屏仍走既有 `watch-frame[:序号]` 窄桥、变化帧门控与隐私屏蔽,画面没变不传大图;单屏或旧壳不返回显示器总数时仍只取一帧并跟随前台屏幕;`watchFrameBusyRef` 防重入,取消、急停或连接关闭立即停在当前帧;单块屏取帧失败计入本轮,避免下拍仍卡在同一副屏。
- **测试**:隔离 Web 切片 `vitest run` 两文件 **23 passed**(`use-realtime-voice.test.ts` 17 项、`desktop-hud-voice.test.ts` 6 项)。新增三屏用例钉住同一拍按 `[undefined, 1, 2]` 取完三块屏且变化帧按屏序号顺序上送;原两块屏轮询用例继续通过。
- **边界(如实说明)**:仍是 2.5 秒一拍的变化帧采样,不是逐帧视频流;无语音连接时不后台看屏;本机当前只有一块活动显示器,本批未重跑真实双显示器 Tauri 实时 E2E(同拍多屏由隔离单测覆盖,双屏真实取帧与视觉摘要沿用第三十七批真实会话留证);无界面文案变更、未新增 Tauri 命令或第二套截屏通道。

### 8.93 官方 Skydive 对齐第四十二批:持续看屏随帧回执显示器总数并裁掉旧屏摘要(平台独占:Windows 桌面端语音前端 + 共享 api-client + ai-service)

- **真实缺陷**:多屏热插拔或拔掉副屏后,桌面壳回执的显示器总数变少,但 `LiveScreenFrameContext` 里旧屏幕的最新图、摘要和待分析索引仍保留,下一轮语音上下文仍可能把已不在布局里的“第2块屏/第3块屏”当成当前画面;旧布局晚到的屏帧还可能把已裁掉的旧屏摘要写回来。
- **实现**:共享 `VoiceStreamClient.sendScreenFrame()` 新增可选 `displayCount`(只接受正整数并夹到 1–16,非法值不写字段,保持旧客户端报文兼容);`use-realtime-voice.ts` 在变化帧上送时带上桌面壳最近一次回执的显示器总数;`voice_stream.py` 把 `displayCount` 透传给 `LiveScreenFrameContext.submit()`;服务端新增 `normalize_display_count()` 与 `_apply_display_limit()`,收到更小的显示器总数时立即裁掉超出数量的最新图/摘要/待分析索引,视觉分析返回时再检查一次上限避免在途旧屏结果写回,晚到的旧布局屏帧静默忽略且不写统计;未带 `displayCount` 的旧客户端保持原行为(仍最多 4 块屏)。
- **测试**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **71 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过;新增“显示器总数从 2 缩到 1 后裁掉旧第2块屏且晚到 `displayIndex=1` 帧被忽略”单测,并扩展现有 WS 用例验证下一轮 `screen_context` 不再出现旧第2块屏摘要;共享 api-client `vitest run` **5 passed**;隔离 Web 切片两文件 **23 passed**。
- **边界(如实说明)**:本批只解决多屏数量变化时旧屏摘要残留与晚到旧帧回写,仍是 2.5 秒变化帧采样,不是逐帧视频流;WS 用例里的视觉摘要为模拟模型结果,未做真实拔插显示器 E2E;无界面文案变更、未新增 Tauri 命令或第二套截屏通道。

### 8.94 官方 Skydive 对齐第四十三批:恢复确认后的重试动作在途改口同样先收尾再接管(平台独占:ai-service + Windows 桌面端语音链路)

- **真实缺陷**:第四十批只给首次目标流程加了独立任务 + `asyncio.shield` + 排空接管;`_retry_desktop_goal_after_resume()` 仍直接 `await` 重试调用,用户在其重试动作在途改口时会立刻取消重试并按 `cancelled_in_flight` 补发急停 + 本机确认,即使当前动作几十毫秒就能自然收尾,需要再确认一次。
- **实现**:`_retry_desktop_goal_after_resume(payload, user_id, activity)` 把恢复确认后的重试也放进独立任务并用 `asyncio.shield` 等待;被新话/打字打断时复用同一个 `_drain_in_flight_desktop_goal(retry_work, activity)`:重试还没动手就立即取消,有动作在途则在既有 `_TAKEOVER_DRAIN_TIMEOUT_S`(12 秒)内等当前一步自然收尾,`stop_requested` 阻止后续旧步骤派发,收尾后不补 `session_stop`,新口令接管同一会话;超时或排空期间再次打断仍返回 `stop_needed=True` 回退急停 + 本机确认。`run_desktop_goal()` 捕获 `DesktopGoalInterrupted` 后原样上抛,不再被外层 `cancelled_in_flight` 覆盖真实接管结论。
- **测试**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **73 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过;新增两项用例:①恢复确认后重试的两步计划在首步动作在途被改口,首步自然收尾、第二步不再派发、不补急停、只做了一次 `session_resume`;②重试动作卡死超过排空上限仍补发 `stop_desktop_session_after_interrupt` 且缓存清空。
- **边界(如实说明)**:仍只在当前动作 12 秒内自然收尾时实现无感接管;动作超过 12 秒未收尾或排空期间再次被打断时仍需急停与本机确认恢复;不新增工具名、桌面动作、Tauri 命令/权限或第二套动作通道;本批为服务端语音链路改动,无界面变更。

### 8.95 官方 Skydive 对齐第四十四批:持续看屏摘要绑定最新帧与失败清旧(平台独占:ai-service)

- **真实缺陷**:`LiveScreenFrameContext._analyze()` 看图返回后直接写摘要,如果同一块屏在等视觉模型期间又来了更新一帧,旧帧结果仍会覆盖摘要;如果最新一帧视觉分析失败或返回空摘要,上一帧的旧摘要还会留在 `_summaries` 里,下一轮语音可能把旧画面当当前画面播报。
- **实现**:为每块屏维护 `_generations` 帧序号,`submit()` 接收新帧时递增;`_analyze()` 在调用视觉前记录当前序号,返回后先核对显示器上限与序号,序号已变化就丢弃旧帧结果(更新帧仍在 `_pending` 里,会继续分析最新帧);最新帧分析失败、异常或返回空摘要时清掉该屏旧摘要;显示器总数缩小时同步清掉超出数量的帧序号,`close()` 清空全部帧序号。仍复用既有 `LiveScreenFrameContext` / `_tool_vision_analyze` / `take_images_with_report` 链路,不新增第二套截屏或看图实现。
- **测试**:隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` **75 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过;新增两项用例:①第一帧在途看图时同屏提交新帧,旧结果丢弃、最终摘要为最新帧且只统计一次成功分析;②最新帧视觉失败后旧摘要被清空,不再回传旧画面。
- **边界(如实说明)**:本批只保证服务端摘要与最新收到帧一致,仍是 2.5 秒变化帧采样,不是逐帧视频流;单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;无界面变更。

### 8.96 官方 Skydive 对齐第四十五批:语音流异常断开自动收尾会话并允许重新开启(平台独占:Windows 桌面端语音前端 + 共享 api-client)

- **真实缺陷**:`VoiceStreamClient` 底层 WebSocket 异常断开(网络掉线/对端直接关连接)时只把状态改成 `closed`,没有向订阅方补发 `closed` 事件;`useRealtimeVoice` 只在收到服务端 `closed` 文本帧时把状态改回 `idle`,异常断开后仍停在 `listening`/`speaking`、`screenWatch` 保持开启、`clientRef` 未清空,用户再次点开始会被 `if (clientRef.current) return` 挡住,无法重新开启语音会话;服务端主动下发 `closed` 时也未释放麦克风采集、播放队列、音量定时器与 HUD 监听。
- **实现**:共享 `VoiceStreamClient` 在连上后的 `socket.onclose` 中补发一次 `{type:'closed',sessionId}`(服务端已下发 `closed` 或本地主动 `close()` 时不重复补发);`useRealtimeVoice` 抽出唯一的 `cleanupVoiceSession()` 收尾函数,本地 `stop()`、服务端 `closed` 与异常断开补发事件全部复用同一份清理(停止采集轨/播放队列/音量定时器、解绑 HUD 监听、清空看屏状态、关闭客户端并释放 `clientRef`),事件监听增加旧连接守卫,避免旧连接迟到事件误清新会话。
- **测试**:共享 api-client `vitest run` **7 passed**(新增 2 项:对端异常断开补发一次 `closed` 且服务端已发不重复、本地主动 close 不补发);隔离 Web 切片两文件 **24 passed**(新增“语音流异常断开自动收尾并可重新开启会话”用例,覆盖 `screen_watch` 开启中掉线→回到 idle→调用关闭 HUD→再次 start 成功建立新连接)。
- **边界(如实说明)**:本批不新增语音识别/桌面动作能力,不改协议字段与界面文案;仍不做自动重连(重连即新会话,需用户重新开启),真实网络掉线/服务端强断未做真实浏览器 E2E,单测用 FakeSocket 模拟底层 `onclose`。

### 8.97 官方 Skydive 对齐第四十六批:连续看屏空摘要真正清旧 + 静态屏视觉瞬时失败自动重试恢复(平台独占:ai-service)

- **真实缺陷**:第四十四批文档写明“最新帧分析失败、异常或返回空摘要时清掉旧摘要”,但代码只在视觉返回非 `ok` 或异常时清理;视觉返回 `ok:true` 但 `analysis` 为空或只有空白时仍走成功分支不覆盖摘要,上一帧旧摘要会继续留在下一轮语音上下文。其次,连续看屏只依赖桌面端变化帧上送:如果最新一帧的视觉分析瞬时失败(网络抖动/视觉模型报错/空返回),旧摘要被清掉后静态屏幕不会再有变化帧,服务端就一直停留在“这块屏没有摘要”的状态,无法自动恢复,用户得移动窗口或重新开启看屏。
- **实现**:`voice_desktop_actions.LiveScreenFrameContext` 新增每屏失败计数 `_failures`、待重试时刻 `_retry_at` 与唤醒事件 `_wake`;`LIVE_SCREEN_RETRY_DELAYS_S = (3.0, 10.0)` 限定首判失败后最多自动重试两次。`_analyze()` 把 `ok:true` 但裁剪后为空的结果与失败/异常统一按“没看清”处理:先清掉该屏旧摘要,再按退避间隔把这块屏排入重试;等待期间若同一块屏来了新帧,`submit()` 会重置该屏失败计数并立即唤醒分析任务先看新帧,若显示器总数缩小则同步裁掉超出屏的失败/重试记录。成功写入摘要后清空失败记录;重试预算耗尽后停止,不无限刷视觉模型;`close()` 清空全部重试状态。复用既有 `LiveScreenFrameContext` / `_tool_vision_analyze` / `asyncio` 链路,未新增帧类型、协议字段、视觉工具或第二套看屏通道。
- **测试**:`tests/test_voice_desktop_actions.py` 新增三项:①最新帧 `ok:true` 但 `analysis` 为空白时清掉旧摘要且不记成功分析;②静态屏首判失败后无需新帧、自动重试两次成功恢复摘要;③连续失败在首判 + 两次重试后停止,提交新帧后重置预算并成功。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **78 passed, 1 warning**,两个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:本批只保证服务端拿到的最新画面在视觉瞬时失败/空返回后能清旧并有限重试恢复,仍是 2.5 秒变化帧采样,不是逐帧视频流;桌面端仍只在显式开启持续看屏且语音会话活跃时上送变化帧;重试等待为服务端内存任务,连接关闭即取消;单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;无界面变更、未新增工具或 Tauri 命令。

### 8.98 官方 Skydive 对齐第四十七批:隐私屏蔽/前台读取失效时立刻清掉连续看屏旧画面摘要(平台独占:ai-service)

- **真实缺陷**:连续看屏期间,如果前台切到桌面端隐私屏蔽应用(密码管理器/隐私标题/密码输入框等)或前台窗口读取失败,`ScreenWatcher` 会清空它自己的前台窗口缓存并把 `screen_watch` 空焦点同步给 HUD;但 `LiveScreenFrameContext` 里之前截到的画面、最新图和视觉摘要仍保留,下一轮语音或“刚才屏幕上是什么”回看仍会把隐私窗口之前的旧屏幕内容当作当前画面播报;如果此时服务端正在看图,晚到的旧帧结果还会在屏蔽期间写回旧摘要。
- **实现**:`LiveScreenFrameContext` 新增 `clear()`:递增每屏帧序号让在途视觉结果失效,清空 `_latest_images/_summaries/_failures/_retry_at/_pending`,重置轮转起点并唤醒等待中的分析任务;`voice_stream._sync_screen_watch_state()` 在持续看屏仍开启(`enabled=True`)但当前前台窗口为空时调用 `live_screen.clear()`。判断直接复用既有 `ScreenWatcher` 的 `screen_watch` 状态回调(隐私屏蔽会令 `active_window` 返回 `PRIVACY_SHIELDED`,读取失败/隐私栏都会走同一空焦点分支),未新增桌面端协议字段、Tauri 命令、截屏通道或第二套隐私判断。
- **测试**:`tests/test_voice_desktop_actions.py` 新增两项:①`LiveScreenFrameContext.clear()` 清空旧摘要并让看图期间在途的旧帧结果无法写回,之后新帧正常生成摘要;②真实语音 WS 用例中先上送屏幕帧生成摘要并确认进入下一轮上下文,再把 `read_screen_context` 切为空模拟进入隐私屏蔽/前台读不到,等 `ScreenWatcher` 报空焦点后下一轮上下文不再含“连续看屏最新画面”或旧摘要。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **80 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:在服务端能感知“当前前台窗口读不到/被隐私屏蔽”的边界清旧摘要;不改变桌面端 `screenshot_screen` 自身的隐私屏蔽规则,也不做真实密码管理器窗口的桌面端 E2E(单测用 `read_screen_context` 返回空模拟隐私屏蔽后的空焦点);仍是 2.5 秒变化帧采样而非逐帧视频流;无界面变更、未新增工具或 Tauri 命令。

### 8.99 官方 Skydive 对齐第四十八批:首次语音建连失败也走统一收尾并允许立即重试(平台独占:Windows 桌面端语音前端)

- **真实缺陷**:`useRealtimeVoice.start()` 在首次 `client.connect()` 失败时只把状态改为 `error`、把 `clientRef` 置空,没有走第四十五批抽出的统一 `cleanupVoiceSession()`:建连前注册的 HUD 快捷口令、静音切换与 HUD 文字框监听没有解绑,半开/仍处于 connecting 的 `VoiceStreamClient` 没被 `close()`,看屏与音频态也未清空。后果是用户首次连接失败后再次点开始,旧 HUD 监听闭包残留并可能不断累积,旧底层 socket 只能等自身超时才释放。
- **实现**:`start()` 的 `connect/start` 异常分支先调用唯一 `cleanupVoiceSession()`(解绑三路 HUD 监听、关闭半开客户端并释放引用、停止采集/播放/音量定时器、清空看屏状态与桌面 HUD),再设置用户可读错误文案并把状态置为 `error`,同时把 `cleanupVoiceSession` 补进 `start` 的依赖数组。未新增第二套清理函数、协议字段、Tauri 命令或界面文案。
- **测试**:`apps/web/src/hooks/__tests__/use-realtime-voice.test.ts` 的 `FakeSocket` 新增一次性首连失败开关,新增用例模拟首次 `onerror`(未 `onopen`)→ 断言状态为 `error`、错误文案为“语音连接失败”、两路 HUD 监听已解绑、关闭 HUD 已调用、失败 socket 已关闭;随后再次 `start()` 能新建连接并正常进入 `listening`、重新注册 HUD 监听。隔离 Web 切片两文件 `vitest run` → **25 passed**(`use-realtime-voice.test.ts` 19 项、`desktop-hud-voice.test.ts` 6 项)。
- **边界(如实说明)**:本批只补齐首次建连失败的统一收尾,不新增自动重连(重连仍是用户重新开启的新会话);首次连接失败未做真实浏览器断网 E2E,由 `FakeSocket` 模拟底层 `onerror`;无界面变更、无新截图。

### 9.00 官方 Skydive 对齐第四十九批:隐私屏蔽期间晚到旧帧不得重新写回画面摘要(平台独占:ai-service)

- **真实缺陷**:第四十七批只在 `ScreenWatcher` 上报空焦点的那一刻调用一次 `LiveScreenFrameContext.clear()`;清空之后、前台仍处于隐私屏蔽/读不到窗口期间,如果还有一帧在切换前截到但晚到的 `screen_frame` 到达(网络排队或取帧与轮询错拍),`submit()` 仍会接收并送视觉模型分析,把隐私窗口之前的旧画面摘要重新写回来,下一轮语音又会把旧屏幕内容当当前画面。
- **实现**:`LiveScreenFrameContext` 新增前台可读性门控 `_foreground_blocked` 与 `set_foreground_available(available)`:不可读时置位并清空现有画面/摘要/重试状态,可读时解除门控;`submit()` 在图片格式校验通过后若处于门控期则静默返回成功但不计数、不生成新帧序号、不送视觉分析,避免对客户端报错刷屏;`voice_stream._sync_screen_watch_state()` 统一调用 `set_foreground_available(bool(focus_window) if enabled else True)`,持续看屏停止时解除门控;`close()` 同步复位。复用既有 `ScreenWatcher` 空焦点回调与 `LiveScreenFrameContext` 链路,未新增帧类型、协议字段、Tauri 命令或第二套隐私判断。
- **测试**:新增 `test_live_screen_frame_context_foreground_unavailable_blocks_late_frames`:先正常生成摘要→置为不可读后旧摘要立刻清空且晚到帧被静默拒绝(统计不增、视觉模型未收到该帧)→恢复可读后新帧重新生成摘要。扩展现有 WS 用例 `test_ws_screen_frame_summary_cleared_when_foreground_unreadable_after_privacy`:隐私屏蔽期间发送晚到帧 `BBBB` 后下一轮语音上下文仍无“连续看屏最新画面”或旧摘要且视觉调用序列不含 `BBBB`;前台恢复可读后再送 `CCCC` 才进入下一轮上下文(视觉调用序列恰为 `AAAA`、`CCCC`)。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **81 passed, 1 warning**,3 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:仍只在服务端能感知前台窗口为空(隐私屏蔽/读取失败)时触发门控;不改变桌面端 `screenshot_screen` 自身隐私规则,未做真实密码管理器窗口桌面端 E2E(单测用 `read_screen_context` 返回空模拟);仍是 2.5 秒变化帧采样而非逐帧视频流;无界面变更、无新截图。

### 9.01 官方 Skydive 对齐第五十批:停止看屏再重新开始时清掉上一轮画面摘要(平台独占:ai-service)

- **真实缺陷**:同一语音会话里用户说“别看了”停掉持续看屏后,`ScreenWatcher.stop()` 只清了前台文字缓存,`LiveScreenFrameContext` 里上一轮的截图摘要仍保留;随后再说“开始看屏”时,在新一轮第一帧变化画面到达并被分析之前,下一轮语音的“连续看屏最新画面”会直接复用上一次看屏留下的旧摘要,既不是当前画面,也可能在停止看屏后继续残留旧屏幕内容。
- **实现**:`voice_stream._sync_screen_watch_state()` 在持续看屏关闭(`enabled=False`)时调用既有的 `live_screen.clear()`(清空最新图、摘要、帧序号、失败/重试与待分析集合,并作废在途旧帧结果),再解除前台门控;开启时仍按 `set_foreground_available(bool(focus_window))` 做隐私与可读性门控。复用既有 `clear()` 与 `set_foreground_available()` 单一实现,未新增字段、协议、工具或第二套清理逻辑。
- **测试**:新增 `test_ws_screen_frame_summary_cleared_when_watch_stops_and_restarts`:先开启看屏并上送 `AAAA` 生成“上一轮看屏的旧画面摘要”→ 说“别看了”停止 → 同一连接再说“开始看屏” → 在新帧到达前提问,上下文仍保留当前前台窗口文字但不含“连续看屏最新画面”和上一轮旧摘要 → 上送 `CCCC` 后才生成“重新开始看屏后的新画面”并进入上下文(视觉调用序列恰为 `AAAA`、`CCCC`)。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **82 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:只清理停止后残留的上一轮视觉画面摘要,不改变“必须显式说开始看屏才会看屏”的产品约束,也不做自动后台看屏;单测视觉模型为模拟返回,未做真实视觉模型实时 E2E;无界面变更、无新截图。

### 9.02 官方 Skydive 对齐第五十一批:画面持续变化时旧帧完成可先补位,不再让摘要永远空白(平台独占:ai-service)

- **真实缺陷**:第四十四批为防旧帧覆盖新摘要,规定看图期间来了新帧就丢弃在途结果、下一轮再分析最新帧。但 `_analyze` 是单循环串行看图:桌面端每 2.5 秒上送变化帧,而一次视觉分析可能耗时数秒到三十多秒;只要屏幕在变化、每帧都在分析完成前被更新帧超越,旧结果就全部被丢弃,该屏摘要会一直为空,用户问“现在屏幕上是什么”反而只得到“没有最新画面”。
- **实现**:`LiveScreenFrameContext` 新增 `_epoch`(每次 `clear()`/`close()` 递增)与每屏已发布摘要的帧序号 `_summary_generations`。在途视觉完成后:① 若 `_epoch` 已变(隐私屏蔽清空、停止看屏、连接关闭)仍直接作废,绝不写回旧画面;② 若同屏已来了更新帧,但本次完成结果对应的帧序号比当前已发布摘要更新且摘要非空,则先把它发布为该屏的临时最新摘要并计入成功分析,随后下一轮仍继续分析最新帧;若旧帧结果为空或失败则不动当前摘要;③ 最新帧成功照旧覆盖并更新摘要序号,最新帧空/失败才清掉旧摘要并按既有退避重试。这样摘要只会向更新帧前进、不会被旧帧倒写,也不会在持续变化时永远空白;显示器数量缩小同步裁剪摘要序号,`clear()`/`close()` 清空。复用既有 `LiveScreenFrameContext` / `_tool_vision_analyze` 链路,未新增帧类型、协议字段、并发视觉调用或第二套看屏通道。
- **测试**:将原“旧帧结果丢弃”用例升级为 `test_live_screen_frame_context_publishes_completed_frame_while_newer_pending`:第一帧 `AAA0` 在途时同屏提交 `BBB0`,释放第一帧后第二帧视觉开始前断言摘要已先用“旧画面”补位且统计为 `(2,1)`;释放第二帧后最终摘要为“新画面”、统计 `(2,2)`,视觉调用序列恰为 `AAA0`、`BBB0`。原有隐私清空作废在途结果、空摘要/失败清旧、有限重试、显示器裁剪等用例全部通过。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **82 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:这是串行视觉分析下的“最新已完成帧”补位策略,不是并发多帧视频理解,也不是逐帧视频流;屏幕持续高速变化时摘要仍会滞后于最近一帧,但不再永久空白;真实视觉模型时延与实时画面变化的 E2E 未在本机复测(单测视觉为模拟等待/返回);无界面变更、无新截图。

### 9.03 官方 Skydive 对齐第五十二批:语音握手超时兜底 + 异常断开明确告知用户(平台独占:Windows 桌面端语音前端 + 共享 api-client)

- **真实缺陷一(握手无超时)**:`VoiceStreamClient.connect()` 只等浏览器/宿主 WebSocket 的 open/error/close;网络黑洞或代理卡住时可能长时间停在 `connecting`,用户既没报错也无法重试。**真实缺陷二(异常断开静默回待命)**:对端异常断开/网络掉线时第四十五批已能自动收尾并可重新开始,但界面只回到待命且不提示原因,用户容易误以为还在听。
- **实现**:① 共享 `VoiceStreamClient` 增加 `connectTimeoutMs`(默认 10 秒,<=0 可关闭)与握手计时器:超时后以“语音连接超时”拒绝 Promise、状态置 `error`、标记本地关闭并关闭半开连接,同时 `readyState/onopen/onerror/onclose` 增加当前 socket 守卫与 `settled` 守卫,超时后迟到的 open/close 不会把状态改回去、不会补发 `closed`,旧连接迟到 close 也不会误清新连接。② 对端异常断开补发的 `closed` 事件新增 `reason: 'transport'`(服务端正常 `closed` 与本地 `stop()` 不带);`useRealtimeVoice` 收到后先走既有 `cleanupVoiceSession()`,再设置“语音连接已断开，请重新开始语音”并进入 `error` 态,用户重新开始后错误文案清空。复用既有统一清理、既有错误文案展示(弹窗详情区直接用 `errorText`)与既有事件监听,未新增协议帧类型、界面布局或第二套清理函数。
- **测试**:共享 api-client 新增“连接握手超时会拒绝并关闭半开连接，不补发 closed”:20ms 超时 → 拒绝“语音连接超时”、状态 `error`、socket 已关闭,随后迟到的 `open/drop` 不改状态也不发事件;隔离 `vitest` → **8 passed**。Web 更新异常断开用例:掉线后状态为 `error`、文案为“语音连接已断开，请重新开始语音”、关闭 HUD 已调用,再次 `start()` 进入 `listening` 且旧断开文案已清;隔离 Web 切片两文件 → **25 passed**。原有首次建连失败自动清理用例继续通过。
- **边界(如实说明)**:连接超时默认 10 秒且可由调用方配置,未做真实浏览器断网/代理黑洞 E2E(由 FakeSocket 与短超时单测覆盖);仍不自动重连(重连即用户重新开启的新会话);异常断开提示沿用现有 `errorText` 展示区,未改界面布局;无新截图。

### 9.04 官方 Skydive 对齐第五十三批:语音重复启动去重 + 持续看屏异常拍清旧状态(平台独占:Windows 桌面端语音前端 + ai-service)

- **真实缺陷一(快速连点重复建连)**:`useRealtimeVoice.start()` 只在开头检查 `clientRef.current`,但真正创建客户端要等 `await getDesktopSkydiveSettings()` 返回后才发生;等待期间再次触发 `start()` 会各建一条 `VoiceStreamClient`、各绑一组 HUD 快捷口令/文字框监听并各自申请麦克风,前一条连接失去引用无法被停止,形成后台泄漏。**真实缺陷二(看屏异常拍残留旧焦点)**:`ScreenWatcher._loop` 捕获单拍异常时只清空屏幕缓存,未清空 `_focus_window` 也未回调空焦点,桌面 HUD 会继续显示旧前台窗口,连续看屏上下文也可能保留上一拍摘要。
- **实现**:① `useRealtimeVoice` 新增仅本地的 `startingRef` 进行中标记,`start()` 开头同时检查 `clientRef.current || startingRef.current`,整个启动流程(`await 设置`到建连/开流)包在 `try/finally` 中,无论成功、提前退出还是抛错都在 `finally` 复位;未改协议、未新增连接层或第二套清理逻辑。② `ScreenWatcher._loop` 的单拍异常分支在 `self._cache.clear()` 后,若此前有已公布焦点则清空 `_focus_window` 并复用既有 `_notify_state(True, "")` 通知 HUD 与连续看屏清空;下一拍成功后仍按原逻辑恢复真实焦点,未新增回调或状态字段。
- **测试**:Web 新增“快速连点两次 start 只建立一条连接并注册一组 HUD 监听”:首次设置读取挂起时连续调用两次 `start()`,放行后断言 `FakeSocket` 仅 1 个实例、快捷口令与文字框监听各只注册一次、状态进入 `listening`;隔离 Web 切片两文件 → **26 passed**。AI 服务新增 `test_screen_watcher_loop_exception_clears_cache_and_reports_empty_focus`:首拍成功后让 `poll_once` 抛一次异常,断言状态回调出现 `(True, "")`、恢复后回到真实前台窗口、停止后以 `(False, "")` 收尾;隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **83 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:重复启动由单测模拟设置读取挂起覆盖,未做真实 Tauri 内连续点击 E2E;看屏异常拍由单测让轮询抛错覆盖,未做真实桌面桥故障注入 E2E;无界面布局变更、无新截图。

### 9.05 官方 Skydive 对齐第五十四批:语音断线有界自动重连 + 保留看屏意图(平台独占:Windows 桌面端语音前端 + 共享 api-client + ai-service)

- **真实缺陷**:上一批遇到网络掉线/对端异常断开时只清理并报错,用户必须手动重新点开始;即使原本正在持续看屏,也要重新说“开始看屏”。这与 Skydive 的网络容错连续体验仍有真实差距。
- **实现**:① `useRealtimeVoice` 增加有界自动重连:异常断开后保留用户看屏意图与当前对话文本,按 `500/1500/3000ms` 退避最多重连三次,期间状态为 `connecting` 并提示“网络波动，正在重连语音（n/3）…”;成功即恢复聆听并清掉重连提示,三次均失败才走既有统一收尾并提示“语音连接已断开，请重新开始语音”。用户主动 `stop()` 或手动重新 `start()` 会取消待执行重连,不偷偷建连。② `VoiceStreamClient` 新增幂等 `startScreenWatch()` 发送 `watch_start`;服务端收到后复用 `run_desktop_watch("start")` 恢复持续看屏,失败回报 `screen_watch(enabled:false)`,不产生额外聊天回复;复用既有 `ScreenWatcher` 与状态同步,未新增界面布局或第二套清理逻辑。
- **测试**:Web 隔离切片两文件 → **28 passed**(新增断线自动重连并恢复看屏/保留对话文本、三次重连失败后可手动重开、等待重连期间 stop 取消不再建连);共享 api-client 隔离 → **9 passed**(新增 `watch_start` 仅在 open 连接发送);AI 服务隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **85 passed, 1 warning**(新增 `watch_start` 恢复看屏且不触发聊天、屏幕不可读时回报禁用),2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:重连由 FakeSocket 与短退避单测覆盖,未做真实浏览器断网/代理黑洞 E2E;重连会建立服务端新会话(对话上下文由新会话重建,不恢复未完成音频缓冲);无界面布局变更、无新截图。

### 9.06 官方 Skydive 对齐第五十五批:多屏连续看屏并发看图(平台独占:ai-service)

- **真实缺陷**:`LiveScreenFrameContext._analyze()` 是单循环串行调用视觉模型,两块屏同时有变化时第 2 块屏必须等第 1 块屏看完(单次视觉可能数秒到三十多秒),副屏摘要与用户追问都被慢屏拖住。这仍不是逐帧视频流,但属于“并发多帧/多屏理解”的可落地一步。
- **实现**:把单循环拆成“按屏调度 + 每屏至多一个在途看图任务”:同一块屏仍保持串行并合并最新帧(旧帧完成时按既有单调代次补位/丢弃规则处理,不会并发重复看同一块屏),不同显示器则各自并发调用视觉模型、互不阻塞;`clear()`/显示器裁减/`close()` 会取消对应在途任务并由既有 epoch 守卫彻底作废旧结果。复用现有重试退避、隐私门控、摘要发布逻辑,未新增协议字段或视觉通道。
- **测试**:新增 `test_live_screen_frame_context_analyzes_displays_concurrently`:第 1 块屏视觉调用挂起不返回时,第 2 块屏新帧先完成并产出摘要“第2块屏：快屏”,放行第 1 块屏后合并为“第1块屏：慢屏；第2块屏：快屏”、统计 `(2,2)`;原有旧帧补位用例增加断言“同屏旧帧未返回前不启动第二个视觉调用”,证明同屏仍严格串行。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **86 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:多屏并发只在单测用事件屏障验证,本机仅 1 块活动显示器未做双屏实时 E2E;同一屏仍是每 2.5 秒变化帧采样 + 串行最新帧分析,不是逐帧视频流;屏幕高速变化时单屏摘要仍可能滞后;无界面变更、无新截图。

### 9.07 官方 Skydive 对齐第五十六批:同屏有界并发多帧看图(平台独占:ai-service)

- **真实缺陷**:上一批只让不同显示器并行,同一块屏仍严格一帧看完再开下一帧;高速变化画面下若单次视觉耗时 10~30 秒,新帧只能干等,吞吐只有 1 帧/耗时。这离“并发多帧理解”仍差一步。
- **实现**:`LiveScreenFrameContext` 在途表改为每屏任务集合,常数 `LIVE_SCREEN_MAX_ANALYSIS_PER_DISPLAY = 2`:同一块屏最多两帧并发看图,第三帧排队等待空位,不无限刷视觉模型;旧帧完成时仅在更新帧仍在排队/在途且自身摘要更新时才临时补位,若更新帧已成功发布或失败清空则旧帧结果绝不倒写/复活过期画面(`_generations` 单调守卫 + `newer_active` 检查);`clear()`、显示器裁减、`close()` 取消该屏全部在途任务。复用现有 epoch 隐私门控、重试退避与多屏并发调度,未新增协议字段。
- **测试**:更新旧帧补位用例为“同屏两帧并发看图,旧帧先完成先补位、新帧完成后覆盖为最终摘要”;新增 `test_live_screen_frame_context_bounds_concurrency_and_keeps_summary_monotonic`:同一屏连送 AAA0/BBB0/CCC0 时前两帧同时在看图、第三帧排队;BBB0 先完成发布“画面BBB0”,旧帧 AAA0 后完成不倒写;空位释放后 CCC0 完成发布“画面CCC0”,统计 `(3,2)`。隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py` → **87 passed, 1 warning**,2 个相关 Python 文件 `py_compile` 通过。
- **边界(如实说明)**:同屏并发上限 2 是本机有界并发,不是官方那种逐帧视频流;帧仍由桌面壳每 2.5 秒变化门控上送,高速变化时最新摘要仍可能滞后;单测为事件屏障模拟视觉时延,未做真实视觉模型时延/高速画面 E2E;无界面变更、无新截图。

### 9.08 官方 Skydive 对齐第五十七批:语音断线重连续接同一服务端对话线程

- **真实缺陷**:第五十四批自动重连后虽然恢复了看屏意图与界面文本,但新连接 `start` 帧没带上一轮的 `threadId`,服务端会新建线程,导致服务端多轮历史(`_VOICE_HISTORY`)与引擎线程上下文丢失;用户重连后问“刚才那个呢”会接不上。
- **实现**:复用服务端既有 `start.threadId` 能力,不新增协议。`VoiceStreamClient` 记录 `started` 回执的 `threadId` 并提供 `getThreadId()`;`useRealtimeVoice` 在收到 `started` 时保存到 `voiceThreadIdRef`,仅断线自动重连时把该 `threadId` 随 `start` 帧带回,服务端沿用同一线程及最近 6 轮历史;全新开始、手动重开或三次重连耗尽后的最终收尾清空该标识,不串到下一场会话。
- **测试**:api-client 新增 `started` 回执记录线程标识用例(10 passed);Web 重连用例断言第二连接 `start` 帧带 `threadId='th_voice_1'`,并断言三次重连失败后手动重开的新 `start` 帧不带旧线程标识(28 passed)。无服务端改动。
- **边界(如实说明)**:只续接服务端对话线程与最近 6 轮文本历史,不恢复断线前未提交的 PCM 音频缓冲、正在生成/播放的当轮回复;仍缺真实浏览器断网/代理黑洞 E2E;无界面变更、无新截图。

### 9.09 官方 Skydive 对齐第五十八批:断线重连期间保持采集并补发缓存语音帧

- **真实缺陷**:第五十四批自动重连会在断开瞬间停掉麦克风采集并清空采集缓冲;重连等待期间用户继续说/刚说了一半,重连后不会进入服务端,停顿就会丢话。
- **实现**:重连路径(仅异常断开且原采集仍存活时)保留同一条麦克风流与采集管线,不再重复申请麦克风;重连等待期间凑满 100ms 的语音帧进入有界补发队列 `VOICE_RECONNECT_AUDIO_MAX_FRAMES=100`(最多 10 秒,超出丢最旧,防内存无限增长);新连接建好且 `start` 帧发出后按序补发缓存帧,再恢复看屏控制帧;全新开始、用户停止/手动重开或三次重连耗尽后的最终收尾仍完整停采集并清空队列。
- **测试**:新增用例模拟真实采集管线:开始后收到 `getUserMedia` 一次,断线后不重新申请麦克风,重连等待期间产生一帧 3200 字节 PCM,第二连接打开后该帧被补发;隔离 Web 切片两文件 **29 passed**。无服务端改动。
- **边界(如实说明)**:只缓存断线期间最多 10 秒的未发送 PCM 帧;正在生成/播放的当轮回复仍不跨断线恢复;靠 FakeAudioContext 事件模拟麦克风,未做真实物理麦克风或真实浏览器断网 E2E;无界面变更、无新截图。

### 9.10 官方 Skydive 对齐第五十九批:持续看屏自适应采样节拍

- **真实缺陷**:持续看屏此前固定每 2.5 秒一拍,即使某一拍刚上送了变化画面、画面正在快速变化,也要等满 2.5 秒才看下一次;静态屏也按同一节拍空轮询。
- **实现**:把端侧看屏轮询从固定 `setInterval(2500)` 改为拍完自排下一拍:`VOICE_WATCH_ACTIVE_INTERVAL_MS=1200`(本拍至少上送一帧变化画面)、`VOICE_WATCH_IDLE_INTERVAL_MS=2500`(静态/无变化)。串行排程不重叠,停止看屏或会话结束时清掉待执行定时器;复用原有变化帧门控、多屏轮询与隐私门控,未新增协议字段或服务端改动。
- **测试**:隔离 Web 切片两文件 **30 passed**(新增自适应节拍常量与顺序断言;原有看屏多屏轮询用例继续通过)。无界面变更、无新截图。
- **边界(如实说明)**:仍是画面变化帧采样(活跃最快 1.2 秒一拍),不是逐帧视频流;本机仅 1 块活动显示器,未做双屏实时 E2E;未做真实视觉模型时延/高速画面 E2E。

### 9.11 官方 Skydive 对齐第六十批:断线重连不掐断已收到的回复音频

- **真实缺陷**:第五十四至五十九批已补齐自动重连、对话线程与上行语音帧,但异常断开进入重连清理时会停掉播放器并清空播放队列,也不保留 `speakingRef`;已收到并正在播放的回复音频会被硬掐断,重连成功后 `ready`/自测回退又把状态压回 `listening`,播放状态与实际听感不一致。
- **实现**:`cleanupVoiceSession(true)` 保留播放器、已排队音频源与 `speakingRef`/当前字幕,不再 `stopAllAudio()`;重连期间 `reconnectingRef` 标记覆盖整个重连等待,播放结束时状态回到 `connecting` 而不是提前 `listening`;`ready`、采集复用、开麦成功与无麦克风自测回退均按 `speakingRef` 决定落到 `speaking` 还是 `listening`,重连建好后不会打断正在播的上一轮音频;三次重连耗尽的最终收尾仍完整停播与清理,手动 stop/重新开始也一样。
- **测试**:隔离 Web 切片两文件 **31 passed**(新增重连等待期间音频源不被 `stop`/不被换掉、重连成功后仍保持 `speaking`、播完才回 `listening`;既有 30 passed 全部通过)。
- **边界(如实说明)**:只保留断线前已经下发到浏览器的回复音频段继续播完;服务端在断开时仍会取消当轮生成,尚未生成/未下发的后续回复段不会跨断线续接;由 FakeSocket/FakeAudioContext 单测验证,未做真实浏览器断网 E2E;无界面变更、无新截图。

### 9.12 官方 Skydive 对齐第六十一批:断线时正在生成的当轮回复可续接

- **真实缺陷**:第五十七批虽让重连带回同一 `threadId`,但服务端在连接 `finally` 中仍无条件 `_cancel_turn()`;断线瞬间正在转写/生成/合成的当轮回复被直接取消,重连后既收不到已生成一半的音频,也收不到完整 `final`,只剩已经下发到浏览器的那部分(第六十批)。
- **实现**:新增每轮独立的 `_VoiceTurnSink` 并按 `threadId` 登记;`_run_turn` 内所有文本/音频事件改由该发送器下发,发送失败或已脱离连接时按序缓冲。异常断线(非客户端显式 `close`、非 `interrupt/commit/text` 主动打断)且该轮仍在生成时,连接收尾只摘掉旧连接、不取消生成任务;重连 `start` 带回同一 `threadId` 且用户一致时,先补发断线期间缓冲的 `stt/segment_start/音频/segment_end/final/turn_end`(若已生成完),或接上仍在进行的一轮继续实时下发后续事件,重连后可继续用 `interrupt/text/close` 取消或接管;显式关闭与用户主动打断仍立即取消。缓冲只在进程内存保留:默认 60 秒 TTL(`VOICE_PENDING_TURN_TTL_S`)、最多 240 条事件(`VOICE_PENDING_TURN_MAX_EVENTS`),超出裁剪最旧事件;同时修正 `_cancel_turn` 对已结束任务未取回异常的问题。
- **测试**:AI 服务隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_stream_ws.py` → **19 passed, 1 warning**(新增 2 例:断线后生成继续、同线程重连补齐完整回复;重连赶上生成中、后续段直接续送到新连接;既有 17 例全部通过);自定义指令与桌面动作回归 2 文件 **92 passed, 1 warning**;`py_compile` 通过。
- **边界(如实说明)**:只覆盖单进程内存暂存,多 worker 部署或服务端重启不共享/不保留;重连需在默认 60 秒 TTL 内并带回同一 `threadId`;超过 240 条事件会丢最旧缓冲;未做真实浏览器断网/代理黑洞 E2E(由 TestClient 断开连接复现);无界面变更、无新截图。

### 9.13 官方 Skydive 对齐第六十二批:双活动显示器同会话持续看屏实拍验收

- **背景**:第五十六批已补齐同屏有界并发与多屏并行看图,但此后本机只有一块活动显示器,一直没能在单次语音会话里让两块真实显示器同时在线重跑持续看屏轮询。2026-12-25 22:13 现读本机恢复两块活动显示器(\\.\DISPLAY1 1280×720、\\.\DISPLAY2 1529×640 主屏),本批利用该真实环境完成验收,不改业务代码。
- **验收方式**:使用唯一 identifier `com.ihui.desktop.e2e.b62` 的隔离调试变体(不触碰正式桌面端)、隔离真实语音服务(当前 HEAD 的 `voice_stream.py`/`voice_desktop_actions.py`)和真实视觉模型;通过真实语音 WS 发文字口令“开始看屏”开启 `ScreenWatcher`,由真实 Tauri 桌面桥对 `displayIndex=0` 与 `displayIndex=1` 各自实时截屏(`maxWidth=1280`,回执 `liveDisplayCount=2`,两块屏均为 `live-tauri-screenshot`),再按前端多屏轮询顺序在同一拍上送两帧 `screen_frame`,等真实视觉摘要进入下一轮后问“刚才后台收到的第1帧和第2帧分别显示了什么?”(不含“看/屏幕”触发词,不重新截屏)。
- **实测结果**:`ok:true`;display0 1280×720(543651 字节)、display1 1280×536(242087 字节),两块屏均为当下实时截屏;`screenshot_screen` 执行 2 次、成功回执在提问前后均为 2(`noRescreenshotDuringAsk:true`);模型回复用“第一帧…第二帧…”分别准确描述两块屏当时真实内容,无拒答、无错误事件。证据:`D:/DevCaches/Temp/ihui-b62-e2e/watch-multi-screen-result-b62.json` 与同目录 `screen-1-d0.png`、`screen-2-d1.png`(真实桌面截屏,含当时屏幕内容,仅在本地留证)。
- **说明与边界**:重跑过程中出现一次桌面桥 8 秒截屏等待超时(E2E 驱动并发 active_window 导致),把 E2E 驱动等待上限提高到 20 秒后重跑通过;正式桌面端代码未改。本批仅补验证与文档,无界面变更、无新单测、无新截图交付;持续看屏仍是显式开启的变化帧采样加按屏有界并发摘要,不是逐帧持续视频流;无语音连接不后台看屏;端侧动作超过 12 秒未收尾或排空期间再次被打断仍需急停与本机确认恢复。

### 9.14 官方 Skydive 对齐第六十三批:恢复被并发收口回退的语音能力并补连接心跳

- **真实缺陷**:① 并发会话的批量收口/合并提交把 `packages/api-client/src/endpoints/voice-stream.ts` 回退到旧版,丢失握手 10 秒超时、连上后异常断开的 `closed(reason:'transport')`、`started` 线程标识记录与 `getThreadId()`、`startScreenWatch()` 及对应单测;`apps/ai-service/app/routers/voice_stream.py` 同时丢失 `watch_start` 重连恢复看屏、隐私/不可读门控 `set_foreground_available()` 和停止看屏清空摘要,而服务端测试仍按新版断言。② 语音 WebSocket 建好后没有任何心跳探测:网络被代理/运营商静默黑洞时底层 WebSocket 可能很久不回调 `onclose`,上层自动重连无法及时启动,用户会看到“没断但永远没反应”。
- **实现**:① 先恢复被回退源码:共享 `VoiceStreamClient` 恢复握手超时、异常断开 `closed(reason:'transport')`、线程标识读取与 `watch_start` 恢复看屏,同时保留 `6a50c1d679` 补上的看屏恢复方法;服务端恢复 `watch_start` 幂等恢复看屏、隐私期间门控晚到帧、停止看屏清空旧摘要。② 新增应用层心跳:共享客户端在连接 `open` 后每 `VOICE_HEARTBEAT_INTERVAL_MS = 10_000ms` 发 `{"type":"ping"}`,发出后 `VOICE_HEARTBEAT_TIMEOUT_MS = 10_000ms` 内没有收到任何服务端下行帧(不限于 pong)就主动判死连接、关闭底层 socket 并补发一次 `closed(reason:'transport')`,复用既有 500/1500/3000ms 有界自动重连、对话线程续接、回复音频续播与看屏恢复链路;本地 `close()`、服务端已下发 `closed` 与握手阶段不会误连/重复补发;`heartbeatIntervalMs/heartbeatTimeoutMs <= 0` 可关闭(测试与特殊宿主)。服务端新增 `ping` 文本帧分发,任意阶段立即回 `{"type":"pong"}`,不开启回合也不改会话状态。
- **测试**:共享 api-client 隔离 `vitest` → **12 passed**(恢复既有 10 项,新增 2 项覆盖周期 ping、pong/任意下行续命、静默超时判死补发 transport closed、迟到 onclose/本地 close 不重复补发、本地 close 停表);严格 `tsc --noEmit --strict` 通过。Web 隔离切片两文件 → **31 passed**(恢复后的真实客户端配合 hook 既有重连/线程/补发/续播/看屏用例全部通过)。AI 服务隔离 `pytest --noconftest ... tests/test_voice_stream_ws.py tests/test_voice_desktop_actions.py tests/test_voice_custom_instructions.py` → **112 passed, 1 warning**(其中 `test_voice_stream_ws.py` 20 passed,新增 1 例覆盖 start 前后 ping→pong 且不产生回合);`py_compile` 通过。
- **边界(如实说明)**:心跳是应用层 `ping/pong` 文本帧,不是 WebSocket 协议层 ping 帧(浏览器 WebSocket API 不能发协议 ping);默认最坏 20 秒判死(10 秒周期 + 10 秒应答等待),比 TCP 自身超时快但并非毫秒级;仍不做真实浏览器断网/代理黑洞 E2E(本轮用 FakeSocket 假时钟 + TestClient 真实协议验证);服务端 pending turn 仍只存单进程内存,多 worker/重启不保留;无界面变更、无新截图。

### 9.15 官方 Skydive 对齐第六十四批:真实 Edge 浏览器静默黑洞心跳实拍验收

- **背景**:第六十三批补了共享客户端 10 秒周期 ping + 10 秒无任意下行判死的应用层心跳,但当时只有 FakeSocket 假时钟 + TestClient 协议单测,仍缺真实浏览器遇到“连接看似还在、实际静默黑洞”的验证。
- **验收方式**:把当前提交的 `packages/api-client/src/endpoints/voice-stream.ts` 用 TypeScript 编译成浏览器模块,加载到真实 Edge headless(Chromium 159);本机启动两个真实 WebSocket 服务:`/alive` 收到 ping 回 pong,`/blackhole` 正常发 ready 后对 ping 永不回包也不主动断开 TCP;页面使用生产默认心跳配置(10 秒周期 + 10 秒超时)分别连接,结果通过 HTTP POST 回传落盘。
- **实测结果**:`ok:true`。`/alive` 连接跨过两个心跳周期后仍 `open`,服务端记录 `alivePings=2`、`alivePongs=2`; `/blackhole` 收到 ready 后浏览器底层始终没有 `onclose`,共享客户端在 **20013ms** 主动判死并补发一次 `closed(reason:'transport')`,`blackholePingsIgnored=1`,页面与服务端均无异常。证据:`D:/DevCaches/Temp/ihui-b63-browser/heartbeat-browser-result.json`(含 userAgent、事件序列、计时与服务端计数)。
- **说明与边界**:本批仅补真实验收与文档,不改业务代码、无新单测、无界面变更、无新截图;验证的是共享客户端层 + 真实浏览器 + 真实 WebSocket 的静默黑洞心跳判死,不含麦克风采集、主输入框自动发送与音频播放整页,也不替代真实物理麦克风整链路验收;临时 Edge 进程与 profile 已清理,仅保留结果 JSON 与日志。

### 9.16 官方 Skydive 对齐第六十五批:动作接管等待可配置与单进程部署契约封板

- **背景**:第四十批/第四十三批把“当前动作在 12 秒内自然收尾即可无感改口接管”固定成了常量;不同机器上的长动作可能需要更长等待,但此前只能改源码。同时架构文档把“断线暂存只在单进程内存有效”写成待补差距,而生产启动契约本就强制单进程。
- **实现**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `_takeover_drain_timeout_s()` 读取可选环境变量 `VOICE_TAKEOVER_DRAIN_TIMEOUT_S`(默认仍为 12 秒,有效范围 1–60 秒,留空/非法/NaN/无穷回落默认值),`_drain_in_flight_desktop_goal()` 改为调用该函数;未改 `asyncio.shield` 收尾、取消或急停回退逻辑,不新增动作/工具/Tauri 命令。`apps/ai-service/.env.example` 补配置说明与默认样例。
- **单进程契约**:`deploy/scripts/prod-bundle/svc/run-ai.ps1` 头注明令禁止 `--workers`/`--reload` 等多进程形态(连接计数、每日任务、断线回合暂存等都在单进程内成立);`apps/ai-service/app/core/conn_guard.py` 与 `services/checkin_outbound.py` 同口径。生产按该契约单进程运行,`_VOICE_PENDING_TURNS` 在进程内即全量视角,多 worker 不是本项目支持的部署形态;进程重启仍会丢未完成暂存回合(客户端按既有重连/重试链路恢复),不新增跨进程存储。
- **测试**:AI 服务隔离 `pytest --noconftest -o addopts="" -q -p no:cacheprovider tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py tests/test_voice_custom_instructions.py` → **113 passed, 1 warning**(新增 1 例覆盖默认 12 秒、常量回落、环境变量生效、1–60 秒夹紧与非法值回落)。`py_compile` 通过。
- **边界(如实说明)**:本批只把等待上限做成部署可调并封板单进程契约,默认仍保守取 12 秒;超过上限未收尾或排空期间再次被打断仍需急停与本机确认恢复;无界面变更、无新截图。

### 9.17 官方 Skydive 对齐第六十六批:真实凭据管理器窗口下的隐私屏蔽 E2E

- **背景**:第六十五批之前真实密码管理器窗口的隐私屏蔽只有纯函数/单测与代码审查,没有在真实桌面端进程和真实凭据管理器窗口下验证。本批补真实验收,不改业务代码。
- **验收方式**:复制今天 00:32 构建、包含 `PRIVACY_SHIELDED` 与中文隐私提示的真实桌面端可执行文件到临时目录,使用独立 `WEBVIEW2_USER_DATA_FOLDER` 与本地 `/api/agent-control` 协议转发桥启动(不启动任何浏览器内核);随后打开 Windows 原生凭据管理器(`control.exe keymgr.dll`),用 Win32 探测确认前台窗口标题为 `控制面板\用户账户\凭据管理器`(进程 `explorer`),再通过桌面端既有电脑控制通道依次下发 `active_window(includeControls:true)`、`screenshot_screen`、`mouse_move`。不读取、不保存凭据内容,也不截取凭据管理器画面。
- **实测结果**:`ok:true`。① `active_window` 成功返回窗口信息,但 `controlsError = 隐私界面已拦截操作` 且没有返回控件列表;② `screenshot_screen` 返回 `success:false`、`errorCode=PRIVACY_SHIELDED`、`error=隐私界面已拦截截屏`(4ms,未产出截图);③ `mouse_move` 返回 `success:false`、`errorCode=PRIVACY_SHIELDED`、`error=隐私保护，已拦下这次操作:隐私界面已拦截操作`(2ms)。证据:`D:/DevCaches/Temp/ihui-b65-privacy/privacy-e2e-result.json` 与同目录 `mock-api.log`。
- **清理与边界**:测试后用窗口级 `WM_CLOSE` 关闭凭据管理器窗口(未杀 `explorer` 进程),确认无残留凭据窗口、WebView2 进程 0、临时 profile 与 79MB 可执行副本已删除。本次真实窗口命中内置标题关键词保护路径;第三方密码管理器进程名路径与密码输入框焦点路径仍由既有 Rust 纯判定/单测覆盖,未逐一安装真实第三方密码管理器验收;不截图属于隐私底线本身,证据为真实窗口探测与桌面协议回执,无界面变更、无新截图。

### 9.18 官方 Skydive 对齐第六十七批:高速变化画面真实视觉时延 E2E

- **背景**:此前持续看屏只做过双屏静态/变化帧摘要验收,没有在真实快速变化画面上测过“桌面端连续截屏 + 服务端帧槽合并 + 真实视觉模型摘要”的时延。本批补基准实测,不改业务代码。
- **验收方式**:启动真实 WinForms 快速变化窗口(8 个高对比整屏色块与大号标记 `B66-1`–`B66-8`,每 400ms 切换一次,置顶在真实桌面),再用真实桌面端隔离副本(独立 WebView2 profile + 本地 `/api/agent-control` 协议转发桥,不启动任何浏览器内核)连续 4 次下发 `screenshot_screen(displayIndex=0, maxWidth=1280, format=png)`;把截得的 4 张真实 PNG 依次送入当前提交的 `LiveScreenFrameContext` 帧槽,并直连真实视觉模型 `agnes-3.0-flash`(非桩、非合成图),记录真实调用耗时与摘要发布时刻。
- **实测结果**:`ok:true`。① 真实桌面端连续 4 次截屏全部成功(1280×720,139855/149772/111212/112686 字节),单次截屏耗时 1086/1088/1215/1288ms(平均 1169ms、最大 1288ms),4 帧 SHA-256 各不相同,像素采样出现蓝/粉/绿/粉等大色块变化;② 冷启动真实视觉调用 13250ms;③ 单帧提交到摘要发布 **5375ms**,摘要准确识别 `B66-3` 与“蓝色”;④ 以 350ms 间隔连续提交 4 帧:帧槽接收 4 帧、实际合并为 **3 次**真实视觉调用(调用耗时 4078/4922/2359ms,全部成功),最终摘要帧序号推进到 4,最后一帧提交到最终摘要发布 **5390ms**,首帧提交到最终摘要 **6468ms**,最终摘要准确识别 `B66-7` 与“粉色”。
- **证据**:`D:/DevCaches/Temp/ihui-b66-fastvisual/capture-result.json`、`fast-visual-result.json`、`screen-1-d0.png`–`screen-4-d0.png`、`mock-api.log`。
- **清理与边界**:临时桌面端可执行副本、WebView2 profile 目录与快速变化窗口均已清理/关闭,无残留进程;证据文件保留在本地。该基准验证的是“真实桌面端截屏 → 帧槽合并 → 真实视觉摘要”链路,不是完整语音 WebSocket 整轮对话,也不是逐帧持续视频流;高速变化时仍由变化帧采样驱动,单次截屏约 1.1 秒、热态视觉摘要约 2.4–5.4 秒,无界面变更、无新截图交付。

### 9.19 官方 Skydive 对齐第六十八批:活跃看屏改为零等待连续续拍

- **背景**:第五十九批把持续看屏轮询改为“本拍有变化帧上送则下一拍等 1.2 秒,静态等 2.5 秒”。真实桌面桥取一帧本身约需 1 秒,活跃变化画面在两拍之间还要额外空等 1.2 秒,最新画面进入服务端帧槽的节奏被固定等待拖慢。
- **实现**:`apps/web/src/hooks/use-realtime-voice.ts` 把 `VOICE_WATCH_ACTIVE_INTERVAL_MS` 从 `1200` 改为 `0`:只要本拍确有变化帧成功上送,下一拍立即调度(由桌面桥取帧耗时决定实际节奏,单拍仍串行不重叠);静态或无变化仍保持 `2500ms` 低开销轮询,停止看屏、语音会话结束、重连等既有清理逻辑与多屏同拍轮询不变。
- **测试**:Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` → **32 passed**(更新活跃节拍常量为 0 的断言,新增“画面有变化后 900ms 内立即续拍第二帧,不再等旧 1.2 秒”行为用例;原连续看屏多屏轮询、重连恢复等 25 例全部通过);桌面 HUD 语音 6 例全部通过。
- **边界(如实说明)**:这是显式开启的语音会话内看屏的活跃态连续取帧,仍是桌面端变化帧采样截图,不是逐帧视频编码流;无语音连接时不后台常驻看屏;不新增隐私授权面或后台采集;无界面变更、无新截图。平台独占:Web hook(共享语音客户端未改)。

### 9.20 官方 Skydive 对齐第六十九批:显式后台看屏(默认关闭、免开麦待命看屏与 HUD 常驻提示)

- **背景与边界**:第六十八批前看屏只在实时语音会话内显式开启,用户不开麦就不能让桌面端持续看屏。李总已批准先做第一阶段「显式后台看屏」:默认关闭、必须由用户显式打开、顶部 HUD 常驻可见、遇到隐私界面自动暂停、只走现有免费账号池、画面变化帧有界合并;仍不是逐帧视频编码流,也不跨 WS 重连保留服务端画面摘要。
- **Web 共享控制器**:`apps/web/src/hooks/use-realtime-voice.ts` 拆出内部 `useRealtimeVoiceController` 并由根布局 `apps/web/app/layout.tsx` 的 `RealtimeVoiceProvider` 全站共享唯一控制器;新增 `backgroundWatchEnabled`、`backgroundWatchWatching`、`toggleBackgroundWatch`(默认关闭)。开启后复用同一条 `VoiceStreamClient`:待命只建 watch-only 连接并并发发 `watch_start`,不申请麦克风;之后开始语音复用同一连接补发 `start`;语音 `stop` 后待命态自动新建 watch-only 连接;每 4 秒重试 `watch_start` 覆盖连接失败或隐私暂停;`ready` 在后台待命态不切“我在听”,错误帧在后台待命态不进入 error 状态,连接 `closed(transport)` 由清理与重试 effect 重连。取帧循环仅在服务端 `screenWatch.enabled` 确认后启动:单拍串行、变化帧立即续拍(第六十八批零等待)、静态 2.5 秒,隐私态由服务端回执关闭取帧。
- **语音对话框与五语言文案**:`apps/web/src/components/chat/realtime-voice-dialog.tsx` 新增 `data-testid="realtime-voice-background-watch"` 开关按钮(复用统一 `@ihui/ui-react` 的 `Button size="xs" variant="bare"`,Eye/EyeOff、aria-pressed、title 提示);关闭/X 只在语音非 idle 时 `stop()`,不会误关后台看屏。五种 Web 语言 JSON 新增 4 键 `realtimeVoiceBackgroundWatchOff/On/Connecting/Hint`;zh-CN 默认文案为“后台看屏（默认关闭）”“后台看屏中（未开麦）”“后台看屏：连接中…”。
- **HUD 与桌面壳**:`apps/web/src/lib/desktop-hud-voice.ts` 的 `syncDesktopHudVoice` 支持 `idle` 与 `DesktopHudScreenWatch.background?: boolean`,后台模式附 `backgroundWatching:true`。Rust `apps/desktop/src-tauri/src/desktop_hud_window.rs` 新增 `background_watching` 状态与 `hide_on_action_end`:`apply_screen_watch_state` 按真实 `screen_watching` 回执同步,隐私暂停时保留后台提示但快照 `computer.watching` 不为 true,不把未看屏谎称成正在看屏;idle 后台看屏保持 HUD 常驻不自动收起;`desktop_hud_voice_close` 清空全部标志。桌面壳 `apps/desktop/src-tauri/shell/desktop-hud.js` 在 `derivePhase`/`copyFor` 中给后台态显示“后台看屏中 / 未开麦 · 在语音胶囊里可关闭”与“后台看屏待命 / 未开麦 · 连接中或隐私界面已自动暂停”,支持 `?preview=background-watch`。真实 HUD 联调另修三处边界:① 桌面动作成功结束后不再让 30 秒“已完成”活性窗口顶掉看屏/后台看屏常驻提示(失败/取消/等待确认仍优先显示);② 后台看屏期间到达的电脑动作不再给 HUD 挂自动收起标记;③ 关闭后台看屏时若动作已结束立即收起 HUD,不等 30 秒活性窗口(若动作仍在执行则由 `hide_on_action_end` 在动作结束瞬间收起)。
- **验证**:① Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` → **2 files / 36 passed**(hook 30 例含后台看屏免开麦、复用连接、4 秒重试、隐私暂停等;HUD 语音载荷 6 例);② AI 隔离切片 `pytest tests/test_voice_desktop_actions.py -k watch_start -q` → **4 passed, 85 deselected**(新增 `test_ws_watch_start_without_voice_start_then_start_reuses_connection`,验证免 `start` 直接 `watch_start` 后 `start` 复用同一连接);③ 真实桌面端隔离构建 `cargo build --bin ihui-desktop --features tauri/custom-protocol` 成功(嵌入最新桌面壳),真实 exe 驱动真实 HUD 窗口三态 E2E `ok:true`:后台看屏中(`voiceState=idle, backgroundWatching=true, watching=true, focusWindow=记事本`,HUD 真实渲染文本“后台看屏中…未开麦”,Win32 `IsWindowVisible(visible)`)、隐私暂停待命(`backgroundWatching=true, watching=false`,HUD 渲染文本“后台看屏待命…”,Win32 visible)、关闭(`backgroundWatching=false, watching=false`,Win32 hidden)。证据目录 `D:/DevCaches/Temp/ihui-b69-hudbg/`:`hud-background-watch-result.json`、`hud-real-watching.png`、`hud-real-paused.png`、`screen-1-d0.png`~`screen-3-d0.png`;HUD 按隐私设计带 `WDA_EXCLUDEFROMCAPTURE`,OS 全屏截屏天然不含 HUD,真实 HUD 画面由 WebView2 CDP 对真实 HUD 窗口目标自身截图并读取渲染文本留证,窗口显隐由 Win32 可见性复核。
- **未覆盖/边界(如实说明)**:真实 HUD E2E 经主窗 `desktop_hud_action('show')` 唤起真实 HUD 后由 HUD 窗口自身 Tauri 命令驱动三态,未覆盖 React 对话框开关按钮点击与真实 WS 整链路(分别由 Web 隔离 30 例与 AI 协议测试覆盖);仍是变化帧采样截图,不是视频编码流;服务端屏幕摘要随单条 WS 连接生命周期,断线重连后不保留、不跨连接共享;真实物理麦克风整链路、完整语音页面断网 E2E、真实物理拔插显示器仍待对应硬件/条件验收;新增 Rust 单测 `computer_activity_keeps_background_watch_hud_persistent` 本批未单独运行完整 `cargo test`(隔离构建编译通过)。平台独占:Windows Tauri 桌面端 HUD + Web 桌面语音对话框,桌面能力不涉及 RN/小程序界面改动。

### 9.21 官方 Skydive 对齐第七十批:跨重连看屏文字摘要短时续接

- **背景与边界**:第六十九批的显式后台看屏在连接异常断开(断网、心跳判死或服务端连接异常关闭)后,服务端 `LiveScreenFrameContext` 的屏幕文字摘要随单条 WebSocket 连接销毁,自动重连的新连接只能从空白摘要重新等下一帧。第七十批补的是同一场看屏会话跨异常重连的短时文字摘要续接:只存文字摘要,不存图片、不落盘、不进日志,不改变后台看屏默认关闭与用户显式开启的约束,仍不是逐帧视频流,也不是用户级长期常驻视觉流。
- **协议与共享客户端**:`packages/api-client/src/endpoints/voice-stream.ts` 的 `start` 入参新增可选 `continuityId`(看屏续接令牌,同一场看屏会话跨重连沿用,服务端据此短时续接文字摘要);`startScreenWatch(continuityId?)` 在令牌去空白后长度不超过 64 时发送 `{type:"watch_start",continuityId}` ,否则仍发旧的 `{type:"watch_start"}` 兼容旧服务端。`apps/web/src/hooks/use-realtime-voice.ts` 新增 `createWatchContinuityId()`(优先 `crypto.randomUUID()`,回落 `wc_<时间36进制>_<随机>`)、`watchContinuityIdRef` 与 `ensureWatchContinuityId`:全新语音会话清空旧令牌后生成新令牌;语音自动重连沿用同一令牌并随 `start` 与 `startScreenWatch` 重发;后台看屏首次建连与断线重连(复用或新建客户端)都 `startScreenWatch(ensureWatchContinuityId())`;未开启后台看屏的显式 `stop()`、三次重连耗尽、服务端非传输类 `closed`、组件卸载均清空令牌(第七十一批起后台看屏仍开启时停语音改走 9.22 的内部交接);关闭后台看屏且语音空闲时清空令牌并清理,语音仍活跃时不清空以免打断进行中的语音看屏续接。
- **服务端有界暂存与续接**:`apps/ai-service/app/services/voice_desktop_actions.py` 新增 `SCREEN_CONTINUITY_TTL_S=20.0`、`SCREEN_CONTINUITY_MAX_ENTRIES=64`、`normalize_screen_continuity_id(value)`(只接受 8–64 位 `[A-Za-z0-9_-]`,非法/中文/过短/过长回空)与 `LiveScreenContinuityStore`:键为 `(user_id, continuity_id)`,用 `OrderedDict` 做 TTL 与容量上限,`restore` 取出即消费(`pop`),空摘要不写入,`forget` 空令牌不误删同用户其他会话;摘要只保留多屏文字并限显示次数、单条裁剪到 120 字。`LiveScreenFrameContext.export_continuity()` 只导出文字摘要与显示上限(已关闭或前台隐私阻塞时导出空),`restore_continuity()` 在隐私阻塞/关闭时拒绝恢复并尊重显示上限。`apps/ai-service/app/routers/voice_stream.py` 在 `start`/`watch_start` 读取并更新 `continuityId`;`watch_start` 启动看屏成功后按同一令牌恢复摘要,启动失败则丢弃该令牌暂存;看屏中前台窗口不可读/隐私屏蔽立即 `forget_live_screen_continuity`;停止看屏在非异常断线保留路径下清空摘要并丢弃暂存;客户端未带保留标记的显式 `close` 先丢弃再停表关闭(带 `keepScreenContinuity=true` 的后台看屏交接见 9.22);连接 `finally` 中仅非 graceful_close 且带合法令牌时先 `remember_live_screen_continuity` ,保存成功才置 `preserve_screen_continuity=True`,让随后 `screen_watcher.stop()` 回调不再把刚暂存的摘要清掉。
- **验证**:① 共享客户端隔离切片 `vitest run --reporter=dot` → **13 passed**(新增 `startScreenWatch` 携带令牌/超长令牌不发送,及 `start` 携带 `continuityId` 用例);② Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` → **2 files / 37 passed**(hook 31 例,含语音自动重连与后台看屏断线重连沿用同一令牌、关闭后台看屏后再开启换新令牌;HUD 语音载荷 6 例);③ AI 隔离切片 `pytest tests/test_voice_desktop_actions.py -q` → **92 passed**,其中新增暂存有界/TTL/只文字/取出即消费/用户隔离、`LiveScreenFrameContext` 隐私与显示上限恢复、真实 FastAPI WebSocket 两连接跨断线续接(无 close 断线后不同令牌不能恢复且不误删原令牌、同令牌新连接恢复“连续看屏最新画面”且不新增视觉调用、显式关闭后清空)3 组测试;④ 语音流回归 `pytest tests/test_voice_stream_ws.py -q` → **20 passed**;⑤ `py_compile app/services/voice_desktop_actions.py app/routers/voice_stream.py` 退出码 0。
- **未覆盖/边界(如实说明)**:本批改动只在共享客户端、Web 语音 hook 与 AI 服务端,无 Rust/桌面壳/HUD/界面改动,因此没有新增真实桌面 E2E 截图;跨连接续接由 FastAPI TestClient 真实 WebSocket 协议测试覆盖而非真实浏览器整页断网 E2E。暂存只存在单进程内存,服务重启即丢失(与第六十一批“生产语音服务单进程契约”一致);必须有客户端显式令牌才启用,不同令牌/无令牌不共享,过期 20 秒或满 64 条挤出最旧即丢弃;不保存图片;仍非逐帧视频流、非用户级长期常驻视觉流。真实物理麦克风采集整链路、完整语音页面断网 E2E、真实物理拔插显示器仍待对应硬件/条件验收。平台独占:Web 桌面语音 hook + AI 服务端协议,不涉及 RN/小程序界面改动。

### 9.22 官方 Skydive 对齐第七十一批:语音停止切回后台看屏时保留续接摘要

- **背景与边界**:显式后台看屏开启时,用户点停止语音只是从“语音+看屏”切回“免开麦待命看屏”;此前 `use-realtime-voice.ts` 的 `stop()` 会清空续接令牌且客户端 `close` 不带保留标记,服务端 `close` 立即丢弃暂存摘要,导致紧接着重建的 watch-only 连接从头等新帧。第七十一批补的是这次“停语音→后台看屏”内部交接:只延续同一显式续接令牌下的文字摘要,不改变显式停止后台看屏/隐私屏蔽/未开启后台看屏时停止即丢弃的语义,仍不是逐帧视频流或用户级长期常驻视觉流。
- **协议与客户端交接**:`packages/api-client/src/endpoints/voice-stream.ts` 的 `close(options?)` 新增可选 `keepScreenContinuity`;仅当显式传 `true` 时发送 `{type:"close",keepScreenContinuity:true}`,默认仍发旧的 `{type:"close"}` 兼容旧服务端。`apps/web/src/hooks/use-realtime-voice.ts` 的 `cleanupVoiceSession(keepReconnectIntent=false, keepScreenContinuity=false)` 把该标记透传给 `client.close`;`stop()` 仅在显式后台看屏未开启时清空令牌,仍开启时保留同一令牌并以保留标记关闭当前连接,后台看屏重试 effect 随即新建 watch-only 连接并用同一 `continuityId` 发 `watch_start`;首次语音建连失败的统一收尾也按 `keepBackgroundWatch` 决定是否保留交接摘要。
- **服务端保留与丢弃**:`apps/ai-service/app/routers/voice_stream.py` 的 `close` 分支仅当 `keepScreenContinuity is True` 且当前绑定合法续接令牌时,先调用 `remember_live_screen_continuity` 暂存文字摘要并在成功时置 `preserve_screen_continuity=True`,让随后停表回调不清掉暂存;未带保留标记(含未开启后台看屏的普通关闭)、隐私屏蔽、停止看屏、无摘要或合法令牌缺失时仍立即 `forget_live_screen_continuity` 丢弃暂存。暂存仍为单进程内存、20 秒 TTL、64 条上限、只文字不存图。
- **验证**:① 共享客户端隔离切片 `vitest run --reporter=dot` → **14 passed**(新增默认 `close` 无附加字段、传 `keepScreenContinuity:true` 发送保留标记);② Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` → **2 files / 37 passed**(hook 31 例含后台看屏开语音后 `stop()` 发送 `close{keepScreenContinuity:true}`、重建 watch-only 连接沿用同一 `continuityId`、普通停止不带保留标记;HUD 载荷 6 例);③ AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **113 passed, 1 warning**(桌面动作 93 + 语音流 WS 20;新增真实 FastAPI WebSocket 三连接用例:普通 `close` 不暂存、带 `keepScreenContinuity:true` 关闭暂存摘要、同令牌 watch-only 新连接恢复摘要且不新增视觉调用);④ `py_compile app/routers/voice_stream.py` 退出码 0。
- **未覆盖/边界(如实说明)**:本批改动只在共享客户端、Web 语音 hook、AI 服务端协议与测试/文档,无 Rust/桌面壳/HUD/界面改动,因此没有新增真实桌面 E2E 截图;交接链路由 FastAPI TestClient 真实 WebSocket 三连接协议测试与 Web 隔离 hook 测试覆盖,不是真实浏览器整页断网或真实麦克风 E2E。后台看屏仍依赖 Web 页面存活与客户端显式令牌,服务端暂存单进程内存且 20 秒过期,仍不是逐帧视频流、不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待对应硬件/条件验收。平台独占:Web 桌面语音 hook + AI 服务端协议,不涉及 RN/小程序界面改动。

### 9.23 官方 Skydive 对齐第七十二批:看屏续接令牌增加连接所有权，防止旧连接乱写/乱清

- **背景与边界**:第七十/七十一批的 `LiveScreenContinuityStore` 只按 `(user_id, continuityId)` 暂存文字摘要;当网络黑洞/心跳判死期间旧 WebSocket 尚未在服务端退出、客户端已用同一令牌建立新连接时,旧连接迟到的 `close`、停表回调或异常断开收尾仍可能把旧摘要写回暂存,或把新连接刚暂存的摘要清掉。第七十二批给令牌加上服务端连接所有权(所有者=本连接的 `session_id`),只解决同令牌跨连接写入隔离;不强行关闭旧连接、不阻止两端同时截屏,仍不是逐帧视频流或用户级长期常驻视觉流。
- **存储与接口**:`voice_desktop_actions.py` 的 `LiveScreenContinuityStore` 新增 `_owners`(有界为 `max_entries * 4`,随 `clear()` 清空)与 `claim(user_id, continuity_id, owner_id)`;`remember`/`restore`/`forget` 增加可选 `owner_id`(缺省保持旧调用兼容),带所有者时只有当前所有者能暂存/消费恢复/停止清理,`remember` 一旦成功或空摘要即终结本连接持有,旧连接随后写入或清理均无效;新增 `claim_live_screen_continuity_owner` 辅助函数,原 `remember/restore/forget` 包装函数透传 `owner_id`。
- **服务端接线**:`voice_stream.py` 新增 `_bind_watch_continuity`:连接在 `start`/`watch_start` 首次带合法令牌时登记 `session_id` 为所有者,同连接重复声明同令牌不重复抢占,切换令牌先按旧所有者清理旧令牌;`watch_start` 的恢复/启动失败清理、隐私屏蔽清理、停止看屏清理、显式 `close` 的暂存/丢弃与 `finally` 异常断开暂存全部传 `owner_id=session_id`。旧连接在新连接 claim 之后迟到的暂存、保留关闭、隐私/停表清理都因所有权不匹配而空操作,新连接自己的摘要不受影响。
- **验证**:AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **115 passed, 1 warning**(桌面动作 95 + 语音流 WS 20;新增存储层所有权单测:旧连接暂存/恢复/清理被拒、新连接暂存后可恢复;新增真实 FastAPI WebSocket 用例:新旧两条连接同时持同一令牌,旧连接迟到的带保留标记关闭不写入不污染,新连接异常断开后只暂存它自己的摘要,恢复连接拿到的上下文是“画面BBBB”而非旧连接“画面AAAA”且不新增视觉调用);`py_compile app/services/voice_desktop_actions.py app/routers/voice_stream.py` 退出码 0。
- **未覆盖/边界(如实说明)**:本批只改 AI 服务端与测试/文档,无 Web/共享客户端/Rust/桌面壳/HUD/界面改动,因此没有新增真实桌面 E2E 截图;由存储单测与 FastAPI TestClient 真实双连接+恢复连接 WebSocket 协议用例覆盖,不是真实浏览器整页断网或真实麦克风 E2E。所有权只在单进程内存、随连接 session 生命周期存在,不共享到其他实例;不主动断开旧连接或阻止旧连接继续上传画面,旧连接仍可能产生重复视觉调用;仍是变化帧采样截图,不是逐帧视频流,也不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:AI 服务端看屏协议。

### 9.24 官方 Skydive 对齐第七十三批:新连接接管看屏令牌后撤销旧连接看屏并拒收迟到画面

- **背景与边界**:第七十二批只隔离同令牌摘要的所有权,旧连接仍可继续上传画面并触发重复视觉调用。第七十三批在新连接 claim 同一看屏续接令牌时主动通知旧看屏连接停表、清空本地画面并明确下发撤销通知;旧连接迟到的 `screen_frame` 与同令牌重复 `watch_start` 均被拒绝,不再产生重复视觉调用。仍只针对同一显式令牌的同进程 WebSocket 连接,不跨实例、不代表逐帧视频流或用户级长期常驻视觉流。
- **存储与接口**:`voice_desktop_actions.py` 的 `LiveScreenContinuityStore` 新增 `owner_of(user_id, continuity_id)` 与模块级 `live_screen_continuity_owner_id`,返回令牌当前所有者连接 ID(参数无效/未认领返回空串),供语音流在接管瞬间识别旧所有者。
- **服务端接线**:`voice_stream.py` 新增活动看屏连接表 `_ACTIVE_SCREEN_WATCHES`(session_id -> 撤销事件)与 `_revoke_screen_watch_owner`;每条连接建立本地 `watch_revoked` 事件并启动撤销收尾任务。`_bind_watch_continuity` 在 claim 前查询旧所有者,claim 成功后向旧所有者发撤销事件;旧连接的 `_handle_watch_revoked` 置 `watch_superseded`、把令牌记入本连接撤销集合、清空续接令牌绑定,停止 `ScreenWatcher`、关闭 `LiveScreenFrameContext`,并经既有 `screen_watch` 下行帧补发 `{"enabled":false,"reason":"superseded"}`;连接 `finally` 会取消并回收撤销任务与连接表登记。`watch_start` 对已撤销连接直接拒绝 `reason=superseded`,不恢复/重新开启看屏;`screen_frame` 在所有者不匹配或连接已撤销时回 `error(stage=screen_frame)` 并拒收。正常停止/普通关闭的下行帧保持原样无 `reason` 字段,旧客户端兼容。
- **验证**:AI 合并运行 `pytest tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **116 passed, 1 warning**(桌面动作 96 + 语音流 WS 20;扩展存储所有权单测断言 `owner_of` 随 claim/remember 变化;新增真实 FastAPI WebSocket 用例:旧连接看屏并上传画面触发第 1 次视觉调用→新连接同令牌 `watch_start` 接管→旧连接收到 `reason=superseded` 撤销通知且旧看屏器停表→旧连接迟到 `screen_frame` 被拒且不触发视觉调用→旧连接重复 `watch_start` 被拒且不重新开表→新连接继续上传画面触发第 2 次视觉调用→旧连接关闭不影响新连接令牌所有权);`py_compile app/services/voice_desktop_actions.py app/routers/voice_stream.py` 退出码 0。
- **未覆盖/边界(如实说明)**:本批只改 AI 服务端与测试/文档,无 Web/共享客户端/Rust/桌面壳/HUD/界面改动,没有新增真实桌面 E2E 截图;由存储单测与 FastAPI TestClient 真实双连接 WebSocket 协议用例覆盖,不是真实浏览器整页断网或真实麦克风 E2E。连接表与所有权均只在单进程内存,服务重启即失;不强制断开旧 WebSocket(旧连接语音连接仍正常关闭,但看屏被停表且画面被拒收);旧连接在撤销事件送达前的极短竞态窗口内仍可能已有一帧进入分析,撤销后不再接收;仍是变化帧采样截图,不是逐帧视频流,也不是用户级长期常驻视觉流;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:AI 服务端看屏协议。

### 9.25 官方 Skydive 对齐第七十四批:显式看屏中的桌面目标每步观察增量调度

- **背景与边界**:此前语音桌面口令由快判模型一次性流式规划最多 8 步,只吃本轮开始时的屏幕观察;动作执行后画面/控件变化不会反馈给规划器。第七十四批只在用户显式看屏(`ScreenWatcher.enabled`)时启用增量调度:每完成一步桌面动作后重读最新前台窗口/控件文字观察(并并入当前连续看屏文字摘要),让同一快判模型基于已执行步骤和最新观察只规划下一步。未看屏时保持原一次性流式快判,不增加额外模型调用。
- **规划器**:`desktop_fast_plan.py` 在同一 `FAST_PLAN_SYSTEM_PROMPT` 上派生 `INCREMENTAL_PLAN_SYSTEM_PROMPT`(强调增量、不重复成功动作、完成时输出 `{"done":true}`),`build_fast_plan_messages(..., incremental=True, history=...)` 追加最新观察摘要与已执行步骤;`_parse_plan_line(..., allow_done=True)` 仅增量模式接受 `done`(不能同时带 `action`),旧流式模式仍拒绝;`stream_desktop_plan` 新增 `incremental/history/single_step` 并产出 `{"type":"done"}`;`next_desktop_step` 只取下一步或完成信号,复用同一模型通道、动作白名单与解析逻辑。
- **执行与语音接线**:`mcp_server._tool_desktop_run_goal` 新增内部 `incremental` 与 `_step_observer` 支持,抽出共用 `execute_step` 复用既有 `_validate_desktop_plan` 与 `_tool_desktop_act` 安全门;每步成功后按 `delayMs` 等待再读取新观察,达到 8 步上限停止并报错,模型在已执行至少一步后返回 `done`/`desktop:false` 才按已完成收尾(未执行任何动作先 `done` 视为空计划),执行失败仍立即停。`voice_desktop_actions.run_desktop_goal` 只在 `incremental=True` 时把标记与观察回调放进内部载荷;`voice_stream._voice_turn_stream` 仅在 `screen_watcher.enabled` 时开启增量调度,观察回调复用 `read_screen_context` 并并入 `LiveScreenFrameContext.summary()` 的最新文字摘要;普通关闭/隐私屏蔽/停止看屏时 `screen_watcher.enabled` 为假并保持旧路径。
- **验证**:AI 合并运行 `pytest tests/test_desktop_fast_plan.py tests/test_desktop_plan_steps.py tests/test_voice_desktop_actions.py tests/test_voice_stream_ws.py -q` → **130 passed, 1 warning**(桌面快判 7 + 桌面小计划 5 + 桌面动作 98 + 语音流 WS 20;新增用例覆盖增量 prompt/历史/`done` 解析、旧模式拒收 `done`、每步刷新观察与失败即停、语音看屏传参与观察回调,既有 116 个桌面/语音流用例全部回归);`py_compile` 退出码 0。
- **未覆盖/边界(如实说明)**:仍是语音回合触发的桌面目标增量调度,不是后台常驻看屏主动找时机执行动作;每步后读取的是 UIA 前台窗口/控件文字观察与服务端已有连续看屏文字摘要,不是逐帧视频流;观察回调读不到画面时清空旧观察,不据旧画面继续规划;增量模式只对显式看屏中的桌面口令生效,无 UI/Rust/桌面壳改动、无新增真实桌面 E2E 截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:AI 服务端语音流/桌面规划。

### 9.26 官方 Skydive 对齐第七十五批:显式后台看屏按账号记住并跨重载/重启恢复

- **背景与边界**:第六十九批的显式后台看屏默认关闭且只存在内存,WebView 重载/应用重启或重开窗口后会丢开关与续接令牌;第七十五批把这一个用户显式选择按当前登录账号记住到本机 `localStorage`(只存开关、续接令牌、所属账号标识,不存画面与文字摘要),页面重载或应用重启后重新建立 watch-only 连接并沿用原续接令牌;再次点开关关闭立刻清除本地记忆并断开看屏。默认仍为关闭,换账号或未登录不恢复上一位用户的偏好;隐私界面自动暂停与 HUD 常驻提示保持原实现。
- **实现**:`use-realtime-voice.ts` 新增统一存储键 `ihui-realtime-voice-background-watch` 与读写/清理函数;初始化只在存储记录的 `ownerId` 与 `useAuthStore.getState().user.id` 一致且令牌有效时恢复 `backgroundWatchEnabled` 与 `watchContinuityIdRef`;`toggleBackgroundWatch` 开启时写入当前令牌、关闭时清除;`ensureWatchContinuityId` 在后台看屏开启时同步持久化新建令牌;卸载清理不再把内存 ref 写死为关闭/清空,避免 StrictMode/effect 重放把恢复态抹掉;`realtime-voice-dialog.tsx` 注释与 5 个语言文件的提示文案同步说明按账号记住、关闭即清除并断开。
- **验证**:Web 语音 hook 隔离切片运行 `use-realtime-voice.test.ts` → **33 passed**(原 31 例全部回归 + 2 个新增:按当前账号记住/页面重载恢复同一令牌/关闭清除且不再自动开;换账号或损坏存储保持默认关闭);`git diff --check` 通过。
- **未覆盖/边界(如实说明)**:仍是用户显式开启的 Web 页面内后台看屏 + 变化帧按需采样,不是逐帧视频流,也不是独立于 WebView 的原生后台守护;页面未加载/应用进程退出期间不会采集屏幕,重开后自动恢复;服务端暂存仍是单进程内存、20 秒 TTL/64 条上限,跨重启摘要不保留(同一旧令牌仅用于重连幂等,不会复活过期摘要);后台主动动作调度仍未实现;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:Web 桌面语音 hook、界面文案与 AI 服务端协议(本批不改服务端)。

### 9.27 官方 Skydive 对齐第七十六批:原生后台看屏引擎(采集/节拍/最新帧缓存下沉 Rust)

- **背景与边界**:第七十五批虽让显式后台看屏按账号记住并跨 WebView 重载/应用重启恢复,但 WebView 重载、主窗隐藏到托盘或页面定时器被节流时,后台采集节拍与逐屏取帧仍停在网页层。第七十六批在 Tauri Rust 主进程新增原生后台看屏引擎 `desktop_background_watch.rs`:显式开启后台看屏且语音空闲时由 Rust 线程独立采前 4 块屏,WebView 只提交开启/关闭意图并待命从原生最新帧队列取帧;关闭主窗只 `hide()` 到托盘时进程仍在,原生线程继续按节拍采集,WebView 重载后同一会话标识直接复接同一队列,不补放旧帧。
- **实现**:`desktop_background_watch.rs` 单例线程,活跃(本拍有变化)1.2 秒/单屏静态 2.5 秒节拍,多屏静态按屏数折算整轮周期,避免静态屏 1.8 秒 WGC 等待空转占满 CPU/GPU;`EngineState` 用 `BTreeMap<usize, QueuedFrame>` 每屏只保留最新变化帧——`enqueue` 刷新同屏槽位、`take` 带显示器序号取该屏最新帧/不带序号取全局最新一帧,旧会话与 `stop` 清空队列;隐私屏蔽(`PRIVACY_SHIELDED`)立即清空队列并标记 `privacyPaused`。截屏统一走 `desktop_computer::capture_watch_frame_sync`(复用 `computer_control_enabled()` 总开关、`desktop_privacy::active_shield_reason()`、`capture_screenshot_value(..., changed_only=true, max_width=960)` 同一变化帧签名缓存);未走 `execute_action` 时间线,不把逐帧截屏写进动作记录。
- **桥接与复用**:不新增 Tauri 命令,沿用既有 `desktop_hud_action` 窄桥与注册表/能力清单,新增动作串 `watch-engine:start[:会话标识] / stop / status / next[:显示器序号]`;`desktop_hud_window.rs` 在 `watch-frame` 分支前统一转交 `desktop_background_watch::handle_action`,旧的 `watch-frame` 直读保留给语音会话活跃拍。Web `desktop-hud-voice.ts` 抽出统一 `parseDesktopWatchFrame` 解析(兼容旧壳 `displays` 数组长度与引擎数字 `displayCount`)并提供 `startDesktopBackgroundWatch / stopDesktopBackgroundWatch / takeDesktopBackgroundWatchFrame`;`use-realtime-voice.ts` 在 `enabled && backgroundWatchEnabled && state==='idle'` 启动引擎、进入语音/关闭后台看屏时停止,待命取帧循环改从引擎取最新帧,语音会话活跃仍走原 `captureDesktopWatchFrame` 直读;页面卸载不主动停引擎以保留跨 WebView 重载队列。HUD 三态同步与服务端 `screen_frame.displayCount` 协议沿用既有实现,不改服务端。
- **验证(2026-12-26 现读)**:Web 隔离切片两文件 `use-realtime-voice.test.ts` + `desktop-hud-voice.test.ts` → **41 passed**(语音 hook 34 例:原 33 例回归 + 新增“原生引擎开启启动/进语音停止/回待命重启/关闭停引擎”;HUD 桥 7 例:原 6 例回归 + 新增“原生引擎动作串/数字 displayCount 解析”);Rust 隔离编译切片 `cargo test --lib desktop_background_watch --no-run` **编译通过**;同源模块隔离逻辑切片 `cargo test --offline --lib` → **3 passed, 1 ignored**;直接启动真实 Tauri crate 测试可执行文件仍报本机已知 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点问题,与第七十二批记录一致),故真实 WGC 引擎验收用例未运行。
- **未覆盖/边界(如实说明)**:这是把显式后台看屏的采集/节拍/最新帧缓存下沉到 Tauri Rust 主进程原生线程,不是逐帧 30fps 视频流,也不是独立于应用进程的系统守护服务(应用退出即停,下次启动由 Web 恢复偏好后重启引擎);后台主动动作调度仍未实现;服务端暂存仍单进程内存 20 秒 TTL;无新增界面控件与界面截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:Windows Tauri 桌面端 Rust + Web 语音 hook;不改 AI 服务端协议。

### 9.28 官方 Skydive 对齐第七十七批:原生持续帧流引擎(持久 WGC 会话 + 逐帧签名采样 + 有界最新帧发布)

- **背景与边界**:第七十六批把后台看屏的节拍与最新帧缓存下沉到了 Rust,但每个采样节拍仍是“新建 WGC 会话→等一帧→关会话”,高刷新画面会反复建链/读回,且语音会话活跃时还要切回网页逐拍直读。第七十七批把显式后台看屏升级为应用进程内的原生持续帧流引擎:每块屏保持一条持久 WGC `ScreenCapture`(Windows 图形捕获会话),由原生线程连续排空帧池、逐帧做轻量签名变化检测,只把发生变化的最新画面按有界频率编码发布到每屏最新帧槽;语音待命与语音会话活跃共用同一条原生采集流,页面不再在两种状态间切换采集路径。仍不是 30fps 视频编码流,也不是应用进程退出后继续运行的系统服务。
- **持久采集与读回复用**:`desktop_computer.rs` 抽出 `ReadbackScratch` 与 `read_texture_rgba`,复用同一 staging 纹理与 RGBA 缓冲(逐帧不再重建 D3D 读回资源),`capture_frame` 与新增 `WatchCaptureStream` 共用这套读回;抽出 `encode_rgba_png` 让新流与既有截屏共用同一 PNG 编码入口。`WatchCaptureStream::open(display_index)` 建链前统一检查 `computer_control_enabled()` 总开关与 `desktop_privacy::active_shield_reason()` 隐私屏蔽(复用既有错误码 `COMPUTER_CONTROL_REQUIRED` / `PRIVACY_SHIELDED`);`poll_latest()` 每拍最多排空 `WATCH_STREAM_MAX_DRAIN_FRAMES=8` 帧只处理最新帧,复用原有 256×160 灰度签名比较与 `frameKey`,首帧全黑/未就绪时不发布也不写基线,变化发布间隔 `WATCH_STREAM_PUBLISH_INTERVAL_MS=200`(单屏最高 5 帧/秒;节流期间保留旧签名基线,避免漏掉尚未发布的新画面),编码宽上限 `WATCH_STREAM_MAX_WIDTH=960`,输出沿用 `screenshot/changed/changedRatio/dirtyRegion/width/height/displayIndex/frameKey` 画面字段;旧的逐拍同步封装 `capture_watch_frame_sync` 已无调用方,同批删除避免死代码回潮。
- **原生帧流调度**:`desktop_background_watch.rs` 的引擎线程改为 `BTreeMap<usize, WatchCaptureStream>` 持久会话表,每 40ms 轮询(`LOOP_SLEEP_MS=40`),每屏每 100ms 做一次采样(`STREAM_SAMPLE_INTERVAL_MS=100`,即最高 10 帧/秒签名检测);每秒核对显示器布局签名 `(index,name,width,height)`(`STREAM_LAYOUT_CHECK_MS=1000`),变化时清空会话/重试表/队列并按新布局重建并累计 `streamRebuilds`;单屏建链失败按 2 秒冷却重试(`STREAM_OPEN_RETRY_MS=2000`)并记录错误;总开关关闭或隐私屏蔽时立即清空持久会话与队列并暂停,恢复后重建。`EngineState` 新增 `stream_mode/active_captures/stream_rebuilds/drained_frames/window_started_ms/window_samples/sample_fps`,按 2 秒窗口统计采样帧率,并在显示器数量缩减时裁掉已移除屏的最新帧;`enqueue` 写入 `engineStream:true` 并刷新变化时间;状态诊断新增 `streamMode/activeCaptures/streamRebuilds/drainedFrames/sampleFps`。动作串仍复用既有 `desktop_hud_action` 的 `watch-engine:start[:会话标识]/stop/status/next[:显示器序号]`,不新增 Tauri 命令与界面控件。
- **Web 接线与兼容**:`desktop-hud-voice.ts` 的引擎状态类型新增可选 `streamMode/sampleFps/drainedFrames/activeCaptures`,`parseEngineStatus` 只在旧壳也返回同名字段时输出,保持旧桌面壳兼容;`use-realtime-voice.ts` 新增 `VOICE_WATCH_STREAM_POLL_MS=200` 与 `watchStreamModeRef`,引擎生命周期 effect 改为只在 `enabled=false`(退出登录)或关闭后台看屏时停引擎,语音待命与语音会话活跃都保持同一原生流;启动时先乐观按持续流 200ms 调度,`startDesktopBackgroundWatch` 返回后以 `status.streamMode===true` 为准,旧壳/未启用引擎时回落 2.5 秒静态节拍。取帧循环在显式后台看屏时待命与语音活跃都从引擎最新帧槽取 `takeDesktopBackgroundWatchFrame`,普通浏览器/未开后台看屏仍走既有 `captureDesktopWatchFrame` 直读;调度为“本拍有变化立即续拍;持续流无变化 200ms;否则 2.5 秒”。服务端 `screen_frame/displayCount` 协议不改。
- **验证(2026-12-26 现读)**:Web 隔离切片 `use-realtime-voice.test.ts` + `desktop-hud-voice.test.ts` → **42 passed**(语音 hook 35 例:原 34 例回归 + 新增“原生持续帧流待命按 200ms 取最新变化帧而不是等 2.5 秒”,并把引擎生命周期用例改为开启启动、进语音不停止且仍从引擎取帧、关闭停引擎;HUD 桥 7 例全过);测试文件补上 `afterEach cleanup()` 卸载各用例渲染的 hook(该隔离切片未启用 vitest globals,RTL 自动清理不会注册,旧用例的 200ms 轮询定时器会跨用例残留并抢走下一用例的 mock 返回值)。Rust 隔离编译切片 `cargo test --lib desktop_background_watch` **编译通过**(新增持续流代码无专属警告),随后启动真实 Tauri crate 测试可执行文件仍报本机已知 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND`(系统 DLL 入口点问题,与第七十二批记录一致),故真实 WGC 持续流验收用例未运行;同源模块隔离逻辑切片补上 `WatchCaptureStream` 最小桩后 `cargo test` → **4 passed, 1 ignored**(新增“流状态采样帧率统计与裁掉已移除屏最新帧”)。真实物理拔插显示器/真实 WGC 持续帧流 E2E 仍待可运行桌面测试环境。
- **未覆盖/边界(如实说明)**:当前是应用进程内持久 WGC 会话 + 最高 10 帧/秒签名采样、最高 5 帧/秒变化帧发布(960 宽 PNG),不是 30fps 视频编码流;应用进程退出即停;后台主动动作调度仍未实现;服务端暂存仍单进程内存 20 秒 TTL/64 条上限;无新增界面控件与界面截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:Windows Tauri 桌面端 Rust + Web 桌面语音 hook;不改 AI 服务端协议。

### 9.29 官方 Skydive 对齐第七十八批:后台看屏原生引擎消费者租约与失活自愈

- **背景与边界**:第七十六/七十七批把后台看屏采集下沉到 Rust 原生线程后,引擎只要被页面启动就会一直采集,直到收到 `watch-engine:stop`。如果 WebView 在开启后台看屏时被卸载、切到登录页、退出登录或渲染进程崩溃,`stop` 可能永远发不出来,原生线程仍会持续截屏并持有 WGC 会话,形成无人消费的隐私泄漏面。本批为原生引擎补上消费者租约:网页每次取帧自动续约,超过租约没有任何取帧就自动停采并释放会话;页面恢复或重新连接后再按限流重拉同一看屏会话。仍是应用进程内防护,不是操作系统级守护服务。
- **原生租约与自动停采**:`desktop_background_watch.rs` 新增 `STREAM_CONSUMER_LEASE_MS = 15_000` 与 `EngineState.last_consumer_ms`;`start` 记录起始租约,`take`/`take_at` 每次取帧(refresh)都会为消费者续约,状态诊断新增 `consumerLeaseMs/lastConsumerMs`。引擎主循环每轮先检查 `consumer_lease_expired_at(now_ms)`,一旦页面超过 15 秒没有取帧就调用 `stop_expired_consumer` 停表、清空最新帧队列、递增 generation 并写入“后台看屏页面已停止取帧，原生引擎已自动停采”;下一轮统一走 `!active` 分支释放全部持久 `WatchCaptureStream`(WGC 会话)与重试表。手动 `watch-engine:stop` 与隐私屏蔽/控制总开关路径保持原样;自动停采后 `watch-engine:next` 仍返回安全空帧并带 `engineActive:false`,供网页侧识别。
- **Web 失活识别与限流重拉**:`desktop-hud-voice.ts` 的 `DesktopWatchFrame` 新增可选 `engineActive`,统一解析 `parseDesktopWatchFrame` 对空帧与变化帧都原样保留布尔值(旧桌面壳不返回时不补字段,保持兼容);`use-realtime-voice.ts` 新增 `VOICE_WATCH_ENGINE_RESTART_MS = 3000`,取帧循环发现 `frame.engineActive === false` 且仍处于显式后台看屏+持续流模式时,按 3 秒节流重调 `startDesktopBackgroundWatch(ensureWatchContinuityId())`,沿用同一续接令牌恢复采集,避免 200ms 轮询把启动动作打成风暴。生命周期 effect 与取帧循环共用同一个续接令牌函数,未新增界面控件、Tauri 命令或服务端协议。
- **验证(2026-12-26 现读)**:Web 隔离切片 `vitest run tests/use-realtime-voice.test.ts tests/desktop-hud-voice.test.ts` 连续两次 → **44 passed**(语音 hook 36 例:原 35 例回归 + 新增“原生引擎无人取帧自动停采后，网页按同一看屏会话限流重拉”，HUD 桥 8 例:原 7 例回归 + 新增空帧/变化帧保留 `engineActive:false`),两次结果一致。Rust 隔离编译切片 `cargo test --lib desktop_background_watch` → **编译通过,新增代码无专属警告**;真实 Tauri crate 测试可执行文件仍受本机已知 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND` 阻塞,故真实 WGC 用例仍未运行。同源模块隔离逻辑壳 `cargo test` → **5 passed, 1 ignored**(新增“租约在取帧时续约、无人取帧时过期停采并清空队列”用例通过;真实引擎用例仍 ignored)。
- **未覆盖/边界(如实说明)**:租约只在应用进程内有效,应用退出/系统休眠期间由进程生命周期负责;租约按“最近一次实际取帧”计算,不绑定账号身份,换账号前旧页面若仍轮询会继续续约(第七十五批的偏好恢复已按账号隔离);仍是应用内变化帧采样流,不是 30fps 视频编码流;后台主动动作调度仍未实现,服务端暂存仍单进程内存 20 秒 TTL/64 条上限;本批无界面控件变更与新截图;真实物理麦克风、完整语音页面断网 E2E、真实物理拔插显示器仍待硬件条件验收。平台独占:Windows Tauri 桌面端 Rust + Web 桌面语音 hook;不改 AI 服务端协议。

### 9.30 官方 Skydive 对齐第七十九批:Rust测试清单根治与真实WGC持续帧流/租约失活验收

- **背景与根因**:此前多批把 Rust 测试可执行文件启动即报 `0xc0000139 STATUS_ENTRYPOINT_NOT_FOUND` 记作“系统 DLL 环境问题”。本批比对导入表与系统导出表定位到真正根因:测试可执行文件导入 `comctl32.dll!TaskDialogIndirect`(tray-icon 的 `common-controls-v6` 特性),但 Rust 测试 harness 没有 Tauri 主程序内嵌的 Common-Controls v6 清单,Windows 只能加载 System32 的 comctl32 v5.82,该版本没有 `TaskDialogIndirect` 导出,加载器在进入 main 前即失败。
- **修复**:`apps/desktop/src-tauri/build.rs` 在 `tauri_build::try_build(...)` 之后(仅 Windows)把纯净的 Common-Controls v6 清单写入 `OUT_DIR/ihui-common-controls-test.manifest`,并通过 `cargo:rustc-link-arg-tests=/MANIFESTINPUT:<path>` 只给测试目标嵌入;主程序清单仍由原 `app_manifest` 负责,不改业务逻辑、协议、界面与运行时行为,也不新增依赖。
- **真实验收(2026-12-26 现读)**:`cargo test --lib desktop_background_watch -- --test-threads=1` 连续两次 → **5 passed, 2 ignored**(常规单测无需手工复制清单即可直接启动测试 exe);设置 `IHUI_DESKTOP_COMPUTER_CONTROL=1` 与 `IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E=1`,并在真实桌面会话中打开临时变色窗口后执行 `cargo test --lib desktop_background_watch::tests::real_engine -- --ignored --nocapture --test-threads=1` → **2 passed(17.92s)**:① `real_engine_captures_and_serves_latest_frame` 真实 WGC 持久会话取到变化帧并经最新帧槽返回;② 新增 `real_engine_auto_stops_after_consumer_lease_expires` 在最后一次取帧续约后停止消费,等待 15 秒租约到期,断言引擎自动停采(`active=false`、`activeCaptures=0`、`streamMode=false`、`lastError=后台看屏页面已停止取帧，原生引擎已自动停采`),自动停采后 `watch-engine:next` 返回 `engineActive=false` 且 `changed=false`。真实变化帧由临时本地变色窗口制造,测试结束即关闭并清理。证据日志:`D:/DevCaches/Temp/ihui-b30-rust/cargo79e1.log`、`cargo79e2.log`、`cargo79-real.log`。
- **未覆盖/边界(如实说明)**:仍只是 Rust 引擎层真实桌面验收,不是真实桌面端完整窗口/HUD 截图验收;仍是应用进程内变化帧采样流,不是 30fps 视频编码流,应用退出即停;后台主动动作调度仍未实现;真实物理麦克风采集→STT→语音服务→主窗自动发送整链路、完整语音页面断网 E2E 与真实物理拔插显示器 E2E 仍待对应硬件/条件,不能拿本轮结果冒充。平台独占:Windows Tauri 桌面端 Rust 构建脚本与后台看屏模块;不改 Web/RN/小程序界面与服务端协议。

### 9.31 官方 Skydive 对齐第八十批:后台主动动作调度(默认关闭、手动开启、白名单安全动作)

- **背景与边界**:前批已补齐显式后台看屏与原生持续帧流,但电脑只能“看”不能按用户设定条件主动行动。本批新增默认关闭的后台主动动作调度:必须由用户显式开启后台看屏、填写非空触发条件并再次手动打开授权开关才生效;单次只允许一个白名单安全动作,不改操作系统级服务、不默认常驻,关闭后台看屏或修改条件立即收回授权。授权边界为:仅当用户手动授权且条件非空时,才允许调度器按最新屏幕文字摘要判断 `wait/done/动作`,不开放启动应用、键盘输入、剪贴板写入、关闭窗口、显示桌面、拖拽等高风险动作。
- **服务端规划与安全白名单**:`desktop_fast_plan.py` 新增 `BACKGROUND_GOAL_MAX_CHARS=200`、`BACKGROUND_SAFE_ACTIONS`、`BACKGROUND_SAFE_KEYS`、`BACKGROUND_PLAN_SYSTEM_PROMPT`、`validate_background_step`、`build_background_plan_messages`、`parse_background_plan_text` 与 `plan_background_step`:复用现有快档模型 `fast_plan_model()` 与 `llm_gateway`,只输出 `wait`/`done`/一个安全动作。白名单包含 `activate_window/active_window/screenshot_screen/click_index/click_label/hover_label/hover_index/mouse_click/mouse_move/mouse_scroll/keyboard_press/minimize_window/maximize_window/restore_window/topmost_window/move_window`;`keyboard_press` 仅允许 Enter/Return/Esc/Tab/Space/方向/PageUp/PageDown/Home/End;拒绝 `launch_app/keyboard_type/clipboard_set/close_window/show_desktop/mouse_drag/drag_label/steps/goal` 等动作与未列白名单按键。
- **调度器与协议**:`voice_desktop_actions.py` 新增 `BACKGROUND_ACTION_GOAL_MAX_CHARS=200`、`BACKGROUND_ACTION_COOLDOWN_S=6.0`、`BACKGROUND_ACTION_POLL_S=0.4`、`BACKGROUND_ACTION_MAX_STEPS=8`、`BACKGROUND_ACTION_TIMEOUT_S=20.0`、`normalize_background_action_goal`、`_background_plan_step`、`_background_execute_action` 与 `BackgroundActionScheduler`;`LiveScreenFrameContext` 新增 `_summary_revision` 与 `summary_snapshot()`,摘要发布、清空、裁剪、恢复时递增,调度器只在摘要变化、非空、看屏有效且未冷却时规划;每条件最多执行 8 步,连续 2 次判断失败、`done`、急停/隐私屏蔽/本机接管等错误码立即暂停。执行复用 `mcp_server._tool_desktop_act` 与 `security_principal_scope`,单动作超时 20 秒。`voice_stream.py` 每连接创建 `BackgroundActionScheduler`,在 `watch_start` 读取 `backgroundActionEnabled is True` 与 `backgroundActionGoal`,有效且看屏开启才 `configure(True, goal)`,否则 `stop()`,并通过 `conn.text` 下发 `background_action` 状态事件;连接关闭、`close` 与 finally 均 `await stop()`。
- **接口契约与 Web 界面**:`packages/api-client/src/endpoints/voice-stream.ts` 的 `VoiceStreamEvent` 增加 `background_action`,`startScreenWatch(continuityId?, backgroundAction?)` 保持旧调用兼容,传入时对条件去首尾空白并截断 200 字,空白或未启用强制关闭。`use-realtime-voice.ts` 新增 `backgroundActionEnabled/backgroundActionGoal/backgroundActionNotice/toggleBackgroundAction/setBackgroundActionGoal` 与 `REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS=200`;本机偏好 v1 增加可选 `actionEnabled/actionGoal`,仅当前账号且原后台看屏开启时恢复,历史记录/空白条件默认关闭;修改条件自动取消授权并向服务端重发禁用,关闭后台看屏同时清空授权、条件与存储。`realtime-voice-dialog.tsx` 在后台看屏开启时显示 `realtime-voice-background-action` 小面板(开关 `realtime-voice-background-action-toggle`、条件输入 `realtime-voice-background-action-goal`、服务端状态提示 `realtime-voice-background-action-notice`);5 个 locale(zh-CN/zh-TW/en/ja/ko)补齐 4 个文案键。
- **验证(2026-12-26 现读)**:Python 隔离切片基于当前 HEAD 运行 `pytest tests/test_desktop_fast_plan.py -q` → **8 passed**;`pytest tests/test_voice_desktop_actions.py -q` → **102 passed**;新增快判 wait/act/done/拒绝 `keyboard_type`、`keyboard_press key=a` 与 `mouse_drag`,以及调度器默认关闭/安全流程/白名单拒绝/连续判断失败暂停/WS `watch_start` 配置与关闭收回用例;`py_compile` 通过。api-client 隔离切片 `vitest run tests/voice-stream-text.test.ts` → **15 passed**(新增携带/空白关闭/截断 200 用例)。Web 隔离切片基于当前 HEAD 快照(接口包指向源码)`vitest run src/hooks/__tests__/use-realtime-voice.test.ts` → **38 passed**(新增默认关闭/手动开启/改条件自动取消/关闭看屏收回,以及重载恢复授权与条件并沿用同一 `continuityId` 两条用例)。
- **未覆盖/边界(如实说明)**:仍是 AI 服务端单进程内、绑定单条 watch-only WebSocket 连接的调度器,不是系统级守护服务;默认关闭且必须手动授权,动作限定白名单且每条件最多 8 步、动作间隔至少 6 秒、单动作超时 20 秒;服务端连续看屏暂存仍是单进程内存 20 秒 TTL/64 条上限;本批只完成隔离单测与静态检查,尚未用真实桌面端窗口/HUD 截图验收新增面板,也尚未在真实生产部署上实测端到端语音触发;仍是应用进程内变化帧采样流而非 30fps 视频编码流;真实物理麦克风整链路、完整语音页面断网 E2E 与真实物理拔插显示器 E2E 仍待硬件/条件。平台独占:Windows Tauri 桌面端后台看屏 + Web 桌面实时语音对话框 + AI 服务端语音流协议;RN/小程序不承载此桌面控件,不改共享界面组件。

### 9.32 官方 Skydive 对齐第八十三批：桌面端 Rust 全目标测试清单真正嵌入

- **背景（纠正此前“已修复测试 0xc0000139”的假绿）**：第八十二批全目标链接暴露 `link.exe` 1220（`LNK1220: “MANIFESTINPUT”需要“/MANIFEST:EMBED”规范`），原因只是第八十批的 `build.rs` 给测试目标补了 `/MANIFESTINPUT`；补上 `/MANIFEST:EMBED` 后虽能链接，但用 `mt.exe -inputresource:<exe>;#1` 实测库单元测试 exe 内并没有清单资源（rustc 默认传 `/MANIFEST:NO`，旧目标目录只是残留了此前手工 `mt.exe` 生成的同名 `.exe.manifest` 旁路文件才碰巧能启动）。换到干净目标目录后库单元测试仍启动即 `0xc0000139`；同时核实 `cargo:rustc-link-arg-tests` 只作用于 `[[test]]` 集成测试目标，不覆盖库单元测试（lib target 的 `--test`），因此集成测试能启动但 lib 测试仍失败。
- **修复**：`apps/desktop/src-tauri/Cargo.toml` 的 `[build-dependencies]` 增加 `embed-resource = "3.0"`（与既有 `tauri-build` 已锁定的 `3.0.11` 同一副本，不新增第三方依赖）；`build.rs` 仅在 Windows 下把干净的 Common-Controls v6 清单与 `1 24` 资源脚本写入 `OUT_DIR`，调用 `embed_resource::compile_for_everything(...).manifest_required()` 以 `cargo:rustc-link-arg` 把 `.res` 真正链接进全部目标（含库单元测试与集成测试），同时把 `tauri_build::WindowsAttributes` 改用 `new_without_app_manifest()`，避免主程序原有 manifest 与统一清单重复触发 `CVTRES CVT1100: 重复 MANIFEST 资源 1`；清单统一由该资源脚本提供，内容仍是原纯净 Common-Controls v6 清单，不改业务逻辑、协议、界面与运行时行为。
- **验证（最终现读）**：`CARGO_TARGET_DIR` 指向隔离构建缓存执行 `cargo test --no-run` 后，全部 8 个测试可执行文件（lib、main、3 个 bin、`ipc_channel_real`、`native_module_real`、`tool_host`）链接通过；对 lib 单测与集成测试 exe 用 `mt.exe` 提取 `#1` 资源均含 `Microsoft.Windows.Common-Controls`，且无 `.exe.manifest` 旁路文件；全目标 `cargo test` 结果：lib **954 passed; 0 failed; 13 ignored**，`ipc_channel_real` **6 passed**，`native_module_real` **6 passed**，`tool_host` **7 passed**（此前一次并行运行中 `tool_host` 两条用例因沙箱可写根瞬态消失失败，已连续 5 次默认并行复跑全部 7 passed 且目录数只增不减，未改动工具宿主产品代码）。证据日志：`D:/DevCaches/Temp/ihui-b30-rust/embed-bg-err.log`（最终方案 `cargo test --no-run` 全部测试目标链接通过）、`final-test-out.log`（最终方案全目标 `cargo test -- --test-threads=1` 实读结果）、`rerun1.log`~`rerun5.log`（`tool_host` 连续 5 次默认并行复跑）。
- **边界**：本批仅为桌面端 Rust 测试清单/构建工程修复，不新增 Skydive 功能，也不改变 §3.1 剩余硬件或架构级差距（30fps 视频编码流、跨重连用户级常驻后台看屏、真实物理麦克风整链路、完整语音页面断网 E2E、真实物理拔插显示器 E2E 及第八十批真实桌面截图/生产端到端验收仍待对应条件）。

### 9.33 官方 Skydive 对齐第八十四批：后台主动动作授权收回与执行冷却竞态修复

- **问题**：第八十批后台主动动作调度在等待模型规划（`await _plan_step`）期间未复核授权；若此时看屏所有权被新连接接管（superseded）、用户关闭看屏或看屏失效，旧连接迟到的规划结果仍可能继续执行桌面动作。另外动作冷却时间在规划前就写入 `_last_acted_at`，模型规划耗时超过 6 秒冷却时会抵扣两次动作间隔。
- **修复**：`apps/ai-service/app/services/voice_desktop_actions.py` 的 `BackgroundActionScheduler.run_once` 在规划返回后先复核 `enabled` 与 `_is_active()`，授权被收回即返回 `paused` 且不执行动作；`_last_acted_at` 改为实际调用动作前按当前时钟记录，冷却从执行时刻起算。`apps/ai-service/app/routers/voice_stream.py` 的 `_handle_watch_revoked` 在停表前先 `await background_action.stop()`，取消旧连接守候任务并向旧客户端外显 `background_action` 关闭态，再清画面与发送 superseded。
- **复用与单一真相源**：不新增调度器、不改协议字段和白名单，沿用既有 `BackgroundActionScheduler`、`_handle_watch_revoked` 与现有 `background_action` 状态事件；授权收回复用 `stop()` 的统一取消与外显路径。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **105 passed**（新增 3 条：规划期间看屏失效不执行动作、冷却从实际执行时刻起算、WS 新连接接管同一令牌时旧连接收到 `background_action` 关闭态并被收回授权），`tests/test_desktop_fast_plan.py` **8 passed**。
- **边界**：仍为 AI 服务端单进程内单连接调度器，不改变 30fps 视频流、真实物理麦克风整链路、完整语音页面断网 E2E、真实物理拔插显示器及生产端到端实测等 §3.1 剩余项。

### 9.34 官方 Skydive 对齐第八十五批：停止看屏口令同步收回后台主动动作授权

- **问题**：语音口令“别看了”/“停止看屏”或任意停表路径只停掉 `ScreenWatcher`，未收回同一连接的 `BackgroundActionScheduler`；看屏停止后守候任务仍处于已开启状态，之后同一会话重新开始看屏时会在未经用户再次显式开启的情况下自动恢复后台主动动作，且客户端收不到 `background_action` 关闭态。
- **修复**：`apps/ai-service/app/routers/voice_stream.py` 的 `_sync_screen_watch_state(False)` 在清画面与续接暂存前先 `await background_action.stop()`，统一覆盖语音口令停止与所有 `ScreenWatcher.stop()` 路径，取消在途守候任务并向客户端外显 `background_action` 关闭态；重新开始看屏只恢复看屏，不会恢复已收回的后台主动动作授权。
- **复用与单一真相源**：不新增调度器、组件或协议字段，不改安全白名单，沿用既有 `BackgroundActionScheduler.stop()` 的统一取消与外显路径和 `_sync_screen_watch_state` 看屏状态回调。
- **验证**：隔离切片基于最新 HEAD，`tests/test_voice_desktop_actions.py` 全文件 **106 passed**（新增 1 条 WS 回归：带后台主动动作授权开启看屏后说“别看了”，服务端外显 `background_action` 关闭并停下看屏，同一会话再说“开始看屏”不会自动恢复后台主动动作），`py_compile` 通过。
- **边界**：仍为 AI 服务端单进程内单连接调度器，不改变 30fps 视频流、真实物理麦克风整链路、完整语音页面断网 E2E、真实物理拔插显示器及生产端到端实测等 §3.1 剩余项。

### 9.35 官方 Skydive 对齐第八十六批：Web 同步服务端收回后台主动动作授权

- **问题**：服务端在语音口令停止看屏、连接被接管、隐私/本机接管安全暂停、连续判断失败或条件 8 步完成时下发 `background_action enabled:false`，但 Web `use-realtime-voice.ts` 只更新提示文案，没有关闭本地 `backgroundActionEnabled` 开关和 `localStorage` 里的 `actionEnabled` 授权；后台看屏偏好仍开启时，页面重载或看屏重连会继续带着旧授权 `backgroundActionEnabled:true` 自动重新武装，抵消服务端的安全收回。
- **修复**：`apps/web/src/hooks/use-realtime-voice.ts` 的 `handleEvent` 在 `background_action` 事件 `enabled === false` 且本地仍处于授权态时，同步把 `backgroundActionEnabledRef` 与 `backgroundActionEnabled` 置为 `false`，并通过既有 `writeStoredBackgroundWatchPreference(ensureWatchContinuityId(), false, backgroundActionGoalRef.current)` 清除持久化授权（后台看屏偏好保留、条件文案保留在内存，但存储为 `actionEnabled:false`、`actionGoal:''`）；`handleEvent` 依赖补齐 `ensureWatchContinuityId`。不新增组件、协议字段或存储出口。
- **验证**：隔离 Web 切片基于最新 HEAD，`vitest run src/hooks/__tests__/use-realtime-voice.test.ts` **39 passed**（新增 1 条回归：服务端下发 `background_action enabled:false state:"paused"` 后本地开关关闭、持久化记录变 `actionEnabled:false`，重新挂载只恢复后台看屏、`watch_start` 携带 `backgroundActionEnabled:false`）。
- **边界**：仅同步 Web 桌面端本地状态；服务端仍为单进程单连接调度器，不改变 §3.1 剩余架构或硬件项。

### 9.36 官方 Skydive 对齐第八十七批：后台主动动作终态清空目标，同条件重新授权从新预算开始

- **问题**：`BackgroundActionScheduler` 在条件完成（`done`）、8 步上限、安全白名单拦截、连续两次判断失败、本机接管/隐私暂停或守候循环异常时只把 `_enabled` 置 `false`，未清空 `_goal` 与历史/修订号/冷却时间。用户用**同一条件**重新授权时 `configure` 命中 `self._goal == clean`，跳过历史与 `_last_revision` 重置；新守候任务把同一画面当 `unchanged`，画面再变化又因旧 `len(_history) >= 8` 立刻 `done`，一步动作都做不了。同时 `stop()` 的 `was_active` 把尚未退出的守候任务也算作活跃，终态事件之后 `close()`/`stop()` 会重复外显一次 `background_action off`，覆盖前一条 `done`/`paused` 提示。
- **修复**：`apps/ai-service/app/services/voice_desktop_actions.py` 在全部终态分支（完成、8 步上限、连续判断失败、白名单拦截、本机接管/隐私/拒绝控制、守候循环异常）同步清空 `_goal`，使同条件重新 `configure` 走 `_goal != clean` 分支重置 `_history`/`_last_revision`/`_last_acted_at` 并重新 `armed`；`stop()` 的 `was_active` 改为只认 `_enabled` 或非空 `_goal`，终态后不再补发重复 `off`。不新增组件、协议字段或接口。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **107 passed**（新增 1 条回归：连续执行 8 步触发 `done` 后，用同一条件重新开启应从空历史规划并成功执行第 9 次动作；白名单拦截后 `close()` 不再追加重复 `off` 事件）。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

### 9.37 官方 Skydive 对齐第八十八批：后台主动动作规划失败自动重试同一画面

- **问题**：`BackgroundActionScheduler.run_once` 在调用 `_plan_step` 之前就写入 `_last_revision = revision`。模型调用偶发超时/异常时，这次失败已经把当前画面当成“已消费”，下一拍同修订号直接返回 `unchanged`，既不会对静止画面重试，连续失败计数也永远到不了 2，导致后台主动动作静默失效直到画面变化。
- **修复**：`apps/ai-service/app/services/voice_desktop_actions.py` 仅在 `_plan_step` 成功返回后才提交 `_last_revision = revision`；模型异常时保留旧修订号，下一拍对同一静止画面自动重试，连续两次失败按既有逻辑暂停并清空目标。成功返回 `wait`/`done`/动作决策仍消费修订号，不改变原有去重语义。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **108 passed**（新增 1 条回归：同一修订号下首次模型异常后下一拍重试成功执行动作；持续异常在静止画面连续两拍后自动暂停并外显 `enabled:false`）。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

### 9.38 官方 Skydive 对齐第八十九批：规划期间画面变化时作废旧计划

- **问题**：`BackgroundActionScheduler.run_once` 在异步 `_plan_step` 返回后直接消费规划时读到的修订号并执行决策；如果模型规划耗时期间屏幕已变化，按旧画面算出的点击坐标、等待判断或“已完成”结论会落到新画面上，甚至提前结束授权。
- **修复**：`apps/ai-service/app/services/voice_desktop_actions.py` 在规划成功返回后重新读取 `LiveScreenFrameContext.summary_snapshot()`；若修订号已不同于规划前修订号，返回 `state:"stale"`，不消费 `_last_revision`、不触发任何动作、也不下发 `done/paused` 终态事件，下一拍按最新画面重新规划。授权收回与看屏失效检查仍保持在其后，`wait/done` 与动作决策仅在画面未变时生效。
- **复用与单一真相源**：沿用既有 `BackgroundActionScheduler`、`summary_snapshot()` 修订号与 `background_action` 状态协议，不新增调度器、组件、接口或协议字段。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **109 passed**（新增 1 条回归：规划期间画面变化时动作决策与 `done` 决策均作废返回 `stale`，下一拍按最新画面重新规划并成功执行动作）。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

### 9.39 官方 Skydive 对齐第九十批：过期成功决策也清零连续失败计数

- **问题**：第八十九批在画面变化返回 `stale` 前没有清零 `_error_count`。若模型第一次超时、第二次成功但画面变化使决策作废、随后再超时，会被误算为“连续两次失败”而提前暂停，实际两次失败之间已有一次成功规划返回。
- **修复**：`apps/ai-service/app/services/voice_desktop_actions.py` 在 `_plan_step` 成功返回后立即清零 `_error_count`，再做画面修订号一致性校验；`stale` 仍不消费修订号、不执行动作、不发终态事件。
- **复用与单一真相源**：沿用既有 `BackgroundActionScheduler` 错误计数与修订号校验，不新增组件、接口或协议字段。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **110 passed**（新增 1 条回归：失败 → 成功但画面变化作废 → 再失败时不暂停，下一拍仍可规划并成功执行动作）。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

### 9.40 官方 Skydive 对齐第九十一批：条件改写或重新授权期间作废在途规划与执行结果

- **问题**：`configure()` 收到不同条件时只清空历史与修订号，不会取消正在 `await _plan_step`/`_act` 的旧 `run_once`；旧条件返回后因 `self.enabled` 仍为真，会把旧条件算出的动作执行到新条件上，或在配置重置 `_last_revision=-1` 后又把它写回旧修订号，导致新条件跳过当前画面；旧动作完成后还会把结果记进新条件的历史并外显成新条件的 `acted/failed` 事件。
- **修复**：`BackgroundActionScheduler` 新增配置代次 `_config_seq`，每次实际重配/重臂或 `stop()` 递增；`run_once` 开始时捕获代次，在模型异常分支、规划返回后消费修订号前、以及动作执行返回后都核对代次，变化即返回 `paused`，不执行旧动作、不写 `_last_revision`、不记历史、不外显旧条件的 `acted/failed`。同时把 `_last_revision = revision` 移到授权/看屏有效性检查之后，避免失效规划污染下一次规划。
- **复用与单一真相源**：沿用既有 `BackgroundActionScheduler`、`configure/stop/run_once` 与 `background_action` 协议，不新增组件、接口或字段。
- **验证**：隔离切片基于最新 HEAD，`py_compile` 通过；`tests/test_voice_desktop_actions.py` 全文件 **112 passed**（新增 2 条回归：规划期间改写条件时旧动作不执行且新条件从当前画面重新规划；动作执行期间改写条件时旧结果不记入新条件历史、不外显 acted/failed，新条件可继续执行）。
- **边界**：仍是单进程单连接内存调度器，不改变 §3.1 剩余架构或硬件项。

## 9. 验证

```powershell
# Rust 单测(需先加载 MSVC 环境)
cargo test --lib desktop_skydive_settings
cargo test --lib desktop_computer
cargo test --lib desktop_background_watch
cargo test --lib desktop_hud_window
cargo test --lib desktop_cursor_overlay
cargo test --lib desktop_quick_commands
cargo test --lib desktop_uia
cargo test --lib desktop_privacy
cargo test --lib remote::capture

# HUD 脚本语法检查
node --check apps/desktop/src-tauri/shell/desktop-hud.js
node --check apps/desktop/src-tauri/shell/desktop-settings.js
node --check apps/desktop/src-tauri/shell/desktop-annotation.js
node --check apps/desktop/src-tauri/shell/desktop-stats.js

# 桌面小计划 steps 单测(MCP 层)
apps/ai-service/.venv/Scripts/python.exe -m pytest apps/ai-service/tests/test_desktop_plan_steps.py -q -p no:cacheprovider

# Web 语音接线与模型用量桥单测
pnpm --dir apps/web exec vitest run src/hooks/__tests__/use-realtime-voice.test.ts src/components/chat/__tests__/realtime-voice-portal.test.tsx src/lib/__tests__/desktop-hud-usage.test.ts

# API 择端测试
pnpm --dir apps/api exec vitest run tests/agent-control-ui.test.ts

# 三端动作契约守门与桌面通道注册表
node scripts/check-desktop-computer-actions-parity.mjs
node scripts/check-desktop-invoke-registry.mjs
```
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
