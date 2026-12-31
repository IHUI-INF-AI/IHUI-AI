import { beforeEach, describe, expect, it, vi } from 'vitest'

const tauriMocks = vi.hoisted(() => ({
  readOpenedLocalFile: vi.fn(),
  saveLocalBase64File: vi.fn(),
}))

vi.mock('@/lib/tauri-bridge', () => tauriMocks)

import {
  LocalFileChangedError,
  loadDesktopOpenedFileBlob,
  saveDesktopOpenedLocalFileBlob,
} from '../desktop-open-file'

const toBase64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')

describe('desktop-open-file 本地写回冲突保护', () => {
  beforeEach(() => {
    tauriMocks.readOpenedLocalFile.mockReset()
    tauriMocks.saveLocalBase64File.mockReset()
  })

  it('原文件未被外部修改时正常写回', async () => {
    tauriMocks.readOpenedLocalFile.mockResolvedValue({
      base64: toBase64('hello'),
      size: 5,
      mime: 'text/plain',
    })
    tauriMocks.saveLocalBase64File.mockResolvedValue(null)

    await loadDesktopOpenedFileBlob('C:\\local\\demo.docx')
    await saveDesktopOpenedLocalFileBlob('C:\\local\\demo.docx', new Blob(['hello2']))

    expect(tauriMocks.saveLocalBase64File).toHaveBeenCalledTimes(1)
  })

  it('原文件被外部修改后拒绝覆盖并抛出冲突错误', async () => {
    tauriMocks.readOpenedLocalFile
      .mockResolvedValueOnce({ base64: toBase64('hello'), size: 5, mime: 'text/plain' })
      .mockResolvedValueOnce({ base64: toBase64('changed'), size: 7, mime: 'text/plain' })

    await loadDesktopOpenedFileBlob('C:\\local\\conflict.docx')
    await expect(
      saveDesktopOpenedLocalFileBlob('C:\\local\\conflict.docx', new Blob(['edited'])),
    ).rejects.toBeInstanceOf(LocalFileChangedError)
    expect(tauriMocks.saveLocalBase64File).not.toHaveBeenCalled()
  })
})
