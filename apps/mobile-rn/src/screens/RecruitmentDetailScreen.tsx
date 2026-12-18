// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RecruitmentDetailScreen — 原生招聘计划详情。
 *
 * Web `/recruitment/[id]` 只用 `GET /api/recruitment` 取一份计划并按 id 高亮；
 * App 内不再缺屏，原生渲染岗位职责、权益与数据指标。
 */

import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { Loading } from '@ihui/ui-native'
import { BrandHero, BackChevron, PageShell, ErrorState } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = { key: string; name: string; params?: { id?: string; title?: string } }

interface PlanItem {
  title: string
  detail: string
}

interface RecruitmentPlan {
  title: string
  subtitle: string
  description: string
  requirements: PlanItem[]
  benefits: PlanItem[]
  stats: Array<{ label: string; value: string }>
}

export function RecruitmentDetailScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [plan, setPlan] = useState<RecruitmentPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const highlight = Number(route.params?.id ?? -1)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const res = await fetchApi<RecruitmentPlan>('/api/recruitment')
        if (cancelled) return
        if (!res.success || !res.data) throw new Error(res.error ?? '招聘计划加载失败')
        setPlan(res.data)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : '招聘计划加载失败')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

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
            label={route.params?.title || plan?.title || '招聘详情'}
          />
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载计划…</Text>
        </View>
      ) : error ? (
        <ErrorState
          colorScheme={resolvedTheme}
          dense
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : !plan ? null : (
        <ScrollView contentContainerStyle={styles.body}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={route.params?.title || plan?.title || '招聘详情'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>{plan.title}</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>{plan.subtitle}</Text>
          <Text style={[styles.bodyText, { color: tk.text.secondary }]}>{plan.description}</Text>

          {plan.stats.length > 0 ? (
            <View style={styles.stats}>
              {plan.stats.map((item, index) => (
                <View
                  key={`${item.label}-${index}`}
                  style={[
                    styles.stat,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: index === highlight ? tk.brand.cta : tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: index === highlight ? tk.brand.ctaForeground : tk.text.primary,
                      ...rnType.heading,
                      fontWeight: FONT_WEIGHTS.bold,
                    }}
                  >
                    {item.value}
                  </Text>
                  <Text
                    style={{
                      color: index === highlight ? tk.brand.ctaForeground : tk.text.secondary,
                      ...rnType.label,
                    }}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {plan.requirements.length > 0 ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
                {t('recruitmentDetailPage.requirementsTitle')}
              </Text>
              {plan.requirements.map((item, index) => (
                <View
                  key={`req-${index}`}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.itemTitle, { color: tk.text.primary }]}>{item.title}</Text>
                  <Text style={[styles.bodyText, { color: tk.text.secondary }]}>{item.detail}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {plan.benefits.length > 0 ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>我们提供</Text>
              {plan.benefits.map((item, index) => (
                <View
                  key={`ben-${index}`}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.itemTitle, { color: tk.text.primary }]}>{item.title}</Text>
                  <Text style={[styles.bodyText, { color: tk.text.secondary }]}>{item.detail}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.xs },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  title: {
    fontSize: rnType.display.size,
    lineHeight: rnType.display.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.body.size },
  bodyText: { ...rnType.body },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.sm,
    marginVertical: rnSpacing.xs,
  },
  stat: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing.md,
    minWidth: 100,
    gap: rnSpacing['2xs'],
  },
  section: { gap: rnSpacing.sm, marginTop: rnSpacing.sm },
  sectionTitle: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing['md-loose'], gap: rnSpacing.xs },
  itemTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
