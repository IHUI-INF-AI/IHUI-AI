// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 流式无限画布 · 平台无关纯逻辑(Web / RN 单一真相源)。
 *
 * 这里只做三件事:
 *  - 把一段连续文本按空行/句子边界拆成稳定的小框,流式增长时已出现的框不跳字;
 *  - 把消息数组归一成 user / reasoning / tool / output / pending / error 节点序列;
 *  - 通过 FlowBuildCache 复用未变化节点的对象引用,让端侧只重绘正在增长的最后一框。
 *
 * 零 React / 零 DOM / 零 react-native 依赖;Web 与 RN 各自写自己的渲染层,不得复写本文件判据。
 */

export const WORLD_MAX_WIDTH = 760
export const WORLD_MIN_WIDTH = 300
export const FLOW_BLOCK_SOFT_LIMIT = 140
export const FLOW_VISIBLE_STEP = 80
export const MIN_SCALE = 0.4
export const MAX_SCALE = 1.8
/** 单框正文超过这些阈值时允许折叠成摘要,避免长代码/长输入把整张画布撑散 */
export const FLOW_COLLAPSE_CHARS = 600
export const FLOW_COLLAPSE_LINES = 10
/** 画布目录筛选项:all 表示全部;等待框只在 all 下展示 */
export const FLOW_DIRECTORY_FILTERS = [
  'all',
  'user',
  'output',
  'reasoning',
  'tool',
  'error',
] as const

export type FlowNodeKind = 'user' | 'reasoning' | 'tool' | 'output' | 'pending' | 'error'
export type FlowNodeKindFilter = 'all' | FlowNodeKind

/** 画布节点只需要工具调用里的这些字段;各端 ToolCall 可以有更多端独占字段 */
export interface FlowToolCallLike {
  id?: string
  toolName?: string
  status?: string
  isError?: boolean
  retryCount?: number
  args?: unknown
  partialArgs?: unknown
  result?: unknown
  partialDiff?: string
}

/** 各端 ChatMessage 的最小结构约束(Web 本地消息与共享 ChatMessage 均可直接传入) */
export interface FlowMessageLike<TCall extends FlowToolCallLike = FlowToolCallLike> {
  id: string
  role: 'user' | 'assistant' | 'system' | string
  content?: string | null
  reasoning?: string
  error?: boolean | string
  createdAt?: number
  streamCompleted?: boolean
  toolCalls?: readonly TCall[] | null
}

export interface FlowNode<TCall extends FlowToolCallLike = FlowToolCallLike> {
  id: string
  kind: FlowNodeKind
  title: string
  text: string
  time: string
  streaming?: boolean
  messageId?: string
  toolCall?: TCall
}

export interface FlowTransform {
  x: number
  y: number
  scale: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

let clockFormatter: Intl.DateTimeFormat | null = null

export function formatClock(createdAt: number | undefined): string {
  if (!createdAt || !Number.isFinite(createdAt)) return ''
  try {
    // 全画布共用一个时分格式器,避免流式增量期间每帧新建对象。
    clockFormatter ??= new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' })
    return clockFormatter.format(createdAt)
  } catch {
    return ''
  }
}

/**
 * 把一段文本拆成多个「输出框」:
 *  - 先按空行分段(围栏代码块内部不拆);
 *  - 长段落再按句子边界切成不超过 FLOW_BLOCK_SOFT_LIMIT 的块,
 *    流式增长时切点稳定,已出现的框不会跳字。
 */
export function splitFlowContentBlocks(raw: string): string[] {
  const normalized = String(raw ?? '').replace(/\r\n?/g, '\n')
  if (!normalized.trim()) return []

  const lines = normalized.split('\n')
  const paragraphs: string[] = []
  let buffer: string[] = []
  let inFence = false

  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) paragraphs.push(text)
    buffer = []
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      buffer.push(line)
      continue
    }
    if (!inFence && line.trim() === '') {
      flush()
      continue
    }
    buffer.push(line)
  }
  flush()

  const blocks: string[] = []
  for (const paragraph of paragraphs) {
    if (paragraph.includes('```') || paragraph.length <= FLOW_BLOCK_SOFT_LIMIT) {
      blocks.push(paragraph)
      continue
    }
    let rest = paragraph
    while (rest.length > FLOW_BLOCK_SOFT_LIMIT) {
      const slice = rest.slice(0, FLOW_BLOCK_SOFT_LIMIT)
      let cut = -1
      const floor = Math.floor(FLOW_BLOCK_SOFT_LIMIT * 0.45)
      for (let i = slice.length - 1; i >= floor; i -= 1) {
        if (/[。！？.!?；;\n]/.test(slice[i] ?? '')) {
          cut = i + 1
          break
        }
      }
      if (cut <= 0) cut = FLOW_BLOCK_SOFT_LIMIT
      blocks.push(rest.slice(0, cut).trim())
      rest = rest.slice(cut).trimStart()
    }
    if (rest.trim()) blocks.push(rest.trim())
  }
  return blocks.filter(Boolean)
}

