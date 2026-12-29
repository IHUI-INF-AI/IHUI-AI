// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Section（区域容器）接线契约的测试（2026-12-18 立，形状照 card-wiring.test.ts）。
 *
 * 这个文件钉五组不变量，各自挡一种**不会让 typecheck 红**的失效：
 *  ① spec 的平台纯度 —— section-spec 只允许 import 平台无关的 @ihui/design-tokens；
 *  ② spec 导出面 —— 两个几何档必须在位，防「下沉时漏项」被当成「本来就没有」；
 *  ③ 两端壳接线 —— **每个**导出常量都要被两端壳 import **且在正文中被消费**（造好没装车）；
 *  ④ **零描边承诺** —— 两端壳的正文不得出现任何 border / ring / outline 类。
 *     这是 Section 存在的唯一理由：区域容器在代码里有了载体之后，「区域画框」这件事
 *     应该在类型与源码两层都无处落脚。守门 R8 只能事后拦裸 div，本组判据是体系内的正面保证；
 *  ⑤ 区域语义在位 —— Web 必须是真实 `<section>` 且标题经 aria-labelledby 关联（地标语义），
 *     RN 必须把标题行委托给既有 SectionHeader（不另造第二份标题几何）。
 *
 * 判据一律实现为纯函数并配「本锁有牙」用例：把改坏的源码喂回同一把尺子必须红，
 * 否则锁只是装饰。
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import * as sectionSpec from '../section-spec'

/** 仓库根按 pnpm-workspace.yaml 往上找，不写死相对层数（同 card-wiring 的教训）。 */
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
  throw new Error('找不到仓库根(pnpm-workspace.yaml)⇒ 跨端接线对账无从取材')
}

const ROOT = repoRoot()

const SPEC_SRC = readFileSync(join(ROOT, 'packages/shared/src/ui/section-spec.ts'), 'utf8')
const WEB_SRC = readFileSync(join(ROOT, 'packages/ui-react/src/components/section.tsx'), 'utf8')
const RN_SRC = readFileSync(join(ROOT, 'packages/app/src/components/Section.tsx'), 'utf8')

const SPEC_SUBPATH = '@ihui/shared/ui/section-spec'

/** spec 的真实导出常量清单：现读模块，不在判据里抄第二份名字。 */
const SPEC_EXPORTS = Object.keys(sectionSpec)
  .filter((name) => /^[A-Z][A-Z0-9_]*$/.test(name))
  .sort()

const REQUIRED_EXPORTS = ['SECTION_GAP_PX', 'SECTION_RADIUS_TIER']

/** 剥注释但保留字符串内容（与 card-wiring 同名函数同形）。 */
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

/** ① spec 平台纯度：只允许平台无关的 @ihui/design-tokens。 */
function specPurityProblems(src: string): string[] {
  const code = stripComments(src)
  const out: string[] = []
  const sources = [...code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '')
  for (const s of sources) {
    if (s === '@ihui/design-tokens') continue
    out.push(`section-spec 出现 import ${s}(spec 只允许平台无关的 @ihui/design-tokens)`)
  }
  const requires = [...code.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1] ?? '')
  for (const s of requires) {
    if (s === '@ihui/design-tokens') continue
    out.push(`section-spec 出现 require(${s})(spec 只允许平台无关的 @ihui/design-tokens)`)
  }
  return out
}

