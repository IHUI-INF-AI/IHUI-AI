// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 会话目标卡 RN 腿(对齐 Web `apps/web/src/components/ai/goal-card.tsx` 的能力面):
// 目标文本/六档状态徽章/进度条/阻塞原因/自动续跑/暂停·恢复·完成·清除/折叠/编辑。
//
// 分层:
//  - 状态与读写盘在 `hooks/use-chat-goal`(服务端帧落点也在那里);
//  - 本文件只做渲染与两个必须打服务端的动作(暂停/恢复);
//  - 顶栏目标条 `GoalBanner` 是会话内常驻入口,不占顶栏图标位(顶栏已有 5 个图标)。

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Pause,
  Pencil,
  Play,
  Plus,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react-native'
import { controlGoalState, resumeSessionGoal } from '@ihui/api-client'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { TextField } from '@ihui/rn-app'
import {
  CloseButton,
  badgeBox,
  Button,
  ProgressBar,
  Tappable,
  badgeTextStyle,
} from '@ihui/ui-native'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import { rpx } from '../../utils/rpx'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import BottomPops from '../BottomPops'
import type { ChatGoal } from '../../hooks/use-chat-goal'
import type { GoalStatus } from '@ihui/types'

type NotifyKind = 'info' | 'success' | 'error'

function statusKey(status: GoalStatus): string {
  switch (status) {
    case 'active':
      return 'goalCard.statusActive'
    case 'paused':
      return 'goalCard.statusPaused'
    case 'blocked':
      return 'goalCard.statusBlocked'
    case 'done':
      return 'goalCard.statusDone'
    case 'usageLimited':
      return 'chat.goal.status.usageLimited'
    case 'budgetLimited':
      return 'chat.goal.status.budgetLimited'
  }
}

function statusTone(status: GoalStatus): { bg: string; fg: string } {
  switch (status) {
    case 'active':
      return { bg: tokens.success.lighter, fg: tokens.success.deepText }
    case 'paused':
      return { bg: tokens.warning.light, fg: tokens.warning.amberText }
    case 'blocked':
      return { bg: tokens.error.bg, fg: tokens.error.onBg }
    case 'done':
      return { bg: tokens.surface.muted, fg: tokens.brandAccent.deep }
    case 'usageLimited':
    case 'budgetLimited':
      return { bg: tokens.warning.light, fg: tokens.warning.amberText }
  }
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const min = Math.floor(sec / 60)
  const h = Math.floor(min / 60)
  if (h > 0) return `${h}h ${min % 60}m`
  if (min > 0) return `${min}m ${sec % 60}s`
  return `${sec}s`
}

export function GoalBanner({ goal, onPress }: { goal: ChatGoal; onPress: () => void }) {
  const { t } = useI18n()
  const tone = statusTone(goal.status)
  return (
    <Tappable
      style={s.banner}
      onPress={onPress}
      accessibilityLabel={t('goalCard.open')}
      accessibilityRole="button"
    >
      <Target size={ICON_SIZES.sm} color={tokens.brand.DEFAULT} />
      <Text style={s.bannerText} numberOfLines={1}>
        {goal.text}
      </Text>
      <View style={[s.badge, { backgroundColor: tone.bg }]}>
        <Text style={[s.badgeText, { color: tone.fg }]}>{t(statusKey(goal.status))}</Text>
      </View>
      <Text style={s.bannerProgress}>{goal.progress}%</Text>
      <ChevronRight size={ICON_SIZES.sm} color={tokens.text.medium} />
    </Tappable>
  )
}

export interface GoalCardProps {
  visible: boolean
  goal: ChatGoal | null
  conversationId: string | null
  onClose: () => void
  onSetGoal: (text: string) => void
  onRenameGoal: (text: string) => void
  onSetProgress: (progress: number) => void
  onAdvance: (delta: number) => void
  onAddBlocker: (text: string) => void
  onRemoveBlocker: (index: number) => void
  onSetStatus: (status: GoalStatus) => void
  onClear: () => void
  /** 自动续跑:把生成好的续跑指令交宿主直接发送(与 Web draftAutoSend 同语义) */
  onContinue: (prompt: string) => void
  notify: (kind: NotifyKind, message: string) => void
}

