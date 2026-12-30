// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * RN 抽屉菜单几何回归锁(2026-12-30 三端同批对齐 Web 侧栏)
 *
 * Web 侧栏已收口为:所有菜单行 36px、行/分组/边界间距统一 4px、底栏边界 4px。
 * RN Drawer 此前仍保留旧 Web 的 12px 分组间距、2px 子项间距、28px「更多」行高、
 * 卡片底部 8px、滚动区尾部 64px 空白，导致移动端同一份菜单看起来疏密不一。
 * 本锁只读源码文本，钉住 Drawer.tsx 只保留一份 36/4 口径，防止旧间距常量回流。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const DRAWER_SRC = readFileSync(join(HERE, '..', 'src', 'components', 'Drawer.tsx'), 'utf8')

describe('RN 抽屉菜单几何:与 Web 侧栏统一 36dp 行高 + 4dp 间距', () => {
  it('① 唯一常量口径:行高 36、分组/边界间距 4dp，不再保留 12dp 分组间距或 28dp 更多行', () => {
    expect(DRAWER_SRC).toContain('const WEB_ROW_HEIGHT = 36')
    expect(DRAWER_SRC).toContain("const WEB_ROW_PAD_X = rnSpacing['sm-loose']")
    expect(DRAWER_SRC).toContain('const WEB_SECTION_GAP = rnSpacing.xs')
    expect(DRAWER_SRC).not.toContain('const WEB_SECTION_GAP = rnSpacing.md')
    expect(DRAWER_SRC).not.toContain('WEB_MORE_HEIGHT')
    expect(DRAWER_SRC).not.toContain('rnSpacingFor')
    expect(DRAWER_SRC).not.toContain('marginTop: rnSpacing.md')
    expect(DRAWER_SRC).not.toContain('marginBottom: rnSpacingFor.cardGap')
    expect(DRAWER_SRC).not.toContain('paddingVertical: rnSpacing.sm')
  })

  it('② 子项/分组/主行/自定义栏/自定义域全部用同一份 4dp gap', () => {
    expect(DRAWER_SRC).toContain(
      '<View style={{ paddingLeft: rnSpacing.xl, rowGap: rnSpacing.xs }}>',
    )
    expect(DRAWER_SRC).toContain('<View style={{ marginTop: WEB_SECTION_GAP }}>')
    expect(DRAWER_SRC).toContain(
      '<View style={{ rowGap: rnSpacing.xs, paddingLeft: rnSpacing.sm }}>',
    )
    expect(DRAWER_SRC).toContain('<View style={{ rowGap: WEB_SECTION_GAP }}>')
    expect(DRAWER_SRC).toContain(
      '<View style={{ paddingTop: WEB_SECTION_GAP, rowGap: WEB_SECTION_GAP }}>',
    )
    expect(DRAWER_SRC).toContain('key={section.domain} style={{ marginTop: WEB_SECTION_GAP }}')
    expect(DRAWER_SRC).toContain(
      '<View\n                          key={`route-${section.target.name}`}\n                          style={{ marginTop: WEB_SECTION_GAP }}\n                        >',
    )
  })

  it('③ 「更多」并入主菜单行几何：36dp 高 + 10dp 内边距，计数与箭头放右侧', () => {
    expect(DRAWER_SRC).toMatch(
      /<Tappable\s+onPress=\{toggleMore\}[\s\S]*?height: WEB_ROW_HEIGHT,\s*paddingHorizontal: WEB_ROW_PAD_X,/,
    )
    expect(DRAWER_SRC).not.toContain(
      'marginTop: rnSpacing.xs,\n                        paddingHorizontal: rnSpacing.sm,',
    )
    // 顺序：更多文案 → 数量 → 箭头（与 Web 同序）
    const moreBlock = DRAWER_SRC.slice(
      DRAWER_SRC.indexOf('onPress={toggleMore}'),
      DRAWER_SRC.indexOf('onPress={toggleMore}') + 2200,
    )
    expect(moreBlock.indexOf("{t('common.more')}")).toBeLessThan(moreBlock.indexOf('{moreCount}'))
    expect(moreBlock.indexOf('{moreCount}')).toBeLessThan(moreBlock.indexOf('moreExpanded ?'))
  })

  it('④ 底栏/滚动区边界只留 4dp，不再垫 64dp 空白或叠 8dp', () => {
    expect(DRAWER_SRC).toMatch(/drawerScrollContent:\s*\{[\s\S]*?paddingBottom: 0,/)
    const joinAt = DRAWER_SRC.indexOf('joinCommunityRow ?')
    const footerAt = DRAWER_SRC.indexOf('{isLoggedIn ? (', joinAt)
    const footerBlock = DRAWER_SRC.slice(joinAt, footerAt + 200)
    expect(footerBlock).toContain('className="shrink-0 px-2 pt-1"')
    expect(footerBlock).toContain('paddingTop: rnSpacing.xs,')
    expect(footerBlock).toContain('paddingBottom: rnSpacing.sm,')
    expect(footerBlock).not.toContain('className="shrink-0 px-2 pt-2"')
  })
})
