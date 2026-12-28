// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterEach } from 'vitest'
import {
  AI_FLOAT_DEFAULT_HEIGHT,
  AI_FLOAT_DEFAULT_WIDTH,
  AI_FLOAT_MAX_DEFAULT_WIDTH,
  AI_FLOAT_MARGIN,
  AI_FLOAT_MIN_HEIGHT,
  AI_FLOAT_MIN_WIDTH,
  AI_FLOAT_SNAP_DISTANCE,
  clampFabPosition,
  clampFloatPosition,
  classifyFloatSnap,
  defaultFloatHeightFor,
  defaultFloatWidthFor,
  floatXForStickyEdge,
  getFloatMinHeight,
  getFloatSize,
  getFloatXRange,
  getPanelBucket,
  planFormMigration,
  resizeFloatRect,
  resolveFloatRect,
  snapDistanceFor,
  snapFabPosition,
  snapFloatPosition,
  shouldAutoCollapseFloat,
  stickyEdgeOfFloat,
  type AiPanelFormSnapshot,
  type AiFloatRect,
} from '../ai-panel-bucket'
import { useAiPanelStore } from '@/stores/ai-panel'

describe('getPanelBucket(形态档唯一真相源)', () => {
  it('断点边界:639 及以下 = sheet,640–1279 = float,1280 起 = docked', () => {
    expect(getPanelBucket(320)).toBe('sheet')
    expect(getPanelBucket(639)).toBe('sheet')
    expect(getPanelBucket(640)).toBe('float')
    expect(getPanelBucket(718)).toBe('float')
    expect(getPanelBucket(1279)).toBe('float')
    expect(getPanelBucket(1280)).toBe('docked')
    expect(getPanelBucket(1920)).toBe('docked')
  })

  it('非法宽度回落到 docked(与 SSR 首帧一致,不制造第三种形态)', () => {
    expect(getPanelBucket(Number.NaN)).toBe('docked')
    expect(getPanelBucket(0)).toBe('docked')
    expect(getPanelBucket(-1)).toBe('docked')
  })
})

describe('defaultFloatWidthFor(默认宽度 = 最小宽度 = 400,不随视口浮动)', () => {
  it('常见屏宽档位一律 400', () => {
    expect(defaultFloatWidthFor(1200)).toBe(400)
    expect(defaultFloatWidthFor(1000)).toBe(400)
    expect(defaultFloatWidthFor(900)).toBe(400)
    expect(defaultFloatWidthFor(800)).toBe(400)
    expect(defaultFloatWidthFor(1600)).toBe(400)
  })

  it('拿不到视口宽度时退回 400(SSR/脏值兜底)', () => {
    expect(defaultFloatWidthFor(Number.NaN)).toBe(AI_FLOAT_DEFAULT_WIDTH)
    expect(defaultFloatWidthFor(0)).toBe(AI_FLOAT_DEFAULT_WIDTH)
  })

  it('防回退:浮窗默认档、默认上限、最小档与停靠默认/最小宽度全部对齐 400', () => {
    expect(AI_FLOAT_DEFAULT_WIDTH).toBe(400)
    expect(AI_FLOAT_MAX_DEFAULT_WIDTH).toBe(400)
    expect(AI_FLOAT_MIN_WIDTH).toBe(400)
  })
})

