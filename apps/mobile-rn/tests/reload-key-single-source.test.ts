// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 重试触发器单一出口(2026-12-13,第 34 笔)。
 *
 * 立因:RN 端 21 屏各写一份
 * `const [reloadKey, setReloadKey] = useState(0)` +
 * `const reload = () => setReloadKey((k) => k + 1)`,其中 18 屏逐字相同。
 * 这类样板不会立刻出错,但每加一屏就多一处跟着改的地方,且新手容易写成
 * `setReloadKey(reloadKey + 1)`(闭包读旧值,连点两次只算一次)。
 *
 * 守三条:
 *  A. 屏幕里不许再自建 reloadKey 状态(必须走 useReloadKey);
 *  B. 用到 reloadKey 的屏幕必须真的从共享 hook 取,不许别名绕开;
 *  C. hook 本体必须是函数式自增 + useCallback(引用稳定,可直接进依赖数组)。
 */

const SCREENS_DIR = join(__dirname, '../src/screens')
const HOOK_PATH = join(__dirname, '../../../packages/shared/src/hooks/use-reload-key.ts')

const screens = readdirSync(SCREENS_DIR)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ name: f, text: readFileSync(join(SCREENS_DIR, f), 'utf8') }))

describe('reloadKey 状态 — 屏幕不得自建', () => {
  it('没有 `[reloadKey, setReloadKey] = useState(0)` 这种自建形态', () => {
    const offenders = screens
      .filter((s) => /\[\s*reloadKey\s*,\s*setReloadKey\s*\]\s*=\s*useState/.test(s.text))
      .map((s) => s.name)
    expect(offenders).toEqual([])
  })

  it('没有 `const reload = () => setReloadKey(...)` 这种手写自增', () => {
    const offenders = screens
      .filter((s) => /const reload = \(\) => setReloadKey\(/.test(s.text))
      .map((s) => s.name)
    expect(offenders).toEqual([])
  })
})

describe('reloadKey 使用方 — 必须走共享 hook', () => {
  it('凡出现 reloadKey 的屏幕都从 use-reload-key 导入', () => {
    const missing = screens
      .filter((s) => /\breloadKey\b/.test(s.text))
      .filter((s) => !s.text.includes("from '@ihui/shared/hooks/use-reload-key'"))
      .map((s) => s.name)
    expect(missing).toEqual([])
  })

  it('已接入的屏幕用解构形态取 reloadKey 与 reload', () => {
    const hooked = screens.filter((s) => s.text.includes('useReloadKey()'))
    expect(hooked.length).toBeGreaterThanOrEqual(20)
    for (const s of hooked) {
      expect(s.text, s.name).toMatch(/const \{ reloadKey, reload \} = useReloadKey\(\)/)
    }
  })
})

describe('useReloadKey 本体 — 函数式自增 + 引用稳定', () => {
  const source = readFileSync(HOOK_PATH, 'utf8')

  it('自增走函数式更新(不读闭包里的旧值)', () => {
    expect(source).toMatch(/setReloadKey\(\(key\) => key \+ 1\)/)
    // 只认代码行:注释里举的反例(`setReloadKey(reloadKey + 1)`)不算违规
    const codeLines = source
      .split('\n')
      .filter((l) => !l.trimStart().startsWith('*') && !l.trimStart().startsWith('//'))
    expect(codeLines.some((l) => /setReloadKey\(reloadKey\s*\+/.test(l))).toBe(false)
  })

  it('reload 用 useCallback 包住,可以直接进依赖数组', () => {
    expect(source).toMatch(/React\.useCallback\(\(\) => setReloadKey/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
