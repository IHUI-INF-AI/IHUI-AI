// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock, fetchRawMock, downloadBlobMock, toastSuccessMock, toastErrorMock } =
  vi.hoisted(() => ({
    fetchApiMock: vi.fn(),
    fetchRawMock: vi.fn(),
    downloadBlobMock: vi.fn(),
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, fetchApi: fetchApiMock, fetchRaw: fetchRawMock }
})
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}))
const MESSAGES: Record<string, string> = {
  retry: '重试',
  loading: '加载中',
  versionEmpty: '暂无版本',
  versionLoadFailed: '版本加载失败',
  versionDownload: '下载此版本',
  versionRestore: '恢复此版本',
  versionRestoring: '正在恢复…',
  versionRestoreLog: '恢复自 v{version}',
  versionRestoreSuccess: '已恢复为最新 v{version}',
  versionRestoreFailed: '恢复版本失败，请稍后重试',
  versionCompareButton: '对比此版本',
  versionCompareLoading: '正在对比…',
  versionCompareAuthor: '版本对比',
  versionCompareTitle: '版本对比',
  versionCompareSubtitle: 'v{from} → 最新版本 v{to}',
  versionCompareSummary: '新增 {inserted} 处 · 删除 {deleted} 处 · 未改动 {unchanged} 处',
  versionCompareNoChanges: '两个版本内容一致，没有差异',
  versionCompareDownload: '下载对比稿',
  versionCompareClose: '关闭对比',
  versionCompareChangeInsert: '新增',
  versionCompareChangeDelete: '删除',
  versionCompareFailed: '版本对比失败，请重试',
  versionCompareUnsupported: '当前文件类型暂不支持版本对比',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const tpl = MESSAGES[key] ?? key
    return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
  },
}))

import { FileVersionHistory } from '../file-version-history'

const ROWS = [
  {
    id: 'v2',
    version: 2,
    size: 2048,
    changeLog: 'AI 修订',
    createdAt: '2026-12-26T09:00:00.000Z',
  },
  {
    id: 'v1',
    version: 1,
    size: 1024,
    changeLog: '初稿',
    createdAt: '2026-12-25T09:00:00.000Z',
  },
]

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
  fetchRawMock.mockReset()
  downloadBlobMock.mockReset()
  toastSuccessMock.mockReset()
  toastErrorMock.mockReset()
})

describe('FileVersionHistory 历史版本恢复', () => {
  it('最新版本不显示恢复按钮，旧版本显示恢复入口', async () => {
    fetchApiMock.mockResolvedValueOnce({ success: true, data: { list: ROWS } })

    render(<FileVersionHistory fileId="f-1" name="方案.docx" />)

    expect(await screen.findByTestId('file-version-list')).toBeTruthy()
    expect(screen.queryByTestId('file-version-restore-2')).toBeNull()
    expect(screen.queryByTestId('file-version-compare-2')).toBeNull()
    expect(screen.getByTestId('file-version-restore-1')).toBeTruthy()
    expect(screen.getByTestId('file-version-compare-1')).toBeTruthy()
  })

  it('对比历史版本与最新版本并展示新增、删除与未改动行', async () => {
    fetchApiMock.mockResolvedValueOnce({ success: true, data: { list: ROWS } })
    fetchRawMock
      .mockResolvedValueOnce(new Blob(['第一行\n旧内容\n保留'], { type: 'text/plain' }))
      .mockResolvedValueOnce(new Blob(['第一行\n新内容\n保留\n新增'], { type: 'text/plain' }))

    render(<FileVersionHistory fileId="f-1" name="方案.txt" />)

    fireEvent.click(await screen.findByTestId('file-version-compare-1'))

    const panel = await screen.findByTestId('file-version-compare-panel')
    expect(panel.textContent).toContain('v1 → 最新版本 v2')
    expect(screen.getByTestId('file-version-compare-summary').textContent).toBe(
      '新增 2 处 · 删除 1 处 · 未改动 2 处',
    )
    expect(screen.getByTestId('file-version-compare-list').textContent).toContain('旧内容')
    expect(screen.getByTestId('file-version-compare-list').textContent).toContain('新内容')
    expect(screen.getByTestId('file-version-compare-list').textContent).toContain('新增')
    expect(fetchRawMock).toHaveBeenNthCalledWith(1, '/api/workspace/files/f-1/versions/1/content')
    expect(fetchRawMock).toHaveBeenNthCalledWith(2, '/api/workspace/files/f-1/versions/2/content')

    fireEvent.click(screen.getByTestId('file-version-compare-close'))
    expect(screen.queryByTestId('file-version-compare-panel')).toBeNull()
  })

  it('恢复旧版本会追加为新版本、刷新列表并回调当前预览字节', async () => {
    const oldBytes = new Blob(['old-version-bytes'], { type: 'text/plain' })
    fetchApiMock
      .mockResolvedValueOnce({ success: true, data: { list: ROWS } })
      .mockResolvedValueOnce({ success: true, data: { version: { version: 3 } } })
      .mockResolvedValueOnce({
        success: true,
        data: {
          list: [
            {
              id: 'v3',
              version: 3,
              size: oldBytes.size,
              changeLog: '恢复自 v1',
              createdAt: '2026-12-26T10:00:00.000Z',
            },
            ...ROWS,
          ],
        },
      })
    fetchRawMock.mockResolvedValueOnce(oldBytes)
    const onRestored = vi.fn()

    render(<FileVersionHistory fileId="f-1" name="方案.docx" onRestored={onRestored} />)

    fireEvent.click(await screen.findByTestId('file-version-restore-1'))

    await waitFor(() => expect(onRestored).toHaveBeenCalledWith(oldBytes, 3))
    expect(fetchRawMock).toHaveBeenCalledWith('/api/workspace/files/f-1/versions/1/content')
    expect(fetchApiMock).toHaveBeenCalledTimes(3)
    const [url, options] = fetchApiMock.mock.calls[1] as [string, RequestInit]
    expect(url).toBe('/api/workspace/files/f-1/versions')
    expect(options.method).toBe('POST')
    const form = options.body as FormData
    expect(form.get('changeLog')).toBe('恢复自 v1')
    const file = form.get('file') as File
    expect(file.name).toBe('方案.docx')
    expect(file.type).toBe('text/plain')
    expect(toastSuccessMock).toHaveBeenCalledWith('已恢复为最新 v3')
    expect(await screen.findByText('v3')).toBeTruthy()
  })

  it('恢复失败时提示错误且不替换当前预览', async () => {
    fetchApiMock
      .mockResolvedValueOnce({ success: true, data: { list: ROWS } })
      .mockResolvedValue({ success: false, error: '保存失败' })
    fetchRawMock.mockResolvedValue(new Blob(['old'], { type: 'text/plain' }))
    const onRestored = vi.fn()

    render(<FileVersionHistory fileId="f-1" name="方案.docx" onRestored={onRestored} />)

    fireEvent.click(await screen.findByTestId('file-version-restore-1'))

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith('恢复版本失败，请稍后重试'), {
      timeout: 2500,
    })
    expect(onRestored).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
