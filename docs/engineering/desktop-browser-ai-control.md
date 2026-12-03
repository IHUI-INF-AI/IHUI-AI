<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 桌面端内置浏览器 · AI 自主操控通路

> 2026-11-30 立。补齐「AI 能不能操作 App 自己的内置浏览器」这条断链。
> 面向后来人:先读本文,再看 `embedded_browser_agent.rs` 头注释。

## 一句话

桌面 App 的**原生内置浏览器**(Tauri + WebView2,用户在里面登过企鹅号/知乎的那个窗口)
现在有了一条页面级执行面:Rust `embedded_browser_agent` → Tauri IPC → 前端 agent-control
桥 → WebSocket 派发 → api → ai-service 工具 `desktop_browser`。AI 能 state/navigate/click/type
/读 DOM/滚动/等元素/截图/开切关标签/前进后退刷新。

## 三条浏览器线,不得混用

| 线 | 浏览器 | 登录态 | AI 工具 | 执行机制 |
|---|---|---|---|---|
| Browser Hub | 服务端 Chromium(工作区面板) | 服务端 profile | `browser_*` 带 `session_id` | Playwright + CDP 画面流 |
| 扩展 | 用户日常 Chrome | Chrome 自己的 | `browser_*`(12 个分工具) | content script |
| **内置浏览器** | App 自己的 WebView2 窗口 | **用户在这个窗口里登的** | `desktop_browser`(单工具多动作) | WebView2 `ExecuteScript` |

选错的典型症状:

- 扩展没装/没连上,模型调 `browser_*` 得到 `TARGET_NOT_CONNECTED`,而用户要操作的
  恰恰是内置浏览器里的已登录页面 → 应该用 `desktop_browser`。
- 用户说"工作区那个浏览器"(有画面流/会话 id)→ 那是 Browser Hub,不是本通路。

## 协议契约(四处逐项一致)

动作 18 个(2026-12-03 增 `control/handoff/resume` 三枚交收权动作):
`state / navigate / click / type / extract_dom / scroll / wait_for_element / screenshot /
new_tab / switch_tab / close_tab / back / forward / reload / home / control / handoff / resume`

同步点:

1. Rust `apps/desktop/src-tauri/src/embedded_browser_agent.rs` · `AGENT_ACTIONS`
2. Web `apps/web/src/hooks/use-agent-control.ts` · `DESKTOP_BROWSER_ACTIONS`
3. AI `apps/ai-service/app/services/mcp_server.py` · `_DESKTOP_BROWSER_ACTIONS`
4. 类型 `packages/types/src/agent-control.ts` · `DesktopBrowserActionType`

category 与端点:

- category = `desktop_browser`
- endpoint = `desktop`(与 `computer` 同端不同面,1:1 择端,所以单开 category,避免
  `findEndpointByCategory('browser')` 把指令投给扩展、或和键鼠族互抢)
- 能力上报字段 = `desktopBrowserActions`(与 `browserActions` 分列:登录态不同源)

工具面(ai-service):单工具 `desktop_browser`,入参 `action` + 该动作所需字段。
返回:`{ tool:'desktop_browser', ok, action, category, result:{ success, data, executedBy:'desktop' } }`。

## 执行链

```
AI 工具 desktop_browser
  → _tool_agent_control('desktop_browser', action, params)   [主体校验 principal]
  → POST /api/agent-control/execute                          [category→endpoint=desktop]
  → WS agent.action(带 assignment 定址)                      [5 分钟 TTL 心跳]
  → apps/web use-agent-control.ts                             [category 过滤 + 重放水位 + 去重]
  → tauri-bridge embeddedBrowserAgent(action, params)
  → Rust #[tauri::command] embedded_browser_agent
  → WebView2 ExecuteScript(活动标签顶层帧)                     [结果 JSON 回传]
```

为什么用 `ExecuteScript` 而不是哨兵导航:后者只能"发命令",拿不回结构化结果;
`ExecuteScript` 的完成回调直接给 JSON,且不需要给第三方 origin 开 Tauri IPC
(内置浏览器加载的是外部站点,开 IPC 等于把 app 命令暴露给任意网页)。

