// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  CANVAS_SCHEMA_VERSION,
  canvasAiActivityNodeBadges,
  canvasAiActivityTargetNodeIds,
  computeCanvasAiFollowViewport,
  describeCanvasAiActivity,
  resolveCanvasAiCursor,
  summarizeCanvasAiChanges,
  summarizeCanvasGeneratingNodes,
  type CanvasDocument,
  type CanvasNode,
  type CanvasViewport,
} from '../index'

function makeDoc(overrides: Partial<CanvasDocument> = {}): CanvasDocument {
  return {
    schemaVersion: CANVAS_SCHEMA_VERSION,
    title: '实时画布',
    viewport: { x: 0, y: 0, zoom: 1 },
    nodes: [],
    edges: [],
    ...overrides,
  }
}

describe('summarizeCanvasAiChanges(AI 实时操作差异摘要)', () => {
  it('新增节点与连线时给出可读摘要并返回需要高亮的 id', () => {
    const previous = makeDoc()
    const next = makeDoc({
      nodes: [
        {
          id: 'n1',
          type: 'text',
          title: '提示词',
          x: 0,
          y: 0,
          width: 240,
          height: 140,
          z: 1,
          data: { text: '一只猫' },
        },
        {
          id: 'n2',
          type: 'image',
          title: '橘猫',
          x: 320,
          y: 0,
          width: 280,
          height: 260,
          z: 2,
          data: { status: 'generating', prompt: '一只猫' },
        },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    })
    const changes = summarizeCanvasAiChanges(previous, next)
    expect(changes.changedNodeIds).toEqual(['n1', 'n2'])
    expect(changes.changedEdgeIds).toEqual(['e1'])
    expect(changes.nodeChangeKinds).toEqual({ n1: 'added', n2: 'added' })
    expect(changes.summaries).toEqual([
      '新增文本「提示词」',
      '「橘猫」开始生成图片',
      '连线 「提示词」→「橘猫」',
    ])
  })

  it('媒体节点从生成中变为完成时给出完成提示', () => {
    const base = {
      id: 'img',
      type: 'image',
      title: '赛博朋克 Logo',
      x: 100,
      y: 100,
      width: 280,
      height: 260,
      z: 1,
    }
    const previous = makeDoc({
      nodes: [{ ...base, data: { status: 'generating', prompt: 'logo' } }],
    })
    const next = makeDoc({
      nodes: [{ ...base, data: { status: 'done', url: 'https://example.com/a.png' } }],
    })
    const changes = summarizeCanvasAiChanges(previous, next)
    expect(changes.changedNodeIds).toEqual(['img'])
    expect(changes.nodeChangeKinds).toEqual({ img: 'completed' })
    expect(changes.summaries).toEqual(['「赛博朋克 Logo」图片生成完成'])
  })

  it('节点生成失败与普通修改分别给出对应的变化类型', () => {
    const base = {
      id: 'img',
      type: 'image',
      title: '海边橘猫',
      x: 0,
      y: 0,
      width: 280,
      height: 260,
      z: 1,
    }
    const generating = makeDoc({
      nodes: [{ ...base, data: { status: 'generating', prompt: 'cat' } }],
    })
    const failed = makeDoc({
      nodes: [{ ...base, data: { status: 'failed', prompt: 'cat', error: '超时' } }],
    })
    expect(summarizeCanvasAiChanges(generating, failed).nodeChangeKinds).toEqual({
      img: 'failed',
    })
    const before = makeDoc({ nodes: [{ ...base, data: { text: '旧内容' } }] })
    const after = makeDoc({ nodes: [{ ...base, data: { text: '新内容' } }] })
    expect(summarizeCanvasAiChanges(before, after).nodeChangeKinds).toEqual({
      img: 'updated',
    })
  })

  it('切换到另一张画布时只报一句切换说明,不逐节点高亮', () => {
    const previous = makeDoc({
      nodes: [
        {
          id: 'old',
          type: 'text',
          title: '旧节点',
          x: 0,
          y: 0,
          width: 200,
          height: 120,
          z: 1,
          data: {},
        },
      ],
    })
    const next = makeDoc({
      title: 'AI 新画布',
      nodes: [
        {
          id: 'new',
          type: 'text',
          title: '新节点',
          x: 0,
          y: 0,
          width: 200,
          height: 120,
          z: 1,
          data: {},
        },
      ],
    })
    const changes = summarizeCanvasAiChanges(previous, next)
    expect(changes.changedNodeIds).toEqual([])
    expect(changes.changedEdgeIds).toEqual([])
    expect(changes.summaries).toEqual(['已切换到画布「AI 新画布」（共 1 个节点）'])
  })

  it('节点位置调整与标题修改都有摘要', () => {
    const base = {
      id: 'n1',
      type: 'text',
      title: '旧标题',
      x: 0,
      y: 0,
      width: 200,
      height: 120,
      z: 1,
      data: {},
    }
    const previous = makeDoc({ nodes: [base] })
    const moved = makeDoc({ nodes: [{ ...base, x: 80, y: 40 }] })
    const moveChanges = summarizeCanvasAiChanges(previous, moved)
    expect(moveChanges.summaries).toEqual(['调整了文本「旧标题」的位置或尺寸'])
    const renamed = makeDoc({ title: '新画布名' })
    const renameChanges = summarizeCanvasAiChanges(previous, renamed)
    expect(renameChanges.summaries).toContain('画布标题改为「新画布名」')
  })

  it('生成中节点只补充任务号或后台字段时不刷无意义的更新日志', () => {
    const base = {
      id: 'img',
      type: 'image',
      title: '海边橘猫',
      x: 0,
      y: 0,
      width: 280,
      height: 260,
      z: 1,
    }
    const generating = makeDoc({
      nodes: [{ ...base, data: { status: 'generating', prompt: 'cat' } }],
    })
    const submitted = makeDoc({
      nodes: [{ ...base, data: { status: 'generating', prompt: 'cat', taskId: 'task-1' } }],
    })
    expect(summarizeCanvasAiChanges(generating, submitted).summaries).toEqual([
      '「海边橘猫」已提交生成任务',
    ])
    const heartbeat = makeDoc({
      nodes: [
        {
          ...base,
          data: { status: 'generating', prompt: 'cat', taskId: 'task-1', startedAt: 123 },
        },
      ],
    })
    expect(summarizeCanvasAiChanges(submitted, heartbeat).summaries).toEqual([])
  })
})

describe('computeCanvasAiFollowViewport(AI 操作镜头跟随)', () => {
  const node: CanvasNode = {
    id: 'n1',
    type: 'image',
    title: '新图片',
    x: 800,
    y: 600,
    width: 280,
    height: 260,
    z: 1,
    data: {},
  }

  it('改动节点在屏幕外时把镜头移到节点中心', () => {
    const viewport: CanvasViewport = { x: 0, y: 0, zoom: 0.6 }
    const next = computeCanvasAiFollowViewport(viewport, [node], 720, 520)
    expect(next).not.toBeNull()
    expect(next!.zoom).toBeCloseTo(0.6, 5)
    expect(next!.x + (node.x + node.width / 2) * next!.zoom).toBeCloseTo(360, 5)
    expect(next!.y + (node.y + node.height / 2) * next!.zoom).toBeCloseTo(260, 5)
  })

  it('缩得太小(适配全部节点 15%)时自动放大到可读视角并居中', () => {
    const viewport: CanvasViewport = { x: 0, y: 0, zoom: 0.15 }
    const visibleNode: CanvasNode = { ...node, x: 20, y: 20 }
    const next = computeCanvasAiFollowViewport(viewport, [visibleNode], 720, 520)
    expect(next).not.toBeNull()
    expect(next!.zoom).toBeGreaterThanOrEqual(0.45)
    expect(next!.x + (visibleNode.x + visibleNode.width / 2) * next!.zoom).toBeCloseTo(360, 5)
  })

  it('节点已完整可见且视角足够大时不抢用户镜头', () => {
    const viewport: CanvasViewport = { x: 100, y: 100, zoom: 0.6 }
    const visibleNode: CanvasNode = { ...node, x: 20, y: 20 }
    expect(computeCanvasAiFollowViewport(viewport, [visibleNode], 720, 520)).toBeNull()
  })

  it('空节点或无效容器尺寸时返回 null', () => {
    expect(computeCanvasAiFollowViewport({ x: 0, y: 0, zoom: 1 }, [], 720, 520)).toBeNull()
    expect(computeCanvasAiFollowViewport({ x: 0, y: 0, zoom: 1 }, [node], 0, 520)).toBeNull()
  })

  it('多个改动节点相距很远时仍保持至少 45% 可读缩放并居中包围盒', () => {
    const farNode: CanvasNode = { ...node, id: 'n2', x: -2800, y: 1800 }
    const next = computeCanvasAiFollowViewport({ x: 0, y: 0, zoom: 0.2 }, [node, farNode], 720, 520)
    expect(next).not.toBeNull()
    expect(next!.zoom).toBeGreaterThanOrEqual(0.45)
    const centerX = (node.x + node.width / 2 + farNode.x + farNode.width / 2) / 2
    const centerY = (node.y + node.height / 2 + farNode.y + farNode.height / 2) / 2
    expect(next!.x + centerX * next!.zoom).toBeCloseTo(360, 5)
    expect(next!.y + centerY * next!.zoom).toBeCloseTo(260, 5)
  })
})

describe('describeCanvasAiActivity(AI 正在做什么)', () => {
  it('思考阶段与生图生视频显示明确动作', () => {
    expect(describeCanvasAiActivity({ phase: 'thinking' })).toBe('AI 正在理解指令…')
    expect(
      describeCanvasAiActivity({
        args: { action: 'generate_media', mediaType: 'image', title: '橘猫雪地' },
      }),
    ).toBe('AI 正在生成图片「橘猫雪地」…')
    expect(
      describeCanvasAiActivity({ args: { action: 'generate_media', mediaType: 'video' } }),
    ).toBe('AI 正在生成视频…')
  })

  it('批量画布操作按类型汇总,单步操作点名标题', () => {
    expect(
      describeCanvasAiActivity({
        args: {
          action: 'apply',
          operations: [{ op: 'add_node', type: 'image', title: '赛博朋克 Logo' }],
        },
      }),
    ).toBe('AI 正在新增图片「赛博朋克 Logo」…')
    expect(
      describeCanvasAiActivity({
        args: {
          action: 'apply',
          operations: [
            { op: 'add_node', type: 'text', title: '提示词' },
            { op: 'add_node', type: 'image', title: '结果图' },
            { op: 'connect' },
          ],
        },
      }),
    ).toBe('AI 正在新增 2 个节点、连接 1 条连线（共 3 项）…')
  })

  it('结合当前画布节点时把泛化动作补全成具体节点标题与连线方向', () => {
    const nodes: CanvasNode[] = [
      {
        id: 'a',
        type: 'text',
        title: '提示词',
        x: 0,
        y: 0,
        width: 240,
        height: 140,
        z: 1,
        data: {},
      },
      {
        id: 'b',
        type: 'image',
        title: '结果图',
        x: 320,
        y: 0,
        width: 280,
        height: 260,
        z: 2,
        data: { status: 'generating' },
      },
    ]
    expect(
      describeCanvasAiActivity(
        { args: { action: 'apply', operations: [{ op: 'update_node', nodeId: 'a' }] } },
        nodes,
      ),
    ).toBe('AI 正在修改节点「提示词」…')
    expect(
      describeCanvasAiActivity(
        { args: { action: 'apply', operations: [{ op: 'connect', sourceId: 'a', targetId: 'b' }] } },
        nodes,
      ),
    ).toBe('AI 正在连接「提示词」→「结果图」…')
    expect(
      describeCanvasAiActivity(
        { args: { action: 'apply', operations: [{ op: 'delete_node', nodeIds: ['a', 'b'] }] } },
        nodes,
      ),
    ).toBe('AI 正在删除 2 个节点…')
    expect(
      describeCanvasAiActivity(
        { args: { action: 'generate_media', mediaType: 'image', nodeId: 'b' } },
        nodes,
      ),
    ).toBe('AI 正在生成图片「结果图」…')
  })
})

describe('canvasAiActivityNodeBadges(节点级实时动作徽标)', () => {
  it('按操作类型给出修改/删除/连线/调整与生成中徽标', () => {
    expect(
      canvasAiActivityNodeBadges({
        args: {
          action: 'apply',
          operations: [
            { op: 'update_node', nodeId: 'n1' },
            { op: 'delete_node', nodeIds: ['n2'] },
            { op: 'connect', sourceId: 'n3', targetId: 'n4' },
            { op: 'auto_layout', nodeIds: ['n5', 'n6'] },
          ],
        },
      }),
    ).toEqual({
      n1: 'AI 修改中',
      n2: 'AI 删除中',
      n3: 'AI 连线中',
      n4: 'AI 连线中',
      n5: 'AI 调整中',
      n6: 'AI 调整中',
    })
    expect(
      canvasAiActivityNodeBadges({
        args: { action: 'generate_media', mediaType: 'video', nodeId: 'v1' },
      }),
    ).toEqual({ v1: 'AI 生成中' })
  })

  it('思考阶段与无目标的动作不产生节点徽标', () => {
    expect(canvasAiActivityNodeBadges({ phase: 'thinking' })).toEqual({})
    expect(
      canvasAiActivityNodeBadges({
        args: { action: 'apply', operations: [{ op: 'add_node', type: 'text', title: '新文本' }] },
      }),
    ).toEqual({})
  })
})

describe('canvasAiActivityTargetNodeIds(工具开始时预高亮目标)', () => {
  it('解析修改/删除/连线等操作涉及的节点并去重', () => {
    expect(
      canvasAiActivityTargetNodeIds({
        args: {
          action: 'apply',
          operations: [
            { op: 'update_node', nodeId: 'n1' },
            { op: 'delete_node', nodeIds: ['n2', 'n1', 'n3'] },
            { op: 'connect', sourceId: 'n3', targetId: 'n4' },
          ],
        },
      }),
    ).toEqual(['n1', 'n2', 'n3', 'n4'])
  })

  it('generate_media 写入已有节点时也把该节点作为预高亮目标', () => {
    expect(
      canvasAiActivityTargetNodeIds({
        args: { action: 'generate_media', mediaType: 'image', nodeId: 'n9' },
      }),
    ).toEqual(['n9'])
  })

  it('非 apply 动作、空入参与非法条目返回空数组', () => {
    expect(canvasAiActivityTargetNodeIds({ phase: 'thinking' })).toEqual([])
    expect(canvasAiActivityTargetNodeIds({ args: { action: 'get' } })).toEqual([])
    expect(
      canvasAiActivityTargetNodeIds({ args: { action: 'apply', operations: [null, 1] } }),
    ).toEqual([])
  })
})

describe('summarizeCanvasGeneratingNodes(后台生成中的持续状态)', () => {
  const base = {
    x: 0,
    y: 0,
    width: 280,
    height: 260,
    z: 1,
  }
  it('单个生成任务给出标题与开始时间', () => {
    const summary = summarizeCanvasGeneratingNodes([
      {
        ...base,
        id: 'v1',
        type: 'video',
        title: '海边橘猫',
        data: { status: 'generating', startedAt: 1000 },
      },
    ])
    expect(summary).toEqual({
      count: 1,
      label: 'AI 正在生成视频「海边橘猫」…',
      startedAt: 1000,
    })
  })

  it('多个生成任务汇总数量并取最早开始时间', () => {
    const summary = summarizeCanvasGeneratingNodes([
      {
        ...base,
        id: 'i1',
        type: 'image',
        title: '图一',
        data: { status: 'generating', startedAt: 2000 },
      },
      {
        ...base,
        id: 'i2',
        type: 'image',
        title: '图二',
        data: { status: 'generating', startedAt: 5000 },
      },
      {
        ...base,
        id: 'v1',
        type: 'video',
        title: '视频',
        data: { status: 'generating', startedAt: 3000 },
      },
      {
        ...base,
        id: 'done',
        type: 'image',
        title: '完成图',
        data: { status: 'done', startedAt: 500 },
      },
    ])
    expect(summary).toEqual({
      count: 3,
      label: 'AI 正在生成 3 个素材（2 个图片、1 个视频）…',
      startedAt: 2000,
    })
  })

  it('没有生成中节点时返回 null', () => {
    expect(
      summarizeCanvasGeneratingNodes([
        { ...base, id: 'done', type: 'image', title: '完成图', data: { status: 'done' } },
      ]),
    ).toBeNull()
  })
})

describe('resolveCanvasAiCursor(AI 光标落点与状态)', () => {
  const baseNode: Omit<CanvasNode, 'id' | 'type' | 'title'> = {
    x: 0,
    y: 0,
    width: 200,
    height: 160,
    z: 1,
    data: {},
  }
  const chatNode: CanvasNode = { ...baseNode, id: 'chat', type: 'ai-panel:chat', title: 'AI 对话' }
  const taskNode: CanvasNode = { ...baseNode, id: 'task', type: 'ai-panel:tasks', title: '任务' }
  const input = {
    nodes: [chatNode, taskNode],
    activity: null,
    activitySettled: false,
    activityOutcome: 'done' as const,
    flashOutcome: null,
    chatStreaming: false,
  }

  it('空闲时不出光标；思考流式时在 AI 对话节点显示等待态', () => {
    expect(resolveCanvasAiCursor(input)).toBeNull()
    expect(resolveCanvasAiCursor({ ...input, chatStreaming: true })).toEqual({
      node: chatNode,
      state: 'waiting',
    })
  })

  it('工具活动无目标时等待、点名节点时执行、点名生成时切生成态', () => {
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: [], nodeBadges: {} },
      }),
    ).toEqual({ node: chatNode, state: 'waiting' })
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: ['task'], nodeBadges: { task: 'AI 修改中' } },
      }),
    ).toEqual({ node: taskNode, state: 'acting' })
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: ['task'], nodeBadges: { task: 'AI 生成中' } },
      }),
    ).toEqual({ node: taskNode, state: 'generating' })
  })

  it('活动收尾宽限按结果切完成或失败态，节点失败优先判红', () => {
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: ['task'], nodeBadges: { task: 'AI 修改中' } },
        activitySettled: true,
        activityOutcome: 'done',
      }),
    ).toEqual({ node: taskNode, state: 'done' })
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: ['task'], nodeBadges: {} },
        activitySettled: true,
        activityOutcome: 'error',
      }),
    ).toEqual({ node: taskNode, state: 'error' })
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: ['task'], nodeBadges: {} },
        activitySettled: true,
        activityOutcome: 'done',
        nodes: [chatNode, { ...taskNode, data: { status: 'failed' } }],
      }),
    ).toEqual({ node: { ...taskNode, data: { status: 'failed' } }, state: 'error' })
  })

  it('思考活动无目标收尾失败时 AI 对话节点显示失败态', () => {
    expect(
      resolveCanvasAiCursor({
        ...input,
        activity: { targetNodeIds: [], nodeBadges: {} },
        activitySettled: true,
        activityOutcome: 'error',
      }),
    ).toEqual({ node: chatNode, state: 'error' })
  })

  it('后台生成节点与回填结果态在活动结束后继续驱动光标', () => {
    const generatingNode: CanvasNode = {
      ...taskNode,
      id: 'media',
      type: 'image',
      data: { status: 'generating' },
    }
    expect(resolveCanvasAiCursor({ ...input, nodes: [chatNode, generatingNode] })).toEqual({
      node: generatingNode,
      state: 'generating',
    })
    expect(
      resolveCanvasAiCursor({
        ...input,
        flashOutcome: { nodeId: 'task', state: 'done' },
      }),
    ).toEqual({ node: taskNode, state: 'done' })
    expect(
      resolveCanvasAiCursor({
        ...input,
        flashOutcome: { nodeId: 'missing', state: 'error' },
      }),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