/** ③ 壳接线：每个导出常量都要被 import，且在剥掉 import 语句之后的正文中被真实消费。 */
function specWiringProblems(src: string, side: string): string[] {
  const code = stripComments(src)
  const out: string[] = []
  const importRe = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${SPEC_SUBPATH}['"]`)
  const hit = code.match(importRe)
  if (!hit) {
    out.push(`${side} 壳未从 ${SPEC_SUBPATH} 引入 spec`)
    return out
  }
  const imported = (hit[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  for (const name of SPEC_EXPORTS) {
    if (!imported.includes(name)) out.push(`${side} 壳未引入 ${name}`)
  }
  for (const name of imported) {
    if (!SPEC_EXPORTS.includes(name)) out.push(`${side} 壳引入了 spec 里不存在的 ${name}`)
  }
  const body = code.replace(importRe, '')
  for (const name of imported) {
    if (!new RegExp(`\\b${name}\\b`).test(body)) {
      out.push(`${side} 壳 import 了 ${name} 但正文没有消费(造好没装车)`)
    }
  }
  return out
}

/**
 * ④ 零描边承诺：Section 两端壳的正文不得出现任何描边类或描边样式键。
 *
 * 判据只认「描边」这个词族，不误伤底色透明度（`bg-muted/40`）与圆角（`rounded-lg`）：
 *  - `border` / `border-*`（含 `borderWidth` / `borderColor` / `borderStyle` 的驼峰形态；
 *    **不含 `borderRadius`/`rounded-*`**——圆角是合法形状，不是描边，误判会把区域逼成方块）；
 *  - `ring-*` / `outline-*`（焦点环同属描边，区域不该自带）；
 *  - `line-<role>` 线型类（页面层的描边句柄，区域容器不该用）。
 */
function strokeFreeProblems(src: string, side: string): string[] {
  const code = stripComments(src)
  const out: string[] = []
  const patterns: Array<[RegExp, string]> = [
    [/\bborder(?:-[\w[\]]+)*\b/, 'border*'],
    [/\bborder(?:Width|Color|Style)\b/, 'borderWidth/Color/Style'],
    [/\bring(?:-[\w[\]]+)*\b/, 'ring-*'],
    [/\boutline(?:-[\w[\]]+)*\b/, 'outline-*'],
    [/\b(?:border|ring|outline)-line-[\w-]+\b/, 'line-<role> 线型类'],
  ]
  for (const [re, label] of patterns) {
    if (re.test(code)) out.push(`${side} 壳出现描边 ${label}(Section 的立身之本是无框)`)
  }
  return out
}

/** ⑤ 区域语义在位：Web 真 `<section>` + aria-labelledby；RN 委托 SectionHeader。 */
function semanticsProblems(src: string, side: string): string[] {
  const code = stripComments(src)
  const out: string[] = []
  if (side === 'web') {
    if (!/<section\b/.test(code)) out.push('web 壳没有渲染真实 <section>(丢了地标语义)')
    if (!/aria-labelledby=\{/.test(code)) {
      out.push('web 壳没有把标题与 aria-labelledby 关联(读屏器无法播报区段名)')
    }
    if (/\buseId\b/.test(code)) {
      out.push('web 壳调了 useId ⇒ 会把整段子树拖成客户端组件(Card 同级应保持 server-safe)')
    }
    if (!/\bSectionHeader\b/.test(code)) out.push('web 壳缺 SectionHeader(标题行无处安放)')
  }
  if (side === 'RN') {
    if (!/import\s*\{\s*SectionHeader\s*\}\s*from\s*['"]\.\/SectionHeader['"]/.test(code)) {
      out.push('RN 壳没有委托既有 SectionHeader(另造了第二份标题几何)')
    }
    if (!/<SectionHeader\b/.test(code)) out.push('RN 壳渲染时没有用 SectionHeader')
  }
  return out
}

describe('① section-spec 的平台纯度', () => {
  it('现态:只 import 平台无关的 @ihui/design-tokens', () => {
    expect(specPurityProblems(SPEC_SRC)).toEqual([])
  })

  it('本锁有牙:spec 被污染进 react-native ⇒ 纯度判据必须红', () => {
    const dirty = `${SPEC_SRC}\nimport { View } from 'react-native'\n`
    expect(dirty).not.toBe(SPEC_SRC)
    expect(specPurityProblems(dirty).length).toBeGreaterThan(0)
  })
})

describe('② spec 导出面', () => {
  it('现态:两个几何档全部在位', () => {
    expect(SPEC_EXPORTS.length).toBeGreaterThan(0)
    for (const name of REQUIRED_EXPORTS) expect(SPEC_EXPORTS).toContain(name)
  })

  it('取值:间距 8、圆角档 lg(与 Card 同档)', () => {
    expect(sectionSpec.SECTION_GAP_PX).toBe(8)
    expect(sectionSpec.SECTION_RADIUS_TIER).toBe('lg')
  })
})

describe('③ 两端壳接线(每个导出常量都要 import 且真消费)', () => {
  it('现态:web 壳接走 spec 全部常量', () => {
    expect(specWiringProblems(WEB_SRC, 'web')).toEqual([])
  })

  it('现态:RN 壳接走 spec 全部常量', () => {
    expect(specWiringProblems(RN_SRC, 'RN')).toEqual([])
  })

  it('本锁有牙:web 壳把间距改回字面量 ⇒ 判据必须红', () => {
    const dirty = WEB_SRC.replace('GAP_CLASS[SECTION_GAP_PX]', "'gap-2'")
    expect(dirty).not.toBe(WEB_SRC)
    expect(specWiringProblems(dirty, 'web').length).toBeGreaterThan(0)
  })

  it('本锁有牙:RN 壳把圆角档改回字面量 ⇒ 判据必须红', () => {
    // RN 壳里档名出现两处:类型注解 `Record<typeof SECTION_RADIUS_TIER, number>` 与取值的
    // `RADIUS_PX[SECTION_RADIUS_TIER]`。真实「改回字面量」两处都会改掉;只改取值那一处,
    // 类型注解还会留下 `SECTION_RADIUS_TIER` 这个词,判据会误以为它仍被消费。
    const dirty = RN_SRC.replace('typeof SECTION_RADIUS_TIER', "'lg'").replace(
      'RADIUS_PX[SECTION_RADIUS_TIER]',
      'rnRadius.lg',
    )
    expect(dirty).not.toBe(RN_SRC)
    expect(specWiringProblems(dirty, 'RN').length).toBeGreaterThan(0)
  })
})

describe('④ 零描边承诺(Section 存在的唯一理由)', () => {
  it('现态:web 壳正文零描边', () => {
    expect(strokeFreeProblems(WEB_SRC, 'web')).toEqual([])
  })

  it('现态:RN 壳正文零描边', () => {
    expect(strokeFreeProblems(RN_SRC, 'RN')).toEqual([])
  })

  it('本锁有牙:给 web 壳加四边描边 ⇒ 判据必须红', () => {
    const dirty = WEB_SRC.replace(
      "'flex flex-col',",
      "'flex flex-col border border-line-container',",
    )
    expect(dirty).not.toBe(WEB_SRC)
    expect(strokeFreeProblems(dirty, 'web').length).toBeGreaterThan(0)
  })

  it('本锁有牙:给 RN 壳加 borderWidth ⇒ 判据必须红', () => {
    const dirty = RN_SRC.replace(
      '{ gap: SECTION_GAP_PX },',
      '{ gap: SECTION_GAP_PX, borderWidth: 1 },',
    )
    expect(dirty).not.toBe(RN_SRC)
    expect(strokeFreeProblems(dirty, 'RN').length).toBeGreaterThan(0)
  })

  it('不误伤:底色透明度与圆角不是描边', () => {
    expect(strokeFreeProblems("cn('bg-muted/40', 'rounded-lg', 'p-3')", 'probe')).toEqual([])
  })
})

describe('⑤ 区域语义在位', () => {
  it('现态:web 是真 <section> 且标题关联 aria-labelledby', () => {
    expect(semanticsProblems(WEB_SRC, 'web')).toEqual([])
  })

  it('现态:RN 委托既有 SectionHeader', () => {
    expect(semanticsProblems(RN_SRC, 'RN')).toEqual([])
  })

  it('本锁有牙:web 壳退回 <div> ⇒ 语义判据必须红', () => {
    const dirty = WEB_SRC.replace('<section', '<div').replace('</section>', '</div>')
    expect(dirty).not.toBe(WEB_SRC)
    expect(semanticsProblems(dirty, 'web').length).toBeGreaterThan(0)
  })

  it('本锁有牙:RN 壳不再用 SectionHeader ⇒ 语义判据必须红', () => {
    const dirty = RN_SRC.replace('<SectionHeader', '<View').replace(
      /\/>\s*:\s*null\}/,
      '/></View>}',
    )
    expect(dirty).not.toBe(RN_SRC)
    expect(semanticsProblems(dirty, 'RN').length).toBeGreaterThan(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
