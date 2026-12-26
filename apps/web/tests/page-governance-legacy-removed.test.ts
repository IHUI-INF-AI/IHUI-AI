// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { vueToNextRedirects } from '../src/config/redirects.config'
import { UI_ROUTES } from '../src/lib/ui-routes.generated'

/**
 * 旧地址零保留守卫（机主 2026-12-13 强制）。
 *
 * 被新页替代的旧后台页、旧页面壳、旧跳转兼容规则一律删除：
 * 旧书签/旧外链直接 404，不再保留 308/301 薄壳，也不允许并发批次回潮。
 */
const legacyAdminDirs = ['resource-product', 'resource-tag', 'agent-rule', 'user-center'] as const

// ADMIN_CLEANUP_2026_12_18:旧后台无入口/已删除页面，旧地址直接 404，不得回潮
const retiredAdminPageRoutes = [
  '/admin/projects',
  '/admin/agents/settlement',
  '/admin/demand-square',
  '/admin/org-governance',
  '/admin/api-groups',
  '/admin/api-usage',
  '/admin/developer',
  '/admin/dict',
  '/admin/notification-channels',
  '/admin/notification-preferences',
  '/admin/notification-logs',
  '/admin/recommendation-config',
  '/admin/docs',
  '/admin/help',
  '/admin/roles',
  '/admin/permissions',
  '/admin/skills',
  '/admin/skill-market',
  '/admin/skill-categories',
  '/admin/skill-stats',
  '/admin/skill-versions',
  '/admin/skill-batch',
  '/admin/home-schema',
  '/admin/integrations',
  '/admin/github-app',
  '/admin/events',
  '/admin/api-platform/apps',
  '/admin/api-platform/packages',
  '/admin/api-platform/billing',
  '/admin/api-platform/usage',
  '/admin/shop/products',
  '/admin/shop/funds',
  '/admin/system/monitor',
  '/admin/system/tasks',
  '/admin/realname-audit',
  '/admin/task-developer',
  '/admin/agent-task',
  '/admin/advertise',
  '/admin/ai-gc',
  '/admin/crew',
  '/admin/knowledge-rag',
  '/admin/developer-link',
  '/admin/identity-proportion',
  '/admin/product-identity',
  '/admin/user-agent-assets',
  '/admin/zhs',
  '/admin/auth-accounts',
  '/admin/auth-dept',
  '/admin/auth-find-info',
  '/admin/auth-role',
  '/admin/auth-veri-codes',
  '/admin/edu/organization',
  '/admin/edu/platform',
  '/admin/edu/user-platform',
  '/admin/edu/zhs-identity',
  '/admin/edu/learn/plan',
  '/admin/edu/learn/signup-batch',
  '/admin/edu/learn/signup-batchlesson',
  '/admin/edu/course/audit',
  '/admin/edu/course/platform-log',
  '/admin/system/tasks/log',
  '/admin/roles/auth-user',
  '/admin/roles/select-user',
  '/admin/oss/files',
  '/admin/notification-dispatch',
  '/admin/contact',
  '/admin/about-us',
  '/admin/message-overview',
  '/admin/plugins-stats',
  '/admin/exam-marking',
  '/admin/edu/exam/papers-random',
  '/admin/edu/exam/papers-manual',
  '/admin/edu/exam/papers-template',
] as const

const legacyPageDirs = [
  'article',
  // 2026-12-18 资讯频道收口：六条平行信息流收进 /news 页签，旧顶层目录真删、不得回潮
  'ai-news',
  'articles',
  'blog',
  'ai-world',
  'announcements',
  // 2026-12-18 社区频道收口：广场/问答/圈子收进 /community 页签，旧顶层目录真删、不得回潮
  'plaza',
  'asks',
  'circles',
  'home',
  // 2026-12-19 页面治理：会员中心/会员权益并入 /purchase?tab=subscribe 与 /vip，旧目录不得回潮
  'member/benefits',
  'member/dashboard',
  'member/favorites',
  'member/feedback',
  'member/help',
  'member/settings',
  'user/articles',
  'user/ask',
  'user/circle',
  'user/resource',
  'user/learn-record',
  'user/exam',
  'admin/configs-spec',
  'admin/exam/questions',
  'admin/exam/records',
  'admin/finance-ai',
  'admin/monitor/wallboard',
  'master/agents',
  'master/tasks',
  'user/comment',
  'user/fans',
  'user/follow',
  'user/security',
  'payment',
  'payment/checkout',
  'wallet/recharge',
  'settings/usage',
  'developer/pricing',
  'context-compaction',
  'memory-manager',
  'knowledge',
  'agent-teams',
  'admin/wallet',
  'admin/withdrawal',
  'admin/distribution/withdrawals',
  'ecosystem',
  // 2026-12-18 页面治理:站内消息并入通知中心、错题本合并、家长端孩子详情并回 /edu/parent
  'messages',
  'messages/[type]',
  'student/wrong-book',
  'edu/parent/children',
  // 2026-12-18 后台直播管理收口：旧 edu/learn/live 与 /admin/live 同接口重复，旧页真删
  'admin/edu/learn/live',
] as const

const legacyPageFiles = [
  'download/page.tsx',
  'skills-market/page.tsx',
  'user/page.tsx',
  'share/page.tsx',
] as const

const legacySources = [
  '/admin/resource/tag',
  '/admin/resource-tag',
  '/admin/resource-product',
  '/admin/agent-rule',
  '/admin/agent-rule-param',
  '/admin/user-center',
] as const

const legacyExactPaths = [
  // 2026-12-18 资讯频道收口：旧顶层资讯地址下线，直接 404
  '/ai-news',
  '/articles',
  '/blog',
  '/ai-world',
  '/announcements',
  '/plaza',
  '/asks',
  '/circles',
  '/admin/user-agent-image',
  '/admin/user-agent-context',
  '/admin/user-agent-audio',
  '/admin/api-logs',
  '/admin/monitor/dashboard',
  '/admin/mobile-adapter',
  '/admin/performance-dashboard',
  '/admin/deploy-diagnosis',
  '/admin/gray-release',
  '/admin/error-dashboard',
  '/admin/api-debug',
  '/admin/redis-monitor',
  '/admin/server-recovery',
  '/admin/oauth-audit-dashboard',
  '/admin/event-bus-monitor',
  '/admin/database-optimization',
  '/admin/certificate',
  '/admin/certificate/templates',
  '/admin/clawdbot/analytics',
  '/admin/clawdbot/bots',
  '/admin/clawdbot/health',
  '/admin/clawdbot/messages',
  '/admin/clawdbot',
  '/admin/clawdbot/permissions',
  '/admin/clawdbot/sessions',
  '/admin/clawdbot/tools',
  '/admin/configs-spec',
  '/admin/dashboard-stat',
  '/admin/edu/answer',
  '/admin/edu/learn/progress',
  '/admin/edu/learn/ranking',
  '/admin/exam/categories',
  '/admin/exam',
  '/admin/exam/questions',
  '/admin/exam/records',
  '/admin/finance-ai',
  '/admin/invoices',
  '/admin/wallet',
  '/admin/withdrawal',
  '/admin/distribution/withdrawals',
  '/admin/learn',
  '/admin/login-logs',
  '/admin/member/permissions',
  '/admin/member/roles',
  '/admin/member/users',
  '/admin/message-templates',
  '/admin/monitoring-dashboard',
  '/admin/monitor/wallboard',
  '/admin/oauth-apps',
  '/admin/operlog',
  '/admin/relay/account-proxy',
  '/admin/sensitive-words',
  '/admin/shop/payments',
  '/admin/zhs-activity',
  '/admin/zhs-agent',
  '/admin/zhs-user',
  '/ask',
  '/capabilities',
  '/certificate',
  '/cloud-agent',
  '/developer/keys',
  '/design-system',
  '/distribution/withdraw',
  '/distribution/withdraw/records',
  '/edu-ai',
  '/edu-points',
  '/edu/certificates',
  '/edu/certificates/:id',
  '/edu/courses',
  '/edu/courses/:id',
  '/learn/map',
  '/master/agents',
  '/master/tasks',
  '/messages',
  '/ecosystem',
  '/ecosystem/connectors/:key',
  '/ecosystem/expert-packs',
  '/ecosystem/expert-packs/:slug',
  '/models/api-docs',
  '/models/billing',
  // 2026-12-24 体检 9.56 重复联系页（含假联系方式）已删，统一走 /contact；2026-12-25 被批量收口回潮一次，永久列入黑名单
  '/models/contact',
  '/models/chats',
  '/models/groups',
  '/models/keys',
  '/models/logs',
  '/models/overview',
  '/models/redeem',
  '/models/referral',
  '/models/skills',
  '/models/users',
  '/points',
  '/points/mall',
  '/points/sign-in',
  '/points/tasks',
  '/share',
  '/skills',
  '/skills-market',
  '/skills-market/:id',
  '/skills-market/earnings',
  '/skills-market/purchases',
  '/start',
  '/settings/activity',
  '/settings/appearance',
  '/settings/dashboard',
  '/student/my-comments',
  '/token-value',
  '/tools/pdf/convert',
  '/user/comment',
  '/user/fans',
  '/user/follow',
  '/user/security',
  '/vip/credits',
  '/wallet',
  '/wallet/withdraw',
  '/wallet/withdraw/records',
  '/wallet/bank-cards',
  '/wallet/recharge',
  '/wallet/recharge/success',
  '/wallet/recharge/fail',
  '/api-test',
  '/boot-status',
  '/bi-dashboard',
  '/cost-dashboard',
  '/self-healing',
  '/patrol',
  '/security-audit',
  '/play-beta',
  '/edu/dashboard',
  '/edu/exam',
  '/edu/notes',
  '/payment',
  '/payment/checkout',
  '/settings/usage',
  '/developer/pricing',
  '/context-compaction',
  '/memory-manager',
  '/knowledge',
  '/agent-teams',
  '/messages/private-letter',
  '/messages/:type',
  '/admin/edu/exam/questions/:type',
  '/topics',
  '/points/rules',
  '/register',
  '/legal/feed',
] as const

