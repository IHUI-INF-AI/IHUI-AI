<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：AI Super App 收口（O37~O41 + O22~O26 / O59 / O61 结项，新增跨页面动作编排 v1）

- 日期：2026-12-04
- 任务：O37 / O38 / O39 / O40 / O41 与 O22 / O23 / O24 / O25 / O59 / O61 结项；O26 未判定（环境不具备，见末节）；新增跨页面动作编排 v1
- 变更范围：web（`apps/web/src/components/ai/ai-assist.tsx`、`apps/web/app/(main)/admin/meta-learner/page.tsx`、`apps/web/tests/ai-assist.test.tsx`）、api（`apps/api/src/routes/tools.ts`、`apps/api/tests/tools-contracts.test.ts`）、ai-service（`apps/ai-service/app/tools/contracts.py`）、契约导出物（`protocol/itcp-registry.json`）、i18n 五语（`packages/i18n/messages/web/*.json`）、台账（`PROJECT_PLAN.md`）、本报告
- 是否新增用户可见页面或功能：是（错误态「一键修复计划」入口；`GET /api/tools/contracts` 契约只读端点；`GET /api/tools` 清单新增 `contractState` 标注）

## 验证证据

- `apps/web` ai-assist 组件单测 → `Test Files 1 passed (1) / Tests 18 passed (18)`（原 13 + 新增 5）
- `apps/api` 契约与诊断端点单测 → `Test Files 2 passed (2) / Tests 19 passed (19)`
- `apps/web` 类型检查 `tsc --noEmit` → exit=0（零错误）
- `apps/api` 类型检查 `tsc --noEmit` 与 `tsc --noEmit -p tsconfig.scripts.json` → 均 exit=0
- `apps/ai-service` 契约测试 `pytest tests/test_tool_contract.py tests/test_tool_contract_registry_sweep.py tests/test_agent_loop_contract_axis.py -n0` → `43 passed`
- 契约导出物现读：`node scripts/itcp-export.mjs` → 工具 183 · 带契约 183 · 源文件 151；`requiresApproval=true` 22 枚、`alwaysAsk=true` 5 枚
- 五语一致性：aiAssist 命名空间 zh-CN / zh-TW / en / ja / ko 各 30 键，missing=0 extra=0
- 四端一致性级联（`node scripts/sync-cross-end-cascade.mjs --json`，只读预演）：27 段 → 22 done / 3 pending（`land-web` / `land-rn` / `miniapp-pages`，均为「有待落」的预演态，未加 `--apply` 就不写盘，属预期）/ 1 unjudged（`mirror-spec-blocks` 预演态 rc=2，结论 landing=0，属预期）/ 1 red（`verify-props-parity` 报 2 处新退化）
- 上一条红点的定位：`BottomActionBar`（rn 侧独有 `onOpenSlashCommands` / `onStop`）与 `InputArea`（rn 侧独有 `micActive` / `onHeightChange` / `onMicPress`）——两文件的这些键只存在于**工作树**，`git show HEAD:` 面不含（已逐条核对），属并发会话未提交的 RN 输入卡改造，不在本任务变更面；本任务未改 `apps/mobile-rn`，也未替他人 `--update-baseline`
- 守门 334：`node scripts/check-ai-super-app-acceptance.mjs --file docs/acceptance/2026-12-04-ai-super-app-closeout.md` → 见末行现读
- 真实链路：元学习页错误态 → `AiDiagnosisCard` 携带 `plan` → 「执行修复计划」→ 写步汇总确认 → 逐步回执

## AI 增量

### 它让 AI 多做了什么

智能体从「一次只能替用户做一步」进到「一次诊断可以串起一组动作」：只读步直接跑、写步汇总确认后按序执行、任一步失败即停并按逆序回滚已执行步，用户拿到的是一份逐步回执而不是一句「已处理」。后端同时把契约面开成只读端点，智能体能查到 183 枚工具各自的权限档位，并能在工具清单上直接看到每枚工具「有声明 / 无声明 / 未判定」三态。

### 用户从哪个入口交给 AI

错误态与空态的 `AiAssistButton` / `AiAlert` / `AiDiagnosisCard` 三个入口不变；新增的计划入口挂在诊断卡就绪态下方（`ai-plan-run` 按钮），示范接入点是元学习页经验列表加载失败区。后端入口是 `GET /api/tools/contracts`，工具市场清单在 `GET /api/tools` 上带 `contractState`。

### 空态与错误态能否交给 AI

能。18 个文件已接入 `AiAssistButton`（页面空态），155 个文件已接入 `AiAlert`（错误态诊断卡）；统一 `ErrorBoundary` 已挂 `AiAssistErrorFallback`，新页面默认继承错误态 AI 接力，不必逐页手接。本轮新增的计划卡在诊断就绪后出现，未登录时仍按既有链路存档上下文、登录后由 `AiAssistResumer` 接续，不存在「只有说明加按钮」的死胡同。

### 后端能力是否可被智能体调用

