// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 原生流式无限画布 —— 与 Web `ChatFlowCanvas` 共用 @ihui/shared/chat 的节点拆框模型。
 *
 * 交互:
 * - 空白处单指拖动平移、双指捏合缩放(共享 touchMetrics / viewportForPinch),画布无边界;
 * - 新一轮消息 / 流式增量自动跟随最新输出,用户手动拖走即暂停跟随,点「回到最新输出」恢复;
 * - 顶部「节点目录」可一键跳到任意框并高亮,每项可直接引用或复制(不必先跳转),搜索命中词自动居中并高亮,「适配」查看全图,百分比一键回到 100%;
 * - 每个框提供「引用」把内容写回输入框、「复制」走宿主剪贴板;
 * - 只渲染视口附近的节点,长会话不会把全部消息一次性挂到 RN 视图树。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  BackHandler,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Line } from 'react-native-svg'
import {
  ArrowDown,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  LocateFixed,
  Minus,
  Plus,
  Quote,
  RefreshCw,
  X,
} from 'lucide-react-native'
import {
  ELEVATION_STEPS,
  FONT_WEIGHTS,
  ICON_SIZES,
  RN_FONT_FAMILIES,
  STROKE_WIDTH,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnCssLight,
} from '@ihui/design-tokens'
import {
  FLOW_DIRECTORY_FILTERS,
  MAX_SCALE,
  MIN_SCALE,
  WORLD_MIN_WIDTH,
  buildFlowNodes,
  classifyFlowError,
  clamp,
  flowConversationMarkdown,
  flowHighlightSegments,
  flowNodeCollapsePreview,
  flowNodeCollapsible,
  flowNodeSnippet,
  flowSearchNodeFocus,
  lastFlowOutputNodeId,
  searchFlowNodes,
  stepFlowSearchIndex,
  toolStatusLabel,
  type FlowBuildCache,
  type FlowDirectoryOrder,
  type FlowMessageLike,
  type FlowNode,
  type FlowNodeKind,
  type FlowNodeKindFilter,
  type FlowToolCallLike,
} from '@ihui/shared/chat'
import {
  screenToWorld,
  touchMetrics,
  viewportForPinch,
  type CanvasPoint,
} from '@ihui/shared/canvas'
import { stripInlineMarkdown } from '@ihui/shared/utils/strip-inline-markdown'
import {
  AppModal,
  Button,
  CloseButton,
  DIALOG_HEIGHT_RATIOS,
  OptionChip,
  Tappable,
  badgeBox,
  badgeTextStyle,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { EmptyState } from '../../components/ScreenStates'
import { SearchInput } from '../../components/SearchInput'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import type { MessageVersionInfo } from '@ihui/types'
import { FlowVersionSwitcher } from './FlowVersionSwitcher'

export interface ChatFlowCanvasProps {
  t: TFunction
  messages: readonly FlowMessageLike[]
  isStreaming: boolean
  colorScheme?: 'light' | 'dark'
  conversationKey?: string
  /** 把节点文字写回输入框;不传则隐藏「引用」 */
  onQuote?: (text: string) => void
  /** 复制节点文字;不传则隐藏「复制」 */
  onCopy?: (text: string) => void
  /** 错误节点一键重试 / 最新回答重新生成(传了才显示对应按钮) */
  onRetry?: (messageId: string) => void
  /** 版本位置索引（键为消息 id，仅多版本族存在；来自共享 buildVersionInfoByMessageId） */
  versionInfoByMessageId?: ReadonlyMap<string, MessageVersionInfo>
  /** 切换当前回答版本（宿主只改读投影指针，不写库、不发请求） */
  onSelectMessageVersion?: (rootId: string, messageId: string) => void
  /** 切换到经典消息列表(保留气泡模式全部既有功能入口) */
  onShowClassic?: () => void
  style?: StyleProp<ViewStyle>
  testID?: string
}

interface Viewport {
  x: number
  y: number
  zoom: number
}

interface FlowLayoutItem {
  node: FlowNode
  x: number
  y: number
  width: number
  height: number
}

const KIND_I18N_KEY: Record<FlowNodeKind, string> = {
  user: 'chat.flowCanvas.kindUser',
  reasoning: 'chat.flowCanvas.kindReasoning',
  tool: 'chat.flowCanvas.kindTool',
  output: 'chat.flowCanvas.kindOutput',
  pending: 'chat.flowCanvas.kindPending',
  error: 'chat.flowCanvas.kindError',
}

function kindLabel(kind: FlowNodeKind, t: TFunction): string {
  return t(KIND_I18N_KEY[kind])
}

interface GestureState {
  mode: 'pan' | 'pinch'
  startVp: Viewport
  startCenter: CanvasPoint
  startDistance: number
  lastPage: CanvasPoint
  startPage: CanvasPoint
  moved: boolean
}

const VIEWPORT_FALLBACK_WIDTH = 360
const BODY_LINE_HEIGHT = rnType.body.lineHeight
const BODY_FONT_SIZE = rnType.body.size
const CARD_PAD = rnSpacingFor.cardPad
const CARD_MAX_WIDTH = 560
const CARD_MIN_WIDTH = 220
// 顶部工具条对齐 Web chat-flow-canvas：左簇「节点目录 / 消息」，右簇「缩小 → 百分比 → 放大 → 适配」。
// 画布内的首框只保留与全站一致的页面顶部呼吸。
const FLOW_TOP_INSET = rnSpacingFor.pagePadTop
// 画布底部仅保留 Web 同款居中悬浮的「回到最新输出」，缩放钮不再放底部。
const FLOW_BOTTOM_INSET = rnSpacing.lg

function isTouchList(value: unknown): value is ReadonlyArray<{ pageX: number; pageY: number }> {
  return Array.isArray(value)
}

function touchesOf(event: GestureResponderEvent): ReadonlyArray<{ pageX: number; pageY: number }> {
  return isTouchList(event.nativeEvent.touches) ? event.nativeEvent.touches : []
}

function readPagePoint(touches: ReadonlyArray<{ pageX: number; pageY: number }>): CanvasPoint {
  const first = touches[0]
  return { x: first ? first.pageX : 0, y: first ? first.pageY : 0 }
}

function estimateNodeHeight(node: FlowNode, cardWidth: number, collapsed: boolean): number {
  const text = node.text || ''
  const charsPerLine = Math.max(
    10,
    Math.floor((cardWidth - CARD_PAD * 2) / Math.max(11, BODY_FONT_SIZE)),
  )
  // 错误框默认展示「人话标题 + 下一步建议 + 查看详情」,原始技术报错收起,
  // 所以估算高度不能按原始报错长度算,否则首次布局会拖出一条长空白。
  if (node.kind === 'error') {
    const guideLines = Math.max(3, Math.min(5, Math.ceil(72 / charsPerLine)))
    const header = rnType.heading.lineHeight + rnSpacing.sm
    const body = guideLines * BODY_LINE_HEIGHT + rnSpacing.sm
    const footer = node.text ? rnSpacing.xl : 0
    return header + body + footer + CARD_PAD * 2
  }
  const rawLines = text
    ? text
        .split('\n')
        .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0)
    : 0
  const lines = collapsed ? Math.min(rawLines, 6) : rawLines
  const header = rnType.heading.lineHeight + rnSpacing.sm
  const body = lines > 0 ? lines * BODY_LINE_HEIGHT + rnSpacing.sm : 0
  const footer = node.text ? rnSpacing.xl : 0
  return header + body + footer + CARD_PAD * 2
}

function kindTone(
  kind: FlowNodeKind,
  tk: AppThemeTokens,
): { fg: string; bg: string; lineBorder: string } {
  switch (kind) {
    case 'user':
      return { fg: tk.brand.ctaForeground, bg: tk.brand.cta, lineBorder: tk.brand.cta }
    case 'error':
      return { fg: tk.error.onBg, bg: tk.error.bg, lineBorder: tk.error.text }
    case 'pending':
      return { fg: tk.text.secondary, bg: tk.surface.card, lineBorder: tk.line.container }
    case 'reasoning':
      return { fg: tk.text.secondary, bg: tk.surface.muted, lineBorder: tk.line.divider }
    default:
      return { fg: tk.text.primary, bg: tk.surface.card, lineBorder: tk.line.container }
  }
}

interface CodeSegment {
  code: boolean
  text: string
}

