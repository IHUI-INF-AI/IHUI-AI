// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「总管活动明细」抽屉（Y1-Q2-03，对齐 Web MasterActivityPanel）。
 *
 * 总管状态行点开后给出在跑 / 待确认 / 24h 失败三组明细：
 * 运行明细复用 useMasterPulse 同一份运行行，不另发请求；待确认直接引导去已有的「待你确认」屏。
 */
import { useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Activity, AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES } from '@ihui/design-tokens'
import { Button, CloseButton, OptionChip, Tappable } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { formatSessionTime } from './master-screen-chrome'
import type { MasterScreenPulse } from './master-screen-types'
import type { MasterPulseRunItem } from './use-master-pulse'
import { isMasterPulseActiveRun, isMasterPulseRecentFailure } from './use-master-pulse'
import type { RunFollowupKind } from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import { createMasterActivitySheetStyles } from './master-activity-sheet-styles'
import { useMasterT } from './master-i18n'
import { MasterRunRecoveryActions } from './master-run-recovery-actions'

type ActivityGroup = 'active' | 'pending' | 'failed'

function runName(run: MasterPulseRunItem, fallback: string): string {
  return run.definitionDisplayName?.trim() || run.definitionName?.trim() || fallback
}

export function MasterActivitySheet({
  open,
  onClose,
  styles,
  tk,
  pulse,
  onOpenTasks,
  onOpenApprovals,
  onFollowupRun,
  onRetryRun,
  onRetried,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  pulse?: MasterScreenPulse
  onOpenTasks?: () => void
  onOpenApprovals?: () => void
  /** 失败行三选一（原样重试 / 换人重跑 / 改要求），与 Web 活动面板同口径。 */
  onFollowupRun?: (run: MasterPulseRunItem, kind: RunFollowupKind, revisedGoal?: string) => void
  onRetryRun?: (runId: string, reassignTo?: string) => Promise<void>
  onRetried?: () => void
}) {
  const t = useMasterT()
  const ownStyles = useMemo(() => createMasterActivitySheetStyles(tk), [tk])
  const [group, setGroup] = useState<ActivityGroup>(() =>
    (pulse?.active ?? 0) > 0 ? 'active' : (pulse?.pending ?? 0) > 0 ? 'pending' : 'failed',
  )

  const chipPalette = {
    activeBg: tk.brand.cta,
    activeBorder: tk.line.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.line.container,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }

  const runs = pulse?.items ?? []
  const activeRuns = runs.filter((run) => isMasterPulseActiveRun(run)).slice(0, 6)
  const failedRuns = runs.filter((run) => isMasterPulseRecentFailure(run)).slice(0, 6)
  const pending = pulse?.pending ?? 0
  const active = pulse?.active ?? 0
  const failed = pulse?.failed ?? 0
  const phase = pulse?.phase ?? 'ready'
  const unavailable = phase === 'error' || pulse?.missing === 'runs'

  if (!open) return null

  const tabs: Array<{ key: ActivityGroup; label: string; count: number; icon: typeof Activity }> = [
    { key: 'active', label: t('master.pulse.activityActiveTab'), count: active, icon: Activity },
    { key: 'pending', label: t('master.pulse.activityPendingTab'), count: pending, icon: ShieldAlert },
    { key: 'failed', label: t('master.pulse.activityFailedTab'), count: failed, icon: AlertTriangle },
  ]

  const openTask = () => {
    onOpenTasks?.()
    onClose()
  }

  const renderRun = (run: MasterPulseRunItem, variant: 'active' | 'failed', index: number) => {
    const name = runName(run, t('master.common.unnamedAgent'))
    const time = formatSessionTime(run.createdAt)
    const detail =
      variant === 'failed'
        ? run.errorMessage?.trim() || t('master.pulse.activityFailedNoReason')
        : run.goal?.trim() ?? ''
    const body = (
      <>
        <View style={ownStyles.rowHead}>
          <Text style={ownStyles.title}>{name}</Text>
          {time ? <Text style={ownStyles.meta}>{time}</Text> : null}
        </View>
        {detail ? <Text style={ownStyles.detail}>{detail}</Text> : null}
      </>
    )
    const runKey = run.id ?? `${variant}-${index}`
    if (variant === 'failed' && (onFollowupRun || onRetryRun)) {
      return (
        <View key={runKey} style={ownStyles.row} testID={`master-activity-run-${runKey}`}>
          {onOpenTasks ? (
            <Tappable
              onPress={openTask}
              accessibilityRole="button"
              accessibilityLabel={`${name}${time ? ` · ${time}` : ''}`}
            >
              {body}
            </Tappable>
          ) : (
            body
          )}
          <MasterRunRecoveryActions
            t={t}
            tk={tk}
            initialGoal={run.goal ?? run.definitionName ?? ''}
            runId={run.id}
            onRetryRun={onRetryRun}
            onRetried={onRetried}
            onFollowup={(kind, revisedGoal) => onFollowupRun?.(run, kind, revisedGoal)}
            testID={`master-activity-recovery-${runKey}`}
          />
        </View>
      )
    }
    return (
      <Tappable
        key={runKey}
        style={ownStyles.row}
        onPress={onOpenTasks ? openTask : undefined}
        disabled={!onOpenTasks}
        accessibilityRole={onOpenTasks ? 'button' : undefined}
        accessibilityLabel={onOpenTasks ? `${name}${time ? ` · ${time}` : ''}` : undefined}
      >
        {body}
      </Tappable>
    )
  }

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.pulse.activityCloseA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View style={ownStyles.headerRow}>
            <Activity size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.sheetTitle}>{t('master.pulse.activityTitle')}</Text>
          </View>
          <Button
            variant="icon-muted"
            size="icon"
            onPress={() => pulse?.refresh?.()}
            disabled={!pulse?.refresh || pulse?.refreshing === true}
            accessibilityLabel={t('master.pulse.activityRefreshA11y')}
          >
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
          </Button>
          <CloseButton onPress={onClose} accessibilityLabel={t('master.pulse.activityCloseA11y')} />
        </View>

        <View style={ownStyles.body}>
          <View style={ownStyles.tabs}>
            {tabs.map((tab) => (
              <OptionChip
                key={tab.key}
                selected={group === tab.key}
                role="radio"
                onPress={() => setGroup(tab.key)}
                accessibilityLabel={`${tab.label} ${tab.count}`}
                label={`${tab.label} ${tab.count}`}
                variant="outline"
                palette={chipPalette}
              />
            ))}
          </View>

          {group === 'pending' ? (
            <View style={ownStyles.row}>
              <Text style={ownStyles.detail}>
                {t('master.pulse.activityPendingHint', { count: pending })}
              </Text>
              {onOpenApprovals ? (
                <View style={ownStyles.footer}>
                  <Button
                    variant="tertiary"
                    size="sm"
                    onPress={() => {
                      onOpenApprovals()
                      onClose()
                    }}
                    accessibilityLabel={t('master.pulse.activityOpenApprovals')}
                  >
                    <Text>{t('master.pulse.activityOpenApprovals')}</Text>
                  </Button>
                </View>
              ) : null}
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={ownStyles.listContent}>
              {unavailable ? (
                <Text style={ownStyles.empty}>
                  {phase === 'loading' ? t('master.chrome.loading') : t('master.pulse.activityUnknown')}
                </Text>
              ) : (group === 'active' ? activeRuns : failedRuns).length === 0 ? (
                <Text style={ownStyles.empty}>
                  {group === 'active'
                    ? t('master.pulse.activityEmptyActive')
                    : t('master.pulse.activityEmptyFailed')}
                </Text>
              ) : (
                (group === 'active' ? activeRuns : failedRuns).map((run, index) =>
                  renderRun(run, group === 'active' ? 'active' : 'failed', index),
                )
              )}
              {onOpenTasks ? (
                <View style={ownStyles.footer}>
                  <Button
                    variant="tertiary"
                    size="sm"
                    onPress={openTask}
                    accessibilityLabel={t('master.pulse.activityViewAll')}
                  >
                    <Text>{t('master.pulse.activityViewAll')}</Text>
                  </Button>
                </View>
              ) : null}
            </ScrollView>
          )}
        </View>
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
