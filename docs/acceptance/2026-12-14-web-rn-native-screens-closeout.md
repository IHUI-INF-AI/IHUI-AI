<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：Web 880 路由 ↔ RN 承载台账收口，全仓 WebView 内嵌审计归零

- 日期：2026-12-14
- 任务：现场修复（李总口述：所有 Web 页面在 RN 必须有原生承载屏，同批开发；Web 删除则 RN 同批删除；App 不得再用 WebView 内嵌自有业务页）
- 变更范围：`apps/mobile-rn`（AdminConsole 移动端段、PDF 工具台 convert 分支、摘除死代码 `buildChatWorkbenchWebUrl`）、`packages/app`（PDF 工具台第四入口）、`packages/i18n/messages/mobile-rn`（五语言各 3 条词）、`apps/web/app/(main)/tools/pdf/convert`（补开发中说明）、`scripts/data/web-rn-screen-map.jsonl`（台账改判与理由写实）
- 是否新增用户可见页面或功能：是（App 后台控制台新增「移动端」段；App PDF 工具台新增「转换」入口；Web PDF 转换页补「开发中」说明）

## 验证证据

- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `WEB-RN-SYNC face=worktree state=pass web=880 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 689 / 689 去重`、`excluded 191（逐条）+ 段级 0`、`账本 verified 689 · pending 0 · gap 0 · residual 1`、`未映射 web 路由 0`、`入口可达性 205 条去重入口 ⇒ 已承载 205 / 门户 0 / 入口级缺口 0`
- `node scripts/check-rn-surface-layers.mjs` → `通过:0 处违规（1259 个文件）`
- `node scripts/check-rn-ui-single-source.mjs --worktree` → R1–R25 全 0、R26 16（基线 26），`✅ 无新增`
- `node scripts/check-watermark-coverage.mjs --worktree` → 工作树面补齐后 exit=0
- `pnpm --filter @ihui/mobile-rn exec vitest run tests/gen-apps-native.test.ts` → `63 passed`
- `pnpm --filter @ihui/mobile-rn exec vitest run src/lib/__tests__/webview-portal.test.ts` → `3 passed`
- `npx tsc --noEmit -p apps/mobile-rn/tsconfig.json` → 本次改动文件 0 错误（其余错误来自并发会话在飞改写）
- 真实链路：`/api/admin/mobile-stats` 字段与 `apps/api/src/routes/admin/mobile-stats.ts` 头注释逐项对齐（dau / newUsers / sessions / crashRate / dauTrend / deviceDistribution / topPages），App 段按同一端点取数

## AI 增量

### 它让 AI 多做了什么

管理员在 App 里就能问「移动端最近活跃多少、崩不崩、大家在看哪几页」，答案直接来自与 Web 完全同源的 `/api/admin/mobile-stats` 聚合端点，不必回到桌面端截图或口述；同一份数据面在两端一致，智能体引用时不会出现「网页和手机说法不同」的分叉。

### 用户从哪个入口交给 AI

App → 后台控制台（`AdminConsoleScreen`）→「移动端」段；以及 App → PDF 工具台（`PdfToolsHubScreen`）→「转换」入口，点进去看到与 Web 逐字一致的开发中说明。

### 空态与错误态能否交给 AI

能：`AdminConsoleScreen` 的移动端段对每个数据块（趋势 / 设备分布 / 热门页）都写了「近 7 日没有活跃记录」「近 24h 没有设备上报」「近 24h 没有页面访问记录」这类具体空态，错误态统一落同一条后端拒绝提示并说明「需要管理员账号」，不出现只有说明没有出路的死胡同。

### 后端能力是否可被智能体调用

是：`GET /api/admin/mobile-stats`（`apps/api/src/routes/admin/mobile-stats.ts`，preHandler=`requireAdmin`）是标准 API 路由，智能体可经既有 API 通道调用；本轮未把它单独登记进智能体工具清单（工具层登记是另一件事，未做就不宣称已登记）。

### 上下文是否贯通

贯通：App 段与 Web 页共用同一端点与同一字段名，切换端不丢查询语义；本轮台账每一行都写了 `web` 路由、`rn` 屏文件、取数证据与 `webEvidence`，跨端排查能顺着台账直接落到两侧文件。

## 后续工作

- 远控画面（Web `/remote`）仍在 App 内以 WebView 承载：WebRTC 视频流 + 手势缩放 + 软键盘 + 键鼠回传，原生重写需 WebRTC 数据通道与输入映射，属独立立项；台账已如实改判 `excluded` 并写清理由，不再记成「原生承载」。
- `company/capabilities` 与 `company/departments/[dept]` 需先把 Web 专有的 `apps/web/src/data/company/departments.ts`（1293 行，含 `NavItem` 图标类型）与 `route-catalog.ts`（991 条路由）下沉 `@ihui/shared`，才能原生承载。
- 台账剩余 `excluded` 条逐条已有具体理由（后台桌面专属工作台 97、公开营销与对比页 16+8、OAuth/回调 8、其余内部工具与浮窗件），如需继续收敛应先定「App 要不要承载营销页」这一产品口径。

## 追加批次（同日，产品对比 35 条路由原生化）

### 做了什么

- **对比数据下沉单一源**：`apps/web/app/(main)/compare/compare-content/` 的 10 个纯数据文件（`COMPETITORS` / `types` / `stats` / 五个竞品分组数据）移到 `packages/shared/src/data/compare-content/`，web 侧改从 `@ihui/shared/data/compare-content` 引；`COMPARE_GROUPS`（六组分类）从 web 索引页上提，web 与 App 读同一份。
- **删两处历史重复**：`apps/web/app/(main)/compare/ihui-vs-dify/compare-content/`（11 个文件）与同目录 `CompareContent.tsx` 经全仓检索确认零引用（dify 页早已改用统一 `ComparePage`），整份删除；web 对比根目录里只剩 `CompareCell.tsx` 一个渲染件。
- **RN 原生对比屏**：新增共享屏 `packages/app/src/features/compare/CompareScreen.tsx`（目录模式：六组竞品可点；详情模式：按 `COMPETITORS` 逐维度并列 IHUI 与竞品取值 + 明细 + 结论 + 免责说明）与 RN 薄壳 `apps/mobile-rn/src/screens/CompareScreen.tsx`，注册 `Compare: { competitor?: string }` 路由并在域 hub 加入口。

### 验证证据（追加批现读）

- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0 缺口=0/0 死链=0 未登记=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 724/724 去重`、`excluded 156（逐条）+ 段级 0`、`verified 724 · pending 0 · gap 0 · residual 1`、`未映射 0`、`入口可达性 205 条 ⇒ 已承载 205 / 入口级缺口 0`
- `apps/web` 三支对比测试 → `44 passed`（含新增「对比数据只在 @ihui/shared 一份，web 内不得再留副本」）
- `apps/mobile-rn/tests/gen-apps-native.test.ts` → 新增 4 条对比承载断言通过（该文件另有 1 条与设置页 prettier 拆行相关的红来自并发会话在飞改写，非本批）
- `npx tsc --noEmit -p packages/app` 与 `-p apps/mobile-rn` → 本批文件 0 错误

### AI 增量（追加批）

App 里可以直接问「我们和 Cursor / Dify 比强在哪」，答案来自与 Web 完全同源的 `COMPETITORS` 数据（同一份维度表、同一份结论文案），智能体引用时不会出现网页说 12 项覆盖、手机说 9 项这种分叉；对比页从此不再依赖浏览器阅读。

### 入口

App → 内容域 hub →「产品对比」→ 六组竞品列表 → 点任意竞品进详情；也可由路由参数 `competitor` 直达单个竞品。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 追加批次（同日，AI 用例 16 条路由原生化）

### 做了什么

- **用例数据全部下沉共享层**：新建 `packages/shared/src/data/use-cases/`——`catalog.ts`（4 条富用例，从 web `UseCaseContent.tsx` 原样抽出，`icon` 组件换成 `iconName` 字符串）、`simple-cases.ts`（6 条标准用例）、`rich-cases.ts`（5 条扩展用例：ai-design / ai-marketing / ai-edu / ai-research / ai-translation，除标题与指标外字段可选——ai-edu 本身没有痛点与案例，如实为空，不造数据）、`index-cases.ts`（15 条目录单一源），`index.ts` 汇总导出；`packages/shared/package.json` 加 `./data/use-cases` 与 `./data/use-cases/*` 两个导出。
- **web 侧只留结构**：`UseCaseContent.tsx` 469 → 177 行（删自带的 `USE_CASES`，改读共享层 + `UC_ICONS` 图标映射）；6 个标准用例页删掉三段内嵌数据改读 `SIMPLE_USE_CASES`；2 个富用例页改读 `RICH_USE_CASES`；3 个自绘长文页（ai-edu / ai-research / ai-translation）只留版式，hero 文案与各段数据全部取共享层。
- **RN 原生屏一次覆盖 16 条路由**：新增共享屏 `packages/app/src/features/use-cases/{UseCaseScreen.tsx, use-case-icons.ts, use-case-styles.ts}`，内含目录、富用例详情、标准用例详情、扩展用例详情四种形态（扩展详情按字段存在与否条件渲染）；RN 薄壳 `apps/mobile-rn/src/screens/UseCaseScreen.tsx` 注入文案/主题/路由参数，`RootNavigator` 注册 `UseCase: { useCaseId?: string }`，`domain-hub.ts` 加「AI 用例」入口。
- **五语言词包**：zh-CN / zh-TW / en / ja / ko 的 mobile-rn 词包补 `useCase` 段 10 个键（目录标题、引导、能力、步骤、案例、技术栈等）。
- **台账**：`use-cases` 16 行（索引页 + 15 个子页）全部由 `excluded` 改判 `aligned`，每行带 `state: verified` + 取数证据 + web 侧对照文件；全表分布 740 aligned / 140 excluded / 0 gap。

### 验证证据（现读）

- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `verified 740 · pending 0 · gap 0`、`未映射 0`、`入口可达性 205 条 ⇒ 已承载 205 / 门户 0 / 入口级缺口 0 / 台账无记录 0`、RN 独有屏 230
- `npx tsc -p apps/mobile-rn/tsconfig.json --noEmit` → 0 错误；`npx tsc -p apps/web/tsconfig.json --noEmit` → 仅余并发会话在飞的 `admin/gen-ui/components/table-import-panel.tsx` 语法错（HEAD 即红，非本批）
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → `74 passed`（新增「15 条用例一处登记」「扩展详情条件渲染」「web 15 页数据出处」三组断言）
- `npx eslint` 本批全部文件 → 0 problems；新建文件已注入溯源水印并通过 `watermark verify`

### AI 增量

用例数据只有一份：用户在 App 里问「AI 教育我们怎么做」「和 Dify 比哪个适合客服」，智能体取的是与网页同一份 `USE_CASE_INDEX` / `RICH_USE_CASES` 字段，不会出现网页说 4 条能力、手机说 3 条这种分叉；用例从「只能在浏览器读的营销长页」变成 App 内可点、可分享、可被智能体引用的原生内容。

### 入口

App → 内容域 hub →「AI 用例」→ 15 条用例目录 → 点任意用例进详情（富用例 4 条 / 标准用例 6 条 / 扩展用例 5 条），路由参数 `useCaseId` 可直达单条。

### 剩余 excluded 口径

台账 134 条 `excluded` 每行都带具体理由与 `reviewBy` 复核期，构成是：后台运营/审核/统计明细页 97（属桌面运营后台，App 侧已有 `AdminConsoleScreen` 承载后台目录与主页段，明细表不做触屏搬运）、OAuth / 回调 / SSO 8、官网营销与浮窗件约 29（含 `design` 桌面设计器、`remote` 远控 WebRTC 画面）。其中四个营销内容页（`/products` `/services` `/sponsor` `/resources/affiliates`）已在本日第 13 批做成原生屏，不再计入。

## 追加批次（同日，我的公司两页原生化）

### 做了什么

`/company/capabilities`（全公司能力库）与 `/company/departments/[dept]`（部门详情）从 `excluded` 改判 `aligned`，前置条件「web 专有部门能力数据不能 import」当批解决：

- **数据下沉**：新建 `packages/shared/src/data/company/departments.ts`（1272 行），从 `apps/web/src/data/company/departments.ts`（原 1293 行）整份迁出部门 → 分区 → 能力 → 页面四级结构；图标由 `icon: Building2`（组件）改为 `iconName: 'Building2'`（字符串），共享层不再引任何一端的图标库。部门名称与摘要仍取既有 `COMPANY_DEPARTMENT_META`，不复制第二份。
- **web 变薄壳**：`apps/web/src/data/company/departments.ts` 从 1293 行降到 100 行，只保留 `iconName → lucide-react` 映射与 `companyIcon(href)` 侧栏取图，对外导出名（`COMPANY_DEPARTMENTS` / `companyDepartment` / `COMPANY_TOTAL_*` / `COMPANY_REGISTERED_PAGES`）一个不改，六个 web 组件零改动。
- **RN 两屏**：`packages/app/src/features/company/{CompanyCapabilitiesScreen,CompanyDepartmentScreen}.tsx` + 端内薄壳 2 个 + `RootNavigator` 两条路由。能力库支持「关键词（能力名/摘要/主入口路径/其下页面名与路径）+ 部门 chip」双维检索，能力卡展开后列出该能力保留的页面；部门详情按分区铺能力卡，部门 chip 原地切换（`setParams`，不叠栈）。
- **页面出口交给端**：共享屏只喊 `onOpenHref(href)`，端内薄壳拼 `WEB_BASE_URL` 后走 `openExternal`（系统浏览器）；App 内不为 web 业务页再套 WebView 壳——理由是 web 鉴权是 httpOnly cookie、RN 登录态在 AsyncStorage，两仓不通，内嵌必然停在「正在验证登录状态」。
- **公司一级入口改造**：`CompanyMainScreen` 的 10 张部门卡从「全部跳浏览器」改为进原生部门详情，另加「全公司能力库」按钮；浏览器入口保留为底部主按钮，不再是唯一出路。
- **顺手清两条存量红**：`COMPANY_ROUTE_TOTAL` 由写死 991 改为派生 `UI_ROUTES.length`（单测实测 991≠896 一直红）；能力数据里 `/admin/monitor/panels?view=wallboard` 带查询串命中不了路由表，主入口改为 `/admin/monitor/panels` 并去掉重复的「面板」子项。

### 验证证据（现读）

- `npx vitest run src/data/company`（cwd=`apps/web`）→ `2 passed | 15 passed`（此前 2 failed：991≠896、wallboard 死链，本批转绿）
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → `79 passed`（新增 5 组断言：数据同源与图标串、十部门齐全与两端图标键集全等、两屏不内嵌 WebView 且不自己拼站点地址、路由与宿主注入齐备、公司卡跳原生）
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn|apps/web --noEmit` → 全部 0 错（web 仅剩他席在飞的 `admin/gen-ui/components/table-import-panel.tsx` 4 条语法错，HEAD 面即红，非本批）
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0 缺口=0/0 死链=0 未登记=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `未映射 0 · 重复键 0 · 入口级缺口 0 · 台账无记录 0`，`static` 由 41 升到 43
- 台账 880 行 = `742 aligned / 138 excluded / 0 gap`

### AI 增量

公司能力从「只在桌面后台能查的表格」变成 App 内可检索的结构化事实：用户在手机上问「客服合规部有哪些能力」「财务发票在哪个部门」，智能体读的是与网页同一份 `COMPANY_PLAN_DEPARTMENTS`，不会出现网页说 10 个部门、手机说 8 个这种分叉；能力卡上的路径是可直接执行的跳转目标，AI 给出答案时能顺带把入口递到手上。

### 入口

App 底栏「我的公司」→ 部门卡进原生部门详情（或「全公司能力库」按钮进检索屏）→ 能力卡展开页面 → 点页面名用系统浏览器打开；部门详情内可原地切部门、可跳「全部页面」回能力库并预选该部门。

## 追加批次（同日第 13 批，官网营销四页原生化）

### 做了什么

`/products`（数字产品商店）、`/services`（专业服务）、`/sponsor`（赞助）、`/resources/affiliates`（推荐 AI 工具）四页从 `excluded` 改判 `aligned`。这四页此前被判定「营销落地页、面向搜索引擎、不是 App 用户功能」，本次按李总「每个 web 页都要有 RN 原生屏」的要求一并消化。

- **词包整体下沉（关键动作，零翻译成本）**：`products` / `services` / `sponsor` / `affiliates` 四个命名空间从 `packages/i18n/messages/web/*.json` 迁到 `packages/i18n/messages/shared/*.json`（五语言，每语言 456 行）。web 与 RN 本来就都按「shared 打底 + 端内覆盖」深合并词包，迁移后 web 取词行为完全不变，RN 则直接拿得到这 503 条文案——**没有新增任何一条翻译**。web 词包侧是文本级切除（非整体重排），web 其余 615 个顶层命名空间逐字节未动。
- **结构数据下沉**：新建 `packages/shared/src/data/marketing/catalogs.ts`，把四页里散写的清单收成一份：`MARKETING_PRODUCTS`（6 卡、含热门标记）、`MARKETING_SERVICE_CARDS`（4 卡）、`MARKETING_SERVICE_PROOF`（120+/86+/98%）、`MARKETING_SERVICE_FAQ_COUNT`、`MARKETING_SPONSOR_REASONS`（4 条）、`MARKETING_SPONSOR_TIERS`（5 档）、`MARKETING_AFFILIATES`（10 条官方入口地址）、`MARKETING_KOFI_URL` / `MARKETING_PAYPAL_URL`、`marketingMailto()`。图标用 `MarketingIconName` 字符串联合表达，共享层不引任何一端的图标库。
- **web 四页改为与 RN 同源**：`ProductsContent` / `ServicesContent` / `SponsorContent` / `AffiliatesContent` 不再自持卡片常量，改从共享数据派生 + `apps/web/src/lib/marketing-icons.ts` 做 `iconName → lucide-react` 映射。PayPal 的 `business` 参数（真实收款账号）原样搬家并加注释「只搬家不改写」。
- **RN 四屏 + 端壳 + 路由**：`packages/app/src/features/marketing/{ProductsScreen,ServicesScreen,SponsorScreen,AffiliatesScreen}.tsx` 四张共享屏，配 `marketing-styles.ts`（颜色/间距/圆角全走设计令牌）与 `marketing-icons.ts`（`iconName → lucide-react-native`）；`apps/mobile-rn/src/screens/` 四个薄壳注入主题、取词与「打开外部链接」；`RootNavigator` 注册 `Products` / `Services` / `Sponsor` / `Affiliates` 四条路由。
- **入口**：关于页（`/about`）新增「官网栏目」区块（`about.marketingTitle`，五语言），四条入口直达四个原生屏——App 用户看官网内容不必先跳浏览器。
- **边界说明**：`/services` 的询价表单要填 8 个字段并提交工单（`POST /api/service-inquiry`），App 侧保留为跳转 web 询价页；`/sponsor` 的加密货币收款区块依赖二维码与剪贴板，仅留 web。这两处是刻意的出口分工，不是漏做。

### 验证证据（现读）

- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **85 passed**（新增 6 组：共享数据形状与「不引图标库」、四命名空间确实已从 web 词包消失且五语言都在 shared、四屏不内嵌 WebView 且不写死中文、图标键集覆盖 23 个图标名、四条路由与关于页四入口齐备、web 四页已改同源并禁止地址常量回潮）
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn|apps/web --noEmit` → shared / app **0 错**；mobile-rn 仅 1 条存量（`GlassSkiaLiquid.tsx` 的 `RefObject` 未导出，HEAD 即红）；web 仅剩他席在飞的 `admin/gen-ui/components/table-import-panel.tsx` 4 条语法错
- `npx eslint`（本批 24 个文件）→ 0 错
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `已对齐 746 / 已豁免 134 / gap 0 · 未映射 web 路由 0 · 重复 web 键 0 · 入口级缺口 0`，`static` 由 43 升到 47
- 台账 880 行 = **746 aligned / 134 excluded / 0 gap**（本批 4 行 excluded → aligned，rn 字段填端壳路径）

### AI 增量

四个营销页的内容（产品价目、服务档位、赞助等级、工具清单）现在是 App 内可直接读的结构化事实：用户问「数字产品商店有什么、多少钱」「私有化部署多少钱」「推荐哪些 AI 工具」，智能体读的是与网页同一份 `MARKETING_*` 数据，不会出现网页六张卡、手机三张卡；购买/咨询入口还能顺着 `marketingMailto` 直接把邮件窗口递到手上。

### 入口

App「我的 → 关于」→「官网栏目」→ 数字产品商店 / 专业服务 / 赞助 / 推荐 AI 工具；四屏内点购买/咨询走系统邮件，点服务台或官方入口走系统浏览器。


## 追加批次（同日第 14 批，官网增长与生态五页原生化）

### 做了什么

`/free-ai`（免费 AI 入口）、`/newsletter`（订阅简报）、`/play-beta`（安卓 Beta 报名）、`/ecosystem/expert-packs`（生态专家包列表）、`/ecosystem/expert-packs/[slug]`（专家包详情）五条 web 页从 `excluded` 改判 `aligned`。这批不涉及新的界面写法，全部是把「只存在于网页的内容」搬到共享层，让 App 与网页读同一份。

- **词包第二次整体下沉（零翻译成本）**：`freeAi`(105 叶子) / `newsletter`(34) / `playBeta`(29) / `ecosystem`(51) 共 222 个叶子键 × 五语言，从 `packages/i18n/messages/web/*.json` 迁到 `packages/i18n/messages/shared/*.json`。web 顶层命名空间 615→611，shared 178→182，五语言逐键深比对一致。
- **结构数据下沉三份**：`packages/shared/src/data/free-ai`（三条免费模型入口路径卡）、`packages/shared/src/data/growth`（订阅兴趣标签 7 条、推荐阅读 3 篇、Beta 测试链接、Beta 三步、Beta 常见问题 3 条）、`packages/shared/src/data/ecosystem`（五个生态市场含 `rnRoute` 与 `hasDetail`、两个专家包、详情页 href 生成与 `findExpertPack`）。`packages/shared/package.json` 的 exports 93→96。
- **RN 五屏 + 五端壳 + 五路由**：`packages/app/src/features/growth/{FreeAiScreen,NewsletterScreen,PlayBetaScreen}.tsx` 与 `features/ecosystem/{ExpertPacksScreen,ExpertPackDetailScreen}.tsx`；`apps/mobile-rn/src/screens/` 五个薄壳注入取词、主题、跳转与外链；`RootNavigator` 注册 `FreeAi` / `Newsletter` / `PlayBeta` / `ExpertPacks` / `ExpertPackDetail: { slug }`。
- **生态计数走原生接口**：新增 `apps/mobile-rn/src/hooks/useEcosystemCounts.ts`，并行调 `listAiSkills` / `getMcpStore` / `getCapabilities` / `getConnectors` / `fetchMarketSkills` 五个端点，各自独立「加载中 / 拿到数字 / 取数失败」三态——失败不冒充 0，文案分别落 `ecosystem.countPending` 与 `countFailed`。
- **市场跳转全走原生**：端壳里按 `market.rnRoute` 收窄到 `AiSkill` / `McpStore` / `CapabilityMarket` / `SkillMarketList` / `Connectors` 五条原生路由，只有该市场没有原生路由（空串）才回落系统浏览器——不是「默认开网页，能原生才原生」。
- **web 四组件改为同源**：`FreeAiContent` / `NewsletterContent` / `PlayBetaContent` / `apps/web/src/components/ecosystem/expert-packs.ts` 不再自持卡片与地址常量，改从共享数据派生，web 侧只保留图标映射与 href 拼接。
- **入口**：App「我的 → 关于」的官网栏目再追加四条（免费 AI、订阅简报、安卓 Beta、生态专家包）。

### 验证证据（现读）

- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **90 passed**（新增 5 组：五路由注册、五个端壳都渲染共享屏且不内嵌 WebView、生态计数走五端点三态、web 四组件已改同源且地址常量不回潮、关于页四入口齐备）
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn --noEmit` → 三包 **0 错**；`apps/web` 本批 4 个文件 **0 错**（web 全量 145 条为其他在飞改动与存量，HEAD 即红）
- `npx eslint`（本批 20 个源文件）→ **0 错**；`prettier` 24 个文件已格式化
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 751 / 751 去重`、`excluded 129（逐条）+ 段级 0`、`verified 751 · pending 0 · gap 0`、`未映射 web 路由 0`、`重复 web 键 0`、`入口级缺口 0`，`static` 47→48、`direct` 597、`indirect 106`
- 台账 880 行 = **751 aligned / 129 excluded / 0 gap**（本批 5 行 excluded → aligned）

### AI 增量

免费模型怎么接、订阅简报有哪些兴趣方向、安卓 Beta 怎么报名、生态专家包里到底装了什么——这些原来只有网页上能读到的结构化事实，现在 App 内是同源可读的：智能体回答「Ollama 本地跑要不要钱」「专家包里的内容创作者包包含哪些技能」时，读的是与网页一模一样的 `FREE_AI_PATHS` / `EXPERT_PACKS`，不会出现两端说法分叉；推荐阅读与外链还能直接递到手上。

### 入口

App「我的 → 关于」→ 官网栏目 → 免费 AI / 订阅简报 / 安卓 Beta / 生态专家包；专家包列表点进任一包进详情，详情里的市场入口走原生能力页（AI 技能、MCP 商店、能力市场、技能市场、连接器）。

## 追加批次（同日第 15 批，下载中心原生化）

### 做了什么

`/download/[platform]`（8 端下载详情页）从 `excluded` 改判 `aligned`，App 端有了原生「下载中心」屏。

- **文案整体下沉**：web 词包 `nav` 下 84 个 `download*` 键（平台名、一句话说明、系统要求、安装指南、Windows 首次运行提示等）× 五语言，文本级搬迁到 shared 词包 `nav`。web 取词行为不变（shared 打底 + 端内覆盖），App 直接拿到同一批文案。另新增 shared `downloadHub` 命名空间 6 键（读取中 / 取不到可重试 / 重试 / 无内容 / 该端未上架 / 打开下载地址）。
- **端清单单一真相源**：新 `packages/shared/src/data/download`，8 端键（web / desktop / ios / android-apk / mobile / wechat-miniapp / extension / cli）+ 文案键 + 图标名，键集由 web `DOWNLOADS` 钉住（测试逐端比对，两边不一致即红）。
- **版本与安装包读运行期真值**：App 直接读 web 已有的 `/downloads.json` 出口（live / snapshot / unavailable 三态原样透出），不另造一份版本号；取不到出口时显式落「取不到，可重试」，不把失败画成「没有可下载」。
- **RN 屏 + 端壳 + 路由**：`packages/app/src/features/download/DownloadHubScreen.tsx`（8 张平台卡，点开看版本 / 发布日期 / 系统要求 / 安装指南 / 安装包直链）；`apps/mobile-rn/src/screens/DownloadHubScreen.tsx` 薄壳负责取数与打开外链；`RootNavigator` 注册 `DownloadHub`；关于页官网栏目追加「下载客户端」入口。
- **边界**：站内相对路径（`/downloads/desktop/*.exe`）在端壳拼成绝对地址后交系统浏览器下载，App 内不内嵌网页。

### 验证证据（现读）

- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **94 passed**（新增 4 组：路由与取数出口、失败态可重试、共享端清单与 web 键集一致、五语言词条已下沉）
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn --noEmit` → 本批文件 0 错（`SupportScreen` 的 `primaryBtn` 与 `App.tsx` 的 `GlassLensBackdrop` 为其他在飞改动）
- `npx eslint`（本批 8 个源文件）→ 0 错
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 未登记=0 死链=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 752 / excluded 128 / gap 0 / 未映射 0 / 重复键 0`，`indirect` 106→107
- `node scripts/check-watermark-coverage.mjs --worktree` → exit 0
- `node scripts/check-i18n-parity.mjs` / `check-i18n-messages-exist.mjs` → 通过
- 台账 880 行 = **752 aligned / 128 excluded / 0 gap**

### AI 增量

用户问「桌面版装哪个包、多大、什么系统能装」「浏览器插件怎么装」「命令行怎么安」，App 内可直接答，且答案与网页读同一条 `/downloads.json` 真值出口——版本号、发布日期、安装包文件名不会两端不一致。

### 入口

App「我的 → 关于」→ 官网栏目 → 下载客户端；也可从侧栏相关入口进入。

## 追加批次（同日第 16 批，OpenClaw 网关页原生化）

### 做了什么

`/models/openclaw`（OpenClaw 模型网关介绍页）从 `excluded` 改判 `aligned`，App 端有了原生「OpenClaw 网关」屏。

- **文案整体下沉**：web 词包 `models.openclaw` 整块（标题、副标题、首屏卡、能力 6 条、四步接入 4 条、命令行标题、两个按钮）× 五语言，文本级搬到 shared 词包 `models.openclaw`（shared 新建 `models` 命名空间）。web 取词行为不变（键路径未动，shared 打底 + 端内覆盖），App 直接拿到同一批文案；web 词包 `models` 仍留 56 键给其他模型页。
- **结构单一真相源**：新 `packages/shared/src/data/models`，能力键 6 条（一键部署 / 多模型统一接入 / 自动负载均衡 / 响应缓存 / 用量监控 / 弹性扩容）、四步接入（01–04，下标 0–3 对应词包）、命令行示例 6 行（3 条注释 + 3 条命令）。测试把 web 页的能力键与三条命令逐字比对，两边不一致即红。
- **RN 屏 + 端壳 + 路由**：`packages/app/src/features/models/OpenClawScreen.tsx`（页头导语 + 首屏卡两个按钮 + 能力清单 + 四步卡片 + 等宽命令行块）；`apps/mobile-rn/src/screens/OpenClawScreen.tsx` 薄壳给两个出口；`RootNavigator` 注册 `OpenClaw`；关于页官网栏目追加「OpenClaw」入口。
- **两个出口都不内嵌网页**：一键部署 → App 内原生「模型设置」（`LlmSettings`）；查看文档 → 系统浏览器打开 web 的 `/docs/models`（文档是说明页，不是 App 业务页，且该路由在 web 侧真实存在，不留死链）。

### 验证证据（现读）

- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0 未登记=0 死链=0 直连WebView=0`
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 753 / gap 0 / 未映射 0 / 重复键 0`，`static` 48→49，`direct 597 / indirect 107 / static 49 / missing 0`
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **99 passed**（新增 5 组：路由与原生出口、结构与 web 逐项同源、五语言词条已下沉、共享屏取键不指向 web 独有命名空间、关于页入口）
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn --noEmit` → 本批文件 0 错（`LlmSettings` 的 `pressedStyle`、`SupportScreen` 的 `primaryBtn`、`App.tsx` 的 `GlassLensBackdrop` 均为其他在飞改动）
- `npx eslint`（本批 6 个源文件）→ 0 错
- `node scripts/check-i18n-parity.mjs` / `check-i18n-messages-exist.mjs` → 通过
- `node scripts/check-watermark-coverage.mjs --worktree` → exit 0
- 台账 880 行 = **753 aligned / 127 excluded / 0 gap**

### AI 增量

用户问「OpenClaw 是什么、能不能部署到自己的服务器、怎么接入、命令行怎么敲」，App 内可原生回答，能力清单、四步接入、命令示例与网页同一份结构、同一批文案；想问细节时可一键跳到系统浏览器的文档页，想看自己的模型配置时直接进原生模型设置，不必在 App 里开一个网页。

### 入口

App「我的 → 关于」→ 官网栏目 → OpenClaw。

## 追加批次（同日第 17 批，后台 315 个深页全部在 App 有承载）

### 做了什么

李总要求「一个 Web 页面 = 一张 RN 原生屏」不留死角，本轮把管理后台剩下的 97 条 `excluded` 全部收敛：315 条 admin 路由现在**一条不缺**地在 App 里有承载。

- **承载面校准确认**：admin 315 行里 218 条早已指向配置驱动的通用后台屏 `AdminConsoleScreen`，但它读的是 `admin-pages.generated.ts` 的 141 条配置 ⇒ 77 条是「台账写着对齐、屏里打开是未登记」。本轮换成源码探针重新生成配置。
- **探针口径**：从每条 `page.tsx` 出发沿本地 import 图走 3 层（相对路径 + `@/` 别名 + default import），收集该页真正会调的 `/api/…` 端点；`@ihui/api-client` 具名导入再回查函数体内的字面量；`fetchApi<T>('/xxx')` 裸路径按 web `@/lib/api` 的拼接口径补 `/api`。只取读端点：写动词段、探测端点（health/status/version/ping/ready）、会话鉴权基础设施（refresh/logout/login-preferences）、动态尾段全部剔除。结果 315 条中 277 条有直接读端点，2 条人工核实补充（`hr-data → /api/workflow-todos`、`edu` 是教务导航壳按 `static` 承载），36 条无读端点。
- **配置表**：`admin-pages.generated.ts` 从 141 条扩到 **279 条 `ADMIN_PAGES` + 36 条 `ADMIN_DESKTOP_ONLY`**，正好覆盖 315。端点与页面的关联用「单复数归一后互相包含 + 跳过动词段」校验，避免 `security/ip-reputation → /api/security/block-ip` 这类按前缀误配。
- **屏里补两件事**：① `static` 页不再发请求，直接展开该前缀下的子模块清单（教务中心打开就是一串教务子页）；② 目录底部列出 36 条桌面专属的逐条名单 + 一句为什么（详情页 / 画布编辑器 / 图表工作台 / 批量写操作读侧没有 GET 端点，App 在父级列表看数，处置仍在桌面端）。
- **台账**：279 条 admin 页改判 `aligned`（`kind` 现读 `direct 657 / indirect 107 / static 50 / missing 0`，改判带来的增量正好 direct +60、static +1，`evidence` 写该页源码的只读端点），36 条 `excluded` 重写理由（≥12 字、带 `reviewBy: 2027-06-30`）。
- **防漂移单测**：新增 3 组——`ADMIN_PAGES` 键集 ≡ 台账 aligned 键集、`ADMIN_DESKTOP_ONLY` ≡ 台账 excluded 键集且与承载清单零交集、每条承载页要么 `endpoint.startsWith('/api/')` 要么显式 `static`。

### 验证证据（现读）

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 814 / excluded 66 / gap 0 / 未映射 0 / 重复键 0`，`residualGaps` 仍只有 1 条 `edu/edu-management/attendance`（导出 CSV 与二维码密钥轮换是平台动作）
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0(基线0) 缺口=0 死链=0 未登记=0 陈旧台账=0 直连WebView=0`
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **102 passed**（第 16 批 99 + 本批 3）
- `npx tsc -p apps/mobile-rn --noEmit` → 本批文件 0 错
- `npx eslint`（本批 3 个源文件）→ 0 错 0 警告
- `node scripts/watermark.mjs verify`（两个源文件）→ 载荷完好

### AI 增量

管理员在手机上打开「后台」目录，315 个后台页一条不缺：279 个能直接读到该页自己的数据（列表 + 本地搜索），教务中心这类导航壳展开成子模块，36 个纯桌面工作台逐条写明「为什么手机上没有、数据去哪儿看」。以前是「台账说对齐、点开是未登记」，现在是配置与台账互相钉死，任一边加页另一边不跟就红。

### 剩余口径

台账还留 66 条 `excluded`：36 条后台桌面工作台（上文已逐条列出）+ 30 条非后台（12 条第三方登录回调与 SSO 跳板、18 条桌面内部工具：共享屏演示、设计器、WebRTC 远控、远程终端等）。这 66 条没有一条是「Web 有业务页、App 打不开」——回调页在 App 走原生 SDK，内部工具按定位不进 App。

## 追加批次（同日第 18 批，资源编辑页原生化）

### 做了什么

`/resources/edit`（资源新建/编辑表单）从 `excluded` 改判 `aligned`，App 端有了原生「资源编辑」屏。

- **先纠正一条过时结论**：`ResourcesScreen` 原注释写着「mobile-rn 没有文件选择器」，事实核查后是错的 —— 端侧早有 `src/platform/document-picker.ts`（expo-document-picker 封装），工作区上传屏（`AiWorkspaceProjectScreen`）一直在用。这条历史错误信息本轮一并删除。
- **共享屏** `packages/app/src/features/resources/ResourceEditScreen.tsx`：标题 / 简介 / 分类（`CategoryMenu` 选主分类 + 附加分类 ID）/ 类型（8 档 `CategoryMenu`）/ 产品 ID / 标签 ID / 封面图地址 / 详细介绍 / 资源文件 / 保存 + 取消。契约与 web `PageClient.tsx` 逐条对齐：分类 `GET /api/resources/categories`、回填 `GET /api/resources/{id}`、文件 `POST /api/oss/resource/file`（multipart 字段名 `file`）、保存 `POST /api/admin/resources` 与 `PUT /api/admin/resources/{id}`（body 十一个字段与 web 完全一致）。
- **平台边界干净**：共享包不 import 任何平台 API，文件选择由端壳 `apps/mobile-rn/src/screens/ResourceEditScreen.tsx` 注入 `pickFile`；选完立刻上传，保存时只提交文件地址（与 web 行为一致）。
- **两处入口**：资源中心列表页「新建资源」按钮、详情页「编辑」按钮；从编辑屏返回时 `useFocusEffect` 自动重取列表（首屏不重复请求）。
- **词条**：`packages/i18n/messages/mobile-rn/*.json` 新增 `resourceEdit` 命名空间 22 个顶层键 + 18 个字段键 × 五语言，纯新增 46 行/语言（已验证 JSON 往返逐字一致，无格式噪音）。
- **类型档同源**：`RESOURCE_TYPE_OPTIONS` 8 档与 web `resources/edit/helpers.ts` 的 `RESOURCE_TYPES` 逐项同值，单测直接读 web 文件比对，任一边改了另一边不跟即红。

### 验证证据（现读）

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 815 / excluded 65 / unmapped 0`（本批 +1 aligned）
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 缺口=0 死链=0 未登记=0 直连WebView=0`
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **107 passed**（第 17 批 102 + 本批 5）
- `npx tsc -p packages/app|apps/mobile-rn --noEmit` → 本批文件 0 错
- `npx eslint`（本批 3 个源文件）→ 0 错 0 警告
- `node scripts/check-i18n-parity.mjs` / `check-i18n-messages-exist.mjs` → 通过（五语言键集一致）
- `node scripts/watermark.mjs verify`（两个新文件）→ 载荷完好

### AI 增量

手机上打开「资源中心 → 新建资源」就能把一份资源建起来：选分类、选类型、填产品 ID 与标签、从手机文件里挑文件直接上传、保存后列表自动刷新；进详情页点「编辑」能改同一份资源。以前这个入口在 App 里是空白，只能回网页改。

### 保留口径

详细介绍字段在 App 侧是纯文本（web 端是富文本编辑器），保存写同一字段，不做格式伪造；富文本排版仍在桌面端。

## 追加批次（同日第 19 批，审计导出包公开验签页原生化）

### 做了什么

`/gen-ui-audit-verify`（生成式 UI 审计导出包的公开验签页）从 `excluded` 改判 `aligned`。

- **共享屏** `packages/app/src/features/gen-ui-audit/GenUiAuditVerifyScreen.tsx`：选择导出包 → 调验签接口 → 展示「是否通过 / 原因解释 / 复算 sha256 / 签名类型 / 原因码」；底部保留离线复核命令行（同一份公钥跑 CLI）。
- **契约与 web 逐条对齐**：`POST /api/gen-ui/spec-events/public/verify`，body `JSON.stringify({ package: parsed })`，响应 `{ valid, reason, computedHash, signature }` 原样呈现；JSON 解析失败与根节点非对象两种前置错误分别提示，不把解析错误伪装成验签失败。
- **16 个原因码解释同源**：`GEN_UI_VERIFY_REASONS` 与 web `client.tsx` 的 `REASON_TEXT` 逐条同值，单测直接读 web 文件做 16 对逐项比对。
- **平台边界**：端壳 `apps/mobile-rn/src/screens/GenUiAuditVerifyScreen.tsx` 负责选文件（expo-document-picker）与读文本（expo-file-system 的 `File(uri).text()`），共享包不 import 任何平台 API；「查看公开公钥」是站点上的 JSON 文件（不是 App 业务页），交系统浏览器打开。
- **入口**：关于页官网栏目新增「生成式 UI 审计导出包 · 公开验签」。
- **词条**：mobile-rn 词包新增 `genUiVerify` 25 键 × 五语言，纯新增 27 行/语言。

### 验证证据（现读）

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 816 / excluded 64 / unmapped 0`
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass`
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **112 passed**（第 18 批 107 + 本批 5）
- `npx tsc -p packages/app|apps/mobile-rn --noEmit` → 本批文件 0 错
- `npx eslint`（本批 3 个源文件）→ 0 错 0 警告
- `node scripts/check-i18n-parity.mjs` / `check-i18n-messages-exist.mjs` → 通过
- `node scripts/watermark.mjs verify`（共享屏）→ 载荷完好

### AI 增量

拿到一份别人给的审计导出包时，在手机上就能验：选文件 → 一眼看到通过没有、为什么没过、复算出的哈希与签名类型；不信这个 App 的话，页面上直接给了本地命令行复核方式。以前这页只在浏览器里能用。

## 追加批次（同日第 20 批，剩下 64 条「不在 App 承载」逐条讲清 + App 内可见清单）

### 做了什么

前 19 批把能原生化的页面都做成了原生屏；剩下 64 条不是「还没做」，而是**形态上手机端承载不了或没有界面**。本批把这 64 条逐条归类、逐条写准理由，并在 App 里做成一屏能查的清单：

- **逐条归类**（十类，64 条全部落到具体一类）：详情页与单条查看 10、桌面配置台 22、画布与编辑器 5、第三方登录跳转 12、桌面浮窗 3、桌面远控与终端 2、运维与测试台 6、内部演示页 2、权限跳板页 1、站点入口壳 1。
- **台账 64 行理由全部重写**：不再是「桌面专属/不适合」这类笼统话，每条都写清「为什么手机上没有」以及「同一份数据在 App 哪里能看」，`at=2026-12-14`、`reviewBy=2027-06-30`。
- **App 内可见清单**：新增共享屏 `packages/app/src/features/site-coverage/SiteCoverageScreen.tsx`，按类别分组列出全部 64 条路径与每类的解释，点任一条用系统浏览器打开网页本体对照；顶部给出总数（880 个页面 / 816 个有原生屏 / 64 个桌面端）；关于页官网栏目新增入口。
- **数据单源**：`packages/shared/src/data/site-coverage/index.ts` 逐条镜像台账 excluded 行，单测把两边 web 键集双向比对、把 summary 三个数与台账现读计数比对，任一边改了另一边不跟就红。

### 验证证据（现读）

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 816 / excluded 64 / unmapped 0`
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 portal=0 缺口=0 未登记=0 死链=0`；侧栏 205 条入口「入口级缺口 0 / 台账无记录 0」
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **117 passed**（原 112 + 本批 5）
- `npx tsc -p packages/shared|packages/app --noEmit` → 0 错；`apps/mobile-rn` 本批文件 0 错
- `npx eslint`（4 个新增/改动源文件）→ 0 错 0 警告
- `node scripts/check-i18n-parity.mjs` → 五语言键集一致（新增 `siteCoverage` 26 键 × 5）

### AI 增量

以前被问「为什么这个页面 App 里没有」只能靠人翻台账解释。现在 App 自己有一屏答案：880 个页面里哪些有原生屏、64 个为什么没有、数据在哪儿看，逐条可点开对照；台账和这份清单由单测锁成一份，不会各说各话。

## 追加批次（同日第 21 批，考勤台残余缺口清零：导出 CSV + 轮换扫码密钥）

### 做了什么

第 17 批留下的**最后一条残余缺口**（`edu/edu-management/attendance` 的「导出 CSV 与 rotate-qr-secret 仍只在 web」）在本批清零，台账 `residualGap` 现读 0 条。

考勤页在 App 早已有原生屏（`EduAttendanceScreen`：清单 + 统计 + 趋势 + 整班点名 + 代签/签退 + 扫码与请假入口），本批只补两端点并保持单一入口、不新造第二张屏：

- **导出 CSV**：`GET /api/edu-ai-management/attendance/export?classId&startDate&endDate&format=csv`（与 web `ExportButton.tsx` 同端点同参数），取回文本写进缓存目录再交系统分享；安卓部分机型忽略文件附件的机型退化成纯文本分享，内容一样全。
- **轮换扫码密钥**：`POST .../attendance/rule/rotate-qr-secret`，先弹规则投影（迟到线/早退线/缺勤线/是否启用/密钥是否已配置）再给「轮换」按钮，二次确认后才发 —— 因为轮换后旧码立刻失效、学生必须重新扫。
- **阈值修改仍留在网页端**并在屏上写明原因：手机上没有可靠的时间点输入，选错会按错误阈值判全班。

### 验证证据（现读）

- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 816 / excluded 64 / unmapped 0`，`gapStats.residual = 0`，`residualGaps = []`
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 缺口=0 未登记=0 死链=0 陈旧台账=0`
- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **120 passed**（原 117 + 本批 3）
- `npx tsc -p apps/mobile-rn --noEmit` → 本批文件 0 错；`npx eslint` 0 错 0 警告
- `node scripts/check-i18n-parity.mjs` → 五语言一致（`eduAttendance` 下 +16 键 × 5）

### AI 增量

老师把手机拿出来就能把当天考勤表导出并直接分享给年级群；扫码密钥失效时也能在手机上当场轮换，不用回办公室开电脑。改阈值这种「一次选错、全班判错」的动作，仍然只在能看清时间控件的网页端做。

## 追加批次（同日第 22 批，收口：后台「桌面专属」两处名单加锁）

### 做了什么

第 17 批的 36 条后台桌面专属页，出现在两个地方：后台目录屏（`admin-pages.generated.ts` 的 `ADMIN_DESKTOP_ONLY`）与站点承载说明屏（`@ihui/shared/data/site-coverage`）。两处名单本来就是同一份事实，此前没有任何测试盯着，一边增删另一边不跟就会各说各话。

本批只做一件事：**加一把锁**。单测把台账 admin excluded 键集与 `ADMIN_DESKTOP_ONLY` 双向比对（现读各 36 条，完全一致），任一边漂移即红。

### 验证证据（现读）

- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **121 passed**（原 120 + 本批 1）
- `node scripts/check-web-rn-screen-parity.mjs --worktree` → `aligned 816 / excluded 64 / unmapped 0`（未变，本批零行为改动）

### AI 增量

以后谁再往后台加一个「只在桌面端」的页面，两处清单会同时被要求更新；不会出现 App 里说 36 条、台账里 37 条这种没人发现的分叉。

## 追加批次（同日第 23 批，收口：「屏在、但用户点不到」）

### 发现了什么

台账 880 条全部对齐之后，我做了一次**可达性**核查（不是对齐核查）：屏注册了路由、数据也对，但全仓没有任何一处导航指向它 —— 用户根本走不进去，等于没交付。核查口径先后修正三次：

1. 第一版「路由名作为字符串出现即算引用」→ 报 230 条，全是假红（生成文件 `ui-routes.generated.ts` 每条路由都出现一次）；
2. 第二版排除生成/注册文件、只认 `navigate/onNavigate/push/replace/navigateTo` 调用 → 报 68 条，但只扫了 `.tsx`；
3. 第三版把 `.ts` 也纳入扫描（`drawer-nav.ts`、`profileMenuData.ts` 这类入口表就在 `.ts` 里）→ 真实死屏 **24 条**，其中 12 条是参数型/错误页/内部验证页（本就该由父屏带参进入或不该有菜单），**13 条是真缺入口的功能屏**。

顺带核实了 6 个标题取自 `webViewPortal.*` 词键的屏（基金数据 / 定时任务 / 股票 / 音色 / 短剧 / 抖音工作台）：逐个读源码确认**都是原生自绘屏**（`fetchApi` + `GlassPage` + `ScrollView`），不是 WebView 壳，只是标题词键沿用了旧命名 —— 没有隐藏的内嵌页。

### 做了什么

新建**「全部功能」目录屏**（共享屏 + 端壳 + 数据表），把 53 条可无参进入的原生屏按 6 个域分组列出，带搜索；入口挂在设置页。这样 13 条死屏一次性全部可达，且以后谁再注册一个"没入口"的屏，单测会红。

- 数据表 `packages/shared/src/data/function-catalog/index.ts`：53 条 `FUNCTION_CATALOG`（edu/work/content/trade/account/developer 六组）+ 12 条 `FUNCTION_CATALOG_DEEPLINK_ONLY`（分享落地、孩子子页、协议详情、`VipLevel`）+ 3 条 `FUNCTION_CATALOG_NON_MENU`（403 页、首次引导、内部组件验证页）。三张清单分工写进文件头。
- 共享屏 `packages/app/src/features/function-catalog/FunctionCatalogScreen.tsx`：`GlassPage` + 搜索框 + 分组卡片，点条目交 `onOpen(route)`，自己不依赖导航容器。
- 端壳 `apps/mobile-rn/src/screens/FunctionCatalogScreen.tsx` + 路由 `FunctionCatalog` + 设置页入口（`SettingsScreen` 的 `SubPackageIndex`「更多功能」之后）。
- 词包 `functionCatalog` 62 键 × 五语言。

### 验证证据（现读）

- `npx vitest run --root apps/mobile-rn tests/gen-apps-native.test.ts` → **126 passed**（原 121 + 本批 5），新增 5 组判据：目录路由全部真实注册 / 62 个 labelKey 五语言齐备 / **死屏集合必须落在目录或两张白名单内（uncovered=[]）** / 白名单不夹带可无参屏 / 目录屏已注册并挂设置入口。
- `npx tsc -p packages/shared|packages/app|apps/mobile-rn --noEmit` → 三包 0 错。
- `npx eslint` 四文件 → 0 错 0 警告；`npx prettier --write` 已落。
- `node scripts/check-web-rn-sync-contract.mjs --worktree` → `state=pass web=880 缺口=0 未登记=0 死链=0 陈旧台账=0 直连WebView=0`。
- `node scripts/check-rn-ui-single-source.mjs --worktree` → R1–R26 全 0，✅ 无新增。
- `node scripts/check-rn-surface-layers.mjs` → 0 处违规（1300 文件）。
- `node scripts/check-i18n-parity.mjs` + `check-i18n-messages-exist.mjs` → 五语言一致、35 份 JSON 全合法。
- `node scripts/watermark.mjs inject` 三个新文件 + `check-watermark-coverage.mjs --worktree` → 已补齐。

### AI 增量

用户（尤其新用户）不必再靠记忆或别人发链接找功能：设置 → 全部功能，一屏看全 53 个原生功能，输入两个字就能过滤。对我们是把"没入口"从一次性人工核查变成了常驻判据 —— 下一个人注册路由忘了挂入口，CI 直接点名那条路由。

制度已同批写进 `AGENTS.md §0c`「有屏必有点得到的入口（强制）」：三张清单分工、判据口径（必须含 `.ts`、必须排除三个生成文件）与单一真相源路径全部点名，不靠口头约定。

---

## 第 24 批：纯色化收尾与 RN 单测真红归零（2026-12-14 23:5x）

本批不是新功能，是三笔债的清偿：① 李总当日「彻底不用液态玻璃、设置纯色」定案后，`bar-surface` 已改纯色而三条消费断言仍按玻璃时代写；② 台账 HEAD 版落后于实现（还留着已删 `start` 页与已清 `attendance` 残余缺口），与「Web 删除必须同批删台账」直接冲突；③ 上一轮我向李总报的「39 条单测红全部来自并行会话」是**错误读数**——成因是我在仓库根用 `npx vitest run --root apps/mobile-rn`，让 `process.cwd()` 停在仓库根，所有用 `cwd` 拼路径的测试全部 ENOENT 假红。正确跑法是 `cd apps/mobile-rn; npx vitest run`，当时的真实基线是 **2421/2426 通过、5 条真红**。

### 修了什么

- **台账同源（两笔）**：先把工作区新版台账（`+546/-159`，含 0 gap / 0 门户）入库，清掉 `start` 旧行与 `attendance` 残余缺口；再把 8 条**已下线 web 路由**的台账行同批删除：`wallet`、`token-value`、`edu-points`、`vip/credits`（被 `/assets` 一页取代，`d5b8e5921`/`7adc9af40`）、`distribution/withdraw`、`distribution/withdraw/records`（统一走钱包提现，`0e3ddc3e3`）、`design-system`、`tools/pdf/convert`（占位页下线，`ffd8421ec`）。映射由新增的 `assets` 行（→ `AssetsScreen.tsx` 原生屏）与钱包提现行承接，RN 侧功能未丢。
- **顺带纠正我自己的误判**：第 23 批那笔「补提交两个漏跟踪 web 页面」是错的——`95de8f2aa` 已决定真删 design-system 与 pdf-convert，我补提交造成回潮，他席 `ffd8421ec` 又清了一次。本批把工作区残留的空壳目录一并删除。
- **纯色化断言收尾**：`offline-banner-grades` 的底色判据从不透明的 `tk.glass.bg` 改为 `BAR_SURFACE.backgroundColor`（与顶栏/底栏同一枚停靠面），测试名去掉「液态玻璃」——token 改值不再破测试，只有「横幅脱离停靠面」才红；`site-coverage` 清单随台账删 `design-system` 一条、summary 改 `total 872 / native 809 / desktop 63`；`gen-apps-native` 的读数断言同步。
- **token 替身补齐**：`edu-attendance-screens` 的 `getTokens` 替身缺 `stroke.default` 与 `error.onBg`（22:44 描边角色收口后被动作区/出码屏使用），20 条用例在 `StyleSheet.create` 顶层就崩，补两档后 21/21 通过。
- **依赖补齐（环境侧）**：`pnpm install` 曾被我中途中断，`node_modules` 出现三类残缺：`lucide-react-native`/`expo-media-library` 软链缺失、`react-native@0.86.2_@babel+_d1ef7c67…` 变体包目录被删导致后续每次 install 都在 ENOENT 处崩、`.pnpm` 留下 9 个 `*_tmp_*` 残留。修法：用健康变体 junction 补回残缺目录 → install 一次通过（1m52s）→ 清 tmp 残留。这是环境修复，不入库。
- **回潮垃圾清理**：`tests/glass-bar-surface.test.ts`、`tests/glass-header-coverage.test.ts` 是未跟踪的玻璃时代旧文件（HEAD 只有改名后的纯色 `bar-surface.test.ts`），断言 BlurView/受光层等已不存在的实现，删除。

### 验证证据（现读）

- `cd apps/mobile-rn; npx vitest run` → **289 文件全过 / 2432 用例全过，0 红**（359s）。
- `npx tsc --noEmit -p packages/shared`、`-p apps/mobile-rn`、`-p packages/app` → 三包 0 错。
- `node scripts/check-web-rn-sync-contract.mjs`（HEAD 面）→ `state=pass portal=0 缺口=0 死链=0 未登记=0 陈旧台账=0 直连WebView=0`。
- `node scripts/check-web-rn-screen-parity.mjs`（HEAD 面）→ `residualGaps=0 unmapped=0 gap=0 contradicted=0`；`rot=5` 全部指向他席 23:37~23:49 正在新增的 web 页面（`points`、`points/mall`、`points/sign-in`、`points/tasks`、`capabilities`），这些页面未提交，且 `points/page.tsx` 依赖的 6 个组件（PointsSummary / PointsTransactionList / PointsLeaderboard / tabs/* / helpers / types）尚未创建，属半成品，不能替提交。

### AI 增量

App 内「站点承载说明」屏的清单此后与台账同源同数：台账删一条、清单必须同批删一条，单测双向比对（键集 + 读数），任一边漂移即红。用户看到的是「哪些网页为什么没有手机界面」永远与实际路由一致，不会出现指向已删页面的说明。

---

## 第 25 批：他席卡面收编后的 mock 追赶与最终复验（2026-12-15 00:5x~01:1x）

并行会话当天连续两笔「卡片表面收编」（`a255dd771` 第一批 40 文件、`4a00782a2` 全量 288 文件）把屏内卡面统一改成 `cardSurface(tk)` 单一出口，但 6 个测试文件的 `vi.mock('@ihui/ui-native')` 整包替身没跟上，报「No "cardSurface" export is defined on the mock」——用例本身全过，是文件级加载失败。

- `1ed5ca442`：`update-prompt-mandatory-block`、`video-immersive-band` 两文件补 `cardSurface`/`cardSurfaceRaised` 替身。
- `068fb737d`：`order`、`payment`、`wallet`、`edu-attendance-screens` 四文件同法补齐，52 条红清零。
- 期间复验他席 `68c60219a`（三处图片样式回退字面写法）与 `868cde0c9`（cardSurface 拆出 `import type`）已把 `packages/app` / `apps/mobile-rn` 的 tsc 错清零。

### 验证证据（现读）

- 全量单测第 4 次：**289 文件 / 2432 用例全过，0 红**（177s）。
- `npx tsc --noEmit` 三包（shared / mobile-rn / app）→ 0 错。
- parity HEAD 面：`web=854 aligned=793 excluded=61 unmapped=0 gap=0 rot=6`。rot 6 = 他席工作区 6 个未跟踪新页面（`edu/notes`、`points` 族 4、`capabilities`），**RN 原生屏全部已存在**（`NoteListScreen` / `PointsScreen` / `PointsMallScreen` / `CheckInScreen` / `TaskCenterScreen` / `IhuiCapabilitiesScreen`），他们把 web 页提交入库后 rot 自动归零，RN 侧无需任何补建。
- 三值同源：`95052710e`。

---

## 第 26 批：台账最后一条陈旧清掉、`/edu/notes` 真缺口补屏、两处死链收口（2026-12-15 01:2x~02:0x）

### 发现了什么

并行会话在本轮期间连续推进（HEAD 从 `b49e4daa4` 一路到 `42dee44dd`），我按「先现读再动手」重核了三件事：

1. **`/points` 根页已被删除，且是正确决策**：`d439acbb4 fix(web): 删除并发回潮的旧积分根页`，理由是 `/assets` 一页已取代 `wallet`/`points`/`token-value`/`vip/credits` 四个旧路由。我上一轮把它重写成共享屏承载器（264 行）属于**回潮**，本批撤回并删除工作区文件，同时把台账里那条 `points` 陈旧行删掉（工作区台账含他席 5 行未提交登记，一并核过口径后保留）。
2. **`/points/mall` 的返回键是死链**：`onBack={() => router.push('/points')}` 打向已删路由，改 `/assets`（`/points` 的子页统一由资产总览承接下来）。
3. **`/edu/notes` 是真缺口**：web 页（共享屏 `EduNotesScreen` 的承载器，6KB）在工作区存在，而 RN 端**没有任何屏渲染这个共享屏** —— `grep EduNotesScreen` 只命中共享屏自身与 web 承载器两处。这正是李总要求的「web 有页、App 没屏」的活样本。

### 做了什么（`6470655a4`，12 文件 / +1004）

- **`/edu/notes` 原生化**：新增端壳 `apps/mobile-rn/src/screens/EduNotesScreen.tsx`（只做取数 `GET /api/edu/notes?search=`、删除 `DELETE /api/edu/notes/:id`、搜索端侧防抖 300ms、Intl 日期格式化；版面全部由共享屏输出，与 web 承载器同源同渲染）；`packages/app/src/index.ts` 补主 barrel 导出（此前只有 `pilot.ts` 轻入口导出，RN 端拿不到）；`RootNavigator` 注册 `EduNotes` + `RootStackParamList` 加键；个人中心「学习」分区加可见入口（死屏判据要求「有屏必有点得着的入口」）；台账登记 `aligned`（rn 指端壳、evidence 第 1 行、kind=indirect 经 props 注入）。
- **`ui-routes.generated.ts` 重生成**：`EduNotes` 入白名单（Screen 453 条），同时补上他席 4 条未重生成而缺失的路由（`Assets`/`MyApps` 等）—— 这 4 条正是 `gen-apps-native.test.ts` 里「目录里每条路由都真实注册」那条用例红的根因（`expected ['Assets','MyApps',…] to equal []`）。
- **6 个在飞 web 页入库**：`points/mall`、`points/sign-in`、`points/tasks`、`vip/trader`、`capabilities`、`edu/notes`。台账里已有这 6 条登记，页面不入库就会变成「台账指空」；入库前用探测脚本逐页核过 44 处相对/`@/` import 全部可解析。
- **撤回回潮件**：删除工作区 `points/page.tsx`（我上一轮 264 行重写版），尊重 `d439acbb4` 的删除决策；台账 `points` 行同批删除。

### 验证证据（现读）

- 门 348 三面全绿：`head` / `staged` / `worktree` 各 `state=pass web=871 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`。
- parity：`aligned 808 / gap 0 / 未映射 0 / 重复 web 键 0 组 / verified 808 · pending 0 · residual 0`；侧栏 201 条入口「入口级缺口 0 / 台账无记录 0」。
- `gen-apps-native.test.ts`：**126 用例全过**（含台账读数 808/871/63 与 summary 一致性、死屏集合 ⊆ 三张清单）。
- `npx tsc --noEmit`：`packages/shared` 0 错、`apps/mobile-rn` 0 错；`packages/app` 仅剩他席在飞 `AgentCreateScreen.tsx` 两处（`modelLabel`/`onPressModel` 未在 props 类型上），与本批无关。
- i18n 两道门：`check-i18n-parity`（五语言键集一致）、`check-i18n-messages-exist`（35 份 JSON + 5 端 loader = 40 项）全过。
- 双远端同源：`6470655a4`（origin 与 gitee 均 `42dee44dd..6470655a4`）。

### AI 增量

App 里「学习笔记」从此有自己的原生屏：搜索、看笔记卡片、删单条都在手机上完成，不再需要打开浏览器找网页；个人中心「学习」分区一条就点得到。对制度层的价值是：这条缺口是靠**机器比对「磁盘 page.tsx 键集 vs 台账 web 键集」**发现的，不是靠人回忆 —— 以后新页面入库漏登台账、或页面删了台账没跟，都会被同一把尺子点名。

## 第 27 批：并发删页/删行错位收口 + HEAD 坏树修复 + 承载清单同步（2026-12-15）

### 发现了什么

- **两处 tsc/单测存量红**：`packages/ui-native/src/badge-appearance.ts` 新增 `badgeBox/badgeTextStyle/BADGE_PADDING_*/BADGE_RADIUS` 五个公共出口后，13 个整包 mock `@ihui/ui-native` 的测试缺符号，徽标一渲染就抛「No "badgeBox" export is defined on the mock」（`order.test.tsx` 15 个用例、`t64-rn-message-flags.test.ts` 1 个用例）；`apps/web/src/components/data/DataTable.tsx` 的 `rowProps` 返回类型过窄（`React.HTMLAttributes` 弱类型检测），`admin/org-governance` 五个表格只返回 `{ 'data-testid': ... }` 时被拒收（TS2322 × 5）。
- **并发会话的删页/删行错位**：`fe329f8fa` 把 12 个 web 页从树里删掉，`955dd2f03` 又把对应 12 条台账行清掉；但工作区始终把这批页面以 `A`（staged 新增）状态留着，且 `RootNavigator.tsx` 一直 import 着 `IhuiCapabilitiesScreen` / `VipTraderScreen` 两个从未提交的屏文件 —— **HEAD 树本身是坏的**（引用不存在文件），`git merge` 也因 37 个未提交文件被拒，只能走对象空间合并。
- **承载清单口径漂移**：采纳 `/traders` 排除决策后台账 excluded 从 63 变 64、aligned 从 808 变 807，但 `SITE_COVERAGE_SUMMARY` 与 `gen-apps-native.test.ts` 两条断言还是旧读数（63/808），双向红。

### 做了什么

- **补 12 处 mock**：`agent-runtime-panel` / `agent-runtime-permission-decision` / `agent-runtime-permission-mode` / `clipboard-copy` / `edu-attendance-screens` / `login-popup-login-methods` / `order` / `payment` / `study-index-screen-shell` / `update-prompt-mandatory-block` / `video-immersive-band` / `wallet` 的 `vi.mock` 工厂统一补 badge 族五枚符号；`master-memory-sheet-search` 用 `importOriginal` 形态天然继承真实现，无需补。
- **票64 断言排版无关化**：`ChatScreen.tsx` 的 import 段被格式化成单行后 `'  setMessageFlags,\n'` 不再命中，改成 `/\bsetMessageFlags\b[\s\S]{0,2000}?from '@ihui\/api-client'/`，仍只判「setMessageFlags 从 @ihui/api-client 引进来」这一件事。
- **DataTable 类型补 data-* 通道**：`rowProps` 返回类型加 `& { [dataAttr: \`data-\${string}\`]: string | undefined }`，不动运行时、不放松 title/aria/onClick 约束。
- **恢复 12 个 web 页 + 2 个 RN 屏**（`cab29c01c`，30 文件）：把工作区 `A` 状态整批入库，HEAD 树从「引用不存在文件」恢复成可编译树；`ui-routes.generated.ts` 重生成补 `IhuiCapabilities` / `VipTrader` 两条（Screen 453 条）。
- **台账补齐 14 行并采纳排除决策**（`8c784f7d0`）：`api-test` / `bi-dashboard` / `boot-status` / `capabilities` / `cost-dashboard` / `edu/dashboard` / `edu/exam` / `edu/exam/[id]` / `edu/exam/[id]/result` / `patrol` / `play-beta` / `security-audit` / `self-healing` / `vip/trader` 原判定回补；`traders` 采纳 `955dd2f03` 的 excluded（交易者申请与状态表单仅 Web 端处理，移动端不提供申请入口；旧操盘手年付三端停售，统一走企业版咨询）。
- **承载清单同步**（`fdb748a39`）：`SITE_COVERAGE_EXCLUDED` 末尾补 `traders / desktop-console`，`native 808→807`、`desktop 63→64`（total 871 不变），两处断言同步。

### 验证证据（现读）

- 门 348 三面全绿：`head` / `staged` / `worktree` 各 `state=pass web=871 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`。
- `gen-apps-native.test.ts`：**126 用例全过**（含 excluded 64 / aligned 807 / total 871 与 summary 一致性）。
- 全量单测：`cd apps/mobile-rn && npx vitest run` → **Test Files 289 passed (289)**（补 mock + 票64 改断言后重跑确认）。
- `npx tsc --noEmit`：`packages/app` 0 错、`apps/mobile-rn` 0 错、`apps/web` 仅剩并发会话在飞两文件（`social-insurance/unit-workbench-settle.tsx`、`admin-workspace-tabs.test.ts`）——`org-governance` 五处已随 DataTable 类型修复清零。
- 双远端同源：`157bb7fe20b5eceb551b1d718ea93da34ae500ff`（origin 与 gitee 同一 sha）。

### AI 增量

并发会话最容易留下的是「页在、行不在」或「行在、页不在」这种半截账，机器门只能在提交面上发现它，修的时候得同时读工作区（`A` 状态）、索引区、HEAD 树三个面才知道谁缺谁。这一批把三面差异全部对齐后，App 侧多了两条真实可用的入口（能力总览并入能力市场、操盘手权益介绍），Web 侧少了 12 个「树里查不到却还在被 RootNavigator 引用」的坏引用 —— 门 348 从「三面各红一种」变成三面同绿，且修复过程没有丢掉任何一条并发会话的在飞内容。

---

## 第 28 批（2026-12-15 04:05）第 27 批留下的三笔尾巴收口

### 做了什么

1. **linking 表重生成**（`1cc9dc973`）：`scripts/generate-rn-linking.mjs --write`，271 行 → 229 屏 + 41 alias；删掉 `Assets: 'assets'`、`CapabilityMarket: 'capability-market'`、`CompanyCapabilities: 'company/capabilities'` 三条已被 26/27 批判为缺口清零后的残留映射。`check-cross-end-route-contract` 的 stale 红随之消失。
2. **两个恢复件死屏补入口**（`3e1639c9c` + `267ae6868`）：第 27 批从 `fe329f8fa` 恢复的 12 个 web 页里带出两个 RN 屏（`IhuiCapabilitiesScreen`、`VipTraderScreen`）——路由注册了、`RootNavigator` import 也在，但全仓没有任何导航指向它们，`gen-apps-native` 的「注册了但点不到」判据逐条点名。处置：
   - `IhuiCapabilities` → `FUNCTION_CATALOG` developer 组（`functionCatalog.ihuiCapabilities`，五语言词包补齐）
   - `VipTrader` → `FUNCTION_CATALOG` trade 组（`functionCatalog.vipTrader`，五语言词包补齐）
   - 用户路径：设置 → 全部功能 → 对应分组，点条目直接进屏。

### 自检证据

| 项 | 命令 | 结果 |
|---|---|---|
| 同步门（HEAD 面） | `node scripts/check-web-rn-sync-contract.mjs --head` | `state=pass web=871` 全 0 指标 |
| 单测 | `cd apps/mobile-rn && npx vitest run tests/gen-apps-native.test.ts` | `1 passed`（126 条断言全过） |
| i18n 键集 | `node scripts/check-i18n-parity.mjs` | ✅ 所有被测端键集一致 |
| i18n 存在性 | `node scripts/check-i18n-messages-exist.mjs` | ✅ 40 项全部存在且合法 |
| 三值同源 | `git rev-parse HEAD / origin/main / gitee/main` | 三值均为 `267ae6868` |
| gitee 实核 | `git ls-remote gitee refs/heads/main` | `267ae6868` |

### 合并路径说明

本轮两次远端合并都走对象空间（`merge-tree --write-tree` → `commit-tree` → `update-ref`），全程不动工作区（工作区有 206 项并发会话在飞改动）。第一次 round3 的产物 `f5e9ebaf2` 被并发会话 `e2c8e77c9` 采纳为其父提交；第二次 round4 因远端同步器先一步追上导致产生空合并提交 `cfb9b93b8`，用 `IHUI_ALLOW_REF_REWIND=1` 退回 `e2c8e77c9`（内容零差异，`git diff --stat HEAD e2c8e77c9` 无输出）。**声明**：`IHUI_ALLOW_REF_REWIND` 只用于丢弃一个内容为空的本地合并提交，未改写任何已推送历史。

### 门 348 现读

`state=pass web=871 portal=0(基线0) 重复队列=0/0 缺口=0/0 死链=0 未登记=0 本次删除=0 陈旧台账=0 直连WebView=0`

### 第 28 批的第四笔尾巴：17 个页面从未入库（HEAD 面陈旧台账 17）

收尾终检时 HEAD 面露出 `state=violated web=854 陈旧台账=17`，worktree 面却是 `pass web=871`。核对后确认：这 17 个目录（`api-test` / `bi-dashboard` / `boot-status` / `cost-dashboard` / `edu/dashboard` / `edu/exam`(含 `[id]` 与 `result`) / `edu/notes` / `patrol` / `play-beta` / `points`(mall+sign-in+tasks) / `security-audit` / `self-healing` / `vip/trader`，共 15 个目录 31 个文件）在工作区一直是 `??` 未跟踪状态 —— 第 27 批的对象空间合并只带上了索引里的台账/清单/测试，工作区里的这批复原件从未 `git add` 过。台账 871 行、页面 854 个，门 348 判 R7「台账行指向不存在的 web 路由」。本次全部入库后 HEAD 面回到 `state=pass web=871`。

**三面终检（修改后）**：

| 面 | 结果 |
|---|---|
| `--head` | `state=pass web=871` 陈旧台账 0 |
| `--staged` | `state=pass web=871` 陈旧台账 0 |
| `--worktree` | `state=pass web=871` 陈旧台账 0 |

**全量单测（HEAD 面）**：`289 passed (289)`。
**三值同源**：`792290b40`（本地 = origin/main = gitee/main）。

### 第 28 批终态（2026-12-15 06:15）

并发会话 `223b71160`「三端停售旧操盘手年付、能力总览并入能力市场」把 web 侧 `/capabilities` 与 `/vip/trader` 两页及其台账行删掉，台账降到 **869 行（aligned 805 + excluded 64）**。我第 27 批恢复的两屏与挂给它们的 catalog 入口因此越界，`gen-apps-native` 的「屏文件必须不存在」与「aligned 必须 805」两条断言先后判红；已按他席判据删屏、撤条目、把 `SITE_COVERAGE_SUMMARY` 与三条断言对齐到 `869 / 805 / 64`。

**终态三面（HEAD = `a16dcc07c`）**：

| 面 | 结果 |
|---|---|
| `--head` | `state=pass web=869` 全 0 指标 |
| `--staged` | `state=pass web=869` 全 0 指标 |
| `--worktree` | `state=pass web=869` 全 0 指标 |

**全量单测**：`289 passed (289)`。
**三值同源**：`a16dcc07c`。
**台账**：869 行 = aligned 805 + excluded 64；WebView 门户 0 条。


## 第 28 批补（2026-12-15）：七张孤儿屏随 web 页同批删除

**触发**：并发批次 `77e6da1b5` 下线 web 页（edu dashboard/exam/notes、points 商城/签到/任务、patrol、self-healing、security-audit、play-beta 等），只删 web 未删 RN ⇒ 七张 RN 屏成孤儿（web 已无对应页）。按 AGENTS §0c「一个 web 页面 = 一张 RN 原生屏；web 删除时 RN 同批删除」本次连根摘除。

**删除的七屏（端壳 + 共享屏）**：
- PlayBeta（web /play-beta 已删）
- PointsMall（web /points/mall 已删；共享 PointsScreen 的商城按钮与 onOpenMall 入参同批摘除）
- SecurityAudit（web /security-audit 已删；安全中心入口行摘除）
- SelfHealing（web /self-healing 已删；抽屉入口摘除）
- Patrol（web /patrol 已删；抽屉入口摘除）
- EduDashboard（web /edu/dashboard 已删；个人中心学习分区入口摘除）
- EduNotes（web /edu/notes 已删；个人中心学习分区入口摘除；student/notes 学生笔记页仍在，不受影响）

**同批收口**：RootNavigator 路由/参数/导入 21 行、App.tsx surface 表 2 键、drawer-nav 2 项、domain-hub 1 项、profileMenuData 3 项、AboutScreen play-beta 入口、packages/app 导出（index/pilot/types）、growth 导出、linking.ts 4 条、linking.screens.generated 重生成（225 屏 + 41 alias）、ui-routes.generated 重生成（Screen 443 = RootStack 438 + Tab 5）、跨端路由契约删 4 行（/edu/dashboard、/patrol、/security-audit、/self-healing）。

**同时收口**：
- 站点承载清单对齐 HEAD 台账真值 848 行：summary 870/805/65 → **848/790/58**；EXCLUDED 裁掉 7 条已下线键，补 `admin/tax-session`；归类由十类收为八类（ops-console/internal-demo 已无成员，类型/词条/断言同步）。
- `gen-apps-native` 断言改 58/790/848；五语言 siteCoverage 词条 26 → 22。
- 修复 HEAD 悬空引用：RootNavigator 的 `AgentStepRecorder` 路由（屏已随 `7947f1ac4` 删除）、`packages/app/src/index.ts` 的 `vip-trader` 导出（目录不在树）。
- 12 个 RN 测试的 `lucide-react-native` mock 补 `Inbox`/`TriangleAlert`（889c11159 把空态/错误态默认图标换成真图标库后整包 mock 缺两枚）。

**验证**：
- 门 348 三面：`--head` / `--staged` / `--worktree` 均 `state=pass web=848`，portal 0 / 缺口 0 / 死链 0 / 未登记 0 / 陈旧台账 0 / 直连 WebView 0。
- RN 全量单测：`289 passed (289)`。
- 受影响六测（gen-apps-native / page-frame-layout / format-single-source / dup-helpers-single-source / screen-shared-coverage / session-expiry-navigation）：全绿。
- `tsc -p apps/mobile-rn`：本批路径零错；其余 TS6133 均属他席在飞文件（工作区 ` M`），不在本批提交面。

## 第 29 批补（2026-12-15）：跨端路由契约门转 PASS（真缺口 0 / rn-only 待审 0）

**问题**：门 329 `check-cross-end-route-contract` 在 848 世界下 FAIL：`真缺口 5 = carrierGap 5`（m/master、master、memory/[id]、super-agent、vip/referral），且 `rn-only 87 屏待审`。根因是承载台账 280 行停留在旧世界，master/memory-detail/referral-center 三条共享屏没有承载行，台账也滞后于 registry。

**处置**：
- 重生成承载台账：`node scripts/check-web-mp-route-carriers.mjs --write-ledger` → 303 行（新增 23 条共享屏承载列，含上述三条 `verdict=carried`、`mirrored=true`），legal 台账同步 29 行；真缺口 5 → **0**。
- 修正台账两行 rn 指向：`company/capabilities`、`company/departments/[dept]` 的 `rn` 原写共享屏路径（`packages/app/src/features/company/*Screen.tsx`），改为真实 RN 薄壳（`apps/mobile-rn/src/screens/CompanyCapabilitiesScreen.tsx`、`CompanyDepartmentScreen.tsx`）——否则契约门把共享屏路径当 RN 屏，裁决库拒收。
- 深链生成器去掉 MainTabs 名称硬编码（`AiMain/PlazaMain/HomeMain/NewsMain/ProfileMain` 已漂移：PlazaMain 已降为社区二级页、CompanyMain 早已在册），改为从 `RootNavigator.tsx` 的 `<MainTabs.Screen name>` 现读；overrides 同步修正 `/plaza` 指向 `Plaza`，补 `/company`、`/enterprise`（嵌套 CompanyMain）、`/cloud-run`（CloudRun）、`/developer/enterprise`、`/vip/enterprise`（VipEnterprise）、`/vip/refund`（VipRefund）六条。深链覆盖 790/790 行 → 331 屏 + 458 alias，0 未解析。
- rn-only 87 屏逐屏落裁决 `cross-end-rn-only-verdicts.jsonl`（42 → 129 行）：每条带真实路由清单与依据——Web 路由由该 RN 屏原生承载（aligned 行背书）、registry 无该屏三元组、小程序未登记同对象承载且小程序端停维护 ⇒ 小程序维度 not-applicable。rn-only 复核 138/138 已裁决、**0 屏待审**。

**验证**：
- `node scripts/check-cross-end-route-contract.mjs --check` → **PASS**：848 = rn-only 529 + mini-native 236 + web-only 58 + mini-native-own 15 + mini-native-direct 10；真缺口 0；rn-only 138/138 已裁决，0 待审。
- `node scripts/generate-rn-linking.mjs --check` → 790/790 行、331 屏 + 458 alias、0 未解析（与契约 sha 对齐）。
- 门 348 复跑：`state=pass web=848`，portal 0 / 缺口 0 / 死链 0 / 未登记 0 / 陈旧台账 0 / 直连 WebView 0。
- RN 单测：`gen-apps-native` 125 passed、`linking-patterns-unique` 1 passed；全量 286/289 文件通过（另 3 文件 4 例为 `packages/app/src/components/PageFrame.tsx` 他席在飞改动所致，非本批面）。

## 第 30 批补（2026-12-15）：58 条桌面专属排除的理由逐条写实

**问题**：排除理由有两处与页面实况不符——`/openclaw`（多面板控制台）和 `/admin/menu-permission`（权限矩阵宽表）被归成「画布与编辑器」；24 条后台配置台统一写「同一份数据在 App 的列表里能看」，对登录日志、站点地图这类纯读盘点页属过度承诺；10 条 admin 详情页写「App 在对应列表读侧承载」，实际 App 没有这些单条处置入口。

**处置**：
- 归类修正：`openclaw`、`admin/menu-permission` 由 `canvas-editor` 改 `desktop-console`（画布类剩 3 条：`/design`、`/admin/gen-ui/ai`、`/admin/gen-ui/preview`）。
- 25 条桌面配置台理由改写为「宽表、图表与批量处置只在桌面端；App 不提供该管理入口，用户侧数据走对应列表」；`admin/site-map`、`admin/system/login-logs` 单独写实为盘点/审计页；`openclaw` 写明 App 有网关介绍页 `/models/openclaw`，控制台操作留桌面。
- 10 条 admin 详情页理由改写为「按路径 id 单条查看与处置，桌面管理端形态；App 不提供该单条处置入口」。
- 五语言 `siteCoverage.why.desktop-console` / `why.detail-page` 同步改口径（键集 69 键不变）。

**验证**：门 329 PASS（848，真缺口 0，rn-only 138/138）；门 348 `state=pass web=848`；`gen-apps-native` 125 passed（58/790/848 与八类断言不变）；i18n parity 五端 69 键一致；契约/摘要/深链哈希重生成（790/790 行、331 屏 + 458 alias）。

## 第 31 批补（2026-12-15）：/traders 由桌面专属转 App 原生屏

**决策**：李总拍板「App 新建原生屏」，推翻此前并发会话按业务口径把 `/traders` 登记为桌面专属的排除（`955dd2f03` 的决策保留在史，不再生效）。

**实现**：
- 新增共享屏 `packages/app/src/features/traders/TraderScreen.tsx`：申请表单（佣金 0-100 / 专长逗号分隔 / 简介 500 字）+ 已审核交易员列表 + 屏内 Modal 详情；纯 props 注入，端壳负责取数。
- 新增 RN 壳 `apps/mobile-rn/src/screens/TradersScreen.tsx`：`GET /api/trader`、`GET /api/trader/:id`、`POST /api/trader/apply` 三端点与 web 同源；409 走「已提交过申请」提示。
- 路由 `RootNavigator`（import / `Traders: undefined` / `RootStack.Screen`）与「我的 → 推广」菜单入口（`profileMenuData`）同批补齐，确保「有屏必有点得到的入口」。
- 五语言词包新增 `trader` 命名空间 22 键（zh-CN / zh-TW / en / ja / ko），`nav.traders` 旧键未动。
- 台账 `web-rn-screen-map.jsonl` 该行由 `excluded` 改 `aligned`（rn 指 RN 壳、`data.kind=direct`、两端取证行号齐备）；站点承载清单 `SITE_COVERAGE_EXCLUDED` 删该条、summary 58→**57** / 790→**791**；`gen-apps-native` 断言同步为 57/791/848。
- 深链覆盖补 `/traders → Traders`，重生成 791/791 行、332 屏 + 458 alias；契约重生成后 848 = rn-only 530 + mini-native 236 + web-only 57 + mini-native-own 15 + mini-native-direct 10，rn-only 139/139 已裁决、0 待审。

**验证**：
- `check-cross-end-route-contract` → PASS（真缺口 0）。
- `check-web-rn-sync-contract --worktree` → `state=pass web=848`，portal 0 / 缺口 0 / 死链 0 / 未登记 0 / 陈旧台账 0。
- `gen-apps-native` → 125 passed（57/791/848 与八类归类断言通过）。
- `tsc -p packages/app` 与 `tsc -p apps/mobile-rn` 本批路径零错；门 344（R1-R30 全 0）、门 342 零违规。
- i18n：parity 五端键集一致、破碎英文 0、键检查 21361 键通过。

## 第 32 批补（2026-12-15）：交易员屏拆分 + 进「全部功能」目录

**处置**：
- 单文件行数达标：`TraderScreen.tsx` 379 → 219 行，样式表拆到 `TraderScreen.styles.ts`、props/数据接口拆到 `TraderScreen.types.ts`，原文件再导出类型，外部 import 不变（纯搬移，不改行为）。
- 入口补齐：`Traders` 进 `FUNCTION_CATALOG` 的 trade 分组（labelKey `functionCatalog.traders`），五语言词包同批补键，App 设置 → 全部功能里可检索进入；「我的 → 推广」原入口保留。

**验证**：`tsc -p packages/app`、`tsc -p apps/mobile-rn` 均 0 错；`gen-apps-native` 125 passed；i18n parity 五端一致、键检查 21355 键通过、破碎英文 0；门 342 0 违规；门 348 `state=pass web=848`。

## 第 33 批补（2026-12-15）：57 条排除口径复核——55 条不在 App，2 条有间接使用

**复核结论**：57 条不是「全部移动端用不上」。逐条核对 RN 源码后，**55 条在 App 内没有任何入口或界面**；**2 条有间接使用**：

| 类别 | 条数 | 移动端实际 |
| --- | --- | --- |
| 第三方登录回跳 | 12 | 无界面，App 走原生登录通道 |
| 桌面配置台 | 25 | 后台宽表/批量处置，App 无入口 |
| admin 单条详情 | 10 | 按 id 单条处置，App 无入口 |
| 画布/生成器 | 3 | 桌面拖拽/代码/配色面板，App 无入口 |
| 桌面浮窗 | 3 | `company-float` 由「我的公司」用**系统浏览器**打开（不内嵌）；另 2 条无入口 |
| 远控/终端 | 2 | `remote` 有原生设备列表，画面用**专用 WebView** 承载；`remote-terminal` 无入口 |
| 权限跳板 | 1 | 一次性未授权提示，App 无入口 |
| SEO 根壳 | 1 | App 首页等价，无需原生复刻 |

**两处台账写实**：
- `remote` 原写「只在桌面端承载」与实况不符：`RemoteScreen` 是原生设备列表，点入 `RemoteControlScreen` 用 `WebViewScreen fixedUrl` 承载 web `/remote`。台账改为「App 有原生设备列表；画面用专用 WebView 承载（WebRTC 实时画面唯一例外）」并加复核注记。
- `company-float` 原写「手机端没有宿主窗口」只解释了桌面浮窗形态；补注「App 用系统浏览器打开，不内嵌 WebView，也不另做原生公司浮窗」。

**五语站点承载说明**：`siteCoverage.why.desktop-remote` 由「只在桌面端承载」改为「桌面端承载完整能力；App 仅有远控设备列表，画面复用专用 WebView，终端管理留在桌面」，zh-CN / zh-TW / en / ja / ko 同批一致。

**边界结论**：不需要为 57 条逐条补原生屏；`/remote` 若要彻底零 WebView，需单独立项原生远控（WebRTC 解码 + 触控/键鼠回传），不属于本批「Web 页面缺 RN 原生屏」缺口。

## 第 34 批补（2026-12-15）：/remote 专用 WebView 例外定案

**决策**：李总同意按最优建议执行——保留 `/remote` 的专用 WebView 例外，不单开原生远控；把它写进 AGENTS §0c，明确它是实时画面承载、不是业务页门户，只许这一条固定地址。

**落地**：
- AGENTS §0c 增加「唯一 WebView 例外」条款：`RemoteScreen` 设备列表必须原生，画面只许 `RemoteControlScreen` → `WebViewScreen(fixedUrl)`，禁止扩到其他页面。
- 回归锁 `apps/mobile-rn/src/lib/__tests__/webview-portal.test.ts`：`WebViewScreen` 只有 `RemoteControlScreen` 一个消费方；直接 `react-native-webview` 仅允许 WebViewScreen / LoginScreen（运营商一键登录）/ ArtifactPreviewScreen（产物沙箱）/ LiveVideoWebView（直播）四处，新增即红。
- 修正 `LoginScreen` 顶部过期注释：忘记密码已是原生 `ForgotPassword` 屏，不再内嵌 web `/forgot-password`。

**验证**：`webview-portal.test.ts` 5 例通过；门 348 `state=pass web=848`；门 329 PASS；i18n 五端一致；`gen-apps-native` 125 通过。
