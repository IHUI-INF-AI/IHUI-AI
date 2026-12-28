// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PageFrame 正文透明包装零水平留白回归锁(2026-12-16 第十三轮,李总「那得根治啊,不能再犯」)。
 *
 * 钉住守门 R11 的结构判据 scripts/lib/rn-page-wrapper-spacing.mjs:
 *   1. 排行榜 podiumRow 这类紧贴 PageShell 的透明前置容器自带 paddingHorizontal / padding 即红
 *      (真机前三甲卡片左右比列表窄 10dp 的根因,0b28aac34 修掉后由本条锁死);
 *   2. 透明容器逐层下钻,竖向滚动体/FlatList 渲染项、局部 renderX()、Fragment、三元里的包装都判;
 *   3. 有面色块(backgroundColor / cardSurface / cardSurfaceRaised)是合法内距边界,放行且不往下钻;
 *   4. 横向行容器只判自己、不钻子项(行内等宽卡片自己的内距不算叠层);
 *   5. NativeWind className 的 px-/p-/mx- 与样式表同判;主滚动体 contentContainerStyle 只判单边;
 *   6. 行内 spacing-role-exempt 豁免、PageShell.Header、absolute 浮层、独立屏(无 PageShell/PageFrame)不判;
 *   7. 样式表带 `as ViewStyle` / `satisfies` / 单行写法时同样识别(第十三轮补的两个漏网形态)。
 *
 * 判据只此一份:测试 import 源库,不复制任何规则。
 */
import { describe, expect, it } from 'vitest'

import { pageFrameWrapperSpacingViolations } from '../../../scripts/lib/rn-page-wrapper-spacing.mjs' // arch-exempt: 回归锁必须 import 守门同一份 R11 结构判据(§22c 单一真相源,测试面借用非生产依赖边);正解=策略表建"判据测试层"登记 until 2027-01-16

const v = (source: string) => pageFrameWrapperSpacingViolations(source)

