#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * mobile-rn screen 迁移完整性守门(blocking,2026-07-29 立;**G-922 判据四修** 2026-10-21)
 *
 * 立门因由:P3-3.3「独立 screen 实现清零」后,mobile-rn 的 screen 若漏迁移到 @ihui/rn-app
 * 共享层,独立实现会回升、维护成本系数恶化。判据只有一份,就住在本文件。
 *
 * 〔G-922 本轮修的四处判据缺陷(净检出复量时量到)〕
 *   ① **ROOT 不再由 process.cwd() 定根** —— 共享工作树里 cwd 是谁的目录不由本门决定
 *      (AGENTS §15),现由 `import.meta.url` 自身位置推导(与守门 70/150 同型)。
 *   ② **不读盘**:screen 正文一律按面取(全量档=HEAD blob / `--staged`=索引 blob /
 *      `--worktree`=人工逃生舱),两面旗同给或取材失败 ⇒ exit 2「未判定」,绝不静默回落
 *      另一面(§0.4 / 守门 118)。旧实现 `readFileSync` 直取磁盘,读到的是并发会话此刻的
 *      现场,判出来的绿红跟被提交的内容无关。
 *   ③ **白名单带存活期 + 腐烂即红**:每枚登记必带 `why` 与 `expires`(§0.7 / 守门 108);
 *      到期即不再豁免;登记名在被审面 screens 清单里不存在 = 清单腐烂 ⇒ 红。本轮按现读
 *      摘除 DebugScreen.tsx / SquareScreen.tsx 两枚(两面均已不存在,豁免无的放矢),
 *      **存量归零后才把这一维设成红**(§0.2 恒红门禁令:升 blocking 的前置是存量归零)。
 *      同轮现扫登记块再摘三处**重名短账**(AgentCategories/PublishAccounts/aboutPageSections
 *      与后登详账同名 —— 对象字面量后键静默覆盖前键,重名即腐烂的另一形态,镜像 T9 锁死)。
 *   ④ **「1 条 import 就算已迁移」不再算数**:还得看 packages/app 共享层有没有同名的
 *      那个屏(文件同名或 `packages/app/src/index.ts` 导出同名符号),否则"已迁移 N 个"
 *      这个绿数不代表屏级共享。**这一维的存量只报数不判红**(枚数由门体当次运行现读打印),只拦
 *      "本次把它带进来"那一型(新增 screen / 基线原本有共享屏而被审面弄丢);全量档同样
 *      只报数 —— 存量没归零就升 blocking,是逼人 `--no-verify`(§0.2 明令)。
 *
 * 数字纪律(§0.1):头注不写死任何计数 —— screen 几枚、白名单几枚、存量几枚,一律以
 * 门体当次运行的输出为准(`--help` 只述判据,不做现读;现读数打在判定输出里)。
 * 写死数字三个月后必然腐烂成"文档说一套、门跑另一套"。
 *
 * CLI 用法:
 *   node scripts/check-rn-app-migration.mjs [--staged|--worktree] [--self-test] [--help]
 *
 * 退出码:0 绿 / 1 红 / 2 未判定(面取不到、两面旗同给、判据输入读不出)。
 *
 * 集成位置:guardian-runner.mjs 第 39 项(blocking)。
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
/** ① 定根:脚本自身位置推导,禁 process.cwd()(§15)。 */
export const ROOT = resolve(HERE, '..')
export const SCREENS_REL = 'apps/mobile-rn/src/screens'
export const APP_REL = 'packages/app/src'

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

/**
 * 白名单:允许独立实现的 RN 独占 screen。**每条必须带 why + expires**(§0.7)。
 * 到期 ⇒ 该枚不再豁免;要继续豁免就得按当刻现读重新登记(并写新理由)。
 * 登记了而文件已不在 ⇒ 清单腐烂判红(本轮已按现读摘除两枚,存量 0)。
 */