export function safePreview(value: unknown, maxLength = 320): string {
  if (value === null || value === undefined) return ''
  let text: string
  if (typeof value === 'string') {
    text = value
  } else {
    try {
      text = JSON.stringify(value, null, 2)
    } catch {
      text = String(value)
    }
  }
  if (!text) return ''
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

export function toolStatusLabel(tc: FlowToolCallLike): string {
  if (tc.status === 'running') return '执行中'
  if (tc.status === 'error' || tc.isError) return '执行失败'
  if (tc.status === 'cancelled') return '已取消'
  return tc.retryCount && tc.retryCount > 0 ? `已完成 · 重试 ${tc.retryCount} 次` : '已完成'
}

export interface FlowBuildCache<TCall extends FlowToolCallLike = FlowToolCallLike> {
  byMessageId: Map<
    string,
    { message: FlowMessageLike<TCall>; streaming: boolean; nodes: FlowNode<TCall>[] }
  >
  tail?: FlowNode<TCall>
}

export function sameFlowNode<TCall extends FlowToolCallLike>(
  a: FlowNode<TCall>,
  b: FlowNode<TCall>,
): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.title === b.title &&
    a.text === b.text &&
    a.time === b.time &&
    a.streaming === b.streaming &&
    a.messageId === b.messageId &&
    a.toolCall === b.toolCall
  )
}

export function reuseFlowNodes<TCall extends FlowToolCallLike>(
  next: FlowNode<TCall>[],
  previous: FlowNode<TCall>[] | undefined,
): FlowNode<TCall>[] {
  if (!previous || previous.length === 0) return next
  const byId = new Map(previous.map((node) => [node.id, node]))
  return next.map((node) => {
    const old = byId.get(node.id)
    return old && sameFlowNode(old, node) ? old : node
  })
}

/**
 * 消息 → 节点框。
 *
 * 性能:传入 `cache` 时,未变化的消息/输出块直接复用上一帧的 FlowNode 对象引用;
 * 同一条正在流式的消息也会按 id 复用未变化的输出块,每帧只让正在增长的最后一块重解析。
 * 不传 cache 时行为与纯函数完全一致。
 */