const legacyRedirectShellPaths = [
  '/admin/edu/learn/progress',
  '/admin/edu/learn/ranking',
  '/article',
  '/ask',
  '/certificate',
  '/cloud-agent',
  '/developer/keys',
  '/download',
  '/edu-ai',
  '/edu/certificates/:id',
  '/edu/courses/:id',
  '/home',
  '/learn/map',
  '/messages',
  '/models/api-docs',
  '/models/billing',
  '/models/chats',
  '/models/groups',
  '/models/keys',
  '/models/logs',
  '/models/overview',
  '/models/redeem',
  '/models/referral',
  '/models/skills',
  '/models/users',
  '/skills',
  '/start',
  '/student/my-comments',
  '/user/articles',
  '/user/ask',
  '/user/circle',
  '/user/exam',
  '/user/learn-record',
  '/user/resource',
] as const

const adminDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', '(main)', 'admin')

describe('旧后台页与旧地址零保留', () => {
  it('四个旧后台页目录已从代码树删除', () => {
    for (const dir of legacyAdminDirs) {
      expect(existsSync(join(adminDir, dir)), `旧目录不得回潮: ${dir}`).toBe(false)
    }
  })

  it('六条旧地址不再保留任何兼容跳转', () => {
    const sources = new Set(vueToNextRedirects.map((rule) => rule.source))
    for (const source of legacySources) {
      expect(sources.has(source), `旧地址不得保留跳转: ${source}`).toBe(false)
    }
  })

  it('旧页面壳目录不得回潮', () => {
    for (const dir of legacyPageDirs) {
      expect(existsSync(join(adminDir, '..', dir, 'page.tsx')), `旧页面壳不得回潮: ${dir}`).toBe(
        false,
      )
    }
  })

  it('旧 /wallet 目录整体不得回潮，资金子页统一挂 /assets/*', () => {
    expect(existsSync(join(adminDir, '..', 'wallet')), '旧 /wallet 目录不得回潮').toBe(false)
    for (const page of [
      'bank-cards/page.tsx',
      'recharge/success/page.tsx',
      'recharge/fail/page.tsx',
    ]) {
      expect(existsSync(join(adminDir, '..', 'assets', page)), `新资产子页缺失: ${page}`).toBe(true)
    }
    // 2026-12-19 提现入口统一收敛到真钱账户（/assets?tab=fiat），旧子页真删、旧地址直接 404
    for (const page of ['withdraw/page.tsx', 'withdraw/records/page.tsx']) {
      expect(existsSync(join(adminDir, '..', 'assets', page)), `旧提现子页不得回潮: ${page}`).toBe(
        false,
      )
    }
  })

  it('旧根页/墓碑页 page.tsx 不得回潮', () => {
    for (const file of legacyPageFiles) {
      expect(existsSync(join(adminDir, '..', file)), `旧页面壳不得回潮: ${file}`).toBe(false)
    }
  })

  it('纯跳转旧路由不得重新出现在真实路由清单', () => {
    const routes = new Set(UI_ROUTES.map((route) => route.path))
    for (const path of legacyExactPaths) {
      expect(routes.has(path), `旧路由不得回潮: ${path}`).toBe(false)
    }
  })

  it('纯跳转旧路由不得再保留 page.tsx 实体', () => {
    const appMain = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', '(main)')
    for (const path of legacyExactPaths) {
      if (path.includes(':')) continue
      const file = join(appMain, path, 'page.tsx')
      expect(existsSync(file), `旧地址页壳必须物理删除: ${path}`).toBe(false)
    }
  })

  it('重定向墓碑页不得重新出现在真实路由清单', () => {
    const routes = new Set(UI_ROUTES.map((route) => route.path))
    for (const path of legacyRedirectShellPaths) {
      expect(routes.has(path), `墓碑页不得回潮: ${path}`).toBe(false)
    }
  })

  it('重定向墓碑页不得再保留 page.tsx 实体', () => {
    const appMain = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', '(main)')
    for (const path of legacyRedirectShellPaths) {
      if (path.includes(':')) continue
      const file = join(appMain, path, 'page.tsx')
      expect(existsSync(file), `墓碑页必须物理删除: ${path}`).toBe(false)
    }
  })
})
describe('生态市场旧目录不得回潮', () => {
  it('旧聚合组件目录与旧页面实体已物理删除', () => {
    const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
    expect(existsSync(join(webRoot, 'src', 'components', 'ecosystem')), '旧组件目录不得回潮').toBe(
      false,
    )
    expect(existsSync(join(webRoot, 'app', '(main)', 'ecosystem')), '旧页面目录不得回潮').toBe(
      false,
    )
  })

  it('源码不再保留指向 /ecosystem 的入口或跳转字面量', () => {
    const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
    const scanDirs = ['app', 'src']
    const skip = new Set(['node_modules', '.next', 'dist', 'tests', '__tests__', '.tmp'])
    const legacyRef = /['"`]\/ecosystem(?:\/|['"`])/
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(entry.name) || entry.name.startsWith('.')) continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(tsx?|mjs|js)$/.test(entry.name)) {
          const text = readFileSync(full, 'utf8')
          if (legacyRef.test(text)) hits.push(full)
        }
      }
    }
    for (const dir of scanDirs) walk(join(webRoot, dir))
    expect(hits, `仍有代码引用旧生态路由: ${hits.join(', ')}`).toEqual([])
  })
})