export const WHITELIST_ENTRIES = new Map(
  Object.entries({
    'AgentCanvasRedirectScreen.tsx': {
      why: 'RN 独占路由兼容壳:旧 AgentCanvas 链接只做 navigation.replace 到 Chat 并带 openCanvas,无独立页面 UI,画布已收进共享 Chat 屏内;共享层拿不到 RN 导航实例',
      expires: '2027-06-30',
    },
    'useFavoriteScreenModel.ts': {
      why: '非 screen 组件:RN 收藏页取数模型 hook,负责 react-navigation 跳转、useRefreshOnFocus、BottomPops 提示与端内 api 适配,渲染委托共享 FavoriteScreen 受控视图',
      expires: '2027-06-30',
    },
    'NotificationDiagnosticsScreen.tsx': {
      why: 'RN 独占屏:依赖 expo-notifications 的原生权限/通道诊断,共享层无对应平台 API,抬进 packages/app 会把端内原生调用下沉',
      expires: '2027-06-30',
    },
    'OnDeviceModelScreen.tsx': {
      why: 'RN 独占屏:端侧模型下载/推理依赖原生运行时,Web 与小程序无同构能力,不属于可共享屏',
      expires: '2027-06-30',
    },
    'profileMenuData.ts': {
      why: '数据文件:非 screen 组件,导出菜单配置数组',
      expires: '2027-06-30',
    },
    'profileContentTypes.ts': {
      why: '数据文件:非 screen 组件,导出 ProfileScreen 4 Tab 内容类型定义',
      expires: '2027-06-30',
    },
    'share-payload.ts': {
      why: '纯数据函数:非 screen 组件(全文 30 行,零 React/JSX/StyleSheet 命中),只做「备注 + 语音转写 + 图片 URI ⇒ RN Share 的 {message,url}」这一层形状映射(XUI-045)。共享屏拿不到 expo 的 Share API,真迁移等于把端内平台调用抬进 packages/app,违背"平台特有留在端内"的分层;它的消费面是 ShareScreen.tsx 与 tests/share-payload.test.ts,不是导航里的屏。本门此前判红是射程越界(按文件名后缀取屏),不是迁移债。',
      expires: '2027-06-30',
    },
    'AigcPublishUpload.ts': {
      why: '上传任务工厂 + 进度采样:真进度必须走 expo-file-system 的 File/UploadType(文件头注自述共享屏只拿得到 uploading 布尔,只能画假进度)⇒ RN 独占平台 adapter,非 screen 组件',
      expires: '2027-06-30',
    },
    'CompanyMainScreen.tsx': {
      why: 'RN 一级入口:直接以 WebViewScreen 承载真实 Web /company 页(2026-12-09 李总定稿,不另做部门/能力副本),共享层无 WebView 平台 API,真迁移等于把端内 WebView 调用抬进 packages/app',
      expires: '2027-06-30',
    },
    'SubagentDispatchDetailScreen.tsx': {
      why: '移动端专属派单详情屏:web 侧对应 MasterDispatchInspector 是另一套屏,本屏依赖 RN 导航参数 + 3s 轮询 + 二次确认取消,共享层无同名屏可复用;数据面已与 web 同契约(@ihui/shared/subagents)',
      expires: '2027-06-30',
    },
    'subagents-status.ts': {
      why: '数据文件:非 screen 组件,只做「tone → RN 类名」与 i18n 词条两件端内翻译,语义(文案/色调/终态判据)取 @ihui/shared/subagents 单源',
      expires: '2027-06-30',
    },
    // ── RN 独占 screen(无跨端需求,深度依赖 RN 特定 API/组件) ──
    'LearnMapScreen.tsx': {
      why: '学习地图屏:ScrollView 节点地图 + 进度环,共享层无同名屏,RN 端独占视觉交互',
      expires: '2027-06-30',
    },
    'LearnReviewScreen.tsx': {
      why: '学习复习屏:SM-2 复习队列 + 卡片翻转,共享层无同名屏,RN 端独占手势与动画',
      expires: '2027-06-30',
    },
    'UserArticlesScreen.tsx': {
      why: '用户文章屏:Image 封面 + FlatList 分页 + 下拉刷新,共享层无同名屏,RN 端独占列表交互',
      expires: '2027-06-30',
    },
    'VoiceSttScreen.tsx': {
      why: '语音转写屏:录音状态机 + 转写结果滚动区,共享层无同名屏,RN 端独占麦克风/权限通道',
      expires: '2027-06-30',
    },
    'UsageScreen.tsx': {
      why: '用量统计屏:模型用量条 + 周期切换,共享层无同名屏,RN 端独占统计视图',
      expires: '2027-06-30',
    },
    // ── 2026-10-24 摘除 UserFansScreen.tsx:粉丝列表已新立 user-fans 共享屏族
    //    (packages/app/src/features/user-fans/UserFansScreen.tsx),RN 端改为薄壳。
    //    注:小程序端**没有**粉丝页(pkg-user/following 是「我的关注」,其同物是 features/follow),
    //    "两端同屏"这一格属新功能,归人拍板,不在本门射程。──
    'ArticleHotScreen.tsx': {
      why: '热门文章屏:ScrollView 排行列表 + 热度排序,共享层无同名屏,RN 端独占列表交互',
      expires: '2027-06-30',
    },
    'ConnectedAccountsScreen.tsx': {
      why: '已连接账户屏:第三方账号绑定/解绑 + 状态徽章,共享层无同名屏,RN 端独占账号管理交互',
      expires: '2027-06-30',
    },
    'ScanLoginScreen.tsx': {
      why: '扫码登录屏(移动端一半):expo-camera CameraView/useCameraPermissions 相机与条码扫描通道,RN 端独占硬件依赖;PC 端是展示二维码的另一半,票务判据已共用 @ihui/shared parseQrLoginTicket,共享层无同名屏',
      expires: '2027-06-30',
    },
    'DistributionCompanyScreen.tsx': {
      why: '2026-10-24 按被描述文件订正旧账(原文"公司信息表单 + 审核状态…独占表单交互"与文件内容不符:全文 TextInput/validate/onSubmit/audit 命中 0)。实读 = 佣金窗口卡 + 下线列表卡 + 两个跳转,取数 /finance/commission/summary 与 /finance/distribution/subordinates;共享层无同名屏。小程序 pkg-ai/distribution/company 是另一件事(取 getDistributionInfo/getDistributionTeam + 成员列表,其自述对齐 TeamScreen),web 还有第三套。强行合屏必失真,归人拍板承载什么。',
      expires: '2027-06-30',
    },
    'ImageGenGalleryScreen.tsx': {
      why: '图像生成画廊屏:Image 瀑布流 + 详情弹层,共享层无同名屏,RN 端独占图片浏览交互',
      expires: '2027-06-30',
    },
    'PublishAnalyticsScreen.tsx': {
      why: '发布分析屏:数据卡片 + 趋势条 + 周期切换,共享层无同名屏,RN 端独占统计视图',
      expires: '2027-06-30',
    },
    'CoursePlanetScreen.tsx': {
      why: '课程星球:Carousel + KnowledgePlanet + MoreTitles,RN 端独占课程浏览交互',
      expires: '2027-06-30',
    },
    'MoreCourseScreen.tsx': {
      why: '更多课程:KnowledgePlanet + BottomFigure + CommissionFloatingIcon,RN 端独占课程列表',
      expires: '2027-06-30',
    },
    // ── 2026-10-24 摘除 CarteScreen.tsx / DeveloperScreen.tsx 两枚:两屏渲染已收进
    //    packages/app 同名共享屏(RN 端改为薄壳 import @ihui/rn-app),豁免无的放矢。──
    // ── 2026-10-24 摘除 RecruitmentScreen.tsx:渲染已收进 packages/app 同名共享屏,
    //    宣传表提到 packages/shared/src/constants/trader-plan-promo.ts(RN 端已真委托)。──
    'SubagentsScreen.tsx': {
      why: '子智能体屏:RN 独占 FlatList 队列交互 + api-client subagents 流,Web 端有独立实现',
      expires: '2027-06-30',
    },
    // ── 2026-12-16 摘除 WebPortalScreen.tsx:该屏已不在 RN screens 清单(Web 门户 WebView 入口
    //    2026-12-15 前已清退,web-portal 门户已为 0),白名单腐烂判红 ⇒ 按现读摘录入。──
    'AvailableChannelsScreen.tsx': {
      why: '公开渠道公示原生入口(2026-12-14 立,对应 Web /available-channels):薄壳委托 RN 端 RelayChannelsScreen(mode=available),后者已共享 @ihui/rn-app 的 PageShell/ErrorState 与 @ihui/shared formatPriceCny;共享层无同名渠道屏(渠道列表形态与 mode 分支是 RN 端独占)',
      expires: '2027-06-30',
    },
    'ChannelStatusScreen.tsx': {
      why: '公开渠道实时状态原生入口(2026-12-14 立,对应 Web /channel-status):薄壳委托 RN 端 RelayChannelsScreen(mode=status),与 AvailableChannelsScreen 同一实现;共享层无同名渠道状态屏',
      expires: '2027-06-30',
    },
    'ForbiddenScreen.tsx': {
      why: '原生 403 状态页(2026-12-15 立,对应 Web /forbidden):lucide ShieldAlert + SafeAreaInsets + RN 导航回退,状态页各端形态不同(Web 是 DOM 落地页),共享层无同名屏,RN 端独占',
      expires: '2027-06-30',
    },
    'GenAppBlocks.tsx': {
      why: '数据/组件文件:非 screen 组件 —— 生成式应用区块的 RN 原生只读渲染器(hero/text/rich_text/markdown/image/card_grid/stat/button/nav/tabs),依赖 RN View/Text/AppImage 组件树,不属可共享屏',
      expires: '2027-06-30',
    },
    'RemoteControlScreen.tsx': {
      why: '手机→电脑远控画面专用入口(2026-12-14 李总拍板唯一 WebView 例外):承载 WebViewScreen(fixedUrl),平台特有;WebView 唯一消费方回归锁在 webview-portal.test.ts,非共享屏',
      expires: '2027-06-30',
    },
    'admin-pages.generated.ts': {
      why: '生成文件:非 screen 组件 —— Web 管理后台深页 → App 只读端点的路由表(gen-admin-pages-v2.mjs 生成,勿手改),纯数据对象 ADMIN_PAGES',
      expires: '2027-06-30',
    },
    // ── 2026-10-24 摘除 CartScreen.tsx:购物车已新立 cart 共享屏族
    //    (packages/app/src/features/cart/CartScreen.tsx),RN 端改为薄壳,
    //    取词与字段兜底收单源(CTA 改 brand.cta/ctaForeground 成对)。──
    // ── 2026-10-24 摘除 TopicDetailScreen.tsx:话题详情已新立 topic-detail 共享屏族
    //    (packages/app/src/features/topic-detail/TopicDetailScreen.tsx),RN 端改为薄壳,
    //    时间相对化收进 @ihui/shared/utils/date-utils 单源。──
    // ── 2026-10-23 摘除 AboutScreen.tsx 与 aboutPageSections.ts 两枚:富版已提升为共享真相源
    //    (packages/app/src/features/about/AboutScreen.tsx + 分段表
    //     packages/shared/src/constants/about-sections.ts),RN 端改为薄壳委托,端内分段数据件已删
    //    ⇒ 白名单无的放矢(留着即 §0.7 清单腐烂)。──
    // ── 2026-10-21 补登(HEAD 面 V1 红 3 条,逐条按现读判"无低成本真迁移";
    //     原块上方另有三枚同名的历史短账,重名静默覆盖 = 名单腐烂,已去重只留本份详账)──
    'AgentCategoriesScreen.tsx': {
      why: '智能体分类屏(405 行):本地 NavBar/NavChrome + useNavigation 跳 AgentDetail(第 30-39/265 行),分类详情与分类内智能体收进 Modal 弹层(web /agents/categories 与 /agents/categories/[id] 是两个独立路由);packages/app 现有 agent-market(AgentMarketScreen,搜索列表)与 category-detail(CategoryDetailScreen,按 Tab 的条目流)都不覆盖"分类列表 + 分类内智能体"这一形态,真共享需新写屏并重定 props 契约(>100 行),故 RN 独占',
      expires: '2027-06-30',
    },
    'PublishAccountsScreen.tsx': {
      why: '平台账号屏(443 行):扫码重新授权走 /api/publish/scan-login/start + 2.5s 轮询 + 关闭时 cancel(第 141-183 行),二维码用 RN Image 的 headers 带 Bearer(第 246-251/341-346 行,依赖 getToken 与 API_BASE_URL),解绑走本地 appAlert;packages/app 只有 PublishScreen(发布任务列表),web /publish/accounts 是 DOM 实现且另带批量导入/分组,无同名共享屏',
      expires: '2027-06-30',
    },
    // ── 2026-10-31 补登(0e875130c0 G1/E2 大提交把两枚屏带回未迁移形态,当时经旁路落地未过本门;
    //     逐条按现读判"无低成本真迁移",与 2026-10-21 判例同型)──
    'DevicesScreen.tsx': {
      why: '设备管理屏(543 行,0e875130c0 G1 三端闭环):本地 NavBar + useNavigation + 设备信任/委派交互(信任状态徽标、改名弹层、委派审批跳转),web /settings/devices 是独立 DOM 实现(Card/Table 组合,页面自带 AuthGate);packages/app 无同名共享屏,真共享需新写屏并重定 props 契约(>100 行),故 RN 独占',
      expires: '2027-06-30',
    },
    'PendingDecisionsScreen.tsx': {
      why: 'E1 审批收件箱屏(270 行,0e875130c0 G1):RN 独立屏(待决列表 + 批准/拒绝二动作 + 刷新);web 端同数据面是 NotificationCenter 组件的内嵌段(feature-center 通知中心一部分,非独立屏),两端形态不同;packages/app 无同名共享屏,真共享需新写屏并重定 props 契约,故 RN 独占',
      expires: '2027-06-30',
    },
    // ── 2026-12-04 补登(HEAD 面 V1 红 1 条:CLI 配置导入面板)──
    'CliImportPanel.tsx': {
      why: 'CLI 配置导入面板(418 行):取文件走本端 DocumentPicker(@/platform/document-picker)、宿主端口走 useHostPorts、解析走本端 60s 超时轮询,全是端内平台能力;web 的 /settings/import「CLI 配置导入」Tab 是 DOM 文件选择 + fetch,两端形态不同;packages/app 无同名共享屏,真共享要抽象文件选择/宿主端口两层(>150 行),故 RN 独占',
      expires: '2027-06-30',
    },
  }),
)

