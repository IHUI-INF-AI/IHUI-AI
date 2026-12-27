// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  CanvasUpstreamTemplateError,
  addCanvasEdge,
  addCanvasNode,
  canvasNodeSummaryOf,
  canvasSurfaceParamsRecord,
  canvasSurfaceUrlOf,
  canvasUpstreamOutputOf,
  createCanvasNode,
  createEmptyCanvasDocument,
  resolveCanvasUpstreamTemplates,
  runCanvasActionNode,
  type CanvasUpstreamOutput,
} from '../index'

function upstreamFixture(partial: Partial<CanvasUpstreamOutput> = {}): CanvasUpstreamOutput {
  return {
    fromNodeId: 'node-upstream',
    fromTitle: '上游能力检索',
    action: 'capabilities',
    ok: true,
    summary: '能力检索完成：找到 2 项',
    output: {
      action: 'capabilities',
      capabilities: [{ id: 'screen:EduSchedule' }, { id: 'node:file:asset' }],
    },
    at: '2026-12-27T10:00:00.000Z',
    ...partial,
  }
}

describe('上游输出模板解析(节点互通)', () => {
  it('整串占位符保留原始类型,嵌入字符串按文本替换,非 upstream 模板原样保留', () => {
    const upstream = upstreamFixture()
    expect(resolveCanvasUpstreamTemplates('{{upstream.output.capabilities.0}}', upstream)).toEqual({
      id: 'screen:EduSchedule',
    })
    expect(
      resolveCanvasUpstreamTemplates(
        {
          capability: '{{upstream.output.capabilities.0.id}}',
          label: '来自 {{upstream.fromTitle}} 的结果',
        },
        upstream,
      ),
    ).toEqual({ capability: 'screen:EduSchedule', label: '来自 上游能力检索 的结果' })
    expect(resolveCanvasUpstreamTemplates('{{other.value}}', upstream)).toBe('{{other.value}}')
  })

  it('没有上游或字段不存在时默认抛中文错误,keep 模式原样保留', () => {
    expect(() => resolveCanvasUpstreamTemplates('{{upstream.summary}}', null)).toThrow(
      CanvasUpstreamTemplateError,
    )
    expect(() => resolveCanvasUpstreamTemplates('{{upstream.summary}}', null)).toThrow(
      /还没有上游输出/,
    )
    expect(() =>
      resolveCanvasUpstreamTemplates('{{upstream.output.missing}}', upstreamFixture()),
    ).toThrow(/没有字段/)
    expect(
      resolveCanvasUpstreamTemplates('{{upstream.output.missing}}', upstreamFixture(), {
        missing: 'keep',
      }),
    ).toBe('{{upstream.output.missing}}')
    expect(resolveCanvasUpstreamTemplates('{{upstream.summary}}', null, { missing: 'keep' })).toBe(
      '{{upstream.summary}}',
    )
  })

  it('canvasUpstreamOutputOf 读取并规范化 data.upstreamOutput', () => {
    const node = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      {
        data: { upstreamOutput: { fromNodeId: 'a', fromTitle: '上游', ok: true, summary: '完成' } },
      },
    )
    expect(canvasUpstreamOutputOf(node)).toMatchObject({
      fromNodeId: 'a',
      fromTitle: '上游',
      ok: true,
      summary: '完成',
    })
    expect(canvasUpstreamOutputOf(createCanvasNode('text', { x: 0, y: 0 }))).toBeNull()
  })
})