export function buildFlowNodes<TCall extends FlowToolCallLike>(
  messages: readonly FlowMessageLike<TCall>[],
  isStreaming: boolean,
  cache?: FlowBuildCache<TCall>,
): FlowNode<TCall>[] {
  const nodes: FlowNode<TCall>[] = []
  const lastIndex = messages.length - 1
  const activeIds = cache ? new Set<string>() : null

  messages.forEach((message, messageIndex) => {
    const baseId = message.id || `${message.role}-${messageIndex}`
    const isStreamingThis =
      isStreaming && messageIndex === lastIndex && message.role === 'assistant'
    activeIds?.add(baseId)

    const cached = cache?.byMessageId.get(baseId)
    if (cached && cached.message === message && cached.streaming === isStreamingThis) {
      nodes.push(...cached.nodes)
      return
    }

    const time = formatClock(message.createdAt)
    const messageNodes: FlowNode<TCall>[] = []

    if (message.role === 'user') {
      const inputBlocks = splitFlowContentBlocks(String(message.content ?? ''))
      if (inputBlocks.length === 0) {
        messageNodes.push({
          id: `${baseId}-u-0`,
          kind: 'user',
          title: '你输入',
          text: '',
          time,
          messageId: message.id,
        })
      } else {
        inputBlocks.forEach((block, blockIndex) => {
          messageNodes.push({
            id: `${baseId}-u-${blockIndex}`,
            kind: 'user',
            title: blockIndex === 0 ? '你输入' : `你输入 · 续 ${blockIndex + 1}`,
            text: block,
            time,
            messageId: message.id,
          })
        })
      }
    } else if (message.role !== 'system') {
      const reasoning = typeof message.reasoning === 'string' ? message.reasoning.trim() : ''
      if (reasoning) {
        messageNodes.push({
          id: `${baseId}-r`,
          kind: 'reasoning',
          title: '思考过程',
          text: reasoning,
          time,
          streaming:
            isStreamingThis &&
            !String(message.content ?? '').trim() &&
            !(message.toolCalls && message.toolCalls.length > 0),
          messageId: message.id,
        })
      }

      for (let toolIndex = 0; toolIndex < (message.toolCalls?.length ?? 0); toolIndex += 1) {
        const toolCall = message.toolCalls?.[toolIndex]
        if (!toolCall) continue
        const argsText = safePreview(toolCall.partialArgs ?? toolCall.args)
        const resultText = safePreview(toolCall.result)
        const detailParts: string[] = []
        if (argsText) detailParts.push(`入参\n${argsText}`)
        if (resultText) detailParts.push(`结果\n${resultText}`)
        if (toolCall.partialDiff) detailParts.push(`改动预览\n${toolCall.partialDiff}`)
        messageNodes.push({
          id: `${baseId}-t-${toolCall.id || toolIndex}`,
          kind: 'tool',
          title: toolCall.toolName || '工具调用',
          text: detailParts.join('\n\n'),
          time,
          streaming: toolCall.status === 'running',
          messageId: message.id,
          toolCall,
        })
      }

      const content = typeof message.content === 'string' ? message.content : ''
      const contentBlocks = splitFlowContentBlocks(content)
      const errorText =
        typeof message.error === 'string' ? message.error : content.trim() || '本轮生成失败'
      // 失败消息的正文往往就是错误文案本身:只出一张错误框,不再同时出一张重复的输出框。
      const errorReplacesContent =
        Boolean(message.error) && (message.error === true || errorText === content.trim())
      if (contentBlocks.length > 0 && !errorReplacesContent) {
        contentBlocks.forEach((block, blockIndex) => {
          const isLastBlock = blockIndex === contentBlocks.length - 1
          messageNodes.push({
            id: `${baseId}-c-${blockIndex}`,
            kind: 'output',
            title: blockIndex === 0 ? 'AI 输出' : `AI 输出 · 续 ${blockIndex + 1}`,
            text: block,
            time,
            streaming: isStreamingThis && isLastBlock && message.streamCompleted !== true,
            messageId: message.id,
          })
        })
      }

      if (message.error) {
        messageNodes.push({
          id: `${baseId}-e`,
          kind: 'error',
          title: '出错了',
          text: errorText,
          time,
          messageId: message.id,
        })
      }

      if (isStreamingThis && contentBlocks.length === 0 && !reasoning && !message.error) {
        const hasRunningTool = Boolean(message.toolCalls?.some((tc) => tc.status === 'running'))
        if (!hasRunningTool) {
          messageNodes.push({
            id: `${baseId}-pending`,
            kind: 'pending',
            title: 'AI 正在思考',
            text: '',
            time,
            streaming: true,
            messageId: message.id,
          })
        }
      }
    }

    const stableNodes = reuseFlowNodes(messageNodes, cached?.nodes)
    if (cache) {
      cache.byMessageId.set(baseId, { message, streaming: isStreamingThis, nodes: stableNodes })
    }
    nodes.push(...stableNodes)
  })

  if (cache && activeIds) {
    for (const key of cache.byMessageId.keys()) {
      if (!activeIds.has(key)) cache.byMessageId.delete(key)
    }
  }

  if (isStreaming && !nodes.some((node) => node.streaming)) {
    const nextTail: FlowNode<TCall> = {
      id: `pending-tail-${messages.length}`,
      kind: 'pending',
      title: 'AI 正在思考',
      text: '',
      time: '',
      streaming: true,
    }
    const prevTail = cache?.tail
    const tail = prevTail && sameFlowNode(prevTail, nextTail) ? prevTail : nextTail
    if (cache) cache.tail = tail
    nodes.push(tail)
  } else if (cache) {
    cache.tail = undefined
  }

  return nodes
}

