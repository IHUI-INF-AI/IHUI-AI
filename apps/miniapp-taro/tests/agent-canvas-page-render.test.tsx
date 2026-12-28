// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序无限画布页形制锁(2026-12-27):
 * 该页曾是 AgentCanvasRedirectScreen 跳转壳(点开只跳回聊天页,画布实际打不开)。
 * 现在必须直载 RN 真实画布屏 AgentCanvasScreen,并带主题根;聊天页还必须有可见「画布」入口。
 */
import { describe, it, expect, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@rn-shells/AgentCanvasScreen', () => {
  const Stub = () => createElement('div', { 'data-shell': 'agent-canvas-screen' })
  Stub.displayName = 'AgentCanvasScreenShellStub'
  return { AgentCanvasScreen: Stub }
})

vi.mock('@tarojs/taro', () => {
  const Taro = { setNavigationBarTitle: vi.fn() }
  return { default: Taro, ...Taro }
})

vi.mock('@/components/ThemeRoot', () => {
  const Stub = (props: { children?: ReactNode }) =>
    createElement('div', { 'data-theme-root': '' }, props.children)
  Stub.displayName = 'ThemeRootStub'
  return { default: Stub }
})

import AgentCanvasPage from '../src/pkg-mirror3/agent-canvas/index'

const PAGE_SOURCE = readFileSync(resolve('src/pkg-mirror3/agent-canvas/index.tsx'), 'utf8')
const CHAT_EXTRAS_SOURCE = readFileSync(resolve('src/pkg-ai/ai/chat-shell-extras.tsx'), 'utf8')

describe('小程序无限画布页(真实 RN 画布壳承载)', () => {
  const html = renderToStaticMarkup(createElement(AgentCanvasPage))

  it('① 画布页直载 AgentCanvasScreen 并真的挂进树里,不再指向跳转壳', () => {
    expect(PAGE_SOURCE).toContain("from '@rn-shells/AgentCanvasScreen'")
    expect(PAGE_SOURCE).not.toContain("from '@rn-shells/AgentCanvasRedirectScreen'")
    expect(PAGE_SOURCE).not.toContain('AgentCanvasRedirectScreen as')
    expect(html).toContain('data-shell="agent-canvas-screen"')
  })

  it('② 主题根包在画布壳外层', () => {
    const theme = html.indexOf('data-theme-root')
    const shell = html.indexOf('data-shell="agent-canvas-screen"')
    expect(theme).toBeGreaterThanOrEqual(0)
    expect(shell).toBeGreaterThan(theme)
  })

  it('③ 端内不复制画布布局/数据(否则违反单一真相源)', () => {
    expect(PAGE_SOURCE).not.toMatch(/<View\b|<Text\b|PanResponder|canvas-store/)
  })

  it('④ 聊天页有可见「画布」入口并能导航到画布页', () => {
    expect(CHAT_EXTRAS_SOURCE).toContain('ariaLabel="无限画布"')
    expect(CHAT_EXTRAS_SOURCE).toContain('/pkg-mirror3/agent-canvas/index')
    expect(CHAT_EXTRAS_SOURCE).toMatch(/>\s*画布\s*</)
  })
})
