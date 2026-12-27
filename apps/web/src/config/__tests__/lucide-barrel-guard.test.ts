// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * lucide 桶优化失配判据的回归测试（2026-12-16 立）。
 *
 * 钉住三件事：① 从真实的 Next 16 桶优化告警文本能取出名字；② 普通包的导出
 * 错误（不含 __barrel_optimize__）不误伤；③ 去重保序。构建期硬闸
 * （next.config.ts → LucideBarrelGuard）和构建日志验收（check-next-build-integrity.mjs R5）
 * 都吃这一份正则，这里翻红即两边同时失效。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import {
  extractLucideBarrelLostNames,
  lucideBarrelGuardErrorMessage,
  lucideBarrelLostNameOf,
  unknownLucideBarrelLostNames,
} from '../lucide-barrel-guard'

const SAMPLE = (name: string) =>
  `Attempted import error: '${name}' is not exported from '__barrel_optimize__?names=${name}!=!lucide-react' (imported as '${name}').`

/** webpack 原始 warning.message 的形状（compilation.warnings 里，t18 构建实测原文）。 */
const RAW_SAMPLE = (name: string) =>
  `export '${name}' (imported as '${name}') was not found in '__barrel_optimize__?names=${name}!=!lucide-react' (module has no exports)`

describe('lucideBarrelLostNameOf', () => {
  it('从 Next 16 桶优化告警里取出图标名（Next 打印格式）', () => {
    expect(lucideBarrelLostNameOf(SAMPLE('ArrowUpDown'))).toBe('ArrowUpDown')
  })

  it('从 webpack 原始 warning 里取出图标名（compilation.warnings 原文）', () => {
    expect(lucideBarrelLostNameOf(RAW_SAMPLE('ArrowUpDown'))).toBe('ArrowUpDown')
    expect(
      lucideBarrelLostNameOf(`export 'Eye' was not found in '__barrel_optimize__?names=Eye!=!lucide-react'`),
    ).toBe('Eye')
  })

  it('不是桶优化告警（普通包的导出错误）返回 null，不误伤', () => {
    expect(lucideBarrelLostNameOf(`Attempted import error: 'Foo' is not exported from 'some-pkg'`)).toBeNull()
    expect(
      lucideBarrelLostNameOf(`export 'Foo' (imported as 'Foo') was not found in 'some-pkg' (module has no exports)`),
    ).toBeNull()
    expect(lucideBarrelLostNameOf('')).toBeNull()
  })
})

describe('extractLucideBarrelLostNames', () => {
  it('去重并保持首次出现顺序', () => {
    expect(
      extractLucideBarrelLostNames([SAMPLE('EyeOff'), SAMPLE('ListTree'), SAMPLE('EyeOff'), 'unrelated warning']),
    ).toEqual(['EyeOff', 'ListTree'])
  })

  it('非字符串输入不炸', () => {
    expect(extractLucideBarrelLostNames([null as unknown as string, undefined as unknown as string])).toEqual([])
  })

  it('基线里的已知黑洞名字都能被这条正则认出来（构建期闸与 R5 同口径）', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..')
    const baseline = JSON.parse(
      readFileSync(join(repoRoot, 'scripts', 'data', 'lucide-safe-icons-baseline.json'), 'utf8'),
    ) as { dangerousIcons: string[] }
    expect(baseline.dangerousIcons.length).toBeGreaterThan(0)
    for (const name of baseline.dangerousIcons) {
      expect(extractLucideBarrelLostNames([SAMPLE(name)])).toEqual([name])
      expect(extractLucideBarrelLostNames([RAW_SAMPLE(name)])).toEqual([name])
    }
  })
})

describe('unknownLucideBarrelLostNames（差值棘轮）', () => {
  it('全在已知名单内 ⇒ 空数组（构建通过）', () => {
    expect(unknownLucideBarrelLostNames(['Eye', 'Flame'], new Set(['Eye', 'Flame']))).toEqual([])
  })

  it('名单外的名字必须被点名（去重保序）', () => {
    expect(unknownLucideBarrelLostNames(['Eye', 'NewIcon', 'NewIcon'], new Set(['Eye']))).toEqual(['NewIcon'])
  })
})

describe('lucideBarrelGuardErrorMessage', () => {
  it('报错文案点名到具体图标并给出修法', () => {
    const msg = lucideBarrelGuardErrorMessage(['NewIcon'])
    expect(msg).toContain('NewIcon')
    expect(msg).toContain('lucide-safe.tsx')
  })
})