describe('旧资产入口链接不得回潮', () => {
  it('源码里不再有指向 /wallet、/points、/edu-points、/token-value、/vip/credits 的整段字面量', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const scanDirs = ['apps/web/app', 'apps/web/src', 'packages/shared/src', 'packages/app/src']
    const skip = new Set(['node_modules', '.next', 'dist', 'tests', '__tests__', '.tmp'])
    const legacyRef = /['"`]\/(wallet|points|edu-points|token-value|vip\/credits)['"`]/
    const hits: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(entry.name) || entry.name.startsWith('.')) continue
        const file = join(dir, entry.name)
        if (entry.isDirectory()) walk(file)
        else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) {
          readFileSync(file, 'utf8')
            .split(/\r?\n/)
            .forEach((line, i) => {
              if (legacyRef.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`)
            })
        }
      }
    }
    for (const dir of scanDirs) walk(join(repoRoot, dir))
    expect(hits, '旧资产入口只能以 /assets?tab=xxx 形式出现').toEqual([])
  })
})
describe('agent.md 强制规则固化', () => {
  it('旧地址零保留规则不得被并发合并丢掉', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const text = readFileSync(join(repoRoot, 'agent.md'), 'utf8')
    expect(text).toContain('无效地址、旧地址一律直接删除')
    expect(text).toContain('不保留 308/301 兼容')
    expect(text).toContain('旧目录不得回潮')
    expect(text).toContain('以后遇到无效地址、旧地址一律直接删除')
    expect(text).toContain('/skills-market')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('订单详情待支付入口零死链', () => {
  it('指向现行学习支付确认页，不引用已删除的 /payment/checkout', () => {
    const page = readFileSync(join(adminDir, '..', 'orders', '[id]', 'PageClient.tsx'), 'utf8')
    expect(page).not.toContain('/payment/checkout')
    expect(page).toContain('/learn/payment/confirm?orderNo=')
  })
})

describe('充值重复页真删真并', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  it('/wallet/recharge 独立充值页已物理删除，不再出现在路由清单', () => {
    expect(
      existsSync(join(adminDir, '..', 'wallet', 'recharge', 'page.tsx')),
      '旧充值页不得回潮',
    ).toBe(false)
    const routes = new Set(UI_ROUTES.map((route) => route.path))
    expect(routes.has('/wallet/recharge')).toBe(false)
    expect(routes.has('/purchase')).toBe(true)
  })
  it('入口统一指向 /purchase?tab=topup，购买中枢读取 tab 查询参数', () => {
    const nav = readFileSync(
      join(repoRoot, 'apps/web/src/components/layout/FamilyNavBar.tsx'),
      'utf8',
    )
    expect(nav).toContain("href: '/purchase?tab=topup'")
    expect(nav).not.toContain("href: '/wallet/recharge'")
    const wallet = readFileSync(
      join(repoRoot, 'apps/web/src/features/assets/views/zhihui-value/index.tsx'),
      'utf8',
    )
    expect(wallet).not.toContain('href="/wallet')
    expect(wallet).toContain('zhihui-value')
    const community = readFileSync(
      join(repoRoot, 'apps/web/app/(main)/community/HomeBannerCard.tsx'),
      'utf8',
    )
    expect(community).toContain("'/recharge': '/purchase?tab=topup'")
    const fail = readFileSync(
      join(repoRoot, 'apps/web/app/(main)/assets/recharge/fail/PageClient.tsx'),
      'utf8',
    )
    expect(fail).toContain("router.push('/purchase?tab=topup')")
    const purchase = readFileSync(
      join(repoRoot, 'apps/web/app/(main)/purchase/PageClient.tsx'),
      'utf8',
    )
    expect(purchase).toContain("searchParams.get('tab')")
  })
  it('跨端契约、路由命名空间与 RN 深链同步摘除 /wallet/recharge', () => {
    const ns = JSON.parse(
      readFileSync(join(repoRoot, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, unknown>
    expect('/wallet/recharge' in ns).toBe(false)
    expect('/purchase' in ns).toBe(true)
    const contractLines = readFileSync(
      join(repoRoot, 'scripts/data/cross-end-route-contract.jsonl'),
      'utf8',
    )
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    const rows = contractLines.filter((row) => row.web === 'wallet/recharge')
    for (const row of rows) {
      expect(row.retiredAt).toBeTruthy()
      expect(row.retiredFromSha).toBeTruthy()
    }
    expect(contractLines.some((row) => row.web === 'wallet/recharge' && !row.retiredAt)).toBe(false)
    expect(contractLines.some((row) => row.web === 'purchase' && !row.retiredAt)).toBe(true)
    const linking = readFileSync(
      join(repoRoot, 'apps/mobile-rn/src/navigation/linking.screens.generated.ts'),
      'utf8',
    )
    expect(linking).not.toContain("'wallet/recharge'")
  })
})

describe('发票重复页真删真并', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  it('/invoices 独立发票页已物理删除，不再出现在路由清单', () => {
    expect(existsSync(join(adminDir, '..', 'invoices', 'page.tsx')), '旧发票页不得回潮').toBe(false)
    expect(existsSync(join(adminDir, '..', 'invoices', 'PageClient.tsx'))).toBe(false)
    const routes = new Set(UI_ROUTES.map((route) => route.path))
    expect(routes.has('/invoices')).toBe(false)
    expect(routes.has('/settings/billing')).toBe(true)
  })
  it('入口统一指向 /settings/billing，账单页只承载发票申请，订单统一走 /orders', () => {
    const nav = readFileSync(join(repoRoot, 'apps/web/src/components/sidebar/nav-data.ts'), 'utf8')
    expect(nav).toContain("href: '/settings/billing'")
    expect(nav).not.toContain('tab=invoices')
    expect(nav).not.toContain("href: '/invoices'")
    const billing = readFileSync(
      join(repoRoot, 'apps/web/app/(main)/settings/billing/page.tsx'),
      'utf8',
    )
    expect(billing).toContain('InvoicesTab')
    expect(billing).toContain('/invoices/applications')
    expect(billing).not.toContain('OrdersTab')
    expect(billing).not.toContain('/orders/me')
    expect(billing).not.toContain('TabsTrigger')
  })
  it('跨端契约、路由命名空间与 RN 深链同步摘除 /invoices', () => {
    const ns = JSON.parse(
      readFileSync(join(repoRoot, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, unknown>
    expect('/invoices' in ns).toBe(false)
    expect('/settings/billing' in ns).toBe(true)
    const contractLines = readFileSync(
      join(repoRoot, 'scripts/data/cross-end-route-contract.jsonl'),
      'utf8',
    )
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    const rows = contractLines.filter((row) => row.web === 'invoices')
    for (const row of rows) {
      expect(row.retiredAt).toBeTruthy()
      expect(row.retiredFromSha).toBeTruthy()
    }
    expect(contractLines.some((row) => row.web === 'invoices' && !row.retiredAt)).toBe(false)
    const map = readFileSync(join(repoRoot, 'scripts/data/web-rn-screen-map.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(map.some((row) => row.web === 'invoices')).toBe(false)
    const linking = readFileSync(
      join(repoRoot, 'apps/mobile-rn/src/navigation/linking.screens.generated.ts'),
      'utf8',
    )
    expect(linking).not.toContain("Invoices: 'invoices'")
  })
})

describe('公开检索文件与爬虫配置零死链', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const webRoot = join(repoRoot, 'apps', 'web')
  const publicDir = join(webRoot, 'public')
  const appDir = join(webRoot, 'app')

  it('robots.txt 不再保留已删旧页面的 Disallow 规则', () => {
    const robots = readFileSync(join(appDir, 'robots.ts'), 'utf8')
    for (const prefix of ["'/payment/'", "'/start/'", "'/tasks/'", "'/task-receiver/'"]) {
      expect(robots, `旧路由不得残留在 robots 规则: ${prefix}`).not.toContain(prefix)
    }
  })

  it('Claude 检索文件使用文档声明的 /claude.md 小写文件名', () => {
    const entries = readdirSync(publicDir)
    expect(entries, '公开目录必须提供小写 claude.md').toContain('claude.md')
    expect(entries, '大小写不一致的旧文件名不得保留').not.toContain('CLAUDE.md')
    expect(readFileSync(join(publicDir, 'claude.md'), 'utf8')).toContain('IHUI AI')
  })

  it('GEO/AI 检索文件中的站内链接全部指向现行页面、公开文件或既有重定向', () => {
    const listPublic = (dir: string, prefix = ''): string[] => {
      const out: string[] = []
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) out.push(...listPublic(join(dir, entry.name), rel))
        else out.push('/' + rel)
      }
      return out
    }
    const publicTargets = new Set(listPublic(publicDir))

    const routeSegments: string[][] = []
    const walkRoutes = (dir: string, segs: string[]) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue
        if (entry.isDirectory()) {
          const next = /^\(.*\)$/.test(entry.name) ? segs : [...segs, entry.name]
          walkRoutes(join(dir, entry.name), next)
        } else if (entry.name === 'page.tsx' || entry.name === 'route.ts') {
          routeSegments.push(segs)
        }
      }
    }
    walkRoutes(appDir, [])
    const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const routeRegexes = routeSegments.map((segs) => {
      if (segs.length === 0) return /^\/$/
      let pattern = ''
      for (const raw of segs) {
        if (raw.startsWith('[[...') || raw.startsWith('[...')) pattern += '/.*'
        else if (raw.startsWith('[')) pattern += '/[^/]+'
        else pattern += '/' + escapeRe(raw)
      }
      return new RegExp('^' + pattern + '$')
    })
    const specialRoutes = new Set([
      '/sitemap.xml',
      '/robots.txt',
      '/rss.xml',
      '/news-sitemap.xml',
      '/image-sitemap.xml',
    ])
    const redirectSources = new Set(
      vueToNextRedirects.map((rule) => rule.source.split('?')[0].replace(/\/$/, '') || '/'),
    )
    const nextConfigText = readFileSync(join(webRoot, 'next.config.ts'), 'utf8')
    const rewriteRegexes = [...nextConfigText.matchAll(/source:\s*['"]([^'"]+)['"]/g)].map((m) => {
      const pattern = m[1]
        .split('/')
        .map((seg) => {
          if (/^:[A-Za-z0-9_]+\*$/.test(seg)) return '.*'
          if (seg.startsWith(':')) return '[^/]+'
          return escapeRe(seg)
        })
        .join('/')
      return new RegExp('^' + pattern + '$')
    })

    const docs = readdirSync(publicDir).filter((name) => /\.(txt|md|json)$/.test(name))
    const dead: string[] = []
    const isValidTarget = (raw: string) => {
      let path = raw.split('?')[0].split('#')[0]
      if (!path) path = '/'
      if (path !== '/') path = path.replace(/\/+$/, '')
      if (path.startsWith('/api') || path.startsWith('/webhook/')) return true
      if (redirectSources.has(path) || specialRoutes.has(path) || publicTargets.has(path))
        return true
      if (rewriteRegexes.some((re) => re.test(path))) return true
      return routeRegexes.some((re) => re.test(path))
    }
    for (const name of docs) {
      const text = readFileSync(join(publicDir, name), 'utf8')
      const urls = new Set<string>()
      for (const m of text.matchAll(/https?:\/\/(?:www\.)?aizhs\.top(\/[A-Za-z0-9._~\-/%]*)?/g)) {
        urls.add((m[1] || '/').replace(/[.,;:!?)\]]+$/, ''))
      }
      for (const m of text.matchAll(/\]\((\/[^)\s]+)\)/g)) urls.add(m[1])
      for (const url of urls) {
        if (!isValidTarget(url)) dead.push(`${name} -> ${url}`)
      }
    }
    expect(dead, '公开检索文件不得包含死链').toEqual([])
  })

  it('知识图谱不引用已删研究页和不存在的截图资源', () => {
    const text = readFileSync(join(publicDir, 'knowledge-graph.json'), 'utf8')
    const graph = JSON.parse(text) as unknown
    expect(graph).toBeTruthy()
    expect(text).not.toMatch(/aizhs\.top\/research(?:["'\s/]|$)/)
    expect(text).not.toContain('/images/screenshots/')
  })
})

describe('导航与公司能力入口零死链', () => {
  it('侧栏、后台导航与公司部门页引用的静态页面全部存在', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const webAppDir = join(repoRoot, 'apps', 'web', 'app')
    const routeSegments: string[][] = []
    const walkRoutes = (dir: string, segs: string[]) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue
        if (entry.isDirectory()) {
          const next = /^\(.*\)$/.test(entry.name) ? segs : [...segs, entry.name]
          walkRoutes(join(dir, entry.name), next)
        } else if (entry.name === 'page.tsx') {
          routeSegments.push(segs)
        }
      }
    }
    walkRoutes(webAppDir, [])
    const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const routeRegexes = routeSegments.map((segs) => {
      if (segs.length === 0) return /^\/$/
      let pattern = ''
      for (const raw of segs) {
        if (raw.startsWith('[[...') || raw.startsWith('[...')) pattern += '/.*'
        else if (raw.startsWith('[')) pattern += '/[^/]+'
        else pattern += '/' + escapeRe(raw)
      }
      return new RegExp('^' + pattern + '$')
    })
    const navigationFiles = [
      'apps/web/src/components/layout/admin-nav-groups.ts',
      'apps/web/src/components/sidebar/nav-data.ts',
      'packages/shared/src/data/company/departments.ts',
      'packages/shared/src/plugins-data/project-plugins.ts',
    ]
    const dead: string[] = []
    for (const rel of navigationFiles) {
      const text = readFileSync(join(repoRoot, rel), 'utf8')
      text.split(/\r?\n/).forEach((line, index) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
        for (const match of line.matchAll(/href\s*:\s*['"`](\/[^'"`\s?#]*)/g)) {
          let path = match[1].split('?')[0].split('#')[0]
          if (!path || path === '/' || path.startsWith('/api')) continue
          if (path.includes('${') || path.includes(':') || path.includes('*')) continue
          if (path.endsWith('/')) path = path.slice(0, -1)
          if (routeRegexes.some((re) => re.test(path))) continue
          dead.push(`${rel}:${index + 1} -> ${path}`)
        }
      })
    }
    expect(dead, '导航 href 必须指向现存 page.tsx，不得指向已删页面').toEqual([])
  })
})