## 动作行为与参数

| action | 关键参数 | 返回(节选) | 说明 |
|---|---|---|---|
| state | — | `window{open,url,tabs,active}`, `page{url,title,readyState,viewport}` | 先看这个 |
| navigate | `url` | `window` | 仅 http/https(`is_browsable_url` 单源) |
| click | `selector` | `tag,text,rect,url,sensitive` | scrollIntoView + pointer/mouse 事件 + `el.click()`;`text` 对敏感字段脱敏 |
| type | `selector,text,clear` | `value`(敏感字段回 `••••`),`sensitive` | 原生 setter + 先清 React `_valueTracker` + input/change |
| extract_dom | `selector,attributes,maxNodes` | `count,nodes[]` | 只回可见节点;`text`/`value` 是特殊属性名,`value` 对敏感字段脱敏 |
| scroll | `direction,amount,selector` | `scrollX/Y` | 默认 window,可指定容器 |
| wait_for_element | `selector,waitMs` | `found,visible` | 端侧每 300ms 探一次,封顶 25s;整单超时至少比 `waitMs` 多 5s |
| screenshot | — | `screenshot(base64 PNG),width,height` | 走 WebView2 内部抓帧(`CapturePreview`),窗口在后台/被遮挡也能拍,不抢焦点;抓帧失败才回落屏幕抓取 |
| new_tab | `url?` | `window` | 窗口没开时会先建窗 + 首标签;不再静默空转 |
| switch_tab / close_tab | `tabId` 或 `index` | `window` | 复用 `handle_sentinel` 状态机 |
| back/forward/reload/home | — | `ok` | 同上 |

## 交收权(2026-12-03 补)

上一版的缺口:AI 能操作,但**不能把控制权交出去**。用户想接手只能关窗口;
AI 卡在登录墙/验证码时也只能干等。本版补齐四相状态机 + 三动作 + 两处可见 UI。

### 四相

| phase | 含义 | 工具条 |
|---|---|---|
| `idle` | 没有动作在跑 | 不显示 |
| `operating` | AI 正在操作 | 蓝紫胶囊「AI 操作中」,点一下接管 |
| `waiting_user` | AI 已交权,等用户完成一步 | 琥珀胶囊「等你操作」+ 下方提示条 |
| `user_taken` | 用户已接管 | 灰胶囊「你已接管」,点一下交还 |

### 动作

| action | 参数 | 行为 |
|---|---|---|
| `control` | — | 只读返回控制态(任何相都允许) |
| `handoff` | `message` | 进 `waiting_user`,message 显示在工具条下方;AI 后续页面动作返回 `AWAITING_USER` |
| `resume` | — | 收回控制权,回 `operating` |

用户点胶囊/「我已完成」走哨兵 `agent-control`(带 per-webview 令牌,防第三方页伪造接管),
与 AI 的 `handoff/resume` 改的是**同一份** Rust 状态;`push_badge` 把快照推回工具条。

点击语义按当前相分派:操作中点一下 = 接管(`to=user`);已接管点一下 = 交还(`to=agent`);
等待用户点「我已完成」= `to=agent&done=1` ⇒ 回 **`idle`(待命)**,不是 `operating` ——
用户刚干完活、AI 还没动下一步,显示「AI 操作中」就是假状态(done 语义 2026-12-03 修:
原先该字段在哨兵入口被丢弃,完成与交还都落成 operating)。

### 拦截语义

`user_taken` / `waiting_user` 下,除 `state/control` 外一律返回结构化错误码:
`USER_TAKEOVER` / `AWAITING_USER`(web 桥原样回传,不折成 `EXECUTION_FAILED`)。
模型据此停手,而不是反复重试把用户的点击顶掉。

**控制权只归用户单向收放**(2026-12-03 二轮收紧):`user_taken` 期间 `resume` 也返回
`USER_TAKEOVER` —— 否则 AI 一句 resume 就能把用户刚接管的控制权抢回去,"接管"是假的。
只有 AI 自己交出去的 `waiting_user` 才允许 AI 用 `resume` 收回;`user_taken` 必须等用户
点「交还 AI」。`handoff` 同理:用户已接管时不许 AI 替他交权。

