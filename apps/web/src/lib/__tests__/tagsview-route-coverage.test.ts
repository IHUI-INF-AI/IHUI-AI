// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​‌​‌​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍​‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍​‌​‌​​​​‍‍‌​​‌​‌‌‌​‌‍‍​‌​‌‌‌​‍‌​‍‍‌​​‌​‌‌‌​‌‍‍‌‌​‌​‌‌​‍‍‌‌​‌​‌‌‌​‌‍‍‌‌​‌‌‌​​‍⁠

// @vitest-environment node
/**
 * 顶部工作区标签栏全路由覆盖守门（2026-12-27 标签栏深度审计永久回归；同日升级版）。
 *
 * 李总确认的「标签栏」= 工作区顶部整行（唯一边界见 @/lib/workspace-tag-bar），
 * 本测试锁死其中页面标签条的内容正确性，覆盖以下真实事故:
 * 1. 路由进入 GlobalShell 生成标签,但 path-labels 无规格 → 标签退化成英文 slug;
 * 2. 有规格但 route-ns-map.json 首屏切片不含标签命名空间,TagLabel 的 t.has 静默回退
 *    → 首次打开 /compare、/use-cases、/sso/*、/ranking 等约 100 条路由标签显示英文;
 * 3. 动态详情页只落回父级静态前缀（如 /docs/[slug] 与 /docs 同名）或整组文档子页同名「文档」;
 * 4. 某种语言缺词、或标签命名空间不在首屏切片里。
 *
 * 本测试直接扫 app/**\/page.tsx 全部路由与真实词库切片,任何新增页面漏标签、漏切片、
 * 缺词或动态详情标签退回父级都会立即红。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AbstractIntlMessages } from 'next-intl'
import { describe, expect, it } from 'vitest'
import { sliceRouteMessages } from '../../i18n/route-messages'
import { hasPathLabelTemplate, resolvePathLabelSpec } from '../path-labels'

// 与 GlobalShell AI_ENTRY_EXEMPT_PATHS 同口径:纯 iframe/画中画/悬浮窗,不渲染顶栏标签。
const SHELL_EXEMPT_ROUTES = new Set(['/login', '/browser-pip', '/company-float', '/master-float'])
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
type Locale = (typeof LOCALES)[number]

const APP_DIR = fileURLToPath(new URL('../../../app', import.meta.url))
const MESSAGES_DIR = fileURLToPath(
  new URL('../../../../../packages/i18n/messages', import.meta.url),
)

function samplePathOf(template: string): string {
  if (template === '/') return '/'
  return template
    .replace(/\[\[\.\.\.[^\]]+\]\]/g, 'demo')
    .replace(/\[\.\.\.[^\]]+\]/g, 'demo')
    .replace(/\[[^/[\]]+\]/g, 'demo')
    .replace(/\*/g, 'demo')
}

/** 动态路由（含 [id] 等）之前的所有静态父级路径，用于检查详情页不得与父页面同名。 */
function staticParentTemplatesOf(template: string): string[] {
  const segments = template.split('/').filter(Boolean)
  if (!segments.some((segment) => segment.startsWith('['))) return []
  const parents: string[] = []
  for (let i = segments.length - 1; i >= 1; i -= 1) {
    const prefix = segments.slice(0, i)
    if (prefix.some((segment) => segment.startsWith('['))) continue
    parents.push(`/${prefix.join('/')}`)
  }
  return parents
}

function listPageTemplates(root: string, dir = root, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      listPageTemplates(root, full, out)
      continue
    }
    if (name !== 'page.tsx' && name !== 'page.ts') continue
    const rel = relative(root, full).split(sep).slice(0, -1)
    const segments = rel.filter(
      (segment) => segment && !(segment.startsWith('(') && segment.endsWith(')')),
    )
    out.push(`/${segments.join('/')}`.replace(/\/$/, '') || '/')
  }
  return out
}

