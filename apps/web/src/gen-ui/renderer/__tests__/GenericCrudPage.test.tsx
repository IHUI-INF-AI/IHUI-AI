// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 渲染冒烟测试：验证 spec → React 的整条链路（含 i18n、react-query、表格/徽标渲染）。
 * 数据层用 mock 替换 @ihui/api 请求，断言页面结构与真实文案。
 */
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import fs from 'node:fs'
import path from 'node:path'
import { GenericCrudPage } from '../GenericCrudPage'
import { configsSpec } from '../../demo/configs.page'

vi.mock('@/lib/api', () => ({
  apiOrThrow: vi.fn(async () => ({
    list: [
      {
        id: 'c1',
        key: 'site.name',
        value: '智汇AI',
        type: 'string',
        category: 'general',
        isPublic: true,
      },
    ],
  })),
}))

function loadCatalog(): Record<string, unknown> {
  const cwd = process.cwd()
  const candidates = [
    path.resolve(cwd, '../../packages/i18n/messages/web/zh-CN.json'),
    path.resolve(cwd, 'packages/i18n/messages/web/zh-CN.json'),
  ]
  const hit = candidates.find((candidate) => fs.existsSync(candidate))
  if (!hit) throw new Error('未找到 zh-CN 语言包')
  return JSON.parse(fs.readFileSync(hit, 'utf8')) as Record<string, unknown>
}

const messages = loadCatalog()

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <QueryClientProvider client={client}>
        <GenericCrudPage spec={configsSpec} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
}

describe('GenericCrudPage', () => {
  it('按 spec 渲染标题、列头、筛选与数据行', async () => {
    renderPage()

    expect(await screen.findByText('系统配置')).toBeTruthy()
    expect(screen.getByText('管理平台键值配置项')).toBeTruthy()

    // 列头来自 spec.columns.label
    expect(screen.getByText('键')).toBeTruthy()
    expect(screen.getByText('值')).toBeTruthy()
    expect(screen.getByText('类型')).toBeTruthy()
    expect(screen.getByText('分类')).toBeTruthy()

    // 数据行来自 mock 能力响应
    expect(await screen.findByText('site.name')).toBeTruthy()
    expect(screen.getByText('智汇AI')).toBeTruthy()

    // 缺失的 categories.* 走 fallback，而不是显示 key 字符串（tab + 单元格各一处）
    expect(screen.getAllByText('通用').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText('admin.configs.categories.general')).toBeNull()

    // 布尔列映射 public/private（列头 + 单元格各一处）
    expect(screen.getAllByText('公开').length).toBeGreaterThanOrEqual(2)
  })

  it('spec 非法时渲染错误面板而不是白屏', () => {
    const client = new QueryClient()
    render(
      <NextIntlClientProvider locale="zh-CN" messages={messages}>
        <QueryClientProvider client={client}>
          <GenericCrudPage spec={{ version: '1.0', id: 'bad', title: { key: 'x' } }} />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    )
    expect(screen.getByText('页面规格校验未通过，已阻止渲染')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
