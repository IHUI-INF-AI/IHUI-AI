// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * isRecord 单一源判据(2026-12-13 立)。
 *
 * 背景:`isRecord` 在全仓曾被手写 116 份(git grep "function isRecord"),其中 RN 三根面内三份,
 * 且三份里漂出了语义差 —— AigcListScreen 那份只判 `typeof === 'object' && !== null`,
 * 没有排除数组,于是「数组」会被当成 record 通过守卫,随后 `r.foo` 得到 undefined 而不报错。
 * 这是"看起来做了防御、实际放行了不该放行的一类"。
 *
 * 本判据守两件事:
 *   ① 三根面里不许再出现手写 isRecord,统一从 `@ihui/shared/utils` 取;
 *   ② 共享实现取严格版语义(非 null 对象且非数组),三个边界钉死。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isRecord } from '../../../packages/shared/src/utils/record-guard'

const APP_SRC = resolve(__dirname, '../../../packages/app/src')
const RN_SRC = resolve(__dirname, '../src')
const UI_SRC = resolve(__dirname, '../../../packages/ui-native/src')

function collect(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue
      collect(p, acc)
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.|\.spec\./.test(name)) {
      acc.push(p)
    }
  }
  return acc
}

describe('isRecord 单一源', () => {
  it('AigcList / chat-ledger / interjection-capability 都不再自带实现,统一取共享出口', () => {
    const cases = [
      [RN_SRC, 'screens/AigcListScreen.tsx'],
      [RN_SRC, 'api/chat-ledger.ts'],
      [RN_SRC, 'utils/interjection-capability.ts'],
    ] as const
    for (const [root, rel] of cases) {
      const src = readFileSync(join(root, rel), 'utf8')
      expect(src, rel).not.toMatch(/function isRecord\s*[<(]/)
      // 走深路径而非 barrel:`@ihui/shared/utils` 在 vitest 里指向测试替身,深路径直连真实源码
      expect(src, rel).toContain("from '@ihui/shared/utils/record-guard'")
      expect(src, rel).toMatch(/\bisRecord\b/)
    }
  })

  it('三根面里除共享自身外不许再有手写 isRecord', () => {
    const offenders: string[] = []
    for (const dir of [RN_SRC, APP_SRC, UI_SRC]) {
      for (const file of collect(dir)) {
        const src = readFileSync(file, 'utf8')
        if (/function isRecord\s*[<(]/.test(src) || /const isRecord\s*=/.test(src)) {
          offenders.push(file.replace(/\\/g, '/').split('/src/').pop() ?? file)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('共享实现取严格版:非 null 对象、且不是数组', () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord({ a: 1 })).toBe(true)
    // 数组不算 record —— 这正是 AigcList 旧实现漏掉的那一条
    expect(isRecord([])).toBe(false)
    expect(isRecord([1, 2])).toBe(false)
    expect(isRecord(null)).toBe(false)
    expect(isRecord(undefined)).toBe(false)
    expect(isRecord('x')).toBe(false)
    expect(isRecord(0)).toBe(false)
    expect(isRecord(true)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