function isMessageTree(value: unknown): value is AbstractIntlMessages {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readMessageTree(path: string): AbstractIntlMessages {
  return JSON.parse(readFileSync(path, 'utf8')) as AbstractIntlMessages
}

function mergeMessageTrees(
  base: AbstractIntlMessages,
  override: AbstractIntlMessages,
): AbstractIntlMessages {
  const merged: AbstractIntlMessages = { ...base }
  for (const [key, value] of Object.entries(override)) {
    const existing = merged[key]
    if (isMessageTree(existing) && isMessageTree(value)) {
      merged[key] = mergeMessageTrees(existing, value)
    } else {
      merged[key] = value
    }
  }
  return merged
}

function lookupMessage(tree: AbstractIntlMessages, ns: string, key: string): string | null {
  let cursor: unknown = tree
  for (const part of `${ns}.${key}`.split('.')) {
    if (!isMessageTree(cursor)) return null
    cursor = cursor[part]
  }
  return typeof cursor === 'string' && cursor.length > 0 ? cursor : null
}

const messagesByLocale = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    mergeMessageTrees(
      mergeMessageTrees(
        readMessageTree(join(MESSAGES_DIR, 'shared', `${locale}.json`)),
        readMessageTree(join(MESSAGES_DIR, 'web', `${locale}.json`)),
      ),
      {
        tagsview: {
          titles: readMessageTree(join(MESSAGES_DIR, 'web', 'tagsview-titles', `${locale}.json`)),
        },
      },
    ),
  ]),
) as Record<Locale, AbstractIntlMessages>

function labelOf(templateOrPath: string, locale: Locale): string | null {
  const sample = templateOrPath.includes('/[') ? samplePathOf(templateOrPath) : templateOrPath
  const spec = resolvePathLabelSpec(sample)
  if (!spec) return null
  return lookupMessage(messagesByLocale[locale], spec.ns, spec.key)
}

