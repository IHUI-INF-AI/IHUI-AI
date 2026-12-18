<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 后台 3 条单条处置页原生化 + 系统浏览器打开自有 Web 页补登录态

- 日期：2026-12-16
- 任务：李总提问「RN 端现在还有哪些页没有原生屏、还在用 Web 端内嵌页、这些应不应该做原生屏」后授权按最优建议执行到穷尽
- 变更范围：`apps/mobile-rn/src/components/AdminActionDetail.tsx`（新建，需求审核 / 需求广场 / 退款三条单条处置面板）、`apps/mobile-rn/src/screens/AdminConsoleScreen.tsx`（列表点行进处置面板 + 深链自动打开单条）、`apps/mobile-rn/src/screens/admin-pages.generated.ts`（3 条详情页从桌面专属移入可承载表）、`apps/mobile-rn/src/lib/open-web-sso.ts`（新建，系统浏览器打开自有 Web 页前换 SSO 一次性码）、15 个端壳屏迁到该助手、`scripts/data/web-rn-screen-map.jsonl`（3 条改判 aligned、7 条 excluded 理由写实）、`packages/shared/src/data/site-coverage/index.ts` 与 `apps/mobile-rn/tests/gen-apps-native.test.ts`（读数同步为 849 / 795 / 54）、`scripts/data/cross-end-*` 与 `apps/mobile-rn/src/navigation/linking.screens.generated.ts`（契约重生成）
- 是否新增用户可见页面或功能：否（不新增路由；在既有管理后台「全部页面」列表里补 3 类单条处置面板；系统浏览器入口登录态修复）

## 取证结论（RN 是否还有内嵌 Web 页）

- 业务页 WebView 门户为 0：`WebViewScreen` 唯一消费方是远控屏 `RemoteControlScreen`（固定加载 `/remote?device=…`，12-15 李总拍板的唯一 WebView 例外）；直接使用 `react-native-webview` 只允许 `WebViewScreen` / `LoginScreen`（运营商一键登录 H5）/ `ArtifactPreviewScreen`（HTML 产物沙箱）/ `LiveVideoWebView`（直播四路），由 `webview-portal.test.ts` 锁定。
- 台账原 57 条 `excluded` 逐条复核：12 条第三方登录回调/SSO 跳转终点、1 条 `(root)` SEO 壳、1 条 `admin/unauthorized` 权限跳板、3 条画布/编辑器、2 条桌面浮窗、1 条 `company-float`、1 条 `remote` 远控、24 条 admin 配置/审计台、10 条 admin 单条详情页、2 条 gen-ui 画布。
- 10 条 admin 单条详情页按「手机外出时是否真会点通过/驳回/退款」分为两类：`admin/demand-audit/[id]`（需求审核：通过/驳回+原因）、`admin/demand-square/[id]`（需求广场：通过/驳回/上下架/删除）、`admin/refund/[id]`（退款详情：通过/驳回+金额）3 条做成原生轻量处置面板；其余 7 条（`admin/crew/[id]`、`admin/edu/exam/questions/[type]`、`admin/edu/student/detail`、`admin/edu/teacher/detail`、`admin/gen/[specId]`、`admin/saas/[slug]`、`admin/saas/[slug]/backups`）保持桌面专属并在台账写明具体理由。
- 系统浏览器入口：原 11 处 `openExternal(WEB_BASE_URL…)` 在系统浏览器里没有 App 的 Web 会话 Cookie，遇到登录门（如 `/settings/connected-accounts`）会停在登录墙；本轮统一改走 `openWebWithSso`（先取 `/api/auth/sso/code` 30 秒一次性码，改开 `/sso/mobile-auth?sso_code=…&redirect=<原地址>` 由 Web 侧换 Cookie 后跳回原页；失败或非自有同源地址直开原地址）。