describe('getFloatSize', () => {
  it('常规视口:宽 = 默认 400 + 高 = 屏高 88%(1280×800 → 400×704)', () => {
    expect(getFloatSize(1280, 800)).toEqual({
      width: AI_FLOAT_MAX_DEFAULT_WIDTH,
      height: 704,
    })
  })

  it('矮视口:88% 屏高优先,不越 8px 边距', () => {
    // 500 × 0.88 = 440,仍在 [最小 360, 484] 内 ⇒ 440(不再顶到 484 的满高)
    expect(getFloatSize(1280, 500)).toEqual({
      width: AI_FLOAT_MAX_DEFAULT_WIDTH,
      height: 440,
    })
  })

  it('窄视口:宽度按视口收小,不越界', () => {
    expect(getFloatSize(300, 800).width).toBe(300 - AI_FLOAT_MARGIN * 2)
  })

  it('优先用户缩放后的尺寸', () => {
    expect(getFloatSize(1440, 900, { width: 720, height: 820 })).toEqual({
      width: 720,
      height: 820,
    })
  })

  it('缩放尺寸低于最小档时抬到最小档(但仍不得越界)', () => {
    expect(getFloatSize(1280, 800, { width: 100, height: 100 })).toEqual({
      width: AI_FLOAT_MIN_WIDTH,
      height: AI_FLOAT_MIN_HEIGHT,
    })
    // 视口本身就小于最小档:以视口为准,而不是硬撑出屏幕
    expect(getFloatSize(300, 200, { width: 100, height: 100 })).toEqual({
      width: 300 - AI_FLOAT_MARGIN * 2,
      height: 200 - AI_FLOAT_MARGIN * 2,
    })
  })

  it('非法持久化值回落到默认尺寸(手改 localStorage 不炸布局)', () => {
    expect(
      getFloatSize(1280, 800, { width: Number.NaN, height: Number.POSITIVE_INFINITY }),
    ).toEqual({ width: AI_FLOAT_MAX_DEFAULT_WIDTH, height: 704 })
  })

  it('高度持久化值 0 视为未设置,走屏高 88%(不被收成最小档)', () => {
    expect(getFloatSize(1280, 800, { width: 400, height: 0 }).height).toBe(704)
  })
})

describe('defaultFloatHeightFor(默认高度 = 屏高 88%)', () => {
  it('按视口 88% 取整', () => {
    expect(defaultFloatHeightFor(1000)).toBe(880)
    expect(defaultFloatHeightFor(768)).toBe(676)
    expect(defaultFloatHeightFor(1440)).toBe(1267)
    expect(defaultFloatHeightFor(800)).toBe(704)
  })

  it('小屏仍受最小高度与 8px 边距双向夹住', () => {
    // 400 × 0.88 = 352,但最小档 360 ⇒ 抬到 360
    expect(defaultFloatHeightFor(400)).toBe(360)
    // 300 × 0.88 = 264,最小档 360 已超视口上限 284 ⇒ 以视口上限为准,不撑出屏幕
    expect(defaultFloatHeightFor(300)).toBe(300 - AI_FLOAT_MARGIN * 2)
  })

  it('拿不到视口高度时退回固定 600(SSR/脏值兜底)', () => {
    expect(defaultFloatHeightFor(Number.NaN)).toBe(AI_FLOAT_DEFAULT_HEIGHT)
    expect(defaultFloatHeightFor(0)).toBe(AI_FLOAT_DEFAULT_HEIGHT)
    expect(defaultFloatHeightFor(-1)).toBe(AI_FLOAT_DEFAULT_HEIGHT)
  })
})

describe('getFloatMinHeight(小屏最小档自适应)', () => {
  it('常规视口:理想档 520 原样返回', () => {
    expect(getFloatMinHeight(1000)).toBe(AI_FLOAT_MIN_HEIGHT)
    expect(getFloatMinHeight(768)).toBe(AI_FLOAT_MIN_HEIGHT) // 72% = 553 → 封顶 520
  })

  it('矮视口:按 72% 屏高收口,最低 360(空态自动进 compact 档)', () => {
    expect(getFloatMinHeight(700)).toBe(504)
    expect(getFloatMinHeight(600)).toBe(432)
    expect(getFloatMinHeight(400)).toBe(360)
  })

  it('非法高度回落到理想档,不产生 0 高窗口', () => {
    expect(getFloatMinHeight(Number.NaN)).toBe(AI_FLOAT_MIN_HEIGHT)
    expect(getFloatMinHeight(0)).toBe(AI_FLOAT_MIN_HEIGHT)
  })

  it('接入 getFloatSize / resizeFloatRect:700 屏高时用户想拉更矮也只到 504', () => {
    expect(getFloatSize(1200, 700, { width: 400, height: 300 }).height).toBe(504)
    const rect = resizeFloatRect({ x: 8, y: 8, width: 400, height: 520 }, 's', -1, -900, 1200, 700)
    expect(rect.height).toBe(504)
  })
})

