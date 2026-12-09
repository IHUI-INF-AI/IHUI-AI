// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 接力 RN 三件套之按钮 + 诊断卡(2026-12-06,O45)。
 * 纯 UI / props 注入:文案、诊断结果、动作回调全部由宿主屏提供,
 * 组件自身不依赖任何平台 API(不 fetch、不读存储、不 import store)。
 * 契约与执行器单一真相源 = @ihui/types/ai-assist。
 */
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnType, rnSpacing } from '@ihui/design-tokens'
import type { AiAssistContext, AiAssistDiagnosis, AiAssistPlan } from '@ihui/types/ai-assist'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { AiPlanCard, type AiPlanCardLabels } from './AiPlanCard'

export type AiAssistButtonState = 'idle' | 'pending' | 'sent' | 'drafted'

export interface AiAssistButtonProps {
  label: string
  sentLabel: string
  draftedLabel: string
  state: AiAssistButtonState
  onPress: () => void
  colorScheme?: AppThemeMode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** 「交给 AI」按钮:与 web 端 data-state 语义一致(idle/pending/sent/drafted)。 */
export function AiAssistButton({
  label,
  sentLabel,
  draftedLabel,
  state,
  onPress,
  colorScheme = 'light',
  style,
  testID = 'ai-assist-button',
}: AiAssistButtonProps) {
  const tk = getTokens(colorScheme)
  const styles = createStyles(tk)
  const settled = state === 'sent' || state === 'drafted'
  if (settled) {
    return (
      <View style={[styles.settledRow, style]} testID={testID}>
        <Text style={styles.settledMark}>✓</Text>
        <Text style={styles.settledText}>{state === 'sent' ? sentLabel : draftedLabel}</Text>
      </View>
    )
  }
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: state === 'pending' }}
      activeOpacity={0.8}
      disabled={state === 'pending'}
      onPress={onPress}
      style={[styles.button, style]}
      testID={testID}
    >
      {state === 'pending' ? (
        <ActivityIndicator size="small" color={tk.text.primary} />
      ) : (
        <Text style={styles.buttonGlyph}>✦</Text>
      )}
      <Text style={styles.buttonText}>{label}</Text>
      <Text style={styles.buttonArrow}>→</Text>
    </TouchableOpacity>
  )
}

export interface AiDiagnosisCardLabels {
  title: string
  causeLabel: string
  stepsLabel: string
  sourceAi: string
  sourceRules: string
  loading: string
  failedLabel: string
  retry: string
  loginAction: string
  anonymousHint: string
  assistAction: string
  assistSent: string
  assistDrafted: string
  planRun: string
  planRunning: string
  planStepRead: string
  planStepWrite: string
  planDone: string
  planRolledBack: string
  planRollbackFailed: string
  planConfirmTitle: string
  planConfirmDesc: string
  planConfirmOk: string
  planCancel: string
}

export type AiDiagnosisCardState = 'anonymous' | 'loading' | 'ready' | 'failed'

export interface AiDiagnosisCardProps {
  ctx: AiAssistContext
  labels: AiDiagnosisCardLabels
  state: AiDiagnosisCardState
  diagnosis?: AiAssistDiagnosis | null
  /** causeCode → 人话(宿主用自家词条映射;缺省显示通用兜底文案) */
  causeText?: string
  /** stepId → 人话(未知码由宿主过滤,传 undefined 即不渲染该步) */
  stepText?: (stepId: string) => string | undefined
  plan?: AiAssistPlan
  onRetry?: () => void
  onLogin?: () => void
  onAssist: () => void
  assistState?: AiAssistButtonState
  colorScheme?: AppThemeMode
  testID?: string
}