/** 兼容导出(镜像测试与历史调用方按名字集合取用);权威带期限的那一份是 WHITELIST_ENTRIES。 */
export const WHITELIST = new Set(WHITELIST_ENTRIES.keys())

export function isoToday() {
  return new Date().toISOString().slice(0, 10)
}

/**
 * ④ 的判据本体:文本内容里有没有真的 import 了 @ihui/rn-app。
 * (入参是**文本**不是路径 —— 本门不读盘,取材面由调用方定。)
 */
export function hasRnAppImport(text) {
  return /from\s+['"]@ihui\/rn-app(\/[^'"]+)?['"]/.test(String(text ?? ''))
}

/** `PaymentScreen.tsx` → `PaymentScreen`(④ 比对共享层同名用的屏名本体)。 */
export function stemOf(fileName) {
  return String(fileName).replace(/\.(tsx|ts|jsx|js)$/, '')
}

/**
 * ⑤ **屏集合的取材口径**(单一实现,门体/自检/镜像测试都走它)。
 *
 * 立此判据的因由(2026-11-13 现读量到):`SCREENS_REL` 目录下不只有 UI 屏,
 * 还有 `tests/` 子目录里的 vitest **源码接线锁**(如 `live-host-teardown.test.ts`
 * 用 `readFileSync` 读屏源码断言接线)。旧口径 `filter((s) => /\.(tsx|ts)$/)` 只看后缀、
 * 不看路径,于是把测试夹具读成"未迁移的 screen",报出 2 条 V1 红 —— 判据射程越界,
 * 用"screen 必须 import @ihui/rn-app"这条尺子去量一个**断言屏源码字符串的测试**,
 * 量出来的红与"迁移完整性"这件事无关。同理 `.test.ts`/`.spec.ts` 与 `__` 前缀的
 * 私有模块也不是屏。
 *
 * 失效方向(§0.10):排除项只收"按集合定义永不是 UI 屏"的三类 —— 测试目录、测试后缀、
 * `__` 前缀私有件。任何**可能**是屏的文件一律留在射程内(宁可多判,不可漏判);
 * 想再加排除项必须先证明它在任何解释下都不可能是屏。
 *
 * @param {string} rel 仓库相对路径(必须带目录信息 —— 只看 basename 会丢掉 `tests/` 这一维)
 */