describe('clampFloatPosition', () => {
  it('左上越界收回到 8px 边距', () => {
    expect(clampFloatPosition(-500, -500, 1280, 800)).toEqual({ x: 8, y: 8 })
  })

  it('右下用**浮窗宽度**收口,而不是停靠宽度', () => {
    // 1280 宽视口默认宽 400:1280 - 400 - 8 = 872
    const { x } = clampFloatPosition(5000, 0, 1280, 800)
    expect(x).toBe(1280 - AI_FLOAT_MAX_DEFAULT_WIDTH - AI_FLOAT_MARGIN)
  })

  it('右下的纵向用**面板高度**(800 屏默认 704)收口,而不是只留 120px', () => {
    // 800 - 704 - 8 = 88;历史上限 innerHeight-120=680(允许大半屏出界)
    const { y } = clampFloatPosition(0, 5000, 1280, 800)
    expect(y).toBe(88)
  })

  it('视口比面板还小时:x/y 不小于 8,面板可被容纳范围内尽量靠左上', () => {
    const pos = clampFloatPosition(300, 300, 360, 300)
    expect(pos.x).toBe(AI_FLOAT_MARGIN)
    expect(pos.y).toBe(AI_FLOAT_MARGIN)
  })

  it('按用户缩放后的尺寸收口右下边界', () => {
    expect(clampFloatPosition(5000, 5000, 1280, 800, { width: 720, height: 700 })).toEqual({
      x: 1280 - 720 - AI_FLOAT_MARGIN,
      y: 800 - 700 - AI_FLOAT_MARGIN,
    })
  })
})

describe('resolveFloatRect', () => {
  const anchor = { left: 256, bottom: 784 } // 工作区左下角(视口高 800 - 16)

  it('未初始化(-1)时从锚点向上展开:底边贴锚点', () => {
    const rect = resolveFloatRect({ x: -1, y: -1 }, anchor, 1280, 800)
    expect(rect).toEqual({ x: 256, y: 80, width: AI_FLOAT_MAX_DEFAULT_WIDTH, height: 704 })
    expect(rect.y + rect.height).toBe(784)
  })

  it('已初始化时保留用户坐标,但仍经过收口', () => {
    // 88% 屏高下纵向合法区间是 [8, 88],y=60 才验得到"保留用户坐标"
    expect(resolveFloatRect({ x: 500, y: 60 }, anchor, 1280, 800)).toEqual({
      x: 500,
      y: 60,
      width: AI_FLOAT_MAX_DEFAULT_WIDTH,
      height: 704,
    })
    expect(resolveFloatRect({ x: 9999, y: 9999 }, anchor, 1280, 800)).toEqual({
      x: 1280 - AI_FLOAT_MAX_DEFAULT_WIDTH - AI_FLOAT_MARGIN,
      y: 88,
      width: AI_FLOAT_MAX_DEFAULT_WIDTH,
      height: 704,
    })
  })

  it('视口变窄后同一坐标仍落在可视区内(resize 重新收口的依据)', () => {
    const before = resolveFloatRect({ x: 900, y: 300 }, anchor, 1440, 900)
    const after = resolveFloatRect(before, anchor, 1000, 700)
    expect(after.x + after.width).toBeLessThanOrEqual(1000 - AI_FLOAT_MARGIN)
    expect(after.y + after.height).toBeLessThanOrEqual(700 - AI_FLOAT_MARGIN)
  })

  it('带用户缩放尺寸时按该尺寸定位(未初始化仍从锚点向上展开)', () => {
    expect(
      resolveFloatRect({ x: -1, y: -1 }, anchor, 1280, 800, { width: 720, height: 700 }),
    ).toEqual({ x: 256, y: 84, width: 720, height: 700 })
  })
})

