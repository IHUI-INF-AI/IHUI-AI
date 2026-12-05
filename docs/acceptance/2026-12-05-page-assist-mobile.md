<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：移动端 AI 总管接入来源页感知，四端页面上下文齐了

- 日期：2026-12-05
- 任务：现场修复（四端一致性主线 · 页面感知面 · 补齐移动端）
- 变更范围：
  - `packages/shared/src/chat/page-names.ts`：新增 `knownPageNameFromPath`（只认字典登记过的页名，不做末段可读化兜底）；`pageNameFromPath` 改为复用它，行为不变；抽出 `cleanPathname` 单源
  - `packages/app/src/features/master/master-origin.ts`（新）：RN 与小程序两张「端路由名 → pathname」薄表 + `originFromRoute` 解析；端专属页显式给中文名
  - `packages/app/src/features/master/MasterScreen.tsx`：新增 `originPageName / originEntityId / originPathname` 三个 prop；空态写明来源页；输入框上方「接着「订单 #12345」聊」感知条，点击用 `buildPageAssistPrompt` 回填草稿且不自动发送
  - `packages/app/src/features/master/master-styles.ts`：`originBar / originBarText` 两个样式（圆角走 rnRadius 档、描边取 border.light 中性档）
  - `apps/mobile-rn/src/screens/MasterScreen.tsx`：从导航栈取紧邻的上一页解析
  - `apps/miniapp-taro/src/pages/master/index.tsx`：挂 `useDidShow`（页面实例会被栈复用，来源每次重算）
  - `packages/app/package.json`：exports 增 `./features/master/master-origin`
  - `packages/app/src/features/master/master-origin.ts` 二次修订：`TARO_ORIGIN_ROUTES` 按 `ui-routes.generated.ts` 的 349 条真实路由逐条重推导（上一版 68 条里 54 条路由名不存在），扩到 132 条，其中 17 条详情页登记 `entityParam`（订单号、考试 ID 等）
  - `apps/miniapp-taro/src/pages/master/__tests__/origin-routes-coverage.test.ts`（新）：真实性回归四条 + 记录号两条
  - `apps/miniapp-taro/src/pages/master/index.tsx` 二次修订：页面参数取 `options ?? params`（原先只读 `params`，微信/Taro 实例上该字段实际叫 `options`，整批记录号会静默失效）
- 是否新增用户可见页面或功能：是（移动端总管新增「从哪一页进来」的感知条与空态提示；详情页带出具体记录号）

## 验证证据

- `packages/app vitest run src/features/master/__tests__/` → `Test Files 2 passed (2) / Tests 16 passed (16)`
- `packages/shared vitest run src/chat/page-names.test.ts` → `Test Files 1 passed (1) / Tests 16 passed (16)`（含新增 3 条 `knownPageNameFromPath`）
- `apps/web vitest run src/lib/__tests__/page-context.test.ts` → `Tests 15 passed (15)`（字典重构后 Web 消费方不回归）
- `apps/extension vitest run tests/page-context-bar.test.tsx` → `Tests 4 passed (4)`
- `node scripts/check-staged-typecheck.mjs --files <6 个改动文件>` → ✅ 3 个 package（`@ihui/rn-app` / `@ihui/mobile-rn` / `@ihui/miniapp-taro`）全部通过
- 未跑：`apps/mobile-rn` 全量 `tsc --noEmit` 有非本次文件的既有错误（`packages/shared/src/stores/*` 的 `zustand/middleware` 类型缺失），按「被审面取不到不动手」不判
- `apps/miniapp-taro vitest run src/pages/master/__tests__/origin-routes-coverage.test.ts` → `Tests 5 passed (5)`：表内 132 条 key 全部命中 `app.config` 真实路由（差集为空）、tabBar 5 页全覆盖、每条可解析页名、17 条 `entityParam` 给参数能带出记录号且缺参数不凭空造
- 落地：`272c4f6c5`（功能）+ `134cfbaa7`（ui-routes 自述钉重打）+ `b1ccbbc13`（真实路由重建）+ `40c0044fd`（扩到 132 条并带记录号），双远端同源由 `git-sync-converge` 收敛

## AI 增量

### 它让 AI 多做了什么

移动端用户从订单、钱包、直播等业务页跳进「AI 总管」时，智能体第一句话就能拿到「你在哪一页、正在看哪一条记录」，不必再反问「你在哪个页面」「订单号是多少」；它可以直接用记录号去查这一条订单、这一场直播，给出针对性的处理步骤。

### 用户从哪个入口交给 AI

RN 与小程序「AI 总管」页：空态欢迎卡最后一行「我看见你在「订单」页」；输入框正上方一条「接着「订单 #12345」聊」的感知条，点一下即把上下文写进草稿。来源由宿主从导航栈 / 页面栈自动解析，用户不需要任何额外操作。

### 空态与错误态能否交给 AI

能。空态本身就是感知入口：写明来源页并给出可点的「接着这页聊」；未登记的路由不显示感知条（宁可不给上下文，也不给假页名），页面切走再回来时小程序用 `useDidShow` 重算来源，不会把上一页的旧上下文带进新对话。

### 后端能力是否可被智能体调用

复用既有会话链路，无新增路由；提示词由 `@ihui/shared/chat/page-assist` 的 `buildPageAssistPrompt` 单源生成，与 Web、浏览器插件同一份模板，移动端只负责采集「页名 / 路径 / 记录号」三件套。

### 上下文是否贯通

贯通。感知条携带 `pageName + pathname + entityId`；详情页（直播、自动化）会把路由参数里的 id 拼进 pathname 并作为 entityId 传出去，AI 可直接用它查这条记录；列表页不带空 `#` 号。点击只回填不发送，是否发给 AI 由用户决定（与 Web/插件同一口径）。

## 后续工作

- Web 端 `apps/web/src/lib/ui-routes.generated.ts` 的 G5 自述钉陈旧，输入是 `publish/accounts`、`publish/ai-draft`、`remote` 三页的在飞改动，属并行会话现场，需其作者跑 `node scripts/check-miniapp-generated.mjs --heal-ui-routes --staged` 重打。
- 移动端当前形态是「进入聊天时带来源」而非「实时感知当前页」：全屏聊天页没有常驻侧栏，用户跳进来时来源页才是他刚离开的那一页；若后续要做会话中切页的实时感知，需在聊天页内嵌 WebView 或路由监听，属新需求不属本轮缺口。
- 桌面端不是独立前端：`apps/desktop/src-tauri/tauri.conf.json` 里 `frontendDist: "shell"`、窗口 url 直连 `https://aizhs.top/`，即 Tauri 薄壳加载的就是线上同一份 Web，`PageAssistChip` 必然随之生效（据配置判定，非推断）。
- 会话跨端续聊走的是后端 `/chat/sessions` 列表 + `/chat/history` 回放，不依赖本地会话 ID 共用：RN 与小程序共 `useMasterChat`（本地 key `ihui.master.session-id`），Web 移动版走 `ihui.master.mobile.session`，三处都能从同一份服务端历史里挑到任意一端发起的会话。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
