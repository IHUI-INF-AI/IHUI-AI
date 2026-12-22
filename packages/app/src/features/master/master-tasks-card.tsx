// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useState } from 'react'
import { Button, Input, Loading, Tappable } from '@ihui/ui-native'

/**
 * 「我的任务」的一张任务卡（2026-12-10 O76 第三十一刀），从屏内列表体原样抽出。
 *
 * 只管画：状态徽章、目标、元信息、步骤按需展开、底部控制/查看入口。
 * 取数、暂停继续、详情弹窗全部经回调交回宿主与屏本体。
 */
import { Activity, ChevronDown, ChevronRight, GitBranchPlus } from 'lucide-react-native'
import { Text, View, type ViewStyle } from 'react-native'
import {
  cleanRunErrorText,
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  readableAgentName,
  stripInternalIds,
  type MasterRunStep,
  type MasterRunView,
  type RunFollowupKind,
} from '@ihui/shared'
import type { AppThemeTokens } from '../../theme/tokens'
import { fmtDuration, runAgentName, shortTime, toneBg, toneColor } from './master-tasks-meta'
import type { createTaskStyles } from './master-tasks-styles'
import { ICON_SIZES } from '@ihui/design-tokens'
import { FieldError } from '../../components/FieldError'
import { useAppColorScheme } from '../../theme/color-scheme'

