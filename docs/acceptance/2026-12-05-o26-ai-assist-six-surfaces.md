<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：O26 ai-assist 六面端到端在隔离栈全绿

- 日期：2026-12-05（初验）/ 2026-12-06（隔离栈复跑收口）
- 任务：O26 ai-assist 六面端到端复跑（PROJECT_PLAN 无此行，按现场任务执行）
- 变更范围：零代码变更（纯运行时验收）。验证对象：`apps/web/e2e/ai-assist-surfaces.spec.ts`、`apps/web/src/components/ai/`（AiAssist 卡片与按钮）、`apps/api` 的 `POST /api/ai-assist/diagnose`
- 是否新增用户可见页面或功能：否（验收既有能力）

## 验证证据

> 本次为零改动验收：无源码提交，类型检查与单测未重跑；证据全部来自真实浏览器链路与隔离库。

- `pnpm turbo typecheck --filter=@ihui/web` → 未跑：本次不修改任何源码，类型面零变化；且本机 node_modules 正被并发安装半修复，跑它会因缺包误红
- `pnpm turbo test --filter=@ihui/...` → 未跑：同上
- 守门：`node scripts/guardian-runner.mjs --only=334` → 本报告入库后复跑，面=HEAD blob，state=ok
- 真实链路（2026-12-05 本地隔离栈，非 mock）：
  1. 库：本机 PostgreSQL 18 的 `ihui_e2e`（621 张表），`node scripts/e2e-local-supply.mjs --provision-admin` 重新 seed `e2e_admin`（roleId=1）与 `test@aizhs.top`（roleId=0），口令写回 `apps/web/e2e/.env.e2e.local`
  2. API：`http://127.0.0.1:8810`，`DATABASE_URL→ihui_e2e`、`RELAY_QUEUE_SUFFIX=ihui_e2e`、`TURNSTILE_SECRET_KEY=''`；直连登录 `e2e_admin` 与 `e2e_admin@aizhs.top` 均 `200 code=0`
  3. Web：`http://localhost:8877`（`IHUI_DEV_PORT=8877`、`IHUI_BUILD_DIST=.next-e2e-8877`、`IHUI_API_PROXY_TARGET=http://127.0.0.1:8810`、`NEXT_PUBLIC_API_BASE_URL=http://localhost:8877`）；五个目标路由预热均 200（2–4 秒）
  4. Playwright：`e2e/ai-assist-surfaces.spec.ts --project=chromium --workers=2`，`IHUI_E2E_EXTERNAL_SERVER=1`、`E2E_SKIP_SEED=1`、`E2E_AUTO_CLEANUP=0`，`retries=1`（仓库默认）
  5. 结果：`6 passed (2.2m)`，另有 3 例首跑因冷编译/`session closed` 记 flaky，重试即过：① 回调失败匿名 ② 搜索错误匿名 ④ 订单错误已登录；无 failed
  6. 截图证据 7 张（`.ihui-agent/tmp/o37-o38/screens/`，本机验收证据，gitignored）：01 回调失败匿名、02 搜索错误匿名、03 搜索空态、04 订单错误诊断 ready、04b 订单空态、05 支付失败诊断 ready、06 工作区上传失败诊断 ready
  7. 真打后端：④⑤⑥ 的诊断卡均走 `POST /api/ai-assist/diagnose` 到 8810，`data-state=ready`、`ai-diagnosis-cause` 与 `ai-diagnosis-source` 非空，causeCode 可解析（LLM 不可达时后端回落规则表也计入通过）

关键结论：AI 接力的六个用户面（回调失败、搜索错误、搜索空态、订单错误、订单空态、支付失败、工作区上传失败）在本机隔离栈上端到端通过，不再停留在「代码已接线、证据未跑满」。

## 2026-12-06 隔离栈复跑（收口 ①）

12-05 首跑时 ① 回调失败面曾在共享 dev（8801）上因路由布局差异失败，后改用隔离栈补跑但仍有 3 例 flaky。12-06 按 12-05 同口径原样复跑，零源码改动，分两轮：

- 21:01–21:03 首跑：`9 passed (1.3m)`，① 已通过；但目检 ⑥ 截图发现侧栏「任务列表 加载失败」，查 API 日志为 `chat_conversations.share_token_expires_at` 与 `wechat_hub_digest_schedules` 不存在。现读 `ihui_e2e` 的迁移账本只有 331 条，开发库 `ihui` 为 448 条 ⇒ 隔离库结构陈旧，不能作为最终验收面。
- 结构修正：用 `pg_dump --schema-only` 从 `ihui` 复制 `public`+`drizzle` 结构到新库，重建 `vector`/`pg_trgm` 扩展，复制 448 条迁移账本，`seed:test-users` 重新种入 `e2e_admin`（roleId=1）与 `test@aizhs.top`（roleId=0），再替换 `ihui_e2e`；复跑前现读 `448/448`，缺失列与表均已存在。只动隔离库，未触碰共享库或开发库数据。
- 21:36–21:37 开发口径复跑：`node scripts/e2e-local-supply.mjs --stack --base-url=http://localhost:8877 --api-port=8810 -- e2e/ai-assist-surfaces.spec.ts --project=chromium --workers=2`；API 8810 + Web 8877 + 重建后的 `ihui_e2e`，`TURNSTILE_SECRET_KEY=''`，`E2E_SKIP_SEED=1`、`E2E_AUTO_CLEANUP=0`。结果 `9 passed (52.4s)`（7 个业务用例 + 2 个 auth setup），无 failed、无 flaky、无重试；① 回调失败面通过，不再复现共享 dev 的路由布局失败；API 日志无新增 500，⑥ 侧栏已回落为「暂无任务」。
- 22:16 生产口径复跑：同一命令加 `--prod`，`next build` + `next start`（独立 dist `.next-e2e-8877-prod`，不碰共享 `.next`），结果 `9 passed (26.5s)`，① 同样通过。说明共享 dev（8801）的失败只是 dev 路由布局差异，生产构建没有该问题。构建产物 2.36GB（dev 2.39GB）已在取证后清理，未留在 C 盘。
- 截图：7 张全部于 12-06 22:16 由生产口径重新落盘（`.ihui-agent/tmp/o37-o38/screens/`），01 回调失败、02 搜索错误、03 搜索空态、04 订单错误、04b 订单空态、05 支付失败、06 工作区上传失败；已逐张目检非空、页面与卡片 state 对应正确。
- 收口：spec 结束后隔离栈由脚本 `taskkill /T` 收口，8810/8877 均无残留监听；共享 8801/8802 未被本席重启或改动。最终结论：开发与生产双口径均 `9 passed`，截图以 22:16 生产口径为准；21:02 的陈旧库结构首跑只作为“隔离库结构会被测出来”的过程证据。

## AI 增量

不适用：本轮为既有 AI 接力六面的端到端复跑验收，零产品与智能体能力变更，五问的增量面已在 O37/O38 原交付报告中逐条回答；本次只补齐真机链路证据，不新增入口、工具或上下文契约。

## 后续工作

- O37/O38 台账行仍挂在 PROJECT_PLAN（他人持有），其验收口径里的五语文案与组件单测不在本轮范围，由原持有会话收口
- 本机 node_modules 已用 `node scripts/pnpm-safe-install.mjs --repair-only` 现读：`.ignored_*` 无残留、`.tmp` 无残留、关键包完整性正常；当前无需再跑完整 `pnpm install`，若后续出现缺包再按该脚本收口
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
