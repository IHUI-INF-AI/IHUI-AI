// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  CANVAS_SCHEMA_VERSION,
  computeCanvasAiFollowViewport,
  summarizeCanvasAiChanges,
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
    expect(changes.summaries).toEqual([
      '新增文本「提示词」',
      '新增图片「橘猫」',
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
    expect(changes.summaries).toEqual(['「赛博朋克 Logo」图片生成完成'])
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
