// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TaskStatusBar —— mobile-rn 对话屏输入框上方的任务进度状态条。
 *
 * 对齐 web `apps/web/src/components/ai/task-status-bar.tsx`(Qoder 步骤形态):
 * 头行一行步骤摘要(此刻在做什么 · 步骤 {completed} / {total} · 文件变更),点开是
 * 步骤详情清单(状态图标 · 序号标题 · 状态词),不画卡片框、不铺底色。
 * 数据由 ai-service 的 plan_updated SSE 事件驱动(消息级 planSteps,整体替换);
 * 视图推导全部走共享纯函数 `deriveTaskStatusBar`(packages/shared/src/chat/task-status.ts,
 * 经 @ihui/shared 根导出复用),本文件只渲染。空闲(无步骤、无变更、非流式)时返回 null,不占高度。
 *
 * 平台特有:依赖 react-native / lucide-react-native API,不适合共享。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp, CircleDashed } from 'lucide-react-native'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { humanizeToolText, deriveTaskStatusBar, TASK_STATUS_STEPS_VISIBLE_ROWS } from '@ihui/shared'
import type { TaskStatusKind, TaskStatusStepView } from '@ihui/shared'
import type { PlanStepStatus, ToolCall } from '@ihui/types'
import { tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import type { PlanStepItem, ToolCallItem } from '../../utils/chat-render-model'

import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { Loading, Tappable } from '@ihui/ui-native'

interface TaskStatusBarProps {
  /** 最后一条带 planSteps 的 assistant 消息的步骤快照(plan_updated 权威整体替换) */
  planSteps: readonly PlanStepItem[]
  /** 同消息级 toolCalls(由共享层折叠出文件变更统计) */
  toolCalls?: readonly ToolCallItem[]
  /** 流式标志(本屏 sending state) */
  isStreaming: boolean
}

type StatusGlyph = { icon: 'check' | 'x' | 'dash' | 'loader'; color: string }

/** 整体态势图标与颜色(lucide-react-native,禁 emoji) */
const KIND_GLYPH: Record<TaskStatusKind, StatusGlyph> = {
  running: { icon: 'loader', color: tokens.brand.DEFAULT },
  completed: { icon: 'check', color: tokens.success.deepText },
  // 部分完成(还有跳过/没跑完的步):不冒充成功,走警示色虚线
  partial: { icon: 'dash', color: tokens.warning.amberText },
  ['failed']: { icon: 'x', color: tokens.danger.deepText },
  interrupted: { icon: 'dash', color: tokens.warning.amberText },
  idle: { icon: 'dash', color: tokens.text.secondary },
}

/** 步骤级图标与颜色(与 web PlanStepsCard 同一套语义) */
const STEP_GLYPH: Record<PlanStepStatus, StatusGlyph> = {
  pending: { icon: 'dash', color: tokens.text.medium },
  in_progress: { icon: 'loader', color: tokens.brand.DEFAULT },
  completed: { icon: 'check', color: tokens.success.deepText },
  ['failed']: { icon: 'x', color: tokens.danger.deepText },
  skipped: { icon: 'dash', color: tokens.text.medium },
}

function StatusIcon({ glyph, spinning }: { glyph: StatusGlyph; spinning: boolean }) {
  // 运行态用原生 ActivityIndicator 旋转(平台惯例,lucide 静态图标无法自转)
  if (glyph.icon === 'loader' && spinning) {
    return <Loading size={ICON_SIZES.xl} color={glyph.color} />
  }
  // 通用语义(check/x/loader)从全端真相源取字形,与 web/extension 同构。
  // dash 是域专属态(idle/interrupted/pending/skipped),保留 CircleDashed。
  const Icon =
    glyph.icon === 'check'
      ? semanticIconComponent('success')
      : glyph.icon === 'x'
        ? semanticIconComponent('error')
        : glyph.icon === 'loader'
          ? semanticIconComponent('loading')
          : CircleDashed
  return <Icon size={ICON_SIZES.sm} color={glyph.color} />
}

/** 步骤状态 → 状态词 i18n 键(与 web useStreamStatusLabel 同一套 taskStatus 词表) */
const STEP_STATUS_KEY: Record<PlanStepStatus, string> = {
  pending: 'stepPending',
  in_progress: 'statusRunning',
  completed: 'statusSuccess',
  failed: 'statusFailed',
  skipped: 'statusSkipped',
}

function StepRow({
  step,
  translate,
}: {
  step: TaskStatusStepView
  translate: (key: string) => string
}) {
  const glyph = STEP_GLYPH[step.status]
  return (
    <View style={styles.stepRow}>
      <StatusIcon glyph={glyph} spinning={step.status === 'in_progress'} />
      <Text
        style={[
          styles.stepTitle,
          step.status === 'completed' && styles.stepTitleDone,
          step.status === 'in_progress' && styles.stepTitleActive,
        ]}
      >
        {humanizeToolText(step.title, translate)}
      </Text>
      <Text style={styles.stepState}>{translate(STEP_STATUS_KEY[step.status])}</Text>
    </View>
  )
}

/**
 * 纯渲染组件:视图推导只调 deriveTaskStatusBar(单一真相源)。
 * 交互:流式默认展开、结束自动收起(userOpen=null 跟随 isStreaming),可手动切换。
 */
export function TaskStatusBar({ planSteps, toolCalls, isStreaming }: TaskStatusBarProps) {
  const { t } = useI18n()
  // null = 用户未干预,跟随流式状态自动展开/收起
  const [userOpen, setUserOpen] = useState<boolean | null>(null)

  // 新一轮流式开始时清除手动干预,回到"流式默认展开"
  useEffect(() => {
    if (isStreaming) setUserOpen(null)
  }, [isStreaming])

  const open = userOpen ?? isStreaming

  const view = useMemo(() => {
    // ToolCallItem(端内折叠模型)→ ToolCall(共享契约)适配:toolName 命名对齐
    const calls: ToolCall[] | undefined = toolCalls?.map((call) => ({
      id: call.id,
      toolName: call.name,
      status: call.status,
      args: call.args ?? {},
      result: call.result,
    }))
    return deriveTaskStatusBar({ planSteps, toolCalls: calls, isStreaming })
  }, [planSteps, toolCalls, isStreaming])

  // 极致细化(2027-01-02,与 Web 同口径):步骤清单限高在内部滚动,当前步骤一变就把它滚进视野。
  const detailRef = useRef<ScrollView | null>(null)
  const activeStepIndex = view ? view.steps.findIndex((s) => s.status === 'in_progress') : -1
  useEffect(() => {
    if (!open || activeStepIndex < 0) return
    // 行高约 26dp;往上留一行上下文,长清单里当前步骤始终可见
    detailRef.current?.scrollTo?.({ y: Math.max(0, activeStepIndex - 1) * 26, animated: true })
  }, [activeStepIndex, open])

  // 流式收尾后清单回到顶部,回看从头读起(2027-01-02 v5,与 Web 同口径)
  const wasStreamingRef = useRef(isStreaming)
  useEffect(() => {
    if (wasStreamingRef.current && !isStreaming) {
      detailRef.current?.scrollTo?.({ y: 0, animated: false })
    }
    wasStreamingRef.current = isStreaming
  }, [isStreaming])

  if (!view) return null

  // 界面禁止直显英文工具码名:标题/步骤文本里的 read_file 等替换为本地化功能名
  const translateTool = (key: string) => t(`taskStatus.${key}`)
  // 当前任务序号 + 任务名(2027-01-02 跨端同批):流式执行中直接报「第 N / M 个任务：标题」
  const currentTaskHeadline =
    view.active && view.currentStepIndex > 0 && view.currentStepTitle
      ? t('taskStatus.taskCurrent', {
          current: view.currentStepIndex,
          total: view.stepTotal,
          title: humanizeToolText(view.currentStepTitle, translateTool),
        })
      : ''
  // 全部步骤已完成、模型还在收尾输出:直接报「全部 N 个任务已完成,正在整理回答」
  const allDoneHeadline =
    view.active &&
    !currentTaskHeadline &&
    view.stepTotal > 0 &&
    view.stepCompleted === view.stepTotal
      ? t('taskStatus.allTasksDone', { total: view.stepTotal })
      : ''
  // 收尾态势标题(2027-01-02 v5,与 Web 同口径):完成/部分完成/失败/中断直接报态势词,
  // 不再拿最后一步的步骤名顶替;partial 专指还有步骤被跳过/没跑完,不能冒充「已完成」。
  const settledLabel =
    view.kind === 'completed'
      ? t('taskStatus.statusSuccess')
      : view.kind === 'partial'
        ? t('taskStatus.statusPartial')
        : view.kind === 'failed'
          ? t('taskStatus.statusFailed')
          : view.kind === 'interrupted'
            ? t('taskStatus.statusSkipped')
            : ''
  const headline =
    currentTaskHeadline ||
    allDoneHeadline ||
    (!view.active && settledLabel) ||
    (view.headline ? humanizeToolText(view.headline, translateTool) : '') ||
    t('taskStatus.waiting')
  const stepText =
    !currentTaskHeadline && !allDoneHeadline && view.stepTotal > 0
      ? t('taskStatus.stepsProgress', { completed: view.stepCompleted, total: view.stepTotal })
      : ''
  const filesText =
    view.changedFiles > 0 ? t('taskStatus.filesChanged', { n: view.changedFiles }) : null

  return (
    <View style={styles.wrap} testID="task-status-bar">
      <View testID={`task-status-bar-kind-${view.kind}`}>
        <Tappable
          style={styles.row}
          onPress={() => setUserOpen(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? t('taskStatus.collapseDetail') : t('taskStatus.expandDetail')}
          testID="task-status-bar-toggle"
        >
          <StatusIcon glyph={KIND_GLYPH[view.kind]} spinning={view.active} />
          <Text style={styles.headline} numberOfLines={1}>
            {headline}
          </Text>
          {stepText ? <Text style={styles.meta}>{stepText}</Text> : null}
          {filesText ? <Text style={styles.meta}>{filesText}</Text> : null}
          {view.linesKnown && view.changedFiles > 0 ? (
            <Text style={styles.meta}>
              <Text style={styles.diffAdded}>+{view.addedLines}</Text>
              <Text style={styles.diffRemoved}> -{view.removedLines}</Text>
            </Text>
          ) : null}
          {open ? (
            <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
          ) : (
            <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
          )}
        </Tappable>
        {open && view.stepTotal > 0 ? (
          <ScrollView ref={detailRef} style={styles.detailScroll} nestedScrollEnabled>
            <View style={styles.detail}>
              {view.steps.map((step) => (
                <StepRow key={step.id} step={step} translate={translateTool} />
              ))}
            </View>
          </ScrollView>
        ) : null}
        {/* 滚动提示:步骤超过可见行数上限(8 行)时告诉用户清单里还有没显示完的 */}
        {open && view.stepTotal > TASK_STATUS_STEPS_VISIBLE_ROWS ? (
          <Text style={styles.scrollHint}>
            {t('taskStatus.stepsScrollHint', { total: view.stepTotal })}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: rnSpacing.lg, marginBottom: rnSpacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.xs,
    paddingVertical: rnSpacing.xs,
  },
  headline: {
    flex: 1,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  meta: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    fontVariant: ['tabular-nums'],
  },
  diffAdded: { color: tokens.success.deepText, fontVariant: ['tabular-nums'] },
  diffRemoved: { color: tokens.danger.deepText, fontVariant: ['tabular-nums'] },
  detail: { paddingLeft: rnSpacing.md, paddingBottom: rnSpacing.xs, gap: rnSpacing.xs },
  // 限高约 8 行(26dp × 8 ≈ 208):10 个任务时清单内部滚动,不把输入区顶出屏幕
  detailScroll: { maxHeight: 220 },
  scrollHint: {
    paddingLeft: rnSpacing.md,
    paddingBottom: rnSpacing.xs,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
  stepTitle: {
    flex: 1,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
  stepTitleDone: { color: tokens.text.medium },
  stepTitleActive: { color: tokens.text.primary, fontWeight: FONT_WEIGHTS.medium },
  stepState: { fontSize: rnType.label.size, color: tokens.text.medium },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
