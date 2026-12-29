// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  CanvasUpstreamTemplateError,
  addCanvasEdge,
  addCanvasNode,
  applyCanvasAiOperations,
  applyCanvasAiOperationsWithCapabilities,
  canvasContentContextOf,
  canvasNodeContextOf,
  canvasNodeRunLabelOf,
  canvasNodeSummaryOf,
  canvasPanelContextOf,
  canvasSiteCapabilityContextOf,
  canvasSiteCapabilityExecutionFromToolResult,
  canvasSiteCapabilityExecutionPreviewOf,
  canvasSurfaceContextOf,
  canvasSurfaceParamsRecord,
  canvasSurfaceUrlOf,
  canvasUpstreamInputsOf,
  canvasUpstreamOutputOf,
  createCanvasNode,
  createCanvasStore,
  createEmptyCanvasDocument,
  isCanvasRunnableNode,
  prepareCanvasSiteCapabilityInvocation,
  recordCanvasSiteCapabilityExecution,
  resolveCanvasNodeTemplates,
  resolveCanvasUpstreamTemplates,
  runCanvasActionNode,
  runCanvasContentNode,
  runCanvasNodeChain,
  runCanvasNodeChainWithCapabilities,
  runCanvasNodeContext,
  runCanvasSiteCapabilityNode,
  runCanvasStyleNode,
  runCanvasSurfaceNode,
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

  it('data.path 里的上游模板按 upstreamOutput 解析,解析后不是安全站内路径时返回 null', () => {
    const upstream = {
      fromNodeId: 'src',
      fromTitle: '上游',
      action: 'apply',
      ok: true,
      summary: '已执行 1 个画布操作',
      output: { classId: 'class-42', url: 'https://evil.example/x' },
      at: '2026-12-27T10:00:00.000Z',
    }
    const withTemplate = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { path: '/edu/schedule/{{upstream.output.classId}}', upstreamOutput: upstream } },
    )
    expect(canvasSurfaceUrlOf(withTemplate)).toBe('/edu/schedule/class-42')

    const unresolved = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { path: '/edu/schedule/{{upstream.output.classId}}' } },
    )
    expect(canvasSurfaceUrlOf(unresolved)).toBe('/edu/schedule/{{upstream.output.classId}}')

    const unsafe = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { path: '{{upstream.output.url}}', upstreamOutput: upstream } },
    )
    expect(canvasSurfaceUrlOf(unsafe)).toBeNull()
  })
})

describe('功能界面节点输出界面上下文', () => {
  it('canvasSurfaceContextOf 汇总标签/路由/打开地址/参数,全站页面标记 webOnly', () => {
    const schedule = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '课表', data: { route: 'EduSchedule', label: '课表', params: 'week=12' } },
    )
    expect(canvasSurfaceContextOf(schedule)).toEqual({
      kind: 'surface',
      label: '课表',
      route: 'EduSchedule',
      path: '/edu/schedule?week=12',
      params: { week: '12' },
      mobileOnly: false,
      webOnly: false,
    })

    const sitePage = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '公告管理', data: { path: '/admin/announcements', label: '公告管理' } },
    )
    expect(canvasSurfaceContextOf(sitePage)).toEqual({
      kind: 'surface',
      label: '公告管理',
      route: '',
      path: '/admin/announcements',
      params: null,
      mobileOnly: false,
      webOnly: true,
    })

    const unsafe = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { path: '//evil.example/x' } },
    )
    expect(canvasSurfaceContextOf(unsafe)).toBeNull()
    expect(canvasSurfaceContextOf(createCanvasNode('text', { x: 0, y: 0 }))).toBeNull()
  })

  it('运行功能界面节点:写回运行状态并把界面上下文推给下游,下游路径用 {{upstream.output.path}} 拼出打开地址', () => {
    const source = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '课表', data: { route: 'EduSchedule', label: '课表', params: 'week=12' } },
    )
    const downstream = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 420, y: 0 },
      { title: '下游界面', data: { path: '/edu/schedule/detail/{{upstream.output.params.week}}' } },
    )
    let document = createEmptyCanvasDocument('界面上下文画布')
    document = addCanvasNode(document, source)
    document = addCanvasNode(document, downstream)
    document = addCanvasEdge(document, source.id, downstream.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasSurfaceNode(document, source.id)
    expect(outcome.ok).toBe(true)
    expect(outcome.status).toBe('success')
    expect(outcome.summary).toContain('界面上下文：课表')
    expect(outcome.context?.path).toBe('/edu/schedule?week=12')

    const stored = outcome.document.nodes.find((node) => node.id === source.id)!
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runOutput).toMatchObject({
      kind: 'surface',
      label: '课表',
      path: '/edu/schedule?week=12',
      params: { week: '12' },
    })

    const target = outcome.document.nodes.find((node) => node.id === downstream.id)!
    expect(canvasUpstreamOutputOf(target)).toMatchObject({
      fromNodeId: source.id,
      action: 'surface',
      ok: true,
    })
    expect(canvasSurfaceUrlOf(target)).toBe('/edu/schedule/detail/12')
  })

  it('路径不可用时记录失败状态而不是抛错', () => {
    const broken = createCanvasNode(CANVAS_SURFACE_NODE_TYPE, { x: 0, y: 0 }, { data: {} })
    let document = createEmptyCanvasDocument('坏界面')
    document = addCanvasNode(document, broken)

    const outcome = runCanvasSurfaceNode(document, broken.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.status).toBe('error')
    expect(outcome.error).toContain('界面上下文不可用')
    const stored = outcome.document.nodes.find((node) => node.id === broken.id)!
    expect(stored.data.runStatus).toBe('error')
    expect(stored.data.runSummary).toContain('输出失败')
  })

  it('AI 的 run_node 也能运行功能界面节点并回传界面上下文', () => {
    const surface = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '公告管理', data: { path: '/admin/announcements', label: '公告管理' } },
    )
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, surface)

    const applied = applyCanvasAiOperations(document, [{ op: 'run_node', nodeId: surface.id }])
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: surface.id,
      action: 'surface',
      ok: true,
      context: { kind: 'surface', label: '公告管理', path: '/admin/announcements', webOnly: true },
    })
    const stored = applied.document.nodes.find((node) => node.id === surface.id)!
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runOutput).toMatchObject({ path: '/admin/announcements' })
  })
})

