<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# RN → 小程序 镜像缺口账本(自动生成)

> 判据:与 [check-cross-end-screen-coverage.mjs](../scripts/check-cross-end-screen-coverage.mjs) 同一实现(共享屏被小程序页显式镜像的集合);
> 生成命令:`node scripts/report-rn-miniapp-gaps.mjs --write docs/engineering/rn-miniapp-parity-matrix.md`。
> 候选列只是名字 token 线索(不判定),落地时须按该屏实际字段/接口核实。

- 判定面: **HEAD blob**
- 共享屏(真相源): **306**
- 已被小程序显式镜像: **253**
- 缺口合计: **53**(其中已判定 23 / 未判定 30) —— 本行**需要动手的只有 30 条**(= 判为缺页待造 + 未判定);其余 23 条是已判定「不承载」的结清凭据,派单等于重判一遍
- 判定台账: **131** 行 — 路径与口径单源 `scripts/lib/cross-end-verdicts.mjs`
- 台账三档: **缺页待造 0** / **已造页 95** / **不承载 36** — 已造页按台账 evidence 分桶:**已闭环 94** / **需裁决 0** / **真待补 1**
> ⚠ 已造页 95 条**已计入上面的覆盖率**。按台账 evidence 的显式裁决:已闭环 94 条(aligned / 已修复 / 不构成缺口)、**需产品/端侧裁决 0 条**、无显式标记的「真待补」1 条(见文末分桶单)。
> 「真待补 1」只说明台账里没有未裁决条目,**不等于三端功能 100% 对齐**:当前没有未裁决的 blocked 结构/端点缺口；覆盖率本身也不等于功能对齐(§0.3「造好没装车 = 没有」)。旧版把全部 95 条一律派单,是另一种失真,故本单只按台账已写明的结论分桶。

## 缺口清单

