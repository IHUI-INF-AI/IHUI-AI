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
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Button, OptionChip, Refreshable, Tappable } from '@ihui/ui-native'
import { ALWAYS_ON_INTERVAL_MINUTES } from '@ihui/shared/master'
import { showHostToast } from '@ihui/shared/utils/host-toast'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { TextField } from '../../components/TextField'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { getTokens } from '../../theme/tokens'
import { createScheduleStyles } from './master-schedule-styles'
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

export type {
  MasterScheduleDraft,
  MasterScheduleItem,
  MasterScheduleKind,
  MasterSchedulePayload,
  MasterScheduleTriggerKind,
} from './master-schedule-meta'

type MutationResult = { ok: boolean; error?: string }
type FilterKind = 'all' | 'remind' | 'dispatch'

export interface MasterScheduleScreenProps {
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

const TRIGGER_KINDS: Array<{ key: MasterScheduleTriggerKind; label: string }> = [
  { key: 'always', label: '7×24 常驻' },
  { key: 'daily', label: '每天' },
  { key: 'interval', label: '每隔一段' },
  { key: 'once', label: '某个时刻一次' },
]

const FILTERS: Array<{ key: FilterKind; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'remind', label: '提醒' },
  { key: 'dispatch', label: '派活' },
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
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createScheduleStyles(tk), [tk])

  const [filter, setFilter] = useState<FilterKind>('all')
  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState<MasterScheduleItem | null>(null)
  const [draft, setDraft] = useState<MasterScheduleDraft>(emptyScheduleDraft)
  const [focusedField, setFocusedField] = useState('')
  const [busy, setBusy] = useState('')
  const [formError, setFormError] = useState('')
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
    setNotice('')
    setComposing(true)
  }

  const openEdit = (item: MasterScheduleItem) => {
    setDraft(scheduleDraftOf(item))
    setEditing(item)
    setFormError('')
    setNotice('')
    setComposing(true)
  }

  const closeForm = () => {
    if (busy === 'form') return
    setComposing(false)
    setEditing(null)
    setFormError('')
  }

  const submitForm = async () => {
    if (busy) return
    const built = buildSchedulePayload(draft, editing)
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
      showHostToast('这个入口还没接上保存能力', { kind: 'error' })
      return
    }
    setBusy('form')
    setFormError('')
    try {
      const res = await handler(built.payload)
      if (!res.ok) {
        showHostToast(res.error || '没存成，稍后再试', { kind: 'error' })
        return
      }
      const targetAgent = draft.agent.trim()
      setNotice(
        editing
          ? '已改好，下次按新规则走'
          : draft.kind === 'always' && targetAgent
            ? `7×24 常驻已开启：「${targetAgent}」现在先跑第一轮，之后约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟接一轮`
            : targetAgent
              ? `已排好：到点让「${targetAgent}」干活`
              : '已排好这条提醒',
      )
      setComposing(false)
      setEditing(null)
    } catch {
      showHostToast('网络断了，稍后再试', { kind: 'error' })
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
        showHostToast(res.error || '试跑没成，稍后再试', { kind: 'error' })
        return
      }
      setNotice(
        item.kind === 'dispatch' ? '已让它在后台跑，结果会回到总管会话' : '已按这条提醒真发了一次',
      )
    } catch {
      showHostToast('网络断了，试跑没成', { kind: 'error' })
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
        showHostToast(res.error || (nextEnabled ? '恢复没成，稍后再试' : '暂停没成，稍后再试'), {
          kind: 'error',
        })
        return
      }
      setNotice(nextEnabled ? '已恢复，会按原节奏接着跑' : '已暂停，恢复前不会再自动跑')
    } catch {
      showHostToast('网络断了，稍后再试', { kind: 'error' })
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
        showHostToast(res.error || '没撤成，稍后再试', { kind: 'error' })
        return
      }
      setExpandedId((prev) => (prev === item.taskId ? '' : prev))
      setNotice('已撤销定时任务')
    } catch {
      showHostToast('网络断了，稍后再试', { kind: 'error' })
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
      <Text style={styles.formTitle}>{editing ? '改这一条' : '新建定时任务'}</Text>
      <Text style={styles.fieldLabel}>
        {draft.kind === 'always' ? '常驻要办成什么' : '提醒什么'}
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
            ? '比如：围绕账号涨粉，每轮主动找选题、写稿、复盘数据'
            : '比如：每天早上提醒我看昨天的运行账本'
        }
        placeholderTextColor={placeholderColor}
        multiline
        accessibilityLabel={draft.kind === 'always' ? '常驻要办成什么' : '提醒什么'}
      />
      <Text style={styles.fieldLabel}>什么时候触发</Text>
      <View style={styles.filterRow}>
        {TRIGGER_KINDS.map((kind) => {
          const active = draft.kind === kind.key
          return (
            <OptionChip
              key={kind.key}
              selected={active}
              role="radio"
              onPress={() => patchDraft({ kind: kind.key })}
              accessibilityLabel={kind.label}
              label={kind.label}
              variant="outline"
              palette={{
                activeBg: tk.surface.muted,
                activeBorder: tk.stroke.selected,
                activeText: tk.text.primary,
                activeWeight: FONT_WEIGHTS.semibold,
                inactiveBg: tk.surface.card,
                inactiveBorder: tk.stroke.default,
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
          全天候不停，约每 {ALWAYS_ON_INTERVAL_MINUTES}{' '}
          分钟自动接一轮（上一轮没跑完不叠跑），建完马上先跑第一轮。
        </Text>
      ) : null}
      {draft.kind === 'daily' ? (
        <>
          <Text style={styles.fieldLabel}>每天几点（HH:mm）</Text>
          <TextField
            colorScheme={colorScheme}
            style={inputStyle('dailyAt')}
            value={draft.dailyAt}
            onChangeText={(value) => patchDraft({ dailyAt: value })}
            onFocus={() => setFocusedField('dailyAt')}
            onBlur={() => setFocusedField('')}
            placeholder="09:00"
            placeholderTextColor={placeholderColor}
            accessibilityLabel="每天几点"
          />
        </>
      ) : null}
      {draft.kind === 'interval' ? (
        <>
          <Text style={styles.fieldLabel}>每隔多少分钟（5–1440）</Text>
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
            accessibilityLabel="每隔多少分钟"
          />
        </>
      ) : null}
      {draft.kind === 'once' ? (
        <>
          <Text style={styles.fieldLabel}>哪个时刻（本机时间 YYYY-MM-DD HH:mm）</Text>
          <TextField
            colorScheme={colorScheme}
            style={inputStyle('at')}
            value={draft.at}
            onChangeText={(value) => patchDraft({ at: value })}
            onFocus={() => setFocusedField('at')}
            onBlur={() => setFocusedField('')}
            placeholder="2026-12-16 09:00"
            placeholderTextColor={placeholderColor}
            accessibilityLabel="哪个时刻"
          />
        </>
      ) : null}
      <Text style={styles.fieldLabel}>
        {draft.kind === 'always' ? '让哪个智能体 7×24 常驻干活' : '指派给谁（可选）'}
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
            ? '选一个要它全天候干活的智能体'
            : '留空就是纯提醒；填智能体名，到点让它干活'
        }
        placeholderTextColor={placeholderColor}
        editable={!draft.isWorkflow}
        accessibilityLabel="指派给谁"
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
                accessibilityLabel={`指派给 ${name}`}
                label={name}
                variant="outline"
                palette={{
                  activeBg: tk.surface.muted,
                  activeBorder: tk.stroke.selected,
                  activeText: tk.text.primary,
                  activeWeight: FONT_WEIGHTS.semibold,
                  inactiveBg: tk.surface.card,
                  inactiveBorder: tk.stroke.default,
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
        <Text style={styles.formHint}>
          这条是多智能体工作流：这里只改文案与时间，执行编排保持原样。
        </Text>
      ) : null}
      {formError ? (
        /* error-presentation-exempt: 任务排期表单本地字段校验错误（标题/触发时间等），按三分类约定留在提交按钮上方；接口与网络失败走顶部错误提示 */
        <Text style={styles.dangerText} accessibilityRole="alert">
          {formError}
        </Text>
      ) : null}
      <View style={styles.formActions}>
        <Button
          variant="secondary"
          size="mini"
          style={styles.secondaryButton}
          onPress={closeForm}
          disabled={busy === 'form'}
          accessibilityLabel="取消"
        >
          <Text style={styles.secondaryButtonText}>取消</Text>
        </Button>
        <Button
          variant="default"
          size="mini"
          style={styles.primaryButton}
          onPress={() => void submitForm()}
          disabled={busy === 'form'}
          accessibilityLabel={editing ? '保存修改' : '保存新建'}
        >
          <Text style={styles.primaryButtonText}>
            {busy === 'form' ? '保存中…' : editing ? '保存修改' : '保存'}
          </Text>
        </Button>
      </View>
    </View>
  )

  return (
    <PageShell
      colorScheme={colorScheme}
      title="定时任务"
      onBack={onBack}
      actions={
        <View style={styles.headerActions}>
          <CategoryMenu
            items={FILTERS.map((option) => ({
              id: option.key,
              label: `${option.label} ${counts[option.key]}`,
            }))}
            selectedId={filter}
            onSelect={(id) => setFilter(id as FilterKind)}
            colorScheme={colorScheme ?? 'light'}
            testID="master-schedule-filter"
          />
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="icon-lg"
              onPress={() => void onRefresh()}
              accessibilityLabel="刷新定时任务"
              hitSlop={8}
            >
              <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
            </Button>
          ) : null}
        </View>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="定时任务"
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-schedule-hero"
      />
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
              title="还没有定时任务"
              desc="提醒或到点派活都能建：写一句干什么、选个时间；建好会出现在这里，随时能改、能试跑、能撤销。"
              colorScheme={colorScheme}
            />
            {onCreate ? (
              <Button
                variant="default"
                size="mini"
                style={styles.emptyButton}
                onPress={openCreate}
                accessibilityLabel="新建定时任务"
              >
                <Text style={styles.primaryButtonText}>新建定时任务</Text>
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
                    {loading ? '正在同步定时任务…' : `共 ${counts.all} 条`}
                  </Text>
                  {onCreate ? (
                    <Button
                      variant="default"
                      size="mini"
                      style={styles.primaryButton}
                      onPress={openCreate}
                      accessibilityLabel="新建定时任务"
                    >
                      <Plus size={ICON_SIZES.sm} color={tk.brand.ctaForeground} />
                      <Text style={styles.primaryButtonText}>新建</Text>
                    </Button>
                  ) : null}
                </View>
                {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
                {error && items.length > 0 ? <ErrorToast message={error} /> : null}
                {visible.length === 0 ? (
                  <Text style={styles.meta}>这个筛选下暂时没有任务。</Text>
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
                      ? `${scheduleTimeText(item.lastRunAt)} ${item.lastStatus === 'error' ? '失败' : item.lastStatus === 'ok' ? '成功' : ''}`.trim()
                      : '还没跑过'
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
                              {scheduleKindLabel(item.kind)}
                            </Text>
                          </View>
                          <Text style={styles.cardTitle} numberOfLines={2}>
                            {scheduleTitle(item)}
                          </Text>
                        </View>
                        <Text style={styles.triggerText}>{scheduleTriggerText(item)}</Text>
                        <Text style={styles.meta}>
                          {paused
                            ? '已暂停 · 恢复后按原节奏接着跑'
                            : `下次：${scheduleTimeText(item.nextRunAt) || '没有下次了'}`}{' '}
                          · 上次：{lastText}
                        </Text>
                        {dispatch && item.target ? (
                          <Text style={styles.targetText} numberOfLines={1}>
                            {item.mode ? `工作流：${item.target}` : `指派给：${item.target}`}
                          </Text>
                        ) : null}
                        {/* error-presentation-exempt: 定时任务执行记录中的历史失败原因，属于运行详情数据而非请求提示 */}
                        {item.lastError ? (
                          <Text style={styles.dangerText}>{item.lastError}</Text>
                        ) : null}
                        {item.lastResult || item.lastError ? (
                          <Tappable
                            onPress={() => setExpandedId(expanded ? '' : item.taskId)}
                            accessibilityRole="button"
                            accessibilityLabel={expanded ? '收起上次结果' : '看上次结果'}
                            hitSlop={6}
                          >
                            <Text style={styles.meta}>{expanded ? '收起结果' : '看上次结果'}</Text>
                          </Tappable>
                        ) : null}
                        {expanded ? (
                          <View style={styles.resultBox}>
                            {/* error-presentation-exempt: 定时任务执行结果摘要包含历史错误文本，属于运行详情数据而非请求提示 */}
                            <Text style={styles.resultText}>
                              {item.lastResult || item.lastError || '这次没有输出文本'}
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
                              accessibilityLabel={`${paused ? '恢复' : '暂停'}:${scheduleTitle(item)}`}
                            >
                              <Text style={styles.secondaryButtonText}>
                                {toggling ? '处理中…' : paused ? '恢复' : '暂停'}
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
                              accessibilityLabel={`立刻试跑:${scheduleTitle(item)}`}
                            >
                              <Text style={styles.secondaryButtonText}>
                                {running ? '试跑中…' : '立刻试跑'}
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
                              accessibilityLabel={`改一改:${scheduleTitle(item)}`}
                            >
                              <Text style={styles.secondaryButtonText}>改一改</Text>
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
                                  ? `确认撤销:${scheduleTitle(item)}`
                                  : `撤销:${scheduleTitle(item)}`
                              }
                            >
                              <Text style={styles.secondaryButtonDangerText}>
                                {deleting ? '撤销中…' : confirming ? '确认撤销' : '撤销'}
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
