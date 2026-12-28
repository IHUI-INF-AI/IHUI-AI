import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  collectDockOccluders,
  dockLayoutSignature,
  measureDockHostGeometry,
  type DockRect,
} from '../dock-browser-layout'

function rectOf(x: number, y: number, width: number, height: number): DOMRect {
  return {
    x,
    y,
    width,
    height,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  } as DOMRect
}

function mockRect(el: Element, x: number, y: number, w: number, h: number) {
  el.getBoundingClientRect = () => rectOf(x, y, w, h)
}

function mockConnected(el: Element) {
  Object.defineProperty(el, 'isConnected', { configurable: true, value: true })
  ;(el as HTMLElement).getClientRects = () => [rectOf(0, 0, 1, 1)] as unknown as DOMRectList
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('measureDockHostGeometry', () => {
  it('以宿主自身矩形为准，并与会裁剪的祖先求交', () => {
    const panel = document.createElement('div')
    panel.style.overflowX = 'hidden'
    panel.style.overflowY = 'hidden'
    panel.style.borderBottomLeftRadius = '12px'
    const host = document.createElement('div')
    panel.appendChild(host)
    document.body.appendChild(panel)
    mockConnected(panel)
    mockConnected(host)
    mockRect(panel, 600, 80, 800, 700)
    mockRect(host, 590, 70, 820, 730)

    const result = measureDockHostGeometry(host, panel, 1440, 900)
    expect(result).toEqual({ x: 600, y: 80, width: 800, height: 700, radius: 12 })
  })

  it('宿主尺寸不足 80px 时返回 null（不可见/折叠不落位）', () => {
    const panel = document.createElement('div')
    const host = document.createElement('div')
    panel.appendChild(host)
    document.body.appendChild(panel)
    mockConnected(panel)
    mockConnected(host)
    mockRect(panel, 600, 80, 800, 700)
    mockRect(host, 600, 80, 40, 700)

    expect(measureDockHostGeometry(host, panel, 1440, 900)).toBeNull()
  })

  it('被视口裁掉的部分不计入原生宿主矩形', () => {
    const panel = document.createElement('div')
    panel.style.borderBottomLeftRadius = '12px'
    const host = document.createElement('div')
    panel.appendChild(host)
    document.body.appendChild(panel)
    mockConnected(panel)
    mockConnected(host)
    mockRect(panel, 600, 80, 800, 700)
    mockRect(host, 600, 80, 1000, 700)

    expect(measureDockHostGeometry(host, panel, 1440, 900)).toEqual({
      x: 600,
      y: 80,
      width: 840,
      height: 700,
      radius: 12,
    })
  })
})

describe('collectDockOccluders', () => {
  it('把盖在宿主上的外部浮层矩形收束到宿主范围内', () => {
    const panel = document.createElement('div')
    const host = document.createElement('div')
    panel.appendChild(host)
    document.body.appendChild(panel)
    const portal = document.createElement('div')
    const menu = document.createElement('div')
    portal.appendChild(menu)
    document.body.appendChild(portal)
    mockConnected(panel)
    mockConnected(host)
    mockConnected(portal)
    mockConnected(menu)
    mockRect(portal, 900, 300, 260, 180)
    mockRect(menu, 900, 300, 260, 180)

    const elementsFromPoint = vi.fn(() => [menu, host])
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: elementsFromPoint,
    })

    const rect: DockRect = { x: 600, y: 80, width: 800, height: 700, radius: 12 }
    const occluders = collectDockOccluders(host, panel, rect)
    expect(occluders).toEqual([[899, 299, 262, 182]])
    expect(elementsFromPoint).toHaveBeenCalled()
  })

  it('宿主顶层的点不产生遮挡矩形；会规范化的浮层被识别', () => {
    const panel = document.createElement('div')
    const host = document.createElement('div')
    panel.appendChild(host)
    document.body.appendChild(panel)
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    mockConnected(panel)
    mockConnected(host)
    mockConnected(dialog)
    mockRect(panel, 600, 80, 800, 700)
    mockRect(host, 600, 80, 800, 700)
    mockRect(dialog, 1000, 200, 200, 200)

    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [host]),
    })

    const rect: DockRect = { x: 600, y: 80, width: 800, height: 700 }
    const occluders = collectDockOccluders(host, panel, rect)
    expect(occluders).toEqual([[999, 199, 202, 202]])
  })
})

describe('dockLayoutSignature', () => {
  it('遮挡区变化会改变签名，驱动原生层重算窗口区域', () => {
    const rect: DockRect = { x: 0, y: 0, width: 800, height: 600, radius: 12 }
    const a = dockLayoutSignature(rect, [])
    const b = dockLayoutSignature(rect, [[10, 10, 100, 80]])
    expect(a).not.toBe(b)
  })
})