export function MasterTaskCard({
  run,
  t,
  tk,
  styles,
  locale,
  expandedId,
  steps,
  stepsLoading,
  controlBusy,
  controlError,
  talkBusy,
  talkError,
  onTalk,
  onFollowupRun,
  onSelectRun,
  onInspect,
  onControlRun,
  onToggle,
  onControl,
}: {
  run: MasterRunView
  t: (key: string, values?: Record<string, unknown>) => string
  tk: AppThemeTokens
  styles: ReturnType<typeof createTaskStyles>
  locale: string
  expandedId: string | null
  steps: Record<string, MasterRunStep[]>
  stepsLoading: string | null
  controlBusy: string
  controlError: { runId: string; message: string } | null
  talkBusy: string
  talkError: { runId: string; message: string } | null
  onTalk?: (runId: string, message: string) => Promise<boolean>
  /** 2026-12-16：失败任务给「原样重试 / 换人重跑 / 我接手」三条恢复路（与 Web 同文案）。 */
  onFollowupRun?: (run: MasterRunView, kind: RunFollowupKind) => void
  onSelectRun?: (run: MasterRunView) => void
  onInspect?: (run: MasterRunView) => void
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  onToggle: (run: MasterRunView) => void
  onControl: (runId: string, action: 'pause' | 'resume' | 'stop') => void
}) {
  const [talking, setTalking] = useState(false)
  const colorScheme = useAppColorScheme()
  const [talkText, setTalkText] = useState('')
  const tone = masterStatusTone(run.status)
  const expanded = expandedId === run.id
  const active = isMasterRunActive(run.status)
  const goal = stripInternalIds(run.goal || run.definitionName || '')
  const mine = steps[run.id] ?? []
  return (
    <Tappable
      key={run.id}
      onPress={() => (onSelectRun ? onSelectRun(run) : void onToggle(run))}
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
          <Activity size={ICON_SIZES.sm} color={toneColor(tk, tone)} style={styles.pulse} />
        ) : null}
        <Text style={styles.time}>{shortTime(run.createdAt, locale)}</Text>
      </View>

      <Text style={styles.goal} numberOfLines={expanded ? undefined : 3}>
        {goal}
      </Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaItem}>{runAgentName(run, t('masterTasks.agentFallback'))}</Text>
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

      {run.errorMessage ? <FieldError colorScheme={colorScheme} message={cleanRunErrorText(run.errorMessage)} /> : null}
      {controlError?.runId === run.id ? <FieldError colorScheme={colorScheme} message={controlError.message} /> : null}
      {talkError?.runId === run.id ? <FieldError colorScheme={colorScheme} message={talkError.message} /> : null}
      {active && onTalk && talking ? (
        <View style={styles.talkRow}>
          <Input
            plain
            style={styles.talkInput}
            value={talkText}
            onChangeText={setTalkText}
            placeholder={t('masterTasks.talkPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            editable={talkBusy === ''}
            accessibilityLabel={t('masterTasks.talkPlaceholder')}
          />
          <Tappable
            onPress={() => {
              const message = talkText.trim()
              if (!message) return
              void onTalk(run.id, message).then((ok) => {
                if (ok) {
                  setTalkText('')
                  setTalking(false)
                }
              })
            }}
            disabled={talkBusy !== '' || talkText.trim() === ''}
            style={styles.footAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterTasks.talkSend')}
          >
            <Text style={[styles.footActionText, { color: tk.text.primary }]}>
              {talkBusy === run.id ? '…' : t('masterTasks.talkSend')}
            </Text>
          </Tappable>
        </View>
      ) : null}

      {expanded ? (
        <View style={styles.steps}>
          <View style={styles.stepsHead}>
            <GitBranchPlus size={ICON_SIZES.xs} color={tk.text.secondary} />
            <Text style={styles.stepsTitle}>{t('masterTasks.steps')}</Text>
          </View>
          {stepsLoading === run.id ? (
            <View style={styles.stepRow}>
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
              <Text style={styles.stepText}>{t('masterTasks.loadingSteps')}</Text>
            </View>
          ) : mine.length === 0 ? (
            <Text style={styles.stepEmpty}>{t('masterTasks.noSteps')}</Text>
          ) : (
            mine.slice(0, 24).map((step, idx) => (
              <View key={`${run.id}-${idx}`} style={styles.stepRow}>
                <ChevronRight size={ICON_SIZES.xs} color={tk.text.secondary} />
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

      {onFollowupRun && !active && run.status !== 'blocked' ? (
        <View style={styles.followupRow}>
          {run.status === 'failed'
            ? ([
                ['retry', 'masterTasks.retry'],
                ['reassign', 'masterTasks.reassign'],
                ['takeover', 'masterTasks.takeover'],
              ] as const).map(([kind, key]) => (
                <Button
                  key={kind}
                  variant="ghost"
                  size="mini"
                  onPress={() => onFollowupRun(run, kind)}
                  accessibilityLabel={t(key)}
                >
                  {t(key)}
                </Button>
              ))
            : null}
          <Button
            variant="ghost"
            size="mini"
            onPress={() => onFollowupRun(run, 'recap')}
            accessibilityLabel={t('masterTasks.recap')}
          >
            {t('masterTasks.recap')}
          </Button>
        </View>
      ) : null}

      <View style={styles.cardFoot}>
        {onControlRun && active ? (
          <>
            {run.status === 'paused' ? (
              <Tappable
                onPress={() => void onControl(run.id, 'resume')}
                disabled={controlBusy !== ''}
                style={styles.footAction as ViewStyle}
                accessibilityRole="button"
              >
                <Text style={styles.footActionText}>{t('masterTasks.resume')}</Text>
              </Tappable>
            ) : (
              <Tappable
                onPress={() => void onControl(run.id, 'pause')}
                disabled={controlBusy !== ''}
                style={styles.footAction as ViewStyle}
                accessibilityRole="button"
              >
                <Text style={styles.footActionText}>{t('masterTasks.pause')}</Text>
              </Tappable>
            )}
            <Tappable
              onPress={() => void onControl(run.id, 'stop')}
              disabled={controlBusy !== ''}
              style={styles.footAction as ViewStyle}
              accessibilityRole="button"
            >
              <Text style={[styles.footActionText, { color: tk.danger.deepText }]}>
                {t('masterTasks.stop')}
              </Text>
            </Tappable>
          </>
        ) : null}
        {onControlRun && active && onTalk ? (
          <Tappable
            onPress={() => setTalking((prev) => !prev)}
            disabled={controlBusy !== ''}
            style={styles.footAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterTasks.talk')}
          >
            <Text style={styles.footActionText}>{t('masterTasks.talk')}</Text>
          </Tappable>
        ) : null}
        {onInspect ? (
          <Tappable
            onPress={() => onInspect(run)}
            style={styles.footAction as ViewStyle}
            accessibilityRole="button"
          >
            <Text style={styles.footActionText}>{t('masterTasks.inspect')}</Text>
          </Tappable>
        ) : null}
        {onSelectRun ? (
          <Text style={styles.openHint}>{t('masterTasks.open')}</Text>
        ) : (
          <Tappable
            onPress={() => void onToggle(run)}
            style={styles.footAction as ViewStyle}
            accessibilityRole="button"
          >
            <ChevronDown
              size={ICON_SIZES.sm}
              color={tk.text.secondary}
              style={expanded ? styles.rotated : undefined}
            />
            <Text style={styles.expandText}>
              {expanded ? t('masterTasks.collapse') : t('masterTasks.expand')}
            </Text>
          </Tappable>
        )}
      </View>
    </Tappable>
  )
}
