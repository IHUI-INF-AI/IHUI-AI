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

动作 19 个(2026-12-03 增 `control/handoff/resume` 三枚交收权动作;2026-12-05 增 `confirm`):
`state / navigate / click / type / extract_dom / scroll / wait_for_element / screenshot /
new_tab / switch_tab / close_tab / back / forward / reload / home / control / handoff / resume / confirm`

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
| confirm | `targetAction,targetParams,message?,waitSecs?` | `approved,action,code` | 在页面顶部弹确认条,阻塞等用户真实点击(默认 60s,`waitSecs` 可调 5..180 秒,条子上带剩余秒数倒计时);同意后签发一次性凭据,AI 再带 `preApproved=true` 执行原动作。条上另有「同意并记住 5 分钟」:只对这一对**完全相同的动作+目标指纹**免问,换选择器/换地址/换动作照旧弹条,用户点「我自己来」立刻收回。整单超时自动抬到等待上限 + 5s(至少 65s)。已有一张未决条时再发返回 `CONFIRM_BUSY` |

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

### 页内确认(2026-12-05)

上一版的 `preApproved=true` 是模型自报:模型说"用户同意了"就放行,端侧没有任何证据。
模型被提示注入、或把上一轮同意挪用到下一个动作时,用户根本没点过。

现在敏感动作的同意是**页面上的一次真实点击**,凭据只在端侧:

```
AI confirm(targetAction, targetParams)          # 阻塞等待,期间不执行任何页面动作
  → 确认条 #__ihui_agent_confirm 弹在工具条下方(40px,「同意执行」/「我自己来」)
  → 用户点「同意执行」→ 端侧签发 grant:绑定动作+目标指纹、120 秒、一次性
  → confirm 返回 {approved:true} → AI 带 preApproved=true 执行原动作
  → 端侧 consume_grant 逐字校验动作与指纹 → 放行并立刻作废
```

- 指纹 `confirm_target(action, params)` 只取 `selector/url/direction/amount/tabId/index/clear`,
  `text` 只留 `stable_hash` 十六进制 —— 密码/验证码原文不能因为"确认"再进一份内存、日志或回执。
- 换动作、换选择器、换文本都必须重新确认(`CONFIRM_MISMATCH`)。
- 凭据 120 秒过期(`CONFIRM_EXPIRED`);消费即作废,同一份同意执行不了第二次(`CONFIRM_REQUIRED`)。
- 用户点「我自己来」= 走 `mark_waiting`,控制态直接进 `waiting_user`,并回 `CONFIRM_REJECTED`;
  AI 后续动作被 `AWAITING_USER` 挡住,不能靠"拒绝后重试"绕过。
- 60 秒没人点 = `CONFIRM_TIMEOUT`,不把工具调用挂到服务端超时。
- 只读动作(`state/extract_dom/screenshot/wait_for_element`)与交收权自身
  (`control/handoff/resume/confirm`)不要确认 —— 否则 AI 每看一眼页面就烦用户一次。
- 确认条与胶囊同批推送(`push_bar_state` 同时刷 `__ihuiAgentBadge` 与
  `__ihuiAgentConfirm`),导航后不会丢;点击走 `agent-confirm` 哨兵,与接管/完成一样
  必须带 per-webview 令牌,第三方页面伪造不了"用户同意"。

**交权提示必须可见(2026-12-05)**:`handoff` 原先只改状态、不保证窗口在。
窗口没开或标签全关时,提示条没有承载页,"等你操作"用户永远看不到。
现在 `handoff` 在 `mark_waiting` 之前调 `ensure_confirm_page`:没有可见页就先开窗、
建首标签并导航到可操作页,返回体带 `openedPage=true`;已有活动页则不动用户画面。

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
- **可追责(2026-12-05)**:每次确认请求/同意/拒绝/超时/凭据消费都追加一行审计到
  `%APPDATA%\com.ihui.desktop\agent-confirm-audit.jsonl`(目录名 = 打包标识符
  `com.ihui.desktop`,单测钉住防漂移;旧版 `ihui-desktop` 目录里的历史文件在首次
  写审计时自动搬过来),只记 `ts`/`event`/`action`/
  `targetHash`(目标指纹哈希,不落选择器与文本原文);写盘失败静默,审计不许影响动作。
- **一次只挂一张条(2026-12-05)**:已有未决确认时再发起返回 `CONFIRM_BUSY`,不许
  覆盖 —— 覆盖会让前一个等待者永远等不到结果、只能干等到自己超时。
- **关窗即取消(2026-12-05)**:独立浏览器窗被销毁、或右侧停靠栏被关掉时,等着的
  确认立刻到期(走与超时同一条出口 `CONFIRM_TIMEOUT`,不新增错误码),不让模型
  白等到 `waitSecs` 到点 —— 条子已经随窗口一起没了,再等没有意义。
- **记住 5 分钟不是整站通行证(2026-12-05)**:「同意并记住」只写一对
  `动作+目标指纹`(含选择器/地址/文本哈希等九元),窗口 300 秒;换任何一项都重新
  弹条,用户点「我自己来」立即收回,拒绝/超时不清除但拒绝会清。实现上它优先于
  一次性凭据且**不消耗**凭据,凭据仍只对原目标可用。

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
  整单超时会自动抬到等待上限 + 5s,不会端侧还没返回就被 API 判死。`confirm` 同理:
  端侧等用户点击默认 60s、`waitSecs` 可调 5..180 秒,整单超时抬到等待上限 + 5s
  (至少 65s),API 不会先判 TIMEOUT 而条子还挂着。条子上带剩余秒数倒计时(2026-12-05)。
- 失焦时 WebView2 会被挂起;所有动作(含 back/forward/reload/home/tab 族)执行前
  都会先 Resume,不依赖窗口当前是否在前台。
- 胶囊/提示条/确认条只在注入时刻的那个文档里存在:导航或刷新到新文档后,由
  `on_page_load` 主动推一次 `__ihuiAgentBadge` 与 `__ihuiAgentConfirm` 重画 ——
  独立窗走 `refresh_active_bar → push_bar_state`(已含 confirm),停靠形态在
  `embedded_browser_dock.rs` 的 `on_page_load` 里补推(2026-12-05)。不推的话用户
  在等待确认期间刷新一次页面,条子就凭空消失,只能眼看 60 秒超时;真机自检
  `confirm_approved` 一步已加"刷新后确认条必须恢复"的断言。
- 仅 Windows(WebView2)。

### 多身份容器环境指纹与自有代理节点