**用户碰页面即接管**:`operating` 期间用户在页面上按下鼠标(`pointerdown`,`isTrusted=true`)
就自动切 `user_taken`,不用去找胶囊 —— 否则用户想拦 AI 却抢不过它。判据必须是
`isTrusted`:AI 的 `click_script` 会合成 `pointerdown`(isTrusted=false),否则 AI 每点一次
就会把自己停掉。工具条自身区域不计入。

**失败即收「AI 操作中」**:动作走错误分支提前返回时,`operating` 复位成 `idle`
(`lastAction=failed`)并推快照;工具条另有一层 120 秒兜底 —— `operating` 档超过两分钟
没收到新快照就自动隐藏,AI 断线/崩溃也不会永远亮着假状态。`waiting_user`/`user_taken`
是"等人",不自动收。

**超时判定权在 Rust**(2026-12-04):`control_snapshot()` 对 `operating` 同样按 120s
判 stale 并上报 `idle`,与前端兜底同档。前端隐藏只是显示层,`state`/`control` 是 AI
判断进度的唯一入口 —— 两处判定不同档,就会出现"用户看着是 idle、AI 以为还在操作"。

**导航后胶囊不丢**(2026-12-04):`__ihuiAgentBadge` 是页面级函数,新文档里它的内部
状态归 `idle`。`push_bar_state` 现在把工具条与胶囊同一批推,`on_page_load` →
`refresh_active_bar` 因此能把 `operating` 重新画到新页面上 —— 否则「AI 操作中翻到
下一页」胶囊就永久消失,用户以为 AI 收工了,而 AI 其实还在下一页继续点。

### 值本身永不回传(2026-12-04)

`click` 回执的 `text`、`type` 回执的 `value`、`extract_dom` 的 `value` 属性统一过
`ihuiRedactValue`:密码框(`type=password`)、支付卡(`cc-number/cc-csc/cc-exp`)、
一次性验证码(`one-time-code`)、以及 `name` 里带 `password|pwd|cvv|cvc` 整词的,
一律回 `••••`。

回 `••••` 而不是空串,是因为调用方需要知道"这里有值"才能继续流程(判断表单填没填),
但不需要值本身。原实现把刚写进密码框的密码原文当 `value` 回执 —— 等于 AI 每帮用户
填一次密码,密码就抄进模型上下文、日志与 `state` 上报。

### 登录墙与敏感动作

- `state` 的 `page.loginWall` 为 true(登录域/登录路径/页面有密码框),模型应先 `handoff`。
- `click`/`type` 回执带 `sensitive`(密码框/文件框/提交支付类按钮文本),
  ai-service 转成 `needsUserConfirm=true` 提示模型先确认。
- 模型可传 `risk`(17 类风险之一)走 `browser_confirmation_policy` 四档:
  `handoff_required` → `HANDOFF_REQUIRED`;`always_confirm`/`pre_approval_ok` 未获同意
  → `CONFIRM_REQUIRED`;用户明确同意后带 `preApproved=true` 放行。
- **不传 risk 也有兜底**(2026-12-03 修):`type` 的文本会先过一遍
  `classify_sensitive_data`,命中密码/验证码/身份证/银行卡等就当 `transmit_sensitive`
  拦一次确认。因为模型经常不申报 risk,"忘了说"不该等于"静默送出去"。
- 中文判定曾是死代码:`\\b(密码|验证码|…)\\b` 在中文里永不成立(中文前后都是 `\\w`,
  没有 ASCII 词边界),实测"我的密码是abc123"判 False。现已中英分写 —— 英文词保留
  `\\b` 防 `tokenize` 这类误报,中文词裸写。

### 与 Browser Hub handoff 的区别

`browser_auth_handoff` / `browser_confirmation_policy` 原本只服务 Browser Hub(服务端
Chromium)的纸面判据;本版把 `classify_browser_action` 第一次真正接进 `desktop_browser`
的执行前判定 —— `handoff_required` 档不再"只写在文档里"。