describe('resizeFloatRect(八向拉伸)', () => {
  const base: AiFloatRect = { x: 200, y: 100, width: 360, height: 600 }
  const vw = 1280
  const vh = 800

  it('东/南边:只改宽高,左上角不动', () => {
    expect(resizeFloatRect(base, 'e', 80, 0, vw, vh)).toEqual({
      x: 200,
      y: 100,
      width: 440,
      height: 600,
    })
    expect(resizeFloatRect(base, 's', 0, 50, vw, vh)).toEqual({
      x: 200,
      y: 100,
      width: AI_FLOAT_MIN_WIDTH,
      height: 650,
    })
  })

  it('西/北边:拖的是移动边,对侧边(右/下)固定', () => {
    const west = resizeFloatRect(base, 'w', -60, 0, vw, vh)
    expect(west).toEqual({ x: 140, y: 100, width: 420, height: 600 })
    expect(west.x + west.width).toBe(base.x + base.width)

    const north = resizeFloatRect(base, 'n', 0, -80, vw, vh)
    expect(north).toEqual({ x: 200, y: 20, width: AI_FLOAT_MIN_WIDTH, height: 680 })
    expect(north.y + north.height).toBe(base.y + base.height)
  })

  it('四角:两个方向同时生效', () => {
    expect(resizeFloatRect(base, 'se', 40, 40, vw, vh)).toEqual({
      x: 200,
      y: 100,
      width: 400,
      height: 640,
    })
    expect(resizeFloatRect(base, 'nw', -40, -40, vw, vh)).toEqual({
      x: 160,
      y: 60,
      width: 400,
      height: 640,
    })
  })

  it('缩小到最小档就停住,不会把面板拖没', () => {
    const tiny = resizeFloatRect(base, 'se', -9999, -9999, vw, vh)
    expect(tiny).toEqual({
      x: 200,
      y: 100,
      width: AI_FLOAT_MIN_WIDTH,
      height: AI_FLOAT_MIN_HEIGHT,
    })
  })

  it('放大不越界:东/南边到 8px 边距为止', () => {
    const big = resizeFloatRect(base, 'se', 9999, 9999, vw, vh)
    expect(big.x).toBe(200)
    expect(big.y).toBe(100)
    expect(big.x + big.width).toBe(vw - AI_FLOAT_MARGIN)
    expect(big.y + big.height).toBe(vh - AI_FLOAT_MARGIN)
  })

  it('西/北边拖出视口时停在 8px 边距,对侧边仍固定', () => {
    const west = resizeFloatRect(base, 'w', -9999, 0, vw, vh)
    expect(west.x).toBe(AI_FLOAT_MARGIN)
    expect(west.x + west.width).toBe(base.x + base.width)

    const north = resizeFloatRect(base, 'n', 0, -9999, vw, vh)
    expect(north.y).toBe(AI_FLOAT_MARGIN)
    expect(north.y + north.height).toBe(base.y + base.height)
  })
})

/**
 * openPanel 是全部外部入口(历史点击 / 会话列表 / 用户行待决策 / 新建任务)的唯一出口。
 * 回归目标:停靠位在 640–1279 不存在时,openPanel 绝不能只把 open 置 true ——
 * 那正是「点了没反应」的历史 P0(open=true 但整块 display:none)。
 */
describe('openPanel 桶感知(全入口可见性回归)', () => {
  const setViewportWidth = (value: number) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value })
  }

  afterEach(() => {
    setViewportWidth(1440)
    useAiPanelStore.setState({
      open: false,
      floatMode: false,
      floatMinimized: false,
      floatCollapsed: false,
    })
  })

  it('640–1279:强制浮窗并复位折叠 / 最小化', () => {
    setViewportWidth(718)
    useAiPanelStore.setState({
      open: false,
      floatMode: false,
      floatMinimized: true,
      floatCollapsed: true,
    })
    useAiPanelStore.getState().openPanel()
    expect(useAiPanelStore.getState()).toMatchObject({
      open: true,
      floatMode: true,
      floatMinimized: false,
      floatCollapsed: false,
    })
  })

  it('<640:同样强制浮窗(手机全屏抽屉)', () => {
    setViewportWidth(390)
    useAiPanelStore.setState({ open: false, floatMode: false })
    useAiPanelStore.getState().openPanel()
    expect(useAiPanelStore.getState()).toMatchObject({ open: true, floatMode: true })
  })

  it('≥1280:保留用户的停靠偏好,不硬塞浮窗', () => {
    setViewportWidth(1440)
    useAiPanelStore.setState({ open: false, floatMode: false, floatMinimized: true })
    useAiPanelStore.getState().openPanel()
    expect(useAiPanelStore.getState()).toMatchObject({
      open: true,
      floatMode: false,
      floatMinimized: false,
    })
  })
})