export function isScreenRel(rel) {
  const p = String(rel ?? '').replace(/\\/g, '/')
  const base = p.split('/').pop() ?? ''
  if (!/\.(tsx|ts)$/.test(base)) return false
  // ① 测试目录:`screens/tests/**` 是源码接线锁的固定落点(不是屏)
  if (/(^|\/)tests?\//.test(p)) return false
  // ② 测试后缀:散落在任意层级的用例文件
  if (/\.(test|spec)\.(tsx|ts)$/.test(base)) return false
  // ③ `__` 前缀:私有辅助件(packages/app 那一侧早已按此口径跳过,本端对齐)
  if (base.startsWith('__')) return false
  return true
}

/** 从仓库相对路径清单里取屏集合(清单口径与正文取材面同轮,§0.4)。 */
export function screenRels(rels = []) {
  return rels.filter(isScreenRel)
}

/**
 * 共享层"有这个屏"的证据集:packages/app/src 下的文件同名 stem ∪ index.ts 的导出符号。
 * 单一实现,门体与镜像测试都走它(§22c)。
 */
export function sharedScreenNames({ appFileRels = [], indexText = '' }) {
  const names = new Set()
  for (const rel of appFileRels) {
    const base = String(rel).split('/').pop()
    if (!base || base.startsWith('__')) continue
    if (/\.(tsx|ts|jsx|js)$/.test(base)) names.add(stemOf(base))
  }
  for (const m of String(indexText).matchAll(/\b([A-Za-z][A-Za-z0-9_]*)\b/g)) names.add(m[1])
  return names
}

/** 到期判定(ISO 字典序)。到期 ⇒ 不再豁免(§0.7)。 */
export function isExpired(entry, today) {
  return String(entry?.expires ?? '') < today
}

/**
 * 判据汇总(纯函数,自检与镜像测试都打这里)。
 * @param {object} o
 * @param {Array<{name:string,text:string}>} o.screens 被审面的 screen 集
 * @param {Map<string,string|null>} o.baseline HEAD 面同路径正文;`null`/缺失 = 该屏是本次新增
 * @param {Set<string>} o.sharedNames 共享层同名集合(与被审面同轮取材)
 * @param {Set<string>} o.baselineSharedNames HEAD 面共享层同名集合(④ 棘轮锚点;缺省同 sharedNames)
 * @param {Set<string>} o.headScreenNames HEAD 面 screens 清单(③ 腐烂判据的取材面)
 * @param {boolean} o.fullAudit 全量档 ⇒ ④ 只报数不判红(§0.2 存量未归零)
 * @returns {{violations:Array, soft:Array, rot:Array, expired:Array, counted:number}}
 */
export function verdict({
  screens = [],
  baseline = new Map(),
  sharedNames = new Set(),
  baselineSharedNames = null,
  headScreenNames = new Set(),
  whitelist = WHITELIST_ENTRIES,
  today = isoToday(),
  fullAudit = false,
}) {
  const violations = []
  const soft = []
  const rot = []
  const expired = []

  for (const [name, entry] of whitelist) {
    if (isExpired(entry, today)) expired.push({ name, expires: entry.expires })
    // ③ 登记名在 HEAD 面 screens 清单里不存在 ⇒ 清单腐烂(摘除两枚后存量 0,故可判红)
    if (headScreenNames.size > 0 && !headScreenNames.has(name)) {
      rot.push({ name, why: entry.why })
    }
  }
  const liveWhitelist = new Set(
    [...whitelist].filter(([, e]) => !isExpired(e, today)).map(([name]) => name),
  )

  for (const { name, text } of screens) {
    const stem = stemOf(name)
    const hasImport = hasRnAppImport(text)
    const baseText = baseline.has(name) ? baseline.get(name) : null
    if (!hasImport) {
      if (!liveWhitelist.has(name)) {
        violations.push({
          name,
          code: 'V1',
          why: liveWhitelist.has(name) ? '' : '未 import @ihui/rn-app 且无有效豁免',
        })
      }
      continue
    }
    // ④ 有 import ≠ 屏级共享
    if (sharedNames.has(stem)) continue
    if (fullAudit) {
      soft.push({
        name,
        code: 'V2',
        why: '有共享层 import,但 packages/app 无同名共享屏(存量,只报数)',
      })
      continue
    }
    if (baseText === null) {
      violations.push({
        name,
        code: 'V2',
        why: '新增 screen 未走屏级共享(packages/app 无同名共享屏)',
      })
      continue
    }
    // 棘轮锚点 = HEAD 面那一枚自己:基线也缺同名共享屏 ⇒ 存量,只报数(§0.2)
    if (!(baselineSharedNames ?? sharedNames).has(stem)) {
      soft.push({ name, code: 'V2', why: '基线同形态存量(棘轮放过,只报数)' })
      continue
    }
    violations.push({ name, code: 'V2', why: '屏级共享被本次改动弄丢(packages/app 无同名共享屏)' })
  }
  return { violations, soft, rot, expired, counted: screens.length }
}

/** 面选择包装:两面旗同给 ⇒ 未判定(§0.4)。 */
export function pickFace(staged, worktree) {
  const picked = selectFace({ staged, worktree })
  if (picked.error) return { face: null, undetermined: true, reason: picked.error }
  return { face: picked.face, undetermined: false, reason: '' }
}

/**
 * ② 面取材:清单与正文**同面同轮**,取不到就抛(调用方落 exit 2,绝不回落另一面)。
 * @returns {{rels:string[], texts:Map<string,string>}} key 用仓库相对路径
 */
export function readFace(face, rel, opt = {}) {
  // 两种清单口径:`changedOnly` = 只取本次改动(screen 面用它,blocking 门不该判没碰的东西);
  // 缺省 = 取该面**完整**清单(共享层集合用它 —— 只按改动文件算共享层,等于把"别人没碰
  // packages/app"读成"共享层里没有这个屏",凭空造出 V2 红)。
  const listArgs =
    face === 'staged'
      ? opt.changedOnly
        ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '--', rel]
        : ['ls-files', '--cached', '--', rel]
      : ['ls-tree', '-r', '--name-only', 'HEAD', '--', rel]
  const out = gitRaw(listArgs, ROOT, { timeout: 120000 })
  const rels = String(out ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((p) => p.startsWith(`${rel}/`))
  if (face === 'worktree') {
    const texts = new Map()
    for (const p of rels) {
      try {
        texts.set(p, readWorktreeFile(ROOT, p))
      } catch {
        /* 工作树面读不到 = 该行不在,交给调用方按缺失处理 */
      }
    }
    return { rels, texts }
  }
  const prefix = face === 'staged' ? ':' : 'HEAD:'
  const specs = rels.map((p) => `${prefix}${p}`)
  const texts = new Map()
  if (specs.length > 0) {
    const got = catBatch(ROOT, specs, { timeout: 120000 })
    for (const s of specs) {
      const v = got.get(s)
      if (typeof v === 'string') texts.set(s.slice(prefix.length), v)
    }
  }
  return { rels, texts }
}

/** 自检:内存构造面(不跑真 git),逐维覆盖 + 反证。 */
export function selfTest() {
  const T = '2026-10-21'
  const wl = new Map([['AboutScreen.tsx', { why: 'RN 独占', expires: '2027-06-30' }]])
  const head = new Set(['AboutScreen.tsx', 'PaymentScreen.tsx', 'GhostScreen.tsx'])
  const shared = new Set(['PaymentScreen'])
  const cases = [
    {
      n: '① V1:无 import 且无豁免 ⇒ 红',
      v: verdict({
        screens: [{ name: 'ConnectorsScreen.tsx', text: 'export default function C(){}' }],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: wl,
        today: T,
      }),
      red: 1,
      soft: 0,
    },
    {
      n: '② V1:无 import 但在有效豁免内 ⇒ 绿',
      v: verdict({
        screens: [{ name: 'AboutScreen.tsx', text: 'export default function A(){}' }],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: wl,
        today: T,
      }),
      red: 0,
      soft: 0,
    },
    {
      n: '③ 到期:豁免过期 ⇒ 不再豁免 ⇒ 红 + 点名到期',
      v: verdict({
        screens: [{ name: 'AboutScreen.tsx', text: 'export default function A(){}' }],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: new Map([['AboutScreen.tsx', { why: 'x', expires: '2020-01-01' }]]),
        today: T,
      }),
      red: 1,
      soft: 0,
      expired: 1,
    },
    {
      n: '④ 腐烂:登记名在 HEAD 面 screens 里不存在 ⇒ 红',
      v: verdict({
        screens: [],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: new Map([
          ['GhostScreen.tsx', { why: 'x', expires: '2027-06-30' }],
          ['NoSuchScreen.tsx', { why: 'y', expires: '2027-06-30' }],
        ]),
        today: T,
      }),
      red: 0,
      soft: 0,
      rot: 1,
    },
    {
      n: '⑤ V2 棘轮:新增 screen 有 import 但共享层无同名 ⇒ 红(只拦新增)',
      v: verdict({
        screens: [{ name: 'BrandNewScreen.tsx', text: "import { X } from '@ihui/rn-app'" }],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: wl,
        today: T,
      }),
      red: 1,
      soft: 0,
    },
    {
      n: '⑥ V2 棘轮:基线同形态存量 ⇒ 只报数不判红(§0.2 存量未归零不得升 blocking)',
      v: verdict({
        screens: [{ name: 'OldScreen.tsx', text: "import { X } from '@ihui/rn-app'" }],
        baseline: new Map([['OldScreen.tsx', "import { X } from '@ihui/rn-app'"]]),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: wl,
        today: T,
      }),
      red: 0,
      soft: 1,
    },
    {
      n: '⑦ V2:共享层有同名 ⇒ 绿(真屏级共享)',
      v: verdict({
        screens: [
          { name: 'PaymentScreen.tsx', text: "import { PaymentScreen } from '@ihui/rn-app'" },
        ],
        baseline: new Map(),
        sharedNames: shared,
        headScreenNames: head,
        whitelist: wl,
        today: T,
      }),
      red: 0,
      soft: 0,
    },
  ]
  let fails = 0
  let total = 0
  const check = (n, cond) => {
    total++
    if (cond) console.log(`✓ ${n}`)
    else {
      fails++
      console.log(`✗ ${n}`)
    }
  }
  for (const c of cases) {
    const got = c.v
    const ok =
      got.violations.length === (c.red ?? 0) &&
      got.soft.length === (c.soft ?? 0) &&
      (got.expired?.length ?? 0) === (c.expired ?? 0) &&
      (got.rot?.length ?? 0) === (c.rot ?? 0)
    check(
      `${c.n} —— 实得 红${got.violations.length}/报数${got.soft.length}/到期${got.expired.length}/腐烂${got.rot.length}`,
      ok,
    )
  }
  check(
    '⑦b V2 退化:基线有同名共享屏、被审面弄丢 ⇒ 红(棘轮只放过存量,不放过退化)',
    verdict({
      screens: [{ name: 'PaymentScreen.tsx', text: "import { Q } from '@ihui/rn-app'" }],
      baseline: new Map([['PaymentScreen.tsx', "import { PaymentScreen } from '@ihui/rn-app'"]]),
      sharedNames: new Set(),
      baselineSharedNames: new Set(['PaymentScreen']),
      headScreenNames: head,
      whitelist: wl,
      today: T,
    }).violations.length === 1,
  )
  // ⑧ 面纪律:两面旗同给 ⇒ 未判定
  const both = pickFace(true, true)
  check('⑧ 两面旗同给 ⇒ 未判定(exit 2,绝不回落另一面)', both.undetermined && both.reason !== '')
  const one = pickFace(true, false)
  check('⑧b 单旗 ⇒ 判面成立', !one.undetermined && one.face === 'staged')
  // ⑨ 判据有牙:把 import 锚点抽掉 ⇒ 判据必须翻
  check(
    '⑨ 反证:hasRnAppImport 对近邻包名 @ihui/rn-application 必须判假',
    hasRnAppImport("import { X } from '@ihui/rn-application'") === false &&
      hasRnAppImport("import { X } from '@ihui/rn-app'") === true,
  )
  check(
    '⑨b 反证:共享层同名集合空 ⇒ V2 必咬(恒绿实现撑不住)',
    verdict({
      screens: [{ name: 'ZzzScreen.tsx', text: "import { Q } from '@ihui/rn-app'" }],
      baseline: new Map(),
      sharedNames: new Set(),
      headScreenNames: head,
      whitelist: wl,
      today: T,
    }).violations.length === 1,
  )
  // ⑩ 屏集合口径(2026-11-13):screens 目录下的测试夹具/私有件不得进射程。
  //     这一维的因由是实测到的假红 —— `screens/tests/*.test.ts` 是读屏源码做断言的接线锁,
  //     用"screen 必须 import @ihui/rn-app"去量它,量出来的红与迁移完整性无关。
  const screenCases = [
    ['apps/mobile-rn/src/screens/PaymentScreen.tsx', true],
    ['apps/mobile-rn/src/screens/share-payload.ts', true], // 同目录非测试的 .ts 仍可能是屏级件,留在射程
    ['apps/mobile-rn/src/screens/tests/live-host-teardown.test.ts', false],
    ['apps/mobile-rn/src/screens/tests/request-race-and-double-submit.test.ts', false],
    ['apps/mobile-rn/src/screens/Loose.test.tsx', false],
    ['apps/mobile-rn/src/screens/Loose.spec.ts', false],
    ['apps/mobile-rn/src/screens/__private.ts', false],
    ['apps/mobile-rn/src/screens/README.md', false],
  ]
  for (const [rel, want] of screenCases) {
    check(`⑩ isScreenRel(${rel}) = ${want}`, isScreenRel(rel) === want)
  }
  // ⑩b 反证:口径不得把真屏一起排掉(排除项只收三类,不许顺手放宽)
  check(
    '⑩b 反证:屏集合口径把整份 HEAD 面屏清单排空 = 尺子越界',
    screenRels([
      'apps/mobile-rn/src/screens/FooScreen.tsx',
      'apps/mobile-rn/src/screens/bar.ts',
      'apps/mobile-rn/src/screens/tests/x.test.ts',
    ]).length === 2,
  )
  if (fails) console.log(`❌ 自检 ${total - fails}/${total} 例(${fails} 例失败)`)
  else console.log(`✅ 自检 ${total}/${total} 例全过`)
  return fails ? 1 : 0
}

function printHelp() {
  console.log(`
check-rn-app-migration.mjs — mobile-rn screen 迁移完整性守门(guardian 39)

用法:
  node scripts/check-rn-app-migration.mjs [--staged|--worktree] [--self-test] [--help]

面(§0.4,清单与正文同面同轮,取不到即 exit 2 未判定):
  无旗       全量档 = HEAD blob 面(④ 维只报数)
  --staged   索引 blob 面,只判本次带进来的改动(pre-commit 形态)
  --worktree 工作树面(人工逃生舱)

判据:
  V1 未 import @ihui/rn-app 且无有效豁免 ⇒ 红
  V2 有 import 但 packages/app 无同名共享屏 ⇒ 新增/退化即红,存量只报数
  V3 白名单登记名在被审面 screens 清单里不存在(清单腐烂)⇒ 红
  V4 豁免到期 ⇒ 不再豁免(须按当刻现读重新登记)
  面取不到 / 两面旗同给 ⇒ exit 2 未判定,不记绿也不冒红

退出码: 0 绿 / 1 红 / 2 未判定
`)
}

/** CLI 主体:返回退出码。 */
export function main(argv = process.argv.slice(2)) {
  if (argv.includes('--help') || argv.includes('-h')) {
    printHelp()
    return 0
  }
  if (argv.includes('--self-test')) return selfTest()

  const pick = pickFace(argv.includes('--staged'), argv.includes('--worktree'))
  if (pick.undetermined) {
    console.error(`[check-rn-app-migration] ⏭ 未判定:${pick.reason} ⇒ 不记绿也不冒红(§0.3/§0.4)`)
    return 2
  }
  const face = pick.face
  const faceName =
    face === 'staged' ? '索引 blob' : face === 'worktree' ? '工作树(人工逃生舱)' : 'HEAD blob'
  const fullAudit = face === 'head'

  let faceScreens
  let headScreens
  let shared
  let baselineShared
  try {
    faceScreens = readFace(face, SCREENS_REL, { changedOnly: face === 'staged' })
    headScreens = readFace('head', SCREENS_REL)
    const sharedOf = (f) => {
      const a = readFace(f, APP_REL)
      return sharedScreenNames({
        appFileRels: a.rels,
        indexText: a.texts.get(`${APP_REL}/index.ts`) ?? '',
      })
    }
    shared = sharedOf(face === 'staged' ? 'staged' : 'head')
    baselineShared = sharedOf('head')
  } catch (e) {
    console.error(
      `[check-rn-app-migration] ⏭ 未判定:取材层取不到 ${faceName} 面(${e?.message ?? e})`,
    )
    return 2
  }

  const headNames = new Set(screenRels(headScreens.rels).map((p) => p.split('/').pop()))
  const screens = screenRels(faceScreens.rels).map((p) => ({
    name: p.split('/').pop(),
    text: faceScreens.texts.get(p) ?? '',
  }))
  const baseline = new Map()
  for (const p of screenRels(headScreens.rels))
    baseline.set(p.split('/').pop(), headScreens.texts.get(p) ?? '')
  for (const s of screens) if (!baseline.has(s.name)) baseline.set(s.name, null)

  const v = verdict({
    screens,
    baseline,
    sharedNames: shared,
    baselineSharedNames: baselineShared,
    headScreenNames: headNames,
    whitelist: WHITELIST_ENTRIES,
    today: isoToday(),
    fullAudit,
  })

  const bad = v.violations.length + v.rot.length
  const scope = `${faceName}面 ${screens.length} 枚`
  if (v.soft.length > 0) {
    console.log(
      `${C.yellow}ℹ️ 「有 import 但共享层无同名屏」存量 ${v.soft.length} 枚(只报数,不判红 —— §0.2 存量未归零不得升 blocking):${C.reset}`,
    )
    for (const s of v.soft.slice(0, 12)) console.log(`   · ${s.name} —— ${s.why}`)
    if (v.soft.length > 12) console.log(`   … 其余 ${v.soft.length - 12} 枚略`)
  }
  if (v.expired.length > 0) {
    console.log(
      `${C.yellow}ℹ️ 已到期豁免 ${v.expired.length} 枚(不再生效,须按当刻现读重新登记):${C.reset}`,
    )
    for (const e of v.expired) console.log(`   · ${e.name} 到期 ${e.expires}`)
  }

  if (bad === 0) {
    console.log(
      `${C.green}✓ mobile-rn 迁移守门(${scope}):无未迁移 screen、白名单无腐烂条目${C.reset}`,
    )
    return 0
  }

  console.log('')
  console.log(`${C.red}${C.bold}❌ mobile-rn 迁移守门:${scope} 判 ${bad} 条${C.reset}`)
  if (v.violations.length > 0) {
    console.log(`${C.red}未迁移/未屏级共享:${C.reset}`)
    for (const x of v.violations)
      console.log(`  ${C.red}- ${x.name} [${x.code}] ${x.why}${C.reset}`)
  }
  if (v.rot.length > 0) {
    console.log(`${C.red}白名单腐烂(登记的文件在被审面 screens 清单里不存在):${C.reset}`)
    for (const r of v.rot) console.log(`  ${C.red}- ${r.name} —— ${r.why}${C.reset}`)
  }
  console.log('')
  console.log(`${C.bold}修复(二选一):${C.reset}`)
  console.log(
    `  ${C.magenta}A.${C.reset} 迁移:packages/app/src/features/<feature>/<Name>Screen.tsx 建共享组件 → index.ts 导出 → RN screen 改 wrapper(参考 PaymentScreen.tsx)`,
  )
  console.log(
    `  ${C.magenta}B.${C.reset} 确属 RN 独占:在门体 WHITELIST_ENTRIES 登记并附 why + expires(到期须重新登记)`,
  )
  console.log('')
  return 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  try {
    process.exit(main())
  } catch (e) {
    console.error(`[check-rn-app-migration] 异常: ${e?.stack ?? e}`)
    process.exit(2)
  }
}

export const __test__ = {
  ROOT,
  SCREENS_REL,
  APP_REL,
  WHITELIST,
  WHITELIST_ENTRIES,
  isoToday,
  isExpired,
  hasRnAppImport,
  stemOf,
  isScreenRel,
  screenRels,
  sharedScreenNames,
  verdict,
  pickFace,
  readFace,
  selfTest,
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
