// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 纯抽取:从 ChatScreen renderMessage 抽出「终端任务 / 工具调用」最小可视态(D113 流中 diff /
// D119 并行工具后续票面的挂载点)。零行为/视觉变更。

import { t as tStatic } from '../../i18n'
import { useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { tokens } from '../../theme/active-tokens'
import { rnType, RN_FONT_FAMILIES, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { rpx } from '../../utils/rpx'
import { useI18n } from '../../i18n'
import {
  formatDurationMs,
  type AssistantExecutionViz,
  type ToolCallItem,
} from '../../utils/chat-render-model'
import { Tappable } from '@ihui/ui-native'

const styles = StyleSheet.create({
  // ── D135 执行/交互帧最小可视态 ──
  execRows: {
    marginTop: rnSpacing.xs,
    gap: rnSpacing['2xs'],
  },
  // ── D113 工具调用行(流中 diff 预览的挂载点) ──
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    // 与 execRowText 同行高视觉对齐(终端行是裸 Text,这里补一点垂直呼吸)
    paddingVertical: rnSpacing.none,
  },
  toolRowText: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
    flexShrink: 1,
  },
  toolRowStatusRunning: { color: tokens.text.secondary },
  toolRowStatusSuccess: { color: tokens.success.deepText },
  toolRowStatusError: { color: tokens.error.onBg },
  toolDiffBlock: {
    marginTop: rnSpacing['2xs'],
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.muted,
    gap: rnSpacing['2xs'],
  },
  toolDiffLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.xs,
  },
  toolDiffLabel: {
    fontSize: rnType.badge.size,
    color: tokens.text.medium,
  },
  toolDiffToggle: {
    fontSize: rnType.badge.size,
    color: tokens.text.secondary,
  },
  // 等宽字体与 ChatMessageList.codeBlockContent 同一 Platform.select 口径
  toolDiffContent: {
    fontSize: rnType.badge.size,
    lineHeight: rpx(16),
    color: tokens.text.secondary,
    fontFamily: Platform.select({
      ios: RN_FONT_FAMILIES.monoIos,
      android: RN_FONT_FAMILIES.mono,
      default: RN_FONT_FAMILIES.mono,
    }),
  },
  terminalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingVertical: rnSpacing['2xs'],
  },
  terminalCommand: {
    flexShrink: 1,
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.primary,
    fontFamily: Platform.select({
      ios: RN_FONT_FAMILIES.monoIos,
      android: RN_FONT_FAMILIES.mono,
      default: RN_FONT_FAMILIES.mono,
    }),
  },
  terminalMeta: {
    fontSize: rnType.badge.size,
    color: tokens.text.medium,
  },
  terminalBody: {
    marginTop: rnSpacing['2xs'],
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.muted,
    gap: rnSpacing['2xs'],
  },
  terminalLabel: {
    fontSize: rnType.badge.size,
    color: tokens.text.medium,
  },
  terminalMono: {
    fontSize: rnType.badge.size,
    lineHeight: rpx(16),
    color: tokens.text.secondary,
    fontFamily: Platform.select({
      ios: RN_FONT_FAMILIES.monoIos,
      android: RN_FONT_FAMILIES.mono,
      default: RN_FONT_FAMILIES.mono,
    }),
  },
})

/** 工具三态 → 行内状态措辞(running 的"执行中…"是唯一进行时文案,终态不冒充完成语义) */
const TOOL_STATUS_LABEL: Record<ToolCallItem['status'], string> = {
  running: 'chat.toolRunning',
  success: 'chat.toolOk',
  error: 'chat.toolFail',
}

/** 工具三态 → 状态文字取色(running 用中性色,不用成功绿;error 用 error.text) */
const TOOL_STATUS_TEXT_STYLE = {
  running: styles.toolRowStatusRunning,
  success: styles.toolRowStatusSuccess,
  error: styles.toolRowStatusError,
} satisfies Record<ToolCallItem['status'], { color: string }>

/** D113 收起态预览行数上限;超出时末行补 "…" 交代"还有下文"(与 web 6 行同口径) */
const PARTIAL_DIFF_PREVIEW_LINES = 6

/** 收起态预览截断:≤上限原样返回;>上限取前 N 行且末行补 "…"(展开态不走此函数) */
function clampPartialDiffPreview(text: string): string {
  const lines = text.split('\n')
  if (lines.length <= PARTIAL_DIFF_PREVIEW_LINES) return text
  const head = lines.slice(0, PARTIAL_DIFF_PREVIEW_LINES)
  head[head.length - 1] = `${head[head.length - 1]}…`
  return head.join('\n')
}

/**
 * 来源徽标文案:builtin 不标注(核心工具集无需向用户交代);
 * plugin/mcp 优先 serverName,缺省回落来源码本身。
 */
function toolSourceLabel(call: ToolCallItem): string | null {
  if (call.serverSource === 'plugin' || call.serverSource === 'mcp') {
    return call.serverName ?? call.serverSource
  }
  return null
}

/**
 * D113 单个工具调用行:工具名 + 来源 + 三态 + 耗时。
 * running 且 partialDiff 非空时,头部下方挂「流中 diff 预览」折叠块
 * (默认收起,点头部整行切换;展开显示全部 partialDiff)。
 * success/error 不渲染预览块 —— partialDiff 已在 tool-result 到达时清空,
 * 最终 diff 以 result 为准(chat-render-model.applyToolCallEvent 口径)。
 * 纯展示:本行只有 expanded 一处本地 UI 状态,零副作用。
 */
