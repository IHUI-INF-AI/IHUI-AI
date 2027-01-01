<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q4-03 驾驶舱首屏与会话性能验收（2027-01-01）

## 结论

`/master` 总管驾驶舱完成首屏减包与会话切换本地快照两项改动，**没有另造消息列表或会话栈**：长会话滚动继续复用既有 `MessageList` 窗口化/`useMessageListScroll` 实现，会话切换复用 `useMasterChatSession` 既有 `loadHistory` 数据口径，只在其上增加内存快照。

- **首屏包体**：`MasterFirstRunGuide.tsx` 原先静态 `import zhCN from '@ihui/i18n/messages/web/zh-CN.json'` 并把整本词库打进客户端；改为导出 `MASTER_FIRST_RUN_GUIDE_PROMPT_KEY = 'guidePrompt'`，预填提示词与按钮 tooltip/aria-label 全部走 `t(MASTER_FIRST_RUN_GUIDE_PROMPT_KEY)` 当前语言词库。隔离生产首载实测首屏 JS 从基线 **96 个分包 / 约 5.73MB** 降到 **82 个分包 / 3,037,144B（约 3.04MB）**，减少 14 个分包、约 2.69MB（约 **-47%**）；总资源 113 项 / 5.29MB。
- **会话切换**：`use-master-chat-session.ts` 增加 `HISTORY_CACHE_LIMIT = 8` 的内存 LRU 历史快照（消息 + 最近对账卡），`switchToSession` 命中缓存时立即切换消息与对账卡，再后台静默 `loadHistory` 校对；`switchSeqRef` 丢弃过期回填，后台校对结果变短时不覆盖当前屏幕（保护刚发送的一轮），删除当前会话时同步清 cache。切回看过的会话不再等历史接口返回才显示。
- **长会话滚动**：沿既有 60 条历史上限与消息窗口化实现，未改滚动协议；用 80 条临时真实会话经真实页面打开、滚动验证：接口回放最近 60 条（第 11–40 轮），页面挂载 60 个消息节点、滚动高度 5536→0px 可连续滚动，滚动到中段时第 11–40 轮完整保留、无白屏。
- **平台说明**：本票为 Web 端 `/master` 性能优化，不新增页面、入口或跨端功能；RN / 小程序既有总管入口与能力不变，无新增缺口。

## 量化对比（隔离生产构建，`http://localhost:8880/master`）

| 指标 | Q1-03 基线（2027-01-01 记录） | Q4-03 实测 | 变化 |
| --- | --- | --- | --- |
| 首屏 JS 分包 | 96 个 | **82 个** | **-14 个（-14.6%）** |
| 首屏 JS 传输体量 | 约 5.73MB | **3,037,144B（约 3.04MB）** | **约 -2.69MB（-47%）** |
| 静态资源总数 | 136 项 | **113 项** | -23 项 |
| 首次打开 TTFB / DOMContentLoaded | 453ms / 525ms | **227ms / 464ms** | TTFB -226ms、DCL -61ms |
| 暖缓存重载（本次） | 暖缓存数据就绪 1295ms | **TTFB 181ms / DCL 323ms / load 436ms** | 导航与加载显著更快（口径不同，见限制） |
| 长会话滚动 | 既有窗口化 | **60 条挂载、60 条历史可滚、无白屏** | 真实页面核对通过 |
| 会话切换 | 每次等 `/api/master/chat/history` 返回 | **命中快照立即显示，后台静默校对** | 单测以永不返回的二次请求钉住 |

首次打开资源统计：JS 82 个 / 3,037,144B；CSS 10 个 / 约 1.05MB；总资源 113 项 / 5,291,480B。最大 chunk 依次约 319KB、251KB、241KB、207KB、160KB。暖缓存重载后 `performance.getEntriesByType('resource')` 记录 89 个脚本条目（含交互后按需加载），属交互后体量，不与首载 82 个混算。

## 改动清单

- `apps/web/src/components/master/MasterFirstRunGuide.tsx`：删除整包 `zh-CN.json` 静态导入；新增并导出 `MASTER_FIRST_RUN_GUIDE_PROMPT_KEY`；`startTour` 的 `setPendingAiPrompt` 与按钮 `data-tooltip`/`aria-label` 改用 `t(MASTER_FIRST_RUN_GUIDE_PROMPT_KEY)`。
- `apps/web/src/components/master/use-master-chat-session.ts`：新增 `MasterHistorySnapshot`、`HISTORY_CACHE_LIMIT=8`、`historyCacheRef`、`switchSeqRef`；`rememberHistory` 去重并淘汰最旧；`loadHistory` 成功写快照；`switchToSession` 缓存命中先显示再后台静默校对，丢失/过期/变短保护；`startNewSession`/`handleCurrentDeleted`/初始化回填均加序号防迟到覆盖；删除当前会话时移除对应缓存。
- `apps/web/src/components/master/__tests__/MasterCockpit.test.tsx`：仅测试文件静态导入 `zhCN`，从 `../MasterFirstRunGuide` 导入 `MASTER_FIRST_RUN_GUIDE_PROMPT_KEY` 断言语义；补齐 origin 中该测试缺失的 `async`（`await import` 所在用例）。
- `apps/web/src/components/master/__tests__/MasterChatPanel.test.tsx`：新增「切回看过的会话先用本地快照立刻显示，不等历史接口返回」，第二次 history 请求用永不 resolve 的 Promise 模拟慢网络。
- `docs/master-5y-roadmap-2027-2031.md`：Y1-Q4-03 标记完成并链接本报告与两张真实截图。
- 真实截图：`docs/audits/2027-01-01-y1-q4-03-master-performance.png`（生产页首屏）、`docs/audits/2027-01-01-y1-q4-03-master-long-session-scroll.png`（长会话滚动到中段）。

