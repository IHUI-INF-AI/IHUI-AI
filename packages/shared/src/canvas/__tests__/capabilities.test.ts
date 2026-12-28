// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { FUNCTION_CATALOG } from '../../data/function-catalog'
import {
  FUNCTION_CATALOG_RN_ONLY_ROUTES,
  FUNCTION_CATALOG_WEB_PATHS,
} from '../../data/function-catalog/web-paths.generated'
import { CAPABILITY_CATALOG } from '../../capabilities/catalog'
import { CANVAS_WEB_SCREEN_ROUTES } from '../../data/function-catalog/web-screens.generated'
import {
  AI_PANEL_TOOL_TABS,
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_AI_ACTION_IDS,
  CANVAS_AI_ASYNC_ACTION_IDS,
  CANVAS_CAPABILITIES,
  CANVAS_FUNCTION_ACTIONS,
  CANVAS_NODE_ACTION_IDS,
  CANVAS_NODE_SPECS,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_PRESETS,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  canvasCapabilityCounts,
  canvasCapabilityNodeSeed,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  canvasSiteCapabilityContextOf,
  canvasSiteCapabilityInvocationLabelOf,
  canvasSiteCapabilityInvocationOf,
  canvasSiteCapabilityOpenTargetOf,
  canvasStyleContextOf,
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
  it('覆盖全部功能界面、全站页面、全站能力、AI 面板、样式预设、功能动作与节点物料', () => {
    const counts = canvasCapabilityCounts()
    const coveredWebPaths = new Set<string>(Object.values(FUNCTION_CATALOG_WEB_PATHS))
    const siteScreens = CANVAS_WEB_SCREEN_ROUTES.filter((route) => !coveredWebPaths.has(route.path))
    expect(siteScreens.length).toBeGreaterThan(0)
    expect(counts.screen).toBe(FUNCTION_CATALOG.length + siteScreens.length)
    expect(counts.site).toBe(CAPABILITY_CATALOG.length)
    expect(counts.panel).toBe(AI_PANEL_TOOL_TABS.length + 1)
    expect(counts.style).toBe(CANVAS_STYLE_PRESETS.length)
    expect(counts.action).toBe(CANVAS_NODE_ACTION_IDS.length)
    expect(counts.node).toBeGreaterThanOrEqual(30)
    expect(
      counts.screen + counts.site + counts.panel + counts.style + counts.action + counts.node,
    ).toBe(CANVAS_CAPABILITIES.length)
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
    const catalogScreens = CANVAS_CAPABILITIES.filter(
      (item) => item.kind === 'screen' && !item.id.startsWith('screen:web:'),
    )
    expect(catalogScreens.map((item) => item.ref)).toHaveLength(FUNCTION_CATALOG.length)
    // 功能界面能力:除显式声明的移动端专属路由外,必须带真实站内 Web 路径,否则画布节点无法内嵌。
    const rnOnly = new Set<string>(FUNCTION_CATALOG_RN_ONLY_ROUTES)
    for (const capability of catalogScreens) {
      const webPath = FUNCTION_CATALOG_WEB_PATHS[capability.ref]
      if (rnOnly.has(capability.ref)) {
        expect(capability.prefill.path).toBeUndefined()
        expect(capability.description).toContain('移动端专属')
      } else {
        expect(webPath).toMatch(/^\/[^:]+$/)
        expect(capability.prefill.path).toBe(webPath)
      }
    }
    // 全站页面能力:逐条带真实站内路径,与功能目录不重复;只带 path+label(Web 内嵌),不冒充原生功能路由
    const siteScreenCaps = CANVAS_CAPABILITIES.filter(
      (item) => item.kind === 'screen' && item.id.startsWith('screen:web:'),
    )
    expect(siteScreenCaps.map((item) => item.ref)).toEqual(siteScreens.map((route) => route.path))
    for (const capability of siteScreenCaps) {
      expect(capability.id).toBe(`screen:web:${capability.ref}`)
      expect(capability.nodeType).toBe(CANVAS_SURFACE_NODE_TYPE)
      expect(capability.prefill.path).toBe(capability.ref)
      expect(capability.prefill.route).toBeUndefined()
      expect(String(capability.prefill.label).length).toBeGreaterThan(0)
      expect(capability.ref.startsWith('/')).toBe(true)
      expect(capability.ref.startsWith('//')).toBe(false)
      expect(capability.description).toContain('Web 端')
      expect(coveredWebPaths.has(capability.ref)).toBe(false)
    }
    // 全站能力目录能力:逐条对应 CAPABILITY_CATALOG,落成 site:capability 节点并预填能力 ID + 空参数
    const siteCapabilities = CANVAS_CAPABILITIES.filter((item) => item.kind === 'site')
    expect(siteCapabilities).toHaveLength(CAPABILITY_CATALOG.length)
    expect(siteCapabilities.map((item) => item.ref)).toEqual(
      CAPABILITY_CATALOG.map((capability) => capability.id),
    )
    for (const capability of siteCapabilities) {
      const catalogEntry = CAPABILITY_CATALOG.find((entry) => entry.id === capability.ref)
      expect(catalogEntry).toBeTruthy()
      expect(capability.id).toBe(`site:${capability.ref}`)
      expect(capability.label).toBe(catalogEntry!.title)
      expect(capability.nodeType).toBe(CANVAS_SITE_CAPABILITY_NODE_TYPE)
      expect(capability.prefill).toEqual({ capability: capability.ref, args: '{}' })
      expect(capability.group).toContain('全站能力 · ')
      expect(capability.description).toContain('状态：')
      if (catalogEntry!.agentTool) expect(capability.keywords).toContain(catalogEntry!.agentTool)
      if (catalogEntry!.uiHref) expect(capability.keywords).toContain(catalogEntry!.uiHref)
    }
    const fileCap = searchCanvasCapabilities('file:asset')[0]
    expect(fileCap?.id).toBe('node:file:asset')
    expect(fileCap?.prefill).toEqual({})
  })

  it('全站能力可按标题/工具名/页面路径/状态检索并一键落 site:capability 节点', () => {
    expect(searchCanvasCapabilities('AI 出稿')[0]?.id).toBe('site:content.generate')
    expect(searchCanvasCapabilities('generate_content').map((item) => item.id)).toContain(
      'site:content.generate',
    )
    expect(searchCanvasCapabilities('合规自检').map((item) => item.id)).toContain(
      'site:content.compliance',
    )
    expect(searchCanvasCapabilities('/ai-generation').map((item) => item.id)).toContain(
      'site:content.generate',
    )
    const agentReady = searchCanvasCapabilities('Agent 可调用', { kind: 'site' })
    expect(agentReady).toHaveLength(CAPABILITY_CATALOG.length)
    expect(agentReady.every((item) => item.kind === 'site')).toBe(true)
    const generate = getCanvasCapability('site:content.generate')
    expect(generate?.nodeType).toBe(CANVAS_SITE_CAPABILITY_NODE_TYPE)
    expect(canvasCapabilityNodeSeed(generate!)).toEqual({
      type: CANVAS_SITE_CAPABILITY_NODE_TYPE,
      title: 'AI 出稿',
      data: { capability: 'content.generate', args: '{}' },
    })
    const spec = getCanvasNodeSpec(CANVAS_SITE_CAPABILITY_NODE_TYPE)
    expect(spec.label).toBe('全站能力')
    expect(spec.group).toBe('界面与能力')
    expect(canvasInputPortsOf(CANVAS_SITE_CAPABILITY_NODE_TYPE).map((port) => port.id)).toEqual([
      'in',
    ])
    expect(canvasOutputPortsOf(CANVAS_SITE_CAPABILITY_NODE_TYPE).map((port) => port.id)).toEqual([
      'out',
    ])
    expect(spec.configFields?.[0]?.options?.map((option) => option.value)).toEqual(
      CAPABILITY_CATALOG.map((capability) => capability.id),
    )
  })

  it('全站能力节点调用就绪度:必填/类型/非对象/未知字段与不可调用状态如实给出', () => {
    const ready = canvasSiteCapabilityInvocationOf('content.generate', '{"brief":"开学通知"}')
    expect(ready).toMatchObject({
      callable: true,
      state: 'ready',
      reason: '调用参数已就绪',
      tool: 'generate_content',
      uiHref: '/ai-generation',
      args: { brief: '开学通知' },
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    })

    const missing = canvasSiteCapabilityInvocationOf('content.generate', '{"platform":"小红书"}')
    expect(missing).toMatchObject({
      callable: false,
      state: 'missing-args',
      missingRequiredFields: ['brief'],
      invalidFields: [],
    })
    expect(missing.reason).toContain('brief')
    expect(canvasSiteCapabilityInvocationOf('content.generate', '{"brief":"   "}').state).toBe(
      'missing-args',
    )

    const invalid = canvasSiteCapabilityInvocationOf(
      'content.generate',
      '{"brief":"开学通知","max_chars":"很多"}',
    )
    expect(invalid).toMatchObject({
      callable: false,
      state: 'invalid-args',
      invalidFields: ['max_chars'],
      missingRequiredFields: [],
    })
    expect(invalid.reason).toContain('max_chars')

    const nonObject = canvasSiteCapabilityInvocationOf('content.generate', 'brief=开学通知')
    expect(nonObject).toMatchObject({
      callable: false,
      state: 'invalid-args',
      reason: '调用参数应为 JSON 对象',
    })

    const extra = canvasSiteCapabilityInvocationOf(
      'content.generate',
      '{"brief":"开学通知","unexpected":"x"}',
    )
    expect(extra).toMatchObject({
      callable: true,
      state: 'ready',
      unknownFields: ['unexpected'],
    })

    expect(canvasSiteCapabilityInvocationOf('content.rewrite', '{}')).toMatchObject({
      callable: false,
      state: 'missing-args',
      tool: 'rewrite_content',
      uiHref: '/ai-generation',
      missingRequiredFields: ['source', 'platform'],
    })
    expect(canvasSiteCapabilityInvocationOf('knowledge.export', '{}')).toMatchObject({
      callable: false,
      state: 'missing-args',
      tool: 'export_knowledge',
      uiHref: '/knowledge-base',
      missingRequiredFields: ['format'],
    })
    expect(canvasSiteCapabilityInvocationOf('not.exist', '{}')).toMatchObject({
      callable: false,
      state: 'unavailable',
      tool: null,
      uiHref: null,
    })
  })

  it('全站能力上下文直接携带结构化 invocation,未知能力返回 null', () => {
    const context = canvasSiteCapabilityContextOf('content.generate', '{"platform":"小红书"}')
    expect(context?.args).toEqual({ platform: '小红书' })
    expect(context?.invocation).toMatchObject({
      callable: false,
      state: 'missing-args',
      missingRequiredFields: ['brief'],
      tool: 'generate_content',
    })
    expect(canvasSiteCapabilityContextOf('not.exist', '{}')).toBeNull()
  })

  it('三类全域节点已注册规格:功能界面可连线、画布样式输出样式上下文、功能调用产出结果', () => {
    const screen = getCanvasNodeSpec(CANVAS_SURFACE_NODE_TYPE)
    expect(screen.label).toBe('功能界面')
    expect(screen.group).toBe('界面与能力')
    expect(canvasInputPortsOf(CANVAS_SURFACE_NODE_TYPE).map((port) => port.id)).toEqual(['in'])
    expect(canvasOutputPortsOf(CANVAS_SURFACE_NODE_TYPE).map((port) => port.id)).toEqual(['out'])

    const style = getCanvasNodeSpec(CANVAS_STYLE_NODE_TYPE)
    expect(style.label).toBe('画布样式')
    expect(canvasInputPortsOf(CANVAS_STYLE_NODE_TYPE)).toEqual([])
    expect(canvasOutputPortsOf(CANVAS_STYLE_NODE_TYPE)).toEqual([
      { id: 'out', label: '样式上下文', dataType: 'any', required: true },
    ])
    expect(style.producesOutput).toBe(true)
    expect(style.configFields?.[0]?.options?.map((option) => option.value)).toEqual(
      CANVAS_STYLE_PRESETS.map((preset) => preset.id),
    )

    const action = getCanvasNodeSpec(CANVAS_ACTION_NODE_TYPE)
    expect(action.label).toBe('功能调用')
    expect(canvasOutputPortsOf(CANVAS_ACTION_NODE_TYPE)[0]?.dataType).toBe('artifact')
    expect(CANVAS_NODE_SPECS.some((spec) => spec.type === CANVAS_SURFACE_NODE_TYPE)).toBe(true)

    const siteCapability = getCanvasNodeSpec(CANVAS_SITE_CAPABILITY_NODE_TYPE)
    expect(siteCapability.label).toBe('全站能力')
    expect(siteCapability.group).toBe('界面与能力')
    expect(siteCapability.producesOutput).toBe(true)
    expect(canvasInputPortsOf(CANVAS_SITE_CAPABILITY_NODE_TYPE).map((port) => port.id)).toEqual([
      'in',
    ])
    expect(canvasOutputPortsOf(CANVAS_SITE_CAPABILITY_NODE_TYPE)).toEqual([
      { id: 'out', label: '能力上下文', dataType: 'artifact', required: true },
    ])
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

  it('全站页面也能被检索并落成功能界面节点(管理后台中文名与分组中文名可搜)', () => {
    const announcements = searchCanvasCapabilities('公告管理')
    expect(announcements[0]?.id).toBe('screen:web:/admin/announcements')
    expect(announcements[0]?.nodeType).toBe(CANVAS_SURFACE_NODE_TYPE)
    expect(canvasCapabilityNodeSeed(announcements[0]!)).toEqual({
      type: CANVAS_SURFACE_NODE_TYPE,
      title: '公告管理',
      data: { path: '/admin/announcements', label: '公告管理' },
    })
    expect(searchCanvasCapabilities('操作日志').map((item) => item.id)).toContain(
      'screen:web:/admin/system/operation-logs',
    )
    // 顶级分组中文名(设置)也能搜到该分组下的全站页面
    expect(
      searchCanvasCapabilities('设置', { kind: 'screen' }).some((item) =>
        item.id.startsWith('screen:web:/settings/'),
      ),
    ).toBe(true)
    // 功能目录已覆盖的页面不再重复出条目
    expect(getCanvasCapability('screen:web:/edu/schedule')).toBeNull()
    expect(getCanvasCapability('screen:EduSchedule')?.prefill.path).toBe('/edu/schedule')
    const capability = getCanvasCapability('screen:web:/admin/announcements')
    expect(capability?.prefill.path).toBe('/admin/announcements')
    expect(capability?.prefill.route).toBeUndefined()
    expect(capability?.group).toBe('全站页面 · 管理后台')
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

  it('canvasStyleContextOf 汇总当前样式预设,非法/缺失回落默认,非样式节点返回 null', () => {
    const compact = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { preset: 'compact' } },
    )
    expect(canvasStyleContextOf(compact)).toEqual({
      kind: 'style',
      preset: 'compact',
      label: '紧凑',
      description: '更小的圆角与更密的点阵,一屏放下更多节点',
      nodeRadius: 4,
      gridGap: 16,
      gridSize: 1,
      hideMiniMap: false,
    })

    const focus = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { preset: 'focus' } },
    )
    expect(canvasStyleContextOf(focus)).toMatchObject({
      preset: 'focus',
      label: '专注',
      nodeRadius: 6,
      hideMiniMap: true,
    })

    const fallback = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { preset: 'unknown' } },
    )
    expect(canvasStyleContextOf(fallback)).toMatchObject({ preset: 'default', nodeRadius: 8 })
    expect(canvasStyleContextOf(createCanvasNode('text', { x: 0, y: 0 }))).toBeNull()
    expect(canvasStyleContextOf(null)).toBeNull()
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

describe('全站能力节点功能页面入口与就绪标签', () => {
  it('按能力目录 uiHref 解析入口,路径命中功能目录时带原生 route', () => {
    const rewrite = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { capability: 'content.rewrite' } },
    )
    expect(canvasSiteCapabilityOpenTargetOf(rewrite)).toEqual({
      label: '按平台改写',
      path: '/ai-generation',
      route: '',
    })

    const translate = createCanvasNode(
      CANVAS_SITE_CAPABILITY_NODE_TYPE,
      { x: 0, y: 0 },
      { data: { capability: 'content.translate' } },
    )
    expect(canvasSiteCapabilityOpenTargetOf(translate)).toEqual({
      label: '多语翻译',
      path: '/tools',
      route: 'Tools',
    })
  })

  it('非全站能力节点或未知能力返回 null;就绪状态有统一中文标签', () => {
    expect(
      canvasSiteCapabilityOpenTargetOf(createCanvasNode('text', { x: 0, y: 0 }, { data: {} })),
    ).toBeNull()
    expect(
      canvasSiteCapabilityOpenTargetOf(
        createCanvasNode(
          CANVAS_SITE_CAPABILITY_NODE_TYPE,
          { x: 0, y: 0 },
          { data: { capability: 'not.exist' } },
        ),
      ),
    ).toBeNull()
    expect(canvasSiteCapabilityInvocationLabelOf('ui-only')).toBe('仅界面可用')
    expect(canvasSiteCapabilityInvocationLabelOf('missing-args')).toBe('需补全参数')
    expect(canvasSiteCapabilityInvocationLabelOf('ready')).toBe('可调用')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
