// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
const legacyAdminDirs = [
  'resource-product',
  'resource-tag',
  'agent-rule',
  'user-center',
] as const

const legacyPageDirs = [
  'article',
  'home',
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
  'publish',
  'user/comment',
  'user/fans',
  'user/follow',
  'user/security',
] as const

const legacyPageFiles = [
  'download/page.tsx',
  'skills-market/page.tsx',
  'member/page.tsx',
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
  '/edu',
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
  '/points',
  '/points/mall',
  '/points/sign-in',
  '/points/tasks',
  '/publish',
  '/share',
  '/skills',
  '/skills-market',
  '/skills-market/:id',
  '/skills-market/earnings',
  '/skills-market/purchases',
  '/start',
  '/settings/dashboard',
  '/student/my-comments',
  '/token-value',
  '/tools/pdf/convert',
  '/user/comment',
  '/user/fans',
  '/user/follow',
  '/user/security',
  '/vip/trader',
  '/vip/credits',
  '/wallet',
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
  '/agent-step-recorder',
  '/qoder-reset',
  '/task-receiver',
  '/workbuddy-reset',
  '/shared-pilot',
  '/e2e-harness/markdown-stream',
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
  '/edu',
  '/edu-ai',
  '/edu/certificates/:id',
  '/edu/courses/:id',
  '/home',
  '/learn/map',
  '/member',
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
      expect(existsSync(join(adminDir, '..', dir, 'page.tsx')), `旧页面壳不得回潮: ${dir}`).toBe(false)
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
describe('旧地址不得从导航回潮', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  const legacy = new Set<string>([...legacyExactPaths])

  it('导航与标签源码不得再出现旧地址 href', () => {
    const scanDirs = ['apps/web/src/components', 'apps/web/src/lib']
    const skip = new Set(['node_modules', '.next', 'dist', 'tests', '__tests__', '.tmp'])
    const hits: string[] = []
    const walk = (dir: string) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(entry.name) || entry.name.startsWith('.')) continue
        const file = join(dir, entry.name)
        if (entry.isDirectory()) walk(file)
        else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) {
          readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
            const m = line.match(/href:\s*['"`]([^'"`]+)['"`]/)
            if (m && legacy.has(m[1])) hits.push(`${file}:${i + 1}: ${line.trim()}`)
          })
        }
      }
    }
    for (const dir of scanDirs) walk(join(repoRoot, dir))
    expect(hits, '旧地址不得再出现在导航/标签 href').toEqual([])
  })
})

describe('agent.md 强制规则固化', () => {
  it('旧地址零保留规则不得被并发合并丢掉', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const text = readFileSync(join(repoRoot, 'agent.md'), 'utf8')
    expect(text).toContain('旧地址/无效地址零保留')
    expect(text).toContain('不保留 308/301 兼容')
    expect(text).toContain('旧目录不得回潮')
    expect(text).toContain('以后遇到无效地址、旧地址一律直接删除')
    expect(text).toContain('/skills-market')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
