// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 无限画布节点卡片:与 Web 端共用同一份 CanvasDocument 数据模型,
 * 单指拖动节点(按缩放换算回世界坐标)、点按选中;卡片内容随视口等比缩放。
 */
import { memo, useMemo, useRef } from 'react'
import type { ComponentType } from 'react'
import { PanResponder, StyleSheet, Text, View } from 'react-native'
import type { ViewStyle } from 'react-native'
import {
  AppWindow,
  BarChart3,
  BookOpen,
  Bot,
  Clock,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Lock,
  Music,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Type,
  Video,
  Wrench,
} from 'lucide-react-native'
import { AppImage, cardSurfaceRaised } from '@ihui/ui-native'
import { resolveContentCoverUrl } from '../../lib/api-asset-url'
import { getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import type { CanvasStore } from '@ihui/shared/canvas'
import {
  getCanvasNodeSpec,
  isAiPanelNodeType,
  isCanvasContentNodeType,
  worldToScreen,
  canvasNodeSummaryOf,
  type CanvasNode,
  type CanvasNodeCategory,
  type CanvasViewport,
} from '@ihui/shared/canvas'
import { useTheme } from '../../context/ThemeContext'
import { textOf } from '../../utils/text-of'
import { CanvasNodePreview } from './CanvasNodePreview'

type AppTokens = ReturnType<typeof getTokens>

const CATEGORY_ICON: Record<
  CanvasNodeCategory,
  ComponentType<{ size?: number; color?: string; strokeWidth?: number }>
> = {
  media: Type,
  'ai-panel': Sparkles,
  control: GitBranch,
  context: SlidersHorizontal,
  knowledge: BookOpen,
  document: FileText,
  data: BarChart3,
  tool: Wrench,
  environment: Terminal,
  app: AppWindow,
  agent: Bot,
  structure: Clock,
}

/** 与 Web 节点卡头部同源的类型图标,替代重复的「画本 画本」文字标签。 */
function CanvasNodeIcon({ node, color }: { node: CanvasNode; color: string }) {
  const props = { size: ICON_SIZES.xs, color, strokeWidth: 1.8 }
  if (node.type.startsWith('ai-panel:')) return <Sparkles {...props} />
  if (node.type === 'image') return <ImageIcon {...props} />
  if (node.type === 'video') return <Video {...props} />
  if (node.type === 'audio') return <Music {...props} />
  if (node.type === 'script') return <FileText {...props} />
  const spec = getCanvasNodeSpec(node.type)
  const Icon = CATEGORY_ICON[spec.category] ?? Type
  return <Icon {...props} />
}

interface CanvasNodeCardProps {
  node: CanvasNode
  viewport: CanvasViewport
  selected: boolean
  store: CanvasStore
  /** 画布样式预设的节点圆角(像素);来自文档里层级最高的「画布样式」节点 */
  nodeRadius?: number
  onTap: (nodeId: string) => void
}

function CanvasNodeCardInner({
  node,
  viewport,
  selected,
  store,
  nodeRadius,
  onTap,
}: CanvasNodeCardProps) {
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const styles = useMemo(() => makeStyles(tk), [tk])
  const nodeRef = useRef(node)
  nodeRef.current = node
  const storeRef = useRef(store)
  storeRef.current = store
  const onTapRef = useRef(onTap)
  onTapRef.current = onTap
  const dragRef = useRef<{
    id: string
    startX: number
    startY: number
    moved: boolean
    locked: boolean
  } | null>(null)

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          const current = nodeRef.current
          const latest =
            storeRef.current.getState().doc.nodes.find((item) => item.id === current.id) ?? current
          dragRef.current = {
            id: latest.id,
            startX: latest.x,
            startY: latest.y,
            moved: false,
            locked: Boolean(latest.locked),
          }
          if (!latest.locked) storeRef.current.beginTransaction()
        },
        onPanResponderMove: (_event, gesture) => {
          const drag = dragRef.current
          if (!drag || drag.locked) return
          if (!drag.moved && Math.abs(gesture.dx) + Math.abs(gesture.dy) > 4) drag.moved = true
          if (!drag.moved) return
          const zoom = storeRef.current.getState().doc.viewport.zoom || 1
          storeRef.current.moveNodeTo(
            drag.id,
            drag.startX + gesture.dx / zoom,
            drag.startY + gesture.dy / zoom,
            { history: false },
          )
        },
        onPanResponderRelease: () => {
          const drag = dragRef.current
          dragRef.current = null
          if (!drag) return
          if (!drag.locked) storeRef.current.endTransaction()
          if (!drag.moved) onTapRef.current(drag.id)
        },
        onPanResponderTerminate: () => {
          const drag = dragRef.current
          dragRef.current = null
          if (!drag) return
          if (!drag.locked) storeRef.current.endTransaction()
        },
        onPanResponderTerminationRequest: (event) => event.nativeEvent.touches.length >= 2,
      }),
    [],
  )

  const spec = getCanvasNodeSpec(node.type)
  const screen = worldToScreen({ x: node.x, y: node.y }, viewport)
  const scaledWidth = Math.max(1, node.width * viewport.zoom)
  const scaledHeight = Math.max(1, node.height * viewport.zoom)
  const title = node.title.trim() || spec.label
  const isAiPanel = isAiPanelNodeType(node.type)
  const textValue = textOf(node.data.text)
  const promptValue = textOf(node.data.prompt)
  const urlValue = textOf(node.data.url)
  const runSummary = textOf(node.data.runSummary)

  const positionerStyle: ViewStyle = {
    position: 'absolute',
    left: screen.x,
    top: screen.y,
    width: scaledWidth,
    height: scaledHeight,
    zIndex: Math.round(node.z) + 1,
  }
  const scaleBoxStyle: ViewStyle = {
    width: node.width,
    height: node.height,
    transform: [{ scale: viewport.zoom }],
    transformOrigin: 'left top',
  }

  return (
    <View style={positionerStyle} {...panResponder.panHandlers} testID={`canvas-node-${node.id}`}>
      <View style={scaleBoxStyle}>
        <View
          style={[styles.nodeShell, nodeRadius !== undefined ? { borderRadius: nodeRadius } : null]}
        >
          <View style={styles.nodeHead}>
            <View
              style={[
                styles.nodeIconBox,
                { backgroundColor: isAiPanel ? tk.text.primary : tk.surface.muted },
              ]}
            >
              <CanvasNodeIcon node={node} color={isAiPanel ? tk.surface.card : tk.text.primary} />
            </View>
            <Text style={[styles.nodeTitleText, { color: tk.text.primary }]} numberOfLines={1}>
              {title}
            </Text>
            {node.locked ? (
              <Lock size={ICON_SIZES.xs} color={tk.text.tertiary} strokeWidth={1.8} />
            ) : null}
          </View>
          <View style={styles.nodeBody}>
            {isAiPanel ? (
              <>
                <CanvasNodePreview type={node.type} toneHex={tk.text.tertiary} tk={tk} />
                <Text style={[styles.nodeHint, { color: tk.text.secondary }]} numberOfLines={2}>
                  {spec.description}
                </Text>
                <Text style={[styles.nodeMeta, { color: tk.text.tertiary }]} numberOfLines={1}>
                  {`AI 面板组件 · ${spec.group}`}
                </Text>
                {runSummary ? (
                  <Text style={[styles.nodeMeta, { color: tk.text.secondary }]} numberOfLines={2}>
                    {runSummary}
                  </Text>
                ) : null}
              </>
            ) : null}
            {node.type === 'text' || node.type === 'script' ? (
              textValue ? (
                <Text style={[styles.nodeContent, { color: tk.text.secondary }]} numberOfLines={8}>
                  {textValue}
                </Text>
              ) : (
                <Text style={[styles.nodeMeta, { color: tk.text.tertiary }]}>
                  点按节点后编辑文本
                </Text>
              )
            ) : null}
            {!isAiPanel && !['text', 'script', 'image', 'video', 'audio'].includes(node.type) ? (
              <>
                <Text style={[styles.nodeHint, { color: tk.text.secondary }]} numberOfLines={3}>
                  {canvasNodeSummaryOf(node)}
                </Text>
                <Text style={[styles.nodeMeta, { color: tk.text.tertiary }]} numberOfLines={1}>
                  {`${spec.group}${node.locked ? ' · 已锁定' : ''}`}
                </Text>
              </>
            ) : null}
            {node.type === 'image' ? (
              urlValue ? (
                <AppImage
                  source={{ uri: resolveContentCoverUrl(urlValue) ?? urlValue }}
                  style={styles.nodeMedia}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.nodeMedia,
                    styles.mediaFallback,
                    { backgroundColor: tk.surface.muted, borderColor: tk.line.divider },
                  ]}
                >
                  <Text style={[styles.nodeMeta, { color: tk.text.tertiary }]}>
                    {promptValue || '点按节点后填写图片地址'}
                  </Text>
                </View>
              )
            ) : null}
            {node.type === 'video' || node.type === 'audio' ? (
              <View
                style={[
                  styles.nodeMedia,
                  styles.mediaFallback,
                  { backgroundColor: tk.surface.muted, borderColor: tk.line.divider },
                ]}
              >
                <Text style={[styles.nodeMeta, { color: tk.text.tertiary }]} numberOfLines={4}>
                  {node.type === 'video' ? '视频节点' : '音频节点'}
                  {promptValue ? ` · ${promptValue}` : ''}
                  {urlValue ? ` · ${urlValue}` : ''}
                </Text>
              </View>
            ) : null}
            {isCanvasContentNodeType(node.type) && runSummary ? (
              <Text style={[styles.nodeMeta, { color: tk.text.secondary }]} numberOfLines={2}>
                {runSummary}
              </Text>
            ) : null}
          </View>
        </View>
        {selected ? (
          <View
            pointerEvents="none"
            style={[styles.selectionRing, { borderColor: tk.line.focus }]}
          />
        ) : null}
        <View
          pointerEvents="none"
          style={[
            styles.portIn,
            { backgroundColor: tk.surface.card, borderColor: tk.line.containerStrong },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.portOut,
            { backgroundColor: tk.surface.card, borderColor: tk.line.containerStrong },
          ]}
        />
      </View>
    </View>
  )
}

