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
  TextInput,
  View,
  type ViewStyle,
} from 'react-native'
import {
  Activity,
  ChevronDown,
  ChevronRight,
  GitBranchPlus,
  RefreshCw,
  Search,
} from 'lucide-react-native'
import {
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  readableAgentName,
  stripInternalIds,
  type MasterHierarchyView,
  type MasterRunStep,
  type MasterRunView,
  type MasterStatusTone,
} from '@ihui/shared'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { BackChevron } from '../../components/BackChevron'

/**
 * 「我的任务」共享屏（2026-12-09 立，同日扩容）。
 *
 * 动机：总管的任务视图原先只有 Web 一份（`MasterMyTasksPanel` 1368 行，Tailwind + zustand）；
 * RN 与小程序打开总管看不到任何"我派出去的事现在怎么样了"。这里把**看**的能力整块上收：
 * 统计徽章、搜索、五组分区、总管派发层级、步骤按需展开，全部由屏内自算，
 * 数据与回调由宿主注入，不引任何平台件（Web 侧经 react-native-web 承载）。
 *
 * 边界：
 * - 精确控制（暂停/继续/补话/重试）不进本屏，由 `onSelectRun` 交回宿主；
 * - 详情弹窗、清除记录确认、派单实况也不进屏，用 `onInspect` / `onClearHierarchy` 交回；
 * - 所有增强都是可选的：不传就不渲染，窄屏宿主可以只留列表。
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
  /** 页头返回键；导航栈 headerShown:false 时必须给，否则等于没有返回入口。 */
  onBack?: () => void
  /** 点某条任务：宿主决定打开抽屉还是跳详情。不传则只做内联展开。 */
  onSelectRun?: (run: MasterRunView) => void
  /** 展开时才取步骤，避免首屏 N 次请求。 */
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  /** 屏内搜索框；窄屏宿主可关。 */
  searchable?: boolean
  /** 顶部状态统计（默认开，列表为空时不显示）。 */
  showStats?: boolean
  /** 按状态五组分区；关掉则平铺。 */
  grouped?: boolean
  /** 总管派发层级：宿主取好父子与步骤后注入；不传不渲染。 */
  hierarchy?: MasterHierarchyView | null
  /** 清除这组任务记录；不传则层级区不出口子。 */
  onClearHierarchy?: () => void
  clearBusy?: boolean
  /** 打开任务详情；不传则卡片点按走 onSelectRun / 内联展开。 */
  onInspect?: (run: MasterRunView) => void
  /**
   * 急停/暂停（2026-12-09 补）：由宿主打 `/api/master/runs/{id}/pause|resume|stop`，
   * 成功后宿主负责刷新列表；屏内只管按钮与忙碌态，不自己发请求。
   * 不传则不渲染这组按钮 —— 窄屏宿主可以只保留看的能力。
   */
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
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

