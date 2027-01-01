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
- 共享屏(真相源): **308**
- 已被小程序显式镜像: **293**
- 缺口合计: **15**(其中已判定 15 / 未判定 0) —— 本行**需要动手的只有 0 条**(= 判为缺页待造 + 未判定);其余 15 条是已判定「不承载」的结清凭据,派单等于重判一遍
- 判定台账: **133** 行 — 路径与口径单源 `scripts/lib/cross-end-verdicts.mjs`
- 台账三档: **缺页待造 0** / **已造页 93** / **不承载 40** — 已造页按台账 evidence 分桶:**已闭环 93** / **需裁决 0** / **真待补 0**
> ⚠ 已造页 93 条**已计入上面的覆盖率**。按台账 evidence 的显式裁决:已闭环 93 条(aligned / 已修复 / 不构成缺口)、**需产品/端侧裁决 0 条**、无显式标记的「真待补」0 条(见文末分桶单)。
> 「真待补 0」只说明台账里没有未裁决条目,**不等于三端功能 100% 对齐**:当前没有未裁决的 blocked 结构/端点缺口；覆盖率本身也不等于功能对齐(§0.3「造好没装车 = 没有」)。旧版把全部 93 条一律派单,是另一种失真,故本单只按台账已写明的结论分桶。

## 缺口清单

