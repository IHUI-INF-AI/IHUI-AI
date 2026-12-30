// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 小程序左侧抽屉菜单几何回归锁(2026-12-30 三端同批对齐 Web/RN 侧栏)
 *
 * 左侧抽屉(side='left',首页专用)此前主菜单行 36px、标签项约 32px、两个列表都没 gap，
 * 和 Web/RN 统一后的 36px 行高 + 4px 行距不一致。本锁只读源码，钉住左侧菜单保持 36/4 口径，
 * 且不误改 side='bottom' 底部弹层的公共样式。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const DRAWER_SRC = readFileSync(
  join(HERE, '..', 'src', 'components', 'DrawerComponent.tsx'),
  'utf8',
)

describe('小程序左侧抽屉菜单几何:36px 行高 + 4px 间距', () => {
  it('① 主菜单列表统一 4px gap，底部只留 4px 边界', () => {
    expect(DRAWER_SRC).toContain("padding: 'var(--spacing-xs) var(--spacing-md-loose)',")
    expect(DRAWER_SRC).toContain("gap: 'var(--spacing-xs)'")
    expect(DRAWER_SRC).not.toContain(
      "padding: 'var(--spacing-xs) var(--spacing-md-loose) var(--spacing-sm)'",
    )
  })

  it('② 标签项与主菜单同高 36px、同 4px 列表间距，不再用纵向 padding 拼出约 32px 矮行', () => {
    expect(DRAWER_SRC).toContain("padding: '0 var(--spacing-md-loose)',")
    expect(DRAWER_SRC).toContain('minHeight: rpx(taroGeometry.tapBox),')
    expect(DRAWER_SRC).not.toContain("padding: 'var(--spacing-2xs) var(--spacing-md-loose)'")
    expect(DRAWER_SRC).toContain(
      '<View className="flex flex-col" style={{ gap: \'var(--spacing-xs)\' }}>',
    )
  })

  it('③ 历史标题与上方菜单只隔 4px，不再留 10px', () => {
    expect(DRAWER_SRC).toContain("padding: 'var(--spacing-xs) var(--spacing-md)'")
    expect(DRAWER_SRC).not.toContain(
      "padding: 'var(--spacing-sm-loose) var(--spacing-md) var(--spacing-xs-loose)'",
    )
  })
})