export const KIND_LABEL: Record<FlowNodeKind, string> = {
  user: '输入',
  reasoning: '思考',
  tool: '工具',
  output: '输出',
  pending: '等待',
  error: '错误',
}

/** 画布中最后一个 AI 输出节点 id;只允许最新回答展示「重新生成」,避免旧回答重跑导致后续对话被截断 */
export function lastFlowOutputNodeId(
  nodes: readonly Pick<FlowNode<FlowToolCallLike>, 'id' | 'kind'>[],
): string | undefined {
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const node = nodes[i]
    if (node?.kind === 'output') return node.id
  }
  return undefined
}

export function flowNodeExcerpt(node: FlowNode<FlowToolCallLike>): string {
  const flat = node.text.replace(/\s+/g, ' ').trim()
  if (!flat) return node.title
  return flat.length > 36 ? `${flat.slice(0, 36)}…` : flat
}

/** 关键词搜索的统一分词口径:空白分隔、小写、去空 */
function flowSearchTokens(query: string): string[] {
  return String(query ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
}

export interface FlowHighlightSegment {
  text: string
  match: boolean
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 把一段文本按搜索关键词切成「命中 / 未命中」片段(Web / RN 共用一份高亮判据):
 *  - 空白关键词或空文本返回整段未命中片段;
 *  - 多个关键词按 AND 语义匹配,长短词重叠时优先长词,避免拆碎命中词;
 *  - 大小写不敏感,输出片段拼回去必须与原文逐字符相等。
 */
export function flowHighlightSegments(text: string, query: string): FlowHighlightSegment[] {
  const raw = String(text ?? '')
  if (!raw) return []
  const tokens = flowSearchTokens(query)
  if (tokens.length === 0) return [{ text: raw, match: false }]
  const pattern = tokens
    .slice()
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|')
  if (!pattern) return [{ text: raw, match: false }]
  const regex = new RegExp(pattern, 'gi')
  const segments: FlowHighlightSegment[] = []
  let cursor = 0
  let hit = regex.exec(raw)
  while (hit) {
    if (hit[0].length === 0) {
      regex.lastIndex += 1
    } else {
      if (hit.index > cursor) {
        segments.push({ text: raw.slice(cursor, hit.index), match: false })
      }
      segments.push({ text: hit[0], match: true })
      cursor = hit.index + hit[0].length
    }
    hit = regex.exec(raw)
  }
  if (cursor < raw.length) segments.push({ text: raw.slice(cursor), match: false })
  return segments.length > 0 ? segments : [{ text: raw, match: false }]
}

/**
 * 目录搜索摘要(Web / RN 单一真相源):
 *  - 无匹配或未搜索时与原 flowNodeExcerpt 完全一致;
 *  - 有关键词命中时把命中词移到摘要中部并保留前后文,让用户一眼看出为什么命中;
 *  - 命中标题/类型但正文没有时回落标准摘要,标题本身由端侧高亮。
 */
export function flowNodeSnippet(
  node: FlowNode<FlowToolCallLike>,
  query: string,
  maxLength = 36,
): string {
  const tokens = flowSearchTokens(query)
  if (tokens.length === 0) return flowNodeExcerpt(node)
  const flat = node.text.replace(/\s+/g, ' ').trim()
  const candidates = flat ? [flat] : []
  const titleLead = node.title.replace(/\s+/g, ' ').trim()
  if (flat && titleLead) candidates.push(`${titleLead} · ${flat}`)
  else if (!flat && titleLead) candidates.push(titleLead)
  for (const candidate of candidates) {
    const first = flowHighlightSegments(candidate, query).find((segment) => segment.match)
    if (!first) continue
    const firstIndex = candidate.indexOf(first.text)
    if (firstIndex < 0) continue
    const before = 12
    let start = Math.max(0, firstIndex - before)
    let end = Math.min(candidate.length, start + maxLength)
    if (end - start < maxLength) start = Math.max(0, end - maxLength)
    const prefix = start > 0 ? '…' : ''
    const suffix = end < candidate.length ? '…' : ''
    return `${prefix}${candidate.slice(start, end)}${suffix}`
  }
  return flowNodeExcerpt(node)
}

/** 折叠摘要去掉最外层代码围栏标记,避免预览第一行显示 ```ts */
export function flowNodeCollapsePreview(text: string): string {
  const raw = String(text ?? '')
  if (!raw.trimStart().startsWith('```') || !raw.trimEnd().endsWith('```')) return raw
  return raw.replace(/^\s*```[^\n]*\n?/, '').replace(/\n?```\s*$/, '')
}

/**
 * 长节点折叠判据(Web / RN 单一真相源):
 *  - 流式中的节点保持展开,避免边写边折叠打断阅读;
 *  - 等待框与工具框不折叠(工具框自带滚动区,且可能承载 diff 操作);
 *  - 正文字符数或行数超过阈值才可折叠成摘要。
 */
export function flowNodeCollapsible<TCall extends FlowToolCallLike>(
  node: FlowNode<TCall>,
): boolean {
  if (!node.text.trim()) return false
  if (node.streaming) return false
  if (node.kind === 'pending' || node.kind === 'tool') return false
  // 错误框改为「人话指引 + 可展开的原始详情」后默认高度很小,不再折叠;
  // 原始技术报错收进详情开关,避免把长篇堆栈直接铺在画布上吓到普通用户。
  if (node.kind === 'error') return false
  if (node.kind !== 'user' && node.kind !== 'output' && node.kind !== 'reasoning') {
    return false
  }
  return node.text.length > FLOW_COLLAPSE_CHARS || node.text.split('\n').length > FLOW_COLLAPSE_LINES
}

export interface FlowNodeSearchHit<TCall extends FlowToolCallLike = FlowToolCallLike> {
  node: FlowNode<TCall>
  /** 节点在完整对话里的原始下标(从 0 起),目录序号与跳转都以它为准 */
  index: number
}

/** 节点目录展示顺序:newest = 最新节点在前(长会话直达尾部,默认);oldest = 保持原对话顺序 */
export type FlowDirectoryOrder = 'newest' | 'oldest'
export const FLOW_DIRECTORY_ORDERS = ['newest', 'oldest'] as const

/**
 * 节点目录搜索 + 类型筛选 + 排序(Web / RN 单一判据):
 *  - 空白关键词返回全部节点并保留原始下标;
 *  - 多个关键词用空白分隔,按 AND 匹配标题、正文、时间、类型标签;
 *  - options.kind 传具体节点类型时只返回该类型,传 'all' 或省略不过滤;
 *  - options.order 默认 'oldest'(保持原顺序);'newest' 返回倒序但 index 仍是原始序号;
 *  - 不区分大小写,排序不改变任何节点的 index。
 */
export function searchFlowNodes<TCall extends FlowToolCallLike>(
  nodes: readonly FlowNode<TCall>[],
  query: string,
  options?: { kind?: FlowNodeKindFilter; order?: FlowDirectoryOrder },
): FlowNodeSearchHit<TCall>[] {
  const kind = options?.kind ?? 'all'
  const tokens = flowSearchTokens(query)
  const hits: FlowNodeSearchHit<TCall>[] = []
  nodes.forEach((node, index) => {
    if (kind !== 'all' && node.kind !== kind) return
    if (tokens.length === 0) {
      hits.push({ node, index })
      return
    }
    const haystack = `${node.title}\n${node.text}\n${node.time}\n${KIND_LABEL[node.kind]}\n${node.kind}`.toLowerCase()
    if (tokens.every((token) => haystack.includes(token))) hits.push({ node, index })
  })
  return options?.order === 'newest' ? hits.reverse() : hits
}

export interface FlowSearchNodeFocus {
  highlighted: boolean
  matchQuery?: string
}

/**
 * 搜索浏览时的节点高亮判据(Web / RN 单一真相源):
 *  - 一次性跳转高亮优先(目录直接跳转 / 上一个 / 下一个);
 *  - 一次性高亮的 1.8 秒计时结束后,只要搜索导航条仍停在当前命中,
 *    该节点继续保持高亮并展示命中片段,方便逐条细看;
 *  - 关闭导航条或不在当前命中上的节点不显示高亮与命中片段。
 */
export function flowSearchNodeFocus(
  nodeId: string,
  transientNodeId: string | null,
  transientQuery: string,
  activeSearchNodeId: string | null,
  activeSearchQuery: string,
): FlowSearchNodeFocus {
  if (transientNodeId === nodeId) return { highlighted: true, matchQuery: transientQuery }
  if (activeSearchNodeId === nodeId && activeSearchQuery.trim()) {
    return { highlighted: true, matchQuery: activeSearchQuery }
  }
  return { highlighted: false }
}

/**
 * 搜索导航条步进下标(Web / RN 单一真相源):
 *  - 上一处 / 下一处 / 回车与方向键都走同一判据,两端不再各写一份取模;
 *  - 越界自动首尾循环,非法下标或负数结果归一到 [0, total);
 *  - total 非正时返回 0,由调用方决定是否禁用切换。
 */
export function stepFlowSearchIndex(index: number, total: number, delta: number): number {
  const size = Number.isFinite(total) ? Math.trunc(total) : 0
  if (size <= 0) return 0
  const base = Number.isFinite(index) ? Math.trunc(index) : 0
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0
  return ((base + step) % size + size) % size
}

/** 画布错误框的面向用户分类(Web / RN 单一真相源),只决定指引文案档位,不替代原始报错。 */
export type FlowErrorKind =
  | 'modelNotConfigured'
  | 'modelUnavailable'
  | 'quota'
  | 'rateLimited'
  | 'auth'
  | 'network'
  | 'contextTooLong'
  | 'unknown'

/**
 * 把错误原文归入可行动的用户指引档位(Web / RN 单一真相源):
 *  - 只做稳定关键词/错误码判定,判不出回落 unknown,不猜测原因;
 *  - 原始技术报错仍保留在节点原文里(复制/查看详情可拿到),UI 默认先显示人话标题与下一步建议;
 *  - 优先级:模型未配置 → 上下文过长 → 模型不可用 → 额度 → 限流 → 登录 → 网络 → 未知。
 */
export function classifyFlowError(text: string | null | undefined): FlowErrorKind {
  const raw = typeof text === 'string' ? text : ''
  if (!raw.trim()) return 'unknown'
  if (
    /provider\s*api\s*key\s*(?:未配置|缺失|not\s*configured|missing)|model_not_configured|provider_not_configured|provider\s*not\s*configured|未配置.{0,16}(?:模型|api\s*key|模型服务)|模型.{0,32}(?:未配置|尚未配置|没配置)|api\s*key\s*(?:未配置|未设置|缺失)/i.test(
      raw,
    )
  ) {
    return 'modelNotConfigured'
  }
  if (
    /context_too_long|text_too_long|context\s*(?:length|window)|maximum\s+context|too\s+many\s+tokens|token\s+limit|上下文.{0,6}(?:超出|超限|过长)|内容.{0,4}(?:过长|太长)|输入.{0,4}(?:过长|太长)|超出.{0,8}(?:上下文|长度|容量)/i.test(
      raw,
    )
  ) {
    return 'contextTooLong'
  }
  if (
    /model_refused|model_retired|model_unavailable|model_not_found|provider_not_implemented|模型.{0,8}(?:不可用|已下线|未找到|不存在|暂不可用)|model\s+(?:is\s+)?(?:temporarily\s+)?unavailable|model\s+not\s+found|no\s+such\s+model|unsupported\s+model/i.test(
      raw,
    )
  ) {
    return 'modelUnavailable'
  }
  if (
    /budget_exhausted|trial_quota_exceeded|provider_quota_exhausted|insufficient_quota|quota[_\s-]*(?:exceeded|exhausted|limit)|额度(?:已)?用完|额度不足|余额不足|配额(?:已)?用完|欠费/i.test(
      raw,
    )
  ) {
    return 'quota'
  }
  if (
    /rate[_\s-]*limit(?:ed)?|too\s+many\s+requests|\b429\b|请求过于频繁|请求.{0,4}频繁|触发.{0,4}限流|限流/i.test(
      raw,
    )
  ) {
    return 'rateLimited'
  }
  if (
    /token_expired|unauthori[sz]ed|forbidden|invalid[_ ]?token|\b401\b|\b403\b|登录(?:状态)?(?:已)?(?:过期|失效)|重新登录|未授权|无权限|鉴权失败|身份验证失败/i.test(
      raw,
    )
  ) {
    return 'auth'
  }
  if (
    /网络(?:连接)?(?:失败|异常|中断|不稳定|断开|错误)|请检查网络|failed\s+to\s+fetch|fetch\s+failed|network\s*(?:error|unreachable|failed|request\s+failed)|econn(?:refused|reset)|etimedout|timed?\s*out|timeout|连接超时|请求超时|socket\s+hang\s+up|offline|无法连接/i.test(
      raw,
    )
  ) {
    return 'network'
  }
  return 'unknown'
}

/**
 * 引用内容写入输入框草稿(Web / RN 单一真相源):
 *  - 草稿为空:直接填入引用正文(保持「引用到输入框」原行为);
 *  - 草稿已有内容:换行追加,不覆盖用户正在写的问题,可连续引用多个节点;
 *  - 草稿末尾已经是同一段引用:不重复追加。
 */
export function appendFlowQuote(draft: string, quote: string): string {
  const incoming = String(quote ?? '').trim()
  const current = String(draft ?? '')
  if (!incoming) return current
  if (!current.trim()) return incoming
  const trimmedEnd = current.trimEnd()
  if (trimmedEnd.endsWith(incoming)) return current
  return `${trimmedEnd}\n\n${incoming}`
}

/**
 * 把整张画布的节点拼成一段可粘贴的 Markdown:
 *  - 每个有正文的框一个小标题(标题 + 时间)加正文;
 *  - 等待框/空框不输出,避免复制出无意义占位。
 */
export function flowConversationMarkdown<TCall extends FlowToolCallLike>(
  nodes: readonly FlowNode<TCall>[],
): string {
  return nodes
    .filter((node) => node.text.trim().length > 0)
    .map((node) => {
      const title = node.title.trim() || KIND_LABEL[node.kind]
      const stamp = node.time ? ` · ${node.time}` : ''
      return `### ${title}${stamp}\n\n${node.text.trim()}`
    })
    .join('\n\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