| # | 共享屏(域) | RN 候选屏 | 小程序既有页线索 | 状态 | 判定依据 |
|---|---|---|---|---|---|
| 1 | `ai-career/AiCareerScreen` | ★AiCareerScreen / AiAssistantScreen | pkg-ai/ai-career/index / pkg-ai/ai/chat | 🚫 不承载(已判定) | 2026-11-02 复核: 小程序 pkg-ai/ai-career/index 是智能体列表页(index.tsx:5 旧标记/:19-30 消费 aicareer.q1..q21/:53 api.getAgentList/:68 跳 /pkg-ai/agent-dialogue/index),共享屏 AiCareerScreen 是 AI 学业问卷 + 报告导出(:154 career.exportingReport + studentPage.exportReport,:184 career.exportEmptyHint),两侧业务键 0 交集、端点 0 交集 ⇒ 非同源,不参与镜像对账;registry 原条目 84-88 已删除。 |
| 2 | `console-table/ConsoleTableScreen` | AdminConsoleScreen / DeveloperConsoleScreen | pkg-mirror3/a2-a-console/index / pkg-mirror3/admin-console/index | 🚫 不承载(已判定) | packages/app/src/features/console-table/ConsoleTableScreen.tsx:21-25 注释明写「通用控制台列表屏 —— 61 条控制台类页面(models/developer 网关族)的规模化杠杆」,是列配置驱动的通用 UI 杠杆而非一个具体页面;其 RN 消费方为 20 个 edu/developer 薄壳(如 apps/mobile-rn/src/screens/EduGradesScreen.tsx),小程序对应页 apps/miniapp-taro/src/pkg-user/edu-mgmt-grades/index.tsx:5 已各自对齐其 RN 薄壳,不存在也不该造一个「控制台表」页。 |
| 3 | `dev-enter-cover/DevEnterCoverScreen` | ★DevEnterCoverScreen / DevEnterScreen | pkg-ai/dev-enter/model-edit/index / pkg-ai/dev-space/index | 🚫 不承载(已判定) | 2026-11-06 复核: 开发者空间封面与开发者空间首页业务对象零交集;原开发者空间封面旧页已于 2026-12-17 重复路由收敛中下线,developer/DeveloperScreen 现由 pkg-ai/dev-space/index 承载 ⇒ 不承载该屏。 |
| 4 | `health/HealthScreen` | ★HealthScreen / ★MasterHealthScreen | pkg-mirror/master-health/index | 🚫 不承载(已判定) | 2026-12-23 小程序维度复核：RN 实际路由 Hospital 由 HospitalScreen 承载（apps/mobile-rn/src/navigation/RootNavigator.tsx:1820），其设备健康同步依赖 getDeviceHealthNative（apps/mobile-rn/src/features/health/health-device-native.ts:4 引 expo-modules-core）；小程序无原生健康数据桥，gen-miniapp-mirror 壳闭包亦判 expo-modules-core 未承载 ⇒ 不承载；手动健康记录/对话由 App 承载。 |
| 5 | `home-dashboard/HomeDashboardScreen` | DashboardScreen / HomeScreen | pkg-user/member-dashboard/index / pkg-mirror2/home/index | 🚫 不承载(已判定) | 小程序首页是原生 tabBar 首屏落点 apps/miniapp-taro/src/pages/index/index.tsx(133 行,原生 tabBar「智汇社区」切回也走这条重定向),页面与小程序容器/tabBar 布局强绑定;共享屏 home-dashboard 的问候/公告/进度三段由 RN 与 Web 消费,小程序首屏自写、不渲染该屏。判不承载。证据:apps/miniapp-taro/src/pages/index/index.tsx:14 与 :32(注释写明原生 tabBar 落点与二次进入缓存语义)。 |
| 6 | `legal-doc/LegalDocScreen` | ★LegalDocScreen / KnowledgeDocScreen | pkg-user/legal-docs-hub/index / pkg-mirror/knowledge-doc/index | 🚫 不承载(已判定) | 头注自述为通用静态页(隐私政策/用户协议/Cookie 政策等,packages/app/src/features/legal-doc/LegalDocScreen.tsx:16),是多页共用杠杆而非具体页面,RN 侧亦无壳;小程序端每个具体法律页各有专属共享屏并已镜像(apps/miniapp-taro/src/pkg-about/about/privacy.tsx:4 镜像 privacy)=> 不由小程序端单独承载 |
| 7 | `login/LoginScreen` | ★LoginScreen / ★ScanLoginScreen | pkg-mirror3/scan-login/index | 🚫 不承载(已判定) | 机主定档小程序端不该有登录页,login 页已整个删除,登录只剩我的 tab 上的弹窗一个宿主(apps/miniapp-taro/src/app.config.ts:17);共享屏是 RN 端 4-tab 完整版(packages/app/src/features/login/LoginScreen.tsx:43),本就不由小程序承载 => not-applicable |
| 8 | `more-course/MoreCourseScreen` | ★MoreCourseScreen / CourseAnnexScreen | pkg-mirror2/more-course/index / pkg-learn/course/list | 🚫 不承载(已判定) | RN 壳为端内独占课程列表(迁移守门显式豁免 expires 2027-06-30),共享屏全仓零渲染调用方(仅 barrel 导出),孤儿;小程序页承载 @rn-shells 壳本体;2026-11-01 已订正 pkg-mirror2/more-course 页顶声明 |
| 9 | `remote-control/NativeRemoteControlScreen` | ★NativeRemoteControlScreen / RemoteControlScreen | pkg-mirror3/remote-control/index / pkg-mirror3/remote/index | 🚫 不承载(已判定) | 2027-01-01 复核：共享屏 NativeRemoteControlScreen 是手机→电脑原生全屏远控（头注 :6-10 明示原生视频视图与 HUD 由 RN 宿主注入、本文件仅服务端侧原生远控屏，:25 引 react-native BackHandler）；RN 壳 apps/mobile-rn/src/screens/NativeRemoteControlScreen.tsx:52 注入 MediaCodec 原生视图与 NativeRemoteControlHud（:11 引原生视图）；小程序无原生远控视频解码/触控回传能力，pkg-mirror3/remote-control/index:7 经 RN RemoteControlScreen 仅走 WebView 回退，不承载该原生共享屏 ⇒ not-applicable；Web /remote 由 Web 控制台与专用 WebView 承载（web-rn-screen-map.jsonl:404 status=excluded）。 |
| 10 | `plaza-cover/PlazaCoverScreen` | ★PlazaCoverScreen / AigcCoverScreen | pkg-content/plaza/cover/index / pkg-ai/model-plaza/index | 🚫 不承载(已判定) | 2026-11-06 复核:小程序无「广场引导封面」页。pkg-content/plaza/cover/index 实为开发者空间(docs/engineering/miniapp-shell-backlog.md:152 已判其原挂 PlazaCoverScreen 为假;本支页顶 :5 述明并改挂 DeveloperScreen,RN DeveloperScreen.tsx:162 真消费)。RN 侧 PlazaCoverScreen 是 plaza 入口封面(cover + features + 进入广场/发布需求),小程序从 pages/plaza/index/index 直接进广场,无该封面页 ⇒ 不承载;registry 原条目已删除。 |
| 11 | `points/PointsScreen` | ★PointsRecordScreen | pkg-mirror3/points-record/index | 🚫 不承载(已判定) | 2026-12-24 小程序维度复核：小程序只承载积分明细页 apps/miniapp-taro/src/pkg-mirror3/points-record/index.tsx（registry → PointsRecordScreen）与积分规则页 apps/miniapp-taro/src/pkg-mirror3/point-rule/index.tsx；apps/miniapp-taro/src/app.config.ts 无积分中心页（pkg-mirror3/points/index 不存在），apps/miniapp-taro/src/api/index.ts 只有积分明细交易接口适配，无 /api/points 总览、/api/sign-in/today 签到或任务入口调用，全仓也无页面声明镜像 PointsScreen。PointsScreen 是 RN/Web 的积分中心总览屏，小程序无对应数据腿与入口，强补会造无数据重复页 ⇒ 不承载；旧 generated 裁决（route pkg-mirror3/points/index）对应页面已不存在，按现读收口。 |
| 12 | `set-need/SetNeedScreen` | ★SetNeedScreen | pkg-content/plaza/set-need/index | 🚫 不承载(已判定) | 2026-12-24 复核：共享屏 packages/app/src/features/set-need/SetNeedScreen.tsx:25-39 是需求发布表单（title/description/lowestPrice/peakPrice/contact/cycle/imgs）；小程序 apps/miniapp-taro/src/pkg-content/plaza/set-need/index.tsx:81-92 注释与实现均为偏好选择（categories/level/budget），业务键 0 交集，两端非同一产品对象；registry 原条目已删除，小程序侧按壳台账 not-applicable 处理，不以共享屏再造第二套需求表单。证据: 页面注释第81/91-92行；共享屏 props 第25-39行。 |
| 13 | `settings-hub/SettingsHubScreen` | ★ApiSettingsScreen / ★ChatSettingsScreen | pkg-user/user/settings / pkg-user/llm-settings/index | 🚫 不承载(已判定) | 小程序有独立设置中心 apps/miniapp-taro/src/pages/setting/index.tsx(11.6KB)加 cache/theme/language/notification/privacy 五个子页,分页更细、入口集合与共享屏 settings-hub 的 receipt/link/activity 项不同;端内不渲染该屏。判不承载,等价职能由 pages/setting 五个子页承担。证据:apps/miniapp-taro/src/pages/setting/ 目录下 index.tsx + cache/theme/language/notification/privacy 五个页面文件均存在。 |
| 14 | `study-index/StudyIndexScreen` | ★EduChildStudyPlansScreen / ★EduTeacherStudyPlanScreen | pkg-user/edu-child/study-plans/index / pkg-user/edu-teacher-study-plan/index | 🚫 不承载(已判定) | 2026-11-06 复核: 小程序 pages/study/index 页顶 :5 已改挂 study-progress/StudyProgressScreen,页面取 getStudyInfo/getStudyRecords(:12)是学情进度;study-index/StudyIndexScreen 头注自述「AI 视频页」(课程视频预览/双列卡片/赛道 chip, :6-13),两处业务对象 0 交集 ⇒ 不承载该屏;registry 原条目已删除,同一 route 归 StudyProgressScreen。 |
| 15 | `switch-prefs/SwitchPrefsScreen` | — | — | 🚫 不承载(已判定) | 头注自述为通用杠杆屏:packages/app/src/features/switch-prefs/SwitchPrefsScreen.tsx:13-14「通用开关偏好屏 —— 开关型设置页(developer/notifications、developer/settings、settings/preferences 等)的规模化杠杆…本屏纯 UI」;RN 端无同名屏,只有薄壳 apps/mobile-rn/src/screens/DeveloperSettingsScreen.tsx:107 与 DeveloperNotificationsScreen.tsx:90 传 items,故该通用组件屏不该由小程序单页承载。 |