/** 徽章底一律取中性/语义档,不再使用已退役的浅蓝档。 */
function toneBg(tk: AppThemeTokens, tone: MasterStatusTone): string {
  switch (tone) {
    case 'active':
      return tk.surface.muted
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

const RUNNING = new Set(['queued', 'running', 'paused'])
const BLOCKED = 'blocked'
const ENDED_OTHER = new Set(['canceled', 'timeout'])

/** 任务标题：目标首行、截到 42 字，超出用省略号；短目标原样。 */
function taskTitle(goal: string, definitionName: string): string {
  const text = stripInternalIds(goal || definitionName || '').trim()
  const firstLine = text.split(/\r?\n/)[0] ?? ''
  if (firstLine.length <= 42) return firstLine
  return `${firstLine.slice(0, 41)}…`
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
  onBack,
  onSelectRun,
  onLoadSteps,
  searchable = false,
  showStats = true,
  grouped = false,
  hierarchy = null,
  onClearHierarchy,
  clearBusy = false,
  onInspect,
  onControlRun,
  testID,
}: MasterTasksScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [steps, setSteps] = useState<Record<string, MasterRunStep[]>>({})
  const [stepsLoading, setStepsLoading] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  // 裸 TextInput 必须给出可见聚焦反馈(G-978007 普查锁):聚焦时搜索栏换品牌色描边。
  const [searchFocused, setSearchFocused] = useState(false)
  const [controlBusy, setControlBusy] = useState('')
  const [controlError, setControlError] = useState<{ runId: string; message: string } | null>(null)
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

  const stats = useMemo(() => {
    const count = (predicate: (status: string) => boolean) =>
      runs.filter((run) => predicate(run.status)).length
    return {
      running: count((status) => RUNNING.has(status)),
      blocked: count((status) => status === BLOCKED),
      succeeded: count((status) => status === 'succeeded'),
      failed: count((status) => status === 'failed'),
      endedOther: count((status) => ENDED_OTHER.has(status)),
      total: runs.length,
    }
  }, [runs])

  const trimmedQuery = query.trim().toLowerCase()

  /** 层级里出现过的 run 不再进普通分区，避免同一棵树被数两遍。 */
  const hierarchyIds = useMemo(() => {
    if (!hierarchy) return new Set<string>()
    const ids = new Set<string>([hierarchy.parent.id])
    for (const child of hierarchy.children) ids.add(child.run.id)
    return ids
  }, [hierarchy])

  const visible = useMemo(() => {
    const haystackOf = (run: MasterRunView) =>
      [
        stripInternalIds(run.goal || ''),
        run.definitionName,
        readableAgentName(run.metadata?.leadAgent),
      ]
        .join(' ')
        .toLowerCase()
    return sorted.filter((run) => {
      if (hierarchyIds.has(run.id)) return false
      if (!trimmedQuery) return true
      return haystackOf(run).includes(trimmedQuery)
    })
  }, [sorted, hierarchyIds, trimmedQuery])

  const groups = useMemo(
    () => [
      {
        key: 'blocked',
        title: t('masterTasks.groupBlocked'),
        runs: visible.filter((run) => run.status === BLOCKED),
      },
      {
        key: 'running',
        title: t('masterTasks.groupRunning'),
        runs: visible.filter((run) => RUNNING.has(run.status)),
      },
      {
        key: 'failed',
        title: t('masterTasks.groupFailed'),
        runs: visible.filter((run) => run.status === 'failed'),
      },
      {
        key: 'succeeded',
        title: t('masterTasks.groupSucceeded'),
        runs: visible.filter((run) => run.status === 'succeeded'),
      },
      {
        key: 'endedOther',
        title: t('masterTasks.groupEndedOther'),
        runs: visible.filter((run) => ENDED_OTHER.has(run.status)),
      },
    ],
    [visible, t],
  )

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

  /** 2026-12-09：手机上也要能卡住任务。请求交给宿主，屏内只表达忙碌与失败。 */
  const control = async (runId: string, action: 'pause' | 'resume' | 'stop') => {
    if (!onControlRun || controlBusy) return
    setControlBusy(`${runId}:${action}`)
    setControlError(null)
    try {
      await onControlRun(runId, action)
    } catch {
      setControlError({ runId, message: t('masterTasks.controlFailed') })
    } finally {
      setControlBusy('')
    }
  }

  const renderCard = (run: MasterRunView) => {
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
          {active ? <Activity size={13} color={toneColor(tk, tone)} style={styles.pulse} /> : null}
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
          {run.metadata?.conversationTaskIndex !== null &&
          run.metadata?.conversationTaskIndex !== undefined ? (
            <Text style={styles.metaItem}>#{run.metadata.conversationTaskIndex}</Text>
          ) : null}
        </View>

        {run.errorMessage ? (
          <Text style={styles.errorLine} numberOfLines={2}>
            {stripInternalIds(run.errorMessage)}
          </Text>
        ) : null}
        {controlError?.runId === run.id ? (
          <Text style={styles.errorLine}>{controlError.message}</Text>
        ) : null}

        {expanded ? (
          <View style={styles.steps}>
            <View style={styles.stepsHead}>
              <GitBranchPlus size={12} color={tk.text.secondary} />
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
                    <Text style={styles.stepDuration}>{fmtDuration(step.durationMs, locale)}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        ) : null}

        <View style={styles.cardFoot}>
          {onControlRun && active ? (
            <>
              {run.status === 'paused' ? (
                <Pressable
                  onPress={() => void control(run.id, 'resume')}
                  disabled={controlBusy !== ''}
                  style={styles.footAction as ViewStyle}
                  accessibilityRole="button"
                >
                  <Text style={styles.footActionText}>{t('masterTasks.resume')}</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void control(run.id, 'pause')}
                  disabled={controlBusy !== ''}
                  style={styles.footAction as ViewStyle}
                  accessibilityRole="button"
                >
                  <Text style={styles.footActionText}>{t('masterTasks.pause')}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => void control(run.id, 'stop')}
                disabled={controlBusy !== ''}
                style={styles.footAction as ViewStyle}
                accessibilityRole="button"
              >
                <Text style={[styles.footActionText, { color: tk.danger.deepText }]}>
                  {t('masterTasks.stop')}
                </Text>
              </Pressable>
            </>
          ) : null}
          {onInspect ? (
            <Pressable
              onPress={() => onInspect(run)}
              style={styles.footAction as ViewStyle}
              accessibilityRole="button"
            >
              <Text style={styles.footActionText}>{t('masterTasks.inspect')}</Text>
            </Pressable>
          ) : null}
          {onSelectRun ? (
            <Text style={styles.openHint}>{t('masterTasks.open')}</Text>
          ) : (
            <Pressable
              onPress={() => void toggle(run)}
              style={styles.footAction as ViewStyle}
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
        </View>
      </Pressable>
    )
  }

  const renderHierarchy = () => {
    if (!hierarchy) return null
    const { parent, children } = hierarchy
    const tone = masterStatusTone(parent.status)
    return (
      <View style={styles.hierarchy}>
        <View style={styles.hierarchyHead}>
          <GitBranchPlus size={13} color={tk.text.secondary} />
          <Text style={styles.hierarchyTitle}>{t('masterTasks.hierarchyTitle')}</Text>
          <Text style={styles.hierarchyMeta}>
            {t('masterTasks.taskCount', { count: children.length })}
          </Text>
          {onClearHierarchy ? (
            <Pressable
              onPress={onClearHierarchy}
              disabled={clearBusy}
              style={styles.hierarchyClear as ViewStyle}
              accessibilityRole="button"
            >
              <Text style={styles.hierarchyClearText}>
                {clearBusy ? t('masterTasks.clearBusy') : t('masterTasks.hierarchyClear')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.hierarchyParent}>
          <View style={[styles.badge, { backgroundColor: toneBg(tk, tone) }]}>
            <View style={[styles.dot, { backgroundColor: toneColor(tk, tone) }]} />
            <Text style={[styles.badgeText, { color: toneColor(tk, tone) }]}>
              {masterStatusLabel(parent.status)}
            </Text>
          </View>
          <Text style={styles.hierarchyParentGoal} numberOfLines={2}>
            {taskTitle(parent.goal, parent.definitionName)}
          </Text>
          <Text style={styles.time}>{shortTime(parent.createdAt, locale)}</Text>
        </View>

        {children.length === 0 ? (
          <Text style={styles.hierarchyWaiting}>{t('masterTasks.hierarchyWaiting')}</Text>
        ) : (
          children.map((child, index) => (
            <View key={child.run.id} style={styles.hierarchyChild}>
              <Text style={styles.hierarchyIndex}>
                {child.run.metadata?.conversationTaskIndex ?? index + 1}
              </Text>
              <View style={styles.hierarchyChildBody}>
                <Text style={styles.hierarchyChildTitle} numberOfLines={1}>
                  {taskTitle(child.run.goal, child.run.definitionName)}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaItem}>
                    {readableAgentName(child.run.metadata?.leadAgent) ||
                      t('masterTasks.agentFallback')}
                  </Text>
                  {child.steps.length > 0 ? (
                    <Text style={styles.metaItem}>
                      {t('masterTasks.stepCount', { count: child.steps.length })}
                    </Text>
                  ) : child.stepsError ? (
                    <Text style={styles.metaItem}>{child.stepsError}</Text>
                  ) : null}
                  <Text
                    style={[
                      styles.metaItem,
                      { color: toneColor(tk, masterStatusTone(child.run.status)) },
                    ]}
                  >
                    {masterStatusLabel(child.run.status)}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    )
  }

  const empty = sorted.length === 0

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        {onBack ? <BackChevron colorScheme={colorScheme} onPress={onBack} /> : null}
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
      {searchable && !empty ? (
        <View style={[styles.searchBar, searchFocused ? styles.searchBarFocused : null]}>
          <Search size={13} color={tk.text.tertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder={t('masterTasks.searchPlaceholder')}
            placeholderTextColor={tk.text.tertiary}
            style={styles.searchInput as never}
            accessibilityLabel={t('masterTasks.searchPlaceholder')}
          />
        </View>
      ) : null}

      {showStats && !empty ? (
        <View style={styles.statsRow}>
          <Text style={styles.statItem}>
            {t('masterTasks.statsRunning')} {stats.running}
          </Text>
          <Text style={styles.statItem}>
            {t('masterTasks.statsBlocked')} {stats.blocked}
          </Text>
          <Text style={styles.statItem}>
            {t('masterTasks.statsSucceeded')} {stats.succeeded}
          </Text>
          <Text style={styles.statItem}>
            {t('masterTasks.statsFailed')} {stats.failed}
          </Text>
          {stats.endedOther > 0 ? (
            <Text style={styles.statItem}>
              {t('masterTasks.statsEndedOther')} {stats.endedOther}
            </Text>
          ) : null}
          <Text style={styles.statTotal}>
            {t('masterTasks.statsTotal')} {stats.total}
          </Text>
        </View>
      ) : null}

      {empty ? (
        <EmptyState
          glyph="◎"
          title={t('masterTasks.empty')}
          desc={emptyHint ?? t('masterTasks.emptyHint')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} style={styles.list}>
          {renderHierarchy()}

          {trimmedQuery && visible.length === 0 ? (
            <Text style={styles.noMatch}>{t('masterTasks.noMatch')}</Text>
          ) : null}

          {grouped
            ? groups.map((group) =>
                group.runs.length === 0 ? null : (
                  <View key={group.key} style={styles.group}>
                    <View style={styles.groupHead}>
                      <Text style={styles.groupTitle}>{group.title}</Text>
                      <Text style={styles.groupCount}>{group.runs.length}</Text>
                    </View>
                    {group.runs.map(renderCard)}
                  </View>
                ),
              )
            : visible.map(renderCard)}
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
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      height: rnControlHeight.mini,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    searchInput: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
      padding: 0,
    },
    searchBarFocused: { borderColor: tk.brand.cta },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    statItem: { fontSize: rnType.badge.size, color: tk.text.secondary },
    statTotal: { marginLeft: 'auto', fontSize: rnType.badge.size, color: tk.text.tertiary },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    group: { gap: rnSpacing.sm },
    groupHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.sm,
    },
    groupTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    groupCount: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    noMatch: {
      paddingVertical: rnSpacing.lg,
      textAlign: 'center',
      fontSize: rnType.caption.size,
      color: tk.text.tertiary,
    },
    hierarchy: {
      gap: rnSpacing.xs,
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    hierarchyHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    hierarchyTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    hierarchyMeta: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    hierarchyClear: {
      marginLeft: 'auto',
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    hierarchyClearText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    hierarchyParent: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    hierarchyParentGoal: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
    },
    hierarchyWaiting: {
      fontSize: rnType.badge.size,
      color: tk.text.tertiary,
      paddingVertical: rnSpacing.xs,
    },
    hierarchyChild: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.xs },
    hierarchyIndex: {
      minWidth: 18,
      textAlign: 'center',
      fontSize: rnType.badge.size,
      color: tk.text.tertiary,
    },
    hierarchyChildBody: { flex: 1, gap: rnSpacing['2xs'] },
    hierarchyChildTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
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
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    footAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingVertical: rnSpacing['2xs'],
    },
    footActionText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    openHint: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    expandText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    rotated: { transform: [{ rotate: '180deg' }] },
  })
}

export default MasterTasksScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
