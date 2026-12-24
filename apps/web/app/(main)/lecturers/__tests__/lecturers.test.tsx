// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 直播讲师列表页 Web 原生实现回归钉桩。
 *
 * 当前页面已从旧共享移动屏迁移为 Web 原生列表，测试对齐现实现：
 *  ① 挂载取 /api/live/lecturers，讲师姓名、头衔与简介正常展示；
 *  ② 讲师卡片链接指向 /lecturers/<id>；
 *  ③ 请求失败时展示用户可读错误文案（不吞成空列表）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import LecturersPage from '../page'

const mocks = vi.hoisted(() => ({
  pushes: [] as string[],
  apiCalls: [] as string[],
  fail: false,
}))

vi.mock('next-intl', () => ({
  useLocale: () => 'zh-CN',
  useTranslations: () => (key: string) => key,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (u: string) => mocks.pushes.push(u),
    back: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => '/lecturers',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.apiCalls.push(url)
    if (mocks.fail) return Promise.reject(new Error('网络不可用'))
    return Promise.resolve({
      list: [
        {
          id: 'L1',
          name: '王老师',
          avatar: null,
          title: '高级讲师',
          intro: '十年一线教学',
          sort: 0,
          status: 1,
        },
      ],
    })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(LecturersPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.pushes = []
  mocks.apiCalls = []
  mocks.fail = false
})

describe('直播讲师列表页 Web 原生实现', () => {
  it('挂载取讲师列表并展示姓名、头衔与简介', async () => {
    const { findByText } = renderPage()
    expect(await findByText('王老师')).toBeTruthy()
    expect(await findByText('高级讲师')).toBeTruthy()
    expect(await findByText('十年一线教学')).toBeTruthy()
    expect(mocks.apiCalls).toEqual(['/api/live/lecturers'])
  })

  it('讲师卡片链接指向详情页', async () => {
    const { findByText } = renderPage()
    const link = (await findByText('王老师')).closest('a')
    expect(link?.getAttribute('href')).toBe('/lecturers/L1')
  })

  it('请求失败时展示可读错误文案', async () => {
    mocks.fail = true
    const { findByText } = renderPage()
    expect(await findByText('网络不可用')).toBeTruthy()
  })

  it('搜索框按姓名或简介本地过滤，清空后恢复列表', async () => {
    const { findByText, getByRole, queryByText } = renderPage()
    expect(await findByText('王老师')).toBeTruthy()
    const input = getByRole('searchbox')
    fireEvent.change(input, { target: { value: '不存在' } })
    await waitFor(() => expect(queryByText('王老师')).toBeNull())
    fireEvent.change(input, { target: { value: '' } })
    expect(await findByText('王老师')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
