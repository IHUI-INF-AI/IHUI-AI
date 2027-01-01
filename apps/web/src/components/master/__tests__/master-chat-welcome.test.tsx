// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookupIn = (root: unknown, ns: string, key: string) => {
    let node: unknown = root
    const path = ns ? `${ns}.${key}` : key
    for (const part of path.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : undefined
  }
  const lookup = (ns: string, key: string) =>
    lookupIn(zh, ns, key) ?? lookupIn(sharedZh, ns, key) ?? key
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import zhCockpit from '@ihui/i18n/messages/web/zh-CN.json'
import sharedZh from '@ihui/i18n/messages/shared/zh-CN.json'
import { MasterChatWelcome } from '../master-chat-welcome'

const chat = zhCockpit.masterChat
const starters = sharedZh.master.starters

const EXPECTED = [
  [starters.developerFirstLabel, starters.developerFirst, starters.developerFirst],
  [starters.developerSecondLabel, starters.developerSecond, starters.developerSecond],
  [starters.morningLabel, starters.morning, starters.morning],
] as const

let getHoursSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  window.localStorage.clear()
  getHoursSpy = vi.spyOn(Date.prototype, 'getHours').mockReturnValue(9)
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
  cleanup()
})

describe('MasterChatWelcome', () => {
  it('只露共享词库三句开口示例的 2-3 字短标签，完整提示放悬停与无障碍名称', () => {
    render(<MasterChatWelcome masterName="总管" onPrompt={vi.fn()} />)

    expect(screen.getByTestId('master-starter-role-developer').getAttribute('aria-pressed')).toBe('true')
    for (const [label, tooltip, prompt] of EXPECTED) {
      expect(Array.from(label).length).toBeLessThanOrEqual(3)
      const button = screen.getByRole('button', { name: prompt })
      expect(button.textContent).toBe(label)
      expect(button.getAttribute('data-tooltip')).toBe(tooltip)
    }
  })

  it('点短标签仍把完整提示词交给发送端', () => {
    const onPrompt = vi.fn()
    render(<MasterChatWelcome masterName="总管" onPrompt={onPrompt} />)

    for (const [, , prompt] of EXPECTED) {
      fireEvent.click(screen.getByRole('button', { name: prompt }))
    }
    expect(onPrompt.mock.calls.map(([prompt]) => prompt)).toEqual(
      EXPECTED.map(([, , prompt]) => prompt),
    )
  })

  it('showStarters=false 时只留欢迎语和能力地图（/master 首屏左侧精简态）', () => {
    render(<MasterChatWelcome masterName="总管" onPrompt={vi.fn()} showStarters={false} />)
    expect(screen.queryByRole('button', { name: starters.developerFirst })).toBeNull()
    expect(screen.getByTestId('master-capability-map')).toBeTruthy()
    expect(screen.getByText(chat.welcomeLead)).toBeTruthy()
  })

  it('换角色换前两条、时段只换第三条，并把角色记住', () => {
    const onPrompt = vi.fn()
    render(<MasterChatWelcome masterName="总管" onPrompt={onPrompt} />)
    expect(screen.getByRole('button', { name: starters.developerFirst })).toBeTruthy()
    expect(screen.getByRole('button', { name: starters.morning })).toBeTruthy()

    fireEvent.click(screen.getByTestId('master-starter-role-operations'))
    expect(screen.getByRole('button', { name: starters.operationsFirst })).toBeTruthy()
    expect(screen.getByRole('button', { name: starters.operationsSecond })).toBeTruthy()
    expect(screen.queryByRole('button', { name: starters.developerFirst })).toBeNull()
    expect(screen.getByRole('button', { name: starters.morning })).toBeTruthy()
    expect(window.localStorage.getItem('master:starter-role')).toBe('operations')

    fireEvent.click(screen.getByTestId('master-starter-role-finance'))
    expect(screen.getByRole('button', { name: starters.financeFirst })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: starters.financeFirst }))
    expect(onPrompt).toHaveBeenLastCalledWith(starters.financeFirst)
  })

  it('傍晚时段自动把第三条换成收尾示例', () => {
    getHoursSpy.mockReturnValue(18)
    render(<MasterChatWelcome masterName="总管" onPrompt={vi.fn()} />)
    expect(screen.getByRole('button', { name: starters.evening })).toBeTruthy()
    expect(screen.queryByRole('button', { name: starters.morning })).toBeNull()
  })
})
