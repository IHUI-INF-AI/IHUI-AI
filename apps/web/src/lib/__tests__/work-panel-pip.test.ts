// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 五入口收编的统一出口夹具(2026-12-15 立)。
 *
 * 钉死四条口径,防以后有人把"收进工作区"改回"开独立窗":
 * - 没有该会话的可操作页时,开一个只读监看 tab;
 * - 已经有该会话的 CDP 页时,优先聚焦它,不重复占一格;
 * - 显式 prefer: 'pip' 时,即使有 CDP 页也照开监看(工具条开关要用);
 * - 关监看只关监看 tab,重复关返回 false 不报错。
 */
import { beforeEach, describe, expect, it } from 'vitest'

import { useWorkPanelStore } from '@/stores/work-panel'

import { closeSessionPipTab, hasSessionPipTab, openSessionInWorkPanel } from '../work-panel-pip'

function tabs() {
  return useWorkPanelStore.getState().tabs
}

function pipTabs() {
  return tabs().filter((tab) => tab.state.mode === 'pip')
}

describe('画中画收进工作区', () => {
  beforeEach(() => {
    useWorkPanelStore.setState({ tabs: [], activeTabId: null, open: false })
  })

  it('没有可操作页时开只读监看 tab', () => {
    const landing = openSessionInWorkPanel({
      sessionId: 'sess-1',
      url: 'https://aizhs.top/',
      title: '示例站点',
    })
    expect(landing).toBe('pip')
    expect(tabs()).toHaveLength(1)
    expect(pipTabs()[0]?.state.sessionId).toBe('sess-1')
    expect(useWorkPanelStore.getState().open).toBe(true)
  })

  it('已有同会话 CDP 页时优先聚焦,不重复开监看', () => {
    useWorkPanelStore.getState().openCdpSession('https://aizhs.top/', 'sess-1', '示例站点')
    const cdpId = tabs()[0]?.id
    useWorkPanelStore.getState().setActiveTab('')

    const landing = openSessionInWorkPanel({ sessionId: 'sess-1' })

    expect(landing).toBe('cdp')
    expect(useWorkPanelStore.getState().activeTabId).toBe(cdpId)
    expect(pipTabs()).toHaveLength(0)
  })

  it("prefer: 'pip' 时即使有 CDP 页也照开监看", () => {
    useWorkPanelStore.getState().openCdpSession('https://aizhs.top/', 'sess-1', '示例站点')

    const landing = openSessionInWorkPanel({ sessionId: 'sess-1', prefer: 'pip' })

    expect(landing).toBe('pip')
    expect(pipTabs()).toHaveLength(1)
    expect(tabs()).toHaveLength(2)
  })

  it('同一会话重复打开只保留一个监看 tab', () => {
    openSessionInWorkPanel({ sessionId: 'sess-1' })
    openSessionInWorkPanel({ sessionId: 'sess-1' })
    expect(pipTabs()).toHaveLength(1)
  })

  it('关监看只关监看 tab,重复关返回 false', () => {
    useWorkPanelStore.getState().openCdpSession('https://aizhs.top/', 'sess-1', '示例站点')
    openSessionInWorkPanel({ sessionId: 'sess-1', prefer: 'pip' })
    expect(hasSessionPipTab('sess-1')).toBe(true)

    expect(closeSessionPipTab('sess-1')).toBe(true)
    expect(hasSessionPipTab('sess-1')).toBe(false)
    // CDP 页不受影响
    expect(tabs()).toHaveLength(1)
    expect(closeSessionPipTab('sess-1')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
