// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { createEmptyCanvasDocument } from '@ihui/shared/canvas'
import { CanvasAiOperationError, applyCanvasAiOperations } from '../src/services/canvas-ai-ops.js'

describe('applyCanvasAiOperations 画布 AI 原子操作', () => {
  it('批量新增文本与图片节点、连线、改标题并自动排版', () => {
    const empty = createEmptyCanvasDocument('测试画布')
    const added = applyCanvasAiOperations(empty, [
      { op: 'set_title', title: 'AI 新画布' },
      { op: 'add_node', type: 'text', title: '验收文本', x: 40, y: 60, data: { text: '你好' } },
      {
        op: 'add_node',
        type: 'image',
        title: '验收图片',
        x: 400,
        y: 60,
        data: { url: 'https://example.com/a.png' },
      },
    ])
    const [textId, imageId] = added.document.nodes.map((node) => node.id)
    const { document, results } = applyCanvasAiOperations(added.document, [
      { op: 'connect', source: textId, target: imageId },
      { op: 'auto_layout', mode: 'row', gap: 48 },
    ])

    expect(added.document.title).toBe('AI 新画布')
    expect(added.document.nodes).toHaveLength(2)
    expect(added.document.nodes[0]?.type).toBe('text')
    expect(added.document.nodes[1]?.type).toBe('image')
    expect(document.edges).toHaveLength(1)
    expect(document.edges[0]?.source).toBe(document.nodes[0]?.id)
    expect(document.edges[0]?.target).toBe(document.nodes[1]?.id)
    expect([...added.results, ...results].map((item) => item.op)).toEqual([
      'set_title',
      'add_node',
      'add_node',
      'connect',
      'auto_layout',
    ])
  })

  it('更新节点数据、锁定与删除节点会同步清理关联连线', () => {
    const base = applyCanvasAiOperations(createEmptyCanvasDocument('测试'), [
      { op: 'add_node', type: 'text', title: 'A', x: 0, y: 0 },
      { op: 'add_node', type: 'image', title: 'B', x: 300, y: 0 },
    ]).document
    const a = base.nodes[0]!.id
    const b = base.nodes[1]!.id
    const connected = applyCanvasAiOperations(base, [
      { op: 'connect', source: a, target: b },
    ]).document

    const updated = applyCanvasAiOperations(connected, [
      { op: 'set_node_data', nodeId: a, data: { text: '更新后的内容' } },
      { op: 'set_locked', nodeId: b, locked: true },
      { op: 'delete_node', nodeId: a },
    ]).document

    expect(updated.nodes.map((node) => node.id)).toEqual([b])
    expect(updated.nodes[0]?.locked).toBe(true)
    expect(updated.edges).toHaveLength(0)
  })

  it('任一操作失败整批不落库,并抛中文定位错误', () => {
    const empty = createEmptyCanvasDocument('原始')
    expect(() =>
      applyCanvasAiOperations(empty, [
        { op: 'add_node', type: 'text', title: '有效步骤' },
        { op: 'connect', source: 'missing-a', target: 'missing-b' },
      ]),
    ).toThrow(CanvasAiOperationError)
    expect(empty.nodes).toHaveLength(0)

    try {
      applyCanvasAiOperations(empty, [{ op: 'unknown_op' }])
      throw new Error('应当抛错')
    } catch (error) {
      expect(error).toBeInstanceOf(CanvasAiOperationError)
      expect((error as Error).message).toContain('第 1 个操作(unknown_op)失败')
    }
  })

  it('clear_canvas 清空节点与连线但保留标题和视口', () => {
    const base = applyCanvasAiOperations(createEmptyCanvasDocument('保留标题'), [
      { op: 'add_node', type: 'text', title: 'A', x: 0, y: 0 },
      { op: 'set_viewport', x: 12, y: 34, zoom: 0.8 },
    ]).document
    const cleared = applyCanvasAiOperations(base, [{ op: 'clear_canvas' }]).document
    expect(cleared.nodes).toHaveLength(0)
    expect(cleared.edges).toHaveLength(0)
    expect(cleared.title).toBe('保留标题')
    expect(cleared.viewport).toMatchObject({ x: 12, y: 34, zoom: 0.8 })
  })

  it('add_node 可用 capability 一键落功能界面/样式/功能调用节点,并保留显式覆盖', () => {
    const base = applyCanvasAiOperations(createEmptyCanvasDocument('能力画布'), [
      { op: 'add_node', capability: 'screen:EduSchedule', x: 40, y: 40 },
      { op: 'add_node', capability: 'style:compact', x: 320, y: 40 },
      {
        op: 'add_node',
        capability: 'action:apply',
        x: 40,
        y: 280,
        data: { args: { mode: 'row' } },
      },
    ])
    const [screen, style, action] = base.results
    expect(base.document.nodes).toHaveLength(3)
    expect(screen).toMatchObject({ op: 'add_node', capabilityId: 'screen:EduSchedule' })
    expect(base.document.nodes[0]?.type).toBe('surface:screen')
    expect(base.document.nodes[0]?.title).toBe('课表')
    expect(base.document.nodes[0]?.data).toMatchObject({
      route: 'EduSchedule',
      path: '/edu/schedule',
    })
    expect(base.document.nodes[1]?.type).toBe('style:theme')
    expect(base.document.nodes[1]?.data).toMatchObject({ preset: 'compact' })
    expect(base.document.nodes[2]?.type).toBe('action:invoke')
    expect(base.document.nodes[2]?.data).toMatchObject({ action: 'apply', args: { mode: 'row' } })
    expect(style).toMatchObject({ capabilityId: 'style:compact' })
    expect(action).toMatchObject({ capabilityId: 'action:apply' })
  })

  it('apply 的 run_node 可运行功能调用节点并回写执行结果', () => {
    const withAction = applyCanvasAiOperations(createEmptyCanvasDocument('功能调用'), [
      {
        op: 'add_node',
        capability: 'action:apply',
        x: 40,
        y: 40,
        data: {
          args: JSON.stringify({
            operations: [{ op: 'add_node', capability: 'style:compact', x: 320, y: 40 }],
          }),
        },
      },
    ])
    const actionId = withAction.document.nodes[0]!.id
    const applied = applyCanvasAiOperations(withAction.document, [
      { op: 'run_node', nodeId: actionId },
    ])

    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: actionId,
      action: 'apply',
      ok: true,
      status: 'success',
    })
    expect(applied.document.nodes.some((node) => node.type === 'style:theme')).toBe(true)
    const actionNode = applied.document.nodes.find((node) => node.id === actionId)!
    expect(actionNode.data.runStatus).toBe('success')
    expect(String(actionNode.data.runSummary)).toContain('已执行 1 个画布操作')
  })

  it('add_node 未知 capability 抛中文错误并提示 action=capabilities', () => {
    const empty = createEmptyCanvasDocument('原始')
    expect(() =>
      applyCanvasAiOperations(empty, [{ op: 'add_node', capability: 'screen:NotExists' }]),
    ).toThrow(/未知能力/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
