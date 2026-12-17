// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Square,
  Trash2,
  Workflow,
  Zap,
} from 'lucide-react-native'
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
import { INST_STATUS_KEYS, instBadgeBg, instBadgeFg } from './instance-status'
import { BackChevron } from '../../components/BackChevron'
import { TextField } from '../../components/TextField'
import { EmptyState } from '../../components/ScreenStates'
import type { WorkflowListRow } from './WorkflowListScreen'
import { TRIGGER_KEYS, TRIGGER_OPTIONS, type WfTriggerType } from './workflow-triggers'
import type { WorkflowInstanceRow } from './WorkflowInstanceDetailScreen'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import {
  badgeBox,
  badgeTextStyle,
  cardSurface,
  Button,
  OptionChip,
  Refreshable,
} from '@ihui/ui-native'
import { formatDateTimeYmdHmRaw } from '@ihui/shared/utils/date-utils'
export interface WorkflowInfoInput {
  name: string
  description: string
  triggerType: WfTriggerType
}

export interface WorkflowDetailScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  workflow?: WorkflowListRow
  instances: WorkflowInstanceRow[]
  instTotal: number
  instPage: number
  instPageSize: number
  onRefresh: () => void
  onPage: (page: number) => void
  onOpenInstance: (id: string) => void
  /** 以下动作回传 null=成功、字符串=错误文案(由薄壳层落 API 并回传后端 error)。 */
  onTrigger: () => Promise<string | null>
  onToggleActive: (next: boolean) => Promise<string | null>
  onDelete: () => Promise<string | null>
  onSaveInfo: (input: WorkflowInfoInput) => Promise<string | null>
  onSaveSteps: (steps: unknown[]) => Promise<string | null>
  /** 步骤定义自定义渲染器(Web 传可视化 WorkflowEditor);不传走内置行渲染 + JSON 编辑 */
  renderDefinition?: () => ReactNode
  onCancelInstance: (id: string) => Promise<string | null>
  onRetryInstance: (id: string) => Promise<string | null>
}

const formatDateTime = (iso?: string) => formatDateTimeYmdHmRaw(iso)

/** 步骤行防御性取字段(后端 steps 为 unknown[])。 */
function stepFields(raw: unknown): { name: string; type: string; input: string } {
  const s = (raw ?? {}) as Record<string, unknown>
  const name = typeof s.name === 'string' && s.name ? s.name : '-'
  const type = typeof s.type === 'string' && s.type ? s.type : '-'
  const input =
    typeof s.input === 'string' ? s.input : s.input === undefined ? '-' : JSON.stringify(s.input)
  return { name, type, input }
}

/**
 * 工作流详情共享屏(对齐 web /workflows/[id]):
 * 头部信息(名称/描述/触发/启停徽章)+ 动作(触发/启停/删除确认/编辑基本信息);
 * tab「运行实例」(分页 + 状态徽章 + 起止 + 错误 + 查看详情/取消/重试)与
 * 「步骤定义」(行渲染 name/type/input;编辑态 = JSON textarea + 保存 PATCH)。
 */