export function GoalCard(props: GoalCardProps) {
  const { t } = useI18n()
  const colorScheme = currentRnTheme()
  const [expanded, setExpanded] = useState(true)
  const [editing, setEditing] = useState(false)
  const [editDraft, setEditDraft] = useState('')
  const [blockerDraft, setBlockerDraft] = useState('')
  const [busy, setBusy] = useState<'pause' | 'resume' | null>(null)
  useEffect(() => {
    if (!props.visible) {
      setEditing(false)
      setBlockerDraft('')
      setBusy(null)
    }
  }, [props.visible])

  const goal = props.goal
  const achievedMs = useMemo(
    () => (goal ? (goal.elapsedMs ?? goal.updatedAt - goal.createdAt) : 0),
    [goal],
  )

  const handleResume = useCallback(async () => {
    if (!goal || busy) return
    const previous = goal.status
    props.onSetStatus('active')
    if (!props.conversationId) return
    setBusy('resume')
    try {
      const ack = await resumeSessionGoal(props.conversationId)
      if (ack.ok && ack.accepted) {
        props.notify('success', t('goalCard.resumeServerOk'))
        return
      }
      if (!ack.ok) return
      props.onSetStatus(previous)
      if (ack.reason === 'already_active') props.notify('info', t('goalCard.resumeAlreadyActive'))
      else if (ack.reason === 'terminal') props.notify('error', t('goalCard.resumeTerminal'))
      else if (ack.reason === 'no_goal') props.notify('error', t('goalCard.resumeNoGoal'))
      else props.notify('error', t('goalCard.resumeFailed', { message: ack.reason ?? '' }))
    } catch (e) {
      props.onSetStatus(previous)
      props.notify('error', t('goalCard.resumeFailed', { message: (e as Error)?.message ?? '' }))
    } finally {
      setBusy(null)
    }
  }, [busy, goal, props, t])

  const handlePause = useCallback(async () => {
    if (!goal || busy) return
    const previous = goal.status
    props.onSetStatus('paused')
    if (!props.conversationId) return
    setBusy('pause')
    const ack = await controlGoalState(props.conversationId, 'pause')
    setBusy(null)
    if (ack.ok) return
    if (ack.status === 404) {
      props.notify('info', t('goalCard.pauseLocalOnly'))
      return
    }
    props.onSetStatus(previous)
    props.notify('error', t('goalCard.pauseFailed', { message: ack.error ?? 'HTTP' }))
  }, [busy, goal, props, t])

  const handleContinue = useCallback(() => {
    if (!goal) return
    const blockersText =
      goal.blockers.length > 0 ? `,${t('goalCard.blockers')}: ${goal.blockers.join('; ')}` : ''
    props.onContinue(
      t('goalCard.continuePrompt', {
        goal: goal.text,
        progress: goal.progress,
        blockers: blockersText,
      }),
    )
  }, [goal, props, t])

  const startEditing = (): void => {
    if (!goal) return
    setEditDraft(goal.text)
    setEditing(true)
  }

  const saveEditing = (): void => {
    props.onRenameGoal(editDraft)
    setEditing(false)
  }

  return (
    <BottomPops
      visible={props.visible}
      onClose={props.onClose}
      showHeader={false}
      scroll={false}
      heightRatio={DIALOG_HEIGHT_RATIOS.extraTall}
    >
      {/* 遮罩/滑入/封顶/键盘避让交底座;标题行自画只为保留品牌色 Target 图标。 */}
      <View style={s.sheet}>
        <View style={s.chrome}>
          <Target size={ICON_SIZES.md} color={tokens.brand.DEFAULT} />
          <Text style={s.sheetTitle}>{t('goalCard.title')}</Text>
          <CloseButton
            hitSlop={8}
            onPress={props.onClose}
            accessibilityLabel={t('goalCard.close')}
          />
        </View>

        {!goal ? (
          <View style={s.empty}>
            <Target size={ICON_SIZES['3xl']} color={tokens.text.medium} />
            <Text style={s.emptyTitle}>{t('goalCard.empty')}</Text>
            <Text style={s.emptyHint}>{t('goalCard.emptyHint')}</Text>
            <TextField
              colorScheme={colorScheme}
              value={blockerDraft}
              onChangeText={setBlockerDraft}
              placeholder={t('goalCard.createPlaceholder')}
              style={s.createInput}
            />
            <Button
              variant="default"
              style={[s.action, !blockerDraft.trim() && s.disabled]}
              disabled={!blockerDraft.trim()}
              onPress={() => {
                const text = blockerDraft.trim()
                if (!text) return
                props.onSetGoal(text)
                setBlockerDraft('')
              }}
            >
              <Plus size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
              <Text style={[s.actionText, s.primaryActionText]}>{t('goalCard.create')}</Text>
            </Button>
          </View>
        ) : (
          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyInner}
            keyboardShouldPersistTaps="handled"
          >
            <View style={s.headRow}>
              <Target size={ICON_SIZES.md} color={tokens.brand.DEFAULT} />
              {editing ? (
                <TextField
                  colorScheme={colorScheme}
                  value={editDraft}
                  onChangeText={setEditDraft}
                  placeholder={t('goalCard.editPlaceholder')}
                  style={s.editInput}
                />
              ) : (
                <Text style={s.goalText}>{goal.text}</Text>
              )}
              <View style={[s.badge, { backgroundColor: statusTone(goal.status).bg }]}>
                <Text style={[s.badgeText, { color: statusTone(goal.status).fg }]}>
                  {t(statusKey(goal.status))}
                </Text>
              </View>
              {editing ? (
                <>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    hitSlop={6}
                    onPress={saveEditing}
                    accessibilityLabel={t('goalCard.editSave')}
                  >
                    <Check size={ICON_SIZES.md} color={tokens.success.deepText} />
                  </Button>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    hitSlop={6}
                    onPress={() => setEditing(false)}
                    accessibilityLabel={t('goalCard.editCancel')}
                  >
                    <X size={ICON_SIZES.md} color={tokens.text.medium} />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    hitSlop={6}
                    onPress={startEditing}
                    accessibilityLabel={t('goalCard.editAriaLabel')}
                  >
                    <Pencil size={ICON_SIZES.sm} color={tokens.text.medium} />
                  </Button>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    hitSlop={6}
                    onPress={() => setExpanded((v) => !v)}
                    accessibilityLabel={expanded ? t('goalCard.collapse') : t('goalCard.expand')}
                  >
                    {expanded ? (
                      <ChevronUp size={ICON_SIZES.md} color={tokens.text.medium} />
                    ) : (
                      <ChevronDown size={ICON_SIZES.md} color={tokens.text.medium} />
                    )}
                  </Button>
                </>
              )}
            </View>

            {expanded ? (
              <>
                {goal.status === 'done' ? (
                  <View style={s.doneBar}>
                    <CheckCircle2 size={ICON_SIZES.sm} color={tokens.brand.DEFAULT} />
                    <Text style={s.doneText}>
                      {t('goalCard.achievedInTime', {
                        totalTime: formatDuration(achievedMs),
                      })}
                    </Text>
                  </View>
                ) : null}

                <View style={s.section}>
                  <View style={s.sectionHead}>
                    <Text style={s.sectionLabel}>{t('goalCard.progress')}</Text>
                    <Text style={s.progressValue}>{goal.progress}%</Text>
                  </View>
                  <ProgressBar value={goal.progress} height={rpx(6)} radius={rnRadiusFor.chip} />
                  <View style={s.pillRow}>
                    <Tappable style={s.pill} onPress={() => props.onAdvance(-10)}>
                      <Text style={s.pillText}>-10</Text>
                    </Tappable>
                    <Tappable style={s.pill} onPress={() => props.onAdvance(10)}>
                      <Text style={s.pillText}>+10</Text>
                    </Tappable>
                    <Tappable
                      style={s.pill}
                      onPress={() => props.onSetProgress(goal.progress >= 100 ? 0 : 100)}
                    >
                      <Text style={s.pillText}>
                        {goal.progress >= 100
                          ? t('goalCard.resetProgress')
                          : t('goalCard.fullProgress')}
                      </Text>
                    </Tappable>
                  </View>
                </View>

                <View style={s.section}>
                  <Text style={s.sectionLabel}>
                    {t('goalCard.blockers')}
                    {goal.blockers.length === 0 ? (
                      <Text style={s.muted}> ({t('goalCard.noBlockers')})</Text>
                    ) : null}
                  </Text>
                  {goal.blockers.map((blocker, index) => (
                    <View key={`${index}-${blocker}`} style={s.blockerRow}>
                      <Text style={s.blockerText}>{blocker}</Text>
                      <Button
                        variant="icon-muted"
                        size="icon-3xs"
                        hitSlop={6}
                        onPress={() => props.onRemoveBlocker(index)}
                        accessibilityLabel={t('goalCard.blockerRemove')}
                      >
                        <X size={ICON_SIZES.sm} color={tokens.text.medium} />
                      </Button>
                    </View>
                  ))}
                  <View style={s.blockerInputRow}>
                    <TextField
                      colorScheme={colorScheme}
                      value={blockerDraft}
                      onChangeText={setBlockerDraft}
                      placeholder={t('goalCard.blockerPlaceholder')}
                      style={s.blockerInput}
                    />
                    <Tappable
                      style={[s.pill, !blockerDraft.trim() && s.disabled]}
                      disabled={!blockerDraft.trim()}
                      onPress={() => {
                        props.onAddBlocker(blockerDraft)
                        setBlockerDraft('')
                      }}
                    >
                      <Plus size={ICON_SIZES.xs} color={tokens.text.primary} />
                      <Text style={s.pillText}>{t('goalCard.blockerAdd')}</Text>
                    </Tappable>
                  </View>
                </View>

                <View style={s.actionRow}>
                  <Button variant="default" style={[s.action]} onPress={handleContinue}>
                    <Zap size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
                    <Text style={[s.actionText, s.primaryActionText]}>
                      {t('goalCard.continue')}
                    </Text>
                  </Button>
                  {goal.status === 'paused' ? (
                    <Button
                      variant="secondary"
                      size="mini"
                      style={s.action}
                      disabled={busy !== null}
                      onPress={() => void handleResume()}
                    >
                      <Play size={ICON_SIZES.sm} color={tokens.text.primary} />
                      <Text style={s.actionText}>{t('goalCard.resume')}</Text>
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="mini"
                      style={s.action}
                      disabled={busy !== null}
                      onPress={() => void handlePause()}
                    >
                      <Pause size={ICON_SIZES.sm} color={tokens.text.primary} />
                      <Text style={s.actionText}>{t('goalCard.pause')}</Text>
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="mini"
                    style={s.action}
                    onPress={() => props.onSetStatus('done')}
                  >
                    <CheckCircle2 size={ICON_SIZES.sm} color={tokens.text.primary} />
                    <Text style={s.actionText}>{t('goalCard.done')}</Text>
                  </Button>
                  <Button
                    variant="destructive"
                    size="mini"
                    style={[s.action, s.clearAction]}
                    onPress={props.onClear}
                  >
                    <Trash2 size={ICON_SIZES.sm} color={tokens.error.onBg} />
                    <Text style={[s.actionText, s.clearText]}>{t('goalCard.clear')}</Text>
                  </Button>
                </View>
              </>
            ) : null}
          </ScrollView>
        )}
      </View>
    </BottomPops>
  )
}

const s = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    marginHorizontal: rnSpacing['xs-loose'],
    marginTop: rnSpacing.xs,
    paddingHorizontal: rnSpacing['xs-loose'],
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.card,
  },
  bannerText: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
  },
  bannerProgress: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  badge: {
    ...badgeBox,
    flexShrink: 0,
  },
  badgeText: {
    ...badgeTextStyle,
  },
  // 底座 scroll=false 分支给的是裸 View(无内距、无标题行),内容内距与满高由本件给;
  // 圆角/底色/封顶/遮罩/滑入统一由 BottomPops 提供。
  sheet: {
    flex: 1,
    flexDirection: 'column',
    gap: rnSpacing.sm,
    padding: rnSpacing.md,
  },
  chrome: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexShrink: 0 },
  sheetTitle: {
    flex: 1,
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyInner: { gap: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.xs },
  goalText: {
    flex: 1,
    minWidth: 0,
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  editInput: {
    flex: 1,
    minHeight: rnControlHeight.compact,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.strong,
    backgroundColor: tokens.surface.inputBg,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  doneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brandAccent.deep,
  },
  doneText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.brandAccent.deep,
  },
  section: { gap: rnSpacing.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  muted: { color: tokens.text.medium },
  progressValue: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.strong,
  },
  pillText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.primary,
  },
  blockerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.error.bg,
  },
  blockerText: {
    flex: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.error.onBg,
  },
  blockerInputRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  blockerInput: {
    flex: 1,
    minHeight: rnControlHeight.compact,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.strong,
    backgroundColor: tokens.surface.inputBg,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    paddingTop: rnSpacing.xs,
  },
  action: {
    gap: rnSpacing['2xs'],
  },
  actionText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.primary,
  },
  primaryActionText: { color: tokens.brand.ctaForeground, fontWeight: FONT_WEIGHTS.medium },
  disabled: { opacity: 0.5 },
  clearAction: { marginLeft: 'auto' },
  clearText: { color: tokens.error.onBg },
  /* empty-exempt: 卡片内嵌表单空态(Target 28 + 标题 + 提示 + TextField + 新建按钮),不是整屏/列表空态排版族,共享 EmptyState 无此形态 */
  empty: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing.xl },
  /* empty-exempt: 同上,表单空态标题(body/primary,共享档无 body 标题档) */
  emptyTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  /* empty-exempt: 同上,表单空态提示(caption/行宽内边距,随表单列宽走) */
  emptyHint: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    textAlign: 'center',
    paddingHorizontal: rnSpacing.md,
  },
  createInput: {
    alignSelf: 'stretch',
    minHeight: rnControlHeight.touch,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.strong,
    backgroundColor: tokens.surface.inputBg,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
