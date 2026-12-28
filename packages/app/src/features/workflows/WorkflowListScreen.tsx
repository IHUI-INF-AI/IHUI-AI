// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { Clock, ListChecks, Plus, Workflow, Zap } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'

import {
  Button,
  Refreshable,
  OptionChip,
  Tappable,
  badgeBox,
  cardSurface,
  badgeTextStyle,
} from '@ihui/ui-native'
import { formatDateTimeYmdHmRaw } from '@ihui/shared/utils/date-utils'
import {
  buildWorkflowIntervalTriggerConfig,
  parseWorkflowScheduleInterval,
} from '@ihui/shared/utils/workflow-schedule-input'
/** 触发类型(与后端 /workflows triggerType 同域)。 */
import { TRIGGER_KEYS, TRIGGER_OPTIONS, type WfTriggerType } from './workflow-triggers'

/** 工作流列表行(形状对齐 @ihui/api-client WorkflowRow;共享层不依赖 api-client,独立声明)。 */
export interface WorkflowListRow {
  id: string
  name: string
  description?: string
  triggerType: WfTriggerType
  triggerConfig?: Record<string, unknown> | null
  steps?: unknown[]
  isActive: boolean
  createdAt: string
}

/** 内联创建表单提交载荷(steps 已由屏内完成 JSON 校验)。 */
export interface WorkflowCreateInput {
  name: string
  description: string
  triggerType: WfTriggerType
  triggerConfig?: Record<string, unknown>
  steps: unknown[]
}

interface WorkflowListScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 点卡片进入详情(平台侧导航)。 */
  onOpen: (id: string) => void
  loading: boolean
  error: string | null
  items: WorkflowListRow[]
  onRefresh: () => void
  /** 创建:成功返回新工作流 id,失败返回 null(取数由平台薄壳层承担)。 */
  onCreate: (input: WorkflowCreateInput) => Promise<string | null>
}

const DEFAULT_STEPS_JSON = '[\n  { "name": "Step 1", "type": "echo", "input": "hello world" }\n]'

/**
 * 工作流列表共享屏(Wave1 workflows 域,对齐 web /workflows 三件套语义):
 * 头部返回 + 标题 + 新建入口;内联创建表单(名称/描述/触发四选一/步骤 JSON);
 * 卡片列表(名称 + 启停徽章 + 触发/步骤数/创建时间 + 描述);loading/error/empty/refresh 四态。
 */