function ToolCallRow({ call }: { call: ToolCallItem }) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const source = toolSourceLabel(call)
  const durationText = formatDurationMs(call.durationMs)
  // 渲染条件与 web 对齐:仅 running 态 + 非空 partialDiff 才出预览块
  const partialDiff = call.status === 'running' && call.partialDiff ? call.partialDiff : undefined
  const header = (
    <Text style={styles.toolRowText} numberOfLines={1}>
      {call.name}
      {source ? ` · ${source}` : ''}
      <Text
        style={TOOL_STATUS_TEXT_STYLE[call.status]}
      >{` · ${t(TOOL_STATUS_LABEL[call.status])}`}</Text>
      {durationText ? ` · ${durationText}` : ''}
    </Text>
  )
  return (
    <View>
      {partialDiff ? (
        <Tappable
          style={styles.toolRow}
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? t('chat.diffCollapse') : t('chat.diffExpand')}
        >
          {header}
        </Tappable>
      ) : (
        <View style={styles.toolRow}>{header}</View>
      )}
      {partialDiff ? (
        <View style={styles.toolDiffBlock}>
          <View style={styles.toolDiffLabelRow}>
            <Text style={styles.toolDiffLabel}>{tStatic('uiText.streamDiffPreview')}</Text>
            <Text style={styles.toolDiffToggle}>
              {expanded ? t('teacher.detail.collapse') : t('teacher.detail.expand')}
            </Text>
          </View>
          <Text style={styles.toolDiffContent} selectable>
            {expanded ? partialDiff : clampPartialDiffPreview(partialDiff)}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

/**
 * 终端任务行(2026-12-05 从「只有命令+状态」补成可展开输出):
 * 折叠态一行命令 + 状态 + 耗时;展开态显示退出码、等宽 stdout/stderr、
 * 以及后端截断交代。移动端不复制 AI 助手聊天页的 live 增量与键盘输入口 ——
 * 前者聊天流没有 terminal_delta 缓冲,后者手机没有可靠上行通道,给了也是假入口。
 */
function TerminalTaskRow({
  task,
}: {
  task: NonNullable<ToolCallCardProps['terminalTasks']>[number]
}) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const durationText = formatDurationMs(task.durationMs)
  const statusLabel =
    task.status === 'completed'
      ? t('aiAssistantChat.terminalStatusCompleted')
      : task.status === 'failed'
        ? t('aiAssistantChat.terminalStatusFailed')
        : t('aiAssistantChat.terminalStatusRunning')
  return (
    <View>
      <Tappable
        style={styles.terminalRow}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={task.command}
      >
        <Text style={styles.terminalCommand} numberOfLines={1}>
          {`$ ${task.command}`}
        </Text>
        <Text style={styles.terminalMeta}>
          {` · ${statusLabel}${durationText ? ` · ${durationText}` : ''}`}
        </Text>
      </Tappable>
      {expanded ? (
        <View style={styles.terminalBody}>
          {task.exitCode !== undefined ? (
            <Text style={styles.terminalLabel}>
              {t('aiAssistantChat.terminalExitCode')}: {task.exitCode}
            </Text>
          ) : null}
          {task.output ? (
            <>
              <Text style={styles.terminalLabel}>{t('aiAssistantChat.terminalOutput')}</Text>
              <Text style={styles.terminalMono} selectable>
                {task.output}
              </Text>
              {task.truncated ? (
                <Text style={styles.terminalLabel}>
                  {t('aiAssistantChat.terminalTruncated', {
                    total: task.totalChars ?? task.output.length,
                  })}
                </Text>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

interface ToolCallCardProps {
  /** 失败轮不渲染工具/终端可视态(对齐 renderMessage isFailed 守卫) */
  isFailed: boolean
  /** 本轮 assistant 消息的终端任务快照(对齐 executionVizById[item.id]?.terminalTasks) */
  terminalTasks: AssistantExecutionViz['terminalTasks']
  /** D113 本轮 assistant 消息的工具调用快照(对齐 executionVizById[item.id]?.toolCalls);
   *  与 terminalTasks 相互独立,任一有内容即渲染,都不空才整卡不渲染 */
  toolCalls?: ToolCallItem[]
}

/**
 * 终端任务最小可视态:命令 + 状态 + 耗时(完整终端面板在 AI 助手聊天页,不在此复制)。
 * D113(文件写类工具流中 diff 预览)、D119(并行工具)等后续票面在此组件内演进,
 * 不触碰 renderMessage 主干。无任务 / 失败轮 → 渲染 null,与抽取前一致。
 */
export function ToolCallCard({ isFailed, terminalTasks, toolCalls }: ToolCallCardProps) {
  if (isFailed) return null
  const hasToolCalls = !!toolCalls && toolCalls.length > 0
  if ((!terminalTasks || terminalTasks.length === 0) && !hasToolCalls) return null
  return (
    <View style={styles.execRows}>
      {terminalTasks?.map((task) => (
        <TerminalTaskRow key={task.id} task={task} />
      ))}
      {toolCalls?.map((call) => (
        <ToolCallRow key={call.id} call={call} />
      ))}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