describe('画布样式节点输出样式上下文', () => {
  it('运行样式节点:写回运行状态并把样式上下文推给下游,下游界面参数用 {{upstream.output.preset}} 拼进打开地址', () => {
    const style = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '紧凑样式', data: { preset: 'compact' } },
    )
    const downstream = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '下游界面',
        data: { route: 'EduSchedule', label: '课表', params: 'theme={{upstream.output.preset}}' },
      },
    )
    let document = createEmptyCanvasDocument('样式上下文画布')
    document = addCanvasNode(document, style)
    document = addCanvasNode(document, downstream)
    document = addCanvasEdge(document, style.id, downstream.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasStyleNode(document, style.id)
    expect(outcome.ok).toBe(true)
    expect(outcome.summary).toBe('样式上下文：紧凑（圆角 4px · 点阵 16px）')
    expect(outcome.context).toMatchObject({
      kind: 'style',
      preset: 'compact',
      label: '紧凑',
      nodeRadius: 4,
      gridGap: 16,
    })
    const stored = outcome.document.nodes.find((node) => node.id === style.id)!
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runOutput).toMatchObject({ kind: 'style', preset: 'compact' })

    const target = outcome.document.nodes.find((node) => node.id === downstream.id)!
    expect(canvasUpstreamOutputOf(target)).toMatchObject({
      fromNodeId: style.id,
      action: 'style',
      ok: true,
    })
    expect(canvasSurfaceUrlOf(target)).toBe('/edu/schedule?theme=compact')
  })

  it('非样式节点运行抛错,专注样式摘要带上隐藏小地图', () => {
    const text = createCanvasNode('text', { x: 0, y: 0 })
    let document = addCanvasNode(createEmptyCanvasDocument(), text)
    expect(() => runCanvasStyleNode(document, text.id)).toThrow('不是画布样式节点')
    expect(() => runCanvasStyleNode(document, 'missing')).toThrow('节点不存在')

    const focus = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { preset: 'focus' } },
    )
    document = addCanvasNode(document, focus)
    const outcome = runCanvasStyleNode(document, focus.id)
    expect(outcome.summary).toBe('样式上下文：专注（圆角 6px · 点阵 24px · 隐藏小地图）')
    expect(outcome.context?.hideMiniMap).toBe(true)
  })

  it('AI 的 run_node 也能运行画布样式节点并回传样式上下文', () => {
    const style = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '宽松', data: { preset: 'spacious' } },
    )
    const document = addCanvasNode(createEmptyCanvasDocument(), style)
    const applied = applyCanvasAiOperations(document, [{ op: 'run_node', nodeId: style.id }])
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: style.id,
      action: 'style',
      ok: true,
      context: { kind: 'style', preset: 'spacious', label: '宽松', nodeRadius: 14 },
    })
    expect(applied.document.nodes.find((node) => node.id === style.id)!.data.runStatus).toBe(
      'success',
    )
  })
})