## 安全边界

- **调用者**:只有 App 自己的前端能 invoke;第三方网页没有 Tauri IPC。
- **主体**:ai-service 在 `_tool_agent_control` 里取 `current_security_principal()`,
  取不到直接 `PRINCIPAL_REQUIRED`;api 侧再按 userId + assignment 定址,不会打到别人端。
- **开关**:默认开启;`IHUI_DESKTOP_BROWSER_CONTROL=0` 显式关闭。
  与 `computer_control`(整机键鼠,默认关)不同档 —— 本通路只碰一个隔离浏览器窗。
- **协议**:只 http/https;`file:`/`tauri:`/`data:` 进不来。
- **无 raw eval**:不暴露"执行任意 JS"动作;脚本是 Rust 固定模板,用户参数一律
  `serde_json::to_string` 转义后内嵌。
- **结果不可伪造**:返回值来自 WebView2 完成回调,不是页面可写变量。

## 已知边界(如实写)

- 只操作**活动标签顶层帧**;跨域 iframe 内的元素点不到。
- 点击是 DOM 合成事件(`isTrusted=false`)。少数强校验真实指针的站点(如部分
  滑块/签名控件)会拒;此时退回 `computer_mouse_click` 屏幕级方案。
- `type` 对 React 受控组件先清 `_valueTracker` 记账(2026-12-04):只走原型 setter
  会让 DOM 值变了而 React 认为"没变",`onChange` 不触发 —— 表现为「填进去了,提交时
  是空的」。清 tracker 只改 React 内部记账、不动 DOM,是社区标准做法。
- 截图默认走 WebView2 内部抓帧(`CapturePreview`,窗口在后台/被遮挡/最小化都能拿到正确
  画面,不打断用户);只有内部抓帧失败时才回落屏幕抓取,那一张会 show+focus。
- 单次动作服务端超时默认 30s(`timeout` 可调);`wait_for_element` 的等待上限 25s,
  整单超时会自动抬到等待上限 + 5s,不会端侧还没返回就被 API 判死。
- 失焦时 WebView2 会被挂起;所有动作(含 back/forward/reload/home/tab 族)执行前
  都会先 Resume,不依赖窗口当前是否在前台。
- 仅 Windows(WebView2)。

## 自检与验收

单测:

```
cargo test --lib embedded_browser_agent          # Rust 纯判据 13 项
pnpm -C apps/web exec vitest run src/hooks/__tests__/use-agent-control-desktop-browser.test.ts
pnpm -C apps/api exec vitest run tests/agent-control-ui.test.ts
```

真机(真实 WebView2 + 本地测试页,无登录态依赖):

```
cargo build --features desktop-browser-selftest --bin ihui-desktop
set IHUI_DESKTOP_BROWSER_SELFTEST=1
set IHUI_DESKTOP_BROWSER_SELFTEST_OUT=D:\IHUI-Build\desktop-browser-selftest.json
ihui-desktop.exe
```

自检流程:navigate → **主窗 IPC 探针** → wait_for_element → type → click → extract_dom
校验文字 → screenshot 落 PNG → state 校验 URL → **失焦挂起后唤醒** → new_tab/switch_tab/
close_tab/reload → 关窗后再 new_tab(验开窗)→ 收尾关窗。

**本次实测(2026-11-30 最终版,双远端同源提交 + 本机真实 WebView2)**:
`ok=true`,全程 6948ms;十四项全过,关键项:

