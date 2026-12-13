// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const appRoot = path.join(root, 'app')
const commonRoot = path.join(root, 'src/components/common')
const adminRoot = path.join(root, 'src/components/admin')

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walkTsx(p, out)
    else if (ent.name.endsWith('.tsx')) out.push(p)
  }
  return out
}

describe('业务页面外壳统一守门（2026-12-13）', () => {
  it('PageShell 是唯一带返回键的业务页壳', () => {
    const src = fs.readFileSync(path.join(commonRoot, 'PageShell.tsx'), 'utf8')
    expect(src).toContain("from './PageContainer'")
    expect(src).toContain("from './BackButton'")
    expect(src).toContain('<PageContainer')
    expect(src).toContain('<BackButton fallbackHref={backFallbackHref} />')
    expect(src).toContain('adminSurface')
    expect(src).toContain('space-y-4')
  })

  it('后台壳只复用 PageShell，不再自己渲染第二个返回键', () => {
    const src = fs.readFileSync(path.join(commonRoot, 'AdminPageContainer.tsx'), 'utf8')
    expect(src).toContain("from './PageShell'")
    expect(src).toContain('<PageShell adminSurface')
    expect(src).not.toContain('<BackButton')
    expect(src).not.toContain("from './PageContainer'")
  })

  it('app 下所有页面与页面客户端组件不得再手写 BackButton', () => {
    const offenders: string[] = []
    for (const file of walkTsx(appRoot)) {
      const src = fs.readFileSync(file, 'utf8')
      if (src.includes('<BackButton')) offenders.push(path.relative(root, file).replaceAll('\\', '/'))
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })

  it('后台共享面板不得再手写 BackButton', () => {
    const offenders: string[] = []
    for (const file of walkTsx(adminRoot)) {
      const src = fs.readFileSync(file, 'utf8')
      if (src.includes('<BackButton')) offenders.push(path.relative(root, file).replaceAll('\\', '/'))
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })

  it('接入 PageShell 的页面与客户端组件必须从公共出口导入，且覆盖数不得回退', () => {
    const offenders: string[] = []
    let count = 0
    for (const file of walkTsx(appRoot)) {
      const src = fs.readFileSync(file, 'utf8')
      if (!src.includes('<PageShell')) continue
      count++
      if (!src.includes("from '@/components/common'")) {
        offenders.push(path.relative(root, file).replaceAll('\\', '/'))
      }
    }
    expect(count, '接入 PageShell 的页面与客户端组件数不应回退').toBeGreaterThanOrEqual(237)
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
