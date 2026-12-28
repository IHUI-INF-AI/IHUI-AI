// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values?.name ? `${key}:${values.name}` : key,
}))

vi.mock('@/lib/api', () => ({
  fetchApi: vi.fn(),
}))

vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import { fetchApi } from '@/lib/api'
import { toast } from '@/components/common'
import { CreateOfficeFileDialog } from '../create-office-file-dialog'

const createdFile = {
  id: 'file-1',
  name: '季度计划.docx',
  size: 1234,
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  createdAt: '2026-12-27T00:00:00.000Z',
}

afterEach(() => {
  cleanup()
  vi.mocked(fetchApi).mockReset()
  vi.mocked(toast.success).mockReset()
  vi.mocked(toast.error).mockReset()
})

describe('CreateOfficeFileDialog', () => {
  it('默认新建文档：把所选类型、名称和项目提交到空白生成接口并回调打开', async () => {
    vi.mocked(fetchApi).mockResolvedValue({ success: true, data: { file: createdFile } } as never)
    const onCreated = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <CreateOfficeFileDialog
        open
        onOpenChange={onOpenChange}
        projects={[
          { id: 'p1', name: '项目一' },
          { id: 'p2', name: '项目二' },
        ]}
        onCreated={onCreated}
      />,
    )

    expect(screen.getByTestId('create-office-kind-docx').getAttribute('aria-pressed')).toBe('true')
    fireEvent.change(screen.getByTestId('new-bitable-project'), { target: { value: 'p2' } })
    fireEvent.change(screen.getByTestId('new-bitable-name'), { target: { value: '季度计划' } })
    fireEvent.click(screen.getByTestId('new-bitable-submit'))

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith('/api/workspace/projects/p2/files/blank', {
        method: 'POST',
        body: JSON.stringify({ kind: 'docx', name: '季度计划' }),
      }),
    )
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(createdFile, 'p2'))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(toast.success).toHaveBeenCalledWith('success:季度计划.docx')
  })

  it('固定项目时隐藏项目选择器，切换到演示文稿后使用对应默认名称与类型', async () => {
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { file: { ...createdFile, id: 'file-2', name: '未命名演示.pptx' } },
    } as never)
    const onCreated = vi.fn()
    render(
      <CreateOfficeFileDialog
        open
        onOpenChange={() => undefined}
        projects={[]}
        fixedProjectId="fixed-p"
        onCreated={onCreated}
      />,
    )

    expect(screen.queryByTestId('new-bitable-project')).toBeNull()
    fireEvent.click(screen.getByTestId('create-office-kind-pptx'))
    expect(screen.getByTestId('create-office-kind-pptx').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByTestId('new-bitable-submit'))

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith('/api/workspace/projects/fixed-p/files/blank', {
        method: 'POST',
        body: JSON.stringify({ kind: 'pptx', name: 'namePlaceholderPpt' }),
      }),
    )
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'file-2' }), 'fixed-p'))
  })

  it('选择周报模板时预填默认名称并提交模板标识，切换文件类型后回到空白模板', async () => {
    vi.mocked(fetchApi).mockResolvedValue({ success: true, data: { file: createdFile } } as never)
    const onCreated = vi.fn()
    render(
      <CreateOfficeFileDialog
        open
        onOpenChange={() => undefined}
        projects={[{ id: 'p1', name: '项目一' }]}
        onCreated={onCreated}
      />,
    )

    fireEvent.click(screen.getByTestId('create-office-template-weekly-report'))
    expect(screen.getByTestId('create-office-template-weekly-report').getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect((screen.getByTestId('new-bitable-name') as HTMLInputElement).value).toBe(
      'templateWeeklyReportName',
    )
    fireEvent.change(screen.getByTestId('new-bitable-name'), { target: { value: '第 5 周周报' } })
    fireEvent.click(screen.getByTestId('new-bitable-submit'))

    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith('/api/workspace/projects/p1/files/blank', {
        method: 'POST',
        body: JSON.stringify({ kind: 'docx', name: '第 5 周周报', template: 'weekly-report' }),
      }),
    )
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(createdFile, 'p1'))
  })

  it('切换文件类型重置模板选择，多维表格不显示模板选择器', () => {
    vi.mocked(fetchApi).mockResolvedValue({ success: true, data: { file: createdFile } } as never)
    render(
      <CreateOfficeFileDialog
        open
        onOpenChange={() => undefined}
        projects={[{ id: 'p1', name: '项目一' }]}
        onCreated={vi.fn()}
      />,
    )

    expect(screen.getByTestId('create-office-template-picker')).toBeTruthy()
    fireEvent.click(screen.getByTestId('create-office-template-meeting-minutes'))
    expect(screen.getByTestId('create-office-template-meeting-minutes').getAttribute('aria-pressed')).toBe(
      'true',
    )
    fireEvent.click(screen.getByTestId('create-office-kind-ibase'))
    expect(screen.queryByTestId('create-office-template-picker')).toBeNull()
    fireEvent.click(screen.getByTestId('create-office-kind-xlsx'))
    expect(screen.getByTestId('create-office-template-blank').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('create-office-template-budget')).toBeTruthy()
    expect(screen.queryByTestId('create-office-template-weekly-report')).toBeNull()
  })

  it('多维表格复用既有 .ibase 序列化并按原上传接口创建', async () => {
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { file: { ...createdFile, id: 'file-3', name: '需求池.ibase' } },
    } as never)
    const onCreated = vi.fn()
    render(
      <CreateOfficeFileDialog
        open
        onOpenChange={() => undefined}
        projects={[{ id: 'p1', name: '项目一' }]}
        onCreated={onCreated}
      />,
    )

    fireEvent.click(screen.getByTestId('create-office-kind-ibase'))
    fireEvent.change(screen.getByTestId('new-bitable-name'), { target: { value: '需求池' } })
    fireEvent.click(screen.getByTestId('new-bitable-submit'))

    await waitFor(() => expect(fetchApi).toHaveBeenCalled())
    const [url, init] = vi.mocked(fetchApi).mock.calls[0]!
    expect(url).toBe('/api/workspace/projects/p1/files')
    expect(init?.method).toBe('POST')
    const form = init?.body as FormData
    const file = form.get('file') as File
    expect(file.name).toBe('需求池.ibase')
    expect(file.type).toBe('application/json')
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'file-3' }), 'p1'))
  })
})
