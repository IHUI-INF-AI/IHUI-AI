// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LearnTopicsScreen — 原生学习专题列表。
 *
 * 与 Web `/learn/topic` 同源：GET /api/topics（课程专题）与 GET /api/learn/topics
 * （付费专题），两段分区展示；原 TopicList 是社区话题，语义不同，故单独建屏。
 */

import { useCallback, useEffect, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading } from '@ihui/ui-native'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell, ErrorState } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface LessonTopic {
  id: string | number
  title: string
  description?: string | null
  learnNum?: number
  lessonIds?: string[]
}

interface PremiumTopic {
  id: string | number
  title: string
  description?: string | null
  price?: string | number
}

interface Item {
  type: '课程专题' | '付费专题'
  id: string
  title: string
  description: string
  meta: string
}

export function LearnTopicsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [lesson, premium] = await Promise.all([
        fetchApi<{ list?: LessonTopic[] }>('/api/topics'),
        fetchApi<{ list?: PremiumTopic[] }>('/api/learn/topics'),
      ])
      const mapped: Item[] = []
      for (const topic of lesson.success ? (lesson.data?.list ?? []) : []) {
        mapped.push({
          type: '课程专题',
          id: String(topic.id),
          title: topic.title,
          description: topic.description ?? '',
          meta: `${topic.lessonIds?.length ?? 0} 节课 · ${topic.learnNum ?? 0} 人学习`,
        })
      }
      for (const topic of premium.success ? (premium.data?.list ?? []) : []) {
        mapped.push({
          type: '付费专题',
          id: String(topic.id),
          title: topic.title,
          description: topic.description ?? '',
          meta: `¥${Number(topic.price ?? 0).toFixed(2)}`,
        })
      }
      if (!lesson.success && !premium.success)
        throw new Error(lesson.error || premium.error || '专题加载失败')
      setItems(mapped)
    } catch (e) {
      setError(e instanceof Error ? e.message : '专题加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const tk = tokens

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={t('learn.topic.title')}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>{t('learn.topic.title')}</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            课程专题与付费专题，同 Web 取数
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载学习专题…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => `${item.type}:${item.id}`}
          contentContainerStyle={styles.list}

          ListHeaderComponent={
            <BrandHero
              colorScheme={resolvedTheme}
              eyebrow="IHUI AI"
              title={t('learn.topic.title')}
              style={{ marginBottom: rnSpacing.sm }}
            />
          }
          ListEmptyComponent={
            error ? (
              <ErrorState
                colorScheme={resolvedTheme}
                dense
                message={error}
                onRetry={() => void load()}
              />
            ) : (
              <Text style={[styles.hint, { color: tk.text.secondary }]}>还没有学习专题</Text>
            )
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.subtle,
                },
              ]}
            >
              <View style={styles.row}>
                <Text style={[styles.name, { color: tk.text.primary }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={[styles.badge, { color: tk.text.secondary }]}>{item.type}</Text>
              </View>
              {item.description ? (
                <Text style={[styles.detail, { color: tk.text.secondary }]} numberOfLines={3}>
                  {item.description}
                </Text>
              ) : null}
              <Text style={[styles.detail, { color: tk.text.secondary }]}>{item.meta}</Text>
            </View>
          )}
        />
      )}
      <Button variant="ghost" size="sm" onPress={() => void load()}>
        刷新
      </Button>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  name: {
    flex: 1,
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  badge: { fontSize: rnType.caption.size },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingTop: rnSpacing['2xl'],
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
