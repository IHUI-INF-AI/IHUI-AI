// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  FLOW_DIRECTORY_FILTERS,
  FLOW_DIRECTORY_ORDERS,
  appendFlowQuote,
  buildFlowNodes,
  classifyFlowError,
  flowConversationMarkdown,
  flowHighlightSegments,
  flowNodeCollapsePreview,
  flowNodeCollapsible,
  flowNodeExcerpt,
  flowNodeSnippet,
  flowSearchNodeFocus,
  lastFlowOutputNodeId,
  reuseFlowNodes,
  searchFlowNodes,
  stepFlowSearchIndex,
  splitFlowContentBlocks,
  type FlowBuildCache,
  type FlowMessageLike,
} from '../flow-canvas-model'

describe('shared flow canvas model', () => {
  it('splitFlowContentBlocks 按空行拆框并保护代码块', () => {
    const blocks = splitFlowContentBlocks(
      '第一段\n\n```ts\nconst a = 1\n\nconst b = 2\n```\n\n第二段',
    )
    expect(blocks).toEqual(['第一段', '```ts\nconst a = 1\n\nconst b = 2\n```', '第二段'])
  })

  it('user/assistant 消息拆成输入、思考、工具、输出、错误节点', () => {
    const messages: FlowMessageLike[] = [
      { id: 'u1', role: 'user', content: '帮我写个脚本' },
      {
        id: 'a1',
        role: 'assistant',
        reasoning: '先想一下',
        content: '第一段\n\n第二段',
        error: '网络中断',
        createdAt: 1_700_000_000_000,
        toolCalls: [{ id: 't1', toolName: 'read_file', status: 'done', args: { path: 'a.ts' } }],
      },
    ]
    const nodes = buildFlowNodes(messages, false)
    expect(nodes.map((node) => node.kind)).toEqual([
      'user',
      'reasoning',
      'tool',
      'output',
      'output',
      'error',
    ])
    expect(nodes[0]?.title).toBe('你输入')
    expect(nodes[3]?.text).toBe('第一段')
    expect(nodes[4]?.text).toBe('第二段')
    expect(nodes[5]?.text).toBe('网络中断')
  })

  it('error 为布尔 true 时显示内容或失败文案,不出现字符串 true', () => {
    const fromContent = buildFlowNodes(
      [{ id: 'a1', role: 'assistant', content: '部分内容', error: true }],
      false,
    )
    expect(fromContent.map((node) => node.kind)).toEqual(['error'])
    expect(fromContent.find((node) => node.kind === 'error')?.text).toBe('部分内容')
    const empty = buildFlowNodes([{ id: 'a2', role: 'assistant', content: '', error: true }], false)
    expect(empty.map((node) => node.kind)).toEqual(['error'])
    expect(empty.find((node) => node.kind === 'error')?.text).toBe('本轮生成失败')
  })

  it('流式增长时为未增长块复用对象引用，并追加 pending 尾框', () => {
    const cache: FlowBuildCache = { byMessageId: new Map() }
    const first: FlowMessageLike[] = [
      { id: 'u1', role: 'user', content: '你好' },
      { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
    ]
    const before = buildFlowNodes(first, true, cache)
    const next: FlowMessageLike[] = [
      first[0]!,
      { id: 'a1', role: 'assistant', content: '第一段\n\n第二段继续增长' },
    ]
    const after = buildFlowNodes(next, true, cache)
    const beforeStable = before.find((node) => node.id === 'a1-c-0')
    const afterStable = after.find((node) => node.id === 'a1-c-0')
    expect(afterStable).toBe(beforeStable)
    expect(after.find((node) => node.id === 'a1-c-1')?.text).toBe('第二段继续增长')
    expect(after.find((node) => node.id === 'a1-c-1')?.streaming).toBe(true)

    const pending = buildFlowNodes([{ id: 'a2', role: 'assistant', content: '' }], true)
    expect(pending.some((node) => node.kind === 'pending')).toBe(true)
  })

  it('reuseFlowNodes 对未变化节点返回原引用', () => {
    const nodes = buildFlowNodes([{ id: 'u1', role: 'user', content: '你好' }], false)
    expect(reuseFlowNodes(nodes, nodes)[0]).toBe(nodes[0])
  })

  it('searchFlowNodes 支持多关键词、大小写无关并保留原始序号', () => {
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: '帮我写 TypeScript 脚本' },
        { id: 'a1', role: 'assistant', content: '第一段\n\n第二段里也有脚本' },
        { id: 'a2', role: 'assistant', content: '', error: '网络中断' },
      ],
      false,
    )
    const all = searchFlowNodes(nodes, '   ')
    expect(all.map((hit) => hit.index)).toEqual(nodes.map((_, index) => index))
    const typed = searchFlowNodes(nodes, 'TYPEscript 脚本')
    expect(typed.map((hit) => hit.index)).toEqual([0])
    const byKind = searchFlowNodes(nodes, '错误 网络')
    expect(byKind.map((hit) => hit.node.kind)).toEqual(['error'])
    expect(searchFlowNodes(nodes, '不存在的内容')).toEqual([])
  })

  it('searchFlowNodes 支持按节点类型筛选,并与关键词 AND 组合且保留原始序号', () => {
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: '脚本里有一段关键词' },
        { id: 'a1', role: 'assistant', content: '脚本第一段\n\n第二段' },
        { id: 'a2', role: 'assistant', content: '', error: '脚本执行失败' },
      ],
      false,
    )
    expect(FLOW_DIRECTORY_FILTERS).toEqual(['all', 'user', 'output', 'reasoning', 'tool', 'error'])
    const outputs = searchFlowNodes(nodes, '', { kind: 'output' })
    expect(outputs.map((hit) => hit.index)).toEqual([1, 2])
    expect(searchFlowNodes(nodes, '脚本', { kind: 'user' }).map((hit) => hit.index)).toEqual([0])
    expect(searchFlowNodes(nodes, '脚本', { kind: 'output' }).map((hit) => hit.index)).toEqual([1])
    expect(searchFlowNodes(nodes, '', { kind: 'all' }).map((hit) => hit.index)).toEqual(
      nodes.map((_, index) => index),
    )
  })

  it('searchFlowNodes 支持最新优先/最早优先排序,倒序时保留原始序号', () => {
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: '问题' },
        { id: 'a1', role: 'assistant', content: '回答\n\n补充' },
        { id: 'a2', role: 'assistant', content: '', error: '报错' },
      ],
      false,
    )
    expect(FLOW_DIRECTORY_ORDERS).toEqual(['newest', 'oldest'])
    const newest = searchFlowNodes(nodes, '', { order: 'newest' })
    expect(newest.map((hit) => hit.index)).toEqual([3, 2, 1, 0])
    expect(newest[0]?.node.kind).toBe('error')
    const oldest = searchFlowNodes(nodes, '', { order: 'oldest' })
    expect(oldest.map((hit) => hit.index)).toEqual([0, 1, 2, 3])
    expect(oldest[0]?.node.kind).toBe('user')
    expect(
      searchFlowNodes(nodes, '回答', { order: 'newest' }).map((hit) => hit.index),
    ).toEqual([1])
  })

  it('flowSearchNodeFocus 优先一次性跳转高亮,计时结束后由当前搜索命中保持高亮', () => {
    expect(flowSearchNodeFocus('a1-c-0', 'a1-c-0', '苹果', 'a2-c-0', '苹果')).toEqual({
      highlighted: true,
      matchQuery: '苹果',
    })
    expect(flowSearchNodeFocus('a2-c-0', null, '', 'a2-c-0', '苹果')).toEqual({
      highlighted: true,
      matchQuery: '苹果',
    })
    expect(flowSearchNodeFocus('a1-c-0', null, '', 'a2-c-0', '苹果')).toEqual({
      highlighted: false,
    })
    expect(flowSearchNodeFocus('a2-c-0', null, '', 'a2-c-0', '   ')).toEqual({
      highlighted: false,
    })
    expect(flowSearchNodeFocus('a2-c-0', null, '', null, '苹果')).toEqual({
      highlighted: false,
    })
  })

  it('stepFlowSearchIndex 首尾循环且对非法输入安全归一', () => {
    expect(stepFlowSearchIndex(0, 3, 1)).toBe(1)
    expect(stepFlowSearchIndex(2, 3, 1)).toBe(0)
    expect(stepFlowSearchIndex(0, 3, -1)).toBe(2)
    expect(stepFlowSearchIndex(1, 3, -5)).toBe(2)
    expect(stepFlowSearchIndex(-1, 3, 0)).toBe(2)
    expect(stepFlowSearchIndex(0, 0, 1)).toBe(0)
    expect(stepFlowSearchIndex(0, -2, 1)).toBe(0)
    expect(stepFlowSearchIndex(Number.NaN, 3, 1)).toBe(1)
  })

  it('appendFlowQuote 空草稿直接填入,已有草稿换行追加且不重复追加同一引用', () => {
    expect(appendFlowQuote('', '第一段引用')).toBe('第一段引用')
    expect(appendFlowQuote('   ', '第一段引用')).toBe('第一段引用')
    expect(appendFlowQuote('我先写的问题', '第一段引用')).toBe(
      '我先写的问题\n\n第一段引用',
    )
    expect(appendFlowQuote('我先写的问题\n\n第一段引用', '第一段引用')).toBe(
      '我先写的问题\n\n第一段引用',
    )
    expect(appendFlowQuote('保留草稿', '')).toBe('保留草稿')
  })

  it('flowHighlightSegments 按关键词切出命中片段且拼回原文不变', () => {
    const text = '先写一个 TypeScript 脚本,再写个 SCRIPT 并补 README.md 说明'
    const segments = flowHighlightSegments(text, 'typescript SCRIPT [a-z]')
    expect(segments.map((segment) => segment.text).join('')).toBe(text)
    expect(segments.filter((segment) => segment.match).map((segment) => segment.text)).toEqual([
      'TypeScript',
      'SCRIPT',
    ])
    expect(flowHighlightSegments('abc', '  ')).toEqual([{ text: 'abc', match: false }])
    expect(flowHighlightSegments('', 'abc')).toEqual([])
    expect(flowHighlightSegments('a+b', 'a+b').filter((segment) => segment.match)).toEqual([
      { text: 'a+b', match: true },
    ])
  })

  it('flowNodeSnippet 把命中词移到摘要中部,无关键词时回退标准摘要', () => {
    const node = {
      id: 'a-c-0',
      kind: 'output' as const,
      title: 'AI 输出',
      text: `${'开场白'.repeat(20)}目标词 TARGET 位置${'尾声'.repeat(20)}`,
      time: '',
    }
    expect(flowNodeSnippet(node, '')).toBe(flowNodeExcerpt(node))
    const snippet = flowNodeSnippet(node, 'target')
    expect(snippet).toContain('TARGET')
    expect(snippet.startsWith('…')).toBe(true)
    expect(snippet.endsWith('…')).toBe(true)
    expect(snippet.length).toBeLessThanOrEqual(38)

    const errorNode = {
      id: 'a-c-1',
      kind: 'error' as const,
      title: '报错摘要',
      text: '正文里没有那个词',
      time: '',
    }
    expect(flowNodeSnippet(errorNode, '报错')).toContain('报错摘要')
    expect(flowNodeSnippet(node, '完全不存在的词')).toBe(flowNodeExcerpt(node))
  })

  it('flowNodeCollapsible 只折叠完成态的长文本节点,不折叠流式/工具/等待框', () => {
    const longText = '很长的内容'.repeat(130)
    const codeFence = '```ts\n' + 'const x = 1\n'.repeat(12) + '```'
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: codeFence },
        {
          id: 'a1',
          role: 'assistant',
          reasoning: longText,
          content: codeFence,
          toolCalls: [{ id: 't1', toolName: 'read', status: 'success', result: longText }],
        },
        { id: 'a2', role: 'assistant', content: '短回答' },
      ],
      false,
    )
    const byId = (id: string) => nodes.find((node) => node.id === id)!
    expect(flowNodeCollapsible(byId('u1-u-0'))).toBe(true)
    expect(flowNodeCollapsible(byId('a1-r'))).toBe(true)
    expect(flowNodeCollapsible(byId('a1-c-0'))).toBe(true)
    expect(flowNodeCollapsible(byId('a1-t-t1'))).toBe(false)
    expect(flowNodeCollapsible(byId('a2-c-0'))).toBe(false)
    expect(flowNodeCollapsible({ ...byId('a1-c-0'), streaming: true })).toBe(false)
    const pending = buildFlowNodes([{ id: 'a4', role: 'assistant', content: '' }], true)
    expect(pending.some((node) => node.kind === 'pending')).toBe(true)
    expect(pending.every((node) => !flowNodeCollapsible(node))).toBe(true)
    const longError = buildFlowNodes(
      [{ id: 'a3', role: 'assistant', content: '', error: longText }],
      false,
    ).find((node) => node.kind === 'error')!
    expect(flowNodeCollapsible(longError)).toBe(false)
    expect(flowNodeCollapsePreview('```ts\nconst a = 1\n```')).toBe('const a = 1')
    expect(flowNodeCollapsePreview('普通段落')).toBe('普通段落')
  })

  it('classifyFlowError 把常见技术报错归为可行动的用户指引档位', () => {
    expect(
      classifyFlowError(
        '模型 llm7/gpt-oss:20b 对应的 provider API key 未配置，请在 .env 或 ai_model_config 表中设置',
      ),
    ).toBe('modelNotConfigured')
    expect(classifyFlowError('MODEL_NOT_CONFIGURED')).toBe('modelNotConfigured')
    expect(classifyFlowError('MODEL_REFUSED: 当前模型已下线')).toBe('modelUnavailable')
    expect(classifyFlowError('BUDGET_EXHAUSTED：今日额度已用完')).toBe('quota')
    expect(classifyFlowError('{"error":{"message":"Rate limit reached","code":429}}')).toBe(
      'rateLimited',
    )
    expect(classifyFlowError('401 Unauthorized: token expired')).toBe('auth')
    expect(classifyFlowError('网络连接失败，请检查网络后重试')).toBe('network')
    expect(classifyFlowError('CONTEXT_TOO_LONG: maximum context length exceeded')).toBe(
      'contextTooLong',
    )
    expect(classifyFlowError('本轮生成失败')).toBe('unknown')
    expect(classifyFlowError('')).toBe('unknown')
    expect(classifyFlowError(null)).toBe('unknown')
  })

  it('flowConversationMarkdown 输出可粘贴的整段对话并跳过空节点', () => {
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: '问一个问题', createdAt: 1_700_000_000_000 },
        { id: 'a1', role: 'assistant', content: '```ts\nconst a = 1\n```\n\n第二段' },
      ],
      true,
    )
    const markdown = flowConversationMarkdown(nodes)
    expect(markdown).toContain('### 你输入')
    expect(markdown).toContain('问一个问题')
    expect(markdown).toContain('```ts\nconst a = 1\n```')
    expect(markdown).toContain('### AI 输出')
    expect(markdown).not.toContain('AI 正在思考')
    expect(flowConversationMarkdown([{ ...nodes[0]!, text: '   ' }])).toBe('')
  })

  it('lastFlowOutputNodeId 只取最后一个 AI 输出节点', () => {
    const nodes = buildFlowNodes(
      [
        { id: 'u1', role: 'user', content: '第一问' },
        { id: 'a1', role: 'assistant', content: '旧回答' },
        { id: 'u2', role: 'user', content: '第二问' },
        { id: 'a2', role: 'assistant', content: '第一段\n\n第二段' },
      ],
      false,
    )
    expect(lastFlowOutputNodeId(nodes)).toBe('a2-c-1')
    expect(lastFlowOutputNodeId(nodes.filter((node) => node.kind !== 'output'))).toBeUndefined()
    expect(lastFlowOutputNodeId([])).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
