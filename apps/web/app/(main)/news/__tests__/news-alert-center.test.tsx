// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type * as ApiClientModule from '@ihui/api-client'

const alertMocks = vi.hoisted(() => ({
  getNewsAlerts: vi.fn(),
  createNewsAlertRule: vi.fn(),
  updateNewsAlertRule: vi.fn(),
  deleteNewsAlertRule: vi.fn(),
  runNewsAlerts: vi.fn(),
  testNewsAlertRule: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@ihui/api-client', async (importOriginal) => {
  const original = await importOriginal<typeof ApiClientModule>()
  return { ...original, ...alertMocks }
})

import { NewsAlertCenter } from '../NewsAlertCenter'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderAlertCenter() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsAlertCenter />
    </NextIntlClientProvider>,
  )
}

function baseOverview() {
  return {
    rules: [
      {
        id: 'rule-1',
        name: 'AI 编码动态',
        enabled: true,
        keywords: ['Claude', 'Codex'],
        topics: ['coding'],
        minScore: 80,
        onlySelected: true,
        channels: ['in_app'],
        feishuWebhookUrl: '',
        dingtalkWebhookUrl: '',
        createdAt: '2026-12-21T01:00:00.000Z',
        updatedAt: '2026-12-21T01:00:00.000Z',
        lastRunAt: '2026-12-21T01:10:00.000Z',
        lastMatchAt: '2026-12-21T01:10:00.000Z',
      },
    ],
    deliveries: [
      {
        id: 'delivery-1',
        ruleId: 'rule-1',
        ruleName: 'AI 编码动态',
        articleId: 'article-1',
        title: 'Claude 编程能力更新',
        summary: '面向开发者的新版本',
        sourceName: 'Anthropic',
        sourceUrl: 'https://example.com/post',
        aiScore: 92,
        matchedReasons: ['命中主题「AI 编码」', '命中关键词「Claude」'],
        channels: ['in_app'],
        channelResults: [{ channel: 'in_app', status: 'sent', detail: '已写入站内提醒' }],
        status: 'sent',
        createdAt: '2026-12-21T01:10:00.000Z',
      },
    ],
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('NewsAlertCenter', () => {
  it('展示规则与投递记录，并可立即扫描规则', async () => {
    alertMocks.getNewsAlerts.mockResolvedValue({ success: true, data: baseOverview() })
    alertMocks.runNewsAlerts.mockResolvedValue({
      success: true,
      data: {
        summary: { scannedRules: 1, matched: 2, delivered: 1, failed: 0, pending: 0 },
        overview: baseOverview(),
      },
    })

    renderAlertCenter()
    fireEvent.click(screen.getByRole('button', { name: '情报提醒中心' }))
    expect(await screen.findByRole('dialog', {}, { timeout: 5000 })).toBeTruthy()
    expect((await screen.findAllByText('AI 编码动态')).length).toBeGreaterThan(0)
    expect(screen.getByText('Claude 编程能力更新')).toBeTruthy()
    expect(screen.getByText('已投递')).toBeTruthy()
    expect(screen.getByText(/主题：AI 编码 · 关键词：Claude、Codex/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '立即扫描全部' }))
    await waitFor(() => expect(alertMocks.runNewsAlerts).toHaveBeenCalledWith(undefined))
    expect((await screen.findByRole('status')).textContent).toContain(
      '扫描完成：扫描 1 条规则，命中 2 条，新投递 1 条',
    )
  })

  it('新建规则时校验并提交规范化后的输入，切换飞书渠道后展示 Webhook 输入框', async () => {
    alertMocks.getNewsAlerts.mockResolvedValue({ success: true, data: baseOverview() })
    alertMocks.createNewsAlertRule.mockResolvedValue({
      success: true,
      data: {
        ...baseOverview(),
        rules: [
          ...baseOverview().rules,
          { ...baseOverview().rules[0], id: 'rule-2', name: '大模型发布' },
        ],
      },
    })

    renderAlertCenter()
    fireEvent.click(screen.getByRole('button', { name: '情报提醒中心' }))
    await screen.findAllByText('AI 编码动态')
    fireEvent.click(screen.getByRole('button', { name: /新建规则/ }))

    expect(screen.getByRole('form', { name: '新建提醒规则' })).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: '飞书机器人' }))
    expect(
      screen.getByPlaceholderText('https://open.feishu.cn/open-apis/bot/v2/hook/...'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: '飞书机器人' }))

    fireEvent.change(screen.getByPlaceholderText('例如：AI 编码动态'), {
      target: { value: '大模型发布' },
    })
    fireEvent.change(screen.getByPlaceholderText('例如：Claude，编程，Codex'), {
      target: { value: ' Claude ，发布, claude, ' },
    })
    fireEvent.click(screen.getByRole('button', { name: '创建规则' }))

    await waitFor(() => {
      expect(alertMocks.createNewsAlertRule).toHaveBeenCalledWith(
        expect.objectContaining({
          name: '大模型发布',
          keywords: ['Claude', '发布'],
          topics: [],
          channels: ['in_app'],
        }),
      )
    })
    expect((await screen.findByRole('status')).textContent).toContain('规则已创建')
  })

  it('空名称与空关键词给出中文校验错误且不调用接口', async () => {
    alertMocks.getNewsAlerts.mockResolvedValue({ success: true, data: baseOverview() })
    renderAlertCenter()
    fireEvent.click(screen.getByRole('button', { name: '情报提醒中心' }))
    await screen.findAllByText('AI 编码动态')
    fireEvent.click(screen.getByRole('button', { name: /新建规则/ }))
    fireEvent.click(screen.getByRole('button', { name: '创建规则' }))
    expect((await screen.findByRole('alert')).textContent).toContain('请填写规则名称')
    expect(alertMocks.createNewsAlertRule).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
