// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@/components/editor/RichTextEditor', async () => {
  const React = await import('react')
  return {
    RichTextEditor: React.forwardRef(function MockRichTextEditor(
      props: { value?: string; onChange?: (html: string) => void },
      ref: React.ForwardedRef<{ getHTML: () => string }>,
    ) {
      const value = props.value ?? ''
      React.useImperativeHandle(ref, () => ({ getHTML: () => value }))
      return React.createElement('textarea', {
        value,
        'aria-label': '文档正文',
        onChange: (event: { target: { value: string } }) => props.onChange?.(event.target.value),
      })
    }),
  }
})

import { DocEditPanel } from '../doc-edit-panel'
import {
  FIXTURE_PNG_A_BASE64,
  FIXTURE_PNG_A_URL,
  FIXTURE_PNG_B_BASE64,
  FIXTURE_PNG_B_URL,
  makeImageDocx,
} from '@/lib/__tests__/fixtures/make-docx'

function pngFile(base64: string, name: string): File {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new File([bytes], name, { type: 'image/png' })
}

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
})

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function docxBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type: DOCX_MIME })
}

describe('DocEditPanel 文档图片编辑', () => {
  it('支持替换图片、调整尺寸、插入新图片并写回编辑稿', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="图片文档.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-image-0')
    expect(screen.getByTestId('doc-edit-image-preview-0').getAttribute('src')).toBe(
      FIXTURE_PNG_A_URL,
    )
    expect(screen.getByText('原有图片')).toBeTruthy()

    fireEvent.change(screen.getByTestId('doc-edit-image-width-0'), { target: { value: '12' } })
    fireEvent.change(screen.getByTestId('doc-edit-image-height-0'), { target: { value: '6' } })
    fireEvent.click(screen.getByTestId('doc-edit-image-replace-0'))
    fireEvent.change(screen.getByTestId('doc-edit-image-input'), {
      target: { files: [pngFile(FIXTURE_PNG_B_BASE64, '替换.png')] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('doc-edit-image-preview-0').getAttribute('src')).toBe(
        FIXTURE_PNG_B_URL,
      ),
    )

    fireEvent.click(screen.getByTestId('doc-edit-add-image'))
    fireEvent.change(screen.getByTestId('doc-edit-image-input'), {
      target: { files: [pngFile(FIXTURE_PNG_A_BASE64, '新图.png')] },
    })
    await screen.findByTestId('doc-edit-image-new-0')
    expect(screen.getByText('图片 1')).toBeTruthy()
    fireEvent.change(screen.getByTestId('doc-edit-image-width-new-0'), {
      target: { value: '8' },
    })

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('图片文档-编辑稿.docx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:drawing\b/g) ?? []).length).toBe(2)
    expect(xml).toContain('cx="4320000" cy="2160000"')
    expect(xml).toContain('name="图片 1"')
    expect(xml).toContain('第一段')
    expect(xml).toContain('第二段')
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string')
    expect(rels).toContain('Id="rId2"')
    expect(rels).toContain('Id="rId3"')
    expect(zip.file('word/media/image2.png')).toBeTruthy()
    expect(zip.file('word/media/image3.png')).toBeTruthy()
    const contentTypes = await zip.file('[Content_Types].xml')!.async('string')
    expect((contentTypes.match(/Extension="png"/g) ?? []).length).toBe(1)
  })

  it('删除原有图片后保存，图片从文档中移除', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="删除图片.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-image-0')
    fireEvent.click(screen.getByTestId('doc-edit-image-delete-0'))
    expect(screen.queryByTestId('doc-edit-image-0')).toBeNull()
    expect(screen.getByText('已修改 1 处')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).not.toContain('<w:drawing')
    expect(xml).toContain('第一段')
    expect(xml).toContain('第二段')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
