// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 底栏玻璃的 Android 取样目标覆盖锁。
 *
 * expo-blur SDK 55+ 在 Android 上必须给 BlurView 一个 BlurTargetView ref,否则 TabBar
 * 会退到 0.88 磨砂实底 —— 同一个 App 里出现「有的屏是玻璃、有的屏是实底」正是 2026-12-04
 * 用户点名要消掉的半实底边界。这里从调用面静态扫一遍:任何屏幕只要渲染 <TabBar>,就必须
 * 同时传入 blurTarget,且文件里必须有 BlurTargetView。新增屏漏接会在单测里直接红。
 */
const ROOT = join(import.meta.dirname, '..')
const SCREENS = join(ROOT, 'src/screens')

type ScreenSource = { file: string; source: string }

function screenSources(): ScreenSource[] {
  return readdirSync(SCREENS)
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => ({ file, source: readFileSync(join(SCREENS, file), 'utf8') }))
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

describe('TabBar Android blur target coverage', () => {
  it('每个屏幕的 TabBar 都传入 blurTarget,且 ref 真挂在 BlurTargetView 上', () => {
    const offenders: string[] = []
    for (const { file, source } of screenSources()) {
      for (const tag of source.match(/<TabBar\b[\s\S]*?\/>/g) ?? []) {
        const ref = tag.match(/blurTarget=\{([^}]+)\}/)?.[1]
        if (!ref) {
          offenders.push(`${file}: 缺 blurTarget -> ${tag.replace(/\s+/g, ' ')}`)
          continue
        }
        const target = new RegExp(`<BlurTargetView[^>]*ref=\\{${escapeRegExp(ref)}\\}`)
        if (!target.test(source)) {
          offenders.push(`${file}: blurTarget={${ref}} 但同文件没有 <BlurTargetView ref={${ref}}> `)
        }
      }
    }
    expect(offenders, '以下 TabBar 没接 Android 取样目标,会退 0.88 实底').toEqual([])
  })

  it('每个使用 TabBar 的屏幕都包了 BlurTargetView', () => {
    const offenders = screenSources()
      .filter(({ source }) => /<TabBar\b/.test(source) && !source.includes('<BlurTargetView'))
      .map(({ file }) => file)
    expect(offenders, '以下屏幕渲染 TabBar 但没有 BlurTargetView,拿不到 Android 取样目标').toEqual(
      [],
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