describe('i18n 路由词库映射与真实路由大小写一致', () => {
  it('每条真实页路由都在 route-ns-map 中有同名精确键', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const routeNsMap = JSON.parse(
      readFileSync(join(repoRoot, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, readonly string[]>
    const missing: string[] = []
    for (const route of UI_ROUTES) {
      const key = route.path
        .split('/')
        .map((seg) => (seg.startsWith(':') ? '*' : seg))
        .join('/')
      if (!(key in routeNsMap)) missing.push(key)
    }
    expect(missing, '路由大小写/动态段须与 route-ns-map 一致，否则首屏词库切片失效').toEqual([])
  })

  it('繁体中文用例路由沿用 zh-TW 真实目录大小写', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const routeNsMap = JSON.parse(
      readFileSync(join(repoRoot, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, readonly string[]>
    expect('/zh-TW/use-cases/ai-edu' in routeNsMap).toBe(true)
    expect('/zh-tw/use-cases/ai-edu' in routeNsMap).toBe(false)
  })

  it('已下线的英文资讯特供页 /en/news 不得回潮（页面、路由表与首屏词库键均须摘除）', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    expect(
      existsSync(join(repoRoot, 'apps/web/app/en/news/page.tsx')),
      '旧英文资讯页不得回潮',
    ).toBe(false)
    const routeNsMap = JSON.parse(
      readFileSync(join(repoRoot, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, readonly string[]>
    expect('/en/news' in routeNsMap).toBe(false)
    expect(UI_ROUTES.some((route) => route.path === '/en/news')).toBe(false)
  })
})

describe('分享落地页合并与邀请/会话分享链路', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(repoRoot, rel), 'utf8')

  it('/share/[code] 重复分享页已物理删除，旧路由与跨端 active 行零保留', () => {
    expect(existsSync(join(repoRoot, 'apps/web/app/(main)/share'))).toBe(false)
    expect(UI_ROUTES.some((r) => r.path === '/share/:code')).toBe(false)
    const routeNsMap = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<
      string,
      string[]
    >
    expect('/h5/share/*' in routeNsMap).toBe(true)
    expect(routeNsMap['/h5/share/*']).toEqual(
      expect.arrayContaining(['shareContentPage', 'traceReplay', 'taskStatus']),
    )
    const contractRows = read('scripts/data/cross-end-route-contract.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web: string; retiredAt?: string })
    expect(contractRows.some((r) => r.web === 'share/[code]' && !r.retiredAt)).toBe(false)
    const mapRows = read('scripts/data/web-rn-screen-map.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web: string })
    expect(mapRows.some((r) => r.web === 'share/[code]')).toBe(false)
  })

  it('/h5/share 共享落地页承接轨迹回放与审计导出插槽', () => {
    const page = read('apps/web/app/h5/share/[code]/PageClient.tsx')
    expect(page).toContain('TraceReplay')
    expect(page).toContain('ExportAuditReport')
    expect(page).toContain('toolCalls')
    const shared = read('packages/app/src/features/share-landing/ShareLandingScreen.tsx')
    expect(shared).toContain('renderTraceReplay')
    expect(shared).toContain('renderAuditReport')
    expect(shared).toContain('toolCalls')
    const text = read('apps/web/app/h5/share/[code]/ShareText.tsx')
    expect(text).toContain('singleTilde: false')
  })

  it('邀请二维码与 RN 邀请链接统一落到 /sso/register?inviteCode= 并接归因', () => {
    const extras = read('apps/api/src/routes/user-extras.ts')
    expect(extras).toContain('buildInviteRegisterPath')
    expect(extras).not.toContain('return `/share/${code}`')
    const shareUtils = read('packages/shared/src/share/share-utils.ts')
    expect(shareUtils).toContain("INVITE_REGISTER_PATH = '/sso/register'")
    expect(shareUtils).toContain('?inviteCode=')
    const sso = read('apps/web/app/sso/register/PageClient.tsx')
    expect(sso).toContain("searchParams.get('inviteCode')")
    expect(sso).toContain("'/api/user/referrer'")
    expect(sso).toContain('bindInviter')
    for (const rel of [
      'apps/mobile-rn/src/screens/DistributionScreen.tsx',
      'apps/mobile-rn/src/screens/EarnCommissionScreen.tsx',
      'apps/mobile-rn/src/screens/InviteScreen.tsx',
    ]) {
      const src = read(rel)
      expect(src).toContain('buildInviteRegisterUrl')
      expect(src).not.toContain('top/register?inviteCode=')
    }
    const plan = read('apps/web/app/(main)/commission/plan/page.tsx')
    expect(plan).toContain('buildInviteRegisterUrl')
  })

  it('RN 会话分享独立原生屏承接 /chat/share/:id，不再误映射 ShareLanding', () => {
    expect(existsSync(join(repoRoot, 'apps/mobile-rn/src/screens/ChatShareScreen.tsx'))).toBe(true)
    const nav = read('apps/mobile-rn/src/navigation/RootNavigator.tsx')
    expect(nav).toContain('ChatShare: { id: string }')
    expect(nav).toContain('name="ChatShare" component={ChatShareScreen}')
    const linking = read('apps/mobile-rn/src/navigation/linking.screens.generated.ts')
    expect(linking).toContain("ChatShare: 'chat/share/:id'")
    expect(linking).toContain("ShareLanding: 'h5/share/:code'")
    expect(linking).not.toContain("ShareLanding: { path: 'share/:code'")
    const row = read('scripts/data/cross-end-route-contract.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web: string; rn?: string; shared?: string | null })
      .find((r) => r.web === 'chat/share/[id]')
    expect(row?.rn).toBe('apps/mobile-rn/src/screens/ChatShareScreen.tsx')
    expect(row?.shared).toBeNull()
    const mapRow = read('scripts/data/web-rn-screen-map.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web: string; rn?: string })
      .find((r) => r.web === 'chat/share/[id]')
    expect(mapRow?.rn).toBe('apps/mobile-rn/src/screens/ChatShareScreen.tsx')
  })
})

describe('页面冗余、失效引导与旧开始页残留清理守卫', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(repoRoot, rel), 'utf8')

  it('分销中心邀请统计卡片去团队页使用「分销团队」文案，不再误写成返回', () => {
    const page = read('apps/web/app/(main)/distribution/PageClient.tsx')
    expect(page).toContain('/distribution/team')
    expect(page).toContain("{t('distributionTeam')}")
    expect(page).not.toContain("{tc('back')}")
  })

  it('五个无消费者的重复 *-shared.tsx 死文件已从页面目录物理删除', () => {
    for (const rel of [
      'apps/web/app/(main)/admin/gen-ui/ai/gen-ui-ai-shared.tsx',
      'apps/web/app/(main)/admin/model-pricing-console/pricing-console-shared.tsx',
      'apps/web/app/(main)/edu/edu-management/history/history-shared.tsx',
      'apps/web/app/(main)/feature-center/documents/documents-shared.tsx',
      'apps/web/app/(main)/tools/exchange-rates/exchange-rates-shared.tsx',
    ]) {
      expect(existsSync(join(repoRoot, rel)), rel).toBe(false)
    }
  })

  it('/all 空态与说明引导到现行 /master，不再指向已删除的 /start', () => {
    const page = read('apps/web/app/(main)/all/page.tsx')
    expect(page).not.toContain('/start')
    expect(page).toContain('href="/master"')
    expect(page).toContain('AI 总管')
  })

  it('旧 /start 开始页整条无人引用的组件/配置/模型与测试残留不得回潮', () => {
    for (const rel of [
      'apps/web/app/(main)/start',
      'apps/web/app/(main)/start/StartClient.tsx',
      'apps/web/src/components/start',
      'apps/web/src/config/start-services.ts',
      'apps/web/src/config/__tests__/start-services.test.ts',
      'apps/web/src/lib/pool-auto-model.ts',
      'apps/web/e2e/start-cards-autosend.spec.ts',
    ]) {
      expect(existsSync(join(repoRoot, rel)), rel).toBe(false)
    }
    const playwright = read('apps/web/playwright.config.ts')
    expect(playwright).not.toContain('start-cards-autosend')
  })

  it('智能体规则参数表不再展示无处理逻辑的假编辑按钮', () => {
    const table = read('apps/web/app/(main)/admin/agent-rules/ParamsTable.tsx')
    expect(table).not.toContain("Tooltip content={t('edit')}")
    expect(table).not.toContain('<Edit')
  })

  it('页面目录中已无引用的旧实现组件/辅助文件保持清理，不得回潮', () => {
    for (const rel of [
      'apps/web/app/(main)/admin/advertise/AdvertiseDialog.tsx',
      'apps/web/app/(main)/admin/advertise/AdvertiseFilter.tsx',
      'apps/web/app/(main)/admin/advertise/AdvertiseTable.tsx',
      'apps/web/app/(main)/admin/advertise/helpers.ts',
      'apps/web/app/(main)/admin/advertise/types.ts',
      'apps/web/app/(main)/admin/auth-dept/AuthDeptDialog.tsx',
      'apps/web/app/(main)/admin/auth-dept/AuthDeptFilter.tsx',
      'apps/web/app/(main)/admin/auth-dept/AuthDeptTable.tsx',
      'apps/web/app/(main)/admin/auth-dept/helpers.ts',
      'apps/web/app/(main)/admin/auth-dept/types.ts',
      'apps/web/app/(main)/admin/auth-role/AuthRoleDialog.tsx',
      'apps/web/app/(main)/admin/auth-role/AuthRoleFilter.tsx',
      'apps/web/app/(main)/admin/auth-role/AuthRoleTable.tsx',
      'apps/web/app/(main)/admin/auth-role/RolePermissionDialog.tsx',
      'apps/web/app/(main)/admin/auth-role/helpers.ts',
      'apps/web/app/(main)/admin/auth-role/types.ts',
      'apps/web/app/(main)/admin/carousel/CarouselDialog.tsx',
      'apps/web/app/(main)/admin/carousel/CarouselFilter.tsx',
      'apps/web/app/(main)/admin/carousel/CarouselTable.tsx',
      'apps/web/app/(main)/admin/carousel/helpers.ts',
      'apps/web/app/(main)/admin/carousel/types.ts',
      'apps/web/app/(main)/admin/developer/helpers.ts',
      'apps/web/app/(main)/admin/live/categories/helpers.ts',
      'apps/web/app/(main)/admin/live/categories/LiveCategoryDialog.tsx',
      'apps/web/app/(main)/admin/live/categories/LiveCategoryFilter.tsx',
      'apps/web/app/(main)/admin/live/categories/LiveCategoryTable.tsx',
      'apps/web/app/(main)/admin/live/categories/types.ts',
      'apps/web/app/(main)/admin/member/company-types/CompanyTypeTable.tsx',
      'apps/web/app/(main)/admin/member-groups/MemberGroupsTable.tsx',
      'apps/web/app/(main)/admin/news/categories/helpers.ts',
      'apps/web/app/(main)/admin/news/categories/NewsCategoryDialog.tsx',
      'apps/web/app/(main)/admin/news/categories/NewsCategoryFilter.tsx',
      'apps/web/app/(main)/admin/news/categories/NewsCategoryTable.tsx',
      'apps/web/app/(main)/admin/news/categories/types.ts',
      'apps/web/app/(main)/admin/resources/categories/helpers.ts',
      'apps/web/app/(main)/admin/resources/categories/ResourceCategoryDialog.tsx',
      'apps/web/app/(main)/admin/resources/categories/ResourceCategoryFilter.tsx',
      'apps/web/app/(main)/admin/resources/categories/ResourceCategoryTable.tsx',
      'apps/web/app/(main)/admin/resources/categories/types.ts',
      'apps/web/app/(main)/developer/relay/keys/keys-shared.ts',
      'apps/web/app/(main)/edu/edu-management/attendance/attendance-dialogs.tsx',
      'apps/web/app/(main)/edu/edu-management/grades/grades-dialogs.tsx',
      'apps/web/app/(main)/edu/edu-management/scheduling/scheduling-dialogs.tsx',
      'apps/web/app/(main)/pricing/SocialProof.tsx',
      'apps/web/app/(main)/pricing/Testimonials.tsx',
      'apps/web/app/(main)/settings/api-keys/PageClient.tsx',
      'apps/web/app/(main)/settings/devices/devices-shared.ts',
      'apps/web/app/(main)/settings/login-security/login-security-shared.ts',
      'apps/web/app/(main)/settings/ThemeCard.tsx',
      'apps/web/app/status/status-incidents.ts',
    ]) {
      expect(existsSync(join(repoRoot, rel)), rel).toBe(false)
    }
  })

  it('被守护测试引用的旧页面实现收尾清理后同样不得回潮', () => {
    for (const rel of [
      'apps/web/app/(main)/ai-news/components/AiFeedTimeline.tsx',
      'apps/web/app/(main)/ai-news/components/Hero.tsx',
      'apps/web/app/(main)/ai-news/components/HotRanking.tsx',
      'apps/web/app/(main)/ai-news/components/TrendChartDialog.tsx',
      'apps/web/app/(main)/ai-news/components/TrendNotificationBanner.tsx',
      'apps/web/app/(main)/edu/edu-management/schedule/ScheduleEditDialog.tsx',
      'apps/web/app/(main)/edu/edu-management/schedule/TermDialog.tsx',
      'apps/web/app/(main)/edu/edu-management/schedule/schedule-types.ts',
      'apps/web/app/(main)/admin/social-insurance/unit-official-card.tsx',
      'apps/web/app/(main)/admin/social-insurance/unit-package-card.tsx',
      'apps/web/app/(main)/admin/social-insurance/unit-receipt-card.tsx',
      'apps/web/tests/social-insurance/unit-official-card-types.test.ts',
    ]) {
      expect(existsSync(join(repoRoot, rel)), rel).toBe(false)
    }
    const llmPack = read('packages/i18n/messages/web/zh-CN.json')
    const llmJson = JSON.parse(llmPack) as {
      llmSettings?: { modeLabel?: string; modeDesc?: string; viewGuide?: string }
    }
    expect(llmJson.llmSettings?.modeLabel).toBeUndefined()
    expect(llmJson.llmSettings?.modeDesc).toBeUndefined()
    expect(llmJson.llmSettings?.viewGuide).toBeUndefined()
  })

  it('已删除的 /home 路由不得残留无人消费的 loading 骨架文件', () => {
    expect(existsSync(join(repoRoot, 'apps/web/app/(main)/home/loading.tsx'))).toBe(false)
  })

  it('充值结果页无凭据时不再假转圈、不再重复给两个同去向按钮，也不残留英文加载文案', () => {
    const page = read('apps/web/app/(main)/assets/recharge/success/PageClient.tsx')
    expect(page).toContain("t('rechargeSuccessOrderMissing')")
    expect(page).toContain("t('rechargeSuccessQrUnavailable')")
    expect(page).toContain("t('loading')")
    expect(page).not.toContain('Loading...')
    expect(page).not.toContain('订单已创建,正在等待支付结果')
    expect(page.match(/\/assets\?tab=zhihui-value/g)?.length ?? 0).toBe(3)
  })
})

describe('扩展侧栏打开网页端不得再指向已下线地址', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

  function collectSources(dir: string): string[] {
    const out: string[] = []
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) out.push(...collectSources(full))
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) out.push(full)
    }
    return out
  }

  it('openInWeb/openItemInWeb 的字符串字面量目标均命中 web 路由清单', () => {
    const routes = UI_ROUTES.map((route) => route.path)
    const matches = (target: string): boolean => {
      const got = target.split('/').filter(Boolean)
      return routes.some((route) => {
        const want = route.split('/').filter(Boolean)
        if (want.length !== got.length) return false
        return want.every((seg, i) => seg.startsWith(':') || seg === got[i])
      })
    }
    const broken: string[] = []
    for (const file of collectSources(join(repoRoot, 'apps', 'extension', 'entrypoints'))) {
      const src = readFileSync(file, 'utf8')
      for (const match of src.matchAll(/open(?:Item)?InWeb\(\s*([`'"])([^`'"]+)\1/g)) {
        const raw = match[2]
        if (!raw.startsWith('/') || raw.startsWith('//')) continue
        const target =
          raw
            .replace(/\$\{[^}]*\}/g, '__param__')
            .split('?')[0]
            .split('#')[0]
            .replace(/\/$/, '') || '/'
        if (!matches(target)) broken.push(`${file.split('/extension/')[1]}: ${raw}`)
      }
    }
    expect(broken).toEqual([])
  })

  it('会员详情页协议链接使用实际存在的 /agreement/[type] 路径', () => {
    const src = readFileSync(
      join(repoRoot, 'apps/web/app/(main)/vip/details/PageClient.tsx'),
      'utf8',
    )
    expect(src).toContain('href="/agreement/user-agreement"')
    expect(src).not.toContain('href="/agreement?type=')
  })
})

describe('用户可见文案禁用词守卫', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

  function walkTextFiles(dir: string): string[] {
    const out: string[] = []
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '__tests__' || entry.name === 'tests' || entry.name === 'node_modules')
        continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) out.push(...walkTextFiles(full))
      else if (/\.(ts|tsx|json|js|mjs)$/.test(entry.name)) out.push(full)
    }
    return out
  }

  it('网页端、跨端与词库中不得生成「中转站」文案', () => {
    const roots = [
      'apps/web/app',
      'apps/web/src',
      'apps/extension/entrypoints',
      'apps/mobile-rn/src',
      'apps/miniapp-taro/src',
      'packages/app/src',
      'packages/i18n/messages',
    ]
    const hits: string[] = []
    for (const root of roots) {
      const abs = join(repoRoot, root)
      if (!existsSync(abs)) continue
      for (const file of walkTextFiles(abs)) {
        const src = readFileSync(file, 'utf8')
        if (src.includes('中转站') || src.includes('中轉站')) {
          hits.push(file.slice(repoRoot.length + 1))
        }
      }
    }
    expect(hits).toEqual([])
  })

  /**
   * 2026-12-18 页面治理(用户定案):「中转站」说法既不准确也不是合法业务表述,
   * 统一为「网关 / API 网关」(繁中「網關」)。上面的守卫只钉「中转站」三字,
   * 词库里残留的「中转密钥 / 中转价格 / 接口中转服务」等简称会漏网 ——
   * 这里只扫词库(JSON 无注释,不会误伤说明文字),把旧称一律钉死。
   */
  it('词库中不得残留「中转」旧称(统一为网关)', () => {
    const abs = join(repoRoot, 'packages/i18n/messages')
    const hits: string[] = []
    if (existsSync(abs)) {
      for (const file of walkTextFiles(abs)) {
        if (!file.endsWith('.json')) continue
        const src = readFileSync(file, 'utf8')
        if (src.includes('中转') || src.includes('中轉')) hits.push(file.slice(repoRoot.length + 1))
      }
    }
    expect(hits).toEqual([])
  })
})

describe('2026-12-19 旧开发者订阅页零保留守卫', () => {
  it('旧页已删除且不在生成路由清单中', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    expect(existsSync(join(root, 'apps/web/app/(main)/developer/subscription/page.tsx'))).toBe(
      false,
    )
    expect(UI_ROUTES.some((r) => r.path === '/developer/subscription')).toBe(false)
  })

  it('静态链接与路由跳转不得指回旧开发者订阅页', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name.includes('.test.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const re =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/developer\/subscription)(?=['"`?#\s])/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(re)) hits.push(`${file.slice(root.length + 1)} -> ${m[1]}`)
    }
    expect(hits).toEqual([])
  })
})