| # | 共享屏(域) | RN 候选屏 | 小程序既有页线索 | 状态 | 判定依据 |
|---|---|---|---|---|---|
| 1 | `marketing/AffiliatesScreen` | ★AffiliatesScreen | — | 🔲 未判定 | — |
| 2 | `agent-review-detail/AgentReviewDetailScreen` | ★AgentReviewDetailScreen / AgentDetailScreen | pkg-ai/ai/agent-detail / pkg-user/agent-review-list/index | 🚫 不承载(已判定) | 全仓零渲染消费:RN 侧只有 AgentReviewListScreen(列表,渲染共享屏 agent-review-list),无详情入口、无 <AgentReviewDetailScreen,web 侧 apps/web/app/(main) 下无 agents/*/reviews 一类的详情路由,包内也只有类型再导出 ⇒ 镜像它会产出无数据腿的重复页,判不承载;本屏候选下线(零消费)。 |
| 3 | `agent-teams/AgentTeamsScreen` | AgentCanvasRedirectScreen / AgentCanvasScreen | pages/agent-market/index / pkg-ai/ai/agent | 🔲 未判定 | — |
| 4 | `ai-career/AiCareerScreen` | ★AiCareerScreen / AiAssistantScreen | pkg-ai/ai-career/index / pkg-ai/ai/chat | 🚫 不承载(已判定) | 2026-11-02 复核: 小程序 pkg-ai/ai-career/index 是智能体列表页(index.tsx:5 旧标记/:19-30 消费 aicareer.q1..q21/:53 api.getAgentList/:68 跳 /pkg-ai/agent-dialogue/index),共享屏 AiCareerScreen 是 AI 学业问卷 + 报告导出(:154 career.exportingReport + studentPage.exportReport,:184 career.exportEmptyHint),两侧业务键 0 交集、端点 0 交集 ⇒ 非同源,不参与镜像对账;registry 原条目 84-88 已删除。 |
| 5 | `api-keys/ApiKeysScreen` | ★ApiKeysScreen / ApiSettingsScreen | pkg-about/about/api-settings/index | 🚫 不承载(已判定) | 2026-11-11 复核: 小程序侧该功能层已于 origin/main 2a4dccdfc7 批量提交 87e5810c29 退役(删除 @rn-shells 镜像声明、miniapp-taro i18n apiKeys 命名空间五语言键与配套测试);packages/app 屏本体保留供 web/RN 消费,小程序不再承载 ⇒ not-applicable;本行为合并 6e75e15fc8 落地时对侧撤声明的登记补录(门301 未判定/门302p mirrored-decrease 双销账)。 |
| 6 | `artifacts/ArtifactsScreen` | ★ArtifactsScreen / ★MasterArtifactsScreen | pkg-user/master-artifacts/index | 🚫 不承载(已判定) | RN 原生承载已落地(bdd9129d407 链上 bc817cbc288:薄壳 apps/mobile-rn/src/screens/ArtifactsScreen.tsx + drawer AI 组入口);小程序侧由 web-portal 门户承载(webViewPortal.artifacts 词条五语言已随 bdd9129d40 落,pages/webview 打 /artifacts,同 2026-10-27 letters 判例「功能页进门户不各端再搓原生屏」)⇒ 不镜像,零开发拿功能。 |
| 7 | `company/CompanyCapabilitiesScreen` | ★CompanyCapabilitiesScreen / CompanyDepartmentScreen | pages/company/index / pages/distribution/company/index | 🔲 未判定 | — |
| 8 | `company/CompanyDepartmentScreen` | ★CompanyDepartmentScreen / CompanyCapabilitiesScreen | pages/company/index / pages/distribution/company/index | 🔲 未判定 | — |
| 9 | `compare/CompareScreen` | ★CompareScreen / ★VipCompareScreen | — | 🔲 未判定 | — |
| 10 | `console-table/ConsoleTableScreen` | AdminConsoleScreen / DeveloperConsoleScreen | — | 🚫 不承载(已判定) | packages/app/src/features/console-table/ConsoleTableScreen.tsx:21-25 注释明写「通用控制台列表屏 —— 61 条控制台类页面(models/developer 网关族)的规模化杠杆」,是列配置驱动的通用 UI 杠杆而非一个具体页面;其 RN 消费方为 20 个 edu/developer 薄壳(如 apps/mobile-rn/src/screens/EduGradesScreen.tsx),小程序对应页 apps/miniapp-taro/src/pkg-user/edu-mgmt-grades/index.tsx:5 已各自对齐其 RN 薄壳,不存在也不该造一个「控制台表」页。 |
| 11 | `dashboard/DashboardScreen` | ★DashboardScreen / ★MemberDashboardScreen | pkg-user/member-dashboard/index | 🚫 不承载(已判定) | packages/app/src/features/dashboard/DashboardScreen.tsx:24 是全注入式指标看板(items/renderLoading/renderEmpty 全靠平台注入),RN 壳 apps/mobile-rn/src/screens/DashboardScreen.tsx:60 的数据源是 /api/admin/error-dashboard/stats 管理端错误看板;小程序 app.config.ts 无 admin 页,不由小程序承载,判 not-applicable。 |
| 12 | `dev-enter-cover/DevEnterCoverScreen` | ★DevEnterCoverScreen / DevEnterScreen | pkg-ai/dev-enter/model-edit/index / pkg-ai/dev-space/index | 🚫 不承载(已判定) | 2026-11-06 复核: 开发者空间封面与开发者空间首页业务对象零交集;原开发者空间封面旧页已于 2026-12-17 重复路由收敛中下线,developer/DeveloperScreen 现由 pkg-ai/dev-space/index 承载 ⇒ 不承载该屏。 |
| 13 | `domain-hub/DomainHubScreen` | ★DomainHubScreen | — | 🚫 不承载(已判定) | packages/app/src/features/domain-hub/DomainHubScreen.tsx:16 头注自述跨端共享域入口二级屏(G-921),条目全靠平台注入(DomainHubItem key/label/icon),RN 壳 apps/mobile-rn/src/screens/DomainHubScreen.tsx:19 是 P3 侧边栏收敛用的域入口;小程序 app.config.ts:260-303 只有 5 tab+分包、无侧边栏形态,判通用导航组件屏 not-applicable。 |
| 14 | `download/DownloadHubScreen` | ★DownloadHubScreen | — | 🔲 未判定 | — |
| 15 | `edu-ai/EduAiMarkingScreen` | ★EduAiMarkingScreen / EduAiHubScreen | pkg-mirror2/edu-ai-hub/index / pkg-mirror2/edu-ai-video-compose/index | 🔲 未判定 | — |
| 16 | `growth/FreeAiScreen` | ★FreeAiScreen / AiAssistantScreen | pkg-ai/ai/chat / pkg-ai/ai/history | 🔲 未判定 | — |
| 17 | `function-catalog/FunctionCatalogScreen` | ★FunctionCatalogScreen / CourseCatalogScreen | pkg-mirror/course-catalog/index | 🔲 未判定 | — |
| 18 | `gen-ui-audit/GenUiAuditVerifyScreen` | ★GenUiAuditVerifyScreen / CertVerifyScreen | pkg-user/cert-verify/index / pkg-user/identity-verify/index | 🔲 未判定 | — |
| 19 | `groups/GroupsScreen` | ★GroupsScreen | — | 🚫 不承载(已判定) | 2026-11-11 复核: 小程序侧该功能层已于 origin/main 2a4dccdfc7 批量提交 87e5810c29 退役(删除 @rn-shells 镜像声明、miniapp-taro i18n groups 命名空间五语言键与配套测试);packages/app 屏本体保留供 web/RN 消费,小程序不再承载 ⇒ not-applicable;本行为合并 6e75e15fc8 落地时对侧撤声明的登记补录(门301 未判定/门302p mirrored-decrease 双销账)。 |
| 20 | `home-dashboard/HomeDashboardScreen` | DashboardScreen / HomeScreen | pkg-user/member-dashboard/index / pkg-mirror2/home/index | 🚫 不承载(已判定) | 小程序首页是原生 tabBar 首屏落点 apps/miniapp-taro/src/pages/index/index.tsx(133 行,原生 tabBar「智汇社区」切回也走这条重定向),页面与小程序容器/tabBar 布局强绑定;共享屏 home-dashboard 的问候/公告/进度三段由 RN 与 Web 消费,小程序首屏自写、不渲染该屏。判不承载。证据:apps/miniapp-taro/src/pages/index/index.tsx:14 与 :32(注释写明原生 tabBar 落点与二次进入缓存语义)。 |
| 21 | `legal-doc/LegalDocScreen` | ★LegalDocScreen / KnowledgeDocScreen | pkg-user/legal-docs-hub/index / pkg-mirror/knowledge-doc/index | 🚫 不承载(已判定) | 头注自述为通用静态页(隐私政策/用户协议/Cookie 政策等,packages/app/src/features/legal-doc/LegalDocScreen.tsx:16),是多页共用杠杆而非具体页面,RN 侧亦无壳;小程序端每个具体法律页各有专属共享屏并已镜像(apps/miniapp-taro/src/pkg-about/about/privacy.tsx:4 镜像 privacy)=> 不由小程序端单独承载 |
| 22 | `login/LoginScreen` | ★LoginScreen / ★ScanLoginScreen | — | 🚫 不承载(已判定) | 机主定档小程序端不该有登录页,login 页已整个删除,登录只剩我的 tab 上的弹窗一个宿主(apps/miniapp-taro/src/app.config.ts:17);共享屏是 RN 端 4-tab 完整版(packages/app/src/features/login/LoginScreen.tsx:43),本就不由小程序承载 => not-applicable |
| 23 | `master/MasterApprovalsScreen` | ★MasterApprovalsScreen / MasterAgentChatScreen | pkg-user/master-approvals/index / pages/master/index | 🔲 未判定 | — |
| 24 | `master/MasterArtifactsScreen` | ★MasterArtifactsScreen / ArtifactsScreen | pkg-user/master-artifacts/index / pages/master/index | 🔲 未判定 | — |
| 25 | `master/MasterExpandScreen` | ★MasterExpandScreen / MasterAgentChatScreen | pages/master/index / pkg-user/master-tasks/index | 🔲 未判定 | — |
| 26 | `master/MasterHealthScreen` | ★MasterHealthScreen / MasterAgentChatScreen | pages/master/index / pkg-user/master-tasks/index | 🔲 未判定 | — |
| 27 | `master/MasterLedgerScreen` | ★MasterLedgerScreen / MasterAgentChatScreen | pages/master/index / pkg-user/master-tasks/index | 🔲 未判定 | — |
| 28 | `master/MasterMonetizeScreen` | ★MasterMonetizeScreen / MasterAgentChatScreen | pages/master/index / pkg-user/master-tasks/index | 🔲 未判定 | — |
| 29 | `master/MasterOrgScreen` | ★MasterOrgScreen / MasterAgentChatScreen | pages/master/index / pkg-user/master-tasks/index | 🔲 未判定 | — |
| 30 | `master/MasterScheduleScreen` | ★MasterScheduleScreen / EduChildScheduleScreen | pages/master/index / pkg-user/edu-child/schedule/index | 🔲 未判定 | — |
| 31 | `master/MasterTasksScreen` | ★MasterTasksScreen / MasterAgentChatScreen | pkg-user/master-tasks/index / pages/master/index | 🔲 未判定 | — |
| 32 | `mcp-store/McpStoreScreen` | ★McpStoreScreen / McpProjectsScreen | — | 🚫 不承载(已判定) | 该屏是 MCP Server 管理与安装能力,对应 Web /mcp-store(apps/mobile-rn/src/screens/McpStoreScreen.tsx:24),RN 侧入口全在开发者工作台屏(PatrolScreen/RepoWikiScreen/SelfHealingScreen/TeamMemoryScreen),小程序端无对应工作台域,apps/miniapp-taro/src/api/index.ts 无 mcp 端点 => 桌面/开发端专属 |
| 33 | `more-course/MoreCourseScreen` | ★MoreCourseScreen / CourseAnnexScreen | pkg-mirror2/more-course/index / pkg-learn/course/list | 🚫 不承载(已判定) | RN 壳为端内独占课程列表(迁移守门显式豁免 expires 2027-06-30),共享屏全仓零渲染调用方(仅 barrel 导出),孤儿;小程序页承载 @rn-shells 壳本体;2026-11-01 已订正 pkg-mirror2/more-course 页顶声明 |
| 34 | `growth/NewsletterScreen` | ★NewsletterScreen | — | 🔲 未判定 | — |
| 35 | `models/OpenClawScreen` | ★OpenClawScreen | — | 🔲 未判定 | — |
| 36 | `plaza-cover/PlazaCoverScreen` | ★PlazaCoverScreen / AigcCoverScreen | pkg-content/plaza/cover/index / pkg-ai/model-plaza/index | 🚫 不承载(已判定) | 2026-11-06 复核:小程序无「广场引导封面」页。pkg-content/plaza/cover/index 实为开发者空间(docs/engineering/miniapp-shell-backlog.md:152 已判其原挂 PlazaCoverScreen 为假;本支页顶 :5 述明并改挂 DeveloperScreen,RN DeveloperScreen.tsx:162 真消费)。RN 侧 PlazaCoverScreen 是 plaza 入口封面(cover + features + 进入广场/发布需求),小程序从 pages/plaza/index/index 直接进广场,无该封面页 ⇒ 不承载;registry 原条目已删除。 |
| 37 | `point-history/PointHistoryScreen` | ★PointHistoryScreen / ConversationHistoryScreen | pkg-ai/ai/history / pkg-learn/live/history | 🔲 未判定 | — |
| 38 | `points-record/PointsRecordScreen` | ★PointsRecordScreen / IcpRecordScreen | pkg-about/about/icp-record/index / pkg-about/about/model-record/index | 🏗 已造页(台账结清凭据;功能对齐与否见文末分桶单) | 2026-11-01 三端实测复核定档 aligned: RN 壳取数端点与 web 同源(GET /points/records?page&pageSize&type(all/earn/spend),回 {list,total,balance}),共享屏回调齐备,小程序经 @rn-shells 承载。证据: apps/mobile-rn/src/screens/PointsRecordScreen.tsx:33-42(真实取数,balance 单独回填)+:61(切 tab 生效);apps/api/src/routes/gamification.ts:136-160(/points/records 复用 findPointTransactions 并附 balance);apps/web/app/(main)/points/page.tsx:52-56(web 走 /api/points/transactions,同函数取数) |
| 39 | `points/PointsScreen` | ★PointsRecordScreen / ★PointsScreen | — | 🏗 已造页(台账结清凭据;功能对齐与否见文末分桶单) | 2026-11-01 三端实测复核定档 aligned: RN 壳取数端点与 web 同源(GET /api/points; GET /api/points/transactions; GET /api/levels/current; GET /api/sign-in/today; POST /api/sign-in),共享屏回调齐备,小程序经 @rn-shells 承载。证据: apps/mobile-rn/src/screens/PointsScreen.tsx:101-103,121,158,200-203; apps/web/app/(main)/points/page.tsx:44,55,60,72; apps/miniapp-taro/src/rn-compat/route-map.generated.ts:199,201,246 |
| 40 | `marketing/ProductsScreen` | ★ProductsScreen | — | 🔲 未判定 | — |
| 41 | `repo-wiki/RepoWikiScreen` | ★RepoWikiScreen | — | 🚫 不承载(已判定) | 2026-11-11 复核: 小程序侧该功能层已于 origin/main 2a4dccdfc7 批量提交 87e5810c29 退役(删除 @rn-shells 镜像声明、miniapp-taro i18n repoWiki 命名空间五语言键与配套测试);packages/app 屏本体保留供 web/RN 消费,小程序不再承载 ⇒ not-applicable;本行为合并 6e75e15fc8 落地时对侧撤声明的登记补录(门301 未判定/门302p mirrored-decrease 双销账)。 |
| 42 | `resources/ResourceEditScreen` | ★ResourceEditScreen / AgentEditScreen | pkg-ai/business-card-edit/index / pkg-ai/dev-enter/model-edit/index | 🔲 未判定 | — |
| 43 | `marketing/ServicesScreen` | ★ServicesScreen | — | 🔲 未判定 | — |
| 44 | `settings-hub/SettingsHubScreen` | ★ApiSettingsScreen / ★ChatSettingsScreen | pkg-user/user/settings / pkg-user/llm-settings/index | 🚫 不承载(已判定) | 小程序有独立设置中心 apps/miniapp-taro/src/pages/setting/index.tsx(11.6KB)加 cache/theme/language/notification/privacy 五个子页,分页更细、入口集合与共享屏 settings-hub 的 receipt/link/activity 项不同;端内不渲染该屏。判不承载,等价职能由 pages/setting 五个子页承担。证据:apps/miniapp-taro/src/pages/setting/ 目录下 index.tsx + cache/theme/language/notification/privacy 五个页面文件均存在。 |
| 45 | `site-coverage/SiteCoverageScreen` | ★SiteCoverageScreen | — | 🔲 未判定 | — |
| 46 | `skills-market/SkillMarketPurchasesScreen` | ★SkillMarketPurchasesScreen / SkillMarketDetailScreen | pkg-user/skill-market-detail/index / pkg-user/skill-market-list/index | 🚫 不承载(已判定) | 2026-11-28 复核:小程序端未建技能市场购买记录页;web /skills-market/purchases 与 RN SkillMarketPurchases 屏承载同一数据契约 GET /api/skills/market/purchases,小程序侧入口在技能市场列表屏内不存在购买记录专页,不以共享屏再造第二套小程序壳。证据: apps/web/app/(main)/skills-market/purchases/page.tsx; apps/mobile-rn/src/screens/SkillMarketPurchasesScreen.tsx:16,125; packages/app/src/features/skills-market/SkillMarketPurchasesScreen.tsx:61 |
| 47 | `marketing/SponsorScreen` | ★SponsorScreen | — | 🔲 未判定 | — |
| 48 | `study-index/StudyIndexScreen` | ★EduChildStudyPlansScreen / ★EduTeacherStudyPlanScreen | pkg-user/edu-child/study-plans/index / pkg-user/edu-teacher-study-plan/index | 🚫 不承载(已判定) | 2026-11-06 复核: 小程序 pages/study/index 页顶 :5 已改挂 study-progress/StudyProgressScreen,页面取 getStudyInfo/getStudyRecords(:12)是学情进度;study-index/StudyIndexScreen 头注自述「AI 视频页」(课程视频预览/双列卡片/赛道 chip, :6-13),两处业务对象 0 交集 ⇒ 不承载该屏;registry 原条目已删除,同一 route 归 StudyProgressScreen。 |
| 49 | `switch-prefs/SwitchPrefsScreen` | — | — | 🚫 不承载(已判定) | 头注自述为通用杠杆屏:packages/app/src/features/switch-prefs/SwitchPrefsScreen.tsx:13-14「通用开关偏好屏 —— 开关型设置页(developer/notifications、developer/settings、settings/preferences 等)的规模化杠杆…本屏纯 UI」;RN 端无同名屏,只有薄壳 apps/mobile-rn/src/screens/DeveloperSettingsScreen.tsx:107 与 DeveloperNotificationsScreen.tsx:90 传 items,故该通用组件屏不该由小程序单页承载。 |
| 50 | `team-knowledge/TeamKnowledgeScreen` | ★TeamKnowledgeScreen / KnowledgeBaseEditScreen | pkg-user/team-workspace/index / pkg-user/knowledge-planet/index | 🚫 不承载(已判定) | 2026-11-11 复核: 小程序侧该功能层已于 origin/main 2a4dccdfc7 批量提交 87e5810c29 退役(删除 @rn-shells 镜像声明、miniapp-taro i18n teamKnowledge 命名空间五语言键与配套测试);packages/app 屏本体保留供 web/RN 消费,小程序不再承载 ⇒ not-applicable;本行为合并 6e75e15fc8 落地时对侧撤声明的登记补录(门301 未判定/门302p mirrored-decrease 双销账)。 |
| 51 | `token-value/TokenValueScreen` | ★TokenValueScreen | — | 🔲 未判定 | — |
| 52 | `traders/TraderScreen` | — | — | 🔲 未判定 | — |
| 53 | `use-cases/UseCaseScreen` | ★UseCaseScreen / ComputerUseScreen | — | 🔲 未判定 | — |

> 合计 53 条;标 ★ 的是名字完全匹配(仍需核实功能对应)。
> 状态列口径:**🔲 未判定** = 没人验过,需派单取证;**🧱 缺页** = 已验过且小程序端确实没有对应页(应造页);**🚫 不承载** = 已验过且该屏本就不该由小程序承载(不造页);**🏗 已造页** = 该屏已被小程序页显式镜像、已核验**结清**(判据单源 scripts/lib/cross-end-verdicts.mjs),它**不进本表**(本表只收未被镜像的屏),其功能对齐与否一律看文末 evidence 分桶单,不得在本列读成待办。

## 已造页 · 功能对齐分桶(已计入覆盖率)

> 分类依据:台账 `evidence` 里**已显式写出**的裁决前缀(`定档 aligned` / `复核后已修复` / `不构成缺口` / `[no-change-needed]` ⇒ 已闭环;`[blocked-*]` / `[mobile-only]` / `端内已尽可修` ⇒ 需裁决)。**未命中任何标记一律留「真待补」**;不新增判据、不改 `VERDICT_KINDS`,证据过期请改台账 evidence。

### 🔴 真待补(1)

| # | 共享屏 | 阻塞类别 | 归属 | 裁决人 | 复核日 | 判定依据 |
|---|---|---|---|---|---|---|
| 1 | `packages/app/src/features/bank-card/BankCardScreen.tsx` | —(未登记) | — | 待裁决 | — | 2026-11-27 BankCard 写闭环后复核：GET /wallet/bank-cards 合并显式绑定卡与 withdrawal_flows.account_info 历史投影，掩码去重、默认最前；新增 POST/DELETE/PATCH 写端点，历史投影 readOnly 不可删/不可设默认，完整卡号 AES-256-GCM 加密不落客户端；RN 壳注入写回调，小程序渲染同一 RN 壳。 |

> 合计:已造页 95 条 = 已闭环 94 + 需裁决 0 + 真待补 1。只有「真待补」需要按对应共享屏补齐取数/交互/跳转;「已闭环」是台账自己写明的结论,不是本器新判的。
> 侧车 `scripts/data/miniapp-blocked-ledger.jsonl` 只做 join 增列,**不参与分桶**(真相源仍是 evidence 正则,`VERDICT_KINDS` 与 131 行主台账均未改动):登记 0 / 未登记 0 / 坏行 0 / 腐烂 0 / 标签不符 0 / 到期 0 / 重复 0;待产品裁决 0 条(`decidedBy` 空是正常态,本器不替产品拍板)。任一异常都只会让本单多报并保留该行的 blocked 桶,绝不静默放行。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