/** 页内 AI 诊断卡:能诊断什么、下一步做什么,由宿主算好传进来,组件只负责呈现。 */
export function AiDiagnosisCard({
  ctx,
  labels,
  state,
  diagnosis,
  causeText,
  stepText,
  plan,
  onRetry,
  onLogin,
  onAssist,
  assistState = 'idle',
  colorScheme = 'light',
  testID = 'ai-diagnosis-card',
}: AiDiagnosisCardProps) {
  const tk = getTokens(colorScheme)
  const styles = createStyles(tk)
  const steps = (diagnosis?.stepIds ?? [])
    .map((id) => stepText?.(id))
    .filter((s): s is string => Boolean(s))

  if (state === 'loading') {
    return (
      <View style={[styles.card, styles.loadingRow]} testID={testID}>
        <ActivityIndicator size="small" color={tk.text.secondary} />
        <Text style={styles.mutedText}>{labels.loading}</Text>
      </View>
    )
  }

  if (state === 'anonymous') {
    return (
      <View style={styles.card} testID={testID}>
        <Text style={styles.cardTitle}>✦ {labels.title}</Text>
        <Text style={styles.hintText}>{labels.anonymousHint}</Text>
        <View style={styles.actionRow}>
          {onLogin ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.ghostBtn}
              onPress={onLogin}
            >
              <Text style={styles.ghostBtnText}>{labels.loginAction}</Text>
            </TouchableOpacity>
          ) : null}
          <AiAssistButton
            label={labels.assistAction}
            sentLabel={labels.assistSent}
            draftedLabel={labels.assistDrafted}
            state={assistState}
            onPress={onAssist}
            colorScheme={colorScheme}
          />
        </View>
      </View>
    )
  }

  if (state === 'failed' || !diagnosis) {
    return (
      <View style={styles.card} testID={testID}>
        <Text style={styles.mutedText}>{labels.failedLabel}</Text>
        <View style={styles.actionRow}>
          {onRetry ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.ghostBtn}
              onPress={onRetry}
            >
              <Text style={styles.ghostBtnText}>↻ {labels.retry}</Text>
            </TouchableOpacity>
          ) : null}
          <AiAssistButton
            label={labels.assistAction}
            sentLabel={labels.assistSent}
            draftedLabel={labels.assistDrafted}
            state={assistState}
            onPress={onAssist}
            colorScheme={colorScheme}
          />
        </View>
      </View>
    )
  }

  const planLabels: AiPlanCardLabels = {
    run: labels.planRun,
    running: labels.planRunning,
    stepRead: labels.planStepRead,
    stepWrite: labels.planStepWrite,
    done: labels.planDone,
    rolledBack: labels.planRolledBack,
    rollbackFailed: labels.planRollbackFailed,
    confirmTitle: labels.planConfirmTitle,
    confirmDesc: labels.planConfirmDesc,
    confirmOk: labels.planConfirmOk,
    cancel: labels.planCancel,
  }

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.titleRow}>
        <Text style={styles.cardTitle}>✦ {labels.title}</Text>
        <Text style={styles.sourceText}>
          {diagnosis.source === 'ai' ? labels.sourceAi : labels.sourceRules}
        </Text>
      </View>

      <Text style={styles.fieldLabel}>{labels.causeLabel}</Text>
      <Text style={styles.bodyText}>{causeText ?? diagnosis.causeCode}</Text>

      {diagnosis.aiSummary ? <Text style={styles.summaryBox}>{diagnosis.aiSummary}</Text> : null}

      {steps.length > 0 ? (
        <View>
          <Text style={styles.fieldLabel}>{labels.stepsLabel}</Text>
          {steps.map((step, index) => (
            <Text key={`${step}-${index}`} style={styles.bodyText}>
              {String(index + 1).padStart(2, '0')} {step}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actionRow}>
        <AiAssistButton
          label={labels.assistAction}
          sentLabel={labels.assistSent}
          draftedLabel={labels.assistDrafted}
          state={assistState}
          onPress={onAssist}
          colorScheme={colorScheme}
        />
        {diagnosis.retryable && onRetry ? (
          <TouchableOpacity
            activeOpacity={0.6}
            accessibilityRole="button"
            style={styles.ghostBtn}
            onPress={onRetry}
          >
            <Text style={styles.ghostBtnText}>↻ {labels.retry}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {plan && plan.steps.length > 0 ? (
        <AiPlanCard plan={plan} labels={planLabels} colorScheme={colorScheme} />
      ) : null}

      <Text style={styles.srOnly} accessibilityElementsHidden>
        {ctx.channel}
      </Text>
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
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    loadingRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['sm-loose'] },
    titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    cardTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sourceText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    fieldLabel: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      marginTop: rnSpacing['2xs'],
    },
    bodyText: { fontSize: rnType.bodySm.size, color: tk.text.primary, lineHeight: 19 },
    summaryBox: {
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.label.size,
      lineHeight: 18,
      color: tk.text.primary,
    },
    hintText: { fontSize: rnType.label.size, lineHeight: 18, color: tk.text.secondary },
    mutedText: { fontSize: rnType.label.size, color: tk.text.secondary },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.compact,
      justifyContent: 'center',
    },
    buttonGlyph: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    buttonText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    buttonArrow: { fontSize: rnType.bodySm.size, color: tk.text.secondary },
    ghostBtn: {
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.compact,
      justifyContent: 'center',
    },
    ghostBtnText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    settledRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    settledMark: { fontSize: rnType.label.size, color: tk.text.secondary },
    settledText: { fontSize: rnType.label.size, color: tk.text.secondary },
    srOnly: { height: 0, opacity: 0 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
