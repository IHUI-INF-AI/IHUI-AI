// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * path-labels 单元测试(2026-08-12 立)。
 *
 * 覆盖场景:
 * 1. i18n 路由前缀剥离:`/en/docs` / `/ko/use-cases/...` / `/en` 等自动复用非前缀版本 spec
 * 2. 精确匹配回归:`/docs` → nav.docs
 * 3. 根路径回归:`/` → nav.home
 * 4. 兜底:未注册 + 无 i18n 前缀的路径返回 null(由 TagsView 走 deriveTitle)
 * 5. 5 语言前缀全覆盖:`en` / `ko` / `ja` / `zh-TW` / `zh-CN` 全部能剥离
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { resolvePathDynamicLabel, resolvePathLabelSpec } from '../path-labels'

describe('resolvePathLabelSpec i18n 路由前缀剥离', () => {
  it('根路径 / 命中 nav.home(回归)', () => {
    expect(resolvePathLabelSpec('/')).toEqual({ ns: 'nav', key: 'home' })
  })

  it('空字符串命中 nav.home(回归)', () => {
    expect(resolvePathLabelSpec('')).toEqual({ ns: 'nav', key: 'home' })
  })

  it('/docs 精确命中 nav.docs(回归)', () => {
    expect(resolvePathLabelSpec('/docs')).toEqual({ ns: 'nav', key: 'docs' })
  })

  it('/pricing 精确命中侧边栏同源 nav.membershipPricing(回归)', () => {
    expect(resolvePathLabelSpec('/pricing')).toEqual({ ns: 'nav', key: 'membershipPricing' })
  })

  it('【本任务根因】/en/docs 剥离前缀后命中 nav.docs,不再走 deriveTitle 英文兜底', () => {
    // 修复前:resolvePathLabelSpec('/en/docs') 返回 null → deriveTitle → "Docs"
    // 修复后:stripI18nPrefix('/en/docs') = '/docs' → 精确命中 nav.docs
    expect(resolvePathLabelSpec('/en/docs')).toEqual({ ns: 'nav', key: 'docs' })
  })

  it('/en 剥离前缀后是 /,命中 nav.home', () => {
    expect(resolvePathLabelSpec('/en')).toEqual({ ns: 'nav', key: 'home' })
  })

  it('/en/agents 剥离后命中 nav.aiApps(主导航把 /agents 定义为 AI应用)', () => {
    expect(resolvePathLabelSpec('/en/agents')).toEqual({ ns: 'nav', key: 'aiApps' })
  })

  it('/en/models 剥离后命中 nav.models(侧边栏入口与页面同名「模型市场」)', () => {
    expect(resolvePathLabelSpec('/en/models')).toEqual({ ns: 'nav', key: 'models' })
  })

  it('/en/pricing 剥离后命中 nav.membershipPricing(与侧边栏同源)', () => {
    expect(resolvePathLabelSpec('/en/pricing')).toEqual({ ns: 'nav', key: 'membershipPricing' })
  })

  it('/ko/use-cases/ai-translation 多级 i18n 路径正确剥离', () => {
    // use-cases 顶层已注册(/use-cases → useCases.title),剥离 /ko 后命中该前缀
    expect(resolvePathLabelSpec('/ko/use-cases/ai-translation')).toEqual({
      ns: 'useCases',
      key: 'title',
    })
  })

  it('所有 5 语言前缀都能剥离(/en /ko /ja /zh-TW /zh-CN)', () => {
    // 这 5 种前缀必须全部被 stripI18nPrefix 识别,避免漏注册导致 fallback 退化
    expect(resolvePathLabelSpec('/en/docs')).toEqual({ ns: 'nav', key: 'docs' })
    expect(resolvePathLabelSpec('/ko/docs')).toEqual({ ns: 'nav', key: 'docs' })
    expect(resolvePathLabelSpec('/ja/docs')).toEqual({ ns: 'nav', key: 'docs' })
    expect(resolvePathLabelSpec('/zh-TW/docs')).toEqual({ ns: 'nav', key: 'docs' })
    expect(resolvePathLabelSpec('/zh-CN/docs')).toEqual({ ns: 'nav', key: 'docs' })
  })

  it('非 i18n 前缀的路径不被误剥离(/english-community 不会被改成 /community)', () => {
    // /english-community 是以 'english' 开头(不在 I18N_PATH_PREFIXES 中),不应被剥离
    // 期望走 longest-prefix 匹配返回 null(此路由未注册)
    expect(resolvePathLabelSpec('/english-community')).toBeNull()
  })

  it('未注册的路径 + 无 i18n 前缀 → 返回 null 走 deriveTitle 兜底(回归)', () => {
    expect(resolvePathLabelSpec('/totally-unknown-path/foo')).toBeNull()
  })

  it('已注册的非 i18n 路径保持精确匹配(/business-card 命中 nav.businessCard)', () => {
    expect(resolvePathLabelSpec('/business-card')).toEqual({
      ns: 'nav',
      key: 'businessCard',
    })
  })

  it('/compare 精确命中 compare.title(新建命名空间)', () => {
    expect(resolvePathLabelSpec('/compare')).toEqual({ ns: 'compare', key: 'title' })
  })

  it('/use-cases/ai-design 精确命中 useCases.title(新建命名空间)', () => {
    expect(resolvePathLabelSpec('/use-cases/ai-design')).toEqual({
      ns: 'useCases',
      key: 'title',
    })
  })

  it('/legal/terms 精确命中 legal.terms.title(新建法律子命名空间)', () => {
    expect(resolvePathLabelSpec('/legal/terms')).toEqual({
      ns: 'legal.terms',
      key: 'title',
    })
  })

  it('/admin/ai-skills 精确命中后台导航条目(走五语言词条 adminNavAiSkills)', () => {
    expect(resolvePathLabelSpec('/admin/ai-skills')).toEqual({ ns: 'nav', key: 'adminNavAiSkills' })
    expect(resolvePathDynamicLabel('/admin/ai-skills')).toBeNull()
  })

  it('/download/desktop 命中 download.title(下载平台动态页)', () => {
    expect(resolvePathLabelSpec('/download/desktop')).toEqual({ ns: 'download', key: 'title' })
  })

  it('/skills/market 唯一命中技能市场标题(不再被重复的“技能管理”条目覆盖)', () => {
    expect(resolvePathLabelSpec('/skills/market')).toEqual({ ns: 'skills', key: 'market.title' })
  })

  it('独立标签表无重复路由条目(重复项会遮蔽正确标题)', () => {
    const src = readFileSync(join(process.cwd(), 'src/lib/path-labels.ts'), 'utf8')
    const start = src.indexOf('const EXTRA_PATH_LABELS')
    const end = src.indexOf('const ALL_PATH_LABEL_MAP')
    const block = src.slice(start, end)
    const hrefs = [...block.matchAll(/href:\s*'([^']+)'/g)].map((m) => m[1])
    expect(hrefs.length).toBeGreaterThan(0)
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })
})