describe('snapFloatPosition(松手吸边)', () => {
  it('左侧阈值内吸到左边距', () => {
    expect(snapFloatPosition(20, 100, 1280, 800).x).toBe(AI_FLOAT_MARGIN)
  })

  it('右侧阈值内吸到右边距', () => {
    // 右边界 = 1280 - 默认宽 400 - 8 = 872;输入 860 距边缘 12px ⇒ 进入吸边带
    expect(snapFloatPosition(860, 60, 1280, 800)).toEqual({
      x: 1280 - AI_FLOAT_MAX_DEFAULT_WIDTH - AI_FLOAT_MARGIN,
      y: 60,
    })
  })

  it('中间位置不动(不误吸)', () => {
    expect(snapFloatPosition(500, 60, 1280, 800)).toEqual({ x: 500, y: 60 })
  })

  it('先钳制再吸附:越界坐标不会把面板吸出视口', () => {
    expect(snapFloatPosition(9999, 9999, 1280, 800)).toEqual({
      x: 1280 - AI_FLOAT_MAX_DEFAULT_WIDTH - AI_FLOAT_MARGIN,
      y: 88,
    })
  })

  it('窄视口左右边距几乎重合时不吸附(避免来回抖)', () => {
    expect(snapFloatPosition(10, 10, 380, 800)).toEqual(clampFloatPosition(10, 10, 380, 800))
  })
})

describe('clampFabPosition / snapFabPosition(FAB 独立拖拽)', () => {
  it('FAB 边界只按自身尺寸收口(不被浮窗 360 宽度锁在左侧带内)', () => {
    // 1280 - 48 - 8 = 1224;若误用浮窗宽度会得到 912(拖到右半屏就「拖不动」)
    expect(clampFabPosition(9999, 9999, 1280, 800)).toEqual({ x: 1224, y: 744 })
  })

  it('左上越界收回到 8px 边距', () => {
    expect(clampFabPosition(-100, -100, 1280, 800)).toEqual({ x: 8, y: 8 })
  })

  it('松手吸边:左/右阈值内贴边,中间不动', () => {
    expect(snapFabPosition(20, 300, 1280, 800)).toEqual({ x: 8, y: 300 })
    expect(snapFabPosition(1210, 300, 1280, 800)).toEqual({ x: 1224, y: 300 })
    expect(snapFabPosition(600, 300, 1280, 800)).toEqual({ x: 600, y: 300 })
  })

  it('窄视口左右边距重合时不吸附', () => {
    expect(snapFabPosition(10, 10, 50, 800)).toEqual(clampFabPosition(10, 10, 50, 800))
  })
})

