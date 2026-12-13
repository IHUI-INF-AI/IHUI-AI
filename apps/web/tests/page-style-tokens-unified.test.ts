// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function walk(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) {
      if (['node_modules', '.next', 'tests', '__tests__'].includes(ent.name)) continue
      walk(p, out)
    } else if (/\.(tsx|ts)$/.test(ent.name)) {
      out.push(p)
    }
  }
  return out
}

describe('页面标题排版令牌统一守门（2026-12-13）', () => {
  it('globals.css 提供唯一的 page-title / page-subtitle 语义类', () => {
    const css = fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8')
    expect(css).toContain('.page-title')
    expect(css).toContain('.page-subtitle')
    expect(css).toContain('--text-display')
    expect(css).toContain('--text-body')
  })

  it('页面代码不得再散写标题/副标题的 Tailwind 长串', () => {
    const offenders: string[] = []
    for (const file of [...walk(path.join(root, 'app')), ...walk(path.join(root, 'src'))]) {
      const src = fs.readFileSync(file, 'utf8')
      if (
        src.includes('text-display font-bold tracking-tight') ||
        src.includes('mt-1 text-body text-muted-foreground')
      ) {
        offenders.push(path.relative(root, file).replaceAll('\\', '/'))
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })

  it('空态/表格/错误提示/区块标题只允许使用语义类，不得回写长串', () => {
    const css = fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8')
    for (const token of [
      '.empty-state',
      '.empty-state-center',
      '.empty-state-icon',
      '.table-shell',
      '.form-error',
      '.form-error-box',
      '.section-title',
      '.section-title-sm',
      '.page-heading',
      '.meta-text',
      '.body-muted',
      '.caption-muted',
      '.badge-muted',
      '.card-compact',
      '.card-surface',
    ]) {
      expect(css, token).toContain(token)
    }
    const banned = [
      'overflow-x-auto rounded-lg border',
      'px-4 py-10 text-center text-muted-foreground',
      'flex items-center justify-center py-8 text-muted-foreground',
      'mx-auto mb-2 h-8 w-8 opacity-40',
      'rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive',
      'rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive',
      'text-lg font-semibold',
      'text-body font-semibold',
      'text-heading font-bold tracking-tight min-[768px]:text-display',
      'text-label text-muted-foreground',
      'text-body text-muted-foreground',
      'text-size-caption text-muted-foreground',
      'text-size-badge text-muted-foreground',
      'rounded-lg border bg-card p-3',
      'rounded-lg border bg-card p-4',
    ]
    const offenders: string[] = []
    for (const file of [...walk(path.join(root, 'app')), ...walk(path.join(root, 'src'))]) {
      const src = fs.readFileSync(file, 'utf8')
      if (banned.some((s) => src.includes(s))) offenders.push(path.relative(root, file).replaceAll('\\', '/'))
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
