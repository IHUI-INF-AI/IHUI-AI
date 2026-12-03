<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
## 任务
- [x] O3 （完成@2026-12-03/李总-主会话）Forge 研发流水线三件套：新增每 Bot 独立工作区、常驻团队会话、六阶段研发流水线（计划→设计→实现→测试→审查→合并），闸门 fail-closed、打回上限与交付率指标；API `/api/forge`、`/api/agent-teams`、`/api/agent-workspaces` 与 Web `/forge` 页面；平台独占：本轮仅 Web 增页面与导航，桌面/移动端复用同一 API 契约，不增平行端实现。依据：对标 Qoder QBot+Forge，零成本复用单机沙箱多工作区（不建 VM、不引 Docker）。验证：8 条能力测试 + 120 条回归全绿，ruff/mypy 通过；Web 页面定向 tsc 通过，真实 HTTP 与真实浏览器全流程验收通过。
- [ ] O37 （进行中@2026-12-03/Qoder-主会话）（认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-0）失败页页内 AI 诊断:新增匿名诊断端点(错误码+渠道+时间→原因与下一步),已登录自动发起、未登录登录后续接;验收:五语文案 + 失败页单测 + 真实回调复现
- [ ] O38 （进行中@2026-12-03/Qoder-主会话）（认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-1）全站空态/错误态 AI 接力:登录、上传、支付、搜索、列表空态逐页接入「交给 AI」,统一 aiAssist 组件与上下文契约(错误原文/渠道/时间);验收:逐页截图 + 组件单测
- [ ] O39 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-2）后端能力 tool 化盘点:按「智能体怎么调用」清单化,暴露为 tool/API 并可被 agent 编排;验收:能力清单 + 至少 3 个 tool 契约与调用样例
- [ ] O40 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-3）登录成功后上下文延续:回调成功把草稿/待办带进工作台,避免重复输入;验收:草稿透传单测 + 手工复验
- [ ] O41 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-4）「它让 AI 多做了什么」验收口径落地:把 AGENTS §0b 第 5 条变成检查清单,纳入交付报告模板;验收:模板文件 + 一条示例交付
- [ ] R8 真实 Browser Hub 会话回归：真实登录态下收起/展开、收起态关闭重开，并在新生产安装包与线上 web 上复验
## 号段租约登记区(取号器专用,千段租约制)
- [x] O46 〔千段租约〕 本机=曹禹-669442d6 段=O37~O46(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] O97 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=O88~O97(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)〔同题原号 G-26〕
- [x] RP-28 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-19~RP-28(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] RP-10 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-1~RP-10(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [ ] （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-5） R8 真实 Browser Hub 会话回归：真实登录态下收起/展开、收起态关闭重开，并在新生产安装包与线上 web 上复验；复验入口：`scripts/guardian-runner.mjs`，回归目标：`apps/ai-service/app/services/browser_hub.py`
- [x] ✅(2026-12-04/自治) O91 文档: 生成 2026-12-04 自治环全链路读数日报 docs/engineering/autonomy/2026-12-04.md:第一步立即 write_file 写入四节骨架(守护者/主线/派发/未通过项,读数先写待读);随后最多读三处绝对路径 D:\IHUI-AI\.ihui-agent\state\guardian-pacemaker.heartbeat.json、D:\IHUI-AI\.ihui-agent\state\mainline-sync.heartbeat.json、D:\IHUI-AI\.ihui-agent\state\auto-evolve-ledger.jsonl 末5条;再用 edit_file 把读数填进四节;禁止读 C:\Users\... 或 ~/.ihui-agent,禁止读 immutable-guard,禁止 list_dir;验收:文件存在、四节带 ts/mtime、不碰业务代码。
- [ ] O22 ITCP 导出面纳入 Python 工具：`scripts/itcp-export.mjs` 扫描面现只覆盖 `apps/cli/src/tools/*`，`protocol/itcp-registry.json` 127 枚全来自 TS 面，`apps/ai-service/app/tools/` 的 46 个工具 0 契约；等 46 条 permission 档逐条读实现定完再落，凭名字猜档会造"声明与实现不符"的假绿。
- [ ] O23 按 effectScope 分级审批：现 `requiresApproval=true` 仅 3 枚、`alwaysAsk` 仅 2 枚，`effectScope=workspace` 的 33 枚写档没有分级；等 O 族上一条的契约数据落地后按数据改判，不按目录猜。
- [ ] O24 `GET /api/tools` 与 ITCP 导出物对齐：两面字段不同源（前者读路由表、后者读 `protocol/itcp-registry.json`）；等前两条定档后一次对齐，避免对两遍。
- [ ] O25 AiDiagnosisCard 接进统一 ErrorBoundary：`apps/web` 976 个 `page.tsx` 现只 6 类接入面手接，新页面不会自动继承错误态 AI 接力；正解是挂在统一 ErrorBoundary 上让新页面默认继承，等该组件持有人确认挂载点（2026-12-03 立）。
- [ ] O26 ai-assist 六面端到端复跑：`apps/web/e2e/ai-assist-surfaces.spec.ts` 已存在但 2026-12-03 本轮只跑了 11 例单测、e2e 未跑；等真实浏览器环境空窗（本机浏览器会被并发会话占用）。
- [ ] O59 修 `node_modules` 依赖链接缺失：`node_modules/.pnpm/vitest@4.1.10_*/node_modules/` 下只有 `vitest` 自身、依赖全缺，`std-env@4.2.0` 目录为空壳 ⇒ vitest 4.1.10 加载配置即报 `std-env does not provide an export named 'isAgent'`（顶层 hoist 到 3.10.0），全仓 vitest 起不来；补装被 `pnpm install --frozen-lockfile` 的 `EBADF symlink 'C:\IHUI-AI' -> 'D:\DevEnv\tools\pnpm\store\v11\projects\…'` 挡住（pnpm 11.18.0 跨盘 registerProject），出路 = store 迁到 C: 同盘或改 `package-import-method=copy` 后重装并复跑 `vitest run`（2026-12-03 立，当日实测两次失败）。
- [ ] O61 `@ihui/web` 12 条类型红阻塞全仓推送：pre-push 的 typecheck 腿因此失败，本地领先 origin 6 枚推不上去。归属三类——① master 系列 8 条（`masterSessionId` / `setMasterSessionId` / `emptyExtra`）：`MasterAssistantPanel.tsx`、`MasterChatPanel.tsx`、`MasterConversationArtifactsPanel.tsx` 已提交引用，但 `apps/web/src/stores/ai-panel.ts` 的字段改动只 staged 未提交（`git show :apps/web/src/stores/ai-panel.ts` 里也还没有该字段）；② `pool-auto-model.ts` 3 条：引用的 `fetchPoolChatModels` / `PoolChatModel` 在 `packages/api-client` 里根本不存在，后端 `GET /api/account-pool/models` 返回的 `UserPoolModelItem` 也没有该文件用到的 `category` 字段，契约未定；③ `PageClient.tsx:1042` 隐式 any + `TagsView.tsx:439/462`（后者在飞）。出路 = ①③ 由持有人补齐 store 字段与显式标注，② 先定 `PoolChatModel` 契约再补 endpoint，禁止按猜写（2026-12-03 立）。