describe('运行节点链路:一键按上游→下游跑通三类能力节点', () => {
  const styleNode = (preset = 'compact') =>
    createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '画布样式', data: { preset } },
    )
  const surfaceNode = (title: string, data: Record<string, unknown> = {}) =>
    createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 320, y: 0 },
      { title, data: { route: 'EduSchedule', label: title, ...data } },
    )

  it('isCanvasRunnableNode 认三类能力节点与有内容的内容节点,空内容节点不可运行', () => {
    expect(isCanvasRunnableNode(styleNode())).toBe(true)
    expect(isCanvasRunnableNode(surfaceNode('课表'))).toBe(true)
    expect(isCanvasRunnableNode(createCanvasNode(CANVAS_ACTION_NODE_TYPE, { x: 0, y: 0 }))).toBe(
      true,
    )
    expect(isCanvasRunnableNode(createCanvasNode('text', { x: 0, y: 0 }))).toBe(false)
    expect(
      isCanvasRunnableNode(createCanvasNode('text', { x: 0, y: 0 }, { data: { text: '课表' } })),
    ).toBe(true)
    expect(isCanvasRunnableNode(createCanvasNode('image', { x: 0, y: 0 }))).toBe(false)
    expect(
      isCanvasRunnableNode(
        createCanvasNode('image', { x: 0, y: 0 }, { data: { url: '/uploads/a.png' } }),
      ),
    ).toBe(true)
    expect(isCanvasRunnableNode(null)).toBe(false)
  })

  it('只传下游界面节点作种子时会自动补全样式上游,先跑样式再跑界面并串出带主题的地址', () => {
    const style = styleNode()
    const downstream = surfaceNode('课表（按样式主题）', {
      params: 'theme={{upstream.output.preset}}',
    })
    let document = createEmptyCanvasDocument('链路画布')
    document = addCanvasNode(document, style)
    document = addCanvasNode(document, downstream)
    document = addCanvasEdge(document, style.id, downstream.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document, [downstream.id])
    expect(outcome.ok).toBe(true)
    expect(outcome.results.map((item) => item.nodeId)).toEqual([style.id, downstream.id])
    expect(outcome.results[0]).toMatchObject({
      nodeType: CANVAS_STYLE_NODE_TYPE,
      action: 'style',
      ok: true,
      summary: '样式上下文：紧凑（圆角 4px · 点阵 16px）',
    })
    expect(outcome.results[1]).toMatchObject({
      nodeType: CANVAS_SURFACE_NODE_TYPE,
      action: 'surface',
      ok: true,
      summary: '界面上下文：课表（按样式主题）（/edu/schedule?theme=compact）',
    })
    const storedStyle = outcome.document.nodes.find((node) => node.id === style.id)!
    expect(storedStyle.data.runStatus).toBe('success')
    const storedDownstream = outcome.document.nodes.find((node) => node.id === downstream.id)!
    expect(storedDownstream.data.upstreamOutput).toMatchObject({
      fromNodeId: style.id,
      action: 'style',
      ok: true,
    })
    expect(canvasSurfaceUrlOf(storedDownstream)).toBe('/edu/schedule?theme=compact')
  })

  it('不传种子时按连线拓扑排序运行全部可运行节点,不受文档节点顺序影响', () => {
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '能力检索', data: { action: 'capabilities', args: '{"query":"课表","limit":5}' } },
    )
    const creator = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 360, y: 0 },
      {
        title: '落界面节点',
        data: {
          action: 'apply',
          args: JSON.stringify({
            operations: [{ op: 'add_node', capability: '{{upstream.output.capabilities.0.id}}' }],
          }),
        },
      },
    )
    // 故意把下游节点先放进文档,验证运行顺序由连线拓扑决定
    let document = createEmptyCanvasDocument('拓扑链路')
    document = addCanvasNode(document, creator)
    document = addCanvasNode(document, search)
    document = addCanvasEdge(document, search.id, creator.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document)
    expect(outcome.ok).toBe(true)
    expect(outcome.results.map((item) => item.nodeId)).toEqual([search.id, creator.id])
    expect(outcome.results[1]?.summary).toContain('已执行 1 个画布操作')
    expect(outcome.document.nodes.some((node) => node.type === CANVAS_SURFACE_NODE_TYPE)).toBe(true)
  })

  it('种子都不是可运行节点时抛中文错误;环形连线每个节点只跑一次且单个失败不中断后续', () => {
    const text = createCanvasNode('text', { x: 0, y: 0 })
    const onlyText = addCanvasNode(createEmptyCanvasDocument(), text)
    expect(() => runCanvasNodeChain(onlyText)).toThrow(/没有可运行的节点/)
    expect(() => runCanvasNodeChain(onlyText, [text.id])).toThrow(/没有可运行的节点/)

    const broken = surfaceNode('坏界面', { path: '//evil.example/x' })
    const good = surfaceNode('课表')
    let document = createEmptyCanvasDocument('环形链路')
    document = addCanvasNode(document, broken)
    document = addCanvasNode(document, good)
    document = addCanvasEdge(document, broken.id, good.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    document = addCanvasEdge(document, good.id, broken.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document)
    expect(outcome.ok).toBe(false)
    expect(outcome.results).toHaveLength(2)
    expect(outcome.results.filter((item) => item.nodeId === broken.id)).toHaveLength(1)
    expect(outcome.results.find((item) => item.nodeId === broken.id)).toMatchObject({
      ok: false,
      status: 'error',
      action: 'surface',
    })
    expect(outcome.results.find((item) => item.nodeId === good.id)).toMatchObject({
      ok: true,
      action: 'surface',
    })
  })

  it('store.runNodeChain 一次链路只产生一条撤销记录,CAS 返回结果可整体撤销', () => {
    const style = styleNode()
    const surface = surfaceNode('课表')
    let document = createEmptyCanvasDocument('store 链路')
    document = addCanvasNode(document, style)
    document = addCanvasNode(document, surface)
    document = addCanvasEdge(document, style.id, surface.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    const store = createCanvasStore(document)

    const outcome = store.runNodeChain([surface.id])
    expect(outcome.ok).toBe(true)
    expect(store.getState().doc.nodes.find((node) => node.id === style.id)!.data.runStatus).toBe(
      'success',
    )
    expect(
      store.getState().doc.nodes.find((node) => node.id === surface.id)!.data.upstreamOutput,
    ).toMatchObject({ action: 'style' })

    store.undo()
    expect(store.getState().doc.nodes.find((node) => node.id === style.id)!.data.runStatus).toBe(
      undefined,
    )
    expect(
      store.getState().doc.nodes.find((node) => node.id === surface.id)!.data.runOutput,
    ).toBeUndefined()
  })

  it('AI 的 run_nodes 支持 nodeIds 补全上游、all:true 跑全部,并拒绝空参数', () => {
    const style = styleNode()
    const surface = surfaceNode('课表', { params: 'theme={{upstream.output.preset}}' })
    let document = createEmptyCanvasDocument('AI 链路')
    document = addCanvasNode(document, style)
    document = addCanvasNode(document, surface)
    document = addCanvasEdge(document, style.id, surface.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const applied = applyCanvasAiOperations(document, [{ op: 'run_nodes', nodeIds: [surface.id] }])
    expect(applied.results[0]).toMatchObject({
      op: 'run_nodes',
      ok: true,
      ran: 2,
      succeeded: 2,
      failed: 0,
    })
    expect(
      ((applied.results[0] as Record<string, unknown>).results as Array<{ nodeId: string }>).map(
        (item) => item.nodeId,
      ),
    ).toEqual([style.id, surface.id])
    expect(
      applied.document.nodes.find((node) => node.id === surface.id)!.data.upstreamOutput,
    ).toMatchObject({ action: 'style' })

    const all = applyCanvasAiOperations(document, [{ op: 'run_nodes', all: true }])
    expect(all.results[0]).toMatchObject({ ran: 2, succeeded: 2, failed: 0 })

    expect(() => applyCanvasAiOperations(document, [{ op: 'run_nodes' }])).toThrow(
      /需要 nodeIds（可运行节点 ID 数组）或 all:true/,
    )
  })
})

describe('内容节点上下文互通:文本/脚本/图片/视频/音频/文件作为上游', () => {
  it('文本节点输出文本上下文,写回 run* 并推给下游;空文本落失败状态', () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { title: '文案', data: { text: '  课表  ' } },
    )
    const downstream = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 320, y: 0 },
      { title: '下游', data: { action: 'capabilities', args: '{}' } },
    )
    let document = createEmptyCanvasDocument('文本互通')
    document = addCanvasNode(document, text)
    document = addCanvasNode(document, downstream)
    document = addCanvasEdge(document, text.id, downstream.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasContentNode(document, text.id)
    expect(outcome.ok).toBe(true)
    expect(outcome.context).toEqual({ kind: 'text', title: '文案', text: '  课表  ', chars: 6 })
    expect(outcome.summary).toBe('文本上下文：课表')
    const stored = outcome.document.nodes.find((node) => node.id === text.id)!
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runOutput).toMatchObject({ kind: 'text', text: '  课表  ' })
    const storedDownstream = outcome.document.nodes.find((node) => node.id === downstream.id)!
    expect(storedDownstream.data.upstreamOutput).toMatchObject({
      fromNodeId: text.id,
      action: 'text',
      ok: true,
      output: { kind: 'text', text: '  课表  ' },
    })

    const empty = createCanvasNode('text', { x: 0, y: 0 })
    const emptyDoc = addCanvasNode(createEmptyCanvasDocument(), empty)
    const emptyOutcome = runCanvasContentNode(emptyDoc, empty.id)
    expect(emptyOutcome.ok).toBe(false)
    expect(emptyOutcome.summary).toContain('文本内容为空')
    expect(emptyOutcome.document.nodes[0]!.data.runStatus).toBe('error')

    const style = createCanvasNode(CANVAS_STYLE_NODE_TYPE, { x: 0, y: 0 })
    const styleDoc = addCanvasNode(createEmptyCanvasDocument(), style)
    expect(() => runCanvasContentNode(styleDoc, style.id)).toThrow(/不是内容节点/)
  })

  it('文本上游自动补全进链路,下游功能调用与功能界面模板都能引用 upstream.output.text', () => {
    const keyword = createCanvasNode('text', { x: 0, y: 0 }, { data: { text: '课表' } })
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '能力检索',
        data: { action: 'capabilities', args: '{"query":"{{upstream.output.text}}"}' },
      },
    )
    let doc = createEmptyCanvasDocument('文本驱动功能调用')
    doc = addCanvasNode(doc, keyword)
    doc = addCanvasNode(doc, search)
    doc = addCanvasEdge(doc, keyword.id, search.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const chain = runCanvasNodeChain(doc, [search.id])
    expect(chain.ok).toBe(true)
    expect(chain.results.map((item) => item.nodeId)).toEqual([keyword.id, search.id])
    expect(chain.results[0]).toMatchObject({
      nodeType: 'text',
      action: 'text',
      ok: true,
      summary: '文本上下文：课表',
      context: { kind: 'text', text: '课表' },
    })
    expect(chain.results[1]).toMatchObject({
      ok: true,
      action: 'capabilities',
      summary: '能力检索完成：找到 2 项（课表）',
    })

    const week = createCanvasNode('text', { x: 0, y: 0 }, { data: { text: '12' } })
    const surface = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '课表（按周次）',
        data: {
          route: 'EduSchedule',
          label: '课表（按周次）',
          params: 'week={{upstream.output.text}}',
        },
      },
    )
    let surfaceDoc = createEmptyCanvasDocument('文本驱动功能界面')
    surfaceDoc = addCanvasNode(surfaceDoc, week)
    surfaceDoc = addCanvasNode(surfaceDoc, surface)
    surfaceDoc = addCanvasEdge(surfaceDoc, week.id, surface.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    const surfaceChain = runCanvasNodeChain(surfaceDoc, [surface.id])
    expect(surfaceChain.ok).toBe(true)
    expect(surfaceChain.results.map((item) => item.nodeId)).toEqual([week.id, surface.id])
    const storedSurface = surfaceChain.document.nodes.find((node) => node.id === surface.id)!
    expect(canvasSurfaceUrlOf(storedSurface)).toBe('/edu/schedule?week=12')
  })

  it('脚本/图片/视频/音频/文件节点输出各自上下文;空素材给出中文失败原因', () => {
    const script = createCanvasNode(
      'script',
      { x: 0, y: 0 },
      { title: '分镜', data: { text: '第一场 夜雨' } },
    )
    const scriptOutcome = runCanvasContentNode(
      addCanvasNode(createEmptyCanvasDocument(), script),
      script.id,
    )
    expect(scriptOutcome.context).toMatchObject({
      kind: 'script',
      title: '分镜',
      text: '第一场 夜雨',
      chars: 6,
    })
    expect(scriptOutcome.summary).toBe('脚本上下文：第一场 夜雨')

    const image = createCanvasNode(
      'image',
      { x: 0, y: 0 },
      { title: '参考图', data: { url: '/uploads/cat.png', prompt: '一只猫' } },
    )
    expect(canvasContentContextOf(image)).toEqual({
      kind: 'image',
      title: '参考图',
      url: '/uploads/cat.png',
      prompt: '一只猫',
    })
    const imageOutcome = runCanvasContentNode(
      addCanvasNode(createEmptyCanvasDocument(), image),
      image.id,
    )
    expect(imageOutcome.summary).toBe('图片上下文：一只猫')

    for (const type of ['video', 'audio'] as const) {
      const media = createCanvasNode(
        type,
        { x: 0, y: 0 },
        { title: '素材', data: { url: `/uploads/demo.${type === 'video' ? 'mp4' : 'mp3'}` } },
      )
      const mediaOutcome = runCanvasContentNode(
        addCanvasNode(createEmptyCanvasDocument(), media),
        media.id,
      )
      expect(mediaOutcome.ok).toBe(true)
      expect(mediaOutcome.context).toMatchObject({ kind: type, url: media.data.url })
      expect(mediaOutcome.summary).toContain(`${type === 'video' ? '视频' : '音频'}上下文：`)
    }

    const file = createCanvasNode(
      CANVAS_FILE_NODE_TYPE,
      { x: 0, y: 0 },
      {
        title: '年度报告',
        data: {
          url: '/uploads/report.pdf',
          filename: '年度报告.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      },
    )
    const fileOutcome = runCanvasContentNode(
      addCanvasNode(createEmptyCanvasDocument(), file),
      file.id,
    )
    expect(fileOutcome.context).toMatchObject({
      kind: 'file',
      title: '年度报告',
      url: '/uploads/report.pdf',
      filename: '年度报告.pdf',
      mimeType: 'application/pdf',
      size: 2048,
    })
    expect(fileOutcome.summary).toBe('文件上下文：年度报告.pdf')

    const emptyFile = createCanvasNode(CANVAS_FILE_NODE_TYPE, { x: 0, y: 0 })
    const emptyFileOutcome = runCanvasContentNode(
      addCanvasNode(createEmptyCanvasDocument(), emptyFile),
      emptyFile.id,
    )
    expect(emptyFileOutcome.ok).toBe(false)
    expect(emptyFileOutcome.summary).toContain('文件还没有地址')

    const emptyImage = createCanvasNode('image', { x: 0, y: 0 })
    const emptyImageOutcome = runCanvasContentNode(
      addCanvasNode(createEmptyCanvasDocument(), emptyImage),
      emptyImage.id,
    )
    expect(emptyImageOutcome.ok).toBe(false)
    expect(emptyImageOutcome.summary).toContain('图片还没有地址')
  })

  it('store.runContentNode 一次输出可整体撤销;AI run_node/run_nodes 支持内容节点且跳过空内容节点', () => {
    const text = createCanvasNode('text', { x: 0, y: 0 }, { data: { text: '课表' } })
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '能力检索',
        data: { action: 'capabilities', args: '{"query":"{{upstream.output.text}}"}' },
      },
    )
    const emptyImage = createCanvasNode('image', { x: 640, y: 0 })
    let doc = createEmptyCanvasDocument('AI 文本链路')
    doc = addCanvasNode(doc, text)
    doc = addCanvasNode(doc, search)
    doc = addCanvasNode(doc, emptyImage)
    doc = addCanvasEdge(doc, text.id, search.id, { sourcePort: 'out', targetPort: 'in' }).document

    const store = createCanvasStore(doc)
    const contentOutcome = store.runContentNode(text.id)
    expect(contentOutcome.ok).toBe(true)
    expect(store.getState().doc.nodes.find((node) => node.id === text.id)!.data.runStatus).toBe(
      'success',
    )
    expect(
      store.getState().doc.nodes.find((node) => node.id === search.id)!.data.upstreamOutput,
    ).toMatchObject({ action: 'text' })
    store.undo()
    expect(
      store.getState().doc.nodes.find((node) => node.id === search.id)!.data.upstreamOutput,
    ).toBeUndefined()

    const applied = applyCanvasAiOperations(doc, [{ op: 'run_node', nodeId: text.id }])
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: text.id,
      action: 'text',
      ok: true,
      context: { kind: 'text', text: '课表' },
    })

    const chain = applyCanvasAiOperations(doc, [{ op: 'run_nodes', nodeIds: [search.id] }])
    expect(chain.results[0]).toMatchObject({
      op: 'run_nodes',
      ok: true,
      ran: 2,
      succeeded: 2,
      failed: 0,
    })
    const all = applyCanvasAiOperations(doc, [{ op: 'run_nodes', all: true }])
    expect(all.results[0]).toMatchObject({
      op: 'run_nodes',
      ok: true,
      ran: 2,
      succeeded: 2,
      failed: 0,
    })
    expect(all.document.nodes.find((node) => node.id === search.id)!.data.runSummary).toBe(
      '能力检索完成：找到 2 项（课表）',
    )
  })
})

