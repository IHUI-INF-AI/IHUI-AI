// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { SECTION_ALIASES, SECTIONS } from '../../screens/DeveloperConsoleScreen'

/**
 * 开发控制台的深链别名必须条条落到真实分节。
 *
 * 为什么需要：`developer/*` 在 linking 里是静态别名，不产生路由参数，屏幕只能从 URL 段
 * 自己映射回分节 key。2026-12-15 真机实测 `/developer/relay/subscriptions` 停在概览 ——
 * URL 段是 `relay/subscriptions`（斜杠），分节 key 是 `relay-subscriptions`（连字符）。
 * 这条用一个断言锁住：别名表里每一条都必须能落到 SECTIONS 的真实 key，缺一条就是一处死链。
 */

const GENERATED = join(__dirname, '..', '..', 'navigation', 'linking.screens.generated.ts')

/** 从生成的 linking 表里抠出 DeveloperConsole.alias（源文件是 TS 字面量，直接正则抓别名区段）。 */
function developerAliases(): string[] {
  const source = readFileSync(GENERATED, 'utf8')
  const start = source.indexOf('DeveloperConsole: {')
  expect(start).toBeGreaterThan(-1)
  const end = source.indexOf('}', start)
  expect(end).toBeGreaterThan(start)
  const block = source.slice(start, end)
  return [...block.matchAll(/'([^']+)'/g)]
    .map((m) => m[1] ?? '')
    .filter((part) => part.startsWith('developer/'))
    .map((part) => part.slice('developer/'.length))
}

function resolveSection(segment: string): string | null {
  const key = SECTION_ALIASES[segment] ?? segment
  return SECTIONS.some((item) => item.key === key) ? key : null
}

describe('DeveloperConsole 深链别名', () => {
  it('生成的 linking 别名表非空（防止正则抓空当绿）', () => {
    const aliases = developerAliases()
    expect(aliases.length).toBeGreaterThanOrEqual(14)
  })

  it('每一条 developer 深链别名都能落到真实分节', () => {
    const misses = developerAliases().filter((segment) => resolveSection(segment) === null)
    expect(misses).toEqual([])
  })

  it('relay/subscriptions 落到订阅方案（2026-12-15 真机复现的错页点）', () => {
    expect(resolveSection('relay/subscriptions')).toBe('relay-subscriptions')
  })

  it('别名表只指向真实存在的分节（防止拼错 key 静默失效）', () => {
    const keys = new Set(SECTIONS.map((item) => item.key))
    const ghosts = Object.entries(SECTION_ALIASES).filter(([, section]) => !keys.has(section))
    expect(ghosts).toEqual([])
  })

  it('sandbox 两条路径都能落到沙箱', () => {
    expect(resolveSection('sandbox')).toBe('sandbox')
    expect(SECTION_ALIASES.sandbox).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
