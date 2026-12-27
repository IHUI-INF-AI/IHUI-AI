// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { FUNCTION_CATALOG } from '../../data/function-catalog'
import {
  FUNCTION_CATALOG_RN_ONLY_ROUTES,
  FUNCTION_CATALOG_WEB_PATHS,
} from '../../data/function-catalog/web-paths.generated'
import {
  AI_PANEL_TOOL_TABS,
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_AI_ACTION_IDS,
  CANVAS_AI_ASYNC_ACTION_IDS,
  CANVAS_CAPABILITIES,
  CANVAS_FUNCTION_ACTIONS,
  CANVAS_NODE_ACTION_IDS,
  CANVAS_NODE_SPECS,
  CANVAS_STYLE_PRESETS,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  canvasCapabilityCounts,
  canvasCapabilityNodeSeed,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  canvasStylePresetOfDocument,
  canvasStyleCssVars,
  canvasSurfaceTargetOf,
  createCanvasNode,
  createEmptyCanvasDocument,
  getCanvasCapability,
  getCanvasNodeSpec,
  getCanvasStylePreset,
  searchCanvasCapabilities,
} from '../index'

describe('全域能力目录:从现有单一真相源派生', () => {
  it('覆盖全部功能界面、AI 面板、样式预设、功能动作与节点物料', () => {
    const counts = canvasCapabilityCounts()
    expect(counts.screen).toBe(FUNCTION_CATALOG.length)
    expect(counts.panel).toBe(AI_PANEL_TOOL_TABS.length + 1)
    expect(counts.style).toBe(CANVAS_STYLE_PRESETS.length)
    expect(counts.action).toBe(CANVAS_NODE_ACTION_IDS.length)
    expect(counts.node).toBeGreaterThanOrEqual(30)
    expect(counts.screen + counts.panel + counts.style + counts.action + counts.node).toBe(
      CANVAS_CAPABILITIES.length,
    )
    const ids = CANVAS_CAPABILITIES.map((capability) => capability.id)
    expect(new Set(ids).size).toBe(ids.length)
    // 功能动作与 API action 枚举同源(服务端异步动作 read_file 只走 API / AI 对话,不进前端功能调用节点)
    const asyncIds = new Set<string>(CANVAS_AI_ASYNC_ACTION_IDS)
    expect(CANVAS_FUNCTION_ACTIONS.map((action) => action.id).sort()).toEqual(
      CANVAS_AI_ACTION_IDS.filter((id) => !asyncIds.has(id)).sort(),
    )
    expect(CANVAS_AI_ACTION_IDS).toContain('read_file')
    // 能落成「功能调用」节点的动作只限画布内可同步执行的白名单;列表/历史类动作仅 AI 对话或 API 可调
    expect(
      CANVAS_CAPABILITIES.filter((item) => item.kind === 'action')
        .map((item) => item.ref)
        .sort(),
    ).toEqual([...CANVAS_NODE_ACTION_IDS].sort())
    expect(CANVAS_NODE_ACTION_IDS).not.toContain('list')
    expect(CANVAS_NODE_ACTION_IDS).not.toContain('create')
    const screenIds = CANVAS_CAPABILITIES.filter((item) => item.kind === 'screen').map(
      (item) => item.ref,
    )
    expect(screenIds).toHaveLength(FUNCTION_CATALOG.length)
    // 功能界面能力:除显式声明的移动端专属路由外,必须带真实站内 Web 路径,否则画布节点无法内嵌。
    const rnOnly = new Set<string>(FUNCTION_CATALOG_RN_ONLY_ROUTES)
    for (const capability of CANVAS_CAPABILITIES.filter((item) => item.kind === 'screen')) {
      const webPath = FUNCTION_CATALOG_WEB_PATHS[capability.ref]
      if (rnOnly.has(capability.ref)) {
        expect(capability.prefill.path).toBeUndefined()
        expect(capability.description).toContain('移动端专属')
      } else {
        expect(webPath).toMatch(/^\/[^:]+$/)
        expect(capability.prefill.path).toBe(webPath)
      }
    }
    const fileCap = searchCanvasCapabilities('file:asset')[0]
    expect(fileCap?.id).toBe('node:file:asset')
    expect(fileCap?.prefill).toEqual({})
  })

  it('三类全域节点已注册规格:功能界面可连线、画布样式无端口、功能调用产出结果', () => {
    const screen = getCanvasNodeSpec(CANVAS_SURFACE_NODE_TYPE)
    expect(screen.label).toBe('功能界面')
    expect(screen.group).toBe('界面与能力')
    expect(canvasInputPortsOf(CANVAS_SURFACE_NODE_TYPE).map((port) => port.id)).toEqual(['in'])
    expect(canvasOutputPortsOf(CANVAS_SURFACE_NODE_TYPE).map((port) => port.id)).toEqual(['out'])

    const style = getCanvasNodeSpec(CANVAS_STYLE_NODE_TYPE)
    expect(style.label).toBe('画布样式')
    expect(canvasInputPortsOf(CANVAS_STYLE_NODE_TYPE)).toEqual([])
    expect(canvasOutputPortsOf(CANVAS_STYLE_NODE_TYPE)).toEqual([])
    expect(style.configFields?.[0]?.options?.map((option) => option.value)).toEqual(
      CANVAS_STYLE_PRESETS.map((preset) => preset.id),
    )

    const action = getCanvasNodeSpec(CANVAS_ACTION_NODE_TYPE)
    expect(action.label).toBe('功能调用')
    expect(canvasOutputPortsOf(CANVAS_ACTION_NODE_TYPE)[0]?.dataType).toBe('artifact')
    expect(CANVAS_NODE_SPECS.some((spec) => spec.type === CANVAS_SURFACE_NODE_TYPE)).toBe(true)
  })
})