export function WorkflowDetailScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  workflow,
  instances,
  instTotal,
  instPage,
  instPageSize,
  onRefresh,
  onPage,
  onOpenInstance,
  onTrigger,
  onToggleActive,
  onDelete,
  onSaveInfo,
  onSaveSteps,
  renderDefinition,
  onCancelInstance,
  onRetryInstance,
}: WorkflowDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [tab, setTab] = useState<'instances' | 'definition'>('instances')
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [editInfoMode, setEditInfoMode] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editTrigger, setEditTrigger] = useState<WfTriggerType>('manual')
  const [editStepsMode, setEditStepsMode] = useState(false)
  const [stepsText, setStepsText] = useState('[]')
  const [actionErr, setActionErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const runAction = async (fn: () => Promise<string | null>): Promise<boolean> => {
    if (busy) return false
    setBusy(true)
    setActionErr(null)
    const err = await fn()
    setBusy(false)
    setActionErr(err)
    return err === null
  }

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <Text>{t('workflowsPage.detailTitle')}</Text>
    </PageShell.Header>
  )

  if (error && !loading) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('workflowsPage.detailTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="workflows-hero"
        />
        <View style={[styles.card, styles.errorBox]}>
          <Text style={styles.errorText}>{error}</Text>
          <Button
            variant="secondary"
            size="regular"
            style={styles.secondaryBtn}
            onPress={onRefresh}
          >
            <Text style={styles.secondaryBtnText}>{t('common.retry')}</Text>
          </Button>
        </View>
      </PageShell>
    )
  }

  if (loading && !workflow) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('workflowsPage.detailTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="workflows-hero"
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <View style={styles.skeletonRow} />
            <View style={styles.skeletonRow} />
          </View>
        </ScrollView>
      </PageShell>
    )
  }

  const wf = workflow!
  const steps = Array.isArray(wf.steps) ? wf.steps : []
  const totalPages = Math.max(1, Math.ceil(instTotal / instPageSize))

  const startEditInfo = () => {
    setEditName(wf.name)
    setEditDesc(wf.description ?? '')
    setEditTrigger(wf.triggerType)
    setEditInfoMode(true)
    setActionErr(null)
  }

  const startEditSteps = () => {
    setStepsText(JSON.stringify(steps, null, 2))
    setEditStepsMode(true)
    setActionErr(null)
  }

  const handleSaveSteps = async () => {
    let parsed: unknown
    try {
      parsed = JSON.parse(stepsText)
    } catch {
      setActionErr(t('workflowsPage.stepsJsonInvalid'))
      return
    }
    if (!Array.isArray(parsed)) {
      setActionErr(t('workflowsPage.stepsJsonInvalid'))
      return
    }
    const ok = await runAction(() => onSaveSteps(parsed as unknown[]))
    if (ok) setEditStepsMode(false)
  }

  const handleSaveInfo = async () => {
    if (!editName.trim()) {
      setActionErr(t('workflowsPage.nameRequired'))
      return
    }
    const ok = await runAction(() =>
      onSaveInfo({ name: editName.trim(), description: editDesc.trim(), triggerType: editTrigger }),
    )
    if (ok) setEditInfoMode(false)
  }

  const handleDelete = async () => {
    const ok = await runAction(onDelete)
    if (ok) setDeleteConfirm(false)
  }

  return (
    <PageShell style={styles.container} header={header}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('workflowsPage.detailTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="workflows-hero"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        refreshControl={<Refreshable refreshing={loading} onRefresh={onRefresh} />}
      >
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.iconBox}>
              <Workflow size={ICON_SIZES.lg} color={tk.brandAccent.deep} strokeWidth={2} />
            </View>
            <View style={styles.headTexts}>
              <Text style={styles.wfTitle}>{wf.name}</Text>
              <Text style={styles.wfDesc}>{wf.description || '-'}</Text>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Zap size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                  <Text style={styles.metaText}>{t(TRIGGER_KEYS[wf.triggerType])}</Text>
                </View>
                <View
                  style={[styles.badge, wf.isActive ? styles.badgeActive : styles.badgeInactive]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      wf.isActive ? styles.badgeTextActive : styles.badgeTextInactive,
                    ]}
                  >
                    {wf.isActive
                      ? t('workflowsPage.statusActive')
                      : t('workflowsPage.statusInactive')}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {editInfoMode ? (
            <View style={styles.formBlock}>
              <Text style={styles.fieldLabel}>{t('workflowsPage.fieldName')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder={t('workflowsPage.fieldName')}
                placeholderTextColor={tk.text.secondary}
              />
              <Text style={styles.fieldLabel}>{t('workflowsPage.fieldDesc')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={[styles.input, styles.inputMultiline]}
                value={editDesc}
                onChangeText={setEditDesc}
                multiline
                placeholder={t('workflowsPage.fieldDesc')}
                placeholderTextColor={tk.text.secondary}
              />
              <Text style={styles.fieldLabel}>{t('workflowsPage.fieldTrigger')}</Text>
              <View style={styles.chipRow}>
                {TRIGGER_OPTIONS.map((opt) => (
                  <OptionChip
                    key={opt}
                    selected={editTrigger === opt}
                    role="radio"
                    onPress={() => setEditTrigger(opt)}
                    label={t(TRIGGER_KEYS[opt])}
                    variant="solid"
                    palette={{
                      activeBg: tk.brand.cta,
                      activeBorder: tk.stroke.selected,
                      activeText: tk.brand.ctaForeground,
                      activeWeight: FONT_WEIGHTS.semibold,
                      inactiveBg: tk.surface.inputBg,
                      inactiveBorder: tk.stroke.strong,
                      inactiveText: tk.text.secondary,
                      inactiveWeight: FONT_WEIGHTS.regular,
                    }}
                    style={styles.chip}
                    textStyle={styles.chipText}
                  />
                ))}
              </View>
              <View style={styles.formActions}>
                <Button
                  variant="secondary"
                  size="regular"
                  style={styles.secondaryBtn}
                  disabled={busy}
                  onPress={() => setEditInfoMode(false)}
                >
                  <Text style={styles.secondaryBtnText}>{t('workflowsPage.cancelAction')}</Text>
                </Button>
                <Button
                  variant="default"
                  size="regular"
                  style={[styles.primaryBtn, busy && styles.btnDisabled]}
                  disabled={busy}
                  onPress={() => void handleSaveInfo()}
                >
                  <Text style={styles.primaryBtnText}>{t('workflowsPage.saveInfo')}</Text>
                </Button>
              </View>
            </View>
          ) : (
            <View style={styles.actionRow}>
              <Button
                variant="secondary"
                size="regular"
                style={styles.outlineBtn}
                disabled={busy}
                onPress={startEditInfo}
              >
                <Info size={ICON_SIZES.md} color={tk.text.medium} strokeWidth={2} />
                <Text style={styles.outlineBtnText}>{t('workflowsPage.editInfo')}</Text>
              </Button>
              <Button
                variant="secondary"
                size="regular"
                style={styles.outlineBtn}
                disabled={busy}
                onPress={() => void runAction(() => onToggleActive(!wf.isActive))}
              >
                <Text style={styles.outlineBtnText}>
                  {wf.isActive ? t('workflowsPage.deactivate') : t('workflowsPage.activate')}
                </Text>
              </Button>
              <Button
                variant="default"
                size="regular"
                style={[styles.primaryBtn, (busy || !wf.isActive) && styles.btnDisabled]}
                disabled={busy || !wf.isActive}
                onPress={() => void runAction(onTrigger)}
              >
                <Play size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2.4} />
                <Text style={styles.primaryBtnText}>{t('workflowsPage.triggerNow')}</Text>
              </Button>
              <Button
                variant="destructive-soft"
                size="sm"
                style={styles.iconSquare}
                accessibilityLabel={t('workflowsPage.deleteWorkflow')}
                disabled={busy}
                onPress={() => {
                  setDeleteConfirm(true)
                  setActionErr(null)
                }}
              >
                <Trash2 size={ICON_SIZES.md} color={tk.danger.DEFAULT} strokeWidth={2} />
              </Button>
            </View>
          )}

          {deleteConfirm ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>
                {t('workflowsPage.deleteConfirmText', { name: wf.name })}
              </Text>
              <View style={styles.formActions}>
                <Button
                  variant="secondary"
                  size="regular"
                  style={styles.secondaryBtn}
                  onPress={() => setDeleteConfirm(false)}
                >
                  <Text style={styles.secondaryBtnText}>{t('workflowsPage.cancelAction')}</Text>
                </Button>
                <Button
                  variant="destructive-soft"
                  size="sm"
                  style={styles.dangerBtn}
                  disabled={busy}
                  onPress={() => void handleDelete()}
                >
                  {t('workflowsPage.deleteWorkflow')}
                </Button>
              </View>
            </View>
          ) : null}

          {actionErr ? <Text style={styles.errorText}>{actionErr}</Text> : null}
        </View>

        {/* 运行记录/流程定义切换走全仓唯一分段页签 */}
        <SegmentedTabs
          testID="workflow-detail-tab-switch"
          colorScheme={colorScheme}
          value={tab}
          onChange={(id) => {
            setTab(id as 'instances' | 'definition')
            if (id === 'instances') setEditStepsMode(false)
          }}
          style={styles.tabsSwitch}
          items={[
            { id: 'instances', label: t('workflowsPage.tabInstances') },
            { id: 'definition', label: t('workflowsPage.tabDefinition') },
          ]}
        />

        {tab === 'instances' ? (
          <View style={styles.card}>
            {instances.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                bare
                title={t('workflowsPage.noInstances')}
                bareSize="body"
                bareTone="secondary"
                barePadding="none"
              />
            ) : (
              instances.map((i) => (
                <View key={i.id} style={styles.instRow}>
                  <View style={styles.instHead}>
                    <View style={[styles.badge, { backgroundColor: instBadgeBg(tk, i.status) }]}>
                      <Text style={[styles.badgeText, { color: instBadgeFg(tk, i.status) }]}>
                        {t(INST_STATUS_KEYS[i.status])}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.metaText}>
                    {`${t('workflowsPage.startedAt')}: ${formatDateTime(i.startedAt)}`}
                  </Text>
                  <Text style={styles.metaText}>
                    {`${t('workflowsPage.completedAt')}: ${formatDateTime(i.completedAt)}`}
                  </Text>
                  {i.error ? (
                    <Text style={styles.errorText}>
                      {`${t('workflowsPage.errorLabel')}: ${i.error}`}
                    </Text>
                  ) : null}
                  <View style={styles.instActions}>
                    <Button
                      variant="ghost"
                      size="mini"
                      style={styles.linkBtn}
                      onPress={() => onOpenInstance(i.id)}
                    >
                      <Text style={styles.linkBtnText}>{t('workflowsPage.viewInstance')}</Text>
                    </Button>
                    {(i.status === 'running' || i.status === 'pending') && (
                      <Button
                        variant="ghost"
                        size="mini"
                        style={styles.linkBtn}
                        disabled={busy}
                        onPress={() => void runAction(() => onCancelInstance(i.id))}
                      >
                        <Square size={ICON_SIZES.sm} color={tk.warning.amberText} strokeWidth={2} />
                        <Text style={[styles.linkBtnText, { color: tk.warning.amberText }]}>
                          {t('workflowsPage.cancelAction')}
                        </Text>
                      </Button>
                    )}
                    {(i.status === 'failed' || i.status === 'cancelled') && (
                      <Button
                        variant="ghost"
                        size="mini"
                        style={styles.linkBtn}
                        disabled={busy}
                        onPress={() => void runAction(() => onRetryInstance(i.id))}
                      >
                        <Text style={styles.linkBtnText}>{t('common.retry')}</Text>
                      </Button>
                    )}
                  </View>
                </View>
              ))
            )}
            {totalPages > 1 ? (
              <View style={styles.pageRow}>
                <Button
                  variant="ghost"
                  size="sm"
                  style={styles.pageBtn}
                  disabled={instPage <= 1}
                  onPress={() => onPage(Math.max(1, instPage - 1))}
                >
                  <ChevronLeft
                    size={ICON_SIZES.md}
                    color={instPage <= 1 ? tk.text.secondary : tk.text.medium}
                    strokeWidth={2.4}
                  />
                  <Text style={[styles.pageBtnText, instPage <= 1 && styles.pageBtnDisabled]}>
                    {t('workflowsPage.prev')}
                  </Text>
                </Button>
                <Text style={styles.pageInfo}>{`${instPage} / ${totalPages}`}</Text>
                <Button
                  variant="ghost"
                  size="sm"
                  style={styles.pageBtn}
                  disabled={instPage >= totalPages}
                  onPress={() => onPage(Math.min(totalPages, instPage + 1))}
                >
                  <Text
                    style={[styles.pageBtnText, instPage >= totalPages && styles.pageBtnDisabled]}
                  >
                    {t('workflowsPage.next')}
                  </Text>
                  <ChevronRight
                    size={ICON_SIZES.md}
                    color={instPage >= totalPages ? tk.text.secondary : tk.text.medium}
                    strokeWidth={2.4}
                  />
                </Button>
              </View>
            ) : null}
          </View>
        ) : renderDefinition ? (
          <View style={styles.card}>{renderDefinition()}</View>
        ) : (
          <View style={styles.card}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>
                {editStepsMode ? t('workflowsPage.editSteps') : t('workflowsPage.tabDefinition')}
              </Text>
              {editStepsMode ? (
                <View style={styles.formActions}>
                  <Button
                    variant="secondary"
                    size="regular"
                    style={styles.secondaryBtn}
                    disabled={busy}
                    onPress={() => setEditStepsMode(false)}
                  >
                    <Text style={styles.secondaryBtnText}>{t('workflowsPage.cancelAction')}</Text>
                  </Button>
                  <Button
                    variant="default"
                    size="regular"
                    style={[styles.primaryBtn, busy && styles.btnDisabled]}
                    disabled={busy}
                    onPress={() => void handleSaveSteps()}
                  >
                    <Text style={styles.primaryBtnText}>{t('workflowsPage.save')}</Text>
                  </Button>
                </View>
              ) : (
                <Button
                  variant="secondary"
                  size="regular"
                  style={styles.outlineBtn}
                  onPress={startEditSteps}
                >
                  <Text style={styles.outlineBtnText}>{t('workflowsPage.editSteps')}</Text>
                </Button>
              )}
            </View>
            {editStepsMode ? (
              <TextField
                colorScheme={colorScheme}
                style={[styles.input, styles.stepsInput]}
                value={stepsText}
                onChangeText={setStepsText}
                multiline
                autoCorrect={false}
                placeholderTextColor={tk.text.secondary}
              />
            ) : steps.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                bare
                title={t('workflowsPage.noSteps')}
                bareSize="body"
                bareTone="secondary"
                barePadding="none"
              />
            ) : (
              steps.map((raw, idx) => {
                const s = stepFields(raw)
                return (
                  <View key={`${idx}-${s.name}`} style={styles.stepRow}>
                    <Text style={styles.stepIndex}>{`#${idx + 1}`}</Text>
                    <View style={styles.stepBody}>
                      <Text style={styles.stepName}>{s.name}</Text>
                      <Text style={styles.metaText}>{s.type}</Text>
                      <Text style={styles.stepInput} numberOfLines={2}>
                        {s.input}
                      </Text>
                    </View>
                  </View>
                )
              })
            )}
          </View>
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
      gap: rnSpacing.md,
    },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing['sm-loose'] },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    headTexts: { flex: 1, gap: rnSpacing.xs },
    wfTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    wfDesc: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['sm-loose'],
    },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    badge: { ...badgeBox },
    badgeText: { ...badgeTextStyle },
    badgeActive: { backgroundColor: tk.success.light },
    badgeTextActive: { color: tk.success.deepText },
    badgeInactive: { backgroundColor: tk.surface.muted },
    badgeTextInactive: { color: tk.text.secondary },
    actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    primaryBtn: {
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
    },
    primaryBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    outlineBtn: {
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.md,
    },
    outlineBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    dangerBtn: { gap: rnSpacing['xs-loose'] },
    /** 纯图标按钮:收成 40×40 方形(2026-11-23 用户定档) */
    iconSquare: {
      width: rnSpacing['4xl'],
      height: rnSpacing['4xl'],
      paddingHorizontal: rnSpacing.none,
    },
    btnDisabled: { opacity: 0.6 },
    confirmBox: {
      gap: rnSpacing.sm,
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.light,
    },
    confirmText: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
      lineHeight: rnType.label.lineHeight,
    },
    errorText: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
      lineHeight: rnType.label.lineHeight,
    },
    errorBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing['2xl'],
    },
    secondaryBtn: {
      alignSelf: 'center',
      paddingHorizontal: rnSpacing['md-loose'],
    },
    secondaryBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    skeletonRow: { height: 44, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted },
    formBlock: { gap: rnSpacing['xs-loose'] },
    formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.xs,
    },
    input: {
      borderWidth: STROKE_WIDTH.hairline,
      borderColor: tk.stroke.strong,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: { minHeight: 56, textAlignVertical: 'top' },
    stepsInput: {
      minHeight: 160,
      textAlignVertical: 'top',
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.label.size,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.hairline,
    },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    tabsSwitch: { marginBottom: rnSpacing['sm-loose'] },
    instRow: {
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['sm-loose'],
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
    },
    instHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    instActions: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    linkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    linkBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    pageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.md,
      paddingTop: rnSpacing.sm,
    },
    pageBtn: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    pageBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    pageBtnDisabled: { color: tk.text.medium },
    pageInfo: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    // emptyText 已收编到共享 EmptyState bare 档(2026-12-14:body/secondary,卡片内零内边距)。
    stepRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
    },
    stepIndex: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      width: 26,
    },
    stepBody: { flex: 1, gap: rnSpacing['2xs'] },
    stepName: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stepInput: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      lineHeight: rnType.caption.lineHeight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