export const CanvasNodeCard = memo(
  CanvasNodeCardInner,
  (prev, next) =>
    prev.node === next.node &&
    prev.selected === next.selected &&
    prev.store === next.store &&
    prev.nodeRadius === next.nodeRadius &&
    prev.onTap === next.onTap &&
    prev.viewport.x === next.viewport.x &&
    prev.viewport.y === next.viewport.y &&
    prev.viewport.zoom === next.viewport.zoom,
)

function makeStyles(tk: AppTokens) {
  return StyleSheet.create({
    nodeShell: {
      ...cardSurfaceRaised(tk),
      flex: 1,
      overflow: 'hidden',
    },
    nodeHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    nodeIconBox: {
      width: rnSpacing.lg + rnSpacing.xs,
      height: rnSpacing.lg + rnSpacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.control,
    },
    nodeTitleText: {
      ...rnType.bodySm,
      fontWeight: FONT_WEIGHTS.semibold,
      flex: 1,
    },
    nodeBody: {
      flex: 1,
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
    },
    nodeHint: {
      ...rnType.bodySm,
    },
    nodeMeta: {
      ...rnType.caption,
    },
    nodeContent: {
      ...rnType.bodySm,
    },
    nodeMedia: {
      flex: 1,
      minHeight: rnSpacing['4xl'],
      borderRadius: rnRadiusFor.control,
    },
    mediaFallback: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.divider,
      padding: rnSpacing.xs,
    },
    selectionRing: {
      position: 'absolute',
      top: rnSpacing.none,
      left: rnSpacing.none,
      right: rnSpacing.none,
      bottom: rnSpacing.none,
      borderWidth: STROKE_WIDTH.emphasis,
      borderColor: tk.line.selected,
      borderRadius: rnRadiusFor.card,
    },
    portIn: {
      position: 'absolute',
      left: -rnSpacing['xs-loose'],
      top: '50%',
      width: rnSpacing.md,
      height: rnSpacing.md,
      marginTop: -rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.tiny,
      borderWidth: STROKE_WIDTH.emphasis,
      borderColor: tk.line.containerStrong,
    },
    portOut: {
      position: 'absolute',
      right: -rnSpacing['xs-loose'],
      top: '50%',
      width: rnSpacing.md,
      height: rnSpacing.md,
      marginTop: -rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.tiny,
      borderWidth: STROKE_WIDTH.emphasis,
      borderColor: tk.line.containerStrong,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