describe('2026-12-19 旧会员订阅页零保留守卫', () => {
  it('旧页已删除且不在生成路由清单中，后端通知与共享入口也不再引用旧地址', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    expect(existsSync(join(root, 'apps/web/app/(main)/user/subscription/page.tsx'))).toBe(false)
    expect(UI_ROUTES.some((r) => r.path === '/user/subscription')).toBe(false)
    for (const rel of [
      'apps/api/src/services/order-service.ts',
      'packages/shared/src/data/company/departments.ts',
    ]) {
      expect(readFileSync(join(root, rel), 'utf8')).not.toContain('/user/subscription')
    }
  })

  it('静态链接与路由跳转不得指回旧会员订阅页', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name.includes('.test.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const re =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/user\/subscription)(?=['"`?#\s])/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(re)) hits.push(`${file.slice(root.length + 1)} -> ${m[1]}`)
    }
    expect(hits).toEqual([])
  })
})

describe('2026-12-19 旧自媒体自动化页零保留守卫', () => {
  it('旧页已删除且不在生成路由清单与路由标签表中，能力已并入统一的 /automations', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    expect(existsSync(join(root, 'apps/web/app/(main)/self-media/automation/page.tsx'))).toBe(false)
    expect(UI_ROUTES.some((r) => r.path === '/self-media/automation')).toBe(false)
    expect(
      existsSync(join(root, 'apps/web/src/components/automations/self-media-automation-panel.tsx')),
    ).toBe(true)
    const automationsPage = readFileSync(
      join(root, 'apps/web/app/(main)/automations/page.tsx'),
      'utf8',
    )
    expect(automationsPage).toContain('SelfMediaAutomationPanel')
    expect(readFileSync(join(root, 'apps/web/src/lib/path-labels.ts'), 'utf8')).not.toContain(
      '/self-media/automation',
    )
    const nsMap = JSON.parse(
      readFileSync(join(root, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, string[]>
    expect(Object.prototype.hasOwnProperty.call(nsMap, '/self-media/automation')).toBe(false)
    for (const rel of [
      'scripts/data/cross-end-route-contract.jsonl',
      'scripts/data/web-rn-screen-map.jsonl',
      'apps/mobile-rn/src/navigation/linking.screens.generated.ts',
      'apps/web/src/lib/path-labels.ts',
    ]) {
      expect(readFileSync(join(root, rel), 'utf8'), rel).not.toContain('self-media/automation')
    }
  })

  it('静态链接与路由跳转不得指回旧自媒体自动化页', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name.includes('.test.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const re =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/self-media\/automation)(?=['"`?#\s])/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(re)) hits.push(`${file.slice(root.length + 1)} -> ${m[1]}`)
    }
    expect(hits).toEqual([])
  })
})

describe('2026-12-18 后台旧页零保留守卫', () => {
  it('已退役后台页不再存在 page.tsx，也不在生成路由清单中', () => {
    for (const route of retiredAdminPageRoutes) {
      const rel = route.replace(/^\/admin\/?/, '')
      expect(
        existsSync(
          join(
            dirname(fileURLToPath(import.meta.url)),
            '..',
            '..',
            '..',
            'apps/web/app/(main)/admin',
            rel,
            'page.tsx',
          ),
        ),
        route,
      ).toBe(false)
      expect(
        UI_ROUTES.some((r) => r.path === route),
        route,
      ).toBe(false)
    }
  })

  it('页面静态链接与路由跳转不得指回已退役后台旧页', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const retired = new Set(retiredAdminPageRoutes)
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name.includes('.test.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const staticLinkRe =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/admin\/[^'"`?#\s]+)/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(staticLinkRe)) {
        const target = m[1].replace(/\/+$/, '') || '/'
        if (retired.has(target)) hits.push(`${file.slice(root.length + 1)} -> ${target}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('已退役后台学习计划页不再残留于入口、词库、部署与跨端台账', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
    const legacy = '/admin/edu/learn/plan'
    expect(existsSync(join(root, 'apps/web/app/(main)/admin/edu/learn/plan'))).toBe(false)
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, unknown>
    expect(Object.prototype.hasOwnProperty.call(ns, legacy)).toBe(false)
    for (const rel of [
      'apps/web/app/(main)/admin/edu/learn/helpers.ts',
      'apps/web/src/components/layout/admin-workspace-tabs-data.ts',
      'apps/web/src/lib/ui-routes.generated.ts',
      'packages/shared/src/chat/page-names.ts',
      'deploy/win/edge-auth-app-routes.json',
      'apps/mobile-rn/src/screens/admin-pages.generated.ts',
      'scripts/data/web-rn-screen-map.jsonl',
      'scripts/data/cross-end-route-contract.jsonl',
    ]) {
      expect(read(rel), `${rel} 不得残留旧学习计划页`).not.toContain(legacy)
    }
    expect(read('apps/mobile-rn/src/screens/admin-pages.generated.ts')).not.toContain("'edu/learn/plan'")
    expect(read('apps/mobile-rn/src/navigation/linking.screens.generated.ts')).not.toContain("'admin/edu/learn/plan'")
  })

  it('已退役后台报名批次两个空壳页不再残留于入口、词库、部署与跨端台账', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
    const legacyRoutes = ['/admin/edu/learn/signup-batch', '/admin/edu/learn/signup-batchlesson'] as const
    const legacyKeys = ['admin/edu/learn/signup-batch', 'admin/edu/learn/signup-batchlesson'] as const
    const legacyAdminPageKeys = ['edu/learn/signup-batch', 'edu/learn/signup-batchlesson'] as const
    expect(existsSync(join(root, 'apps/web/app/(main)/admin/edu/learn/signup-batch'))).toBe(false)
    expect(existsSync(join(root, 'apps/web/app/(main)/admin/edu/learn/signup-batchlesson'))).toBe(false)
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, unknown>
    for (const legacy of legacyRoutes) {
      expect(Object.prototype.hasOwnProperty.call(ns, legacy)).toBe(false)
      for (const rel of [
        'apps/web/src/components/layout/admin-workspace-tabs-data.ts',
        'apps/web/src/lib/ui-routes.generated.ts',
        'deploy/win/edge-auth-app-routes.json',
        'scripts/data/web-rn-screen-map.jsonl',
        'scripts/data/cross-end-route-contract.jsonl',
        'scripts/data/rn-linking-coverage.json',
      ]) {
        expect(read(rel), `${rel} 不得残留旧报名批次空壳页 ${legacy}`).not.toContain(legacy.slice(1))
      }
    }
    const adminPages = read('apps/mobile-rn/src/screens/admin-pages.generated.ts')
    const linking = read('apps/mobile-rn/src/navigation/linking.screens.generated.ts')
    for (const key of legacyAdminPageKeys) expect(adminPages, `admin-pages 不得残留 ${key}`).not.toContain(`'${key}':`)
    for (const key of legacyKeys) expect(linking, `linking 不得残留 ${key}`).not.toContain(`'${key}'`)
    for (const line of read('scripts/data/cross-end-rn-only-verdicts.jsonl').split('\n').filter(Boolean)) {
      const verdict = JSON.parse(line) as { routes?: string[] }
      for (const key of legacyKeys) expect(verdict.routes ?? []).not.toContain(key)
    }
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(read(`packages/i18n/messages/web/${locale}.json`)) as {
        admin: Record<string, unknown>
        adminWorkspace: Record<string, unknown>
      }
      expect(Object.prototype.hasOwnProperty.call(messages.admin, 'eduSignupBatch')).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(messages.admin, 'eduSignupBatchLesson')).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(messages.adminWorkspace, 'eduLearnSignupBatch')).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(messages.adminWorkspace, 'eduLearnSignupBatchlesson')).toBe(false)
    }
  })
})

describe('2026-12-19 旧提现页零保留守卫（统一收敛到真钱账户）', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
  const retiredPaths = ['/assets/withdraw', '/assets/withdraw/records'] as const

  it('旧提现页已物理删除，不在 Web 路由清单与路由词库映射中', () => {
    expect(existsSync(join(root, 'apps/web/app/(main)/assets/withdraw'))).toBe(false)
    const routes = new Set(UI_ROUTES.map((r) => r.path))
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, string[]>
    for (const path of retiredPaths) {
      expect(routes.has(path), `旧路由不得回潮: ${path}`).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(ns, path), `路由词库不得残留: ${path}`).toBe(
        false,
      )
    }
    expect(Array.isArray(ns['/admin/fiat-account'])).toBe(true)
  })

  it('跨端台账与契约同步收敛，旧 Web 键不再挂映射且记录退役信息', () => {
    const mapRows = read('scripts/data/web-rn-screen-map.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web: string })
    for (const path of retiredPaths) {
      const key = path.replace(/^\//, '')
      expect(
        mapRows.some((r) => r.web === key),
        `映射台账不得残留: ${key}`,
      ).toBe(false)
    }
    const contractRows = read('scripts/data/cross-end-route-contract.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web?: string; webPath?: string; retiredAt?: string })
      .filter((r) => {
        const p = r.webPath ?? (r.web ? '/' + r.web : '')
        return retiredPaths.includes(p as (typeof retiredPaths)[number])
      })
    for (const row of contractRows) expect(row.retiredAt).toBeTruthy()
  })

  it('Web 源码不再保留指向旧提现页的入口或跳转，导航统一走真钱账户', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name === 'tests' ||
          entry.name.startsWith('.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const re =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/assets\/withdraw)(?:[/'"`?#\s])/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(re)) hits.push(`${file.slice(root.length + 1)} -> ${m[1]}`)
    }
    expect(hits).toEqual([])
    expect(read('apps/web/src/components/layout/FamilyNavBar.tsx')).toContain('/assets?tab=fiat')
  })
})

describe('2026-12-23 域入口中间页零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

  it('八个 /domains/* 中间页与 DomainHub 组件已物理删除，路由/词库/台账无残留', () => {
    expect(existsSync(join(root, 'apps/web/app/(main)/domains'))).toBe(false)
    expect(existsSync(join(root, 'apps/web/src/components/layout/DomainHub.tsx'))).toBe(false)
    expect(UI_ROUTES.some((route) => route.path.startsWith('/domains'))).toBe(false)
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, string[]>
    expect(Object.keys(ns).some((key) => key.startsWith('/domains'))).toBe(false)
    const contractRows = read('scripts/data/cross-end-route-contract.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web?: string })
    expect(contractRows.some((row) => row.web?.startsWith('domains/'))).toBe(false)
    const mapRows = read('scripts/data/web-rn-screen-map.jsonl')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { web?: string })
    expect(mapRows.some((row) => row.web?.startsWith('domains/'))).toBe(false)
  })

  it('侧栏八个域入口直接落到各域主功能页，不再指向中间页', () => {
    const nav = read('apps/web/src/components/sidebar/nav-data.ts')
    for (const href of [
      '/hr/my-attendance',
      '/models',
      '/admin',
      '/learn',
      '/community/plaza',
      '/assets',
      '/user/profile',
      '/developer',
    ]) {
      expect(nav, `侧栏缺少直达入口: ${href}`).toContain(`href: '${href}'`)
    }
    expect(nav).not.toContain("'/domains/")
  })
})

