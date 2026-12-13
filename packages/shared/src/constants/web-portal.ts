// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WebView 功能门户配置(M4 方案,跨端单一真相源,2026-10-18 立)
 *
 * 背景:移动端 apps/mobile-rn 已有通用 WebViewScreen(M4 方案 2026-08-26 立),
 * 用法 navigation.navigate('WebView', { url, title });小程序对等物是
 * pages/webview 承载页 + pkg-about/web-portal 门户页。两端共用本配置,
 * 避免"同一功能域两份清单必然漂移"(AGENTS.md §0.6 单一真相源)。
 *
 * 约定:
 * - path 与 apps/web/app/(main) 下的真实路由一致((main) 为 Next.js 路由组,URL 不含它)
 * - titleKey 为 i18n key 名,统一置于 webViewPortal 命名空间;端内语言包未覆盖时
 *   由 fallbackLabel(中文)兜底,保证不裸 key 上屏
 * - key 全局唯一,采用 <domain>-<page> 连字符格式
 * - SEO/多语言获客页(compare/use-cases/en/ja/ko/blog)刻意不收:app 内无搜索引擎,
 *   这类页面对壳端(desktop/mobile-cap 即 web 本身)无意义;功能型缺口才进门户。
 */

// 守门 70 的内容文案声明式出口:本文件整份是「条目 → 标签」台账,fallbackLabel 按上面头注的
// 约定**必然**是中文兜底串(真界面取词走 webViewPortal.* 五语言键,缺键才用它),不是界面 chrome。
// i18n-content-exempt-file: 门户标签台账,fallbackLabel 是约定好的中文兜底串,界面取词在五语言词包 until 2027-04-20
export interface WebPortalEntry {
  /** 全局唯一标识(domain 前缀 + 页面,连字符分隔) */
  key: string
  /** i18n key 名,端内语言包缺键时回落 fallbackLabel */
  titleKey: string
  /** 相对路径,与 web 端 (main) 路由一致,不含 (main) */
  path: string
  /** 功能域名,如 'edu-ai' */
  domain: string
  /** 中文兜底标签(语言包未覆盖该键时显示) */
  fallbackLabel: string
}

export interface WebPortalSection {
  /** 分组标题的 i18n key 名 */
  titleKey: string
  /** 分组标题的中文兜底标签(语言包未覆盖该键时显示,与条目 fallbackLabel 同机制) */
  fallbackLabel: string
  /** 该分组下的门户条目 */
  entries: readonly WebPortalEntry[]
}

/**
 * 门户分组配置:覆盖移动端未原生实现的全部复杂功能域
 */
