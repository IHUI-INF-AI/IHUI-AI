// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import { Activity, ChevronDown, ChevronRight, GitBranch, RefreshCw } from 'lucide-react-native'
import {
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  readableAgentName,
  stripInternalIds,
  type MasterRunStep,
  type MasterRunView,
  type MasterStatusTone,
} from '@ihui/shared'
import {
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

/**
 * 「我的任务」共享屏（2026-12-09 立）。
 *
 * 动机：总管的任务视图原先只有 Web 一份（`MasterMyTasksPanel` 1368 行，Tailwind + zustand），
 * RN 与小程序打开总管看不到任何"我派出去的事现在怎么样了"。这里把**看**的能力先上收：
 * 列表 + 状态语义色 + 阶段话术 + 按需展开步骤，全部走 `@ihui/shared` 的
 * `MasterRunView` 契约与 `masterStatusTone` 语义档，不引平台件。
 *
 * 操作（暂停/继续/补话）不进本屏：那是宿主的能力，由 `onSelectRun` 交回上层处理。
 * 这样 Web 端的精确控制面板可以原样保留，移动端也不会因为少按钮而出现死控件。
 */
export interface MasterTasksScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  runs: MasterRunView[]
  loading?: boolean
  error?: string | null
  /** 自定义空态说明；不传用默认文案。 */
  emptyHint?: string
  title?: string
  onRefresh?: () => void
  /** 点某条任务：宿主决定打开抽屉还是跳详情。不传则只做内联展开。 */
  onSelectRun?: (run: MasterRunView) => void
  /** 展开时才取步骤，避免首屏 N 次请求。 */
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  testID?: string
}

/** 状态语义色一律取主题 token:强调蓝走 brandAccent,成功/警告/危险走对应语义档,中性走文本层级。 */
function toneColor(tk: AppThemeTokens, tone: MasterStatusTone): string {
  switch (tone) {
    case 'active':
      return tk.brandAccent.deep
    case 'success':
      return tk.success.deepText
    case 'warn':
      return tk.warning.amberText
    case 'danger':
      return tk.danger.deepText
    case 'muted':
      return tk.text.tertiary
    case 'neutral':
    default:
      return tk.text.secondary
  }
}

/** 徽章浅底同样取 token 现成的浅色档,不再手写 rgba。 */
function toneBg(tk: AppThemeTokens, tone: MasterStatusTone): string {
  switch (tone) {
    case 'active':
      return tk.brandAccent.light
    case 'success':
      return tk.success.light
    case 'warn':
      return tk.warning.amberLight
    case 'danger':
      return tk.danger.light
    case 'muted':
    case 'neutral':
    default:
      return tk.surface.muted
  }
}

/** 相对时间：只在有值时才显示，避免"未知"占位把卡片撑乱。 */
function shortTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const diffMs = Date.now() - at.getTime()
  const min = Math.floor(diffMs / 60000)
  if (min < 1) return locale === 'zh' ? '刚刚' : 'just now'
  if (min < 60) return locale === 'zh' ? `${min} 分钟前` : `${min}m ago`
  const hour = Math.floor(min / 60)
  if (hour < 24) return locale === 'zh' ? `${hour} 小时前` : `${hour}h ago`
  const day = Math.floor(hour / 24)
  if (day < 30) return locale === 'zh' ? `${day} 天前` : `${day}d ago`
  return at.toLocaleDateString()
}

function fmtDuration(ms: number | undefined, locale: string): string {
  if (!ms || ms < 0) return ''
  if (ms < 1000) return locale === 'zh' ? `${ms} 毫秒` : `${ms}ms`
  const sec = Math.round(ms / 1000)
  if (sec < 60) return locale === 'zh' ? `${sec} 秒` : `${sec}s`
  const min = Math.floor(sec / 60)
  const rest = sec % 60
  return locale === 'zh' ? `${min} 分 ${rest} 秒` : `${min}m ${rest}s`
}

