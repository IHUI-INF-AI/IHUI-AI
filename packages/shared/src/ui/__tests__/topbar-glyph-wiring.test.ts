// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶栏图标「单一真相源」守门（2026-12-18 李总「那还有没有写死的情况发生 全部一起彻底根治」）。
 *
 * 顶栏（PageShell.Header 与 RN NavBar 的 rightAction 插槽）里所有图标/加载态尺寸只认
 * `NAVBAR_ACTION_GLYPH_PX`（= ICON_SIZES['2xl'] 24dp）；返回键走 `backChevronGlyphPx()`。
 * 页面里再出现 `ICON_SIZES['4xl']`、`ICON_SIZES.md` 或裸数字，都会让顶栏重新长出一套本地尺寸。
 *
 * 判据一律源码级 readFileSync（与 navbar-wiring.test 同口径），并带反向自证：
 * 喂入旧写法必须报红，喂入合规写法必须放行。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { ICON_SIZES } from '@ihui/design-tokens'

import { NAVBAR_ACTION_GLYPH_PX } from '../navbar-spec'

function repoRoot(): string {
  let dir = fileURLToPath(new URL('.', import.meta.url))
  for (let up = 0; up < 12; up += 1) {
    try {
      readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8')
      return dir
    } catch {
      const parent = resolve(dir, '..')
      if (parent === dir) break
      dir = parent
    }
  }
  throw new Error('找不到仓库根(pnpm-workspace.yaml)⇒ 顶栏单一源对账无从取材')
}

const ROOT = repoRoot()
const SOURCE_ROOTS = ['apps/mobile-rn/src', 'packages/app/src'] as const
const ALLOWED_EXPR = 'NAVBAR_ACTION_GLYPH_PX'

function stripComments(src: string): string {
  let out = ''
  let mode: 'code' | 'line' | 'block' = 'code'
  let quote = ''
  for (let i = 0; i < src.length; i += 1) {
    const c = src.charAt(i)
    const n = src.charAt(i + 1)
    if (mode === 'code') {
      if (quote !== '') {
        out += c
        if (c === '\\') {
          out += n
          i += 1
        } else if (c === quote) {
          quote = ''
        }
        continue
      }
      if (c === '/' && n === '/') {
        mode = 'line'
        out += '  '
        i += 1
        continue
      }
      if (c === '/' && n === '*') {
        mode = 'block'
        out += '  '
        i += 1
        continue
      }
      if (c === "'" || c === '"' || c === '`') quote = c
      out += c
      continue
    }
    if (mode === 'line') {
      if (c === '\n') {
        mode = 'code'
        out += c
      } else {
        out += ' '
      }
      continue
    }
    if (c === '*' && n === '/') {
      mode = 'code'
      out += '  '
      i += 1
      continue
    }
    out += c === '\n' ? c : ' '
  }
  return out
}

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue
      walkTsx(full, out)
    } else if (entry.isFile() && entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) {
      out.push(full)
    }
  }
  return out
}

function sizeProblemsInBlock(block: string, label: string): string[] {
  const problems: string[] = []
  const lines = block.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? ''
    for (const match of line.matchAll(/size=\{([^}]*)\}/g)) {
      const expr = (match[1] ?? '').trim()
      // Avatar 是位图容器尺寸（不是图标墨迹），沿用它自己的 36dp 头像档。
      if (line.includes('<Avatar')) continue
      if (expr !== ALLOWED_EXPR) {
        problems.push(`${label}:${i + 1} 顶栏图标尺寸写死为 ${expr}，必须走 ${ALLOWED_EXPR}`)
      }
    }
  }
  return problems
}

/** 扫一个文件里全部 PageShell.Header 块：所有图标/加载尺寸必须是共享顶栏档。 */
export function pageShellHeaderProblems(src: string, label = 'fixture'): string[] {
  const code = stripComments(src)
  const problems: string[] = []
  let count = 0
  for (const match of code.matchAll(/<PageShell\.Header\b[^>]*>/g)) {
    const start = match.index ?? 0
    const end = code.indexOf('</PageShell.Header>', start)
    if (end < 0) {
      problems.push(`${label}: PageShell.Header 未找到闭合标签`)
      continue
    }
    count += 1
    const line = code.slice(0, start).split('\n').length
    const block = code.slice(start, end)
    if (/\bICON_SIZES\b/.test(block)) {
      problems.push(`${label}:${line} 顶栏出现页面本地 ICON_SIZES，必须走 ${ALLOWED_EXPR}`)
    }
    problems.push(...sizeProblemsInBlock(block, `${label}:${line}`))
  }
  if (count === 0) problems.push(`${label}: 未发现 PageShell.Header 块（取材面失效）`)
  return problems
}

/** 提取 `rightAction={` 之后配平的大括号内容（处理引号与转义）。 */
function extractRightActionBlocks(code: string): Array<{ start: number; body: string }> {
  const blocks: Array<{ start: number; body: string }> = []
  const anchor = 'rightAction={'
  let from = 0
  for (;;) {
    const hit = code.indexOf(anchor, from)
    if (hit < 0) break
    let i = hit + anchor.length
    let depth = 1
    let quote = ''
    for (; i < code.length; i += 1) {
      const c = code.charAt(i)
      if (quote !== '') {
        if (c === '\\') i += 1
        else if (c === quote) quote = ''
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
      } else if (c === '{') {
        depth += 1
      } else if (c === '}') {
        depth -= 1
        if (depth === 0) break
      }
    }
    if (depth !== 0) {
      blocks.push({ start: hit, body: '' })
    } else {
      blocks.push({ start: hit, body: code.slice(hit + anchor.length, i) })
    }
    from = i + 1
  }
  return blocks
}