describe('多路上游分端口与合并汇聚', () => {
  it('把两路上游按入口端口 a/b 分别保存,合并且下游用 {{upstream.output.value.a.text}} 串起链路', () => {
    const textA = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text-a', title: '文本 A', data: { text: '课表' } },
    )
    const textB = createCanvasNode(
      'text',
      { x: 0, y: 160 },
      { id: 'node-text-b', title: '文本 B', data: { text: '作业' } },
    )
    const merge = createCanvasNode(
      'control:merge',
      { x: 360, y: 60 },
      { id: 'node-merge', title: '合并汇聚', data: { strategy: 'merge' } },
    )
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 720, y: 60 },
      {
        id: 'node-search',
        title: '能力检索',
        data: {
          action: 'capabilities',
          args: '{"query":"{{upstream.output.value.a.text}}","limit":3}',
        },
      },
    )
    let document = createEmptyCanvasDocument('多路互通')
    for (const node of [textA, textB, merge, search]) {
      document = addCanvasNode(document, node)
    }
    document = addCanvasEdge(document, textA.id, merge.id, {
      sourcePort: 'out',
      targetPort: 'a',
    }).document
    document = addCanvasEdge(document, textB.id, merge.id, {
      sourcePort: 'out',
      targetPort: 'b',
    }).document
    document = addCanvasEdge(document, merge.id, search.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document, [search.id])
    expect(outcome.ok).toBe(true)
    expect(outcome.results.map((item) => item.nodeId)).toEqual([
      textA.id,
      textB.id,
      merge.id,
      search.id,
    ])

    const mergedNode = outcome.document.nodes.find((node) => node.id === merge.id)!
    expect(mergedNode.data.runSummary).toBe('节点上下文：合并汇聚（合并为对象 · 2 路上游）')
    const mergeContext = canvasNodeContextOf(mergedNode)
    expect(mergeContext).toMatchObject({
      kind: 'node',
      nodeType: 'control:merge',
      strategy: 'merge',
      inputCount: 2,
    })
    if (mergeContext?.kind !== 'node') throw new Error('merge context unavailable')
    expect(mergeContext.value).toMatchObject({
      a: { kind: 'text', text: '课表' },
      b: { kind: 'text', text: '作业' },
    })
    const inputs = canvasUpstreamInputsOf(mergedNode)
    expect(inputs.a).toMatchObject({ fromNodeId: textA.id, ok: true })
    expect(inputs.b).toMatchObject({ fromNodeId: textB.id, ok: true })
    expect(['a', 'b'].every((port) => port in inputs)).toBe(true)
    expect(inputs.a?.output).toMatchObject({ kind: 'text', text: '课表' })
    expect(inputs.b?.output).toMatchObject({ kind: 'text', text: '作业' })

    const searchNode = outcome.document.nodes.find((node) => node.id === search.id)!
    expect(searchNode.data.runSummary).toBe('能力检索完成：找到 2 项（课表）')
    expect(
      resolveCanvasNodeTemplates('{{inputs.a.output.text}} + {{inputs.b.output.text}}', mergedNode),
    ).toBe('课表 + 作业')
  })

  it('缺少指定入口上游时给出中文错误;多个上游会互相保留不覆盖', () => {
    const merge = createCanvasNode('control:merge', { x: 0, y: 0 })
    expect(() => resolveCanvasNodeTemplates('{{inputs.b.output.text}}', merge)).toThrow(
      /输入端口「b」还没有上游输入/,
    )
    expect(resolveCanvasNodeTemplates('{{inputs.b.output.text}}', merge, { missing: 'keep' })).toBe(
      '{{inputs.b.output.text}}',
    )
  })
})

