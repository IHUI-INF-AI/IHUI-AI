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
import { readFileSync } from 'node:fs'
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

  it('/en/models 剥离后命中 nav.aiGroupLabel(侧边栏 FLAT_NAV_ITEMS 自动注册)', () => {
    expect(resolvePathLabelSpec('/en/models')).toEqual({ ns: 'nav', key: 'aiGroupLabel' })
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
    expect(resolvePathLabelSpec('/settings/data-export')).toEqual({ ns: 'settings', key: 'dataExportTitle' })
    expect(resolvePathLabelSpec('/settings/notifications')).toEqual({ ns: 'settings', key: 'notificationsTitle' })
    expect(resolvePathLabelSpec('/settings/privacy')).toEqual({ ns: 'settings', key: 'privacyTitle' })
    expect(resolvePathLabelSpec('/student/my-asks')).toEqual({ ns: 'nav', key: 'userAsk' })
    expect(resolvePathLabelSpec('/certificate/verify')).toEqual({ ns: 'nav', key: 'eduCertificates' })
    expect(resolvePathLabelSpec('/certificate/abc')).toEqual({ ns: 'certificate', key: 'title' })
    expect(resolvePathLabelSpec('/news/ai-world/create')).toEqual({ ns: 'nav', key: 'aiWorldCreate' })
    expect(resolvePathLabelSpec('/live/host')).toEqual({ ns: 'liveHost', key: 'title' })
    expect(resolvePathDynamicLabel('/exam/1/result')).toBe('考试结果')
    expect(resolvePathDynamicLabel('/lecturers/1')).toBe('讲师详情')
    expect(resolvePathLabelSpec('/settings/api-keys')).toEqual({ ns: 'settings', key: 'apiKeysNavTitle' })
    expect(resolvePathDynamicLabel('/status')).toBe('系统状态')
    expect(resolvePathLabelSpec('/student/notes')).toEqual({ ns: 'nav', key: 'eduNotes' })
    expect(resolvePathLabelSpec('/student/offline-records')).toEqual({ ns: 'offlineRecords', key: 'title' })
    expect(resolvePathLabelSpec('/tools/pdf/watermark')).toEqual({ ns: 'pdfWatermarkPage', key: 'title' })
  })
})