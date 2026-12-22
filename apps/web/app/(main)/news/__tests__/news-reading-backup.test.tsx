// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextIntlClientProvider } from 'next-intl'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  NEWS_READ_IDS_STORAGE_KEY,
  NEWS_SEARCH_RECENT_STORAGE_KEY,
  serializeNewsReadingBackup,
} from '@ihui/shared/news'

vi.mock('next/navigation', () => ({
  usePathname: () => '/news',
}))

import { NewsReadingBackupDialog } from '../NewsReadingBackupDialog'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderReadingBackup() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsReadingBackupDialog />
    </NextIntlClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('NewsReadingBackupDialog', () => {
  it('展示当前阅读档案，并预览合法备份的合并差异', async () => {
    window.localStorage.setItem(NEWS_READ_IDS_STORAGE_KEY, JSON.stringify(['a1', 'a2']))
    window.localStorage.setItem(NEWS_FAVORITE_IDS_STORAGE_KEY, JSON.stringify(['f1']))
    window.localStorage.setItem(NEWS_SEARCH_RECENT_STORAGE_KEY, JSON.stringify(['OpenAI']))
    const backup = serializeNewsReadingBackup({
      readIds: ['a2', 'a3', 'a4'],
      favoriteIds: ['f2'],
      recentSearches: ['Claude', 'OpenAI'],
    })

    renderReadingBackup()
    fireEvent.click(screen.getByRole('button', { name: '阅读档案备份与恢复' }))
    expect(await screen.findByRole('dialog', {}, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByText('已读')).toBeTruthy()
    expect(screen.getByText('2', { selector: 'div' })).toBeTruthy()

    const input = screen.getByLabelText('选择阅读档案备份文件') as HTMLInputElement
    const file = {
      name: 'ihui-news-reading.json',
      size: backup.length,
      text: async () => backup,
    } as unknown as File
    fireEvent.change(input, { target: { files: [file] } })

    expect(await screen.findByText(/备份文件包含：已读 3 · 收藏 1 · 搜索词 2/)).toBeTruthy()
    expect(screen.getByText(/合并后新增：已读 2 · 收藏 1 · 搜索词 1/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '确认合并导入' })).toBeTruthy()
  })

  it('拒绝非法备份文件并提示原因', async () => {
    renderReadingBackup()
    fireEvent.click(screen.getByRole('button', { name: '阅读档案备份与恢复' }))
    const input = await screen.findByLabelText('选择阅读档案备份文件', {}, { timeout: 5000 })
    const file = {
      name: 'bad.json',
      size: 12,
      text: async () => '{bad json',
    } as unknown as File
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('备份文件不是有效的 JSON')
    })
    expect(screen.queryByRole('button', { name: '确认合并导入' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
