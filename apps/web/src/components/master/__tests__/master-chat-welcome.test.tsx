// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
const onboarding = sharedZh.master.onboarding

const EXPECTED = [
  ['跑样板', onboarding.demoTitle, onboarding.demoPrompt],
  ['派一单', chat.welcomeTryPrompt, chat.welcomeTryPrompt],
  ['智能体', chat.welcomeAgentsPrompt, chat.welcomeAgentsPrompt],
  ['建写手', chat.welcomeWriterPrompt, chat.welcomeWriterPrompt],
  ['看动态', chat.welcomeTodayPrompt, chat.welcomeTodayPrompt],
  ['周复盘', chat.welcomeReviewPrompt, chat.welcomeReviewPrompt],
  ['体检', chat.welcomeHealthPrompt, chat.welcomeHealthPrompt],
  ['扩编', chat.welcomeExpandPrompt, chat.welcomeExpandPrompt],
  ['变现', chat.welcomeMonetizePrompt, chat.welcomeMonetizePrompt],
] as const

afterEach(cleanup)

describe('MasterChatWelcome', () => {
  it('九枚快捷键只露 2-3 字短标签，完整提示放悬停与无障碍名称', () => {
    render(<MasterChatWelcome masterName="总管" onPrompt={vi.fn()} />)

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
})