describe('PageFrame 正文透明包装零水平留白(R11 结构判据)', () => {
  it('排行榜前置 podiumRow 自带 paddingHorizontal 判红(真机前三甲错位根因)', () => {
    const src = `
      <PageShell header={<PageShell.Header><Text>排行榜</Text></PageShell.Header>}>
        <View style={styles.podiumRow}>
          <View style={styles.podiumCard} />
        </View>
        <FlatList data={rows} renderItem={renderRow} />
      </PageShell>
      const styles = StyleSheet.create({
        podiumRow: { flexDirection: 'row', paddingHorizontal: rnSpacing['sm-loose'] },
        podiumCard: { paddingHorizontal: rnSpacing.md },
      })
    `
    const hits = v(src)
    expect(hits).toHaveLength(1)
    expect(hits[0].tag).toBe('View')
    expect(hits[0].detail).toContain('paddingHorizontal(podiumRow)')
  })

  it('透明的多层包装逐层下钻,内层带水平内距也拦住', () => {
    const src = `
      <PageShell>
        <ScrollView>
          <View style={styles.outer}>
            <View style={styles.inner}><Text>正文</Text></View>
          </View>
        </ScrollView>
      </PageShell>
      const styles = StyleSheet.create({
        outer: { gap: rnSpacing.sm },
        inner: { paddingHorizontal: rnSpacing.lg },
      })
    `
    expect(v(src)).toHaveLength(1)
  })

  it('padding 简写与 marginHorizontal 同判,0 与 margin auto 放行;连 pagePadX 也不许在包装上再给一份', () => {
    expect(
      v(`<PageShell><View style={styles.box}/></PageShell>
      const styles = StyleSheet.create({ box: { padding: rnSpacing.lg } })`),
    ).toHaveLength(1)
    expect(
      v(`<PageShell><View style={styles.box}/></PageShell>
      const styles = StyleSheet.create({ box: { marginHorizontal: rnSpacing.md } })`),
    ).toHaveLength(1)
    expect(
      v(`<PageShell><View style={styles.a}/><View style={styles.b}/><View style={styles.cpage}/></PageShell>
      const styles = StyleSheet.create({
        a: { paddingHorizontal: 0 },
        b: { marginHorizontal: 'auto' },
        cpage: { paddingHorizontal: rnSpacingFor.pagePadX },
      })`),
    ).toHaveLength(1)
  })

  it('有面色块(backgroundColor / cardSurface / cardSurfaceRaised)是合法边界,不判且不往下钻', () => {
    const bg = `<PageShell><View style={styles.card}><View style={styles.inner}/></View></PageShell>
      const styles = StyleSheet.create({
        card: { backgroundColor: tk.surface.card, paddingHorizontal: rnSpacing.md },
        inner: { paddingHorizontal: rnSpacing.lg },
      })`
    expect(v(bg)).toHaveLength(0)
    expect(
      v(`<PageShell><View style={styles.card}/></PageShell>
      const styles = StyleSheet.create({ card: { ...cardSurface(tk), paddingHorizontal: rnSpacing.md } })`),
    ).toHaveLength(0)
    expect(
      v(`<PageShell><View style={styles.card}/></PageShell>
      const styles = StyleSheet.create({ card: { ...cardSurfaceRaised(tokens, 'subtle'), paddingHorizontal: rnSpacing.md } })`),
    ).toHaveLength(0)
  })

  it('横向行只判自己不钻子项,子卡片自己的内距不算叠层', () => {
    const src = `
      <PageShell>
        <View style={styles.row}>
          <View style={styles.cell}><Text>1</Text></View>
          <View style={styles.cell}><Text>2</Text></View>
        </View>
      </PageShell>
      const styles = StyleSheet.create({
        row: { flexDirection: 'row', gap: rnSpacing.sm },
        cell: { flex: 1, paddingHorizontal: rnSpacing.md },
      })
    `
    expect(v(src)).toHaveLength(0)
  })

  it('FlatList 的 renderItem / ListHeaderComponent 返回的透明包装同样判', () => {
    const src = `
      <PageShell>
        <FlatList
          data={rows}
          renderItem={({ item }) => (
            <View style={styles.item}><Text>{item.name}</Text></View>
          )}
          ListHeaderComponent={<View style={styles.head}><Text>头</Text></View>}
        />
      </PageShell>
      const styles = StyleSheet.create({
        item: { paddingHorizontal: rnSpacing.md },
        head: { paddingHorizontal: rnSpacing.lg },
      })
    `
    expect(v(src)).toHaveLength(2)
  })

  it('局部 renderX() 与 JSX 变量里的透明包装也沿真实渲染结果判', () => {
    const src = `
      <PageShell>
        {renderSearch()}
        {extra}
      </PageShell>
      const renderSearch = () => <View style={styles.searchRow}><Text>搜</Text></View>
      const extra = <View style={styles.extra}><Text>补</Text></View>
      const styles = StyleSheet.create({
        searchRow: { paddingHorizontal: rnSpacing.md },
        extra: { paddingHorizontal: rnSpacing.sm },
      })
    `
    expect(v(src)).toHaveLength(2)
  })

  it('NativeWind className 的 px-/p-/mx- 与样式表同判', () => {
    const src = `
      <PageShell>
        <View className="flex-row items-center px-4"><Text>x</Text></View>
        <View className="bg-card p-4"><Text>卡</Text></View>
      </PageShell>
    `
    expect(v(src)).toHaveLength(1)
  })

  it('主滚动体 contentContainerStyle 只判单边(通用 padding 由 PageFrame 覆盖),嵌套滚动体全判', () => {
    const main = `<PageShell>
        <ScrollView contentContainerStyle={{ paddingVertical: rnSpacing.md, paddingHorizontal: rnSpacing.lg }} />
      </PageShell>`
    expect(v(main)).toHaveLength(0)
    const nested = `<PageShell>
        <ScrollView>
          <ScrollView contentContainerStyle={{ paddingHorizontal: rnSpacing.md }} />
        </ScrollView>
      </PageShell>`
    expect(v(nested)).toHaveLength(1)
  })

  it('样式表带 as ViewStyle / satisfies / 单行写法照样识别', () => {
    const asStyle = `
      <PageShell><View style={styles.section}/></PageShell>
      const styles = StyleSheet.create({
        section: { padding: rnSpacingFor.cardPad },
      } as Record<string, ViewStyle>)
    `
    expect(v(asStyle)).toHaveLength(1)
    const satisfiesStyle = `
      <PageShell><View style={styles.banner}/></PageShell>
      const styles = StyleSheet.create({
        banner: { paddingHorizontal: rnSpacing.lg, paddingTop: rnSpacing.sm },
      } satisfies Record<string, ViewStyle>)
    `
    expect(v(satisfiesStyle)).toHaveLength(1)
  })

  it('行内豁免、页头区、absolute 浮层、独立屏不判', () => {
    const exempt = `<PageShell><View style={styles.box}/></PageShell>
      const styles = StyleSheet.create({ box: { paddingHorizontal: rnSpacing.md } }) // spacing-role-exempt: 输入框凹槽`
    expect(v(exempt)).toHaveLength(0)
    const header = `<PageShell>
        <PageShell.Header><View style={styles.tabRow}/></PageShell.Header>
        <FlatList />
      </PageShell>
      const styles = StyleSheet.create({ tabRow: { paddingHorizontal: rnSpacing.lg } })`
    expect(v(header)).toHaveLength(0)
    const absolute = `<PageShell>
        <View style={styles.overlay}><Text>toast</Text></View>
      </PageShell>
      const styles = StyleSheet.create({ overlay: { position: 'absolute', paddingHorizontal: rnSpacing.md } })`
    expect(v(absolute)).toHaveLength(0)
    const standalone = `export function Screen() { return <View style={styles.box}><Text>x</Text></View> }
      const styles = StyleSheet.create({ box: { paddingHorizontal: rnSpacing.md } })`
    expect(v(standalone)).toHaveLength(0)
  })

  it('独立样式模块(*-styles.ts 的 createXxxStyles)里的水平留白同样判红,同页无关样式模块同名键不冒充', () => {
    const screen = `<PageShell><View style={styles.hero}/></PageShell>
      import { createXStyles } from './x-styles'
      import { PALETTE } from './palette-styles'
      const styles = useMemo(() => createXStyles(tk), [tk])
    `
    const hit = pageFrameWrapperSpacingViolations(screen, {
      resolveSource: (spec: string) =>
        spec === './x-styles'
          ? 'export const createXStyles = () => StyleSheet.create({ hero: { paddingHorizontal: rnSpacing.md } })'
          : 'export const PALETTE = {}\nexport const createPaletteStyles = () => StyleSheet.create({ hero: { paddingHorizontal: rnSpacing.lg } })',
    })
    expect(hit).toHaveLength(1)
    const clean = pageFrameWrapperSpacingViolations(screen, {
      resolveSource: (spec: string) =>
        spec === './x-styles'
          ? 'export const createXStyles = () => StyleSheet.create({ hero: { paddingVertical: rnSpacing.md } })'
          : 'export const PALETTE = {}\nexport const createPaletteStyles = () => StyleSheet.create({ hero: { paddingHorizontal: rnSpacing.lg } })',
    })
    expect(clean).toHaveLength(0)
  })
})