describe('2026-12-23 模型定价旧路由与功能中心模型页零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

  it('旧定价页与功能中心模型页已删除，新定价页 /models/pricing 入路由清单', () => {
    expect(existsSync(join(root, 'apps/web/app/(main)/models-pricing'))).toBe(false)
    expect(existsSync(join(root, 'apps/web/app/(main)/feature-center/models'))).toBe(false)
    expect(existsSync(join(root, 'apps/web/app/(main)/models/pricing/page.tsx'))).toBe(true)
    expect(UI_ROUTES.some((route) => route.path === '/models/pricing')).toBe(true)
    expect(UI_ROUTES.some((route) => route.path === '/models-pricing')).toBe(false)
    expect(UI_ROUTES.some((route) => route.path === '/feature-center/models')).toBe(false)
  })

  it('源码中不再保留旧定价地址与功能中心模型页链接', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === 'tests')
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const stale = files.filter((file) => {
      const src = readFileSync(file, 'utf8')
      return (
        src.includes("'/models-pricing'") ||
        src.includes('"/models-pricing"') ||
        src.includes("'/feature-center/models'") ||
        src.includes('"/feature-center/models"')
      )
    })
    expect(stale.map((file) => file.slice(root.length + 1))).toEqual([])
  })
})

describe('2026-12-24 旧自媒体口播/公众号两页零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const legacy = ['/self-media/koubo', '/self-media/wechat']
  const current = ['/publish/koubo', '/publish/wechat']

  it('旧页目录已删除，新地址已进入路由清单，旧地址不再登记', () => {
    expect(existsSync(join(root, 'apps/web/app/(main)/self-media'))).toBe(false)
    for (const path of current) {
      expect(existsSync(join(root, 'apps/web/app/(main)', path.slice(1), 'page.tsx'))).toBe(true)
      expect(UI_ROUTES.some((r) => r.path === path)).toBe(true)
    }
    for (const path of legacy) {
      expect(UI_ROUTES.some((r) => r.path === path)).toBe(false)
    }
    const nsMap = JSON.parse(
      readFileSync(join(root, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
    ) as Record<string, string[]>
    for (const path of legacy) expect(Object.prototype.hasOwnProperty.call(nsMap, path)).toBe(false)
    for (const path of current) expect(Object.prototype.hasOwnProperty.call(nsMap, path)).toBe(true)
  })

  it('跨端契约、页面映射、深链生成表与业务源码不再指向旧地址', () => {
    for (const rel of [
      'scripts/data/cross-end-route-contract.jsonl',
      'scripts/data/web-rn-screen-map.jsonl',
      'scripts/data/rn-linking-coverage.json',
      'apps/mobile-rn/src/navigation/linking.screens.generated.ts',
    ]) {
      const src = readFileSync(join(root, rel), 'utf8')
      expect(src, rel).not.toContain('self-media/koubo')
      expect(src, rel).not.toContain('self-media/wechat')
    }
    const stale: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name.includes('.test.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          const src = readFileSync(full, 'utf8')
          if (/(?<!api)\/self-media\/(?:koubo|wechat)/.test(src))
            stale.push(full.slice(root.length + 1))
        }
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    walk(join(root, 'packages/shared/src'))
    walk(join(root, 'packages/app/src'))
    expect(stale).toEqual([])
  })
})

describe('2026-12-25 学员中心旧 /student 目录零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

  it('旧 /student 目录已物理删除，路由、词库与跨端生成物同步迁至 /learn/me', () => {
    expect(existsSync(join(root, 'apps/web/app/(main)/student')), '旧 /student 目录不得回潮').toBe(
      false,
    )
    expect(
      UI_ROUTES.some((route) => route.path === '/student' || route.path.startsWith('/student/')),
      '旧 /student 路由不得回到路由清单',
    ).toBe(false)
    expect(UI_ROUTES.some((route) => route.path === '/learn/me')).toBe(true)
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, unknown>
    expect(Object.keys(ns).some((key) => key === '/student' || key.startsWith('/student/'))).toBe(
      false,
    )
    expect('/learn/me' in ns).toBe(true)
    for (const rel of [
      'scripts/data/cross-end-route-contract.jsonl',
      'scripts/data/web-rn-screen-map.jsonl',
      'scripts/data/rn-linking-coverage.json',
      'apps/mobile-rn/src/navigation/linking.screens.generated.ts',
      'apps/mobile-rn/src/constants/ui-routes.generated.ts',
      'deploy/win/edge-bundle-app-routes.json',
      'deploy/win/build-edge-js-bundles.mjs',
      'deploy/win/public-edge/css-bundles/manifest.json',
      'deploy/win/public-edge/js-bundles/manifest.json',
      'deploy/win/public-edge/i18n-trim/app-keys.json',
    ]) {
      if (rel.endsWith('.json')) {
        const parsed = JSON.parse(read(rel)) as unknown
        const routeKeys = Array.isArray(parsed)
          ? parsed
          : Object.keys((parsed as { routes?: Record<string, unknown> }).routes ?? {})
        expect(
          routeKeys.some(
            (key) => typeof key === 'string' && (key === '/student' || key.startsWith('/student/')),
          ),
          rel + ' 不得残留旧 /student 路由',
        ).toBe(false)
        continue
      }
      const src = read(rel)
      expect(src, rel + ' 不得残留旧 /student 路由').not.toMatch(/['"](?:\/)?student(?:\/|['"])/)
    }
  })

  it('Web 与共享源码不再保留指向旧 /student 的链接、跳转或标签规则', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name === 'tests' ||
          entry.name.startsWith('.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    walk(join(root, 'packages/shared/src'))
    walk(join(root, 'packages/app/src'))
    const re =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"]|navigate\(\s*['"])(\/student)(?=[/"'`?#\s])/g
    const labelRe = /['"]\/student(?:\/[a-z-]+)?['"]/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(re)) hits.push(file.slice(root.length + 1) + ' -> ' + m[1])
      for (const m of src.matchAll(labelRe)) hits.push(file.slice(root.length + 1) + ' -> ' + m[0])
    }
    expect([...new Set(hits)], '旧 /student 入口、跳转与标签规则不得回潮').toEqual([])
  })
})

describe('2026-12-25 模型联系页旧路由零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

  it('已收敛到全站 /contact 的 /models/contact 目录、入口与映射不得回潮', () => {
    expect(
      existsSync(join(root, 'apps/web/app/(main)/models/contact')),
      '旧 /models/contact 目录不得回潮',
    ).toBe(false)
    expect(
      UI_ROUTES.some((route) => route.path === '/models/contact'),
      '旧 /models/contact 路由不得回到路由清单',
    ).toBe(false)
    expect(UI_ROUTES.some((route) => route.path === '/contact')).toBe(true)
    const namespaces = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<
      string,
      unknown
    >
    expect('/models/contact' in namespaces).toBe(false)
    for (const rel of [
      'apps/web/src/components/sidebar/nav-data.ts',
      'scripts/data/web-rn-screen-map.jsonl',
      'deploy/win/edge-bundle-app-routes.json',
    ]) {
      expect(read(rel), rel + ' 不得残留旧 /models/contact').not.toContain('/models/contact')
    }
  })
})

describe('2026-12-26 防复活删除台账守卫（回潮根治）', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const ledgerRel = 'scripts/data/intentional-file-deletions.jsonl'

  it('台账每一条已删路径都不得重新进入 git 跟踪：回潮即红，现场可读', () => {
    const raw = readFileSync(join(root, ledgerRel), 'utf8')
    let tracked: Set<string>
    try {
      tracked = new Set(
        execFileSync('git', ['-C', root, 'ls-files', '-z'], {
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
        }).split('\0'),
      )
    } catch (e) {
      throw new Error('读不到 git 跟踪清单，无法判定台账路径是否回潮：' + String(e))
    }
    const revived: string[] = []
    const malformed: string[] = []
    const ledgerPaths = new Set<string>()
    let count = 0
    for (const [i, line] of raw.split(/\r?\n/).entries()) {
      if (!line.trim() || line.trimStart().startsWith('//')) continue
      let entry: { path?: unknown; pathB64?: unknown; reason?: unknown; until?: unknown }
      try {
        entry = JSON.parse(line) as typeof entry
      } catch {
        malformed.push(`第 ${i + 1} 行 JSON 解不开`)
        continue
      }
      let p = typeof entry.path === 'string' ? entry.path : ''
      if (!p && typeof entry.pathB64 === 'string') {
        p = Buffer.from(entry.pathB64, 'base64').toString('utf8')
      }
      p = p.replace(/\\/g, '/').replace(/^\.\//, '').trim()
      if (!p) malformed.push(`第 ${i + 1} 行缺 path/pathB64`)
      if (typeof entry.reason !== 'string' || entry.reason.trim().length < 10) {
        malformed.push(`第 ${i + 1} 行 reason 缺失或未成句`)
      }
      if (
        entry.until !== null &&
        entry.until !== undefined &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(entry.until))
      ) {
        malformed.push(`第 ${i + 1} 行 until 不是 ISO 日期`)
      }
      if (!p) continue
      ledgerPaths.add(p)
      count++
      if (tracked.has(p)) revived.push(p)
    }
    expect(malformed, '台账条目形状必须合法（否则台账形同虚设）').toEqual([])
    expect(count, '台账不得为空').toBeGreaterThan(1000)
    expect(
      revived,
      '这些已删除路径又回到了 git 跟踪（旧页/死模块回潮）；确需重用的请先从台账移除并说明理由',
    ).toEqual([])
    // 反方向：HEAD 删除历史里有、台账却没有 = 台账过期（12-22~12-25 清理批次全未入账就是这样漏的）。
    let historyDeleted: string[] = []
    try {
      historyDeleted = execFileSync(
        'git',
        [
          '-C',
          root,
          'log',
          '-m',
          '--diff-filter=D',
          '--name-only',
          '--no-renames',
          '--since=2026-11-01',
          '--format=',
          '-z',
          'HEAD',
        ],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      )
        .split('\0')
        .map((s) => s.trim())
        .filter(Boolean)
    } catch (e) {
      throw new Error('读不到 git 删除历史，无法判定台账是否过期：' + String(e))
    }
    const missing = [...new Set(historyDeleted)].filter(
      (p) => !tracked.has(p) && !ledgerPaths.has(p),
    )
    expect(
      missing.slice(0, 20),
      `台账过期：HEAD 删除历史中 ${missing.length} 个已删路径未入账（重建口径见 check-staged-resurrection.mjs 头注）`,
    ).toEqual([])
  })
})