describe('通用工作节点与 AI 面板节点输出上下文', () => {
  it('文本 → 文档(配置字段引用 {{inputs.in.output.text}}) → 能力检索 全链路串通', () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text', title: '文本', data: { text: '课表' } },
    )
    const docNode = createCanvasNode(
      'document:doc',
      { x: 320, y: 0 },
      {
        id: 'node-doc',
        title: '文档模板',
        data: { content: '{{inputs.in.output.text}}' },
      },
    )
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 680, y: 0 },
      {
        id: 'node-search',
        title: '能力检索',
        data: {
          action: 'capabilities',
          args: '{"query":"{{upstream.output.fields.content}}","limit":3}',
        },
      },
    )
    let document = createEmptyCanvasDocument('通用节点链路')
    for (const node of [text, docNode, search]) document = addCanvasNode(document, node)
    document = addCanvasEdge(document, text.id, docNode.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    document = addCanvasEdge(document, docNode.id, search.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document, [search.id])
    expect(outcome.ok).toBe(true)
    const storedDoc = outcome.document.nodes.find((node) => node.id === docNode.id)!
    expect(storedDoc.data.runSummary).toBe('节点上下文：文档（文档内容：课表）')
    expect(storedDoc.data.runOutput).toMatchObject({
      kind: 'node',
      nodeType: 'document:doc',
      fields: { content: '课表' },
      inputCount: 1,
    })
    const storedSearch = outcome.document.nodes.find((node) => node.id === search.id)!
    expect(storedSearch.data.runSummary).toBe('能力检索完成：找到 2 项（课表）')
  })

  it('空工作节点落失败状态并提示先填配置或连上游;缺上游模板给中文原因', () => {
    const emptySpec = createCanvasNode('context:spec', { x: 0, y: 0 })
    const emptyOutcome = runCanvasNodeContext(
      addCanvasNode(createEmptyCanvasDocument('空节点'), emptySpec),
      emptySpec.id,
    )
    expect(emptyOutcome.ok).toBe(false)
    expect(emptyOutcome.error).toContain('还没有可输出的内容')
    expect(emptyOutcome.document.nodes[0]!.data.runStatus).toBe('error')

    const templated = createCanvasNode(
      'document:doc',
      { x: 0, y: 0 },
      { data: { content: '{{inputs.in.output.text}}' } },
    )
    const applied = applyCanvasAiOperations(
      addCanvasNode(createEmptyCanvasDocument('缺上游'), templated),
      [{ op: 'run_node', nodeId: templated.id }],
    )
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: templated.id,
      ok: false,
    })
    expect(String(applied.results[0]!.error)).toContain('输入端口「in」还没有上游输入')
  })

  it('AI 面板节点输出面板上下文,可继续传给下游并支持 run_node', () => {
    const panel = createCanvasNode(
      'ai-panel:tasks',
      { x: 0, y: 0 },
      { id: 'node-panel', title: '任务面板' },
    )
    expect(canvasPanelContextOf(panel)).toMatchObject({
      kind: 'panel',
      tab: 'tasks',
      label: '任务',
    })
    const applied = applyCanvasAiOperations(
      addCanvasNode(createEmptyCanvasDocument('面板互通'), panel),
      [{ op: 'run_node', nodeId: panel.id }],
    )
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: panel.id,
      action: 'ai-panel:tasks',
      ok: true,
      summary: '面板上下文：任务（tasks）',
    })
    expect(applied.document.nodes[0]!.data.runStatus).toBe('success')
  })
})

