// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

import { describe, expect, it } from 'vitest'
import { computeDockContextMenuPosition } from '../dock-page-menu'

describe('dock-page-menu positioning', () => {
  it('按页面视口与宿位矩形等比换算并加上宿位偏移', () => {
    expect(
      computeDockContextMenuPosition({
        pageX: 400,
        pageY: 300,
        pageWidth: 800,
        pageHeight: 600,
        hostLeft: 100,
        hostTop: 80,
        hostWidth: 400,
        hostHeight: 300,
        panelWidth: 700,
        panelHeight: 600,
      }),
    ).toEqual({ x: 300, y: 230 })
  })

  it('靠近右边界和下边界时把菜单夹回面板内', () => {
    expect(
      computeDockContextMenuPosition({
        pageX: 790,
        pageY: 590,
        pageWidth: 800,
        pageHeight: 600,
        hostLeft: 0,
        hostTop: 0,
        hostWidth: 600,
        hostHeight: 500,
        panelWidth: 600,
        panelHeight: 500,
        menuWidth: 224,
        menuHeight: 320,
      }),
    ).toEqual({ x: 372, y: 176 })
  })

  it('缺少视口尺寸时回退到宿位矩形，最小边距保持 4px', () => {
    expect(
      computeDockContextMenuPosition({
        pageX: -20,
        pageY: -10,
        pageWidth: 0,
        pageHeight: 0,
        hostLeft: 0,
        hostTop: 0,
        hostWidth: 300,
        hostHeight: 200,
        panelWidth: 300,
        panelHeight: 200,
        menuWidth: 224,
        menuHeight: 320,
      }),
    ).toEqual({ x: 4, y: 4 })
  })
})