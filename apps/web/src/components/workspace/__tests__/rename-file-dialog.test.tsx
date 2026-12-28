import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values?.name ? `${key}:${values.name}` : key,
}))

vi.mock('@/lib/api', () => ({
  fetchApi: vi.fn(),
}))

import { fetchApi } from '@/lib/api'
import {
  copyWorkspaceFile,
  fileBaseName,
  fileExtension,
  renameWorkspaceFile,
} from '../file-actions'
import { RenameFileDialog } from '../rename-file-dialog'

afterEach(() => {
  cleanup()
  vi.mocked(fetchApi).mockReset()
})

describe('P16 RenameFileDialog', () => {
  it('预填主体并锁定扩展名，提交带原扩展名的新名称后关闭', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onOpenChange = vi.fn()
    render(
      <RenameFileDialog
        open
        fileName="季度报告.docx"
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    )
    const input = screen.getByTestId('rename-file-name') as HTMLInputElement
    expect(input.value).toBe('季度报告')
    expect(screen.getByTestId('rename-file-ext').textContent).toBe('.docx')
    fireEvent.change(input, { target: { value: '年度总结' } })
    fireEvent.click(screen.getByTestId('rename-file-submit'))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('年度总结.docx'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('空白名称禁用保存；提交失败时弹窗内报错且不关闭', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('fail'))
    const onOpenChange = vi.fn()
    render(
      <RenameFileDialog open fileName="表格.xlsx" onOpenChange={onOpenChange} onSubmit={onSubmit} />,
    )
    const input = screen.getByTestId('rename-file-name')
    fireEvent.change(input, { target: { value: '   ' } })
    expect((screen.getByTestId('rename-file-submit') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(input, { target: { value: '新表格' } })
    fireEvent.click(screen.getByTestId('rename-file-submit'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('renameFailed'))
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })
})

describe('P16 文件操作 API 封装', () => {
  it('renameWorkspaceFile 走 PATCH /api/workspace/files/:id，copyWorkspaceFile 走 POST /copy', async () => {
    vi.mocked(fetchApi)
      .mockResolvedValueOnce({ success: true, data: { file: { id: 'f1', name: '新名字.docx' } } } as never)
      .mockResolvedValueOnce({ success: true, data: { file: { id: 'f2', name: '报告 副本.docx' } } } as never)
    await expect(renameWorkspaceFile('f1', '新名字.docx')).resolves.toMatchObject({
      name: '新名字.docx',
    })
    expect(fetchApi).toHaveBeenNthCalledWith(1, '/api/workspace/files/f1', {
      method: 'PATCH',
      body: JSON.stringify({ name: '新名字.docx' }),
    })
    await expect(copyWorkspaceFile('f1', '报告 副本')).resolves.toMatchObject({
      id: 'f2',
    })
    expect(fetchApi).toHaveBeenNthCalledWith(2, '/api/workspace/files/f1/copy', {
      method: 'POST',
      body: JSON.stringify({ name: '报告 副本' }),
    })
  })

  it('文件名拆分：隐藏文件整体视为主体，扩展名固定含点', () => {
    expect(fileBaseName('.gitignore')).toBe('.gitignore')
    expect(fileExtension('.gitignore')).toBe('')
    expect(fileBaseName('a.b.pptx')).toBe('a.b')
    expect(fileExtension('a.b.pptx')).toBe('.pptx')
  })
})