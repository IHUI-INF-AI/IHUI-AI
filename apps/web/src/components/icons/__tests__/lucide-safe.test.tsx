// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 回归锁：13 个「桶优化黑洞」图标的内联实现不许悄悄失效。
// 事故背景见 ../lucide-safe.tsx 头部（生产 t13 上 /settings/appearance 每请求
// 抛 Element type is invalid，同页 lucide-list-tree 计数 0）。
//
// 这里钉四件事：
//   1. 导出集合与守门基线 dangerousIcons 完全一致 —— 新增图标只改一边会漂移；
//   2. 每个图标都渲染出 <svg class="lucide lucide-<kebab>"> —— 类名是页面定位图标的唯一依据；
//   3. kebab 与 lucide-react 上游 barrel 一致 —— 不能靠驼峰转连字符猜（AlertCircle 上游是
//      circle-alert 不是 alert-circle，纯变换会猜错，本测试第一次跑就抓到了）；
//   4. className 透传不覆盖 lucide 类名 —— 调用方大量写 className="h-4 w-4"。
import { cleanup, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import * as safeIcons from '../lucide-safe'

afterEach(cleanup)

const baseline = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../../../scripts/data/lucide-safe-icons-baseline.json'),
    'utf8',
  ),
) as { dangerousIcons: string[] }

/** lucide-react 的导出表：每行形如 export { default as X, default as Y } from './icons/<kebab>.mjs' */
const barrel = readFileSync(
  resolve(import.meta.dirname, '../../../../node_modules/lucide-react/dist/esm/lucide-react.mjs'),
  'utf8',
)

/** 反查某个导出名对应的图标 kebab（也就是 CSS 类名里 lucide- 后面那段） */
function upstreamKebabOf(name: string): string | null {
  const line = /^export \{([^}]*)\} from '\.\/icons\/([a-z0-9-]+)\.mjs';$/gm
  let m: RegExpExecArray | null
  while ((m = line.exec(barrel))) {
    const names = (m[1] ?? '').split(',').map((s) => s.trim().replace(/^default as /, ''))
    const kebab = m[2]
    if (names.includes(name) && kebab) return kebab
  }
  return null
}

const exported = Object.entries(safeIcons) as Array<
  [string, React.ComponentType<{ className?: string }>]
>

describe('lucide-safe 内联图标', () => {
  it('导出集合与守门基线 dangerousIcons 完全一致（两边不许漂移）', () => {
    expect(exported.map(([name]) => name).sort()).toEqual([...baseline.dangerousIcons].sort())
  })

  it('每个图标都渲染出 lucide lucide-<上游 kebab> 类名的 svg', () => {
    for (const [name, Icon] of exported) {
      const kebab = upstreamKebabOf(name)
      expect(kebab, `${name} 在 lucide-react 上游 barrel 里找不到，说明名字已失效`).not.toBeNull()

      const { container, unmount } = render(<Icon />)
      const svg = container.querySelector('svg')
      expect(svg, `${name} 没渲染出 svg`).not.toBeNull()
      expect(svg!.getAttribute('class'), `${name} 的类名与上游不一致（CSS 选择器会失效）`).toBe(
        `lucide lucide-${kebab}`,
      )
      // 空 svg 等于「图标不显示」，和 undefined 一样是事故
      expect(svg!.children.length, `${name} 没有任何图形节点`).toBeGreaterThan(0)
      unmount()
    }
  })

  it('className 透传，且不覆盖 lucide 类名', () => {
    const { container } = render(<safeIcons.ListTree className="h-4 w-4 shrink-0" />)
    expect(container.querySelector('svg')!.getAttribute('class')).toBe(
      'lucide lucide-list-tree h-4 w-4 shrink-0',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