describe('2026-12-26 收藏中心统一 Tab 合并零保留守卫', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const read = (rel: string) => readFileSync(join(root, rel), 'utf8')
  const oldRoutes = [
    '/chat/favorites',
    '/image-gen/favorites',
    '/business-card/favorites',
    '/news/ai-world/favorites',
  ]

  it('四个旧收藏页目录已物理删除，路由清单与词库只保留统一 /favorites', () => {
    for (const route of oldRoutes) {
      expect(
        existsSync(join(root, 'apps/web/app/(main)', route.slice(1), 'page.tsx')),
        route + ' 旧收藏页不得回潮',
      ).toBe(false)
      expect(
        UI_ROUTES.some((r) => r.path === route),
        route + ' 不得回到路由清单',
      ).toBe(false)
      expect(UI_ROUTES.some((r) => r.path.startsWith(route + '/'))).toBe(false)
    }
    expect(existsSync(join(root, 'apps/web/app/(main)/favorites/page.tsx'))).toBe(true)
    expect(UI_ROUTES.some((r) => r.path === '/favorites')).toBe(true)
    const ns = JSON.parse(read('apps/web/src/i18n/route-ns-map.json')) as Record<string, unknown>
    for (const route of oldRoutes) expect(route in ns, '路由词库不得残留 ' + route).toBe(false)
    expect('/favorites' in ns).toBe(true)
    const favoritesPage = read('apps/web/app/(main)/favorites/PageClient.tsx')
    for (const tab of ['chat', 'image', 'card', 'aiworld']) {
      expect(favoritesPage, '统一收藏中心缺少页签 ' + tab).toContain("value: '" + tab + "'")
    }
  })

  it('跨端台账、契约、RN 深链与部署静态清单同步摘除旧收藏路由', () => {
    for (const rel of [
      'scripts/data/web-rn-screen-map.jsonl',
      'scripts/data/cross-end-route-contract.jsonl',
      'apps/mobile-rn/src/navigation/linking.screens.generated.ts',
      'deploy/win/edge-bundle-app-routes.json',
      'deploy/win/ihui-local-edge.mjs',
      'apps/mobile-rn/src/constants/ui-routes.generated.ts',
    ]) {
      const src = read(rel)
      for (const route of oldRoutes) {
        expect(src, rel + ' 不得残留 ' + route).not.toContain(route)
      }
    }
    for (const rel of [
      'apps/web/src/components/sidebar/nav-data.ts',
      'apps/web/src/lib/path-labels.ts',
      'apps/web/src/lib/login-dialog-trigger.ts',
      'packages/shared/src/data/company/departments.ts',
    ]) {
      const src = read(rel)
      for (const route of oldRoutes) {
        expect(src, rel + ' 不得残留旧收藏入口 ' + route).not.toContain(route)
      }
    }
  })

  it('Web 源码不再保留指向旧收藏页的链接或跳转', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (
          entry.name === 'node_modules' ||
          entry.name === '__tests__' ||
          entry.name === 'tests' ||
          entry.name.startsWith('.')
        )
          continue
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) files.push(full)
      }
    }
    walk(join(root, 'apps/web/app/(main)'))
    walk(join(root, 'apps/web/src'))
    const target =
      /(?:href\s*=\s*["']|href:\s*['"]|router\.(?:push|replace)\(\s*['"])(\/(?:chat|image-gen|business-card|news\/ai-world)\/favorites)(?=[/"'?#\s])/g
    const hits: string[] = []
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(target)) hits.push(file.slice(root.length + 1) + ' -> ' + m[1])
    }
    expect([...new Set(hits)], '旧收藏页链接不得回潮').toEqual([])
  })
})