describe('功能调用节点串联:上游检索结果 → 下游批量操作落节点', () => {
  it('下游 args 用 {{upstream.output.capabilities.0.id}} 拿到上游能力并一键落成功能界面节点', () => {
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 0, y: 0 },
      {
        title: '能力检索',
        data: { action: 'capabilities', args: '{"query":"课表","limit":5}' },
      },
    )
    const creator = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 360, y: 0 },
      {
        title: '落界面节点',
        data: {
          action: 'apply',
          args: JSON.stringify({
            operations: [
              {
                op: 'add_node',
                capability: '{{upstream.output.capabilities.0.id}}',
                x: 720,
                y: 0,
              },
            ],
          }),
        },
      },
    )
    let document = createEmptyCanvasDocument('互通画布')
    document = addCanvasNode(document, search)
    document = addCanvasNode(document, creator)
    document = addCanvasEdge(document, search.id, creator.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const first = runCanvasActionNode(document, search.id)
    expect(first.ok).toBe(true)
    const creatorAfterFirst = first.document.nodes.find((node) => node.id === creator.id)!
    expect(canvasUpstreamOutputOf(creatorAfterFirst)?.summary).toContain('课表')
    expect(canvasNodeSummaryOf(creatorAfterFirst)).toContain('收到上游')

    const second = runCanvasActionNode(first.document, creator.id)
    expect(second.ok).toBe(true)
    const surface = second.document.nodes.find((node) => node.type === CANVAS_SURFACE_NODE_TYPE)
    expect(surface?.title).toBe('课表')
    expect(surface?.data).toMatchObject({ route: 'EduSchedule', path: '/edu/schedule' })
  })

  it('模板引用了上游但上游还没运行:记录失败状态并提示先运行上游', () => {
    const creator = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 0, y: 0 },
      {
        data: {
          action: 'apply',
          args: JSON.stringify({
            operations: [{ op: 'add_node', capability: '{{upstream.output.capabilities.0.id}}' }],
          }),
        },
      },
    )
    let document = createEmptyCanvasDocument('缺上游')
    document = addCanvasNode(document, creator)

    const outcome = runCanvasActionNode(document, creator.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.error).toContain('还没有上游输出')
    const stored = outcome.document.nodes.find((node) => node.id === creator.id)!
    expect(stored.data.runStatus).toBe('error')
  })
})

describe('功能界面节点参数(params)拼入打开地址', () => {
  const surface = (data: Record<string, unknown>, upstreamOutput?: Record<string, unknown>) =>
    createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      {
        data: { route: 'EduSchedule', ...data, ...(upstreamOutput ? { upstreamOutput } : {}) },
      },
    )

  it('支持 JSON 对象文本、对象本体与查询串,并保留原路径上已有的查询参数', () => {
    expect(canvasSurfaceUrlOf(surface({ params: '{"tab":"week","day":3 }' }))).toBe(
      '/edu/schedule?tab=week&day=3',
    )
    expect(canvasSurfaceUrlOf(surface({ params: { id: '123', flag: true } }))).toBe(
      '/edu/schedule?id=123&flag=true',
    )
    expect(canvasSurfaceUrlOf(surface({ params: 'id=123&tab=2' }))).toBe(
      '/edu/schedule?id=123&tab=2',
    )
    expect(
      canvasSurfaceUrlOf(
        createCanvasNode(
          CANVAS_SURFACE_NODE_TYPE,
          { x: 0, y: 0 },
          { data: { path: '/assets?tab=credits' } },
        ),
      ),
    ).toBe('/assets?tab=credits')
    const withParams = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      {
        data: { path: '/assets?tab=credits', params: 'tab=recharge&page=2' },
      },
    )
    expect(canvasSurfaceUrlOf(withParams)).toBe('/assets?tab=recharge&page=2')
  })

  it('普通说明文字不当参数;非安全站内路径或非功能界面节点返回 null', () => {
    expect(canvasSurfaceUrlOf(surface({ params: '这里写一些给用户看的说明' }))).toBe(
      '/edu/schedule',
    )
    expect(canvasSurfaceParamsRecord('just text')).toBeNull()
    expect(
      canvasSurfaceUrlOf(
        createCanvasNode(
          CANVAS_SURFACE_NODE_TYPE,
          { x: 0, y: 0 },
          { data: { path: '//evil.com/x' } },
        ),
      ),
    ).toBeNull()
    expect(canvasSurfaceUrlOf(createCanvasNode('text', { x: 0, y: 0 }))).toBeNull()
  })

  it('params 里的上游模板按节点 upstreamOutput 解析,缺失时占位符原样保留', () => {
    const withTemplate = surface(
      { params: '{"recordId":"{{upstream.output.results.0.nodeId}}"}' },
      {
        fromNodeId: 'src',
        fromTitle: '落节点',
        action: 'apply',
        ok: true,
        summary: '已执行 1 个画布操作',
        output: { action: 'apply', results: [{ op: 'add_node', nodeId: 'style-1' }] },
        at: '2026-12-27T10:00:00.000Z',
      },
    )
    expect(canvasSurfaceUrlOf(withTemplate)).toBe('/edu/schedule?recordId=style-1')

    const unresolved = surface({ params: '{"recordId":"{{upstream.output.results.0.nodeId}}"}' })
    expect(canvasSurfaceUrlOf(unresolved)).toBe(
      '/edu/schedule?recordId=%7B%7Bupstream.output.results.0.nodeId%7D%7D',
    )
  })
})
