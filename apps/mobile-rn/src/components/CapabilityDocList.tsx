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
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import type { CapabilityDocItem } from '@ihui/shared'
import { getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

interface Props {
  colorScheme: 'light' | 'dark'
  items: CapabilityDocItem[]
  categoryLabel: Record<string, string>
  sourceLabel?: Record<string, string>
  lead: string
}

const MATURITY_TONE: Record<string, 'success' | 'warning' | 'secondary'> = {
  A: 'success',
  B: 'warning',
  C: 'secondary',
}

export function CapabilityDocList({ colorScheme, items, categoryLabel, sourceLabel, lead }: Props) {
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
      <Text style={[styles.lead, { color: tk.text.secondary }]}>{lead}</Text>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="搜索名称 / 摘要 / 落位"
        placeholderTextColor={tk.text.tertiary}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.search, { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field, color: tk.text.primary }]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {(['all', ...categories] as const).map((key) => {
          const active = category === key
          return (
            <Tappable
              key={key}
              onPress={() => setCategory(key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? tk.brand.cta : tk.surface.muted,
                  borderColor: active ? tk.brand.cta : tk.stroke.default,
                },
              ]}
            >
              <Text style={{ color: active ? tk.brand.ctaForeground : tk.text.secondary, fontSize: rnType.caption.size }}>
                {key === 'all' ? '全部分类' : categoryLabel[key] ?? key}
              </Text>
            </Tappable>
          )
        })}
      </ScrollView>

      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
        共 {filtered.length} / {items.length} 项
      </Text>

      {filtered.map((item) => {
        const tone = MATURITY_TONE[item.maturity] ?? 'secondary'
        const toneColor = tone === 'success' ? tk.success.DEFAULT : tone === 'warning' ? tk.warning.DEFAULT : tk.text.tertiary
        return (
          <View key={item.id} style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }]}>
            <View style={styles.headRow}>
              <Text style={{ color: tk.text.primary, flex: 1, fontSize: rnType.bodySm.size, fontWeight: FONT_WEIGHTS.semibold }}>
                {item.name}
              </Text>
              <Text style={{ color: toneColor, fontSize: rnType.caption.size }}>{item.maturity}</Text>
            </View>
            <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size, lineHeight: 18 }}>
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
  body: { gap: rnSpacing.md, padding: rnSpacing.lg, paddingBottom: rnSpacing['4xl'] },
  lead: { fontSize: rnType.bodySm.size, lineHeight: 20 },
  search: { borderRadius: rnRadius.md, borderWidth: 1, fontSize: rnType.bodySm.size, paddingHorizontal: rnSpacing.sm, paddingVertical: rnSpacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: { borderRadius: rnRadiusFor.chip, borderWidth: 1, paddingHorizontal: rnSpacing.sm, paddingVertical: rnSpacing['2xs'] },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, gap: rnSpacing['2xs'], padding: rnSpacing.md },
  headRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
