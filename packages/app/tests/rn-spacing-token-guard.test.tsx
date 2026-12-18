// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全量间距 token 判据回归锁(2026-12-16 第十四轮,李总「这种问题太多了 全部分析找出来 统一数值 统一管理」)。
 *
 * 钉住守门 scripts/lib/rn-spacing-token-guard.mjs 的 R12/R13/R14:
 *   1. R12:RN 三包生产代码间距属性只认 rnSpacing.* / rnSpacingFor.* / 0 / 动态值 / token 派生,
 *      裸数字、rpx(裸数)、局部写死间距常量、className 裸任意值(p-[3px])与历史 r-proxy 类(p-r40)一律判红;
 *   2. R13:共享规格/外观档案里的间距常量必须从 rnSpacing / rnSpacingFor 派生,排版字距 letterSpacing 不误判;
 *   3. R14:列表分隔器(含自闭合 <View style={...} />)高度统一走 rnSpacingFor.cardGap,聊天列表特例走 gap。
 *
 * 判据只此一份:测试 import 源库,不复制任何规则。
 */
import { describe, expect, it } from 'vitest'

import {
  rnSpacingTokenViolations,
  sharedSpacingSpecViolations,
  listSeparatorRoleViolations,
  cardGapRoleViolations,
} from '../../../scripts/lib/rn-spacing-token-guard.mjs' // arch-exempt: 回归锁必须 import 守门同一份 R12/R13/R14/R15 判据(§22c 单一真相源,测试面借用非生产依赖边);正解=策略表建"判据测试层"登记 until 2027-01-16