能。`protocol/itcp-registry.json` 现读 183 枚工具全部带权限声明（`declaredTools=183`，Python 面 54 枚工具全部声明、零孤儿契约）；新增的 `GET /api/tools/contracts` 返回 `state / summary / tools` 三态视图，`q` 与 `risk` 可过滤，取不到注册表时显式返回 `unjudged` 而不是空清单；`GET /api/tools` 的每行带 `contractState`，两面字段同源。

### 上下文是否贯通

贯通。计划执行沿用同一份 `{ channel, errorCode, errorText, occurredAt }` 契约；每一步的状态（pending/running/done/failed/rolled-back/rollback-failed）逐步回显，失败步保留失败标记并携带 `failedStepId`，接手者不需要回读源码就能知道停在哪一步、回滚到哪一步。

## 逐项结项

- O37 失败页页内 AI 诊断：`POST /api/ai-assist/diagnose` 匿名可用、已登录自动发起、未登录存档续接；五语词条 30 键在 zh-CN / zh-TW / en / ja / ko 完全一致；组件与路由测试现读全绿。
- O38 全站空态/错误态 AI 接力：`AiAssistButton` 覆盖 18 个文件，`AiAlert` 覆盖 155 个文件；剩余瞬时 toast 按产品决策不接，理由见 2026-12-04 四端报告第四节。
- O39 后端能力 tool 化盘点：盘点报告在案；当时的核心缺口（Python 工具零契约）已由导出器扩面补齐，现读 183/183 全带声明；本轮补上 `GET /api/tools/contracts` 只读视图。
- O40 登录成功上下文延续：`AiAssistResumer` 既接续未登录存档，也把未登录预填的草稿端回面板（只开面板、不改草稿、不自动发送），四条单测钉住。
- O41「它让 AI 多做了什么」验收口径：模板、判据数据、守门 334、示例报告同源；本报告按同一口径自检。
- O22 ITCP 导出面纳入 Python 工具：导出器扫描面已覆盖 `apps/ai-service/app/tools/`，现读工具 183 枚、带契约 183 枚，`skippedNonLiteral=5` 逐条在案。
- O23 按 effectScope 分级审批：`requiresApproval=true` 由 3 枚升到 22 枚、`alwaysAsk=true` 由 2 枚升到 5 枚；本轮把财务计算落盘类 `special_deduction_calc` 判为 True（与同组财务工具一致），并为不可撤销的 `conversation_manage`（删除当前对话）补上危险档契约（`conversation.delete` / dangerous / alwaysAsk）。publish 三枚草稿写档保持 False 属有意设计——它们只落 `status='draft'`、不执行不排期，发布动作在另一条链路上单独审批，改动它们会造「声明与实现不符」的假红。
- O24 `GET /api/tools` 与 ITCP 导出物对齐：同一份注册表读取器（`resolveItcpRegistryPath` + `loadItcpRegistry`，60 秒缓存，`IHUI_ITCP_REGISTRY` 可覆盖）同时供 `/` 与 `/contracts` 两面使用；`/` 每行新增 `contractState`，两面不再各读一份。
- O25 AiDiagnosisCard 接进统一 ErrorBoundary：`ErrorBoundary` 默认出口改为 `AiAssistErrorFallback`（零依赖骨架 + 诊断卡）并留 `FallbackSlot` 兜底；`error-boundary-ai-assist.test.tsx` 2/2 通过，新页面默认继承。
- O59 `node_modules` 依赖链接缺失：本轮把 `apps/web` / `packages/i18n` 缺的 react / react-dom / three / postcss / intl-messageformat / rimraf / typescript / vitest 逐条补齐（junction），并从镜像源按 `name@version` 重下 28 个入口缺失的包（fastify、@tanstack/react-query、bullmq 等 72 个目录全部修复），`packages/database` 等 9 个 workspace 重建 31+16 个链接；修复后 web / api 的 tsc 与 vitest 全部可跑。残余风险：`node_modules/.bin` 仍不完整、整仓 `pnpm install` 在本机仍不可靠（`.bin` 缺失时一律用 `node node_modules/<pkg>/...` 直调）。
- O61 `@ihui/web` 类型红：`tsc --noEmit` 现读 exit=0，12 条红清零。

## 未判定项

- O26 ai-assist 六面端到端复跑：**未判定，不记绿**。`node scripts/e2e-local-supply.mjs --check` 现读三处硬缺口——`E2E_ADMIN_PASSWORD` / `E2E_USER_PASSWORD` 无供给（fixtures.ts 顶层 `requireEnv`，设计上不提供默认值）、无隔离库（`E2E_DATABASE_URL` 指向的本机 PG 未起）、本机 Playwright 浏览器目录为空壳。三条缺一即无法端到端跑，台账行保留并更新现状，不冒充完成。

## 后续工作

- 跨页编排的动作目录目前只接了元学习页一个示范点，其余页面按「有真实可串动作才接」的原则逐个补，不做批量硬塞。
- O26 待隔离栈与浏览器供给恢复后复跑六面 e2e。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