describe('2026-12-27 标签栏全覆盖审计回归', () => {
  it('补齐此前缺规格的动态路由与非主路由', () => {
    expect(resolvePathLabelSpec('/m/master')).toEqual({ ns: 'nav', key: 'masterConsole' })
    expect(resolvePathDynamicLabel('/m/master')).toBe('AI总管')
    expect(resolvePathDynamicLabel('/capability-apps/demo')).toBe('应用详情')
    expect(resolvePathDynamicLabel('/p/demo')).toBe('AI 页面')
    expect(resolvePathLabelSpec('/s/demo')).toEqual({ ns: 'apps', key: 'genTitle' })
    expect(resolvePathLabelSpec('/s/demo/foo/bar')).toEqual({ ns: 'apps', key: 'genTitle' })
    expect(resolvePathLabelSpec('/h5/share/demo')).toEqual({ ns: 'aiChat', key: 'share' })
    expect(resolvePathLabelSpec('/gen-ui-audit-verify')).toEqual({
      ns: 'genUiPanels',
      key: 'publicVerify',
    })
  })

  it('具体路由优先于父级前缀与可选 catch-all', () => {
    expect(resolvePathDynamicLabel('/apps/demo/data/items')).toBe('应用数据')
    expect(resolvePathDynamicLabel('/apps/demo/settings')).toBe('应用设置')
    expect(resolvePathDynamicLabel('/apps/demo/pages')).toBe('应用页面')
    expect(resolvePathDynamicLabel('/assets/recharge/fail')).toBe('充值失败')
    expect(resolvePathDynamicLabel('/business-card/edit')).toBe('编辑名片')
    expect(resolvePathDynamicLabel('/admin/gen/123')).toBe('生成式 UI 详情')
    expect(resolvePathDynamicLabel('/community/circles/posts/1')).toBe('帖子详情')
    expect(resolvePathDynamicLabel('/memory/1')).toBe('记忆详情')
    expect(resolvePathDynamicLabel('/memory/scope/global')).toBe('记忆范围')
  })
})

