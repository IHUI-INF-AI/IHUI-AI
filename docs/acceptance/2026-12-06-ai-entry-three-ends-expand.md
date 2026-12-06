<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：AI 接力契约三端下沉 + 失败词表扩面 + 加载态接管

- 日期：2026-12-06
- 任务：O45 全站 AI 接力（本轮：契约下沉 / 词表扩类 / 加载卡住接管 / RN 首条实链路）
- 变更范围：`packages/types/src/ai-assist.ts`（契约单一真相源）、`packages/app/src/features/ai-assist/`（RN 四件套）、`packages/app/src/components/ScreenStates.tsx`（共享空态加「问 AI」槽位与 AiAskScope 全域作用域）、`apps/mobile-rn/src/navigation/RootNavigator.tsx`（根部挂载全域作用域）、`apps/mobile-rn/src/screens/AccountPoolScreen.tsx` 与 `FavoriteScreen.tsx`（显式接入示例）、`apps/web/src/components/ai/ai-stuck-hint.tsx`（加载卡住接管）、`apps/web/src/components/common/NavLoadingOverlay.tsx`（全站挂载点）、`apps/api/src/routes/ai-assist.ts`（规则诊断扩 3 类）、`scripts/check-ai-empty-state-coverage.mjs`（门 337）、`apps/miniapp-taro/src/components/EmptyState.tsx`（小程序空态问 AI）、五语词表
- 是否新增用户可见页面或功能：是（加载超 8 秒出现「交给 AI」入口；RN 与小程序的空态新增「问 AI」入口）

## 验证证据

- `pnpm turbo typecheck --filter=@ihui/web` → 7/7 全绿（含 AiStuckHint 与全站遮罩接入）
- `pnpm turbo typecheck --filter=@ihui/rn-app` → 绿；`@ihui/mobile-rn` 仅剩他人存量红（LiveDetailScreen / GlassHeader / DomainHubScreen），与本轮变更无交集
- 门 337（空态 AI 覆盖防回退）：全量档读 HEAD 面「未覆盖=0」；`--self-test` 8 例全绿；判据先剥块注释与行注释再匹配（`https://` 形态受保护），白名单从 14 条收到 8 条；已注册进 guardian-runner（id 337，blocking，stagedTriggers 限 `apps/web/app/(main)/**`）
- 词表：web 五语各补 5 键（cause×3 + step×2）+ stuckTitle 1 键；mobile-rn 五语各补 accountPool.askAi 1 键，JSON 校验通过；`check-i18n-parity` 的 web 段存量漂移（27882/27769/27769/27898/27769）与本轮无关，本轮五语同步增减不加剧
- 水印：新增源文件 `ai-stuck-hint.tsx` 已 inject 并 verify 通过；本轮触碰的全部文件 verify 完整
- 真实链路：三端空态入口全部复用既有交接通道（web 写草稿→助手面板→直发；Taro 跳对话页带 prompt 自动发送；RN 用既有 `Chat.autoSendPrompt` 参数），未新造 LLM 调用链
- 并发覆盖核对：上一枚 Taro 空态改动曾被并发提交 ef94c9bcc 整体覆盖回退，本轮基于当前 HEAD 重新落回并核对远端树内容存在

## AI 增量

### 它让 AI 多做了什么

AI 的接手点从「空态」扩展到「加载卡住」这一新场景：页面超过 8 秒没出来时，用户第一次能直接把「卡在哪」交给 AI，而不是只能刷新或退出。同时失败诊断从 9 类扩到 12 类原因、13 个处置步，登录过期、文件超限、筛选过窄三种高频卡点都能给出具体下一步。

### 用户从哪个入口交给 AI

web 全站在路由加载遮罩底部（加载超 8 秒浮现）；小程序每个空态的「问 AI」按钮；RN 在导航树根部挂 AiAskScope 全域作用域，全 App 所有共享屏空态自动出现入口，交接用当前路由名映射中文页名拼上下文，走既有 `Chat.autoSendPrompt` 通道把上下文作为首条消息自动发出。三端入口文案与视觉角色统一，噪音场景（如通用后台表格）可用 `askAiLabel={false}` 显式关闭。

### 空态与错误态能否交给 AI

能。web 全量扫描未覆盖=0 并由门 337 钉住回退；RN 共享空态经 AiAskScope 全域作用域一处接入、130+ 个用 EmptyState 的共享屏即刻生效（AccountPool 与 Favorite 为显式接入示例、ConsoleTable 为显式关闭示例），后续新屏无需任何改动自动继承；小程序空态组件默认带入口、可按调用方关闭。

### 后端能力是否可被智能体调用

能。规则诊断新增 login.session_expired / upload.too_large / list.empty_filtered 三支，纯函数无副作用；其中 list.empty_filtered 只认结构化 code 不做文案匹配，避免把正常空列表误判成筛选过窄。上下文契约集中在 `@ihui/types/ai-assist`，三端共用同一份类型与执行器。

### 上下文是否贯通

贯通。web 端每处入口携带渠道、错误码、错误原文与发生时刻；加载态入口携带「加载超过 N 秒」原文；RN 与小程序的入口把空态文案拼成自然语言上下文作为首条消息发出。词汇表五语齐备，未知码在各端显示通用兜底而不空白。

## 后续工作

- ai-generation 生成组件接 plan 已评估并放弃：后端 `/ai/diagnose` 当前不产出 plan，`AiAssistPlan` 无生产者，此时给 40 个生成组件接 plan 只会制造永空分支与无意义的两步确认；待后端支持计划生成后再接
- guardian 周期腿已评估并放弃：门 105（四端 ui-routes 自述钉）已在提交链 blocking，新增自动重生成腿属重复且有自动改文件风险
- RN 铺开已由 AiAskScope 全域作用域一次完成（导航树根部一处挂载，130+ 屏自动继承），后续只需按真实噪音反馈逐个传 `askAiLabel={false}`，不再需要逐屏接入
- `packages/app/src/lib/generated/semantic-icons.ts` 引用 lucide-react-native 中不存在的 ShieldX/Terminal/WandSparkles，挡住小程序 typecheck 全绿，属历史遗留待持有方处理
- RN 与小程序侧暂无与门 337 对等的提交链守门（web 有）；RN 依靠 AiAskScope 默认生效天然覆盖，小程序靠组件默认值，新增屏若显式关闭需人工把关
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
