// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { EmptyState, ErrorState, getTokens, PageShell, TextField } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { cardSurface, Button, ProgressBar } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'
import type { RootStackParamList } from '../navigation/RootNavigator'

interface RecentPlan {
  plan_id: string
  goal: string
  status: string
  done: number
  total: number
  at: string
}

const RECENT_KEY = 'agentPlan.recent.v1'

async function readRecentPlans(): Promise<RecentPlan[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY)
    const arr: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr
      .filter(
        (item): item is RecentPlan =>
          !!item &&
          typeof item === 'object' &&
          typeof (item as RecentPlan).plan_id === 'string' &&
          (item as RecentPlan).plan_id.length > 0,
      )
      .slice(0, 20)
  } catch {
    return []
  }
}

async function saveRecentPlan(entry: RecentPlan): Promise<RecentPlan[]> {
  const prev = await readRecentPlans()
  const next = [entry, ...prev.filter((p) => p.plan_id !== entry.plan_id)].slice(0, 20)
  try {
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* 忽略存储失败 */
  }
  return next
}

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
  const route = useRoute<RouteProp<RootStackParamList, 'AgentPlanProgress'>>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [planId, setPlanId] = useState('')
  const [recent, setRecent] = useState<RecentPlan[]>([])
  const [detail, setDetail] = useState<PlanDetail | null>(null)
  const [tasks, setTasks] = useState<PlanTasksResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const hydratedRef = useRef(false)

  const load = useCallback(
    async (rawId?: string) => {
      const id = (rawId ?? planId).trim()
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
        setRecent(
          await saveRecentPlan({
            plan_id: d.data.plan_id,
            goal: d.data.goal,
            status: d.data.status,
            done: t.data.summary.done,
            total: t.data.summary.total,
            at: new Date().toISOString(),
          }),
        )
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    },
    [planId],
  )

  // 进入页面先读「最近查看」；若带路由参数 planId 则直接加载
  useEffect(() => {
    if (hydratedRef.current) return
    hydratedRef.current = true
    void (async () => {
      setRecent(await readRecentPlans())
      const initial = route.params?.planId?.trim()
      if (initial) {
        setPlanId(initial)
        await load(initial)
      }
    })()
  }, [load, route.params?.planId])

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
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchRow}>
          <TextField
            value={planId}
            onChangeText={setPlanId}
            placeholder={t('planProgress.placeholder')}
            autoCapitalize="none"
            colorScheme={resolvedTheme}
            style={styles.input}
          />
          <Button variant="default" size="regular" onPress={() => void load()}>
            {t('planProgress.load')}
          </Button>
        </View>

        {!detail && recent.length > 0 ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={[styles.title, { color: tk.text.primary }]}>最近查看</Text>
            {recent.map((r) => (
              <Button
                key={r.plan_id}
                variant="tertiary"
                size="sm"
                onPress={() => {
                  setPlanId(r.plan_id)
                  void load(r.plan_id)
                }}
              >
                {`${r.goal || r.plan_id} · ${r.done}/${r.total}`}
              </Button>
            ))}
          </View>
        ) : null}

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <ErrorState
            dense
            message={t('planProgress.error')}
            onRetry={() => void load()}
            retryLabel={t('common.retry')}
            colorScheme={resolvedTheme}
          />
        ) : !detail ? (
          <EmptyState dense title={t('planProgress.empty')} colorScheme={resolvedTheme} />
        ) : (
          <>
            <View style={[styles.card, cardSurface(tk)]}>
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
                  <ProgressBar value={pct} />
                </View>
              ) : null}
            </View>

            <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
              {t('planProgress.tasks')}
            </Text>
            {tasks && tasks.tasks.length > 0 ? (
              tasks.tasks.map((task) => (
                <View key={task.task_id} style={[styles.taskRow, cardSurface(tk)]}>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          task.status === 'done' ? tk.brand.cta : tk.line.containerStrong,
                      },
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
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlign: 'center',
    paddingVertical: rnSpacing.xl,
  },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size },
  progressBlock: { gap: rnSpacing.xs, marginTop: rnSpacing.xs },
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
  dot: { width: rnSpacing.sm, height: rnSpacing.sm, borderRadius: rnRadiusFor.tiny },
  taskText: { flex: 1, fontSize: rnType.bodySm.size },
  taskStatus: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
