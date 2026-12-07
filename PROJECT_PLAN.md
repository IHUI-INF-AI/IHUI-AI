<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
## 任务
- [ ] O93 文档: 生成 2026-12-06 自治环全链路读数日报 docs/engineering/autonomy/2026-12-06.md:**直接 write_file 新建**(目录不存在会自动创建,禁止先 list_dir docs 或 state);只读三处:`guardian-pacemaker.heartbeat.json`、`mainline-sync.heartbeat.json`、`auto-evolve-ledger.jsonl` 末 5 条;最多 3 次读工具,随后必须动笔;报告写四节:守护者/主线/派发/未通过项,每节带读到的 ts 或 mtime;验收:文件存在、读数可回查、不碰业务代码。
## 号段租约登记区(取号器专用,千段租约制)
- [x] G-80 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=G-71~G-80(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] D92 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=D83~D92(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] O46 〔千段租约〕 本机=曹禹-669442d6 段=O37~O46(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] O97 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=O88~O97(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)〔同题原号 G-26〕
- [x] RP-28 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-19~RP-28(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] RP-10 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-1~RP-10(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [ ] O22 ITCP 导出面纳入 Python 工具：`scripts/itcp-export.mjs` 扫描面现只覆盖 `apps/cli/src/tools/*`，`protocol/itcp-registry.json` 127 枚全来自 TS 面，`apps/ai-service/app/tools/` 的 46 个工具 0 契约；等 46 条 permission 档逐条读实现定完再落，凭名字猜档会造"声明与实现不符"的假绿。
- [ ] O23 按 effectScope 分级审批：现 `requiresApproval=true` 仅 3 枚、`alwaysAsk` 仅 2 枚，`effectScope=workspace` 的 33 枚写档没有分级；等 O 族上一条的契约数据落地后按数据改判，不按目录猜。
- [ ] O24 `GET /api/tools` 与 ITCP 导出物对齐：两面字段不同源（前者读路由表、后者读 `protocol/itcp-registry.json`）；等前两条定档后一次对齐，避免对两遍。
- [ ] O25 AiDiagnosisCard 接进统一 ErrorBoundary：`apps/web` 976 个 `page.tsx` 现只 6 类接入面手接，新页面不会自动继承错误态 AI 接力；正解是挂在统一 ErrorBoundary 上让新页面默认继承，等该组件持有人确认挂载点（2026-12-03 立）。
- [ ] O59 修 `node_modules` 依赖链接缺失：`node_modules/.pnpm/vitest@4.1.10_*/node_modules/` 下只有 `vitest` 自身、依赖全缺，`std-env@4.2.0` 目录为空壳 ⇒ vitest 4.1.10 加载配置即报 `std-env does not provide an export named 'isAgent'`（顶层 hoist 到 3.10.0），全仓 vitest 起不来；补装被 `pnpm install --frozen-lockfile` 的 `EBADF symlink 'C:\IHUI-AI' -> 'D:\DevEnv\tools\pnpm\store\v11\projects\…'` 挡住（pnpm 11.18.0 跨盘 registerProject），出路 = store 迁到 C: 同盘或改 `package-import-method=copy` 后重装并复跑 `vitest run`（2026-12-03 立，当日实测两次失败）。
- [ ] O61 `@ihui/web` 12 条类型红阻塞全仓推送：pre-push 的 typecheck 腿因此失败，本地领先 origin 6 枚推不上去。归属三类——① master 系列 8 条（`masterSessionId` / `setMasterSessionId` / `emptyExtra`）：`MasterAssistantPanel.tsx`、`MasterChatPanel.tsx`、`MasterConversationArtifactsPanel.tsx` 已提交引用，但 `apps/web/src/stores/ai-panel.ts` 的字段改动只 staged 未提交（`git show :apps/web/src/stores/ai-panel.ts` 里也还没有该字段）；② `pool-auto-model.ts` 3 条：引用的 `fetchPoolChatModels` / `PoolChatModel` 在 `packages/api-client` 里根本不存在，后端 `GET /api/account-pool/models` 返回的 `UserPoolModelItem` 也没有该文件用到的 `category` 字段，契约未定；③ `PageClient.tsx:1042` 隐式 any + `TagsView.tsx:439/462`（后者在飞）。出路 = ①③ 由持有人补齐 store 字段与显式标注，② 先定 `PoolChatModel` 契约再补 endpoint，禁止按猜写（2026-12-03 立）。

- [ ] G-71 [dep-advisory] vm2 依赖安全通告(critical×29,CWE-669)可升至 >=3.11.7(登记@2026-12-05/dep-advisory-radar;证据:pnpm audit critical=27/high=54/moderate=45/low=10)

- [ ] O95 测试: 为 scripts/ticket-classes.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收:node scripts/ticket-classes.mjs.mjs --self-test 全绿且不联网。
- [x] ✅(2026-12-07/自治) O94 测试: 为 scripts/ticket-classes.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收:node scripts/ticket-classes.mjs.mjs --self-test 全绿且不联网。
- [ ] O39 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-2）后端能力 tool 化盘点:按「智能体怎么调用」清单化,暴露为 tool/API 并可被 agent 编排;验收:能力清单 + 至少 3 个 tool 契约与调用样例
- [ ] O40 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-3）登录成功后上下文延续:回调成功把草稿/待办带进工作台,避免重复输入;验收:草稿透传单测 + 手工复验
- [x] ✅(2026-12-07/自治) O41 （认领已释放@2026-12-03/stale-claim-strip#mx6x2lq2-4）「它让 AI 多做了什么」验收口径落地:把 AGENTS §0b 第 5 条变成检查清单,纳入交付报告模板;验收:模板文件 + 一条示例交付
- [ ] G-26 [dep-advisory] vm2 依赖安全通告(critical×29,CWE-669)可升至 >=3.11.7(登记@2026-12-06/dep-advisory-radar;证据:pnpm audit critical=27/high=54/moderate=45/low=10)〔同题原号 G-71〕
- [x] ✅(2026-12-07/三端一致性) 跨端一致性第三轮收尾：小程序死同名件 BottomActionBar 清零(组件族 13→12、已登记 283)、RN 深链生成物按 RootNavigator 真实指纹回正(242 屏+60 alias、0 未解析)、小程序采样参数由死代码接活(入口/请求带参/按会话持久化/设为全局默认)、InputArea 字号 18vs14 与桌面 IDE 面板裁决落表；提交 cf4657ac4e744c621c71d32510705ea8d0be49b9；2026-12-07 第四轮补记：InputArea 第19档(minWidth:84)按平台差登记，check-cross-end-ui-parity 复跑 over=0/exit 0；H5 底部导航 390×844 实测 5 项、y=794/h=50，截图 mini-shots-after/h5-tabbar-390x844.png；提交 b8f1887d5f263b25847fea5d27d0f1e0db8cf4ef
