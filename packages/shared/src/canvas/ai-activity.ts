// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把「服务端文档前后两份快照」翻译成画布上可读的 AI 实时操作摘要。
 * 纯函数,Web 画布宿主用于:高亮刚被 AI 新增/修改的节点与连线,并展示 AI 正在逐步做了什么。
 * 不依赖 React / DOM,便于跨端复用与单测。
 */

import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM } from './constants'
import type { CanvasDocument, CanvasEdge, CanvasNode, CanvasViewport } from './types'

type CanvasAiNodeChangeKind = 'added' | 'updated' | 'completed' | 'failed'

interface CanvasAiDocumentChanges {
  /** 新增或内容发生变化的节点 id(供画布做短时高亮) */
  changedNodeIds: string[]
  /** 新增的连线 id(供画布做短时高亮) */
  changedEdgeIds: string[]
  /** 节点变化类型:画布用它区分「刚新增 / 刚修改 / 生成完成 / 生成失败」徽标 */
  nodeChangeKinds: Record<string, CanvasAiNodeChangeKind>
  /** 给用户看的中文操作摘要,按发生顺序排列 */
  summaries: string[]
}

export interface CanvasAiActivityDetail {
  active?: boolean
  phase?: string
  toolName?: string
  args?: Record<string, unknown> | null
  /** 请求收尾结果:缺省按完成处理,error 用于把 AI 光标切到失败/中断态 */
  outcome?: 'done' | 'error'
}

interface CanvasAiGeneratingSummary {
  count: number
  label: string
  startedAt: number | null
}

const MEDIA_TYPE_LABELS: Record<string, string> = {
  image: '图片',
  video: '视频',
  audio: '音频',
  text: '文本',
  script: '脚本',
}

const CANVAS_AI_ACTION_LABELS: Record<string, string> = {
  catalog: '读取画布能力清单',
  capabilities: '检索画布能力',
  list: '查看画布列表',
  get: '读取当前画布',
  create: '新建画布',
  rename: '修改画布标题',
  duplicate: '复制画布',
  delete: '删除画布',
  set_active: '切换当前画布',
  undo: '撤销上一步修改',
  apply: '批量修改画布',
  import_ai_panels: '导入 AI 面板组件',
}

const CANVAS_AI_OP_LABELS: Record<string, string> = {
  add_node: '新增节点',
  update_node: '修改节点',
  set_node_data: '修改节点内容',
  delete_node: '删除节点',
  duplicate_node: '复制节点',
  connect: '连接节点',
  disconnect: '断开连线',
  auto_layout: '自动排版',
  align: '对齐节点',
  distribute: '分布节点',
  set_locked: '锁定或解锁节点',
  import_ai_panels: '导入 AI 面板组件',
  set_title: '重命名画布',
  set_viewport: '调整画布视角',
  clear_canvas: '清空画布',
  run_node: '运行功能调用节点',
}

function nodeTypeLabel(type: string): string {
  if (type.startsWith('ai-panel:')) return 'AI 面板组件'
  if (type === 'surface:screen') return '功能界面'
  if (type === 'style:theme') return '画布样式'
  if (type === 'action:invoke') return '功能调用'
  return MEDIA_TYPE_LABELS[type] ?? '节点'
}

function nodeLabel(node: CanvasNode): string {
  const title = node.title.trim() || '未命名'
  return `${nodeTypeLabel(node.type)}「${title}」`
}

function mediaKindLabel(node: CanvasNode): string {
  if (node.type === 'video') return '视频'
  if (node.type === 'image') return '图片'
  return '内容'
}

function rawApplyOperations(args: Record<string, unknown> | null | undefined): Record<string, unknown>[] {
  const raw = Array.isArray(args?.operations) ? args.operations : []
  return raw.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item),
  )
}

function collectIdsFromValues(values: readonly unknown[], limit = 16): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const value of values) {
    if (typeof value !== 'string') continue
    const id = value.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
    if (ids.length >= limit) break
  }
  return ids
}

function operationNodeIds(op: Record<string, unknown>): string[] {
  const values: unknown[] = [op.nodeId]
  if (Array.isArray(op.nodeIds)) values.push(...op.nodeIds)
  return collectIdsFromValues(values)
}