describe('全站能力节点(site:capability)接入画布', () => {
  it('文本 → 全站能力节点:参数模板解析并输出目录元信息,下游可消费 agentTool/uiHref', () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text', title: '需求', data: { text: '开学通知' } },
    )
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 320, y: 0 },
      {
        id: 'node-site',
        title: 'AI 出稿能力',
        data: {
          capability: 'content.generate',
          args: '{"brief":"{{upstream.output.text}}","platform":"小红书"}',
        },
      },
    )
    const consumer = createCanvasNode(
      'document:doc',
      { x: 680, y: 0 },
      {
        id: 'node-consumer',
        title: '下游消费',
        data: {
          content:
            '工具={{upstream.output.siteCapability.agentTool}} 页面={{upstream.output.siteCapability.uiHref}} 状态={{upstream.output.siteCapability.statusLabel}} 可调用={{upstream.output.siteCapability.invocation.callable}} 就绪={{upstream.output.siteCapability.invocation.state}}',
        },
      },
    )
    let document = createEmptyCanvasDocument('全站能力链路')
    for (const node of [text, siteNode, consumer]) document = addCanvasNode(document, node)
    document = addCanvasEdge(document, text.id, siteNode.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    document = addCanvasEdge(document, siteNode.id, consumer.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document, [consumer.id])
    expect(outcome.ok).toBe(true)
    const storedSite = outcome.document.nodes.find((node) => node.id === siteNode.id)!
    expect(storedSite.data.runStatus).toBe('success')
    expect(storedSite.data.runSummary).toBe(
      '能力上下文：AI 出稿（Agent 可调用 · generate_content · 参数就绪）',
    )
    expect(storedSite.data.runOutput).toMatchObject({
      kind: 'node',
      nodeType: CANVAS_SITE_CAPABILITY_NODE_TYPE,
      fields: {
        capability: 'content.generate',
        args: '{"brief":"开学通知","platform":"小红书"}',
      },
      siteCapability: {
        id: 'content.generate',
        title: 'AI 出稿',
        domain: 'content',
        domainLabel: '内容',
        status: 'agent-ready',
        statusLabel: 'Agent 可调用',
        agentTool: 'generate_content',
        uiHref: '/ai-generation',
        inputFields: [
          'brief',
          'platform',
          'tone',
          'min_chars',
          'max_chars',
          'title_chars',
          'hashtag_count',
        ],
        requiredFields: ['brief'],
        args: { brief: '开学通知', platform: '小红书' },
        invocation: {
          callable: true,
          state: 'ready',
          reason: '调用参数已就绪',
          tool: 'generate_content',
          uiHref: '/ai-generation',
          args: { brief: '开学通知', platform: '小红书' },
          missingRequiredFields: [],
          invalidFields: [],
          unknownFields: [],
        },
      },
    })
    const storedConsumer = outcome.document.nodes.find((node) => node.id === consumer.id)!
    expect(storedConsumer.data.runOutput).toMatchObject({
      kind: 'node',
      fields: {
        content:
          '工具=generate_content 页面=/ai-generation 状态=Agent 可调用 可调用=true 就绪=ready',
      },
    })
  })

  it('AI apply 可直接用 capability=site:<id> 落节点并运行;缺参能力如实标注就绪度', () => {
    const document = createEmptyCanvasDocument('全站能力落节点')
    const added = applyCanvasAiOperations(document, [
      { op: 'add_node', capability: 'site:content.rewrite', x: 0, y: 0 },
      { op: 'add_node', capability: 'site:knowledge.export', x: 360, y: 0 },
    ])
    expect(added.document.nodes.map((node) => node.type)).toEqual([
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
    ])
    expect(added.document.nodes[0]!.data).toMatchObject({
      capability: 'content.rewrite',
      args: '{}',
    })
    const rewriteRun = applyCanvasAiOperations(added.document, [
      { op: 'run_node', nodeId: added.document.nodes[0]!.id },
      { op: 'run_node', nodeId: added.document.nodes[1]!.id },
    ])
    expect(rewriteRun.results[0]).toMatchObject({ ok: true })
    expect(String(rewriteRun.results[0]!.summary)).toContain('缺少必填参数：source、platform')
    const storedRewrite = rewriteRun.document.nodes[0]!
    expect(storedRewrite.data.runOutput).toMatchObject({
      siteCapability: {
        id: 'content.rewrite',
        status: 'agent-ready',
        statusLabel: 'Agent 可调用',
        agentTool: 'rewrite_content',
        invocation: {
          callable: false,
          state: 'missing-args',
          missingRequiredFields: ['source', 'platform'],
        },
      },
    })
    const storedExport = rewriteRun.document.nodes[1]!
    expect(storedExport.data.runOutput).toMatchObject({
      siteCapability: {
        id: 'knowledge.export',
        status: 'agent-ready',
        statusLabel: 'Agent 可调用',
        agentTool: 'export_knowledge',
        uiHref: '/knowledge-base',
        invocation: {
          callable: false,
          state: 'missing-args',
          missingRequiredFields: ['format'],
        },
      },
    })
  })

  it('全站能力节点缺少必填参数时摘要明确提示,下游可读 invocation.callable 与原因', () => {
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      {
        id: 'node-site-missing',
        title: 'AI 出稿能力',
        data: { capability: 'content.generate', args: '{"platform":"小红书"}' },
      },
    )
    const consumer = createCanvasNode(
      'document:doc',
      { x: 360, y: 0 },
      {
        id: 'node-consumer-missing',
        title: '下游消费',
        data: {
          content:
            '可调用={{upstream.output.siteCapability.invocation.callable}} 原因={{upstream.output.siteCapability.invocation.reason}}',
        },
      },
    )
    let document = createEmptyCanvasDocument('全站能力缺参')
    for (const node of [siteNode, consumer]) document = addCanvasNode(document, node)
    document = addCanvasEdge(document, siteNode.id, consumer.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasNodeChain(document, [consumer.id])
    expect(outcome.ok).toBe(true)
    const storedSite = outcome.document.nodes.find((node) => node.id === siteNode.id)!
    expect(storedSite.data.runStatus).toBe('success')
    expect(storedSite.data.runSummary).toBe(
      '能力上下文：AI 出稿（Agent 可调用 · generate_content · 缺少必填参数：brief）',
    )
    expect(storedSite.data.runOutput).toMatchObject({
      siteCapability: {
        invocation: {
          callable: false,
          state: 'missing-args',
          missingRequiredFields: ['brief'],
          invalidFields: [],
        },
      },
    })
    const storedConsumer = outcome.document.nodes.find((node) => node.id === consumer.id)!
    expect(storedConsumer.data.runOutput).toMatchObject({
      kind: 'node',
      fields: { content: '可调用=false 原因=缺少必填参数：brief' },
    })
  })

  it('全站能力执行结果归一化、单行摘要与参数匹配失效', () => {
    const execution = canvasSiteCapabilityExecutionFromToolResult(
      'get_publish_acceptance',
      {},
      { ok: true, count: 3, platforms: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
      '2026-12-28T04:00:00.000Z',
    )
    expect(execution).toMatchObject({
      ok: true,
      status: 'success',
      tool: 'get_publish_acceptance',
      args: {},
      error: '',
    })
    expect(canvasSiteCapabilityExecutionPreviewOf(execution)).toBe('3 条')
    const withSummary = canvasSiteCapabilityExecutionFromToolResult(
      'get_publish_acceptance',
      {},
      { ok: true, summary: '平台能力验收完成' },
    )
    expect(canvasSiteCapabilityExecutionPreviewOf(withSummary)).toBe('平台能力验收完成')
    const wrappedHealth = canvasSiteCapabilityExecutionFromToolResult(
      'check_account_health',
      {},
      {
        tool: 'check_account_health',
        ok: true,
        data: {
          tool: 'check_account_health',
          ok: true,
          checked: 2,
          valid: [101],
          invalid: [202],
          hint: '发现掉线账号时，到账号池重新扫码',
        },
      },
    )
    expect(canvasSiteCapabilityExecutionPreviewOf(wrappedHealth)).toBe('有效 1 · 掉线 1')
    const wrappedTitles = canvasSiteCapabilityExecutionFromToolResult(
      'generate_titles',
      {},
      { tool: 'generate_titles', ok: true, data: ['标题一', '标题二'] },
    )
    expect(canvasSiteCapabilityExecutionPreviewOf(wrappedTitles)).toBe('2 条')
    const wrappedRaw = canvasSiteCapabilityExecutionFromToolResult(
      'get_publish_task',
      {},
      { tool: 'get_publish_task', ok: true, data: { custom: '字段' } },
    )
    expect(canvasSiteCapabilityExecutionPreviewOf(wrappedRaw)).toBe('{"custom":"字段"}')

    const failed = canvasSiteCapabilityExecutionFromToolResult(
      'get_publish_acceptance',
      {},
      { ok: false, error: '发布库不可用' },
    )
    expect(failed).toMatchObject({ ok: false, status: 'error', error: '发布库不可用' })

    const matched = canvasSiteCapabilityContextOf('publish.platforms', '{}', execution)
    expect(matched?.execution).toEqual(execution)
    const stale = canvasSiteCapabilityContextOf(
      'publish.platforms',
      '{"platform":"douyin"}',
      execution,
    )
    expect(stale?.execution).toBeUndefined()
  })

  it('prepare + record:解析上游模板后的参数就绪才可调用,执行结果写回上下文并进入摘要', () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text', data: { text: '开学通知' } },
    )
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 320, y: 0 },
      {
        id: 'node-site',
        title: 'AI 出稿能力',
        data: {
          capability: 'content.generate',
          args: '{"brief":"{{upstream.output.text}}","platform":"小红书"}',
        },
      },
    )
    let document = createEmptyCanvasDocument('能力调用准备')
    document = addCanvasNode(document, text)
    document = addCanvasNode(document, siteNode)
    document = addCanvasEdge(document, text.id, siteNode.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const prepared = runCanvasNodeChain(document, [siteNode.id]).document
    const plan = prepareCanvasSiteCapabilityInvocation(prepared, siteNode.id)
    expect(plan).toMatchObject({
      ok: true,
      capabilityId: 'content.generate',
      tool: 'generate_content',
      args: { brief: '开学通知', platform: '小红书' },
    })
    expect(canvasNodeRunLabelOf(siteNode)).toBe('调用能力')

    const missing = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 640, y: 0 },
      { id: 'node-missing', data: { capability: 'content.generate', args: '{}' } },
    )
    const missingPlan = prepareCanvasSiteCapabilityInvocation(
      addCanvasNode(createEmptyCanvasDocument(), missing),
      missing.id,
    )
    expect(missingPlan.ok).toBe(false)
    expect(missingPlan.reason).toContain('brief')
    expect(canvasNodeRunLabelOf(missing)).toBe('输出能力上下文')

    const execution = canvasSiteCapabilityExecutionFromToolResult(
      'generate_content',
      { brief: '开学通知', platform: '小红书' },
      { ok: true, count: 2, summary: '平台能力验收' },
      '2026-12-28T04:10:00.000Z',
    )
    const recorded = recordCanvasSiteCapabilityExecution(prepared, siteNode.id, execution)
    expect(recorded.ok).toBe(true)
    expect(recorded.summary).toContain('能力调用成功：AI 出稿（generate_content')
    const stored = recorded.document.nodes.find((node) => node.id === siteNode.id)!
    expect(stored.data.capabilityExecution).toEqual(execution)
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runOutput).toMatchObject({
      siteCapability: { execution: { ok: true, status: 'success', tool: 'generate_content' } },
    })
    expect(
      canvasSiteCapabilityContextOf(
        'content.generate',
        '{"brief":"开学通知","platform":"小红书"}',
        execution,
      )?.execution,
    ).toEqual(execution)
    expect(
      canvasSiteCapabilityContextOf(
        'content.generate',
        '{"brief":"改过的需求","platform":"小红书"}',
        execution,
      )?.execution,
    ).toBeUndefined()
  })

  it('runCanvasSiteCapabilityNode 真实调用工具;抛错与未就绪分别落失败/回退上下文', async () => {
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      { id: 'node-platforms', data: { capability: 'publish.platforms', args: '{}' } },
    )
    const baseDoc = addCanvasNode(createEmptyCanvasDocument(), siteNode)
    const calls: Array<{ tool: string; args: Record<string, unknown> }> = []
    const success = await runCanvasSiteCapabilityNode(baseDoc, siteNode.id, async (tool, args) => {
      calls.push({ tool, args })
      return { ok: true, count: 2, summary: '平台能力验收' }
    })
    expect(calls).toEqual([{ tool: 'get_publish_acceptance', args: {} }])
    expect(success.ok).toBe(true)
    expect(success.execution).toMatchObject({ ok: true, tool: 'get_publish_acceptance' })
    expect(success.summary).toContain('能力调用成功：平台能力清单')
    expect(success.document.nodes[0]!.data.runSummary).toBe(success.summary)

    const failure = await runCanvasSiteCapabilityNode(baseDoc, siteNode.id, async () => {
      throw new Error('网络不可用')
    })
    expect(failure.ok).toBe(false)
    expect(failure.status).toBe('error')
    expect(failure.execution).toMatchObject({ ok: false, status: 'error', error: '网络不可用' })
    expect(failure.summary).toContain(
      '能力调用失败：平台能力清单（get_publish_acceptance · 网络不可用）',
    )
    expect(failure.document.nodes[0]!.data.runStatus).toBe('error')
    expect(failure.document.nodes[0]!.data.runError).toBe('网络不可用')

    const missing = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      { id: 'node-missing', data: { capability: 'content.generate', args: '{}' } },
    )
    const missingDoc = addCanvasNode(createEmptyCanvasDocument(), missing)
    let called = false
    const fallback = await runCanvasSiteCapabilityNode(missingDoc, missing.id, async () => {
      called = true
      return { ok: true }
    })
    expect(called).toBe(false)
    expect(fallback.ok).toBe(true)
    expect(fallback.execution).toBeUndefined()
    expect(fallback.summary).toContain('能力上下文：AI 出稿')
  })

  it('runCanvasNodeChainWithCapabilities:上游→能力→下游按拓扑执行,执行结果可被下游模板消费', async () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text', data: { text: '开学通知' } },
    )
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 320, y: 0 },
      {
        id: 'node-site',
        title: 'AI 出稿能力',
        data: {
          capability: 'content.generate',
          args: '{"brief":"{{upstream.output.text}}","platform":"小红书"}',
        },
      },
    )
    const consumer = createCanvasNode(
      'document:doc',
      { x: 680, y: 0 },
      {
        id: 'node-consumer',
        data: {
          content:
            '状态={{upstream.output.siteCapability.execution.status}} 数量={{upstream.output.siteCapability.execution.data.count}} 工具={{upstream.output.siteCapability.execution.tool}}',
        },
      },
    )
    let document = createEmptyCanvasDocument('能力真实调用链路')
    for (const node of [text, siteNode, consumer]) document = addCanvasNode(document, node)
    document = addCanvasEdge(document, text.id, siteNode.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    document = addCanvasEdge(document, siteNode.id, consumer.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const calls: string[] = []
    const outcome = await runCanvasNodeChainWithCapabilities(
      document,
      [consumer.id],
      async (tool, args) => {
        calls.push(`${tool}:${JSON.stringify(args)}`)
        return { ok: true, content: '小红书开学通知文案', count: 5 }
      },
    )
    expect(calls).toEqual(['generate_content:{"brief":"开学通知","platform":"小红书"}'])
    expect(outcome.ok).toBe(true)
    expect(outcome.results.map((item) => item.nodeId)).toEqual([text.id, siteNode.id, consumer.id])
    const storedSite = outcome.document.nodes.find((node) => node.id === siteNode.id)!
    expect(storedSite.data.runStatus).toBe('success')
    expect(storedSite.data.runSummary).toContain('能力调用成功：AI 出稿（generate_content')
    const storedConsumer = outcome.document.nodes.find((node) => node.id === consumer.id)!
    expect(storedConsumer.data.runOutput).toMatchObject({
      fields: { content: '状态=success 数量=5 工具=generate_content' },
    })
    expect(canvasUpstreamOutputOf(storedConsumer)?.output).toMatchObject({
      siteCapability: {
        execution: { ok: true, status: 'success', data: { count: 5 } },
      },
    })

    const failed = await runCanvasNodeChainWithCapabilities(document, [consumer.id], async () => ({
      ok: false,
      error: '额度不足',
    }))
    expect(failed.ok).toBe(false)
    expect(
      failed.document.nodes.find((node) => node.id === siteNode.id)!.data.runSummary,
    ).toContain('能力调用失败：AI 出稿（generate_content · 额度不足）')
  })

  it('store.invokeSiteCapabilityNode 真实调用并只产生一条撤销记录,链路方法走带能力调用实现', async () => {
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      { id: 'node-platforms', data: { capability: 'publish.platforms', args: '{}' } },
    )
    const store = createCanvasStore(addCanvasNode(createEmptyCanvasDocument(), siteNode))
    const outcome = await store.invokeSiteCapabilityNode(siteNode.id, async () => ({
      ok: true,
      count: 4,
      summary: '平台能力验收',
    }))
    expect(outcome.ok).toBe(true)
    expect(store.getState().doc.nodes[0]!.data.runSummary).toContain('能力调用成功')
    expect(store.getState().doc.nodes[0]!.data.capabilityExecution).toMatchObject({ ok: true })
    expect(store.getState().canUndo).toBe(true)
    store.undo()
    expect(store.getState().doc.nodes[0]!.data.capabilityExecution).toBeUndefined()
    expect(store.getState().doc.nodes[0]!.data.runStatus).toBeUndefined()

    const chainOutcome = await store.runNodeChainWithCapabilities([siteNode.id], async () => ({
      ok: true,
      count: 7,
    }))
    expect(chainOutcome.ok).toBe(true)
    expect(store.getState().doc.nodes[0]!.data.capabilityExecution).toMatchObject({
      ok: true,
      data: { count: 7 },
    })
  })

  it('applyCanvasAiOperationsWithCapabilities:普通操作、run_node 与 run_nodes 混合执行且真实调用能力', async () => {
    const text = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      { id: 'node-text', data: { text: '开学通知' } },
    )
    const siteNode = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 320, y: 0 },
      {
        id: 'node-site',
        title: 'AI 出稿能力',
        data: {
          capability: 'content.generate',
          args: '{"brief":"{{upstream.output.text}}","platform":"小红书"}',
        },
      },
    )
    const consumer = createCanvasNode(
      'document:doc',
      { x: 680, y: 0 },
      {
        id: 'node-consumer',
        data: { content: '结果={{upstream.output.siteCapability.execution.data.content}}' },
      },
    )
    let document = createEmptyCanvasDocument('混合能力操作')
    for (const node of [text, siteNode, consumer]) document = addCanvasNode(document, node)
    document = addCanvasEdge(document, text.id, siteNode.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document
    document = addCanvasEdge(document, siteNode.id, consumer.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const single = await applyCanvasAiOperationsWithCapabilities(
      document,
      [
        { op: 'update_node', nodeId: consumer.id, title: '下游文档' },
        { op: 'run_node', nodeId: text.id },
        { op: 'run_node', nodeId: siteNode.id },
        { op: 'run_node', nodeId: consumer.id },
      ],
      async () => ({ ok: true, content: '开学通知已生成' }),
    )
    expect(single.results[0]).toMatchObject({ index: 0, op: 'update_node', nodeId: consumer.id })
    expect(single.results[1]).toMatchObject({ index: 1, op: 'run_node', ok: true })
    expect(single.results[2]).toMatchObject({
      index: 2,
      op: 'run_node',
      ok: true,
      execution: { ok: true, tool: 'generate_content', data: { content: '开学通知已生成' } },
    })
    expect(String(single.results[2]!.summary)).toContain('能力调用成功：AI 出稿')
    expect(single.results[3]).toMatchObject({ index: 3, op: 'run_node', ok: true })
    expect(
      single.document.nodes.find((node) => node.id === consumer.id)!.data.runOutput,
    ).toMatchObject({
      fields: { content: '结果=开学通知已生成' },
    })

    let invokeCount = 0
    const chained = await applyCanvasAiOperationsWithCapabilities(
      document,
      [{ op: 'run_nodes', nodeIds: [consumer.id] }],
      async () => {
        invokeCount += 1
        return { ok: true, content: '链路生成结果' }
      },
    )
    expect(invokeCount).toBe(1)
    expect(chained.results[0]).toMatchObject({
      op: 'run_nodes',
      ok: true,
      ran: 3,
      succeeded: 3,
      failed: 0,
    })
    expect(
      chained.document.nodes.find((node) => node.id === consumer.id)!.data.runOutput,
    ).toMatchObject({ fields: { content: '结果=链路生成结果' } })
  })
})
