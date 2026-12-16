// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens, PageShell, TextField } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnControlHeight, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface PlanTask {
  task_id: string
  order: number
  title: string
  status: 'pending' | 'done' | 'blocked'
}

interface PlanDetail {
  plan_id: string
  goal: string
  status: string
  plan_md: string
  created_at: string
  version: number
}

interface PlanTasksResult {
  plan_id: string
  tasks: PlanTask[]
  summary: { total: number; done: number; blocked: number }
}

export function AgentPlanProgressScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [planId, setPlanId] = useState('')
  const [detail, setDetail] = useState<PlanDetail | null>(null)
  const [tasks, setTasks] = useState<PlanTasksResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    const id = planId.trim()
    if (!id) return
    setLoading(true)
    setError(false)
    setDetail(null)
    setTasks(null)
    try {
      const [d, t] = await Promise.all([
        fetchApi<PlanDetail>(`/api/agent-plan/${encodeURIComponent(id)}`),
        fetchApi<PlanTasksResult>(`/api/agent-plan/${encodeURIComponent(id)}/tasks`),
      ])
      if (!d.success || !t.success) throw new Error(d.error || t.error || 'load failed')
      setDetail(d.data)
      setTasks(t.data)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [planId])

  const done = tasks?.summary.done ?? 0
  const total = tasks?.summary.total ?? 0
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('planProgress.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View style={styles.searchRow}>
          <TextField
            value={planId}
            onChangeText={setPlanId}
            placeholder={t('planProgress.placeholder')}
            autoCapitalize="none"
            colorScheme={resolvedTheme}
            style={styles.input}
          />
          <Tappable
            accessibilityRole="button"
            onPress={() => void load()}
            style={[styles.loadButton, { backgroundColor: tk.brand.cta }]}
          >
            <Text style={[styles.loadText, { color: tk.brand.ctaForeground }]}>
              {t('planProgress.load')}
            </Text>
          </Tappable>
        </View>

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('planProgress.error')}</Text>
        ) : !detail ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('planProgress.empty')}</Text>
        ) : (
          <>
            <View
              style={[
                styles.card,
                { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
              ]}
            >
              <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={2}>
                {detail.goal}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('planProgress.status')}: {detail.status} · v{detail.version}
              </Text>
              {total > 0 ? (
                <View style={styles.progressBlock}>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {t('planProgress.progress')}: {done}/{total} ({pct}%)
                  </Text>
                  <View style={[styles.track, { backgroundColor: tk.surface.muted }]}>
                    <View
                      style={[styles.fill, { width: `${pct}%`, backgroundColor: tk.brand.cta }]}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
              {t('planProgress.tasks')}
            </Text>
            {tasks && tasks.tasks.length > 0 ? (
              tasks.tasks.map((task) => (
                <View
                  key={task.task_id}
                  style={[
                    styles.taskRow,
                    { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: task.status === 'done' ? tk.brand.cta : tk.stroke.strong },
                    ]}
                  />
                  <Text style={[styles.taskText, { color: tk.text.primary }]} numberOfLines={2}>
                    {task.title}
                  </Text>
                  <Text style={[styles.taskStatus, { color: tk.text.tertiary }]}>
                    {task.status}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.hint, { color: tk.text.secondary }]}>
                {t('planProgress.noTasks')}
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  searchRow: { flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' },
  input: { flex: 1 },
  loadButton: {
    height: rnControlHeight.regular,
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadText: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, fontWeight: FONT_WEIGHTS.semibold },
  hint: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, textAlign: 'center', paddingVertical: rnSpacing.xl },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  title: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, fontWeight: FONT_WEIGHTS.semibold },
  meta: { fontSize: rnType.caption.size },
  progressBlock: { gap: rnSpacing.xs, marginTop: rnSpacing.xs },
  track: { height: 6, borderRadius: rnRadiusFor.tiny, overflow: 'hidden' },
  fill: { height: 6 },
  sectionTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    marginTop: rnSpacing.sm,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    borderRadius: rnRadiusFor.popover,
    padding: rnSpacing.sm,
  },
  dot: { width: 8, height: 8, borderRadius: rnRadiusFor.tiny },
  taskText: { flex: 1, fontSize: rnType.bodySm.size },
  taskStatus: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
