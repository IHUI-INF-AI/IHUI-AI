<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：页面感知补齐 Web 与浏览器插件两端，页名与记录号直接进对话

- 日期：2026-12-05
- 任务：现场修复（四端一致性主线 · 页面感知面）
- 变更范围：
  - `packages/shared/src/chat/page-assist.ts`：`PageAssistContextInput` 增 `entityId`，提示词模板加「当前页面记录 ID」一行（三端单源）
  - `apps/web/src/lib/page-context.ts`：页名字典 61 → 204 条；新增 `entityIdFromPath`（纯数字 / UUID / 16+ 位 hex / 20+ 位字母数字 slug，且父路径必须命中字典才认）
  - `apps/web/src/components/ai/page-assist-chip.tsx`：感知条显示「AI 正在看：订单 #12345」，用户点之前可确认 AI 认的是哪一条
  - `apps/web/src/components/ai/ai-side-panel.tsx`：输入区上方接线感知条
  - `apps/extension/entrypoints/sidepanel/components/PageContextBar.tsx`（新）：插件读当前标签页标题 + 来源，点击写入输入框
  - `apps/extension/entrypoints/sidepanel/pages/ChatPage.tsx`：输入框上方接线
  - `packages/i18n/messages/{web,extension}/×5 语言`：`pageAssist.looking / analyze`
  - `apps/extension/eslint.config.js`：删除重复的 react/react-hooks 插件注册（ESLint 10 直接报错，令任何 .tsx 无法提交）
- 是否新增用户可见页面或功能：是（对话输入区新增「当前页面」感知条，Web 与插件两端）

## 验证证据

- 插件端类型检查：`apps/extension pnpm run typecheck` → `√ Finished in 1.519 s`，无 TS 报错
- 插件端单测：`pnpm exec vitest run` → `Test Files 69 passed (69) / Tests 625 passed (625)`
- 插件端 ESLint：`pnpm exec eslint PageContextBar.tsx ChatPage.tsx page-context-bar.test.tsx chrome-stub.ts` → 退出码 0（0 错 0 警）
- Web 端单测：`vitest run src/lib/__tests__/page-context.test.ts src/components/ai/__tests__/page-assist-chip.test.tsx` → `Tests 15 passed (15)`
- 跨端样式：`node scripts/check-cross-end-ui-parity.mjs --json` → `findings 13 / pairCount 18`，无 `status=diff` 维度（全部 one-sided：同一功能在两端用不同书写语言，无冲突值）
- 跨端路由：`node scripts/check-web-rn-screen-parity.mjs --json` → `unmappedBySegment []`、`gapCandidates []`、`renderContradicted []`
- 跨端漂移总门：`node scripts/check-cross-end-parity-drift.mjs --gate` → `GATE STATE=ok`，`自述计数腐 0`
- 未跑：`apps/web pnpm exec tsc --noEmit` 仍红在并行会话未提交的 `app/(main)/remote/page.tsx` 437–483（`Touch | undefined`，手机手势半成品），与本次改动无关，按「被审面取不到不动手」不判
- 双远端同源：`git rev-parse HEAD` / `ls-remote origin main` / `ls-remote gitee main` 三点同为 `9428a46b9`

## AI 增量

### 它让 AI 多做了什么

智能体因此不必再反问「你在哪个页面、哪一条记录」：在 Web 上它直接拿到页名与记录 ID（订单 #12345、文章 #987…），在浏览器插件里它拿到当前网页标题与来源，用户可以一句「这页讲的什么 / 这条怎么处理」就把现场交给它，而不是先复制网址或订单号。

### 用户从哪个入口交给 AI

Web 任意 `(main)` 页面右侧 AI 侧栏，输入区上方「AI 正在看：X」感知条，点「分析本页」把上下文写进输入框；浏览器插件侧栏输入框上方同样一条；右键菜单「发送到 AI」仍是选区入口。

### 空态与错误态能否交给 AI

能。Web 的 `collectPageContext` 会把页面告警原文（`alert`）一并采集进提示词，错误态页面点感知条时 AI 拿到错误原文而不是一句「出错了」；插件端在 `chrome://`、扩展页等非 http 页面自动隐藏感知条，不制造假上下文。

### 后端能力是否可被智能体调用

复用既有会话链路，无新增路由；提示词由 `@ihui/shared/chat/page-assist` 的 `buildPageAssistPrompt` 单源生成，Web 与插件共用同一实现，后续 RN/小程序接入时直接调用同一函数即可，不需要各自复制模板。

### 上下文是否贯通

贯通。Web 侧带 `pathname / 页名 / 标题 / 记录 ID / 筛选参数 / 错误原文 / 采集时间`；插件侧带 `origin + pathname`（刻意不传 query，避免一次性凭据进对话）与网页标题（截断 60 字）。感知条只填输入框不自动发送，是否发给 AI 由用户决定。

## 后续工作

- RN 与小程序端页面感知：共享聊天屏 `packages/app/src/features/master/MasterScreen.tsx` 正处于并行会话的统一清单改造中（`MM` 未提交），本轮未动避免抢活；待其落地后按同一 `buildPageAssistPrompt` 接线。
- Web `remote/page.tsx` 的手机手势半成品有 11 处 TS 错误（`Touch | undefined`），修复后 web 全量 typecheck 才能转绿；属并行会话在写文件，本轮不代改。
- `/admin` 下 345 个子页目前共用「管理台」一个兜底页名，可按高频路径细化（本轮只保证不瞎猜）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
