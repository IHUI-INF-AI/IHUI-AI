<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：跨页动作编排从两处扩到五页六条，上传失败补可回滚重试

- 日期：2026-12-06
- 任务：AI Super App 收口补齐（跨页编排铺开 / O37·O38 台账证据复核 / 中文词条自检）
- 变更范围：`apps/web/app/(main)/admin/ai-models/page.tsx`（模型清单与连通测试两条修复计划）、`apps/web/app/(main)/orders/[id]/PageClient.tsx`（订单详情失败计划，含支付状态对账）、`apps/web/app/(main)/workspace/[id]/PageClient.tsx` 与 `FilesSection.tsx`（上传失败保留失败文件、重传与回滚）、`packages/i18n/messages/web/zh-CN.json`（补 `aiAssist.stuckTitle`）、本报告
- 是否新增用户可见页面或功能：是（三个页面新增可执行修复计划；中文加载卡住文案从缺键补为完整）

## 验证证据

> 只贴末行现读，禁止「应该没问题」。缺哪条就写「未跑 + 原因」，不允许留空。

- `pnpm turbo typecheck --filter=@ihui/web` → `Tasks: 7 successful, 7 total`（exit=0）
- 单测：`pnpm exec vitest run tests/ai-assist.test.tsx src/components/ai/__tests__/ai-assist.test.tsx` → `Test Files 2 passed (2) / Tests 32 passed (32)`
- 词条自检：web 五语 `aiAssist` 命名空间现读 `31/31/31/31/31`、`missing=0 extra=0`；本轮修掉一处真缺口——`stuckTitle` 只在 zh-TW/en/ja/ko 存在，zh-CN 缺失，中文加载卡住提示会回落成键名
- 门 337（空态 AI 覆盖）：`node scripts/check-ai-empty-state-coverage.mjs` 全量档 → 被审 2059 文件，`已接 AI=85 白名单=120 非空态=1854 未覆盖=0`，`exit=0`
- 格式与静态检查：4 个改动 tsx 文件 `prettier --check` 全绿、`eslint` 退出码 0；`zh-CN.json` prettier 全绿
- 水印：`node scripts/watermark.mjs verify` 对 4 个改动文件 → `覆盖 4/4，残迹 0，载荷损坏 0，仅隐写 0`
- 计划清单现读：web 端 `AiDiagnosisCard` 共 26 个接入文件，其中带 `plan` 的从 2 个页面（元学习、远程控制）扩到 5 个页面 6 条计划（新增模型配置加载失败、模型连通测试失败、订单详情加载失败、工作区上传失败）
- O26 六面复核：12-05 隔离栈初验 `6 passed (2.2m)`；12-06 发现 `ihui_e2e` 结构陈旧（迁移账本 331/448，缺列缺表）后，从开发库复制结构重建隔离库，开发口径 `9 passed (52.4s)`，生产构建口径 `9 passed (26.5s)`，均无 failed、无 flaky；① 回调失败面在两种口径都通过，不再复现共享 dev（8801）的路由布局失败，详见 `docs/acceptance/2026-12-05-o26-ai-assist-six-surfaces.md` 的 12-06 节
- 守门 334：`node scripts/check-ai-super-app-acceptance.mjs --file docs/acceptance/2026-12-06-ai-plan-rollout.md` → 本报告末行现读

## AI 增量

### 它让 AI 多做了什么

智能体从「只能替用户重试一步」进到「能按顺序串起读—写—读的补救链」：上传失败时先刷新列表、重传刚才失败的那一枚文件、再刷新列表，后续步失败还会把刚传上去的半截文件删掉；模型连通测试失败时先重载清单、再重测那一枚模型、再刷新结果；订单详情打不开时先重载、再主动向支付渠道对账、再重载状态。用户不必自己记住刚才失败的是哪个文件、哪一枚模型。

### 用户从哪个入口交给 AI

模型管理页 `/admin/ai-models` 的列表错误条与连通测试失败区；订单详情页 `/orders/[id]` 的加载失败区；工作区文件区 `/workspace/[id]` 的上传失败提示下方。三处都是页内 `AiDiagnosisCard`，诊断就绪后出现「执行修复计划」按钮，写步先弹一次汇总确认。

### 空态与错误态能否交给 AI

能，并且这次补的是原先的三个死胡同：模型列表加载失败此前没有任何 AI 入口，订单详情失败只有一行红字，上传失败只有诊断没有可执行下一步。现在三处都能给出原因与可串动作；工作区上传失败还保留了失败文件名，计划文案直接写「重新上传『xxx.png』」，不需要用户重新选文件。

### 后端能力是否可被智能体调用