describe('全量间距 token 判据(R12/R13/R14/R15)', () => {
  it('R12 裸数字 / rpx(裸数) / 局部写死间距常量判红', () => {
    expect(rnSpacingTokenViolations('const s={ card: { padding: 12 } }')).toHaveLength(1)
    expect(rnSpacingTokenViolations('const s={ card: { paddingTop: rpx(32) } }')).toHaveLength(1)
    const local = rnSpacingTokenViolations(
      'const CARD_GAP = 12\nconst s={ list: { gap: CARD_GAP } }',
    )
    expect(local.length).toBeGreaterThan(0)
    expect(local.some((v: { prop: string }) => v.prop === 'CARD_GAP')).toBe(true)
  })

  it('R12 token 档位、语义角色、rpx(taroSpacing) 与派生表达式放行', () => {
    expect(
      rnSpacingTokenViolations(
        'const s={ card: { padding: rnSpacing.md, paddingTop: rnSpacingFor.cardPad + rnSpacing.xs, gap: rnSpacingFor.cardGap } }',
      ),
    ).toHaveLength(0)
    expect(
      rnSpacingTokenViolations('const s={ card: { padding: rpx(taroSpacing.md) } }'),
    ).toHaveLength(0)
  })

  it('R12 className 裸任意值 / 历史 r 刻度类 / 未映射数字键判红,标准档位类放行', () => {
    expect(
      rnSpacingTokenViolations('<View className="px-[16px] py-[4rpx]" />', 'a.tsx'),
    ).toHaveLength(1)
    expect(rnSpacingTokenViolations('<View className="p-r40" />', 'a.tsx')).toHaveLength(1)
    expect(rnSpacingTokenViolations('<View className="p-7" />', 'a.tsx')).toHaveLength(1)
    expect(rnSpacingTokenViolations('<View className="px-4 py-md gap-2" />', 'a.tsx')).toHaveLength(
      0,
    )
  })

  it('R12 行内 spacing-role-exempt 登记后豁免', () => {
    expect(
      rnSpacingTokenViolations('const s={ card: { gap: 2 } } // spacing-role-exempt: 发丝缝'),
    ).toHaveLength(0)
  })

  it('R13 共享规格间距常量写裸数字判红,走 rnSpacing 放行,letterSpacing 不误判', () => {
    expect(sharedSpacingSpecViolations('export const CARD_GAP_PX = 12')).toHaveLength(1)
    expect(
      sharedSpacingSpecViolations(
        'import { rnSpacing } from "@ihui/design-tokens"\nexport const CARD_GAP_PX = rnSpacing.md',
      ),
    ).toHaveLength(0)
    expect(sharedSpacingSpecViolations('export const TITLE_LETTER_SPACING_PX = 0.5')).toHaveLength(
      0,
    )
  })

  it('R14 列表分隔器自闭合节点高度走 cardGap 放行、写普通档位判红', () => {
    expect(
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />} />',
        'x.tsx',
      ),
    ).toHaveLength(0)
    expect(
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={() => <View style={{ height: rnSpacing.md }} />} />',
        'x.tsx',
      ),
    ).toHaveLength(1)
  })

  it('R14 列表分隔器引用样式表写普通档位判红,样式名解析到 cardGap 放行', () => {
    expect(
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={Separator} />\nconst Separator = () => <View style={styles.sep} />\nconst styles = { sep: { height: rnSpacing.md } }',
        'x.tsx',
      ),
    ).toHaveLength(1)
    expect(
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={Separator} />\nconst Separator = () => <View style={styles.sep} />\nconst styles = { sep: { height: rnSpacingFor.cardGap } }',
        'x.tsx',
      ),
    ).toHaveLength(0)
  })

  it('R15 卡片容器 gap 与卡片纵向 margin 必须走 cardGap,普通档位判红,cardGap 放行', () => {
    const badGap = `const styles = StyleSheet.create({ root: { gap: rnSpacing.sm }, a: { ...cardSurface(tk) }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`
    const goodGap = badGap.replace('gap: rnSpacing.sm', 'gap: rnSpacingFor.cardGap')
    expect(cardGapRoleViolations(badGap, 'x.tsx').length).toBeGreaterThan(0)
    expect(cardGapRoleViolations(goodGap, 'x.tsx')).toHaveLength(0)

    const badMargin = `const styles = StyleSheet.create({ root: {}, a: { ...cardSurface(tk), marginBottom: rnSpacing.sm }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`
    const goodMargin = badMargin.replace(
      'marginBottom: rnSpacing.sm',
      'marginBottom: rnSpacingFor.cardGap',
    )
    expect(cardGapRoleViolations(badMargin, 'x.tsx').length).toBeGreaterThan(0)
    expect(cardGapRoleViolations(goodMargin, 'x.tsx')).toHaveLength(0)
  })

  it('R15 容器 gap 与卡片 margin 叠加成双倍、内联卡片 margin 写普通档位判红', () => {
    const stacked = `const styles = StyleSheet.create({ root: { gap: rnSpacingFor.cardGap }, a: { ...cardSurface(tk), marginBottom: rnSpacingFor.cardGap }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`
    expect(
      cardGapRoleViolations(stacked, 'x.tsx').some((v: { detail: string }) =>
        v.detail.includes('相邻卡片间距'),
      ),
    ).toBe(true)
    expect(
      cardGapRoleViolations(
        '<View style={[cardSurface(tk), { marginBottom: rnSpacing.sm }]} />',
        'x.tsx',
      ).some((v: { detail: string }) => v.detail.includes('内联卡片样式')),
    ).toBe(true)
  })

  it('R15 横向行容器不误判,无分隔器 FlatList 卡片内容 gap 写普通档位判红、走 cardGap 放行', () => {
    const row = `const styles = StyleSheet.create({ root: { flexDirection: 'row', gap: rnSpacing.sm }, a: { ...cardSurface(tk) }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`
    expect(cardGapRoleViolations(row, 'x.tsx')).toHaveLength(0)

    const badList = `const styles = StyleSheet.create({ list: { gap: rnSpacing.sm }, card: { ...cardSurface(tk) } })
const X = () => <FlatList data={[]} contentContainerStyle={styles.list} renderItem={() => <View style={styles.card} />} />`
    const goodList = badList.replace('gap: rnSpacing.sm', 'gap: rnSpacingFor.cardGap')
    expect(
      cardGapRoleViolations(badList, 'x.tsx').some((v: { detail: string }) =>
        v.detail.includes('FlatList'),
      ),
    ).toBe(true)
    expect(cardGapRoleViolations(goodList, 'x.tsx')).toHaveLength(0)
  })

  it('R15 手写 surface.card 卡片样式也纳入卡片间距判据', () => {
    const bad = `const styles = StyleSheet.create({ card: { backgroundColor: tk.surface.card, borderRadius: rnRadiusFor.card, padding: rnSpacing.md, marginTop: rnSpacing.sm } })`
    const good = bad.replace('marginTop: rnSpacing.sm', 'marginTop: rnSpacingFor.cardGap')
    expect(cardGapRoleViolations(bad, 'x.tsx').length).toBeGreaterThan(0)
    expect(cardGapRoleViolations(good, 'x.tsx')).toHaveLength(0)
  })

  it('R15 手写白卡跨样式表 + 内联 surface.card 组合与 panel 圆角也识别,聊天气泡不误判', () => {
    const composite = `const styles = StyleSheet.create({ card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, marginBottom: rnSpacing.sm } })
const X = () => <View style={[styles.card, { backgroundColor: tk.surface.card }]} />`
    expect(
      cardGapRoleViolations(composite, 'x.tsx').some((v: { detail: string }) =>
        v.detail.includes('卡片样式'),
      ),
    ).toBe(true)
    const goodComposite = composite.replace(
      'marginBottom: rnSpacing.sm',
      'marginBottom: rnSpacingFor.cardGap',
    )
    expect(cardGapRoleViolations(goodComposite, 'x.tsx')).toHaveLength(0)

    const panelCard = `const styles = StyleSheet.create({ card: { backgroundColor: tk.surface.card, borderRadius: rnRadiusFor.panel, padding: rnSpacing.sm, marginBottom: rnSpacing.sm } })`
    expect(cardGapRoleViolations(panelCard, 'x.tsx').length).toBeGreaterThan(0)

    const chat = `const styles = StyleSheet.create({ list: { gap: rnSpacing.sm }, msg: { maxWidth: '85%', marginBottom: rnSpacing.sm, borderRadius: rnRadiusFor.panel, padding: rnSpacing['sm-loose'] }, msgMine: { alignSelf: 'flex-start', backgroundColor: tk.surface.card } })
const X = () => <FlatList data={[]} contentContainerStyle={styles.list} renderItem={() => <View style={[styles.msg, styles.msgMine]} />} />`
    expect(cardGapRoleViolations(chat, 'x.tsx')).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