describe('planFormMigration(跨档迁移计划)', () => {
  const base: AiPanelFormSnapshot = {
    floatMode: false,
    floatMinimized: false,
    floatCollapsed: false,
    workAreaCollapsed: false,
    workAreaFullscreen: false,
  }

  it('进入 float 档且 store 仍是停靠偏好:强制浮窗 + 记账为被动浮窗', () => {
    const plan = planFormMigration('float', base, false)
    expect(plan).toMatchObject({ floatMode: true, floatCollapsed: false, autoFloated: true })
    expect(plan.floatMinimized).toBeNull()
    expect(plan.resetWorkAreaCollapsed).toBe(false)
  })

  it('float 档:工作区折叠 / 工作面全屏都必须复位(浮窗不占 flex 位)', () => {
    const plan = planFormMigration(
      'float',
      { ...base, floatMode: true, workAreaCollapsed: true, workAreaFullscreen: true },
      true,
    )
    expect(plan.floatMode).toBeNull()
    expect(plan.resetWorkAreaCollapsed).toBe(true)
    expect(plan.resetWorkAreaFullscreen).toBe(true)
  })

  it('sheet 档:折叠输入条复位(否则 inset-0 透明遮罩锁死整页)', () => {
    const plan = planFormMigration(
      'sheet',
      { ...base, floatMode: true, floatCollapsed: true },
      true,
    )
    expect(plan.floatCollapsed).toBe(false)
    expect(plan.floatMode).toBeNull()
  })

  it('回到 docked:收回被动浮窗,并清掉浮窗期遗留的最小化', () => {
    const plan = planFormMigration(
      'docked',
      { ...base, floatMode: true, floatMinimized: true },
      true,
    )
    expect(plan).toMatchObject({
      floatMode: false,
      floatMinimized: false,
      floatCollapsed: false,
      autoFloated: false,
    })
  })

  it('回到 docked:用户手动点的浮窗不被收走', () => {
    const plan = planFormMigration(
      'docked',
      { ...base, floatMode: true, floatMinimized: false },
      false,
    )
    expect(plan.floatMode).toBeNull()
    expect(plan.autoFloated).toBe(false)
  })

  it('docked 档手动切浮窗:工作区折叠同样要复位(判据是形态,不是档位)', () => {
    const plan = planFormMigration(
      'docked',
      { ...base, floatMode: true, workAreaCollapsed: true, workAreaFullscreen: true },
      false,
    )
    expect(plan.resetWorkAreaCollapsed).toBe(true)
    expect(plan.resetWorkAreaFullscreen).toBe(true)
  })

  it('docked 停靠形态:工作区折叠是合法状态,不得复位', () => {
    const plan = planFormMigration(
      'docked',
      { ...base, workAreaCollapsed: true, workAreaFullscreen: true },
      false,
    )
    expect(plan.resetWorkAreaCollapsed).toBe(false)
    expect(plan.resetWorkAreaFullscreen).toBe(false)
    expect(plan.floatMode).toBeNull()
    expect(plan.floatMinimized).toBeNull()
  })

  it('浮窗档里 store 偏好是停靠:仍按本档强制浮窗,并记成被动浮窗(回 docked 自动收回)', () => {
    const plan = planFormMigration('float', { ...base, floatMode: false }, true)
    expect(plan.floatMode).toBe(true)
    expect(plan.autoFloated).toBe(true)
  })
})

describe('classifyFloatSnap(拖动吸附预告)', () => {
  const base = { x: 176, width: 400, viewportWidth: 1200, pointerY: 400, dy: 0 }

  it('指针进入最上 12px ⇒ top(松手最大化)', () => {
    expect(classifyFloatSnap({ ...base, pointerY: 6 })).toBe('top')
    expect(classifyFloatSnap({ ...base, pointerY: 12 })).toBe('top')
  })

  it('已在顶部 24px 内且确实往上推 ⇒ top;横拖不算', () => {
    expect(classifyFloatSnap({ ...base, pointerY: 20, dy: -14 })).toBe('top')
    // 窗口上沿被钳在 8px 时,横拖(pointerY 28 / dy≈0)不能被误判成最大化
    expect(classifyFloatSnap({ ...base, pointerY: 28, dy: 0 })).toBeNull()
    expect(classifyFloatSnap({ ...base, pointerY: 20, dy: -3 })).toBeNull()
  })

  it('贴左/右 24px 吸附带 ⇒ left / right', () => {
    expect(classifyFloatSnap({ ...base, x: 10 })).toBe('left')
    expect(classifyFloatSnap({ ...base, x: 792 })).toBe('right')
  })

  it('中间位置不预告', () => {
    expect(classifyFloatSnap({ ...base, x: 500 })).toBeNull()
  })
})