| 步骤 | 结果 | 耗时 |
|---|---|---|
| navigate | ok | 808ms |
| **ipc_probe**(主窗线上页走 `__TAURI_INTERNALS__.invoke`) | ok(`via=main-window-ipc`,证明 ACL 放行) | 1918ms |
| wait_for_element #kw | ok(found+visible) | 1ms |
| type #kw | ok(值=智汇AI自检-20261130) | 3ms |
| click #go | ok(tag=BUTTON) | 26ms |
| extract_dom #out | ok(文本=结果:智汇AI自检-20261130) | 6ms |
| screenshot | ok(237,590 字节 PNG) | 1405ms |
| state | ok(URL=127.0.0.1 测试页,readyState=complete) | 2ms |
| **suspend_resume**(主窗抢焦点挂起后再操作) | ok(page.ok=true) | 1215ms |
| new_tab | ok(2 个标签) | 184ms |
| switch_tab / close_tab / reload | ok(active/标签数/刷新均对) | 0/1/1ms |
| **new_tab after closed** | ok(`openedWindow=true`,关窗后能重新开) | 728ms |

证据:同目录 JSON + 同名 `.png`(截图里能直接看到输入值与"结果:"文本)。

**生产端到端绿证(2026-12-01,真实线上包 + 真实登录态)**:

`ok=true`,全程 28,943ms;十五项全过,其中最关键的是最后一条

| 步骤 | 结果 | 耗时 |
|---|---|---|
| 十四项浏览器动作(含 IPC/挂起唤醒/标签页) | 全 ok | 18,000ms 级 |
| **api_chain_probe**(`origin=https://api.aizhs.top`) | ok,`desktopBrowserActions=15`,`success=true`,`executedBy=desktop`,回执 37ms | 12,687ms(含 10s 等 WS 落定) |

证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-01.json` 与同名
`.png`(154,989 字节);另有同目录 `desktop-browser-ai-manual-2026-12-01.png`,是直接对
线上 `/execute` 下发 `navigate https://aizhs.top` 后由桌面 WebView2 真机截回的整窗画面。

这一轮同时修复了导致 524 的部署分裂:`api.aizhs.top` 与 `aizhs.top` 现在落到**同一个
绿色 API 实例**(同一 uptime),桌面 WebSocket 和 REST `/execute` 不再各连各的实例。

**模型工具面验收(2026-12-01,生产 AI 服务真实 JWT)**:

生产 `IHUI-AI-SERVICE`(8803)的 `tools/list` 起初只有 **88** 个工具,`desktop_browser=false`。
源码里的 `MCPTool` 与 handler 都在,缺的是能力目录登记:`capability_gate.check_tool_access`
查 `capabilities.json` 的 `toolScopeMap`,没有 `desktop_browser` 就返回
`TOOL_NOT_REGISTERED`;`tool_view_for_principal` 再把这个拒绝翻译成“不列出”,于是模型
永远选不到该工具。这不是进程旧、也不是工具预算,是**能力目录漏登记**。

修复与复验:

| 项 | 结果 |
|---|---|
| `packages/types/src/capability-catalog.ts` 的 `browser:operate` 工具表补 `desktop_browser` | 能力目录导出 99 条工具映射 |
| 重建 `@ihui/types` → `pnpm capabilities:export` / `capabilities:check` | 产物一致,目录守门通过 |
| 生产 `packages/types/generated/capabilities.json` 更新 + 重启 `IHUI-AI-SERVICE` | 服务 Running,8803 正常 |
| 生产 `tools/list`(用户 JWT) | **89** 个工具,`desktop_browser=true`,带 annotations |
| `tools/call desktop_browser action=state` | `success=true`,`executedBy=desktop`,窗口已开、tab 1 |
| `tools/call desktop_browser action=navigate url=https://aizhs.top` | `success=true`,`executedBy=desktop`,63ms,URL 已切换 |
| `tools/call desktop_browser action=screenshot` | `success=true`,`executedBy=desktop`,1942×1280,296,929 字节 PNG |
| 新增回归测试 `test_desktop_browser_is_registered_and_listed` | 1 passed(生产 venv 实跑) |