export const WEB_PORTAL_SECTIONS = [
  // 2026-12-09:「我的公司」是全员级入口(10 部门 / 能力库 / 部门详情)。四端只保留
  // 一个共享门户入口,移动端不重造部门原生树;标题用「OPC 公司」与既有分销公司区分。
  {
    titleKey: 'webViewPortal.sections.company',
    fallbackLabel: 'OPC 公司',
    entries: [
      {
        key: 'company-opc',
        titleKey: 'webViewPortal.company',
        path: '/company',
        domain: 'company',
        fallbackLabel: '我的公司',
      },
    ],
  },
  // 2026-12-03:AI 总管是超级 App 的统一管理入口(产物/任务/审批/智能体)。移动端不原生镜像
  // 桌面三栏工作台,统一走移动专用单页 /m/master(对话 + 我的任务 + 交付物),与桌面
  // MasterRegistryConsole 同一后端、同一会话;放在门户首位,保证四端入口可达。
  {
    titleKey: 'webViewPortal.sections.master',
    fallbackLabel: 'AI 总管',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.eduAi',
    fallbackLabel: 'AI 教育',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.edu',
    fallbackLabel: '教务管理',
    entries: [
      {
        key: 'edu-canteen-procurement',
        titleKey: 'webViewPortal.eduManagement.canteenProcurement',
        path: '/edu/edu-management/procurement',
        domain: 'edu',
        fallbackLabel: '食堂采购记账',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.developer',
    fallbackLabel: '开发者平台',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.selfMedia',
    fallbackLabel: '自媒体运营',
    entries: [
      {
        key: 'publish-workspace',
        titleKey: 'webViewPortal.publish.workspace',
        path: '/publish/workspace',
        domain: 'self-media',
        fallbackLabel: '作品库',
      },
      // 2026-11-26 取证、2026-11-28 落地:hr/my-perf、hr/my-training、hr/my-expense 与
      // publish/account-pool 均按同族走 WebView 门户承载(HR 三条已另行建条目;本条补
      // account-pool 与 ai-draft,titleKey 十份词包齐备)。

      {
        key: 'self-voices',
        titleKey: 'webViewPortal.voices',
        path: '/voices',
        domain: 'self-media',
        fallbackLabel: '语音资源',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.knowledgeTools',
    fallbackLabel: '知识与工具',
    entries: [
      // web `/knowledge` 是「按语义搜索检索记忆库里的知识」那张页(knowledgeList 命名空间),
      // 与本端原生 KnowledgeBase(RAG 知识库)不是同一件事 ⇒ 门户承接,不另造第三张屏。

      {
        key: 'stock',
        titleKey: 'webViewPortal.stock',
        path: '/stock',
        domain: 'stock',
        fallbackLabel: '股票行情',
      },
      {
        key: 'fund-data',
        titleKey: 'webViewPortal.fundData',
        path: '/fund-data',
        domain: 'fund-data',
        fallbackLabel: '基金行情',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.workspace',
    fallbackLabel: '工作区',
    entries: [
      {
        key: 'remote-console',
        titleKey: 'webViewPortal.remoteConsole',
        path: '/remote',
        domain: 'workspace',
        fallbackLabel: '远程控制',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.models',
    fallbackLabel: '模型管理',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.more',
    fallbackLabel: '更多功能',
    entries: [
      // 账户账单/发票(web settings.billingTitle 那张)。与上面开发者组的 /developer/billing
      // 不是同一页:那张是 API 消费账单,这张是账户订单与发票。

      // 2026-10-27:RN 面判过「零承载」的功能页按头注约定进门户,而不是各端再搓一份原生屏。

      // 2026-10-31:产物中心(G3 泛化 · web 数据查看页)进门户;WebView 带 auth_token cookie
      // 后枚举/下载/签名预览全链路可用,同 2026-10-27 letters 判例,不各端再搓原生屏。

      {
        key: 'pluginMarket',
        titleKey: 'webViewPortal.pluginMarket',
        path: 'plugins',
        domain: 'tools',
        fallbackLabel: '插件市场',
      },

      {
        key: 'dramaStudio',
        titleKey: 'webViewPortal.dramaStudio',
        path: 'drama',
        domain: 'ai-generation',
        fallbackLabel: '短剧剧本',
      },
      {
        key: 'myResources',
        titleKey: 'webViewPortal.myResources',
        path: 'user/resource',
        domain: 'resource',
        fallbackLabel: '我的资源',
      },

      {
        key: 'agentPlanProgress',
        titleKey: 'webViewPortal.agentPlanProgress',
        path: '/agent-plan/progress',
        domain: 'agent-plan',
        fallbackLabel: '计划进度',
      },

      {
        key: 'hr-leave',
        titleKey: 'webViewPortal.hrLeave',
        path: '/hr/my-leave',
        domain: 'hr',
        fallbackLabel: '我的请假',
      },
      {
        key: 'hr-payroll',
        titleKey: 'webViewPortal.hrPayroll',
        path: '/hr/my-payroll',
        domain: 'hr',
        fallbackLabel: '工资条',
      },

      {
        key: 'hrMyPerf',
        titleKey: 'webViewPortal.hrMyPerf',
        path: '/hr/my-perf',
        domain: 'hr',
        fallbackLabel: '我的绩效',
      },
      {
        key: 'hrMyTraining',
        titleKey: 'webViewPortal.hrMyTraining',
        path: '/hr/my-training',
        domain: 'hr',
        fallbackLabel: '我的培训',
      },
      {
        key: 'hrMyExpense',
        titleKey: 'webViewPortal.hrMyExpense',
        path: '/hr/my-expense',
        domain: 'hr',
        fallbackLabel: '我的报销',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.admin',
    fallbackLabel: '管理后台',
    entries: [
      {
        key: 'admin-dashboard-stat',
        titleKey: 'webViewPortal.admin.dashboardStat',
        path: '/admin/dashboard-stat',
        domain: 'admin',
        fallbackLabel: '数据概览',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.docs',
    fallbackLabel: '文档与帮助',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.workflows',
    fallbackLabel: '工作流与自动化',
    entries: [
      {
        key: 'schedule-home',
        titleKey: 'webViewPortal.workflows.schedule',
        path: '/schedule',
        domain: 'workflows',
        fallbackLabel: '定时任务',
      },
    ],
  },
  {
    titleKey: 'webViewPortal.sections.analytics',
    fallbackLabel: '数据看板',
    entries: [],
  },
  {
    titleKey: 'webViewPortal.sections.openPlatform',
    fallbackLabel: '开放平台',
    entries: [],
  },
] as const satisfies readonly WebPortalSection[]

/**
 * 拼接门户条目的完整 URL。
 *
 * 2026-12-09:条目 path 历史上混用两种写法（`/company` 与 `plugins`），而本函数原先直接
 * `${webBase}${entry.path}`，后者会拼成 `https://aizhs.topplugins` 这种坏地址，三端
 * 插件市场/记忆管理/规则等 11 个入口点进去就是错页。这里统一归一：底座去掉尾部斜杠，
 * path 缺前导斜杠时补上；已有前导斜杠的原样保留（不重复加）。
 */
export function buildWebPortalUrl(webBase: string, entry: WebPortalEntry): string {
  const base = webBase.replace(/\/+$/, '')
  const path = entry.path.startsWith('/') ? entry.path : `/${entry.path}`
  return `${base}${path}`
}

/**
 * 记忆详情页 URL(web `/memory/[id]`)—— 路径形状住在门户同源里,端内不许各拼一份。
 *
 * 为什么移动端要承它而不是自己再画一张屏:那张页带**编辑 + 保存**,而移动端原生记忆列表
 * 只有新建与删除(packages/app/src/features/memory/MemoryScreen.tsx 现读无 update 通道),
 * 补原生等于把 web 的一张页在两端各写一遍(§3 共享层优先 + §4 跨端同形)。
 */
export function buildMemoryDetailUrl(webBase: string, id: string): string {
  return `${webBase}/memory/${encodeURIComponent(id)}`
}

/**
 * 把门户 URL 压成 SSO `redirectUri` 的合规形态(2026-10-13 真机实测立因,别删注释里的因)
 *
 * 真机取证(Redmi flame / Android 16 / 已登录态):App 内点开「AI 对话 / 工具」,
 * WebView 里 web 端仍弹登录框 ⇒ App→Web 会话打通是断的。根因:服务端对**绝对 URL**
 * 走 env 白名单 SSO_ALLOWED_ORIGINS,生产未配置 ⇒ 400 ⇒ 降级直开 ⇒ WebView 内没有
 * httpOnly 的 auth_token cookie。服务端**内置允许**的形态里本就有「站内相对路径」,
 * 比 origin 白名单更严格且不依赖 env ⇒ 同域一律压成相对路径是正解。
 */
export function toWebSsoRedirectUri(webBase: string, url: string): string {
  try {
    const base = new URL(webBase)
    const parsed = new URL(url)
    if (parsed.protocol === base.protocol && parsed.host === base.host) {
      const path = `${parsed.pathname}${parsed.search}${parsed.hash}`
      return path || '/'
    }
  } catch {
    // 已是相对路径或无法解析:原样交给服务端判(它可能仍认)
  }
  return url
}

/**
 * 构建 App→Web 免登录 URL:web 端 /sso/mobile-auth 消费页用一次性 code 换
 * httpOnly auth_token cookie 后跳往目标页。与 RN WebViewScreen 现网跑通的链路同形。
 */
export function buildWebSsoMobileAuthUrl(
  webBase: string,
  targetUrl: string,
  ssoCode: string,
): string {
  return `${webBase}/sso/mobile-auth?sso_code=${encodeURIComponent(ssoCode)}&redirect=${encodeURIComponent(targetUrl)}`
}