export function WorkflowListScreen({
  t,
  colorScheme = 'light',
  onBack,
  onOpen,
  loading,
  error,
  items,
  onRefresh,
  onCreate,
}: WorkflowListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [trigger, setTrigger] = useState<WfTriggerType>('manual')
  const [scheduleInterval, setScheduleInterval] = useState('')
  const [stepsJson, setStepsJson] = useState(DEFAULT_STEPS_JSON)
  const [formErr, setFormErr] = useState<string | null>(null)
  const [toastError, setToastError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const resetForm = () => {
    setName('')
    setDesc('')
    setTrigger('manual')
    setScheduleInterval('')
    setStepsJson(DEFAULT_STEPS_JSON)
    setFormErr(null)
    setToastError(null)
  }

  const handleSubmit = async () => {
    if (submitting) return
    setFormErr(null)
    setToastError(null)
    if (!name.trim()) {
      setFormErr(t('workflowsPage.nameRequired'))
      return
    }
    let steps: unknown
    try {
      steps = JSON.parse(stepsJson)
    } catch {
      setFormErr(t('workflowsPage.stepsJsonInvalid'))
      return
    }
    if (!Array.isArray(steps)) {
      setFormErr(t('workflowsPage.stepsJsonInvalid'))
      return
    }
    let triggerConfig: Record<string, unknown> | undefined
    if (trigger === 'schedule') {
      const interval = parseWorkflowScheduleInterval(scheduleInterval)
      if (!interval.ok) {
        setFormErr(t('workflowsPage.scheduleIntervalInvalid'))
        return
      }
      triggerConfig = buildWorkflowIntervalTriggerConfig(null, interval.minutes)
    }
    setSubmitting(true)
    const id = await onCreate({
      name: name.trim(),
      description: desc.trim(),
      triggerType: trigger,
      ...(triggerConfig ? { triggerConfig } : {}),
      steps,
    })
    setSubmitting(false)
    if (id) {
      resetForm()
      setCreateOpen(false)
      onOpen(id)
    } else {
      setToastError(t('workflowsPage.createdFailed'))
    }
  }

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('workflowsPage.title')}
      actions={
        <HeaderIconButton
          icon={Plus}
          onPress={() => setCreateOpen((o) => !o)}
          accessibilityLabel={t('workflowsPage.create')}
          colorScheme={colorScheme}
        />
      }
      colorScheme={colorScheme}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        refreshControl={<Refreshable refreshing={loading && !error} onRefresh={onRefresh} />}
      >
        <ErrorToast message={toastError} />

        {createOpen ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('workflowsPage.createTitle')}</Text>
            <Text style={styles.formDesc}>{t('workflowsPage.createDesc')}</Text>

            <Text style={styles.fieldLabel}>{t('workflowsPage.fieldName')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={t('workflowsPage.fieldName')}
              placeholderTextColor={tk.text.secondary}
            />

            <Text style={styles.fieldLabel}>{t('workflowsPage.fieldDesc')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.inputMultiline]}
              value={desc}
              onChangeText={setDesc}
              multiline
              placeholder={t('workflowsPage.fieldDesc')}
              placeholderTextColor={tk.text.secondary}
            />

            <Text style={styles.fieldLabel}>{t('workflowsPage.fieldTrigger')}</Text>
            <View style={styles.chipRow}>
              {TRIGGER_OPTIONS.map((opt) => (
                <OptionChip
                  key={opt}
                  selected={trigger === opt}
                  role="radio"
                  onPress={() => setTrigger(opt)}
                  label={t(TRIGGER_KEYS[opt])}
                  variant="solid"
                  palette={{
                    activeBg: tk.brand.cta,
                    activeBorder: tk.line.selected,
                    activeText: tk.brand.ctaForeground,
                    activeWeight: FONT_WEIGHTS.semibold,
                    inactiveBg: tk.surface.muted,
                    inactiveBorder: tk.line.containerStrong,
                    inactiveText: tk.text.secondary,
                    inactiveWeight: FONT_WEIGHTS.regular,
                  }}
                  style={styles.chip}
                  textStyle={styles.chipText}
                />
              ))}
            </View>

            {trigger === 'schedule' ? (
              <>
                <Text style={styles.fieldLabel}>{t('workflowsPage.scheduleInterval')}</Text>
                <TextField
                  colorScheme={colorScheme}
                  style={styles.input}
                  value={scheduleInterval}
                  onChangeText={setScheduleInterval}
                  keyboardType="number-pad"
                  placeholder={t('workflowsPage.scheduleIntervalPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                />
                <Text style={styles.metaText}>{t('workflowsPage.scheduleHint')}</Text>
              </>
            ) : null}

            <Text style={styles.fieldLabel}>{t('workflowsPage.fieldSteps')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.stepsInput]}
              value={stepsJson}
              onChangeText={setStepsJson}
              multiline
              autoCorrect={false}
              placeholderTextColor={tk.text.secondary}
            />

            {formErr ? <FieldError message={formErr} colorScheme={colorScheme} /> : null}

            <View style={styles.formActions}>
              <Button
                variant="tertiary"
                style={styles.secondaryBtn}
                disabled={submitting}
                onPress={() => {
                  resetForm()
                  setCreateOpen(false)
                }}
              >
                <Text style={styles.secondaryBtnText}>{t('workflowsPage.createCancel')}</Text>
              </Button>
              <Button disabled={submitting} onPress={() => void handleSubmit()}>
                {t('workflowsPage.createSubmit')}
              </Button>
            </View>
          </View>
        ) : null}

        {error && !loading ? (
          <ErrorState
            dense
            message={error}
            onRetry={onRefresh}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : loading && items.length === 0 ? (
          <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <EmptyState
              colorScheme={colorScheme}
              bare
              title={t('workflowsPage.empty')}
              barePadding="none"
              bareTone="secondary"
            />
          </View>
        ) : (
          items.map((w) => {
            const stepCount = Array.isArray(w.steps) ? w.steps.length : 0
            return (
              <Tappable
                key={w.id}
                style={styles.card}
                accessibilityRole="button"
                onPress={() => onOpen(w.id)}
              >
                <View style={styles.cardHead}>
                  <View style={styles.iconBox}>
                    <Workflow size={ICON_SIZES.lg} color={tk.brandAccent.deep} strokeWidth={2} />
                  </View>
                  <Text style={styles.cardTitleText} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <View
                    style={[styles.badge, w.isActive ? styles.badgeActive : styles.badgeInactive]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        w.isActive ? styles.badgeTextActive : styles.badgeTextInactive,
                      ]}
                    >
                      {w.isActive
                        ? t('workflowsPage.statusActive')
                        : t('workflowsPage.statusInactive')}
                    </Text>
                  </View>
                </View>
                <Text style={styles.descText}>{w.description || '-'}</Text>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Zap size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                    <Text style={styles.metaText}>{t(TRIGGER_KEYS[w.triggerType])}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <ListChecks size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                    <Text style={styles.metaText}>
                      {t('workflowsPage.stepsCount', { count: stepCount })}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Clock size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                    <Text style={styles.metaText}>{formatDateTimeYmdHmRaw(w.createdAt)}</Text>
                  </View>
                </View>
              </Tappable>
            )
          })
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: ReturnType<typeof getTokens>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    card: {
      ...cardSurface(tk),

      padding: rnSpacingFor.cardPad,
      gap: rnSpacing['sm-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    iconBox: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    cardTitleText: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    descText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    badge: {
      ...badgeBox,
    },
    badgeText: {
      ...badgeTextStyle,
    },
    badgeActive: { backgroundColor: tk.success.light },
    badgeTextActive: { color: tk.success.deepText },
    badgeInactive: { backgroundColor: tk.surface.muted },
    badgeTextInactive: { color: tk.text.secondary },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['md-loose'] },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    formDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.xs,
    },
    input: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: { minHeight: rnSpacing['2xs'] * 28, textAlignVertical: 'top' },
    stepsInput: {
      minHeight: rnSpacing['2xs'] * 48,
      textAlignVertical: 'top',
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.label.size,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
    },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    secondaryBtn: {
      alignSelf: 'flex-start',
    },
    secondaryBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    emptyBox: {
      borderWidth: STROKE_WIDTH.hairline,
      borderStyle: 'dashed',
      borderColor: tk.line.containerStrong,
      borderRadius: rnRadiusFor.card,
      paddingVertical: rnSpacing['3xl'],
      alignItems: 'center',
    },
    // emptyText 已收编到共享 EmptyState bare 档(2026-12-14);emptyBox 的虚线框属本屏视觉,保留。
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
