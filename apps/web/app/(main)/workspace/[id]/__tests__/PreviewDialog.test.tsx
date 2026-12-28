// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const captured = vi.hoisted(
  () => [] as Array<{ name?: string; fileId?: string; projectId?: string }>,
)

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@/components/media/file-viewer-dialog', () => ({
  FileViewerDialog: ({
    target,
  }: {
    target: { name?: string; fileId?: string; projectId?: string }
  }) => {
    captured.push(target)
    return <div data-testid="viewer" />
  },
}))

import { PreviewDialog } from '../PreviewDialog'

afterEach(() => {
  cleanup()
  captured.length = 0
})

describe('PreviewDialog 工作区预览', () => {
  it('把工作区文件 ID 与项目 ID 透传给统一查看器，编辑保存才能写回版本链', () => {
    const blob = new Blob(['{}'], { type: 'application/json' })
    render(
      <PreviewDialog
        preview={{
          file: {
            id: '019394e7-1e03-46f5-b37a-266b3e9c2bce',
            name: '生产验收多维表格.ibase',
            size: blob.size,
            mimeType: 'application/json',
            createdAt: '2026-12-27T00:00:00.000Z',
          },
          url: 'blob:test',
          blob,
          loading: false,
        }}
        projectId="4a24c7a5-40b4-485e-a926-7abbdb7e8c09"
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByTestId('viewer')).toBeTruthy()
    expect(captured).toEqual([
      expect.objectContaining({
        name: '生产验收多维表格.ibase',
        fileId: '019394e7-1e03-46f5-b37a-266b3e9c2bce',
        projectId: '4a24c7a5-40b4-485e-a926-7abbdb7e8c09',
      }),
    ])
  })
})