describe('能力检索与一键落节点', () => {
  it('按中文关键词命中功能界面、样式与动作', () => {
    const schedule = searchCanvasCapabilities('课表')
    expect(schedule[0]?.id).toBe('screen:EduSchedule')
    expect(schedule[0]?.nodeType).toBe(CANVAS_SURFACE_NODE_TYPE)
    expect(schedule[0]?.prefill.route).toBe('EduSchedule')
    expect(schedule[0]?.prefill.path).toBe('/edu/schedule')

    expect(searchCanvasCapabilities('紧凑')[0]?.id).toBe('style:compact')
    expect(searchCanvasCapabilities('style focus').map((item) => item.id)).toContain('style:focus')
    expect(searchCanvasCapabilities('能力检索')[0]?.id).toBe('action:capabilities')
    expect(searchCanvasCapabilities('排版').map((item) => item.id)).toContain('action:apply')
  })

  it('kind 过滤与 limit 生效,空查询按目录顺序返回', () => {
    const styles = searchCanvasCapabilities('', { kind: 'style' })
    expect(styles.map((item) => item.id)).toEqual(CANVAS_STYLE_PRESETS.map((p) => `style:${p.id}`))
    expect(searchCanvasCapabilities('', { limit: 3 })).toHaveLength(3)
    expect(searchCanvasCapabilities('不存在的关键词xyz')).toEqual([])
  })

  it('getCanvasCapability 支持完整 ID 与裸节点类型,种子预填节点数据', () => {
    const screen = getCanvasCapability('screen:EduEnrollment')
    expect(screen?.label).toBe('报名')
    expect(canvasCapabilityNodeSeed(screen!)).toEqual({
      type: CANVAS_SURFACE_NODE_TYPE,
      title: '报名',
      data: {
        route: 'EduEnrollment',
        label: '报名',
        path: '/edu/edu-management/enrollment',
      },
    })
    const style = getCanvasCapability('style:compact')
    expect(canvasCapabilityNodeSeed(style!)).toEqual({
      type: CANVAS_STYLE_NODE_TYPE,
      title: '紧凑',
      data: { preset: 'compact' },
    })
    const action = getCanvasCapability('action:auto_layout')
    expect(action).toBeNull()
    expect(getCanvasCapability('action:apply')?.nodeType).toBe(CANVAS_ACTION_NODE_TYPE)
    expect(getCanvasCapability('text')?.id).toBe('node:text')
    expect(getCanvasCapability('')).toBeNull()
  })
})

describe('画布样式预设', () => {
  it('取层级最高的画布样式节点,缺失或非法值回落默认预设', () => {
    const empty = createEmptyCanvasDocument('样式')
    expect(canvasStylePresetOfDocument(empty).id).toBe('default')

    const lower = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { z: 2, data: { preset: 'compact' } },
    )
    const higher = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { z: 9, data: { preset: 'focus' } },
    )
    const doc = { ...empty, nodes: [higher, lower] }
    expect(canvasStylePresetOfDocument(doc).id).toBe('focus')
    expect(getCanvasStylePreset('unknown').id).toBe('default')
    expect(canvasStyleCssVars(getCanvasStylePreset('spacious'))).toEqual({
      '--canvas-node-radius': '14px',
      '--canvas-grid-gap': '36px',
      '--canvas-grid-size': '1.5px',
    })
  })
})

describe('功能界面节点打开目标解析', () => {
  it('优先按 route 解析,只有 path 的旧节点按 Web 路径反查同一路由', () => {
    const byRoute = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { route: 'EduSchedule', label: '课程表' } },
    )
    expect(canvasSurfaceTargetOf(byRoute)).toEqual({
      route: 'EduSchedule',
      label: '课程表',
      path: '/edu/schedule',
      mobileOnly: false,
    })

    const byPath = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { path: '/edu/schedule' } },
    )
    expect(canvasSurfaceTargetOf(byPath)).toEqual({
      route: 'EduSchedule',
      label: '课表',
      path: '/edu/schedule',
      mobileOnly: false,
    })
  })

  it('移动端专属界面标记 mobileOnly,未知路由/非功能界面节点返回 null', () => {
    const mobileOnly = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { route: 'Share' } },
    )
    expect(canvasSurfaceTargetOf(mobileOnly)).toMatchObject({
      route: 'Share',
      path: '',
      mobileOnly: true,
    })

    expect(
      canvasSurfaceTargetOf(
        createCanvasNode(
          CANVAS_SURFACE_NODE_TYPE,
          { x: 0, y: 0 },
          { data: { route: 'UnknownRoute' } },
        ),
      ),
    ).toBeNull()
    expect(
      canvasSurfaceTargetOf(
        createCanvasNode(CANVAS_SURFACE_NODE_TYPE, { x: 0, y: 0 }, { data: {} }),
      ),
    ).toBeNull()
    expect(canvasSurfaceTargetOf(createCanvasNode('text', { x: 0, y: 0 }, { data: {} }))).toBeNull()
    expect(canvasSurfaceTargetOf(null)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