沿用既有可编排能力，没有新造私有链路：模型清单 `GET /api/admin/ai-model-config`、治理体检 `GET /api/admin/ai-model-config/health`、连通测试 `POST /api/admin/ai-model-config/:id/test`、订单详情 `GET /api/orders/:id`、支付对账 `GET /api/payments/wechat/status/:outTradeNo`、文件上传 `POST /api/workspace/projects/:projectId/files`、文件删除 `DELETE /api/workspace/files/:fileId`。这些能力都已在后端路由与 ITCP 工具面内，计划只做客户端编排，不新增绕过审批的后门。

### 上下文是否贯通

贯通。三条计划都带渠道、错误码、错误原文与发生时刻；上传计划额外带失败文件名，订单计划带订单号（路由参数即 orderNo，与 `/api/orders/:id` 和支付对账接口同源），模型计划带被测模型 id 与名称。写步执行结果逐步回显（pending/running/done/failed/rolled-back/rollback-failed），失败步 id 保留在回执里。

## RN/小程序第二消费点（2026-12-06 续修）

- 入口：共享屏 `AiWorkspaceProjectScreen` 的文件区上传失败提示下方，经 `uploadExtra` 插槽渲染 `AiPlanCard`；小程序 `pkg-user/ai-workspace-project` 直渲同一 RN 壳，因此两端同时获得该入口。
- 计划内容：`buildWorkspaceUploadRetryPlan`（`packages/app/src/features/ai-workspace/upload-retry-plan.ts`）串「重载文件列表（只读）→ 重新上传失败文件（写入）→ 刷新文件列表（只读）」；写步成功记录新文件 id，后续刷新失败按 id 删除回滚；写失败不进入刷新步。
- 真机证据（模拟器 `emulator-5554`，debug 1.29.1，登录测试账号）：上传 26MB 文件触发失败 → 卡片出现「上传失败修复计划 / 重新上传『big26.bin』」（`.ihui-agent/tmp/rn50.png`）；点「执行修复计划」弹出确认「将依次执行 1 个写入步骤，失败会自动回滚」（`rn54.png`）；确认后第 1 步打勾、第 2 步标红、回执「已回滚，未留下半截文件」（`rn56.png`）。超限文件在重传时必然再失败，因此真机走的是失败回滚分支；成功分支由单测钉住。
- 自动化：`packages/app` 新增 7 条用例全过（计划执行语义 4 条 + 共享屏插槽 3 条）；`pnpm turbo typecheck --filter=@ihui/mobile-rn`、`--filter=@ihui/miniapp-taro` 通过；`check-i18n-parity.mjs` 全端键集一致。
- 提交：`5170eb9e9`（词条 18 文件）+ `6ed3b2a56`（RN 壳、共享屏、纯函数、桶导出、测试 7 文件），两枚均已在 origin/main 与 gitee/main 历史内。

## 台账复核

- O37/O38 在 HEAD 面已按结项删除（`node scripts/plan-tasks.mjs --open` 现读 HEAD 面只剩 G-71）；工作树里又被回挂的两行属未提交残留，本轮按 HEAD 状态清掉，不新增“已勾”占位。
- O37 验收面复核：五语 `aiAssist` 31 键一致、失败页组件单测在册、回调失败真实链路见 12-05 隔离栈记录。
- O38 验收面复核：门 337 全量档未覆盖 0；12-05 隔离栈 7 张截图在位。

## 后续工作

- ~~RN 与小程序的 `AiPlanCard` 暂无第二个端上真实场景~~ → 已完成：工作区上传失败三步修复计划已接到共享屏，小程序同壳继承，真机截图与提交见上节。
- ~~1.29.0 发版与真机三张截图~~ → 已由并发会话发版到 1.29.1（`deploy/server-root/downloads/mobile/ihui-ai-1.29.1.apk`），本轮真机截图即跑在 1.29.1 debug 包上。
- ~~共享 dev 复跑 ① 的失败属路由布局差异，待隔离栈重建后按 12-05 同口径复跑六面~~ → 已完成：重建隔离库结构后开发口径 `9 passed (52.4s)`、生产构建口径 `9 passed (26.5s)`，7 张截图刷新。
- 走查发现的「工作区列表与项目详情不同源」已修复：`getWorkspaces` 旧实现按 `PageData.list` 解 `/api/workspace/projects`，而服务端实际返回 `{ projects }`，导致列表恒为空。现于端点层归一化为 `PageData.list`，列表卡去掉 projects 接口不存在的成员数/共享标记，只保留文件数；新增 2 条包络回归用例，`@ihui/api-client` 与 `@ihui/mobile-rn` 类型检查通过，提交 `b5a9d57f2`。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