describe('顶栏标签栏全路由覆盖', () => {
  const templates = listPageTemplates(APP_DIR)
  const bodyTemplates = templates.filter((template) => !SHELL_EXEMPT_ROUTES.has(template))

  it('扫描到的路由数量非零(防止扫描路径写错导致空集假绿)', () => {
    expect(templates.length).toBeGreaterThan(500)
  })

  it('标签栏标题专用词片五语言键集一致且覆盖状态页（防止整本词库被并发覆盖后标签退回英文 slug）', () => {
    const keySets = LOCALES.map((locale) =>
      Object.keys(
        readMessageTree(join(MESSAGES_DIR, 'web', 'tagsview-titles', `${locale}.json`)),
      ).sort(),
    )
    expect(keySets[0]).toContain('systemStatus')
    for (const keys of keySets) {
      expect(keys.length).toBeGreaterThanOrEqual(100)
      expect(keys).toEqual(keySets[0])
    }
  })

  it('除 GlobalShell 显式豁免的 4 条纯嵌入路由外,所有路由都能解析到标签标题', () => {
    const missing: string[] = []
    for (const template of bodyTemplates) {
      const sample = samplePathOf(template)
      if (!resolvePathLabelSpec(sample)) {
        missing.push(template)
      }
    }
    expect(missing).toEqual([])
  })

  it('所有动态路由模板必须登记精确标签条目,禁止只靠静态父级前缀兜底', () => {
    const missing = bodyTemplates.filter(
      (template) => template.includes('[') && !hasPathLabelTemplate(template),
    )
    expect(missing).toEqual([])
  })

  it('所有正文路由的标签在五种语言下都有真实文案（无缺词、无裸键、无英文 slug 回退）', () => {
    const missing: string[] = []
    for (const template of bodyTemplates) {
      for (const locale of LOCALES) {
        if (!labelOf(template, locale)) missing.push(`${template} [${locale}]`)
      }
    }
    expect(missing).toEqual([])
  })

  it('英文界面标签不得出现中文汉字（动态详情不得再用硬编码中文绕过五语言词条）', () => {
    const cjk = /[\u4e00-\u9fff]/
    const bad: string[] = []
    for (const template of bodyTemplates) {
      const label = labelOf(template, 'en') ?? ''
      if (cjk.test(label)) bad.push(`${template} «${label}»`)
    }
    expect(bad).toEqual([])
  })

  it('所有正文路由的标签命名空间都在首屏词库切片内（含动态详情页的父级兜底与多语言路由）', () => {
    const missing: string[] = []
    for (const template of bodyTemplates) {
      const sample = samplePathOf(template)
      const spec = resolvePathLabelSpec(sample)
      if (!spec) continue
      for (const locale of LOCALES) {
        const sliced = sliceRouteMessages(sample, messagesByLocale[locale])
        if (!sliced || !lookupMessage(sliced.messages, spec.ns, spec.key)) {
          missing.push(`${template} [${locale}] ${spec.ns}.${spec.key}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('动态详情路由的标签在五种语言下都不得与任何静态父页面同名（如 /docs/[slug] 不得再显示「文档」）', () => {
    // 2026-12-28 五语言深度审计：此前只锁中文，英/日/韩下 /tags/[slug] 与 /knowledge-rag/[id]
    // 仍会退化成父级同名；现要求五种语言的动态标签全部可与父级区分。
    const sameAsParent: string[] = []
    for (const template of bodyTemplates) {
      if (!template.includes('[')) continue
      const parents = staticParentTemplatesOf(template)
      if (parents.length === 0) continue
      for (const locale of LOCALES) {
        const label = labelOf(template, locale)
        for (const parent of parents) {
          if (label && label === labelOf(parent, locale)) {
            sameAsParent.push(`${template} == ${parent} [${locale}] «${label}»`)
          }
        }
      }
    }
    expect(sameAsParent).toEqual([])
  })

  it('非镜像/别名页面在五种语言下都不得共用同一个标签（防止非中文界面同名串页，2026-12-28 全量审计永久守门）', () => {
    const LOCALE_PREFIX = /^\/(?:en|ja|ko|zh-TW|zh-CN)(?=\/|$)/
    // 允许同名的只有「同一页面的多语言镜像」与显式入口别名；其余一律视为串页。
    const ALIAS_TO_CANONICAL: Record<string, string> = {
      '/chat': '/',
      '/m/master': '/master',
    }
    const canonicalOf = (template: string) => {
      const stripped = template.replace(LOCALE_PREFIX, '') || '/'
      return ALIAS_TO_CANONICAL[stripped] ?? stripped
    }
    const collisions: string[] = []
    for (const locale of LOCALES) {
      const groups = new Map<string, string[]>()
      for (const template of bodyTemplates) {
        const label = labelOf(template, locale)
        if (!label) continue
        groups.set(label, [...(groups.get(label) ?? []), template])
      }
      for (const [label, routes] of groups) {
        if (routes.length < 2) continue
        if (new Set(routes.map(canonicalOf)).size > 1) {
          collisions.push(`[${locale}] ${label}: ${routes.join(', ')}`)
        }
      }
    }
    expect(collisions).toEqual([])
  })

  it('审计中语义错配与同名页面标签已按页面真实含义区分（2026-12-28 回归）', () => {
    expect(labelOf('/news/category/[id]', 'zh-CN')).toBe('资讯分类')
    expect(labelOf('/admin/news/categories', 'zh-CN')).toBe('资讯分类管理')
    expect(labelOf('/publish/analytics', 'zh-CN')).toBe('发布数据分析')
    expect(labelOf('/use-cases/data-analysis', 'zh-CN')).toBe('数据分析')
    expect(labelOf('/sso/auth', 'zh-CN')).toBe('授权登录')
    expect(labelOf('/sso/login', 'zh-CN')).toBe('统一登录')
    expect(labelOf('/sso/[provider]', 'zh-CN')).toBe('第三方登录跳转')
    expect(labelOf('/sso/redirect', 'zh-CN')).toBe('统一登录跳转')
  })

  it('文档中心详情与手册章节使用独立标签（/docs/[slug] 为「文档详情」，/docs/manual/faq 等不再全部叫「文档」）', () => {
    expect(hasPathLabelTemplate('/docs/[slug]')).toBe(true)
    expect(labelOf('/docs/demo', 'zh-CN')).toBe('文档详情')
    const docsRoot = labelOf('/docs', 'zh-CN')
    expect(docsRoot).toBe('文档')
    expect(labelOf('/docs/quickstart', 'zh-CN')).not.toBe(docsRoot)
    expect(labelOf('/docs/manual/faq', 'zh-CN')).not.toBe(docsRoot)
  })
})
