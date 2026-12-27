// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 节点属性底部面板:标题、媒体内容/地址、AI 面板组件说明、尺寸增减、复制/置顶/删除、
 * 以及该节点上下游连线管理。所有编辑直接写入共享 CanvasStore(带撤销事务)。
 */
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { AppImage, Button, Input, openExternal } from '@ihui/ui-native'
import { InlineAiAsk, getTokens } from '@ihui/rn-app'
import { rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { resolveFileUrl, uploadFileMultipart } from '@ihui/api-client'
import type { CanvasEdge, CanvasNode, CanvasStore } from '@ihui/shared/canvas'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  aiPanelTabOfNodeType,
  canvasConfigFieldsOf,
  canvasFileNameFromUrl,
  canvasFileNodeInfoOf,
  canvasNodeSummaryOf,
  canvasSurfaceTargetOf,
  getCanvasNodeSpec,
  isAiPanelNodeType,
  normalizeCanvasFileUrl,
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
  onOpenSurfaceRoute?: (target: { route: string; label: string }) => void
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
  onOpenSurfaceRoute,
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
  const isFileNode = node.type === CANVAS_FILE_NODE_TYPE
  const isSurfaceNode = node.type === CANVAS_SURFACE_NODE_TYPE
  const isMediaNode = ['text', 'script', 'image', 'video', 'audio'].includes(node.type)
  const isGenericWorkNode = !isAiPanel && !isMediaNode && !isFileNode && !isSurfaceNode
  const surfaceTarget = isSurfaceNode ? canvasSurfaceTargetOf(node) : null
  const fileInfo = isFileNode ? canvasFileNodeInfoOf(node) : null
  const [fileBusy, setFileBusy] = useState(false)
  const [fileError, setFileError] = useState('')
  const [fileUrlDraft, setFileUrlDraft] = useState(() => fileInfo?.url ?? '')
  useEffect(() => {
    setFileUrlDraft(fileInfo?.url ?? '')
  }, [fileInfo?.url, node.id])
  const handlePickFile = async () => {
    if (fileBusy) return
    setFileError('')
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (result.canceled || !result.assets?.length) return
      const asset = result.assets[0]!
      setFileBusy(true)
      const uploaded = await uploadFileMultipart(
        {
          uri: asset.uri,
          type: asset.mimeType ?? 'application/octet-stream',
          name: asset.name ?? `file-${Date.now()}`,
        },
        { maxSize: 100 * 1024 * 1024 },
      )
      if (!uploaded.success) throw new Error(uploaded.error || '文件上传失败')
      const normalized = normalizeCanvasFileUrl(resolveFileUrl(uploaded.data.path))
      if (!normalized) throw new Error('上传成功但未返回可用文件地址')
      const fileName = uploaded.data.name || asset.name || '未命名文件'
      store.beginTransaction()
      store.updateNode(
        node.id,
        { title: node.title.trim() && node.title !== '文件' ? node.title : fileName },
        { history: false },
      )
      store.setNodeData(
        node.id,
        {
          url: normalized,
          filename: fileName,
          mimeType: uploaded.data.mimeType || asset.mimeType || '',
          size: Number(uploaded.data.size) || Number(asset.size) || 0,
          source: 'upload',
          workspaceFileId: String(uploaded.data.id ?? ''),
          uploadId: String(uploaded.data.id ?? ''),
        },
        { history: false },
      )
      store.endTransaction()
    } catch (error) {
      setFileError(error instanceof Error ? error.message : String(error))
    } finally {
      setFileBusy(false)
    }
  }
  const handleBindFileUrl = () => {
    const normalized = normalizeCanvasFileUrl(fileUrlDraft)
    if (!normalized) {
      setFileError('请输入 /uploads/...、/api/... 或 http(s):// 开头的有效文件地址')
      return
    }
    setFileError('')
    const fileName = canvasFileNameFromUrl(normalized)
    store.beginTransaction()
    store.updateNode(
      node.id,
      { title: node.title.trim() && node.title !== '文件' ? node.title : fileName },
      { history: false },
    )
    store.setNodeData(
      node.id,
      {
        url: normalized,
        filename: fileName,
        mimeType: '',
        size: rnSpacing.none,
        source: 'url',
        workspaceFileId: '',
        uploadId: '',
      },
      { history: false },
    )
    store.endTransaction()
    setFileUrlDraft(normalized)
  }
  const handleOpenFile = async () => {
    if (!fileInfo?.url) return
    setFileError('')
    const target = /^https?:\/\//i.test(fileInfo.url)
      ? fileInfo.url
      : resolveFileUrl(fileInfo.url)
    await openExternal(target, () =>
      setFileError('无法直接打开文件，请复制文件地址到浏览器打开'),
    )
  }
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
        value={node.title}
        onChangeText={(value) => store.updateNode(node.id, { title: value }, { history: false })}
        onFocus={focusTransaction}
        onBlur={blurTransaction}
        placeholder="节点标题"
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
                  style={field.kind === 'textarea' ? panelStyles.fieldTall : undefined}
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

      {isFileNode ? (
        <View style={panelStyles.listCard}>
          <Text style={panelStyles.itemTitle}>{spec.label}</Text>
          <Text style={panelStyles.hintText}>{spec.description}</Text>
          <Text style={panelStyles.itemMeta}>{canvasNodeSummaryOf(node)}</Text>
          {fileInfo?.url ? (
            <Text style={panelStyles.itemMeta} numberOfLines={2}>
              {fileInfo.url}
            </Text>
          ) : null}
          <View style={panelStyles.row}>
            {fileInfo?.url ? (
              <Button
                variant="default"
                size="sm"
                disabled={fileBusy}
                onPress={() => void handleOpenFile()}
              >
                打开文件
              </Button>
            ) : null}
            <Button
              variant={fileInfo?.url ? 'outline' : 'default'}
              size="sm"
              disabled={fileBusy}
              onPress={() => void handlePickFile()}
            >
              {fileBusy ? '上传中…' : fileInfo?.url ? '更换文件' : '上传文件'}
            </Button>
          </View>
          <Text style={panelStyles.fieldLabel}>文件地址</Text>
          <Input
            value={fileUrlDraft}
            onChangeText={(value) => setFileUrlDraft(value)}
            placeholder="/uploads/... 或 https://"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={panelStyles.fieldTall}
          />
          <View style={panelStyles.row}>
            <Button
              variant="outline"
              size="sm"
              disabled={!fileUrlDraft.trim()}
              onPress={handleBindFileUrl}
            >
              绑定地址
            </Button>
          </View>
          <Text style={panelStyles.hintText}>
            移动端点击「打开文件」交给系统浏览器或文件应用查看；完整 AI 解读、AI 修订、打印与编辑在
            Web 端同一文件的统一查看器中完成。
          </Text>
          {fileError ? <Text style={panelStyles.itemMeta}>{fileError}</Text> : null}
        </View>
      ) : null}

      {isSurfaceNode ? (
        <View style={panelStyles.listCard}>
          <Text style={panelStyles.itemTitle}>{spec.label}</Text>
          <Text style={panelStyles.hintText}>{spec.description}</Text>
          {surfaceTarget ? (
            <Text style={panelStyles.itemMeta}>
              {[surfaceTarget.label, surfaceTarget.route, surfaceTarget.path]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : (
            <Text style={panelStyles.hintText}>
              该节点缺少有效的功能路由或 Web 路径,请从物料库重新添加对应功能界面。
            </Text>
          )}
          {surfaceTarget && onOpenSurfaceRoute ? (
            <Button
              variant="default"
              size="sm"
              onPress={() => {
                onClose()
                onOpenSurfaceRoute(surfaceTarget)
              }}
            >
              {`打开原生「${surfaceTarget.label}」`}
            </Button>
          ) : null}
        </View>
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
            multiline
            value={textValue}
            onChangeText={(value) =>
              store.setNodeData(node.id, { text: value }, { history: false })
            }
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="输入文本或脚本内容"
            style={panelStyles.fieldTall}
          />
        </>
      ) : null}

      {node.type === 'image' || node.type === 'video' || node.type === 'audio' ? (
        <>
          <Text style={panelStyles.fieldLabel}>提示词</Text>
          <Input
            multiline
            value={promptValue}
            onChangeText={(value) =>
              store.setNodeData(node.id, { prompt: value }, { history: false })
            }
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="描述想要的画面、镜头或配音"
            style={panelStyles.fieldTall}
          />
          <Text style={panelStyles.fieldLabel}>素材地址(URL)</Text>
          <Input
            value={urlValue}
            onChangeText={(value) => store.setNodeData(node.id, { url: value }, { history: false })}
            onFocus={focusTransaction}
            onBlur={blurTransaction}
            placeholder="https://"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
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
        <>
          <Text style={panelStyles.itemMeta}>
            还没有连线。关闭面板后选中节点,点「连接」再点目标节点即可建立连线。
          </Text>
          <InlineAiAsk
            prompt="画布节点还没有连线，帮我说明如何把节点连接起来以及连线后能做什么"
            colorScheme={resolvedTheme}
          />
        </>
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
    height: rnSpacing['2xs'] * 70,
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
