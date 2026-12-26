// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 节点属性底部面板:标题、媒体内容/地址、AI 面板组件说明、尺寸增减、复制/置顶/删除、
 * 以及该节点上下游连线管理。所有编辑直接写入共享 CanvasStore(带撤销事务)。
 */
import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AppImage, Button, Input } from '@ihui/ui-native'
import { getTokens } from '@ihui/rn-app'
import { rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import type { CanvasEdge, CanvasNode, CanvasStore } from '@ihui/shared/canvas'
import {
  CANVAS_ACTION_NODE_TYPE,
  aiPanelTabOfNodeType,
  canvasConfigFieldsOf,
  canvasNodeSummaryOf,
  getCanvasNodeSpec,
  isAiPanelNodeType,
} from '@ihui/shared/canvas'
import { useTheme } from '../../context/ThemeContext'
import { CanvasSheet, useCanvasSheetStyles } from './CanvasSheet'
import { aiPanelNativeScreenOf, type AiPanelNativeScreen } from './canvas-ai-panel-screens'

interface CanvasNodeEditorSheetProps {
  node: CanvasNode
  allNodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  store: CanvasStore
  onClose: () => void
  onOpenNativeScreen?: (screen: AiPanelNativeScreen) => void
}

function stringOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function CanvasNodeEditorSheet({
  node,
  allNodes,
  edges,
  store,
  onClose,
  onOpenNativeScreen,
}: CanvasNodeEditorSheetProps) {
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const { styles: panelStyles } = useCanvasSheetStyles()
  const spec = getCanvasNodeSpec(node.type)
  const isAiPanel = isAiPanelNodeType(node.type)
  const nativeScreen = isAiPanel
    ? aiPanelNativeScreenOf(aiPanelTabOfNodeType(node.type))
    : undefined
  const textValue = stringOf(node.data.text)
  const promptValue = stringOf(node.data.prompt)
  const urlValue = stringOf(node.data.url)
  const configFields = useMemo(() => canvasConfigFieldsOf(node.type), [node.type])
  const isMediaNode = ['text', 'script', 'image', 'video', 'audio'].includes(node.type)
  const isGenericWorkNode = !isAiPanel && !isMediaNode
  const relatedEdges = useMemo(
    () => edges.filter((edge) => edge.source === node.id || edge.target === node.id),
    [edges, node.id],
  )
  const titleOf = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of allNodes)
      map.set(item.id, item.title.trim() || getCanvasNodeSpec(item.type).label)
    return map
  }, [allNodes])

  const focusTransaction = () => store.beginTransaction()
  const blurTransaction = () => store.endTransaction()

  return (
    <CanvasSheet title={`节点 · ${spec.label}`} onClose={onClose}>
      <Text style={panelStyles.fieldLabel}>标题</Text>
      <Input
        plain
        value={node.title}
        onChangeText={(value) => store.updateNode(node.id, { title: value }, { history: false })}
        onFocus={focusTransaction}
        onBlur={blurTransaction}
        placeholder="节点标题"
        placeholderTextColor={tk.text.tertiary}
        style={panelStyles.field}
      />
      <View style={panelStyles.row}>
        <Button
          variant="outline"
          size="sm"
          onPress={() => store.updateNode(node.id, { locked: !node.locked }, { history: true })}
        >
          {node.locked ? '解除锁定' : '锁定节点'}
        </Button>
      </View>

      {isGenericWorkNode ? (
        <>
          <View style={panelStyles.listCard}>
            <Text style={panelStyles.itemTitle}>{spec.label}</Text>
            <Text style={panelStyles.hintText}>{spec.description}</Text>
            <Text style={panelStyles.itemMeta}>{canvasNodeSummaryOf(node)}</Text>
          </View>
          {configFields.map((field) => {
            const raw = node.data[field.key]
            const value = raw === undefined || raw === null ? '' : String(raw)
            if (field.kind === 'select') {
              return (
                <View key={field.key}>
                  <Text style={panelStyles.fieldLabel}>{field.label}</Text>
                  <View style={panelStyles.row}>
                    {(field.options ?? []).map((option) => (
                      <Button
                        key={option.value}
                        variant={value === option.value ? 'default' : 'outline'}
                        size="sm"
                        onPress={() =>
                          store.setNodeData(
                            node.id,
                            { [field.key]: option.value },
                            { history: true },
                          )
                        }
                      >
                        {option.label}
                      </Button>
                    ))}
                  </View>
                </View>
              )
            }
            return (
              <View key={field.key}>
                <Text style={panelStyles.fieldLabel}>{field.label}</Text>
                <Input
                  plain
                  multiline={field.kind === 'textarea'}
                  keyboardType={field.kind === 'number' ? 'numeric' : 'default'}
                  value={value}
                  onChangeText={(nextValue) => {
                    const next =
                      field.kind === 'number'
                        ? nextValue === ''
                          ? 0
                          : Number(nextValue)
                        : nextValue
                    store.setNodeData(
                      node.id,
                      {
                        [field.key]: typeof next === 'number' && !Number.isFinite(next) ? 0 : next,
                      },
                      { history: false },
                    )
                  }}
                  onFocus={focusTransaction}
                  onBlur={blurTransaction}
                  placeholder={field.placeholder}
                  placeholderTextColor={tk.text.tertiary}
                  style={[
                    panelStyles.field,
                    field.kind === 'textarea' ? panelStyles.fieldTall : null,
                  ]}
                />
              </View>
            )
          })}
          {node.type === CANVAS_ACTION_NODE_TYPE ? (
            <View style={panelStyles.listCard}>
              <Text style={panelStyles.itemTitle}>运行结果</Text>
              <Text style={panelStyles.hintText}>
                {stringOf(node.data.runSummary) ||
                  '配置功能动作与参数后点击运行，结果会写回节点并推给下游连线节点'}
              </Text>
              {stringOf(node.data.runError) ? (
                <Text style={panelStyles.itemMeta}>{stringOf(node.data.runError)}</Text>
              ) : null}
              <View style={panelStyles.row}>
                <Button
                  variant="default"
                  size="sm"
                  onPress={() => {
                    try {
                      store.runActionNode(node.id)
                    } catch (error) {
                      const message = error instanceof Error ? error.message : String(error)
                      store.setNodeData(
                        node.id,
                        {
                          runStatus: 'error',
                          runSummary: `运行失败：${message}`,
                          runOutput: null,
                          runError: message,
                          lastRunAt: new Date().toISOString(),
                        },
                        { history: true },
                      )
                    }
                  }}
                >
                  运行功能
                </Button>
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {isAiPanel ? (
        <View style={panelStyles.listCard}>
          <Text style={panelStyles.itemTitle}>{spec.label}</Text>
          <Text style={panelStyles.hintText}>{spec.description}</Text>
          <Text style={panelStyles.itemMeta}>
            该节点与 Web 端 AI 面板共用同一画布数据,Web
            端可直接在卡片内操作组件内容;移动端可调整位置、尺寸、标题与连线。
          </Text>
          {nativeScreen && onOpenNativeScreen ? (
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                onClose()
                onOpenNativeScreen(nativeScreen)
              }}
            >
              {`打开原生「${nativeScreen.label}」`}
            </Button>
          ) : null}
        </View>
      ) : null}

      {node.type === 'text' || node.type === 'script' ? (
        <>
          <Text style={panelStyles.fieldLabel}>内容</Text>
          <Input
            plain
            multiline
            value={textValue}
            onChangeText={(value) =>
              store.setNodeData(node.id, { text: value }, { history: false })
            }
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="输入文本或脚本内容"
            placeholderTextColor={tk.text.tertiary}
            style={[panelStyles.field, panelStyles.fieldTall]}
          />
        </>
      ) : null}

      {node.type === 'image' || node.type === 'video' || node.type === 'audio' ? (
        <>
          <Text style={panelStyles.fieldLabel}>提示词</Text>
          <Input
            plain
            multiline
            value={promptValue}
            onChangeText={(value) =>
              store.setNodeData(node.id, { prompt: value }, { history: false })
            }
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="描述想要的画面、镜头或配音"
            placeholderTextColor={tk.text.tertiary}
            style={[panelStyles.field, panelStyles.fieldTall]}
          />
          <Text style={panelStyles.fieldLabel}>素材地址(URL)</Text>
          <Input
            plain
            value={urlValue}
            onChangeText={(value) => store.setNodeData(node.id, { url: value }, { history: false })}
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="https://"
            placeholderTextColor={tk.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={panelStyles.field}
          />
          {node.type === 'image' && urlValue ? (
            <AppImage
              source={{ uri: urlValue }}
              style={[localStyles.previewImage, { backgroundColor: tk.surface.muted }]}
              resizeMode="cover"
            />
          ) : null}
        </>
      ) : null}

      <Text
        style={panelStyles.fieldLabel}
      >{`尺寸 · 宽 ${Math.round(node.width)} × 高 ${Math.round(node.height)}`}</Text>
      <View style={panelStyles.row}>
        <Button
          variant="outline"
          size="sm"
          onPress={() => store.resizeNode(node.id, node.width - 40, node.height)}
        >
          宽 −40
        </Button>
        <Button
          variant="outline"
          size="sm"
          onPress={() => store.resizeNode(node.id, node.width + 40, node.height)}
        >
          宽 +40
        </Button>
        <Button
          variant="outline"
          size="sm"
          onPress={() => store.resizeNode(node.id, node.width, node.height - 40)}
        >
          高 −40
        </Button>
        <Button
          variant="outline"
          size="sm"
          onPress={() => store.resizeNode(node.id, node.width, node.height + 40)}
        >
          高 +40
        </Button>
      </View>

      <Text style={panelStyles.fieldLabel}>连线</Text>
      {relatedEdges.length === 0 ? (
        <Text style={panelStyles.itemMeta}>
          还没有连线。关闭面板后选中节点,点「连接」再点目标节点即可建立连线。
        </Text>
      ) : (
        relatedEdges.map((edge) => (
          <View key={edge.id} style={[panelStyles.listCard, localStyles.edgeRow]}>
            <Text style={[panelStyles.itemMeta, localStyles.edgeLabel]} numberOfLines={2}>
              {`${titleOf.get(edge.source) ?? '未知节点'} → ${titleOf.get(edge.target) ?? '未知节点'}`}
            </Text>
            <Button variant="outline" size="sm" onPress={() => store.removeEdge(edge.id)}>
              断开
            </Button>
          </View>
        ))
      )}

      <View style={panelStyles.row}>
        <Button
          variant="outline"
          size="sm"
          onPress={() => {
            store.duplicateNode(node.id)
            onClose()
          }}
        >
          复制节点
        </Button>
        <Button variant="outline" size="sm" onPress={() => store.bringNodeToFront(node.id)}>
          置于顶层
        </Button>
        <Button
          variant="destructive"
          size="sm"
          onPress={() => {
            store.removeNodes([node.id])
            onClose()
          }}
        >
          删除节点
        </Button>
      </View>
    </CanvasSheet>
  )
}

const localStyles = StyleSheet.create({
  previewImage: {
    width: '100%',
    height: 140,
    borderRadius: rnRadiusFor.control,
  },
  edgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  edgeLabel: {
    flex: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
