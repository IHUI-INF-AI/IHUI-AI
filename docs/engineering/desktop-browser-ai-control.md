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
桥 → WebSocket 派发 → api → ai-service 工具 `desktop_browser`。截至 2026-12-27 共 **65 个动作**:
基础 19 个(state/navigate/click/type/读 DOM/滚动/等元素/截图/标签页/前进后退刷新/交收权/页内确认),
加 2026-12-21/22 补齐的 46 个(语义快照与句柄、悬停/按键/下拉/表单/上传/拖拽、等待与网络日志/HAR、
弹窗策略、跨域 iframe、选区/高亮/剪贴板、样式检查/整页体检、存储/书签历史/请求规则、
下载/权限/扩展/设备模拟、会话导出导入、网页转 Markdown、录制回放工作流[支持失败重试与定时触发])。

## 三条浏览器线,不得混用

| 线 | 浏览器 | 登录态 | AI 工具 | 执行机制 |
|---|---|---|---|---|
| Browser Hub | 服务端 Chromium(工作区面板) | 服务端 profile | `browser_*` 带 `session_id` | Playwright + CDP 画面流 |
| 扩展 | 用户日常 Chrome | Chrome 自己的 | `browser_*`(12 个分工具) | content script |
| **内置浏览器** | App 自己的 WebView2 窗口 | **用户在这个窗口里登的** | `desktop_browser`(单工具 65 动作) | WebView2 `ExecuteScript` |

选错的典型症状:

- 扩展没装/没连上,模型调 `browser_*` 得到 `TARGET_NOT_CONNECTED`,而用户要操作的
  恰恰是内置浏览器里的已登录页面 → 应该用 `desktop_browser`。
- 用户说"工作区那个浏览器"(有画面流/会话 id)→ 那是 Browser Hub,不是本通路。

## 协议契约(四处逐项一致)

动作 65 个(2026-12-03 增 `control/handoff/resume` 三枚交收权动作;2026-12-05 增 `confirm`;
2026-12-21/22 增 46 个):

- 导航与标签(12):`state / navigate / new_tab / switch_tab / close_tab / back / forward / reload / home / tabs / containers / history`
- 页面交互(13):`click / type / hover / press_key / select_option / get_attribute / fill_form / scroll / drag / upload_file / wait_for_element / wait_for / wait_for_response`
- 观测提取(12):`snapshot / extract_dom / extract_data / page_source / page_markdown / screenshot / console_messages / network_requests / network_har / frames / inspect / audit`
- 会话调试(19):`dialog / storage / session / library / permissions / clear_data / request_rules / selection / highlight / clipboard / zoom / find / reader / translate / site_mode / network / emulate / downloads / wait_for_download`
- 工具系统(9):`print / print_pdf / save_page / extensions / workflow / control / handoff / resume / confirm`

同步点:

1. Rust `apps/desktop/src-tauri/src/embedded_browser_agent.rs` · `AGENT_ACTIONS`
2. Web `apps/web/src/hooks/use-agent-control.ts` · `DESKTOP_BROWSER_ACTIONS`
3. AI `apps/ai-service/app/services/mcp_server.py` · `_DESKTOP_BROWSER_ACTIONS`
4. 类型 `packages/types/src/agent-control.ts` · `DesktopBrowserActionType`

2026-12-27 实测:`node scripts/check-desktop-browser-actions-parity.mjs --worktree` 三处
(Rust / Web / ai-service)65/65/65 逐项一致;`packages/types` 的 `DesktopBrowserActionType`
联合类型同轮比对同为 65 项、与 Rust `AGENT_ACTIONS` 无差集。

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

### 2026-12-21/22 新增动作(46 个,速查)

| 组 | 动作 | 关键参数与行为 |
|---|---|---|
| 观测 | snapshot | 语义化快照 `rows[{handle,role,name,text,value,...}]`;`ref` 参数即 `handle`,后续动作可直接传 `ref`。跨域 iframe 检测到 `counts.crossOriginFrames` 时带提示,需用 `frames` 取 frameId |
| | extract_data | `modes`:tables / links / forms / meta / jsonld / outline / article / all;可限 `selector` 与各项预算 |
| | page_source / page_markdown | 源码可 `saveTo`;Markdown 支持 `mode=article/full`、`maxChars`、`saveTo` |
| | console_messages / network_requests / network_har | 页面 console 与请求观测;HAR 1.2 可脱敏、可 `saveTo` 写文件 |
| | inspect / audit | 指定元素 `props` 样式/布局/对比度检查;整页体检(无障碍/SEO/性能等分类可筛) |
| | frames / history | 列出全部框架与 frameId(标 `crossOrigin`);最近动作时间线(最多 60 条)+ 控制态 |
| 交互 | hover / press_key / drag | 走 CDP 真实鼠标/键盘;`drag` 支持 `fromSelector`、`fromX/fromY` 起点,`toSelector/toRef/toX/toY`、`steps`;起止点分属不同框架时用 `toFrameId`/`toFrame`(或 `to.frameId`)指定终点框架,跨框架拖拽先走 CDP 鼠标拖拽,未送达时用 CDP `Input.dispatchDragEvent` 补发可信 `drop`(`isTrusted=true`),仍失败才降级合成 `drop`(见"已知边界") |
| | select_option / fill_form | 下拉按 `value/text/optionLabel/index`;`fill_form` 批量 `fields`,支持 `dryRun`、`stopOnError` |
| | get_attribute / upload_file | 批量 `attributes`(默认 id/class/type/aria-label 等);`upload_file` 把本地文件写入 `input[type=file]` 并触发 change |
| | wait_for / wait_for_response | 等 selector/ref/文本/URL/readyState/`networkIdle`(跨域 iframe 内也可用;顶层未指定 `frameId` 时聚合所有已挂载子框架的网络空闲);等响应支持 `urlContains/urlRegex/method/status` 与 `kind`(fetch/xhr 等) |
| | dialog | `choice`(一次性 accept/dismiss)、`defaultChoice`、`promptText`、`reset`;页内弹窗引擎同步裁决,不阻塞页面 |
| 存储会话 | storage / session | local/session/cookie 读写清;`session` 导出/导入站点登录态(凭据只写文件,不回传模型) |
| | library / request_rules | 书签/历史查询管理;自定义请求规则(block/allow/mock/redirect) |
| | permissions / clear_data | 站点权限 list/set/clear/decide；`list` 同时返回 `pending:[{id,origin,kind}]` 待处理请求，AI 可直接拿 id 调 `decide`（allow-once/always/deny）；清站点/源/自动填充数据 |
| | selection / highlight / clipboard | 选区 read/select/select_all/clear/copy;页面标注 show/list/clear;剪贴板 read/write/clear(`read` 需开启 `computer_control`) |
| 浏览器 | zoom / find / reader / translate | 缩放、页内查找、阅读模式、翻译(仅右侧停靠浏览器可用) |
| | print / print_pdf / save_page | 打印、导出 PDF(`path/landscape/printBackground/scale/overwrite`)、存 `.mhtml/.html` |
| | downloads / wait_for_download | 下载列表与暂停/恢复/取消/打开/定位;等待下载完成(主形态为右侧停靠浏览器,独立窗遗留降级路径亦已接入同一套下载接管与记录) |
| | extensions / site_mode / network | 本地未打包扩展安装/启停/删除/打开 popup/options;移动版切换;离线/延迟/限速 |
| | emulate | 设备与环境模拟(视口宽高/DPR/mobile、深浅色/减弱动效/强制配色/高对比度、时区、语言与 Accept-Language、地理位置);停靠浏览器为主,独立窗遗留降级路径复用同一套校验/下发并按 webview 单独记状态 |
| 工具 | workflow | 录制/回放/status/list/get/delete/update/schedule;上限 50 条工作流、每条 200 步 |

#### 工作流失败重试与定时触发(2026-12-27 补)

- `workflow operation=run`:步骤失败按重试策略重试,回放结果每步带 `attempts`;
  优先级:步骤级 `retries/retryDelayMs` > 工作流 `retry.maxRetries/retryDelayMs` >
  run 参数的 `maxRetries/retries/retryDelayMs`;默认 0 次 / 300ms,夹紧 5 次 / 5000ms;
  重试用尽仍失败按 `stopOnError` 收尾,动作审计只在最终结果记一次。
- `workflow operation=update`:改 `newName/description/retry/schedule`(不允许改 steps;
  找不到回 `WORKFLOW_NOT_FOUND`,校验失败 `PARAM_INVALID`,保存失败 `WORKFLOW_SAVE_FAILED`)。
- `workflow operation=schedule`:接受 `schedule` 对象或平铺 `everySecs/enabled/vars/runNow`,
  `schedule=null` 关闭;周期 30 秒..7 天;保留未来的 `nextRunAt`。
- 调度器:`lib.rs` setup 注册 `embedded_browser_workflows::spawn_scheduler`,每 20 秒轮询到期任务,
  推进 `nextRunAt`/记录 `lastRunAt`,经 `embedded_browser_agent(app,"workflow",{"operation":"run","id","vars"})`
  执行,并回写 `lastOk/lastError`;定时配置随工作流落 `ai-browser-workflows.json`。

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

- 页面动作只作用于**当前活动标签**(click/type 等不接受 tabId;操作别的标签先 `switch_tab`)。
- 跨域 iframe(2026-12-21 起支持):先用 `frames` 拿 frameId,再在该框架内
  snapshot/click/type/hover/select_option/get_attribute/wait_for/wait_for_element/
  extract_dom/scroll/screenshot/upload_file/drag/press_key;`snapshot` 返回的 ref 也可直接用。
  自检已实测跨域 iframe 内点击(2026-12-27)。跨域 iframe 内 `screenshot {frameId, fullPage:true}`
  整页截图(2026-12-27 P4 起支持):WebView2 不会把跨域 iframe 暴露成独立 CDP 目标,
  所以按目标框架自身视口逐块滚动,顶层走 CDP `Page.captureScreenshot` 抓合成后的画面,再由
  Rust 侧按设备像素裁剪拼接成 PNG。返回 `source:"cdp-frame-tiles"`、`width/height`(逻辑 CSS)、
  `pixelWidth/pixelHeight`、`frameContent{width,height,viewportWidth,viewportHeight}`、
  `tiles{columns,rows,count}`、`truncated`、`frameId/frameUrl/frameOffset`;长宽上限与顶层整页
  相同(`4000×16000`),需要的分块超过 256 直接报错;捕获期间临时隐藏框架滚动条并固定
  `scroll-behavior:auto`,结束恢复样式与原滚动位置。目标框架在捕获期间被导航或销毁会失败,
  需重新 `frames` 取 frameId。
- 跨域 iframe `networkIdle`(2026-12-27 起支持):在 iframe 内直接用 `wait_for {frameId, networkIdle:true}`
  等待该框架自身请求清零;顶层 `wait_for {networkIdle:true}` 未指定 `frameId` 时会逐帧探测并把结果
  记在返回的 `framesNetworkIdle`(探测失败的框架标 `skipped`,不阻塞顶层判定)。
- 跨框架拖拽(2026-12-27 P5 起支持可信投放):`drag` 的起止点可分别位于顶层与跨域 iframe
  (或两个不同框架),终点用 `toFrameId`/`toFrame` 指定。先分别在各自框架内测起点/终点坐标并
  折算框架偏移,再发 CDP 真实拖拽;随后探测目标框架 `dropState`(页内 `window` 捕获监听记录
  600ms 内 `received`/`trusted`)。目标框架没收到真实 `drop` 时,用 CDP `Input.dispatchDragEvent`
  在顶层视口坐标补发 `dragEnter`/`dragOver`/`drop`,由 Chromium 按坐标路由进跨域 iframe
  (WebView2 不把 iframe 暴露成独立 CDP 目标,真机实测同一页面会话即可送达子框架),事件
  `isTrusted=true`、目标页 `drop` 回调与 `e.isTrusted` 校验都能通过。派发期间短暂调用
  `set_busy(true/false)` 放行 AI 操作锁罩(锁罩 `pointer-events:auto` 时会截走可信拖拽,
  这是 P5 排查确认的根因),与 `click`/`press_key` 共用同一纪律。返回 `trustedDrop`、
  `trustedDropMethod`(`cdp-dispatchDragEvent` / `cdp-mouse-drag` / `js-synthetic` / `none`)
  与 `syntheticDrop`;只有 CDP 补发仍未收到时才回退 `DragEvent`+`DataTransfer` 合成 `drop`
  (`isTrusted=false`;若目标 600ms 内已收到原生 `drop` 会自动跳过,返回 `syntheticDrop.skipped=true`
  与 `reason:"native-drop-received"`)。
- 点击默认走 CDP 真实鼠标事件(`Input.dispatchMouseEvent`,`isTrusted=true`),CDP 失败才回落
  JS 合成点击;强校验真实指针的站点(如部分滑块/签名控件)仍可能拒,此时退回整机键鼠
  `computer_mouse_click`(需开启 computer_control)。
- **AI 操作锁罩不判遮挡(2026-12-27 真机自检发现并修复)**:`operating` 期间锁罩
  `__ihui_agent_shield` 为 `pointer-events:auto`,发送鼠标键前才 `set_busy` 放行;此前
  `prepare` 命中检测把锁罩当成遮挡层,页面按钮全被误报 `ELEMENT_OCCLUDED`。现在
  `ihui-agent-tools.js` 的 `prepare` 用 `elementsFromPoint` 跳过 `__ihui_agent_shield` /
  `__ihui_agent_cursor` 再判遮挡。
- **独立窗 vs 右侧停靠**:2026-12-20 起独立浏览器窗口(`open_popout_window`)已永久禁用,
  AI 操作的主形态与唯一用户入口是右侧停靠浏览器。2026-12-27 起 `emulate` 与
  `wait_for_download` 在独立窗遗留降级分支也已补齐(复用停靠的模拟字段校验/CDP 下发与
  下载接管器;独立窗按 webview label 记模拟状态,关标签/关窗/会话复位时清理),但独立窗
  已无用户入口,真机自检实际跑在右侧停靠浏览器形态。
  `zoom/find/reader/translate/print/print_pdf/page_source/save_page/downloads/permissions/
  clear_data/extensions/site_mode/network` 仅停靠浏览器实现,独立窗遗留分支未做对等(已无入口)。
- `clipboard operation=read` 需要开启 `computer_control`(默认关),未开启返回
  `COMPUTER_CONTROL_REQUIRED`;不提供 raw eval(固定脚本模板)。P6 实测默认权限拦截与空文本
  写入参数拒绝;P7 真机自检进一步覆盖真实系统剪贴板闭环:先 snapshot 备份当前剪贴板(本次为
  图片 211,588 字节),临时开启 `computer_control` 后 write → read → clear → 清空后 read,
  再 restore 还原图片并通过 `restore_verify` 校验与备份一致,随后关闭 `computer_control`,
  再次 read 被 `COMPUTER_CONTROL_REQUIRED` 拦截。自检全程不覆盖用户原始剪贴板内容。
- `print` 动作会拉起 WebView2 原生打印界面(`ShowPrintUI`,浏览器预览模式):P7 真机自检实测
  调用返回 `ok:true`,调用后出现新的可见 `Chrome_RenderWidgetHostHWND` 子窗口承载预览
  (`Chrome Legacy Window`),预览打开期间页面 JS 仍可响应;自检只对该新预览子窗口发送受控
  `WM_CLOSE`,不误关主窗/页面渲染窗,关闭后自检页仍可操作。`ShowPrintUI` 已成功调度后不再
  超时回退 `window.print()`,避免关闭预览后二次弹窗;无界面导出由 `print_pdf` 承担(P6 真机
  已验证生成 `%PDF-` 文件)。
- `translate` 在线翻译调用免费 MyMemory 接口,受外网连通与每日免费配额影响;P6 自检在纯中文
  页面走真实动作链路返回 `state:"noop"`,不消耗外网配额;P7 真机自检已用英文页 `Hello world`
  实测在线翻译为「您好，世界！」(`state:"translated"`,约 4 秒)并 restore 恢复原文。
- 多身份容器 `select` / `update`(locale/timezone/cpuCores 等)与 `check_proxy` 已纳入 P7
  真机自检:update 后重读列表确认持久化、select 在 c1/default 间切换并清理;`check_proxy`
  未配置代理返回 `PROXY_NOT_CONFIGURED`,指向本地 407 假代理返回 `PROXY_CHECK_FAILED`。
- 下载接管进度与控制(2026-12-27 P8 真机修复):WebView2 下载 COM 对象有线程亲和,只能在创建它的
  UI 线程调用;此前 AI worker 线程直接调用 pause/resume/cancel 报 `0x802A000C`,进度读取异常被
  静默吞掉导致 `received` 恒为 0。现在 `embedded_browser_dock_downloads` 与
  `embedded_browser_dock_download_action` 为异步命令,经 `app.run_on_main_thread` 投递主线程执行
  COM 控制/进度刷新并等待结果。P8 真机自检已实测 pause 停增长 → resume 继续增长 → cancel →
  clear 删除部分文件。P9 起 `downloads open/reveal` 会先校验文件存在且路径非空，不存在或空路径
  直接拒绝而不拉起资源管理器；P9 真机自检覆盖这两条拒绝路径。P10 真机自检用真实文件调用
  `downloads reveal`，确认新拉起唯一标题的 `CabinetWClass` 资源管理器窗口并受控 `WM_CLOSE`
  关闭、无残留窗口；P11 真机自检用唯一 PNG 文件调用 `downloads open`，确认本机默认关联的 WPS 图片
  新窗口（标题含唯一文件名）并受控关闭、无残留窗口/进程/临时目录。`downloads open` 的真实应用窗口
  取决于宿主系统文件关联，本机自检以 `.png` 关联为落点；无关联的 `.txt` 会弹“选取应用”对话框。
- 权限待处理请求(2026-12-27 P9 真机闭环):`permissions operation=list` 新增返回 `pending` 数组
  (`id/origin/kind`)；页面真实触发权限请求时默认拒绝本次并把请求记入待处理清单，AI 可凭 id
  调用 `permissions operation=decide`。`decide` 先校验 decision 合法再消费待处理请求，非法值
  返回 `不支持的权限选择` 且不丢失待处理项。P9 真机自检用页面真实 `navigator.geolocation`
  走通三条路径:`allow-once` 仅本次会话放行并真实重载页面、`navigator.permissions.query` 报
  `granted`；`always` 持久写入站点记录(`sites` 可读)并重载；`deny` 持久拒绝且页面权限状态报
  `denied`;三条路径的 pending 全部被消费，最后 `clear` 恢复默认。
- 工作流上限 50 条、每条 200 步;定时最小周期 30 秒,重试最多 5 次 / 间隔 5000ms。
- `type` 对 React 受控组件先清 `_valueTracker` 记账(2026-12-04):只走原型 setter
  会让 DOM 值变了而 React 认为"没变",`onChange` 不触发 —— 表现为「填进去了,提交时
  是空的」。清 tracker 只改 React 内部记账、不动 DOM,是社区标准做法。
- 截图默认走 WebView2 内部抓帧(`CapturePreview`,窗口在后台/被遮挡/最小化都能拿到正确
  画面,不打断用户);只有内部抓帧失败时才回落屏幕抓取,那一张会 show+focus。顶层整页截图走
  CDP `Page.captureScreenshot`(`captureBeyondViewport`);跨域 iframe 整页截图走上述分块滚动拼接
  (`cdp-frame-tiles`),不走 `CapturePreview`。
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
  DeviceMotionEvent / DeviceOrientationEvent 等构造器,拦截 devicemotion / deviceorientation 事件与对应权限查询;配置网络类型后通过同一脚本覆盖 `navigator.connection`(effectiveType / rtt / downlink / saveData,按 4G / 3G / 2G / Slow 2G 预设并同步修改原型链,不实际限速网络,限速仍走页面环境模拟的 network 动作);停靠标签在所有容器配置之前都注入公共宿主桥接隐藏脚本,在页面脚本执行前清理 `window.chrome.webview` 并尽力清理可配置的 `__TAURI_INTERNALS__`、`window.__TAURI__` 与 `window.isTauri`,内部弹窗/右键菜单/opener 代理改走私有事件通道回传 WebMessage,避免第三方网页通过 WebView2 宿主对象识别桌面宿主;配置系统字体列表后通过同一脚本覆盖 `window.queryLocalFonts` 返回对应档位的字体清单并同步 `FontFaceSet.prototype.check`,并在 Canvas 2D/OffscreenCanvas 2D 的 `font` 设置器把白名单外的字体族统一回落到该档位默认字体(macOS 档 Helvetica、Windows/最小档 Arial),让 `measureText` 与绘制无法探测白名单外系统字体;配置语音合成列表后在同一脚本覆盖 `speechSynthesis.getVoices`/`SpeechSynthesis.prototype.getVoices` 返回对应档位的合成语音清单(静默档返回空列表);配置 WebGPU 适配器档位后通过主页面与 Worker 共用同一份补丁模板重写 `GPUAdapter.prototype.info`(返回对应 vendor/architecture/device/description 的 GPUAdapterInfo,并兼容旧版 requestAdapterInfo),并在宿主 `requestAdapter` 返回 null/失败或缺少 `navigator.gpu` 时回退合成 GPUAdapter/GPU 对象(含 features/limits/requestDevice),同时在 `GPUAdapter.prototype` 包装 `features` 与 `limits` getter,并在 `requestAdapter` 返回的原生/合成适配器上覆写 `features`/`limits`,统一按档位返回 WebGPU 特性白名单(depth-clip-control、depth32float-stencil8、texture-compression-bc、timestamp-query、indirect-first-instance、shader-f16、rg11b10ufloat-renderable、bgra8unorm-storage)与能力上限(maxTextureDimension1D/2D 16384、maxTextureDimension3D 8192、maxComputeWorkgroupStorageSize 32768、maxComputeInvocationsPerWorkgroup 1024、maxComputeWorkgroupSizeX/Y 1024、maxStorageBufferBindingSize 134217728、maxBufferSize 268435456),并在 `GPUDevice.prototype` 同步包装 `features`/`limits` getter 及适配器 `requestDevice` 返回设备上覆写 `features`/`limits`,让 `requestDevice()` 得到的设备与适配器能力声明一致,并在经典/module/父/嵌套 Worker 中同步包装 `navigator.gpu.requestAdapter` 与 `GPUAdapter`/`GPUDevice` 能力(getter 与 `info/requestAdapterInfo`,禁用档位隐藏 `navigator.gpu`),清空配置后恢复宿主;配置 WebGL 厂商/渲染器后,同一脚本同步重写 `WebGLRenderingContext` / `WebGL2RenderingContext` 的 `getParameter` 硬件能力(`MAX_TEXTURE_SIZE` / `MAX_CUBE_MAP_TEXTURE_SIZE` / `MAX_RENDERBUFFER_SIZE`、`MAX_VIEWPORT_DIMS`、纹理单元、属性/Uniform/Varying 上限、`ALIASED_LINE_WIDTH_RANGE` / `ALIASED_POINT_SIZE_RANGE` 等)按渲染器关键字推导 NVIDIA/AMD/Intel 桌面档、Apple/Metal 档与 SwiftShader 软件档,并在宿主支持对应扩展或 WebGL2 时补齐各向异性过滤与 `MAX_SAMPLES`,同时在 `WebGLRenderingContext` / `WebGL2RenderingContext` 原型包装 `getSupportedExtensions` 与 `getExtension` 按标准 Chromium 扩展白名单过滤扩展列表并隐藏 `WEBGL_debug_shaders`(执行层保留 `WEBGL_debug_renderer_info`),包装 `getShaderPrecisionFormat` 统一返回顶点/片元着色器的浮点与整数精度档位(HIGH_FLOAT 127/127/23、MEDIUM_FLOAT 15/15/10、HIGH_INT 31/31/0 等),清空配置后恢复宿主;开启文字测宽保护后在同一脚本包装 `CanvasRenderingContext2D.prototype.measureText` 与 `OffscreenCanvasRenderingContext2D.prototype.measureText`,按容器种子、字体与文本对 `width` 与各 bounding box 指标做 ±0.06px 内稳定亚像素扰动;配置键盘布局后在同一脚本覆盖 `Keyboard.prototype.getLayoutMap`/`navigator.keyboard.getLayoutMap` 返回对应布局的按键映射;配置颜色方案、动态效果、对比度、减少透明度、强制颜色或反色显示偏好后在同一脚本的 `matchMedia` 包装中按容器配置求值 `prefers-color-scheme`、`prefers-reduced-motion`、`prefers-contrast`、`prefers-reduced-transparency`、`forced-colors`、`inverted-colors`,与屏幕/触摸媒体查询共用同一合成 MediaQueryList 实现;配置音频采样率后在同一脚本包装 AudioContext / OfflineAudioContext 构造器强制使用配置采样率,并重写 BaseAudioContext.prototype.sampleRate、AudioBuffer.prototype.sampleRate、BaseAudioContext.prototype.baseLatency 与 AudioContext.prototype.outputLatency;配置媒体编解码档位后在同一脚本包装 HTMLMediaElement.prototype.canPlayType、MediaSource.isTypeSupported、MediaRecorder.isTypeSupported、navigator.mediaCapabilities.decodingInfo/encodingInfo 与 WebCodecs 四个构造器的 isConfigSupported、RTCRtpSender/RTCRtpReceiver.getCapabilities 的编解码清单及 ImageDecoder.isTypeSupported,按档位统一返回对应编解码支持结果;配置存储配额后在同一脚本包装 StorageManager.prototype.estimate,把返回 Promise 的 quota 改为配置字节数并保留原生用量(超限时收口到 1%);配置通知权限后在同一脚本覆盖 `Notification.permission`、`Notification.requestPermission()` 与 `Permissions.prototype.query('notifications')` 返回的状态;配置摄像头、麦克风或剪贴板权限后在同一脚本按权限名覆盖 `Permissions.prototype.query` 返回的状态(剪贴板同时作用于 `clipboard-read` 与 `clipboard-write`);配置摄像头/麦克风数量或对应权限后在同一脚本包装 `MediaDevices.prototype.getUserMedia`:拒绝权限时返回 `NotAllowedError`,数量为 0 时返回 `NotFoundError`,允许且数量大于 0 时返回 Canvas 合成的 640×480 视频轨与 WebAudio 合成的静音音轨(轨道 `getSettings().deviceId` 与 `enumerateDevices` 的合成设备 ID 一致),不触碰宿主真实硬件;配置局域网 IP 后包装 `RTCPeerConnection` 构造器,改写 ICE host 候选与 SDP/本地描述/getStats 本地候选中的 IP;配置 WebRTC 公网 IP 后在同一脚本改写 srflx/prflx 候选、SDP/本地描述/getStats 本地候选,并把候选行的 raddr 关联地址改写为局域网 IP;开启硬件加速禁用时在 WebView2 启动参数追加 `--disable-gpu` 等开关让该容器走软件渲染;注入层改写或包装的函数统一登记原生名,主页面全帧与 Worker 前置引导脚本中的 `Function.prototype.toString.call(fn)` 与 `fn.toString()` 返回 `function <name>() { [native code] }`(构造器/方法/getter 名与原生接口一致,安装阶段恢复 `Object.defineProperty`,页面自定义函数仍返回原始源码),避免站点通过函数源码对比识别环境伪造;同一注入脚本开头提前清理自动化特征:`navigator.webdriver` 在 `Navigator.prototype` 上归一为 `false`(保持原型 getter 且经原生名伪装返回 `function get webdriver() { [native code] }`),同时清理 `cdc_*`/`$cdc_*`/`__webdriver*`/`__selenium*`/`__fxdriver*`/`__playwright*`/`__puppeteer*`/`callSelenium`/`_phantom`/`__nightmare`/`domAutomation*` 等常见自动化注入全局变量,Worker 前置引导脚本同步把 `WorkerNavigator.webdriver` 归一为 `false`;配置任一屏幕字段时 `matchMedia` 同时归一 `display-mode`(恒为 `browser`,standalone/minimal-ui/fullscreen/window-controls-overlay 均为否)、`update: fast` 与 `scripting: enabled`,并保持完整 MediaQueryList 接口,清空配置后恢复宿主;同一注入脚本按 Chromium UA 补齐桌面 Chrome 宿主对象:`window.chrome` 保留 `app`(含 InstallState/RunningState/isInstalled/getDetails/getIsInstalled)并统一重建 `csi`/`loadTimes`(返回标准加载计时字段,覆盖 WebView2 原生匿名/不完整实现)与 `runtime`(含 OnInstalledReason/PlatformArch/PlatformOs/getManifest/getURL/connect/sendMessage),方法全部经原生名伪装返回 `{ [native code] }`,同时保持 `chrome.webview` 不可见;非 Chromium UA 跳过该补齐(仍由品牌补丁删除 `window.chrome`);容器配置语言时还会把同一 locale 推导的 `--lang=<locale>` 与 `--accept-lang=<locale>,<主语言>` 写入该容器 WebView2 进程启动参数(并去重基础参数中的旧语言开关),使跨进程 OOPIF 内嵌 Worker 等不经过顶层 CDP locale 与请求拦截的请求也使用一致的初始 `Accept-Language`,清空语言配置后不再附加;容器内关闭站点隔离(IsolateOrigins/site-per-process 与 --disable-site-isolation-trials)让跨域子帧与顶层同进程并经过同一请求拦截,请求拦截层按容器有效 UA/平台重写 User-Agent 与低熵 Sec-CH-UA/Mobile/Platform、站点 Accept-CH 协商后覆盖高熵 Sec-CH-UA-* 头,非 Chromium UA 移除全部宿主 Client Hints,同时把 Not_A Brand 的版本号统一为 24/24.0.0.0(页面注入 fullVersionList 同口径);配置系统字体档位时还会同步包装 FontFace 构造器(按档位把 local() 字体源改写为可用的档位内替代或缺失字体,档位外字体加载统一失败)与 document.fonts.load(档位内返回可用 FontFace、档位外返回空数组),并让 document.fonts.check 支持无引号/通用族字体判定,使 queryLocalFonts、fonts.check、fonts.load 与 FontFace(local()) 四条字体检测路径口径一致。第 60 批补齐 navigator.userAgentData 的原生对象一致性：Chromium UA 下保留原生 NavigatorUAData 实例/原型链/toStringTag 与冻结的 brands 数组，向 NavigatorUAData.prototype（含 WorkerNavigator 对应的 NavigatorUAData 原型）打补丁覆盖 brands/mobile/platform/getHighEntropyValues/toJSON，方法保持 [native code] 伪装与参数类型校验（无参或非序列抛 TypeError），主页面与 Dedicated Worker 都返回一致的 brands、高熵 fullVersionList（Not_A Brand 24.0.0.0）、平台版本/架构/位数/表单因子，且不再向 navigator/WorkerNavigator 实例挂自有属性；非 Chromium UA 下同时删除或隐藏 window/self.NavigatorUAData 与 navigator.prototype.userAgentData，使接口全局与实例属性彻底不可见。第 61 批收口导航器属性的原型层：Worker 预置脚本的 hardwareConcurrency/deviceMemory/webdriver/userAgent/appVersion/platform/language/languages/connection/userAgentData 等全部先定义到 WorkerNavigator.prototype，仅在原型定义失败或读取不一致时才回退实例自有属性；主页面语言指纹的 language/languages、禁用传感器时的 usb/bluetooth/hid/serial/getGamepads/requestMIDIAccess 与 connection 同样不再无条件挂到 navigator 实例，connection 的属性定义到 NetworkInformation.prototype（Worker 内同样处理），消除页面用 Object.hasOwnProperty(navigator, …) 直接识破伪造环境的特征。第 62 批把语音合成列表对象收口到原型形态：speechSynthesis.getVoices() 返回的每个语音对象改为继承原生 SpeechSynthesisVoice.prototype，voiceURI/name/lang/localService/default 全部定义成原型访问器并通过 WeakMap 按对象取值，语音对象零自有属性且 instanceof/toStringTag 与原生一致；getVoices 只覆写 SpeechSynthesis.prototype 并保持 [native code] 伪装，不再在 speechSynthesis 实例上留自有方法，每次调用返回新数组但复用同一批语音对象。第 63 批（闭包私有指纹守卫）：所有指纹注入子脚本不再在 window/原型/对象上挂 `__ihuiXxxPatched`/`__ihuiWebglExportMarked`/`__ihuiSensorBlocked` 等可枚举字符串标记，统一改为注入脚本外层闭包私有 `Object.create(null)` 守卫表与按守卫名分组的 WeakSet（`__ihuiGuard[...]` / `__ihuiSeen('...').has/.add`），主页面与 Worker 预置脚本同步初始化；页面扫描 `Object.getOwnPropertyNames(window)`、navigator、33 个 Web/GPU/Audio/Canvas 原型及 9 个实例、5 类上下文（顶层/同源 iframe/classic/module/嵌套 Worker）均无任何指纹守卫 `__ihui*` 属性泄漏，`typeof __ihuiGuard/__ihuiSeen` 不可见，原有平台/语言/时区/核心数/网络/语音/UA-CH 值与原型层伪装保持一致；window 上 21 个运行时功能助手全局（AI 操控/划词面板/页面 API 等）不属于指纹守卫，留待后续批次收口。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-closure-guard-ui.png`。第 64 批（媒体设备枚举对象原型化）：`navigator.mediaDevices.enumerateDevices()` 返回的伪造摄像头/麦克风/扬声器对象改为继承原生 `MediaDeviceInfo.prototype` 的实例，`deviceId/groupId/kind/label` 定义为原型访问器并由 WeakMap 按对象取值，`toJSON` 在原型层重写并保持 `[native code]` 伪装，设备对象零自有属性、`instanceof MediaDeviceInfo`/`[object MediaDeviceInfo]` 与原生一致；`enumerateDevices` 仅在 `MediaDevices.prototype` 上覆写并保持 `[native code]` 伪装，`navigator.mediaDevices` 实例不再挂自有方法，原型回退失败才写实例。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-media-device-info-ui.png`。第 65 批（插件与 MIME 对象原型化）：`navigator.plugins` / `navigator.mimeTypes` 改为继承原生 `PluginArray.prototype` / `MimeTypeArray.prototype` 的实例，插件与 MIME 条目分别继承 `Plugin.prototype` / `MimeType.prototype`；字段由原型访问器 + WeakMap 按对象取值，`item/namedItem/refresh/toJSON/Symbol.iterator` 全部收口到对应原型并保持 `[native code]` 伪装，实例只保留原生索引属性、零自有方法与 symbol；`PluginArray/MimeTypeArray` 的 `length` 也改为原型 getter，`navigator` 实例不挂自有属性，旧版仅作为无原型浏览器回退。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-plugin-prototype-ui.png`。第 66 批（合成媒体轨道与 getUserMedia 原型化）：`getUserMedia` 返回的合成摄像头/麦克风轨道不再往实例挂自有 `label/getSettings/stop`，改为弱映射 `fakeTrackStore` 按对象存值，`label` 访问器与 `getSettings/getCapabilities/stop` 全部收口到 `MediaStreamTrack.prototype` 并保持 `[native code]` 伪装；视频轨道把 `CanvasCaptureMediaStreamTrack` 派生原型纠正为 `MediaStreamTrack.prototype`，消除轨道类型指纹；`getUserMedia` 仅在 `MediaDevices.prototype` 覆写并改为原生伪装、非枚举，`navigator.mediaDevices` 实例不再挂自有方法；合成轨道设备 ID/分组 ID 与 `enumerateDevices()` 输出一致，`stop` 正常结束并可重复调用。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-synthetic-track-prototype-ui.png`。第 67 批（电池对象与事件语义原型化）：`navigator.getBattery()` 返回对象改为原生 `EventTarget` 实例并把原型纠正为 `BatteryManager.prototype`，`charging/chargingTime/dischargingTime/level` 与四个 `on*` 事件处理器属性全部收口到原型并由 WeakMap 取值，实例零自有属性；`on*` 赋值真实注册/移除事件监听并支持派发、置空、重复赋值，`getBattery` 仅在 `Navigator.prototype` 覆写并保持 `[native code]` 伪装（顺带把第 66 批 `getUserMedia` 原型属性枚举性修正为原生 `true`）。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-battery-prototype-ui.png`。第 68 批（权限状态 / 地理定位 / 存储配额外围对象原型化）：`navigator.permissions.query` 返回的 `PermissionStatus` 改为原生 `EventTarget` 实例并纠正原型为 `PermissionStatus.prototype`，`name/state` 与 `onchange` 收口到原型、WeakMap 取值，`onchange`/`addEventListener`/`removeEventListener` 语义完整，`Permissions.prototype.query` 原生覆写并保留原生枚举性；`navigator.geolocation` 及 `GeolocationPosition`、`GeolocationCoordinates` 全部改为原生原型实例，坐标 7 字段与 `toJSON`、`getCurrentPosition`/`watchPosition`/`clearWatch`、`Navigator.prototype.geolocation` 访问器均由原型提供并保持 `[native code]` 伪装，实例零自有属性；主线程与 Worker 的 `storage.estimate` 去掉自建 `toString` 改用统一原生标记。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-peripheral-object-prototype-ui.png`。第 69 批（运行时助手全局隐藏）：新增 `HELPER_HIDE_JS` 预置垫片并在停靠浏览器与独立浏览器所有页面脚本之前注册，把 46 个宿主注入用到的 `window.__ihui*` / `window.__IHUI_*` 助手预置为不可枚举访问器（闭包 store 存值，后续赋值/读取/直接标识符访问照常），顶层与 iframe 的 `Object.keys(window)`、`for..in` 零助手泄漏；`__ihuiTranslateState` 清理改为置 `null` 避免删除后重建属性；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-helper-hide-ui.png`。第 70 批（助手全局迁入全局词法绑定）：46 个宿主注入助手从 `window.__ihui*` / `window.__IHUI_*` 自有属性改为页面顶层经典脚本的全局词法绑定（`let __ihuiLexical = true, __ihuiNav, ...;`），不再挂在 `window` 上，`Object.keys`、`for..in`、`Object.getOwnPropertyNames(window)`、`Reflect.ownKeys(window)`、`Object.getOwnPropertySymbols(window)`、`hasOwnProperty`/`in`/`getOwnPropertyDescriptor` 均零泄漏；初始化链、资源脚本、page-api 生成物与 Rust 侧 eval 改为裸标识符访问，page-api 安装器仅在脚本内部临时借用 `globalThis.__ihuiPageApiV1` 并在安装后随即删除，无 prelude 的旧场景仍回退 `window.__ihui*`；同源 iframe 继承词法环境同样零自有属性。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-lexical-helper-ui.png`。第 71 批（外部内容 webview 剥离 Tauri IPC 初始化脚本）：停靠浏览器标签 `ihui-dock-tab-*`、内置浏览器标签 `browser-tab-*` 与 `embedded-browser` 在 vendor 的 tauri 2.11.5 `prepare_pending_webview` 中跳过 Tauri 自有初始化脚本（`isTauri`、`__TAURI_INTERNALS__`、metadata/invoke 脚本与插件全局对象），这些属性在原生 Tauri 中是不可配置属性、页面脚本删不掉，属于稳定的桌面宿主指纹；外部页面继续加载 WebviewBuilder 追加的 IHUI 私有桥接脚本（走 WebView2 原生 postMessage）与词法助手。真实 WebView2 验证：`Object.keys`/`getOwnPropertyNames`/`getOwnPropertySymbols`/`in`/`typeof` 下 Tauri 痕迹全空，`chrome.webview` 不可见，`window.chrome` 保留标准 app/csi/loadTimes/runtime，同源 iframe 同样干净；页面 API schema=1、观察器、弹窗队列、27 个智能体工具键、导航/划词/徽章助手正常，宿主 find 脚本执行成功。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-host-ipc-strip-ui.png`。第 72 批（代理容器网络栈收口）：配置容器代理节点时在容器 WebView2 启动参数中追加 `--disable-quic` 与 `--dns-prefetch-disable`（同时过滤基础参数里的同名开关避免重复），与既有 `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`、`--proxy-bypass-list=localhost;127.0.0.1;::1` 一起阻断 QUIC UDP 与页面 DNS 预取/预连接绕过代理节点；未配置代理的容器继续沿用系统代理策略，不附加这些开关。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-proxy-network-stack-ui.png`。第 73 批（SharedWorker 同容器指纹收口，ServiceWorker 拦截边界实证）：容器指纹脚本把 Worker 前置脚本按容器登记到全局表，页面侧包装同源 `SharedWorker` 构造器，把脚本地址改写为附 `__ihui_worker_wrap=1&__ihui_worker_kind=shared&__ihui_worker_module=0|1&__ihui_worker_orig=...` 标记的同源 URL，WebView2 请求拦截层识别标记后合成同源 JavaScript 响应，先注入容器 Worker 前置脚本（CPU/内存/UA/平台/语言/时区/Canvas/WebGL 等同一份 prelude）再 `importScripts`/`import` 原脚本；实测 SharedWorker 内 hardwareConcurrency=8、deviceMemory=16、UA=Mac Chrome/131、platform=MacIntel、language=de-DE、timezone=Asia/Tokyo 与容器一致，服务端 `sharedHits=1`、`wrapHits=0`。同时实测确认 ServiceWorker 脚本下载不经过 per-webview `WebResourceRequested`（包装 URL 会直达源站并 404），因此 ServiceWorker 保持原生注册不做改写，原生注册/激活/消息/`scriptURL` 全部正常，其 `navigator` 仍为 WebView2 默认（hardwareConcurrency=20、deviceMemory=32、Win32/Edg UA，仅语言与时区随容器），列为已证硬边界不再强改。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-shared-service-worker-ui.png`。第 74 批（ServiceWorker 经 CDP 注入同容器指纹，硬边界攻克）：针对 ServiceWorker 脚本下载绕过 per-webview 请求拦截层的已证边界，改为由宿主在文档就绪后通过 WebView2 调试协议（`Target.getTargets` 发现 `service_worker` 目标、`Target.attachToTarget` 非扁平附加拿 `sessionId`、`Target.sendMessageToTarget` 投递 `Runtime.evaluate`）把同一份容器 Worker 前置脚本注入 ServiceWorker 全局作用域；不改写注册地址、不破坏真实站点 ServiceWorker，按 `targetId` + prelude 哈希去重避免重复注入，页面加载完成后在短窗口内轮询覆盖首屏及加载后十余秒内注册的 ServiceWorker。真实 WebView2 验收：ServiceWorker 内 `hardwareConcurrency=8`、`deviceMemory=16`、UA=Mac Chrome/131、`platform=MacIntel`、`language=de-DE`、`timezone=Asia/Tokyo`、`locale=de-DE` 与容器完全一致，`scriptURL` 保持原生 `http://127.0.0.1:<port>/sw.js`；SharedWorker 回归与主页面同样全部命中；页面第 2–3 次轮询即读到容器值。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-cdp-ui.png`。第 75 批（ServiceWorker 懒注册常驻守望深化）：针对上一批短窗口只覆盖页面加载后十余秒内注册的 ServiceWorker 的余量，将一次性 18 次轮询改为带标签代号的常驻守望任务（前 18 次保持 350ms/700ms 加密探测，之后每 4 秒低频探测直到标签关闭或再次导航；新文档就绪会给该标签分配新代号让旧任务自动退出，关闭标签同时清理代号），并把注入目标按与当前页面同源过滤，避免同进程其他站点/标签的 ServiceWorker 被误套容器指纹。真实 WebView2 验收：页面故意静置 15 秒（超过旧版约 12 秒短窗口）后才调用 `navigator.serviceWorker.register('/sw.js')`，新出现的 service_worker 仍被注入并返回容器值（`hardwareConcurrency=8`、`deviceMemory=16`、UA=Mac Chrome/131、`platform=MacIntel`、`language=de-DE`、`timezone=Asia/Tokyo`、`locale=de-DE`），`scriptURL` 仍为原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-lazy-ui.png`。第 76 批（ServiceWorker 启动前注入，顶层脚本零漏窗口）：为每个停靠标签注册一次 WebView2 调试协议事件接收器（`Target.attachedToTarget`）并开启 `Target.setAutoAttach(autoAttach=true, waitForDebuggerOnStart=true, flatten=false)`；新 ServiceWorker 在脚本执行前被暂停，宿主收到事件后对同源目标先经会话投递 `Runtime.evaluate` 写入容器 Worker prelude、再发 `Runtime.runIfWaitingForDebugger` 放行，非同源或非目标一律立即放行不卡业务 Worker；原有常驻轮询继续作为兜底。真实 WebView2 验收：ServiceWorker 脚本第一行（install 之前）直接读取 `navigator` 并回传信标，服务端收到的 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131 全为容器值，证明顶层代码第一次读取即命中容器；消息实测 1 次即通过，`scriptURL` 保持原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-prestart-ui.png`。第 77 批（导航 Started 即开启自动附加）：把 ServiceWorker 自动附加的注册时机提前到 `PageLoadEvent::Started`（原实现只在 `Finished` 注册，站点若在文档解析阶段同步注册 SW 可能在自动附加前启动顶层脚本），每个标签仍只注册一次、失败时清标记由后续阶段重试。真实 WebView2 验收：页面在内联脚本第一行同步调用 `navigator.serviceWorker.register('/sw.js')`（load 之前），ServiceWorker 顶层信标仍返回容器值 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131，消息实测 1 次通过，`scriptURL` 原生 `/sw.js`，主页面与 SharedWorker 回归全 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-service-worker-early-register-ui.png`。第 78 批（跨域 iframe 注册 ServiceWorker 的帧树源放行）：此前 ServiceWorker 的启动前自动附加注入与常驻轮询补注都只按当前顶层页面 URL 做同源过滤，而容器关闭站点隔离后跨域 iframe 与顶层同进程、也能注册自己的 ServiceWorker，导致 iframe 主线程已命中容器指纹、其 ServiceWorker 却漏成宿主原生值；本批新增 `collect_dock_frame_origins`/`dock_frame_origins` 读取 `Page.getFrameTree`，递归收集顶层与全部子框架的 http/https 源（忽略 `about:blank` 等非网页帧，读取失败回退顶层 URL），两处 ServiceWorker 过滤都改为按整棵帧树源放行。真实 WebView2 验收：顶层 `https://127.0.0.1` 嵌入跨域 `https://localhost` iframe，iframe 主线程与 iframe 自己注册的 ServiceWorker 顶层信标/消息均返回容器值 `hardwareConcurrency=8`、`deviceMemory=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131；顶层 ServiceWorker 第 77 批回归（同步早期注册+顶层信标）与主页面/SharedWorker 全部 PASS。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp78-iframe-probe-ui.png`。第 79 批（ServiceWorker 启动前注入回执确认与重试，消除异步投递假成功）：隔离复测发现 `Target.sendMessageToTarget` 只是异步投递，ServiceWorker 被暂停时若执行上下文尚未就绪，`Runtime.evaluate` 会静默失败但原实现已把 prelude 哈希记为已注入，既导致顶层信标仍为宿主原生值，又让后续轮询误以为已注入而跳过；本批新增 `Target.receivedMessageFromTarget` 事件订阅与 `service_worker_eval_waiters` 会话回执表，暂停期发送 `Runtime.evaluate` 后等待 id=7401 回执，只有 `service_worker_eval_ok` 确认无协议错误且无 `exceptionDetails` 才写哈希并放行，失败则在 3 秒预算内每 80ms 重试，超时记录告警后仍放行不卡业务 Worker；帧树源收集补充优先读取 `frame.securityOrigin` 并解析 `blob:`/`filesystem:` 内部源（实测 blob 文档本身被浏览器禁止注册 ServiceWorker，此项作为帧树稳健性兜底）。真实 WebView2 独立测试标识+独立配置目录复测：跨域 iframe 主线程、ServiceWorker、专用 Worker、SharedWorker 四者均为容器值 `cpu=8`、`mem=16`、`platform=MacIntel`、`language=de-DE`、UA=Mac Chrome/131，连续复跑通过，顶层 ServiceWorker 第 77 批回归与主页面/SharedWorker 全 PASS；日志确认“已在 ServiceWorker 启动前注入容器指纹(已确认回执)”。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp79-iframe-workers-ui.png`。第 80 批（跨域 iframe 全类型 Worker 与特殊子帧）：用真实 WebView2 逐项验证主线程 info、ServiceWorker sw、专用 Worker dw、nested Worker、module Worker、blob 专用 Worker blobdw、HTTP SharedWorker swk、blob SharedWorker blobsk、about:blank 子帧与 srcdoc 子帧共 10 项，首次实测发现唯一缺口为 blob SharedWorker 仍返回宿主原生值（cpu=20/mem=32/Win32/Windows Edge 159）。原因是页面 Worker 包装层只给 http/https SharedWorker 生成带容器前导的包装地址，blob URL 直接落到原生 SharedWorker；本批新增 buildBlobSharedUrl 与 blobSharedCache，把同源 blob SharedWorker 脚本包装成含容器前导并 importScripts 原始 blob 的新 Blob 地址（同页同源同类型缓存复用，保持 SharedWorker 复用语义），页面包装层优先走原 HTTP 包装、未命中再走 Blob 包装。重建后复测 10 项全部为容器值 cpu=8、mem=16、MacIntel、de-DE、Mac Chrome/131，含 blob SharedWorker；顶层 ServiceWorker 第 77 批回归 E2E_FP77_OK，跨域 iframe 四类 Worker 第 79 批回归四项全容器值，均 PASS；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp80-edge-workers-ui.png`。第 81 批（补充探针暴露的 srcdoc/data/模块 SharedWorker 与顶层 ServiceWorker 竞态）：扩展真实 WebView2 探针首次发现四处应用层缺口并全部收口。① srcdoc/about:blank 子帧内用相对地址创建 Worker/SharedWorker 时仍为宿主原生值，根因是 `new URL(raw, location.href)` 在 `about:srcdoc` 下抛错且 `location.origin` 为 `null`；页面 Worker 包装层改用 `document.baseURI || location.href` 解析、并以 `self.origin` 优先的 `pageOrigin` 做同源判断。② data:/filesystem: Worker 与 SharedWorker 绕过包装（dataDw/dataDwmod/dataSk 曾露出 cpu=20/mem=32/Win32），根因 `resolveTarget` 只认 http/https/blob；现放行 data: 与同源 filesystem:，统一走 Blob 包装前导+原始脚本导入。③ 模块型 blob SharedWorker（blobskmod）此前超时，根因 Blob 包装用顶层 `await import(...)`，现改为与 HTTP 包装一致的静态 `import "url";`，超时消除并命中容器值。④ 第 77 批顶层 ServiceWorker 早注册探针复跑暴露竞态：autoattach 仅在 PageLoadEvent::Started 异步开启，文档解析期同步注册可能抢先执行，首行信标读到宿主值；`create_tab` 两条首次导航分支改为先 await `ensure_service_worker_autoattach` 再 `navigate`，连续复跑 `E2E_FP77_OK`。最终真实 WebView2 复测：补充探针 info/sw/dw/nested/mod/blobdw/blobdwmod/swk/blobsk/swkmod/blobskmod/dataDw/dataDwmod/dataSk/blank/srcdoc/subinfo/subdw/subsk/subsw 共 19 项全部为容器值 cpu=8、mem=16、MacIntel、de-DE、Mac Chrome/131；原第 80 批 10 项、第 77 批顶层 ServiceWorker、第 79 批跨域 iframe 四类 Worker 回归全部 PASS；`cargo check --tests --no-default-features --features devtools` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp81-srcdoc-workers-ui.png` 与 `.ihui-agent/tmp/dock-container-fp80-edge-workers-ui.png`。第 82 批（Worker 内再建 Data Worker 与不透明源子帧）：继续用真实 WebView2 向嵌套层下探，发现 Worker 内部 `new Worker("data:...")`（经典与 module 两种）仍露出宿主原生 cpu=20/mem=32/Win32/Windows Edge 159；根因是 Worker 前置脚本里的嵌套 Worker 解析只放行 http/https/blob，未覆盖 data:/filesystem:。本批在嵌套解析中补上 `data:` 直接放行、同源 `filesystem:` 按 `self.location.origin` 校验放行，仍走既有 Blob 包装前导；实测 nesteddata 与 nesteddatamod 均回到容器值 cpu=8/mem=16/MacIntel/de-DE/Mac Chrome/131，Worker 内无 SharedWorker 构造器（ReferenceError: SharedWorker is not defined，不构成露出面）。同时新增不透明源子帧探针：about:blank 子帧内 Worker、sandbox 仅 allow-scripts 的 srcdoc 子帧内 data Worker、data: 文档 iframe 内 data Worker，三者主线程与 Worker 全部为容器值，无需额外改动。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp82-nested-workers-ui.png` 与 `.ihui-agent/tmp/dock-container-fp82-opaque-frames-ui.png`；第 77 批顶层 ServiceWorker 回归 E2E_FP77_OK，`cargo check --tests --no-default-features --features devtools` 通过。第 83 批（Worklet 全局作用域核验）：继续下探 AudioWorklet / PaintWorklet 两个独立 JS 全局作用域是否绕过容器指纹。配置 audioSampleRate=44100 与 devicePixelRatio=1.75 的容器实测：主页面 `window.devicePixelRatio=1.75`、`matchMedia("(resolution: 1.75dppx)").matches=true`、`AudioContext.sampleRate=44100`；AudioWorkletGlobalScope 内 `sampleRate=44100`、`currentTime=0`、`currentFrame=0`，均与容器采样率一致（容器构造 AudioContext 时强制指定 44100，工作线程随之协商到 44100），且该作用域不暴露 `devicePixelRatio`（undefined）也不暴露 `navigator`（undefined），无额外可读指纹面；PaintWorkletGlobalScope 只暴露绘图用 `devicePixelRatio`，页面脚本无法读取该值，且本机 WebView2 停靠截图里 CSS paint() 输出未绘制（整块保持背景色），不构成可脚本读取的指纹泄漏面。因此本批无需改动代码，仅固化为实测记录。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp83-audio-worklet-ui.png`。第 84 批（请求头全通道一致性核验）：配置 Mac Chrome 131 / de-DE 容器后，用真实 WebView2 在服务端逐条抓取请求头，覆盖主页面 fetch、XHR、图片、脚本标签、sendBeacon、EventSource(SSE)、跨域 iframe 主页与 Worker、专用 Worker、module Worker、嵌套 Worker、data: Worker、SharedWorker、ServiceWorker 顶层与消息触发 fetch，以及 WebSocket(wss) 握手，共 18 类请求。结果：所有请求的 User-Agent 均为容器 Mac Chrome/131、Accept-Language 均为 de-DE,de;q=0.9、Origin 为容器页面源；主页面/XHR/图片/脚本/beacon/SSE/专用 Worker/module/嵌套/data Worker/跨域 iframe 及其 Worker 的 Sec-CH-UA 均为 Not_A Brand 24 + Chromium 131 + Google Chrome 131、Sec-CH-UA-Platform 均为 macOS；无任何请求露出宿主 Windows/Edge/宿主语言。SharedWorker、ServiceWorker 与 WebSocket 握手不带 Sec-CH-UA 系列头（与实际 Chromium 在这些上下文不附 Client Hints 的行为一致，缺省不是宿主值泄漏）。进一步在主文档与接口响应发送 `Accept-CH` 请求高熵 Client Hints 后复测：主页面第二次 fetch 返回 full-version-list=Not_A Brand 24.0.0.0 / Chromium 131.0.0.0 / Google Chrome 131.0.0.0、platform-version=14.6.0、arch=arm、bitness=64、wow64=?0，均为容器口径；专用 Worker 的 fetch 只带低熵三项、高熵头不附加（Chromium 对 Worker 上下文的限制，未出现宿主值）。本批无需改动代码，固化实测记录。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp84-header-consistency-ui.png`。第 85 批（CSS 媒体查询真实求值与屏幕 CDP 对齐）：核验 Worklet 时发现容器设置 devicePixelRatio=1.75、screenWidth=1440、screenHeight=900 后，页面 JS 的 matchMedia 与 screen.* 均为容器值，但浏览器实际 CSS @media (resolution: 2dppx)、(device-width: 1720px)、(device-height: 672px) 仍命中宿主真值（修复前探针 css 为 res200/dw1720/dh672 命中、容器值不命中），站点可用 getComputedStyle 读取该差异形成指纹泄漏。本批新增 container_screen_cdp_call，用 CDP Emulation.setDeviceMetricsOverride（width:0、height:0、mobile:false、dontSetVisibleSize:true，按配置附带 deviceScaleFactor/screenWidth/screenHeight）让真实 CSS 媒体查询对齐容器屏幕且不改变停靠窗可视尺寸；仅在配置 screen_color_depth 时不生成该调用。接入点：container_emulation_cdp_calls 在时区/语言调用后追加屏幕调用；on_page_load 的 Started 阶段在页面模拟视口生效时过滤掉容器屏幕调用；容器配置更新遍历后台标签时按有无屏幕配置重新下发或 clearDeviceMetricsOverride，存在模拟视口时跳过；emulate reset、apply 失败回滚、viewport 清空路径均调用 reapply_container_screen_cdp 把容器屏幕覆盖落回；新增单元测试 container_screen_cdp_override_aligns_css_media_without_changing_viewport 覆盖默认无调用、DPR+分辨率 payload、仅宽度、仅色深、仅 DPR。修复后真实 WebView2 复测：初始加载 CSS 命中 res175/dw1440/dh900 且与 matchMedia 完全一致，screen 仍为 1440×900 dpr=1.75、布局视口 1712×664 未变；container_update 清空三个屏幕字段后 CSS 与 matchMedia 同步回到宿主实际 res200/dw1720/dh720、screen 回到 1720×720 dpr=2；重新配置后三阶段全部回到容器值；页面模拟视口通过 embedded_browser_agent(emulate) 下发后 innerWidth/innerHeight 变为模拟视口 980×2121、reload 后仍保留，清除视口后 CSS/matchMedia/screen 全部恢复容器值（模拟态下 CSS resolution=2dppx 按模拟视口求值而注入层 screen/matchMedia 仍为容器值，该状态不暴露宿主值、属页面模拟工具态语义边界）；回归探针 edge2（19 项 Worker/子帧）、nested、opaque、顶层 ServiceWorker 第 77 批 run_fp77 全 PASS 且日志无宿主 cpu=20/mem=32/Win32/Edg 值，cargo check --tests 通过。`python .ihui-agent/tmp/e2e_fp80/probe_cssmedia.mjs` 与 `probe_csslifecycle.mjs` 为验收探针。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp85-css-media-ui.png` 与 `.ihui-agent/tmp/dock-container-fp85-css-lifecycle-ui.png`。第 86 批（页面模拟 reset/清空/回滚恢复容器 CDP 环境）：继续下探页面模拟生命周期发现，容器配置时区 Asia/Tokyo、语言 de-DE、屏幕 1440×900@1.75 后，通过 embedded_browser_agent(emulate) 设置 viewport+timezone America/New_York+locale fr-FR 再执行 reset=true，页面时区回落到宿主真实 Asia/Shanghai（getTimezoneOffset=-480，容器值应为 Asia/Tokyo -540），CSS 与布局虽回到容器屏幕但 CDP 时区/语言被清成宿主默认，构成 reset 后的宿主时区泄漏；同源问题还存在于 apply 失败回滚（prev 无模拟值时清空容器 CDP 覆盖）以及把 timezone/locale 显式清为 null 的成功路径。本批新增纯函数 container_emulation_cdp_calls_missing(spec,state)，从容器 CDP 调用中只保留页面模拟状态未覆盖的字段（state.timezone 为空才补 setTimezoneOverride、state.locale 为空才补 setLocaleOverride、state.viewport 为空才补 setDeviceMetricsOverride），并把原 reapply_container_screen_cdp 扩展为 reapply_container_cdp：reset 分支按默认状态补全全部容器 CDP 覆盖，set 失败回滚按 prev 状态只补未被 prev 模拟的字段（prev 仍有模拟视口时不会覆盖模拟视口，仅补时区/语言），任意 set 成功（含 viewport:null、timezone:null、locale:null 等清空）后按 next 状态补回对应容器基线；新增单元测试 container_cdp_missing_restores_only_unemulated_fields 覆盖默认全补、时区已模拟不补时区、视口已模拟不补屏幕、语言+视口模拟时只补时区。修复后真实 WebView2 复测：初始页面 tz=Asia/Tokyo、offset=-540、lang=de-DE、CSS res175 命中、screen=1440×900@1.75；emulate set 后 tz=America/New_York、offset=300、CSS res200、innerWidth=980；reset=true 后 tz=Asia/Tokyo、offset=-540、lang=de-DE、CSS res175、screen=1440×900@1.75、视口恢复 1712×664，全部回到容器基线；第 85 批 CSS 生命周期六阶段（初始/清空/恢复/模拟/重载保留/清除视口恢复）回归继续全 PASS；cargo check --tests 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp86-emulate-reset-ui.png`。第 87 批（显示偏好 CSS 媒体查询对齐并改为首次导航前下发）：延续第 85 批固定 CSS 媒体查询泄漏，实测容器配置 colorScheme=dark、reducedMotion=reduce、contrast=more、forcedColors=active、reducedTransparency=reduce、colorGamut=p3、dynamicRange=high 时，页面 JS matchMedia 为容器值，但真实 CSS @media (prefers-reduced-motion: reduce)、(forced-colors: active)、(prefers-contrast: more)、(prefers-reduced-transparency: reduce)、(color-gamut: p3) 仍命中宿主 no-preference/none/srgb 真值，构成 CSS 层可读的显示偏好泄漏；同时发现首版修复只挂在 on_page_load 异步路径时首屏脚本快照仍会早于 CDP 生效读到宿主值。本批新增 container_media_feature_pairs 把容器显示偏好翻译为 CSS 媒体特性名值（prefers-color-scheme、prefers-reduced-motion、prefers-contrast、prefers-reduced-transparency、forced-colors、inverted-colors、color-gamut、dynamic-range、prefers-reduced-data），merged_media_features 合并页面模拟状态覆盖，container_media_cdp_call_merged 生成 Emulation.setEmulatedMedia 调用；把该调用加入 container_cdp_env_calls 使新标签在首次导航前即下发，on_page_load 按当前页面模拟状态替换为合并后的 features，后台容器更新在有无配置时分别下发合并覆盖或空 features 清理，reapply_container_cdp 在 reset/回滚/清空后同步补回合并媒体覆盖；新增单元测试 container_media_features_match_display_preferences_and_state_overrides 覆盖九类特性与页面模拟覆盖。修复后真实 WebView2 复测：新标签 load 首屏快照中 CSS 与 matchMedia 均为容器值（dark、reduce、forced-colors active、contrast more、reduced-transparency reduce、color-gamut p3 且 srgb 同时命中）；清空这些字段并触发容器更新重载后 CSS 与 matchMedia 同步回到宿主默认（reduce/forced/contrast/redTrans/gamutP3 均为否、no-preference/yes 命中）。仅 dynamic-range 一项 CSS 仍为宿主 standard 而 JS matchMedia 返回容器 high，实证 WebView2 131 的 Emulation.setEmulatedMedia 忽略 dynamic-range 特性（同一次 payload 中其余 8 项均生效），记为 CDP 层已证硬边界。`cargo check --tests` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp87-css-display-ui.png` 与 `.ihui-agent/tmp/dock-container-fp87-css-display-clear-ui.png`。第 88 批（触控指针/悬停 CSS 媒体特征隔离与运行时重建）：进一步实测发现，容器配置 maxTouchPoints=0 时页面 JS matchMedia("(any-pointer: coarse)") 已按容器返回 false，但真实 CSS @media (any-pointer: coarse) 仍为 yes，宿主触屏硬件经 CSS 媒体查询泄漏；验证 CDP Emulation.setTouchEmulationEnabled 必须 maxTouchPoints>0，开启后强制 coarse/hover:none，无法表达桌面触屏「主指针 fine + any-pointer coarse + hover」，关闭又恢复宿主触屏，故不作为主方案。改用每容器 Chromium 启动参数 --blink-settings 固定 pointer/hover 媒体特征：新增 container_spec_is_mobile 抽出与注入脚本 mobile_json 同源的移动端判据，新增 container_touch_media_blink_settings 把 maxTouchPoints=0 映射为 primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4，桌面触屏映射为 availablePointerTypes=6（any-pointer: fine 与 coarse 同时命中），移动 UA/平台触屏映射为 coarse + hover:none；container_browser_args 过滤已有 --blink-settings 后追加，mobile_json 复用同一移动判据，单元测试 container_environment_values_are_validated 增加五组启动参数断言。运行时容器更新（container_update）比较前后 blink-settings，一旦变化按现有休眠标签机制释放旧 WebView2、标记 discarded，等待旧宿主窗与旧子 WebView 回收后（避免 0x8007139F）用新启动参数重建当前活动标签，其余标签点击时通过 materialize_discarded_tab/switch_tab 按原 URL 重建，避免启动期参数不能热改导致 CSS 与 matchMedia 失配。真实 WebView2 复测：桌面 Mac UA + maxTouchPoints=0 时 CSS fine+hover、any-pointer coarse 不命中，与 matchMedia 一致且 maxTouchPoints=0；桌面 touch5 时 CSS/MM 均 fine+hover 且 any-pointer coarse 命中；Android Mobile touch5 时 CSS/MM 均 coarse + hover:none；0→5 运行时更新后活动标签重建并切到旧标签时均按 coarse 命中重建，CSS 与 matchMedia 一致；清空 maxTouchPoints 后重建恢复宿主 maxTouchPoints=10 且 CSS/MM 同步恢复 any-pointer coarse 命中。`cargo check --tests` 通过。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp88-css-touch-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-mobile-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-update-ui.png`、`.ihui-agent/tmp/dock-container-fp88-css-touch-clear-ui.png` 与 `.ihui-agent/tmp/dock-container-fp88-css-touch-multitab-ui.png`。第 89 批（平台滚动条几何隔离与启动参数重建）：继续核验剩余 CSS 媒体特征发现 display-mode: browser、update: fast、scripting: enabled 的 CSS 与 matchMedia 一致；inverted-colors、prefers-reduced-data、video-dynamic-range 在本机 WebView2 131 的真实 CSS 中不受支持（CSS.supports 为 false、计算样式为空），注入层 matchMedia 虽按容器配置返回 true 但不构成宿主值泄漏；screen_color_depth=30 时 JS screen.colorDepth=30，而真实 CSS @media (color: 8) 命中、(color: 10) 不命中（WebView2 131 的 CSS color 媒体特征取宿主物理显示位深，CDP 无对应覆盖项），记为已证硬边界。另发现 MacIntel 容器在 Windows 宿主上仍暴露 15px 经典滚动条（innerWidth=1712、clientWidth=1697、滚动条宽 15px），与真实 macOS Chrome 叠加滚动条不占布局宽度不符，站点可用 innerWidth-clientWidth 识破平台伪装。本批新增 container_prefers_overlay_scrollbar，判据为移动端容器或 UA/平台命中 Macintosh/macOS/Mac，container_browser_args 在语言参数后、触控 --blink-settings 前追加 --enable-features=OverlayScrollbar；container_update 同时比较 --blink-settings 与滚动条启动参数，任一变化即复用休眠标签机制释放旧 WebView2、等待旧宿主窗与旧子 WebView 回收后按新参数重建活动标签，其余标签点击时重建；新增单元测试 container_overlay_scrollbar_args_follow_platform 断言 Mac/Android/iPhone 含该 flag、Windows/Linux 不含且不重复。真实 WebView2 复测：MacIntel 容器 innerWidth=clientWidth=1712、sbW=sbH=0；Windows 容器 clientWidth=1697、sbW=sbH=15；Android 容器 clientWidth=1712、sbW=0；Linux 容器 clientWidth=1697、sbW=15；运行时 Win→Mac→Win 连续更新各触发一次重建，滚动条宽依次 15→0→15，活动标签仅 1 个且 id=7。`cargo check --tests` 与构建通过。验收探针 probe_cssmisc.mjs、probe_scrollbar.mjs、probe_scrollbar_platforms.mjs，日志 cssmisc_b89.log、scrollbar_b89_after.log、scrollbar_platforms_b89_final.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp89-css-misc-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-mac-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-win-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-android-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-linux-ui.png`、`.ihui-agent/tmp/dock-container-fp89-scrollbar-lifecycle-ui.png`。第 90 批（HDR10 色彩配置攻克动态范围/屏幕色深硬边界与未支持媒体特性对齐）：针对第 89 批遗留硬边界继续实测，发现 WebView2 默认把 CSS `@media (dynamic-range: high)` 与 `(color: 10)` 均判否，而追加 Chromium 启动参数 `--force-color-profile=hdr10` 后浏览器真实屏幕信息变为 10bit/component + HDR，CSS 同步命中 dynamic-range: high、dynamic-range: standard、color: 10、min-color: 10，且 matchMedia 与 CSS 一致；CDP Emulation.setEmulatedMedia 的 color-gamut 覆盖在 HDR10 下仍生效（配置 srgb 时 CSS/MM 的 p3 均否，配置 rec2020 时 p3 与 rec2020 均命中）。本批新增 container_force_color_profile：dynamic_range=high 或 screen_color_depth=30 时返回 hdr10，container_browser_args 过滤旧 --force-color-profile= 后追加 --force-color-profile=hdr10；container_update 同步比较旧/新色彩配置，与触摸 --blink-settings、滚动条 --enable-features 合并为启动参数变化并共用既有休眠标签重建路径。页面注入层在强制 HDR10 时把 screen.colorDepth 归一为 30、DYNAMIC_RANGE 归一为 high，并把 dynamic-range 求值修正为 high 同时命中 high 与 standard（与 Chrome CSS 行为一致），避免 24/30 色深或 standard/high 相互拆穿；inverted-colors 与 prefers-reduced-data 改为交回原生 matchMedia（WebView2 131 的 CSS 引擎不支持这两个特性，原生 matchMedia 与 CSS 同为否，不再只把 matchMedia 伪造成 true），video-dynamic-range 继续由原生返回否。真实 WebView2 复测矩阵：dynamicRange=high 单独配置与 screenColorDepth=30 单独配置均为 CSS dynHigh=yes、dynStd=yes、color10=yes、minColor10=yes、gamutP3=yes、gamut2020 空，matchMedia 同值且 screen=1440×900、colorDepth=30；high+srgb 时 CSS/MM 的 p3 均否；high+rec2020 时 p3/rec2020 均命中；运行时 standard24 → high30 → standard24 每次更新均触发重建，CSS/MM 与 screen.colorDepth 在 24↔30、dynStd↔dynHigh 间同步切换，活动标签仅 1 个且 id=7；cssmisc 探针中 CSS color10=yes、color8 空、inverted/redData/videoDyn 为空，matchMedia color10=true、color8=false、dynHigh/dynStd=true、inverted/redData/videoDyn=false，全部对齐。`cargo check --tests` 与构建通过，新增单元测试 container_force_color_profile_args_follow_hdr_and_depth。验收探针 probe_colorprofile.mjs、probe_colorprofile_matrix.mjs、probe_cssmisc.mjs，日志 colorprofile_hdr10_b90.log、colorprofile_matrix_b90_final.log、cssmisc_b90_final.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp90-colorprofile-highonly-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-depth30-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-highrec2020-ui.png`、`.ihui-agent/tmp/dock-container-fp90-colorprofile-lifecycle-ui.png`、`.ihui-agent/tmp/dock-container-fp90-css-misc-ui.png`。第 91 批（启动期全局 UA 隔离 SharedWorker/ServiceWorker WebSocket 握手，补齐独立网络上下文宿主 UA 泄漏）：继续沿第 84 批请求头全通道与第 90 批硬边界之后下探，实测 Mac Chrome/131 + de-DE 容器下主页面与专用 Worker 的 fetch 均已是容器 UA 与 macOS Client Hints，但 SharedWorker 内部发起的 WebSocket 握手（`new WebSocket`）仍暴露宿主 `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0`，同时 ServiceWorker 等独立网络上下文也不继承页面 CDP 的 UA 覆盖；根因是 WebSocket 握手不经过标签级 CDP UA 覆盖与 WebResourceRequested 请求拦截，只有浏览器进程启动参数能覆盖这些上下文。本批新增 container_startup_user_agent：取容器自定义 UA 的 trim 值，空值或含双引号/反斜杠时跳过启动参数（避免破坏 WebView2 命令行引号边界），container_browser_args 过滤基础参数里的旧 --user-agent= 后在 locale 之后、色彩配置之前追加 `--user-agent="<容器 UA>"`；container_update 新增 old_startup_ua 并纳入 startup_args_changed，运行时修改 UA 与触控/滚动条/色彩启动参数共用同一套释放旧 WebView2、重建活动标签的路径。新增单元测试 container_startup_user_agent_follows_custom_ua 覆盖默认无参数、Mac UA 带引号参数且仅一次、含双引号 UA 不写入命令行。真实 WebView2 复测：修复后 Mac 容器下主页面 fetch/WS、专用 Worker fetch、SharedWorker fetch/WS、ServiceWorker fetch/WS（消息触发两轮）、跨域 iframe 主页面 fetch 与 iframe 内 Worker fetch 的 User-Agent 全部为容器 Mac Chrome/131，Accept-Language 全部为 de-DE,de;q=0.9，宿主 Windows/Edge 159 UA 出现 0 次；主页面、专用 Worker 与跨域 iframe fetch 的 Sec-CH-UA-Platform 均为 macOS。运行时把容器由 Mac Chrome/131 更新为 Windows Chrome/131 后触发一次重建，活动标签仅 1 个（id=2、discarded=false），重建后第二轮页面 UA 与全部请求 UA 均为容器 Windows Chrome/131、Client Hints 平台为 Windows，无任何宿主 Edg 值。`cargo check --tests` 与构建通过。验收探针 probe_ws.mjs、probe_worker_net.mjs、probe_b91_all.mjs、probe_b91_lifecycle.mjs，日志 ws_b91_base.log、worker_net_b91_base.log、worker_net_b91_after.log、worker_net_b91_all.log、worker_net_b91_lifecycle.log。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp91-ua-lifecycle-ui.png` 与 `.ihui-agent/tmp/dock-container-fp91-netall-ui.png`。第 92 批（DOM 系统字体隔离：@font-face 别名补齐档位字体并隐藏宿主字体，闭合第 91 批遗留字体 DOM 侧硬边界）：第 91 批辅助探针确认，容器字体档位虽已统一 queryLocalFonts / document.fonts.check / document.fonts.load / FontFace(local) 与 Canvas 2D/OffscreenCanvas 2D 测宽口径，但 DOM span 测宽仍能识别宿主 Windows 字体（macOS 档下 `Microsoft YaHei` 宽 629.02 对 monospace 基线 461.84 差值 167.19、`Segoe UI` 差值 116.76），站点可用 getBoundingClientRect 拆穿字体伪装；实测 `@font-face` 用不存在的 local() 源会加载失败并回落系统字体，无法遮蔽。进一步实测确认：有效 local() 别名的 @font-face 会在同步布局阶段覆盖同名的已安装系统字体（样式表插入后立即测宽即生效，`Microsoft YaHei -> local(Consolas)` 差值归 0，`Helvetica -> local(Arial)` 差值 107.6），且用构造样式表 `new CSSStyleSheet().replaceSync(...)` 挂进 `document.adoptedStyleSheets` 同样同步生效、不进入 `document.styleSheets` / DOM。本批据此实现：① Rust 侧抽 `container_font_profile_families` 作为档位字体清单唯一真相源，页面注入与 CSS 隔离共用；新增 `parse_font_registry_names`、`container_installed_font_families`（读 HKLM/HKCU 的 Windows Fonts 键并进程内缓存，去掉 `(TrueType)` 后缀、按 `&` 拆分复合族名）、`container_font_substitute_names`（读 FontSubstitutes 字体替换别名如 Helvetica/Times，避免未安装但被系统映射命中的字体继续像“已安装”）、`container_font_isolation_plan`（档位内缺失字体用近似字体补齐：Menlo/Monaco/Courier→Consolas、CJK 族→Microsoft YaHei、衬线族→Georgia、其他→Arial；档位外已安装字体与系统替换别名统一映射到 Consolas 等宽基线；输出 CSS 与注入族名小写清单）及 CSS 字体族引号/反斜杠转义。② 页面注入层在文档创建时把隔离 CSS 写入构造样式表并加入 adoptedStyleSheets，包装 `Document.prototype.adoptedStyleSheets` 的 get/set 隐藏该表并在页面清空 adoptedStyleSheets 时仍保留；包装 `FontFaceSet.prototype` 的 size/forEach/values/keys/entries/`Symbol.iterator` 过滤合成别名 face，`loadedFamilies` 同步跳过合成别名，确保 `document.fonts` 枚举与 `check/load` 不暴露宿主字体且既有方法保持 `[native code]` 伪装。真实 WebView2 复测（`font_isolation_b92_final.log`，探针 `probe_font_final.mjs`）：macOS 档下 `Helvetica`/`Helvetica Neue`/`SF Pro Text`/`Avenir` DOM 差值 107.6 且 check=true、`PingFang SC` 差值 167.19 且 check=true、`Menlo` 差值 0 且 check=true，宿主专有 `Microsoft YaHei`/`Segoe UI`/`Consolas`/`Bahnschrift`/`Calibri`/`SimSun` DOM 差值全部归 0 且 check=false，`Arial`/`Courier New`/`Georgia`/`Times New Roman` 保持原生差值且 check=true，与 queryLocalFonts 23 项清单一致；页面可见性 styleSheets=1（仅页面自身）、adoptedStyleSheets 长度 0、document.fonts.size=0、枚举为空，页面新增 `PageCustomFace` 后 size=1 且仅枚举到 `PageCustomFace`，页面执行 `document.adoptedStyleSheets=[]` 后隔离仍生效（Microsoft YaHei 差值 0、Helvetica 107.6），check/forEach/size getter/adoptedStyleSheets getter 的 toString 均为 `[native code]`。运行时档位切换探针 `probe_font_lifecycle.mjs`（`font_isolation_lifecycle_b92_final.log`）实测 macOS→windows→minimal→macOS 四阶段：windows 档 `Microsoft YaHei`/`Segoe UI`/`Arial` 测宽差值 167.19/116.76/107.6 且 check=true、`Helvetica`/`PingFang SC` 差值 0 且 check=false（FontSubstitutes 的 Helvetica 映射也被隔离）、queryLocalFonts 24 项；minimal 档仅 Arial/Segoe UI/Courier New/Times New Roman 可见，`Microsoft YaHei`/`Helvetica` 差值 0 且 check=false；切回 macOS 后与首轮一致；各阶段 document.fonts.size=0、adoptedStyleSheets 长度 0、styleSheets=1。`cargo check --tests` 与构建通过（测试二进制仍受既有 0xc0000139 启动限制，新增单测 `container_font_isolation_aliases_host_fonts_and_missing_profile_fonts` 仅编译通过未取得运行回执）；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp92-font-isolation-ui.png` 与 `.ihui-agent/tmp/dock-container-fp92-font-lifecycle-ui.png`。第 93 批（页面自建 @font-face local() 隐藏字体屏蔽：阻断自定义字体族绕过别名隔离读取宿主字体）：第 92 批按 font-family 合成别名隔离宿主字体后，继续探测发现页面可自建 `@font-face{font-family:"LeakProbe";src:local("Microsoft YaHei")}` 绕过别名表直接按 local() 解析系统字体（`font_csslocal_leak_b92.log` 实测 LeakProbe 宽 629.02 对 monospace 基线 461.84 差值 167.19、`document.fonts.size` 增 1），且 `font_csslocal_rule_b92.log` 证实运行期改写 `CSSFontFaceRule.style.src` 为 `local("__ihui_missing_font__")` 可即时消除（差值归 0）。本批实现：① Rust `container_font_isolation_plan` 返回值扩为三元组 `(css, isolated, blocked_local)`，blocked_local 只收档位外已安装宿主字体与系统替换别名（不含档位内补齐的允许字体，避免 macOS 档误伤 `local("Helvetica")`），经 `__BLOCKED_LOCAL__` 注入；② 注入层 `rewriteCssLocalFonts` 解析 `local(...)`（支持双引号/单引号/裸名、大小写与空白），命中 blocked 即改写为 `local("__ihui_missing_font__")`；`sanitizeSheet`/`sanitizeRuleList` 遍历 cssRules 并用 `rule.style.getPropertyValue("src")` / `setProperty("src", ...)` 原地回写；包装 `CSSStyleSheet.prototype.insertRule` / `replaceSync` / `replace` 预改写文本，Document `adoptedStyleSheets` setter 清洗页面传入样式表；MutationObserver 观察 document 子树变化、捕获阶段 load 监听 style/link；包装 `Element.prototype.attachShadow` 追踪 ShadowRoot 的 styleSheets/adoptedStyleSheets 并观察变化；在 Element/Range 的 `getBoundingClientRect`/`getClientRects`、`offsetWidth/offsetHeight/offsetTop/offsetLeft/clientWidth/clientHeight/clientTop/clientLeft/scrollWidth/scrollHeight` getter、`window.getComputedStyle`、`SVGTextContentElement.getComputedTextLength/getSubStringLength`、`SVGGraphicsElement.getBBox` 调用原生前同步 `sanitizeDocumentFonts()`，阻断“插入 style 后立即测宽”的同步通道；所有包装函数保持 `[native code]`。真实 WebView2 验收（`probe_font_leak3.mjs`，`font_csslocal_fix_b93.log`，容器 E2E93FontLeak，macOS 档）：同步 `<style>` 插入、`div.innerHTML` 内联 style、构造样式表 `replaceSync`、`insertRule`、同源外链 `<link rel=stylesheet>`（`/evil.css`）、Shadow DOM 六路 `local("Microsoft YaHei")`/`local("Segoe UI")` 自定义族在立即测宽与等待后测宽全部为 monospace 基线 461.84、差值 0，CSSOM 中 `src` 回写为 `local("__ihui_missing_font__")`；允许的 `local("Arial")` 自定义族仍为 569.44、差值 107.6；清空 `document.adoptedStyleSheets` 后宿主别名隔离仍生效（Microsoft YaHei 差值 0、Helvetica 107.6）；页面可见性 styleSheets=5、adopted=0（秘密别名表继续隐藏）、fontsSize=4 且仅枚举页面自建族（无合成别名）；insertRule/replaceSync/attachShadow/getBoundingClientRect/getComputedStyle/offsetWidth getter 的 toString 均为 `[native code]`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp93-csslocal-ui.png`。局限：跨域样式表 `sheet.cssRules` 受同源安全策略保护不可读、CSSOM 无法改写，该通道仍是残余边界（同源 CSS、构造样式表、内联 style、同源 link、Shadow DOM 已覆盖）；CSSOM 规则 src 被改写后页面可从 `document.styleSheets` 观察。`cargo check --tests` 与构建通过；新增单测断言 blocked_local 语义（宿主字体与系统替换别名进入屏蔽集、档位内补齐字体不进入），测试二进制仍受既有 0xc0000139 启动限制未取得运行回执。第 94 批（已清洗 @font-face 规则的后续 CSSOM 声明变更阻断：防止清洗后通过样式声明改回隐藏字体）：第 93 批用 WeakSet 记录已清洗样式表以避免重复扫描，继续探测发现真实泄漏：在 b93 构建上运行 `probe_font_mut.mjs`（`font_cssom_mut_leak_b93.log`）先放入合法 `@font-face{font-family:"MutRule";src:local("Arial")}`（span 宽 569.44 对 monospace 基线 461.84 差值 107.6）使该表被标记已清洗，再执行 `rule.style.setProperty("src", "local(\"Microsoft YaHei\")")` 改回隐藏宿主字体，布局前扫描因 WeakSet 短路跳过，立即与延迟测宽均为 629.02、差值 167.19；`rule.style.src = "local(\"Microsoft YaHei\")"` 同样立即泄漏 629.02、差值 167.19；同探针中样式元素 `textContent`/`innerHTML` 改写与 `sheet.insertRule` 因生成新表对象或包装预改写未泄漏（差值 0）。本批在注入层新增 CSSStyleDeclaration 声明级钩子（`__ihuiCssDeclarationFontSanitizePatched`）：包装 `CSSStyleDeclaration.prototype.setProperty`，属性名大小写不敏感为 `src` 时先经 `rewriteCssLocalFonts` 再调用原生并保留第三参数优先级；包装 `cssText` setter 对整段声明文本预改写；包装或提供 `src` 访问器 setter 预改写（原生已有访问器则保留原 getter、包装 setter，否则定义转发 `getPropertyValue/setProperty` 的访问器），所有包装函数经 `__ihuiMarkNative` 保持 `[native code]`；单测补充断言注入脚本包含 CSS 表级/声明级标记与 `rewriteCssLocalFonts`。真实 WebView2 复测（`font_cssom_mut_fix_b94.log`）：`rule.style.setProperty("src", 隐藏字体)` 立即与延迟测宽均回落 461.84、差值 0，`src` 回写为 `local("__ihui_missing_font__")`；`rule.style.src = ...` 同；`cssText` 同；`textContent`/`innerHTML`/`insertRule` 仍差值 0（insertRule 的 src 为 missing）；`setProperty` 与 `cssText` setter 的 toString 为 `[native code]`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp94-font-mut-fix-ui.png`，修复前泄漏对照图 `.ihui-agent/tmp/dock-container-fp94-font-mut-leak-ui.png`。局限沿用第 93 批：跨域样式表 `sheet.cssRules` 受同源安全策略保护不可读、CSSOM 无法改写，仍是残余边界；`cargo check --tests` 与构建通过，新增断言随单测编译通过，测试二进制仍受既有 0xc0000139 启动限制未运行。第 95 批（CSS 转义字体名解码：修复 CSSOM 声明变更用转义写法绕过 local() 隐藏字体屏蔽）：第 94 批在 CSSStyleDeclaration 声明级钩子中只对原始字符串做正则匹配，但浏览器 CSS 解析器会先解码反斜杠转义再按字体名匹配；实测 b94 构建上运行 `probe_font_esc.mjs`（`font_css_escape_leak_b94.log`）：先建合法 `@font-face`（Arial，差值 107.6）使表进入已清洗集合，再执行 `rule.style.setProperty("src", "local(\"Microsoft\\20 YaHei\")")`，钩子因原始字符串不等于隐藏名而放行，立即测宽 629.02、差值 167.19，且 `getPropertyValue("src")` 归一化为 `local("Microsoft YaHei")` 证实转义生效；初始 `<style>` 里的转义与注释形式因稍后 `sanitizeRuleList` 读取 CSSOM 归一化后的 `getPropertyValue("src")` 仍能拦住（差值 0），但已缓存样式表的后续声明变更会绕过。本批新增 `decodeCssFontName` 按 CSS Syntax 规则解码反斜杠转义（1–6 位十六进制后可选吞掉一个空白、CRLF 视作一个、行延续忽略、其余转义取字面字符、零值/越界/代理码点替换 U+FFFD）；`rewriteCssLocalFonts` 升级为匹配 `local` 与 `(` 之间及字体名前后可带空白或 `/*...*/` 注释，对双引号/单引号/裸名三种写法先解码再查 BLOCKED_LOCAL；FontFace 构造器的 `rewriteLocalSources` 同步复用同一解码与匹配规则，使转义写法的允许字体仍按允许表处理、转义隐藏名仍改写为缺失字体。单测补充断言注入脚本含 `decodeCssFontName` 与声明级标记。真实 WebView2 复测（`font_css_escape_fix_b95.log`，容器 E2E95FontEsc，macOS 档）：初始 `<style>` 的 `local("Microsoft Y\\61 Hei")`、`local("Microsoft\\20 YaHei")`、`local("Microsoft Y\\000061 Hei")` 三种转义与 `local(/*x*/"Microsoft YaHei")` 前缀/后缀注释全部回落 461.84、差值 0 且 `src` 为 `local("__ihui_missing_font__")`；对已清洗表执行 `setProperty("src", 转义隐藏名)`、`style.src = 转义隐藏名`、`cssText = 'font-family:...;src:转义隐藏名'`、`insertRule(转义隐藏名)`、`setProperty("src", 注释形式)` 全部差值 0 且 `src` 改写为 missing；允许的转义 `local("Ari\\61 l")` 保持 569.44、差值 107.6 且 CSSOM 归一化为 `local("Arial")`；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp95-font-esc-fix-ui.png`，修复前泄漏对照图 `.ihui-agent/tmp/dock-container-fp95-font-esc-leak-ui.png`。回归：第 92 批 `probe_font_final.mjs`、第 93 批 `probe_font_leak3.mjs`、第 94 批 `probe_font_mut.mjs` 在 b95 构建上均退出码 0 且输出 `source=webview2` 截图。局限沿用第 93/94 批：跨域样式表 `sheet.cssRules` 不可读仍是残余边界；`cargo check --tests` 与构建通过，新增断言随单测编译通过，测试二进制仍受既有 0xc0000139 启动限制未运行。第 96 批（字体隔离残余硬边界实测确认：data/blob 样式表已可清洗，跨域样式表 local() 仍为引擎级不可读通道）：在 b95 构建上用真实 WebView2 探针 `probe_font_xorigin.mjs`（`font_sheeturl_leak_b95.log`，容器 E2E96FontSheetUrl，macOS 档）实测三类 `link rel=stylesheet` 样式表：① `data:text/css,...` 与 ② `blob:` URL 样式表同源可读，`sheet.cssRules` 可访问，`@font-face{font-family:"LeakData";src:local("Microsoft YaHei")}` 与 `LeakBlob` 被注入层清洗为 `local("__ihui_missing_font__")`，自定义族 DOM 测宽 461.84 对 monospace 基线 461.84 差值 0；③ 跨端口 `https://127.0.0.1:<port>/evil.css` 跨域样式表加载后 `sheet.cssRules` 读取抛 `SecurityError: Failed to read the 'cssRules' property from 'CSSStyleSheet': Cannot access ...`，注入层无法读取或改写其规则，`LeakCross` 自定义族测宽 629.02、差值 167.19，证实跨域样式表 `local()` 是当前 WebView2/Chromium 同源策略下的引擎级残余通道。结论：JS 注入层已覆盖同源 `<style>`/`<link>`/data/blob/构造样式表/Shadow DOM 与声明级变更，但无法在不读取跨域 CSS 内容的前提下精准屏蔽其中的 `local()`；若用 CSP 禁跨域样式表会破坏正常站点加载 CDN/Google Fonts 样式，若对所有自定义族统一覆盖 fallback 会破坏正常 Web 字体，均不可接受，因此记录为已实测确认的硬边界不强改；真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp96-font-sheeturl-ui.png`。本批无源码改动，纯实测与文档固化。第 97 批（WebView2 CDP Fetch 响应阶段改写跨域样式表，闭环第 96 批引擎级硬边界）：在 b95 注入层基础上新增原生响应拦截链路：① `sync_dock_request_identity` 复用 `container_font_isolation_plan` 返回的 `blocked_local`，按标签缓存到 `dock_request_blocked_local_fonts`；`create_tab` 从已读取的 `container_spec` 计算 `has_font_block`（不额外拿容器锁，避免主线程自锁），经 `install_dock_accelerator` 传给 `install_dock_css_font_intercept`，仅对有待隐藏字体的容器开启 CDP `Fetch.enable`（`urlPattern:"*"`、`resourceType:"Stylesheet"`、`requestStage:"Response"`），并以 `dock_css_font_intercept_tabs` 去重、持有事件回调直至 WebView 销毁；已有标签在 `container_update` 从无字体档位切到有字体档位时，先 `ensure_dock_css_font_intercept_on_webview` 等到 `Fetch.enable` 回执再 `reload`。② 响应阶段 `Fetch.requestPaused` 到达后，`Fetch.getResponseBody` 取回响应体（兼容 gzip 与 base64），Rust `rewrite_css_local_fonts` 按 CSS Syntax 解码转义/注释/单双引号/裸名，只把命中隐藏清单的 `local(...)` 替换为 `local("__ihui_missing_font__")`，其余规则与字符串字面量逐字保留；命中时删除 `content-length`/`content-encoding`/`transfer-encoding` 后走 `Fetch.fulfillRequest` 回填，未命中或读取失败走 `Fetch.continueResponse`，失败再试 `Fetch.continueRequest`，最后才 `Fetch.failRequest`。③ 对同一标签同一 `requestId` 的重复 `Fetch.requestPaused` 做认领去重，避免导航切换或重复派发时第二个处理者再次 continue/fulfill 报 `0x80070057`；仅当 `failRequest` 仍能成功时记告警，请求已被导航取消或已处理时降为调试日志。真实 WebView2 隔离验收（独立可执行文件标识 `com.ihui.desktop.x97` 与独立 profile）：`probe_font_xorigin_fp97.mjs` 中 data/blob/跨埠跨域三类样式表 `local()` 测宽差值全部 0，跨域 `sheet.cssRules` 仍抛 `SecurityError`，benign 样式表生效；`probe_font_xorigin4_fp97.mjs` 覆盖 gzip、缓存二次加载、跨域 iframe，evil 的转义/裸名/注释三通道差值 0，允许字体 `ok`/`escOk` 保持 107.6，iframe `rules=5` 且差值 0，benign 样式表已加载（`cssRules` SecurityError；该探针启用了 `forcedColors`，颜色属性不用于判定）；`probe_font_edge_fp97.mjs` 覆盖 302 跳转、304 重载、404、`@import` 与普通样式表，`benign` 的 `margin-left` 实测 37px，evil/redir/c304/imp 差值均 0，`@import` 样式表 `cssRules` SecurityError，首轮与重载轮一致；`probe_font_sameorigin_fp97.mjs` 覆盖同源未缓存与缓存样式表并自动重载一轮，`margin-left` 保持 37px、自定义字体差值 0；隔离多标签探针还验证了无档位→macOS 档运行时更新后原标签重载即生效（差值 209.02→0）。新增单测 `rewrite_css_local_fonts_only_replaces_blocked_local_entries` 覆盖转义/注释/引号/裸名/字符串误伤/空清单，随 `cargo check` 与构建编译通过；测试二进制仍受既有 `0xc0000139` 启动限制未运行。截图证据：`.ihui-agent/tmp/dock-container-fp97-font-sheeturl-ui.png`、`dock-container-fp97-font-xorigin4-ui.png`、`dock-container-fp97-font-edge-ui.png`、`dock-container-fp97-font-sameorigin-ui.png`。边界：仅 2xx 响应体进入改写，302 跟随到最终响应、304/404/取消请求原样放行；响应体不落入 UTF-8 字符串时原样放行。第 98 批（专用 Worker 同源包装与模块前置顺序修复，补验第 91 批 Worker WebSocket）：第 91 批遗留的 `dws-err`/1006 复查确认根因不是 WebView2 丢失 Worker WebSocket 的容器 UA，而是专用 Worker 一直被包装成 `blob:` 地址后 `location.host` 为空，探针用相对地址拼出 `wss:///ws` 才失败；b98 修复同时暴露出 ES 模块包装使用静态 `import` 会被语法提升、先执行原脚本再执行容器前置脚本，导致模块专用 Worker 指纹回落宿主 `cpu=20/mem=32/Win32`。本批将专用 Worker 也改走与 SharedWorker 相同的同源包装脚本通道（`__ihui_worker_kind=worker`），请求拦截层为 `worker`/`shared` 两类合成容器前置脚本 + 原脚本，blob/data/filesystem 等无法生成同源 HTTP 包装地址时仍回落原有 blob 包装；模块包装统一改用动态 `await import(original)` 保证前置脚本先落地；`WrappedWorker` 先调用 `buildWrappedUrl(url, 'worker', isModule)`，不可包装时才进入原 `spawnWrapped` 兜底。真实 WebView2 隔离 x98 复测（独立可执行标识与独立 profile，Mac Chrome/131 + de-DE 容器）：主页面、专用经典/模块 Worker、跨域 iframe 主页面（自源与跨源目标）、跨域 iframe Worker（自源与跨源目标）、同源 iframe 主页面、经典/模块 SharedWorker、ServiceWorker 两轮共 14 次 WebSocket 握手全部命中服务端，UA 均为容器 Mac Chrome/131、Accept-Language 为 de-DE,de;q=0.9、Origin 为对应页面源；专用经典与模块 Worker 的 `location.href` 为同源包装地址、`location.host` 为 `127.0.0.1:<port>`、`origin`/`self.origin` 与页面一致，相对 `wss://` WebSocket 从旧版 error/1006 恢复为 open；Worker 指纹回读（经典与模块专用 Worker、跨域 iframe Worker、经典与模块 SharedWorker）均为容器 `cpu=8`、`mem=16`、`MacIntel`、`de-DE`、`Asia/Tokyo`、容器 UA，无宿主 `cpu=20/mem=32/Win32`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp98-ws-x98-ui.png`；日志 `.ihui-agent/tmp/ws_b98_x98_final2.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b98_ws_x98.mjs`。新增单测 `dock_worker_wrapper_serves_shared_and_dedicated_worker_scripts` 随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 99 批（WorkerLocation 隐藏同源包装查询标记）：第 98 批交付时声明的残留边界中，Worker 内主动读 `location.href`/`location.search`/`String(location)` 会看到同源包装 URL 的 `__ihui_worker_wrap=1&__ihui_worker_kind=...&__ihui_worker_module=...&__ihui_worker_orig=...` 查询标记。本批在 Worker 前置脚本里检测当前地址带 `__ihui_worker_wrap=1` 时，用 `__IHUI_ORIG_BASE_URL__`（原始脚本 URL）重定义 `WorkerLocation.prototype` 的 href/origin/protocol/host/hostname/port/pathname/search/hash getter 与 toString，getter/toString 经 `__ihuiMarkNative` 保持 `function get href() { [native code] }` 形态；blob/data 兜底地址不含包装标记，保持原生 blob: URL 行为不变。真实 WebView2 隔离 x98 复测（Mac Chrome/131 + de-DE 容器）：专用经典 Worker、专用模块 Worker、经典 SharedWorker 的 location 全字段均回到原脚本 URL（search 为空、String(location) 一致、`Object.prototype.toString.call(location)` 为 `[object WorkerLocation]`、`JSON.stringify` 为 `{}`、无自有 location 属性、getter 呈 native code）；模块专用 Worker 与模块 SharedWorker 的 `import.meta.url` 为原始模块地址；blob 包装兜底 Worker 的 location 仍为 `blob:` 地址；6 次 WebSocket 握手 UA 均为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`、Origin 为页面源，Worker 指纹均为容器 `cpu=8`、`mem=16`、`MacIntel`、`de-DE`、`Asia/Tokyo`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp99-loc-ui.png`；日志 `.ihui-agent/tmp/loc_b99_x98.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b99_loc.mjs`。边界：模块 SharedWorker 走动态 `await import` 包装时，连接事件可能在 onconnect 注册前派发，使用 onconnect 的模块 SharedWorker 收不到连接（top-level 代码与指纹正常），留待下一批处理。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 100 批（模块 SharedWorker onconnect 桥接）：第 99 批复测发现模块 SharedWorker 经顶层 `await import` 包装加载原脚本时，连接事件可能在原脚本注册 `onconnect` 之前派发而丢失连接；诊断探针进一步确认 WebView2 把 `onconnect` 装成 Worker 全局对象 `self` 自有的可配置访问器（`SharedWorkerGlobalScope.prototype` 上没有自有描述符），原桥接只查原型链因此未生效。本批在 Worker 前置脚本针对 SharedWorker 环境提前用原生 `addEventListener('connect')` 挂接监听暂存早到连接事件，重定义 `self` 自有 `onconnect` 访问器并在 `onconnect` 或 `addEventListener('connect')` 注册时补发暂存端口，同时包装 `EventTarget.prototype.addEventListener/removeEventListener` 的 connect 分支；getter/setter/方法经 `__ihuiMarkNative` 保持 `[native code]` 形态，专用 Worker 无 SharedWorkerGlobalScope 不受影响。真实 WebView2 隔离 x98 复测（Mac Chrome/131 + de-DE 容器）：模块 SharedWorker 的 top-level 回读、`onconnect` 命中、`addEventListener('connect')` 命中全部到达服务端；经典/模块 SharedWorker 与经典/模块专用 Worker 共 4 次 WebSocket 握手全部到达且 UA 为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`、Origin 为页面源，`location` 与 `import.meta.url` 保持原始 URL、search 为空、getter 呈 native code；blob 包装兜底 Worker 的 location 仍为 `blob:` 地址。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp100-shared-connect-ui.png`；日志 `.ihui-agent/tmp/shared_connect_b100_final.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b100_shared.mjs`。单测断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 101 批（WorkerLocation 品牌校验与原始 query/hash 保留）：第 99 批改写 WorkerLocation 的 getter/toString 时闭包直接返回常量、未校验 `this`，页面可通过 `WorkerLocation.prototype` 描述符调用 `get.call({})`/`toString.call({})` 探测出非原生实现；同时当时只验证了无查询串的 Worker 地址。本批在地址 getter 与 toString 中增加 `this !== 原始 location` 即抛 `TypeError('Illegal invocation')` 的品牌校验，错误类型与文案与原生 blob Worker 对照逐字一致；真实 WebView2 隔离 x101 复测（Mac Chrome/131 + de-DE 容器）：专用 Worker 地址 `/dw.js?foo=1&bar=2#frag` 的 href/search/hash/String(location)/getter 回读完整保留原始 `?foo=1&bar=2` 与 `#frag`，不出现包装查询串；blob 兜底 Worker、模块专用 Worker、经典/模块 SharedWorker 的 getter 与 toString 对错误 this 均抛 `TypeError:Illegal invocation`；四类 Worker 共 4 次 WebSocket 握手全部到达且 UA 为容器 Mac Chrome/131、Accept-Language 为 `de-DE,de;q=0.9`，模块 Worker 的 `import.meta.url` 保持原始模块地址。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp101-brand-ui.png`；日志 `.ihui-agent/tmp/brand_b101.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b101_brand.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 102 批（Worker 错误堆栈与 Resource Timing 隐藏包装 URL）：继续复查第 101 批遗留的 Worker 异常堆栈/错误事件包装地址暴露时，基线实测发现两条真实泄漏：① 页面 `performance.getEntriesByType('resource')`、`getEntriesByName` 与 `PerformanceObserver` 条目 `name`/`toJSON` 暴露所有专用 Worker 完整包装 URL（含 `__ihui_worker_wrap=1&__ihui_worker_kind=...&__ihui_worker_orig=...`）；② Worker 内 `try/catch` 的 `err.stack` 与 `self` 的 `error` 事件堆栈含经典/共享 Worker 经 `importScripts` 的包装脚本调用帧（模块 Worker 与页面 `ErrorEvent.filename` 已为原始 URL）。本批实现：① Worker 前置脚本用 `Error.prepareStackTrace` 按 `getFileName()` 是否含 `__ihui_worker_wrap=1` 或等于原始包装地址（blob/HTTP 包装，且不等于原始基址）过滤包装帧，内部 `stackTraceLimit` 预留余量并按页面可见值截断；用 Proxy 包装原生 `Error` 隐藏 `prepareStackTrace`、维护页面可见 `stackTraceLimit` 与自定义 `prepareStackTrace` 透传（传入过滤后调用帧），把 `Error.prototype.constructor` 与各原生错误构造器的 `__proto__` 指向 Proxy，经 `__ihuiMarkNative` 呈现 `function Error() { [native code] }`。② 页面预置脚本在 Worker 包装后新增 Resource Timing 清洗：`Performance.prototype.getEntries/getEntriesByType/getEntriesByName`、`PerformanceResourceTiming.prototype.toJSON`、`PerformanceObserver` 构造器/原型及回调列表与 `takeRecords()` 返回 Proxy 条目，按 `__ihui_worker_orig` 或 Blob 包装地址映射还原原始 URL，保持零自有属性、`instanceof`/`constructor`/`Object.prototype.toString` 与原生一致，`getEntriesByName` 同时支持按原始 URL 命中并隐藏直接按包装 URL 查询，包装方法/构造器经 `__ihuiMarkNative` 保持 native code 形态。真实 WebView2 隔离 fp102 复测（独立可执行标识 `com.ihui.desktop.x98` 与独立 profile，Mac Chrome/131 + de-DE + Asia/Tokyo 容器）：页面 9 条 Resource Timing/PerformanceObserver 回调/`takeRecords()` 均无包装 URL 泄漏，7 个 Worker 条目 `name`/`toJSON().name` 还原原始 `/err_*.js?x=1` 或 `.mjs?x=1`，`getEntriesByName('/err_caught.js?x=1')` 命中 1 条，Observer 回调内 `getEntriesByName('/perf-probe.txt?x=1')` 与 `/err_caught.js?x=1` 最大均命中 1 条，`PerformanceObserver.toString()` 为 `function PerformanceObserver() { [native code] }`，`takeRecords` 返回 9 条原始名且 0 泄漏；Worker 内经典/共享/模块/嵌套/异步错误与页面 `error` 事件 `filename` 全部为原始 URL，`err.stack` 仅保留原始脚本帧，`Error.prepareStackTrace` 对外不可见、`Error.stackTraceLimit` 页面值/描述符为 10、深递归 10 帧、设 3 后仅 3 帧、自定义 `prepareStackTrace` 收到 10 帧且清空后恢复隐藏，原生 TypeError/`Error.captureStackTrace` 堆栈干净；blob 兜底 Worker 的 `location.href` 仍为包装 blob URL（引擎不可变 Blob URL 映射硬边界），其错误堆栈包装帧已过滤。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp102-err-ui.png`；基线泄漏日志 `.ihui-agent/tmp/err_b102_base.log`；修复验收日志 `.ihui-agent/tmp/err_b102_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b102_err.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 103 批（blob/data/filesystem 兜底 Worker 的 WorkerLocation 还原）：第 99/101 批只对带 `__ihui_worker_wrap=1` 查询标记的同源包装地址还原 `WorkerLocation`，blob/data/filesystem 兜底 Worker 实际加载的是包装后的新 blob URL（与页面创建的原始 blob URL 或 data URL 不同），导致 Worker 内读 `location.href`/`String(location)`/`location.pathname` 可看到包装 blob 地址，与原生 Worker 行为不一致。本批在 Worker 前置脚本识别 `location.href` 为 `blob:` 且 `__IHUI_ORIG_BASE_URL__` 与当前地址不同的兜底包装，复用第 99/101 批的 WorkerLocation 原型 getter/toString（含 this 品牌校验与 `[native code]` 伪装）把 href/origin/protocol/host/hostname/port/pathname/search/hash/toString 全部还原为原始 blob/data/filesystem URL；同源 HTTP 包装路径与未包装 worker 不受影响。真实 WebView2 隔离 fp103 复测（独立可执行标识 `com.ihui.desktop.z03` 与独立 profile，Mac Chrome/131 + de-DE + Asia/Tokyo 容器）：blob 经典/模块专用 Worker、blob 经典/模块 SharedWorker、data 经典/模块专用 Worker、data 经典/模块 SharedWorker、HTTP 专用/SharedWorker 回归与 Worker 内嵌套创建 blob Worker 共 11 项 `eqHref=true`/`eqStr=true`，`location.href`/`String(location)` 与页面原始地址逐字一致，`origin` 为页面源或 `null`（data URL）、`protocol` 为 `blob:`/`data:`/`https:`，`Object.prototype.toString.call(location)` 为 `[object WorkerLocation]`、`JSON.stringify(location)` 为 `{}`、零自有属性、getter/toString 均 `[native code]`；各 Worker 指纹仍为容器 `cpu=8/mem=16/MacIntel/de-DE/Asia/Tokyo`。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp103-loc-ui.png`；基线泄漏日志 `.ihui-agent/tmp/b103_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b103_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b103_loc.mjs`。新增断言随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 104 批（`target="_blank"` 原生弹窗继承发起标签身份容器）：第 103 批收口后复查 `window.open`/新窗口路径发现，页面脚本 `window.open` 通道已走 `new_popup_tab` 继承父标签容器，但 WebView2 原生 `NewWindowRequested` 事件（`<a target="_blank">` 等原生弹窗）在回调里直接调用 `new_tab(&app_spawn, Some(uri))`，只按当前选中容器建标签；多容器并存时，Mac/de-DE 容器 B 里的 `target="_blank"` 会落到仍处于选中态的 Windows/en-US 容器 A，导致弹窗指纹（platform/cpu/mem/language/timezone/UA）和登录态与发起页不一致。本批抽出唯一规则 `popup_target_container_for`（优先发起标签所在容器，缺席时回落选中容器），让 `new_popup_tab` 与 `NewWindowRequested` 回调共用；原生弹窗按发起 tab_id 所在容器调用 `new_tab_in_container`，日志带 container，新增单测 `popup_target_container_inherits_opener_tab_not_active`。真实 WebView2 隔离 fp104 复测（独立可执行标识 `com.ihui.desktop.z04` 与独立 profile）：容器 B（Mac/de-DE/8核/16G/Asia/Tokyo/macos 字体）标签为可见发起页、当前选中容器 A（Windows/en-US/4核/8G/America/New_York/windows 字体）时，经停靠浏览器真实鼠标 CDP 点击 `<a target="_blank" href="/popup">`：修复后新标签容器与发起标签同为容器 B，弹窗内 `platform=MacIntel`、`cpu=8`、`mem=16`、`lang=de-DE`、`tz=Asia/Tokyo`、UA 为 Mac Chrome/131，全部与发起页一致；基线 fp103 对照日志证明旧实现弹窗落到容器 A（`POPUP_CONTAINER c2 EXPECTED c3 MATCH false`）。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp104-popup-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp104-popup-base-ui.png`、`.ihui-agent/tmp/b104_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b104_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b104_popup.mjs`。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 105 批（非 UTF-8 编码跨域样式表 local() 字体清洗）：第 97 批新增的跨域样式表响应拦截只用 `String::from_utf8` 解析响应体，遇到 GBK、Latin-1 等 ASCII 兼容非 UTF-8 编码或 UTF-16 BOM / Content-Type charset 声明时直接放行原始样式表，导致 `@font-face{src:local("Microsoft YaHei")}` 绕过清洗。真实 WebView2 基线 fp104 探针（独立可执行标识 `com.ihui.desktop.z04` 与独立 profile，macOS 字体档容器）实测跨端口样式表：`@charset "GBK"`、UTF-16LE BOM、`@charset "ISO-8859-1"` 三种非 UTF-8 编码下 DOM span 测宽均为 629.02、对 monospace 基线 461.84 差值 167.19，而合法 UTF-8 对照差值 0，证明宿主 Windows 字体仍可被识别。本批在 Rust 侧新增样式表字节级解码/回写入口 `rewrite_css_local_fonts_response`：先识别 UTF-16LE/BE BOM 与 Content-Type 的 charset（utf-16le/utf-16be/utf-16），再尝试 UTF-8；其余 ASCII 兼容非 UTF-8 编码用逐字节拉丁映射保留原始高位字节，清洗后按原编码逐字节回写，未命中隐藏字体清单时返回 None 直接放行；响应处理器把 Content-Type 传入解码器，改写后的字节经 base64 回填 Fetch.fulfillRequest。新增单测 `rewrite_css_local_fonts_handles_non_utf8_stylesheets` 覆盖 GBK、UTF-16LE BOM、UTF-16LE 无 BOM + charset、Latin-1 与合法 UTF-8 不改写。真实 WebView2 隔离 fp105 复测（独立可执行标识 `com.ihui.desktop.z05` 与独立 profile，同一 macOS 字体档容器）：utf8/gbk/utf16le/latin1 四类跨域样式表 DOM 测宽均为 461.84、差值 0，benign.css margin-left 仍为 37px 无回归。真实 WebView2 截图 `.ihui-agent/tmp/dock-container-fp105-css-enc-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp105-css-enc-base-ui.png`、`.ihui-agent/tmp/b105_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b105_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b105_css_encoding.mjs`。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 106 批（切换字体档位后 HTTP 缓存绕过 local() 字体清洗）：第 105 批修复后仍存在跨文档缓存绕过：先在允许宿主字体的 windows 档位访问站点时，跨域样式表的原始响应已被浏览器 HTTP 缓存；随后把容器切到 macOS 档位，`embedded_browser_dock_container_update` 虽然补开 Fetch 响应拦截并刷新，但样式表直接由缓存供给，连网络请求/304 都不产生，响应拦截里的 local() 清洗没有机会执行。真实 WebView2 基线 fp105 探针（容器 `E2E106Css304`，跨端口 `/cache.css` 带 ETag `"v1"` 与 `Cache-Control: max-age=3600`）实测：切换前 span 629.02、monospace 基线 461.84、差值 167.19；切换后仍 629.02/167.19（宿主字体泄漏），服务端命中 1 次、304 命中 0 次，判定 FAIL。本批在 `embedded_browser_dock.rs` 新增 `dock_font_isolation_cache_cdp_calls`，通过 CDP `Network.enable` + `Network.setCacheDisabled` 在确有需屏蔽字体时关闭该标签 HTTP 缓存：新标签首次导航前的容器 CDP 调用注入该开关；已有标签的容器更新路径按最新阻断字体清单动态打开或恢复缓存（无阻断字体时恢复默认缓存策略，不拖累普通标签）；刷新强制走网络重新经过 Fetch 响应拦截并由已修复的编码解码/回写逻辑清洗。新增单测 `font_isolation_cache_cdp_calls_toggle_cache_disabled`。真实 WebView2 隔离 fp106 复测（独立可执行标识 `com.ihui.desktop.z06` 与独立 profile）：切换 macOS 档后 `/cache.css` 再次发出网络请求（hits=2、命 304=0），DOM 测宽 461.84、基线 461.84、差值 0，判定 PASS。真实修复截图 `.ihui-agent/tmp/dock-container-fp106-css-cache-ui.png`；基线截图/日志 `.ihui-agent/tmp/dock-container-fp106-css-cache-base-ui.png`、`.ihui-agent/tmp/b106_loc_base.log`；修复验收日志 `.ihui-agent/tmp/b106_loc_fix.log`；探针 `.ihui-agent/tmp/e2e_fp80/probe_b106_css_304.mjs`（基线）与 `.ihui-agent/tmp/e2e_fp80/probe_b106_fixcheck.mjs`（修复验收）。新增单测随 `cargo check --tests` 与构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 107 批（ServiceWorker CacheStorage 缓存样式表隔离与 WebView2 159 扁平会话注入）：针对第 106 批未覆盖的 ServiceWorker 拦截面，先用真实 WebView2 探针核查：① WebView2 159 上原第 74–81 批的非扁平 `Target.sendMessageToTarget` 会话注入返回 `0x80070057 参数错误`，被 `waitForDebuggerOnStart` 暂停的 ServiceWorker 一直无法放行，页面 `navigator.serviceWorker.register()` 永不返回（基线 fp106 探针 `RESULT null`、`VERDICT FAIL`，日志 `.ihui-agent/tmp/b107_fp106_live.log`）；② 对已放行的 SW 实测，当字体隔离档屏蔽宿主字体时，原链路已有 Fetch 响应拦截（以及同源 CSSOM 清洗兜底）能清洗 SW CacheStorage 返回的样式表，但为封死流式/不透明响应等边界，本批仍增加第三项 CDP `Network.setBypassServiceWorker` 显式旁路 ServiceWorker。修复：在 `embedded_browser_dock.rs` 新增基于 `ICoreWebView2_11::CallDevToolsProtocolMethodForSession` 的 `call_dock_cdp_session_method`，`Target.setAutoAttach` 与 `Target.attachToTarget` 改为 `flatten:true`；`handle_service_worker_attached` 先经扁平会话调用 `Runtime.runIfWaitingForDebugger` 放行，再 `Runtime.enable` 并循环 `Runtime.evaluate(prelude)` 直到拿到无异常回执（3s 期限），记录 prelude 指纹；`patch_container_service_workers` 的后置注入也改用扁平会话；`dock_font_isolation_cache_cdp_calls` 由 2 项扩为 3 项（`Network.enable`、`Network.setCacheDisabled`、`Network.setBypassServiceWorker`），单测断言同步更新。真实 WebView2 隔离 fp107 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：SW 启动前注入确认回执日志“已在 ServiceWorker 启动前注入容器指纹(已确认回执)”，页面 `controller=true`，两条 SW CacheStorage 样式表链接均由网络层返回（服务端日志 `main sw-cross.css network hit (ServiceWorker bypassed)`、`main sw-same.css network hit`），`LeakSW`/`LeakSame` 的 `@font-face src` 均已改写为 `local("__ihui_missing_font__")`，`span=461.84`、`base=461.84`、`diff=0`，判定 PASS；修复截图 `.ihui-agent/tmp/dock-container-fp107-sw-cache-ui.png`，验收日志 `.ihui-agent/tmp/b107_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b107_sw_cache.mjs`。新增/调整单测随 `cargo check --tests` 与 fp107 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 108 批（2026-12-25，屏幕可用区域按平台系统栏扣减）针对真实 WebView2 诊断发现的 `screen.availWidth/availHeight` 恒等于整屏宽高问题，新增 `container_screen_avail_inset`，在保持 `screen.width/height` 不变的同时，按容器平台扣减系统栏后注入 `AW/AH`：移动端 0、macOS 菜单栏 25px、Linux 面板 27px、Windows 任务栏 40px（未指定平台按宿主 Windows 口径）；同步让 `Screen.prototype`/`screen` 的 `availWidth/availHeight`、`getScreenDetails()` 的 `ScreenDetailed` 可用宽高以及 `outerWidth/outerHeight` 的屏幕可用区域上限夹取全部改用 `AW/AH`，并新增单测 `container_screen_avail_area_follows_platform_chrome` 覆盖默认 Windows、macOS、Linux、移动端与仅配置高度场景。真实 WebView2 隔离 fp108 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：macOS 容器 `900×1600` 下基线 `avail=900×1600`、`ScreenDetails={aw:900,ah:1600}` 判定 FAIL；修复后 `avail=900×1575`、`ScreenDetails={aw:900,ah:1575}`、`availHeight===height=false`、`outerHeight=992<=availHeight` 判定 PASS；基线截图 `.ihui-agent/tmp/dock-container-fp108-screen-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp108-screen-ui.png`，验收日志 `.ihui-agent/tmp/b108_screen_fix2_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b108_screen_avail.mjs`。新增/调整单测随 `cargo check --tests` 与 fp108 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 109 批（2026-12-25，移动端容器隐藏桌面专属 Window Management API）实测 Android 容器在 WebView2 宿主上仍暴露 `getScreenDetails` / `ScreenDetails` / `ScreenDetailed` / `screen.isExtended`；在屏幕脚本 `HAS_SCREEN` 分支中加入 `MOBILE` 判定：移动端容器删除 `window` 与 `Window.prototype` 上的 `getScreenDetails`、删除 `ScreenDetails`/`ScreenDetailed` 全局构造器、删除 `Screen.prototype` 与 `screen` 实例上的 `isExtended`；桌面容器继续走原单屏 `ScreenDetails` 拦截。新增单测 `mobile_screen_script_hides_desktop_window_management_api` 覆盖移动端与桌面分支。真实 WebView2 隔离 fp109 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建，修复源码不含该临时开关）：Android 容器（Linux armv8l、`800×1600`、`maxTouchPoints=5`）基线 `getScreenDetails=function` / `in window=true` / `ScreenDetails=function` / `ScreenDetailed=function` / `screen.isExtended=false` 判定 FAIL；修复后四类接口均 `typeof=undefined` 且 `in=false`、`screen.isExtended` 为 `undefined`、判定 PASS；macOS 桌面容器回归探针仍 PASS（`getScreenDetails` 可调用、`avail=900×1575`）。基线截图 `.ihui-agent/tmp/dock-container-fp109-mobile-wm-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp109-mobile-wm-ui.png`，桌面回归截图 `.ihui-agent/tmp/dock-container-fp109-desktop-regress-ui.png`，验收日志 `.ihui-agent/tmp/b109_wm_fix_live.log` 与 `.ihui-agent/tmp/b109_desktop_regress2_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b109_mobile_wm.mjs` 与 `.ihui-agent/tmp/e2e_fp80/probe_b108_screen_avail.mjs`。新增单测随 `cargo check --tests` 与 fp109 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 110 批（2026-12-25，停靠浏览器设备模拟命令补进 Tauri invoke_handler）针对 Tauri 命令登记三处不同步问题：`embedded_browser_dock_emulate` 已在 `build.rs` 命令表与 `capabilities/default.json` 放行且在 `embedded_browser_dock.rs` 实现，但 `lib.rs` 的 `generate_handler!` 漏注册，远程主页面直接 `invoke('embedded_browser_dock_emulate',{params})` 返回 `Command embedded_browser_dock_emulate not found`（此前只能绕行 `embedded_browser_agent(action:'emulate')`）；本批在 `lib.rs` 的 `embedded_browser_dock_network_conditions` 后补入 `embedded_browser_dock::embedded_browser_dock_emulate` 注册。修复后核对 `build.rs` 中 79 个 `embedded_browser_dock_*` 命令全部在 `lib.rs` 命中，缺失数为 0。真实 WebView2 隔离 fp110 复测（测试执行用仅关闭税局保活后台标签干扰的诊断构建 `com.ihui.desktop.z07`，修复源码不含该临时开关）：基线 fp109 直接 invoke 报 `Command embedded_browser_dock_emulate not found` 判定 FAIL；修复后 `get→set→reset→get` 全成功，`set` 后 `innerWidth/innerHeight=412×915`、`Intl` 区域 `fr-FR`、时区 `America/New_York`、CSS 深色 `rgb(9, 9, 9)` 生效，同时 JS `matchMedia` 保持容器 `light`、`navigator.language` 保持 `de-DE`、`screen` 保持 `1440×900`；`reset` 后全部恢复容器值，17 项检查全真判定 PASS。基线截图 `.ihui-agent/tmp/dock-container-fp110-emulate-base-ui.png`，修复截图 `.ihui-agent/tmp/dock-container-fp110-emulate-ui.png`，验收日志 `.ihui-agent/tmp/b110_emulate_base_live.log` 与 `.ihui-agent/tmp/b110_emulate_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b110_emulate_direct.mjs`。本批改动随 `cargo check --tests`（RC=0）与 fp110 构建编译通过（测试二进制仍受既有 `0xc0000139` 启动限制未运行）。第 111 批（2026-12-25，停靠视口大于配置屏幕时的有效屏幕撑开与几何一致性）解决第 108 批复测遗留的三项硬边界：① 停靠视口宽 1699 大于容器配置屏幕宽 900 时 `innerWidth>screen.width` 且 `outerWidth===innerWidth`；② `screen.orientation.type`（按屏幕宽高）与 `matchMedia`/CSS orientation（按视口宽高）不一致；③ 非整数 DPR 1.75 下 `visualViewport.width=1699.3333740234375` 与 `innerWidth=1699` 存在小数差。做法：注入脚本新增 `screenDims`/`screenAvail`/`screenOrientationType`，配置了屏幕宽高时把有效屏幕宽高动态撑到至少容纳窗口外框（宽 +16px、高 +88px）再叠加平台系统栏扣减（macOS 25px/Windows 40px/Linux 27px），`screen`/`ScreenDetails`/`outerWidth`/`outerHeight`/`matchMedia` 的 device-width/device-height/device-aspect-ratio/`screen.orientation` 全部实时读取同一口径；Rust 侧新增 `container_effective_screen_dims` 与当前停靠矩形视口线索，使 CDP `Emulation.setDeviceMetricsOverride` 的 screenWidth/screenHeight 与 JS 同源，新增 180ms 防抖 `schedule_dock_screen_cdp_sync` 在 bounds/切换标签后重下发，保证 CSS `(device-width)`/`(device-height)` 与 JS 同步，相同有效尺寸去重；`visualViewport` width/height getter 按 innerWidth/innerHeight 归一化亚像素差并沿用 `__ihuiMarkNative` 伪装原生 getter 与品牌校验。真实 WebView2 隔离 fp111（容器 E2E111Final：Mac Chrome/131、dpr 1.75、screen 900×1600、停靠视口 1699×904）基线 fp110 判 FAIL（screen 900×1600、outer 1699×992 且 outerWidth===innerWidth、orientation portrait-primary 对 matchMedia landscape=true、visualViewport 1699.333374、CSS 实际仍 900×1600），修复后判 PASS：screen 1715×1600、avail 1715×1575、outer 1715×992、orientation landscape-primary、ScreenDetails 1715×1600/1715×1575/landscape-primary、visualViewport 1699×904 且 getter 为 `[native code]`、CSS device-width/height 1715×1600 命中、九项检查全 true；同时回归第 108 批 `probe_b108_screen_avail.mjs` PASS（avail 1715×1575、outer<=avail、ScreenDetails 同步）。`cargo check --tests` RC=0。截图 `.ihui-agent/tmp/dock-container-fp111-base-ui.png` 与 `.ihui-agent/tmp/dock-container-fp111-geometry-ui.png`，验收日志 `.ihui-agent/tmp/b111_base_live.log` 与 `.ihui-agent/tmp/b111_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b111_viewport_screen.mjs`。单测新增 `container_effective_screen_dims_fit_dock_viewport` 并更新屏幕可用区/方向断言。第 112 批（2026-12-25，移动端容器按 UA 版本隐藏桌面专属 API）按真实 Android Chrome 能力表对齐手机端 API 可见性，解决配置 Android/iPhone 等移动 UA 的容器仍暴露桌面宿主 WebView2 专属 API 的问题。做法：Rust 新增 `container_ua_major_after` 与 `container_mobile_hide_desktop_apis`，桌面 UA 隐藏清单为空，移动端统一隐藏 `documentPictureInPicture`/`DocumentPictureInPicture`、`launchQueue`/`LaunchQueue`/`LaunchParams`、`queryLocalFonts`/`FontData` 及第 109 批 Window Management API `getScreenDetails`/`ScreenDetails`/`ScreenDetailed`/`screen.isExtended`；按 UA 版本保留 Android 新版本能力：File System picker 仅 Android+Chrome≥132、WebUSB 仅 Android+Chrome≥117、Web Serial 仅 Android+Chrome≥148、WebHID 仅 Android 17 及以上且 Chrome≥158，非 Android 移动端（iPhone/iPad）全部隐藏；注入脚本新增 `__ihuiMobileDesktopApiHidden` 区块，分别在 `window`/`Window.prototype` 与 `navigator`/`Navigator.prototype` 上删除目标属性并回补 undefined，同时删除 Screen 的 `isExtended`；仅移动端 UA 时 `container_fingerprint_script` 也强制注入；字体注入脚本用 `if (!__IS_MOBILE__)` 保护 `queryLocalFonts`。新增单测 `container_mobile_hides_desktop_only_apis_by_ua_version`，`cargo check --tests` RC=0。真实 WebView2 隔离 fp112 验收：Android 14 Pixel 8 Chrome/131 容器基线 fp111 判 FAIL（hideWindow=false、hideNavigator=false，泄漏 showOpenFilePicker/showSaveFilePicker/showDirectoryPicker、documentPictureInPicture/DocumentPictureInPicture、launchQueue/LaunchQueue/LaunchParams、queryLocalFonts/FontData、HID/HIDDevice/HIDConnectionEvent/HIDInputReportEvent、Serial/SerialPort 以及 navigator.hid/serial），修复后判 PASS（上述隐藏项全部 undefined/缺失，window.USB 与 navigator.usb/share/keyboard/bluetooth 保留）；Android 17 Pixel 10 Chrome/160 容器 PASS（picker/WebHID/Web Serial/WebUSB 按版本保留，PiP/LaunchQueue/queryLocalFonts/getScreenDetails 仍隐藏）；macOS Chrome/131 桌面容器回归 PASS（getScreenDetails、picker、PiP、launchQueue、queryLocalFonts、HID/Serial/USB 与 navigator.hid/serial/usb/share/keyboard 全部保留）。截图 `.ihui-agent/tmp/dock-container-fp112-base-a131-ui.png`（基线 FAIL）、`.ihui-agent/tmp/dock-container-fp112-a131-ui.png`（修复 PASS）、`.ihui-agent/tmp/dock-container-fp112-a160-ui.png`（Android 160 PASS）、`.ihui-agent/tmp/dock-container-fp112-mac-ui.png`（桌面回归 PASS），日志 `.ihui-agent/tmp/b112_base.out`、`b112_fix.out`、`b112_more.out`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b112_mobile_apis.mjs`。第 113 批（2026-12-25，移动端容器 UA-CH platform/platformVersion/model 与真实 Chrome 对齐）解决 Android 容器同时配置 `navigator.platform='Linux armv8l'` 时，客户端提示（UA-CH，User-Agent Client Hints，浏览器把平台/版本/机型以结构化字段告诉网页和请求头的机制）被 platform 字符串误判成桌面 Linux（`platform='Linux'`、`platformVersion='6.8.0'`、`model=''`、architecture=x86、请求头同为 Linux）的问题。做法：Rust 新增 `container_ua_android_version`（把 Android 主版本归一为三段如 `14.0.0`）与 `container_ua_android_model`（从 `Android <ver>; <model>` 提取机型并剥离 ` Build/...`）；`container_ua_metadata_value` 对 Android UA 优先按 UA 推导 `platform=Android`、版本、`arm` 与机型，桌面 UA 仍按 platform 覆盖；主线程注入脚本 `detect()` 增加 model 并解析 Android 版本/机型，`PLATFORM_OVERRIDE` 对 Android/iPhone/iPad 只覆盖 `navigator.platform`，保留 UA 推导的 os/ver/arch/model；Worker 模板 `osInfo` 同样优先按 Android/iPhone/iPad UA 推导，`getHighEntropyValues` 分别回填 `info.model` 与 `workerModel`；新增单测 `container_android_uach_platform_model_follows_ua_not_linux_nav_platform`，`cargo check --tests` RC=0。真实 WebView2 隔离验收（独立测试标识 `com.ihui.desktop.z08` 的 fp113z 二进制，规避并发会话占用 z07 单实例）：Android 14 Pixel 8 Chrome/131 容器基线 fp112 判 FAIL（pagePlatform/pageVersion/pageModel/headerPlatform/headerModel/headerVersion/workerPlatform/workerVersion/workerModel 均 false），修复后 fp113 判 PASS（主线程/请求头/Worker 全为 platform=Android、platformVersion=14.0.0、model=Pixel 8、architecture=arm、headers Mobile=?1）；Android 12 Redmi Note 11 Chrome/120 PASS（12.0.0/Redmi Note 11）；macOS Chrome/131 桌面回归 PASS（macOS/14.6.0/空 model/arm）。截图 `.ihui-agent/tmp/dock-container-fp113-base-a14-ui.png`（基线 FAIL）、`.ihui-agent/tmp/dock-container-fp113-base-mac-ui.png`（基线 mac PASS）、`.ihui-agent/tmp/dock-container-fp113-a14-ui.png`（修复 a14 PASS）、`.ihui-agent/tmp/dock-container-fp113-a12-ui.png`（修复 a12 PASS）、`.ihui-agent/tmp/dock-container-fp113-mac-ui.png`（修复 mac PASS），日志 `.ihui-agent/tmp/b113_base.out`、`b113_fix.out`、`b113_fix_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b113_uach.mjs`。第 114 批（2026-12-25，停靠容器屏幕方向角与有效屏幕方向对齐）：本批以第 113 批完整停靠指纹源码为基础叠加改动，同时恢复并发主线合并覆盖掉的停靠浏览器指纹实现；真实 WebView2 全量审计发现，Android 竖屏配置（800×1600）在横屏停靠视口下有效屏幕撑开为 1537×1600 仍是 portrait-primary:0，window.orientation=0，而 CSS orientation=landscape=true；macOS 竖屏屏幕（900×1600）被停靠横屏视口撑开后同样出现 screen.orientation 与 CSS 方向互相拆穿。做法：Rust 侧 `container_effective_screen_dims` 记录是否因停靠视口大于配置屏幕而撑开，移动端容器（或已撑开的桌面容器）在视口方向与有效屏幕方向相反时交换有效宽高，桌面未撑开的小窗口保持原屏幕方向（竖屏显示器允许开横屏小窗）；JS 注入脚本 `screenDims` 按同一规则同步交换，保证 screen/ScreenDetails/CDP screenWidth/screenHeight/matchMedia device-width/device-height 与 CSS orientation 同源。注入层新增 `screenOrientationAngle`，`ScreenOrientation.prototype.angle`、`screen.orientation.angle` 与 `window.orientation` 改为 getter：移动端横屏返回 90、竖屏返回 0，桌面恒 0（均按原生 getter 形态注册）。新增单测 `container_effective_screen_dims_align_orientation_with_viewport` 并补充脚本断言，`cargo check --tests` RC=0（测试二进制仍受既有 0xc0000139 启动限制未运行）。真实 WebView2 隔离验收（独立测试标识 `com.ihui.desktop.z09` 的 fp114z 二进制）：基线 fp113z 判 FAIL（a14 screen=1537×1600、orientation=portrait-primary:0、window.orientation=0、CSS landscape=true；macPortrait 同样 FAIL；mac 1440×900 回归 PASS）；修复后 fp114z 四场景全 PASS：a14（Pixel 8、800×1600、停靠视口 1521×584）交换为 screen=1600×1537、avail=1600×1537、orientation=landscape-primary:90、window.orientation=90、CSS landscape=true/portrait=false、outer=1537×672<=avail；a14Tall（SM-X910、1600×2560）交换为 screen=2560×1600、orientation=landscape-primary:90、window.orientation=90；mac（1440×900）screen=1537×900、avail=1537×875、orientation=landscape-primary:0、window.orientation=0；macPortrait（900×1600）撑开并交换为 screen=1600×1537、avail=1600×1512、orientation=landscape-primary:0、window.orientation=0；四场景 deviceWidthMatches/deviceHeightMatches/screenCoversViewport/outerFitsAvailable/visualViewportFitsScreen 共 12 项检查全 true。截图 `.ihui-agent/tmp/dock-container-fp114-orient-base-a14-ui.png`（基线 FAIL）、`dock-container-fp114-orient-base-macPortrait-ui.png`（基线 FAIL）、`dock-container-fp114-orient-final-a14-ui.png`、`dock-container-fp114-orient-final-a14Tall-ui.png`、`dock-container-fp114-orient-final-mac-ui.png`、`dock-container-fp114-orient-final-macPortrait-ui.png`（修复 PASS），日志 `.ihui-agent/tmp/b114_orient_base.out`、`b114_orient_final.out`、`b114_orient_final_live.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b114_orient.mjs`。收尾边界（全量审计 `probe_b114_audit.mjs` 固化，不属于剩余待办）：WebGL/WebGPU/语音/键盘布局/存储配额等可选字段未配置时按既有设计跟随宿主（opt-in，显式配置即可覆盖）；跨域样式表 `sheet.cssRules` 受浏览器同源策略保护不可读（已由第 97/105/106 批 Fetch 响应改写与缓存旁路闭环，页面脚本读不到不构成泄漏）；测试二进制 0xc0000139 启动限制仍以 `cargo check --tests` + 真实 WebView2 探针验收；WebView2 为 Chromium 内核，无法在应用层改写 TLS/JA3 等网络栈底层特征。第 115 批（2026-12-25，停靠容器跨上下文宿主痕迹审计与跨帧屏幕/外框尺寸一致）：对停靠容器内 a14（Pixel 8、Android 14、800×1600@2.63）与 mac（macOS、1440×900@2）两套指纹做 9 类上下文审计——顶层页、同源 iframe、srcdoc iframe、跨源 iframe、sandbox iframe、blob Worker、URL Worker、module Worker、SharedWorker：两套环境全部 9 类上下文的 `__TAURI_INTERNALS__`/`__TAURI__`/`isTauri`/`chrome.webview`/`self.chrome` 均为 MISSING，`navigator.webdriver` 全 false，`ihuiGlobals=[]`，chrome 键仅 loadTimes/csi/app/runtime，platform/UA-CH/WebGL 与顶层一致，宿主痕迹 bad=[]。审计同时发现真实缺陷：所有 iframe 的 `screen` 与顶层不一致，且 `outerWidth/outerHeight` 暴露帧级视口；基线 a14 顶层 screen=1600×1537、outer=1537×672，四个 iframe screen=1600×800、outer=276×198；基线 mac 顶层 screen=1537×900 avail=1537×875，四个 iframe screen=1440×900 avail=1440×875。根因：Rust 侧 CDP `Emulation.setDeviceMetricsOverride` 已按顶层视口下发统一屏幕尺寸，但 JS 屏幕注入块的 `screenDims()` 与 `outerW/outerH` 用每个帧自己的 `window.innerWidth/innerHeight` 计算，iframe 自然算出与顶层不同的屏幕与外框；Chromium 原生 `window.outerWidth/outerHeight` 对所有帧都返回顶层根窗口矩形（RootWindowRect），被 JS 覆盖后反而拆穿。修复：在屏幕 IIFE 伪装前先用属性描述符捕获原生 `outerWidth/outerHeight` getter 存为 `nativeRootDims`；新增 `topViewport()`——顶层帧用自身 inner，同源子帧读 `top.innerWidth/Height`，跨源/沙箱子帧回落捕获的原生根窗口尺寸，最后回落自身 inner；`screenDims()` 与 `outerW/outerH` 统一改用 `topViewport()`。单测补充 `nativeRootDims`/`topViewport` 脚本断言，`cargo check --tests` RC=0（测试二进制仍受既有 0xc0000139 启动限制未运行）。真实 WebView2 隔离验收（独立测试标识 `com.ihui.desktop.z10` 的 fp115z 二进制）：修复后 a14 与 mac 均 bad=[]，顶层与四个 iframe 全部一致——a14 screen=1600×1537 avail=1600×1537 orient=landscape-primary:90 outer=1537×672；mac screen=1537×900 avail=1537×875 orient=landscape-primary:0 outer=1537×672；跨源与 sandbox iframe 的 top.innerWidth 访问被同源策略拦截（topInner=BLOCKED）时仍通过原生根窗口尺寸得到与顶层一致的 screen/orient/outer；9 类上下文宿主痕迹继续全 MISSING。截图 `.ihui-agent/tmp/dock-container-fp115-hosttraces-a14-ui.png`、`dock-container-fp115-hosttraces-mac-ui.png`（修复 PASS），基线失败日志 `.ihui-agent/tmp/b115_hosttraces_diag_outer.out`、`b115_iso_diag.out`，修复日志 `.ihui-agent/tmp/b115_fix_r1.out`、`b115_fix_r1_live.log`、`b115_check.log`，审计摘要 `.ihui-agent/tmp/b115_fix_r1_audit.txt`，结果 `.ihui-agent/tmp/b115_hosttraces_fix_a14_result.json`、`b115_hosttraces_fix_mac_result.json`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b115_hosttraces.mjs`。第 116 批（2026-12-25，停靠容器按 UA 版本门控新版 Chromium 接口与 CSS 媒体查询）：真实 WebView2 基线审计发现，容器 UA 声明 Chrome/131 时，宿主 WebView2（Chromium 159）仍把 Chrome 132+ 的 Device Posture API 与 Chrome 138+ 的 Viewport Segments API 暴露给页面：a14/mac 顶层与四类 iframe 的 `navigator.devicePosture` 存在且 `type=continuous`、`window.DevicePosture` 为 function、`window.viewport` 为 object、`window.Viewport` 为 function、`viewport.segments.length=1`，`matchMedia('(device-posture: continuous)')`、`matchMedia('(horizontal-viewport-segments: 1)')`、`matchMedia('(vertical-viewport-segments: 1)')` 全为 true；动态注入的 `@media (device-posture: continuous)`、`@media (horizontal-viewport-segments: 1)`、`@media (vertical-viewport-segments: 1)` 在顶层、srcdoc 与跨源 iframe 均真实命中（颜色探针 rgb(1,2,3)/rgb(4,5,6)/rgb(7,8,9)）。根因：宿主 Chromium 内核版本高于容器声明的 UA，接口与原生 CSS 媒体查询匹配均直接按宿主版本暴露，原有 Android 桌面接口门控未覆盖这两组随 Chrome 版本新增的 API。修复：新增单一判据 `ContainerApiVersionGate`（复用现有 `container_ua_major_after` 解析 Chrome/Chromium/Edg/Opera 主版本：显式自定义 UA 主版本 <132 时隐藏 Device Posture，<138 时隐藏 Viewport Segments；无 Chrome 主版本按低于阈值处理，未配置自定义 UA 时跟随宿主不隐藏），由 `sync_dock_request_identity` 按标签写入请求门控表；JS 注入块删除 `DevicePosture`/`devicePosture`/`Viewport`/`window.viewport`（含 Window/Navigator 原型与描述符检查），`matchMedia` 对受门控特征返回 false 并保留 `not` 组合语义；新增独立版本门控 CSS 清洗块，复用 `decode_css_font_name` 与 `css_skip_trivia` 的既有扫描能力实现 `rewrite_css_media_parens`/`rewrite_css_gated_media_rules`，把命中的特性括号替换为恒假 `(not (min-width: 0px))` 并自然保留外层 `not`/`and`/逗号语义；样式表响应层把既有字体隔离入口泛化为 `rewrite_css_style_response` 与 `handle_css_rewrite_request_paused`（同一 Fetch Stylesheet Response 拦截链，字体 local() 屏蔽与版本门控媒体查询共用），并按“字体屏蔽或版本门控任一需要”开启响应改写、禁用缓存、绕过 ServiceWorker；JS 侧覆盖内联 `style`、外部样式表、`@import`、`<link media>`/`<style media>`、`insertRule`/`replaceSync`/`replace`、`adoptedStyleSheets`、Shadow DOM、`innerHTML`/`textContent`/属性设置与 MutationObserver，并用 WeakMap 保留内联与动态 CSSOM 的 `MediaList.mediaText`/`CSSConditionRule.conditionText` 原值。真实 WebView2 隔离验收（最终二进制 `ihui-desktop-fp116z.exe`，独立测试标识 `com.ihui.desktop.z11`，探针 `probe_b116_surfaces.mjs` 扩至 9 类上下文与外部/动态 CSS 全通道）：a14（Pixel 8、Android 14、Chrome/131、800×1600@2.63）与 mac（macOS、Chrome/131、1440×900@2）均 bad=[]——9 类上下文全部 `newApi.dp=MISSING`、`dpCtor=undefined`、`dpC=dpF=hvs1=hvs2=vvs1=0`、`winViewport=undefined`、`navKeys=[]`，`window.viewport`/`Window.prototype.viewport`/`Navigator.prototype.devicePosture`/`DevicePosture` 描述符均为 null，`env(viewport-segment-*)` 仍回退 123px/45px；内联与外部/跨域样式表 gated 规则均不命中——外部 `.ext` 得到 color=rgb(11,12,13)、bg=rgb(14,15,16)、bt=rgb(7,8,9)（`not (device-posture: continuous)` 取反语义保留）、bl=rgb(10,11,12)（普通 min-width 对照保留）、br=rgb(41,42,43)（`@import` 内部 gated 规则被屏蔽）、bb=rgb(23,24,25)；`<link media>`/`<style media>` gated 分别回退 rgb(99,98,97)/rgb(98,97,96)，`not` 媒体属性正常应用 rgb(61,62,63)，属性 getter 与属性值保留原串；`insertRule`/`replaceSync`/`replace`/`adoptedStyleSheets`/`innerHTML`/Shadow DOM/`@supports` 嵌套动态写入全部不命中，`d2Cond` 仍读回原值 `(device-posture: folded)`；9 类上下文宿主痕迹 bad=[]、screen/orient/outer 与第 115 批一致。版本门控边界实测：a132（Android 14、Chrome/132）dp=type=continuous、dpCtor=function、dpC=1、dpF=0、hvs1=hvs2=vvs1=0、winViewport=undefined，CSS posture 命中 rgb(1,2,3) 而 viewport 不命中，bad=[]；a138（Pixel 9、Android 15、Chrome/138）dp=type=continuous、hvs1=1、vvs1=1、winViewport=object，CSS 三组均命中，bad=[]。`cargo check --tests` RC=0（新增 `rewrite_css_gated_media_rules_hides_new_features` 单测；测试二进制仍受既有 0xc0000139 启动限制未运行）。已记录残余可观测差异：同源外部样式表经原生 Fetch 响应改写后，页面读取 CSSOM 会看到替换串 `(not (min-width: 0px))`（cssTextRewritten=5），不产生匹配泄漏，内联与动态样式 CSSOM 仍返回原串；后续如要连此差异也消除，需要把同源样式表改走 JS 侧 CSSOM 清洗或引入 CSSOM 还原映射。证据：最终日志 `.ihui-agent/tmp/b116_final_a14.out`、`b116_final_mac.out`、`b116_final_a132.out`、`b116_final_a138.out` 及对应 live/result JSON，截图 `.ihui-agent/tmp/dock-container-fp116-surfaces-a14-ui.png`、`dock-container-fp116-surfaces-mac-ui.png`、`dock-container-fp116-surfaces-a132-ui.png`、`dock-container-fp116-surfaces-a138-ui.png`（真实 WebView2 修复 PASS），基线失败日志 `.ihui-agent/tmp/b116_surfaces_base.out`、`b116_surfaces_newapi.out`、`b116_surfaces_css.out`、`b116_surfaces_diag2.out`、`b116_surfaces_diag3.out`，构建日志 `.ihui-agent/tmp/b116_build_final.log`，检查日志 `.ihui-agent/tmp/b116_check_final.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b116_surfaces.mjs`。第 117 批（2026-12-26，同源外部样式表 CSSOM 原串恢复与动态规则修复）：针对第 116 批记录的同源外部样式表残余差异，先用扩充探针在 b116 二进制上复现基线失败：同源 `/ext.css` 的 `sheetMediaTexts`/`sheetCondTexts`/`sheetMediaItems` 读出恒假替换串 `(not (min-width: 0px))`、`cssTextRewritten=5`，页面 `fetch('/ext.css')` 原始正文与 CSSOM 不一致（rawMatchesCssom=false）；同时发现内联/动态规则虽在 `conditionText`/`mediaText` 保留原串，但 `CSSRule.cssText` 与 `MediaList.item(0)` 仍暴露替换串（d2Item/d2Text/st2Text0）。本批修复分两层：① Rust 侧新增 `dock_origin_key`/`dock_same_origin_urls`/`dock_find_frame_origin`/`dock_stylesheet_request_same_origin`，通过 CDP `Page.getFrameTree` 读取目标帧 `securityOrigin`（`"null"`/`"opaque"` 判为不透明源；blob 请求剥离 `blob:` 取内层源；帧缺失/解析失败一律保守当作跨域），`handle_css_rewrite_request_paused` 仅对跨域/不透明源样式表执行版本门控媒体查询改写，同源样式表跳过响应阶段的媒体查询改写（字体 local() 清洗仍按原清单执行），从源头避免可读 CSSOM 看到人工替换串；② 注入脚本的版本门控块补全 CSSOM 还原：`MediaList.mediaText/item/toString` 与 `CSSConditionRule.conditionText` 首次读取即触发 `sanitizeMediaList` 并返回 WeakMap 原串，`CSSRule.cssText` getter 用原媒体查询替换原生序列化中的重写串，新增 `splitMediaListText` 与 `deleteMedium` 原串同步，使同源外部样式表、内联 `<style>`、`@import` 子表、`insertRule`/`replaceSync`/`replace`/`adoptedStyleSheets`/`innerHTML`/Shadow DOM 的 `mediaText`/`conditionText`/`item()`/`cssText` 全部读回原始查询串；跨域样式表 CSSOM 仍由同源策略不可读，继续由原生响应改写兜底。真实 WebView2 最终构建（`ihui-desktop-fp117z.exe`，标识 `com.ihui.desktop.z12`）四容器 a14（Android 14 Pixel 8、Chrome/131、800×1600@2.63）、mac（macOS 14.6、Chrome/131、1440×900@2）、a132（Chrome/132）、a138（Pixel 9、Android 15、Chrome/138）全部 `bad=[]`：同源外部样式表 `sheetMediaTexts` 精确读回 `["", "(device-posture: continuous)", "(horizontal-viewport-segments: 1)", "(not (device-posture: continuous))", "(min-width: 1px)", "(vertical-viewport-segments: 1)", "(device-posture: folded)"]`，`sheetCondTexts`/`sheetMediaItems` 均六项原串一致，`cssTextRewritten=0`，页面 `fetch('/ext.css')` 与 CSSOM 对账 `rawHasPosture=true/rawHasRewrite=false/rawMatchesCssom=true`；动态 `d2Cond`/`d2Item`/`d2Text`/`st2Text0` 均恢复原串，gated 规则与 `not` 取反语义继续不命中/正确命中（`.ext` 仍 color=rgb(11,12,13)、bg=rgb(14,15,16)、bt=rgb(7,8,9)、bl=rgb(10,11,12)、br=rgb(41,42,43)、bb=rgb(23,24,25)，`<link media>`/`<style media>` 回退 rgb(99,98,97)/rgb(98,97,96)，not 媒体 rgb(61,62,63)）；四容器 9 类上下文（top/iframe-srcdoc/iframe-same/iframe-cross/iframe-sandbox/worker-blob/worker-url/worker-module/sharedworker）宿主痕迹与版本门控结果保持原判。`cargo check --tests` RC=0（新增 `stylesheet_same_origin_origin_resolution` 单测；测试二进制仍受既有 0xc0000139 启动限制未运行）。证据：基线失败日志 `.ihui-agent/tmp/b117_probe_base_out.log`、`.ihui-agent/tmp/b117_base_a14_result.json`，最终日志 `.ihui-agent/tmp/b117_probe_final_out.log`、`.ihui-agent/tmp/b117_surfaces_final_live.log` 与 `b117_surfaces_*_result.json`，截图 `.ihui-agent/tmp/dock-container-fp117-cssom-a14-ui.png`、`...-mac-ui.png`、`...-a132-ui.png`、`...-a138-ui.png`，构建日志 `.ihui-agent/tmp/b117_build.log`，检查日志 `.ihui-agent/tmp/b117_check.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b117_cssom.mjs`。第 118 批（2026-12-26，新版 JavaScript 内置与 Web API 版本门控）：针对容器声明旧版 Chrome 但 WebView2 宿主 Chromium 159 暴露 132–159 新增 JavaScript 内置对象/Web API 的版本指纹缺口，先用第 117 批二进制在 a14 容器上复现基线失败：top 与 4 类 iframe 各暴露 243 项超 UA 接口，classic/module/blob Worker 各 86 项、SharedWorker 83 项、ServiceWorker 84 项，10 个上下文共 1640 项。本批以 MDN Browser Compat Data 8.1.14 为单一规则源（44 条 JS 内置规则 + 74 个新增全局接口 + 288 个既有接口成员规则，最高起版 Chrome 160），复用并扩展 `ContainerApiVersionGate`，新增 `hide_post_ua_apis`/`claimed_chrome_major` 与唯一常量 `API_VERSION_GATE_RULES`、唯一模板 `api_version_gate_script`；主页面版本门控与 Worker 前置脚本（含 SharedWorker/ServiceWorker prelude）共用同一份模板，按容器 UA 声明的主版本（Chrome/Chromium/Edg/OPR/CriOS）隐藏起版高于声明版本的 JS 内置（如 RegExp.escape 136、Float16Array 135、Temporal 144、Uint8Array.fromBase64 140、Map/WeakMap.getOrInsert 145、Iterator.concat 146、Math.sumPrecise 147 等）与 Web API 全局/成员（如 Device Posture 132、Viewport 138、Request/Response.bytes 132、Observable 135、FileSystemObserver 133、Translator/Summarizer/LanguageDetector 138、Window.fetchLater 135、WebTransport 158/159、SubtleCrypto 155、XR 147、WebGPU 150 新增编码器方法等），覆盖 Window/Window.prototype、WorkerGlobalScope.prototype、Navigator/WorkerNavigator 原型链以及构造器静态成员；未填写自定义 UA 时保持宿主默认不启用，UA 无法解析时按 0 从严隐藏，起版不高于声明版本的既有接口（如 Promise.try、Array.fromAsync、URL.parse、Set.union、Iterator.map 等）全部保留不误伤。真实 WebView2 最终构建（`ihui-desktop-fp118z.exe`，标识 `com.ihui.desktop.z13`）四容器 a14（Android 14 Pixel 8、Chrome/131、800×1600@2.63）、mac（macOS 14.6、Chrome/131、1440×900@2）、a132（Chrome/132）、a138（Pixel 9、Android 15、Chrome/138）全部 `bad=[]`、`keepMiss=[]`、10 个上下文（top / iframe-srcdoc / iframe-same / iframe-cross / iframe-sandbox / worker-url / worker-module / worker-blob / worker-shared / worker-service）全 PASS：a14 与 mac 的 topTotal=0，a132 保留 10 项起版 ≤132 的候选（topAboveUA=0），a138 保留 58 项起版 ≤138 的候选（topAboveUA=0），基线/保留哨兵（Promise.try、Array.fromAsync、URL.parse 等及 132/135/136/138 起版基线）全部存在。`cargo check --tests` RC=0（新增 `api_version_gate_script_embeds_rules_and_claim` 单测；测试二进制仍受既有 0xc0000139 启动限制未运行）。应用层硬边界说明：`using`/`await using` 等 JavaScript 解析器级新语法与 TLS/JA3 指纹仍由 WebView2 内核决定，无法通过页面 JS 删除对象属性掩盖。证据：基线失败日志 `.ihui-agent/tmp/b118_base_ctx_out.log`、`.ihui-agent/tmp/b118_base_a14_result.json` 与基线截图 `.ihui-agent/tmp/dock-container-fp118-jsapi-base-a14-ui.png`，最终日志 `.ihui-agent/tmp/b118_probe_final_out.log`、`.ihui-agent/tmp/b118_final_live.log` 与 `b118_final_pass_*_result.json`，截图 `.ihui-agent/tmp/dock-container-fp118-jsapi-a14-ui.png`、`...-mac-ui.png`、`...-a132-ui.png`、`...-a138-ui.png`，构建日志 `.ihui-agent/tmp/b118_build.log`，检查日志 `.ihui-agent/tmp/b118_check.log`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b118_jsapi.mjs`。第 119 批（2026-12-26，新版 CSS 特性与 CSS.supports 版本门控）：针对容器声明旧版 Chrome 但 WebView2 宿主 Chromium 159 仍暴露 Chrome 132–159 新增 CSS 特性与 CSS.supports 探测面的版本指纹缺口，先用第 118 批二进制（z13）在真实 WebView2 a14 容器（声明 Chrome/131）复现基线：top 与 4 类 iframe 每个上下文暴露 630 项（304 个属性值、106 个 CSS 属性、106 个内联样式驼峰属性、106 个计算样式属性、8 个 at-rule/选择器表达式），4 类 Worker 无 CSS 探测面记 0，10 个上下文合计 bad=3150、keepMiss=0，证据 `.ihui-agent/tmp/b119_css_base_a14_result.json`、`.ihui-agent/tmp/b119_css_base_live.log`、`.ihui-agent/tmp/dock-container-fp119-css-base-a14-ui.png`。本批以 MDN Browser Compat Data 8.1.14 为单一规则源生成 CSS 候选（109 个新属性、353 个属性值候选、12 条 at-rule/选择器表达式，最高起版 Chrome 157，整份规则 max 仍为 160），复用第 118 批 `ContainerApiVersionGate` 与 `api_version_gate_script` 唯一模板，在规则 JSON 增加 `css` 分组（`props`/`values`/`exprs`）：按容器 UA 声明的主版本建立属性/属性值/表达式版本表，包装 `CSS.supports` 双参数与单参数（含 `(prop: value)` 嵌套声明解析），隐藏高于声明版本的驼峰属性并包装 `getPropertyValue`/`setProperty`，对计算样式与内联样式一致生效；首轮仅删原型访问器后 `in style` 仍为真（530 项失败），定位为 Chromium `CSSStyleDeclaration` 命名属性拦截器，最终用 WeakMap 缓存的 Proxy 包装 `HTMLElement`/`SVGElement`/`MathMLElement` 的 `style` getter，拦截 `has`/`get`/`getOwnPropertyDescriptor`/`ownKeys` 命中高版本驼峰属性并保持原生方法可用，函数仍经 `__ihuiMarkNative` 保留原生 `toString` 形态；未填写 UA 不启用，无法解析的声明版本按 0 从严。验收：`cargo check --tests --no-default-features --features devtools` RC=0（日志 `.ihui-agent/tmp/b119_check2.log`）；真实 WebView2 `com.ihui.desktop.z14`（`ihui-desktop-fp119z.exe`，79,258,112 字节，构建日志 `.ihui-agent/tmp/b119_build3.log`）四容器最终验收 a14/mac/a132/a138 全部 `bad=[]`、`keepMiss=[]`、10 上下文 PASS：a14/mac `topTotal=0 topAboveUA=0`，a132 保留 2 项、a138 保留 92 项起版不高于声明版本的候选；保留哨兵覆盖 display:grid、oklch、container-type:inline-size、selector(:has(*))、borderRadius 以及 claimed≥133 的 container-type:scroll-state/scroll-initial-target 与 claimed≥138 的 height/block-size:stretch、textBox；结果文件 `.ihui-agent/tmp/b119_css_final2_{a14,mac,a132,a138}_result.json`，最终日志 `.ihui-agent/tmp/b119_final2_live.log`、`.ihui-agent/tmp/b119_final2_out.log`，截图 `.ihui-agent/tmp/dock-container-fp119-css-final2-a14-ui.png`、`...-mac-ui.png`、`...-a132-ui.png`、`...-a138-ui.png`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b119_css.mjs`。残余边界：`using`/`await using` 等解析器级语法无法用 Blink/V8 开关关闭（`--disable-blink-features=ExplicitResourceManagement`、`--js-flags=--no-js-explicit-resource-management` 实测均无效），`Symbol.dispose`/`Symbol.asyncDispose` 仍暴露；`cssText` 直接解析新属性与 CSSOM 样式表内新属性字符串尚未审计，TLS/JA3 仍由 WebView2 内核决定、页面 JS 不可控。第 120 批（2026-12-26，CSSOM cssText/样式表、Symbol.dispose/asyncDispose 与 Function/eval 的 using 入口版本门控）：针对第 119 批遗留的三类残余边界，先用第 119 批二进制（z14）在真实 WebView2 的 a14（Chrome/131）与 old124（Chrome/124）容器复现基线：a14 `topTotal=73 topAboveUA=71 contexts=10 bad=355 keepMiss=0`，old124 `topTotal=73 topAboveUA=73 bad=375 keepMiss=0`；失败分为 CSSOM 通过 `cssText`/样式表规则解析高版本属性与 `@supports` 规则（css-cssText-inline-get/css-cssText-attr-get/css-cssText-item/css-cssText-rule/css-cssText-rule-style/css-cssText-rule-set/css-at-supports-rule）、`Symbol.dispose`（Chrome 125）与 `Symbol.asyncDispose`（Chrome 127）在旧声明版本容器暴露、以及 `Function`/`eval` 构造含 `using`/`await using` 源码未按 Chrome 134 拒绝。本批继续复用第 118 批 `ContainerApiVersionGate` 与 `api_version_gate_script` 唯一模板（Rust 规则 JSON 与模板同步到 `fpiso/b120/dock_iso.rs`）：CSSOM 分组在非 Worker 的 CSS 作用域内包装 `CSSStyleDeclaration`/`CSSStyleProperties`/实际 `element.style` 原型链的 `cssText` getter 与 setter、`item()`、`length`，包装 `CSSStyleSheet`/`CSSGroupingRule` 的 `replaceSync`/`replace`/`insertRule` 与 `CSSStyleRule.prototype.cssText` getter，对高版本属性/属性值声明及受阻 `@supports` 块做过滤；全局分组在 Window 与 Worker 共用，按容器声明主版本在 `CLAIMED<125` 隐藏 `Symbol.dispose`、`CLAIMED<127` 隐藏 `Symbol.asyncDispose`（Proxy 包装 `Symbol` 并处理 constructor 指向与 ownKeys/描述符），在 `CLAIMED<134` 时用 Proxy 包装 `Function`、`Function.prototype.constructor` 并包装 `eval`，对含 `using`/`await using` 声明语法的 Function/eval 源码抛 `SyntaxError`。首轮修复验证发现 module Worker 报 `WORKER_ONERROR:[object Event]`，定位为模板中 `const evalProxy = function eval(src)` 在 module Worker 严格模式下属于非法命名函数表达式，改为匿名函数表达式后复验通过。验收：`cargo check --tests --no-default-features --features devtools` RC=0（日志 `.ihui-agent/tmp/b120_check.log`）；真实 WebView2 `com.ihui.desktop.z15`（`ihui-desktop-fp120z.exe`，79,413,760 字节，构建日志 `.ihui-agent/tmp/b120_build2.log`）五容器最终验收 a14/mac/a132/a138/old124 全部 `bad=[]`、`keepMiss=[]`、10 上下文（top、iframe-srcdoc、iframe-same、iframe-cross、iframe-sandbox、worker-url、worker-module、worker-blob、worker-shared、worker-service）PASS：a14/mac `topTotal=2 topAboveUA=0`（仅保留起版不高于声明版本的 `Symbol.dispose` 125 与 `Symbol.asyncDispose` 127），a132 `topTotal=4 topAboveUA=0`（另保留 `writing-mode=sideways-lr/sideways-rl` 132），a138 `topTotal=110 topAboveUA=0`，old124 `topTotal=0 topAboveUA=0`；基线结果 `.ihui-agent/tmp/b120_cssom_b120base_{a14,old124}_result.json`，最终结果 `.ihui-agent/tmp/b120_cssom_b120fix2_{a14,mac,a132,a138,old124}_result.json`，最终日志 `.ihui-agent/tmp/b120_fix2_live.log`、`.ihui-agent/tmp/b120_fix2_out.log`，截图 `.ihui-agent/tmp/dock-container-fp120-cssom-b120fix2-a14-ui.png`、`...-mac-ui.png`、`...-a132-ui.png`、`...-a138-ui.png`、`...-old124-ui.png`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b120_cssom.mjs`。残余边界：`<script>` 内联源码的 `using`/`await using` 属浏览器解析器级语法，页面脚本层无法拦截，只能覆盖 Function/eval 构造入口；`AsyncFunction`/`GeneratorFunction` 等非全局 Function 子类构造入口未逐一审计；CSSOM 探针按 10 个代表属性验收，未穷举全部 109 个属性/353 个属性值的任意组合；TLS/JA3 仍由 WebView2 内核决定、页面 JS 不可控。第 121 批（2026-12-26，非全局 Function 子类构造器 using 入口门控与全量 CSSOM 扫描验收）：针对第 120 批残余的两类边界，先用第 120 批二进制（z15，`ihui-desktop-fp120z.exe`）在真实 WebView2 的 a14 与 old124 容器复现基线：a14 `topTotal=6 topAboveUA=3 contexts=10 bad=15 keepMiss=0`，old124 `topTotal=4 topAboveUA=3 contexts=10 bad=15 keepMiss=0`；失败项为 top/iframe-srcdoc/iframe-same/iframe-cross/iframe-sandbox 五个 DOM 上下文中 `js-asyncfn-using`、`js-genfn-using`、`js-asyncgenfn-using` 各 3 项，即通过 `Object.getPrototypeOf(async function(){}).constructor`、`function*(){}`、`async function*(){}` 得到的 `AsyncFunction`/`GeneratorFunction`/`AsyncGeneratorFunction` 仍可构造含 `using`/`await using` 的源码，且 10 个上下文的全量 CSSOM 扫描 `css-full-scan121` 记录 `props=109 values=353 exposed=0`（内联 cssText、样式属性、`CSSStyleSheet.replaceSync`、规则 cssText 四路均 0 暴露），证明第 120 批过滤已覆盖全量候选。本批继续复用第 118 批 `ContainerApiVersionGate` 与 `api_version_gate_script` 唯一模板（规则 JSON 与模板同步到 `fpiso/b121/dock_iso.rs`）：新增 `makeFnProxy121` 与 `patchFnSubclass121`，在 `CLAIMED<134` 时分三个 Function 子类原型包装 `constructor` 为 Proxy，复用同一 `checkArgs120` 在 apply/construct 入口拒绝含 `using`/`await using` 的源码并保留构造器名与描述符；首轮五容器验收发现子类构造器仍暴露，定位为 `Object.defineProperty(fnProxy,'__ihuiUsingGate',…)` 经 Proxy 无 trap 透传到原生 Function，`orig.__ihuiUsingGate` 沿原型链被子类构造器继承而误判已包装，改为 `Object.prototype.hasOwnProperty.call(orig,'__ihuiUsingGate')` 后复验通过。验收：`cargo check --tests --no-default-features --features devtools` RC=0（日志 `.ihui-agent/tmp/b121_check2.log`，Finished dev 20.53s）；真实 WebView2 `com.ihui.desktop.z16`（`ihui-desktop-fp121z.exe`，79,413,760 字节，构建日志 `.ihui-agent/tmp/b121_build3.log`）五容器最终验收 a14/mac/a132/a138/old124 全部 `bad=[]`、`keepMiss=[]`、10 上下文（top、iframe-srcdoc、iframe-same、iframe-cross、iframe-sandbox、worker-url、worker-module、worker-blob、worker-shared、worker-service）PASS：a14/mac `topTotal=3 topAboveUA=0`（仅保留起版不高于声明版本的 Symbol.dispose 125、Symbol.asyncDispose 127 与 css-full-scan 记录），a132 `topTotal=5 topAboveUA=0`，a138 `topTotal=114 topAboveUA=0`，old124 `topTotal=1 topAboveUA=0`；每个容器 10 个上下文的 `css-full-scan121` 均 `exposed=0`（a14/mac/old124 props=109 values=353，a132 props=109 values=329，a138 props=97 values=272），三个子类构造器项在全部容器与上下文中均已拦截不再出现。基线结果 `.ihui-agent/tmp/b121_cssom_b121base_{a14,old124}_result.json`，最终结果 `.ihui-agent/tmp/b121_cssom_b121fix3_{a14,mac,a132,a138,old124}_result.json`，最终日志 `.ihui-agent/tmp/b121_fix3_live.log`、`.ihui-agent/tmp/b121_fix3_out.log`，截图 `.ihui-agent/tmp/dock-container-fp121-cssom-b121fix3-a14-ui.png`、`...-mac-ui.png`、`...-a132-ui.png`、`...-a138-ui.png`、`...-old124-ui.png`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b121_cssom.mjs`。残余边界：`<script>` 内联源码的 `using`/`await using` 属浏览器解析器级语法，页面脚本层无法拦截，只能覆盖 Function/eval 与全部 Function 子类构造入口；直接 `eval(...)` 调用不经过全局属性包装，但基线探针 `js-using-eval` 未暴露（间接 `(0,eval)` 已被覆盖）；TLS/JA3 仍由 WebView2 内核决定、页面 JS 不可控。第 122 批（2026-12-26，CSS 选择器与值函数/值类型版本探测面补全）：在复用第 118–121 批 `ContainerApiVersionGate` 与 `api_version_gate_script` 唯一模板（不另起第二套模板）的基础上，先用第 121 批二进制（`com.ihui.desktop.z16`，`ihui-desktop-fp121z.exe`）做候选基线探测（`e2e_fp80/probe_b122_detect.mjs`，a14 容器）：5 个 DOM 上下文均暴露 24 个高版本值函数/值类型与 22 个高版本选择器（`CSS.supports` 路径），共 46 项；另用新版 `probe_b122_cssom.mjs` 复测旧二进制 a14：`topTotal=127 topAboveUA=124 contexts=10 bad=620 keepMiss=0`，新增 `css-selector-at-supports`、`css-value-setprop`、`css-value-direct` 三路同样可复现。暴露面包括 `abs`/`sign`/`progress`/`sibling-index`/`sibling-count`/`if`/`random` 值函数、六种单色停靠渐变函数、`contrast-color`/`alpha`/`display-p3-linear` 颜色函数、`attr(... type(...))`、`env(preferred-text-scale)`、`calc` 带单位除法，以及 `::checkmark`/`::picker-icon`/`::picker(select)`/`::scroll-button(direction)`/`:target-current`/`:interest-source`/`:interest-target`/`:navigation-source`/`:buffering`/`:muted`/`:paused`/`:playing`/`:seeking`/`:stalled`/`:volume-locked`。实现上只扩展同一规则 JSON 与同一模板：`css.values` 由 353 扩到 377、`css.exprs` 由 12 扩到 34；新增 `cssValueTextBlocked122`（按声明版本门控值函数家族、带单位 `calc` 除法、单色停靠渐变并跳过 `var()`/`env()` 保守放行），接入 `cssValueBlocked`、`CSS.supports` 单参条件、`style.setProperty`、`style.cssText` 与 `CSSStyleSheet` 过滤；新增 `blockedSelectorTokens122`/`selectorBlocked122` 接入 `CSS.supports('selector(...)')` 与 `@supports selector(...)` 条件裁剪；样式代理 set trap 增加 camelCase→kebab-case 映射并复用 `cssValueBlocked`/`cssValueTextBlocked122`，补齐直接属性赋值路径。验收：`cargo check --tests --no-default-features --features devtools` RC=0（`.ihui-agent/tmp/b122_check.log`，Finished dev 32.06s）；构建真实 WebView2 二进制 `ihui-desktop-fp122z.exe`（79,429,632 字节，`.ihui-agent/tmp/b122_build3.log`，独立 profile `com.ihui.desktop.z17`）；五容器 a14/mac/a132/a138/old124 最终结果 `.ihui-agent/tmp/b122_cssom_b122fix1_{a14,mac,a132,a138,old124}_result.json` 全部 `bad=[]`、`keepMiss=[]`、10 上下文（top/iframe-srcdoc/iframe-same/iframe-cross/iframe-sandbox/worker-url/worker-module/worker-blob/worker-shared/worker-service）PASS：a14/mac `topTotal=3 topAboveUA=0`、a132 `topTotal=5 topAboveUA=0`、a138 `topTotal=200 topAboveUA=0`、old124 `topTotal=1 topAboveUA=0`；各容器 10 上下文 `css-full-scan121` 全量扫描均 `exposed=0`（a14/mac/old124 `props=109 values=377`，a132 `props=109 values=353`，a138 `props=97 values=277`），新增 22 选择器与 24 值及 `@supports`/`setProperty`/直接赋值三路在声明版本不足的容器均不再出现；a138 仅保留起版不高于声明版本的合法特性。基线结果 `.ihui-agent/tmp/b122_cssom_b122base_a14_result.json`，最终日志 `.ihui-agent/tmp/b122_fix1_live.log`、`.ihui-agent/tmp/b122_fix1_out.log`，真实截图 `.ihui-agent/tmp/dock-container-fp122-cssom-b122fix1-{a14,mac,a132,a138,old124}-ui.png`，探针 `.ihui-agent/tmp/e2e_fp80/probe_b122_cssom.mjs`。残余边界：页面静态 `<style>`/外部 CSS 样式表原文由浏览器样式表解析器直接消费，页面脚本层不改写源文本，原生 CSS 声明直接驱动 `computedStyle` 的场景仍受内核解析能力限制；at-rule 候选在 Chrome 159 基线未形成可暴露探测面，本批未新增规则；TLS/JA3 仍由 WebView2 内核决定、页面 JS 不可控。第 123 批（2026-12-26，页面静态 CSS 样式表与内联 style 属性版本门控）：复用第 120/122 批 `filterCssText120`/`filterDeclList120`/`selectorBlocked122`/`cssValueBlocked`/`cssConditionBlocked` 单一规则与函数，不另起第二套清洗规则；在 `API_VERSION_GATE_TEMPLATE` 中新增静态 CSS 清洗 IIFE（`sanitizeSheet123`/`sanitizeRuleList123`/`sanitizeStyleElement123`/`sanitizeElementStyleAttr123`），清洗 `@supports` 条件规则、命中高版本选择器/属性的规则及声明值并递归 `cssRules`/`styleSheet`，覆盖内联 `<style>`、`style` 属性、`setAttribute`、Shadow DOM、`MutationObserver`、`getComputedStyle`/几何读取前触发。Rust 侧新增 `CssGateRules123` 与 `css_gate_rules123` 从同一 `API_VERSION_GATE_RULES` 读取规则，新增 `rewrite_css_gated_rules123` 接入 `rewrite_css_style_response` 原始 CSS 文本响应清洗（同源与跨域外链样式表均走 Rust 原文清洗），并处理字符串/注释/嵌套块、`@supports` 条件裁剪、分组 at-rule 与声明块。首轮真实 WebView2 验收发现同源外链走 JS CSSOM 时 `abs(-5px)` 被浏览器规范化为 `5px` 导致 `same-abs` 漏拦，修复为同源分支保留 `hide_post_ua_apis`/`claimed_chrome_major`（仅关闭与 B116/B117 重复的 `hide_device_posture`/`hide_viewport_segments`），由 Rust 原始响应文本清洗补齐。验收：`cargo check --tests --no-default-features --features devtools` RC=0（`.ihui-agent/tmp/b123_check2.log`，Finished dev 44.98s）；真实构建 `ihui-desktop-fp123z.exe`（79,485,952 字节，`.ihui-agent/tmp/b123_build2.log`，独立 profile `com.ihui.desktop.z18`）；探针 `e2e_fp80/probe_b123_static.mjs` 修正跨域 `#xext-*` 真实 `/xext.css` 后，a14/mac/a132/a138/old124 五容器最终结果 `.ihui-agent/tmp/b123_static_b123final2_{a14,mac,a132,a138,old124}_result.json` 全部 `checks=17 bad=0`（`inline-abs`、`inline-bg`、`inline-sup-selector`、`inline-sup-prop`、`inline-sup-val`、`inline-keep`、`inline-overflowY`、`same-abs`、`same-bg`、`same-sup`、`same-overflowY`、`cross-abs`、`cross-bg`、`cross-sup`、`cross-overflowY`、`styleattr-abs`、`styleattr-prop`；a14/mac/a132/old124 高版本特性均为 0/none/visible、a138 保留 `abs=5`/`linear-gradient`/`picker=7`/`overflowY=clip` 且 `animation-trigger` 仍 0）；旧二进制 `ihui-desktop-fp122z.exe` a14 基线暴露 11/17 项（截图 `.ihui-agent/tmp/dock-container-fp123-static-b123base-a14-ui.png`），最终日志 `.ihui-agent/tmp/b123_final2_live.log`、`.ihui-agent/tmp/b123_final2_out.log`，真实截图 `.ihui-agent/tmp/dock-container-fp123-static-b123final2-{a14,mac,a132,a138,old124}-ui.png`。残余硬边界：页面内联 `<script>` 源码中的 `using`/`await using` 属浏览器解析器级语法，脚本运行前已解析，页面脚本层不能拦截；TLS/JA3 由 WebView2 内核决定，页面 JS 不可控。第 124 批复核（2026-12-26，直接 eval / Function 的 using 入口复核，不改源码）：用 `probe_b124_using.mjs` 在真实 WebView2 复核第 120/121 批门控，保留 `Symbol.dispose`（claimed 131 起为 symbol，不属越权暴露）、把 `using` 放入 IIFE 后用直接 eval、间接 eval、eval 别名、`Function`、`AsyncFunction`、异步 eval 六入口探测；a14/a138 均 `checks=8 bad=0`（a14 全部 SyntaxError，a138 全部编译/返回 1/promise）。结果 `.ihui-agent/tmp/b124_using_b124using2_{a14,a138}_result.json`，真实截图 `.ihui-agent/tmp/dock-container-fp124-using-b124using2-{a14,a138}-ui.png`。确认页面内联 `<script>` 源码里的静态 `using` 语法属解析器级硬边界，仍不能由页面脚本层拦截。第 125 批（2026-12-26，`@container` 条件查询版本门控）：复用第 122/123 批 `cssValueBlocked`/`cssConditionBlocked`/`css_sanitize_seq123` 规则与函数，不另起第二套；JS 侧在 `cssConditionBlocked` 增加 `scroll-state(` (<133)、`scrolled:` (<144)、`anchored(` (<143)、`style()` 范围 (<142)、可选查询 (`style(--x)`) (<148) 判定，`wrappedSupports` 单参数形式补齐 `prop: value` 声明解析（同时覆盖 `CSS.supports('(prop: value)')` 与 `CSS.supports('prop: value')`），`sanitizeRuleList123` 对 `CSSContainerRule` 调用条件门控；Rust 侧新增 `css_container_style_query_blocked125`/`css_container_condition_blocked125`，在 `css_sanitize_seq123` 的 `@container` 分支对条件命中时整条删除并继续递归清洗内部声明。验收：真实构建 `ihui-desktop-fp125z.exe`（79,490,560 字节，`.ihui-agent/tmp/b125_build.log`，`Finished dev` 1m45s；修复轮 `.ihui-agent/tmp/b125_build2.log`）；最终探针 `e2e_fp80/probe_b125_container.mjs`（按 `@container` 前缀统计容器规则，避免把空 `#q{}` CSSStyleRule 计入）在 a14/mac/a132/a138/old124 五容器均 `checks=8 bad=0`，结果 `.ihui-agent/tmp/b125_container_b125final5_{a14,mac,a132,a138,old124}_result.json`，日志 `.ihui-agent/tmp/b125_final5_live.log`、`.ihui-agent/tmp/b125_final5_out.log`，真实截图 `.ihui-agent/tmp/dock-container-fp125-container-b125final5-{a14,mac,a132,a138,old124}-ui.png`；a14/mac/a132/old124 仅保留 `@container style(--x: 1)` 一条且 `CSS.supports('container-type: scroll-state')` 返回 false，a138 额外保留起版 133 的 `@container scroll-state(stuck: top)` 且返回 true。第 126 批（2026-12-26，`@font-face` 高版本描述符版本门控；源码在 B125 基础上 3 路合并并发已入库的第八十批后台标签低内存/隐藏态去重改动，保留 `set_tab_memory_low`/`LOW_MEMORY_TABS`/`__ihuiDockHiddenSent` 等 HEAD 改动）：复用第 123 批静态 CSS 清洗 IIFE 与 Rust 原文响应清洗，无第二套规则；JS 新增 `fontFaceBlocked126` 与 `filterFontFaceDeclText126`，在 `filterCssText120` 先按 `@font-face` 块剥离 claimed<140 的 `font-feature-settings`/`font-variation-settings`、claimed<154 的 `font-width`（其余声明保留），`sanitizeRuleList123` 对 `CSSFontFaceRule` 再清洗 CSSOM 属性；Rust 的 `css_sanitize_decl_stmt123`/`css_sanitize_seq123` 增加 `font_face` 上下文参数，仅在 `@font-face` 块内按同一阈值剥离三个描述符，普通样式声明中的同名属性不受影响。验收：`cargo check --tests --no-default-features --features devtools` RC=0（`.ihui-agent/tmp/b126_check_merged.log`，`Finished dev` 2m05s）；真实构建合并后源码 `ihui-desktop-fp126z.exe`（79,497,728 字节，`.ihui-agent/tmp/b126_build_merged.log`，`Finished dev` 1m28s）；探针 `e2e_fp80/probe_b126_fontface.mjs` 用第 125 批二进制 `ihui-desktop-fp125z.exe` 在 a14/a138 基线测得 `checks=12 bad=2`（`ff-feature-settings`/`ff-variation-settings` 各 `got=1,want=0`，`@font-face` CSSOM 仍暴露 `font-stretch:100%`），换用第 126 批二进制后五容器 a14/mac/a132/a138/old124 全部 `checks=13 bad=0`，`font-feature-settings`/`font-variation-settings`/`font-width`/`font-stretch` 均为 0 且 `font-family` 保留为 1；结果 `.ihui-agent/tmp/b126_fontface_b126final4_{a14,mac,a132,a138,old124}_result.json`、基线 `.ihui-agent/tmp/b126_fontface_b126base_{a14,a138}_result.json`，日志 `.ihui-agent/tmp/b126_base_live.log`、`.ihui-agent/tmp/b126_final4_live.log`、`.ihui-agent/tmp/b126_final4_out.log`，真实截图 `.ihui-agent/tmp/dock-container-fp126-fontface-b126base-{a14,a138}-ui.png`、`.ihui-agent/tmp/dock-container-fp126-fontface-b126final4-{a14,mac,a132,a138,old124}-ui.png`。第 125/126 批后残余硬边界仍为：页面内联 `<script>` 源码中的静态 `using`/`await using` 属解析器级语法，脚本运行前已解析；尚未起版于当前 WebView2 159 内核的未来媒体/at-rule 特性（如 `display-state`、`prefers-bold-text`、`page-margin-safety` 等）无宿主可观察面，待运行时升级后再补规则；TLS/JA3 由 WebView2 内核决定。测试可执行文件在旧构建产物上启动仍报 `STATUS_ENTRYPOINT_NOT_FOUND`（环境链接/加载边界），本批以 `cargo check --tests` 与真实 WebView2 多容器探针作为验收依据。第 127 批（2026-12-26，`@supports` 查询 / 新版媒体特性 / `@page` 描述符版本门控）：复用第 122/123 批 `cssConditionBlocked`/`css_sanitize_seq123` 与规则表 `API_VERSION_GATE_RULES`，不另起第二套；规则表新增 `props` 的 `page-margin-safety`（150）、`exprs` 的 `at-rule(*)`（148）/`named-feature(*)`（150）/`named-feature(single-axis-scroll-container)`（154）及 `media` 的 `display-state`（155）/`resizable`（155）/`prefers-bold-text`（161）；JS 侧新增 `cssMediaVer` 读取媒体规则、新增 `decodeCssEsc127` 解码 CSS 转义，`cssConditionBlocked` 增加 `at-rule()`/`named-feature()` 判定（单轴命名特性 154 单独判断），`stripSupportsBlock120` 条件段先过 `cssConditionBlocked` 以覆盖静态 `@supports` 块；屏幕脚本注入 `__HIDE_M155__`/`__HIDE_M161__`，`blockedMediaFeature`/`evalFeature` 与版本化 MediaList/CSSMediaRule 重写同步阻断三项媒体特性并保留“底层改写、getter 返回原文”机制；Rust 侧 `css_condition_blocked123` 对 `decode_css_font_name` 解码后文本增加 `at-rule(`/`named-feature(` 及单轴 154 判定，`css_media_feature_gated` 同步按 claimed 版本阻断，新增单测 `css_gate_b127_at_rule_named_feature_media_and_page`。验收：真实构建 `ihui-desktop-fp127z.exe`（79,566,336 字节，`.ihui-agent/tmp/b127_build.log`，`Finished dev` 3m36s）；`cargo check --tests` RC=0（`.ihui-agent/tmp/b127_check.log`，`Finished dev` 1m03s）；基线用 fp126z 在 a14/a159 探测，a14 实测暴露 6 项泄漏（`supports-at-rule`/`supports-named-anchor`/`supports-named-single` 均 got=1 want=0，静态 `@supports` 三层 got=19/23/29 want=0，见 `.ihui-agent/tmp/b127_supports_media_b127base_{a14,a159}_result.json`）；终版 fp127z 用 `e2e_fp80/probe_b127_supports_media.mjs` 在 a14/mac/a132/a138/old124/a159 六容器全部 `bad=0`（前五容器 `checks=29`，a159 正例 `checks=13`，保留 `at-rule`/`named-feature`/静态转义 `@supports` 宿主允许面且三项新媒体特性在宿主 159 实测 CSS/MM 均为 0、`page-margin-safety` CSSOM 为空），结果 `.ihui-agent/tmp/b127_supports_media_b127final1_{a14,mac,a132,a138,old124,a159}_result.json`，日志 `.ihui-agent/tmp/b127_supports_media_live.log`，真实截图 `.ihui-agent/tmp/dock-container-fp127-supports-media-b127final1-{a14,mac,a132,a138,old124,a159}-ui.png`；`display-state`/`resizable`/`prefers-bold-text`/`page-margin-safety` 在当前 WebView2 159 宿主无实际可观察面，本批规则属未来内核升级防漂移门控。第 128 批（2026-12-27，CSS 值/属性/选择器/`@container` 名称条件门控）：在最新 HEAD 停靠浏览器源码（已含同几何与 HTML 浮层挖洞提交）上原地扩展第 118/122/123/125 批规则表与 JS/Rust 门控，不另起第二套；规则表 `values` 377→425、`exprs` 37→49，新增 `props` 覆盖 `mask*`（120）、`scrollbar-color/width`（121）、`field-sizing/paint-order/text-spacing-trim`（123）、`anchor-name/position-try*/position-visibility/view-transition-class`（125）、`font-size-adjust`（127）、`position-try-fallbacks/ruby-align`（128）、`interpolate-size/position-area`（129）、`box-decoration-break/text-wrap-mode/text-wrap-style`（130）、`anchor-scope/font-variant-emoji`（131）、`timeline-scope`（146）与 `corner*` 简写族（160），并补选择器表达式 `selector(::search-text)`（144）、`selector(::interest-button)`（149）、`selector(::overscroll-open|closed|backdrop)`（147）、`selector(::view-transition-group-children[*])`（140）、`:active-view-transition*`/`:state(*)`（125）、`::details-content`（131）、`:host(.a)`（131）及值规则 `align/justify/place-*: flow-start|flow-end|flow-baseline`（155/158）、`appearance: base-select`（135）、`background-clip: border-area`（150）、`text-decoration-skip-ink: all`（148）、`superellipse`（139）、`revert-rule`（148）、`AccentColor/AccentColorText`（149）、`anchor-size`（125）、`light-dark()` 图片值（150）；JS 侧新增 `valTokenRules128` 对单关键字值规则按 token 边界在组合值（如 `text-indent: 2em hanging`）生效、`cssTopTokenCount128` 按顶层 token 计数、`cssPropValueBlocked128` 拦截 `column-rule-color/row-rule-color/rule-color` 多顶层 token 或 `repeat()` 与 `<144` 的 `background-position-x/y` side-relative 偏移写法（`>=144` 放行），`cssValueTextBlocked122` 补齐行内数学函数 `exp/hypot/log/pow/sqrt`（120）、`round/mod/rem/anchor/anchor-size`（125）、`calc-size()`（129）、`shape()`（135）、`polygon(... round ...)`（150）、`attr(... raw-string)`（136）、`revert-rule`（148）与相对颜色 `rgb/hsl/color(from ...)`（125）等模式；`@container` 纯名称查询（148）在 JS `cssConditionBlocked`/`sanitizeRuleList123` 与 Rust `css_container_condition_blocked125` 同步拦截。Rust 侧新增 `css_top_token_count128`、`css_prop_value_blocked128`、`css_gate_keyword_value_blocked128` 等同步门控并把 prop-aware 判定接入 `css_gate_value_blocked123`，新增单测 `css_gate_b128_selectors_values_and_container_name_only`。验收：`cargo check --tests` RC=0（`.ihui-agent/tmp/b128_check6.log`）；`cargo test` 该单测 1 passed / 0 failed（973 filtered，`.ihui-agent/tmp/b128_test6.log`）；真实构建 `ihui-desktop-fp128z4.exe`（80,481,280 字节，`.ihui-agent/tmp/b128_z4_build.log`，`Finished dev` 1m19s）；基线 fp128basep 在 a14 用同一探针暴露 23/48 项泄漏（包含 `CSS.supports` 与静态 CSS 规则/嵌套 `@supports`/`@container`，见 `.ihui-agent/tmp/b128_css_values_b128base4_a14_result.json`）；终版 fp128z4 用 `e2e_fp80/probe_b128_css_values.mjs` 在 a14/mac/a132/a138/old124/a159 六容器全部 `checks=48 bad=0`（结果 `.ihui-agent/tmp/b128_css_values_b128final4_{a14,mac,a132,a138,old124,a159}_result.json`，日志 `.ihui-agent/tmp/b128_final4_live.log`，真实截图 `.ihui-agent/tmp/dock-container-fp128-css-values-b128final4-{a14,mac,a132,a138,old124,a159}-ui.png`），a159 正例保留 background-position-x/y side-relative、polygon round、flow-* 等宿主允许面。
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
# 本机常驻着生产/开发实例时,单实例锁会把自检进程转发给已有实例并直接退出;
# 自检用独立标识编译(同时与真实用户数据目录隔离):
set TAURI_CONFIG={"identifier":"com.ihui.desktop.selftest"}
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

2026-12-27 起在「new_tab after closed」之后追加 **44 步扩展真机自检**(右侧停靠浏览器形态,
自检进程 `navigate` 走 dock 停靠标签;截至 P6 全量 137 步 = 29 基础 + 44 扩展 + 64 P6 收口):wait_for_element → snapshot → get_attribute(ref 句柄) → hover →
press_key(Enter) → select_option → fill_form(两字段) → extract_data(outline) →
page_markdown(full) → wait_for(text) → wait_for(networkIdle) → click #fetchBtn →
console_messages → network_requests → network_har → wait_for_response →
dialog(setup/click/log) → storage(set/get) → selection(select/read) → highlight(show/list) →
inspect → audit → frames(同源 + 跨域)→ 同源 iframe 点击 → 跨域 iframe 点击 →
跨域 iframe 内 `wait_for networkIdle` → 顶层聚合 `wait_for networkIdle` → drag → upload_file →
跨框架拖拽(终点 `toFrameId` 指向跨域 iframe,校验目标框架标题变为「跨域已拖拽」、
`#xout` 文案为「跨域已拖拽:trusted」且返回 `trustedDrop=true`) →
跨域 iframe 整页截图(分块滚动拼接,校验 PNG 尺寸、覆盖 iframe 底部绿块且拼接画布无透明漏边) →
emulate set(390×844@2x 移动视口 + dark + reduce + Asia/Tokyo + ja-JP + geolocation) →
页面真实探测(innerWidth/Height/DPR/matchMedia/时区/navigator.language/languages/Intl) →
emulate get 状态回读 → emulate reset → 页面恢复原始宽度/时区/语言/Intl/深浅色 →
真实点击附件下载链接 → `wait_for_download` 等到 `completed` 且 `fileExists=true`。
每一步除断言工具返回外,还回读页面真实状态(文本/输入值/选区/标题/drop/change 事件)。
自检开始/收尾都会销毁停靠实例,避免上一次失败运行残留标签污染标签计数。
测试页由本地两个端口提供(主页面 + 跨域 iframe 页 = 不同源)、`/api/ping` 回 JSON、
`/frame.html` 回同源 iframe 页、`/download/<name>` 以 `Content-Disposition: attachment` 回附件；
`/slow-download/<name>` 回 8,000,000 字节慢速附件(每 64KB 刷新一次并间隔 50ms),用于真机验证暂停/恢复/取消与真实进度增长。

**本次实测(2026-12-27,P11,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,217 步(208 步通过 + 9 步预期否定断言),全程 60,250ms,截图 118,348 字节(2292×1084)。
P11 在 P10 之后再加 **1 步**(`p11:` 前缀),把最后的 `downloads open` 真实默认关联应用打开行为纳入真机自检:
在唯一临时目录创建 1×1 `ihui-open-317217.png`，调用 `downloads open`；约 3.3 秒内观察到新出现的可见
`Qt5QWindowIcon` 窗口，标题为 `ihui-open-317217.png  WPS图片`（本机 `.png` 默认关联 WPS 图片）；
断言后发送受控 `WM_CLOSE` 关闭窗口，窗口消失、WPS 进程自行退出，最终无残留窗口/进程/临时目录。
期间探测确认本机 `.txt` 无默认关联会弹“选取应用”对话框，因此自检改用带默认关联的 PNG；新增
`selftest_all_pids`/`selftest_terminate_pid` 仅对本次自检新拉起且不在运行前进程清单中的进程做兜底清理。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p11.json` 与同名 `.png`。

**历史实测(2026-12-27,P10,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,216 步(207 步通过 + 9 步预期否定断言),全程 58,317ms,截图 117,467 字节(2064×1128)。
P10 在 P9 之后再加 **1 步**(`p10:` 前缀),把下载定位行为纳入真机自检:
在唯一临时目录创建 `p10-reveal-sample.txt`，记录当前可见 `CabinetWClass` 窗口清单后调用
`downloads reveal`；约 1.8 秒内观察到新出现的可见 `CabinetWClass` 窗口，标题为
`D:\DevCaches\Temp\ihui-p10-reveal-1798381059899 - 文件资源管理器`（含唯一目录名），
断言后对其发送受控 `WM_CLOSE` 关闭并确认窗口已消失、无标题含本次目录的遗留窗口；临时目录
清理后无残留。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p10.json` 与同名 `.png`。

**历史实测(2026-12-27,P9,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,215 步(206 步通过 + 9 步预期否定断言),全程 62,471ms,截图 117,354 字节(2064×1128)。
P9 在 P8 之后再加 **17 步**(`p9:` 前缀),补齐权限待处理决定与下载打开/定位校验:
`permissions clear` → 页面真实调用 `navigator.geolocation.getCurrentPosition` → `permissions list`
的 `pending` 出现 `{kind:"geolocation", origin:"http://127.0.0.1:32519", id:"dock-8-18f520d80ccfe104"}` →
用非法 decision `bogus` 调 `decide` 被 `不支持的权限选择` 拒绝且待处理项仍在 → `decide allow-once`
后页面真实重载、`navigator.permissions.query` 报 `granted`、pending 清空 → `clear` 复位 →
第二次真实地理定位请求进入 pending → `decide always` 后重载、`granted`、`sites` 持久记录该来源
`geolocation:true`、pending 清空 → `clear` 复位 → 第三次请求进入 pending → `decide deny` 后
`navigator.permissions.query` 报 `denied`、`geolocation` 为 false、pending 清空 → `clear` 复位；
`downloads open` / `reveal` 传入不存在的文件路径均返回「下载文件不存在或已被移动」、空路径返回
「下载文件路径不能为空」,三者都被拒绝且未拉起资源管理器。期间修复:`permissions list` 原来不返回
待处理请求 id(AI 无法拿到 id 调 decide),现返回 `pending` 数组；`permission_decide` 原来先移除
待处理项再校验 decision,非法 decision 会把请求吞掉,现改为先校验后消费。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p9.json` 与同名 `.png`。

**历史实测(2026-12-27,P8,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,198 步(189 步通过 + 9 步预期否定断言),全程 56,799ms,截图 117,340 字节(2064×1128)。
P8 收尾在 P7 之后再加 **35 步**(`p8:` 前缀),补齐此前真机自检未覆盖的动作面:
`scroll` down 600 → 页面 `scrollY=600`、up 600 → `scrollY=0`；
`tabs` list / search(命中 2、无命中 query) / close_others / new(`?p8=new` 且成为活动标签) /
duplicate / switch / mute / unmute / toggle-mute 两次 / pin / unpin / toggle-pin / reorder(反序后还原) /
close / reopen(恢复刚关闭标签) / close_right(只留左侧原标签)；
`workflow` record_start→type+click→record_stop 录制临时工作流 → list/get →
update 改名 + description + retry `{maxRetries:1,retryDelayMs:50}` + schedule `{everySecs:60,enabled:true}` 后
`nextRunAt>0` → 按改名后 name get → schedule 平铺 `everySecs:120,enabled:false` 后 `nextRunAt=0` →
schedule:null 后 schedule 字段移除 → delete 后列表不再包含；
`downloads` 真实点击慢速附件 → 等到 `received>0` 且 `total=8000000` → pause 后 `paused=true` 且 600ms 内进度不增长
(`received=655360` 保持) → resume 后进度继续增长到 `2228224` → cancel 后 `state=interrupted`、`paused=false` → clear 后
`remaining=0`、`partialFileRemoved=true`。
期间修复真机缺陷:WebView2 下载 COM 对象只能在创建它的 UI 线程调用,此前 AI worker 线程直接调用 pause/resume/cancel
报「只能从创建对象的线程调用该方法 (0x802A000C)」,且 `BytesReceived` 读取失败被静默吞掉导致进度恒 0；
现在 `embedded_browser_dock_downloads` 与 `embedded_browser_dock_download_action` 改为异步命令,经
`app.run_on_main_thread` 投递主线程执行 COM 控制/进度读取并等待结果返回,`embedded_browser_agent.rs`
三处调用改为 `.await`。P8 当时未纳入 `downloads open/reveal` 与 `permissions decide` 自动自检；
随后 P9 已补齐 `permissions decide` 全路径与下载打开/定位拒绝校验，P10 已补齐 `downloads reveal`
真实拉起并受控关闭资源管理器，P11 已补齐 `downloads open` 默认关联应用窗口真实打开并受控关闭，
当前 65 个动作的自动自检人工边界已收口。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p8.json` 与同名 `.png`。

**历史实测(2026-12-27,P7,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,163 步(154 步通过 + 9 步预期否定断言),全程 49,411ms,截图 118,454 字节(2292×1084)。
P7 收尾在 P6 之后再加 **26 步**(`p7:` 前缀,独立 selftest profile):containers create →
update(locale=`ja-JP` / timezone=`Asia/Tokyo` / cpuCores=`4`)→ list 持久化 →
select 切 c1 → select 切回 default → check_proxy 未配置返回 `PROXY_NOT_CONFIGURED` →
本地 407 假代理返回 `PROXY_CHECK_FAILED` → delete 清理 →
clipboard snapshot 备份当前系统剪贴板(识别为 image,211,588 字节) → 临时开启 `computer_control` →
write / read / clear / 清空后 read → restore 还原图片并通过 `restore_verify` 校验与备份一致 →
关闭 `computer_control` → read 重新被 `COMPUTER_CONTROL_REQUIRED` 拦截 →
translate 英文页 `Hello world` 走在线免费 MyMemory 接口真实翻译(`state=translated`,页面中文
「您好，世界！」)→ restore 恢复原文 → print 调用 `ShowPrintUI` 原生打印预览(返回 `ok:true`) →
调用后观察到新出现的可见 `Chrome_RenderWidgetHostHWND` 预览子窗口(`Chrome Legacy Window`,
`top=false`)且预览打开期间页面 JS 仍可响应 → 受控 `WM_CLOSE` 关闭该预览子窗口后自检页路径仍为
`/` 且可操作。
P7 阶段 26 步中 23 步通过 + 3 步预期否定断言(`PROXY_NOT_CONFIGURED` / `PROXY_CHECK_FAILED` /
`COMPUTER_CONTROL_REQUIRED`)。同时修复打印缺陷:`embedded_browser_dock_print` 在 `ShowPrintUI`
已成功调度后不再因等待超时而回退 `window.print()`,避免关闭预览后被排队的第二次打印再次弹窗;
仅当 `ShowPrintUI` 真正失败或无法调度到主线程时才回退 `window.print()`。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p7.json` 与同名 `.png`。

**本轮实测(2026-12-27,P6,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,137 步(131 步通过 + 6 步预期否定断言),全程 53,978ms,截图 96,788 字节(1701×1245)。
P6 收口在 `wait_for_download` 之后再加 **64 步**(`p6:` 前缀,独立 selftest profile):control / history →
containers list/create/rename/delete → 第二历史页 + back/forward/back → library 书签 add/update/list/
export/remove/import + history list → request_rules add mock → 页面 fetch 真命中伪造响应 → remove 计数复原 →
session 导出 Cookie+local/sessionStorage → 清除 → 导入还原 → page_source saveTo → save_page `.html`/`.mhtml` →
print_pdf 校验 `%PDF-` 魔数与字节数 → downloads list/clear → permissions list/set geolocation/clear →
zoom 125% 视口变化+reset → find 命中计数+清空 → reader 进入/退出还原 → site_mode 移动版 UA 真重载+桌面版恢复 →
network offline 让 fetch 失败+reset 恢复 → clipboard 默认权限拦截与空写入参数拒绝(不碰系统剪贴板) →
workflow record_start→type+click→record_stop→清空页面→run 还原真实结果→delete →
translate 纯中文页 zh-CN 返回 noop(不消耗外网配额) → clear_data origin/autofill/site →
extensions 临时本地扩展 add/list/disable/open options 新标签/切回关标签/remove → home 导航到主页。
P6 阶段 64 步中 62 步通过 + 2 步预期否定断言(`COMPUTER_CONTROL_REQUIRED` / `PARAM_INVALID`)。
关键真机读数:request_rules mock 命中返回 `ok:200:P6MOCK:...`;session 导出 `cookieCount=1 /
localStorageCount=2 / sessionStorageCount=1` 并导入还原;print_pdf 235,695 字节、`%PDF-` 魔数;
find 命中 `count=2`;workflow 录制 2 步回放 `executed=2 / succeeded=2 / failed=0` 且页面 `#out`
变「结果:工作流自检」;extensions 临时扩展加载成功并打开 `chrome-extension://<id>/options.html`;
home 同步把活动标签导航到 `https://aizhs.top/`。P6 期间另发现并修复自检自身栈溢出:展开后的
async 状态机过大导致 tokio worker 栈溢出,已把 P6 段拆成 5 个 `Box::pin(async { ... })` 段执行。
证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p6.json` 与同名 `.png`。

**P5 实测留档(2026-12-27,P5,本机真实 WebView2,右侧停靠浏览器形态,独立标识 `com.ihui.desktop.selftest`)**:
`ok=true`,73 步(69 步通过 + 4 步预期否定断言),全程 39,340ms,截图 97,135 字节。
扩展 44 步全 ok,覆盖上列全部动作;关键真机事实:跨域 iframe 点击后框内标题变为
「跨域已点击」、跨域 iframe 内发起 `/api/ping` 后 `wait_for {frameId, networkIdle}` 实测通过
(pending=0)、顶层 `wait_for {networkIdle}` 返回 `framesNetworkIdle` 列出同源/跨域两帧均为
`matched=true`、drag 后页面 `#dragOut` 变为「已拖拽」、跨框架拖拽返回 `crossFrame=true`、
`trustedDrop=true`、`trustedDropMethod="cdp-dispatchDragEvent"`、`syntheticDrop.skipped=true`
(`reason="native-drop-received"`)、目标跨域 iframe 标题变为「跨域已拖拽」、`#xout` 变为
「跨域已拖拽:trusted」、upload_file 后 `#fileOut`
变为「已选择:1」、dialog 记录 `自检弹窗` 且 `accepted`、network_har 落盘 HAR 1.2 含 `/api/ping`、
wait_for_response 命中 `/api/ping`、snapshot 句柄可作为 `ref` 取到 `id=go`/`type=button`。
本轮实测:`emulate` 后页面读到 `innerWidth=390 / innerHeight=844 / devicePixelRatio≈2`(页面回报
2.00000006,按 ±0.01 容差判等)/ `prefers-color-scheme:dark` / `prefers-reduced-motion:reduce` /
`Asia/Tokyo` / `navigator.language=ja-JP` / `navigator.languages=ja-JP,ja` / `Intl locale=ja-JP`,
reset 后全部恢复为覆盖前基线
(`w=1134 / Asia/Shanghai / zh-CN / zh-CN,en,en-GB,en-US / Intl zh-CN`);`wait_for_download`
命中新下载 `selftest-download-*.txt`,`state=completed`、`received=total=22`、`fileExists=true`
(落盘 `Downloads\IHUI`,断言后删除测试文件)。
P5 新增实测:跨框架拖拽(从 `#drag` 到跨域 iframe `#xdrop`)耗时 965ms(目标效果回读 1,274ms),
`toFrameOffset={x:218,y:385}`、`to` 局部中心 `(83,30)`、`trustedDrop=true`、
`trustedDropMethod="cdp-dispatchDragEvent"`、`syntheticDrop` 跳过(`native-drop-received`),
目标 iframe `#xout` 文案为「跨域已拖拽:trusted」;修复根因是可信拖拽派发前未置 `set_busy`,
AI 操作锁罩把 `dragEnter/dragOver/drop` 截在顶层文档,补上 `set_busy(true/false)` 后
`Input.dispatchDragEvent` 可直接路由进跨域 iframe 并保持 `isTrusted=true`。期间另核实
WebView2 的 `Target.getTargets`(含 iframe 过滤器)不返回 iframe 目标,跨域 iframe 无需
单独 CDP 会话,顶层会话按坐标即可命中。
P4 实测留档:跨域 iframe 整页截图返回 `source="cdp-frame-tiles"`、`width=200 / height=633`、
`pixelWidth=300 / pixelHeight=950`、`tiles.columns=1 / rows=11 / count=11`、`truncated=false`、
`frameUrl=http://127.0.0.1:62023/`、`frameOffset={x:218,y:396}`;解码 PNG 实际 300×950 与字段
一致,底部 90% 中位像素 `(218,251,222,255)` 命中 `#dfd` 绿块(证明拼到 iframe 底部),右下角
像素 `(234,234,238,255)` alpha=255(证明拼接画布无透明漏边);该步耗时 2,260ms。
真机自检顺带抓到并修复一个模拟缺口:CDP `Emulation.setLocaleOverride` 只改 Intl 区域,
`navigator.language/languages` 与 `Accept-Language` 仍停宿主语言;现在 locale 模拟同时按当前 UA
下发 `acceptLanguage`,并记录覆盖前 UA/语言基线用于 reset 还原,页面语言检测与 Intl 一致。

证据:P11 最新见 `docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p11.json` 与同名 `.png`
(217 步);P10 216 步版本见 `docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p10.json` 与同名 `.png`；
P9 215 步版本见 `docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p9.json` 与同名 `.png`；
P8 198 步版本见 `docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p8.json` 与同名 `.png`；
P7 163 步版本见 `docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27-p7.json` 与同名 `.png`；
P6 137 步版本见同目录 `desktop-browser-ai-selftest-2026-12-27-p6.json` / `.png`;P5 73 步版本见同目录 `desktop-browser-ai-selftest-2026-12-27-p5.json` / `.png`;P4 73 步版本见同目录 `desktop-browser-ai-selftest-2026-12-27-p4.json` / `.png`,
P3 72 步版本见同目录 `desktop-browser-ai-selftest-2026-12-27-p3.json` / `.png`,
67 步版本见 `desktop-browser-ai-selftest-2026-12-27-p2.json` / `.png`,
62 步版本见 `desktop-browser-ai-selftest-2026-12-27.json` / `.png`)。

同轮修掉一个真机缺陷:AI 操作锁罩 `__ihui_agent_shield` 在 `operating` 期间 `pointer-events:auto`,
`prepare` 命中检测把锁罩当遮挡层,`click` 被 `ELEMENT_OCCLUDED` 误拦;现在 `prepare` 用
`elementsFromPoint` 跳过锁罩/光标层再判遮挡(见"已知边界")。

证据:`docs/benchmark-evidence/2026-12/desktop-browser-ai-selftest-2026-12-27.json` 与同名 `.png`。

**历史实测(2026-12-05,双远端同源 + 本机真实 WebView2 + 停靠形态)**:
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

## 外部链接唤起秒开与 ihui:// 登录授权回跳闭环(2026-12-27)

**李总实报**:点击网址链接、或系统自动跳转打开网页时,桌面端不立刻响应;网页登录授权跳到本程序时授权不过去。

**根因**:
1. 系统默认浏览器已是本应用时,SSO 登录页实际开在停靠浏览器/独立内置浏览器里,页面执行 window.location.href = 'ihui://sso?sso_code=...';WebView2 不处理自定义协议跳转,只报未知协议,Rust 侧收不到深链,登录授权回跳不过去。
2. 旧版系统关联命令直指 ersions\<版本>\ihui-app.exe(43MB 壳),每次点链接都要重新加载整个壳约 1s+ 才进单实例转交。

**修复(复用现有单实例回调、dispatch_deep_links 深链闸门与 Launcher)**:
- default_browser.rs:新增 launch_exe_path(),安装态把默认浏览器命令与 ihui:// 协议命令统一指向根目录稳定 Launcher(约 500KB),升级换版本目录无需重写注册表;新增 should_register_system_links(),自检/开发副本临时路径(\temp\、\devcaches\、	arget\debug|release、.ihui-agent)启动时跳过自动写系统关联,防止并发自检把默认浏览器劫持到临时副本;前端显式「设为默认」入口仍走 
egister_explicit() 写盘。
- Launcher(platform.rs/main.rs):新增 ast_handoff_running(),枚举并核验已有壳的隐藏单实例窗({id}-sic/{id}-siw 成对且映像为 ihui-app.exe),用 WM_COPYDATA(dwData=1542,负载 cwd|argv...\0)把本次参数直投已有壳并立即退出;失败回退原起壳路径。
- startup_guard.rs:壳的预检健康路径同样先 send_fast_handoff,成功即退出,免完整 Tauri 初始化;外部唤起时保留「快速移交」日志。
- mbedded_browser_dock.rs / mbedded_browser.rs:在 .on_navigation 顶部拦截 ihui 协议,记录 [deep-link] 停靠浏览器标签 {id} 捕获自定义协议回跳,异步复用 dispatch_deep_links 投递并取消真实导航;sso/oauth/uth 回跳 600ms 后收起登录标签,非 sso 的 ihui:// 不误关。
- lib.rs:deep_link_log_form/dispatch_deep_links 供内置浏览器复用;单实例深链过滤与外部激活判断改为大小写不敏感;
egister_all() 前过 should_register_system_links() 闸门。

**真实环境验证(本机安装版 ersions\1.40.9\ihui-app.exe + 根 智汇AI.exe Launcher)**:
- 真实 ShellExecute 打开外链(xample.com):single_instance_url 113ms → dd_child id=1 114ms → dd_child ok 396ms(另一轮 115ms/116ms/178ms),页面在停靠标签正常显示,地址栏与标签标题正确;证据截图 `docs/benchmark-evidence/2026-12/desktop-external-url-fast-open-2026-12-27.png`。
- 真实 ShellExecute 打开 ihui://sso?sso_code=...:Launcher 快投 → 应用日志 92ms 单实例转发、93ms 本次 1 条:直投 1 / 入队 0、95ms deep_link_dispatch 置前。
- 停靠标签页面回跳 ihui://sso?...:日志 [deep-link] 停靠浏览器标签 N 捕获自定义协议回跳: ihui://sso?sso_code=***...、本次 1 条:直投 1 / 入队 0 / 重复跳过 0、deep_link_dispatch;截图核对 sso 登录标签已自动收起;ihui://probe 非 sso 回跳同型投递且标签保留。
- 冷启动(壳完全退出后 ShellExecute 外链):Launcher 主实例拉起壳并带 --ihui-url 透传,目标页自动在停靠标签打开;前端就绪后标签栏/地址栏/标题同步正常。
- 启动后系统注册表核对:IHUI.AI.Browser\shell\open\command 与 ihui\shell\open\command 均指向 "D:\software\智汇AI\智汇AI.exe"。

## 外链唤起对标 Chrome 与冷/热分段提速(2026-12-28)

**李总实报**:点击网址链接、程序拉起浏览器仍太慢,要求调研对标 Chrome,做到接近秒开。

**外部正式资料对标**:
- Chrome 官方《深入了解现代网络浏览器(第 2 部分)》(<https://developer.chrome.google.cn/blog/inside-browser-part2?hl=zh-cn>):浏览器进程 UI 线程发起网络请求的同时主动准备渲染进程,响应到达后提交导航;地址栏、标签等界面先更新,不被页面加载阻塞。
- Chromium `chrome_process_singleton.cc`(<https://chromium.googlesource.com/chromium/src/+/refs/heads/main/chrome/browser/chrome_process_singleton.cc>):新进程通过 `ProcessSingleton::NotifyOtherProcessOrCreate` 把命令行转交给已有浏览器进程,不重新初始化整套浏览器。
- Microsoft WebView2 性能最佳实践(<https://learn.microsoft.com/zh-cn/microsoft-edge/webview2/concepts/performance>):冷启动首次创建 WebView2 控件并导航是常见瓶颈;不要在 WebView2 上叠加初始 UI;避免冗余实例;共享环境与应用级进程共享。

**慢点定位(逐段打点,`startup-timing.log`)**:
1. `setup` 中调用 Tauri `settle_before_show` / `window.show()` / `set_focus()` 在事件循环启动前阻塞约 6.2s。
2. 原生窗控首帧 `sync_overlay` 的 `GetPixel` 读屏采样阻塞约 1.25s(窗口尚未被 DWM 合成)。
3. `place_host` 在工作线程跨线程调用 Tauri `hwnd()/scale_factor()/hide()/show()` 阻塞约 4.35s;`add_child ok` 日志里的 `wv.position()/wv.size()` 阻塞约 0.58s。
4. `show_only` 即使唯一活动标签的宿位已显示,仍经 `app.get_window(...).hwnd()` 跨线程取值,主线程加载页面时阻塞约 558ms(build12 实测,噪声时可达 1.8s)。

**本轮修复(保留统一停靠浏览器架构,不另起第二套)**:
- `lib.rs`:缓存主窗 `MAIN_HWND`;新增纯 Win32 置前 `reveal_window_to_front_now` / `force_windows_foreground`;`reveal_window_to_front_on_ui_thread` 去掉 Tauri `settle/show/set_focus`,只做 Win32 `ShowWindow/BringWindowToTop/SetForegroundWindow/AttachThreadInput/TOPMOST` 兜底;`setup` 在 restore/fit 后立即对外链/文件/`ihui://` 冷启动做早期亮窗 `setup-early-reveal`;外链打开链路补齐 `startup_trace` 分段打点。
- `window_chrome.rs`:`OverlayState` 增加 `allow_sampling`,首帧 `sync_overlay_initial` 只定位与绘制,不调用 `GetPixel` 采样;首帧画完后再允许定时器/交互/主题变更采样,原生窗控初始化从约 1.25s 降到约 30ms。
- `embedded_browser_dock.rs`:主窗客户区/DPI 改 Win32 快读;`place_host` 改为纯 Win32 `SetWindowPos(SWP_SHOWWINDOW)` 显隐与摆位;`create_tab` 在首次 `host.hwnd()` 时缓存宿位 HWND,并把唯一首标签 `initial_show` 随创建直接显示;`show_only` 单活动标签快速通道改用缓存 HWND + `IsWindowVisible` 判断后直接返回,不再跨线程调 Tauri getter;`close_host` 同步清理缓存;去除 `add_child` 返回日志里的跨线程 `position()/size()`。
- `launcher/src/main.rs`、`launcher/src/platform.rs`(上一轮已改):Launcher 通过 `WM_COPYDATA` 快投已有壳、跳过无变化状态写盘。

**真实安装版实测(本机 `D:\software\智汇AI\智汇AI.exe` → `versions\1.40.9\ihui-app.exe`,本地探针 `127.0.0.1:18765` 记录 `inline-script`)**:
| 场景 | 版本 | 端到端耗时 | 关键分段 |
| --- | --- | --- | --- |
| 旧基线冷启动 `cold-opt2` | build5 | 21169ms | setup 置前 6.2s,caption 1.25s,add_child ~9s |
| 干净冷启动 `cold-opt7` | build9 | 4195ms | generate_context 1104ms,early reveal t0+2397ms,add_child 991ms,place_host 17ms,show_only 566ms |
| 冷启动 `cold-opt10` | build12 | 4505ms | run-start 888ms,generate_context 1100ms,early reveal t0+2746ms,caption 28ms,add_child 951ms,place_host 16ms,**show_only 558ms** |
| 冷启动 `cold-opt12` | build13 | 3454ms | run-start 83ms,generate_context 1067ms,setup-start 1682ms,early reveal t0+1790ms,setup-end 1890ms,add_child 905ms(1917→2822),place_host 18ms,**show_only 2ms**,page-load-started 2847ms,inline 3454ms |
| 低负载冷启动 `cold-opt14` | build13 | **2070ms** | 机器空闲(起始 CPU 0%):run-start 67ms,generate_context 933ms,setup-start 1446ms,early reveal t0+1489ms,setup-end 1585ms,add_child **386ms**(1614→2000),host-placed 2013ms,page-load-started 2022ms,**show_only 1ms**,open-link-tab-created 2038ms,inline **2070ms** |
| 高噪声冷启动 `cold-opt11` | build13 | 15554ms | CPU 80% 时 add_child 7839ms、place_host 1.2s,但 show_only 仍 2ms(证明剩余波动来自环境与 WebView2 冷创建,不是 `show_only`) |
| 热态新标签 `warm8` | build13 | 473ms | open-link-enter t0+77ms,add_child 222ms,show_only 15ms,open-link-tab-created 443ms |
| 低负载热态 `warm9` | build13 | **207ms** | open-link-enter 53ms,host-built 57ms,add_child 79ms(70→149),show-only 6ms(177→183),open-link-tab-created 188ms,inline 207ms |
| 热态新标签 `warm6`(此前) | build6 | 261ms | page inline 命中 |

说明:此前本机同时存在 QEMU 进程(工作集约 28GB)、多 Doubao 进程,CPU 占用在 33%~80% 间波动,`cold-opt11` 与 `warm7`(第二标签首次创建 WebView2 控制器 3.6s,3855ms)属高噪声/首次控制器创建异常;环境空闲后复测(Build13 同一份代码)冷启动 **2070ms**、热态新标签 **207ms**,冷暖差异主要来自 `generate_context!()`/Builder/WebView2 首次创建被 CPU 抢占。高噪声下仍以 3454ms 量级记录保留作负载敏感性对照。

**剩余硬边界(诚实标注)**:低负载下冷启动中 `generate_context!()` 约 0.93s、Builder 到 `setup-start` 约 0.44s、首个 WebView2 控制器 `add_child` 约 0.39s 属 Tauri/WebView2 框架固定成本;当前已做到点击后 Launcher 快投 run-start 67ms、主窗约 **1.49s** 可见、页面约 **2.07s** 首脚本可交互;热态新标签约 **207ms**。未改主窗 WebView2 安全参数或删插件(风险高于收益)。

**`ihui://` 回归(2026-12-28,build13 运行中)**:
- 系统 `ShellExecute` 打开 `ihui://sso?sso_code=fastopen_regress_20261228`:日志 `[deep-link] 单实例转发:第二实例 argv 携带 1 条深链`、`本次 1 条:直投 1 / 入队 0 / 重复跳过 0 / 队列现有 0`、`deep_link_dispatch` 原生置前 total=9ms。
- 停靠标签页面脚本 `location.href='ihui://sso?sso_code=dock_regress_20261228'`:日志 `[deep-link] 停靠浏览器标签 4 捕获自定义协议回跳: ihui://sso?sso_code=***`、`本次 1 条:直投 1 / 入队 0`、`deep_link_dispatch` 置前成功。
- 本轮真实桌面截图:`docs/benchmark-evidence/2026-12/desktop-external-url-fast-open-2026-12-28.png`(系统真实屏幕捕获,1720×720,非示意图)。

**验证局限**:`omni_device_use` 本轮截图请求因桌面服务超时未下发,改用系统级真实屏幕捕获保存证据图;当前用户桌面分辨率 1720×720、应用日志显示窗口按 3440×1344/DPI 192 布局,截图为实际桌面呈现。

## 外链唤起二次深挖:默认浏览器自愈、启动竞态与隐藏常驻首显(2026-12-28 续)

**李总复报**:仍然太慢,要求继续对标 Chrome,把从系统点网址到目标页真正打开的耗时压到秒开,并修好点链接没反应、登录授权回跳不过去。

**本轮定位(全部实测复现后再改)**:
1. **默认浏览器注册表被临时测试副本劫持**:`HKCU\\Software\\Classes\\IHUI.AI.Browser\\shell\\open\\command` 一度指向 `D:\\DevCaches\\Temp\\ihui-b92-prod\\ihui-desktop-b117.exe`(12/27 验收临时副本,profile `com.ihui.deskt0p`),系统点任何链接都起旧临时壳,安装版单实例收不到;同时该旧实例从 12:36 残留到 12:43。清理残留进程后,安装版启动时 `default_browser::register()` 已先把 HKCU/HKCR 关联自愈回 `"D:\\software\\智汇AI\\智汇AI.exe" --ihui-url "%1"` / `"D:\\software\\智汇AI\\智汇AI.exe" "%1"`,http/https `UserChoice.ProgId=IHUI.AI.Browser`。
2. **看门狗 `--minimized` 抢先启动时的外链竞态**:`store-keepalive-watchdog-loop.vbs` 每 60s 隐藏拉起壳;用户紧接着点链接时,single-instance 在 setup 完成前回调 `open_link`,与主窗初始化抢主线程,修前实测 `NO_HIT_10000ms`,或拖到 8.2s。
3. **空闲隐藏预热与外链抢 dock profile**:旧 setup 末尾在 1.2s 后后台建隐藏 `about:blank` 停靠 WebView2;用户恰在 1.2~2.2s 点外链时,空闲预热与真实标签同时抢同一 dock profile,形成 3.5~8.2s 长尾,加闸门后仍慢;已删除空闲隐藏预热(保留 `DOCK_CREATION_GATE` 串行建标签与「仅 argv 带 URL 时」的 `dock-env-prewarm` 后台共享浏览器进程预热)。
4. **Launcher 快投一次失败回退起第二个壳**:secondary 分支只试一次 `fast_handoff_running`,壳隐藏单实例窗尚未就绪时直接 spawn 第二个 43MB 壳;改为 1800ms 内每 30ms 重试,成功即 WM_COPYDATA 并退出。
5. **主线程置前兜底白耗 0.53s**:`force_windows_foreground` 的「短暂 TOPMOST 再恢复」两次 `SetWindowPos` 在主线程实测耗时 531ms 且最终 `foreground=false`;改为只补一次轻量 `SetForegroundWindow`。
6. **工作线程同步取 Tauri 属性阻塞**:`create_tab` 的 `scale_factor()` 改 Win32 `GetDpiForWindow(主窗 HWND)`;宿位 HWND 改按带进程号唯一标题 `FindWindowExW` 短轮询(不经主线程消息泵),找不到才回退 `host.hwnd()`。
7. **其它已验证保留项**:`opt-level=1`;vendored Tauri 去 `dynamic-acl` + `RuntimeAuthority::new_lazy` 后台初始化 ACL(`generate_context` 约 1s→2ms);文件关联自愈移到后台线程;`EXTERNAL_URL_READY` + `PENDING_EXTERNAL_URLS` 统一外链排队入口(single-instance/冷启动/inbox watcher 三路共用),setup 末尾 `mark_external_urls_ready_and_drain()` 统一排出。
8. **反向实验(已回滚并留证)**:曾尝试跨线程复用 `PREWARMED_DOCK_ENV`(无稳定 add_child 收益且有 COM 线程风险,已删)与「隐藏主窗时先建标签再亮窗」(停靠 WebView2 在父窗隐藏态不投递导航,页面加载被拖到亮窗后才开始,实测再 +2.5s,已恢复先亮主窗再建标签)。

**最新安装版部署**:壳 `versions\\1.40.9\\ihui-app.exe` SHA256 `2537859E89394318B7566B5C2AB72478829425A1D61C690219CB5BAD97AF275F`;Launcher `智汇AI.exe` SHA256 `487C5C928B6325AA4F00360C2C4909357A3D9CFD4EF8FDDE42BA181119BABF80`。

**真实安装版端到端实测**(系统 `Start-Process` 走默认浏览器关联 → 安装版 Launcher/壳 → 停靠标签 `127.0.0.1:18765/probe.html` 的 `inline-script` 命中):
| 场景 | 端到端耗时 | 关键分段(相对点击) |
| --- | --- | --- |
| 冷启动 `coldFin1` | 1319ms | run-start 214, setup-window 完成 710, open-link 777, add_child 822→1261 |
| 冷启动 `coldFin2` | 1181ms | run-start 43, setup-window 完成 589, open-link 667, add_child 696→1124 |
| 冷启动 `coldFin3` | 968ms | run-start 39, setup-window 完成 435, open-link 504, add_child 539→919 |
| 看门狗隐藏先启动 + 800ms 后点链接 `min800Fin` | 1474ms | open-link 25, add_child 835→1404 |
| 看门狗隐藏先启动 + 2000ms 后点链接 `min2000Fin` | 1203ms | open-link 35, add_child 846→1142 |
| 看门狗隐藏竞态 `min1200g` | 3712ms | open-link 44→add_child 870(主窗首次 ShowWindow 约 0.55s 占主线程), add_child 1.23s, place_host 0.82s |
| 看门狗隐藏竞态 `min2200g` | 4375ms | open-link 574→add_child 1930(首显+主页面加载争抢), add_child 2.34s |
| 极端噪声样本 `min2000FinB` | 9245ms(离群) | 点击传递 766ms,显窗后 add_child 6.96s;同机当时有其他会话 QEMU(工作集约 24GB)+多 Doubao/Node 进程,CPU 19%~54% 波动 |
| 文档截图轮 `finalShot-134212929` | 6728ms(高噪声) | add_child 从 05:42:13 到 05:42:18(主窗同时期首次加载/补导航被环境拖慢);截图页真实显示 probe |
| 上轮对照基线(同机低负载) | 冷 2070ms / 热 207ms | 见上节 |

**结论与硬边界(诚实标注)**:低噪声时冷启动已稳定进入 **0.97~1.32s**,看门狗隐藏常驻后点链接典型 **1.20~1.47s**,相比上轮冷启 2.07s 进一步压缩,已达到接近 Chrome 的秒开量级;高噪声(同机 QEMU/多会话抢占)下 WebView2 首次创建和主窗首显会被放大到数秒,属环境敏感性波动,已原样保留离群样本。剩余固定成本:隐藏主窗首次 `ShowWindow` 约 0.53s(触发 WebView2 首次显隐/首帧,实测不能把它挪到建标签之后,否则停靠页导航延后);WebView2 控件首次 `add_child` 低噪声约 0.35~0.6s。

**本轮验收与回归**:
- 系统关联核对:`IHUI.AI.Browser\\shell\\open\\command` 指向安装根 Launcher;`ihui\\shell\\open\\command` 指向安装根 Launcher;http/https `UserChoice=IHUI.AI.Browser`。
- `ihui://` 深链回归:运行中系统 `Start-Process 'ihui://sso?sso_code=smoke_invalid_test_20261228'` → 日志 `[deep-link] 单实例转发:第二实例 argv 携带 1 条深链`、`本次 1 条:直投 1 / 入队 0 / 重复跳过 0 / 队列现有 0`,应用存活;停靠标签 `on_navigation` 拦截 `ihui://sso|oauth|auth` 仍在代码中,无有效 code 时不做真实登录。
- 本轮真实系统屏幕捕获(DPI 感知,3440×1440):`docs/benchmark-evidence/2026-12/desktop-external-url-fast-open-2026-12-28-final.png`(标签 `finalShot-134212929`,停靠浏览器地址栏与探针页真实可见,非示意图/旧图)。
- 看门狗已恢复隐藏常驻(`store-keepalive-watchdog-loop.vbs` 进程 1 个,日志 13:43:25 拉起桌面保活);主 profile `Local Storage` 已从 `ls-backup-before-clean` 恢复 9 个文件。

## 外链唤起三次压缩:隐藏常驻空白预暖标签接管(2026-12-28 再续)

**目标**:看门狗 `--minimized` 常驻后台时,用户点系统链接不再点击瞬间新建 WebView2 控制器(前几轮实测点击路径 `add_child` 约 0.35~0.7s),直接接管一个已建好的空白停靠标签,把热态压到接近 Chrome 的秒开。

**实现(在统一停靠浏览器链路内原地扩展,未另起第二套)**:
- `embedded_browser_dock.rs`:新增 `PREWARM_NONE/CREATING/READY` 状态与 `DockState.prewarm_id`。`schedule_idle_external_prewarm` 仅在隐藏常驻启动(`start_hidden && !home_wallpaper_on && 无 URL 参数`)时 setup 末尾延迟 650ms 触发;确认没有真实标签后,在主线程用 `create_tab(..., background=true, prewarm=true)` 建一个 `about:blank` 隐藏宿位标签,不进标签条、不占标签位、不调用 `wv.hide()/set_tab_memory_low`。
- 接管 `try_adopt_prewarmed_tab`:只对纯默认容器(序列化只含 `id/name/createdAt`)、默认桌面 UA、非移动版偏好站点走快路;把预暖标签提升为普通标签,复用原 WebView2 控制器,不新建宿位/控制器;定制容器或移动版站点自动回退原 `create_tab`。
- 本轮定位并修掉三个导致接管失败/多耗时的点:① 初版误把 `site_mode_key(target).is_none()` 当纯默认站点判据,但 `site_mode_key` 对所有 http/https 都返回 `Some(host)` ⇒ 改为只拒绝 `site_mode_is_mobile` 为真的站点;② 接管后未标记站点桌面 UA 已应用,`page_load_finished` 再次写 UA 并 `reload` 整页 ⇒ 接管时直接 `mark_site_mode_applied(id,key,false,None)`,实测命中日志只剩单次加载、不再出现「站点…已切换为桌面版并重载」;③ 接管路径原先在亮窗前 `navigate`,父窗/主线程首次 `ShowWindow` 会挡住导航派发 ⇒ `can_adopt_prewarm` 命中时先完成接管与宿位显形,把导航排入主线程队列后再排队亮窗,目标页在亮窗等待期即发起加载。
- `lib.rs`:setup 末尾在外链排队排出后按上述隐藏常驻条件调用 `schedule_idle_external_prewarm`;`close_tab` 同步清理 `prewarm_id` 并复位状态。

**安装版部署**:壳 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `56B619A21CA49FF7C77AC72A972BE1C47C82984B08F2463D60AE1086E304FA10`(Launcher 仍为上轮 `487C5C92…`,默认浏览器关联未改)。

**真实安装版端到端实测(系统 `Start-Process` 走默认浏览器关联 → 安装版 Launcher/壳 → 停靠标签探针 `inline-script`)**:
| 场景 | 版本 | 端到端 | 关键分段(相对点击) |
| --- | --- | --- | --- |
| 热态隐藏常驻截图轮 `prewarmShot-165406308` | 本轮 56B619A2 | **161ms** | open-link-enter 72ms(Launcher+排队)→ 接管预暖 75ms(+3ms)→ 宿位显形 83ms(+8ms)→ 导航提交 83ms → 标签创建 92ms → 首脚本 161ms;单次加载(perf=75) |
| 热态隐藏常驻 `prewarmWarm9000a` | 本轮 | **125ms** | open-link-enter 48ms,tag-created 73ms;ShowWindow 19+SetForeground 18=38ms |
| 热态隐藏常驻 `prewarmWarm9000b` | 本轮 | 2052ms(同机噪声轮) | open-link-enter 447ms,tag-created 506ms(接管+30ms);主窗 `ShowWindow 660 + SetForegroundWindow 399 = 1083ms` 占住主线程,页面首脚本被拖到 2052ms |
| 次热点击 `prewarmFixNav5000c/d` | 本轮 | 1574 / 2300ms | 点击时预暖刚完成且主页面仍在加载,首次显窗与主页面加载争抢 |
| 启动早期点击 `prewarmNavFirst2500c` | 本轮 | 2985ms | 点击早于 650ms 预暖启动,按原路径 `add_child` 建控制器(预期回退) |
| 上一轮同机隐藏常驻基线 | 2537859E | 1203~1474ms | 点击路径 `add_child` 835→1404ms |

**解释与硬边界(诚实标注)**:低噪声、后台已完全预热时,本轮把隐藏常驻外链从上一轮 1203~1474ms 压到 **125~161ms**,达到与 Chrome 热态同量级(上轮 Chrome 热态对照 207ms),且点击路径不再新建 WebView2 控制器、不再整页重载;同时点击早于预暖完成时自动回退原路径,不造成功能回退。高噪声/机器繁忙或 Windows 前台竞争激烈时,主窗首次显示 `ShowWindow` 实测 655~660ms、`SetForegroundWindow` 可达 399ms,仍是剩余主要固定成本(属隐藏窗口首显/系统前台切换成本,已实测不能简单挪到建标签之后,否则停靠页加载更慢);这类样本仍会到 1.1~2.3s 且波动大。

**SELFTEST/回归**:
- 安装版编译 `Finished release profile [optimized] target(s) in 4m 08s`(opt-level=1)。
- `prewarmShot` 日志:`隐藏常驻外链预暖完成 id=1 container=default` → `标签 1 接管外链预暖控制器导航 url=...` → `window-show ... 原生前景分段 show=34ms total=34ms`;注册表关联仍为 `"D:\software\智汇AI\智汇AI.exe" --ihui-url "%1"`,看门狗 1 个存活。
- `ihui://sso|oauth|auth` 拦截与 `dispatch_deep_links` 代码未动;移动版站点/定制容器回退 `create_tab` 逻辑未动。
- 本轮真实系统屏幕捕获(DPI 感知,2560×1440):`docs/benchmark-evidence/2026-12/desktop-external-url-prewarm-adopt-2026-12-28.png`(停靠浏览器标签标题「URL 打开测速探针」、地址栏 `http://127.0.0.1:18765/probe.html?tag=prewarmShot-165406308`、页面 tag 可见,非示意图)。

## 外链唤起四压:预暖提前排队与早到外链等待接管(2026-12-28 三续)

**问题**:上一轮预暖在隐藏启动后延迟 650ms 才由异步任务 CAS `PREWARM_NONE→CREATING`;点击落在 setup 完成到预暖正式建标签之间(约启动后 0.5~1.1s)时,`wait_for_idle_external_prewarm` 看到 `NONE` 直接返回,`can_adopt_prewarm` 也不成立,于是落入新建 WebView2 的冷路径(旧测 2.7~3.0s)。同时 `defer_reveal` 在等待预暖之前就算出,即使点下去后等到预暖完成也不会推迟亮窗。

**实现(统一停靠链路原地扩展,未另起第二套)**:
- `lib.rs`:setup 末尾把 `schedule_idle_external_prewarm` 提前到 `mark_external_urls_ready_and_drain` 之前(仅隐藏常驻且无 URL 参数时),让启动期已排队的外链先看到预暖状态。
- `embedded_browser_dock.rs`:`schedule_idle_external_prewarm` 立即 CAS 置 `CREATING` 再 spawn 异步任务,等待 50ms(原 650ms 且状态在 sleep 之后才置位)后主线程建空白预暖标签;跳过/失败分支一律复位 `NONE`。
- `open_link`:把 `wait_for_idle_external_prewarm().await` 提前到 `defer_reveal` 计算之前;早到外链会等最多 1800ms 的 `CREATING`,落定后直接走 `can_adopt_prewarm` + 接管导航,不再冷建控制器。
- **负结果如实记录**:本轮还实测过「启动时在 DWM cloak 下先 ShowWindow→立即 Hide 预热主窗首次显示」方案;cloak 有效(不闪、隐藏态保持),但启动被拉长 805~927ms,且主页面仍在加载的早到点击里 ShowWindow 仍为 671ms(未消除主页面/WebView2 合成竞争),综合是负优化,已回退不保留。

**真实安装版端到端实测(系统 `Start-Process` 走默认浏览器关联 → 安装版 Launcher/壳 → 停靠标签探针 `inline-script`;本机有并行 QEMU/构建占用,噪声如实标注)**:
| 场景 | 端到端 | 关键分段(相对点击) |
| --- | --- | --- |
| 隐藏常驻 9s 热态 `shotHot-173932564` | **161ms** | open-link→接管预暖→导航→首脚本 161ms(perf=97);主窗 `ShowWindow 22ms + AttachThreadInput 54ms = 76ms`,单次加载 |
| 启动 0.7s 即点击 `shotEarly-174000787`(上一轮 650ms 预暖启动前必经冷建路径) | 3362ms(同机并行负载轮,perf=2839) | 日志「标签 1 接管外链预暖控制器导航」证明已走等待+接管预暖;但主窗此刻 ShowWindow 668ms + Attach 569ms + WebView2 首次启动争抢,首脚本被拉到 3362ms |
| 启动 1.5s 点击 `earlyC1500` | 3110ms | run-start -1488ms → setup-end -989ms → 预暖就绪 -495ms → open-link-enter 105ms → 接管 109ms → 导航提交 115ms → 标签创建 126ms;主页面同时加载时首脚本仍 3110ms(perf=2995) |
| 热态对照上轮 `prewarmShot` | 161ms | 上轮 56B619A2 基线同量级 |

**硬边界**:暖机后的隐藏常驻热态稳定在 125~161ms;早到点击(启动 0.5~1.5s 内)点击→导航提交已压到约 10~20ms,但此时主页面 WebView2 正在冷启,主窗首次 `ShowWindow` 仍可能被拖到 660ms+Attach 550ms、页面首脚本仍 3s 左右,属 Windows/WebView2 冷启竞争与共享机器噪声;本轮未改主页面启动加载策略,不能宣称早到点击也达到 Chrome 秒开。`ihui://sso|oauth|auth` 拦截与回跳、移动版站点/定制容器回退逻辑未动。

**部署与回归**:壳 `ihui-app.exe` SHA256 `2FEFFF35031F77F247107EFFCAA4BD3B449FCADE884A80E5FE1B0EB1293624AF`(28668416 字节;Launcher 未改、默认浏览器注册表关联未改、看门狗 1 个)。真实系统屏幕捕获(DPI 感知,2560×1440):
- `docs/benchmark-evidence/2026-12/desktop-external-url-prewarm-early-schedule-hot-2026-12-28.png`(tag=`shotHot-173932564`)
- `docs/benchmark-evidence/2026-12/desktop-external-url-prewarm-early-schedule-early-2026-12-28.png`(tag=`shotEarly-174000787`)
- 截图说明:并发会话期间同一安装版会收到外部 `file-open`(`.exr`)深链并抢占主工作区;上述两张均在无并发深链插入的窗口内当场捕获。

## 外链唤起五压:隐藏常驻并行预热 WebView2 环境与修复主线程同步阻塞(2026-12-28 四续)

**问题与实测发现**:
- 上一版把 `schedule_idle_external_prewarm` 改成在 setup 内直接 `app.run_on_main_thread(...)`,但 setup 已位于主线程,Tauri 会就地执行回调,导致整个 setup 被 WebView2 预暖建标签阻塞:实测 `envEarlyClean3-181100636` 的 `setup-end` 从上一轮 +275ms 恶化到 **+1373ms**,`open_link` 进入从 +277ms 拖到 +1376ms,端到端退化到 5016ms。
- `dock-env-prewarm` 插件 setup 的隐藏常驻判据直接读迁移前的 `prefs.launch_minimized`;主 setup 的首次 `--minimized` 迁移发生在插件之后,实测该路径漏启(prewarm 环境未启动,日志无 `dock-env-prewarm-spawn`)。

**实现(仍复用统一停靠链路,未另起第二套)**:
- `lib.rs` 插件 setup:隐藏常驻判据与主 setup 同口径,补入 `should_migrate_launch_minimized(desktop_prefs_path 不存在 && launch_minimized=false && argv 带 --minimized)` 的内存迁移结果,使隐藏启动与主窗创建并行预热停靠 WebView2 环境。
- `embedded_browser_dock.rs`:`schedule_idle_external_prewarm` 保留 CREATING 同步置位;改为后台任务投递 `run_on_main_thread` 队列(去 50ms sleep,不再在 setup 主线程就地执行),主线程事件循环第一拍创建空白预暖标签,等待方按 CREATING→READY/NONE 判定;`wait_for_idle_external_prewarm` 轮询 2ms。

**真实安装版端到端实测(安装版 `ihui-app.exe` SHA256 `3A0BE99D17DD04A36EC7522C750185253D9247F89F0BF11A9ECEF6888D53DA70`,28595712 字节;默认浏览器关联与 Launcher 未改;本机 CPU 负载约 63%,并行会话/QEMU 噪声如实标注)**:
| 场景 | 端到端 | 关键分段(相对点击) |
| --- | --- | --- |
| 修复前同步阻塞试验 `envEarlyClean3-181100636` | 5016ms(perf=3425) | setup-end +1373ms、open-link-enter +1376ms、prewarm-ready +1371ms;已废弃不保留 |
| 隐藏常驻启动 0.7s 早到点击 `envFixCleanLS-182510419` | **3911ms**(perf=3200) | run-start -688ms → `dock-env-prewarm-spawn` -570ms / ready -550ms → setup-windows-done -79ms → setup-end **+10ms** → open-link +92ms → prewarm-ready +687ms → 接管 +696ms → 导航提交 +709ms;主窗 ShowWindow 700ms + Attach 580ms = 1284ms,首脚本仍 3911ms |
| 热态已可见预暖接管 `envPrewarmFix-182146499` | **120ms**(perf=28) | prewarm 已就绪且主窗已可见,直接接管导航 |
| 热态探针 `envPrewarmShot-182713985`(并行会话同时开多个探针标签) | 603ms(perf=39) | 探针 inline-script 命中;真实截图见下 |

**硬边界**:本轮修复的是上一轮引入的 setup 同步阻塞回归,并把停靠 WebView2 环境预暖扩展到隐藏常驻(实测环境预暖 ready 在启动前 550ms 内完成);早到点击仍主要受「主窗隐藏态 WebView2 首显 ShowWindow 700ms+Attach 580ms」与「导航提交到首脚本 3.2s(本机 CPU 63%)」拖累,不能宣称达到 Chrome 秒开。未改主页面启动加载策略、未改 `ihui://sso|oauth|auth` 拦截回跳与移动版/定制容器回退逻辑。

**部署与回归**:安装版壳 `ihui-app.exe` SHA256 `3A0BE99D17DD04A36EC7522C750185253D9247F89F0BF11A9ECEF6888D53DA70`(28595712 字节;构建 `BUILD_EXIT=0`);上一交付版备份 `ihui-app.exe.bak-20261228-before-envprewarm`(SHA `2FEFFF35…`)。真实系统屏幕捕获(DPI 感知,3440×1440):`docs/benchmark-evidence/2026-12/desktop-external-url-envprewarm-2026-12-28.png`(活动标签地址 `http://127.0.0.1:18765/probe.html?tag=envPrewarmShot-182713985`,页面 tag 可见;截图中多个同标题探针标签为并行会话同时测试所留,非示意图)。

## 外链唤起六压:移除冷启动猜测矩形兜底,修复探针页盖首页/位置漂移(2026-12-28 五续)

**问题(李总实报)**:外链测速探针页位置随便漂移,甚至直接盖在首页界面上。

**根因**:
- 原生停靠层在冷启动/首页态前端尚未量到真实宿位 `[data-ihui-dock-host]` 时,用 `rect_of` 默认矩形 `(688,108,1032,564)`(约 40% 宽)提前把 `DOCK_GEOMETRY_TRUSTED` 置真并 `place_host(..., show=true)` 揭幕;前端首帧测量再把窗口拉回真实工作区,形成肉眼可见的「随便漂移、盖首页」。
- 具体四条路径:① `open_link` 冷启动兜底揭幕整段;② `create_tab` 内 5 秒后按当前猜测矩形强制 `show_only` 的线程;③ 预暖接管分支无条件 `place_host(..., show=true)`;④ 前端实测后调用 `embedded_browser_dock_open` 时只改 `s.rect`、不置可信/不清隐藏、不给已有活动标签重新落位(删除旧兜底后会留下永久隐藏)。
- 测试污染:Dock 浏览器 profile 历史/偏好里残留 `127.0.0.1:18765` 测速探针记录;并行会话在共享运行实例上反复注入探针标签,放大了现象。

**实现(仅 `apps/desktop/src-tauri/src/embedded_browser_dock.rs`,沿用统一停靠宿位链路)**:
- `open_link`:删除冷启动默认矩形兜底揭幕,几何未就绪时保持隐藏,等前端 `WebWorkPanel` 实测上报。
- `create_tab`:删除 5 秒猜测矩形揭幕线程,只认前端实测宿位几何。
- `new_tab_with_id_container`:预暖接管分支按 `DOCK_GEOMETRY_TRUSTED && !DOCK_HIDDEN && !DOCK_PAGE_HIDDEN` 决定是否显形,冷启动未测量时保持隐藏,不再用预暖默认矩形盖首页。
- `embedded_browser_dock_open`:该命令由前端量完真实 `[data-ihui-dock-host]` 后调用,现显式置 `DOCK_HIDDEN=false`、`DOCK_GEOMETRY_TRUSTED=true`,更新 `s.rect` 后立即 `apply_rect_to_all` 重落位,保证预暖接管的活动标签也按权威矩形显形。

**部署**:安装版壳 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `690EC63D8AD2DE1C5FC3FD775692398A5A046F6809BCC2B78689081C5B8E0A5C`(28,663,296 字节;旧版备份 `ihui-app.exe.bak-20261228-before-driftfix` SHA `3A0BE99D17DD04A36EC7522C750185253D9247F89F0BF11A9ECEF6888D53DA70`;构建 `BUILD_EXIT=0`)。

**真实安装版验收(窗口原始位图抓取,非示意图、非旧图)**:
- 干净首页:`desktop-external-url-dock-clean-home-2026-12-28.png` — 首页无探针标签、无浏览器宿位盖住。
- 可见首页态打开外链(`finalVisible-20261228`):日志 `add_child id=1 rect=(688,108,1032,564)`(隐藏初建,无「外链冷启动几何兜底揭幕」)→ 前端 `zoom rect=1246.0` → 导航提交;截图 `desktop-external-url-dock-visible-2026-12-28.png` 显示左侧首页与右侧工作区停靠页对齐,页面显示「外链打开验收页 / 页面已就绪 · ?tag=finalVisible-20261228」。
- 隐藏常驻 `--minimized` 预暖 + 早到点击(`finalColdEarly3-20261228`):日志 `隐藏常驻外链预暖完成 id=1` → `标签 1 接管外链预暖控制器导航` → `zoom rect=1246.0`,全程无「外链冷启动几何兜底揭幕」;截图 `desktop-external-url-dock-cold-early-2026-12-28.png` 显示左侧首页 + 右侧停靠页对齐,页面显示 `?tag=finalColdEarly3-20261228`。

**残留清理**:Dock profile 清理 `127.0.0.1:18765/18766` 探针 URL 6 条、访问记录 7 条、Preferences 键 2 个,移除 `Preferences.bak`,清 `Sessions`/`Session Storage`/`Cache`/`Code Cache`/`GPUCache`;主窗口 profile 同步清缓存与 Sessions;恢复干净 `Local Storage` 标签状态;两 profile 探针 URL 复查均为 0。测试用临时 HTTP 服务、验收页、脚本与备份在收尾时删除。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 外链唤起七压:对标 Chrome 分段实测,普通可见启动预暖 + 后台原生置前 + 主窗 Started 即显(2026-12-28 六续)

**问题(李总实报)**:外链探针页漂移修完后仍反馈「还是有问题、太慢了,你得调研对标一下 Chrome」。

**对标 Chrome 同机实测(本地 `127.0.0.1:18767` 探针页,记录点击时刻到服务端收到页面内联脚本信标的差值)**:
- Chrome 热态(已有 Chrome 进程直接传 URL):早先 3 样本 **201ms / 87ms / 100ms**;同负载复测 **152ms / 174ms**(一次 10.3s 为新建窗口异常样本,不采信)。
- Chrome 冷态(全新临时 `--user-data-dir`,独立进程):**634ms**(单样本;临时 profile 已清理)。
- 结论:Chrome 热态是「已有浏览器进程 + 已有渲染器池,只新建一个标签页」,目标量级 100~200ms;冷态靠单一浏览器进程启动,约 0.6s。

**IHUI 慢点分段(真机 trace `startup-timing.log` + `embedded-browser-dock` 日志)**:
- 普通可见启动**从未预热**停靠 WebView2 环境(旧判据只对 `--minimized` 隐藏常驻或带 URL 参数启动预热),也未建空白预暖标签;首次外链点击只能冷建停靠进程,`add_child` 实测 **432ms~5.4s**。
- `reveal_window_to_front` 在主线程同步 `ShowWindow`(约 520ms)+ `AttachThreadInput`/`SetForegroundWindow`(约 565ms),合计约 **1.1s**,堵住主线程队列里后面的建停靠宿位窗(1.3~1.9s)和 `add_child`。
- `on_page_load` 的 `Started` 分支新增首帧脚本注入时带了 `return`,把下面「Started | Finished 都点亮主窗」分支截断,主窗只剩 `Finished` 一条路;本机忙时线上首页 **38.6s~50s** 才 `Finished`,整段主窗不可见。

**实现(只改 `apps/desktop/src-tauri/src/lib.rs`,复用统一停靠预暖状态机/停靠创建链路,未另建第二套)**:
- `dock-env-prewarm` 插件 setup:去掉仅隐藏常驻/带 URL 的条件,普通可见启动也立即并行 `spawn_dock_environment_prewarm(app)`(与主窗创建并行,不挡 setup)。
- `on_page_load` `Started`:普通可见启动(`!STARTUP_START_HIDDEN`)且启动参数不含外链/深链/本地文件时,调用既有 `schedule_idle_external_prewarm` 建一个隐藏空白停靠标签常驻保活停靠 WebView2 进程;用户首次点外链时 `open_link` 接管该空白标签直接改导航。同文件删除 `Started` 分支末尾早退 `return`,让 `Started` 按原设计走 `settle_before_show + win.show()` 点亮主窗,不再等整页 `Finished`。
- `reveal_window_to_front`:主窗直接读 setup 缓存的 `MAIN_HWND`,不再从工作线程调 Tauri getter;`ShowWindow`/前台兜底整段交给独立后台线程 `ihui-reveal-fg`(`reveal_window_to_front_now` 也改走同一后台路径);工作线程先 `PeekMessageW(PM_NOREMOVE)` 建消息队列,保证 `AttachThreadInput` 生效。主线程只负责建标签/加载,置前不再阻塞标签创建。

**真实安装版实测(安装版 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `00732E43B9A1684DF9A6C911F4B1DEBD1CF42B468C3F0CE491DF810830C38FD0`,28,633,088 字节;默认浏览器关联与 Launcher 未改;本机 CPU 负载约 35%~41%,并行会话/QEMU 噪声如实标注)**:

| 场景 | click→首脚本 | 关键分段(相对点击) |
| --- | --- | --- |
| 普通可见启动,待首页 `page-load-finished` 后首次点外链 `v3prewarm-1798459015462` | **165ms** | open-link-enter +86ms → open-link-geometry-ready +89ms → **dock-prewarm-adopted +91ms** → newtab-after-show-only +96ms → **dock-prewarm-nav-submitted +130ms**;与 Chrome 热态 152~174ms 同量级 |
| 可见首页空闲后第二次点外链(新建标签,进程已热)`v3idle-1798458965363` | **310ms** | open-link-enter +72ms → dock-host-built +100ms → dock-host-hwnd-after +120ms → add_child 返回 +223ms(96ms)→ open-link-tab-created +284ms |
| 可见空闲三连样本 `benchIhui-1/2/3` | **301ms / 265ms / 1467ms**(中位 301ms) | 同机并行负载下宿主窗创建偶发被主线程拖到 1s 级;不掩盖离群值 |
| 主窗刚可见 0.5s、首页仍在加载时首次点外链 `v3first-1798458903706` | **2383ms** | 预暖创建被主线程启动任务推迟到点击后 +227ms → add_child 返回 +977ms → newtab-after-show-only +1265ms → nav-submitted +2217ms;主页面未就绪时前端挂载停靠面板仍慢 |
| 应用未运行,直接点 URL 冷启动 `v3coldB-1798459077939` / `v3cold-1798459036965` | **5626ms / 10936ms** | 冷 B:run-start +97ms → setup-end +830ms → open-link-enter +831ms → dock-host-hwnd-after +1669ms(主线程建主窗 WebView2 阻塞)→ add_child 返回 +2361ms(692ms)→ place_host 后 +3176ms(815ms)→ 导航提交 +3200ms → 首脚本 +5626ms(渲染器冷启动+主页面并发加载) |
| 普通启动主窗可见 | 修复前等 `Finished` **38.6s~50s**;修复后 `Started` 即显(本次 launch→page-load-started 4471ms,含 Launcher 调度与并行负载) | 主窗可见后首次外链走预暖接管 165ms |

**硬边界(不宣称已全面追平 Chrome)**:①热态(应用已打开、首页加载完成)首次外链 165ms、后续热标签 265~310ms,达到 Chrome 热态 152~174ms 同量级;②应用未运行时的冷启动仍为 5.6s(好样本)~10.9s(坏样本),与 Chrome 冷态 634ms 差距大,根因是 Tauri 主窗 WebView2 与停靠 WebView2 双进程冷启 + 线上首页并发加载 + 主线程串行建宿位/`SetParent`,本轮未改主页面启动加载策略、未改「外链打开在停靠右侧面板」交互;③主窗刚出现、首页资源仍在加载时首次点击仍 2.4s 级。后续若继续压冷启动,需单独立项评估「冷启动外链延后加载线上首页/专用轻量落地页」方案,不在本轮偷改交互。

**部署与证据**:安装版 `ihui-app.exe` SHA256 `00732E43B9A1684DF9A6C911F4B1DEBD1CF42B468C3F0CE491DF810830C38FD0`(构建 `cargo build --release --bin ihui-desktop` 退出码 0);上一交付版 `690EC63D…` 备份为 `ihui-app.exe.bak-20261228-before-fastopen2`。真实窗口位图截图:`docs/benchmark-evidence/2026-12/desktop-external-url-chrome-benchmark-cold-2026-12-28.png`(冷启动 URL `http://127.0.0.1:18767/probe?tag=v3coldB-1798459077939`,左侧首页工作区、右侧停靠面板对齐,页面显示「外链打开验收页 / 就绪 tag=v3coldB-1798459077939」;标签条上多个同标题省略号标签为并行会话测试残留,非示意图)。## 外链唤起八压:冷启动先出本地引导页,停靠页就绪即切回首页(2026-12-28 七续)

**问题(李总实报)**:七压把热态首次外链压到 165ms 后,应用未运行时直接点 http/https URL 仍是 5.6s(好样本)~10.9s(坏样本),与 Chrome 全新临时 profile 冷态 634ms 差距大。根因是冷启动主窗直接加载线上首页(网络+整站 JS 重),再串行创建右侧停靠 WebView2,两套 WebView2 都未就绪前用户看不到目标页。

**实现(复用统一停靠创建链路,不另建第二套浏览器;新增本地轻量引导页只作冷启动外链占位)**:
- `lib.rs` 在 `tauri::generate_context!()` 之后、`Builder::build` 之前检查 `default_browser::url_from_args`:若为外链冷启动,把 `label=="main"` 的原线上 URL 存入 `COLD_BOOT_HOME_URL`,将主窗 `win.url` 暂换为 `WebviewUrl::App("cold-boot.html")`,置 `COLD_EXTERNAL_BOOT_ACTIVE=true`,打 trace `cold-boot-url-switched`;新增 `cold_external_boot_active()`、`cold_boot_original_home_url()`、`finish_cold_external_boot(app, reason)`(原子 swap 防重入,取原首页 URL,复位 deep-link/tray 导航闸门,`win.navigate(home_url)`)与 `arm_cold_external_boot_fallback`(12s 兜底)。
- `open_external_url_when_ready` 在 `open_link` 返回 Ok/Err 时立即收尾(正常走 `open-link-ready`,不再等 12s 兜底);`embedded_browser_dock.rs` 的 `create_tab` 在首个子页面 `PageLoadEvent::Started && !about:blank` 时触发 `finish_cold_external_boot("dock_page_started")`。
- 新增 `apps/desktop/src-tauri/shell/cold-boot.html` 与 `cold-boot.js`:深色引导页显示「智汇AI / 正在打开外部链接… / 页面就绪后自动进入工作区」,按窗口宽高算左侧 26%、最小 280px 的工作区占位,调用既有 `embedded_browser_dock_bounds` 上报停靠宿位,停靠页落在右侧、不飘到首页中间。
- `auto_refresh.rs` 把 `/cold-boot.html` 识别为占位页,配置被换成 `App("cold-boot.html")` 时 `configured_main_window_url` 回落 `cold_boot_original_home_url()`,自检断言补两个 cold-boot URL。
- 发布态守卫跳过 `cold-boot.html`(`cold_external_boot_active() || raw.contains("cold-boot.html")`),不再把本地引导页当"误打 localhost"顶回线上首页。
- 亮窗去重:`REVEAL_WORKER_BUSY` + `spawn_reveal_window_worker` 已在执行时跳过重复亮窗(此前 `default_browser_open_link` 与 `cold_external_early` 两个后台线程并发同步 `ShowWindow` 合计约 2.1s 堵住主线程);主窗 `on_page_load` 在冷启动外链引导阶段不再叠第二次 `win.show()`(仅 `!cold_external_boot_active() && !is_visible` 才亮)。
- 冷启动外链跳过延时二次自适应:`restore_window_state` 无持久化记录分支在 `cold_external_boot_active()` 时跳过 `adapt_window_to_screen` 与 1.5s 后二次自适应(原先会把已满幅落定的 3440x1344 改小改高成 3096x1440 再被夹回,且正好在建停靠宿位/`place_host` 时争抢主线程,实测 `place_host` 9ms→821ms、整体 2.2s→4.8s);普通启动不受影响。

**构建必带 `--features tauri/custom-protocol`**:Tauri `vendor/tauri-2.11.5/build.rs` 里 `dev = !has_feature("custom-protocol")`;普通 `cargo build --release` 会把 `WebviewUrl::App("cold-boot.html")` 解析成 `http://localhost:8801/cold-boot.html`(本机 dev server 404、也没内嵌 assets)。本轮用 `cargo build --release --bin ihui-desktop --features tauri/custom-protocol` 构建,首次全链约 5m16s,增量约 3m30s。

**真实安装版实测(安装版 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `16F9C7F2E41CBE6C6D97A82A253EC10A2AFA0E029C7237F99751F5BBC734F4FD`,28,688,896 字节;同机探针 `http://127.0.0.1:18767/probe?tag=...`,Click→探针页面内联脚本命中服务端日志;本机同时有并行会话/QEMU 噪声,以下如实列出全部样本)**:

| 样本 | 条件 | click→探针首脚本 | 说明 |
| --- | --- | --- | --- |
| `cb4` | 上一中间构建(`7A0B2370…`),引导页+去重亮窗,部署后冷盘首测 | **3506ms** | 冷盘 I/O 较慢;`place_host` 仅 9ms |
| `cb5` | 同一中间构建热盘 | **2226ms** | dock-add-child 536ms,tab 创建后 44ms 命中;截图 `desktop-external-url-coldboot-boot-2026-12-28.png` 左引导页+右探针页 |
| `cb6` | 最终构建,但未清主窗 LocalStorage 旧探针标签,且 1.5s 二次自适应正好撞上 `place_host` | 4835ms(排除) | 暴露 `window adapted 3440x1344→3096x1440` 与 `place_host` 821ms;据此加"冷启动跳过自适应"修复 |
| `cb7` | 最终构建部署后第一次冷启动(本应用首次重建 LocalStorage) | 7170ms(离群) | `setup-windows-start→done` 4.7s,环境冷启动抖动,不作为验收值 |
| `cb8` | 最终构建热盘(主窗 localStorage 残留 cb7 标签,后续恢复) | 2623ms | 自适应已跳过,`place_host` 8ms;但出现旧探针标签恢复,不作截图验收 |
| `cb9` | 最终构建热盘,清 LocalStorage 后 | 3852ms | `before-preflight→after-preflight` 1.6s 抖动;仍无位置漂移 |
| `cb10` | 最终构建热盘,清 LocalStorage 后单标签干净复测(最终验收) | **2392ms** | run-start +99 → setup-windows-done +764 → open-link-enter +858 → dock-host-hwnd-after +1718 → page-load-started +1729 → add_child 返回 ~+2309 → place +2319 → tab-created +2346 → cold-boot-home-navigate +2347 → 探针命中 +2392;截图 `desktop-external-url-coldboot-final-2026-12-28.png` |

- **最终结论**:冷启动外链从七压的 **5.6~10.9s** 压到最终版热盘正常样本 **2.2~3.9s(验收样本 2.39s;热盘最好 2.23s)**,冷盘首测 3.5s;冷启动路径上的建停靠宿位+建停靠 WebView2 仍与主窗亮窗/引导页串行(各约 0.6~0.9s),加上启动/Launcher/建主窗约 0.7~1.2s。与 Chrome 全新临时 profile 冷态 634ms 仍有约 **3.8 倍**差距,不宣称全面追平;热态仍走既有预暖接管,未改动热态逻辑。
- **残留清理与干净态**:停 ihui-app/Launcher 与关联 msedgewebview2,删主窗 `Local Storage`/`Session Storage`/`Sessions`/Cache,清 dock profile `History` 中 `127.0.0.1:18767` 的 12 条 URL 及其 visits、Preferences 相关键与 `Preferences.bak`、`Network Action Predictor`,停探针服务(127.0.0.1:18767 已无监听),删除测试临时文件;正常启动安装版真实截图 `desktop-external-url-coldboot-clean-home-2026-12-28.png` 显示左侧干净工作区 + 右侧首页,无探针标签、无停靠页占位、无位置漂移。

## 外链唤起十五至十六压(结构性冷启动):窗口创建期可见 + setup 同步挂停靠控制器 + 首航直连与首屏脚本延后(2026-12-28 八续)

**问题**:cb10 验收点击→探针首脚本仍 **2392ms**,慢在冷启动路径把「隐藏创建主窗 → 等主线程首帧排队 → ShowWindow 亮窗 → 建停靠宿位 → 建停靠 WebView2」串成一条主线程长链;且首条外链先加载 about:blank 再二次导航,并在首屏文档创建前同步注入约 240KB 的 AI 页面内核/观测/工具脚本。

**本轮结构性改动(只作用于冷启动外链,普通启动/热态预暖逻辑不变)**:
- `lib.rs` `run()` 冷启动外链配置块:`win.url` 切到 `cold-boot.html` 时同时置 `win.visible = true`,让主窗在创建期即可见,省掉「先隐藏创建、再阻塞式 ShowWindow」;普通启动仍保持配置里的 `visible:false`。
- `lib.rs` `setup` 冷启动 URL 分支:新增 `cold_sync_open`(冷启动外链 ∧ 非隐藏启动 ∧ 非桌面壁纸),在 setup 主线程直接 `block_on(embedded_browser_dock::open_link(...))`,并先挂 12s 兜底、完成后立即 `finish_cold_external_boot("open-link-ready-sync")`;不再把建宿位/建控制器投递到异步任务后等主线程首帧排队。失败仍回落原 `open_external_url_when_ready` 异步路径。
- `embedded_browser_dock.rs` `create_tab`:对冷启动首条外链(`cold_direct_nav = cold_external_boot_active() && !background && !prewarm`)把 `WebviewBuilder` 初始 URL 直接设为目标地址,不再先 `about:blank` 再显式 navigate;导航收尾走 `dock-cold-direct-nav` 分支,只保留后台补 `ensure_service_worker_autoattach`,不做第二次导航。
- `embedded_browser_dock.rs` `create_tab`:冷启动首条外链不再把 `bar_js_agent_only`、`pick_script`、`PAGE_API_JS`、`OBSERVE_JS`、`TOOLS_JS`(合计约 240KB)作为文档创建前的阻塞初始化脚本;首屏只保留 `HELPER_HIDE_JS`、`DIALOG_SHIM_JS`、`PAGE_WINDOW_SHIM_JS`、`PAGE_CONTEXT_MENU_JS`、`PAGE_HOST_BRIDGE_SHIM_JS` 等登录/弹窗/宿主桥必需垫片;首屏 `PageLoadEvent::Finished` 后 1ms 异步 `eval` 注入完整 AI 页内核,后续导航仍按原 Finished 路径重注入,登录 SSO、身份容器与 AI 操作单一真相源不变。

**真实安装版实测(安装版 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `FCF4330A3D59F7C62205F5F9C890EC9A163460D95265BE06D7DF5CC54088AC39`,28,705,280 字节;同机探针 `http://127.0.0.1:18767/probe?tag=...`,每次停 app/Launcher/msedgewebview2 等 36s 后清 profile 冷启动;以下如实列出全部样本)**:

| 样本 | 条件 | click→探针首脚本 | 说明 |
| --- | --- | --- | --- |
| `cb28a` | 构建部署后首次冷启动(冷盘,新 exe) | 2780ms | 点击→`tauri-post-tray` 141→792ms 冷盘 I/O 抖动;内部 `tauri-post-tray`→命中 1988ms;`setup-windows` 745ms、`add_child` 1036ms |
| `cb28b` | 热盘清 profile 干净复测(最终验收) | **1955ms** | 点击→`tauri-post-tray` 141ms → `setup-windows-done` +451ms → setup 同步分支 +81ms → 宿位 HWND 1ms → `add_child` 1207ms → 命中在 `add_child` 返回后仅 53ms;内部 `tauri-post-tray`→命中 **1814ms**;左侧首页工作区+右侧探针页显示 HIT(`tag: cb28b-1798468775386`),截图 `desktop-external-url-coldboot-cb28-2026-12-28.png` |

- **AI 能力延后注入实测**:启动探针页 `http://127.0.0.1:18768/`,页面在首屏 2.5s 后检查并显示 `{"tools":true,"page":true,"obs":true,"dialog":true,"bar":true}`,真实窗口截图 `desktop-external-url-coldboot-cb28-ai-2026-12-28.png`;证明首屏异步注入后 AI 动作脚本、页内核、观测、弹窗垫片与交收权条全部就位。
- **干净态**:停 app/Launcher 与关联 `msedgewebview2`,清 profile 后正常启动安装版(不带 URL),真实窗口截图 `desktop-external-url-coldboot-cb28-clean-home-2026-12-28.png` 显示左侧干净工作区 + 右侧线上官网首页,无探针标签、无停靠页占位、无位置漂移。
- **结论与硬边界**:冷启动外链点击→首脚本从 cb10 的 **2392ms** 压到干净样本 **1955ms**(最好内部 1814ms),较 cb10 再省约 **0.44s**;但本机仍存在 Tauri 主窗 WebView2(451ms)与停靠 WebView2(1207ms)两套控制器串行冷建,加上启动约 141ms,与 Chrome 全新临时 profile 单控制器冷态 634ms 仍有约 3 倍差距,不宣称全面追平。若继续向 Chrome 量级逼近,必须改成冷启动只建一套 WebView2 控制器(专用轻量外链首窗后再接管为停靠页,或独立预加载进程),本轮未偷改「外链在右侧停靠面板打开」的产品交互,留作后续结构性专项。

## 外链唤起十七压(两段式纯原生主窗):先亮原生窗+独立挂停靠页,再挂主窗子 WebView2 加载首页(2026-12-28 九续)

**问题**:cb28 冷启动已到 1955ms,但主窗必须先建完主 WebView2 控制器才能亮,随后再建停靠 WebView2,两套控制器串行;且首条外链在主窗里靠前后端水合后才显示停靠面板。目标:窗口秒亮、外链页先可见、主页面后挂载且不重复导航/不盖住宿位。

**结构性改动(只作用于冷启动外链;热态预暖与普通启动逻辑不变;复用统一停靠创建/落位链路,未另建第二套浏览器)**:
- `lib.rs` 冷启动配置块:外链冷启动时置 `COLD_SHELL_PLAIN_MAIN`,主窗先以纯原生 `Window`(深色底,无子 WebView2)创建并立即显示(`cold-shell-plain-window-shown`),不再等主 WebView2 控制器;`embedded_browser_dock::prepare_cold_shell_boot` 复用 `main_client_logical_metrics` 与 `apply_dock_geometry` 算好左 26%(最小 280px)工作区 + 右侧停靠宿位。
- `lib.rs` 冷启动分支:先同步 `open_link` 建停靠宿位与停靠 WebView2(初始 URL 直连目标地址,`dock-cold-direct-nav`),随后立即调用 `attach_cold_shell_main_webview` 把 `label=main` 的子 WebView2 挂到纯原生主窗并直接加载线上首页;不再走旧「引导页→on_page_load 触发切回首页」链路(旧桥保留仅非纯原生路径使用)。
- 并发与重入根治:`COLD_SHELL_ATTACH_OWNED`(setup 正在挂主 webview)与 `COLD_SHELL_MAIN_ATTACHED`(已挂成功)两个原子标志;`finish_cold_external_boot` 在 OWNED 或 ATTACHED 为真时只记 `cold-boot-finish-skip-main-attach` 不抢挂;`attach_cold_shell_main_webview` 入口幂等,`add_child` 成功后才置 ATTACHED;setup 1.5s 后 about:blank 复核线程在纯原生两段式主窗下直接跳过,避免子 webview 刚挂/仍 about:blank 时二次 `navigate` 把首页加载拖到 19s+;2.6s `strip_resize_frame` 跳过(纯原生窗已在 `init_cold_shell_main_window` 用原生 HWND 完成去缩放边框与边缘拖拽子类,重复对 WebviewWindow 包装执行会误报 `subclass ok=false`)。
- 停靠页被新挂 main 子 webview 遮盖根治:`embedded_browser_dock.rs` 新增 `raise_hosts_after_main_attach`(复用唯一落位函数 `place_host` 按已信任 `state.rect` 把非 background 标签宿位重新 `HWND_TOP` 抬升,show 条件仍为 `open && active==id`)与 `start_host_zorder_guard`/`stop_host_zorder_guard`(attach 期间后台线程每 12ms 对缓存宿位 HWND 做 `HWND_TOP` 保序,最长 3s,只碰缓存 HWND 不调 Tauri getter);`add_child` 成功后可看到停靠页立刻在首页子 webview 之上。
- `borderless_main.rs` 拆出 `strip_resize_frame_raw`/`strip_resize_frame_window` 供纯原生 HWND 路径复用,不新增第二套去边框逻辑。

**真实安装版实测(安装版 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe` SHA256 `5378F47DD4FDA267757BDCA7FCD810CA226F73D3692AEBB430315FC1ADC638CF`,28,711,424 字节;同机探针 `http://127.0.0.1:18767/probe?tag=...`,停 app/Launcher 等 20s 后清 profile 冷启动;并行会话噪声如实列出)**:

| 样本 | 条件 | click→探针首脚本 | 关键分段与可见性 |
| --- | --- | --- | --- |
| `cs1` | 两段式首版中间构建 | 1193ms(不可交付) | 探针命中快但 2.3s 截图全黑、7s 只见首页且停靠页被盖住;日志有 `already exists`、重复 `finish_cold_external_boot`、1.5s 重复导航、2.6s 重复 strip —— 据此补并发标志、跳过旧复核、抬升宿位 |
| `cs2` | 修复并发/导航/抬升后中间构建 | 1651ms | +1.3s 起截图可见右侧探针页;22s 抓拍被并行会话打开 YouTube 污染,不作最终验收 |
| `cs3` | 同一中间构建干净复测 | 1431ms | t0+421ms 纯原生窗已显示;停靠 add_child 723ms、挂 main 669ms;t0+1.7s 抓拍整窗仍暗(挂 main 期间被子 webview 短暂盖住),t0+2.47s 起探针页可见,t0+24.3s 完整落定(左图标栏 + 右 chrome 标签/地址栏 + 探针页);据此补 Z 序守卫 |
| `cs4` | 最终构建(Z 序守卫)部署后热盘清 profile 干净复测(最终验收) | **949ms** | t0 `1798472981315`:run-start +160ms → 纯原生窗 shown +258ms → 停靠 add_child 646ms → 停靠页就位 → 挂 main 子 webview 440ms → caption 完成 → 探针命中 **t0+949ms**;t0+1494ms 真实窗口抓拍已见右侧白底探针页 `HIT tag: cs4-1798472981315`、左侧深色;t0+5.57s 主页 `page-load-finished`(修复前 19~26s);t0+10.1s 左空工作区水合完成 + 右侧探针页;t0+23.6s 完整落定:顶栏「首页/浏览器」标签、右侧前端 chrome 栏(cb-probe 标签、地址栏 `http://127.0.0.1:18767/probe?tag=cs4-1798472981315`、工具按钮)+ 探针页;日志无 `already exists`、无 `主窗首跳未发出`、无 `subclass ok=false`、仅 1 个宿位 |

- **证据截图(真实窗口抓拍,非示意图)**:`docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-cs4-early-2026-12-28.png`(t0+1.49s 探针页已可见)、`docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-cs4-final-2026-12-28.png`(t0+23.6s 完整落定含 chrome 栏)。
- **正常启动干净态(无外链参数)**:停 app/Launcher 后清 profile 不带 URL 启动最终安装版,12s 后真实窗口抓拍 docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-cs4-clean-home-2026-12-28.png 显示左侧空工作区 + 右侧线上官网首页,无探针标签、无停靠页占位、无位置漂移;日志仅 1 个 ackground=true 预暖宿位。
- **结论与硬边界**:冷启动外链 click→探针首脚本从 cb28 的 **1955ms** 压到 **949ms**,与同机 Chrome 全新 profile 冷启动约 **634ms** 差距收窄到约 **1.5 倍**;窗口在 t0+258ms 已显示(深色底),外链页 t0+1.5s 可见,主页首次加载完成从 19~26s 降到 5.6s,全程无位置漂移、无重复导航、无重复挂载。仍存在体验缺口:挂 main 子 webview 的约 0.4s 窗口期会短暂覆盖停靠宿位(Z 序守卫在测试中把「探针页可见」提前到 t0+1.5s,但 t0+0.85s 抓拍仍为深色底,未做到逐帧不闪);前端完整 chrome 栏/工作区布局要等线上首页 JS 水合,约 t0+20s 才完全落定;不宣称全面追平 Chrome。

## 外链唤起十八压(超早起隐藏控制器预热 + 初始化脚本合并):冷启动浏览器进程提前到 run 入口(2026-12-29)

**问题**:十七压两段式纯原生窗已把冷启动外链从 1955ms 压到 949ms,但停靠 WebView2 的浏览器进程仍要等 `open_link`/`add_child`(约 200ms 后)才真正拉起;另外首条冷启动外链仍逐条注册 5 条初始化脚本,每条 `AddScriptToExecuteOnDocumentCreated` 同步等待一次 IPC。

**结构性改动(只作用于 Windows 停靠浏览器预热;普通启动/热态行为不变,复用同一套目录、容器、参数与停靠链路)**:
- `embedded_browser_dock.rs`:`spawn_dock_environment_prewarm_early(identifier)` 在 `lib.rs::run()` 拿到 `identifier` 后、`preflight`/Tauri Builder/主窗创建之前立即起跑,条件与冷启动外链判定同源(`cold_external_boot_active()` + `url_from_args` 存在 + 非 `--minimized`);路径/活动容器/参数逐字复用 `browser_data_dir` / `container_profile_name` / `container_browser_args`,并以 `DOCK_ENV_PREWARM_STARTED` 原子门与插件 setup 入口去重(`dock-env-prewarm-spawn` 由约 +200ms 提前到 run-start +5~7ms)。
- 背景 STA 线程先 `CreateCoreWebView2EnvironmentWithOptions`,再在 64×64 隐藏 `STATIC` 窗口上 `CreateCoreWebView2Controller` 建一个隐藏控制器——实测只建环境不会拉起 `msedgewebview2` 浏览器进程,真正冷启动最贵的浏览器/渲染进程发生在控制器创建期;隐藏控制器成功即把停靠 profile 浏览器进程提前到主窗创建期间并行起跑。保活期间持续 `PeekMessageW/TranslateMessage/DispatchMessageW` 抽消息(不能 `sleep`:不抽消息会卡共享 dock-profile 浏览器进程 UI 线程,真实停靠标签导航会被拖到 5~16s);隐藏控制器最多保留 10 秒,新增 `DOCK_ENV_PREWARM_RELEASE` 在首条真实停靠标签 `add_child` 成功时立即通知收尾(Close + 200ms 抽消息 + DestroyWindow),失败分支不再 sleep 10s。诊断开关 `IHUI_PREWARM_HIDDEN_CTRL=0` 可只建环境做同机 A/B。
- 普通启动(无外链参数)走 `warm_controller=false`,只建轻量环境句柄、不建隐藏控制器,避免给普通首屏额外挂一份隐藏 about:blank 渲染器。
- 冷启动首条外链:新增 `join_initialization_scripts` 把 5 条基础初始化脚本(`HELPER_HIDE_JS`、`DIALOG_SHIM_JS`、`PAGE_WINDOW_SHIM_JS`、`PAGE_CONTEXT_MENU_JS`、`PAGE_HOST_BRIDGE_SHIM_JS`)按原顺序以 `\n;\n` 合并为一次 `.initialization_script()`,把 5 次串行同步注册压成 1 次;非冷启动仍逐条注册。AI 页内核/观测/工具脚本仍按原逻辑首屏就绪后异步注入。
- `lib.rs::startup_trace` 增加 `IHUI_TRACE_DIR` 测试隔离覆盖(默认仍写 `%LOCALAPPDATA%\com.ihui.desktop\logs`,仅 `IHUI_STARTUP_TRACE=1` 才落盘)。

**隔离实测(独立标识 `com.ihui.desktop.devx`,不复用 `.dev` 并行会话;探针 `http://127.0.0.1:18767/probe?tag=...`;每轮前停 dev-root 进程并原子重命名 dock-profile 得到全新 profile;并行会话/高 CPU 负载样本如实单列,不混入结论)**:

| 样本 | 条件 | run-start→探针首脚本 | 关键分段 |
| --- | --- | --- | --- |
| `devx2` | 只建环境、不建隐藏控制器(`IHUI_PREWARM_HIDDEN_CTRL=0`),全新 dock-profile | 644ms(墙钟 730ms) | spawn 6 → env ready 28 → skipped 30 → 纯原生窗 shown 146 → open-link 175 → add_child 调用 194/返回 576 → tab created 603 → home navigate 640 → hit 644 |
| `devx3` | 隐藏控制器预热开启,全新 dock-profile | **622ms**(墙钟 728ms) | spawn 7 → env ready 34 → window create 74 → shown 162 → open-link 193 → add_child 调用 208 → 隐藏控制器 ready 387 → add_child 返回 466 → tab created 508 → attach 510 → home navigate 603 → hit 622 |
| `devxloop(on)` | 同机 A/B 第一对(负载较干净) | **613ms**(墙钟 787ms) | 控制器 ready 447 → add_child 返回 519 → tab 553 → hit 613 |
| `devxloop(off)` | 同机 A/B 第一对 | 644ms(墙钟 722ms) | add_child 调用 207/返回 566 → tab 598 → hit 644 |
| `devx1` | 该标识首次启动 | 9711ms | 隐藏控制器 ready 745 后 add_child 等待 9.1s 返回;后续确认与强杀残留 `msedgewebview2` 占住 EBWebView 锁、`startup_guard::preflight` 等锁及高负载争抢有关,不作性能样本 |
| 高负载轮次 | 并行 qemu/其他会话 CPU 负载 57~88% | 1882ms、3405ms、8029ms、11676ms 等 | 分段显示窗口展示/控制器启动本身被系统抢占;全部如实记录,不据此下结论 |

**真实生产安装版部署与功能验收**:
- 生产 release 构建(`build-cargo-dev.cmd` 不设 `TAURI_CONFIG`)成功;部署到 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe`(SHA256 `33BF46A0D24656E7B4160E7D8C8E025C28BB84CF09DE36B34C8A8DA352945A5D`,28,687,360 字节),旧文件备份 `ihui-app.exe.bak-20261229-before-prewarm18`;测试前把用户原 `dock-profile` 原子改名保留、测后原样恢复。
- 生产安装版以 `D:\software\智汇AI\智汇AI.exe http://127.0.0.1:18767/probe?tag=prod18-1798482526614` 拉起,真实窗口抓拍 `docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-prewarm18-prod-2026-12-29.png` 显示:顶栏「首页/浏览器」、停靠标签 `cb-probe`、地址栏 `http://127.0.0.1:18767/probe?tag=prod18-1798482526614`、右侧探针页 `HIT tag: prod18-1798482526614`,左侧图标栏在位,无位置漂移;证明安装版外链停靠链路可用。
- **生产安装版性能读数如实说明**:首轮全新 dock-profile 的 trace 为 run-start→hit 14901ms(隐藏控制器 ready 1537,add_child 14.5s);第二轮强杀后因残留 WebView2 进程占 EBWebView 锁,`preflight` 等待超过 30s 未起窗;清掉测试残留并换干净 profile 的第三轮控制器 ready 437ms,但 add_child 仍等待 19.2s(当时系统 CPU 负载 57~80%、qemu 占约 24GB 内存、并行 cargo 构建争抢)。这些生产读数不能当成正常速度结论,本轮不宣称生产安装版在所有状态下稳定达到 634ms。

**结论与硬边界**:在干净隔离环境,冷启动外链 run-start→探针首脚本从十七压安装版 949ms 进一步压到 **613~622ms**(单次墙钟 728~787ms,含 PowerShell `Start-Process` 开销),同机此前 Chrome 全新临时 profile 冷态基准为 634ms,单次干净读数已进入同一量级;隐藏控制器预热相对只建环境 A/B 节省约 22~31ms。仍未解决/未宣称:① 隐藏控制器与真实停靠标签仍是两套 WebView2 控制器(约 72ms 控制器创建 + 60ms 导航),真正追平 Chrome 需要复用同一控制器或独立预加载进程,本轮未改 wry 依赖;② 首次启动/强制结束后的孤儿 WebView2/EBWebView 锁等待、并行重负载会把冷启动拖到数秒至十几秒,属启动守卫/环境问题非本预热段单点可解;③ 本轮未做连续多轮统计显著性采样(机器当时被 qemu/并行构建高负载干扰),613/622ms 只能作为干净单样本,不宣称全场景全面追平 Chrome。

## 外链唤起十九压(结构性根治:取消同 profile 双控制器 + Restart Manager 精确清理残留锁 + 等锁上限 15s)(2026-12-29)

**问题**:十八压隐藏控制器在干净低负载下做到 613~622ms,但生产/并行重负载与强杀恢复场景出现 14.9s、19.2s 长尾:devx 干净交替 A/B 实测 `on` 轮 wall=15474ms、run-start→探针首脚本=15341ms,分段为 `dock-env-prewarm-controller-ready` 1506ms → `dock-add-child-call` 322ms → `dock-add-child-returned` **15213ms**(停靠真实标签 `add_child` 卡 14.9s,恰好贴着隐藏控制器 10s 保活上限),同轮 `cold-boot-home-navigate` 12298ms 还早于 `add_child` 返回;`off` 只建环境时没有这类十几秒长尾(但旧轮受残留 WebView2/EBWebView 锁影响,preflight 会干等)。根因是同一 dock-profile 下后台 STA 隐藏控制器与主线程 wry 真实停靠标签**两套 ICoreWebView2Controller 并发创建**互相争用。另一条长尾根因:强杀宿主后残留 `msedgewebview2.exe` 的 `ParentProcessId` 常不是 app PID(挂在共享 WebView2 运行时进程下),旧 `reap_orphan_webview2_processes` 按父链判不到,`EBWebView\Lockfile` 被占时 `startup_guard::preflight` 旧上限 120s 整段干等。

**结构性改动**:
- **先验证“控制器收养”不可行并完整回退**:曾 vendor `wry-0.55.1`、`tauri-runtime-2.11.3`、`tauri-runtime-wry-2.11.4` 并加 `precreated_controller` 透传,尝试把后台 STA 预热好的控制器用 `ICoreWebView2Controller::SetParentWindow` 重挂到主线程 wry 真实标签容器;真机构建运行后 WebView2 直接报 `HRESULT(0x802A000C) 只能从创建对象的线程调用该方法` —— 控制器是线程亲和的,不能跨 STA“收养”。已把 `Cargo.toml`/`Cargo.lock`/`vendor/tauri-2.11.5` 全部恢复 HEAD,删除三个临时 vendor 副本,最终不新增任何 wry/tauri patch,只保留结构性“单控制器”方案。
- **`embedded_browser_dock.rs` 彻底取消隐藏控制器预热**:删除后台 STA `create_hidden_controller`、隐藏 `STATIC` 窗口、10 秒保活/收尾泵消息、`DOCK_ENV_PREWARM_RELEASE` 与 `IHUI_PREWARM_HIDDEN_CTRL` 诊断分支;`spawn_dock_environment_prewarm_early` 与普通启动入口都只调用 `spawn_webview2_environment_prewarm("dock", dir, args, true)` 建一个轻量 WebView2 环境句柄即释放(不拉浏览器/渲染进程、不建任何隐藏控制器)。冷启动首条外链仍由两段式纯原生主窗 + `dock-cold-direct-nav` Builder 首址直航,停靠标签的**唯一一份**控制器只能由主线程 wry 按上游路径创建,从结构上消灭“同 profile 两套控制器并发创建”。
- **`startup_guard.rs` 精确清理残留锁持有者**:新增 `#[link(name = "rstrtmgr")]` 的 Windows Restart Manager FFI `reap_webview_lock_holders(lockfile)`(`RmStartSession` → `RmRegisterResources(Lockfile)` → `RmGetList`,含 `ERROR_MORE_DATA` 二次取列表 → 对每个非自身 PID 调 `kill_tree_for_reap` → `RmEndSession`)。只在已确认本标识**没有其它存活实例**时执行(`sole_instance = !mutex_exists`,或 `KillStaleThenContinue`,或 `ContinueLaunch && !sample.found`),避免误杀另一实例;清理成功留痕 `preflight-lock-holders-reaped`。`WEBVIEW_LOCK_WAIT_MAX_MS` 从 `120_000` 降为 `15_000`,异常兜底不再把用户挡在“双击没反应”里。

**隔离实测(独立标识 `com.ihui.desktop.devx`,不触碰生产客户端;每轮前停 release devx 进程与关联 `msedgewebview2`,原子重命名 `dock-profile` 得全新 profile;探针 `http://127.0.0.1:18767/probe?tag=...`;trace 在 `C:\IHUI-AI\.ihui-agent\tmp\trace19`)**:

| 样本 | 条件 | 墙钟(含 PowerShell 启动开销) | run-start→探针首脚本 | 关键分段 |
| --- | --- | --- | --- | --- |
| `p19c clean1` | 全新 dock-profile,单控制器 | 1308ms | 885ms | preflight 59ms(无等锁) → 环境 ready 44ms → 原生窗 shown 193ms → add_child 253→896ms(643ms) → tab 930ms → 命中 885ms |
| `p19c clean2` | 全新 dock-profile,单控制器 | 996ms | 801ms | preflight 49ms → 原生窗 190ms → add_child 241→810ms(569ms) → tab 848ms → 命中 801ms |
| `p19c clean3` | 全新 dock-profile,单控制器 | 821ms | **588ms** | preflight 52ms → 原生窗 154ms → add_child 203→600ms(397ms) → tab 636ms → 命中 588ms |
| `p19k kill1` | 首屏命中后 1.2s 只强杀宿主,保留 12 个残留 `msedgewebview2`、锁文件存在,立即重启 | 804ms | 616ms | 新 app run-start 后 add_child 51→310ms(259ms,复用仍热的浏览器进程) → 命中 616ms |
| `p19k kill2` | 同上 | 2343ms(其中 1453ms 为 `Start-Process` 起到 run-start 前的进程创建/调度延迟,并发高负载) | 1669ms | 新 app 内部 add_child 1493→1618ms(125ms) → tab 1660ms → 命中 1669ms |
| `p19k kill3` | 同上 | 960ms | 737ms | 新 app 内部 add_child 37→273ms(236ms) → 命中 737ms |

- **结论**:取消双控制器后,3 个干净样本 run-start→探针首脚本 **588~885ms**(墙钟 821~1308ms),均无十几秒 `add_child` 长尾;3 个强杀恢复样本(残留 12 个 WebView2、锁文件存在、立即重启)**616~1669ms**(墙钟 804~2343ms),无旧 120s 锁等待、无旧 14.9/19.2s 长尾。单样本 588ms 已贴近/低于同机此前 Chrome 全新临时 profile 冷态单样本 634ms;墙钟含 PowerShell 启动开销,并发高负载时进程创建段仍可能到 1.4s 级,不宣称所有负载下绝对恒定 634ms。
- **真实窗口证据(devx 独立实例,PrintWindow 真实抓拍)**:`docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-rootfix19-probe-2026-12-29.png`(命中后早期:左侧纯原生深色工作区 + 右侧停靠探针页 `HIT tag: p19-shot-1798487653550`)、`docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-rootfix19-settled-2026-12-29.png`(落定:顶栏「首页/浏览器」、停靠标签 `cb-probe`、地址栏 `http://127.0.0.1:18767/probe?tag=p19-shot-1798487653550`、探针页 HIT、无位置漂移)。
- **边界**:本轮只在独立 devx 构建验证并归档证据,未修改/重启用户正在使用的生产客户端(遵守 AGENTS.md §0e);生产安装包部署与发版另行择机执行。


## 外链唤起十九压正式版实机验收(2026-12-29)

- **验收授权**:李总明确回复“允许启动正式版验收”后,通过正式入口 `D:\software\智汇AI\智汇AI.exe` 启动生产安装版 `D:\software\智汇AI\versions\1.40.9\ihui-app.exe`(新二进制 SHA256 `D0BC4457D0142574DDA01EFB63BC2A0190F0FF7006F37160F3F80528F895F592`,28,619,264 字节;旧版备份 `ihui-app.exe.bak-20261229-before-rootfix19`)。验收前确认无生产 `ihui-app.exe` / `智汇AI.exe` 在运行,验收后清理测试进程与本次生成的临时 profile;生产 `state.json` 保持 current=1.40.9 / previous=1.40.8 / pending=null。
- **正式版冷启动外链实测**:正式 Launcher 携带 `http://127.0.0.1:18767/probe?tag=prod19-accept-1798490148666`;从 Start-Process 到探针首次命中 **1191ms**(含根 Launcher 拉起与进程启动开销),应用内部 `run-start → 探针首脚本` **788ms**。关键分段:preflight 23ms → 环境预热 ready 37ms → 纯原生主窗 shown **127ms** → `dock-add-child` 开始 183ms / 返回 798ms → 停靠标签建立 832ms → 首页导航 888ms。全程无旧十几秒 `add_child` 长尾、无等锁卡顿。
- **正式版授权深链回投实测**:应用运行中经根 Launcher 传入 `ihui://sso?sso_code=***`(无效测试码,只验证路由投递,不触发真实登录);日志确认单实例转发收到第二实例 argv 的 1 条深链并走 `dispatch_deep_links`,渲染端已就绪直接投递:`本次 1 条:直投 1 / 入队 0 / 重复跳过 0 / 队列现有 0`。
- **正式版真实窗口证据**:`docs/benchmark-evidence/2026-12/desktop-external-url-coldboot-rootfix19-prod-2026-12-29.png`(PrintWindow 真实抓拍:顶栏「首页/浏览器」、停靠标签 `cb-probe`、地址栏 `http://127.0.0.1:18767/probe?tag=prod19-accept-1798490148666`、绿色探针页 `HIT tag: prod19-accept-1798490148666`,停靠位置正常无漂移)。此前“仅 devx 验证、生产待部署”的边界由本条关闭。

## 外链唤起二十压(循环预暖位:首条之外后续外链直接接管常驻空白控制器)(2026-12-29)

**问题**:十九压把冷启动首条外链压到应用内部 788ms(生产)/588~885ms(devx),但李总指出常驻热态下后续外链仍要 231~307ms——根因是 `schedule_idle_external_prewarm` 只在“无面板/无标签”时预建一个空白停靠标签,且 `try_adopt_prewarmed_tab` 用一次就清空 `prewarm_id`/`PREWARM_STATE=NONE`;第一条之后每条新外链都只能现场冷建 WebView2 控制器(约 70ms 建控制器 + 导航)。用户吐槽“人家都几毫秒响应”,要求继续压到毫秒级。

**改动(仅 \`apps/desktop/src-tauri/src/embedded_browser_dock.rs\`)**:
- `schedule_idle_external_prewarm` 去掉“已开面板/已有标签就放弃预暖”的早退,允许在已有标签时后台再补一个空白预暖位;唯一性改为 `state.prewarm_id.is_none()` 且不存在 `background && url == about:blank` 的预暖标签,仍走同一套 `PREWARM_NONE → CREATING → READY` 状态机与同一 `create_tab`/add_child 路径,不新增第二套预暖机制。
- 新增 `schedule_idle_external_prewarm_later(app, delay_ms)`:普通后台任务延迟 900ms 后调用同一个 `schedule_idle_external_prewarm`,不占外链显窗/导航关键路径。
- `new_tab_with_id_container` 在 `if adopted { ... }`(即预暖位被任意新标签接管)后调用 `schedule_idle_external_prewarm_later(app.clone(), 900)`,逐次形成“接管一个 → 后台补一个”的循环预暖位。

**devx 独立标识实测(`com.ihui.desktop.devx`,4 条连续外链,探针 `127.0.0.1:18767`)**:
- 首次预暖完成后再发 4 条外链,墙钟(含 PowerShell `Start-Process` 开销)到探针首脚本命中 **101 / 112 / 70 / 108ms**,全部走“标签 N 接管外链预暖控制器导航”,日志同时出现 `隐藏常驻外链预暖完成 id=2..5` 的循环补位记录;对比改前同口径 231~307ms 明显下降。
- 真实窗口截图:\`docs/benchmark-evidence/2026-12/desktop-external-url-hot-reusable-prewarm20-devx-2026-12-29.png\`(顶栏「首页/浏览器」+ 4 个 `cb-probe` 标签 + 右侧探针绿色 `HIT`)。

**正式版构建与部署(延续李总“允许启动正式版验收”授权)**:
- 正式标识 `com.ihui.desktop`、版本 `1.40.9` 构建成功;部署前备份旧二进制 \`D:\software\智汇AI\versions\1.40.9\ihui-app.exe.bak-20261229-before-prewarm20\`(上一版 SHA256 \`D0BC4457D0142574DDA01EFB63BC2A0190F0FF7006F37160F3F80528F895F592\`,28,619,264 字节)。新正式二进制覆盖 \`D:\software\智汇AI\versions\1.40.9\ihui-app.exe\`,SHA256 \`AE2FF58F9380E9FE5396FCAB97651D92A7A8C69F71117386900A307969751B00\`,28,815,360 字节,VersionInfo 1.40.9/智汇AI,ASCII 含 \`com.ihui.desktop\` 且不含 \`com.ihui.desktop.devx\`;生产 \`state.json\` 未改(current=1.40.9 / previous=1.40.8 / pending=null)。

**正式版实机热态读数(用根入口 \`D:\software\智汇AI\智汇AI.exe\` 启动,测试后已关闭并清理本次生成的测试 profile)**:
- 首条启动后热态 4 条:\`prod20-2..4\` 墙钟 **46 / 49 / 19ms**(另 \`prod20-1\` 紧贴全新 profile 首次启动窗口初始化阶段,主窗首次 show 800ms+，该条异常为 2548ms,见边界)。
- 再连续 4 条:\`prod20b-1..4\` 墙钟 **59 / 33 / 47 / 118ms**;生产日志逐条记录“标签 2..8 接管外链预暖控制器导航”,无现场冷建控制器,后续稳定落在几十毫秒级。
- 真实窗口截图:\`docs/benchmark-evidence/2026-12/desktop-external-url-hot-reusable-prewarm20-prod-2026-12-29.png\`(顶栏「首页/浏览器」、4 个 `cb-probe` 标签、当前地址 \`http://127.0.0.1:18767/probe?tag=prod20-4-1798492024014\`、绿色探针 HIT、停靠位置无漂移)。

**边界与未宣称项**:
- 冷启动首条外链仍受主窗首次创建/显示与 WebView2 控制器创建成本约束,不宣称毫秒级(十九压实测内部 788ms;更早同机 Chrome 全新临时 profile 单样本 634ms)。
- 全新 profile 启动后立即(主窗尚未显示、初始化未落定)点第一条外链仍可能等主窗初始化,本次观察到 2548ms(其中主窗首次 show 800ms+);待主窗落定/常驻热态后,后续外链已稳定 19~118ms。改善这一段需进一步改主窗首次显示关键路径。
- 墙钟样本含 \`Start-Process\` 拉起根 Launcher 的进程创建开销,并非应用内部精确计时;本轮不宣称所有负载/所有状态下恒定毫秒级。
- 验收完毕已停止测试用正式版进程与根 Launcher、停止探针、删除测试生成的 \`%LOCALAPPDATA%\com.ihui.desktop\builtin-browser-profile\`;未污染生产数据。


## 外链唤起二十一压(主窗几何单一落定 + fit/clip 幂等:削掉启动期重复 SetWindowPos / 整窗重绘)(2026-12-29)

**问题**:二十压把热态后续外链压到 19~118ms 后,启动后首次亮窗/首条外链仍出现 2548ms / 1199ms(主窗首次 ShowWindow 800ms+)。启动日志核实:Windows 主窗无持久化窗口状态时,`restore_window_state` 先走 `adapt_window_to_screen` 自适应推导并起 1.5s 延时二次自适应线程,setup 随后又用 `fit_main_to_work_area` 铺满可用区;之后 2s/6s/9s/10s 多枚兜底线程反复调用 `fit_main_to_work_area` + `clip_main_to_client`:旧 `fit_main_to_work_area` 每次走 Tauri 阻塞 getter(hwnd/scale_factor)、`unmaximize()`、无条件 `SetWindowPos`;旧 `clip_main_to_client` 在非最大化态无条件 `SetWindowRgn(None)` + `RedrawWindow(RDW_FRAME|RDW_INVALIDATE|RDW_UPDATENOW|RDW_ALLCHILDREN)` 强制整窗同步重绘。这些重复几何写入/重绘在首次亮窗与首条外链导航时争抢主线程,造成首次 ShowWindow 约 800ms、热链尾延迟抖动。

**结构性改动(`apps/desktop/src-tauri/src/lib.rs`)**:
- **启动几何单一来源**:`restore_window_state` 无持久化记录分支在 Windows `main` 上跳过 `adapt_window_to_screen` 自适应推导与 1.5s 延时二次自适应,日志明确记录“Windows 主窗几何交由可用区铺满单一落定:跳过自适应推导与延时二次自适应”;非 Windows 与 admin 窗口维持原逻辑,冷启动引导分支不变。
- **fit 去掉阻塞 getter 与重复 SetWindowPos**:`fit_main_to_work_area` 直接用缓存的 `MAIN_HWND`(缺失才回退一次 `win.hwnd()`),用 Win32 `GetAncestor(GA_ROOT)` + `GetDpiForWindow` 计算缩放;仅 `IsZoomed` 时 `ShowWindow(SW_RESTORE)`;`fit_root_hwnd_to_work_area` 先 `GetWindowRect` 与目标可用区比对,已贴合直接返回,不再重复 `SetWindowPos`。
- **clip 幂等**:`clip_main_to_client` 非最大化态先用临时 region + `GetWindowRgn` 探测;窗口当前没有任何区域(`RGN_ERROR`)直接返回;确实有裁剪区才清区域并重绘;探针创建失败仍走原路径清一次,不因探针失败漏清。

**devx 隔离实测(`com.ihui.desktop.devx`,干净 EBWebView + dock-profile,探针 127.0.0.1:18767)**:
- 修复后启动隐藏常驻,预暖完成 1529ms;启动后 3.3s 发首条外链,墙钟 **1432ms**,分段显示 `show=889ms / bring=132ms / total=1034ms`(首次 `ShowWindow` 仍占约 0.9s,是当前剩余主瓶颈);紧接 3 条热链墙钟 **93 / 94 / 81ms**,全部走“标签 N 接管外链预暖控制器导航”,无现场冷建控制器。
- 启动日志验证几何收敛生效:无“延时二次自适应”日志,`[layout]` 仅在 setup 出现一次,2s/6s/9s/10s 兜底线程不再产生重复 `[layout]` / `[clip]` 整窗重绘;热链 `原生前景分段 show=0 bring=4~6ms total=12~19ms`。
- 测试中确认并规避了一项污染源:主窗 WebView2 的 localStorage 会在主页面首次加载后恢复上次浏览器标签,若不清干净主 profile 会重放旧探针标签并在测试中新建宿位;本轮样本前同时原子重命名 `EBWebView` 与 `dock-profile`,并清空 `url-inbox`,确保 4 条外链全部命中预暖接管。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-layout-single-source21-devx-2026-12-29.png`(顶栏「首页/浏览器」、4 个 `cb-probe` 标签、当前地址 `http://127.0.0.1:18767/probe?tag=p21m-4-1798493508003`、探针绿色 HIT `p21m-4-1798493508003`,停靠位置正常无漂移)。

**正式版构建与部署**:
- 正式标识 `com.ihui.desktop`、版本 `1.41.0` 构建成功(`ihui-desktop.exe` 28,812,288 字节,SHA256 `49DF6B72130BE4A9A0F44C9BB1494F3D2B40CA3D623D4D1BCC1F7504C892F324`);部署到 `D:\software\智汇AI\versions\1.41.0\ihui-app.exe`;生产 `state.json` 已备份为 `state.json.bak-20261229-before-layout21` 后更新为 `current=1.41.0 / previous=1.40.9 / pending=null`(保留原 `fail_count=0` / `last_good_at` / `bad=null`)。
- **未触碰李总正在使用的正式客户端**:部署时生产 `1.40.9` 实例(由根 Launcher 带 `--ihui-url` 拉起)正在处理 WorkBuddy 登录授权,全程未停止/重启/转发调用该实例,也未改动其 `%LOCALAPPDATA%\com.ihui.desktop` 数据;新版本已就位,下一次正常启动自动落到 `1.41.0`。

**边界与未宣称项**:
- 首次隐藏态亮窗的 `ShowWindow` 仍耗时约 0.89s,首条外链总墙钟 1432ms,未达到毫秒级;该段与主线程启动初始化/窗口首次展示强相关,是后续继续压的首个目标。
- 本轮 devx 热链 81~94ms,接近二十压正式版 19~118ms 区间;由于未重启生产客户端,21 压正式版尚未做生产实机读数,不宣称生产复测已完成;表格与读数仅来自 devx 独立标识真实进程。

## 外链唤起二十二压(首显去阻塞 + 预暖接管零竞态:首次 ShowWindow 从 889ms 压到 22ms)(2026-12-29)

**问题**:二十一压后 devx 干净实测首条隐藏态外链墙钟 1432ms,分段显示 `ShowWindow=889ms`,热链 81~94ms。继续排查发现两处根因:
- Windows 主窗无持久化状态分支跳过 1.5s 延时自适应后,没有把 `STARTUP_SETTLED` 置真;首次 `ShowWindow` 触发 `Focused` 事件进入 `settle_before_show` → `reclamp_to_current_monitor`,在主线程同步做 Tauri `current_monitor`/尺寸/位置调用,把首次亮窗拖慢约 0.9s。持久化状态分支同样依赖稍后才落定的标记,首显仍可能在 Focused 回调里被同步 reclamp 卡住。
- 循环预暖位在 `create_tab` 返回前就置 `PREWARM_READY`,而 `create_tab` 内异步投递 `about:blank` 首次导航;外链恰好此时接管并 `Navigate` 真实 URL 时,两条跨线程导航执行顺序会颠倒,`about:blank` 后落地把真实页面顶回空白。22压实测曾出现第 4 条 `p22b-4` 日志已记录接管导航但探针 5s 未命中。

**结构性改动**:
- `apps/desktop/src-tauri/src/lib.rs`:Windows 主窗在无持久化记录分支(几何由 setup 的 `fit_main_to_work_area` 一次铺满)与持久化几何分支(恢复阶段已套用几何)都立刻置 `STARTUP_SETTLED=true`;首次 `ShowWindow` 的 `Focused` 回调不再走 `settle_before_show` 同步 reclamp。非 Windows、admin 保持原逻辑;持久化分支的可见后兜底线程保留。
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:预暖空白位跳过 `about:blank` 首次导航(`create_tab` 在 `prewarm` 时直接返回,仅保留控制器/宿位就绪),接管时只投递唯一一条真实导航,根除与空白首航的竞态;ServiceWorker 自动附加仍在预暖就绪后异步预置,不阻塞接管。

**devx 隔离实测(`com.ihui.desktop.devx`,干净 EBWebView + dock-profile + 无 window-state,探针 127.0.0.1:18767)**:
- 首次隐藏常驻预暖完成;启动后发首条外链墙钟 **287ms**(命中相对发令 **210ms**),日志 `原生前景分段(ms): show=22 bring=0 setfg=0 attach=0 fallback=0 total=22`(21压 show=889ms),`标签 1 接管外链预暖控制器导航`。
- 后续间隔 1.2s 连续 3 条:墙钟 **110 / 95 / 98ms**(命中相对发令 **74 / 91 / 86ms**),全部由预暖位接管导航,无冷建控制器、无超时;热链前景分段 `total=12~29ms`。
- 有持久化窗口状态分支另测 `p22d-1`:首次亮窗 `show=19ms total=19ms`,墙钟 160ms。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-show-unblock-prewarm-race22-devx-2026-12-29.png`(顶栏「首页/浏览器」、4 个 `cb-probe` 标签、当前地址 `http://127.0.0.1:18767/probe?tag=p22c-4`、绿色 HIT `p22c-4`,停靠位置正常无漂移)。

**正式版构建与部署**:
- 正式标识 `com.ihui.desktop`、版本 `1.41.1` 构建成功(`ihui-desktop.exe` 28,793,344 字节,SHA256 `62989F2CFB34101DFE8EF6E1DDF61A4BB5C80A32C274EB82946327EAC2D7119C`);部署到 `D:\software\智汇AI\versions\1.41.1\ihui-app.exe`;生产 `state.json` 备份为 `state.json.bak-20261229-before-show22` 后更新为 `current=1.41.1 / previous=1.41.0 / pending=null`。
- **未触碰李总正在使用的正式客户端**:部署时生产 `1.40.9` 实例(PID 49412 + 根 Launcher 33232)仍在运行处理 WorkBuddy 登录授权,全程未停止/重启/转发调用,也未改动其 `%LOCALAPPDATA%\com.ihui.desktop` 数据;下一次正常启动自动落到 `1.41.1`。

**边界与未宣称项**:
- 首次隐藏态 `ShowWindow` 已从 889ms 压到 22ms(有状态分支 19ms),首次外链墙钟 287ms、热链 95~110ms(命中延迟 74~91ms);墙钟含 `Start-Process` 拉起第二实例的进程创建/Tauri 单实例转发开销,并非应用内部单一计时,不宣称所有负载下恒定个位数毫秒。
- 预暖位补位后仍存在极短窗口(补位 `add_child` 进行中),此时新外链可能等待预暖或冷建;本轮只消除了预暖接管导航竞态。
- 本轮 devx 实测完成;因未重启生产客户端,`1.41.1` 尚未做生产实机读数;`gitee/main` 仍受远端仓库 1024MB 配额限制未同步。

## 外链唤起二十三压(多标签停放 O(1) + 导航/亮窗主线程排序 + 预暖建立中提前亮窗)(2026-12-29)

**问题**:二十二压后热态外链墙钟约 95~110ms,继续用 `IHUI_STARTUP_TRACE=1` 逐毫秒分段发现三处剩余结构性问题:
- `show_only` 每次切换活动标签都遍历**全部标签**,对每个非活动标签各做一次跨线程 `host.hide()` + `wv.hide()` + `set_tab_memory_low(true)`(低内存档虽已内部去重,前两个隐藏调用没有);标签越多越慢。devx 2→4 标签实测 `newtab-before-show-only → newtab-after-show-only` 从 12ms 涨到 19ms,10+ 标签会继续线性放大。
- 首次隐藏态外链接管预暖后,导航闭包已排进主线程队列,但 `reveal_main_window` 紧接着就另起后台线程做原生 `ShowWindow`;ShowWindow 引发的主线程消息处理会把排队中的导航闭包挤后约 52ms(22 压 p23-1 分段:`open-link-tab-created` 到 `dock-prewarm-nav-submitted` 间隔 52ms)。
- 外链进入时若预暖位正好处在 `PREWARM_CREATING`,旧逻辑先 `wait_for_idle_external_prewarm()` 死等最多 1800ms 才亮主窗,用户点击后整段无响应。

**结构性改动(`apps/desktop/src-tauri/src/embedded_browser_dock.rs`)**: 
- **停放状态复用唯一真相源**:新增 `tab_is_memory_low(id)` 读取既有 `LOW_MEMORY_TABS`(停用隐藏即写入、激活恢复即清除,不新增第二套状态);`show_only` 对已停放的后台标签直接 `continue`,不再重复跨线程 `host.hide()`/`wv.hide()`;活动标签用既有 `host_hwnd_cache()` 原生 `IsWindowVisible` 快读跳过已可见的 `host.show()`/`SetWindowPos`,仅从低内存档恢复时才 `wv.show()`。多标签下由 O(标签数) 跨线程调用降为 O(1)(每轮只处理活动标签 ± 本次状态变化)。
- **导航先于亮窗的主线程 FIFO 排序**:预暖接管路径不再在 `new_tab` 返回后立刻另起亮窗线程,而是把 `reveal_main_window` 也经 `run_on_main_thread` 投递到主线程队列——导航闭包先入队、亮窗闭包后入队,主线程按 FIFO 先提交导航再触发 `ShowWindow`,导航派发不再被首次显示抢走几十毫秒。
- **预暖建立中提前亮窗**:`open_link` 进入时若 `PREWARM_STATE != READY`,立即先 `reveal_main_window` 再等待预暖落定;热态 READY 路径仍保持“先排导航、再亮窗”,不增加快路开销。
- **观测点**:`lib.rs` 在单实例回调与 `open_external_url_when_ready` 入口增加 `startup_trace` 埋点(仅在 `IHUI_STARTUP_TRACE` 环境变量开启时落盘),便于后续继续逐毫秒排查。
- **已否决并回退的实验**:试过让预暖位真正加载 `about:blank` 并以 `Finished` 作为 READY 来预热渲染进程(担心全新 profile 首次导航慢);devx 实测全新 profile 首条反而从 1041ms 增到 2639ms、热链也退化到 118~395ms,已完整回退并恢复“预暖跳过 about:blank 首航 + 控制器就绪即 READY”的二十二压结论。

**devx 隔离实测(`com.ihui.desktop.devx`,干净 EBWebView + dock-profile + 无 window-state,探针 127.0.0.1:18767,3ms 轮询)**:
- 5 条连续外链全部命中(无超时、无现场冷建):全新 profile 首条 `p23e-1` 墙钟 **1074ms**(全新 WebView2 profile 首条仍需初始化渲染/缓存,与本次改动无关),后续 `p23e-2..5` 墙钟 **144 / 116 / 109 / 111ms**;对应命中相对发令的内部段:单实例回调 `callback → 探针命中` 约 31~44ms(含主线程调度与页面请求),其余约 68~88ms 为 `Start-Process` 创建第二实例进程/预检开销。
- 分段验证 O(1) 效果:`newtab-before-show-only → newtab-after-show-only` 在 2→5 标签时稳定 **3~9ms**(含 `IHUI_STARTUP_TRACE` 每次打开/追加文件写盘的观测开销),不再随标签数上涨;导航提交 `open-link-tab-created → dock-prewarm-nav-submitted` 热链 **0~31ms**(多数 0~20ms)。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-show-only-linear-reveal-order23-devx-2026-12-29.png`(顶栏「首页/浏览器」、5 个 `cb-probe` 标签、当前地址 `http://127.0.0.1:18767/probe?tag=p23e-5`、绿色 HIT `p23e-5`,停靠位置正常无漂移)。

**正式版构建与部署**:
- 正式标识 `com.ihui.desktop`、版本 `1.41.2` 构建成功(`ihui-desktop.exe` 28,859,392 字节,SHA256 `5B150C7078B1287EC85EAFD653E0EA5FD4BAB5E55C16FE1F29D160D167B01A66`,FileVersion/ProductVersion 均 `1.41.2`);部署到 `D:\software\智汇AI\versions\1.41.2\ihui-app.exe`;生产 `state.json` 备份为 `state.json.bak-20261229-before-show23` 后更新为 `current=1.41.2 / previous=1.41.1 / pending=null`(保留原 `fail_count=0` / `last_good_at` / `bad=null`)。
- **未触碰李总正在使用的正式客户端**:部署时生产 `1.40.9` 实例(PID 49412)仍在运行处理 WorkBuddy 登录授权,全程未停止/重启/转发调用,也未改动其 `%LOCALAPPDATA%\com.ihui.desktop` 数据;新版本已就位,下一次正常启动自动落到 `1.41.2`。

**边界与未宣称项**:
- 墙钟含 PowerShell `Start-Process` 拉起第二实例的进程创建、预检与 Tauri 单实例转发开销;应用内部从收到 WM_COPYDATA 到探针命中约 31~44ms(含观测埋点写盘)。不宣称全场景恒定个位数毫秒。
- 全新 WebView2 profile 第一条外链仍约 1.0s(首条渲染/缓存初始化),且预暖补位 `add_child` 进行中的极短窗口仍可能等待/冷建;本轮只压掉多标签停放线性开销、主线程亮窗抢占导航、预暖建立中亮窗等待三处。
- 试过的 about:blank 渲染预热实验实测负收益已回退,不作为成果。
- 本轮因未重启生产运行中的客户端,`1.41.2` 尚未做生产实机读数;devx 实测使用独立标识与隔离数据目录。

## 外链唤起二十四压(冷路径补位预暖 + 关闭预暖自愈 + 健康单例 150ms 快探针 + 预暖等待窗 300ms)(2026-12-29)

**问题**:二十三压后热链应用内回调到探针命中约 31~44ms,但正式版日志与源码审计又发现三类结构性慢点:
- **带外链启动后预暖永久缺失**:启动期 `lib.rs` 因本次带外链参数跳过初始预暖,旧逻辑只有“新标签成功接管旧预暖位”后才安排补位;首次冷建标签没可接管的预暖位 ⇒ 永远不补位 ⇒ 之后每条外链都现场 `add_child` 冷建控制器(正式日志连续 `新建宿位开始` + `add_child`,无 `dock-prewarm-*`)。用户关闭隐藏预暖位时也只置状态 NONE,不补位,同样永久退回冷建。
- **健康单例仍做全量进程采样**:`startup_guard::preflight` 无视 `{id}-siw` 单实例窗口已应答,每次外部唤起仍先枚举全系统进程/句柄/可见窗(`sample_other`),正式 trace `single-instance-callback` 前每条白花约 12~24ms。
- **预暖建立中死等 1.8s**:`wait_for_idle_external_prewarm` 旧上限 1800ms;标签很满时一次后台预暖 `add_child` 偶发拖到 3.8s,点击会被拖成 1.8s+ 的卡顿。

**结构性改动**:
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - `new_tab_with_id_container` 末尾由“仅接管成功才补位”扩为“接管成功补位;未接管且目标不是 `about:blank` 的任何真实新标签(冷建外链、带外链启动、自定义容器/移动站点)`dock-prewarm-rearm-cold-path` + 900ms 后补位预暖”,从根上消除带外链启动/非接管路径的永久无预暖状态。
  - `close_tab` 增加“关闭的是隐藏预暖位”判定:在既有 `sweep_orphan_hosts` 之后记录 `dock-prewarm-rearm-after-close` 并 300ms 后自愈补位,关闭预暖标签不再永久退化为冷建。
  - `wait_for_idle_external_prewarm` 等待上限从 1800ms 压到 300ms(预暖正常 90~250ms;超时立刻走现场建标签保证点击响应,未消费的预暖位保留给下一跳)。
- `apps/desktop/src-tauri/src/startup_guard.rs`:
  - 新增 `FAST_SIW_PROBE_TIMEOUT_MS=150` 快路:`preflight` 在确认单实例互斥体存在后,先用 `FindWindowW({id}-sic, {id}-siw)` 找到已有实例窗口并投 150ms `WM_NULL` 探测;有应答就立即 `send_fast_handoff` 并退出,不再进入 `sample_other` 全量采样;150ms 内无应答/发送失败原样落回 2s 探针与完整 `decide`,不改挂死判定、启动相位与清理语义。
  - 抽出 `finish_fast_handoff_exit` 复用“外部唤起记一行快速移交日志并 exit(0)”,删除原 `HandoffToExisting` 分支重复代码。

**dev24x 独立标识隔离实测(`com.ihui.desktop.dev24x`,独立数据目录;直接第二实例 + 探针 127.0.0.1:18767)**:
- 带外链启动(模拟默认浏览器唤起)后日志出现 `dock-prewarm-rearm-cold-path` 并成功补位;后续外链全部 `dock-prewarm-adopted`,不再现场冷建控制器。
- 应用内 `single-instance-callback → 探针命中`:热链常见 **24~48ms**,顺序填满标签/满标签后仍为 **41~89ms**;直接第二实例预检耗时从旧 12~16ms 降为 **2~3ms**(日志 `免 Tauri 初始化,预检耗时 2ms/3ms`)。
- 预暖偶发 3.85s 的样本不再拖住点击:等待窗 300ms 到点走现场建标签,该次点击墙钟明显回落。

**正式版构建与部署**:
- 正式标识 `com.ihui.desktop`、版本沿当前正式版本线从并发会话已部署的 `1.43.3` 前进为 **`1.43.4`**(遵守末位递增,不回退);构建产物 29,197,824 字节,SHA256 `3000D39CB2DED656C738FDCE6BE4992CDFC5779C7E0E698AB47067C590E31A33`,FileVersion/ProductVersion 均 `1.43.4`;部署到 `D:\software\智汇AI\versions\1.43.4\ihui-app.exe`;`state.json` 由 `current=1.43.3 / previous=1.41.2` 更新为 `current=1.43.4 / previous=1.43.3 / pending=null / fail_count=0`。

**正式 Launcher 路径实测(真实入口 `D:\software\智汇AI\智汇AI.exe --ihui-url "http://127.0.0.1:18767/probe?tag=..."`,探针 0.5ms 轮询,`IHUI_STARTUP_TRACE=1`)**:

| 样本 | 条件 | 墙钟(起进程→探针命中) | 小 Launcher 退出耗时 | 应用内 `single-instance-callback → 探针命中` | 路径 |
| --- | --- | --- | --- | --- | --- |
| `p24pr-1` | 停旧实例后首次冷启动 + 首条外链(已有 profile) | **974.7ms** | 小 Launcher 退出后由新主进程接管 | 应用内 `run-start→命中` 936ms(原生窗 shown 约 432ms、首条 `add_child` 约 475ms、`dock-prewarm-rearm-cold-path` 在首条创建末尾立即安排补位) | 冷建首条,首条创建结束即补位预暖,预暖随后 READY |
| `p24pr-2` | 首条后约 2.5s 第二次点击 | **37.9ms** | 19.7ms | 21ms | `dock-prewarm-adopted` 接管预暖导航 |
| `p24pr-3` | 同上 | **44.9ms** | 20.8ms | 29ms | 同上 |
| `p24pr-4` | 同上 | **64.8ms** | 30.4ms | 38ms | 同上 |
| `p24pr-5` | 同上 | **42.8ms** | 17.2ms | 29ms | 同上 |

- trace 验证:首次冷建首条 `dock-cold-direct-nav` 完成后 1ms 即出现 `dock-prewarm-rearm-cold-path`,补位预暖 `dock-prewarm-create-start → dock-prewarm-ready` 约 235ms(在第二次点击前早已 READY);后续 4 条全部 `dock-prewarm-adopted`,无现场 `新建宿位` 冷建,小 Launcher 走 `secondary: fast-handoff via WM_COPYDATA` 后 17~30ms 退出。
- **真实窗口证据**:`docs/benchmark-evidence/2026-12/desktop-external-url-rearm-fastprobe24-prod-2026-12-29.png`(正式版 1.43.4 PrintWindow 抓拍:顶栏「首页/浏览器」、停靠标签 `cb-probe` 多标签、当前地址 `http://127.0.0.1:18767/probe?tag=p24pr-5`、页面绿色 `HIT tag: p24pr-5`,停靠位置正常无漂移)。

**结论与边界**:本轮把“带外链启动后永远不建预暖位”“关闭预暖后永久冷建”“健康单例白做全量进程采样”“预暖建立中死等 1.8s”四处结构性慢点消除;正式入口后续热链墙钟 **37.9~64.8ms**(小 Launcher 退出 17~30ms,应用内收到回调到探针命中 21~38ms)。首次冷启动首条外链仍为 **974.7ms** 量级(全新 WebView2 profile/首条控制器创建无法靠补位预暖缩短),不宣称首条毫秒级;首次启动 trace 中主页恢复旧标签时也会新生标签并触发补位(补位调度有 900ms 去抖合并,最终仅保留一个预暖位),属于预期行为。

## 外链唤起二十五/二十六压(预暖建标签下放后台线程 + 建标签闸门内重判接管 + 失败预暖自愈 + 60ms 快速补位)(2026-12-29)

**问题(正式版 1.43.7 与 dev26 诊断复现)**:二十五压上线后正式版出现热链第 4 条起退回冷建(110~175ms)。给正式同源代码加逐分支诊断日志后定位到主线程阻塞链:
- 预暖创建 `schedule_idle_external_prewarm` 经 `run_on_main_thread` 闭包在**主线程**里同步跑 `create_tab`;WebView2 控制器创建回调要靠主线程消息泵派发,在主线程里同步等待 `add_child` 会卡死消息泵,dev26 实测 `add_child id=8` 从 `07:48:06` 拖到 `07:48:09` 整 3 秒。
- 这段预暖建控制器期间,外链 `open_link` 进入时 `PREWARM_STATE=CREATING`、`prewarm_id=None`(要等 `create_tab` 返回才记账),`try_adopt` 判失败后走冷建,又被全局 `DOCK_CREATION_GATE` 挡在慢预暖后面,等 2.7 秒后重复建了第二个 WebView2(dev26 hot7 命中 2734.5ms)。
- `try_adopt_prewarmed_tab` 判定失效(标签属性不符或 WebView 缺失)时只清 `prewarm_id`/状态,不清理残留的 `background=true, about:blank` 标签;随后 `should_create` 看到残留空白后台标签永远跳过补位,预暖永久失效。
- 预暖补位延迟 900ms 且在接管后起算,连续快速点击(间隔 <1s)落在补位空窗里,只能冷建(正式 1.43.7 热链 110~175ms)。

**结构性改动**:
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - **预暖建标签彻底移出主线程**:`schedule_idle_external_prewarm` 删掉 `run_on_main_thread` 包裹,直接在 `tauri::async_runtime::spawn` 工作线程里执行(与 `open_link` 冷建路径同一方式),主线程消息泵全程可响应;预暖建控制器耗时由偶发 3 秒回到百毫秒级。
  - **建标签闸门内重判接管,杜绝重复冷建**:拆出 `create_tab_locked`(要求已持 `lock_dock_creation`)与 `create_tab` 包装;`new_tab_with_id_container` 在同一个 `lock_dock_creation` 临界区里先 `try_adopt_prewarmed_tab` 再决定是否冷建。预暖正在建时冷路径会等预暖落定,落定后直接接管该预暖位,不再像旧逻辑那样先判失败再排队重复建第二个 WebView2。
  - **删掉 300ms 空等**:`open_link` 不再调用 `wait_for_idle_external_prewarm`(函数一并删除);预暖 `CREATING` 时仍先亮主窗保证点击立即有反馈,随后经闸门自然等待/接管。
  - **预暖失效自愈**:`try_adopt_prewarmed_tab` 判失效/WebView 缺失时先清 `prewarm_id` 与状态并 `close_tab` 清掉残留标签/宿位;新增 `cleanup_stale_prewarm_tabs` 在每次预暖调度前清理不属于 `prewarm_id` 的残留空白后台标签,状态机不再被旧残壳卡死。
  - **60ms 快速补位**:接管成功、冷路径、关闭预暖三处补位延迟由 900ms/300ms 统一收到 60ms;预暖在后台线程建,页面首帧还在加载时下一个预暖位已就绪,350ms 间隔连点也直接接管。
  - 临时 `[prewarm-dbg]` 诊断日志已全部移除。
- `apps/desktop/launcher/src/platform.rs`、`Cargo.toml`(二十五压保留):单次 `EnumWindows` 回调无分配类名/标题过滤 + `opt-level="z"`/LTO/`strip` 精简 Launcher(368,640 字节)。

**dev26 独立标识隔离实测(`com.ihui.desktop.dev26`,复制生产已登录 EBWebView 配置,探针 127.0.0.1:18767)**:
- 修复前:20+条热链中 hot7 命中 **2734.5ms**(预暖 `add_child` 卡主线程 3 秒),其余 44~302ms 不等。
- 修复后(60ms 补位):冷启动首条 **483.7ms**;连续 12 条热链 **21.8~43.5ms**(仅 hot7 单次抖动 93.8ms);350ms 间隔快速连点 10 条 **27.6~75.8ms**(多数 27~45ms);小 Launcher 进程在命中后 0~1ms 即退出,不再被主线程拖住。
- 日志确认 12/12 热链全部 `接管外链预暖控制器导航`,无 `webview missing`/重复冷建/状态机卡死。

**正式版 1.43.9 构建与部署**:
- 正式标识 `com.ihui.desktop`、版本 **`1.43.9`**(沿并发会话已部署的 1.43.8 末位递增);构建产物 `ihui-desktop.exe` 29,160,960 字节,FileVersion/ProductVersion 均 `1.43.9`,SHA256 `32EE0C67E5015CFAF4256C3DF1D8083603E635F895620F0F8CF39FD4A69C8F6C`;部署到 `D:\software\智汇AI\versions\1.43.9\ihui-app.exe`;生产 `state.json` 备份为 `state.json.bak-20261229-before-1439`,更新为 `current=1.43.9 / previous=1.43.8 / pending=null / fail_count=0`。
- 正式入口实测(干净 localStorage 后 `D:\software\智汇AI\智汇AI.exe --ihui-url` 探针,前缀 `p25prod-66730`,冷启动 1 条 + 12 条热链):
  - 冷启动首条 **661.0ms**(新版本首次启动含主 WebView2/登录态恢复)。
  - 热链命中:**30.1 / 116.6 / 29.9 / 33.8 / 32.2 / 36.6 / 41.4 / 37.9 / 33.6 / 42.9 / 39.6 / 108.0ms**——10/12 条落在 **30~43ms**,2 条系统抖动到 108~116ms;全部 12 条日志均为 `secondary: fast-handoff via WM_COPYDATA` + `标签 N 接管外链预暖控制器导航`,12/12 接管成功,无现场冷建、无重复建控制器;Launcher 退出耗时与命中相差 0~1.3ms。
- **真实窗口截图**:`docs/benchmark-evidence/2026-12/desktop-external-url-background-prewarm26-prod-2026-12-29.png`(正式版 1.43.9 PrintWindow 实拍:停靠区多标签、地址 `http://127.0.0.1:18767/probe?tag=p25prod-66730-hot12`、页面绿色 `HIT tag: p25prod-66730-hot12`,停靠位置正常无漂移)。
- 收尾:测试用探针标签已用 `clean.js` 从生产主 WebView2 localStorage 清除,随后以干净配置重新启动正式版 1.43.9(启动预暖位 `id=1` 已就绪)。

**边界与未宣称项**:
- 冷启动首条外链仍在 470~660ms 量级(新建 WebView2 控制器 + 首次渲染/已有登录态恢复),不宣称首条毫秒级;热链常态 **30~43ms**(含 Launcher 进程启动、WM_COPYDATA 交接、主线程导航派发与本地 HTTP 命中),偶发 108~116ms 为系统调度/WebView2 抖动,不宣称所有负载下恒定个位数毫秒。
- 预暖 `add_child` 极端慢时,外链会等建标签闸门落定后直接接管该预暖位(不重复冷建),不会走 3 秒主线程卡死路径;后台线程建预暖与 launcher 日志/杀毒扫描的偶发抖动不做绝对保证。

## 外链唤起二十七压(导航去二次投递 + 宿主摆位快缓存 + 导航后立即排亮窗 + Launcher 提前直投)(2026-12-29)

**问题(正式版 1.44.1 分段 `IHUI_STARTUP_TRACE=1` 实测)**:
- 预暖接管路径仍把 `wv.navigate()` 包在 `app.run_on_main_thread(...)` 闭包里;而 Tauri 2 的 `Webview::navigate` 内部本身就会把 `WebviewMessage::Navigate` 投进主线程事件队列,等于多绕一层闭包队列。1.44.1 trace 单条热链:`single-instance-callback → dock-prewarm-nav-submitted` 约 8ms,其中主线程二次派发占 2~3ms。
- 每次接管外链都重跑 `place_host` 全套 Win32 摆位:两遍带 `SWP_FRAMECHANGED` 的 `SetWindowPos`(子窗改样式 + 子类化)和一遍 `CreateRoundRectRgn`/`SetWindowRgn` 圆角区域重建,即便预暖宿主创建时几何、圆角、HTML 遮挡区完全没变;trace 中 `newtab-before-show-only → newtab-host-placed` 占 4ms。
- 亮窗闭包只在 `new_tab_with_id` 全返回后才入队,而 `new_tab` 在导航投递完之后还要做 `emit_tabs`/`emit_open_request`/`state_json` 等收尾,共 4~6ms;用户可感知的亮窗因此被收尾动作往后推。
- Launcher 带 URL 唤起仍先做 `CreateMutexW` 与多轮调试参数扫描,才走 `fast_handoff_running`。

**结构性改动**:
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - **导航直投去掉二次队列**:预暖接管分支改成直接在工作线程取 `app.get_webview(&tab_label(id))` 后调用 `wv.navigate(parsed_nav)`。核对 Tauri/Wry 源码: `wv.navigate` 经 `send_user_message` → `EventLoopProxy::send_event(Message::Webview(Navigate))`;`app.run_on_main_thread` 同样走 `send_user_message` → `EventLoopProxy::send_event(Message::Task)`。同一发送线程按 FIFO 入队,导航仍先于随后排入的亮窗任务执行,不再多绕一层闭包。
  - **宿主摆位快缓存**:新增 `HostFastPlacement` / `host_fast_placement_cache()`(按 tab id 存 hwnd/主窗 hwnd/最终 x,y,w,h/圆角像素/遮挡区快照)。首次完整摆位后写入缓存;后续若父窗关系、最终矩形、圆角、遮挡区全部一致,只做一次 `SetWindowPos(HWND_TOP, SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE|SWP_SHOWWINDOW/HIDEWINDOW)` 改显隐/置顶,跳过重复 FRAMECHANGED、子类化和 GDI 区域重建;`close_host` 同步清理该 tab 缓存。任何几何/圆角/遮挡区变化自动落回完整路径。
  - **导航一投递就排亮窗**:拆出 `new_tab_with_id_container_after_nav(..., on_nav_queued)`(原 `new_tab_with_id_container` 仍以 `None` 委托,其余调用点零改动);预暖接管且 `wv.navigate` 投递完成后立即执行回调。`open_link` 通过该回调调用 `schedule_external_reveal` 把亮窗任务排进主线程队列(仍晚于导航消息),并用 `Arc<AtomicBool>` 防止未接管冷路径或失败路径漏亮窗/重复亮窗。`emit_tabs`、`state_json`、`desktop-external-url-opened` 等收尾不再挡在亮窗前面。
- `apps/desktop/launcher/src/main.rs`:带 `--ihui-url` / `http(s)://` / `ihui://` 参数时,在 `primary_guard` 互斥锁与调试参数扫描之前先调用 `allow_foreground_handoff + fast_handoff_running`;成功即记录 `external-url: fast-handoff via WM_COPYDATA` 并返回 0,失败原样落回既有 primary/secondary 启动或重试流程。

**构建与部署**:
- 正式标识 `com.ihui.desktop`、版本 **`1.44.2`**(沿并发会话已部署的 1.44.0 末位递增):`versions\1.44.2\ihui-app.exe` 29,257,216 字节,FileVersion/ProductVersion 均 `1.44.2`,SHA256 `738841D837AFC7068B49B629130E7890B1A15D2DD7CAC212556692B10BE237C3`;Launcher `D:\software\智汇AI\智汇AI.exe` 368,640 字节,Version 1.44.2,SHA256 `9750BC879C8F2D3915A614EF3865269DB4F1E0591036BCD4A86F86E9A45DF441`。
- `state.json` 备份 `state.json.bak-20261229-before-1442` 后更新为 `current=1.44.2 / previous=1.44.1 / pending=null / fail_count=0`(此前 1.44.1 为二十七压中间构建,已由 1.44.2 覆盖为当前版本)。

**正式版 1.44.2 实测**:
- 分段 trace(`single-instance-callback → dock-prewarm-nav-submitted → open-link-reveal-scheduled`):回调收到 → 导航投递 **7ms** → 亮窗执行 **14ms**(二十五/二十六压同口径为导航 16ms 左右、亮窗 18ms);`newtab-before-show-only → newtab-host-placed` 从 4ms 降到 **2~3ms**。
- 正式入口无 trace 测速(冷启动 1 条 + 12 条热链,测时 CPU 负载 34%→27%,干净 localStorage 后 `D:\software\智汇AI\智汇AI.exe --ihui-url` 探针 127.0.0.1:18767):冷启动首条 **485.6ms**;12 条热链命中 **29.0 / 31.9 / 29.2 / 38.8 / 95.2 / 53.4 / 34.4 / 39.4 / 40.6 / 42.1 / 45.3 / 38.6ms**——10/12 条 **≤45.3ms**,中位数 **39.1ms**,单条系统抖动 95.2ms;日志 12/12 为 `external-url: fast-handoff via WM_COPYDATA` + `标签 N 接管外链预暖控制器导航`,无现场冷建。
- 物理下限对照:同机同 Python `Popen` 口径测 `智汇AI.exe --print-state`(只读状态即退)中位 **18.9ms**、`cmd.exe /c exit` 中位 **21.8ms**;热链 29~43ms 中约 18~22ms 是 Windows 创建进程本身,剩余约 10~20ms 为 WM_COPYDATA、导航派发与 WebView2 本地首包。测速期间并发会话把 CPU 压到 65~85% 时,基准 `--print-state` 自身出现 100ms~4s 偶发卡顿、热链也同步抖动到 100ms~2.3s,说明该量级抖动来自机器调度而非外链路径;不宣称所有负载下恒定个位数毫秒。
- **真实窗口截图**:`docs/benchmark-evidence/2026-12/desktop-external-url-round27-prod-1442-2026-12-29.png`(正式版 1.44.2 PrintWindow 实拍:停靠区多标签、地址 `http://127.0.0.1:18767/probe?tag=p25prod-95213-hot12`、绿色 `HIT tag: p25prod-95213-hot12`,位置正常无漂移)。
- 收尾:探针标签已用 `clean.js` 清除并以干净配置重启正式版 1.44.2。

## 外链唤起二十八压(Launcher 热路径零同步写盘 + 壳层主线程同步快路径 + 亮窗置前顺序优化)(2026-12-29)

**问题(二十七压后残余耗时,逐段复核)**:
- Launcher 热路径三条 fast-handoff 诊断日志仍走默认 `log::line`,每次点击同步做 `metadata/open/write/close` 多次文件系统操作;`fast_handoff_running` 内部还再次调用 `std::env::args()` 重建一遍参数表与字符串分配。
- 单实例回调在主线程收到 URL 后只做 `spawn(async)` 把整条外链打开丢给异步线程;`open_link` 链路的 `wv.navigate` 本身并不需要 `.await`,却多付一次“建异步任务→跨线程唤醒→主线程事件队列再排队”的调度。壳层 `file_open_arg` 对纯 URL 回调无条件调 `std::env::current_exe()`;`startup_trace` 关闭时仍每次 `std::env::var_os("IHUI_STARTUP_TRACE")` 扫环境块;热路径 `log::info!` 同步写日志。
- 亮窗工作线程 `force_windows_foreground` 原先先 `BringWindowToTop` 再尝试拿前台,旧日志中 bring 段常占 12~14ms 且随后仍要 `AttachThreadInput` 3~10ms。

**结构性改动**:
- `apps/desktop/launcher/src/log.rs` 新增 `trace_line(root,message)`:默认不写盘,仅 `IHUI_LAUNCHER_TRACE` 存在时落 `launcher.log`;三条 fast-handoff 日志改走它。
- `apps/desktop/launcher/src/main.rs` 启动时一次 `env::args().collect()` 得 `all_args`,解析与 `fast_handoff_running` 直接复用该 slice;`platform.rs` 的 `fast_handoff_running(root, args: &[String])` 直接 `join("|")` 组装载荷,去掉内部二次参数扫描与分配(非 Windows stub 同步改签名)。
- `apps/desktop/src-tauri/src/lib.rs`:
  - 新增 `startup_trace_enabled()`(`OnceLock<bool>` 缓存环境开关);亮窗日志、分段日志与预暖接管诊断统一由它门控,默认不写日志。
  - `force_windows_foreground` 置前顺序改为:先直接 `SetForegroundWindow(hwnd)`;未拿到前台才 `AttachThreadInput(fg_tid)` 后再 `SetForegroundWindow`;仍失败才 `BringWindowToTop + SetForegroundWindow` 兜底。全部状态/分段计时日志保留(仅追踪模式输出)。
  - `file_open_arg` 改为只有候选路径 `p.is_file()` 通过后才惰性调用 `std::env::current_exe()`,纯 URL 回调不再白付系统调用。
  - 单实例回调 URL 分支:`EXTERNAL_URL_READY` 且非冷启动外链时先调 `embedded_browser_dock::try_open_link_inline_fast(app, url.clone())`;命中 `Some(Ok(_))` 直接返回;`Some(Err(e))` 打 warn 并落回 `open_external_url_when_ready(app,url)` 既有异步路径;`None` 也原样落回。
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - 新增 `try_open_link_inline_fast`:仅当 `PREWARM_STATE==PREWARM_READY && DOCK_GEOMETRY_TRUSTED && !DOCK_HIDDEN && !DOCK_PAGE_HIDDEN`(热态:预暖就绪、停靠几何已量过且面板展开)时走 `open_link_core(app,url,true)`。
  - `open_link_core(..., inline_on_main)` 新增后段收尾拆分:`inline_on_main=true` 时,主线程直接完成“接管预暖→宿主摆位→`wv.navigate` 入队→直接把亮窗工作线程拉起来→记录 `open-link-reveal-scheduled`”,随后用 `tauri::async_runtime::spawn` 调 `finish_external_open_tail` 后台完成 `emit_tabs`/状态序列化并立即返回 `Ok(Value::Null)`,把主线程马上还给事件循环处理 Navigate;非 inline 调用保持原同步走完并返回 state_json。
  - 新增 `schedule_external_reveal(app, already_on_main_thread)`:true 时直接调用 `reveal_main_window` 并打点(省掉再次绕主线程队列);false 保持原 `run_on_main_thread` 排队。
  - 拆分 `activate_new_tab_with_id_container_after_nav(..., fast_only)` 与 `complete_new_tab_activation`(原 wrapper 串行组合,既有调用方行为不变);新增 `ActivatedTab { id, adopted, was_open, target }`;`try_adopt_prewarmed_tab(..., allow_cleanup)` 在 `allow_cleanup=false`(主线程快路径)时若预暖位失效只清标志返回 None,不调用可能阻塞主线程的 `close_tab`;`fast_only=true` 且接管失败返回 `Err("外链预暖位已失效")`,绝不在主线程冷建 WebView2(交由异步回退路径处理)。

**边界**:
- 主线程快路径只覆盖停靠面板已展开、预暖就绪且几何可信的热态;清空配置/首次外链、停靠面板处于折叠隐藏态时门控不满足,自动落回既有异步路径,不冒险在主线程冷建或阻塞导航(本轮 trace:首次外链 111.2ms/68.0ms,第二次起热态 46.3ms/41.4ms,带追踪开销)。
- `try_adopt_prewarmed_tab` 在主线程失败时只清状态不清理预暖位,旧预暖宿主窗可能留到下一次清理周期;异步回退路径仍按原逻辑清理。
- `force_windows_foreground` 在测试终端非前台场景下仍走了 `AttachThreadInput`(实测 total 21ms,`foreground=true`);正式从浏览器点击外链时若 `AllowSetForegroundWindow` 授权生效可直接命中首步 `SetForegroundWindow` 零挂接。

**构建与部署**:
- 版本 **`1.44.3`**(`apps/desktop/src-tauri/tauri.conf.json`、`app-version.json` 同步更新)。
- `D:\DevCaches\cargo-target\release\ihui-desktop.exe` 29,265,408 字节,FileVersion `1.44.3`,SHA256 `9A59D23B61E1A60D1A788C9825720765B49386DF8A0BB5801B4514C1BAF2F08C`;已部署为 `D:\software\智汇AI\versions\1.44.3\ihui-app.exe`。
- `D:\DevCaches\cargo-target\release\ihui-launcher.exe` 368,640 字节,FileVersion `1.44.3`,SHA256 `2421F06E2B11BDFCC241EBB7675185BD87DBACA13C4BB464195531A9C55DA64F`;已覆盖 `D:\software\智汇AI\智汇AI.exe`(旧文件备份 `智汇AI.exe.bak-20261229-before-round28`)。
- `state.json` 备份 `state.json.bak-20261229-before-1443` 后更新为 `current=1.44.3 / previous=1.44.2 / pending=null / fail_count=0 / bad=null`。

**正式版 1.44.3 实测**:
- 分段 trace(`IHUI_STARTUP_TRACE=1`,日志 `.ihui-agent\tmp\p28trace2\startup-timing.log`):第二次热链完整命中主线程同步快路径,`single-instance-callback 1798538374208 → open-link-enter → open-link-geometry-ready → dock-prewarm-adopted → newtab-before-show-only → newtab-host-placed → dock-prewarm-nav-submitted → newtab-nav-queued → open-link-reveal-scheduled 1798538374228 → open-link-tab-created`(回调→亮窗调度 20ms 含多次 trace 同步写盘);`newtab-after-show-only/emit-tabs/open-request/state-json-done` 移到后台 tail 线程完成(4230~4234),不再挡在主线程导航前。首次外链(停靠折叠态)仍走异步路径,顺序为 `open-link-tab-created` 早于 `open-link-reveal-scheduled` 且 state-json 同步收尾。
- 同机同负载 A/B(交替跑 1.44.2 与 1.44.3,各两轮、每轮 8 条热链,Python `Popen 智汇AI.exe --ihui-url` 探针 18767):1.44.2 两轮中位 **73.7 / 79.1ms**(16 条合并中位 **73.4ms**);1.44.3 两轮中位 **46.3 / 98.7ms**(16 条合并中位 **47.1ms**,其中一轮受并发构建负载尖峰拖出 145/128/102ms 离群值),1.44.3 多数点落在 38.6~49.0ms。测时整机 CPU 负载约 **85%**(多个并发 node 进程各占满核),该噪声下绝对毫秒不可直接与二十七压低负载 39.1ms 中位对比。
- 无 trace 正式入口跑 cold1+hot12(同机高负载下):冷启动首条 611.0ms;12 条热链 46.4 / 40.4 / 85.4 / 86.4 / 41.7 / 92.3 / 161.8 / 58.4 / 55.1 / 70.6 / 62.7 / 73.2ms;系统负载 85% 下 40~162ms 区间抖动明显,Launcher 退出时间几乎紧跟命中(exit-hit 约 0.2~1.1ms),说明 Launcher 同步写盘已基本归零。
- 亮窗置前日志(`ihui-desktop.log`):`foreground=true` 100% 命中;测试终端非前台场景走 `AttachThreadInput` 兜底分段 `bring=0 setfg=0 attach=21 total=21ms`(旧顺序为 bring 12~14ms 再 attach 3~10ms)。
- **真实窗口截图**:`docs/benchmark-evidence/2026-12/desktop-external-url-round28-prod-1443-2026-12-29.png`(正式版 1.44.3 PrintWindow 实拍:右侧停靠浏览器多标签 `cb-probe`、地址 `http://127.0.0.1:18767/probe?tag=p28v2-fore`、绿色 `HIT tag: p28v2-fore`)。
- 收尾:探针标签已用 `clean.js` 清除,以无 `IHUI_STARTUP_TRACE` 的干净配置重启正式版 1.44.3(`D:\software\智汇AI\versions\1.44.3\ihui-app.exe`)并确认运行中。

## 外链唤起二十九/三十/三十一压(主线程去重入 + 建标签全面移出 tokio/主线程 + 预暖位登记进闸门 + 后台回收超额标签 + 双预暖池)(2026-12-29)

**问题(1.44.5 连续外链实测暴露)**:
- 三十压把 `try_open_link_inline_fast` 门控从“几何可信/面板展开”放宽为“只要预暖就绪就进主线程同步快路径”后,首次折叠/首页态外链命中快路径(33ms / 160ms),但连续点击第 3~9 条后出现主线程永久卡死(`Responding=False`):分段 trace 最后一行停在 `newtab-before-show-only`,缺失 `newtab-host-placed`。根因是单实例 `WM_COPYDATA` 的 WndProc 主线程回调里直接同步执行 `place_host`(SetParent/SetWindowPos/SetWindowRgn)与 WebView2 导航,Win32 窗口操作同步派发窗口消息,在窗口过程内重入会把主线程自己锁死;后续所有外链 10 秒超时失败。
- `fast_only` 路径在标签满 10 个时仍会进入腾位循环并在主线程调用 `close_tab`(跨线程关 WebView2);即使不死锁也会把主线程堵住。
- 并发二十九压已把旧活动标签隐藏推迟到导航入队后(`ActivatedTab.prev_active` + 收尾 `run_on_main_thread` 隐藏、打点 `newtab-prev-hidden-after-nav`),但其 `place_host`/导航仍在 WndProc 主线程里同步跑,仍属重入风险。
- 1.44.6 首次修复后仍出现第 9~11 条 10 秒超时(预暖登记竞态 + tokio 线程被同步建标签占死);1.44.7 修复后连续 16 条全部成功,但第 9 条命中 3008ms:日志显示预暖位补位 `add_child` 受系统负载拖慢到 3~6 秒;同时发现更底层的结构性竞态与线程占用:
  - `open_external_url_when_ready` 用 `tauri::async_runtime::spawn` 在 tokio 工作线程里直接跑同步阻塞的 `open_link`;连续外链排队等 `lock_dock_creation()` 会占死 tokio 工作线程,反过来拖慢后台预暖/异步任务。
  - 预暖 `create_tab` 返回即释放建标签闸门,但 `prewarm_id/PREWARM_STATE=READY` 要等调用方随后才写;等待闸门的外链线程会抢在登记之前进入,判 `can_adopt_prewarm=false` 后冷建出第二个 WebView2(1.44.6 日志:预暖 id=10 完成后立刻又建 id=11 同一 tag)。
  - 预暖建标签和 `open_link` 都跑在 tokio 任务里,而两者都是同步阻塞实现(建控制器可达数秒),会互相饿死。
  - 单预暖位无法吸收偶发慢补位:一次 `add_child` 卡 3 秒时,紧随其后的外链只能等待。

**结构性改动**:
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - **三十压·主线程回调彻底不碰 Win32/WebView2**:`fast_only` 接管路径只在主线程做状态接管与 `ActivatedTab` 构造,随即 `std::thread::Builder::spawn("ihui-open-link-fast")` 把“`place_host`(含 SWP_SHOWWINDOW)→`wv.navigate` 入队→`on_nav_queued` 亮窗调度→`finish_external_open_tail` 收尾(emit/open_request/预暖补位)”整段交给专用 OS 线程(`finish_fast_adopted_tab`);主回调只花状态接管 1~2ms 立即归还消息泵,根治 WndProc 重入卡死。
  - **三十压·标签满额回收绝不挡首屏**:`fast_only` 跳过建标签前的容量判断;`finish_fast_adopted_tab` 在导航/亮窗/收尾全部完成后,另起 `ihui-open-link-reclaim` 线程在独立闸门保护下按 `real_tab_count > max_dock_tabs` 逐个回收最久未用旧标签;异步路径抽出 `evict_one_oldest_unpinned_tab` 复用同一判据。首屏展示不被 `close_tab` 拖住,并发点击也不会多回收。
  - **三十一压·异步外链改独立 OS 线程**:`lib.rs::open_external_url_when_ready` 由 `tauri::async_runtime::spawn` 改为 `std::thread::Builder::spawn("ihui-open-link-ext")`,调用新增 `open_link_blocking`;tokio 工作线程只留给预暖和异步回调,不再被同步建标签等待占死。
  - **三十一压·预暖补位改独立 OS 线程 + 闸门内登记**:`schedule_idle_external_prewarm` 用 `std::thread::Builder::spawn("ihui-dock-prewarm")`;建标签后**在仍持有 `lock_dock_creation` 时**就把 `prewarm_ids` 与 `PREWARM_STATE=READY` 登记完成,消除“建好但尚未登记”竞态窗口。
  - **三十一压·主线程快路径零锁**:`fast_only` 只手接预暖池里已就绪的空白位,不再拿建标签闸门/新建控制器,后台补位线程正持有闸门建另一个预暖位时也能零等待接管已就绪位。
  - **三十一压·双预暖池**:`DockState.prewarm_id: Option<u64>` 升级为 `prewarm_ids: Vec<u64>`,`PREWARM_POOL_TARGET=2`;独立 `PREWARM_BUILDING` 串行补位线程循环建到池满(每个建好立即发布 READY 可供接管);`show_only` 跳过池内全部预暖位,`close_tab`/`cleanup_stale_prewarm_tabs` 按池成员精确清理;新增 `sync_prewarm_state` 统一刷新 NONE/CREATING/READY。
- `apps/desktop/src-tauri/src/lib.rs`:外链异步入口改独立 OS 线程(见上);`startup_guard`/单实例快路径逻辑不变。
- `apps/desktop/launcher/src/{log.rs,main.rs,platform.rs}`(二十九压并发改动一并收编):`trace_mark` 细分标记、`--ihui-url` 交接打点。

**构建与部署(连续迭代,最终 1.44.8)**:
- 1.44.5(门控放宽,卡死复现)→ 1.44.6(主线程快路径改工作线程 + 容量前置 Err,h9~h11 仍 10 秒超时)→ 1.44.7(异步路径/预暖搬 OS 线程、闸门内登记、后台回收,16 条全成功,中位 48.0ms,单条 3008ms 抖动)→ **1.44.8(双预暖池 + 快路径零闸门锁,最终交付)**。
- 最终 `app-version.json` / `tauri.conf.json` 版本 **`1.44.8`**;`versions\1.44.8\ihui-app.exe` SHA256 `7E6E1C483162C3F88A2DFC703ED604B181BB22B9C7364F63E23D8DAF8868E52C`;Launcher `智汇AI.exe` SHA256 `0CD5558F1C2730B1C4A4BB31AC9BF0D401BC8580975BC1A20B5FB9CBC2C56007`;`state.json` 备份 `state.json.bak-20261229-before-1448` 后更新 `current=1.44.8 / previous=1.44.7 / pending=null / fail_count=0 / bad=null`。

**正式版 1.44.8 实测(干净 localStorage，`bench30slow.py`，3 秒间隔，连续 1 条冷启动 + 16 条热链)**:
- 冷启动首条 `warmup hit=944.0ms`;16 条热链命中:`41.4 / 39.5 / 40.9 / 46.7 / 40.3 / 71.5 / 38.3 / 43.5 / 125.1 / 94.2 / 62.6 / 57.4 / 53.3 / 55.5 / 57.7 / 115.4ms`。
- 汇总:**n=16 全命中,0 超时,中位 54.4ms,最小 38.3ms,p90 94.2ms,最大 125.1ms,平均 61.5ms**;测试前 1.44.6/1.44.7 的 3 秒级抖动(3008ms / 3 条 10 秒超时)不再出现。
- trace(1.44.7/1.44.8 同源预暖阶段,`.ihui-agent\tmp\p31trace\startup-timing.log`,归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round31-prewarm-trace-2026-12-29.log`):首次 dock profile 建控制器 `dock-add-child-call→returned` 约 9.8s(WebView2 首个环境/浏览器进程初始化),之后补位仅 83ms;双预暖池用来吸收这类偶发慢补位,不需要用户点击等待。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-round33-prod-1448-2026-12-29.png`(正式版 1.44.8 PrintWindow 实拍:浏览器标签条 10 个 cb-probe 标签(上限 10 生效)、当前地址 `http://127.0.0.1:18767/probe?tag=p30slow-67763-h16`、页面绿色 `HIT tag: p30slow-67763-h16`,停靠位置正常)。
- 测速原始输出归档:`docs/benchmark-evidence/2026-12/desktop-external-url-round33-bench-prod-1448-2026-12-29.txt`。

**边界与结论**:
- 热态外链已压到 **38~125ms**(包含 Windows 创建 Launcher 进程约 18~22ms + WM_COPYDATA 交接 + 主线程状态接管 + 后台线程落位/导航/亮窗 + WebView2 本地首包);冷启动首条仍约 **0.9s** 量级(首个 WebView2 控制器/进程启动不可避免),不宣称首次冷启动毫秒级。
- 双预暖池把“单次补位建控制器偶发数秒”兜住:一个就绪位被接管时另一个仍可用,补位线程在后台继续补满;极端情况下连续快速点击把池耗尽且补位正在慢建时,下一次点击仍会等待当前补位落定后直接接管(不重复冷建、不再卡死主线程)。
- 主线程同步快路径现在只做内存状态接管与线程拉起,不碰 Win32 子窗摆位、不碰 WebView2、不拿建标签闸门、不做标签回收;所有可能阻塞的动作都在专用 OS 线程完成。

## 外链唤起三十二压(WndProc 零业务逻辑只入队 + 常驻接收线程直办 + 去重复 place_host + Launcher 直查单实例窗口)(2026-12-29)

**问题(1.44.8 分段 trace 复核)**:
- **审计更正**:上一节写“主线程同步快路径不碰 Win32 子窗摆位”,但 1.44.8 实际源码在 `activate_new_tab_with_id_container_after_nav` 的 `if adopted && fast_only` 分支**之前**残留了一段无条件 `if adopted { app.get_window(...); place_host(...); }`,随后 fast 分支里的 `finish_fast_adopted_tab` 又 `place_host` 一遍——每次热链主线程与工作线程各摆位一次,既多花 Win32 查询/SetWindowPos,又放大了主线程重入风险。三十二压已删掉重复段并真正把 WndProc 改为只入队。
- 1.44.8 带追踪四连点(`p34trace`)显示:单实例回调仍在主线程窗口过程内同步做 URL 解析、容器读取(每次 clone/normalize 整份容器库)、状态锁与工作线程拉起,随后 worker 再 `app.get_window` 查找一次标签窗口;launcher 每次热链还要 `EnumWindows` 遍历全部顶层窗并对每个窗口取类名/标题、对候选窗 `OpenProcess + QueryFullProcessImageNameW` 校验归属。理想样本 41.19ms 分段:Popen→launcher 启动 11.5ms、枚举窗口 1ms、主线程回调 7ms、worker 落位/导航 4ms、WebView2 导航→探针首包约 15.7ms。
- 尾延迟样本(h2 275ms / h4 127ms)经时间戳对齐确认主要耗在 Launcher 进程启动/调度阶段(Popen→begin 93.8ms)以及带追踪时同步写 `launcher.log` 的偶发磁盘阻塞(begin→find-window 226ms);`IHUI_LAUNCHER_TRACE` 默认关闭,生产热路径无同步写盘。

**结构性改动**:
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - **WndProc 零业务逻辑**:新增 `OpenLinkMode::{Normal, InlineMain, HotWorker}` 与常驻外链接收队列 `ihui-ext-intake`(无界 `mpsc`,在 `mark_external_urls_ready_and_drain` 里由 `warm_external_url_intake` 提前拉起待命,首击不再现场建线程)。单实例 WndProc 只把 URL `send` 进队列就立刻返回,launcher 的同步 `WM_COPYDATA` 随之中断;解析→预暖接管→落位→导航入队→亮窗→收尾全在常驻 OS 线程完成。预暖未就绪或热路径失败时该线程原样落回既有 `open_external_url_when_ready` 异步路径;队列不可用才退回旧 `InlineMain` 兜底。
  - **去掉重复 place_host + 缓存直落**:`activate...` 删除 fast 分支前多余的无条件 `place_host`;新增 `place_host_cached`,热路径按标签 id 直接复用预暖创建时登记的 `host_hwnd_cache`,不再 `app.get_window(&host_label(id))` 查 Tauri 窗口表;缓存缺失仍回落完整 `place_host`。
  - **热路径单次容器快照**:`open_link_core` 只读一次 `active_container_id()` 并同时用于预暖适配判断与接管,避免两次 clone/normalize 容器库。
- `apps/desktop/launcher/src/platform.rs`、`apps/desktop/launcher/build.rs`、`scripts/desktop-launcher-build.mjs`:
  - 构建时注入 Tauri identifier(`IHUI_APP_IDENTIFIER`,正式版 `com.ihui.desktop`),热链直接 `FindWindowW("{id}-sic", "{id}-siw")` 命中单实例隐藏窗,仍做 `belongs_to_app`(只认当前安装根 `versions\...\ihui-app.exe`)归属校验后再发 `WM_COPYDATA`;找不到/校验失败照旧回落 `EnumWindows` 通用遍历。`desktop-launcher-build.mjs` 自动从 `tauri.conf.json` 读取 identifier,dev/其他副本不匹配时自然走回落。

**构建与部署**:
- 版本 **`1.44.9`**(`app-version.json`、`tauri.conf.json` 同步);`versions\1.44.9\ihui-app.exe` 29,201,408 字节,SHA256 `7FE828AD5AEC251C51F4B7C84DF1983C99D77E4D9228743CB39C70FD7A088363`;Launcher `智汇AI.exe` 371,200 字节,SHA256 `FAF69C24E7641AA0AB8661C66167253519A5660EFF8AB74B507E78CBD7508EE7`;备份 `state.json.bak-20261229-before-1449`、`智汇AI.exe.bak-20261229-before-round32-1449` 后更新 `current=1.44.9 / previous=1.44.8 / pending=null / fail_count=0 / bad=null`。

**正式版 1.44.9 实测**:
- 带追踪四连点(`.ihui-agent\tmp\p35trace`,归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round34-trace-2026-12-29.txt` 与 `...round34-trace-hits-2026-12-29.json`):**43.84 / 41.68 / 40.09 / 37.81ms**(含分段追踪每次同步写盘开销);Launcher 日志每次均为 `direct-window` 命中,`begin→direct-window→delivered` 约 1ms。h4 时间线:Launcher begin 5145 → delivered 5147 → 单实例回调 5147 → 接收线程出队 5148 → 导航提交 5155 → 导航入队 5156 → 探针首包 5169.79(导航到首包约 13.8ms)。
- 干净 localStorage 无 trace 正式版测速(`bench30slow.py` 1 条预热 + 16 条热链,3 秒间隔;须等双预暖位完成后开测,未就绪时的排队样本不计入热链):
  - 第一轮:`warmup hit=244.0ms`;16 条热链 `41.7 / 43.3 / 37.1 / 42.5 / 50.2 / 77.6 / 44.9 / 51.7 / 42.0 / 48.1 / 77.1 / 137.0 / 52.7 / 47.1 / 124.1 / 98.8ms` → 中位 **49.1ms**,最小 **37.1ms**,p90 **98.8ms**,最大 137.0ms,平均 63.5ms。
  - 第二轮:`warmup hit=28.4ms`;16 条热链 `134.8 / 35.9 / 31.7 / 65.5 / 44.0 / 36.1 / 39.4 / 30.0 / 55.9 / 88.3 / 92.8 / 62.4 / 61.2 / 43.7 / 61.5 / 74.5ms` → 中位 **58.5ms**,最小 **30.0ms**,p90 **88.3ms**,最大 134.8ms,平均 59.9ms,Launcher 退出中位 50.3ms。原始输出归档 `...round34-bench-prod-1449-2026-12-29.txt` 与 `...round34-bench-run1-prod-1449-2026-12-29.txt`。
  - 两轮合计 32 条热链样本:中位 **51.0ms**,最小 **30.0ms**,p90 **92.8ms**,平均 61.7ms。对比 1.44.8(中位 54.4ms / 最小 38.3ms / p90 94.2ms / 平均 61.5ms):中位、最小与 p90 均下降,最快进入 30ms 级。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-round34-prod-1449-2026-12-29.png`(正式版 1.44.9 PrintWindow 实拍:10 个标签停靠布局正常,地址 `http://127.0.0.1:18767/probe?tag=p30slow-38219-h16`,绿色 `HIT tag: p30slow-38219-h16`)。

**边界与结论**:
- 热链理想关键路径已压到约 **30ms**:Windows 创建 Launcher 进程约 12~14ms + 直查单实例窗并交接近 1~2ms + 常驻接收线程接管/落位/导航入队约 1~2ms + WebView2 导航到本机探针首包约 13~14ms。进程创建与系统调度抖动是本机当前主要尾延迟来源(纯 `智汇AI.exe --print-state` 进程创建基线也存在 56~158ms 离群值),不宣称把含 Windows 进程创建的全链路做成个位数毫秒;冷启动第一条仍需初始化 WebView2 环境,沿用此前约 0.9s 量级。持续刷新的双预暖池与常驻接收线程保证池不被耗尽时稳定走 30~60ms 快路径。

## 外链唤起三十三压(独立外链接收窗口 + 热路径零分配读 + 急移交直接退出 + 未超额不起回收线程)(2026-12-29)

**问题与结构性改动**:
- 上一轮热链仍有四类可压缩开销:容器库读路径每次 `normalize_container_store(clone())`;`container_profile_is_plain` 每次 `serde_json::to_value(DockContainer)`;宿位缓存命中仍从工作线程同步 `SetWindowPos`;Launcher 把 `WM_COPYDATA` 投到主线程单实例窗口,主线程一忙就要排在消息泵后面;每次外链收尾都白起一枚回收线程。
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - 容器热路径读函数 `container_exists` / `active_container_id` / `container_spec_by_id` 直接借用容器库判定,不再整库 clone + normalize(容器库加载和所有写入口已 normalize)。
  - `container_profile_is_plain` 由整份 JSON 序列化改 55 个 Option 字段逐项判空,零分配、零序列化。
  - `place_host_impl` 宿位缓存命中分支改 `ShowWindowAsync(SW_SHOWNOACTIVATE / SW_HIDE)` 投递显形/隐藏,失败再回落同步 `SetWindowPos`,不再让工作线程等主线程消息泵。
  - 新增外链专用接收窗:独立线程 `ihui-ext-intake-win` 创建隐藏顶层窗,类名 `IHUI.AI.ExternalLinkIntake`、标题 `{identifier}-ext-intake`;`WndProc` 只解析 `WM_COPYDATA` 的 http/https URL 并投递 `EXTERNAL_URL_INTAKE` channel。`warm_external_url_intake` 启动时提前拉起该窗与常驻接收线程;旧单实例窗口继续承接 `ihui://` 深链、文件、普通启动及兜底。
  - `finish_fast_adopted_tab` 在 `finish_external_open_tail` 后先判 `real_tab_count <= max_tabs_now`,未超额直接返回,不再为每次外链白起 `ihui-open-link-reclaim` 线程。
- `apps/desktop/launcher/src/platform.rs`、`apps/desktop/launcher/src/main.rs`:
  - `fast_handoff_running` 对 http/https 优先 `FindWindowW("IHUI.AI.ExternalLinkIntake", "{identifier}-ext-intake")`,仍校验进程路径属于当前安装根 `versions\<ver>\ihui-app.exe` 后直投 `WM_COPYDATA`;找不到/非 HTTP 仍走原 `{id}-sic` 单实例窗与 `EnumWindows` 兜底。
  - 快移交成功后由 `platform::exit_immediately(0)` 直接 `ExitProcess(0)`,跳过 Rust main/CRT 收尾,进一步缩短 Launcher 退出时间。

**构建与部署**:
- 版本 **`1.45.0`**(`app-version.json`、`tauri.conf.json` 同步);`versions\1.45.0\ihui-app.exe` 29,211,136 字节,SHA256 `DC1B4BF37F48A1DC5D4BCF46EEA380A0AA192774B965FF4DFF57BC0DF8E81035`;Launcher `智汇AI.exe` 371,712 字节,SHA256 `2E4A85E9F6B43C7F76526B36A9E8511178616B8C0423F001FCC055D7DFC9369A`;备份 `state.json.bak-20261229-before-1450`、`智汇AI.exe.bak-20261229-before-round33-1450` 后更新 `current=1.45.0 / previous=1.44.9 / pending=null / fail_count=0 / bad=null`。正式版实测专用接收窗在位(`IHUI.AI.ExternalLinkIntake`,PID 与当前实例一致),Launcher 追踪命中 `url-handoff:direct-intake-window` → `url-handoff:delivered` 约 1~2ms;分段 trace 归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round35-trace-2026-12-29.txt`。

**正式版 1.45.0 实测**:
- 干净 localStorage、无 trace、双预暖池 2/2 后 6 连热链(`bench33.py`,间隔 2.5s;原始输出归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round35-bench-prod-1450-2026-12-29.txt`):`warmup hit=74.5ms`;6 条热链 `26.1 / 35.3 / 26.3 / 1041.2 / 26.1 / 33.2ms` → 中位 **29.7ms**,最小 **26.1ms**,p90 **1041.2ms**,最大 1041.2ms,平均 198.0ms;Launcher 退出中位 **16.3ms**,最小 **15.0ms**。h4 的 1041ms 离群点经壳日志时间戳定位:后台补位建预暖位 `add_child id=7` 在 15:16:33→15:16:37 耗时约 4s,期间占住主线程消息泵,下一击的导航入队被拖住;其余 5 条均在 26~35ms。
- 第二轮带等池补位的 4 连点(宿主同时有并发构建,系统负载波动;原始输出归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round35-bench-run2-prod-1450-2026-12-29.txt`):`warmup hit=161.6ms`;h1 `38.0ms`,h2 15s 超时(Launcher 退出 4015.7ms,受后台补位建控制器与系统调度阻塞),h3 `20.4ms`(本次最快全链路样本),h4 `85.5ms`;有效 3 条中位 **38.0ms**,最小 **20.4ms**。该轮印证:后台预暖位 `add_child` 偶发慢建是当前尾延迟/超时的主要来源,且会与用户点击争主线程;双预暖池只能吸收一次慢补位,不能消除慢补位本身。
- 真实窗口截图:`docs/benchmark-evidence/2026-12/desktop-external-url-round35-prod-1450-2026-12-29.png`(1.45.0 正式版 3440×1356 真实屏幕抓取:5 个 cb-probe 标签 + fast.aizhs.top,当前地址 `http://127.0.0.1:18767/probe?tag=p33-24245-h4`,页面绿色 `HIT tag: p33-24245-h4`,停靠布局正常)。

**边界与结论**:
- **没有达到全链路个位数毫秒,也不宣称达到**:本机实测 Windows 创建进程本身中位约 9.1ms(`noop.exe` 9.13ms、Launcher `--print-state` 9.27ms),WebView2 本机探针导航约 13.8ms;仅这两段不可消除的物理步骤已经约 23ms,加上 Shell 唤起、WM_COPYDATA、壳内接管与调度,全链路理论下界就在 20ms 以上。本轮最快样本 **20.4ms**、干净 6 连中位 **29.7ms** / 最小 **26.1ms**(对比 1.44.9 的 32 条中位 51.0ms / 最小 30.0ms),已贴近当前"OS Shell 拉 Launcher 进程 → 进程内转交常驻窗 → WebView2 导航"架构的物理下界。
- 要再往个位数压只剩"不创建新进程"这条路:让 Windows 默认浏览器协议处理直接进入常驻服务(例如改 `http/https` 注册表的 DelegateExecute/COM 或旧式 DDE 关联)。前者需要替换用户当前默认浏览器关联且 Windows 11 对 http 协议未验证;后者是已淘汰机制、行为不确定;两者都超出安全可验证范围,本轮不做。后续若仍要消除尾延迟,应优先治理后台预暖位 `add_child` 慢建(避免慢建期间阻塞主线程),而不是继续抠热路径的 1~2ms。

## 外链唤起三十四/三十五压(冷启动整链:先独占探锁跳孤儿清理 + 主窗子 webview 按页就绪延后挂 + 预暖环境保活 + 会话恢复全部转后台不抢锚点页)(2026-12-29/30)

**问题(本轮聚焦“客户端完全未打开 → 点链接 → 自动拉起且目标页真正可见”的冷启动整链)**:
- `startup_guard::preflight` 每次冷启动都无条件枚举全部 `msedgewebview2.exe` 并用 `taskkill /T /F` 同步清理父进程已死的孤儿 WebView2 进程树;高负载下这一跳实测吃掉 **3.1s**(trace `before-preflight 15ms → after-preflight 3100ms`,期间进程 CPU 仅增 1.4s,纯同步等待)。两本 profile 锁其实空闲时根本不需要清理。
- 冷启动主窗是两段式(先纯原生窗承接停靠外链页,再挂 `label=main` 子 webview 加载线上首页);旧版固定 `setup 结束 + 350ms` 挂主窗子 webview,慢启动时会抢在目标页请求/首帧前占主线程 300~500ms。
- 早期后台 `drop(env)` 预热与主线程唯一真实 `add_child` 争同一个 `dock-profile`,drop 后浏览器进程退出/重启窗口期会让主线程建控制器同步等数秒;彻底关闭预热又失去浏览器进程已热的优势。
- 真实窗口截图复核发现:冷启动外链目标页虽然约 0.6~0.7s 已在后台画出(探针首包/首绘),但前端挂载后开始“补回上次会话标签”,旧逻辑每个 `dockedBrowserNewTab` 都会激活新标签再切回锚点,实测启动后约 4.5s 起目标页会被尚未加载的旧标签反复盖住 1~2 秒(地址栏/标签条跳回旧会话),用户感知“自动拉起这个页面还是慢/闪”。
- 早先正式版冷测脚本 `coldpaint38` 在 Launcher 的 10 秒健康窗口内就强杀子进程,导致 Launcher 判 `crash-before-healthy` 并回滚到 1.45.0(`state.json` 一度变成 current=1.45.0 / bad=1.45.1),随后测到的 2.2~3.9s 是旧 1.45.0 而非新版本;这是测试污染,不是新构建崩溃。已改为每轮等 `healthy` 落账后再清理。

**结构性改动**:
- `apps/desktop/src-tauri/src/startup_guard.rs`:
  - 新增 `webview_lock_is_held(path)`(独占打开 `EBWebView\lockfile`/dock-profile 锁文件,共享冲突即视为占用);`preflight` 先探测 main/dock 两本锁,`main_held || dock_held` 都为空时直接跳过 `reap_orphan_webview2_processes` 与 Restart Manager 清理,只有锁确实被占用才走“清孤儿 → 按锁文件反查持有者 → 等锁释放”。新增分段 trace `preflight-lock-probe`、`preflight-lock-wait-done`、`preflight-orphan-reap-done`。
- `apps/desktop/src-tauri/src/lib.rs`:
  - `schedule_cold_shell_main_attach_deferred` 改为原子截止时刻 `COLD_SHELL_ATTACH_DUE_MS`(多次预约 CAS 取最小值)+ ≤20ms 后台观察线程;停靠页 `PageLoadEvent::Finished` 且 URL 非 about:blank 时预约 80ms 后挂主窗子 webview,`setup` 冷分支改由 350ms 固定值改为 2000ms 兜底,让目标页首帧先画完。
  - 冷启动外链入口恢复 early prewarm(`spawn_dock_environment_prewarm_early`),插件 setup 在原 `cold_external_boot_active()` 时跳过普通预热避免重复;`startup_trace` 增加 `GetProcessTimes` 的 `[cpu=user+kernel ms]` 便于区分挂钟等待与应用自身 CPU。
- `apps/desktop/src-tauri/src/embedded_browser_dock.rs`:
  - 新增环境保活预热 `spawn_webview2_environment_prewarm(..., keep_alive: bool)`:冷启动 early 路径传 true,建好环境后持续 `PeekMessageW/TranslateMessage/DispatchMessageW` 抽消息并 20ms 休眠保持环境与浏览器进程存活(不再 drop),主线程真实 `add_child` 直接复用热浏览器进程;普通插件路径仍传 false 保持原 `drop(env)` 行为。
  - 冷首标签预暖补位延迟由 1200ms 调到 2400ms,避免首屏前后台再建两枚预暖标签抢主线程;`page_load Finished` 触发主窗延后挂载。
  - **会话恢复全部转后台(三十六压改)**:`create_tab_locked` 新增 `activate` 参数(普通标签可后台建、不设 `active`、宿位/WebView 保持隐藏并进低内存档);冷启动外链在 `open_link_core` 记录锚点标签 `COLD_EXTERNAL_ANCHOR_ID/AT_MS`;前端随后的带 URL `embedded_browser_dock_new_tab` 命令走 `new_tab_from_frontend_command`,在冷启动后 15 秒窗口内且锚点标签存活时改为 `new_tab_in_background_for_restore`(只建标签、后台加载、发 `emit_tabs`,绝不抢前台);`switch_tab` 对“目标已是当前活动标签”直接返回,避免恢复循环每枚标签都白跑 `apply_rect_to_all/show_only/emit`。原“+ 新建标签”按钮不传 URL,仍走原激活路径;正常启动(无外链锚点)会话恢复也保持原行为。
- 版本清单 `app-version.json`、`apps/desktop/src-tauri/tauri.conf.json` 同步升到 **1.45.1**。

**构建与部署**:
- 正式构建 `build34-1451.cmd`(`CARGO_TARGET_DIR=D:\DevCaches\cargo-target`,`--release --bin ihui-desktop --features tauri/custom-protocol`,identifier `com.ihui.desktop`,version 1.45.1)增量构建成功(`APP_BUILD_EXIT=0`)。
- 最终 `D:\DevCaches\cargo-target\release\ihui-desktop.exe` = `D:\software\智汇AI\versions\1.45.1\ihui-app.exe`:**29,191,168 字节**,SHA256 **`00E72AC914A67F5B53F6461F2353FC8DA42E8273F5DFB717B43650A719F82771`**。中间构建 `E2AC4F...`(29,195,776 字节)备份 `C:\IHUI-AI\.ihui-agent\tmp\ihui-app-1.45.1-prev-E2AC4F.exe`;旧 1.45.1(`47AE3B...`)备份 `ihui-app-1.45.1-old-47ae3b.exe`;旧 1.45.0(`DC1B4B...`)保留在 `versions\1.45.0\ihui-app.exe`。
- `state.json` 修复为 `current=1.45.1 / previous=1.45.0 / pending=null / fail_count=0 / bad=null`(备份 `state.json.bak-20261230-before-1451test` 与回滚现场 `state-rolledback-1451test.json`);默认浏览器/协议注册表仍指向 `D:\software\智汇AI\智汇AI.exe`。

**正式版 1.45.1 实测(全部经生产 Launcher 冷启动,每轮等过 `healthy` 后清理,两本 profile 锁干净)**:
- 中间构建(E2AC4F)经 Launcher 3 轮带 trace:`hit=859.2 / 394.3 / 399.3ms`,`paint=957.1 / 539.4 / 524.3ms`;无 trace 5 轮:`hit=657.0 / 429.6 / 2969.3 / 922.1 / 2336.9ms`(中位 922.1,最大 2969.3),`paint=793.0 / 544.8 / 3087.0 / 1069.4 / 2425.6ms`(中位 1069.4)。
- 最终构建(00E72A)无 trace 5 轮(原始输出 `docs/benchmark-evidence/2026-12/desktop-external-url-round36-bench-prod-1451-2026-12-29.txt`):`hit=773.4 / 441.6 / 2347.2 / 427.8 / 453.7ms` → **中位 453.7ms,最小 427.8ms,最大 2347.2ms**;`paint=885.5 / 570.8 / 2429.6 / 542.0 / 578.4ms` → **中位 578.4ms,最小 542.0ms,最大 2429.6ms**。另 1 轮保留窗口样本 `hit=434.8ms / paint=546.5ms`(`...round36-keep-prod-1451-2026-12-29.txt`)。
- 像素级“用户真正看到目标页”探测(`visprobe.py`:每 40ms 抓窗口裁剪判断探针绿色背景占比 >25%,3 轮冷启经 Launcher):`hit=1443.6 / 503.7 / 501.9ms`,`paint=1527.6 / 622.0 / 630.8ms`,`first_green=1672 / 769 / 884ms` → **可见首帧中位 884ms,最大 1672ms**,且新构建下恢复会话期间目标页保持在前台(1 轮连续 6s 未中断,1 轮仅抓图采样瞬时抖动)。
- 真实窗口截图(正式版 1.45.1,3440×1356 屏幕抓取,最终构建):
  - 较早时刻 `docs/benchmark-evidence/2026-12/desktop-external-url-round36-prod-1451-early-2026-12-29.png`:冷启动后第一时间目标页已在前台,标签条仅后台恢复占位,地址 `http://127.0.0.1:18767/probe?tag=cp38-67163-1`,绿色 `HIT tag: cp38-67163-1`。
  - 会话恢复完成后再抓 `docs/benchmark-evidence/2026-12/desktop-external-url-round36-prod-1451-2026-12-29.png`:目标标签仍为活动标签、地址与绿色 HIT 不变,旧会话标签已全部补回标签条后台,未再抢前台;进程 `Responding=True`,`state.json` 健康(count=0)。

**边界与结论**:
- 冷启动整链(Windows Shell 唤起 Launcher → Launcher 拉起 `ihui-app` → 停靠 WebView2 控制器创建 → 导航/首绘)在干净锁+正常桌面负载下:中位 **0.45s 命中 / 0.58s 首绘 / 0.88s 可见**;偶发 2.3~2.4s 长尾对应 `dock-add-child-call→returned` 受整机并发负载/WebView2 浏览器进程冷启动拖慢(应用自身 CPU 增加有限,不是死等锁或孤儿清理;preflight 已降至约 10~15ms)。已从早期 5~12s 压缩到 **最慢观测 2.43s、典型 0.4~0.9s**,远低于个位数秒目标。
- 会话恢复不再抢前台后,冷启动外链页从“约 0.7s 后台首绘、4.5s 起被旧标签闪盖”变为“前台连续可见且恢复完成后仍保持目标页”;旧会话标签不丢失,只是静默补回标签条,下次正常启动仍按原逻辑恢复。
- 测试期日志中的 `WebView2 error HRESULT 0x8007139F` 与 `save tray settings failed(无 IPC 出口)` 出现在 `coldpaint`/`visprobe` 用 `taskkill /T /F` 强杀宿主后的收尾阶段,属于测试强杀副作用;正式保留窗口轮进程 `Responding=True`、页面正常,未出现启动期崩溃或回滚。
- 未改动前端线上代码/Launcher/注册表架构;无新增付费与外部依赖。`coldpaint38.py`、`visprobe.py` 等测试脚本仅留在 `.ihui-agent\tmp` 未入库。

## 外链唤起三十七压(1.45.2:摆位/亮窗让出导航回调前主线程 + 导航回调后再异步摆位亮窗 + 补位错峰 150ms + 空闲 1.6s 后再回收超额旧标签)(2026-12-30)

**问题与定位**:
- 1.45.1 热链中位约 30~50ms。本轮用仅内存记录、后台一次性落盘的微秒追踪(`IHUI_US_TRACE`,不开启同步写盘的 `IHUI_STARTUP_TRACE`)把热链拆到微秒级:Rust 接收窗解析→`open_link_core`→快路径接管→`wv.navigate` 返回约 **0.03~0.08ms**(首击接管约 0.8~1.0ms),已无可压缩空间;真正耗时集中在 WebView2:`wv.navigate` 投递到主线程后 `CoreWebView2::Navigate` / 浏览器进程回调 `NavigationStarting` 约 4~15ms,随后本机探针服务器收到请求约 1~4ms。
- 发现 `app.run_on_main_thread(...)` 在主线程内调用会同步立即执行;旧实现把宿位摆位/亮窗闭包放在 `on_navigation` 的 `take_pending_fast_reveal()` 中同步执行,`place_host_cached` 约 2~4ms 直接压后 `navcb-allow` 与请求发出。还有补位预暖 `add_child` 偶发 200~400ms,若紧贴下一击会拖慢 `navcb-entry`。
- 对照实验:给内置浏览器加 `--disable-backgrounding-occluded-windows --disable-renderer-backgrounding` / 关闭原生遮挡计算的构建首绘中位从 41~53ms 恶化到 83ms、最大 475ms,已还原,不采用。导航请求前人为延迟 3ms 摆位也令中位从 11.1ms 升到 11.9ms、首绘从 53.0ms 升到 60.2ms,已还原。
- 主线程探针显示个别 17~25ms 长尾发生在 `CoreWebView2::Navigate`/主线程消息环被占住的窗口(1ms 探针闭包连同后续探针一起延迟到 24.66ms 才被消费,`navcb-entry=26.46ms`),不是 Rust 解析或接收线程阻塞。

**结构性改动**(`apps/desktop/src-tauri/src/embedded_browser_dock.rs`、`apps/desktop/src-tauri/src/lib.rs`):
- **摆位后移、与亮窗合并**:新增 `PENDING_FAST_PLACE`;`finish_fast_adopted_tab` 在 `wv.navigate` 前仅 `forget_applied_bounds(id)` 并登记 `place_host_cached(...)` 闭包,不再同步 `SetWindowPos`;`schedule_external_reveal` 在非主线程路径先取走 `take_pending_fast_place()`,与 `reveal_main_window` 合并进同一个主线程任务;120ms 兜底线程也兜底消费 pending place,避免回调丢失时宿位一直隐藏。
- **导航回调只唤醒不干活**:`on_navigation` 命中 `external_click_recent(1000)` 且非 `about:` 时只 `wake_pending_fast_reveal()`(取出 sender 并发送 `()`,约 0.05ms)随即放行;已 spawn 的 `ihui-reveal-fallback` 线程用 `recv_timeout(120ms)` 收到唤醒后才调用 `take_pending_fast_reveal()`,由 `schedule_external_reveal(false)` 从后台线程 `app.run_on_main_thread` 异步排主线程执行「摆位+亮窗」。
- **补位错峰**:`wait_external_click_page_ready` 的 `CLICK_FLOOR_MS` 由 450ms 降到 150ms(仍需 `finished>=last_click && now-finished>=settle_ms`,实际约点击后 180~190ms 开建),把预暖补位建控制器挪到两次点击之间的空档前段,远离下一击。
- **超额回收等停手**:超标签上限的旧标签回收线程改为等用户停止点击 ≥1.6s 才做 `close_tab`;连续点击期间允许临时超限,避免拆旧 WebView2 抢占下一击主线程消息环。

**构建与部署**:
- 版本 **1.45.2**(`app-version.json`、`tauri.conf.json`);正式构建 `build34-1452.cmd`(`--release --bin ihui-desktop --features tauri/custom-protocol`,identifier `com.ihui.desktop`)成功(`Finished release profile in 2m43s`)。`D:\software\智汇AI\versions\1.45.2\ihui-app.exe` **29,313,024 字节**,SHA256 **`23EF1C958D232E129458CD04D825F43A3B20C6457BF62A338982FEE883C0FEB6`**。`state.json` 保持 `current=1.45.2 / previous=1.45.1 / pending=null / fail_count=0 / bad=null`。
- 所有临时微秒追踪/预暖创建追踪/主线程探针已清理,正式构建不包含 `IHUI_US_TRACE`、`trace_us`、`trace_pw` 与探针线程。

**正式版 1.45.2 实测**:
- **隐藏常驻后连续外链热链(无 trace,每击间隔 0.8s,等待 10s 让双预暖位就绪;原始输出 `.ihui-agent\tmp\hp_prod1452_hot2.txt`)**:12 击 `hit=14.2 / 11.1 / 9.6 / 9.9 / 10.8 / 8.3 / 10.4 / 9.5 / 10.4 / 10.5 / 11.5 / 9.7ms` → 中位 **10.4ms**、最小 **8.3ms**、最大 **14.2ms**;`paint=60.4 / 47.1 / 35.6 / 47.6 / 67.5 / 65.3 / 50.2 / 40.5 / 43.3 / 51.2 / 65.4 / 66.8ms` → 中位 **50.7ms**、最小 **35.6ms**、最大 **67.5ms**,12 击全部 `raf/0/visible`。
- 隔离标识基准构建(`com.ihui.desktop.bench1452`,只用于不污染生产 profile 的调参对照)最佳一轮 12 击 `hit=13.6 / 11.3 / 9.6 / 10.2 / 8.5 / 9.5 / 8.1 / 9.8 / 7.8 / 8.2 / 10.6 / 7.8ms` → 中位 **9.6ms**、最大 **13.6ms**;`paint` 中位 **41.3ms**、最大 **60.3ms**。同构建多轮复测中位 9.6~11.3ms,仍有零星 11~19ms 或个别 20~40ms 长尾。
- **经生产 Launcher 冷启动整链(单次保留窗口样本,`.ihui-agent\tmp\hp_prod1452_cold1.txt`,截图归档 `docs/benchmark-evidence/2026-12/desktop-external-url-round37-prod-1452-2026-12-30.png`)**:`hit=2091.8ms / paint=2240.8ms`,目标页 `tag=cp38-5344-1` 绿色 `HIT` 在前台可见、停靠布局正常,进程无崩溃;此样本是在本机同时存在其他会话调试实例(PID 2088)与多标签恢复状态下测得,较 1.45.1 干净锁口径 0.45~0.58s 偏慢,冷启动整链不等于本轮热链个位数指标。

**边界与结论**:
- **热链已进入个位数到十毫秒出头区间**:干净基准轮次中位 **9.6ms**、正式版多标签 profile 中位 **10.4ms**、最低 **8.3ms**;但 **未达到“全量每次稳定个位数毫秒”**:当 WebView2 `CoreWebView2::Navigate`/浏览器进程回调或系统调度受其他会话构建抢占时,仍会出现 11~14ms(基准偶发 17~43ms)的离群值,已经定位为 WebView2/Windows 消息环抖动,不是 Rust 快路径(0.03~0.08ms)。
- **首绘中位约 41~51ms**,受 Chromium 双 `requestAnimationFrame` 至少两帧(60Hz 下约 33ms)物理下限约束,不可能压到个位数毫秒;冷启动整链含 Launcher/WebView2 初始化,本次样本 2.09s 命中 / 2.24s 首绘,单独按冷启动口径记录,不与热链混算。
- 本轮未改前端业务代码/Launcher/协议注册;验收截图与原始输出见 `docs/benchmark-evidence/2026-12/desktop-external-url-round37-prod-1452-2026-12-30.png` 与 `.ihui-agent\tmp\hp_prod1452_*.txt`。

## 外链唤起三十八压(1.45.3:停靠浏览器独立网络管线后台热身 + 移动端模式表提前加载 + accept 时刻精确计时)(2026-12-30)

**问题重定位(纠正三十七压的测量口径)**:
- 三十七压用 Python `ThreadingTCPServer` 在 HTTP handler 内记命中时刻；该服务每个连接新起线程、经 `urllib.parse`/`parse_qs` 解析并抢 `hits` 锁，冷启动首请求与实际 TCP 到达之间可被服务端线程排队和 Python 调度放大数毫秒；本轮改用**轻量 socket 探针**：`accept()` 返回瞬间记 `time.time()*1000`（服务端只用预热的一次独立 `/probe?tag=fastwarm` 暖过路径，不参与计时），同一构建、同一隐藏常驻场景下读数为 **1.3~3.0ms**（旧口径约 9~14ms），说明此前报的“10.4ms 中位”混入了测试服务端自身耗时，不能全算到客户端热链上。
- 微秒打点定位到两个真实可消除的客户端首击冷路径：
  1. `can_adopt_prewarm` 内 `site_mode_is_mobile` 首次访问才从磁盘加载 `dock-site-modes.json`，首击多付 **1.1~2.0ms**。
  2. 停靠标签位在独立的 WebView2 浏览器进程（`dock-profile`）里，与主界面 webview 不是同一个浏览器进程/NetworkService；主界面加载首页暖不到它。全新启动后首次外链导航在 `NavigationStarting` 之后到请求到达网络层多等 **约 7~9ms**；用 CDP 在预暖 about:blank 页做一次任意真实 `fetch`（本机回环也可）即可消掉，证明是停靠浏览器网络服务管线冷启动而非具体域名解析慢。

**结构性改动**(`apps/desktop/src-tauri/src/embedded_browser_dock.rs`):
- 预暖线程入口提前初始化 `site_modes_store(&app)`，首击不再承担磁盘读/JSON 解析冷加载。
- 新增停靠浏览器专用回环热身服务：`dock_netwarm_port()` 绑定 `127.0.0.1:0` 启动后台响应线程（只回 `200 ok`，无外部依赖/无日志输出）；每个预暖空白标签创建成功后 `warm_dock_network_on_tab` 在 +120ms、+360ms 各执行一次 `wv.eval("fetch('http://127.0.0.1:<port>/warm',{mode:'no-cors',cache:'no-store'}).catch(...)")`（若标签已被接管则跳过），把停靠浏览器进程的 NetworkService/URLRequest 管线在用户点击前跑热。
- 恢复并保留 1.45.2 的空闲主界面挂载线程与 `prepare_cold_shell_boot` 引导几何；实验版曾移除空闲挂主界面并加 4s 后挂回，实拍会露出左侧空壳，本轮已还原，UX 与 1.45.2 一致。
- 本轮所有临时微秒追踪（`US_TRACE_*`）、`IHUI_EXTRA_WEBVIEW_ARGS` 钩子、临时回环日志、试验性 flags 均未进入正式构建。

**构建与部署**:
- 版本 **1.45.3**（`app-version.json`、`apps/desktop/src-tauri/tauri.conf.json`）；正式构建 `build34-1453.cmd`（`--release --bin ihui-desktop --features tauri/custom-protocol`，identifier `com.ihui.desktop`）成功（`Finished release profile in 3m15s`）。
- `D:\software\智汇AI\versions\1.45.3\ihui-app.exe`：**29,317,120 字节**，SHA256 **`DDE51384CECD0BAE19AF07F80B42B626BD7A8859F4DCF7F9FBF6F4B1A7781677`**；`state.json` 更新为 `current=1.45.3 / previous=1.45.2 / pending=null / fail_count=0 / bad=null`；未重启/干扰李总正在运行的 1.45.2 进程（PID 1292），下次正常启动自动切到 1.45.3。

**实测(隔离标识 `com.ihui.desktop.bench1453`，与 1.45.3 生产构建同源代码，仅 identifier 不同；每轮清空 bench profile 模拟全新隐藏常驻)**:
- 启动 `--minimized` 等 20s（预暖池 2/2 就绪、空闲主界面挂载完成）后连续 8 次隐藏点击，每次间隔 1s + `ShowWindow(SW_HIDE)` + 2s；轻量 socket 探针 `accept()` 时刻：`hit=[2.2, 2.2, 3.0, 1.3, 1.4, 1.7, 1.8, 1.5]ms` → **中位 1.8ms、最小 1.3ms、最大 3.0ms，8/8 全部个位数毫秒，首击 2.2ms**（原始输出 `docs/benchmark-evidence/2026-12/desktop-external-url-round38-hot-1453-2026-12-30.txt`）。
- 独立抓图轮（DPI 感知，2560×1344 真实窗口截图）`hit=[2.0,2.1,2.1,1.6]ms` 中位 2.0ms；截图 `docs/benchmark-evidence/2026-12/desktop-external-url-round38-bench-1453-2026-12-30.png` 显示目标页绿色 `HIT tag: cp38-14634-1` 居中、左侧图标栏/顶部标签栏/地址栏完整，无空壳/无错位。
- 期间观察到一次同进程 PIL 截图轮出现 click4 500ms 长尾，分离为纯计时轮后 8/8 稳定 1.3~3.0ms；机器同时有其它会话高 CPU 占用（20 逻辑核 Load 50%+），纯计时轮仍保持个位数。

**边界与结论**:
- **隐藏常驻热链点击→请求到达探针服务已稳定个位数毫秒**：8/8 在 1.3~3.0ms，首击与连击一致（首击曾被 1~2ms 站点模式文件冷加载和 7~9ms 停靠浏览器网络管线冷启动拖慢，本轮均已后台预热）。
- **页面双 rAF 首绘仍约 35~80ms 量级**，受 Chromium 帧调度物理下限约束，不能宣称个位数毫秒；本轮个位数口径仅指点击→网络请求到达（用户可感知的“开始拉起”），与首绘/可见首帧分开记录。
- 旧 `ThreadingTCPServer` 口径读数（1.45.2 中位 10.4ms）含测试服务端线程调度开销，不能直接与本轮轻量 socket `accept()` 口径混比；本轮已用同代码路径的微秒拆解确认 Rust 快路径本身仅约 0.08ms，剩余 1~2ms 为 WebView2 导航/网络 IPC 固有开销。
- 冷启动从未打开客户端经 Launcher 的整链仍单列（1.45.2 样本 2.09s 命中/2.24s 首绘，受并发调试实例与多标签恢复影响），未混入本轮热链统计；本轮未改 Launcher/协议注册/前端业务代码。

## round39（1.45.4，2026-12-30）：冷启动首帧让路 + 隐藏常驻复测

**改动文件**:`apps/desktop/src-tauri/src/embedded_browser_dock.rs`（唯一产品源码改动）
- 冷启动首条外链 `on_page_load` Finished 后，主界面第二套 WebView2 控制器挂载延迟由 `80ms` 调整为 `500ms`，让目标页先完成首帧落屏；避免控制器同步创建约 350~390ms 占住主线程压住目标首绘。
- 冷启动 `cold_direct_nav` 的 240KB 级页内 AI 脚本 `eval` 由 Finished 后 `1ms` 调整为 `350ms`（非冷启动仍 `1ms`），避免首帧合成前抢渲染主线程；随后 AI 能力照常全部到位。
- 新增 `dock-page-load-enter` / `dock-page-load-exit` / `dock-cold-agent-js-deferred-eval` 三个 `startup_trace` 标记（仅 `IHUI_STARTUP_TRACE` 开启时写日志，正常无开销）。
- 说明：此前试验过的共享 WebView2 环境、可调 attach 延迟环境变量、隐藏常驻透明 alpha=0/屏外预热（有亮窗闪烁或主线程被预暖抢占、无可复现收益）均已全部还原/删除，未进入本轮提交。

**实测（隔离构建 `com.ihui.desktop.bench1453` 同源代码仅 identifier 不同）**:
- 隐藏常驻纯计时轮（无截图干扰，8 连击，轻量 socket `accept()` 时刻）：`hit=[2.3,1.5,1.9,1.6,1.8,1.2,1.2,1.3]ms` → **中位 1.6ms、最小 1.2ms、最大 2.3ms，8/8 全部个位数毫秒，首击 2.3ms**（原始输出 `docs/benchmark-evidence/2026-12/desktop-external-url-round39-hot-1454-2026-12-30.txt`）。
- 独立真实窗口抓图轮（3440×1356）：截图 `docs/benchmark-evidence/2026-12/desktop-external-url-round39-bench-1454-2026-12-30.png` 显示左侧图标栏/首页、顶部标签栏/地址栏、右侧目标页绿色 `HIT tag: cp39-20236-1`，布局正常；同进程 PIL 抓图保存期间出现 1 次约 1.8s 系统高负载长尾，单列不混入纯计时。
- 冷启动经 Launcher 高负载（CPU Load 54~94%，其它会话并发占用）trace 结构：`dock-page-load-enter→exit` 约 9ms；`dock-cold-agent-js-deferred-eval` 在 Finished 后约 +354ms、`cold-shell-main-webview-attach-deferred-start` 在 Finished 后约 +500ms，两者都在目标页 `green` 之后发生，主界面页加载标记 `page-load-started` 更晚；确认两个原先抢主线程的动作已排到目标页可见之后。

**交付**:
- `D:\software\智汇AI\versions\1.45.4\ihui-app.exe`：**29,332,992 字节**，SHA256 **`A75667EF32EEC6097F05F6B9384B6A3A18F04D9836B1078C5A33E37B22C31622`**；`state.json` 更新为 `current=1.45.4 / previous=1.45.3 / pending=null / fail_count=0 / bad=null`；未触碰正在运行的 1.45.3（PID 16328/16300），下次正常启动自动切到 1.45.4。

**边界与结论**:
- **隐藏常驻点击→请求到达已稳定个位数毫秒**（8/8 为 1.2~2.3ms，中位 1.6ms）。
- **隐藏常驻页面可见首帧约 54~107ms**，受 Chromium 帧调度与 DWM 屏幕合成物理下限约束，无法压到个位数毫秒；**从未运行冷启动经 Launcher 整链**中 WebView2 控制器冷创建约 350~600ms 为固定成本，同样无法压到个位数毫秒。本轮把冷启动首帧前抢主线程的两项开销后移，只优化“首帧可见优先”，不虚报整链个位数。

## round40（1.45.5，2026-12-30）：常驻亮窗唤醒线程，去掉逐击 OS 线程创建

**改动文件**:`apps/desktop/src-tauri/src/embedded_browser_dock.rs`（唯一产品源码改动）
- 隐藏常驻外链快速接管路径原先每击都在 `finish_fast_adopted_tab` 里新建一条 `ihui-reveal-fallback` OS 线程，阻塞等导航回调（最多 120ms）后再把摆位+亮窗投回主线程。
- 本轮改为首次使用时启动一条常驻 `ihui-reveal-wake` 线程（`Mutex<RevealWakeState> + Condvar`，120ms deadline）：导航回调 `wake_pending_fast_reveal` 只置 `fired=true` 并 `notify_all`（微秒级返回），常驻线程收到通知或超时后执行原亮窗闭包/摆位兜底；语义与原先逐击线程一致，去掉了连续点击反复创建/销毁线程的调度开销。
- 期间验证并排除：曾把回调改为直接调用 `run_on_main_thread` 内联执行（读到 tauri-runtime-wry 源码确认在主线程调用会同步内联，会阻塞导航回调）；曾试 tokio 运行时 spawn 任务唤醒（实测导致外链命中长尾，已还原）；曾试先亮窗再摆宿位（高负载下无稳定收益，已还原）。最终仅保留常驻线程这一处改动。

**构建与部署**:
- 版本 **1.45.5**（`app-version.json`、`apps/desktop/src-tauri/tauri.conf.json`）；正式构建 `build34-1455.cmd`（`--release --bin ihui-desktop --features tauri/custom-protocol`，identifier `com.ihui.desktop`）成功（`Finished release profile in 4m02s`）。
- `D:\software\智汇AI\versions\1.45.5\ihui-app.exe`：**29,379,072 字节**，SHA256 **`F2DBD126F1157860653E6DA1D7FB3ECE6C80E7B9A12F9D4B64086F4E0D0C692A`**；`state.json` 更新为 `current=1.45.5 / previous=1.45.4 / pending=null / fail_count=0 / bad=null`；未杀/未置前正在运行的 1.45.4 进程，下次正常启动由 Launcher 自动切换。

**实测（隔离构建 `com.ihui.desktop.bench1453`，同源代码仅 identifier 不同；测量时其它并发会话把 CPU Load 拉到 100%）**:
- 隐藏常驻纯计时轮（8 连击，轻量 socket `accept()` 时刻）：`hit=[1.8,1.5,2.3,1.5,1.6,1.6,1.7,1.9]ms` → **中位 1.6ms、最小 1.5ms、最大 2.3ms，8/8 全部个位数毫秒，首击 1.8ms**（原始输出 `docs/benchmark-evidence/2026-12/desktop-external-url-round40-hot-1455-2026-12-30.txt`）。
- 独立真实窗口抓图轮（3440×1356）：`hit=[2.0,2.0,2.1,1.6]ms` 中位 2.0ms；双 rAF/80ms 首绘回调 `[9.6,5.5,70.4,3.6]ms`（截图保存瞬间偶发高负载长尾）；截图 `docs/benchmark-evidence/2026-12/desktop-external-url-round40-bench-1455-2026-12-30.png` 显示地址栏 `tag=cp40-24591-1`、绿色 `HIT tag: cp40-24591-1` 居中、布局正常。
- 隐藏屏幕可见采样（`hot_vis_variants.py min`，Load 100%）：命中采样 1.8~1.9ms；可见首帧采样 51.0~51.1ms（中位 51.1ms）；后 3 击在 100% 负载下测试服务端未采到 hit，未计入命中统计。

**边界与结论**:
- **点击→请求到达探针服务稳定个位数毫秒**（本轮 8/8 为 1.5~2.3ms，中位 1.6ms）。
- **窗口可见首帧约 50~80ms**（本轮采样 51ms），受 DWM 合成与 Chromium 帧调度物理下限约束，无法压到个位数毫秒。
- **冷启动整链**本轮改为只动隐藏常驻快速接管路径，未改冷启动 WebView2 控制器创建路径；控制器冷创建约 350~600ms 仍是整链固定大头，整链不能声称个位数毫秒。

## round41（2026-12-30，仅实验记录，无产品改动）：冷启动首条外链先显形宿主 / 禁 GPU 均被实测否决

- 目标：继续压“从未打开客户端→自动拉起页面”的冷启动整链。1.45.5 冷基线 Round2（隔离 bench）为 `dock-add-child-call 184 → dock-add-child-returned 579`（WebView2 控制器冷创建 395ms）、`hit 602.8ms`、`raf2 729.7ms`、`green 801.8ms`；最大固定成本仍是控制器创建段。
- 尝试 A（add_child 前用完整 `place_host` 先把宿主作为主窗可见子窗摆好）：Round2 `dock-host-preplaced-shown 190 → add_child 588`（397ms），`hit 615.9 / raf2 731.0 / green 784.1`。首绘相对改善约 19ms，但预摆位占主线程约 34ms，使命中反倒晚 13ms，且单轮噪声不足以证明稳定；放弃。
- 尝试 B（add_child 前仅轻量 SetParent+样式+`SWP_SHOWWINDOW`，add_child 后再完整 `place_host`）：`add_child` 反而从 395ms 拉长到 580ms，Round2 `hit 800.9 / raf2 1215.8 / green None`；放弃。
- 尝试 C（冷启动首条外链追加 `--disable-gpu`）：`add_child` 428ms（反多 33ms），Round2 `hit 627.8 / raf2 None / green 737.3`，双 rAF 异常；放弃。
- 三条实验全部已还原，`embedded_browser_dock.rs` 恢复为 1.45.5 提交版；版本保持 1.45.5，无部署/无新提交。证据：`docs/benchmark-evidence/2026-12/desktop-external-url-round41-cold-experiments-1455-2026-12-30.txt`。
- 结论：冷启动整链的 395ms 控制器冷创建是 WebView2 运行时固定成本；在“先可见宿主再建控制器”等路径上继续加码会反向拖慢控制器创建。热态点击→请求到达仍保持 1.45.5 的个位数毫秒（8/8，中位 1.6ms）。
