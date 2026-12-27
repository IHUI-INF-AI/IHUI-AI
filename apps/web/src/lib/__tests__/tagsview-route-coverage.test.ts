// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​‌​‌​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍​‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍​‌​‌​​​​‍‍‌​​‌​‌‌‌​‌‍‍​‌​‌‌‌​‍‌​‍‍‌​​‌​‌‌‌​‌‍‍‌‌​‌​‌‌​‍‍‌‌​‌​‌‌‌​‌‍‍‌‌​‌‌‌​​‍⁠

// @vitest-environment jsdom
/**
 * 顶栏标签栏全路由覆盖守门（2026-12-27 标签栏深度审计永久回归）。
 *
 * 两个根因都在线上真实发生过:
 * 1. 路由进入 GlobalShell 生成标签,但 path-labels 无规格 → 标签退化成英文 slug;
 * 2. 有规格但 route-ns-map.json 首屏切片不含标签命名空间,TagLabel 的 t.has 静默回退
 *    → 首次打开 /compare、/use-cases、/sso/*、/ranking 等约 100 条路由标签显示英文。
 *
 * 本测试直接扫 app/**\/page.tsx 全部路由与 route-ns-map.json 全部键,任何新增页面漏标签
 * 或漏切片都会立即红。
 */
import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolvePathDynamicLabel, resolvePathLabelSpec } from '../path-labels'
import routeNsMap from '../../i18n/route-ns-map.json'

// 与 GlobalShell AI_ENTRY_EXEMPT_PATHS 同口径:纯 iframe/画中画/悬浮窗,不渲染顶栏标签。
const SHELL_EXEMPT_ROUTES = new Set(['/login', '/browser-pip', '/company-float', '/master-float'])

function samplePathOf(template: string): string {
  if (template === '/') return '/'
  return template
    .replace(/\[\[\.\.\.[^\]]+\]\]/g, 'demo')
    .replace(/\[\.\.\.[^\]]+\]/g, 'demo')
    .replace(/\[[^/[\]]+\]/g, 'demo')
    .replace(/\*/g, 'demo')
}

function templatePathOf(template: string): string {
  return template
    .replace(/\[\[\.\.\.[^\]]+\]\]/g, '*')
    .replace(/\[\.\.\.[^\]]+\]/g, '*')
    .replace(/\[[^/[\]]+\]/g, '*')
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

describe('顶栏标签栏全路由覆盖', () => {
  const appDir = join(process.cwd(), 'app')
  const templates = listPageTemplates(appDir)

  it('扫描到的路由数量非零(防止扫描路径写错导致空集假绿)', () => {
    expect(templates.length).toBeGreaterThan(500)
  })

  it('除 GlobalShell 显式豁免的 4 条纯嵌入路由外,所有路由都能解析到标签标题', () => {
    const missing: string[] = []
    for (const template of templates) {
      if (SHELL_EXEMPT_ROUTES.has(template)) continue
      const sample = samplePathOf(template)
      if (!resolvePathLabelSpec(sample) && !resolvePathDynamicLabel(sample)) {
        missing.push(template)
      }
    }
    expect(missing).toEqual([])
  })

  it('route-ns-map.json 的首屏切片必须包含每条路由标签标题的命名空间', () => {
    const missing: Array<{ route: string; ns: string }> = []
    for (const [route, namespaces] of Object.entries(routeNsMap as Record<string, string[]>)) {
      const sample = samplePathOf(templatePathOf(route))
      if (SHELL_EXEMPT_ROUTES.has(sample)) continue
      const dynamicLabel = resolvePathDynamicLabel(sample)
      if (dynamicLabel) continue
      const spec = resolvePathLabelSpec(sample)
      if (!spec) continue
      if (!namespaces.includes(spec.ns)) missing.push({ route, ns: spec.ns })
    }
    expect(missing).toEqual([])
  })
})
