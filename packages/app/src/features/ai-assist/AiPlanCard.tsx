// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 接力 RN 三件套之「一键修复」计划卡(2026-12-06,O45)。
 * 纯 UI / props 注入;执行器复用 @ihui/types/ai-assist 的 runAiAssistPlan(单一真相源)。
 * 含写步时用内嵌确认区(不弹系统窗),与 web 端「整单汇总确认一次」同语义。
 */
import { useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnType, rnSpacing } from '@ihui/design-tokens'
import {
  runAiAssistPlan,
  type AiAssistPlan,
  type AiAssistPlanResult,
  type AiAssistPlanStepState,
} from '@ihui/types/ai-assist'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'

export interface AiPlanCardLabels {
  run: string
  running: string
  stepRead: string
  stepWrite: string
  done: string
  rolledBack: string
  rollbackFailed: string
  confirmTitle: string
  confirmDesc: string
  confirmOk: string
  cancel: string
}

export interface AiPlanCardProps {
  plan: AiAssistPlan
  labels: AiPlanCardLabels
  colorScheme?: AppThemeMode
  style?: StyleProp<ViewStyle>
  testID?: string
}

function StepMark({
  state,
  tick,
  cross,
  revert,
  tk,
}: {
  state: AiAssistPlanStepState
  tick: string
  cross: string
  revert: string
  tk: AppThemeTokens
}) {
  if (state === 'running') return <ActivityIndicator size="small" color={tk.text.secondary} />
  if (state === 'done') return <Text style={{ fontSize: rnType.label.size }}>{tick}</Text>
  if (state === 'failed')
    return <Text style={{ fontSize: rnType.label.size, color: tk.danger.deepText }}>{cross}</Text>
  if (state === 'rolled-back' || state === 'rollback-failed')
    return <Text style={{ fontSize: rnType.label.size, color: tk.text.secondary }}>{revert}</Text>
  return <Text style={{ fontSize: rnType.label.size, opacity: 0 }}>·</Text>
}

export function AiPlanCard({
  plan,
  labels,
  colorScheme = 'light',
  style,
  testID = 'ai-plan-card',
}: AiPlanCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<AiAssistPlanResult | null>(null)
  const [stepStates, setStepStates] = useState<Record<string, AiAssistPlanStepState>>({})

  const writeCount = plan.steps.filter((step) => step.kind === 'write').length

  const execute = async () => {
    setConfirmOpen(false)
    setRunning(true)
    setResult(null)
    setStepStates(Object.fromEntries(plan.steps.map((step) => [step.id, 'pending' as const])))
    const outcome = await runAiAssistPlan(plan, {
      onStep: (stepId, state) => setStepStates((prev) => ({ ...prev, [stepId]: state })),
    })
    setStepStates(Object.fromEntries(outcome.steps.map((step) => [step.id, step.state])))
    setResult(outcome)
    setRunning(false)
  }

  const summary =
    result?.status === 'done'
      ? labels.done
      : result?.status === 'rolled-back'
        ? labels.rolledBack
        : result?.status === 'rollback-failed'
          ? labels.rollbackFailed
          : null

  return (
    <View style={[styles.card, style]} testID={testID}>
      <Text style={styles.title}>✦ {plan.title}</Text>

      {plan.steps.map((step) => {
        const state = stepStates[step.id] ?? 'pending'
        return (
          <View key={step.id} style={styles.stepRow}>
            <View style={styles.stepMark}>
              <StepMark state={state} tick="✓" cross="!" revert="↺" tk={tk} />
            </View>
            <Text style={styles.stepLabel}>{step.label}</Text>
            <Text style={styles.kindBadge}>
              {step.kind === 'write' ? labels.stepWrite : labels.stepRead}
            </Text>
          </View>
        )
      })}

      {summary ? <Text style={styles.summary}>{summary}</Text> : null}

      {confirmOpen ? (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmTitle}>{labels.confirmTitle}</Text>
          <Text style={styles.confirmDesc}>{labels.confirmDesc}</Text>
          <View style={styles.confirmRow}>
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.ghostBtn}
              onPress={() => setConfirmOpen(false)}
            >
              <Text style={styles.ghostBtnText}>{labels.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.primaryBtn}
              onPress={() => void execute()}
            >
              <Text style={styles.primaryBtnText}>{labels.confirmOk}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: running }}
          activeOpacity={0.8}
          disabled={running}
          onPress={() => {
            if (writeCount > 0) setConfirmOpen(true)
            else void execute()
          }}
          style={styles.runBtn}
          testID="ai-plan-run"
        >
          {running ? (
            <ActivityIndicator size="small" color={tk.text.primary} />
          ) : (
            <Text style={styles.runGlyph}>✦</Text>
          )}
          <Text style={styles.runText}>{running ? labels.running : labels.run}</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.medium,
      backgroundColor: tk.surface.card,
      padding: rnSpacing.md,
      gap: 7,
      marginTop: rnSpacing.sm,
    },
    title: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    stepMark: { width: 16, alignItems: 'center' },
    stepLabel: { flex: 1, fontSize: rnType.bodySm.size, color: tk.text.primary },
    kindBadge: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      overflow: 'hidden',
    },
    summary: { fontSize: rnType.label.size, color: tk.text.secondary },
    runBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      alignSelf: 'flex-start',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.compact,
    },
    runGlyph: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    runText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    confirmBox: {
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['xs-loose'],
    },
    confirmTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    confirmDesc: { fontSize: rnType.label.size, lineHeight: 17, color: tk.text.secondary },
    confirmRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    ghostBtn: {
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.compact,
      justifyContent: 'center',
    },
    ghostBtnText: { fontSize: rnType.label.size, color: tk.text.primary },
    primaryBtn: {
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.compact,
      justifyContent: 'center',
    },
    primaryBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