describe('resolvePathDynamicLabel 后台标签栏错名回归', () => {
  it('标签栏不再显示提示语/泛化名', () => {
    expect(resolvePathDynamicLabel('/admin/member/companies')).toBe('公司管理')
    expect(resolvePathDynamicLabel('/admin/point/rules')).toBe('积分规则')
    expect(resolvePathDynamicLabel('/admin/resources/categories')).toBe('资源分类管理')
    expect(resolvePathDynamicLabel('/admin/distribution/orders')).toBe('分销订单')
    expect(resolvePathDynamicLabel('/admin/edu/class/members')).toBe('班级成员')
    expect(resolvePathDynamicLabel('/admin/schedule/logs')).toBe('任务日志')
  })

  it('后台分组条目改走多语言词条, 不再依赖硬编码 dynamicLabel', () => {
    expect(resolvePathDynamicLabel('/admin/i18n-dashboard/compare')).toBeNull()
    expect(resolvePathLabelSpec('/admin/i18n-dashboard/compare')).toEqual({
      ns: 'nav',
      key: 'adminNavI18nDashboardCompare',
    })
    expect(resolvePathDynamicLabel('/admin/edu/certificate')).toBeNull()
    expect(resolvePathLabelSpec('/admin/edu/certificate')).toEqual({
      ns: 'nav',
      key: 'adminNavEduCertificate',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('页面标签名语义回归(不再指向提示语/报错文案)', () => {
  it('设置、学生、证书、AI世界等页面标签命中各自标题键', () => {
    expect(resolvePathLabelSpec('/settings/data-export')).toEqual({
      ns: 'settings',
      key: 'dataExportTitle',
    })
    expect(resolvePathLabelSpec('/settings/notifications')).toEqual({
      ns: 'settings',
      key: 'notificationsTitle',
    })
    expect(resolvePathLabelSpec('/settings/privacy')).toEqual({
      ns: 'settings',
      key: 'privacyTitle',
    })
    expect(resolvePathLabelSpec('/learn/me/my-asks')).toEqual({ ns: 'nav', key: 'userAsk' })
    expect(resolvePathLabelSpec('/certificate/verify')).toEqual({
      ns: 'nav',
      key: 'eduCertificates',
    })
    expect(resolvePathLabelSpec('/certificate/abc')).toEqual({ ns: 'certificate', key: 'title' })
    expect(resolvePathLabelSpec('/news/ai-world/create')).toEqual({
      ns: 'nav',
      key: 'aiWorldCreate',
    })
    expect(resolvePathLabelSpec('/live/host')).toEqual({ ns: 'liveHost', key: 'title' })
    expect(resolvePathDynamicLabel('/exam/1/result')).toBe('考试结果')
    expect(resolvePathDynamicLabel('/lecturers/1')).toBe('讲师详情')
    expect(resolvePathLabelSpec('/settings/api-keys')).toEqual({
      ns: 'settings',
      key: 'apiKeysNavTitle',
    })
    expect(resolvePathDynamicLabel('/status')).toBe('系统状态')
    expect(resolvePathLabelSpec('/learn/me/notes')).toEqual({ ns: 'nav', key: 'eduNotes' })
    expect(resolvePathLabelSpec('/learn/me/offline-records')).toEqual({
      ns: 'offlineRecords',
      key: 'title',
    })
    expect(resolvePathLabelSpec('/tools/pdf/watermark')).toEqual({
      ns: 'pdfWatermarkPage',
      key: 'title',
    })
  })
})

describe('后台页签专属页与前台无标签页(2026-12-24 体检整改第 7 批)', () => {
  it('只在后台工作区页签条里的后台页复用页签同款 adminWorkspace 词条,不再统一回落成「管理」', () => {
    expect(resolvePathLabelSpec('/admin/orders')).toEqual({
      ns: 'adminWorkspace',
      key: 'ordersManage',
    })
    expect(resolvePathLabelSpec('/admin/refund')).toEqual({
      ns: 'adminWorkspace',
      key: 'refundAudit',
    })
    expect(resolvePathLabelSpec('/admin/model-pricing')).toEqual({
      ns: 'adminWorkspace',
      key: 'modelPricingBoard',
    })
    expect(resolvePathLabelSpec('/admin/visit-tracking')).toEqual({
      ns: 'adminWorkspace',
      key: 'visitTracking',
    })
    expect(resolvePathLabelSpec('/admin/sms/operations')).toEqual({
      ns: 'adminWorkspace',
      key: 'smsOperations',
    })
    // 2026-12-24 体检整改(G11 收尾):四个复用 nav 词条的配置页签在顶栏标签也须同名，不能回显裸键。
    expect(resolvePathLabelSpec('/admin/menu')).toEqual({ ns: 'nav', key: 'adminNavMenu' })
    expect(resolvePathLabelSpec('/admin/menu-permission')).toEqual({
      ns: 'nav',
      key: 'adminNavMenuPermission',
    })
    expect(resolvePathLabelSpec('/admin/oss')).toEqual({ ns: 'nav', key: 'adminNavOss' })
    expect(resolvePathLabelSpec('/admin/oss-config')).toEqual({
      ns: 'nav',
      key: 'adminNavOssConfig',
    })
  })

  it('后台工作区页签的子页与页签条同名,不再被父级前缀吞成「学习地图」「教育中心」「管理后台」', () => {
    expect(resolvePathLabelSpec('/admin/edu/learn/community')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduLearnCommunity',
    })
    expect(resolvePathLabelSpec('/admin/edu/course/categories')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduCourseCategories',
    })
    expect(resolvePathLabelSpec('/admin/edu/certificate/templates')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduCertificateTemplates',
    })
    expect(resolvePathLabelSpec('/admin/edu/student/levels')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduStudentLevels',
    })
    expect(resolvePathLabelSpec('/admin/edu/learn/topics')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduLearnTopics',
    })
    expect(resolvePathLabelSpec('/admin/gen-ui/drift')).toEqual({
      ns: 'adminWorkspace',
      key: 'genUiDrift',
    })
    expect(resolvePathLabelSpec('/admin/edu/answer/card')).toEqual({
      ns: 'adminWorkspace',
      key: 'eduAnswerCard',
    })
  })

  it('前台常用子页与父模块不再同名(图片生成/设置/VIP/交易)', () => {
    expect(resolvePathLabelSpec('/image-gen/history')).toEqual({
      ns: 'imageGenPage',
      key: 'historyTitle',
    })
    expect(resolvePathLabelSpec('/image-gen/gallery')).toEqual({
      ns: 'imageGenGallery',
      key: 'title',
    })
    expect(resolvePathLabelSpec('/settings/devices')).toEqual({
      ns: 'settings',
      key: 'devices.navTitle',
    })
    expect(resolvePathLabelSpec('/settings/agent-security')).toEqual({
      ns: 'settings',
      key: 'agentSecurityTitle',
    })
    expect(resolvePathLabelSpec('/vip/refund')).toEqual({ ns: 'refund', key: 'title' })
    expect(resolvePathLabelSpec('/assets/bank-cards')).toEqual({ ns: 'bankCard', key: 'title' })
    expect(resolvePathLabelSpec('/chat/workbench')).toEqual({
      ns: 'aiChat',
      key: 'headerActions.openWorkbench',
    })
    expect(resolvePathLabelSpec('/developer/enterprise')).toEqual({
      ns: 'developerEnterprisePage',
      key: 'title',
    })
    expect(resolvePathLabelSpec('/tools/exchange-rates')).toEqual({
      ns: 'exchangeRates',
      key: 'pageTitle',
    })
    expect(resolvePathLabelSpec('/skills/market/earnings')).toEqual({
      ns: 'skillMarket',
      key: 'earningsTitle',
    })
    expect(resolvePathDynamicLabel('/vip/enterprise')).toBe('企业版')
    expect(resolvePathDynamicLabel('/vip/license')).toBe('授权说明')
  })

  it('顶栏标签规格指向页面真实词条(修复错配与同模块串名)', () => {
    expect(resolvePathLabelSpec('/news/articles/edit')).toEqual({
      ns: 'articles',
      key: 'editTitle',
    })
    expect(resolvePathLabelSpec('/community/circles/post')).toEqual({
      ns: 'circlePostPage',
      key: 'cardTitle',
    })
    expect(resolvePathLabelSpec('/community/asks/edit')).toEqual({
      ns: 'asksEditFormPage',
      key: 'publishTitle',
    })
    expect(resolvePathLabelSpec('/community/asks/edit/[id]')).toEqual({
      ns: 'asksEditFormPage',
      key: 'editTitle',
    })
    expect(resolvePathLabelSpec('/feature-center/agents')).toEqual({
      ns: 'featureCenter.agents',
      key: 'title',
    })
    expect(resolvePathLabelSpec('/distribution/company')).toEqual({
      ns: 'nav',
      key: 'companyEntity',
    })
    expect(resolvePathLabelSpec('/resources/affiliates')).toEqual({
      ns: 'affiliates',
      key: 'heroTitle',
    })
    expect(resolvePathLabelSpec('/settings/connected-accounts')).toEqual({
      ns: 'settings',
      key: 'connectedAccountsTitle',
    })
    expect(resolvePathLabelSpec('/settings/llm')).toEqual({
      ns: 'settings',
      key: 'llmConfigsTitle',
    })
    expect(resolvePathLabelSpec('/learn/me/papers')).toEqual({ ns: 'nav', key: 'examPapers' })
    expect(resolvePathLabelSpec('/mcp-store')).toEqual({ ns: 'mcpStore', key: 'title' })
    expect(resolvePathDynamicLabel('/openclaw')).toBe('OpenClaw 工作台')
    expect(resolvePathDynamicLabel('/tools/pdf/merge')).toBe('PDF 合并')
  })

  it('前台 17 个原无标签页已命名(不再回退英文 slug)', () => {
    expect(resolvePathLabelSpec('/app-square')).toEqual({ ns: 'nav', key: 'appSquare' })
    expect(resolvePathLabelSpec('/publish')).toEqual({ ns: 'publish', key: 'title' })
    expect(resolvePathLabelSpec('/en/publish')).toEqual({ ns: 'publish', key: 'title' })
    expect(resolvePathLabelSpec('/publish/account-pool')).toEqual({
      ns: 'publishAccountPool',
      key: 'pageTitle',
    })
    expect(resolvePathLabelSpec('/publish/workspace')).toEqual({
      ns: 'publish',
      key: 'tabs.workspace',
    })
    expect(resolvePathLabelSpec('/channel-status')).toEqual({ ns: 'channelStatus', key: 'title' })
    expect(resolvePathDynamicLabel('/free-ai')).toBe('免费 AI')
    expect(resolvePathDynamicLabel('/dashboard')).toBeNull()
    expect(resolvePathLabelSpec('/dashboard')).toEqual({ ns: 'nav', key: 'workbench' })
    expect(resolvePathLabelSpec('/team-memory')).toEqual({ ns: 'nav', key: 'teamMemory' })
    expect(resolvePathLabelSpec('/edu')).toEqual({ ns: 'eduHub', key: 'title' })
    expect(resolvePathLabelSpec('/hr')).toEqual({ ns: 'nav', key: 'hrGroup' })
    expect(resolvePathLabelSpec('/member')).toEqual({ ns: 'nav', key: 'member' })
    expect(resolvePathLabelSpec('/en/member')).toEqual({ ns: 'nav', key: 'member' })
  })

  it('同名标签按页面真实功能区分,并复用侧栏/页面既有词条', () => {
    expect(resolvePathLabelSpec('/feature-center')).toEqual({ ns: 'nav', key: 'featureCenter' })
    expect(resolvePathLabelSpec('/chat/workbench')).toEqual({
      ns: 'aiChat',
      key: 'headerActions.openWorkbench',
    })
    expect(resolvePathLabelSpec('/knowledge-base/demo')).toEqual({
      ns: 'knowledgeRag',
      key: 'detail.title',
    })
    expect(resolvePathLabelSpec('/knowledge-rag/demo')).toEqual({
      ns: 'knowledgeRag',
      key: 'title',
    })
    expect(resolvePathLabelSpec('/admin/edu/learn/signup-batch')).toEqual({
      ns: 'admin',
      key: 'eduSignupBatch.title',
    })
    expect(resolvePathLabelSpec('/admin/edu/learn/signup-batchlesson')).toEqual({
      ns: 'admin',
      key: 'eduSignupBatchLesson.title',
    })
  })

  it('全站静态前台页与后台页都必须能解析到标签规格(防新增页面再次回退英文 slug)', () => {
    const root = join(process.cwd(), 'app/(main)')
    const pages: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name)
        if (statSync(p).isDirectory()) walk(p)
        else if (name === 'page.tsx') pages.push(p)
      }
    }
    walk(root)
    const missing: string[] = []
    for (const f of pages) {
      const rel = f
        .slice(root.length)
        .replace(/\\/g, '/')
        .replace(/^\/page\.tsx$/, '')
        .replace(/\/page\.tsx$/, '')
      if (rel.includes('[')) continue
      const seg0 = rel.split('/')[1] ?? ''
      if (['en', 'ja', 'ko', 'zh-TW', 'zh-CN'].includes(seg0)) continue
      const route = rel || '/'
      if (!resolvePathLabelSpec(route)) missing.push(route)
    }
    expect(missing).toEqual([])
  })
})
