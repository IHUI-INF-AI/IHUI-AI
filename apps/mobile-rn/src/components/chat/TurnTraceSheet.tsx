// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 逐轮轨迹(2026-12-05 补)。
 *
 * Web 侧栏的「轨迹」看的是整个会话每一轮的时间/token/工具账,RN 此前只有上下文
 * 归因面板,没有这个视角。数据派生复用 `@ihui/shared/chat/turn-trace` 的纯函数,
 * 与 Web 同一份规则,不在端内重写分轮逻辑。
 *
 * 只在真有轮次时出现入口;采不到的 token 显示「未采到」,不拿字符数估算。
 */
import { useEffect, useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { AppModal } from '../common/AppModal'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  buildTurnTraceRows,
  groupToolIterations,
  type TurnTraceMessageLike,
  type TurnTraceRow,
  type TurnTraceToolDetail,
} from '@ihui/shared/chat/turn-trace'
import { toolDisplayKey } from '@ihui/shared/chat'
import { Activity, BarChart3, ChevronDown, ChevronRight, X } from 'lucide-react-native'
import { Tappable } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import { tokens, currentRnTheme } from '../../theme/active-tokens'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useDialogHeightStyle } from '../../lib/use-dialog-height'
import { EmptyState } from '@ihui/rn-app'

export interface TurnTraceStripProps {
  messages: readonly TurnTraceMessageLike[]
  t: TFunction
  onOpen: () => void
}

/** 会话内的一行入口条:只在有轮次时出现,不占顶栏图标位。 */
export function TurnTraceStrip({ messages, t, onOpen }: TurnTraceStripProps) {
  const summary = useMemo(() => buildTurnTraceRows(messages), [messages])
  if (summary.rows.length === 0) return null

  return (
    <Tappable
      style={styles.strip}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={t('chat.traceTitle')}
    >
      <BarChart3 size={rnType.bodySm.size} color={tokens.text.secondary} />
      <Text style={styles.stripLabel}>{t('chat.traceTitle')}</Text>
      <Text style={styles.stripMeta} numberOfLines={1}>
        {t('chat.traceStripMeta', {
          turns: summary.totals.turns,
          tokens: formatTokens(summary.totals.usage.totalTokens),
        })}
      </Text>
      <ChevronRight size={rnType.bodySm.size} color={tokens.text.secondary} />
    </Tappable>
  )
}

export interface TurnTraceSheetProps {
  visible: boolean
  messages: readonly TurnTraceMessageLike[]
  t: TFunction
  onClose: () => void
  /** 打开原始 SSE 流帧检查器(与 Web stream-inspector 同数据面) */
  onOpenStreamInspector?: () => void
}

export function TurnTraceSheet({
  visible,
  messages,
  t,
  onClose,
  onOpenStreamInspector,
}: TurnTraceSheetProps) {
  const summary = useMemo(() => buildTurnTraceRows(messages), [messages])
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  // 有滚动列表的弹层:固定高度 + 上限配对,给 FlatList 确定测量边界。
  const dialogHeightStyle = useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)

  useEffect(() => {
    if (!visible) setExpanded(new Set())
  }, [visible])

  const toggleRow = (index: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  return (
    <AppModal visible={visible} variant="slide" statusBarTranslucent={false} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, dialogHeightStyle]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>{t('chat.traceTitle')}</Text>
              <Text style={styles.subtitle}>{t('chat.traceSubtitle')}</Text>
            </View>
            <View style={styles.headerActions}>
              {onOpenStreamInspector ? (
                <Tappable
                  style={styles.inspectorBtn}
                  onPress={onOpenStreamInspector}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.streamInspectorOpen')}
                >
                  <Activity size={rnType.caption.size} color={tokens.text.secondary} />
                  <Text style={styles.inspectorText}>{t('chat.streamInspectorOpen')}</Text>
                </Tappable>
              ) : null}
              <Tappable
                hitSlop={8}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <X size={rnType.title.size} color={tokens.text.medium} />
              </Tappable>
            </View>
          </View>

          <FlatList
            data={summary.rows}
            keyExtractor={(item, index) => `${item.ordinal}-${index}`}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              summary.rows.length > 0 ? (
                <View style={styles.totals}>
                  <TotalCell label={t('chat.traceTurns')} value={String(summary.totals.turns)} />
                  <TotalCell
                    label={t('chat.traceDuration')}
                    value={formatDuration(summary.totals.durationMs)}
                  />
                  <TotalCell
                    label={t('chat.traceTokens')}
                    value={formatTokens(summary.totals.usage.totalTokens)}
                  />
                  <TotalCell
                    label={t('chat.traceToolCalls')}
                    value={String(summary.totals.toolCalls)}
                  />
                </View>
              ) : null
            }
            renderItem={({ item, index }) => (
              <TurnRow
                row={item}
                t={t}
                expanded={expanded.has(index)}
                onToggle={() => toggleRow(index)}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                colorScheme={currentRnTheme()}
                title={t('chat.traceEmpty')}
                bare
                bareSize="bodySm"
                bareTone="secondary"
                barePadding="xl"
              />
            }
          />
        </View>
      </View>
    </AppModal>
  )
}

function TotalCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.totalCell}>
      <Text style={styles.totalValue}>{value}</Text>
      <Text style={styles.totalLabel}>{label}</Text>
    </View>
  )
}

function TurnRow({
  row,
  t,
  expanded,
  onToggle,
}: {
  row: TurnTraceRow
  t: TFunction
  expanded: boolean
  onToggle: () => void
}) {
  const failed = row.status === 'error'
  const iterations = groupToolIterations(row.tools)
  const showIterations = iterations.length > 1 || (iterations[0]?.iteration ?? 0) > 0
  return (
    <View style={[styles.row, failed && styles.rowFailed]}>
      <Tappable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={t(expanded ? 'chat.traceCollapseTools' : 'chat.traceExpandTools')}
      >
        <View style={styles.rowHead}>
          <Text style={styles.rowTitle}>{t('chat.traceRound', { n: row.ordinal })}</Text>
          <View style={styles.rowHeadRight}>
            <Text style={[styles.rowStatus, failed && styles.rowStatusFailed]}>
              {t(failed ? 'chat.traceStatusError' : 'chat.traceStatusOk')}
            </Text>
            <ChevronDown
              size={rnType.bodySm.size}
              color={tokens.text.secondary}
              style={expanded ? styles.chevronOpen : undefined}
            />
          </View>
        </View>
        <Text style={styles.rowLabel} numberOfLines={2}>
          {row.label || t('chat.traceUntitled')}
        </Text>
        <Text style={styles.rowMeta}>
          {`${formatDuration(row.durationMs)} · ${
            row.usage.totalTokens > 0
              ? `${formatTokens(row.usage.totalTokens)} Token`
              : t('chat.traceNoUsage')
          } · ${
            row.toolCalls > 0 ? t('chat.traceTools', { n: row.toolCalls }) : t('chat.traceNoTools')
          }`}
        </Text>
        {row.model || row.reasoningChars > 0 ? (
          <Text style={styles.rowSub} numberOfLines={1}>
            {[
              row.model,
              row.reasoningChars > 0
                ? t('chat.traceReasoningChars', { n: row.reasoningChars })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
      </Tappable>

      {expanded ? (
        <View style={styles.details}>
          {iterations.length > 1 ? (
            <Text style={styles.detailNote}>
              {t('chat.traceIterations', { n: iterations.length })}
            </Text>
          ) : null}
          {showIterations
            ? iterations.map((group) => (
                <View key={`iteration-${group.iteration}`} style={styles.iteration}>
                  <View style={styles.iterationHead}>
                    <Text style={styles.iterationTitle}>
                      {group.iteration > 0
                        ? t('chat.traceIteration', { n: group.iteration })
                        : t('chat.traceIterationUnknown')}
                    </Text>
                    <Text style={[styles.iterationMeta, group.failed && styles.rowStatusFailed]}>
                      {[
                        t('chat.traceTools', { n: group.tools.length }),
                        group.durationMs > 0 ? formatDuration(group.durationMs) : null,
                        group.failed ? t('chat.traceIterationFailed') : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  {group.tools.map((tool) => (
                    <ToolDetail key={tool.id} tool={tool} t={t} />
                  ))}
                </View>
              ))
            : row.tools.map((tool) => <ToolDetail key={tool.id} tool={tool} t={t} />)}
          {row.toolCalls > row.tools.length ? (
            <Text style={styles.detailNote}>
              {t('chat.traceToolsMissing', { n: row.toolCalls - row.tools.length })}
            </Text>
          ) : null}
          {row.responsePreview ? (
            <View style={styles.responseBlock}>
              <Text style={styles.detailLabel}>{t('chat.traceFinalResponse')}</Text>
              <Text style={styles.responseText}>{row.responsePreview}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

function ToolDetail({ tool, t }: { tool: TurnTraceToolDetail; t: TFunction }) {
  const displayKey = toolDisplayKey(tool.name)
  const name = displayKey ? t(`taskStatus.${displayKey}`) : tool.name
  const status = toolStatusLabel(tool.status, t)
  const args = formatArgs(tool.args)
  return (
    <View style={[styles.tool, tool.status === 'error' && styles.toolFailed]}>
      <View style={styles.toolHead}>
        <Text style={styles.toolName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.toolStatus, tool.status === 'error' && styles.rowStatusFailed]}>
          {status}
        </Text>
      </View>
      <Text style={styles.toolMeta}>
        {tool.durationMs > 0 ? formatDuration(tool.durationMs) : t('chat.traceNoTools')}
        {args ? ` · ${t('chat.traceToolArgs')}: ${args}` : ''}
      </Text>
      {tool.error ? <Text style={styles.toolError}>{tool.error}</Text> : null}
    </View>
  )
}

function toolStatusLabel(status: string, t: TFunction): string {
  switch (status) {
    case 'success':
      return t('chat.traceStatusOk')
    case 'error':
      return t('chat.traceStatusError')
    case 'running':
      return t('chat.traceToolRunning')
    case 'cancelled':
      return t('chat.traceToolCancelled')
    default:
      return t('chat.traceToolUnknown')
  }
}

function formatArgs(args: Record<string, unknown>): string {
  const keys = Object.keys(args)
  if (keys.length === 0) return ''
  try {
    const text = JSON.stringify(args)
    return text.length > 120 ? `${text.slice(0, 120)}…` : text
  } catch {
    return ''
  }
}

function formatDuration(ms: number): string {
  if (!ms) return '—'
  if (ms < 1000) return `${Math.round(ms)}ms`
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`
}

function formatTokens(n: number): string {
  if (!n) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    marginHorizontal: rnSpacing.md,
    marginBottom: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  stripLabel: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  stripMeta: {
    flex: 1,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: tokens.overlay.modal,
  },
  sheet: {
    maxHeight: undefined,
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginBottom: rnSpacing.sm,
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
    gap: rnSpacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  inspectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.muted,
  },
  inspectorText: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  title: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  subtitle: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  totals: {
    flexDirection: 'row',
    gap: rnSpacing.xs,
    marginBottom: rnSpacing.sm,
  },
  totalCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.muted,
  },
  totalValue: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  totalLabel: {
    marginTop: rnSpacing.xs,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: rnSpacing.sm,
  },
  row: {
    paddingVertical: rnSpacing.sm,
    paddingHorizontal: rnSpacing.sm,
    marginBottom: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  rowFailed: {
    borderColor: tokens.danger.light,
    backgroundColor: tokens.danger.light,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowTitle: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  rowStatus: {
    fontSize: rnType.caption.size,
    color: tokens.success.deepText,
  },
  rowStatusFailed: {
    color: tokens.danger.deepText,
  },
  rowLabel: {
    marginTop: rnSpacing.xs,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
  },
  rowMeta: {
    marginTop: rnSpacing.xs,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  rowSub: {
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  rowHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  details: {
    marginTop: rnSpacing.sm,
    paddingTop: rnSpacing.sm,
    gap: rnSpacing.xs,
  },
  iteration: {
    gap: rnSpacing.xs,
    paddingLeft: rnSpacing.sm,
    borderLeftWidth: 2,
    borderLeftColor: tokens.border.light,
  },
  iterationHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.xs,
  },
  iterationTitle: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  iterationMeta: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  detailNote: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  detailLabel: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
  },
  responseBlock: {
    marginTop: rnSpacing.xs,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.card,
    gap: rnSpacing.xs,
  },
  responseText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
  },
  tool: {
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  toolFailed: {
    borderColor: tokens.danger.light,
  },
  toolHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.xs,
  },
  toolName: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  toolStatus: {
    fontSize: rnType.caption.size,
    color: tokens.success.deepText,
  },
  toolMeta: {
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  toolError: {
    marginTop: rnSpacing['2xs'],
    fontSize: rnType.caption.size,
    color: tokens.danger.deepText,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
