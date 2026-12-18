// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 技能市场归一化单一出口(第 22 笔收编)。
 *
 * 守的是什么:两个宿主壳曾经各自 hand-write 一份 `RawMarketEntry` + `toNumber/toText/
 * toTextArray/toEntry`(逐字相同,46 行 × 2)。这条口径是"Redis JSON 累积写入 ⇒ 全字段
 * 按 unknown 读、缺失即 0/空数组/空串",两处并存时改一处必漂,且漂了不会有任何报错 ——
 * 只会让某个字段静默变成 NaN 或空串。
 *
 * 反向断言:两屏都不许再出现 `interface RawMarketEntry`、`function toEntry`、
 * `function toText`、`function toNumber` 的定义,必须从 `lib/skill-market-mapper` 取。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { toEntry, toNumber } from '../src/lib/skill-market-mapper'

const SCREENS = ['src/screens/SkillMarketDetailScreen.tsx', 'src/screens/SkillMarketListScreen.tsx']

describe('skill-market 归一化单一出口', () => {
  it('两条宿主壳不再自造映射实现,统一从 lib/skill-market-mapper 取', () => {
    for (const rel of SCREENS) {
      const src = readFileSync(resolve(__dirname, '..', rel), 'utf8')
      expect(src, `${rel} 应 import lib/skill-market-mapper`).toContain(
        "from '../lib/skill-market-mapper'",
      )
      expect(src, `${rel} 不应再自造 RawMarketEntry`).not.toMatch(/^interface RawMarketEntry\s*\{/m)
      expect(src, `${rel} 不应再自造 toEntry`).not.toMatch(/^function toEntry\(/m)
      expect(src, `${rel} 不应再自造 toText/toTextArray/toNumber`).not.toMatch(
        /^function (toText|toTextArray|toNumber)\(/m,
      )
    }
  })

  it('缺字段的裸条目归一后不出现 NaN/undefined 形态', () => {
    const view = toEntry({})
    expect(view.name).toBe('')
    expect(view.tags).toEqual([])
    expect(view.installCount).toBe(0)
    expect(view.rating).toBe(0)
    expect(view.ratingCount).toBe(0)
    expect(view.updatedAt).toBeNull()
    for (const v of Object.values(view)) {
      expect(String(v)).not.toBe('NaN')
      expect(v).not.toBeUndefined()
    }
  })

  it('数组型 tags 只保留字符串项;数值型字符串按数字读', () => {
    const view = toEntry({
      name: 'skill-a',
      tags: ['x', 1, null, 'y'],
      installCount: '128',
      rating: '4.5',
    })
    expect(view.tags).toEqual(['x', 'y'])
    expect(view.installCount).toBe(128)
    expect(view.rating).toBe(4.5)
  })

  it('toNumber 对非有限值统一归一为 0', () => {
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber(null)).toBe(0)
    expect(toNumber('abc')).toBe(0)
    expect(toNumber(Infinity)).toBe(0)
    expect(toNumber('36')).toBe(36)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