- 多身份容器环境指纹与自有代理节点:每个身份容器可在「容器菜单 → 环境指纹」里设置独立的浏览器标识(UA)、
  时区(IANA,如 `Asia/Shanghai`)、页面语言(BCP 47,如 `zh-CN`)、硬件指纹(CPU 核心数 1-128、
  设备内存 1-64 GB、WebGL 厂商与渲染器字符串)、屏幕与媒体指纹(屏幕宽 800-7680、高 600-4320、
  缩放 0.5-4、屏幕色深可选 16/24/30/32、Canvas / Audio / WebGL / 元素测量噪声保护开关)、系统与网络指纹(系统平台
  `navigator.platform` 可选 Windows / macOS / Linux 或自定义字符串 1-64 字、禁用 WebRTC 开关、
  禁用硬件加速开关(容器独立 WebView2 启动参数关闭 GPU/2D 加速与合成,修改前需关闭该容器标签)、
  设备与外设指纹(触摸点数 `navigator.maxTouchPoints` 0-10、Do Not Track `1/0/默认`、插件列表
  跟随默认/仅 PDF 查看器/隐藏插件、摄像头/麦克风/扬声器数量各 0-8，留空沿用真实设备;配置摄像头/麦克风数量后,`getUserMedia` 会按数量返回合成的摄像头画面流(Canvas captureStream 640×480)与麦克风音轨(WebAudio 静音),数量为 0 时请求对应设备返回 `NotFoundError`,不触发宿主真实摄像头/麦克风授权弹窗),
  位置与状态指纹(地理定位纬度 -90~90 与经度 -180~180 成对配置,精度 1-100000 米默认 50;
  电池电量 0-100 与充电状态成对配置;屏蔽运动/环境传感器与硬件外设(USB/蓝牙/HID/串口/游戏手柄/MIDI)开关;网络类型可选 4G / 3G / 2G / Slow 2G 预设;
  局域网 IP 伪装可选填私有 IPv4(192.168.x.x / 10.x.x.x / 172.16-31.x.x,写入 WebRTC ICE host 候选与 getStats 本地候选,
  禁用 WebRTC 开启时不生效);WebRTC 公网 IP 伪装可选填公网 IPv4(写入 srflx/prflx 候选、SDP 与 getStats 本地候选,
  禁用 WebRTC 开启时不生效);系统字体列表可选 Windows 常用 / macOS 常用 / 最小字体集,控制 queryLocalFonts 与 document.fonts.check 枚举结果;语音合成列表可选 Windows 常用 / macOS 常用 / 静默(空列表),控制 speechSynthesis.getVoices 返回的语音清单;键盘布局可选英语(美国 US)/英语(英国 UK)/德语(德国 DE)/法语(法国 FR),控制 navigator.keyboard.getLayoutMap() 返回的按键映射;颜色方案可选浅色/深色,动态效果可选减少动态效果/标准动态效果,对比度可选更高/更低/标准,减少透明度可选减少/标准,强制颜色模式可选启用/未启用,反色显示可选反色/正常,分别接管 `matchMedia` 的 `prefers-color-scheme`、`prefers-reduced-motion`、`prefers-contrast`、`prefers-reduced-transparency`、`forced-colors`、`inverted-colors` 并返回完整 MediaQueryList 接口,色域偏好在 `matchMedia` 接管 `color-gamut`(可选 sRGB / Display P3 / Rec.2020,按色域宽窄层级匹配:Display P3 同时匹配 p3 与 srgb,Rec.2020 同时匹配 rec2020 / p3 / srgb),动态范围接管 `dynamic-range`(可选标准 SDR / 高动态范围 HDR),减少数据流量接管 `prefers-reduced-data`(可选 reduce / no-preference)并返回完整 MediaQueryList 接口,清空后恢复宿主;音频采样率可选 44100 Hz / 48000 Hz,覆盖 AudioContext / OfflineAudioContext(含 WebKit 前缀)构造采样率、BaseAudioContext / AudioBuffer 的 sampleRate 读取及 BaseAudioContext.baseLatency / AudioContext.outputLatency 延迟派生值,清空后恢复宿主;媒体编解码档位可选标准/扩展/精简,分别模拟常见开源编解码(标准)、完整硬件编解码(扩展,含 AV1/HEVC/Dolby)与仅 H.264/AAC(精简)的 canPlayType、MediaSource.isTypeSupported、MediaRecorder.isTypeSupported、navigator.mediaCapabilities.decodingInfo/encodingInfo 与 WebCodecs 的 VideoDecoder/AudioDecoder/VideoEncoder/AudioEncoder.isConfigSupported 以及 RTCRtpSender/RTCRtpReceiver.getCapabilities 的 video/audio 编解码清单(按档位过滤 AV1/HEVC/VP8/VP9/Opus 等,保留 rtx/red/ulpfec 等辅助项)与 ImageDecoder.isTypeSupported 图片编码支持(AVIF/HEIC/JPEG XL 仅在扩展档可用,基础图片格式三档均可用)结果,清空后恢复宿主;存储配额可选 512 MB / 1 GB / 2 GB / 4 GB / 8 GB,覆盖 navigator.storage.estimate() 返回的 quota(宿主用量超过新配额时收口到配额的 1%),清空后恢复宿主;通知权限可选允许/拒绝/每次询问,同步覆盖 Notification.permission、Notification.requestPermission() 与 navigator.permissions.query({name:'notifications'}).state;摄像头权限、麦克风权限可选允许/拒绝/每次询问,覆盖对应权限查询;权限设为拒绝时 `getUserMedia` 请求对应媒体类型返回 `NotAllowedError`,权限为允许且数量大于 0 时返回与设备 ID 一致的合成媒体流;剪贴板权限可选允许/拒绝/每次询问,同时覆盖 clipboard-read 与 clipboard-write;屏幕宽高同时设置时同步推导 screen.orientation(横屏/竖屏)并把 availLeft/availTop 归零;配置任一屏幕字段时接管 window.getScreenDetails()(返回单屏 ScreenDetails 与 ScreenDetailed,含宽高、可用区域、色深、像素比、方向、左右与可用坐标归零、isExtended=false)并把 screen.isExtended 归为 false;配置屏幕尺寸或缩放时同步覆盖 `window.outerWidth/outerHeight`(视口外框增加真实浏览器边框与标签地址栏高度,并限制不超过已配置屏幕宽高)、`window.screenX/screenY/screenLeft/screenTop` 归零,消除停靠子窗原先 `innerWidth === outerWidth` 的自动化特征;配置触摸点数时大于 0 会同步补齐 `ontouchstart/ontouchmove/ontouchend/ontouchcancel` 事件处理器与 `TouchEvent` 兜底,同时接管 `window.matchMedia` 涉及的设备特性查询(`device-width/height`、`min/max-device-*`、`resolution/min/max-resolution`、`-webkit-device-pixel-ratio`、`device-aspect-ratio`、`orientation`、`pointer/any-pointer/hover/any-hover`(触摸点数为 0 时仅精细指针;大于 0 时桌面 UA 主指针仍 fine 且 any-pointer 同时含 coarse、悬停可用,移动 UA 为 coarse 且悬停为 none)及 `screen and (...)` 组合)按容器屏幕宽高、缩放、触摸点数与移动/桌面标识求值并返回完整 MediaQueryList 接口,未知查询原样回退宿主,清空配置后恢复宿主媒体查询);硬件指纹新增 WebGPU 适配器档位(NVIDIA RTX 3060 / AMD RX 6700 XT / Intel Iris Xe / Apple M2 / 禁用 WebGPU,宿主 `requestAdapter` 返回 null 或失败时回退合成适配器并提供 `info/features/limits/requestDevice`,无 `navigator.gpu` 时补齐合成 GPU 入口,主页面与经典/module/嵌套 Worker 共用同一档位与 `info/features/limits/requestDevice` 结果);Canvas 指纹保护下方新增 `文字测宽保护` 开关(`measureText` 亚像素稳定扰动,保护字体测宽指纹);
  也可配置独立的自有代理节点 IP
  (HTTP / HTTPS / SOCKS5 + 主机 + 端口 + 可选账号密码),也支持由 AI 用
  `containers operation=update`(`cpuCores / deviceMemory / webglVendor / webglRenderer / webgpuProfile /
  screenWidth / screenHeight / devicePixelRatio / screenColorDepth / canvasNoise / audioNoise / webglNoise / clientRectsNoise / platform / disableWebRtc / disableGpu / lanIp / webrtcPublicIp / fontProfile / speechVoices / keyboardLayout / notificationPermission / cameraPermission / microphonePermission / clipboardPermission /
  maxTouchPoints / doNotTrack / pluginsMode / cameraCount / microphoneCount / speakerCount /
  geoLatitude / geoLongitude / geoAccuracy / batteryLevel / batteryCharging / disableSensors / connectionType`)
  或 Tauri 命令
  `embedded_browser_dock_container_update` 维护;
  UA 在首次导航前经 WebView2 设置与 CDP `Emulation.setUserAgentOverride`(含 `userAgentMetadata`,同步
  `Sec-CH-UA` / `Sec-CH-UA-Platform` / `Sec-CH-UA-Mobile` 请求头与页面内 `navigator.userAgentData`,清空时下发空
  `userAgent` 恢复默认;站点移动/桌面模式切换时同步校正;只配系统平台未填自定义 UA 时自动读取 WebView2
  宿主默认 UA 作为覆盖载体,让请求头 `Sec-CH-UA-Platform` 与 `navigator.platform`/`userAgentData.platform` 对齐),
  时区/语言在导航前经 CDP `Emulation.setTimezoneOverride`
  / `Emulation.setLocaleOverride` 写入(跨域 iframe/OOPIF 与跨进程 Worker 无法继承这两项 CDP 覆盖,同一全帧脚本在原生时区与目标不一致时注入 `Intl.DateTimeFormat`/`Date` 时区补丁(补丁内的 `Date.prototype.toLocaleString` 默认补齐年月日时分秒,与顶层原生默认格式保持一致,不再只返回日期),主页面、同源/跨域 iframe 及对应 Worker 均返回目标时区偏移与本地时间,顶层原生已匹配时自动跳过;同时在同一全帧脚本与 Worker 前置引导脚本中按目标 locale 注入默认区域补丁,在原生默认 locale 不一致时包装 `Intl.DateTimeFormat`/`NumberFormat`/`Collator`/`PluralRules`/`RelativeTimeFormat`/`ListFormat`/`DisplayNames`/`Segmenter`/`DurationFormat` 等构造器及 `Date`/`Number`/`BigInt`/`String`/`Array` 的 `toLocale*` 方法,未传 locale 的默认调用会把 `resolvedOptions().locale` 归一为目标 locale(修正 `Intl.Collator`/`PluralRules` 原生解析会丢掉地区码造成跨上下文不一致),显式传入 locale 的调用保持原样,使主页面、同源 iframe、跨域 iframe、srcdoc iframe 与对应 Worker 的 `Intl.*().resolvedOptions().locale` 与 `navigator.language` 一致,原生已匹配时自动跳过);语言同时通过 `Emulation.setUserAgentOverride` 的 `acceptLanguage`
  对齐 HTTP `Accept-Language` 请求头,复用已挂载的 WebView2 请求拦截层按标签当前容器语言改写 `Accept-Language`(补齐导航与同进程 Worker 脚本请求头,清空容器时移除改写),并由同一注入脚本覆盖 `navigator.language` 与 `navigator.languages`(跨进程独立 Worker 发起的脚本请求不在 WebView2 `WebResourceRequested` 事件可见范围,其请求头仍由 WebView2 进程默认语言决定,已知运行时边界);硬件/屏幕/媒体指纹通过 WebView2 原生 `AddScriptToExecuteOnDocumentCreated`(顶层文档与所有子框架含跨域 iframe 同时生效;旧的 CDP `Page.addScriptToEvaluateOnNewDocument` 只作用于顶层目标,会漏出跨域 iframe 宿主指纹)在文档创建前
  覆盖 `navigator.hardwareConcurrency`、`navigator.deviceMemory`、`performance.memory` 堆大小三指标(随设备内存档位派生)、WebGL `getParameter` 的厂商/渲染器返回值与 `getContextAttributes` 上下文属性、
  `screen.width/height/availWidth/availHeight`、`screen.colorDepth/pixelDepth`、`window.devicePixelRatio`,`window.outerWidth/outerHeight/screenX/screenY/screenLeft/screenTop`、`window.getScreenDetails()`;开启 Canvas 指纹保护后对
  `CanvasRenderingContext2D.getImageData` / `OffscreenCanvasRenderingContext2D.getImageData` / `toDataURL` / `toBlob` / `OffscreenCanvas.convertToBlob` 注入按容器 id 稳定种子生成的确定性微扰(同容器跨刷新稳定、
  不同容器互不相同),同源 http/https/Blob 的经典与 module Web Worker 都会通过前置引导脚本同步注入 OffscreenCanvas 的 getImageData/convertToBlob(含开启 WebGL 噪声时的导出扰动)、measureText 与 WebGL readPixels 噪声,并在 Worker 内把相对 fetch/XMLHttpRequest/importScripts 地址按原脚本地址解析以保持原有相对路径行为,且 Worker 内部再创建的同源经典/module 子 Worker 会递归注入同一引导脚本继承相同噪声,Worker 与嵌套 Worker 内读取的 navigator.hardwareConcurrency/deviceMemory/platform/language/languages/userAgent/appVersion/userAgentData/connection 与 OffscreenCanvas WebGL 厂商/渲染器/扩展/精度/上下文属性也与容器配置保持一致,Worker 内 navigator.vendor/vendorSub/productSub 按同一 UA 品牌规则同步,开启存储配额伪装后 Worker 内 navigator.storage.estimate() 也返回同一配额,选择媒体编解码档位后 Worker 内 navigator.mediaCapabilities.decodingInfo/encodingInfo 与 WebCodecs 的 VideoDecoder/AudioDecoder/VideoEncoder/AudioEncoder.isConfigSupported 与 ImageDecoder.isTypeSupported 也与主页面共用同一编解码支持判定规则(跨源脚本或站点 CSP 禁止 Blob Worker 时回落原生),配置 WebGPU 适配器档位后 Worker 内 navigator.gpu 的 requestAdapter/info/features/limits/requestDevice 与主页面保持同一档位与能力上限(禁用以隐藏 Worker 内 navigator.gpu),清空后恢复宿主;开启 Audio 指纹保护后对 `OfflineAudioContext.startRendering` 输出采样、`BaseAudioContext.decodeAudioData` 解码结果与
  `AnalyserNode.getFloatFrequencyData` / `getByteFrequencyData` / `getFloatTimeDomainData` / `getByteTimeDomainData` 注入同类确定性微扰;开启 WebGL 指纹保护后对 WebGL/WebGL2
  `readPixels` 输出字节及 WebGL 画布导出 `HTMLCanvasElement.toDataURL` / `toBlob` / `OffscreenCanvas.convertToBlob`(主页面与 Worker,仅对实际创建过 WebGL 上下文的画布生效,普通 2D 画布不误伤)注入同类确定性微扰,开启元素测量噪声保护后对 `Element` / `Range` 的
  `getBoundingClientRect` 与 `getClientRects` 注入约 ±0.0001px 的确定性微扰(不影响点击与布局计算);配置了自定义 UA 或系统平台时同步覆盖
  `navigator.platform` 与 `navigator.userAgentData`(含 `brands` / `mobile` / `platform` 及
  `getHighEntropyValues(hints)` 强制 1 个参数(不传参数抛 TypeError "1 argument required, but only 0 present.",与真实 Chromium 一致)并按请求的 hints 列表仅返回对应高熵字段(platformVersion / architecture / bitness / fullVersionList / formFactors(移动端 UA 返回 ['Mobile'],桌面 UA 返回 ['Desktop']) 等,未请求的高熵字段不返回,与真实 Chromium 一致;主页面与 Worker 同口径),
  并按 UA 自动推导系统与浏览器品牌,同步 `navigator.vendor` / `vendorSub` / `productSub` 品牌指纹(Firefox UA 额外补齐 `oscpu` 与 `buildID`),非 Chromium UA 则隐藏 `userAgentData` 与 `window.chrome`(保留内部私有宿主消息通道));开启「禁用 WebRTC」后
  移除 `RTCPeerConnection` / `webkitRTCPeerConnection` 防止真实 IP 经 WebRTC 泄漏;设备与外设指纹通过同一
  文档创建前脚本覆盖 `navigator.maxTouchPoints`(大于 0 时同时补齐 `ontouchstart/ontouchmove/ontouchend/ontouchcancel` 事件处理器与 `TouchEvent` 兜底,并让 `matchMedia` 的 `pointer/any-pointer/hover/any-hover` 与触摸点和桌面/移动 UA 保持一致)、`navigator.doNotTrack`、`navigator.plugins`/`mimeTypes`
  (仅 PDF 查看器时生成 5 个 PDF 插件与 2 个 MIME 类型,隐藏插件时为空列表)以及
  `navigator.mediaDevices.enumerateDevices()`(按容器种子生成稳定的合成设备 id/groupId,只替换已配置的
  videoinput / audioinput / audiooutput 种类,未配置的种类保留真实设备);位置与状态指纹通过同一
  文档创建前脚本覆盖 `navigator.geolocation`(getCurrentPosition / watchPosition 返回配置经纬度与精度,
  支持 clearWatch)及 `navigator.permissions.query`(geolocation 返回 granted),覆盖 `navigator.getBattery()`
  返回固定电量与充电状态;开启屏蔽运动传感器时隐藏 Accelerometer / Gyroscope / Magnetometer / 同时将 navigator.usb / bluetooth / hid / serial / getGamepads / requestMIDIAccess 与对应构造器置为 undefined /
  DeviceMotionEvent / DeviceOrientationEvent 等构造器,拦截 devicemotion / deviceorientation 事件与对应权限查询;配置网络类型后通过同一脚本覆盖 `navigator.connection`(effectiveType / rtt / downlink / saveData,按 4G / 3G / 2G / Slow 2G 预设并同步修改原型链,不实际限速网络,限速仍走页面环境模拟的 network 动作);停靠标签在所有容器配置之前都注入公共宿主桥接隐藏脚本,在页面脚本执行前清理 `window.chrome.webview` 并尽力清理可配置的 `__TAURI_INTERNALS__`、`window.__TAURI__` 与 `window.isTauri`,内部弹窗/右键菜单/opener 代理改走私有事件通道回传 WebMessage,避免第三方网页通过 WebView2 宿主对象识别桌面宿主;配置系统字体列表后通过同一脚本覆盖 `window.queryLocalFonts` 返回对应档位的字体清单并同步 `FontFaceSet.prototype.check`,并在 Canvas 2D/OffscreenCanvas 2D 的 `font` 设置器把白名单外的字体族统一回落到该档位默认字体(macOS 档 Helvetica、Windows/最小档 Arial),让 `measureText` 与绘制无法探测白名单外系统字体;配置语音合成列表后在同一脚本覆盖 `speechSynthesis.getVoices`/`SpeechSynthesis.prototype.getVoices` 返回对应档位的合成语音清单(静默档返回空列表);配置 WebGPU 适配器档位后通过主页面与 Worker 共用同一份补丁模板重写 `GPUAdapter.prototype.info`(返回对应 vendor/architecture/device/description 的 GPUAdapterInfo,并兼容旧版 requestAdapterInfo),并在宿主 `requestAdapter` 返回 null/失败或缺少 `navigator.gpu` 时回退合成 GPUAdapter/GPU 对象(含 features/limits/requestDevice),同时在 `GPUAdapter.prototype` 包装 `features` 与 `limits` getter,并在 `requestAdapter` 返回的原生/合成适配器上覆写 `features`/`limits`,统一按档位返回 WebGPU 特性白名单(depth-clip-control、depth32float-stencil8、texture-compression-bc、timestamp-query、indirect-first-instance、shader-f16、rg11b10ufloat-renderable、bgra8unorm-storage)与能力上限(maxTextureDimension1D/2D 16384、maxTextureDimension3D 8192、maxComputeWorkgroupStorageSize 32768、maxComputeInvocationsPerWorkgroup 1024、maxComputeWorkgroupSizeX/Y 1024、maxStorageBufferBindingSize 134217728、maxBufferSize 268435456),并在 `GPUDevice.prototype` 同步包装 `features`/`limits` getter 及适配器 `requestDevice` 返回设备上覆写 `features`/`limits`,让 `requestDevice()` 得到的设备与适配器能力声明一致,并在经典/module/父/嵌套 Worker 中同步包装 `navigator.gpu.requestAdapter` 与 `GPUAdapter`/`GPUDevice` 能力(getter 与 `info/requestAdapterInfo`,禁用档位隐藏 `navigator.gpu`),清空配置后恢复宿主;配置 WebGL 厂商/渲染器后,同一脚本同步重写 `WebGLRenderingContext` / `WebGL2RenderingContext` 的 `getParameter` 硬件能力(`MAX_TEXTURE_SIZE` / `MAX_CUBE_MAP_TEXTURE_SIZE` / `MAX_RENDERBUFFER_SIZE`、`MAX_VIEWPORT_DIMS`、纹理单元、属性/Uniform/Varying 上限、`ALIASED_LINE_WIDTH_RANGE` / `ALIASED_POINT_SIZE_RANGE` 等)按渲染器关键字推导 NVIDIA/AMD/Intel 桌面档、Apple/Metal 档与 SwiftShader 软件档,并在宿主支持对应扩展或 WebGL2 时补齐各向异性过滤与 `MAX_SAMPLES`,同时在 `WebGLRenderingContext` / `WebGL2RenderingContext` 原型包装 `getSupportedExtensions` 与 `getExtension` 按标准 Chromium 扩展白名单过滤扩展列表并隐藏 `WEBGL_debug_shaders`(执行层保留 `WEBGL_debug_renderer_info`),包装 `getShaderPrecisionFormat` 统一返回顶点/片元着色器的浮点与整数精度档位(HIGH_FLOAT 127/127/23、MEDIUM_FLOAT 15/15/10、HIGH_INT 31/31/0 等),清空配置后恢复宿主;开启文字测宽保护后在同一脚本包装 `CanvasRenderingContext2D.prototype.measureText` 与 `OffscreenCanvasRenderingContext2D.prototype.measureText`,按容器种子、字体与文本对 `width` 与各 bounding box 指标做 ±0.06px 内稳定亚像素扰动;配置键盘布局后在同一脚本覆盖 `Keyboard.prototype.getLayoutMap`/`navigator.keyboard.getLayoutMap` 返回对应布局的按键映射;配置颜色方案、动态效果、对比度、减少透明度、强制颜色或反色显示偏好后在同一脚本的 `matchMedia` 包装中按容器配置求值 `prefers-color-scheme`、`prefers-reduced-motion`、`prefers-contrast`、`prefers-reduced-transparency`、`forced-colors`、`inverted-colors`,与屏幕/触摸媒体查询共用同一合成 MediaQueryList 实现;配置音频采样率后在同一脚本包装 AudioContext / OfflineAudioContext 构造器强制使用配置采样率,并重写 BaseAudioContext.prototype.sampleRate、AudioBuffer.prototype.sampleRate、BaseAudioContext.prototype.baseLatency 与 AudioContext.prototype.outputLatency;配置媒体编解码档位后在同一脚本包装 HTMLMediaElement.prototype.canPlayType、MediaSource.isTypeSupported、MediaRecorder.isTypeSupported、navigator.mediaCapabilities.decodingInfo/encodingInfo 与 WebCodecs 四个构造器的 isConfigSupported、RTCRtpSender/RTCRtpReceiver.getCapabilities 的编解码清单及 ImageDecoder.isTypeSupported,按档位统一返回对应编解码支持结果;配置存储配额后在同一脚本包装 StorageManager.prototype.estimate,把返回 Promise 的 quota 改为配置字节数并保留原生用量(超限时收口到 1%);配置通知权限后在同一脚本覆盖 `Notification.permission`、`Notification.requestPermission()` 与 `Permissions.prototype.query('notifications')` 返回的状态;配置摄像头、麦克风或剪贴板权限后在同一脚本按权限名覆盖 `Permissions.prototype.query` 返回的状态(剪贴板同时作用于 `clipboard-read` 与 `clipboard-write`);配置摄像头/麦克风数量或对应权限后在同一脚本包装 `MediaDevices.prototype.getUserMedia`:拒绝权限时返回 `NotAllowedError`,数量为 0 时返回 `NotFoundError`,允许且数量大于 0 时返回 Canvas 合成的 640×480 视频轨与 WebAudio 合成的静音音轨(轨道 `getSettings().deviceId` 与 `enumerateDevices` 的合成设备 ID 一致),不触碰宿主真实硬件;配置局域网 IP 后包装 `RTCPeerConnection` 构造器,改写 ICE host 候选与 SDP/本地描述/getStats 本地候选中的 IP;配置 WebRTC 公网 IP 后在同一脚本改写 srflx/prflx 候选、SDP/本地描述/getStats 本地候选,并把候选行的 raddr 关联地址改写为局域网 IP;开启硬件加速禁用时在 WebView2 启动参数追加 `--disable-gpu` 等开关让该容器走软件渲染;注入层改写或包装的函数统一登记原生名,主页面全帧与 Worker 前置引导脚本中的 `Function.prototype.toString.call(fn)` 与 `fn.toString()` 返回 `function <name>() { [native code] }`(构造器/方法/getter 名与原生接口一致,安装阶段恢复 `Object.defineProperty`,页面自定义函数仍返回原始源码),避免站点通过函数源码对比识别环境伪造;同一注入脚本开头提前清理自动化特征:`navigator.webdriver` 在 `Navigator.prototype` 上归一为 `false`(保持原型 getter 且经原生名伪装返回 `function get webdriver() { [native code] }`),同时清理 `cdc_*`/`$cdc_*`/`__webdriver*`/`__selenium*`/`__fxdriver*`/`__playwright*`/`__puppeteer*`/`callSelenium`/`_phantom`/`__nightmare`/`domAutomation*` 等常见自动化注入全局变量,Worker 前置引导脚本同步把 `WorkerNavigator.webdriver` 归一为 `false`;配置任一屏幕字段时 `matchMedia` 同时归一 `display-mode`(恒为 `browser`,standalone/minimal-ui/fullscreen/window-controls-overlay 均为否)、`update: fast` 与 `scripting: enabled`,并保持完整 MediaQueryList 接口,清空配置后恢复宿主;同一注入脚本按 Chromium UA 补齐桌面 Chrome 宿主对象:`window.chrome` 保留 `app`(含 InstallState/RunningState/isInstalled/getDetails/getIsInstalled)并统一重建 `csi`/`loadTimes`(返回标准加载计时字段,覆盖 WebView2 原生匿名/不完整实现)与 `runtime`(含 OnInstalledReason/PlatformArch/PlatformOs/getManifest/getURL/connect/sendMessage),方法全部经原生名伪装返回 `{ [native code] }`,同时保持 `chrome.webview` 不可见;非 Chromium UA 跳过该补齐(仍由品牌补丁删除 `window.chrome`);容器配置语言时还会把同一 locale 推导的 `--lang=<locale>` 与 `--accept-lang=<locale>,<主语言>` 写入该容器 WebView2 进程启动参数(并去重基础参数中的旧语言开关),使跨进程 OOPIF 内嵌 Worker 等不经过顶层 CDP locale 与请求拦截的请求也使用一致的初始 `Accept-Language`,清空语言配置后不再附加;容器内关闭站点隔离(IsolateOrigins/site-per-process 与 --disable-site-isolation-trials)让跨域子帧与顶层同进程并经过同一请求拦截,请求拦截层按容器有效 UA/平台重写 User-Agent 与低熵 Sec-CH-UA/Mobile/Platform、站点 Accept-CH 协商后覆盖高熵 Sec-CH-UA-* 头,非 Chromium UA 移除全部宿主 Client Hints,同时把 Not_A Brand 的版本号统一为 24/24.0.0.0(页面注入 fullVersionList 同口径);配置系统字体档位时还会同步包装 FontFace 构造器(按档位把 local() 字体源改写为可用的档位内替代或缺失字体,档位外字体加载统一失败)与 document.fonts.load(档位内返回可用 FontFace、档位外返回空数组),并让 document.fonts.check 支持无引号/通用族字体判定,使 queryLocalFonts、fonts.check、fonts.load 与 FontFace(local()) 四条字体检测路径口径一致。第 60 批补齐 navigator.userAgentData 的原生对象一致性：Chromium UA 下保留原生 NavigatorUAData 实例/原型链/toStringTag 与冻结的 brands 数组，向 NavigatorUAData.prototype（含 WorkerNavigator 对应的 NavigatorUAData 原型）打补丁覆盖 brands/mobile/platform/getHighEntropyValues/toJSON，方法保持 [native code] 伪装与参数类型校验（无参或非序列抛 TypeError），主页面与 Dedicated Worker 都返回一致的 brands、高熵 fullVersionList（Not_A Brand 24.0.0.0）、平台版本/架构/位数/表单因子，且不再向 navigator/WorkerNavigator 实例挂自有属性；非 Chromium UA 下同时删除或隐藏 window/self.NavigatorUAData 与 navigator.prototype.userAgentData，使接口全局与实例属性彻底不可见。第 61 批收口导航器属性的原型层：Worker 预置脚本的 hardwareConcurrency/deviceMemory/webdriver/userAgent/appVersion/platform/language/languages/connection/userAgentData 等全部先定义到 WorkerNavigator.prototype，仅在原型定义失败或读取不一致时才回退实例自有属性；主页面语言指纹的 language/languages、禁用传感器时的 usb/bluetooth/hid/serial/getGamepads/requestMIDIAccess 与 connection 同样不再无条件挂到 navigator 实例，connection 的属性定义到 NetworkInformation.prototype（Worker 内同样处理），消除页面用 Object.hasOwnProperty(navigator, …) 直接识破伪造环境的特征。第 62 批把语音合成列表对象收口到原型形态：speechSynthesis.getVoices() 返回的每个语音对象改为继承原生 SpeechSynthesisVoice.prototype，voiceURI/name/lang/localService/default 全部定义成原型访问器并通过 WeakMap 按对象取值，语音对象零自有属性且 instanceof/toStringTag 与原生一致；getVoices 只覆写 SpeechSynthesis.prototype 并保持 [native code] 伪装，不再在 speechSynthesis 实例上留自有方法，每次调用返回新数组但复用同一批语音对象。第 63 批（闭包私有指纹守卫）：所有指纹注入子脚本不再在 window/原型/对象上挂 `__ihuiXxxPatched`/`__ihuiWebglExportMarked`/`__ihuiSensorBlocked` 等可枚举字符串标记，统一改为注入脚本外层闭包私有 `Object.create(null)` 守卫表与按守卫名分组的 WeakSet（`__ihuiGuard[...]` / `__ihuiSeen('...').has/.add`），主页面与 Worker 预置脚本同步初始化；页面扫描 `Object.getOwnPropertyNames(window)`、navigator、33 个 Web/GPU/Audio/Canvas 原型及 9 个实例、5 类上下文（顶层/同源 iframe/classic/module/嵌套 Worker）均无任何指纹守卫 `__ihui*` 属性泄漏，`typeof __ihuiGuard/__ihuiSeen` 不可见，原有平台/语言/时区/核心数/网络/语音/UA-CH 值与原型层伪装保持一致；window 上 21 个运行时功能助手全局（AI 操控/划词面板/页面 API 等）不属于指纹守卫，留待后续批次收口。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-closure-guard-ui.png`。第 64 批（媒体设备枚举对象原型化）：`navigator.mediaDevices.enumerateDevices()` 返回的伪造摄像头/麦克风/扬声器对象改为继承原生 `MediaDeviceInfo.prototype` 的实例，`deviceId/groupId/kind/label` 定义为原型访问器并由 WeakMap 按对象取值，`toJSON` 在原型层重写并保持 `[native code]` 伪装，设备对象零自有属性、`instanceof MediaDeviceInfo`/`[object MediaDeviceInfo]` 与原生一致；`enumerateDevices` 仅在 `MediaDevices.prototype` 上覆写并保持 `[native code]` 伪装，`navigator.mediaDevices` 实例不再挂自有方法，原型回退失败才写实例。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-media-device-info-ui.png`。第 65 批（插件与 MIME 对象原型化）：`navigator.plugins` / `navigator.mimeTypes` 改为继承原生 `PluginArray.prototype` / `MimeTypeArray.prototype` 的实例，插件与 MIME 条目分别继承 `Plugin.prototype` / `MimeType.prototype`；字段由原型访问器 + WeakMap 按对象取值，`item/namedItem/refresh/toJSON/Symbol.iterator` 全部收口到对应原型并保持 `[native code]` 伪装，实例只保留原生索引属性、零自有方法与 symbol；`PluginArray/MimeTypeArray` 的 `length` 也改为原型 getter，`navigator` 实例不挂自有属性，旧版仅作为无原型浏览器回退。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-plugin-prototype-ui.png`。第 66 批（合成媒体轨道与 getUserMedia 原型化）：`getUserMedia` 返回的合成摄像头/麦克风轨道不再往实例挂自有 `label/getSettings/stop`，改为弱映射 `fakeTrackStore` 按对象存值，`label` 访问器与 `getSettings/getCapabilities/stop` 全部收口到 `MediaStreamTrack.prototype` 并保持 `[native code]` 伪装；视频轨道把 `CanvasCaptureMediaStreamTrack` 派生原型纠正为 `MediaStreamTrack.prototype`，消除轨道类型指纹；`getUserMedia` 仅在 `MediaDevices.prototype` 覆写并改为原生伪装、非枚举，`navigator.mediaDevices` 实例不再挂自有方法；合成轨道设备 ID/分组 ID 与 `enumerateDevices()` 输出一致，`stop` 正常结束并可重复调用。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-synthetic-track-prototype-ui.png`。第 67 批（电池对象与事件语义原型化）：`navigator.getBattery()` 返回对象改为原生 `EventTarget` 实例并把原型纠正为 `BatteryManager.prototype`，`charging/chargingTime/dischargingTime/level` 与四个 `on*` 事件处理器属性全部收口到原型并由 WeakMap 取值，实例零自有属性；`on*` 赋值真实注册/移除事件监听并支持派发、置空、重复赋值，`getBattery` 仅在 `Navigator.prototype` 覆写并保持 `[native code]` 伪装（顺带把第 66 批 `getUserMedia` 原型属性枚举性修正为原生 `true`）。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-battery-prototype-ui.png`。第 68 批（权限状态 / 地理定位 / 存储配额外围对象原型化）：`navigator.permissions.query` 返回的 `PermissionStatus` 改为原生 `EventTarget` 实例并纠正原型为 `PermissionStatus.prototype`，`name/state` 与 `onchange` 收口到原型、WeakMap 取值，`onchange`/`addEventListener`/`removeEventListener` 语义完整，`Permissions.prototype.query` 原生覆写并保留原生枚举性；`navigator.geolocation` 及 `GeolocationPosition`、`GeolocationCoordinates` 全部改为原生原型实例，坐标 7 字段与 `toJSON`、`getCurrentPosition`/`watchPosition`/`clearWatch`、`Navigator.prototype.geolocation` 访问器均由原型提供并保持 `[native code]` 伪装，实例零自有属性；主线程与 Worker 的 `storage.estimate` 去掉自建 `toString` 改用统一原生标记。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-peripheral-object-prototype-ui.png`。第 69 批（运行时助手全局隐藏）：新增 `HELPER_HIDE_JS` 预置垫片并在停靠浏览器与独立浏览器所有页面脚本之前注册，把 46 个宿主注入用到的 `window.__ihui*` / `window.__IHUI_*` 助手预置为不可枚举访问器（闭包 store 存值，后续赋值/读取/直接标识符访问照常），顶层与 iframe 的 `Object.keys(window)`、`for..in` 零助手泄漏；`__ihuiTranslateState` 清理改为置 `null` 避免删除后重建属性；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-helper-hide-ui.png`。第 70 批（助手全局迁入全局词法绑定）：46 个宿主注入助手从 `window.__ihui*` / `window.__IHUI_*` 自有属性改为页面顶层经典脚本的全局词法绑定（`let __ihuiLexical = true, __ihuiNav, ...;`），不再挂在 `window` 上，`Object.keys`、`for..in`、`Object.getOwnPropertyNames(window)`、`Reflect.ownKeys(window)`、`Object.getOwnPropertySymbols(window)`、`hasOwnProperty`/`in`/`getOwnPropertyDescriptor` 均零泄漏；初始化链、资源脚本、page-api 生成物与 Rust 侧 eval 改为裸标识符访问，page-api 安装器仅在脚本内部临时借用 `globalThis.__ihuiPageApiV1` 并在安装后随即删除，无 prelude 的旧场景仍回退 `window.__ihui*`；同源 iframe 继承词法环境同样零自有属性。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-lexical-helper-ui.png`。第 71 批（外部内容 webview 剥离 Tauri IPC 初始化脚本）：停靠浏览器标签 `ihui-dock-tab-*`、内置浏览器标签 `browser-tab-*` 与 `embedded-browser` 在 vendor 的 tauri 2.11.5 `prepare_pending_webview` 中跳过 Tauri 自有初始化脚本（`isTauri`、`__TAURI_INTERNALS__`、metadata/invoke 脚本与插件全局对象），这些属性在原生 Tauri 中是不可配置属性、页面脚本删不掉，属于稳定的桌面宿主指纹；外部页面继续加载 WebviewBuilder 追加的 IHUI 私有桥接脚本（走 WebView2 原生 postMessage）与词法助手。真实 WebView2 验证：`Object.keys`/`getOwnPropertyNames`/`getOwnPropertySymbols`/`in`/`typeof` 下 Tauri 痕迹全空，`chrome.webview` 不可见，`window.chrome` 保留标准 app/csi/loadTimes/runtime，同源 iframe 同样干净；页面 API schema=1、观察器、弹窗队列、27 个智能体工具键、导航/划词/徽章助手正常，宿主 find 脚本执行成功。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-host-ipc-strip-ui.png`。第 72 批（代理容器网络栈收口）：配置容器代理节点时在容器 WebView2 启动参数中追加 `--disable-quic` 与 `--dns-prefetch-disable`（同时过滤基础参数里的同名开关避免重复），与既有 `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`、`--proxy-bypass-list=localhost;127.0.0.1;::1` 一起阻断 QUIC UDP 与页面 DNS 预取/预连接绕过代理节点；未配置代理的容器继续沿用系统代理策略，不附加这些开关。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-proxy-network-stack-ui.png`。第 73 批（SharedWorker 同容器指纹收口，ServiceWorker 拦截边界实证）：容器指纹脚本把 Worker 前置脚本按容器登记到全局表，页面侧包装同源 `SharedWorker` 构造器，把脚本地址改写为附 `__ihui_worker_wrap=1&__ihui_worker_kind=shared&__ihui_worker_module=0|1&__ihui_worker_orig=...` 标记的同源 URL，WebView2 请求拦截层识别标记后合成同源 JavaScript 响应，先注入容器 Worker 前置脚本（CPU/内存/UA/平台/语言/时区/Canvas/WebGL 等同一份 prelude）再 `importScripts`/`import` 原脚本；实测 SharedWorker 内 hardwareConcurrency=8、deviceMemory=16、UA=Mac Chrome/131、platform=MacIntel、language=de-DE、timezone=Asia/Tokyo 与容器一致，服务端 `sharedHits=1`、`wrapHits=0`。同时实测确认 ServiceWorker 脚本下载不经过 per-webview `WebResourceRequested`（包装 URL 会直达源站并 404），因此 ServiceWorker 保持原生注册不做改写，原生注册/激活/消息/`scriptURL` 全部正常，其 `navigator` 仍为 WebView2 默认（hardwareConcurrency=20、deviceMemory=32、Win32/Edg UA，仅语言与时区随容器），列为已证硬边界不再强改。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-shared-service-worker-ui.png`。第 74 批（ServiceWorker 经 CDP 注入同容器指纹，硬边界攻克）：针对 ServiceWorker 脚本下载绕过 per-webview 请求拦截层的已证边界，改为由宿主在文档就绪后通过 WebView2 调试协议（`Target.getTargets` 发现 `service_worker` 目标、`Target.attachToTarget` 非扁平附加拿 `sessionId`、`Target.sendMessageToTarget` 投递 `Runtime.evaluate`）把同一份容器 Worker 前置脚本注入 ServiceWorker 全局作用域；不改写注册地址、不破坏真实站点 ServiceWorker，按 `targetId` + prelude 哈希去重避免重复注入，页面加载完成后在短窗口内轮询覆盖首屏及加载后十余秒内注册的 ServiceWorker。真实 WebView2 验收：ServiceWorker 内 `hardwareConcurrency=8`、`deviceMemory=16`、UA=Mac Chrome/131、`platform=MacIntel`、`language=de-DE`、`timezone=Asia/Tokyo`、`locale=de-DE` 与容器完全一致，`scriptURL` 保持原生 `http://127.0.0.1:<port>/sw.js`；SharedWorker 回归与主页面同样全部命中；页面第 2–3 次轮询即读到容器值。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-cdp-ui.png`。第 75 批（ServiceWorker 懒注册常驻守望深化）：针对上一批短窗口只覆盖页面加载后十余秒内注册的 ServiceWorker 的余量，将一次性 18 次轮询改为带标签代号的常驻守望任务（前 18 次保持 350ms/700ms 加密探测，之后每 4 秒低频探测直到标签关闭或再次导航；新文档就绪会给该标签分配新代号让旧任务自动退出，关闭标签同时清理代号），并把注入目标按与当前页面同源过滤，避免同进程其他站点/标签的 ServiceWorker 被误套容器指纹。真实 WebView2 验收：页面故意静置 15 秒（超过旧版约 12 秒短窗口）后才调用 `navigator.serviceWorker.register('/sw.js')`，新出现的 service_worker 仍被注入并返回容器值（`hardwareConcurrency=8`、`deviceMemory=16`、UA=Mac Chrome/131、`platform=MacIntel`、`language=de-DE`、`timezone=Asia/Tokyo`、`locale=de-DE`），`scriptURL` 仍为原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-lazy-ui.png`。第 76 批（ServiceWorker 启动前注入，顶层脚本零漏窗口）：为每个停靠标签注册一次 WebView2 调试协议事件接收器（`Target.attachedToTarget`）并开启 `Target.setAutoAttach(autoAttach=true, waitForDebuggerOnStart=true, flatten=false)`；新 ServiceWorker 在脚本执行前被暂停，宿主收到事件后对同源目标先经会话投递 `Runtime.evaluate` 写入容器 Worker prelude、再发 `Runtime.runIfWaitingForDebugger` 放行，非同源或非目标一律立即放行不卡业务 Worker；原有常驻轮询继续作为兜底。真实 WebView2 验收：ServiceWorker 脚本第一行（install 之前）直接读取 `navigator` 并回传信标，服务端收到的 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131 全为容器值，证明顶层代码第一次读取即命中容器；消息实测 1 次即通过，`scriptURL` 保持原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-prestart-ui.png`。第 77 批（导航 Started 即开启自动附加）：把 ServiceWorker 自动附加的注册时机提前到 `PageLoadEvent::Started`（原实现只在 `Finished` 注册，站点若在文档解析阶段同步注册 SW 可能在自动附加前启动顶层脚本），每个标签仍只注册一次、失败时清标记由后续阶段重试。真实 WebView2 验收：页面在内联脚本第一行同步调用 `navigator.serviceWorker.register('/sw.js')`（load 之前），ServiceWorker 顶层信标仍返回容器值 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131，消息实测 1 次通过，`scriptURL` 原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-early-register-ui.png`。第 78 批（跨域 iframe 注册 ServiceWorker 的帧树源放行）：此前 ServiceWorker 的启动前自动附加注入与常驻轮询补注都只按当前顶层页面 URL 做同源过滤，而容器关闭站点隔离后跨域 iframe 与顶层同进程、也能注册自己的 ServiceWorker，导致 iframe 主线程已命中容器指纹、其 ServiceWorker 却漏成宿主原生值；本批新增 `collect_dock_frame_origins`/`dock_frame_origins` 读取 `Page.getFrameTree`，递归收集顶层与全部子框架的 http/https 源（忽略 `about:blank` 等非网页帧，读取失败回退顶层 URL），两处 ServiceWorker 过滤都改为按整棵帧树源放行。真实 WebView2 验收：顶层 `https://127.0.0.1` 嵌入跨域 `https://localhost` iframe，iframe 主线程与 iframe 自己注册的 ServiceWorker 顶层信标/消息均返回容器值 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131；顶层 ServiceWorker 第 77 批回归（同步早期注册+顶层信标）与主页面/SharedWorker 全部 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp78-iframe-probe-ui.png`。第 79 批（ServiceWorker 启动前注入回执确认与重试，消除异步投递假成功）：隔离复测发现 `Target.sendMessageToTarget` 只是异步投递，ServiceWorker 被暂停时若执行上下文尚未就绪，`Runtime.evaluate` 会静默失败但原实现已把 prelude 哈希记为已注入，既导致顶层信标仍为宿主原生值，又让后续轮询误以为已注入而跳过；本批新增 `Target.receivedMessageFromTarget` 事件订阅与 `service_worker_eval_waiters` 会话回执表，暂停期发送 `Runtime.evaluate` 后等待 id=7401 回执，只有 `service_worker_eval_ok` 确认无协议错误且无 `exceptionDetails` 才写哈希并放行，失败则在 3 秒预算内每 80ms 重试，超时记录告警后仍放行不卡业务 Worker；帧树源收集补充优先读取 `frame.securityOrigin` 并解析 `blob:`/`filesystem:` 内部源（实测 blob 文档本身被浏览器禁止注册 ServiceWorker，此项作为帧树稳健性兜底）。真实 WebView2 独立测试标识+独立配置目录复测：跨域 iframe 主线程、ServiceWorker、专用 Worker、SharedWorker 四者均为容器值 `cpu=8`、`mem=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131，连续复跑通过，顶层 ServiceWorker 第 77 批回归与主页面/SharedWorker 全 PASS；日志确认“已在 ServiceWorker 启动前注入容器指纹(已确认回执)”。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp79-iframe-workers-ui.png`。第 80 批（跨域 iframe 全类型 Worker 与特殊子帧）：用真实 WebView2 逐项验证主线程 info、ServiceWorker sw、专用 Worker dw、nested Worker、module Worker、blob 专用 Worker blobdw、HTTP SharedWorker swk、blob SharedWorker blobsk、about:blank 子帧与 srcdoc 子帧共 10 项，首次实测发现唯一缺口为 blob SharedWorker 仍返回宿主原生值（cpu=20/mem=32/Win32/Windows Edge 159）。原因是页面 Worker 包装层只给 http/https SharedWorker 生成带容器前导的包装地址，blob URL 直接落到原生 SharedWorker；本批新增 buildBlobSharedUrl 与 blobSharedCache，把同源 blob SharedWorker 脚本包装成含容器前导并 importScripts 原始 blob 的新 Blob 地址（同页同源同类型缓存复用，保持 SharedWorker 复用语义），页面包装层优先走原 HTTP 包装、未命中再走 Blob 包装。重建后复测 10 项全部为容器值 cpu=8、mem=16、MacIntel、de-DE、Mac Chrome/131，含 blob SharedWorker；顶层 ServiceWorker 第 77 批回归 E2E_FP77_OK，跨域 iframe 四类 Worker 第 79 批回归四项全容器值，均 PASS；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp80-edge-workers-ui.png`。第 81 批（补充探针暴露的 srcdoc/data/模块 SharedWorker 与顶层 ServiceWorker 竞态）：扩展真实 WebView2 探针首次发现四处应用层缺口并全部收口。① srcdoc/about:blank 子帧内用相对地址创建 Worker/SharedWorker 时仍为宿主原生值，根因是 `new URL(raw, location.href)` 在 `about:srcdoc` 下抛错且 `location.origin` 为 `null`；页面 Worker 包装层改用 `document.baseURI || location.href` 解析、并以 `self.origin` 优先的 `pageOrigin` 做同源判断。② data:/filesystem: Worker 与 SharedWorker 绕过包装（dataDw/dataDwmod/dataSk 曾露出 cpu=20/mem=32/Win32），根因 `resolveTarget` 只认 http/https/blob；现放行 data: 与同源 filesystem:，统一走 Blob 包装前导+原始脚本导入。③ 模块型 blob SharedWorker（blobskmod）此前超时，根因 Blob 包装用顶层 `await import(...)`，现改为与 HTTP 包装一致的静态 `import "url";`，超时消除并命中容器值。④ 第 77 批顶层 ServiceWorker 早注册探针复跑暴露竞态：autoattach 仅在 PageLoadEvent::Started 异步开启，文档解析期同步注册可能抢先执行，首行信标读到宿主值；`create_tab` 两条首次导航分支改为先 await `ensure_service_worker_autoattach` 再 `navigate`，连续复跑 `E2E_FP77_OK`。最终真实 WebView2 复测：补充探针 info/sw/dw/nested/mod/blobdw/blobdwmod/swk/blobsk/swkmod/blobskmod/dataDw/dataDwmod/dataSk/blank/srcdoc/subinfo/subdw/subsk/subsw 共 19 项全部为容器值 cpu=8、mem=16、MacIntel、de-DE、Mac Chrome/131；原第 80 批 10 项、第 77 批顶层 ServiceWorker、第 79 批跨域 iframe 四类 Worker 回归全部 PASS；`cargo check --tests --no-default-features --features devtools` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp81-srcdoc-workers-ui.png` 与 `.ihui-agent/tmp/dock-container-fp80-edge-workers-ui.png`。第 82 批（Worker 内再建 Data Worker 与不透明源子帧）：继续用真实 WebView2 向嵌套层下探，发现 Worker 内部 `new Worker("data:...")`（经典与 module 两种）仍露出宿主原生 cpu=20/mem=32/Win32/Windows Edge 159；根因是 Worker 前置脚本里的嵌套 Worker 解析只放行 http/https/blob，未覆盖 data:/filesystem:。本批在嵌套解析中补上 `data:` 直接放行、同源 `filesystem:` 按 `self.location.origin` 校验放行，仍走既有 Blob 包装前导；实测 nesteddata 与 nesteddatamod 均回到容器值 cpu=8/mem=16/MacIntel/de-DE/Mac Chrome/131，Worker 内无 SharedWorker 构造器（ReferenceError: SharedWorker is not defined，不构成露出面）。同时新增不透明源子帧探针：about:blank 子帧内 Worker、sandbox 仅 allow-scripts 的 srcdoc 子帧内 data Worker、data: 文档 iframe 内 data Worker，三者主线程与 Worker 全部为容器值，无需额外改动。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp82-nested-workers-ui.png` 与 `.ihui-agent/tmp/dock-container-fp82-opaque-frames-ui.png`；第 77 批顶层 ServiceWorker 回归 E2E_FP77_OK，`cargo check --tests --no-default-features --features devtools` 通过。第 83 批（Worklet 全局作用域核验）：继续下探 AudioWorklet / PaintWorklet 两个独立 JS 全局作用域是否绕过容器指纹。配置 audioSampleRate=44100 与 devicePixelRatio=1.75 的容器实测：主页面 `window.devicePixelRatio=1.75`、`matchMedia("(resolution: 1.75dppx)").matches=true`、`AudioContext.sampleRate=44100`；AudioWorkletGlobalScope 内 `sampleRate=44100`、`currentTime=0`、`currentFrame=0`，均与容器采样率一致（容器构造 AudioContext 时强制指定 44100，工作线程随之协商到 44100），且该作用域不暴露 `devicePixelRatio`（undefined）也不暴露 `navigator`（undefined），无额外可读指纹面；PaintWorkletGlobalScope 只暴露绘图用 `devicePixelRatio`，页面脚本无法读取该值，且本机 WebView2 停靠截图里 CSS paint() 输出未绘制（整块保持背景色），不构成可脚本读取的指纹泄漏面。因此本批无需改动代码，仅固化为实测记录。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp83-audio-worklet-ui.png`。第 84 批（请求头全通道一致性核验）：配置 Mac Chrome 131 / de-DE 容器后，用真实 WebView2 在服务端逐条抓取请求头，覆盖主页面 fetch、XHR、图片、脚本标签、sendBeacon、EventSource(SSE)、跨域 iframe 主页与 Worker、专用 Worker、module Worker、嵌套 Worker、data: Worker、SharedWorker、ServiceWorker 顶层与消息触发 fetch，以及 WebSocket(wss) 握手，共 18 类请求。结果：所有请求的 User-Agent 均为容器 Mac Chrome/131、Accept-Language 均为 de-DE,de;q=0.9、Origin 为容器页面源；主页面/XHR/图片/脚本/beacon/SSE/专用 Worker/module/嵌套/data Worker/跨域 iframe 及其 Worker 的 Sec-CH-UA 均为 Not_A Brand 24 + Chromium 131 + Google Chrome 131、Sec-CH-UA-Platform 均为 macOS；无任何请求露出宿主 Windows/Edge/宿主语言。SharedWorker、ServiceWorker 与 WebSocket 握手不带 Sec-CH-UA 系列头（与实际 Chromium 在这些上下文不附 Client Hints 的行为一致，缺省不是宿主值泄漏）。进一步在主文档与接口响应发送 `Accept-CH` 请求高熵 Client Hints 后复测：主页面第二次 fetch 返回 full-version-list=Not_A Brand 24.0.0.0 / Chromium 131.0.0.0 / Google Chrome 131.0.0.0、platform-version=14.6.0、arch=arm、bitness=64、wow64=?0，均为容器口径；专用 Worker 的 fetch 只带低熵三项、高熵头不附加（Chromium 对 Worker 上下文的限制，未出现宿主值）。本批无需改动代码，固化实测记录。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp84-header-consistency-ui.png`。第 85 批（CSS 媒体查询真实求值与屏幕 CDP 对齐）：核验 Worklet 时发现容器设置 devicePixelRatio=1.75、screenWidth=1440、screenHeight=900 后，页面 JS 的 matchMedia 与 screen.* 均为容器值，但浏览器实际 CSS @media (resolution: 2dppx)、(device-width: 1720px)、(device-height: 672px) 仍命中宿主真值（修复前探针 css 为 res200/dw1720/dh672 命中、容器值不命中），站点可用 getComputedStyle 读取该差异形成指纹泄漏。本批新增 container_screen_cdp_call，用 CDP Emulation.setDeviceMetricsOverride（width:0、height:0、mobile:false、dontSetVisibleSize:true，按配置附带 deviceScaleFactor/screenWidth/screenHeight）让真实 CSS 媒体查询对齐容器屏幕且不改变停靠窗可视尺寸；仅在配置 screen_color_depth 时不生成该调用。接入点：container_emulation_cdp_calls 在时区/语言调用后追加屏幕调用；on_page_load 的 Started 阶段在页面模拟视口生效时过滤掉容器屏幕调用；容器配置更新遍历后台标签时按有无屏幕配置重新下发或 clearDeviceMetricsOverride，存在模拟视口时跳过；emulate reset、apply 失败回滚、viewport 清空路径均调用 reapply_container_screen_cdp 把容器屏幕覆盖落回；新增单元测试 container_screen_cdp_override_aligns_css_media_without_changing_viewport 覆盖默认无调用、DPR+分辨率 payload、仅宽度、仅色深、仅 DPR。修复后真实 WebView2 复测：初始加载 CSS 命中 res175/dw1440/dh900 且与 matchMedia 完全一致，screen 仍为 1440×900 dpr=1.75、布局视口 1712×664 未变；container_update 清空三个屏幕字段后 CSS 与 matchMedia 同步回到宿主实际 res200/dw1720/dh720、screen 回到 1720×720 dpr=2；重新配置后三阶段全部回到容器值；页面模拟视口通过 embedded_browser_agent(emulate) 下发后 innerWidth/innerHeight 变为模拟视口 980×2121、reload 后仍保留，清除视口后 CSS/matchMedia/screen 全部恢复容器值（模拟态下 CSS resolution=2dppx 按模拟视口求值而注入层 screen/matchMedia 仍为容器值，该状态不暴露宿主值、属页面模拟工具态语义边界）；回归探针 edge2（19 项 Worker/子帧）、nested、opaque、顶层 ServiceWorker 第 77 批 run_fp77 全 PASS 且日志无宿主 cpu=20/mem=32/Win32/Edg 值，cargo check --tests 通过。`python .ihui-agent/tmp/e2e_fp80/probe_cssmedia.mjs` 与 `probe_csslifecycle.mjs` 为验收探针。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp85-css-media-ui.png` 与 `.ihui-agent/tmp/dock-container-fp85-css-lifecycle-ui.png`。第 86 批（页面模拟 reset/清空/回滚恢复容器 CDP 环境）：继续下探页面模拟生命周期发现，容器配置时区 Asia/Tokyo、语言 de-DE、屏幕 1440×900@1.75 后，通过 embedded_browser_agent(emulate) 设置 viewport+timezone America/New_York+locale fr-FR 再执行 reset=true，页面时区回落到宿主真实 Asia/Shanghai（getTimezoneOffset=-480，容器值应为 Asia/Tokyo -540），CSS 与布局虽回到容器屏幕但 CDP 时区/语言被清成宿主默认，构成 reset 后的宿主时区泄漏；同源问题还存在于 apply 失败回滚（prev 无模拟值时清空容器 CDP 覆盖）以及把 timezone/locale 显式清为 null 的成功路径。本批新增纯函数 container_emulation_cdp_calls_missing(spec,state)，从容器 CDP 调用中只保留页面模拟状态未覆盖的字段（state.timezone 为空才补 setTimezoneOverride、state.locale 为空才补 setLocaleOverride、state.viewport 为空才补 setDeviceMetricsOverride），并把原 reapply_container_screen_cdp 扩展为 reapply_container_cdp：reset 分支按默认状态补全全部容器 CDP 覆盖，set 失败回滚按 prev 状态只补未被 prev 模拟的字段（prev 仍有模拟视口时不会覆盖模拟视口，仅补时区/语言），任意 set 成功（含 viewport:null、timezone:null、locale:null 等清空）后按 next 状态补回对应容器基线；新增单元测试 container_cdp_missing_restores_only_unemulated_fields 覆盖默认全补、时区已模拟不补时区、视口已模拟不补屏幕、语言+视口模拟时只补时区。修复后真实 WebView2 复测：初始页面 tz=Asia/Tokyo、offset=-540、lang=de-DE、CSS res175 命中、screen=1440×900@1.75；emulate set 后 tz=America/New_York、offset=300、CSS res200、innerWidth=980；reset=true 后 tz=Asia/Tokyo、offset=-540、lang=de-DE、CSS res175、screen=1440×900@1.75、视口恢复 1712×664，全部回到容器基线；第 85 批 CSS 生命周期六阶段（初始/清空/恢复/模拟/重载保留/清除视口恢复）回归继续全 PASS；cargo check --tests 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp86-emulate-reset-ui.png`。第 87 批（显示偏好 CSS 媒体查询对齐并改为首次导航前下发）：延续第 85 批固定 CSS 媒体查询泄漏，实测容器配置 colorScheme=dark、reducedMotion=reduce、contrast=more、forcedColors=active、reducedTransparency=reduce、colorGamut=p3、dynamicRange=high 时，页面 JS matchMedia 为容器值，但真实 CSS @media (prefers-reduced-motion: reduce)、(forced-colors: active)、(prefers-contrast: more)、(prefers-reduced-transparency: reduce)、(color-gamut: p3) 仍命中宿主 no-preference/none/srgb 真值，构成 CSS 层可读的显示偏好泄漏；同时发现首版修复只挂在 on_page_load 异步路径时首屏脚本快照仍会早于 CDP 生效读到宿主值。本批新增 container_media_feature_pairs 把容器显示偏好翻译为 CSS 媒体特性名值（prefers-color-scheme、prefers-reduced-motion、prefers-contrast、prefers-reduced-transparency、forced-colors、inverted-colors、color-gamut、dynamic-range、prefers-reduced-data），merged_media_features 合并页面模拟状态覆盖，container_media_cdp_call_merged 生成 Emulation.setEmulatedMedia 调用；把该调用加入 container_cdp_env_calls 使新标签在首次导航前即下发，on_page_load 按当前页面模拟状态替换为合并后的 features，后台容器更新在有无配置时分别下发合并覆盖或空 features 清理，reapply_container_cdp 在 reset/回滚/清空后同步补回合并媒体覆盖；新增单元测试 container_media_features_match_display_preferences_and_state_overrides 覆盖九类特性与页面模拟覆盖。修复后真实 WebView2 复测：新标签 load 首屏快照中 CSS 与 matchMedia 均为容器值（dark、reduce、forced-colors active、contrast more、reduced-transparency reduce、color-gamut p3 且 srgb 同时命中）；清空这些字段并触发容器更新重载后 CSS 与 matchMedia 同步回到宿主默认（reduce/forced/contrast/redTrans/gamutP3 均为否、no-preference/yes 命中）。仅 dynamic-range 一项 CSS 仍为宿主 standard 而 JS matchMedia 返回容器 high，实证 WebView2 131 的 Emulation.setEmulatedMedia 忽略 dynamic-range 特性（同一次 payload 中其余 8 项均生效），记为 CDP 层已证硬边界。`cargo check --tests` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp87-css-display-ui.png` 与 `.ihui-agent/tmp/dock-container-fp87-css-display-clear-ui.png`。第 88 批（触控指针/悬停 CSS 媒体特征隔离与运行时重建）：进一步实测发现，容器配置 maxTouchPoints=0 时页面 JS matchMedia("(any-pointer: coarse)") 已按容器返回 false，但真实 CSS @media (any-pointer: coarse) 仍为 yes，宿主触屏硬件经 CSS 媒体查询泄漏；验证 CDP Emulation.setTouchEmulationEnabled 必须 maxTouchPoints>0，开启后强制 coarse/hover:none，无法表达桌面触屏「主指针 fine + any-pointer coarse + hover」，关闭又恢复宿主触屏，故不作为主方案。改用每容器 Chromium 启动参数 --blink-settings 固定 pointer/hover 媒体特征：新增 container_spec_is_mobile 抽出与注入脚本 mobile_json 同源的移动端判据，新增 container_touch_media_blink_settings 把 maxTouchPoints=0 映射为 primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4，桌面触屏映射为 availablePointerTypes=6（any-pointer: fine 与 coarse 同时命中），移动 UA/平台触屏映射为 coarse + hover:none；container_browser_args 过滤已有 --blink-settings 后追加，mobile_json 复用同一移动判据，单元测试 container_environment_values_are_validated 增加五组启动参数断言。运行时容器更新（container_update）比较前后 blink-settings，一旦变化按现有休眠标签机制释放旧 WebView2、标记 discarded，等待旧宿主窗与旧子 WebView 回收后（避免 0x8007139F）用新启动参数重建当前活动标签，其余标签点击时通过 materialize_discarded_tab/switch_tab 按原 URL 重建，避免启动期参数不能热改导致 CSS 与 matchMedia 失配。真实 WebView2 复测：桌面 Mac UA + maxTouchPoints=0 时 CSS fine+hover、any-pointer coarse 不命中，与 matchMedia 一致且 maxTouchPoints=0；桌面 touch5 时 CSS/MM 均 fine+hover 且 any-pointer coarse 命中；Android Mobile touch5 时 CSS/MM 均 coarse + hover:none；0→5 运行时更新后活动标签重建并切到旧标签时均按 coarse 命中重建，CSS 与 matchMedia 一致；清空 maxTouchPoints 后重建恢复宿主 maxTouchPoints=10 且 CSS/MM 同步恢复 any-pointer coarse 命中。`cargo check --tests` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp88-css-touch-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-mobile-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-update-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-clear-ui.png` 与 `.ihui-agent/tmp/dock-container-fp88-css-touch-multitab-ui.png`。第 89 批（平台滚动条几何隔离与启动参数重建）：继续核验剩余 CSS 媒体特征发现 display-mode: browser、update: fast、scripting: enabled 的 CSS 与 matchMedia 一致；inverted-colors、prefers-reduced-data、video-dynamic-range 在本机 WebView2 131 的真实 CSS 中不受支持（CSS.supports 为 false、计算样式为空），注入层 matchMedia 虽按容器配置返回 true 但不构成宿主值泄漏；screen_color_depth=30 时 JS screen.colorDepth=30，而真实 CSS @media (color: 8) 命中、(color: 10) 不命中（WebView2 131 的 CSS color 媒体特征取宿主物理显示位深，CDP 无对应覆盖项），记为已证硬边界。另发现 MacIntel 容器在 Windows 宿主上仍暴露 15px 经典滚动条（innerWidth=1712、clientWidth=1697、滚动条宽 15px），与真实 macOS Chrome 叠加滚动条不占布局宽度不符，站点可用 innerWidth-clientWidth 识破平台伪装。本批新增 container_prefers_overlay_scrollbar，判据为移动端容器或 UA/平台命中 Macintosh/macOS/Mac，container_browser_args 在语言参数后、触控 --blink-settings 前追加 --enable-features=OverlayScrollbar；container_update 同时比较 --blink-settings 与滚动条启动参数，任一变化即复用休眠标签机制释放旧 WebView2、等待旧宿主窗与旧子 WebView 回收后按新参数重建活动标签，其余标签点击时重建；新增单元测试 container_overlay_scrollbar_args_follow_platform 断言 Mac/Android/iPhone 含该 flag、Windows/Linux 不含且不重复。真实 WebView2 复测：MacIntel 容器 innerWidth=clientWidth=1712、sbW=sbH=0；Windows 容器 clientWidth=1697、sbW=sbH=15；Android 容器 clientWidth=1712、sbW=0；Linux 容器 clientWidth=1697、sbW=15；运行时 Win→Mac→Win 连续更新各触发一次重建，滚动条宽依次 15→0→15，活动标签仅 1 个且 id=7。`cargo check --tests` 与构建通过。验收探针 probe_cssmisc.mjs、probe_scrollbar.mjs、probe_scrollbar_platforms.mjs，日志 cssmisc_b89.log、scrollbar_b89_after.log、scrollbar_platforms_b89_final.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp89-css-misc-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-mac-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-win-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-android-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-linux-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-lifecycle-ui.png`。第 90 批（HDR10 色彩配置攻克动态范围/屏幕色深硬边界与未支持媒体特性对齐）：针对第 89 批遗留硬边界继续实测，发现 WebView2 默认把 CSS `@media (dynamic-range: high)` 与 `(color: 10)` 均判否，而追加 Chromium 启动参数 `--force-color-profile=hdr10` 后浏览器真实屏幕信息变为 10bit/component + HDR，CSS 同步命中 dynamic-range: high、dynamic-range: standard、color: 10、min-color: 10，且 matchMedia 与 CSS 一致；CDP Emulation.setEmulatedMedia 的 color-gamut 覆盖在 HDR10 下仍生效（配置 srgb 时 CSS/MM 的 p3 均否，配置 rec2020 时 p3 与 rec2020 均命中）。本批新增 container_force_color_profile：dynamic_range=high 或 screen_color_depth=30 时返回 hdr10，container_browser_args 过滤旧 --force-color-profile= 后追加 --force-color-profile=hdr10；container_update 同步比较旧/新色彩配置，与触摸 --blink-settings、滚动条 --enable-features 合并为启动参数变化并共用既有休眠标签重建路径。页面注入层在强制 HDR10 时把 screen.colorDepth 归一为 30、DYNAMIC_RANGE 归一为 high，并把 dynamic-range 求值修正为 high 同时命中 high 与 standard（与 Chrome CSS 行为一致），避免 24/30 色深或 standard/high 相互拆穿；inverted-colors 与 prefers-reduced-data 改为交回原生 matchMedia（WebView2 131 的 CSS 引擎不支持这两个特性，原生 matchMedia 与 CSS 同为否，不再只把 matchMedia 伪造成 true），video-dynamic-range 继续由原生返回否。真实 WebView2 复测矩阵：dynamicRange=high 单独配置与 screenColorDepth=30 单独配置均为 CSS dynHigh=yes、dynStd=yes、color10=yes、minColor10=yes、gamutP3=yes、gamut2020 空，matchMedia 同值且 screen=1440×900、colorDepth=30；high+srgb 时 CSS/MM 的 p3 均否；high+rec2020 时 p3/rec2020 均命中；运行时 standard24 → high30 → standard24 每次更新均触发重建，CSS/MM 与 screen.colorDepth 在 24↔30、dynStd↔dynHigh 间同步切换，活动标签仅 1 个且 id=7；cssmisc 探针中 CSS color10=yes、color8 空、inverted/redData/videoDyn 为空，matchMedia color10=true、color8=false、dynHigh/dynStd=true、inverted/redData/videoDyn=false，全部对齐。`cargo check --tests` 与构建通过，新增单元测试 container_force_color_profile_args_follow_hdr_and_depth。验收探针 probe_colorprofile.mjs、probe_colorprofile_matrix.mjs、probe_cssmisc.mjs，日志 colorprofile_hdr10_b90.log、colorprofile_matrix_b90_final.log、cssmisc_b90_final.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp90-colorprofile-highonly-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-depth30-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-highrec2020-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-lifecycle-ui.png`、`.ihui-agent/tmp/dock-container-fp90-css-misc-ui.png`。第 91 批（启动期全局 UA 隔离 SharedWorker/ServiceWorker WebSocket 握手，补齐独立网络上下文宿主 UA 泄漏）：继续沿第 84 批请求头全通道与第 90 批硬边界之后下探，实测 Mac Chrome/131 + de-DE 容器下主页面与专用 Worker 的 fetch 均已是容器 UA 与 macOS Client Hints，但 SharedWorker 内部发起的 WebSocket 握手（`new WebSocket`）仍暴露宿主 `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0`，同时 ServiceWorker 等独立网络上下文也不继承页面 CDP 的 UA 覆盖；根因是 WebSocket 握手不经过标签级 CDP UA 覆盖与 WebResourceRequested 请求拦截，只有浏览器进程启动参数能覆盖这些上下文。本批新增 container_startup_user_agent：取容器自定义 UA 的 trim 值，空值或含双引号/反斜杠时跳过启动参数（避免破坏 WebView2 命令行引号边界），container_browser_args 过滤基础参数里的旧 --user-agent= 后在 locale 之后、色彩配置之前追加 `--user-agent="<容器 UA>"`；container_update 新增 old_startup_ua 并纳入 startup_args_changed，运行时修改 UA 与触控/滚动条/色彩启动参数共用同一套释放旧 WebView2、重建活动标签的路径。新增单元测试 container_startup_user_agent_follows_custom_ua 覆盖默认无参数、Mac UA 带引号参数且仅一次、含双引号 UA 不写入命令行。真实 WebView2 复测：修复后 Mac 容器下主页面 fetch/WS、专用 Worker fetch、SharedWorker fetch/WS、ServiceWorker fetch/WS（消息触发两轮）、跨域 iframe 主页面 fetch 与 iframe 内 Worker fetch 的 User-Agent 全部为容器 Mac Chrome/131，Accept-Language 全部为 de-DE,de;q=0.9，宿主 Windows/Edge 159 UA 出现 0 次；主页面、专用 Worker 与跨域 iframe fetch 的 Sec-CH-UA-Platform 均为 macOS。运行时把容器由 Mac Chrome/131 更新为 Windows Chrome/131 后触发一次重建，活动标签仅 1 个（id=2、discarded=false），重建后第二轮页面 UA 与全部请求 UA 均为容器 Windows Chrome/131、Client Hints 平台为 Windows，无任何宿主 Edg 值。`cargo check --tests` 与构建通过。验收探针 probe_ws.mjs、probe_worker_net.mjs、probe_b91_all.mjs、probe_b91_lifecycle.mjs，日志 ws_b91_base.log、worker_net_b91_base.log、worker_net_b91_after.log、worker_net_b91_all.log、worker_net_b91_lifecycle.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp91-ua-lifecycle-ui.png` 与 `.ihui-agent/tmp/dock-container-fp91-netall-ui.png`。第 92 批（DOM 系统字体隔离：@font-face 别名补齐档位字体并隐藏宿主字体，闭合第 91 批遗留字体 DOM 侧硬边界）：第 91 批辅助探针确认，容器字体档位虽已统一 queryLocalFonts / document.fonts.check / document.fonts.load / FontFace(local) 与 Canvas 2D/OffscreenCanvas 2D 测宽口径，但 DOM span 测宽仍能识别宿主 Windows 字体（macOS 档下 `Microsoft YaHei` 宽 629.02 对 monospace 基线 461.84 差值 167.19、`Segoe UI` 差值 116.76），站点可用 getBoundingClientRect 拆穿字体伪装；实测 `@font-face` 用不存在的 local() 源会加载失败并回落系统字体，无法遮蔽。进一步实测确认：有效 local() 别名的 @font-face 会在同步布局阶段覆盖同名的已安装系统字体（样式表插入后立即测宽即生效，`Microsoft YaHei -> local(Consolas)` 差值归 0，`Helvetica -> local(Arial)` 差值 107.6），且用构造样式表 `new CSSStyleSheet().replaceSync(...)` 挂进 `document.adoptedStyleSheets` 同样同步生效、不进入 `document.styleSheets` / DOM。本批据此实现：① Rust 侧抽 `container_font_profile_families` 作为档位字体清单唯一真相源，页面注入与 CSS 隔离共用；新增 `parse_font_registry_names`、`container_installed_font_families`（读 HKLM/HKCU 的 Windows Fonts 键并进程内缓存，去掉 `(TrueType)` 后缀、按 `&` 拆分复合族名）、`container_font_substitute_names`（读 FontSubstitutes 字体替换别名如 Helvetica/Times，避免未安装但被系统映射命中的字体继续像“已安装”）、`container_font_isolation_plan`（档位内缺失字体用近似字体补齐：Menlo/Monaco/Courier→Consolas、CJK 族→Microsoft YaHei、衬线族→Georgia、其他→Arial；档位外已安装字体与系统替换别名统一映射到 Consolas 等宽基线；输出 CSS 与注入族名小写清单）及 CSS 字体族引号/反斜杠转义。② 页面注入层在文档创建时把隔离 CSS 写入构造样式表并加入 adoptedStyleSheets，包装 `Document.prototype.adoptedStyleSheets` 的 get/set 隐藏该表并在页面清空 adoptedStyleSheets 时仍保留；包装 `FontFaceSet.prototype` 的 size/forEach/values/keys/entries/`Symbol.iterator` 过滤合成别名 face，`loadedFamilies` 同步跳过合成别名，确保 `document.fonts` 枚举与 `check/load` 不暴露宿主字体且既有方法保持 `[native code]` 伪装。真实 WebView2 复测（`font_isolation_b92_final.log`，探针 `probe_font_final.mjs`）：macOS 档下 `Helvetica`/`Helvetica Neue`/`SF Pro Text`/`Avenir` DOM 差值 107.6 且 check=true、`PingFang SC` 差值 167.19 且 check=true、`Menlo` 差值 0 且 check=true，宿主专有 `Microsoft YaHei`/`Segoe UI`/`Consolas`/`Bahnschrift`/`Calibri`/`SimSun` DOM 差值全部归 0 且 check=false，`Arial`/`Courier New`/`Georgia`/`Times New Roman` 保持原生差值且 check=true，与 queryLocalFonts 23 项清单一致；页面可见性 styleSheets=1（仅页面自身）、adoptedStyleSheets 长度 0、document.fonts.size=0、枚举为空，页面新增 `PageCustomFace` 后 size=1 且仅枚举到 `PageCustomFace`，页面执行 `document.adoptedStyleSheets=[]` 后隔离仍生效（Microsoft YaHei 差值 0、Helvetica 107.6），check/forEach/size getter/adoptedStyleSheets getter 的 toString 均为 `[native code]`。运行时档位切换探针 `probe_font_lifecycle.mjs`（`font_isolation_lifecycle_b92_final.log`）实测 macOS→windows→minimal→macOS 四阶段：windows 档 `Microsoft YaHei`/`Segoe UI`/`Arial` 测宽差值 167.19/116.76/107.6 且 check=true、`Helvetica`/`PingFang SC` 差值 0 且 check=false（FontSubstitutes 的 Helvetica 映射也被隔离）、queryLocalFonts 24 项；minimal 档仅 Arial/Segoe UI/Courier New/Times New Roman 可见，`Microsoft YaHei`/`Helvetica` 差值 0 且 check=false；切回 macOS 后与首轮一致；各阶段 document.fonts.size=0、adoptedStyleSheets 长度 0、styleSheets=1。`cargo check --tests` 与构建通过（测试二进制仍受既有 0xc0000139 启动限制，新增单测 `container_font_isolation_aliases_host_fonts_and_missing_profile_fonts` 仅编译通过未取得运行回执）；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp92-font-isolation-ui.png` 与 `.ihui-agent/tmp/dock-container-fp92-font-lifecycle-ui.png`。第 93 批（页面自建 @font-face local() 隐藏字体屏蔽：阻断自定义字体族绕过别名隔离读取宿主字体）：第 92 批按 font-family 合成别名隔离宿主字体后，继续探测发现页面可自建 `@font-face{font-family:"LeakProbe";src:local("Microsoft YaHei")}` 绕过别名表直接按 local() 解析系统字体（`font_csslocal_leak_b92.log` 实测 LeakProbe 宽 629.02 对 monospace 基线 461.84 差值 167.19、`document.fonts.size` 增 1），且 `font_csslocal_rule_b92.log` 证实运行期改写 `CSSFontFaceRule.style.src` 为 `local("__ihui_missing_font__")` 可即时消除（差值归 0）。本批实现：① Rust `container_font_isolation_plan` 返回值扩为三元组 `(css, isolated, blocked_local)`，blocked_local 只收档位外已安装宿主字体与系统替换别名（不含档位内补齐的允许字体，避免 macOS 档误伤 `local("Helvetica")`），经 `__BLOCKED_LOCAL__` 注入；② 注入层 `rewriteCssLocalFonts` 解析 `local(...)`（支持双引号/单引号/裸名、大小写与空白），命中 blocked 即改写为 `local("__ihui_missing_font__")`；`sanitizeSheet`/`sanitizeRuleList` 遍历 cssRules 并用 `rule.style.getPropertyValue("src")` / `setProperty("src", ...)` 原地回写；包装 `CSSStyleSheet.prototype.insertRule` / `replaceSync` / `replace` 预改写文本，Document `adoptedStyleSheets` setter 清洗页面传入样式表；MutationObserver 观察 document 子树变化、捕获阶段 load 监听 style/link；包装 `Element.prototype.attachShadow` 追踪 ShadowRoot 的 styleSheets/adoptedStyleSheets 并观察变化；在 Element/Range 的 `getBoundingClientRect`/`getClientRects`、`offsetWidth/offsetHeight/offsetTop/offsetLeft/clientWidth/clientHeight/clientTop/clientLeft/scrollWidth/scrollHeight` getter、`window.getComputedStyle`、`SVGTextContentElement.getComputedTextLength/getSubStringLength`、`SVGGraphicsElement.getBBox` 调用原生前同步 `sanitizeDocumentFonts()`，阻断“插入 style 后立即测宽”的同步通道；所有包装函数保持 `[native code]`。真实 WebView2 验收（`probe_font_leak3.mjs`，`font_csslocal_fix_b93.log`，容器 E2E93FontLeak，macOS 档）：同步 `<style>` 插入、`div.innerHTML` 内联 style、构造样式表 `replaceSync`、`insertRule`、同源外链 `<link rel=stylesheet>`（`/evil.css`）、Shadow DOM 六路 `local("Microsoft YaHei")`/`local("Segoe UI")` 自定义族在立即测宽与等待后测宽全部为 monospace 基线 461.84、差值 0，CSSOM 中 `src` 回写为 `local("__ihui_missing_font__")`；允许的 `local("Arial")` 自定义族仍为 569.44、差值 107.6；清空 `document.adoptedStyleSheets` 后宿主别名隔离仍生效（Microsoft YaHei 差值 0、Helvetica 107.6）；页面可见性 styleSheets=5、adopted=0（秘密别名表继续隐藏）、fontsSize=4 且仅枚举页面自建族（无合成别名）；insertRule/replaceSync/attachShadow/getBoundingClientRect/getComputedStyle/offsetWidth getter 的 toString 均为 `[native code]`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp93-csslocal-ui.png`。局限：跨域样式表 `sheet.cssRules` 受同源安全策略保护不可读、CSSOM 无法改写，该通道仍是残余边界（同源 CSS、构造样式表、内联 style、同源 link、Shadow DOM 已覆盖）；CSSOM 规则 src 被改写后页面可从 `document.styleSheets` 观察。`cargo check --tests` 与构建通过；新增单测断言 blocked_local 语义（宿主字体与系统替换别名进入屏蔽集、档位内补齐字体不进入），测试二进制仍受既有 0xc0000139 启动限制未取得运行回执。第 94 批（已清洗 @font-face 规则的后续 CSSOM 声明变更阻断：防止清洗后通过样式声明改回隐藏字体）：第 93 批用 WeakSet 记录已清洗样式表以避免重复扫描，继续探测发现真实泄漏：在 b93 构建上运行 `probe_font_mut.mjs`（`font_cssom_mut_leak_b93.log`）先放入合法 `@font-face{font-family:"MutRule";src:local("Arial")}`（span 宽 569.44 对 monospace 基线 461.84 差值 107.6）使该表被标记已清洗，再执行 `rule.style.setProperty("src", "local(\"Microsoft YaHei\")")` 改回隐藏宿主字体，布局前扫描因 WeakSet 短路跳过，立即与延迟测宽均为 629.02、差值 167.19；`rule.style.src = "local(\"Microsoft YaHei\")"` 同样立即泄漏 629.02、差值 167.19；同探针中样式元素 `textContent`/`innerHTML` 改写与 `sheet.insertRule` 因生成新表对象或包装预改写未泄漏（差值 0）。本批在注入层新增 CSSStyleDeclaration 声明级钩子（`__ihuiCssDeclarationFontSanitizePatched`）：包装 `CSSStyleDeclaration.prototype.setProperty`，属性名大小写不敏感为 `src` 时先经 `rewriteCssLocalFonts` 再调用原生并保留第三参数优先级；包装 `cssText` setter 对整段声明文本预改写；包装或提供 `src` 访问器 setter 预改写（原生已有访问器则保留原 getter、包装 setter，否则定义转发 `getPropertyValue/setProperty` 的访问器），所有包装函数经 `__ihuiMarkNative` 保持 `[native code]`；单测补充断言注入脚本包含 CSS 表级/声明级标记与 `rewriteCssLocalFonts`。真实 WebView2 复测（`font_cssom_mut_fix_b94.log`）：`rule.style.setProperty("src", 隐藏字体)` 立即与延迟测宽均回落 461.84、差值 0，`src` 回写为 `local("__ihui_missing_font__")`；`rule.style.src = ...` 同；`cssText` 同；`textContent`/`innerHTML`/`insertRule` 仍差值 0（insertRule 的 src 为 missing）；`setProperty` 与 `cssText` setter 的 toString 为 `[native code]`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp94-font-mut-fix-ui.png`，修复前泄漏对照图 `.ihui-agent/tmp/dock-container-fp94-font-mut-leak-ui.png`。局限沿用第 93 批：跨域样式表 `sheet.cssRules` 受同源安全策略保护不可读、CSSOM 无法改写，仍是残余边界；`cargo check --tests` 与构建通过，新增断言随单测编译通过，测试二进制仍受既有 0xc0000139 启动限制未运行。第 95 批（CSS 转义字体名解码：修复 CSSOM 声明变更用转义写法绕过 local() 隐藏字体屏蔽）：第 94 批在 CSSStyleDeclaration 声明级钩子中只对原始字符串做正则匹配，但浏览器 CSS 解析器会先解码反斜杠转义再按字体名匹配；实测 b94 构建上运行 `probe_font_esc.mjs`（`font_css_escape_leak_b94.log`）：先建合法 `@font-face`（Arial，差值 107.6）使表进入已清洗集合，再执行 `rule.style.setProperty("src", "local(\"Microsoft\\20 YaHei\")")`，钩子因原始字符串不等于隐藏名而放行，立即测宽 629.02、差值 167.19，且 `getPropertyValue("src")` 归一化为 `local("Microsoft YaHei")` 证实转义生效；初始 `<style>` 里的转义与注释形式因稍后 `sanitizeRuleList` 读取 CSSOM 归一化后的 `getPropertyValue("src")` 仍能拦住（差值 0），但已缓存样式表的后续声明变更会绕过。本批新增 `decodeCssFontName` 按 CSS Syntax 规则解码反斜杠转义（1–6 位十六进制后可选吞掉一个空白、CRLF 视作一个、行延续忽略、其余转义取字面字符、零值/越界/代理码点替换 U+FFFD）；`rewriteCssLocalFonts` 升级为匹配 `local` 与 `(` 之间及字体名前后可带空白或 `/*...*/` 注释，对双引号/单引号/裸名三种写法先解码再查 BLOCKED_LOCAL；FontFace 构造器的 `rewriteLocalSources` 同步复用同一解码与匹配规则，使转义写法的允许字体仍按允许表处理、转义隐藏名仍改写为缺失字体。单测补充断言注入脚本含 `decodeCssFontName` 与声明级标记。真实 WebView2 复测（`font_css_escape_fix_b95.log`，容器 E2E95FontEsc，macOS 档）：初始 `<style>` 的 `local("Microsoft Y\\61 Hei")`、`local("Microsoft\\20 YaHei")`、`local("Microsoft Y\\000061 Hei")` 三种转义与 `local(/*x*/"Microsoft YaHei")` 前缀/后缀注释全部回落 461.84、差值 0 且 `src` 为 `local("__ihui_missing_font__")`；对已清洗表执行 `setProperty("src", 转义隐藏名)`、`style.src = 转义隐藏名`、`cssText = 'font-family:...;src:转义隐藏名'`、`insertRule(转义隐藏名)`、`setProperty("src", 注释形式)` 全部差值 0 且 `src` 改写为 missing；允许的转义 `local("Ari\\61 l")` 保持 569.44、差值 107.6 且 CSSOM 归一化为 `local("Arial")`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp95-font-esc-fix-ui.png`，修复前泄漏对照图 `.ihui-agent/tmp/dock-container-fp95-font-esc-leak-ui.png`。回归：第 92 批 `probe_font_final.mjs`、第 93 批 `probe_font_leak3.mjs`、第 94 批 `probe_font_mut.mjs` 在 b95 构建上均退出码 0 且输出 `source=webview2` 截图。局限沿用第 93/94 批：跨域样式表 `sheet.cssRules` 不可读仍是残余边界；`cargo check --tests` 与构建通过，新增断言随单测编译通过，测试二进制仍受既有 0xc0000139 启动限制未运行。第 96 批（字体隔离残余硬边界实测确认：data/blob 样式表已可清洗，跨域样式表 local() 仍为引擎级不可读通道）：在 b95 构建上用真实 WebView2 探针 `probe_font_xorigin.mjs`（`font_sheeturl_leak_b95.log`，容器 E2E96FontSheetUrl，macOS 档）实测三类 `link rel=stylesheet` 样式表：① `data:text/css,...` 与 ② `blob:` URL 样式表同源可读，`sheet.cssRules` 可访问，`@font-face{font-family:"LeakData";src:local("Microsoft YaHei")}` 与 `LeakBlob` 被注入层清洗为 `local("__ihui_missing_font__")`，自定义族 DOM 测宽 461.84 对 monospace 基线 461.84 差值 0；③ 跨端口 `https://127.0.0.1:<port>/evil.css` 跨域样式表加载后 `sheet.cssRules` 读取抛 `SecurityError: Failed to read the 'cssRules' property from 'CSSStyleSheet': Cannot access ...`，注入层无法读取或改写其规则，`LeakCross` 自定义族测宽 629.02、差值 167.19，证实跨域样式表 `local()` 是当前 WebView2/Chromium 同源策略下的引擎级残余通道。结论：JS 注入层已覆盖同源 `<style>`/`<link>`/data/blob/构造样式表/Shadow DOM 与声明级变更，但无法在不读取跨域 CSS 内容的前提下精准屏蔽其中的 `local()`；若用 CSP 禁跨域样式表会破坏正常站点加载 CDN/Google Fonts 样式，若对所有自定义族统一覆盖 fallback 会破坏正常 Web 字体，均不可接受，因此记录为已实测确认的硬边界不强改；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp96-font-sheeturl-ui.png`。本批无源码改动，纯实测与文档固化。第 97 批（WebView2 CDP Fetch 响应阶段改写跨域样式表，闭环第 96 批引擎级硬边界）：在 b95 注入层基础上新增原生响应拦截链路：① `sync_dock_request_identity` 复用 `container_font_isolation_plan` 返回的 `blocked_local`，按标签缓存到 `dock_request_blocked_local_fonts`；`create_tab` 从已读取的 `container_spec` 计算 `has_font_block`（不额外拿容器锁，避免主线程自锁），经 `install_dock_accelerator` 传给 `install_dock_css_font_intercept`，仅对有待隐藏字体的容器开启 CDP `Fetch.enable`（`urlPattern:"*"`、`resourceType:"Stylesheet"`、`requestStage:"Response"`），并以 `dock_css_font_intercept_tabs` 去重、持有事件回调直至 WebView 销毁；已有标签在 `container_update` 从无字体档位切到有字体档位时，先 `ensure_dock_css_font_intercept_on_webview` 等到 `Fetch.enable` 回执再 `reload`。② 响应阶段 `Fetch.requestPaused` 到达后，`Fetch.getResponseBody` 取回响应体（兼容 gzip 与 base64），Rust `rewrite_css_local_fonts` 按 CSS Syntax 解码转义/注释/单双引号/裸名，只把命中隐藏清单的 `local(...)` 替换为 `local("__ihui_missing_font__")`，其余规则与字符串字面量逐字保留；命中时删除 `content-length`/`content-encoding`/`transfer-encoding` 后走 `Fetch.fulfillRequest` 回填，未命中或读取失败走 `Fetch.continueResponse`，失败再试 `Fetch.continueRequest`，最后才 `Fetch.failRequest`。③ 对同一标签同一 `requestId` 的重复 `Fetch.requestPaused` 做认领去重，避免导航切换或重复派发时第二个处理者再次 continue/fulfill 报 `0x80070057`；仅当 `failRequest` 仍能成功时记告警，请求已被导航取消或已处理时降为调试日志。真实 WebView2 隔离验收（独立可执行文件标识 `com.ihui.desktop.x97` 与独立 profile）：`probe_font_xorigin_fp97.mjs` 中 data/blob/跨埠跨域三类样式表 `local()` 测宽差值全部 0，跨域 `sheet.cssRules` 仍抛 `SecurityError`，benign 样式表生效；`probe_font_xorigin4_fp97.mjs` 覆盖 gzip、缓存二次加载、跨域 iframe，evil 的转义/裸名/注释三通道差值 0，允许字体 `ok`/`escOk` 保持 107.6，iframe `rules=5` 且差值 0，benign 样式表已加载（`cssRules` SecurityError；该探针启用了 `forcedColors`，颜色属性不用于判定）；`probe_font_edge_fp97.mjs` 覆盖 302 跳转、304 重载、404、`@import` 与普通样式表，`benign` 的 `margin-left` 实测 37px，evil/redir/c304/imp 差值均 0，`@import` 样式表 `cssRules` SecurityError，首轮与重载轮一致；`probe_font_sameorigin_fp97.mjs` 覆盖同源未缓存与缓存样式表并自动重载一轮，`margin-left` 保持 37px、自定义字体差值 0；隔离多标签探针还验证了无档位→macOS 档运行时更新后原标签重载即生效（差值 209.02→0）。新增单测 `rewrite_css_local_fonts_only_replaces_blocked_local_entries` 覆盖转义/注释/引号/裸名/字符串误伤/空清单，随 `cargo check` 与构建编译通过；测试二进制仍受既有 `0xc0000139` 启动限制未运行。截图证据：`.ihui-agent/tmp/dock-container-fp97-font-sheeturl-ui.png`、`dock-container-fp97-font-xorigin4-ui.png`、`dock-container-fp97-font-edge-ui.png`、`dock-container-fp97-font-sameorigin-ui.png`。边界：仅 2xx 响应体进入改写，302 跟随到最终响应、304/404/取消请求原样放行；响应体不落入 UTF-8 字符串时原样放行。第 98 批（专用 Worker 同源包装与模块前置顺序修复，补验第 91 批 Worker WebSocket）：第 91 批遗留的 `dws-err`/1006 复查确认根因不是 WebView2 丢失 Worker WebSocket 的容器 UA，而是专用 Worker 一直被包装成 `blob:` 地址后 `location.host` 为空，探针用相对地址拼出 `wss:///ws` 才失败；b98 修复同时暴露出 ES 模块包装使用静态 `import` 会被语法提升、先执行原脚本再执行容器前置脚本，导致模块专用 Worker 指纹回落宿主 `cpu=20/mem=32/Win32`。本批将专用 Worker 也改走与 SharedWorker 相同的同源包装脚本通道（`__ihui_worker_kind=worker`），请求拦截层为 `worker`/`shared` 两类合成容器前置脚本 + 原脚本，blob/data/filesystem 等无法生成同源 HTTP 包装地址时仍回落原有 blob 包装；模块包装统一改用动态 `await import(original)` 保证前置脚本先落地；`WrappedWorker` 先调用 `buildWrappedUrl(url, 'worker', isModule)`，不可包装时才进入原 `spawnWrapped` 兜底。真实 WebView2 隔离 x98 复测（独立可执行标识与独立 profile，Mac Chrome/131 + de-DE 容器）：主页面、专用经典/模块 Worker、跨域 iframe 主页面（自源与跨源目标）、跨域 iframe Worker（自源与跨源目标）、同源 iframe 主页面、经典/模块 SharedWorker、ServiceWorker 两轮共 14 次 WebSocket 握手全部命中服务端，UA 均为容器 Mac Chrome/131、Accept-Language 为 de-DE,de;q=0.9、Origin 为对应页面源；专用经典与模块 Worker 的 `location.href` 为同源包装地址、`location.host` 为 `127.0.0.1:<port>`、`origin`/`self.origin` 与页面一致，相对 `wss://` WebSocket 从旧版 error/1006 恢复为 open；Worker 指纹回读（经典与模块专用 Worker、跨域 iframe Worker、经典与模块 SharedWorker）均为容器 `cpu=8`、`mem=16`、`MacIntel`、`de-DE`、`Asia/Tokyo`、容器 UA，无宿主 `cpu=20/mem=32/Win32`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp98-ws-x98-ui.png`；日志 `.ihui-agent/tmp/ws_b98_x98_final2.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b98_ws_x98.mjs`。新增单测 `dock_worker_wrapper_serves_shared_and_dedicated_worker_scripts` 随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 99 批（WorkerLocation 隐藏同源包装查询标记）：第 98 批交付时声明的残留边界中，Worker 内主动读 `location.href`/`location.search`/`String(location)` 会看到同源包装 URL 的 `__ihui_worker_wrap=1&__ihui_worker_kind=...&__ihui_worker_module=...&__ihui_worker_orig=...` 查询标记。本批在 Worker 前置脚本里检测当前地址带 `__ihui_worker_wrap=1` 时，用 `__IHUI_ORIG_BASE_URL__`（原始脚本 URL）重定义 `WorkerLocation.prototype` 的 href/origin/protocol/host/hostname/port/pathname/search/hash getter 与 toString，getter/toString 经 `__ihuiMarkNative` 保持 `function get href() { [native code] }` 形态；blob/data 兜底地址不含包装标记，保持原生 blob: URL 行为不变。真实 WebView2 隔离 x98 复测（Mac Chrome/131 + de-DE 容器）：专用经典 Worker、专用模块 Worker、经典 SharedWorker 的 location 全字段均回到原脚本 URL（search 为空、String(location) 一致、`Object.prototype.toString.call(location)` 为 `[object WorkerLocation]`、`JSON.stringify` 为 `{}`、无自有 location 属性、getter 呈 native code）；模块专用 Worker 与模块 SharedWorker 的 `import.meta.url` 为原始模块地址；blob 包装兜底 Worker 的 location 仍为 `blob:` 地址；6 次 WebSocket 握手 UA 均为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`、Origin 为页面源，Worker 指纹均为容器 `cpu=8`、`mem=16`、`MacIntel`、`de-DE`、`Asia/Tokyo`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp99-loc-ui.png`；日志 `.ihui-agent/tmp/loc_b99_x98.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b99_loc.mjs`。边界：模块 SharedWorker 走动态 `await import` 包装时，连接事件可能在 onconnect 注册前派发，使用 onconnect 的模块 SharedWorker 收不到连接（top-level 代码与指纹正常），留待下一批处理。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 100 批（模块 SharedWorker onconnect 桥接）：第 99 批复测发现模块 SharedWorker 经顶层 `await import` 包装加载原脚本时，连接事件可能在原脚本注册 `onconnect` 之前派发而丢失连接；诊断探针进一步确认 WebView2 把 `onconnect` 装成 Worker 全局对象 `self` 自有的可配置访问器（`SharedWorkerGlobalScope.prototype` 上没有自有描述符），原桥接只查原型链因此未生效。本批在 Worker 前置脚本针对 SharedWorker 环境提前用原生 `addEventListener('connect')` 挂接监听暂存早到连接事件，重定义 `self` 自有 `onconnect` 访问器并在 `onconnect` 或 `addEventListener('connect')` 注册时补发暂存端口，同时包装 `EventTarget.prototype.addEventListener/removeEventListener` 的 connect 分支；getter/setter/方法经 `__ihuiMarkNative` 保持 `[native code]` 形态，专用 Worker 无 SharedWorkerGlobalScope 不受影响。真实 WebView2 隔离 x98 复测（Mac Chrome/131 + de-DE 容器）：模块 SharedWorker 的 top-level 回读、`onconnect` 命中、`addEventListener('connect')` 命中全部到达服务端；经典/模块 SharedWorker 与经典/模块专用 Worker 共 4 次 WebSocket 握手全部到达且 UA 为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`、Origin 为页面源，`location` 与 `import.meta.url` 保持原始 URL、search 为空、getter 呈 native code；blob 包装兜底 Worker 的 location 仍为 `blob:` 地址。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp100-shared-connect-ui.png`；日志 `.ihui-agent/tmp/shared_connect_b100_final.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b100_shared.mjs`。单测断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 101 批（WorkerLocation 品牌校验与原始 query/hash 保留）：第 99 批改写 WorkerLocation 的 getter/toString 时闭包直接返回常量、未校验 `this`，页面可通过 `WorkerLocation.prototype` 描述符调用 `get.call({})`/`toString.call({})` 探测出非原生实现；同时当时只验证了无查询串的 Worker 地址。本批在地址 getter 与 toString 中增加 `this !== 原始 location` 即抛 `TypeError('Illegal invocation')` 的品牌校验，错误类型与文案与原生 blob Worker 对照逐字一致；真实 WebView2 隔离 x101 复测（Mac Chrome/131 + de-DE 容器）：专用 Worker 地址 `/dw.js?foo=1&bar=2#frag` 的 href/search/hash/String(location)/getter 回读完整保留原始 `?foo=1&bar=2` 与 `#frag`，不出现包装查询串；blob 兜底 Worker、模块专用 Worker、经典/模块 SharedWorker 的 getter 与 toString 对错误 this 均抛 `TypeError:Illegal invocation`；四类 Worker 共 4 次 WebSocket 握手全部到达且 UA 为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`，模块 Worker 的 `import.meta.url` 保持原始模块地址。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp101-brand-ui.png`；日志 `.ihui-agent/tmp/brand_b101.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b101_brand.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 102 批（Worker 错误堆栈与 Resource Timing 隐藏包装 URL）：继续复查第 101 批遗留的 Worker 异常堆栈/错误事件包装地址暴露时，基线实测发现两条真实泄漏：① 页面 `performance.getEntriesByType('resource')`、`getEntriesByName` 与 `PerformanceObserver` 条目 `name`/`toJSON` 暴露所有专用 Worker 完整包装 URL（含 `__ihui_worker_wrap=1&__ihui_worker_kind=...&__ihui_worker_orig=...`）；② Worker 内 `try/catch` 的 `err.stack` 与 `self` 的 `error` 事件堆栈含经典/共享 Worker 经 `importScripts` 的包装脚本调用帧（模块 Worker 与页面 `ErrorEvent.filename` 已为原始 URL）。本批实现：① Worker 前置脚本用 `Error.prepareStackTrace` 按 `getFileName()` 是否含 `__ihui_worker_wrap=1` 或等于原始包装地址（blob/HTTP 包装，且不等于原始基址）过滤包装帧，内部 `stackTraceLimit` 预留余量并按页面可见值截断；用 Proxy 包装原生 `Error` 隐藏 `prepareStackTrace`、维护页面可见 `stackTraceLimit` 与自定义 `prepareStackTrace` 透传（传入过滤后调用帧），把 `Error.prototype.constructor` 与各原生错误构造器的 `__proto__` 指向 Proxy，经 `__ihuiMarkNative` 呈现 `function Error() { [native code] }`。② 页面预置脚本在 Worker 包装后新增 Resource Timing 清洗：`Performance.prototype.getEntries/getEntriesByType/getEntriesByName`、`PerformanceResourceTiming.prototype.toJSON`、`PerformanceObserver` 构造器/原型及回调列表与 `takeRecords()` 返回 Proxy 条目，按 `__ihui_worker_orig` 或 Blob 包装地址映射还原原始 URL，保持零自有属性、`instanceof`/`constructor`/`Object.prototype.toString` 与原生一致，`getEntriesByName` 同时支持按原始 URL 命中并隐藏直接按包装 URL 查询，包装方法/构造器经 `__ihuiMarkNative` 保持 native code 形态。真实 WebView2 隔离 fp102 复测（独立可执行标识 `com.ihui.desktop.x98` 与独立 profile，Mac Chrome/131 + de-DE + Asia/Tokyo 容器）：页面 9 条 Resource Timing/PerformanceObserver 回调/`takeRecords()` 均无包装 URL 泄漏，7 个 Worker 条目 `name`/`toJSON().name` 还原原始 `/err_*.js?x=1` 或 `.mjs?x=1`，`getEntriesByName('/err_caught.js?x=1')` 命中 1 条，Observer 回调内 `getEntriesByName('/perf-probe.txt?x=1')` 与 `/err_caught.js?x=1` 最大均命中 1 条，`PerformanceObserver.toString()` 为 `function PerformanceObserver() { [native code] }`，`takeRecords` 返回 9 条原始名且 0 泄漏；Worker 内经典/共享/模块/嵌套/异步错误与页面 `error` 事件 `filename` 全部为原始 URL，`err.stack` 仅保留原始脚本帧，`Error.prepareStackTrace` 对外不可见、`Error.stackTraceLimit` 页面值/描述符为 10、深递归 10 帧、设 3 后仅 3 帧、自定义 `prepareStackTrace` 收到 10 帧且清空后恢复隐藏，原生 TypeError/`Error.captureStackTrace` 堆栈干净；blob 兜底 Worker 的 `location.href` 仍为包装 blob URL（引擎不可变 Blob URL 映射硬边界），其错误堆栈包装帧已过滤。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp102-err-ui.png`；基线泄漏日志 `.ihui-agent/tmp/err_b102_base.log`；修复验收日志 `.ihui-agent/tmp/err_b102_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b102_err.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 103 批（blob/data/filesystem 兜底 Worker 的 WorkerLocation 还原）：第 99/101 批只对带 `__ihui_worker_wrap=1` 查询标记的同源包装地址还原 `WorkerLocation`，blob/data/filesystem 兜底 Worker 实际加载的是包装后的新 blob URL（与页面创建的原始 blob URL 或 data URL 不同），导致 Worker 内读 `location.href`/`String(location)`/`location.pathname` 可看到包装 blob 地址，与原生 Worker 行为不一致。本批在 Worker 前置脚本识别 `location.href` 为 `blob:` 且 `__IHUI_ORIG_BASE_URL__` 与当前地址不同的兜底包装，复用第 99/101 批的 WorkerLocation 原型 getter/toString（含 this 品牌校验与 `[native code]` 伪装）把 href/origin/protocol/host/hostname/port/pathname/search/hash/toString 全部还原为原始 blob/data/filesystem URL；同源 HTTP 包装路径与未包装 worker 不受影响。真实 WebView2 隔离 fp103 复测（独立可执行标识 `com.ihui.desktop.z03` 与独立 profile，Mac Chrome/131 + de-DE + Asia/Tokyo 容器）：blob 经典/模块专用 Worker、blob 经典/模块 SharedWorker、data 经典/模块专用 Worker、data 经典/模块 SharedWorker、HTTP 专用/SharedWorker 回归与 Worker 内嵌套创建 blob Worker 共 11 项 `eqHref=true`/`eqStr=true`，`location.href`/`String(location)` 与页面原始地址逐字一致，`origin` 为页面源或 `null`（data URL）、`protocol` 为 `blob:`/`data:`/`https:`，`Object.prototype.toString.call(location)` 为 `[object WorkerLocation]`、`JSON.stringify(location)` 为 `{}`、零自有属性、getter/toString 均 `[native code]`；各 Worker 指纹仍为容器 `cpu=8/mem=16/MacIntel/de-DE/Asia/Tokyo`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp103-loc-ui.png`；基线泄漏日志 `.ihui-agent/tmp/b103_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b103_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b103_loc.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 104 批（`target="_blank"` 原生弹窗继承发起标签身份容器）：第 103 批收口后复查 `window.open`/新窗口路径发现，页面脚本 `window.open` 通道已走 `new_popup_tab` 继承父标签容器，但 WebView2 原生 `NewWindowRequested` 事件（`<a target="_blank">` 等原生弹窗）在回调里直接调用 `new_tab(&app_spawn, Some(uri))`，只按当前选中容器建标签；多容器并存时，Mac/de-DE 容器 B 里的 `target="_blank"` 会落到仍处于选中态的 Windows/en-US 容器 A，导致弹窗指纹（platform/cpu/mem/language/timezone/UA）和登录态与发起页不一致。本批抽出唯一规则 `popup_target_container_for`（优先发起标签所在容器，缺席时回落选中容器），让 `new_popup_tab` 与 `NewWindowRequested` 回调共用；原生弹窗按发起 tab_id 所在容器调用 `new_tab_in_container`，日志带 container，新增单测 `popup_target_container_inherits_opener_tab_not_active`。真实 WebView2 隔离 fp104 复测（独立可执行标识 `com.ihui.desktop.z04` 与独立 profile）：容器 B（Mac/de-DE/8核/16G/Asia/Tokyo/macos 字体）标签为可见发起页、当前选中容器 A（Windows/en-US/4核/8G/America/New_York/windows 字体）时，经停靠浏览器真实鼠标 CDP 点击 `<a target="_blank" href="/popup">`：修复后新标签容器与发起标签同为容器 B，弹窗内 `platform=MacIntel`、`cpu=8`、`mem=16`、`lang=de-DE`、`tz=Asia/Tokyo`、UA 为 Mac Chrome/131，全部与发起页一致；基线 fp103 对照日志证明旧实现弹窗落到容器 A（`POPUP_CONTAINER c2 EXPECTED c3 MATCH false`）。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp104-popup-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp104-popup-base-ui.png`、`.ihui-agent/tmp/b104_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b104_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b104_popup.mjs`。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 105 批（非 UTF-8 编码跨域样式表 local() 字体清洗）：第 97 批新增的跨域样式表响应拦截只用 `String::from_utf8` 解析响应体，遇到 GBK、Latin-1 等 ASCII 兼容非 UTF-8 编码或 UTF-16 BOM / Content-Type charset 声明时直接放行原始样式表，导致 `@font-face{src:local("Microsoft YaHei")}` 绕过清洗。真实 WebView2 基线 fp104 探针（独立可执行标识 `com.ihui.desktop.z04` 与独立 profile，macOS 字体档容器）实测跨端口样式表：`@charset "GBK"`、UTF-16LE BOM、`@charset "ISO-8859-1"` 三种非 UTF-8 编码下 DOM span 测宽均为 629.02、对 monospace 基线 461.84 差值 167.19，而合法 UTF-8 对照差值 0，证明宿主 Windows 字体仍可被识别。本批在 Rust 侧新增样式表字节级解码/回写入口 `rewrite_css_local_fonts_response`：先识别 UTF-16LE/BE BOM 与 Content-Type 的 charset（utf-16le/utf-16be/utf-16），再尝试 UTF-8；其余 ASCII 兼容非 UTF-8 编码用逐字节拉丁映射保留原始高位字节，清洗后按原编码逐字节回写，未命中隐藏字体清单时返回 None 直接放行；响应处理器把 Content-Type 传入解码器，改写后的字节经 base64 回填 Fetch.fulfillRequest。新增单测 `rewrite_css_local_fonts_handles_non_utf8_stylesheets` 覆盖 GBK、UTF-16LE BOM、UTF-16LE 无 BOM + charset、Latin-1 与合法 UTF-8 不改写。真实 WebView2 隔离 fp105 复测（独立可执行标识 `com.ihui.desktop.z05` 与独立 profile，同一 macOS 字体档容器）：utf8/gbk/utf16le/latin1 四类跨域样式表 DOM 测宽均为 461.84、差值 0，benign.css margin-left 仍为 37px 无回归。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp105-css-enc-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp105-css-enc-base-ui.png`、`.ihui-agent/tmp/b105_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b105_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b105_css_encoding.mjs`。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 106 批（切换字体档位后 HTTP 缓存绕过 local() 字体清洗）：第 105 批修复后仍存在跨文档缓存绕过：先在允许宿主字体的 windows 档位访问站点时，跨域样式表的原始响应已被浏览器 HTTP 缓存；随后把容器切到 macOS 档位，`embedded_browser_dock_container_update` 虽然补开 Fetch 响应拦截并刷新，但样式表直接由缓存供给，连网络请求/304 都不产生，响应拦截里的 local() 清洗没有机会执行。真实 WebView2 基线 fp105 探针（容器 `E2E106Css304`，跨端口 `/cache.css` 带 ETag `"v1"` 与 `Cache-Control: max-age=3600`）实测：切换前 span 629.02、monospace 基线 461.84、差值 167.19；切换后仍 629.02/167.19（宿主字体泄漏），服务端命中 1 次、304 命中 0 次，判定 FAIL。本批在 `embedded_browser_dock.rs` 新增 `dock_font_isolation_cache_cdp_calls`，通过 CDP `Network.enable` + `Network.setCacheDisabled` 在确有需屏蔽字体时关闭该标签 HTTP 缓存：新标签首次导航前的容器 CDP 调用注入该开关；已有标签的容器更新路径按最新阻断字体清单动态打开或恢复缓存（无阻断字体时恢复默认缓存策略，不拖累普通标签）；刷新强制走网络重新经过 Fetch 响应拦截并由已修复的编码解码/回写逻辑清洗。新增单测 `font_isolation_cache_cdp_calls_toggle_cache_disabled`。真实 WebView2 隔离 fp106 复测（独立可执行标识 `com.ihui.desktop.z06` 与独立 profile）：切换 macOS 档后 `/cache.css` 再次发出网络请求（hits=2、命 304=0），DOM 测宽 461.84、基线 461.84、差值 0，判定 PASS。真实修复截图 `.ihui-agent/tmp/dock-container-fp106-css-cache-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp106-css-cache-base-ui.png`、`.ihui-agent/tmp/b106_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b106_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b106_css_304.mjs`（基线）与 `.ihui-agent/tmp/e2e_fp80/probe_b106_fixcheck.mjs`（修复验收）。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 107 批（ServiceWorker CacheStorage 缓存样式表隔离与 WebView2 159 扁平会话注入）：针对第 106 批未覆盖的 ServiceWorker 拦截面，先用真实 WebView2 探针核查：① WebView2 159 上原第 74–81 批的非扁平 `Target.sendMessageToTarget` 会话注入返回 `0x80070057 参数错误`，被 `waitForDebuggerOnStart` 暂停的 ServiceWorker 一直无法放行，页面 `navigator.serviceWorker.register()` 永不返回（基线 fp106 探针 `RESULT null`、`VERDICT FAIL`，日志 `.ihui-agent/tmp/b107_fp106_live.log`）；② 对已放行的 SW 实测，当字体隔离档屏蔽宿主字体时，原链路已有 Fetch 响应拦截（以及同源 CSSOM 清洗兜底）能清洗 SW CacheStorage 返回的样式表，但为封死流式/不透明响应等边界，本批仍增加第三项 CDP `Network.setBypassServiceWorker` 显式旁路 ServiceWorker。修复：在 `embedded_browser_dock.rs` 新增基于 `ICoreWebView2_11::CallDevToolsProtocolMethodForSession` 的 `call_dock_cdp_session_method`，`Target.setAutoAttach` 与 `Target.attachToTarget` 改为 `flatten:true`；`handle_service_worker_attached` 先经扁平会话调用 `Runtime.runIfWaitingForDebugger` 放行，再 `Runtime.enable` 并循环 `Runtime.evaluate(prelude)` 直到拿到无异常回执（3s 期限），记录 prelude 指纹；`patch_container_service_workers` 的后置注入也改用扁平会话；`dock_font_isolation_cache_cdp_calls` 由 2 项扩为 3 项（`Network.enable`、`Network.setCacheDisabled`、`Network.setBypassServiceWorker`），单测断言同步更新。真实 WebView2 隔离 fp107 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：SW 启动前注入确认回执日志“已在 ServiceWorker 启动前注入容器指纹(已确认回执)”，页面 `controller=true`，两条 SW CacheStorage 样式表链接均由网络层返回（服务端日志 `main sw-cross.css network hit (ServiceWorker bypassed)`、`main sw-same.css network hit`），`LeakSW`/`LeakSame` 的 `@font-face src` 均已改写为 `local("__ihui_missing_font__")`，`span=461.84`、`base=461.84`、`diff=0`，判定 PASS；修复截图 `.ihui-agent/tmp/dock-container-fp107-sw-cache-ui.png`，验收日志 `.ihui-agent/tmp/b107_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b107_sw_cache.mjs`。新增/调整单测随 `cargo check --tests` 与 fp107 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 108 批（2026-12-25，屏幕可用区域按平台系统栏扣减）针对真实 WebView2 诊断发现的 `screen.availWidth/availHeight` 恒等于整屏宽高问题，新增 `container_screen_avail_inset`，在保持 `screen.width/height` 不变的同时，按容器平台扣减系统栏后注入 `AW/AH`：移动端 0、macOS 菜单栏 25px、Linux 面板 27px、Windows 任务栏 40px（未指定平台按宿主 Windows 口径）；同步让 `Screen.prototype`/`screen` 的 `availWidth/availHeight`、`getScreenDetails()` 的 `ScreenDetailed` 可用宽高以及 `outerWidth/outerHeight` 的屏幕可用区域上限夹取全部改用 `AW/AH`，并新增单测 `container_screen_avail_area_follows_platform_chrome` 覆盖默认 Windows、macOS、Linux、移动端与仅配置高度场景。真实 WebView2 隔离 fp108 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：macOS 容器 `900×1600` 下基线 `avail=900×1600`、`ScreenDetails={aw:900,ah:1600}` 判定 FAIL；修复后 `avail=900×1575`、`ScreenDetails={aw:900,ah:1575}`、`availHeight===height=false`、`outerHeight=992<=availHeight` 判定 PASS；基线截图 `.ihui-agent/tmp/dock-container-fp108-screen-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp108-screen-ui.png`，验收日志 `.ihui-agent/tmp/b108_screen_fix2_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b108_screen_avail.mjs`。新增/调整单测随 `cargo check --tests` 与 fp108 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 109 批（2026-12-25，移动端容器隐藏桌面专属 Window Management API）实测 Android 容器在 WebView2 宿主上仍暴露 `getScreenDetails` / `ScreenDetails` / `ScreenDetailed` / `screen.isExtended`；在屏幕脚本 `HAS_SCREEN` 分支中加入 `MOBILE` 判定：移动端容器删除 `window` 与 `Window.prototype` 上的 `getScreenDetails`、删除 `ScreenDetails`/`ScreenDetailed` 全局构造器、删除 `Screen.prototype` 与 `screen` 实例上的 `isExtended`；桌面容器继续走原单屏 `ScreenDetails` 拦截。新增单测 `mobile_screen_script_hides_desktop_window_management_api` 覆盖移动端与桌面分支。真实 WebView2 隔离 fp109 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建，修复源码不含该临时开关）：Android 容器（Linux armv8l、`800×1600`、`maxTouchPoints=5`）基线 `getScreenDetails=function` / `in window=true` / `ScreenDetails=function` / `ScreenDetailed=function` / `screen.isExtended=false` 判定 FAIL；修复后四类接口均 `typeof=undefined` 且 `in=false`、`screen.isExtended` 为 `undefined`、判定 PASS；macOS 桌面容器回归探针仍 PASS（`getScreenDetails` 可调用、`avail=900×1575`）。基线截图 `.ihui-agent/tmp/dock-container-fp109-mobile-wm-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp109-mobile-wm-ui.png`，桌面回归截图 `.ihui-agent/tmp/dock-container-fp109-desktop-regress-ui.png`，验收日志 `.ihui-agent/tmp/b109_wm_fix_live.log` 与 `.ihui-agent/tmp/b109_desktop_regress2_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b109_mobile_wm.mjs` 与 `.ihui-agent/tmp/e2e_fp80/probe_b108_screen_avail.mjs`。新增单测随 `cargo check --tests` 与 fp109 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 110 批（2026-12-25，停靠浏览器设备模拟命令补进 Tauri invoke_handler）针对 Tauri 命令登记三处不同步问题：`embedded_browser_dock_emulate` 已在 `build.rs` 命令表与 `capabilities/default.json` 放行且在 `embedded_browser_dock.rs` 实现，但 `lib.rs` 的 `generate_handler!` 漏注册，远程主页面直接 `invoke('embedded_browser_dock_emulate',{params})` 返回 `Command embedded_browser_dock_emulate not found`（此前只能绕行 `embedded_browser_agent(action:'emulate')`）；本批在 `lib.rs` 的 `embedded_browser_dock_network_conditions` 后补入 `embedded_browser_dock::embedded_browser_dock_emulate` 注册。修复后核对 `build.rs` 中 79 个 `embedded_browser_dock_*` 命令全部在 `lib.rs` 命中，缺失数为 0。真实 WebView2 隔离 fp110 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：基线 fp109 直接 invoke 报 `Command embedded_browser_dock_emulate not found` 判定 FAIL；修复后 `get→set→reset→get` 全成功，`set` 后 `innerWidth/innerHeight=412×915`、`Intl` 区域 `fr-FR`、时区 `America/New_York`、CSS 深色 `rgb(9, 9, 9)` 生效，同时 JS `matchMedia` 保持容器 `light`、`navigator.language` 保持 `de-DE`、`screen` 保持 `1440×900`；`reset` 后全部恢复容器值，17 项检查全真判定 PASS。基线截图 `.ihui-agent/tmp/dock-container-fp110-emulate-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp110-emulate-ui.png`，验收日志 `.ihui-agent/tmp/b110_emulate_base_live.log` 与 `.ihui-agent/tmp/b110_emulate_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b110_emulate_direct.mjs`。本批改动随 `cargo check --tests`（RC=0）与 fp110 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 111 批（2026-12-25，停靠视口大于配置屏幕时的有效屏幕撑开与几何一致性）解决第 108 批复测遗留的三项硬边界：① 停靠视口宽 1699 大于容器配置屏幕宽 900 时 `innerWidth>screen.width` 且 `outerWidth===innerWidth`；② `screen.orientation.type`（按屏幕宽高）与 `matchMedia`/CSS orientation（按视口宽高）不一致；③ 非整数 DPR 1.75 下 `visualViewport.width=1699.3333740234375` 与 `innerWidth=1699` 存在小数差。做法：注入脚本新增 `screenDims`/`screenAvail`/`screenOrientationType`，配置了屏幕宽高时把有效屏幕宽高动态撑到至少容纳窗口外框（宽 +16px、高 +88px）再叠加平台系统栏扣减（macOS 25px/Windows 40px/Linux 27px），`screen`/`ScreenDetails`/`outerWidth`/`outerHeight`/`matchMedia` 的 device-width/device-height/device-aspect-ratio/`screen.orientation` 全部实时读取同一口径；Rust 侧新增 `container_effective_screen_dims` 与当前停靠矩形视口线索，使 CDP `Emulation.setDeviceMetricsOverride` 的 screenWidth/screenHeight 与 JS 同源，新增 180ms 防抖 `schedule_dock_screen_cdp_sync` 在 bounds/切换标签后重下发，保证 CSS `(device-width)`/`(device-height)` 与 JS 同步，相同有效尺寸去重；`visualViewport` width/height getter 按 innerWidth/innerHeight 归一化亚像素差并沿用 `__ihuiMarkNative` 伪装原生 getter 与品牌校验。真实 WebView2 隔离 fp111（容器 E2E111Final：Mac Chrome/131、dpr 1.75、screen 900×1600、停靠视口 1699×904）基线 fp110 判 FAIL（screen 900×1600、outer 1699×992 且 outerWidth===innerWidth、orientation portrait-primary 对 matchMedia landscape=true、visualViewport 1699.333374、CSS 实际仍 900×1600），修复后判 PASS：screen 1715×1600、avail 1715×1575、outer 1715×992、orientation landscape-primary、ScreenDetails 1715×1600/1715×1575/landscape-primary、visualViewport 1699×904 且 getter 为 `[native code]`、CSS device-width/height 1715×1600 命中、九项检查全 true；同时回归第 108 批 `probe_b108_screen_avail.mjs` PASS（avail 1715×1575、outer<=avail、ScreenDetails 同步）。`cargo check --tests` RC=0。截图 `.ihui-agent/tmp/dock-container-fp111-base-ui.png` 与 `.ihui-agent/tmp/dock-container-fp111-geometry-ui.png`，验收日志 `.ihui-agent/tmp/b111_base_live.log` 与 `.ihui-agent/tmp/b111_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b111_viewport_screen.mjs`。单测新增 `container_effective_screen_dims_fit_dock_viewport` 并更新屏幕可用区/方向断言。第 112 批（2026-12-25，移动端容器按 UA 版本隐藏桌面专属 API）按真实 Android Chrome 能力表对齐手机端 API 可见性，解决配置 Android/iPhone 等移动 UA 的容器仍暴露桌面宿主 WebView2 专属 API 的问题。做法：Rust 新增 `container_ua_major_after` 与 `container_mobile_hide_desktop_apis`，桌面 UA 隐藏清单为空，移动端统一隐藏 `documentPictureInPicture`/`DocumentPictureInPicture`、`launchQueue`/`LaunchQueue`/`LaunchParams`、`queryLocalFonts`/`FontData` 及第 109 批 Window Management API `getScreenDetails`/`ScreenDetails`/`ScreenDetailed`/`screen.isExtended`；按 UA 版本保留 Android 新版本能力：File System picker 仅 Android+Chrome≥132、WebUSB 仅 Android+Chrome≥117、Web Serial 仅 Android+Chrome≥148、WebHID 仅 Android 17 及以上且 Chrome≥158，非 Android 移动端（iPhone/iPad）全部隐藏；注入脚本新增 `__ihuiMobileDesktopApiHidden` 区块，分别在 `window`/`Window.prototype` 与 `navigator`/`Navigator.prototype` 上删除目标属性并回补 undefined，同时删除 Screen 的 `isExtended`；仅移动端 UA 时 `container_fingerprint_script` 也强制注入；字体注入脚本用 `if (!__IS_MOBILE__)` 保护 `queryLocalFonts`。新增单测 `container_mobile_hides_desktop_only_apis_by_ua_version`，`cargo check --tests` RC=0。真实 WebView2 隔离 fp112 验收：Android 14 Pixel 8 Chrome/131 容器基线 fp111 判 FAIL（hideWindow=false、hideNavigator=false，泄漏 showOpenFilePicker/showSaveFilePicker/showDirectoryPicker、documentPictureInPicture/DocumentPictureInPicture、launchQueue/LaunchQueue/LaunchParams、queryLocalFonts/FontData、HID/HIDDevice/HIDConnectionEvent/HIDInputReportEvent、Serial/SerialPort 以及 navigator.hid/serial），修复后判 PASS（上述隐藏项全部 undefined/缺失，window.USB 与 navigator.usb/share/keyboard/bluetooth 保留）；Android 17 Pixel 10 Chrome/160 容器 PASS（picker/WebHID/Web Serial/WebUSB 按版本保留，PiP/LaunchQueue/queryLocalFonts/getScreenDetails 仍隐藏）；macOS Chrome/131 桌面容器回归 PASS（getScreenDetails、picker、PiP、launchQueue、queryLocalFonts、HID/Serial/USB 与 navigator.hid/serial/usb/share/keyboard 全部保留）。截图 `.ihui-agent/tmp/dock-container-fp112-base-a131-ui.png`（基线 FAIL）、`.ihui-agent/tmp/dock-container-fp112-a131-ui.png`（修复 PASS）、`.ihui-agent/tmp/dock-container-fp112-a160-ui.png`（Android 160 PASS）、`.ihui-agent/tmp/dock-container-fp112-mac-ui.png`（桌面回归 PASS），日志 `.ihui-agent/tmp/b112_base.out`、`b112_fix.out`、`b112_more.out`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b112_mobile_apis.mjs`。第 113 批（2026-12-25，移动端容器 UA-CH platform/platformVersion/model 与真实 Chrome 对齐）解决 Android 容器同时配置 `navigator.platform='Linux armv8l'` 时，客户端提示（UA-CH，User-Agent Client Hints，浏览器把平台/版本/机型以结构化字段告诉网页和请求头的机制）被 platform 字符串误判成桌面 Linux（`platform='Linux'`、`platformVersion='6.8.0'`、`model=''`、architecture=x86、请求头同为 Linux）的问题。做法：Rust 新增 `container_ua_android_version`（把 Android 主版本归一为三段如 `14.0.0`）与 `container_ua_android_model`（从 `Android <ver>; <model>` 提取机型并剥离 ` Build/...`）；`container_ua_metadata_value` 对 Android UA 优先按 UA 推导 `platform=Android`、版本、`arm` 与机型，桌面 UA 仍按 platform 覆盖；主线程注入脚本 `detect()` 增加 model 并解析 Android 版本/机型，`PLATFORM_OVERRIDE` 对 Android/iPhone/iPad 只覆盖 `navigator.platform`，保留 UA 推导的 os/ver/arch/model；Worker 模板 `osInfo` 同样优先按 Android/iPhone/iPad UA 推导，`getHighEntropyValues` 分别回填 `info.model` 与 `workerModel`；新增单测 `container_android_uach_platform_model_follows_ua_not_linux_nav_platform`，`cargo check --tests` RC=0。真实 WebView2 隔离验收（独立测试标识 `com.ihui.desktop.z08` 的 fp113z 二进制，规避并发会话占用 z07 单实例）：Android 14 Pixel 8 Chrome/131 容器基线 fp112 判 FAIL（pagePlatform/pageVersion/pageModel/headerPlatform/headerModel/headerVersion/workerPlatform/workerVersion/workerModel 均 false），修复后 fp113 判 PASS（主线程/请求头/Worker 全为 platform=Android、platformVersion=14.0.0、model=Pixel 8、architecture=arm、headers Mobile=?1）；Android 12 Redmi Note 11 Chrome/120 PASS（12.0.0/Redmi Note 11）；macOS Chrome/131 桌面回归 PASS（macOS/14.6.0/空 model/arm）。截图 `.ihui-agent/tmp/dock-container-fp113-base-a14-ui.png`（基线 FAIL）、`.ihui-agent/tmp/dock-container-fp113-base-mac-ui.png`（基线 mac PASS）、`.ihui-agent/tmp/dock-container-fp113-a14-ui.png`（修复 a14 PASS）、`.ihui-agent/tmp/dock-container-fp113-a12-ui.png`（修复 a12 PASS）、`.ihui-agent/tmp/dock-container-fp113-mac-ui.png`（修复 mac PASS），日志 `.ihui-agent/tmp/b113_base.out`、`b113_fix.out`、`b113_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b113_uach.mjs`。第 114 批（2026-12-25，停靠容器屏幕方向角与有效屏幕方向对齐）：本批以第 113 批完整停靠指纹源码为基础叠加改动，同时恢复并发主线合并覆盖掉的停靠浏览器指纹实现；真实 WebView2 全量审计发现，Android 竖屏配置（800×1600）在横屏停靠视口下有效屏幕撑开为 1537×1600 仍是 portrait-primary:0，window.orientation=0，而 CSS orientation=landscape=true；macOS 竖屏屏幕（900×1600）被停靠横屏视口撑开后同样出现 screen.orientation 与 CSS 方向互相拆穿。做法：Rust 侧 `container_effective_screen_dims` 记录是否因停靠视口大于配置屏幕而撑开，移动端容器（或已撑开的桌面容器）在视口方向与有效屏幕方向相反时交换有效宽高，桌面未撑开的小窗口保持原屏幕方向（竖屏显示器允许开横屏小窗）；JS 注入脚本 `screenDims` 按同一规则同步交换，保证 screen/ScreenDetails/CDP screenWidth/screenHeight/matchMedia device-width/device-height 与 CSS orientation 同源。注入层新增 `screenOrientationAngle`，`ScreenOrientation.prototype.angle`、`screen.orientation.angle` 与 `window.orientation` 改为 getter：移动端横屏返回 90、竖屏返回 0，桌面恒 0（均按原生 getter 形态注册）。新增单测 `container_effective_screen_dims_align_orientation_with_viewport` 并补充脚本断言，`cargo check --tests` RC=0（测试二进制仍受既有 0xc0000139 启动限制未运行）。真实 WebView2 隔离验收（独立测试标识 `com.ihui.desktop.z09` 的 fp114z 二进制）：基线 fp113z 判 FAIL（a14 screen=1537×1600、orientation=portrait-primary:0、window.orientation=0、CSS landscape=true；macPortrait 同样 FAIL；mac 1440×900 回归 PASS）；修复后 fp114z 四场景全 PASS：a14（Pixel 8、800×1600、停靠视口 1521×584）交换为 screen=1600×1537、avail=1600×1537、orientation=landscape-primary:90、window.orientation=90、CSS landscape=true/portrait=false、outer=1537×672<=avail；a14Tall（SM-X910、1600×2560）交换为 screen=2560×1600、orientation=landscape-primary:90、window.orientation=90；mac（1440×900）screen=1537×900、avail=1537×875、orientation=landscape-primary:0、window.orientation=0；macPortrait（900×1600）撑开并交换为 screen=1600×1537、avail=1600×1512、orientation=landscape-primary:0、window.orientation=0；四场景 deviceWidthMatches/deviceHeightMatches/screenCoversViewport/outerFitsAvailable/visualViewportFitsScreen 共 12 项检查全 true。截图 `.ihui-agent/tmp/dock-container-fp114-orient-base-a14-ui.png`（基线 FAIL）、`dock-container-fp114-orient-base-macPortrait-ui.png`（基线 FAIL）、`dock-container-fp114-orient-final-a14-ui.png`、`dock-container-fp114-orient-final-a14Tall-ui.png`、`dock-container-fp114-orient-final-mac-ui.png`、`dock-container-fp114-orient-final-macPortrait-ui.png`（修复 PASS），日志 `.ihui-agent/tmp/b114_orient_base.out`、`b114_orient_final.out`、`b114_orient_final_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b114_orient.mjs`。收尾边界（全量审计 `probe_b114_audit.mjs` 固化，不属于剩余待办）：WebGL/WebGPU/语音/键盘布局/存储配额等可选字段未配置时按既有设计跟随宿主（opt-in，显式配置即可覆盖）；跨域样式表 `sheet.cssRules` 受浏览器同源策略保护不可读（已由第 97/105/106 批 Fetch 响应改写与缓存旁路闭环，页面脚本读不到不构成泄漏）；测试二进制 0xc0000139 启动限制仍以 `cargo check --tests` + 真实 WebView2 探针验收；WebView2 为 Chromium 内核，无法在应用层改写 TLS/JA3 等网络栈底层特征。
  跨导航持续生效,
  清空字段或 `clear=true` 时移除旧脚本;
  保存后容器内已打开标签自动刷新一次。
  环境面板与 AI `containers operation=check_proxy` 可检测当前表单/已保存代理节点的连通性,
  返回出口 IP、归属地与延迟;前端走 Tauri 命令 `embedded_browser_dock_proxy_check`,
  检测请求本身强制走该代理并支持 HTTP/HTTPS/SOCKS5 与账号密码,不会修改已保存配置。
- 容器代理防泄漏:配了代理的容器自动追加 Chromium 启动参数
  `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`,禁止 WebRTC 走非代理 UDP,
  避免真实 IP 经 STUN 绕过代理泄漏。

## 自检与验收

单测:

```
cargo test --lib embedded_browser                   # Rust 浏览器族 37 项(含确认状态机 6 项)
pnpm -C apps/web exec vitest run src/hooks/__tests__/use-agent-control-desktop-browser.test.ts
pnpm -C apps/api exec vitest run tests/agent-control-ui.test.ts
node scripts/check-desktop-browser-actions-parity.mjs --worktree   # 三处动作面逐项一致
```

真机(真实 WebView2 + 本地测试页,无登录态依赖):

```
cargo build --features desktop-browser-selftest --bin ihui-desktop
set IHUI_DESKTOP_BROWSER_SELFTEST=1
set IHUI_DESKTOP_BROWSER_SELFTEST_OUT=D:\IHUI-Build\desktop-browser-selftest.json
set IHUI_DESKTOP_BROWSER_SELFTEST_PNG=D:\IHUI-Build\desktop-browser-selftest.png
ihui-desktop.exe
```

要连线上 API 再验一枪时,额外加 `IHUI_DESKTOP_BROWSER_SELFTEST_API=1` 与
`IHUI_DESKTOP_BROWSER_SELFTEST_API_ORIGIN=https://api.aizhs.top`;探针用主窗现成登录态,
不冒充身份、不需要手填令牌。

自检流程(2026-12-05 起 29 步;开了 `SELFTEST_API=1` 再加 1 步 api 探针):navigate → **主窗 IPC 探针** → wait_for_element → type →
click → extract_dom 校验文字 → **交收权 8 组**(handoff 后提示条可见并带 message → 点
「我已完成」回 idle → resume 回 operating → 点胶囊接管变 user_taken 且 AI click 被
`USER_TAKEOVER` 拦 → 再点胶囊交还回 operating → 后台点「同意执行」+ confirm 得
approved 且确认条可见、**中途刷新页面后条子仍要恢复** → 带 preApproved 执行成功、
第二次被 `CONFIRM_REQUIRED` 拒 → 点「我自己来」得 approved=false 且控制态 waiting_user
→ `waitSecs=5` 不点击得 `CONFIRM_TIMEOUT` 且条子收掉 → **记住 5 分钟三连**:点
「记住 5 分钟」得 approved → 第一次执行消费凭据 → 第二次执行在记住窗口内仍成功
(证明免问靠的是记住而不是漏检)→ **审计落盘**(只认自检开始后的新行:
requested/approved/consumed/remembered_hit 四类事件都得在,历史行不作数)→
screenshot 落 PNG → state
校验 URL → **失焦挂起后唤醒** → new_tab/switch_tab/close_tab/reload → 关窗后再
new_tab(验开窗)→ 收尾关窗。

这 8 组读的是真实 DOM、点的是真实按钮:只调 Rust 函数证明不了"用户屏幕上真的看得到
提示条/确认条",也证明不了哨兵回路带 per-webview 令牌能走通。

**本次实测(2026-12-05,双远端同源 + 本机真实 WebView2 + 停靠形态)**:
`ok=true`,29 步全程 20,589ms,截图 133,741 字节。本轮收口:

- `handoff` 在无可见页时先开兜底页(返回体带 `openedPage`),不再"AI 说交权了、用户屏幕上什么都没有";
- 停靠形态的子 webview 也注入交收权三块 UI(`bar_js_agent_only`),并修掉
  `handle_sentinel` 见不到独立窗就 `return` 的老账 —— 旧实现里 dock 用户点胶囊、
  点「我已完成」、点「同意执行」全部石沉大海,AI 侧一直等状态变;
- 敏感动作页内确认条 + 一次性批准凭据(动作+目标指纹、120 秒、消费即作废)。

| 步骤 | 结果 | 耗时 |
|---|---|---|
| navigate / ipc_probe | ok | 1,107 / 617ms |
| wait_for_element / type / click / extract_dom | ok | 0 / 4 / 6 / 2ms |
| handoff(提示条可见且带 message) | ok | 0ms |
| user_done(点「我已完成」→ idle) | ok | 911ms |
| resume(→ operating) | ok | 0ms |
| user_takeover(点胶囊 → user_taken) | ok | 903ms |
| **ai_blocked_by_takeover** | `USER_TAKEOVER`(预期被拦) | 903ms |
| user_release(再点胶囊 → operating) | ok | 917ms |
| confirm_approved(点「同意执行」→ approved;含刷新页面后条子恢复) | ok | 2,766ms |
| click_after_confirm(带 preApproved 执行成功) | ok | 290ms |
| **confirm_single_use** | `CONFIRM_REQUIRED`(预期一次性) | 290ms |
| **confirm_rejected**(点「我自己来」) | `CONFIRM_REJECTED` + waiting_user | 976ms |
| **confirm_timeout**(`waitSecs=5` 不点击) | `CONFIRM_TIMEOUT` + 条子收掉 | 5,319ms |
| confirm_remembered(点「记住 5 分钟」→ approved) | ok | 976ms |
| remember_first_click(第一次执行消费凭据) | ok | 1,217ms |
| remember_second_click(窗口内第二次仍放行) | ok | 1,219ms |
| audit_log(自检基线后的新行含 requested/approved/consumed/remembered_hit) | ok | 4ms |
| screenshot / state | ok | 916 / 0ms |
| suspend_resume | ok | 1,215ms |
| new_tab / switch_tab / close_tab / reload | ok | 723 / 21 / 0 / 0ms |
| new_tab after closed | ok | 601ms |

证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-05.json` 与同名
`.png`(133,741 字节)。四行 `ok=false` 是**否定断言**:被接管时 AI 点击必须回
`USER_TAKEOVER`、同一份同意第二次必须回 `CONFIRM_REQUIRED`、用户拒绝必须回
`CONFIRM_REJECTED`、`waitSecs=5` 无人点击必须回 `CONFIRM_TIMEOUT` —— 它们失败才说明拦截生效。
`remember_second_click` 能成功,靠的是「记住 5 分钟」窗口而不是漏检(一次性凭据在第一次
就已被消费)。

同轮补跑 `api_chain_probe` 时,本机主窗没有有效登录态,`GET /status` 返回 401。
按"端到端自检不冒充身份"原则如实失败,未纳入本次绿证;该链路的 2026-12-01 绿证
仍然有效,登录态恢复后用同一命令可复跑。

**历史实测(2026-11-30 最终版,双远端同源提交 + 本机真实 WebView2)**:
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
   2026-12-05 起还有第二条注入点:停靠形态的子 webview(`embedded_browser_dock.rs`)
   也要注入 `bar_js_agent_only`(只挂交收权胶囊/提示条/确认条),否则默认形态里
   AI 交权、要确认时页面上没有任何可见 UI。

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
`desktopBrowserActions≥19`,再发一条 `category='desktop_browser'` 的 `state`,
断言回执 `success=true` 且 `executedBy='desktop'`。
生产主域走 EdgeOne 时 Bearer 头会被边缘折叠,复验可加
`IHUI_DESKTOP_BROWSER_SELFTEST_API_ORIGIN=https://api.aizhs.top`,让探针直连同一
绿色 API 实例;自检内部还会等 10 秒让 WebSocket 握手落定,避免“有端点、无连接”的假超时。

> 2026-11-30 本机实测:该探针在**生产前端未发布**时如实报
> `desktopBrowserActions=0` 而失败 —— 这是发布边界,不是代码缺陷。
> 2026-12-01 生产 web/api 上线后重跑,已拿到 `success=true`、`executedBy=desktop` 的绿证。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
