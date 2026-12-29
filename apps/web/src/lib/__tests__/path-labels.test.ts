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
import {
  __ALL_PATH_LABEL_MAP,
  canonicalTagPath,
  queryIdentityValuesOf,
  resolvePathLabelSpec,
} from '../path-labels'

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

  it('/ko/use-cases/ai-translation 多级 i18n 路径正确剥离且命中页面专属标签', () => {
    // 每个使用场景页必须有独立短标签,不得全部回落成顶层「使用场景」
    expect(resolvePathLabelSpec('/ko/use-cases/ai-translation')).toEqual({
      ns: 'tagsview',
      key: 'titles.useCaseAiTranslation',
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

  it('/use-cases/ai-design 精确命中页面专属标签(不再与其他使用场景同名)', () => {
    expect(resolvePathLabelSpec('/use-cases/ai-design')).toEqual({
      ns: 'tagsview',
      key: 'titles.useCaseAiDesign',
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

  it('最终规范化映射每个 href 只保留一条规格(不再依赖拼接顺序/动态旁路)', () => {
    const hrefs = __ALL_PATH_LABEL_MAP.map((e) => e.href)
    expect(hrefs.length).toBeGreaterThan(600)
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })
})

describe('2026-12-27 标签栏全覆盖审计回归', () => {
  it('补齐此前缺规格的动态路由与非主路由', () => {
    expect(resolvePathLabelSpec('/m/master')).toEqual({ ns: 'aiChat', key: 'masterTitle' })
    expect(resolvePathLabelSpec('/capability-apps/demo')).toEqual({
      ns: 'tagsview',
      key: 'titles.capabilityAppDetail',
    })
    expect(resolvePathLabelSpec('/p/demo')).toEqual({ ns: 'tagsview', key: 'titles.aiPage' })
    expect(resolvePathLabelSpec('/s/demo')).toEqual({ ns: 'apps', key: 'genTitle' })
    expect(resolvePathLabelSpec('/s/demo/foo/bar')).toEqual({ ns: 'apps', key: 'genTitle' })
    expect(resolvePathLabelSpec('/h5/share/demo')).toEqual({ ns: 'aiChat', key: 'share' })
    expect(resolvePathLabelSpec('/gen-ui-audit-verify')).toEqual({
      ns: 'genUiPanels',
      key: 'publicVerify',
    })
  })

  it('具体路由优先于父级前缀与可选 catch-all', () => {
    expect(resolvePathLabelSpec('/apps/demo/data/items')).toEqual({
      ns: 'tagsview',
      key: 'titles.appData',
    })
    expect(resolvePathLabelSpec('/apps/demo/settings')).toEqual({
      ns: 'tagsview',
      key: 'titles.appSettings',
    })
    expect(resolvePathLabelSpec('/apps/demo/pages')).toEqual({
      ns: 'tagsview',
      key: 'titles.appPage',
    })
    expect(resolvePathLabelSpec('/assets/recharge/fail')).toEqual({
      ns: 'tagsview',
      key: 'titles.rechargeFail',
    })
    expect(resolvePathLabelSpec('/business-card/edit')).toEqual({
      ns: 'businessCardEditPage',
      key: 'editTitle',
    })
    expect(resolvePathLabelSpec('/admin/gen/123')).toEqual({
      ns: 'tagsview',
      key: 'titles.adminGenSpecDetail',
    })
    expect(resolvePathLabelSpec('/community/circles/posts/1')).toEqual({
      ns: 'tagsview',
      key: 'titles.circlePostDetail',
    })
    expect(resolvePathLabelSpec('/memory/1')).toEqual({
      ns: 'tagsview',
      key: 'titles.memoryDetail',
    })
    expect(resolvePathLabelSpec('/memory/scope/global')).toEqual({
      ns: 'tagsview',
      key: 'titles.memoryScope',
    })
  })
})

describe('后台标签栏错名回归(统一走五语言词条)', () => {
  it('标签栏不再显示提示语/泛化名', () => {
    expect(resolvePathLabelSpec('/admin/member/companies')).toEqual({
      ns: 'admin',
      key: 'member.companiesTitle',
    })
    expect(resolvePathLabelSpec('/admin/point/rules')).toEqual({
      ns: 'adminWorkspace',
      key: 'pointRules',
    })
    expect(resolvePathLabelSpec('/admin/resources/categories')).toEqual({
      ns: 'admin',
      key: 'resources.categoriesTitle',
    })
    expect(resolvePathLabelSpec('/admin/distribution/orders')).toEqual({
      ns: 'admin',
      key: 'ordersPage.title',
    })
    expect(resolvePathLabelSpec('/admin/edu/class/members')).toEqual({
      ns: 'admin',
      key: 'eduClassMembers.title',
    })
    expect(resolvePathLabelSpec('/admin/schedule/logs')).toEqual({
      ns: 'tagsview',
      key: 'titles.scheduleLogs',
    })
  })

  it('后台分组条目改走多语言词条, 不再依赖硬编码中文旁路', () => {
    expect(resolvePathLabelSpec('/admin/i18n-dashboard/compare')).toEqual({
      ns: 'nav',
      key: 'adminNavI18nDashboardCompare',
    })
    expect(resolvePathLabelSpec('/admin/edu/certificate')).toEqual({
      ns: 'tagsview',
      key: 'titles.certificateAdmin',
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
    expect(resolvePathLabelSpec('/exam/1/result')).toEqual({
      ns: 'tagsview',
      key: 'titles.examResult',
    })
    expect(resolvePathLabelSpec('/lecturers/1')).toEqual({
      ns: 'tagsview',
      key: 'titles.lecturerDetail',
    })
    expect(resolvePathLabelSpec('/settings/api-keys')).toEqual({
      ns: 'settings',
      key: 'apiKeysNavTitle',
    })
    expect(resolvePathLabelSpec('/status')).toEqual({ ns: 'tagsview', key: 'titles.systemStatus' })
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

  it('后台工作区页签的子页与页签条同名,不再被父级前缀吞成「学习地图」「教育中心」「管理后台」；学习社区改走独立词条避免与公共社区同名', () => {
    expect(resolvePathLabelSpec('/admin/edu/learn/community')).toEqual({
      ns: 'tagsview',
      key: 'titles.adminLearnCommunity',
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
    expect(resolvePathLabelSpec('/vip/enterprise')).toEqual({
      ns: 'tagsview',
      key: 'titles.enterpriseEdition',
    })
    expect(resolvePathLabelSpec('/vip/license')).toEqual({ ns: 'nav', key: 'vipLicense' })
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
    expect(resolvePathLabelSpec('/openclaw')).toEqual({ ns: 'nav', key: 'openclawWorkspace' })
    expect(resolvePathLabelSpec('/tools/pdf/merge')).toEqual({
      ns: 'tagsview',
      key: 'titles.pdfMerge',
    })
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
      ns: 'tagsview',
      key: 'titles.publishWorkspace',
    })
    expect(resolvePathLabelSpec('/channel-status')).toEqual({ ns: 'channelStatus', key: 'title' })
    expect(resolvePathLabelSpec('/free-ai')).toEqual({ ns: 'tagsview', key: 'titles.freeAi' })
    expect(resolvePathLabelSpec('/dashboard')).toEqual({ ns: 'nav', key: 'workbench' })
    expect(resolvePathLabelSpec('/team-memory')).toEqual({ ns: 'nav', key: 'teamMemory' })
    expect(resolvePathLabelSpec('/edu')).toEqual({ ns: 'eduHub', key: 'title' })
    expect(resolvePathLabelSpec('/hr')).toEqual({ ns: 'nav', key: 'hrGroup' })
    expect(resolvePathLabelSpec('/member')).toEqual({
      ns: 'tagsview',
      key: 'titles.memberCenter',
    })
    expect(resolvePathLabelSpec('/en/member')).toEqual({
      ns: 'tagsview',
      key: 'titles.memberCenter',
    })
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
      ns: 'tagsview',
      key: 'titles.knowledgeRagDetail',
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

describe('查询态标签与入口别名统一（2026-12-28 深挖修复）', () => {
  it('/following?tab=followers 复用侧栏入口词条显示“粉丝”，不被 /following 的关注态串页', () => {
    expect(resolvePathLabelSpec('/following', { tab: 'followers' })).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(resolvePathLabelSpec('/en/following', new URLSearchParams('tab=followers'))).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(resolvePathLabelSpec('/following', { tab: 'following' })).toEqual({
      ns: 'nav',
      key: 'following',
    })
    expect(resolvePathLabelSpec('/following')).toEqual({ ns: 'nav', key: 'following' })
  })

  it('直接传带查询串的 href 同样按查询态精确解析（兼容导航清单审计调用）', () => {
    expect(resolvePathLabelSpec('/following?tab=followers')).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(resolvePathLabelSpec('/en/following?tab=followers')).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
  })

  it('canonicalTagPath 将 /chat 与 /m/master 别名归并，普通页面与多语言路径保持原样', () => {
    expect(canonicalTagPath('/chat')).toBe('/')
    expect(canonicalTagPath('/m/master')).toBe('/master')
    expect(canonicalTagPath('/')).toBe('/')
    expect(canonicalTagPath('/master')).toBe('/master')
    expect(canonicalTagPath('/docs')).toBe('/docs')
    expect(canonicalTagPath('/en/docs')).toBe('/en/docs')
  })

  it('导航清单声明的查询态入口拥有独立标签 key，与基础路径并存且地址不串', () => {
    expect(canonicalTagPath('/following', { tab: 'followers' })).toBe('/following?tab=followers')
    expect(canonicalTagPath('/following', { tab: 'following' })).toBe('/following')
    expect(canonicalTagPath('/following')).toBe('/following')
    expect(canonicalTagPath('/en/following', new URLSearchParams('tab=followers'))).toBe(
      '/en/following?tab=followers',
    )
    // 页面附加的额外查询参数不改变页面身份 key，但完整 query 仍由调用方保存。
    expect(canonicalTagPath('/following', { tab: 'followers', utm: '1' })).toBe(
      '/following?tab=followers',
    )
    // 非导航声明的普通查询筛选仍归并为同一标签（保持 /assets?tab=... 原地更新语义）。
    expect(canonicalTagPath('/assets', { tab: 'recharge' })).toBe('/assets')
  })

  it('尾斜杠路径统一规范化：标签解析与 key 不再产生第二个同名幽灵标签', () => {
    expect(resolvePathLabelSpec('/status/')).toEqual({ ns: 'tagsview', key: 'titles.systemStatus' })
    expect(resolvePathLabelSpec('/en/status/')).toEqual({
      ns: 'tagsview',
      key: 'titles.systemStatus',
    })
    expect(resolvePathLabelSpec('/docs/quickstart/')).toEqual(
      resolvePathLabelSpec('/docs/quickstart'),
    )
    expect(resolvePathLabelSpec('/following/', { tab: 'followers' })).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(canonicalTagPath('/status/')).toBe('/status')
    expect(canonicalTagPath('/following/', { tab: 'followers' })).toBe('/following?tab=followers')
    expect(canonicalTagPath('/chat/')).toBe('/')
  })

  it('详情/编辑页的查询实例参数进入标签 key：不同 id 可并存，缺省 id 退回基础页', () => {
    expect(canonicalTagPath('/subagents/detail', { id: '42' })).toBe('/subagents/detail?id=42')
    expect(canonicalTagPath('/subagents/detail?id=42')).toBe('/subagents/detail?id=42')
    expect(canonicalTagPath('/subagents/detail', { id: '42', from: 'list' })).toBe(
      '/subagents/detail?id=42',
    )
    expect(canonicalTagPath('/subagents/detail')).toBe('/subagents/detail')
    expect(canonicalTagPath('/subagents/detail', { id: '' })).toBe('/subagents/detail')
    expect(canonicalTagPath('/subagents/detail/', { id: '42' })).toBe('/subagents/detail?id=42')
    expect(canonicalTagPath('/admin/edu/teacher/detail', { id: 't 1' })).toBe(
      '/admin/edu/teacher/detail?id=t+1',
    )
    expect(canonicalTagPath('/resources/edit', { id: 'abc' })).toBe('/resources/edit?id=abc')
  })

  it('pathname 自带查询串与显式 query 合并：显式 query 非空时不丢 pathname 里的身份/查询态参数', () => {
    expect(resolvePathLabelSpec('/following?tab=followers', {})).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(resolvePathLabelSpec('/following?tab=followers', { utm: '1' })).toEqual({
      ns: 'nav',
      key: 'userFans',
    })
    expect(canonicalTagPath('/following?tab=followers', {})).toBe('/following?tab=followers')
    expect(canonicalTagPath('/subagents/detail?id=42', { from: 'list' })).toBe(
      '/subagents/detail?id=42',
    )
    expect(queryIdentityValuesOf('/subagents/detail?id=42', { from: 'list' })).toEqual(['42'])
    // 显式 query 与 pathname 内嵌查询同名时以显式值为准。
    expect(canonicalTagPath('/subagents/detail?id=42', { id: '43' })).toBe(
      '/subagents/detail?id=43',
    )
    expect(
      resolvePathLabelSpec('/following?tab=followers', new URLSearchParams('tab=following')),
    ).toEqual({ ns: 'nav', key: 'following' })
  })

  it('已登记的详情/编辑实例页路径都有标签规格且实例 key 与基础页标签规格一致', () => {
    const identityCases: [string, string, string][] = [
      ['/subagents/detail', 'id', '42'],
      ['/resources/edit', 'id', 'r-1'],
      ['/news/articles/edit', 'id', 'a-1'],
      ['/business-card/edit', 'id', 'c-1'],
      ['/vip/details', 'levelId', 'lv-1'],
      ['/learn/buyconfirm', 'courseId', 'course-1'],
      ['/learn/payment/confirm', 'orderNo', 'order-1'],
      ['/assets/recharge/success', 'orderNo', 'order-1'],
      ['/assets/recharge/fail', 'orderNo', 'order-1'],
      ['/admin/edu/teacher/detail', 'id', 't-1'],
      ['/admin/edu/student/detail', 'id', 's-1'],
      ['/admin/ticket-reply', 'ticketId', 'ticket-1'],
      ['/admin/gen-ui/ai', 'spec', 'spec-1'],
      ['/admin/gen-ui/preview', 'spec', 'spec-1'],
    ]
    for (const [path, key, value] of identityCases) {
      const canonical = canonicalTagPath(path, { [key]: value })
      expect(canonical, `${path} 应把 ${key} 编入标签 key`).toBe(`${path}?${key}=${value}`)
      expect(
        resolvePathLabelSpec(canonical, { [key]: value }),
        `${path} 应有标签规格`,
      ).not.toBeNull()
      expect(resolvePathLabelSpec(path), `${path} 基础页也要有标签规格`).not.toBeNull()
      expect(queryIdentityValuesOf(canonical), `${path} 应提取实例标识`).toEqual([value])
    }
  })

  it('页内 tab/view/筛选参数不拆成多枚标签，仍保持单标签原地更新', () => {
    expect(canonicalTagPath('/assets', { tab: 'zhihui-value' })).toBe('/assets')
    expect(canonicalTagPath('/purchase', { tab: 'topup' })).toBe('/purchase')
    expect(canonicalTagPath('/favorites', { tab: 'chat' })).toBe('/favorites')
    // 圈子发帖的 circleId 只是表单预选，页面内可改选，不应当成实例身份拆标签
    expect(canonicalTagPath('/community/circles/post', { circleId: 'c-1' })).toBe(
      '/community/circles/post',
    )
    expect(canonicalTagPath('/admin/edu/exam/questions', { paperId: 'p-1' })).toBe(
      '/admin/edu/exam/questions',
    )
    expect(canonicalTagPath('/master', { view: 'tasks' })).toBe('/master')
    expect(queryIdentityValuesOf('/assets?tab=zhihui-value')).toEqual([])
  })
})
