// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MORNING_BRIEF_STORAGE_KEY } from '@ihui/shared'

const { fetchApi } = vi.hoisted(() => ({ fetchApi: vi.fn() }))

vi.mock('@ihui/api-client', () => ({ fetchApi }))

vi.mock('next-intl', async () => {
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (key: string) => {
    let node: unknown = sharedZh
    for (const part of key.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  return {
    useTranslations: () => (key: string, values?: Record<string, string | number>) =>
      lookup(key).replace(/\{(\w+)\}/g, (match, name: string) =>
        values && name in values ? String(values[name]) : match,
      ),
  }
})

import { MasterMorningBrief } from '../MasterMorningBrief'

function yesterdayIso(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0).toISOString()
}

describe('MasterMorningBrief 本地化', () => {
  beforeEach(() => {
    window.localStorage.clear()
    fetchApi.mockReset()
  })

  it('晨报标题与正文取共享词库真中文，并代入昨天的运行数字', async () => {
    fetchApi.mockResolvedValue({
      success: true,
      data: {
        items: [
          { status: 'succeeded', endedAt: yesterdayIso() },
          { status: 'failed', endedAt: yesterdayIso() },
          { status: 'succeeded', endedAt: yesterdayIso(), parentRunId: 'p1' },
        ],
      },
    })
    render(<MasterMorningBrief />)
    expect(await screen.findByText('早，昨天的账我看过了')).toBeTruthy()
    expect(
      screen.getByText('昨儿跑了 2 件，1 件没成。要细账就说「复盘一下最近七天的运行」。'),
    ).toBeTruthy()
    await waitFor(() => expect(window.localStorage.getItem(MORNING_BRIEF_STORAGE_KEY)).toBeTruthy())
  })
})