function splitCodeSegments(raw: string): CodeSegment[] {
  const out: CodeSegment[] = []
  let cursor = 0
  const fence = /```[a-zA-Z0-9+-]*\n?([\s\S]*?)```/g
  let match: RegExpExecArray | null = fence.exec(raw)
  while (match !== null) {
    if (match.index > cursor) out.push({ code: false, text: raw.slice(cursor, match.index) })
    out.push({ code: true, text: match[1] ?? '' })
    cursor = match.index + match[0].length
    match = fence.exec(raw)
  }
  if (cursor < raw.length) out.push({ code: false, text: raw.slice(cursor) })
  return out.length > 0 ? out : [{ code: false, text: raw }]
}

function StreamingDot({ color }: { color: string }) {
  const opacity = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 520, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 520, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [opacity])
  return <Animated.View style={[stylesStatic.liveDot, { backgroundColor: color, opacity }]} />
}

function FlowNodeBody({
  node,
  t,
  tk,
  cardStyles,
  collapsed,
  errorDetailOpen,
  onToggleErrorDetail,
  onRetryPress,
}: {
  node: FlowNode
  t: TFunction
  tk: AppThemeTokens
  cardStyles: ReturnType<typeof createCardStyles>
  collapsed: boolean
  errorDetailOpen: boolean
  onToggleErrorDetail: () => void
  onRetryPress?: () => void
}): ReactNode {
  if (node.kind === 'error') {
    const errorKind = classifyFlowError(node.text)
    return (
      <View style={stylesStatic.nodeGuide} testID={`flow-node-body-${node.id}`}>
        <Text style={[cardStyles.bodyText, stylesStatic.nodeGuideTitle, { color: tk.error.onBg }]}>
          {t(`chat.flowCanvas.errorGuide.${errorKind}.title`)}
        </Text>
        <Text style={[cardStyles.bodyText, { color: tk.text.secondary }]}>
          {t(`chat.flowCanvas.errorGuide.${errorKind}.hint`)}
        </Text>
        {onRetryPress ? (
          <View style={stylesStatic.nodeDetailWrap}>
            <Button
              variant="default"
              size="xs"
              onPress={onRetryPress}
              testID={`flow-node-error-retry-${node.id}`}
            >
              <Text style={[cardStyles.actionText, { color: tk.brand.ctaForeground }]}>
                {t('chatAlert.errorRetry')}
              </Text>
            </Button>
          </View>
        ) : null}
        {node.text ? (
          <View style={stylesStatic.nodeDetailWrap}>
            <Button
              variant="ghost"
              size="xs"
              onPress={onToggleErrorDetail}
              accessibilityState={{ expanded: errorDetailOpen }}
              testID={`flow-node-error-detail-${node.id}`}
            >
              <Text style={[cardStyles.actionText, { color: tk.error.onBg }]}>
                {errorDetailOpen
                  ? t('chat.flowCanvas.errorHideDetail')
                  : t('chat.flowCanvas.errorShowDetail')}
              </Text>
            </Button>
            {errorDetailOpen ? (
              <View
                style={[
                  stylesStatic.nodeRawBox,
                  {
                    backgroundColor: tk.surface.card,
                    borderColor: tk.line.divider,
                    borderWidth: STROKE_WIDTH.base,
                  },
                ]}
              >
                <Text
                  style={[stylesStatic.nodeRawText, { color: tk.text.secondary }]}
                  selectable
                  testID={`flow-node-error-raw-${node.id}`}
                >
                  {node.text}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    )
  }
  if (!node.text) return null
  const isUser = node.kind === 'user'
  const isOutput = node.kind === 'output'
  const textStyle = [
    cardStyles.bodyText,
    isUser ? { color: tk.brand.ctaForeground } : null,
    node.kind === 'reasoning' ? { color: tk.text.secondary } : null,
  ]

  if (collapsed) {
    const previewText = flowNodeCollapsePreview(node.text)
    return (
      <Text style={textStyle} selectable numberOfLines={6} testID={`flow-node-body-${node.id}`}>
        {isOutput ? stripInlineMarkdown(previewText) : previewText}
      </Text>
    )
  }

  if (isOutput && node.text.includes('```')) {
    return (
      <View style={cardStyles.segmentWrap}>
        {splitCodeSegments(node.text).map((segment, index) =>
          segment.code ? (
            <View
              key={`code-${index}`}
              style={[
                cardStyles.codeBox,
                { borderColor: tk.line.container, borderWidth: STROKE_WIDTH.base },
              ]}
            >
              <Text style={[cardStyles.codeText, { color: tk.text.primary }]} selectable>
                {segment.text}
              </Text>
            </View>
          ) : (
            <Text key={`text-${index}`} style={textStyle}>
              {stripInlineMarkdown(segment.text)}
            </Text>
          ),
        )}
      </View>
    )
  }

  const display = isOutput ? stripInlineMarkdown(node.text) : node.text
  return (
    <Text style={textStyle} selectable>
      {display}
    </Text>
  )
}

interface FlowNodeCardProps {
  item: FlowLayoutItem
  zoom: number
  viewport: Viewport
  t: TFunction
  tk: AppThemeTokens
  colorScheme: 'light' | 'dark'
  cardStyles: ReturnType<typeof createCardStyles>
  highlighted: boolean
  copied: boolean
  canQuote: boolean
  canCopy: boolean
  collapsed: boolean
  collapsible: boolean
  /** 从目录搜索跳转过来时带上关键词,在卡片顶部标出命中片段 */
  matchQuery?: string
  onQuote: (text: string) => void
  onCopy: (nodeId: string, text: string) => void
  onRetryPress?: () => void
  versionInfo?: MessageVersionInfo
  onSelectMessageVersion?: (rootId: string, messageId: string) => void
  onToggleCollapse: (nodeId: string) => void
  onHeight: (id: string, height: number) => void
}

const FlowNodeCard = memo(function FlowNodeCard({
  item,
  zoom,
  viewport,
  t,
  tk,
  colorScheme,
  cardStyles,
  highlighted,
  copied,
  canQuote,
  canCopy,
  collapsed,
  collapsible,
  matchQuery,
  onQuote,
  onCopy,
  onRetryPress,
  versionInfo,
  onSelectMessageVersion,
  onToggleCollapse,
  onHeight,
}: FlowNodeCardProps) {
  const { node } = item
  const [errorDetailOpen, setErrorDetailOpen] = useState(false)
  const tone = kindTone(node.kind, tk)
  const isUser = node.kind === 'user'
  const isOutput = node.kind === 'output'
  const isReasoning = node.kind === 'reasoning'
  /** 新气泡口径(对齐 Qoder/Web)：用户浅灰气泡、输出白底气泡、思考折叠行都不再挂徽章/标题/时间 */
  const plainBubble = isUser || isOutput || isReasoning
  const screenX = viewport.x + item.x * zoom
  const screenY = viewport.y + item.y * zoom
  const positionerStyle: ViewStyle = {
    position: 'absolute',
    left: screenX,
    top: screenY,
    width: item.width * zoom,
    height: item.height * zoom,
  }
  const scaleBoxStyle: ViewStyle = {
    width: item.width,
    transform: [{ scale: zoom }],
    transformOrigin: 'left top',
  }
  const titleColor = isUser ? tk.brand.ctaForeground : tk.text.primary
  const metaColor = isUser ? tk.brand.ctaForeground : tk.text.secondary
  const badgeBg = isUser ? tk.surface.card : tk.surface.muted
  const badgeText = isUser ? tk.text.primary : metaColor

  const toolStatus = node.kind === 'tool' && node.toolCall ? toolStatusLabel(node.toolCall) : ''
  const showStreaming = node.streaming === true && node.kind !== 'pending'
  const showPending = node.kind === 'pending'

  return (
    <View style={positionerStyle} pointerEvents="box-none" testID={`flow-node-wrap-${node.id}`}>
      <View
        style={scaleBoxStyle}
        testID={`flow-node-${node.id}`}
        onLayout={(event: LayoutChangeEvent) => onHeight(node.id, event.nativeEvent.layout.height)}
      >
        <View
          style={[
            cardStyles.card,
            {
              backgroundColor: tone.bg,
              borderColor: highlighted ? tk.line.selected : tone.lineBorder,
              borderWidth: highlighted ? STROKE_WIDTH.emphasis : STROKE_WIDTH.base,
            },
            node.kind === 'pending' ? cardStyles.cardPending : null,
            isUser ? cardStyles.userBubble : null,
            isReasoning ? cardStyles.reasoningShell : null,
          ]}
        >
          {!plainBubble ? (
            <View style={cardStyles.head}>
              <View style={[badgeBox, { backgroundColor: badgeBg }]}>
                <Text style={[badgeTextStyle, { color: badgeText }]}>{kindLabel(node.kind, t)}</Text>
              </View>
              <Text style={[cardStyles.title, { color: titleColor }]} numberOfLines={1}>
                {node.title}
              </Text>
              {showStreaming ? (
                <StreamingDot color={isUser ? tk.brand.ctaForeground : tk.success.deepText} />
              ) : null}
              {node.time ? (
                <Text style={[cardStyles.time, { color: metaColor }]}>{node.time}</Text>
              ) : null}
            </View>
          ) : null}

          {matchQuery?.trim() && node.text ? (
            <View
              testID={`flow-node-match-${node.id}`}
              style={[
                stylesStatic.matchBox,
                {
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.divider,
                  borderWidth: STROKE_WIDTH.base,
                },
              ]}
            >
              <Text style={[stylesStatic.matchLabel, { color: tk.text.secondary }]}>
                {t('chat.flowCanvas.searchHit')}
              </Text>
              <Text style={[stylesStatic.matchText, { color: tk.text.primary }]} numberOfLines={2}>
                {flowHighlightSegments(flowNodeSnippet(node, matchQuery, 80), matchQuery).map(
                  (segment, segmentIndex) =>
                    segment.match ? (
                      <Text
                        key={`node-match-${segmentIndex}`}
                        style={[
                          stylesStatic.searchHit,
                          { color: tk.text.primary, backgroundColor: tk.surface.muted },
                        ]}
                      >
                        {segment.text}
                      </Text>
                    ) : (
                      segment.text
                    ),
                )}
              </Text>
            </View>
          ) : null}

          {isReasoning ? (
            <View>
              <Tappable
                onPress={() => onToggleCollapse(node.id)}
                accessibilityRole="button"
                accessibilityLabel={t('chat.flowCanvas.thinkingLabel')}
                accessibilityState={{ expanded: !collapsed }}
                testID={`flow-node-thinking-${node.id}`}
                style={[cardStyles.thinkingRow]}
              >
                <Text style={[cardStyles.thinkingLabel, { color: tk.text.secondary }]}>
                  {t('chat.flowCanvas.thinkingLabel')}
                </Text>
                {collapsed ? (
                  <ChevronDown size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={1.8} />
                ) : (
                  <ChevronUp size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={1.8} />
                )}
              </Tappable>
              {!collapsed && node.text ? (
                <View style={[cardStyles.thinkingBox, { backgroundColor: tk.surface.muted }]}>
                  <Text style={[cardStyles.thinkingText, { color: tk.text.secondary }]} selectable>
                    {node.text}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : showPending ? (
            <View style={cardStyles.pendingRow}>
              <StreamingDot color={tk.text.secondary} />
              <Text style={[cardStyles.pendingText, { color: tk.text.secondary }]}>
                {t('chat.flowCanvas.thinkingHint')}
              </Text>
            </View>
          ) : (
            <FlowNodeBody
              node={node}
              t={t}
              tk={tk}
              cardStyles={cardStyles}
              collapsed={collapsed}
              errorDetailOpen={errorDetailOpen}
              onToggleErrorDetail={() => setErrorDetailOpen((open) => !open)}
              onRetryPress={onRetryPress}
            />
          )}

          {node.kind === 'tool' && toolStatus ? (
            <Text style={[cardStyles.toolStatus, { color: metaColor }]}>{toolStatus}</Text>
          ) : null}

          {(canQuote ||
            canCopy ||
            (collapsible && !isReasoning) ||
            Boolean(versionInfo) ||
            (node.kind === 'output' && Boolean(onRetryPress))) &&
          node.text &&
          (!isReasoning || !collapsed) ? (
            <View style={cardStyles.actionRow}>
              {collapsible && !isReasoning ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onPress={() => onToggleCollapse(node.id)}
                  accessibilityLabel={collapsed ? t('chat.msg.expand') : t('chat.msg.collapse')}
                  accessibilityState={{ expanded: !collapsed }}
                  testID={`flow-node-toggle-${node.id}`}
                >
                  {collapsed ? (
                    <ChevronDown size={ICON_SIZES.md} color={metaColor} strokeWidth={1.8} />
                  ) : (
                    <ChevronUp size={ICON_SIZES.md} color={metaColor} strokeWidth={1.8} />
                  )}
                </Button>
              ) : null}
              {versionInfo && onSelectMessageVersion ? (
                <FlowVersionSwitcher
                  t={t}
                  info={versionInfo}
                  colorScheme={colorScheme}
                  onSelect={onSelectMessageVersion}
                  testID={`flow-node-version-${node.id}`}
                />
              ) : null}
              {node.kind === 'output' && onRetryPress ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onPress={onRetryPress}
                  accessibilityLabel={t('chat.flowCanvas.regenerate')}
                  testID={`flow-node-regenerate-${node.id}`}
                >
                  <RefreshCw size={ICON_SIZES.md} color={metaColor} strokeWidth={1.8} />
                </Button>
              ) : null}
              {canQuote ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onPress={() => onQuote(node.text)}
                  accessibilityLabel={t('chat.flowCanvas.quote')}
                  testID={`flow-node-quote-${node.id}`}
                >
                  <Quote size={ICON_SIZES.md} color={metaColor} strokeWidth={1.8} />
                </Button>
              ) : null}
              {canCopy ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onPress={() => onCopy(node.id, node.text)}
                  accessibilityLabel={copied ? t('chat.flowCanvas.copied') : t('chat.flowCanvas.copy')}
                  testID={`flow-node-copy-${node.id}`}
                >
                  {copied ? (
                    <Check size={ICON_SIZES.md} color={tk.success.deepText} strokeWidth={2} />
                  ) : (
                    <Copy size={ICON_SIZES.md} color={metaColor} strokeWidth={1.8} />
                  )}
                </Button>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  )
})

export function ChatFlowCanvas({
  t,
  messages,
  isStreaming,
  colorScheme = 'light',
  conversationKey,
  onQuote,
  onCopy,
  onRetry,
  versionInfoByMessageId,
  onSelectMessageVersion,
  onShowClassic,
  style,
  testID = 'chat-flow-canvas',
}: ChatFlowCanvasProps) {
  const tk = getTokens(colorScheme)
  const cardStyles = useMemo(() => createCardStyles(tk), [tk])
  const dirSheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.businessForm)

  const cacheRef = useRef<FlowBuildCache<FlowToolCallLike>>({ byMessageId: new Map() })
  const nodes = useMemo(
    () => buildFlowNodes(messages, isStreaming, cacheRef.current),
    [messages, isStreaming],
  )
  const latestOutputNodeId = useMemo(() => lastFlowOutputNodeId(nodes), [nodes])

  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: rnSpacing.none,
    height: rnSpacing.none,
  })
  const canvasSizeRef = useRef(canvasSize)
  canvasSizeRef.current = canvasSize
  const canvasRef = useRef<View>(null)
  const originRef = useRef({ x: 0, y: 0 })

  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 })
  const viewportRef = useRef(viewport)
  viewportRef.current = viewport
  const applyViewport = useCallback((next: Viewport) => {
    viewportRef.current = next
    setViewport(next)
  }, [])

  const [followLatest, setFollowLatest] = useState(true)
  const followRef = useRef(followLatest)
  followRef.current = followLatest
  const prevStreamingRef = useRef(isStreaming)
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({})
  const [expandedIds, setExpandedIds] = useState<Record<string, true>>({})
  const [dirOpen, setDirOpen] = useState(false)
  const [dirQuery, setDirQuery] = useState('')
  const [dirKind, setDirKind] = useState<FlowNodeKindFilter>('all')
  const [dirOrder, setDirOrder] = useState<FlowDirectoryOrder>('newest')
  const [searchNav, setSearchNav] = useState<{
    query: string
    ids: string[]
    index: number
    kind: FlowNodeKindFilter
    order: FlowDirectoryOrder
  } | null>(null)
  const dirListRef = useRef<ScrollView | null>(null)
  const dirItemOffsetsRef = useRef<Record<string, number>>({})
  const [copiedAll, setCopiedAll] = useState(false)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [highlightQuery, setHighlightQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const copiedAllTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
      if (copiedAllTimerRef.current) clearTimeout(copiedAllTimerRef.current)
    }
  }, [])

  useEffect(() => {
    setFollowLatest(true)
    setMeasuredHeights({})
    setExpandedIds({})
    setHighlightId(null)
    setHighlightQuery('')
    setDirOpen(false)
    setDirQuery('')
    setDirKind('all')
    setDirOrder('newest')
    setSearchNav(null)
    setCopiedAll(false)
    applyViewport({ x: 0, y: 0, zoom: 1 })
  }, [conversationKey, applyViewport])

  const directoryHits = useMemo(
    () => searchFlowNodes(nodes, dirQuery, { kind: dirKind, order: dirOrder }),
    [nodes, dirQuery, dirKind, dirOrder],
  )
  const dirFiltered = dirQuery.trim().length > 0 || dirKind !== 'all'
  const activeSearchNodeId = searchNav?.ids[searchNav.index] ?? null
  const copyAllText = useMemo(() => flowConversationMarkdown(nodes), [nodes])
  useEffect(() => {
    if (!dirOpen) return
    const offset = activeSearchNodeId ? dirItemOffsetsRef.current[activeSearchNodeId] : undefined
    dirListRef.current?.scrollTo?.({
      y: offset === undefined ? 0 : Math.max(0, offset - 8),
      animated: false,
    })
  }, [dirOpen, dirQuery, dirKind, dirOrder, activeSearchNodeId])

  const worldWidth = Math.max(canvasSize.width || VIEWPORT_FALLBACK_WIDTH, WORLD_MIN_WIDTH)
  const cardWidth = Math.min(
    Math.max(worldWidth - rnSpacing.lg * 2, CARD_MIN_WIDTH),
    CARD_MAX_WIDTH,
  )

  const layout = useMemo<FlowLayoutItem[]>(() => {
    let cursorY = Math.max(rnSpacingFor.pagePadTop, FLOW_TOP_INSET)
    const items: FlowLayoutItem[] = []
    for (const node of nodes) {
      // 思考框与 Web/Qoder 对齐：默认折叠成「深度思考 ›」一行；长内容节点沿用原默认折叠规则
      const collapsed =
        (flowNodeCollapsible(node) || (node.kind === 'reasoning' && node.text.trim().length > 0)) &&
        !expandedIds[node.id]
      const height = Math.max(
        measuredHeights[node.id] ?? estimateNodeHeight(node, cardWidth, collapsed),
        rnSpacing['5xl'],
      )
      items.push({
        node,
        x: (worldWidth - cardWidth) / 2,
        y: cursorY,
        width: cardWidth,
        height,
      })
      cursorY += height + rnSpacing.lg
    }
    return items
  }, [nodes, measuredHeights, expandedIds, cardWidth, worldWidth])
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  const bottomYForZoom = useCallback((zoom: number): number => {
    const { height } = canvasSizeRef.current
    const bottom = layoutRef.current
    const contentHeight =
      bottom.length > 0
        ? (bottom[bottom.length - 1]!.y + bottom[bottom.length - 1]!.height) * zoom
        : 0
    if (bottom.length === 0) return 0
    const usableHeight = Math.max(height - FLOW_BOTTOM_INSET, 0)
    if (contentHeight <= usableHeight - rnSpacing.lg) return 0
    const bottomAlignedY = usableHeight - contentHeight
    if (bottomAlignedY >= 0) return 0
    // 画布可视区从工具条下方开始:贴底后若最上面只露出某张卡的一截,优先把下一张完整卡
    // 对齐到顶部留白,避免出现被裁掉标题的半截卡片;对齐后最新卡仍须停在底部留白之上。
    const firstVisibleIndex = bottom.findIndex(
      (item) => (item.y + item.height) * zoom + bottomAlignedY > 0,
    )
    if (firstVisibleIndex >= 0) {
      const clipped = bottom[firstVisibleIndex]!
      const clippedTop = clipped.y * zoom + bottomAlignedY
      const next = bottom[firstVisibleIndex + 1]
      if (clippedTop < FLOW_TOP_INSET && next && firstVisibleIndex + 1 < bottom.length - 1) {
        const snappedY = FLOW_TOP_INSET - next.y * zoom
        if (contentHeight + snappedY <= usableHeight) return snappedY
      }
    }
    return bottomAlignedY
  }, [])

  useEffect(() => {
    if (!followLatest || canvasSize.height <= 0) return
    const current = viewportRef.current
    const nextY = bottomYForZoom(current.zoom)
    if (Math.abs(nextY - current.y) > 0.5) {
      applyViewport({ x: current.x, y: nextY, zoom: current.zoom })
    }
  }, [layout, followLatest, canvasSize.height, canvasSize.width, applyViewport, bottomYForZoom])

  const handleSurfaceLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setCanvasSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height },
    )
    const ref = canvasRef.current as unknown as {
      measureInWindow?: (cb: (x: number, y: number) => void) => void
    } | null
    ref?.measureInWindow?.((x, y) => {
      originRef.current = { x, y }
    })
  }, [])

  const handleNodeHeight = useCallback((id: string, height: number) => {
    if (!Number.isFinite(height) || height <= 0) return
    setMeasuredHeights((prev) => {
      const old = prev[id]
      if (old !== undefined && Math.abs(old - height) < 1) return prev
      return { ...prev, [id]: height }
    })
  }, [])

  const markManual = useCallback(() => {
    if (!followRef.current) return
    followRef.current = false
    setFollowLatest(false)
  }, [])

  const jumpToLatest = useCallback(() => {
    followRef.current = true
    setFollowLatest(true)
    const current = viewportRef.current
    applyViewport({ x: 0, y: bottomYForZoom(current.zoom), zoom: current.zoom })
  }, [applyViewport, bottomYForZoom])

  const zoomAroundCenter = useCallback(
    (targetZoom: number) => {
      const current = viewportRef.current
      const { width, height } = canvasSizeRef.current
      const clamped = clamp(targetZoom, MIN_SCALE, MAX_SCALE)
      if (Math.abs(clamped - current.zoom) < 0.001) return
      const center = { x: width / 2, y: height / 2 }
      const next = viewportForPinch(current, center, center, clamped / current.zoom)
      const finalViewport: Viewport = {
        x: next.x,
        y: followRef.current ? bottomYForZoom(clamped) : next.y,
        zoom: clamped,
      }
      applyViewport(finalViewport)
    },
    [applyViewport, bottomYForZoom],
  )

  const fitAll = useCallback(() => {
    if (layout.length === 0) return
    const { width, height } = canvasSizeRef.current
    if (width <= 0 || height <= 0) return
    const first = layout[0]!
    const last = layout[layout.length - 1]!
    const boundsX = first.x
    const boundsY = first.y
    const boundsWidth = Math.max(first.width, 1)
    const boundsHeight = Math.max(last.y + last.height - first.y, 1)
    const padding = rnSpacing['2xl']
    const zoom = clamp(
      Math.min((width - padding * 2) / boundsWidth, (height - padding * 2) / boundsHeight),
      MIN_SCALE,
      MAX_SCALE,
    )
    followRef.current = false
    setFollowLatest(false)
    applyViewport({
      x: width / 2 - (boundsX + boundsWidth / 2) * zoom,
      y: height / 2 - (boundsY + boundsHeight / 2) * zoom,
      zoom,
    })
  }, [applyViewport, layout])

  const resetZoom = useCallback(() => {
    const current = viewportRef.current
    const { width, height } = canvasSizeRef.current
    const center = { x: width / 2, y: height / 2 }
    const worldCenter = screenToWorld(center, current)
    applyViewport({
      x: followRef.current ? 0 : center.x - worldCenter.x,
      y: followRef.current ? bottomYForZoom(1) : center.y - worldCenter.y,
      zoom: 1,
    })
  }, [applyViewport, bottomYForZoom])

  const closeDirectory = useCallback(() => {
    setDirOpen(false)
    setDirQuery('')
    setDirKind('all')
    setDirOrder('newest')
  }, [])

  const closeSearchNav = useCallback(() => {
    setSearchNav(null)
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = null
    setHighlightId(null)
    setHighlightQuery('')
  }, [])

  // 新一轮提问开始流式输出 → 自动回到最新输出并恢复跟随(对齐 Web 同判据),
  // 同时收起上一轮的搜索结果导航,避免用户搜完旧内容后发新问题看不到正在生成的回答。
  useEffect(() => {
    if (isStreaming && !prevStreamingRef.current) {
      followRef.current = true
      setFollowLatest(true)
      closeSearchNav()
    }
    prevStreamingRef.current = isStreaming
  }, [isStreaming, closeSearchNav])

  useEffect(() => {
    if (!searchNav) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dirOpen) {
        closeDirectory()
        return true
      }
      closeSearchNav()
      return true
    })
    return () => subscription.remove()
  }, [searchNav, dirOpen, closeDirectory, closeSearchNav])

  const openDirectory = useCallback(() => {
    setDirQuery('')
    setDirKind('all')
    setDirOrder('newest')
    setDirOpen(true)
  }, [])

  const toggleNodeCollapsed = useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = { ...prev }
      if (next[nodeId]) delete next[nodeId]
      else next[nodeId] = true
      return next
    })
    setMeasuredHeights((prev) => {
      if (!(nodeId in prev)) return prev
      const next = { ...prev }
      delete next[nodeId]
      return next
    })
  }, [])

  const handleCopyAll = useCallback(() => {
    if (!onCopy || !copyAllText) return
    onCopy(copyAllText)
    setCopiedAll(true)
    if (copiedAllTimerRef.current) clearTimeout(copiedAllTimerRef.current)
    copiedAllTimerRef.current = setTimeout(() => setCopiedAll(false), 1600)
  }, [copyAllText, onCopy])

  const jumpToNode = useCallback(
    (nodeId: string, matchQuery = '') => {
      const item = layoutRef.current.find((entry) => entry.node.id === nodeId)
      if (!item) return
      closeDirectory()
      const node = nodes.find((entry) => entry.id === nodeId)
      const collapsibleNode = Boolean(
        node &&
          (flowNodeCollapsible(node) ||
            (node.kind === 'reasoning' && node.text.trim().length > 0)),
      )
      const shouldExpand = Boolean(collapsibleNode && !expandedIds[nodeId])
      if (shouldExpand) {
        setExpandedIds((prev) => ({ ...prev, [nodeId]: true }))
        setMeasuredHeights((prev) => {
          if (!(nodeId in prev)) return prev
          const next = { ...prev }
          delete next[nodeId]
          return next
        })
      }
      followRef.current = false
      setFollowLatest(false)
      const { width, height } = canvasSizeRef.current
      const current = viewportRef.current
      const zoom = current.zoom < 0.8 ? 1 : current.zoom
      const targetY = shouldExpand ? Math.max(FLOW_TOP_INSET, height * 0.12) : height / 2
      applyViewport({
        x: width / 2 - (item.x + item.width / 2) * zoom,
        y: targetY - (shouldExpand ? item.y : item.y + item.height / 2) * zoom,
        zoom,
      })
      setHighlightId(nodeId)
      setHighlightQuery(matchQuery.trim())
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
      highlightTimerRef.current = setTimeout(() => {
        setHighlightId(null)
        setHighlightQuery('')
      }, 1800)
    },
    [applyViewport, closeDirectory, nodes, expandedIds],
  )

  const jumpFromDirectory = useCallback(
    (nodeId: string) => {
      const rawQuery = dirQuery
      const query = rawQuery.trim()
      if (query && directoryHits.length > 1) {
        const index = directoryHits.findIndex((hit) => hit.node.id === nodeId)
        setSearchNav(
          index >= 0
            ? {
                query,
                ids: directoryHits.map((hit) => hit.node.id),
                index,
                kind: dirKind,
                order: dirOrder,
              }
            : null,
        )
      } else {
        setSearchNav(null)
      }
      jumpToNode(nodeId, rawQuery)
    },
    [dirQuery, directoryHits, dirKind, dirOrder, jumpToNode],
  )

  const reopenSearchResults = useCallback(() => {
    if (!searchNav) return
    setDirQuery(searchNav.query)
    setDirKind(searchNav.kind)
    setDirOrder(searchNav.order)
    setDirOpen(true)
  }, [searchNav])

  const stepSearchNav = useCallback(
    (delta: number) => {
      if (!searchNav || searchNav.ids.length < 2) return
      const index = stepFlowSearchIndex(searchNav.index, searchNav.ids.length, delta)
      const nodeId = searchNav.ids[index]
      if (!nodeId) return
      setSearchNav({ ...searchNav, index })
      jumpToNode(nodeId, searchNav.query)
    },
    [searchNav, jumpToNode],
  )

  const recenterSearchHit = useCallback(() => {
    if (!searchNav || !activeSearchNodeId) return
    jumpToNode(activeSearchNodeId, searchNav.query)
  }, [activeSearchNodeId, jumpToNode, searchNav])

  const handleQuote = useCallback(
    (text: string) => {
      onQuote?.(text)
    },
    [onQuote],
  )

  const handleCopy = useCallback(
    (nodeId: string, text: string) => {
      if (!onCopy) return
      onCopy(text)
      setCopiedId(nodeId)
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
      copiedTimerRef.current = setTimeout(() => setCopiedId(null), 1500)
    },
    [onCopy],
  )

  // ─── 画布手势:单指平移、双指捏合(与 AgentCanvasScreen 同一套共享几何内核)────
  const gestureRef = useRef<GestureState | null>(null)
  const panResponder = useMemo(() => {
    const toLocal = (page: CanvasPoint): CanvasPoint => ({
      x: page.x - originRef.current.x,
      y: page.y - originRef.current.y,
    })
    const rebase = (
      gesture: GestureState,
      touches: ReadonlyArray<{ pageX: number; pageY: number }>,
      mode: 'pan' | 'pinch',
    ) => {
      const current = viewportRef.current
      const metrics = touchMetrics(touches)
      const page = readPagePoint(touches)
      gesture.mode = mode
      gesture.startVp = current
      gesture.startCenter = toLocal(metrics.center)
      gesture.startDistance = metrics.distance > 0 ? metrics.distance : 1
      gesture.lastPage = page
      gesture.startPage = page
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: (event) => touchesOf(event).length >= 2,
      onMoveShouldSetPanResponder: (event, state) => {
        if (touchesOf(event).length >= 2) return true
        return Math.abs(state.dx) > 6 || Math.abs(state.dy) > 6
      },
      onMoveShouldSetPanResponderCapture: (event) => touchesOf(event).length >= 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const touches = touchesOf(event)
        const metrics = touchMetrics(touches)
        const page = readPagePoint(touches)
        gestureRef.current = {
          mode: touches.length >= 2 ? 'pinch' : 'pan',
          startVp: viewportRef.current,
          startCenter: toLocal(metrics.center),
          startDistance: metrics.distance > 0 ? metrics.distance : 1,
          lastPage: page,
          startPage: page,
          moved: touches.length >= 2,
        }
      },
      onPanResponderMove: (event) => {
        const gesture = gestureRef.current
        if (!gesture) return
        const touches = touchesOf(event)
        const nextMode: 'pan' | 'pinch' = touches.length >= 2 ? 'pinch' : 'pan'
        if (nextMode !== gesture.mode) {
          rebase(gesture, touches, nextMode)
          gesture.moved = nextMode === 'pinch'
          return
        }
        if (nextMode === 'pinch') {
          if (touches.length < 2) return
          const metrics = touchMetrics(touches)
          const rawFactor = metrics.distance > 0 ? metrics.distance / gesture.startDistance : 1
          const targetZoom = clamp(gesture.startVp.zoom * rawFactor, MIN_SCALE, MAX_SCALE)
          const factor = targetZoom / gesture.startVp.zoom
          gesture.moved = true
          markManual()
          applyViewport(
            viewportForPinch(gesture.startVp, gesture.startCenter, toLocal(metrics.center), factor),
          )
          return
        }
        const page = readPagePoint(touches)
        if (!gesture.moved) {
          const dist = Math.hypot(page.x - gesture.startPage.x, page.y - gesture.startPage.y)
          if (dist <= rnSpacing.xs) return
          gesture.moved = true
        }
        const dx = page.x - gesture.lastPage.x
        const dy = page.y - gesture.lastPage.y
        gesture.lastPage = page
        if (dx === 0 && dy === 0) return
        markManual()
        const current = viewportRef.current
        applyViewport({ x: current.x + dx, y: current.y + dy, zoom: current.zoom })
      },
      onPanResponderRelease: () => {
        gestureRef.current = null
      },
      onPanResponderTerminate: () => {
        gestureRef.current = null
      },
    })
  }, [applyViewport, markManual])

  // 只有视口附近节点进视图树;未测量画布尺寸(测试/首帧)时全量渲染。
  const visibleLayout = useMemo(() => {
    if (canvasSize.width <= 0 || canvasSize.height <= 0) return layout
    const margin = rnSpacing['6xl']
    return layout.filter((item) => {
      const top = viewport.y + item.y * viewport.zoom
      const bottom = top + item.height * viewport.zoom
      const left = viewport.x + item.x * viewport.zoom
      const right = left + item.width * viewport.zoom
      return (
        bottom >= -margin &&
        top <= canvasSize.height + margin &&
        right >= -margin &&
        left <= canvasSize.width + margin
      )
    })
  }, [layout, viewport, canvasSize.width, canvasSize.height])

  const gridStep = rnSpacing['2xl'] * viewport.zoom
  const verticalLines = useMemo(() => {
    if (canvasSize.width <= 0 || canvasSize.height <= 0) return []
    const offset = ((viewport.x % gridStep) + gridStep) % gridStep
    const lines: number[] = []
    for (let x = offset; x <= canvasSize.width; x += gridStep) lines.push(x)
    return lines
  }, [canvasSize.width, canvasSize.height, viewport.x, gridStep])
  const horizontalLines = useMemo(() => {
    if (canvasSize.width <= 0 || canvasSize.height <= 0) return []
    const offset = ((viewport.y % gridStep) + gridStep) % gridStep
    const lines: number[] = []
    for (let y = offset; y <= canvasSize.height; y += gridStep) lines.push(y)
    return lines
  }, [canvasSize.width, canvasSize.height, viewport.y, gridStep])

  const axisX = viewport.x + (worldWidth / 2) * viewport.zoom
  const firstNode = layout[0]
  const lastNode = layout[layout.length - 1]
  const axisTop = firstNode ? viewport.y + firstNode.y * viewport.zoom : 0
  const axisBottom = lastNode ? viewport.y + (lastNode.y + lastNode.height) * viewport.zoom : 0
  const zoomPercent = Math.round(viewport.zoom * 100)
  const canShowLatest = nodes.length > 0 && !followLatest
  const empty = nodes.length === 0

  return (
    <View style={[stylesStatic.host, { backgroundColor: tk.surface.bg }, style]} testID={testID}>
      <View style={stylesStatic.topBar} pointerEvents="box-none">
        <View style={stylesStatic.topGroup}>
          <Button
            variant="secondary"
            size="sm"
            accessibilityLabel={t('chat.flowCanvas.directory')}
            testID="flow-directory-button"
            onPress={openDirectory}
          >
            <LocateFixed size={ICON_SIZES.md} color={tk.text.primary} strokeWidth={1.9} />
            <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
              {t('chat.flowCanvas.directory')}
            </Text>
          </Button>
          {onShowClassic ? (
            <Button
              variant="secondary"
              size="sm"
              accessibilityLabel={t('chat.flowCanvas.classic')}
              testID="flow-classic-button"
              onPress={onShowClassic}
            >
              <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
                {t('chat.flowCanvas.classic')}
              </Text>
            </Button>
          ) : null}
        </View>
        {/* 顶栏右簇对齐 Web chat-flow-canvas：缩小 → 100% → 放大 → 适配；底部不再放缩放钮 */}
        <View style={stylesStatic.topGroup}>
          <Button
            variant="secondary"
            size="icon"
            accessibilityLabel={t('chat.flowCanvas.zoomOut')}
            testID="flow-zoom-out"
            onPress={() => zoomAroundCenter(viewportRef.current.zoom / 1.2)}
          >
            <Minus size={ICON_SIZES.md} color={tk.text.primary} strokeWidth={2} />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            accessibilityLabel={t('chat.flowCanvas.resetZoom')}
            testID="flow-reset-zoom"
            onPress={resetZoom}
          >
            <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
              {t('chat.flowCanvas.zoomPercent', { percent: zoomPercent })}
            </Text>
          </Button>
          <Button
            variant="secondary"
            size="icon"
            accessibilityLabel={t('chat.flowCanvas.zoomIn')}
            testID="flow-zoom-in"
            onPress={() => zoomAroundCenter(viewportRef.current.zoom * 1.2)}
          >
            <Plus size={ICON_SIZES.md} color={tk.text.primary} strokeWidth={2} />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            accessibilityLabel={t('chat.flowCanvas.fit')}
            testID="flow-fit-button"
            onPress={fitAll}
          >
            <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
              {t('chat.flowCanvas.fit')}
            </Text>
          </Button>
        </View>
      </View>

      {searchNav ? (
        <View style={stylesStatic.searchNavBar} pointerEvents="box-none">
          <View
            style={[
              stylesStatic.searchNavCard,
              {
                backgroundColor: tk.surface.card,
                borderColor: tk.line.divider,
                borderWidth: STROKE_WIDTH.base,
              },
            ]}
          >
            <Button
              variant="ghost"
              size="xs"
              accessibilityLabel={t('chat.flowCanvas.searchRecenter')}
              testID="flow-search-position"
              onPress={recenterSearchHit}
            >
              <Text style={[stylesStatic.searchNavPosition, { color: tk.text.secondary }]}>
                {t('chat.flowCanvas.searchPosition', {
                  current: searchNav.index + 1,
                  total: searchNav.ids.length,
                })}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="xs"
              accessibilityLabel={t('chat.flowCanvas.searchResults')}
              testID="flow-search-results"
              onPress={reopenSearchResults}
            >
              <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
                {t('chat.flowCanvas.searchResults')}
              </Text>
            </Button>
            <Button
              variant="secondary"
              size="xs"
              accessibilityLabel={t('chat.flowCanvas.searchPrev')}
              testID="flow-search-prev"
              onPress={() => stepSearchNav(-1)}
            >
              <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
                {t('chat.flowCanvas.searchPrev')}
              </Text>
            </Button>
            <Button
              variant="secondary"
              size="xs"
              accessibilityLabel={t('chat.flowCanvas.searchNext')}
              testID="flow-search-next"
              onPress={() => stepSearchNav(1)}
            >
              <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
                {t('chat.flowCanvas.searchNext')}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="xs"
              accessibilityLabel={t('common.close')}
              testID="flow-search-close"
              onPress={closeSearchNav}
            >
              <X size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          </View>
        </View>
      ) : null}

      <View
        style={stylesStatic.stage}
        onLayout={handleSurfaceLayout}
        ref={canvasRef}
        {...panResponder.panHandlers}
      >
        {canvasSize.width > 0 && canvasSize.height > 0 ? (
          <Svg
            pointerEvents="none"
            width={canvasSize.width}
            height={canvasSize.height}
            style={StyleSheet.absoluteFill}
          >
            {verticalLines.map((x) => (
              <Line
                key={`v-${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={canvasSize.height}
                stroke={tk.line.divider}
                strokeWidth={1}
              />
            ))}
            {horizontalLines.map((y) => (
              <Line
                key={`h-${y}`}
                x1={0}
                y1={y}
                x2={canvasSize.width}
                y2={y}
                stroke={tk.line.divider}
                strokeWidth={1}
              />
            ))}
            {firstNode && lastNode ? (
              <Line
                x1={axisX}
                y1={axisTop}
                x2={axisX}
                y2={axisBottom}
                stroke={tk.line.containerStrong}
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
            ) : null}
          </Svg>
        ) : null}

        {empty ? (
          <View style={stylesStatic.canvasHint} pointerEvents="none">
            <View
              style={[
                stylesStatic.canvasHintCard,
                {
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.container,
                  borderWidth: STROKE_WIDTH.base,
                },
              ]}
            >
              <View style={[badgeBox, { backgroundColor: tk.surface.muted }]}>
                <Text style={[badgeTextStyle, { color: tk.text.secondary }]}>
                  {t('chat.flowCanvas.emptyBadge')}
                </Text>
              </View>
              <EmptyState
                dense
                title={t('chat.flowCanvas.emptyTitle')}
                desc={t('chat.flowCanvas.emptyHint') + '\n' + t('chat.flowCanvas.gestureHint')}
                colorScheme={colorScheme}
              />
              <ArrowDown size={ICON_SIZES.md} color={tk.text.tertiary} strokeWidth={1.6} />
            </View>
          </View>
        ) : null}

        {visibleLayout.map((item) => {
          const collapsible =
            flowNodeCollapsible(item.node) ||
            (item.node.kind === 'reasoning' && item.node.text.trim().length > 0)
          const focus = flowSearchNodeFocus(
            item.node.id,
            highlightId,
            highlightQuery,
            activeSearchNodeId,
            searchNav?.query ?? '',
          )
          return (
            <FlowNodeCard
              key={item.node.id}
              item={item}
              zoom={viewport.zoom}
              viewport={viewport}
              t={t}
              tk={tk}
              colorScheme={colorScheme}
              cardStyles={cardStyles}
              highlighted={focus.highlighted}
              copied={copiedId === item.node.id}
              canQuote={Boolean(onQuote)}
              canCopy={Boolean(onCopy)}
              collapsed={collapsible && !expandedIds[item.node.id]}
              collapsible={collapsible}
              matchQuery={focus.matchQuery}
              onQuote={handleQuote}
              onCopy={handleCopy}
              onRetryPress={
                onRetry &&
                !isStreaming &&
                item.node.messageId &&
                (item.node.kind === 'error' || item.node.id === latestOutputNodeId)
                  ? () => onRetry(item.node.messageId as string)
                  : undefined
              }
              versionInfo={
                item.node.kind === 'output' &&
                item.node.messageId &&
                item.node.id === `${item.node.messageId}-c-0`
                  ? versionInfoByMessageId?.get(item.node.messageId)
                  : undefined
              }
              onSelectMessageVersion={onSelectMessageVersion}
              onToggleCollapse={toggleNodeCollapsed}
              onHeight={handleNodeHeight}
            />
          )
        })}
      </View>

      {nodes.length > 0 && canShowLatest ? (
        <View style={stylesStatic.followBar} pointerEvents="box-none">
          <Button
            variant="default"
            size="sm"
            accessibilityLabel={t('chat.flowCanvas.follow')}
            testID="flow-follow-latest"
            onPress={jumpToLatest}
          >
            <View style={stylesStatic.followInner}>
              <ArrowDown size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
              <Text style={[stylesStatic.followText, { color: tk.brand.ctaForeground }]}>
                {t('chat.flowCanvas.follow')}
              </Text>
            </View>
          </Button>
        </View>
      ) : null}

      <AppModal visible={dirOpen} variant="fade" onRequestClose={closeDirectory}>
        <View style={stylesStatic.dirRoot}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            feedback={false}
            style={[StyleSheet.absoluteFill, { backgroundColor: rnCssLight.black20 }]}
            onPress={closeDirectory}
            testID="flow-directory-backdrop"
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={closeDirectory}
            style={[stylesStatic.dirSheet, dirSheetMaxStyle, { backgroundColor: tk.surface.card }]}
          >
            <View style={[stylesStatic.dirHead, { borderBottomColor: tk.line.divider }]}>
              <View style={stylesStatic.dirHeadText}>
                <Text style={[stylesStatic.dirTitle, { color: tk.text.primary }]}>
                  {t('chat.flowCanvas.directory')}
                </Text>
                <Text style={[stylesStatic.dirSubtitle, { color: tk.text.secondary }]}>
                  {dirFiltered
                    ? t('chat.flowCanvas.searchMatches', { count: directoryHits.length })
                    : t('chat.flowCanvas.directoryCount', { count: nodes.length })}
                </Text>
              </View>
              <View style={stylesStatic.dirHeadActions}>
                <Button
                  variant="ghost"
                  size="xs"
                  onPress={() => setDirOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
                  accessibilityLabel={
                    dirOrder === 'newest'
                      ? t('chat.flowCanvas.orderNewest')
                      : t('chat.flowCanvas.orderOldest')
                  }
                  testID="flow-directory-order"
                >
                  <Text style={[stylesStatic.dirCopyText, { color: tk.text.primary }]}>
                    {dirOrder === 'newest'
                      ? t('chat.flowCanvas.orderNewest')
                      : t('chat.flowCanvas.orderOldest')}
                  </Text>
                </Button>
                {onCopy && copyAllText ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    onPress={handleCopyAll}
                    accessibilityLabel={
                      copiedAll ? t('chat.flowCanvas.copyAllDone') : t('chat.flowCanvas.copyAll')
                    }
                    testID="flow-directory-copy-all"
                  >
                    <View style={stylesStatic.dirCopyLabel}>
                      {copiedAll ? (
                        <Check size={ICON_SIZES.md} color={tk.success.deepText} strokeWidth={2} />
                      ) : (
                        <Copy size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={1.8} />
                      )}
                      <Text
                        style={[
                          stylesStatic.dirCopyText,
                          { color: copiedAll ? tk.success.deepText : tk.text.primary },
                        ]}
                      >
                        {copiedAll
                          ? t('chat.flowCanvas.copyAllDone')
                          : t('chat.flowCanvas.copyAll')}
                      </Text>
                    </View>
                  </Button>
                ) : null}
                <CloseButton
                  size="sm"
                  tone="muted"
                  onPress={closeDirectory}
                  accessibilityLabel={t('common.close')}
                  testID="flow-directory-close"
                />
              </View>
            </View>
            <View style={[stylesStatic.dirSearchRow, { borderBottomColor: tk.line.divider }]}>
              <SearchInput
                inline
                colorScheme={colorScheme}
                voiceEnabled={false}
                value={dirQuery}
                onChangeText={setDirQuery}
                placeholder={t('chat.flowCanvas.searchPlaceholder')}
                accessibilityLabel={t('chat.flowCanvas.searchPlaceholder')}
                testID="flow-directory-search"
                clearTestID="flow-directory-search-clear"
                clearAriaLabel={t('chat.flowCanvas.clearSearch')}
                containerStyle={stylesStatic.dirSearchGrow}
                onSubmit={() => {
                  const first = directoryHits[0]
                  if (first) jumpFromDirectory(first.node.id)
                }}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={[stylesStatic.dirKindWrap, { borderBottomColor: tk.line.divider }]}
              contentContainerStyle={stylesStatic.dirKindRow}
            >
              {FLOW_DIRECTORY_FILTERS.map((kind) => {
                const selected = dirKind === kind
                const label = kind === 'all' ? t('chat.voiceNote.groupAll') : kindLabel(kind, t)
                return (
                  <OptionChip
                    key={kind}
                    selected={selected}
                    onPress={() => setDirKind(kind)}
                    label={label}
                    inactiveSurface="muted"
                    accessibilityLabel={label}
                    testID={`flow-directory-kind-${kind}`}
                  />
                )
              })}
            </ScrollView>
            <ScrollView
              ref={dirListRef}
              style={stylesStatic.dirList}
              contentContainerStyle={stylesStatic.dirListContent}
              keyboardShouldPersistTaps="handled"
            >
              {directoryHits.length === 0 ? (
                <View style={stylesStatic.dirEmpty}>
                  <EmptyState
                    dense
                    title={
                      dirFiltered
                        ? t('chat.flowCanvas.searchEmpty')
                        : t('chat.flowCanvas.directoryEmpty')
                    }
                    colorScheme={colorScheme}
                  />
                  {dirFiltered ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      onPress={() => {
                        setDirQuery('')
                        setDirKind('all')
                      }}
                      accessibilityLabel={
                        dirQuery.trim()
                          ? t('chat.flowCanvas.clearSearch')
                          : t('chat.voiceNote.groupAll')
                      }
                      testID="flow-directory-empty-reset"
                    >
                      <Text style={[stylesStatic.chipText, { color: tk.text.primary }]}>
                        {dirQuery.trim()
                          ? t('chat.flowCanvas.clearSearch')
                          : t('chat.voiceNote.groupAll')}
                      </Text>
                    </Button>
                  ) : null}
                </View>
              ) : (
                directoryHits.map(({ node, index }) => {
                  const tone = kindTone(node.kind, tk)
                  const nodeKindLabel = kindLabel(node.kind, t)
                  const hasText = node.text.trim().length > 0
                  const canQuote =
                    Boolean(onQuote) &&
                    hasText &&
                    (node.kind === 'user' || node.kind === 'output' || node.kind === 'reasoning')
                  const copied = copiedId === node.id
                  const current = activeSearchNodeId === node.id
                  const excerpt = flowNodeSnippet(node, dirQuery)
                  const titleSegments = flowHighlightSegments(
                    `${index + 1}. ${node.title}`,
                    dirQuery,
                  )
                  const excerptSegments = flowHighlightSegments(excerpt, dirQuery)
                  return (
                    <View
                      key={node.id}
                      style={[stylesStatic.dirItem, {}]}
                      onLayout={(event) => {
                        const y = event.nativeEvent.layout.y
                        dirItemOffsetsRef.current[node.id] = y
                        if (current) {
                          dirListRef.current?.scrollTo?.({
                            y: Math.max(0, y - 8),
                            animated: false,
                          })
                        }
                      }}
                    >
                      <Tappable
                        accessibilityRole="button"
                        accessibilityLabel={`${index + 1}. ${nodeKindLabel} ${excerpt}`}
                        testID={`flow-directory-item-${node.id}`}
                        onPress={() => jumpFromDirectory(node.id)}
                        style={stylesStatic.dirItemMain}
                      >
                        <View
                          style={[
                            badgeBox,
                            {
                              backgroundColor: tone.bg,
                              borderColor: tone.lineBorder,
                              borderWidth: STROKE_WIDTH.base,
                            },
                          ]}
                        >
                          <Text style={[badgeTextStyle, { color: tone.fg }]}>{nodeKindLabel}</Text>
                        </View>
                        <View style={stylesStatic.dirItemBody}>
                          <Text
                            style={[stylesStatic.dirItemTitle, { color: tk.text.primary }]}
                            numberOfLines={1}
                          >
                            {titleSegments.map((segment, segmentIndex) =>
                              segment.match ? (
                                <Text
                                  key={`title-${segmentIndex}`}
                                  style={[
                                    stylesStatic.searchHit,
                                    { color: tk.text.primary, backgroundColor: tk.surface.muted },
                                  ]}
                                >
                                  {segment.text}
                                </Text>
                              ) : (
                                segment.text
                              ),
                            )}
                          </Text>
                          <Text
                            style={[stylesStatic.dirItemHint, { color: tk.text.secondary }]}
                            numberOfLines={2}
                          >
                            {excerptSegments.map((segment, segmentIndex) =>
                              segment.match ? (
                                <Text
                                  key={`excerpt-${segmentIndex}`}
                                  style={[
                                    stylesStatic.searchHit,
                                    { color: tk.text.primary, backgroundColor: tk.surface.muted },
                                  ]}
                                >
                                  {segment.text}
                                </Text>
                              ) : (
                                segment.text
                              ),
                            )}
                          </Text>
                        </View>
                        {current ? (
                          <View style={[badgeBox, { backgroundColor: tk.surface.muted }]}>
                            <Text
                              style={[badgeTextStyle, { color: tk.text.primary }]}
                              testID={`flow-directory-current-${node.id}`}
                            >
                              {t('chat.flowCanvas.searchCurrent')}
                            </Text>
                          </View>
                        ) : null}
                        {node.time ? (
                          <Text style={[stylesStatic.dirItemTime, { color: tk.text.tertiary }]}>
                            {node.time}
                          </Text>
                        ) : null}
                      </Tappable>
                      {canQuote || (onCopy && hasText) ? (
                        <View style={stylesStatic.dirItemActions}>
                          {canQuote ? (
                            <Button
                              variant="ghost"
                              size="xs"
                              onPress={() => {
                                handleQuote(node.text)
                                closeDirectory()
                              }}
                              accessibilityLabel={t('chat.flowCanvas.quote')}
                              testID={`flow-directory-quote-${node.id}`}
                            >
                              <View style={stylesStatic.dirCopyLabel}>
                                <Quote
                                  size={ICON_SIZES.md}
                                  color={tk.text.secondary}
                                  strokeWidth={1.8}
                                />
                                <Text
                                  style={[stylesStatic.dirCopyText, { color: tk.text.primary }]}
                                >
                                  {t('chat.flowCanvas.quote')}
                                </Text>
                              </View>
                            </Button>
                          ) : null}
                          {onCopy && hasText ? (
                            <Button
                              variant="ghost"
                              size="xs"
                              onPress={() => handleCopy(node.id, node.text)}
                              accessibilityLabel={
                                copied ? t('chat.flowCanvas.copied') : t('chat.flowCanvas.copy')
                              }
                              testID={`flow-directory-copy-${node.id}`}
                            >
                              <View style={stylesStatic.dirCopyLabel}>
                                {copied ? (
                                  <Check
                                    size={ICON_SIZES.md}
                                    color={tk.success.deepText}
                                    strokeWidth={2}
                                  />
                                ) : (
                                  <Copy
                                    size={ICON_SIZES.md}
                                    color={tk.text.secondary}
                                    strokeWidth={1.8}
                                  />
                                )}
                                <Text
                                  style={[
                                    stylesStatic.dirCopyText,
                                    { color: copied ? tk.success.deepText : tk.text.primary },
                                  ]}
                                >
                                  {copied ? t('chat.flowCanvas.copied') : t('chat.flowCanvas.copy')}
                                </Text>
                              </View>
                            </Button>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  )
                })
              )}
            </ScrollView>
          </View>
        </View>
      </AppModal>
    </View>
  )
}

const stylesStatic = StyleSheet.create({
  host: {
    flex: 1,
    overflow: 'hidden',
  },
  stage: {
    flex: 1,
    overflow: 'hidden',
  },
  canvasHint: {
    position: 'absolute',
    top: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacingFor.pagePadX,
  },
  canvasHintCard: {
    width: '100%',
    maxWidth: CARD_MAX_WIDTH,
    alignItems: 'center',
    gap: rnSpacingFor.cardGap,
    padding: CARD_PAD,
    borderRadius: rnRadiusFor.card,
    borderStyle: 'dashed',
  },
  liveDot: {
    width: ICON_SIZES.xs,
    height: ICON_SIZES.xs,
    borderRadius: ICON_SIZES.xs / 2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing.sm,
    zIndex: 6,
  },
  topGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gap,
  },
  chipText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  searchNavBar: {
    alignItems: 'center',
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacing.sm,
    zIndex: 5,
  },
  searchNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gapTight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.card,
    ...ELEVATION_STEPS.md,
  },
  searchNavPosition: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontVariant: ['tabular-nums'],
  },
  // 对齐 Web：仅「回到最新输出」悬浮在画布底部居中；缩放簇已在顶栏右簇
  followBar: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.md,
    zIndex: 5,
    alignItems: 'center',
  },
  followInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gapTight,
  },
  followText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  dirRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dirSheet: {
    // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.businessForm) 叠加数值上限
    maxHeight: undefined,
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
  },
  dirHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingVertical: rnSpacing.md,
  },
  dirHeadText: {
    flex: 1,
    gap: rnSpacing['2xs'],
  },
  dirTitle: {
    fontSize: rnType.heading.size,
    lineHeight: rnType.heading.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  dirSubtitle: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  dirHeadActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gapTight,
  },
  dirCopyLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  },
  dirCopyText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  dirSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gapTight,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingVertical: rnSpacing.sm,
  },
  dirKindWrap: {
    flexGrow: 0,
  },
  dirKindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacingFor.gap,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingVertical: rnSpacing.sm,
  },
  dirSearchGrow: {
    flex: 1,
  },
  dirEmpty: {
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing.lg,
  },
  dirList: {
    flexGrow: 0,
  },
  dirListContent: {
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  dirItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingVertical: rnSpacing.md,
  },
  dirItemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
  },
  dirItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  },
  dirItemBody: {
    flex: 1,
    gap: rnSpacing['2xs'],
  },
  dirItemTitle: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  dirItemHint: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  searchHit: {
    fontWeight: FONT_WEIGHTS.semibold,
  },
  matchBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing.xs,
    borderRadius: rnRadiusFor.popover,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  matchLabel: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  matchText: {
    flex: 1,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  nodeGuide: {
    gap: rnSpacing.xs,
  },
  nodeGuideTitle: {
    fontWeight: FONT_WEIGHTS.semibold,
  },
  nodeDetailWrap: {
    alignItems: 'flex-start',
    gap: rnSpacing.xs,
  },
  nodeRawBox: {
    alignSelf: 'stretch',
    borderRadius: rnRadiusFor.popover,
    padding: rnSpacing.sm,
  },
  nodeRawText: {
    fontFamily: RN_FONT_FAMILIES.mono,
    fontSize: rnType.label.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  dirItemTime: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
})

function createCardStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      borderRadius: rnRadiusFor.card,
      padding: CARD_PAD,
      gap: rnSpacingFor.cardGap,
    },
    cardPending: {
      borderStyle: 'dashed',
    },
    // Qoder 对齐：用户浅灰气泡（无边框）、思考折叠行透明外壳
    userBubble: {
      backgroundColor: tk.surface.muted,
      borderColor: 'transparent',
      borderWidth: 0,
    },
    reasoningShell: {
      backgroundColor: 'transparent',
      borderWidth: 0,
      paddingHorizontal: 0,
      paddingVertical: 0,
    },
    thinkingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gapTight,
      paddingVertical: rnSpacing['2xs'],
    },
    thinkingLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    thinkingBox: {
      borderRadius: rnRadiusFor.card,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    thinkingText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gapTight,
    },
    title: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    time: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    bodyText: {
      fontSize: BODY_FONT_SIZE,
      lineHeight: BODY_LINE_HEIGHT,
    },
    segmentWrap: {
      gap: rnSpacingFor.cardGap,
    },
    codeBox: {
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
      padding: rnSpacing.sm,
    },
    codeText: {
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
    },
    pendingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gap,
    },
    pendingText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
    },
    toolStatus: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: rnSpacingFor.gapTight,
    },
    actionText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    copyLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gapTight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
