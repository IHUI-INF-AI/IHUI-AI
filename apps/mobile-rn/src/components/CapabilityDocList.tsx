// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CapabilityDocList — 能力清单只读列表(两个能力文档屏共用)。
 *
 * 数据来自 `@ihui/shared` 的 `IHUI_CAPABILITY_DOCS` / `REA_CAPABILITY_DOCS`
 * (由 scripts/gen-capability-docs.mjs 从 Web 端唯一源派生),这里只做搜索 + 分类筛选 + 卡片呈现。
 */
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { CapabilityDocItem } from '@ihui/shared'
import { BrandHero, CategoryMenu, getTokens, SearchInput } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'

interface Props {
  colorScheme: 'light' | 'dark'
  items: CapabilityDocItem[]
  categoryLabel: Record<string, string>
  sourceLabel?: Record<string, string>
  lead: string
  /** 可选品牌主卡标题;提供时在列表顶部渲染统一 BrandHero */
  heroTitle?: string
}

const MATURITY_TONE: Record<string, 'success' | 'warning' | 'secondary'> = {
  A: 'success',
  B: 'warning',
  C: 'secondary',
}

export function CapabilityDocList({
  colorScheme,
  items,
  categoryLabel,
  sourceLabel,
  lead,
  heroTitle,
}: Props) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const [q, setQ] = useState('')
  const [category, setCategory] = useState<string>('all')

  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false
      if (!needle) return true
      return (
        item.name.toLowerCase().includes(needle) ||
        item.summary.toLowerCase().includes(needle) ||
        item.target.toLowerCase().includes(needle)
      )
    })
  }, [q, category, items])

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {heroTitle ? (
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={heroTitle}
          subtitle={lead}
          style={{ marginBottom: rnSpacing.sm }}
        />
      ) : null}
      {heroTitle ? null : <Text style={[styles.lead, { color: tk.text.secondary }]}>{lead}</Text>}

      <SearchInput
        colorScheme={colorScheme}
        value={q}
        onChangeText={setQ}
        placeholder="搜索名称 / 摘要 / 落位"
      />

      <CategoryMenu
        items={[
          { id: 'all', label: '全部分类' },
          ...categories.map((key) => ({ id: key, label: categoryLabel[key] ?? key })),
        ]}
        selectedId={category}
        onSelect={setCategory}
        colorScheme={colorScheme}
        testID="capability-doc-category"
      />

      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
        共 {filtered.length} / {items.length} 项
      </Text>

      {filtered.map((item) => {
        const tone = MATURITY_TONE[item.maturity] ?? 'secondary'
        const toneColor =
          tone === 'success'
            ? tk.success.deepText
            : tone === 'warning'
              ? tk.warning.amberText
              : tk.text.tertiary
        return (
          <View
            key={item.id}
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <View style={styles.headRow}>
              <Text
                style={{
                  color: tk.text.primary,
                  flex: 1,
                  fontSize: rnType.bodySm.size,
                  lineHeight: rnType.bodySm.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {item.name}
              </Text>
              <Text style={{ color: toneColor, fontSize: rnType.caption.size }}>
                {item.maturity}
              </Text>
            </View>
            <Text
              style={{
                color: tk.text.secondary,
                fontSize: rnType.caption.size,
                lineHeight: rnType.caption.lineHeight,
              }}
            >
              {item.summary}
            </Text>
            <Text selectable style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              落位:{item.target}
            </Text>
            {item.source && sourceLabel ? (
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                来源:{sourceLabel[item.source] ?? item.source}
              </Text>
            ) : null}
          </View>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing['2xs'], padding: rnSpacing.md },
  headRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
