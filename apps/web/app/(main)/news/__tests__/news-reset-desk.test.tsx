// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  buildNewsResetOverview,
  normalizeNewsResetDetail,
  normalizeNewsResetSnapshot,
} from '@ihui/shared/news'

const state = vi.hoisted(() => ({
  lastProvider: 'codex' as string,
  overview: null as unknown,
  detail: null as unknown,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news/reset',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@ihui/shared/hooks/use-news-resets', () => ({
  useNewsResets: (provider: string) => {
    state.lastProvider = provider
    return {
      overview: state.overview,
      detail: state.detail,
      isLoading: false,
      error: null,
      refresh: vi.fn(),
    }
  },
}))

import { NewsResetDesk } from '../desks/NewsResetDesk'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderResetDesk() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsResetDesk />
    </NextIntlClientProvider>,
  )
}

function eventOf(id: string, day: string) {
  return {
    id,
    type: 'direct_reset',
    label: '全员重置',
    displayLabel: '额度重置',
    status: 'confirmed',
    confirmedAt: `${day}T12:00:00.000+08:00`,
    occurredOn: day,
  }
}

function buildFixtures() {
  const snapshot = normalizeNewsResetSnapshot({
    today: '2026-12-21',
    checkedAt: '2026-12-21T09:30:00.000+08:00',
    events: [
      eventOf('r6', '2026-12-01'),
      eventOf('r5', '2026-11-15'),
      eventOf('r4', '2026-11-02'),
      eventOf('r3', '2026-10-20'),
      eventOf('r2', '2026-10-09'),
      eventOf('r1', '2026-10-01'),
      {
        id: 'pending-1',
        type: 'direct_reset',
        label: '全员重置',
        displayLabel: '额度重置',
        status: 'scheduled',
        schedule: {
          from: '2026-12-22T10:00:00.000+08:00',
          through: '2026-12-24T10:00:00.000+08:00',
          label: '北京时间预计 12月24日 前',
        },
      },
    ],
    posts: [],
    activities: [
      {
        id: 'a1',
        author: 'thsottiaux',
        publishedAt: '2026-12-01T12:00:00.000+08:00',
        text: '重置已完成',
        action: 'confirm',
        eventIds: ['r6'],
      },
    ],
  })
  // 补一条带原帖的卡片事件便于断言渲染
  snapshot.events.unshift({
    ...snapshot.events[0]!,
    id: 'rich-1',
    day: '2026-12-10',
    posts: [
      {
        id: 'p1',
        author: 'thsottiaux',
        publishedAt: '2026-12-10T12:00:00.000+08:00',
        stage: '确认完成',
        text: '已重置',
        originalText: 'reset done',
        url: 'https://x.com/thsottiaux/status/1',
        context: [],
      },
    ],
  })
  const detail = normalizeNewsResetDetail(
    { snapshot, fetchedAt: '2026-12-21T09:30:00.000+08:00', stale: false, lastError: null },
    'codex',
  )
  const overview = buildNewsResetOverview(
    [
      {
        provider: 'codex',
        snapshot,
        fetchedAt: '2026-12-21T09:30:00.000+08:00',
        lastError: null,
      },
    ],
    Date.parse('2026-12-21T10:00:00.000+08:00'),
  )
  state.overview = overview
  state.detail = detail
}

describe('NewsResetDesk 重置监控中心', () => {
  afterEach(() => {
    cleanup()
  })

  it('渲染五家切换、统计、推算窗口、待生效预告与月历/事件卡片', () => {
    buildFixtures()
    renderResetDesk()
    expect(screen.getByRole('heading', { name: 'AI 额度重置监控' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Codex/ })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /MiniMax/ })).toBeTruthy()
    // 推算窗口（非官方预告；原窗口已过时会按中位间隔向后滚动）
    expect(screen.getByText(/12月25日 ~ 12月27日/)).toBeTruthy()
    expect(screen.getByText(/最可能落在 12月27日/)).toBeTruthy()
    expect(screen.getAllByText(/待生效预告/).length).toBeGreaterThan(0)
    // 事件卡片：原帖与原文
    expect(screen.getAllByText('已重置').length).toBeGreaterThan(0)
    expect(screen.getByText('reset done')).toBeTruthy()
    expect(screen.getByText('查看原帖')).toBeTruthy()
    // 月历与统计
    expect(screen.getByRole('heading', { name: '重置月历' })).toBeTruthy()
    expect(screen.getByText('近 90 天额度重置')).toBeTruthy()
    expect(screen.getByText('6 次')).toBeTruthy()
  })

  it('点月历里的事件日会筛选下方事件，清空恢复全部', () => {
    buildFixtures()
    renderResetDesk()
    const dayButton = screen.getByRole('button', { name: /2026-12-10，1 条动态/ })
    fireEvent.click(dayButton)
    expect(screen.getByText('2026-12-10 的重置记录')).toBeTruthy()
    expect(screen.getByText('共 1 条 · 按归属日倒序，含官方原帖、中文译文、确认状态与适用范围')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '清空日期筛选' }))
    expect(screen.getByText('全部重置记录')).toBeTruthy()
  })

  it('切换服务 tab 会把新 provider 交给共享 hook', () => {
    buildFixtures()
    renderResetDesk()
    expect(state.lastProvider).toBe('codex')
    fireEvent.click(screen.getByRole('tab', { name: /Claude/ }))
    expect(state.lastProvider).toBe('claude')
  })
})