export function MasterTasksScreen({
  t,
  colorScheme,
  runs,
  loading = false,
  error = null,
  emptyHint,
  title,
  onRefresh,
  onSelectRun,
  onLoadSteps,
  testID,
}: MasterTasksScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [steps, setSteps] = useState<Record<string, MasterRunStep[]>>({})
  const [stepsLoading, setStepsLoading] = useState<string | null>(null)
  /** 相对时间只需要区分中英，取词表里有 locale 键就用它，缺省按中文。 */
  const locale = t('masterTasks.locale') === 'en' ? 'en' : 'zh'

  const sorted = useMemo(() => {
    const list = [...runs]
    list.sort((a, b) => {
      const activeA = isMasterRunActive(a.status) ? 1 : 0
      const activeB = isMasterRunActive(b.status) ? 1 : 0
      if (activeA !== activeB) return activeB - activeA
      const ta = new Date(a.createdAt ?? 0).getTime() || 0
      const tb = new Date(b.createdAt ?? 0).getTime() || 0
      return tb - ta
    })
    return list
  }, [runs])

  const toggle = useCallback(
    async (run: MasterRunView) => {
      if (expandedId === run.id) {
        setExpandedId(null)
        return
      }
      setExpandedId(run.id)
      if (!onLoadSteps || steps[run.id]) return
      setStepsLoading(run.id)
      try {
        const loaded = await onLoadSteps(run.id)
        setSteps((prev) => ({ ...prev, [run.id]: loaded }))
      } catch {
        setSteps((prev) => ({ ...prev, [run.id]: [] }))
      } finally {
        setStepsLoading(null)
      }
    },
    [expandedId, onLoadSteps, steps],
  )

  if (loading && runs.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ScreenSkeleton colorScheme={colorScheme} variant="list" count={4} />
      </View>
    )
  }

  if (error && runs.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ErrorState message={error} onRetry={onRefresh} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{title ?? t('masterTasks.title')}</Text>
        {onRefresh ? (
          <Pressable
            onPress={onRefresh}
            style={styles.headerAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterTasks.refresh')}
          >
            <RefreshCw size={14} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{t('masterTasks.refresh')}</Text>
          </Pressable>
        ) : null}
      </View>

      {sorted.length === 0 ? (
        <EmptyState
          glyph="◎"
          title={t('masterTasks.empty')}
          desc={emptyHint ?? t('masterTasks.emptyHint')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} style={styles.list}>
          {sorted.map((run) => {
            const tone = masterStatusTone(run.status)
            const expanded = expandedId === run.id
            const active = isMasterRunActive(run.status)
            const goal = stripInternalIds(run.goal || run.definitionName || '')
            const mine = steps[run.id] ?? []
            return (
              <Pressable
                key={run.id}
                onPress={() => (onSelectRun ? onSelectRun(run) : void toggle(run))}
                style={styles.card as ViewStyle}
                accessibilityRole="button"
              >
                <View style={styles.cardTop}>
                  <View style={[styles.badge, { backgroundColor: toneBg(tk, tone) }]}>
                    <View style={[styles.dot, { backgroundColor: toneColor(tk, tone) }]} />
                    <Text style={[styles.badgeText, { color: toneColor(tk, tone) }]}>
                      {masterStatusLabel(run.status)}
                    </Text>
                  </View>
                  {active ? (
                    <Activity size={13} color={toneColor(tk, tone)} style={styles.pulse} />
                  ) : null}
                  <Text style={styles.time}>{shortTime(run.createdAt, locale)}</Text>
                </View>

                <Text style={styles.goal} numberOfLines={expanded ? undefined : 3}>
                  {goal}
                </Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaItem}>
                    {readableAgentName(run.metadata?.leadAgent) || t('masterTasks.agentFallback')}
                  </Text>
                  {run.artifactCount > 0 ? (
                    <Text style={styles.metaItem}>
                      {t('masterTasks.artifacts', { count: run.artifactCount })}
                    </Text>
                  ) : null}
                  {run.metadata?.conversationTaskIndex != null ? (
                    <Text style={styles.metaItem}>
                      #{run.metadata.conversationTaskIndex}
                    </Text>
                  ) : null}
                </View>

                {run.errorMessage ? (
                  <Text style={styles.errorLine} numberOfLines={2}>
                    {stripInternalIds(run.errorMessage)}
                  </Text>
                ) : null}

                {expanded ? (
                  <View style={styles.steps}>
                    <View style={styles.stepsHead}>
                      <GitBranch size={12} color={tk.text.secondary} />
                      <Text style={styles.stepsTitle}>{t('masterTasks.steps')}</Text>
                    </View>
                    {stepsLoading === run.id ? (
                      <View style={styles.stepRow}>
                        <ActivityIndicator size="small" color={tk.text.secondary} />
                        <Text style={styles.stepText}>{t('masterTasks.loadingSteps')}</Text>
                      </View>
                    ) : mine.length === 0 ? (
                      <Text style={styles.stepEmpty}>{t('masterTasks.noSteps')}</Text>
                    ) : (
                      mine.slice(0, 24).map((step, idx) => (
                        <View key={`${run.id}-${idx}`} style={styles.stepRow}>
                          <ChevronRight size={12} color={tk.text.tertiary} />
                          <Text style={styles.stepText} numberOfLines={1}>
                            {readableAgentName(step.agent) || t('masterTasks.agentFallback')}
                          </Text>
                          {step.status ? (
                            <Text style={styles.stepStatus}>{masterStatusLabel(step.status)}</Text>
                          ) : null}
                          {step.durationMs ? (
                            <Text style={styles.stepDuration}>
                              {fmtDuration(step.durationMs, locale)}
                            </Text>
                          ) : null}
                        </View>
                      ))
                    )}
                  </View>
                ) : null}

                {onSelectRun ? (
                  <View style={styles.cardFoot}>
                    <Text style={styles.openHint}>{t('masterTasks.open')}</Text>
                    <ChevronRight size={13} color={tk.text.tertiary} />
                  </View>
                ) : (
                  <Pressable
                    onPress={() => void toggle(run)}
                    style={styles.expandBtn as ViewStyle}
                    accessibilityRole="button"
                  >
                    <ChevronDown
                      size={13}
                      color={tk.text.secondary}
                      style={expanded ? styles.rotated : undefined}
                    />
                    <Text style={styles.expandText}>
                      {expanded ? t('masterTasks.collapse') : t('masterTasks.expand')}
                    </Text>
                  </Pressable>
                )}
              </Pressable>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    headerAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    headerActionText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    list: { flex: 1 },
    listContent: { paddingHorizontal: rnSpacing.md, paddingBottom: rnSpacing.xl, gap: rnSpacing.sm },
    card: {
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    dot: { width: 6, height: 6, borderRadius: 3 },
    badgeText: { fontSize: rnType.badge.size, fontWeight: FONT_WEIGHTS.medium },
    pulse: { marginLeft: rnSpacing['2xs'] },
    time: { marginLeft: 'auto', fontSize: rnType.badge.size, color: tk.text.tertiary },
    goal: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    metaItem: { fontSize: rnType.caption.size, color: tk.text.tertiary },
    errorLine: { fontSize: rnType.caption.size, color: tk.danger.deepText },
    steps: {
      marginTop: rnSpacing.xs,
      paddingTop: rnSpacing.xs,
      borderTopWidth: 1,
      borderTopColor: tk.border.light,
      gap: rnSpacing['2xs'],
    },
    stepsHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    stepsTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    stepText: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    stepStatus: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    stepDuration: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    stepEmpty: { fontSize: rnType.caption.size, color: tk.text.tertiary },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: rnSpacing['2xs'],
      marginTop: rnSpacing['2xs'],
    },
    openHint: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    expandBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: rnSpacing['2xs'],
      marginTop: rnSpacing['2xs'],
    },
    expandText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    rotated: { transform: [{ rotate: '180deg' }] },
  })
}

export default MasterTasksScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
