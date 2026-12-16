// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CapabilityAppViewScreen — 原生能力应用详情。
 *
 * Web `/capability-apps/[id]` 由 `getCapabilityApp` 取定义并渲染；App 内用同一接口，
 * 原生渲染常用区块，不再缺屏也不把页面塞进 WebView。
 */

import { useEffect, useState } from 'react'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { cardSurfaceRaised, Loading, AppImage, Tappable } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getCapabilityApp } from '@ihui/api-client'
import { BackChevron, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = { key: string; name: string; params?: { appId?: string; title?: string } }

interface CapabilityBlock {
  kind: string
  text?: string
  title?: string
  code?: string
  src?: string
  alt?: string
  caption?: string
  label?: string
  value?: number
  max?: number
  items?: unknown
  columns?: unknown
  tabs?: unknown
  fields?: unknown
  [key: string]: unknown
}

interface CapabilityAppRecord {
  id: string
  title: string
  description?: string
  spec?: { blocks?: CapabilityBlock[] }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function itemsOf(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []
}

export function CapabilityAppViewScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const appId = route.params?.appId ?? ''
  const [app, setApp] = useState<CapabilityAppRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!appId) {
      setError('缺少应用标识')
      setLoading(false)
      return
    }
    let cancelled = false
    void getCapabilityApp(appId)
      .then((record) => {
        if (!cancelled) setApp(record as unknown as CapabilityAppRecord)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : '应用加载失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [appId])

  const tk = tokens
  const blocks = app?.spec?.blocks ?? []

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={app?.title || route.params?.title || '能力应用'}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>
            {app?.title || route.params?.title || '能力应用'}
          </Text>
          {app?.description ? (
            <Text style={[styles.subtitle, { color: tk.text.secondary }]}>{app.description}</Text>
          ) : null}
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载应用…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          {blocks.length === 0 ? (
            <Text style={[styles.hint, { color: tk.text.secondary }]}>这个应用还没有配置区块</Text>
          ) : (
            blocks.map((block, index) => renderBlock(block, index))
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function renderBlock(block: CapabilityBlock, index: number) {
  const key = `${block.kind}-${index}`
  const tk = tokens
  switch (block.kind) {
    case 'heading':
      return (
        <Text key={key} style={[styles.heading, { color: tk.text.primary }]}>
          {str(block.text)}
        </Text>
      )
    case 'text':
      return (
        <Text key={key} style={[styles.bodyText, { color: tk.text.secondary }]}>
          {str(block.text)}
        </Text>
      )
    case 'callout':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          {block.title ? (
            <Text style={[styles.itemTitle, { color: tk.text.primary }]}>{str(block.title)}</Text>
          ) : null}
          <Text style={[styles.bodyText, { color: tk.text.secondary }]}>{str(block.text)}</Text>
        </View>
      )
    case 'badge':
      return (
        <Text key={key} style={[styles.badge, { color: tk.text.secondary }]}>
          {str(block.text)}
        </Text>
      )
    case 'divider':
      // DSL 里的 divider 块渲染成留白:项目禁分割线(2026-12-14),用间距分组而不是画一条线
      return <View key={key} style={styles.divider} />
    case 'keyValue':
    case 'stat':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          {itemsOf(block.items).map((item, i) => (
            <View key={`${key}-${i}`} style={styles.row}>
              <Text style={[styles.rowKey, { color: tk.text.secondary }]}>{str(item.label)}</Text>
              <Text style={[styles.rowValue, { color: tk.text.primary }]}>{str(item.value)}</Text>
            </View>
          ))}
        </View>
      )
    case 'progress':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          <Text style={[styles.rowKey, { color: tk.text.secondary }]}>{str(block.label)}</Text>
          <View style={[styles.track, { backgroundColor: tk.surface.muted }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: tk.brand.cta,
                  width: `${Math.max(0, Math.min(100, ((block.value ?? 0) / (block.max ?? 100)) * 100))}%`,
                },
              ]}
            />
          </View>
        </View>
      )
    case 'list':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          {itemsOf(block.items).map((item, i) => (
            <Text key={`${key}-${i}`} style={[styles.bodyText, { color: tk.text.primary }]}>
              {`${block.ordered ? `${i + 1}. ` : '• '}${str(item) || str(item.label)}`}
            </Text>
          ))}
        </View>
      )
    case 'table':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          {itemsOf(block.rows).map((row, i) => (
            <View key={`${key}-${i}`} style={styles.row}>
              {Object.entries(row).map(([field, value]) => (
                <Text key={field} style={[styles.rowValue, { color: tk.text.primary }]}>
                  {str(value)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )
    case 'code':
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          <Text style={[styles.code, { color: tk.text.primary }]}>{str(block.code)}</Text>
        </View>
      )
    case 'image':
      return str(block.src) ? (
        <View key={key}>
          <AppImage source={{ uri: str(block.src) }} style={styles.image} resizeMode="cover" />
          {block.caption ? (
            <Text style={[styles.rowKey, { color: tk.text.secondary }]}>{str(block.caption)}</Text>
          ) : null}
        </View>
      ) : null
    case 'button':
      return (
        <Tappable key={key} style={[styles.button, { backgroundColor: tk.brand.cta }]}>
          <Text style={{ color: tk.brand.ctaForeground }}>{str(block.label, '继续')}</Text>
        </Tappable>
      )
    case 'tabs':
      return (
        <View key={key} style={styles.stack}>
          {itemsOf(block.tabs).map((tab, i) => (
            <View key={`${key}-${i}`} style={styles.stack}>
              <Text style={[styles.itemTitle, { color: tk.text.primary }]}>{str(tab.label)}</Text>
              {itemsOf(tab.blocks).map((child, j) => renderBlock(child as CapabilityBlock, j))}
            </View>
          ))}
        </View>
      )
    case 'columns':
      return (
        <View key={key} style={styles.stack}>
          {itemsOf(block.columns).map((column, i) => (
            <View key={`${key}-${i}`} style={styles.stack}>
              {str(column.label) ? (
                <Text style={[styles.itemTitle, { color: tk.text.primary }]}>
                  {str(column.label)}
                </Text>
              ) : null}
              {itemsOf(column.blocks).map((child, j) => renderBlock(child as CapabilityBlock, j))}
            </View>
          ))}
        </View>
      )
    default:
      return (
        <View key={key} style={[styles.card, cardSurfaceRaised(tk, 'subtle')]}>
          <Text style={[styles.bodyText, { color: tk.text.secondary }]}>
            暂不支持在 App 内渲染的区块：{block.kind}
          </Text>
        </View>
      )
  }
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  heading: {
    fontSize: rnType.heading.size,
    lineHeight: rnType.heading.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  bodyText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
  itemTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  badge: { fontSize: rnType.label.size },
  // 2026-12-14 收编:卡面(卡底 + 卡片圆角 + stroke.subtle 描边)由 cardSurfaceRaised 统一,
  // 7 处调用不再各自重复内联色值;这里只留内边距与间距。
  card: { padding: rnSpacing['md-loose'], gap: rnSpacing['xs-loose'] },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.md },
  rowKey: { fontSize: rnType.label.size },
  rowValue: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, flexShrink: 1 },
  // 装饰条:半径取轨道高一半(height 6 -> 3);细于 16px 的装饰条不参与真圆/胶囊判据
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  code: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  image: { width: '100%', height: 170, borderRadius: rnRadiusFor.card },
  button: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing['sm-loose'],
    alignSelf: 'flex-start',
  },
  stack: { gap: rnSpacing.sm },
  divider: { height: rnSpacing.md },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    lineHeight: rnType.body.lineHeight,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
