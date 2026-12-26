// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  addCanvasEdge,
  addCanvasNode,
  applyCanvasAiOperations,
  createCanvasNode,
  createEmptyCanvasDocument,
  runCanvasActionNode,
} from '../index'

function actionNode(data: Record<string, unknown>) {
  return createCanvasNode(CANVAS_ACTION_NODE_TYPE, { x: 0, y: 0 }, { title: '功能调用', data })
}

describe('runCanvasActionNode · 功能调用节点执行引擎', () => {
  it('运行能力检索并写回节点、把结果推给下游节点', () => {
    const action = actionNode({ action: 'capabilities', args: '{"query":"课表","limit":5}' })
    const downstream = createCanvasNode('text', { x: 420, y: 0 }, { title: '下游文本' })
    let document = createEmptyCanvasDocument('能力测试')
    document = addCanvasNode(document, action)
    document = addCanvasNode(document, downstream)
    document = addCanvasEdge(document, action.id, downstream.id, {
      sourcePort: 'out',
      targetPort: 'in',
    }).document

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(true)
    expect(outcome.status).toBe('success')

    const stored = outcome.document.nodes.find((node) => node.id === action.id)!
    expect(stored.data.runStatus).toBe('success')
    expect(stored.data.runSummary).toContain('课表')
    const output = stored.data.runOutput as { capabilities: Array<{ id: string }> }
    expect(output.capabilities.some((item) => item.id === 'screen:EduSchedule')).toBe(true)

    const target = outcome.document.nodes.find((node) => node.id === downstream.id)!
    expect(target.data.upstreamOutput).toMatchObject({
      fromNodeId: action.id,
      action: 'capabilities',
      ok: true,
    })
  })

  it('运行批量画布操作:新增样式节点并修改画布标题', () => {
    const action = actionNode({
      action: 'apply',
      args: JSON.stringify({
        operations: [
          { op: 'set_title', title: '自动命名' },
          { op: 'add_node', capability: 'style:compact', x: 10, y: 20 },
        ],
      }),
    })
    let document = createEmptyCanvasDocument('原画布')
    document = addCanvasNode(document, action)

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(true)
    expect(outcome.document.title).toBe('自动命名')
    const styleNode = outcome.document.nodes.find((node) => node.type === CANVAS_STYLE_NODE_TYPE)
    expect(styleNode?.data.preset).toBe('compact')
  })

  it('参数不是合法 JSON 时记录失败状态而不是抛错', () => {
    const action = actionNode({ action: 'capabilities', args: '{bad json' })
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, action)

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.error).toContain('JSON')
    const stored = outcome.document.nodes.find((node) => node.id === action.id)!
    expect(stored.data.runStatus).toBe('error')
    expect(stored.data.runError).toContain('JSON')
  })

  it('画布列表类动作不能在单张画布内自运行,给出中文指引', () => {
    const action = actionNode({ action: 'list' })
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, action)

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.summary).toContain('不能在单张画布内')
    expect(outcome.summary).toContain('AI 对话')
  })

  it('批量画布操作里可以通过 run_node 串行运行下游功能调用节点', () => {
    const capabilityAction = actionNode({ action: 'capabilities', args: '{"query":"紧凑"}' })
    const applyAction = actionNode({
      action: 'apply',
      args: JSON.stringify({ operations: [{ op: 'run_node', nodeId: capabilityAction.id }] }),
    })
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, capabilityAction)
    document = addCanvasNode(document, applyAction)

    const outcome = runCanvasActionNode(document, applyAction.id)
    expect(outcome.ok).toBe(true)
    const output = outcome.document.nodes.find((node) => node.id === applyAction.id)!.data
      .runOutput as { results: Array<Record<string, unknown>> }
    expect(output.results[0]).toMatchObject({ op: 'run_node', ok: true })
    const nested = outcome.document.nodes.find((node) => node.id === capabilityAction.id)!
    expect(nested.data.runStatus).toBe('success')
    expect(String(nested.data.runSummary)).toContain('紧凑')
  })

  it('检测到功能调用节点循环调用自己时记录失败并中止', () => {
    const action = actionNode({ action: 'apply', args: '' })
    action.data.args = JSON.stringify({ operations: [{ op: 'run_node', nodeId: action.id }] })
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, action)

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.error).toContain('循环调用')
    expect(
      outcome.document.nodes.find((node) => node.id === action.id)!.data.runStatus,
    ).toBe('error')
  })

  it('批量操作清空画布删除自身时回滚并记录失败,节点仍可继续编辑', () => {
    const action = actionNode({
      action: 'apply',
      args: JSON.stringify({ operations: [{ op: 'clear_canvas' }] }),
    })
    let document = createEmptyCanvasDocument('原画布')
    document = addCanvasNode(document, action)

    const outcome = runCanvasActionNode(document, action.id)
    expect(outcome.ok).toBe(false)
    expect(outcome.error).toContain('删除了功能调用节点自身')
    const restored = outcome.document.nodes.find((node) => node.id === action.id)
    expect(restored?.data.runStatus).toBe('error')
    expect(outcome.document.title).toBe('原画布')
  })

  it('AI 的 apply 操作支持 run_node 并回传执行结果', () => {
    const action = actionNode({ action: 'capabilities', args: '{"query":"课表"}' })
    let document = createEmptyCanvasDocument()
    document = addCanvasNode(document, action)

    const applied = applyCanvasAiOperations(document, [{ op: 'run_node', nodeId: action.id }])
    expect(applied.results[0]).toMatchObject({
      op: 'run_node',
      nodeId: action.id,
      action: 'capabilities',
      ok: true,
    })
    const stored = applied.document.nodes.find((node) => node.id === action.id)!
    expect(stored.data.runStatus).toBe('success')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