证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-mcp-2026-12-01.json` 与同名
`.png`(371,795 字节,模型工具面 navigate 后由桌面 WebView2 真机截回)。

**双桥择端修复(2026-12-01,生产真实模型连续两步验收)**:

同一桌面壳会同时注册两条 `desktop` WS:页面 `useAgentControl` 钩子
(`desktop-bc...`)和 Rust 原生桥(`desktop-native-<pid>`),两者都申报 15 个
`desktopBrowserActions`。旧 `findEndpointByCategory` 只比 `lastSeen`,页面钩子每次心跳
晚 1~3 秒就会把同一轮模型的第二次调用抢走,表现为 `navigate` 成功、
`screenshot` 回执 `UNKNOWN` 或整单 60 秒 `TIMEOUT`。

修复后 `desktop_browser` 候选端优先 `desktop-native-` 前缀实例,前提是它仍在
90 秒心跳窗口内;超出窗口才回落页面钩子,避免原生桥进程已死时把指令钉在死 socket。
回归用例 `agent-control-ui.test.ts::㉗` 钉住"页面钩子更晚心跳仍不能抢";2026-12-01
生产 27/27 通过,真实模型 `agnes/agnes-3.0-flash` 在同一轮连续调用
`navigate` + `screenshot`,两次回执均为 `desktop-native-22996`、`executedBy=desktop`
(trace `de7e890b4845d225008c4c857551ff89`,截图 298,520 字节)。

## 发布边界(必须知道)

桌面壳是薄壳,主窗加载 `https://aizhs.top/`,所以这条通路要**四个面同时更新**才在生产可用:

1. `packages/types` 构建并随 web/api 发布(新 category/能力字段);
2. `apps/web` 发布(`use-agent-control.ts` 才会接收 `desktop_browser` 并调用 IPC);
3. `apps/api` 发布(category→endpoint 映射与 schema 才认这个族);
4. `apps/ai-service` 发布(`desktop_browser` 工具才出现在模型工具面),同时重新生成并随发布
   带 `packages/types/generated/capabilities.json` —— 工具登记在 `browser:operate` 的
   `tools` 列表里,缺这一条 `tools/list` 会静默摘掉该工具;
5. 桌面端重新出包(Rust 命令在壳里,老壳没有 `embedded_browser_agent`)。
   桌面壳侧还要三处同时登记,少一处线上页就报 `not allowed. Plugin not found`:
   `lib.rs` 的 `invoke_handler`、`build.rs` 的 `AppManifest::commands`、
   `capabilities/default.json` 的 `allow-embedded-browser-agent`。

只发其中一部分的典型症状:

- 只发 ai-service:模型能调 `desktop_browser`,但 api 400(unknown category),或端侧
  永远收不到。
- 只发 web/api:模型工具面里没有 `desktop_browser`,没人调。
- 桌面壳没更新:前端 invoke 报"命令不存在"。
- 新旧桌面壳同时在线:api 的择端对 `desktop_browser` 只认申报了
  `desktopBrowserActions` 的实例(旧壳不申报),所以不会把指令投进旧壳的
  黑洞等超时;全都未升级时直接返回 `TARGET_NOT_CONNECTED`,提示升级桌面端。
- 页面钩子与原生桥同时在线:api 优先心跳窗口内的 `desktop-native-*` 原生桥;
  页面钩子只作兜底,不能凭更晚心跳抢走同轮第二次工具调用。

自检里的 `api_chain_probe`(环境变量 `IHUI_DESKTOP_BROWSER_SELFTEST_API=1`)就是给
发布后复验用的:它用主窗真实 `auth_token` 走 JWT,先查 `/status` 断言
`desktopBrowserActions≥18`,再发一条 `category='desktop_browser'` 的 `state`,
断言回执 `success=true` 且 `executedBy='desktop'`。
生产主域走 EdgeOne 时 Bearer 头会被边缘折叠,复验可加
`IHUI_DESKTOP_BROWSER_SELFTEST_API_ORIGIN=https://api.aizhs.top`,让探针直连同一
绿色 API 实例;自检内部还会等 10 秒让 WebSocket 握手落定,避免“有端点、无连接”的假超时。

> 2026-11-30 本机实测:该探针在**生产前端未发布**时如实报
> `desktopBrowserActions=0` 而失败 —— 这是发布边界,不是代码缺陷。
> 2026-12-01 生产 web/api 上线后重跑,已拿到 `success=true`、`executedBy=desktop` 的绿证。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