function operationTargetIds(op: Record<string, unknown>): string[] {
  return collectIdsFromValues([op.nodeId, ...(Array.isArray(op.nodeIds) ? op.nodeIds : []), op.sourceId, op.targetId])
}

function resolveNodeTitle(id: unknown, nodeById?: Map<string, CanvasNode>): string {
  if (typeof id !== 'string' || !nodeById) return ''
  const node = nodeById.get(id.trim())
  return node?.title.trim() ?? ''
}

function summarizeApplyIntent(
  args: Record<string, unknown> | null | undefined,
  nodeById?: Map<string, CanvasNode>,
): string {
  const operations = rawApplyOperations(args)
  if (operations.length === 0) return 'AI 正在更新画布…'
  if (operations.length === 1) {
    const op = operations[0]
    if (!op) return 'AI 正在更新画布…'
    const opName = typeof op.op === 'string' ? op.op : ''
    const title = typeof op.title === 'string' ? op.title.trim() : ''
    if (opName === 'add_node') {
      const label = nodeTypeLabel(typeof op.type === 'string' ? op.type : '')
      return title ? `AI 正在新增${label}「${title}」…` : `AI 正在新增${label}…`
    }
    const opLabel = CANVAS_AI_OP_LABELS[opName] ?? '更新画布'
    if (opName === 'update_node') {
      const resolved = title || resolveNodeTitle(op.nodeId, nodeById)
      return resolved ? `AI 正在修改节点「${resolved}」…` : `AI 正在${opLabel}…`
    }
    if (opName === 'set_node_data') {
      const resolved = title || resolveNodeTitle(op.nodeId, nodeById)
      return resolved ? `AI 正在修改节点「${resolved}」的内容…` : `AI 正在${opLabel}…`
    }
    if (opName === 'delete_node' || opName === 'duplicate_node') {
      const ids = operationNodeIds(op)
      const titles = ids.map((id) => resolveNodeTitle(id, nodeById)).filter(Boolean)
      if (ids.length === 1 && titles.length === 1) return `AI 正在${opLabel}「${titles[0]}」…`
      if (ids.length > 1) {
        const verb = opName === 'delete_node' ? '删除' : '复制'
        return `AI 正在${verb} ${ids.length} 个节点…`
      }
      return `AI 正在${opLabel}…`
    }
    if (opName === 'connect' || opName === 'disconnect') {
      const sourceTitle = resolveNodeTitle(op.sourceId, nodeById)
      const targetTitle = resolveNodeTitle(op.targetId, nodeById)
      if (sourceTitle && targetTitle) {
        return opName === 'connect'
          ? `AI 正在连接「${sourceTitle}」→「${targetTitle}」…`
          : `AI 正在断开「${sourceTitle}」→「${targetTitle}」…`
      }
      return `AI 正在${opLabel}…`
    }
    const countVerbs: Record<string, string> = {
      auto_layout: '自动排版',
      align: '对齐',
      distribute: '分布',
    }
    const countVerb = countVerbs[opName]
    if (countVerb) {
      const count = operationNodeIds(op).length
      return count > 1 ? `AI 正在${countVerb} ${count} 个节点…` : `AI 正在${countVerb}…`
    }
    return `AI 正在${opLabel}…`
  }
  const counts = new Map<string, number>()
  for (const op of operations) {
    const name = typeof op.op === 'string' ? op.op : ''
    if (!name) continue
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const parts = Array.from(counts.entries())
    .slice(0, 3)
    .map(([name, count]) => {
      if (name === 'add_node') return `新增 ${count} 个节点`
      if (name === 'update_node' || name === 'set_node_data') return `修改 ${count} 个节点`
      if (name === 'delete_node') return `删除 ${count} 个节点`
      if (name === 'connect') return `连接 ${count} 条连线`
      if (name === 'disconnect') return `断开 ${count} 条连线`
      return `${CANVAS_AI_OP_LABELS[name] ?? '画布操作'} ${count} 项`
    })
  const detail = parts.length > 0 ? parts.join('、') : '更新画布'
  return `AI 正在${detail}（共 ${operations.length} 项）…`
}

/**
 * 把聊天流的画布工具活动事件翻译成一句正在执行的中文动作。
 * 传入当前画布节点时,会用节点标题把「修改节点/连接节点/删除节点」等泛化动作说得更具体。
 */
export function describeCanvasAiActivity(
  detail: CanvasAiActivityDetail,
  nodes?: readonly CanvasNode[],
): string {
  if (detail.phase === 'thinking') return 'AI 正在理解指令…'
  const action = typeof detail.args?.action === 'string' ? detail.args.action : ''
  const nodeById = nodes && nodes.length > 0 ? new Map(nodes.map((node) => [node.id, node])) : undefined
  if (action === 'generate_media') {
    const kind = detail.args?.mediaType === 'video' ? '视频' : '图片'
    const title =
      (typeof detail.args?.title === 'string' ? detail.args.title.trim() : '') ||
      resolveNodeTitle(detail.args?.nodeId, nodeById)
    return title ? `AI 正在生成${kind}「${title}」…` : `AI 正在生成${kind}…`
  }
  if (action === 'apply') return summarizeApplyIntent(detail.args, nodeById)
  return `AI 正在${CANVAS_AI_ACTION_LABELS[action] ?? '操作画布'}…`
}

/** 从画布工具入参里解析本次操作直接涉及的已有节点 id,用于工具刚开始时就预高亮与预对焦。 */
export function canvasAiActivityTargetNodeIds(detail: CanvasAiActivityDetail): string[] {
  const action = typeof detail.args?.action === 'string' ? detail.args.action : ''
  const values: unknown[] = []
  if (action === 'generate_media') {
    values.push(detail.args?.nodeId)
  } else if (action === 'apply') {
    for (const op of rawApplyOperations(detail.args)) {
      values.push(op.nodeId, ...(Array.isArray(op.nodeIds) ? op.nodeIds : []), op.sourceId, op.targetId)
      if (values.length >= 64) break
    }
  } else {
    return []
  }
  return collectIdsFromValues(values)
}

/**
 * 每个被 AI 操作的目标节点当前正在发生什么,生成节点标题栏上的实时动作徽标。
 * 例如「AI 修改中 / AI 删除中 / AI 复制中 / AI 连线中 / AI 生成中」。
 */
export function canvasAiActivityNodeBadges(detail: CanvasAiActivityDetail): Record<string, string> {
  const badges: Record<string, string> = {}
  const assign = (id: unknown, label: string) => {
    if (typeof id !== 'string') return
    const key = id.trim()
    if (!key || badges[key]) return
    if (Object.keys(badges).length >= 16) return
    badges[key] = label
  }
  const action = typeof detail.args?.action === 'string' ? detail.args.action : ''
  if (action === 'generate_media') {
    assign(detail.args?.nodeId, 'AI 生成中')
    return badges
  }
  if (action !== 'apply') return badges
  for (const op of rawApplyOperations(detail.args)) {
    const opName = typeof op.op === 'string' ? op.op : ''
    if (opName === 'update_node' || opName === 'set_node_data') {
      assign(op.nodeId, 'AI 修改中')
      for (const id of Array.isArray(op.nodeIds) ? op.nodeIds : []) assign(id, 'AI 修改中')
      continue
    }
    if (opName === 'delete_node') {
      for (const id of operationNodeIds(op)) assign(id, 'AI 删除中')
      continue
    }
    if (opName === 'duplicate_node') {
      for (const id of operationNodeIds(op)) assign(id, 'AI 复制中')
      continue
    }
    if (opName === 'connect') {
      assign(op.sourceId, 'AI 连线中')
      assign(op.targetId, 'AI 连线中')
      continue
    }
    if (opName === 'disconnect') {
      assign(op.sourceId, 'AI 断开中')
      assign(op.targetId, 'AI 断开中')
      continue
    }
    if (opName === 'auto_layout' || opName === 'align' || opName === 'distribute') {
      for (const id of operationNodeIds(op)) assign(id, 'AI 调整中')
      continue
    }
    for (const id of operationTargetIds(op)) assign(id, 'AI 操作中')
  }
  return badges
}

/** 画布里还有媒体节点处于生成中时,返回可展示的持续状态与开始时间。 */
export function summarizeCanvasGeneratingNodes(
  nodes: readonly CanvasNode[],
): CanvasAiGeneratingSummary | null {
  const generating = nodes.filter((node) => String(node.data?.status ?? '') === 'generating')
  if (generating.length === 0) return null
  let startedAt: number | null = null
  for (const node of generating) {
    const started = node.data?.startedAt
    if (typeof started === 'number' && Number.isFinite(started) && started > 0) {
      startedAt = startedAt === null ? started : Math.min(startedAt, started)
    }
  }
  if (generating.length === 1) {
    const node = generating[0]
    if (!node) return null
    const kind = node.type === 'video' ? '视频' : node.type === 'image' ? '图片' : '素材'
    const title = node.title.trim()
    return {
      count: 1,
      label: title ? `AI 正在生成${kind}「${title}」…` : `AI 正在生成${kind}…`,
      startedAt,
    }
  }
  const images = generating.filter((node) => node.type === 'image').length
  const videos = generating.filter((node) => node.type === 'video').length
  const kindParts = [
    images > 0 ? `${images} 个图片` : '',
    videos > 0 ? `${videos} 个视频` : '',
  ].filter(Boolean)
  const suffix = kindParts.length > 0 ? `（${kindParts.join('、')}）` : ''
  return {
    count: generating.length,
    label: `AI 正在生成 ${generating.length} 个素材${suffix}…`,
    startedAt,
  }
}

export type CanvasAiCursorState = 'waiting' | 'acting' | 'generating' | 'done' | 'error'

interface CanvasAiCursorActivitySnapshot {
  targetNodeIds: readonly string[]
  nodeBadges: Readonly<Record<string, string>>
}

interface CanvasAiCursorInput {
  nodes: readonly CanvasNode[]
  activity: CanvasAiCursorActivitySnapshot | null
  activitySettled: boolean
  activityOutcome: 'done' | 'error'
  flashOutcome: { nodeId: string; state: 'done' | 'error' } | null
  chatStreaming: boolean
}

interface CanvasAiCursorResolution {
  node: CanvasNode
  state: CanvasAiCursorState
}

/** 把 AI 活动/节点生成/回填结果统一解析成光标落点与状态，供画布宿主直接渲染。 */
export function resolveCanvasAiCursor(input: CanvasAiCursorInput): CanvasAiCursorResolution | null {
  const { nodes, activity, activitySettled, activityOutcome, flashOutcome, chatStreaming } = input
  const targetSet = new Set(activity?.targetNodeIds ?? [])
  const target =
    targetSet.size > 0 ? (nodes.find((node) => targetSet.has(node.id)) ?? null) : null
  const generating =
    nodes.find((node) => String(node.data?.status ?? '') === 'generating') ?? null
  const chatAnchor = nodes.find((node) => node.type === 'ai-panel:chat') ?? null
  const settledState: CanvasAiCursorState = activityOutcome === 'error' ? 'error' : 'done'
  if (target) {
    const status = String(target.data?.status ?? '')
    const badge = activity?.nodeBadges[target.id] ?? ''
    const failed = status === 'failed' || status === 'error'
    const isGenerating =
      status === 'generating' || (!activitySettled && badge.includes('生成'))
    const state: CanvasAiCursorState = failed
      ? 'error'
      : isGenerating
        ? 'generating'
        : activitySettled
          ? settledState
          : 'acting'
    return { node: target, state }
  }
  if (activity) {
    if (generating) return { node: generating, state: 'generating' }
    if (activitySettled) {
      return chatAnchor ? { node: chatAnchor, state: settledState } : null
    }
    return chatAnchor ? { node: chatAnchor, state: 'waiting' } : null
  }
  if (generating) return { node: generating, state: 'generating' }
  if (chatStreaming) {
    return chatAnchor ? { node: chatAnchor, state: 'waiting' } : null
  }
  if (flashOutcome) {
    const outcomeNode = nodes.find((node) => node.id === flashOutcome.nodeId) ?? null
    if (outcomeNode) return { node: outcomeNode, state: flashOutcome.state }
  }
  return null
}

function nodeSignature(node: CanvasNode): string {
  return JSON.stringify(node)
}

function edgeLabel(edge: CanvasEdge, nodeById: Map<string, CanvasNode>): string {
  const source = nodeById.get(edge.source)
  const target = nodeById.get(edge.target)
  const sourceTitle = source?.title?.trim() || edge.source
  const targetTitle = target?.title?.trim() || edge.target
  return `「${sourceTitle}」→「${targetTitle}」`
}

function nodeTitle(node: CanvasNode): string {
  return `「${node.title.trim() || '未命名'}」`
}

function describeNodeUpdate(before: CanvasNode, after: CanvasNode): string {
  const beforeStatus = String(before.data?.status ?? '')
  const afterStatus = String(after.data?.status ?? '')
  const label = nodeLabel(after)
  if (afterStatus === 'generating' && beforeStatus !== 'generating') {
    return `${nodeTitle(after)}开始生成${mediaKindLabel(after)}`
  }
  if (afterStatus === 'generating' && beforeStatus === 'generating') {
    const hadTask = Boolean(before.data?.taskId)
    const hasTask = Boolean(after.data?.taskId)
    if (!hadTask && hasTask) return `${nodeTitle(after)}已提交生成任务`
    if (
      before.title === after.title &&
      before.x === after.x &&
      before.y === after.y &&
      before.width === after.width &&
      before.height === after.height
    ) {
      return ''
    }
  }
  if (afterStatus === 'done' && beforeStatus !== 'done') {
    return `${nodeTitle(after)}${mediaKindLabel(after)}生成完成`
  }
  if (afterStatus === 'failed' && beforeStatus !== 'failed') return `${nodeTitle(after)}生成失败`
  if (before.title !== after.title) return `${nodeLabel(after)}已重命名`
  if (
    before.x !== after.x ||
    before.y !== after.y ||
    before.width !== after.width ||
    before.height !== after.height
  ) {
    return `调整了${label}的位置或尺寸`
  }
  return `更新了${label}`
}

function emptyChanges(): CanvasAiDocumentChanges {
  return { changedNodeIds: [], changedEdgeIds: [], nodeChangeKinds: {}, summaries: [] }
}

export function summarizeCanvasAiChanges(
  previous: CanvasDocument | null | undefined,
  next: CanvasDocument,
): CanvasAiDocumentChanges {
  if (!previous) return emptyChanges()
  const prevNodes = new Map(previous.nodes.map((node) => [node.id, node]))
  const nextNodes = new Map(next.nodes.map((node) => [node.id, node]))
  const prevEdges = new Map(previous.edges.map((edge) => [edge.id, edge]))
  const nextEdges = new Map(next.edges.map((edge) => [edge.id, edge]))

  const sharedNodeIds = next.nodes.filter((node) => prevNodes.has(node.id))
  if (previous.nodes.length > 0 && next.nodes.length > 0 && sharedNodeIds.length === 0) {
    // 整张画布被切换(例如 AI 新建并激活另一张画布):不做逐节点高亮,只报一句切换说明
    return {
      changedNodeIds: [],
      changedEdgeIds: [],
      nodeChangeKinds: {},
      summaries: [
        `已切换到画布「${next.title.trim() || '未命名画布'}」（共 ${next.nodes.length} 个节点）`,
      ],
    }
  }

  const changedNodeIds: string[] = []
  const changedEdgeIds: string[] = []
  const nodeChangeKinds: Record<string, CanvasAiNodeChangeKind> = {}
  const summaries: string[] = []

  if (previous.title !== next.title) {
    summaries.push(`画布标题改为「${next.title.trim() || '未命名画布'}」`)
  }

  const addedNodes: CanvasNode[] = []
  const updatedNodes: Array<{ before: CanvasNode; after: CanvasNode }> = []
  for (const node of next.nodes) {
    const before = prevNodes.get(node.id)
    if (!before) {
      addedNodes.push(node)
      changedNodeIds.push(node.id)
      nodeChangeKinds[node.id] = 'added'
      continue
    }
    if (nodeSignature(before) !== nodeSignature(node)) {
      updatedNodes.push({ before, after: node })
      changedNodeIds.push(node.id)
      const beforeStatus = String(before.data?.status ?? '')
      const afterStatus = String(node.data?.status ?? '')
      if (afterStatus === 'done' && beforeStatus !== 'done') nodeChangeKinds[node.id] = 'completed'
      else if (afterStatus === 'failed' && beforeStatus !== 'failed') nodeChangeKinds[node.id] = 'failed'
      else nodeChangeKinds[node.id] = 'updated'
    }
  }
  const removedNodes = previous.nodes.filter((node) => !nextNodes.has(node.id))

  if (addedNodes.length > 3) {
    summaries.push(
      `新增 ${addedNodes.length} 个节点：${addedNodes.slice(0, 3).map(nodeLabel).join('、')} 等`,
    )
  } else {
    for (const node of addedNodes) {
      const status = String(node.data?.status ?? '')
      if (status === 'generating') {
        summaries.push(`${nodeTitle(node)}开始生成${mediaKindLabel(node)}`)
      } else if (status === 'failed') {
        summaries.push(`${nodeTitle(node)}生成失败`)
      } else {
        summaries.push(`新增${nodeLabel(node)}`)
      }
    }
  }

  if (removedNodes.length > 3) {
    summaries.push(`删除了 ${removedNodes.length} 个节点`)
  } else {
    for (const node of removedNodes) summaries.push(`删除${nodeLabel(node)}`)
  }

  if (updatedNodes.length > 3) {
    const special = updatedNodes.filter(({ before, after }) => {
      const bs = String(before.data?.status ?? '')
      const as = String(after.data?.status ?? '')
      return as !== bs && (as === 'done' || as === 'failed')
    })
    for (const { after } of special) {
      summaries.push(
        String(after.data?.status) === 'failed'
          ? `${nodeTitle(after)}生成失败`
          : `${nodeTitle(after)}${mediaKindLabel(after)}生成完成`,
      )
    }
    summaries.push(`更新了 ${updatedNodes.length} 个节点`)
  } else {
    for (const { before, after } of updatedNodes) {
      const text = describeNodeUpdate(before, after)
      if (text) summaries.push(text)
    }
  }

  const addedEdges: CanvasEdge[] = []
  for (const edge of next.edges) {
    if (!prevEdges.has(edge.id)) {
      addedEdges.push(edge)
      changedEdgeIds.push(edge.id)
    }
  }
  const removedEdges = previous.edges.filter((edge) => !nextEdges.has(edge.id))
  if (addedEdges.length > 3) {
    summaries.push(`新增 ${addedEdges.length} 条连线`)
  } else {
    for (const edge of addedEdges) summaries.push(`连线 ${edgeLabel(edge, nextNodes)}`)
  }
  if (removedEdges.length > 3) {
    summaries.push(`删除了 ${removedEdges.length} 条连线`)
  } else {
    for (const edge of removedEdges) summaries.push(`断开连线 ${edgeLabel(edge, prevNodes)}`)
  }

  return {
    changedNodeIds,
    changedEdgeIds,
    nodeChangeKinds,
    summaries: summaries.slice(0, 8),
  }
}

/** AI 操作镜头跟随:节点已全部可见且视角够大时不动;否则把改动节点带回视野中心。 */
export function computeCanvasAiFollowViewport(
  viewport: CanvasViewport,
  nodes: readonly CanvasNode[],
  viewportWidth: number,
  viewportHeight: number,
): CanvasViewport | null {
  if (nodes.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) return null
  const margin = 16
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let allVisible = true
  for (const node of nodes) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
    const left = node.x * viewport.zoom + viewport.x
    const top = node.y * viewport.zoom + viewport.y
    const right = (node.x + node.width) * viewport.zoom + viewport.x
    const bottom = (node.y + node.height) * viewport.zoom + viewport.y
    if (
      left < margin ||
      top < margin ||
      right > viewportWidth - margin ||
      bottom > viewportHeight - margin
    ) {
      allVisible = false
    }
  }
  // 已经完整可见且视角可读(>=35%)时不抢用户的镜头
  if (allVisible && viewport.zoom >= 0.35) return null
  const padding = 72
  const usableW = Math.max(40, viewportWidth - padding * 2)
  const usableH = Math.max(40, viewportHeight - padding * 2)
  const fitZoom = Math.min(
    usableW / Math.max(1, maxX - minX),
    usableH / Math.max(1, maxY - minY),
    1,
  )
  const readableZoom = 0.45
  const desiredZoom = Math.max(viewport.zoom, readableZoom)
  // 「可读」优先于「把全部改动塞进一屏」:多个改动相距很远时也不缩到 45% 以下。
  const zoom = Math.min(
    CANVAS_MAX_ZOOM,
    Math.max(CANVAS_MIN_ZOOM, Math.max(readableZoom, Math.min(desiredZoom, fitZoom, 0.9))),
  )
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  return {
    x: viewportWidth / 2 - centerX * zoom,
    y: viewportHeight / 2 - centerY * zoom,
    zoom,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