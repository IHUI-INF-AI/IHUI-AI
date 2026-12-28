// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * PressScale 单节点单 style 契约回归锁（2026-12-19 李总定规）。
 *
 * 立因：PressScale 曾是外层 Animated.View（containerStyle）+ 内层 Pressable（style）双层结构，
 * 「我的」页快捷宫格把 quickItem 传给 containerStyle，alignItems/gap 被外层单子容器吞掉，
 * 固定 64 的图标盒贴左、相对文字偏斜 10dp（4 字标签 20px、3 字 7px、2 字恰好为 0）。
 * 根治做法：组件只保留一个 AnimatedPressable 节点与唯一 style 入口（删除 containerStyle），
 * 全项目调用点禁止再出现双层写法。守门同源：scripts/check-rn-ui-single-source.mjs R48。
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PRESS_SCALE = readFileSync(resolve(ROOT, 'packages/ui-native/src/press-scale.tsx'), 'utf8')
const PROFILE_SCREEN = readFileSync(
  resolve(ROOT, 'apps/mobile-rn/src/screens/ProfileScreen.tsx'),
  'utf8',
)
const SCAN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) walkTsx(full, out)
    else if (/\.(tsx|jsx)$/.test(entry)) out.push(full)
  }
  return out
}

describe('PressScale 单节点单 style 契约', () => {
  it('组件只有一个 style 入口：单 AnimatedPressable 节点，无 containerStyle / 无外层 Animated.View 包 Pressable', () => {
    const code = stripComments(PRESS_SCALE)
    expect(code).not.toMatch(/\bcontainerStyle\b/)
    expect(code).toMatch(/Animated\.createAnimatedComponent\(Pressable\)/)
    expect(code).not.toMatch(/<Animated\.View\b/)
    expect(code).toMatch(/<AnimatedPressable\b/)
    expect(code).toMatch(/style=\{\[style,\s*\{\s*transform:\s*\[\{\s*scale\s*\}\]\s*\}\]/)
  })

  it('全项目所有 PressScale 调用点都禁止 containerStyle', () => {
    for (const root of SCAN_ROOTS) {
      for (const file of walkTsx(resolve(ROOT, root))) {
        const source = readFileSync(file, 'utf8')
        if (!/<PressScale\b/.test(source)) continue
        const tags = source.match(/<PressScale\b[\s\S]*?>/g) ?? []
        for (const tag of tags) expect(tag, file).not.toMatch(/\bcontainerStyle\b/)
      }
    }
  })

  it('我的页快捷宫格把布局与外观放在同一个 PressScale style 节点上', () => {
    expect(PROFILE_SCREEN).toMatch(
      /<PressScale\s+key=\{action\.key\}\s+style=\{\[styles\.quickItem, largeText && styles\.quickItemLarge\]\}/,
    )
    expect(PROFILE_SCREEN).toMatch(
      /<PressScale\s+style=\{\[styles\.quickAllRow, styles\.quickAllInner\]\}/,
    )
    const quickItem = PROFILE_SCREEN.match(/quickItem:\s*\{([\s\S]*?)\n  \},/)?.[1] ?? ''
    expect(quickItem).toMatch(/flexBasis:\s*'25%'/)
    expect(quickItem).toMatch(/alignItems:\s*'center'/)
    expect(quickItem).toMatch(/gap:\s*rnSpacing\[/)
    const quickItemLarge = PROFILE_SCREEN.match(/quickItemLarge:\s*\{([\s\S]*?)\n  \},/)?.[1] ?? ''
    expect(quickItemLarge).toMatch(/flexBasis:\s*'50%'/)
    const quickAllInner = PROFILE_SCREEN.match(/quickAllInner:\s*\{([\s\S]*?)\n  \},/)?.[1] ?? ''
    expect(quickAllInner).toMatch(/flexDirection:\s*'row'/)
    expect(quickAllInner).toMatch(/alignItems:\s*'center'/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