describe('吸附边记忆(stickyEdgeOfFloat / floatXForStickyEdge)', () => {
  const vw = 1200
  const vh = 1000
  const size = { width: 400, height: 600 }
  const maxX = vw - 400 - AI_FLOAT_MARGIN // 792

  it('贴左缘(8px 边距)判 left,贴右缘(maxX)判 right', () => {
    expect(stickyEdgeOfFloat(AI_FLOAT_MARGIN, vw, vh, size)).toBe('left')
    expect(stickyEdgeOfFloat(maxX, vw, vh, size)).toBe('right')
  })

  it('1px 内视作贴边(吸收整数取整),中间位置不记忆', () => {
    expect(stickyEdgeOfFloat(AI_FLOAT_MARGIN + 1, vw, vh, size)).toBe('left')
    expect(stickyEdgeOfFloat(maxX - 1, vw, vh, size)).toBe('right')
    expect(stickyEdgeOfFloat(500, vw, vh, size)).toBeNull()
  })

  it('窗口不够宽、左右带重合时不记忆(否则会左右来回跳)', () => {
    expect(stickyEdgeOfFloat(AI_FLOAT_MARGIN, 410, 800, size)).toBeNull()
  })

  it('按记住的边换到一个更宽的视口后仍贴着同一条边', () => {
    expect(floatXForStickyEdge('left', 1920, 1080, size)).toBe(AI_FLOAT_MARGIN)
    expect(floatXForStickyEdge('right', 1920, 1080, size)).toBe(1920 - 400 - AI_FLOAT_MARGIN)
    expect(floatXForStickyEdge('right', 900, 700, size)).toBe(900 - 400 - AI_FLOAT_MARGIN)
  })

  it('左缘下限 = 工作内容区左界时,左侧吸附与记忆都落在该界线(不压侧边栏)', () => {
    const lb = 140
    expect(floatXForStickyEdge('left', vw, vh, size, lb)).toBe(lb)
    expect(stickyEdgeOfFloat(lb, vw, vh, size, lb)).toBe('left')
    expect(stickyEdgeOfFloat(AI_FLOAT_MARGIN, vw, vh, size, lb)).toBe('left')
  })
})

describe('左缘下限(工作内容区左界,leftBound)', () => {
  const vw = 1200
  const vh = 1000
  const size = { width: 400, height: 600 }
  const lb = 140

  it('钳制不再允许落到 8px(会盖住侧边栏),最少到 140', () => {
    expect(clampFloatPosition(10, 300, vw, vh, size, lb).x).toBe(lb)
    expect(clampFloatPosition(200, 300, vw, vh, size, lb).x).toBe(200)
  })

  it('松手吸附:落在左缘阈值内吸到 140;中间不动', () => {
    expect(snapFloatPosition(150, 300, vw, vh, size, AI_FLOAT_SNAP_DISTANCE, lb).x).toBe(lb)
    expect(snapFloatPosition(300, 300, vw, vh, size, AI_FLOAT_SNAP_DISTANCE, lb).x).toBe(300)
  })

  it('预告判定:左吸附带以 140 为起点,而不是 8', () => {
    const base = { width: 400, viewportWidth: vw, pointerY: 400, dy: 0, leftBound: lb }
    expect(classifyFloatSnap({ ...base, x: 150 })).toBe('left')
    expect(classifyFloatSnap({ ...base, x: 300 })).toBeNull()
  })
})