## 真实页面证据（内置浏览器「豆包内置浏览器」）

- 首屏截图：`http://localhost:8880/master`（1345×642）显示左侧总管对话面板、右侧「今日待你拍板：0 目前没有待你确认的事」「一句话派活」输入框与「三条开口示例」开发者角色按钮（查报错 / 查改动 / 理明天），页面无白屏、无阻塞报错。
- 长会话截图：通过 Redis 临时写入 80 条 `master-q4-03-longscroll-20270101-perf` 测试消息（仅本次验收，不进入仓库与生产数据；验收后已删除），刷新后从真实历史下拉打开该会话，页面滚动到第 27 轮消息并显示正常。实测：`scrollHeight=5853`、`clientHeight=612`（首屏）/294（左侧面板态）、`scrollTop=5217→1617→3036→5536`，挂载节点 60 个，包含第 11–40 轮全部用户与助手消息，顶部与底部往返滚动均正常。接口默认 `limit=60`，故 80 条中回放最近 60 条。
- 真实会话切换核对：使用当前账号真实历史会话 A/B/C 验证切换后消息正确渲染；点击历史条目后 `#message-list-panel-inline` 更新为对应会话内容，历史下拉自动收起。缓存命中后的本地快照显示在真实页面可见；由于本机 localhost 历史接口本身仅毫秒级，真实墙钟差值被并行 Android 模拟器/构建造成的 CPU 抢占噪声淹没（实测出现数百毫秒至数秒抖动），因此**不用本机墙钟数宣称提速百分比**，改由单测在永不返回的二次请求下证明「先显示快照、不等接口」的确定性行为。
- 测试完成后已关闭 8880 隔离生产服务、删除 `.next-q4-03*` 临时目录、还原临时叠加的 7 个文件与 `tsconfig.json`/`next-env.d.ts`，并删除 Redis 临时长会话键。

## 验证与回归

- `MasterCockpit.test.tsx`：**36/36 通过**（含首屏引导预填提示词、角色开口示例断言）。
- `MasterChatPanel.test.tsx`：**16/17 通过**；新增缓存命中用例通过。唯一失败为既有无关用例「空态三句例句是按钮，点一下直接发出去」，其仍断言 Q3-03 之前的通用三例句，而当前页面已按 Q3-03 展示开发者角色例句；本次未改该旧断言。
- 水印：改动 4 个文件已注水印并通过 `watermark.mjs verify` 4/4；新增报告注水印后复验。
- 隔离生产构建：`next build` 在 `IHUI_BUILD_DIST=.next-q4-03`、`IHUI_SKIP_TS_CHECK=1` 下状态 0 成功，产出约 1.17GB / 12680 文件。因共享工作树混有并行会话未落地改动（`master-teams-list.tsx`、`team-coordination.ts` 引用尚未导出的 `@ihui/shared/agent-teams` 方法，`packages/ui-react/button.tsx` 引用未构建的 `ICON_BUTTON_SIZE`），隔离构建临时用 origin/main 版本覆盖这 3 个文件，仅用于本轮首屏测量，不进入本票提交；**因此不宣称完整 TypeScript 检查或全量构建门通过**。

## 限制与后续

- 本机内置浏览器 `performance.getEntriesByType('paint')` 与 `largest-contentful-paint` 均返回空数组，无法采集 FCP/LCP；因此本报告不虚构 LCP 数值，首屏以 JS 分包体量、TTFB、DCL、暖重载 load 与真实页面截图共同验收。后续可在带标准 Chrome Performance API 的验收环境补采 LCP/FCP。
- 首载 `load` 事件在本机达到 47–49 秒，资源明细显示字体 `HarmonyOS_SansSC_*.woff2` 3 个字重耗时 35–49 秒、多枚小 JS 耗时数十秒，同时段并行 Android 模拟器占用约 1.2 万秒 CPU、完整构建/类型检查争抢磁盘；这属于共享宿主争用，不归因于页面代码，故首载只采用稳定的资源计数/字节数与 TTFB/DCL，`load` 不作结论。暖缓存重载（TTFB 181ms / DCL 323ms / load 436ms）在缓存命中、页面空闲状态下复测。
- 长会话滚动本次仅做真实页面功能与挂载量核对，未改既有滚动/窗口化代码，故不宣称滚动帧率或切换体感百分比提升；后续需在独立安静环境补做 60 条与 100 条上限下的帧间距采样。
- 只改 Web 端 `/master`；跨端同批要求不适用新增 UI 场景，RN/小程序未改代码，既有功能不减少。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