/** 扫 RN NavBar 的 rightAction 插槽（ChatScreen/PlazaScreen 等原生页顶栏）。 */
export function navBarRightActionProblems(src: string, label = 'fixture'): string[] {
  const code = stripComments(src)
  const problems: string[] = []
  for (const block of extractRightActionBlocks(code)) {
    if (!block.body) {
      problems.push(`${label}: rightAction 大括号未配平`)
      continue
    }
    const line = code.slice(0, block.start).split('\n').length
    if (/\bICON_SIZES\b/.test(block.body)) {
      problems.push(`${label}:${line} NavBar 右槽出现页面本地 ICON_SIZES，必须走 ${ALLOWED_EXPR}`)
    }
    problems.push(...sizeProblemsInBlock(block.body, `${label}:${line}`))
  }
  return problems
}

function scanRepo(): { problems: string[]; headers: number; rightActions: number; files: number } {
  const files = SOURCE_ROOTS.flatMap((rel) => walkTsx(join(ROOT, rel)))
  const problems: string[] = []
  let headers = 0
  let rightActions = 0
  for (const file of files) {
    const rel = file.slice(ROOT.length + 1).replaceAll('\\', '/')
    const src = readFileSync(file, 'utf8')
    const code = stripComments(src)
    headers += [...code.matchAll(/<PageShell\.Header\b[^>]*>/g)].length
    rightActions += extractRightActionBlocks(code).length
    if (code.includes('<PageShell.Header')) problems.push(...pageShellHeaderProblems(src, rel))
    if (code.includes('rightAction={')) problems.push(...navBarRightActionProblems(src, rel))
  }
  return { problems, headers, rightActions, files: files.length }
}

describe('顶栏图标单一真相源（PageShell.Header + NavBar 右槽）', () => {
  const scan = scanRepo()

  it('扫描面非空：覆盖 RN 与共享层的顶栏/右槽文件', () => {
    expect(scan.files).toBeGreaterThan(100)
    // 2026-12-20 第164/165批已把大批页头迁到 PageShell 标准属性，剩余自定义头仍须保持非空扫描面。
    expect(scan.headers).toBeGreaterThan(20)
    expect(scan.rightActions).toBeGreaterThan(5)
  })

  it('顶栏所有图标尺寸统一走 NAVBAR_ACTION_GLYPH_PX，无写死旧档', () => {
    expect(scan.problems).toEqual([])
  })

  it('共享顶栏档就是 24dp 图标档（与 ICON_SIZES 2xl 同源）', () => {
    expect(NAVBAR_ACTION_GLYPH_PX).toBe(ICON_SIZES['2xl'])
    expect(NAVBAR_ACTION_GLYPH_PX).toBe(24)
  })

  it('旧 DOM NavBar 死副本也不再留 32dp 写死', () => {
    const dead = readFileSync(join(ROOT, 'packages/app/src/components/NavBar.tsx'), 'utf8')
    expect(dead).not.toContain("ICON_SIZES['4xl']")
    expect(dead).toContain('backChevronGlyphPx()')
  })

  it('反向自证：PageShell.Header 写死 4xl / md / 裸数字都会变红', () => {
    const dirty = `
      <PageShell.Header>
        <BackChevron />
        <Button size="regular"><Plus size={ICON_SIZES['4xl']} /></Button>
        <Loading size={ICON_SIZES.md} />
        <X size={36} />
      </PageShell.Header>`
    const problems = pageShellHeaderProblems(dirty, 'dirty-header')
    expect(problems.some((p) => p.includes("ICON_SIZES['4xl']") || p.includes('ICON_SIZES'))).toBe(
      true,
    )
    expect(problems.some((p) => p.includes('ICON_SIZES.md'))).toBe(true)
    expect(problems.some((p) => p.includes('36'))).toBe(true)
  })

  it('反向自证：NavBar 右槽写死尺寸会变红，合规写法放行', () => {
    const dirty = `
      <NavBar rightAction={
        <Button><Search size={ICON_SIZES['4xl']} /></Button>
      } />`
    const clean = `
      <NavBar rightAction={
        <Button><Search size={NAVBAR_ACTION_GLYPH_PX} /></Button>
      } />`
    const cleanHeader = `
      <PageShell.Header>
        <BackChevron />
        <Button size="regular"><Plus size={NAVBAR_ACTION_GLYPH_PX} /></Button>
        <Avatar size={36} />
      </PageShell.Header>`
    expect(navBarRightActionProblems(dirty, 'dirty-nav').length).toBeGreaterThan(0)
    expect(navBarRightActionProblems(clean, 'clean-nav')).toEqual([])
    expect(pageShellHeaderProblems(cleanHeader, 'clean-header')).toEqual([])
  })
})
