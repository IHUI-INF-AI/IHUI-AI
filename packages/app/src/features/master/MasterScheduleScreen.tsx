// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「AI 总管 · 定时任务」共享屏（2026-12-16 立）。
 *
 * 立因：Web 驾驶舱能把总管建的提醒/到点派活查出来、改规则、试跑一次、点两下撤销；
 * 手机上此前只有对话里建，建完看不见也撤不掉。这里把同一份 `/api/master/schedule`
 * 能力搬成原生屏：列表/筛选、新建/编辑表单、试跑、两下确认撤销全在屏内完成，
 * 取数与鉴权仍由宿主注入，屏不直连网络。
 *
 * 口径同 Web：读不到就报读不到，不拿空列表冒充「一条都没有」；
 * 写操作失败原样显示上游给的原因，不把「配额满」翻译成同一句「失败了」。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Plus, RefreshCw } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES } from '@ihui/design-tokens'
import { Button, OptionChip, Refreshable, Tappable } from '@ihui/ui-native'
import { ALWAYS_ON_INTERVAL_MINUTES } from '@ihui/shared/master'
import { PageShell } from '../../components/PageShell'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { TextField } from '../../components/TextField'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { getTokens } from '../../theme/tokens'
import { createScheduleStyles } from './master-schedule-styles'
import { useMasterT } from './master-i18n'
import {
  buildSchedulePayload,
  emptyScheduleDraft,
  scheduleDraftOf,
  scheduleKindLabel,
  scheduleTimeText,
  scheduleTitle,
  scheduleTriggerText,
  sortScheduleItems,
  type MasterScheduleDraft,
  type MasterScheduleItem,
  type MasterSchedulePayload,
  type MasterScheduleTriggerKind,
} from './master-schedule-meta'

export type { MasterScheduleItem, MasterSchedulePayload } from './master-schedule-meta'

type MutationResult = { ok: boolean; error?: string }
type FilterKind = 'all' | 'remind' | 'dispatch'

interface MasterScheduleScreenProps {
  colorScheme: 'light' | 'dark'
  items: MasterScheduleItem[]
  /** 可指派的智能体名建议（宿主从注册表现读；拉不到就是空数组，仍可自由输入）。 */
  agentNames?: string[]
  loading?: boolean
  error?: string | null
  onBack?: () => void
  onRefresh?: () => void
  onCreate?: (payload: MasterSchedulePayload) => Promise<MutationResult>
  onUpdate?: (taskId: string, payload: MasterSchedulePayload) => Promise<MutationResult>
  onDelete?: (taskId: string) => Promise<MutationResult>
  /** 暂停 / 恢复（只切 enabled，原配置保留）；不接就当没有这个入口。 */
  onToggle?: (taskId: string, enabled: boolean) => Promise<MutationResult>
  onRun?: (taskId: string) => Promise<MutationResult>
  testID?: string
}

const TRIGGER_KINDS: Array<{ key: MasterScheduleTriggerKind; labelKey: string }> = [
  { key: 'always', labelKey: 'master.schedule.trigger.always' },
  { key: 'daily', labelKey: 'master.schedule.trigger.daily' },
  { key: 'interval', labelKey: 'master.schedule.trigger.interval' },
  { key: 'once', labelKey: 'master.schedule.trigger.once' },
]

const FILTERS: Array<{ key: FilterKind; labelKey: string }> = [
  { key: 'all', labelKey: 'master.schedule.filter.all' },
  { key: 'remind', labelKey: 'master.schedule.filter.remind' },
  { key: 'dispatch', labelKey: 'master.schedule.filter.dispatch' },
]