> 合计 15 条;标 ★ 的是名字完全匹配(仍需核实功能对应)。
> 状态列口径:**🔲 未判定** = 没人验过,需派单取证;**🧱 缺页** = 已验过且小程序端确实没有对应页(应造页);**🚫 不承载** = 已验过且该屏本就不该由小程序承载(不造页);**🏗 已造页** = 该屏已被小程序页显式镜像、已核验**结清**(判据单源 scripts/lib/cross-end-verdicts.mjs),它**不进本表**(本表只收未被镜像的屏),其功能对齐与否一律看文末 evidence 分桶单,不得在本列读成待办。

## 已造页 · 功能对齐分桶(已计入覆盖率)

> 分类依据:台账 `evidence` 里**已显式写出**的裁决前缀(`定档 aligned` / `复核后已修复` / `不构成缺口` / `[no-change-needed]` ⇒ 已闭环;`[blocked-*]` / `[mobile-only]` / `端内已尽可修` ⇒ 需裁决)。**未命中任何标记一律留「真待补」**;不新增判据、不改 `VERDICT_KINDS`,证据过期请改台账 evidence。

> 合计:已造页 93 条 = 已闭环 93 + 需裁决 0 + 真待补 0。只有「真待补」需要按对应共享屏补齐取数/交互/跳转;「已闭环」是台账自己写明的结论,不是本器新判的。
> 侧车 `scripts/data/miniapp-blocked-ledger.jsonl` 只做 join 增列,**不参与分桶**(真相源仍是 evidence 正则,`VERDICT_KINDS` 与 133 行主台账均未改动):登记 0 / 未登记 0 / 坏行 0 / 腐烂 0 / 标签不符 0 / 到期 0 / 重复 0;待产品裁决 0 条(`decidedBy` 空是正常态,本器不替产品拍板)。任一异常都只会让本单多报并保留该行的 blocked 桶,绝不静默放行。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