describe('右缘上限(工作内容区右界,rightBound)', () => {
  const vw = 1200
  const vh = 1000
  const size = { width: 400, height: 600 }
  const rb = 1184 // 工作内容区右界(比视口右边距 8px 再收 8px)

  it('钳制与吸附都以 rightBound 为右端,而不是视口右边', () => {
    expect(clampFloatPosition(9999, 300, vw, vh, size, AI_FLOAT_MARGIN, rb).x).toBe(rb - 400)
    expect(snapFloatPosition(9999, 300, vw, vh, size, 24, AI_FLOAT_MARGIN, rb).x).toBe(rb - 400)
  })

  it('右缘记忆与重贴落在 rightBound 推出的位置', () => {
    const x = floatXForStickyEdge('right', vw, vh, size, AI_FLOAT_MARGIN, rb)
    expect(x).toBe(rb - 400)
    expect(stickyEdgeOfFloat(x, vw, vh, size, AI_FLOAT_MARGIN, rb)).toBe('right')
  })

  it('右吸附预告按 rightBound 判,贴视口右边但越过 rightBound 时也判 right', () => {
    const base = {
      width: 400,
      viewportWidth: vw,
      pointerY: 400,
      dy: 0,
      rightBound: rb,
      threshold: 24,
    }
    expect(classifyFloatSnap({ ...base, x: rb - 400 - 10 })).toBe('right')
    expect(classifyFloatSnap({ ...base, x: rb - 400 - 300 })).toBeNull()
  })

  it('左界与右界同时给:区间收窄但仍合法,窄到反向时取 left', () => {
    const { left, right } = getFloatXRange(vw, vh, size, 200, 480)
    expect(left).toBe(200)
    expect(right).toBe(200)
  })
})

describe('吸附带宽度随屏宽自适应(snapDistanceFor)', () => {
  it('宽屏取 24,小窗口收到 13~18,永不小于 12', () => {
    expect(snapDistanceFor(1920)).toBe(24)
    expect(snapDistanceFor(1200)).toBe(24)
    expect(snapDistanceFor(900)).toBe(18)
    expect(snapDistanceFor(640)).toBe(13)
    expect(snapDistanceFor(320)).toBe(12)
    expect(snapDistanceFor(0)).toBe(AI_FLOAT_SNAP_DISTANCE)
  })

  it('窄屏上 20px 已判定进吸附带,宽屏同距离不吸(不会一碰就贴)', () => {
    const vw = 640
    const base = { width: 400, viewportWidth: vw, pointerY: 400, dy: 0 }
    expect(classifyFloatSnap({ ...base, x: 20 })).toBe('left')
    // 640 吸带 13(8+13=21 以内算左),1200 吸带 24(8+24=32 以外才算中间)
    const wide = { width: 400, viewportWidth: 1200, pointerY: 400, dy: 0 }
    expect(classifyFloatSnap({ ...wide, x: 40 })).toBeNull()
  })
})

describe('FAB 也遵守工作区左右界', () => {
  it('小圆钮不会被拖进左侧导航栏,也不会越过工作区右界', () => {
    expect(clampFabPosition(2, 300, 1200, 1000, 48, 160, 1184).x).toBe(160)
    expect(clampFabPosition(9999, 300, 1200, 1000, 48, 160, 1184).x).toBe(1184 - 48)
  })

  it('FAB 吸边与浮窗同一阈值来源:窄屏用自适应阈值', () => {
    expect(snapFabPosition(180, 300, 1200, 1000, 48, 24, 160, 1184).x).toBe(160)
    expect(snapFabPosition(700, 300, 1200, 1000, 48, 24, 160, 1184).x).toBe(700)
  })
})

describe('shouldAutoCollapseFloat(拉近满高自动收成输入条)', () => {
  it('默认 88% 档不触发,否则每次打开都是输入条', () => {
    expect(shouldAutoCollapseFloat(defaultFloatHeightFor(1000), 1000)).toBe(false)
    expect(shouldAutoCollapseFloat(defaultFloatHeightFor(800), 800)).toBe(false)
  })

  it('视口 92% 及以上才收:1000 高屏 919 不收、920 收', () => {
    expect(shouldAutoCollapseFloat(919, 1000)).toBe(false)
    expect(shouldAutoCollapseFloat(920, 1000)).toBe(true)
    expect(shouldAutoCollapseFloat(984, 1000)).toBe(true)
  })

  it('拿不到视口或高度非法一律不收(宁可不收,不能误收)', () => {
    expect(shouldAutoCollapseFloat(900, 0)).toBe(false)
    expect(shouldAutoCollapseFloat(900, Number.NaN)).toBe(false)
    expect(shouldAutoCollapseFloat(0, 1000)).toBe(false)
    expect(shouldAutoCollapseFloat(Number.NaN, 1000)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