## 验证证据

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 795 / 795 去重`、`excluded 54（逐条）+ 段级 0`、`账本 verified 795 · pending 0 · gap 0 · residual 0`、`门户承载 0`、`未映射 0`、`入口级缺口 0`
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=849 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-cross-end-route-contract.mjs` → `Web 路由 849 = rn-only 534 + mini-native 236 + web-only 54 + mini-native-own 15 + mini-native-direct 10`、`真缺口 0`、`rn-only 复核 139/139 屏已裁决，0 屏待审`、`PASS`
- `node scripts/generate-rn-linking.mjs --check` → 通过（重生成后含 3 条详情页深链 `admin/demand-audit/:id` 等，`795/795 行 → 333 屏 + 461 alias`）
- `pnpm --filter @ihui/mobile-rn exec vitest run tests/gen-apps-native.test.ts src/lib/__tests__/webview-portal.test.ts src/lib/__tests__/admin-page-key.test.ts src/lib/__tests__/admin-error-remedy.test.ts` → 4 个文件共 138 passed
- `npx tsc --noEmit -p apps/mobile-rn/tsconfig.json` → 0 错误
- `node scripts/check-rn-ui-single-source.mjs --worktree` → R1–R31 全 0、`✅ 无新增`
- `node scripts/check-rn-surface-layers.mjs` → `通过:0 处违规（1304 个文件）`
- `node scripts/check-watermark-coverage.mjs --worktree` → exit=0（新文件已带项目水印头）

## 三条处置面板与 Web 同源端点

- `demand-audit/[id]`：`GET /api/admin/examine?page=1&pageSize=100` 按 id 取行；`PUT /api/admin/examine/:id/pass`；`PUT /api/admin/examine/:id/reject`（body `{reason}`，必填）。
- `demand-square/[id]`：`GET /api/admin/demand-square/:id` 取 `{demand}`；`POST /api/admin/demand-square/:id/review`（`{action:'approve'}` / `{action:'reject',reason}`）；`PUT /api/admin/demand-square/:id/status`（`{status:'offline'|'approved'}`）；`DELETE /api/admin/demand-square/:id`（两步确认）。
- `refund/[id]`：`GET /api/admin/refunds/:id` 取 `{refund, order, auditRecords}`；`POST /api/refunds/:id/audit`（`{action:'approve'|'reject', reason?}`）。

## AI 增量

### 它让 AI 多做了什么

管理员在手机上就能直接说「把那条待审核的需求通过」「驳回这条退款并写原因」，智能体走原生 `AdminActionDetail` 的同一批管理接口完成处置，不再只能提示「请到桌面端处理」；同时，App 用系统浏览器打开「互联账号绑定」「公司详情」等页面时自动带上 SSO 一次性码换会话，不再卡在登录墙，AI 给出的网页入口真正能打开。

### 用户从哪个入口交给 AI

App → 管理后台（`AdminConsoleScreen`）→「全部页面」→「需求审核 / 需求广场 / 退款审核管理」→ 列表点任意一行（或深链 `ihui://admin/demand-audit/<id>` 等直达）→ 进入原生处置面板点通过/驳回/上下架/删除；系统浏览器入口则仍在原屏的按钮上，调用无感。

### 空态与错误态能否交给 AI

能：处置面板对加载中、取不到单条（「未找到该审核记录（可能已被删除）」/「未找到该需求」/「未找到该退款记录」）、接口错误均给出可读中文并带「重试」/「返回列表」按钮；驳回未填原因当场提示「驳回必须填写原因」；列表为空的页走既有空态文案，不出现只有说明没有出路的死胡同。

### 后端能力是否可被智能体调用

是：三条面板消费的 `/api/admin/examine*`、`/api/admin/demand-square*`、`/api/refunds/:id/audit` 与 Web 详情页逐项同源，均为标准管理 API，可被智能体经既有 API 通道调用；`/api/auth/sso/code` 与 `/sso/mobile-auth` 同为既有接口，本轮只做原生调用方接入。

### 上下文是否贯通

贯通：台账行登记了 web 路由、rn 承载屏、`AdminConsoleScreen+AdminActionDetail` 取数证据与 Web 对照页；深链进入时 `resolveAdminPageKey` 归一到 `demand-audit/[id]` 并由 `actionDetailFromPath` 取出真实 id 直接打开面板；系统浏览器统一经 `openWebWithSso` 保留原地址作 `redirect`，登录后回到原页不丢上下文。

## 后续工作

- 其余 7 条 admin 详情页（运维日志流、题库编辑、学员/教师只读档案、动态 spec、租户运维与备份）保持桌面专属，理由已写入台账，复核期 2027-06-30。
- 12 条第三方登录回调/SSO 终点、SEO 壳、权限跳板、画布编辑器、桌面浮窗、`company-float` 与唯一 WebView 例外 `remote` 维持现状，不再造原生屏。
- 远控画面仍由 `RemoteControlScreen → WebViewScreen(fixedUrl)` 承载，是李总 2026-12-15 拍板的唯一 WebView 例外。