export function MasterScheduleScreen({
  colorScheme,
  items,
  agentNames = [],
  loading = false,
  error = null,
  onBack,
  onRefresh,
  onCreate,
  onUpdate,
  onDelete,
  onToggle,
  onRun,
  testID,
}: MasterScheduleScreenProps) {
  const t = useMasterT()
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createScheduleStyles(tk), [tk])

  const [filter, setFilter] = useState<FilterKind>('all')
  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState<MasterScheduleItem | null>(null)
  const [draft, setDraft] = useState<MasterScheduleDraft>(emptyScheduleDraft)
  const [focusedField, setFocusedField] = useState('')
  const [busy, setBusy] = useState('')
  const [formError, setFormError] = useState('')
  const [formToastError, setFormToastError] = useState('')
  const [notice, setNotice] = useState('')
  const [runningId, setRunningId] = useState('')
  const [togglingId, setTogglingId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [expandedId, setExpandedId] = useState('')
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (confirmTimer.current) clearTimeout(confirmTimer.current)
    },
    [],
  )

  const ordered = useMemo(() => sortScheduleItems(items), [items])
  const visible = filter === 'all' ? ordered : ordered.filter((item) => item.kind === filter)
  const counts = useMemo(
    () => ({
      all: ordered.length,
      remind: ordered.filter((item) => item.kind === 'remind').length,
      dispatch: ordered.filter((item) => item.kind === 'dispatch').length,
    }),
    [ordered],
  )

  const patchDraft = (patch: Partial<MasterScheduleDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const openCreate = () => {
    setDraft(emptyScheduleDraft())
    setEditing(null)
    setFormError('')
    setFormToastError('')
    setNotice('')
    setComposing(true)
  }

  const openEdit = (item: MasterScheduleItem) => {
    setDraft(scheduleDraftOf(item))
    setEditing(item)
    setFormError('')
    setFormToastError('')
    setNotice('')
    setComposing(true)
  }

  const closeForm = () => {
    if (busy === 'form') return
    setComposing(false)
    setEditing(null)
    setFormError('')
    setFormToastError('')
  }

  const submitForm = async () => {
    if (busy) return
    setFormToastError('')
    const built = buildSchedulePayload(draft, editing, t)
    if (!built.ok) {
      setFormError(built.error)
      return
    }
    const handler = editing
      ? onUpdate
        ? (payload: MasterSchedulePayload) => onUpdate(editing.taskId, payload)
        : null
      : onCreate
    if (!handler) {
      setFormToastError(t('master.schedule.saveUnavailable'))
      return
    }
    setBusy('form')
    setFormError('')
    setFormToastError('')
    try {
      const res = await handler(built.payload)
      if (!res.ok) {
        setFormToastError(res.error || t('master.schedule.saveFailed'))
        return
      }
      const targetAgent = draft.agent.trim()
      setNotice(
        editing
          ? t('master.schedule.updated')
          : draft.kind === 'always' && targetAgent
            ? t('master.schedule.alwaysStarted', {
                agent: targetAgent,
                minutes: ALWAYS_ON_INTERVAL_MINUTES,
              })
            : targetAgent
              ? t('master.schedule.scheduledAgent', { agent: targetAgent })
              : t('master.schedule.scheduledReminder'),
      )
      setComposing(false)
      setEditing(null)
    } catch {
      setFormToastError(t('master.schedule.networkRetry'))
    } finally {
      setBusy('')
    }
  }

  const runNow = async (item: MasterScheduleItem) => {
    if (!onRun || runningId || deletingId) return
    setRunningId(item.taskId)
    setNotice('')
    try {
      const res = await onRun(item.taskId)
      if (!res.ok) {
        setNotice(res.error || t('master.schedule.runFailed'))
        return
      }
      setNotice(
        item.kind === 'dispatch'
          ? t('master.schedule.runDispatched')
          : t('master.schedule.runReminded'),
      )
    } catch {
      setNotice(t('master.schedule.networkRunFailed'))
    } finally {
      setRunningId('')
    }
  }

  const togglePause = async (item: MasterScheduleItem) => {
    if (!onToggle || togglingId || busy || runningId || deletingId) return
    const nextEnabled = item.enabled === false
    setTogglingId(item.taskId)
    setNotice('')
    try {
      const res = await onToggle(item.taskId, nextEnabled)
      if (!res.ok) {
        setNotice(
          res.error ||
            (nextEnabled ? t('master.schedule.resumeFailed') : t('master.schedule.pauseFailed')),
        )
        return
      }
      setNotice(nextEnabled ? t('master.schedule.resumed') : t('master.schedule.pausedNotice'))
    } catch {
      setNotice(t('master.schedule.networkRetry'))
    } finally {
      setTogglingId('')
    }
  }

  const clearConfirm = () => {
    if (confirmTimer.current) {
      clearTimeout(confirmTimer.current)
      confirmTimer.current = null
    }
    setConfirmId('')
  }

  const removeItem = async (item: MasterScheduleItem) => {
    if (!onDelete || deletingId || runningId) return
    clearConfirm()
    setDeletingId(item.taskId)
    setNotice('')
    try {
      const res = await onDelete(item.taskId)
      if (!res.ok) {
        setNotice(res.error || t('master.schedule.deleteFailed'))
        return
      }
      setExpandedId((prev) => (prev === item.taskId ? '' : prev))
      setNotice(t('master.schedule.deleted'))
    } catch {
      setNotice(t('master.schedule.networkRetry'))
    } finally {
      setDeletingId('')
    }
  }

  /** 撤销按两下：第一下只挂起确认，四秒内再点才真撤（与 Web 同形，防误触）。 */
  const requestDelete = (item: MasterScheduleItem) => {
    if (confirmId === item.taskId) {
      void removeItem(item)
      return
    }
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    setConfirmId(item.taskId)
    confirmTimer.current = setTimeout(() => {
      confirmTimer.current = null
      setConfirmId((current) => (current === item.taskId ? '' : current))
    }, 4000)
  }

  const inputStyle = (name: string) => [
    styles.input,
    focusedField === name ? styles.inputFocused : null,
  ]
  const placeholderColor = tk.text.secondary
  const busyAny = Boolean(busy || runningId || togglingId || deletingId)

  const formView = (
    <View style={styles.form} testID={testID ? `${testID}-form` : undefined}>
      <Text style={styles.formTitle}>
        {editing ? t('master.schedule.form.editTitle') : t('master.schedule.form.newTitle')}
      </Text>
      <Text style={styles.fieldLabel}>
        {draft.kind === 'always'
          ? t('master.schedule.form.alwaysGoal')
          : t('master.schedule.form.remindLabel')}
      </Text>
      <TextField
        colorScheme={colorScheme}
        style={[inputStyle('text'), styles.inputMultiline]}
        value={draft.text}
        onChangeText={(value) => patchDraft({ text: value })}
        onFocus={() => setFocusedField('text')}
        onBlur={() => setFocusedField('')}
        placeholder={
          draft.kind === 'always'
            ? t('master.schedule.form.alwaysPlaceholder')
            : t('master.schedule.form.remindPlaceholder')
        }
        placeholderTextColor={placeholderColor}
        multiline
        accessibilityLabel={
          draft.kind === 'always'
            ? t('master.schedule.form.alwaysGoal')
            : t('master.schedule.form.remindLabel')
        }
      />
      <Text style={styles.fieldLabel}>{t('master.schedule.form.triggerLabel')}</Text>
      <View style={styles.filterRow}>
        {TRIGGER_KINDS.map((kind) => {
          const active = draft.kind === kind.key
          return (
            <OptionChip
              key={kind.key}
              selected={active}
              role="radio"
              onPress={() => patchDraft({ kind: kind.key })}
              accessibilityLabel={t(kind.labelKey)}
              label={t(kind.labelKey)}
              variant="outline"
              palette={{
                activeBg: tk.surface.muted,
                activeBorder: tk.line.selected,
                activeText: tk.text.primary,
                activeWeight: FONT_WEIGHTS.semibold,
                inactiveBg: tk.surface.card,
                inactiveBorder: tk.line.container,
                inactiveText: tk.text.secondary,
                inactiveWeight: FONT_WEIGHTS.semibold,
              }}
              style={styles.formChip}
              textStyle={styles.formChipText}
            />
          )
        })}
      </View>
      {draft.kind === 'always' ? (
        <Text style={styles.formHint}>
          {t('master.schedule.form.alwaysHint', { minutes: ALWAYS_ON_INTERVAL_MINUTES })}
        </Text>
      ) : null}
      {draft.kind === 'daily' ? (
        <>
          <Text style={styles.fieldLabel}>{t('master.schedule.form.dailyLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={inputStyle('dailyAt')}
            value={draft.dailyAt}
            onChangeText={(value) => patchDraft({ dailyAt: value })}
            onFocus={() => setFocusedField('dailyAt')}
            onBlur={() => setFocusedField('')}
            placeholder="09:00"
            placeholderTextColor={placeholderColor}
            accessibilityLabel={t('master.schedule.form.dailyA11y')}
          />
        </>
      ) : null}
      {draft.kind === 'interval' ? (
        <>
          <Text style={styles.fieldLabel}>{t('master.schedule.form.intervalLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={inputStyle('minutes')}
            value={draft.minutes}
            onChangeText={(value) => patchDraft({ minutes: value })}
            onFocus={() => setFocusedField('minutes')}
            onBlur={() => setFocusedField('')}
            placeholder="60"
            placeholderTextColor={placeholderColor}
            keyboardType="number-pad"
            accessibilityLabel={t('master.schedule.form.intervalA11y')}
          />
        </>
      ) : null}
      {draft.kind === 'once' ? (
        <>
          <Text style={styles.fieldLabel}>{t('master.schedule.form.onceLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={inputStyle('at')}
            value={draft.at}
            onChangeText={(value) => patchDraft({ at: value })}
            onFocus={() => setFocusedField('at')}
            onBlur={() => setFocusedField('')}
            placeholder="2026-12-16 09:00"
            placeholderTextColor={placeholderColor}
            accessibilityLabel={t('master.schedule.form.onceA11y')}
          />
        </>
      ) : null}
      <Text style={styles.fieldLabel}>
        {draft.kind === 'always'
          ? t('master.schedule.form.alwaysAssignLabel')
          : t('master.schedule.form.assignOptional')}
      </Text>
      <TextField
        colorScheme={colorScheme}
        style={inputStyle('agent')}
        value={draft.agent}
        onChangeText={(value) => patchDraft({ agent: value })}
        onFocus={() => setFocusedField('agent')}
        onBlur={() => setFocusedField('')}
        placeholder={
          draft.kind === 'always'
            ? t('master.schedule.form.alwaysAgentPlaceholder')
            : t('master.schedule.form.agentPlaceholder')
        }
        placeholderTextColor={placeholderColor}
        editable={!draft.isWorkflow}
        accessibilityLabel={t('master.schedule.form.assignA11y')}
      />
      {!draft.isWorkflow && agentNames.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.agentChips}
        >
          {agentNames.map((name) => {
            const active = draft.agent.trim() === name
            return (
              <OptionChip
                key={name}
                selected={active}
                role="checkbox"
                onPress={() => patchDraft({ agent: active ? '' : name })}
                accessibilityLabel={t('master.schedule.form.assignToA11y', { name })}
                label={name}
                variant="outline"
                palette={{
                  activeBg: tk.surface.muted,
                  activeBorder: tk.line.selected,
                  activeText: tk.text.primary,
                  activeWeight: FONT_WEIGHTS.semibold,
                  inactiveBg: tk.surface.card,
                  inactiveBorder: tk.line.container,
                  inactiveText: tk.text.secondary,
                  inactiveWeight: FONT_WEIGHTS.semibold,
                }}
                style={styles.formChip}
                textStyle={styles.formChipText}
              />
            )
          })}
        </ScrollView>
      ) : null}
      {draft.isWorkflow ? (
        <Text style={styles.formHint}>{t('master.schedule.form.workflowHint')}</Text>
      ) : null}
      {formError ? <FieldError message={formError} colorScheme={colorScheme} /> : null}
      <ErrorToast message={formToastError} />
      <View style={styles.formActions}>
        <Button
          variant="secondary"
          size="mini"
          style={styles.secondaryButton}
          onPress={closeForm}
          disabled={busy === 'form'}
          accessibilityLabel={t('common.cancel')}
        >
          <Text style={styles.secondaryButtonText}>{t('common.cancel')}</Text>
        </Button>
        <Button
          variant="default"
          size="mini"
          style={styles.primaryButton}
          onPress={() => void submitForm()}
          disabled={busy === 'form'}
          accessibilityLabel={
            editing ? t('master.schedule.form.saveEditA11y') : t('master.schedule.form.saveNewA11y')
          }
        >
          <Text style={styles.primaryButtonText}>
            {busy === 'form'
              ? t('master.schedule.form.saving')
              : editing
                ? t('master.schedule.form.saveEdit')
                : t('master.schedule.form.save')}
          </Text>
        </Button>
      </View>
    </View>
  )

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('master.schedule.title')}
      onBack={onBack}
      actions={
        <View style={styles.headerActions}>
          <CategoryMenu
            items={FILTERS.map((option) => ({
              id: option.key,
              label: `${t(option.labelKey)} ${counts[option.key]}`,
            }))}
            selectedId={filter}
            onSelect={(id) => setFilter(id as FilterKind)}
            colorScheme={colorScheme ?? 'light'}
            testID="master-schedule-filter"
          />
          {onRefresh ? (
            <HeaderIconButton
              icon={RefreshCw}
              onPress={() => void onRefresh()}
              accessibilityLabel={t('master.schedule.refreshA11y')}
              colorScheme={colorScheme}
            />
          ) : null}
        </View>
      }
    >
      <View style={styles.body} testID={testID}>
        {loading && items.length === 0 ? (
          <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
        ) : null}

        {!loading && error && items.length === 0 ? (
          <ErrorState
            message={error}
            onRetry={() => {
              onRefresh?.()
            }}
            colorScheme={colorScheme}
          />
        ) : null}

        {!loading && !error && items.length === 0 && !composing ? (
          <View style={styles.emptyAction}>
            <EmptyState
              glyph="◷"
              title={t('master.schedule.emptyTitle')}
              desc={t('master.schedule.emptyDesc')}
              colorScheme={colorScheme}
            />
            {onCreate ? (
              <Button
                variant="default"
                size="mini"
                style={styles.emptyButton}
                onPress={openCreate}
                accessibilityLabel={t('master.schedule.newTask')}
              >
                <Text style={styles.primaryButtonText}>{t('master.schedule.newTask')}</Text>
              </Button>
            ) : null}
          </View>
        ) : null}

        {items.length > 0 || composing || (loading && items.length === 0) ? (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <Refreshable refreshing={loading} onRefresh={() => void onRefresh()} />
              ) : undefined
            }
          >
            {composing ? (
              formView
            ) : (
              <>
                <View style={styles.topRow}>
                  <Text style={styles.topSummary}>
                    {loading
                      ? t('master.schedule.syncing')
                      : t('master.schedule.total', { count: counts.all })}
                  </Text>
                  {onCreate ? (
                    <Button
                      variant="default"
                      size="mini"
                      style={styles.primaryButton}
                      onPress={openCreate}
                      accessibilityLabel={t('master.schedule.newTask')}
                    >
                      <Plus size={ICON_SIZES.sm} color={tk.brand.ctaForeground} />
                      <Text style={styles.primaryButtonText}>{t('master.schedule.createNew')}</Text>
                    </Button>
                  ) : null}
                </View>
                {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
                {error && items.length > 0 ? <ErrorToast message={error} /> : null}
                {visible.length === 0 ? (
                  <Text style={styles.meta}>{t('master.schedule.emptyFilter')}</Text>
                ) : (
                  visible.map((item) => {
                    const dispatch = item.kind === 'dispatch'
                    const expanded = expandedId === item.taskId
                    const confirming = confirmId === item.taskId
                    const running = runningId === item.taskId
                    const deleting = deletingId === item.taskId
                    const toggling = togglingId === item.taskId
                    const paused = item.enabled === false
                    const lastText = item.lastRunAt
                      ? `${scheduleTimeText(item.lastRunAt)} ${
                          item.lastStatus === 'error'
                            ? t('master.schedule.status.failed')
                            : item.lastStatus === 'ok'
                              ? t('master.schedule.status.ok')
                              : ''
                        }`.trim()
                      : t('master.schedule.neverRun')
                    return (
                      <View
                        key={item.taskId}
                        style={styles.card}
                        testID={testID ? `${testID}-item-${item.taskId}` : undefined}
                      >
                        <View style={styles.cardTop}>
                          <View
                            style={[styles.kindBadge, dispatch ? styles.kindBadgeDispatch : null]}
                          >
                            <Text style={dispatch ? styles.kindTextDispatch : styles.kindText}>
                              {scheduleKindLabel(item.kind, t)}
                            </Text>
                          </View>
                          <Text style={styles.cardTitle} numberOfLines={2}>
                            {scheduleTitle(item, t)}
                          </Text>
                        </View>
                        <Text style={styles.triggerText}>{scheduleTriggerText(item, t)}</Text>
                        <Text style={styles.meta}>
                          {paused
                            ? t('master.schedule.pausedMeta')
                            : t('master.schedule.nextMeta', {
                                time:
                                  scheduleTimeText(item.nextRunAt) || t('master.schedule.noNext'),
                              })}{' '}
                          · {t('master.schedule.lastMeta', { last: lastText })}
                        </Text>
                        {dispatch && item.target ? (
                          <Text style={styles.targetText} numberOfLines={1}>
                            {item.mode
                              ? t('master.schedule.workflowTarget', { target: item.target })
                              : t('master.schedule.assignTarget', { target: item.target })}
                          </Text>
                        ) : null}
                        {item.lastError ? (
                          /* error-presentation-exempt: 定时任务上一次运行失败的上游原因，属于任务业务状态明细，不是页面错误条 */
                          <Text style={styles.errorText}>{item.lastError}</Text>
                        ) : null}
                        {item.lastResult || item.lastError ? (
                          <Tappable
                            onPress={() => setExpandedId(expanded ? '' : item.taskId)}
                            accessibilityRole="button"
                            accessibilityLabel={
                              expanded
                                ? t('master.schedule.collapseResultA11y')
                                : t('master.schedule.expandResultA11y')
                            }
                            hitSlop={6}
                          >
                            <Text style={styles.meta}>
                              {expanded
                                ? t('master.schedule.collapseResult')
                                : t('master.schedule.expandResult')}
                            </Text>
                          </Tappable>
                        ) : null}
                        {expanded ? (
                          <View style={styles.resultBox}>
                            <Text style={styles.resultText}>
                              {item.lastResult || item.lastError || t('master.schedule.noOutput')}
                            </Text>
                          </View>
                        ) : null}
                        <View style={styles.actionRow}>
                          {onToggle ? (
                            <Button
                              variant="secondary"
                              size="mini"
                              style={styles.secondaryButton}
                              onPress={() => void togglePause(item)}
                              disabled={busyAny}
                              accessibilityLabel={
                                paused
                                  ? t('master.schedule.resumeA11y', {
                                      title: scheduleTitle(item, t),
                                    })
                                  : t('master.schedule.pauseA11y', {
                                      title: scheduleTitle(item, t),
                                    })
                              }
                            >
                              <Text style={styles.secondaryButtonText}>
                                {toggling
                                  ? t('master.schedule.processing')
                                  : paused
                                    ? t('master.schedule.resume')
                                    : t('master.schedule.pause')}
                              </Text>
                            </Button>
                          ) : null}
                          {onRun ? (
                            <Button
                              variant="secondary"
                              size="mini"
                              style={styles.secondaryButton}
                              onPress={() => void runNow(item)}
                              disabled={busyAny}
                              accessibilityLabel={t('master.schedule.runNowA11y', {
                                title: scheduleTitle(item, t),
                              })}
                            >
                              <Text style={styles.secondaryButtonText}>
                                {running
                                  ? t('master.schedule.running')
                                  : t('master.schedule.runNow')}
                              </Text>
                            </Button>
                          ) : null}
                          {onUpdate ? (
                            <Button
                              variant="secondary"
                              size="mini"
                              style={styles.secondaryButton}
                              onPress={() => openEdit(item)}
                              disabled={busyAny}
                              accessibilityLabel={t('master.schedule.editA11y', {
                                title: scheduleTitle(item, t),
                              })}
                            >
                              <Text style={styles.secondaryButtonText}>
                                {t('master.schedule.edit')}
                              </Text>
                            </Button>
                          ) : null}
                          {onDelete ? (
                            <Button
                              variant={confirming ? 'destructive-soft' : 'secondary'}
                              size="mini"
                              style={styles.secondaryButton}
                              onPress={() => requestDelete(item)}
                              disabled={busyAny}
                              accessibilityLabel={
                                confirming
                                  ? t('master.schedule.confirmDeleteA11y', {
                                      title: scheduleTitle(item, t),
                                    })
                                  : t('master.schedule.deleteA11y', {
                                      title: scheduleTitle(item, t),
                                    })
                              }
                            >
                              <Text style={styles.secondaryButtonDangerText}>
                                {deleting
                                  ? t('master.schedule.deleting')
                                  : confirming
                                    ? t('master.schedule.confirmDelete')
                                    : t('master.schedule.delete')}
                              </Text>
                            </Button>
                          ) : null}
                        </View>
                      </View>
                    )
                  })
                )}
              </>
            )}
          </ScrollView>
        ) : null}
      </View>
    </PageShell>
  )
}

export default MasterScheduleScreen
