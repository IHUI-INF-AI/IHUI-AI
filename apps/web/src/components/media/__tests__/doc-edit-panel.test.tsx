// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { patchDocxExtras } from '@/lib/docx-extras'
import { readDocxContentControls } from '@/lib/docx-content-controls'

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('next-intl', async () => {
  const messages = (await import('../../../../../../packages/i18n/messages/web/zh-CN.json'))
    .default as { docEdit: Record<string, string> }
  const translator = (key: string, vars?: Record<string, unknown>): string => {
    const fallback: Record<string, string> = {
      contentControlsSection: '内容控件',
      controlCount: '共 {count} 项',
      noContentControls: '文档中未检测到内容控件，可在下方新增复选框、下拉列表、文本或日期控件。',
      controlCheckbox: '复选框',
      controlDropdown: '下拉列表',
      controlText: '文本',
      controlDate: '日期',
      controlType: '控件类型',
      controlTitle: '控件标题',
      controlDefaultChecked: '默认勾选',
      controlOptions: '可选项',
      controlOptionsPlaceholder: '用逗号分隔，如：高, 中, 低',
      controlValue: '默认值',
      insertControl: '插入控件',
      untitled: '未命名',
      controlChecked: '已勾选',
      removeControl: '移除',
      tocUpdate: '更新目录与页码',
      tocUpdateQueued: '已标记更新（保存后生效）',
      tocUpdateHint: '按标题样式与分页估算刷新目录条目和页码，Word 打开时自动校正',
    }
    const template = messages.docEdit[key] ?? fallback[key] ?? key
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      vars && name in vars ? String(vars[name]) : match,
    )
  }
  return { useTranslations: () => translator }
})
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
  makeDocx,
  makeImageDocx,
  makeTableDocx,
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
    fireEvent.change(screen.getByTestId('doc-edit-image-rotation-0'), { target: { value: '30' } })
    fireEvent.change(screen.getByTestId('doc-edit-image-crop-left-0'), { target: { value: '10' } })
    fireEvent.change(screen.getByTestId('doc-edit-image-crop-top-0'), { target: { value: '5' } })
    fireEvent.change(screen.getByTestId('doc-edit-image-crop-right-0'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-image-wrap-0'), { target: { value: 'square' } })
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
    fireEvent.change(screen.getByTestId('doc-edit-image-wrap-new-0'), {
      target: { value: 'behind' },
    })

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('图片文档-编辑稿.docx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:drawing\b/g) ?? []).length).toBe(2)
    expect(xml).toContain('cx="4320000" cy="2160000"')
    expect(xml).toContain('rot="1800000"')
    expect(xml).toContain('<a:srcRect l="10000" t="5000" r="15000" b="0"/>')
    expect(xml).toContain('<wp:wrapSquare wrapText="bothSides"/>')
    expect(xml).toContain('<wp:wrapNone/>')
    expect(xml).toContain('behindDoc="1"')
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

  it('支持查找替换正文内容并写回编辑稿', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="查找文档.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )
    await screen.findByTestId('doc-edit-image-0')
    fireEvent.click(screen.getByTestId('doc-edit-find-toggle'))
    const findInput = screen.getByTestId('doc-edit-find-input')
    await waitFor(() => expect(document.activeElement).toBe(findInput))
    fireEvent.keyDown(findInput, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('doc-edit-find-panel')).toBeNull())
    fireEvent.keyDown(screen.getByLabelText('文档正文'), { key: 'f', ctrlKey: true })
    const reopenedInput = await screen.findByTestId('doc-edit-find-input')
    await waitFor(() => expect(document.activeElement).toBe(reopenedInput))
    fireEvent.change(reopenedInput, { target: { value: '段' } })
    fireEvent.change(screen.getByTestId('doc-edit-replace-input'), { target: { value: '节' } })
    fireEvent.click(screen.getByTestId('doc-edit-replace-all'))
    await waitFor(() =>
      expect((screen.getByLabelText('文档正文') as HTMLTextAreaElement).value).toBe(
        '<p>第一节</p><p>第二节</p>',
      ),
    )
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('第一节')
    expect(xml).toContain('第二节')
    expect(xml).not.toContain('第一段')
  })

  it('查找时实时展示命中数量，不改动正文', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="计数文档.docx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )
    await screen.findByTestId('doc-edit-image-0')
    fireEvent.click(screen.getByTestId('doc-edit-find-toggle'))
    const findInput = screen.getByTestId('doc-edit-find-input')
    fireEvent.change(findInput, { target: { value: '段' } })
    await waitFor(() =>
      expect(screen.getByTestId('doc-edit-find-count').textContent).toBe('找到 2 处'),
    )
    fireEvent.change(findInput, { target: { value: '不存在' } })
    await waitFor(() =>
      expect(screen.getByTestId('doc-edit-find-count').textContent).toBe('找到 0 处'),
    )
    expect((screen.getByLabelText('文档正文') as HTMLTextAreaElement).value).toBe(
      '<p>第一段</p><p>第二段</p>',
    )
  })

  it('上一处/下一处在命中之间循环定位，序号跟随切换', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="定位文档.docx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )
    await screen.findByTestId('doc-edit-image-0')
    fireEvent.click(screen.getByTestId('doc-edit-find-toggle'))
    const findInput = screen.getByTestId('doc-edit-find-input')
    fireEvent.change(findInput, { target: { value: '段' } })
    await waitFor(() =>
      expect(screen.getByTestId('doc-edit-find-count').textContent).toBe('找到 2 处'),
    )
    expect(screen.getByTestId('doc-edit-find-index').textContent).toBe('第 1 / 共 2 处')

    fireEvent.click(screen.getByTestId('doc-edit-find-next'))
    expect(screen.getByTestId('doc-edit-find-index').textContent).toBe('第 2 / 共 2 处')
    fireEvent.click(screen.getByTestId('doc-edit-find-next'))
    expect(screen.getByTestId('doc-edit-find-index').textContent).toBe('第 1 / 共 2 处')
    fireEvent.click(screen.getByTestId('doc-edit-find-prev'))
    expect(screen.getByTestId('doc-edit-find-index').textContent).toBe('第 2 / 共 2 处')

    fireEvent.change(findInput, { target: { value: '不存在' } })
    await waitFor(() =>
      expect(screen.getByTestId('doc-edit-find-count').textContent).toBe('找到 0 处'),
    )
    expect((screen.getByTestId('doc-edit-find-next') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByTestId('doc-edit-find-prev') as HTMLButtonElement).disabled).toBe(true)
  })

  it('支持撤销与重做正文和页面设置修改，并支持快捷键', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="撤销重做验证.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByLabelText('文档正文')
    const undoButton = screen.getByTestId('doc-edit-undo') as HTMLButtonElement
    const redoButton = screen.getByTestId('doc-edit-redo') as HTMLButtonElement
    await waitFor(() => expect(undoButton.disabled).toBe(true))
    expect(redoButton.disabled).toBe(true)

    const htmlValue = () => (screen.getByLabelText('文档正文') as HTMLTextAreaElement).value
    expect(htmlValue()).toBe('<p>第一段</p><p>第二段</p>')
    fireEvent.change(screen.getByLabelText('文档正文'), {
      target: { value: '<p>改后的正文</p>' },
    })
    await waitFor(() => expect(undoButton.disabled).toBe(false))
    expect(htmlValue()).toBe('<p>改后的正文</p>')

    fireEvent.click(undoButton)
    await waitFor(() => expect(htmlValue()).toBe('<p>第一段</p><p>第二段</p>'))
    expect(undoButton.disabled).toBe(true)
    expect(redoButton.disabled).toBe(false)

    fireEvent.click(redoButton)
    await waitFor(() => expect(htmlValue()).toBe('<p>改后的正文</p>'))
    expect(redoButton.disabled).toBe(true)

    const orientation = () => screen.getByTestId('doc-edit-page-orientation') as HTMLSelectElement
    expect(orientation().value).toBe('portrait')
    fireEvent.change(orientation(), { target: { value: 'landscape' } })
    await waitFor(() => expect(orientation().value).toBe('landscape'))
    fireEvent.click(undoButton)
    await waitFor(() => expect(orientation().value).toBe('portrait'))
    expect(htmlValue()).toBe('<p>改后的正文</p>')

    const editor = screen.getByLabelText('文档正文')
    fireEvent.keyDown(editor, { key: 'z', ctrlKey: true })
    await waitFor(() => expect(htmlValue()).toBe('<p>第一段</p><p>第二段</p>'))
    fireEvent.keyDown(editor, { key: 'z', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(htmlValue()).toBe('<p>改后的正文</p>'))
    expect(orientation().value).toBe('portrait')
    fireEvent.keyDown(editor, { key: 'y', ctrlKey: true })
    await waitFor(() => expect(orientation().value).toBe('landscape'))
    expect(htmlValue()).toBe('<p>改后的正文</p>')
    fireEvent.keyDown(editor, { key: 's', ctrlKey: true })
    await waitFor(() => expect(saved).toHaveLength(1))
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

describe('DocEditPanel 文档表格编辑', () => {
  it('支持修改单元格、添加行与列并写回编辑稿', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="表格文档.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    expect(screen.getByText('3 行 × 3 列')).toBeTruthy()
    expect((screen.getByTestId('doc-edit-table-cell-0-1-1') as HTMLTextAreaElement).value).toBe('2')

    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-1-1'), { target: { value: '3' } })
    expect(screen.getByText('已修改 1 张')).toBeTruthy()

    fireEvent.click(screen.getByTestId('doc-edit-table-add-row-0'))
    await screen.findByTestId('doc-edit-table-cell-0-3-0')
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-3-0'), {
      target: { value: '打印纸' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-3-1'), { target: { value: '10' } })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-3-2'), { target: { value: '50' } })

    fireEvent.click(screen.getByTestId('doc-edit-table-add-col-0'))
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-0-3'), {
      target: { value: '备注' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-3-3'), {
      target: { value: '新增' },
    })
    expect(screen.getByText('4 行 × 4 列')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('表格文档-编辑稿.docx')
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(16)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(4)
    expect(xml).toContain('打印纸')
    expect(xml).toContain('备注')
    expect(xml).toContain('新增')
    expect(xml).toContain('办公用品采购表')
  })

  it('支持在表格中间插入、删除行与列并按原行列顺序写回', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="中间增删表格.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    fireEvent.click(screen.getByTestId('doc-edit-table-row-below-0-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-col-left-0-2'))
    expect(screen.getByText('4 行 × 4 列')).toBeTruthy()

    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-0-2'), {
      target: { value: '分类' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-1-0'), {
      target: { value: '打印纸' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-1-1'), {
      target: { value: '10' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-1-2'), {
      target: { value: '耗材' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-1-3'), {
      target: { value: '200' },
    })

    fireEvent.click(screen.getByTestId('doc-edit-table-row-delete-0-2'))
    fireEvent.click(screen.getByTestId('doc-edit-table-col-delete-0-1'))
    expect(screen.getByText('3 行 × 3 列')).toBeTruthy()
    expect((screen.getByTestId('doc-edit-table-cell-0-0-0') as HTMLTextAreaElement).value).toBe(
      '项目',
    )
    expect((screen.getByTestId('doc-edit-table-cell-0-0-1') as HTMLTextAreaElement).value).toBe(
      '分类',
    )
    expect((screen.getByTestId('doc-edit-table-cell-0-0-2') as HTMLTextAreaElement).value).toBe(
      '金额',
    )
    expect((screen.getByTestId('doc-edit-table-cell-0-1-0') as HTMLTextAreaElement).value).toBe(
      '打印纸',
    )

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(9)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(3)
    expect((xml.match(/w:eastAsia="宋体"/g) ?? []).length).toBe(8)
    expect((xml.match(/<w:tcW\b/g) ?? []).length).toBe(9)
    expect(xml.indexOf('项目')).toBeLessThan(xml.indexOf('打印纸'))
    expect(xml.indexOf('打印纸')).toBeLessThan(xml.indexOf('办公椅'))
    expect(xml).toContain('分类')
    expect(xml).toContain('耗材')
    expect(xml).not.toContain('办公桌')
    expect(xml).not.toContain('数量')
  })

  it('支持设置单元格对齐、加粗与底纹，并在插入行后保持样式对齐', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="表格样式.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    expect(screen.getByTestId('doc-edit-table-style-bar-0').textContent).toContain(
      '点击单元格后，可设置对齐、加粗与底纹',
    )

    for (let col = 0; col < 3; col += 1) {
      fireEvent.focus(screen.getByTestId(`doc-edit-table-cell-0-0-${col}`))
      fireEvent.click(screen.getByTestId('doc-edit-table-cell-align-center-0'))
      fireEvent.click(screen.getByTestId('doc-edit-table-cell-bold-0'))
      fireEvent.change(screen.getByTestId('doc-edit-table-cell-shade-0'), {
        target: { value: 'E8EEF7' },
      })
      fireEvent.change(screen.getByTestId('doc-edit-table-cell-vertical-0'), {
        target: { value: 'center' },
      })
      fireEvent.change(screen.getByTestId('doc-edit-table-cell-border-0'), {
        target: { value: 'all' },
      })
    }
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-1-2'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-align-right-0'))
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-2-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-bold-0'))
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-shade-0'), {
      target: { value: 'FEF3C7' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-vertical-0'), {
      target: { value: 'bottom' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-border-0'), {
      target: { value: 'bottom' },
    })
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-2-2'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-align-right-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-bold-0'))

    expect(screen.getByText('已修改 1 张')).toBeTruthy()
    expect(screen.getByTestId('doc-edit-table-cell-0-0-0').style.textAlign).toBe('center')
    expect(screen.getByTestId('doc-edit-table-cell-0-0-0').style.fontWeight).toBe('700')
    expect(screen.getByTestId('doc-edit-table-cell-0-0-0').parentElement?.style.verticalAlign).toBe(
      'center',
    )
    expect(
      screen.getByTestId('doc-edit-table-cell-0-0-0').parentElement?.style.borderTopStyle,
    ).toBe('solid')

    fireEvent.click(screen.getByTestId('doc-edit-table-row-below-0-0'))
    expect(screen.getByText('4 行 × 3 列')).toBeTruthy()
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-0-0'))
    expect(
      screen.getByTestId('doc-edit-table-cell-align-center-0').getAttribute('aria-pressed'),
    ).toBe('true')
    expect(screen.getByTestId('doc-edit-table-cell-bold-0').getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect((screen.getByTestId('doc-edit-table-cell-shade-0') as HTMLSelectElement).value).toBe(
      'E8EEF7',
    )
    expect((screen.getByTestId('doc-edit-table-cell-vertical-0') as HTMLSelectElement).value).toBe(
      'center',
    )
    expect((screen.getByTestId('doc-edit-table-cell-border-0') as HTMLSelectElement).value).toBe(
      'all',
    )
    fireEvent.click(screen.getByTestId('doc-edit-table-row-delete-0-1'))
    expect(screen.getByText('3 行 × 3 列')).toBeTruthy()
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-0-0'))
    expect(
      screen.getByTestId('doc-edit-table-cell-align-center-0').getAttribute('aria-pressed'),
    ).toBe('true')
    expect((screen.getByTestId('doc-edit-table-cell-shade-0') as HTMLSelectElement).value).toBe(
      'E8EEF7',
    )

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(9)
    expect((xml.match(/<w:jc w:val="center"\/>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:jc w:val="right"\/>/g) ?? []).length).toBe(2)
    expect((xml.match(/w:fill="E8EEF7"/g) ?? []).length).toBe(3)
    expect((xml.match(/w:fill="FEF3C7"/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:vAlign w:val="center"\/>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:vAlign w:val="bottom"\/>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:tcBorders>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:b\/>/g) ?? []).length).toBe(5)
    const cells = xml.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) ?? []
    const chairCell = cells.find((cell) => cell.includes('办公椅')) ?? ''
    expect(chairCell).toContain('w:fill="FEF3C7"')
    expect(chairCell).toContain('<w:b/>')
    const headerCell = cells.find((cell) => cell.includes('项目')) ?? ''
    expect(headerCell).toContain('w:jc w:val="center"')
    expect(headerCell).toContain('w:fill="E8EEF7"')
    expect(headerCell).toContain('<w:b/>')
    expect(xml).toContain('w:tblBorders')
  })

  it('支持设置表格单元格文字斜体、下划线、删除线、字号与颜色并写回', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="单元格文字样式.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    const cell = screen.getByTestId('doc-edit-table-cell-0-0-0') as HTMLTextAreaElement
    fireEvent.focus(cell)
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-italic-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-underline-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-cell-strike-0'))
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-font-size-0'), {
      target: { value: '14' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-color-0'), {
      target: { value: '#ff0000' },
    })

    expect(cell.style.fontStyle).toBe('italic')
    expect(cell.style.textDecorationLine).toContain('underline')
    expect(cell.style.textDecorationLine).toContain('line-through')
    expect(cell.style.fontSize).toBe('14pt')
    expect(cell.style.color).toBe('#FF0000')
    expect(screen.getByText('已修改 1 张')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    const cells = xml.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) ?? []
    const headerCell = cells.find((item) => item.includes('项目')) ?? ''
    expect(headerCell).toContain('<w:i/>')
    expect(headerCell).toContain('<w:u w:val="single"/>')
    expect(headerCell).toContain('<w:strike/>')
    expect(headerCell).toContain('<w:sz w:val="28"/>')
    expect(headerCell).toContain('<w:color w:val="FF0000"/>')
  })

  it('支持设置表格单元格边距与整表边框并写回文档', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="表格边距边框.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    const paddingInput = screen.getByTestId('doc-edit-table-cell-padding-0') as HTMLInputElement
    const bordersSelect = screen.getByTestId('doc-edit-table-borders-0') as HTMLSelectElement
    expect(paddingInput.value).toBe('')
    expect(bordersSelect.value).toBe('all')
    fireEvent.change(paddingInput, { target: { value: '0.2' } })
    fireEvent.change(bordersSelect, { target: { value: 'outer' } })
    expect(paddingInput.value).toBe('0.2')
    expect(bordersSelect.value).toBe('outer')
    expect(screen.getByText('已修改 1 张')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:tblCellMar><w:top w:w="113" w:type="dxa"/>')
    const tblBorders = /<w:tblBorders>[\s\S]*?<\/w:tblBorders>/.exec(xml)?.[0] ?? ''
    expect(tblBorders).toContain('<w:top w:val="single"')
    expect(tblBorders).toContain('<w:insideH w:val="nil"/>')
    expect(tblBorders).toContain('<w:insideV w:val="nil"/>')
  })

  it('支持设置表格列宽与行高并写回文档', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="表格尺寸.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-0-0'))
    expect((screen.getByTestId('doc-edit-table-col-width-0') as HTMLInputElement).value).toBe(
      '4.23',
    )
    expect((screen.getByTestId('doc-edit-table-row-height-0') as HTMLInputElement).value).toBe('')
    fireEvent.change(screen.getByTestId('doc-edit-table-col-width-0'), { target: { value: '5' } })
    fireEvent.change(screen.getByTestId('doc-edit-table-row-height-0'), { target: { value: '1' } })
    fireEvent.focus(screen.getByTestId('doc-edit-table-cell-0-0-1'))
    fireEvent.change(screen.getByTestId('doc-edit-table-col-width-0'), { target: { value: '6' } })

    expect(screen.getByText('已修改 1 张')).toBeTruthy()
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:gridCol w:w="2835"/>')
    expect(xml).toContain('<w:gridCol w:w="3402"/>')
    expect(xml).toContain('<w:gridCol w:w="2400"/>')
    expect((xml.match(/<w:tcW w:w="2835"/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tcW w:w="3402"/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:trHeight w:val="567"[^>]*\/>/g) ?? []).length).toBe(1)
  })

  it('支持设置表格对齐与跨页重复标题行并写回文档', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="表格属性.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    const alignSelect = screen.getByTestId('doc-edit-table-align-0') as HTMLSelectElement
    const repeatBox = screen.getByTestId('doc-edit-table-repeat-header-0')
    expect(alignSelect.value).toBe('')
    expect(repeatBox.getAttribute('data-state')).toBe('unchecked')
    fireEvent.change(alignSelect, { target: { value: 'right' } })
    fireEvent.click(repeatBox)
    expect(alignSelect.value).toBe('right')
    expect(repeatBox.getAttribute('data-state')).toBe('checked')
    expect(screen.getByText('已修改 1 张')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(xml)?.[0] ?? ''
    expect(tblPr).toContain('<w:jc w:val="right"/>')
    const firstRow = /<w:tr>[\s\S]*?<\/w:tr>/.exec(xml)?.[0] ?? ''
    expect(firstRow).toContain('<w:tblHeader/>')
  })

  it('支持删除末尾行、列以及恢复表格原样', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="删减表格.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    fireEvent.click(screen.getByTestId('doc-edit-table-delete-row-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-delete-col-0'))
    expect(screen.getByText('2 行 × 2 列')).toBeTruthy()
    fireEvent.click(screen.getByTestId('doc-edit-table-reset-0'))
    expect(screen.getByText('3 行 × 3 列')).toBeTruthy()
    expect(screen.queryByText('已修改 1 张')).toBeNull()

    fireEvent.click(screen.getByTestId('doc-edit-table-delete-row-0'))
    fireEvent.click(screen.getByTestId('doc-edit-table-delete-col-0'))
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(2)
    expect(xml).not.toContain('办公椅')
  })
})

describe('DocEditPanel 页面设置', () => {
  it('支持自定义四边页边距与页面背景色写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="页面设置.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-page-margin-top')
    fireEvent.change(screen.getByTestId('doc-edit-page-margin-top'), {
      target: { value: '2.5' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-margin-bottom'), {
      target: { value: '1.5' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-margin-left'), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-margin-right'), {
      target: { value: '4' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-background-color'), {
      target: { value: '#ffd966' },
    })
    expect(screen.getByTestId('doc-edit-page-background-clear')).toBeTruthy()
    expect(screen.getByText('页面背景色')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:pgMar w:top="1417" w:right="2268" w:bottom="850" w:left="1701"')
    expect(xml).toContain('<w:background w:color="FFD966"/>')
  })
})

describe('DocEditPanel 合并单元格与文档附加能力', () => {
  it('支持向右合并、拆分单元格并写回 gridSpan', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="合并表格.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-table-0')
    const cell = screen.getByTestId('doc-edit-table-cell-0-0-0')
    fireEvent.focus(cell)
    fireEvent.change(cell, { target: { value: '合并标题' } })
    fireEvent.change(screen.getByTestId('doc-edit-table-cell-0-0-1'), {
      target: { value: '右侧内容' },
    })
    fireEvent.focus(cell)
    fireEvent.click(screen.getByTestId('doc-edit-table-merge-right-0'))
    expect(cell.closest('td')?.getAttribute('colspan')).toBe('2')
    expect(screen.queryByTestId('doc-edit-table-cell-0-0-1')).toBeNull()
    expect((cell as HTMLTextAreaElement).value).toContain('合并标题')
    expect((cell as HTMLTextAreaElement).value).toContain('右侧内容')

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:gridSpan w:val="2"/>')
  })

  it('支持新增批注、脚注与插入自动目录并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段正文', '第二段正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="批注文档.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-comment-text')
    expect(screen.getByText('暂无批注')).toBeTruthy()
    fireEvent.change(screen.getByTestId('doc-edit-comment-paragraph'), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-comment-text'), {
      target: { value: '请核对第二段' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-footnote-paragraph'), {
      target: { value: '1' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-footnote-text'), {
      target: { value: '脚注说明' },
    })
    fireEvent.click(screen.getByTestId('doc-edit-toc-toggle'))
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('w:commentRangeStart')
    expect(xml).toContain('w:footnoteReference')
    expect(xml).toContain('w:instrText')
    expect(await zip.file('word/comments.xml')?.async('string')).toContain('请核对第二段')
    expect(await zip.file('word/footnotes.xml')?.async('string')).toContain('脚注说明')
  })

  it('支持对已有目录执行更新目录与页码并写回', async () => {
    const base = await makeDocx([], {
      rawParagraphs: [
        '<w:p><w:pPr><w:pStyle w:val="TOCHeading"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>目录将在 Word 中更新域后生成</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>',
        '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>第一章 总则</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>正文内容</w:t></w:r></w:p>',
        '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
        '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>第一节 范围</w:t></w:r></w:p>',
      ],
    })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(base)}
        name="目录文档.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    const updateButton = await screen.findByTestId('doc-edit-toc-update')
    fireEvent.click(updateButton)
    expect(screen.getByText('已标记更新（保存后生效）')).toBeTruthy()
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml.match(/<w:instrText\b/g) ?? []).toHaveLength(1)
    expect(xml).toMatch(/<w:pStyle w:val="TOC1"\/>[\s\S]*?第一章 总则[\s\S]*?<w:t>1<\/w:t>/)
    expect(xml).toMatch(/<w:pStyle w:val="TOC2"\/>[\s\S]*?第一节 范围[\s\S]*?<w:t>2<\/w:t>/)
  })

  it('支持编辑已有批注与脚注并删除脚注', async () => {
    const base = await makeImageDocx({ paragraphs: ['第一段正文', '第二段正文'] })
    const seeded = await patchDocxExtras(base, {
      commentsToAdd: [{ paragraphIndex: 0, text: '原始批注', author: '李总' }],
      footnotesToAdd: [{ paragraphIndex: 0, text: '待删除脚注' }],
    })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(seeded.bytes!)}
        name="批注脚注编辑.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    const commentInput = (await screen.findByTestId('doc-edit-comment-edit-0')) as HTMLInputElement
    expect(commentInput.value).toBe('原始批注')
    fireEvent.change(commentInput, { target: { value: '修改后的批注' } })
    const footnoteInput = screen.getByTestId('doc-edit-footnote-edit-1') as HTMLInputElement
    expect(footnoteInput.value).toBe('待删除脚注')
    fireEvent.change(footnoteInput, { target: { value: '修改后的脚注' } })
    fireEvent.click(screen.getByTestId('doc-edit-footnote-delete-1'))
    expect(screen.getByText('暂无脚注')).toBeTruthy()

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    expect(await zip.file('word/comments.xml')?.async('string')).toContain('修改后的批注')
    expect(zip.file('word/footnotes.xml')).toBeNull()
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).not.toContain('w:footnoteReference')
  })

  it('支持启用页面边框并设置样式、粗细与颜色', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="页面边框.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-page-border-toggle')
    expect(screen.queryByTestId('doc-edit-page-border-style')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-page-border-toggle'))
    fireEvent.change(screen.getByTestId('doc-edit-page-border-style'), {
      target: { value: 'dotted' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-border-size'), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-border-color'), {
      target: { value: '#336699' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:pgBorders w:offsetFrom="page">')
    expect(xml).toContain('<w:top w:val="dotted" w:sz="16" w:space="24" w:color="336699"/>')
    expect(xml).toContain('<w:left w:val="dotted" w:sz="16" w:space="24" w:color="336699"/>')
  })

  it('支持设置页码格式与起始页码并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="页码设置.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-page-number')
    expect(screen.queryByTestId('doc-edit-page-number-format')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-page-number'))
    fireEvent.change(screen.getByTestId('doc-edit-page-number-format'), {
      target: { value: 'upperLetter' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-number-start'), {
      target: { value: '2' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:pgNumType w:fmt="upperLetter" w:start="2"/>')
    expect(await zip.file('word/footerIhui1.xml')?.async('string')).toContain('PAGE')
  })

  it('支持设置首页独立页眉页脚并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="首页页眉页脚.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-different-first-page')
    expect(screen.queryByTestId('doc-edit-first-header')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-different-first-page'))
    fireEvent.change(screen.getByTestId('doc-edit-first-header'), {
      target: { value: '封面页眉' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-first-footer'), {
      target: { value: '封面页脚' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:titlePg/>')
    expect(xml).toContain('w:type="first"')
    const headerParts = Object.keys(zip.files).filter((name) =>
      /^word\/headerIhui\d+\.xml$/.test(name),
    )
    expect(headerParts).toHaveLength(1)
    const headerContents = await Promise.all(
      headerParts.map((name) => zip.file(name)!.async('string')),
    )
    expect(headerContents.some((content) => content.includes('封面页眉'))).toBe(true)
    const footerParts = Object.keys(zip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    expect(footerParts).toHaveLength(1)
    const footerContents = await Promise.all(
      footerParts.map((name) => zip.file(name)!.async('string')),
    )
    expect(footerContents.some((content) => content.includes('封面页脚'))).toBe(true)
  })

  it('支持设置奇偶页不同页眉页脚并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="奇偶页页眉页脚.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-different-odd-even-page')
    expect(screen.queryByTestId('doc-edit-even-header')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-different-odd-even-page'))
    fireEvent.change(screen.getByTestId('doc-edit-even-header'), {
      target: { value: '偶数页页眉' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-even-footer'), {
      target: { value: '偶数页页脚' },
    })
    fireEvent.click(screen.getByTestId('doc-edit-page-number'))
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/w:type="even"/g) ?? []).length).toBe(2)
    expect(await zip.file('word/settings.xml')?.async('string')).toContain('<w:evenAndOddHeaders/>')
    const headerParts = Object.keys(zip.files).filter((name) =>
      /^word\/headerIhui\d+\.xml$/.test(name),
    )
    const headerContents = await Promise.all(
      headerParts.map((name) => zip.file(name)!.async('string')),
    )
    expect(headerContents.some((content) => content.includes('偶数页页眉'))).toBe(true)
    const footerParts = Object.keys(zip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    expect(footerParts).toHaveLength(2)
    const footerContents = await Promise.all(
      footerParts.map((name) => zip.file(name)!.async('string')),
    )
    const evenFooterContent = footerContents.find((content) => content.includes('偶数页页脚'))
    expect(evenFooterContent).toBeTruthy()
    expect(evenFooterContent).toContain('PAGE')
    expect(footerContents.every((content) => content.includes('PAGE'))).toBe(true)
  })

  it('支持设置页面垂直对齐与对称页边距并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="页面垂直对齐.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-vertical-alignment')
    fireEvent.change(screen.getByTestId('doc-edit-vertical-alignment'), {
      target: { value: 'both' },
    })
    fireEvent.click(screen.getByTestId('doc-edit-mirror-margins'))
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:vAlign w:val="both"/>')
    expect(await zip.file('word/settings.xml')?.async('string')).toContain('<w:mirrorMargins/>')
    const relsXml = await zip.file('word/_rels/document.xml.rels')?.async('string')
    expect(relsXml).toContain('settings.xml')
  })

  it('支持设置装订线与页眉页脚距边界并写回', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="装订线与边界距离.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-page-gutter')
    fireEvent.change(screen.getByTestId('doc-edit-page-gutter'), { target: { value: '1' } })
    fireEvent.change(screen.getByTestId('doc-edit-page-header-distance'), {
      target: { value: '1.5' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-footer-distance'), {
      target: { value: '2' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('w:header="850"')
    expect(xml).toContain('w:footer="1134"')
    expect(xml).toContain('w:gutter="567"')
  })

  it('支持启用行号并设置编号方式、间隔与起始行号', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['正文'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="行号设置.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-line-numbering')
    expect(screen.queryByTestId('doc-edit-line-numbering-restart')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-line-numbering'))
    fireEvent.change(screen.getByTestId('doc-edit-line-numbering-restart'), {
      target: { value: 'newSection' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-line-numbering-count-by'), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-line-numbering-start'), {
      target: { value: '7' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:lnNumType w:restart="newSection" w:countBy="3" w:start="7"/>')
  })

  it('支持在指定段落之后插入分节符并让新节使用独立方向', async () => {
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="分节符设置.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-section-break')
    expect(screen.queryByTestId('doc-edit-section-break-paragraph')).toBeNull()
    fireEvent.click(screen.getByTestId('doc-edit-section-break'))
    fireEvent.change(screen.getByTestId('doc-edit-section-break-paragraph'), {
      target: { value: '1' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-page-orientation'), {
      target: { value: 'landscape' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:sectPr\b/g) ?? []).length).toBe(2)
    const sectionSects = xml.match(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g) ?? []
    expect(sectionSects[0]).toContain('w:w="11906" w:h="16838"')
    expect(sectionSects[1]).toContain('w:orient="landscape"')
  })

  it('支持修改已有内容控件并新增复选框与下拉列表后保存', async () => {
    const checkbox =
      '<w:sdt><w:sdtPr xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"><w:alias w:val="同意条款"/><w14:checkbox><w14:checked w14:val="1"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:sym w:font="MS Gothic" w:char="2612"/></w:r></w:sdtContent></w:sdt>'
    const text =
      '<w:sdt><w:sdtPr><w:alias w:val="甲方名称"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t>旧公司</w:t></w:r></w:sdtContent></w:sdt>'
    const bytes = await makeDocx([], {
      rawParagraphs: [`<w:p>${checkbox}</w:p>`, `<w:p>${text}</w:p>`],
    })
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="内容控件.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('doc-edit-control-0')
    fireEvent.click(screen.getByTestId('doc-edit-control-check-0'))
    fireEvent.change(screen.getByTestId('doc-edit-control-input-1'), {
      target: { value: '智汇科技有限公司' },
    })

    fireEvent.change(screen.getByTestId('doc-edit-control-kind'), {
      target: { value: 'dropdown' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-control-title'), {
      target: { value: '等级' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-control-options'), {
      target: { value: 'A, B, C' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-control-value'), {
      target: { value: 'B' },
    })
    fireEvent.click(screen.getByTestId('doc-edit-control-add'))
    expect(screen.getByTestId('doc-edit-control-pending-0').textContent).toContain('B')

    fireEvent.change(screen.getByTestId('doc-edit-control-kind'), {
      target: { value: 'checkbox' },
    })
    fireEvent.change(screen.getByTestId('doc-edit-control-title'), {
      target: { value: '确认无误' },
    })
    fireEvent.click(screen.getByTestId('doc-edit-control-checked-new'))
    fireEvent.click(screen.getByTestId('doc-edit-control-add'))

    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const savedBytes = new Uint8Array(buffer)
    const controls = await readDocxContentControls(savedBytes)
    expect(controls).toHaveLength(4)
    expect(controls[0]).toMatchObject({ kind: 'checkbox', checked: false })
    expect(controls[1]).toMatchObject({ kind: 'text', value: '智汇科技有限公司' })
    expect(controls[2]).toMatchObject({ kind: 'dropdown', title: '等级', value: 'B' })
    expect(controls[3]).toMatchObject({ kind: 'checkbox', title: '确认无误', checked: true })
  })

  it('批注显示段落锚点摘录并可定位回填段落号', async () => {
    const base = await makeImageDocx({ paragraphs: ['第一段正文', '第二段正文'] })
    const seeded = await patchDocxExtras(base, {
      commentsToAdd: [{ paragraphIndex: 1, text: '请核对第二段', author: '李总' }],
    })
    render(<DocEditPanel file={docxBlob(seeded.bytes!)} name="批注锚点.docx" onClose={() => {}} />)

    const anchor = await screen.findByTestId('doc-edit-comment-anchor-0')
    expect(anchor.textContent).toContain('段落定位')
    expect(anchor.textContent).toContain('第二段正文')

    fireEvent.change(screen.getByTestId('doc-edit-comment-paragraph'), { target: { value: '1' } })
    expect(screen.getByTestId('doc-edit-comment-anchor-preview').textContent).toContain(
      '第一段正文',
    )
    fireEvent.click(screen.getByTestId('doc-edit-comment-jump-0'))
    expect((screen.getByTestId('doc-edit-comment-paragraph') as HTMLInputElement).value).toBe('2')
    expect(screen.getByTestId('doc-edit-comment-anchor-preview').textContent).toContain(
      '第二段正文',
    )
  })

  it('交给查看器的保存句柄：编辑后 isDirty 为真，调用 save() 真实写回并回调 onSaved', async () => {
    const bytes = await makeDocx(['原始正文'])
    const saved: { blob: Blob; name: string }[] = []
    const box: { handle: { isDirty: () => boolean; save: () => Promise<boolean> } | null } = {
      handle: null,
    }
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="自动保存验证.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
        registerSaveHandle={(next) => {
          box.handle = next
        }}
      />,
    )

    await screen.findByLabelText('文档正文')
    await waitFor(() => expect(box.handle?.isDirty()).toBe(false))

    fireEvent.change(screen.getByLabelText('文档正文'), {
      target: { value: '<p>改后的正文</p>' },
    })
    await waitFor(() => expect(box.handle?.isDirty()).toBe(true))

    const ok = await box.handle?.save()
    expect(ok).toBe(true)
    expect(saved).toHaveLength(1)
    expect(saved[0]!.name).toContain('自动保存验证')
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    expect(await zip.file('word/document.xml')!.async('string')).toContain('改后的正文')
  })

  it('支持框选矩形区域后一键合并为跨行跨列单元格并写回', async () => {
    const bytes = await makeTableDocx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="框选合并.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )
    await screen.findByTestId('doc-edit-table-0')
    fireEvent.click(screen.getByTestId('doc-edit-table-range-mode-0'))
    const start = screen.getByTestId('doc-edit-table-cell-0-0-0')
    const end = screen.getByTestId('doc-edit-table-cell-0-1-1')
    fireEvent.mouseDown(start, { button: 0 })
    fireEvent.mouseEnter(end)
    fireEvent.mouseUp(end)
    const apply = screen.getByTestId('doc-edit-table-range-merge-0') as HTMLButtonElement
    expect(apply.disabled).toBe(false)
    fireEvent.click(apply)
    const merged = screen.getByTestId('doc-edit-table-cell-0-0-0')
    expect(merged.closest('td')?.getAttribute('colspan')).toBe('2')
    expect(merged.closest('td')?.getAttribute('rowspan')).toBe('2')
    expect((merged as HTMLTextAreaElement).value).toContain('项目')
    expect((merged as HTMLTextAreaElement).value).toContain('2')
    expect(screen.queryByTestId('doc-edit-table-cell-0-0-2')).toBeTruthy()
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:gridSpan w:val="2"/>')
  })


  it('可将新建空白表格加入待保存并在保存时写入文末', async () => {
    const bytes = await makeDocx(['第一段'])
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="新建表格.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )
    await screen.findByTestId('doc-edit-new-table-insert')
    fireEvent.change(screen.getByTestId('doc-edit-new-table-rows'), { target: { value: '3' } })
    fireEvent.change(screen.getByTestId('doc-edit-new-table-cols'), { target: { value: '2' } })
    fireEvent.click(screen.getByTestId('doc-edit-new-table-insert'))
    expect(screen.getByTestId('doc-edit-new-table-pending').textContent).toContain('3')
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:tbl>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(6)
  })

  it('按节编辑页眉文字、加粗与对齐并写回页眉部件', async () => {
    const bytes = await makeDocx(['第一段'])
    const saved: { blob: Blob; name: string }[] = []
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="按节页眉.docx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )
    await screen.findByTestId('doc-edit-section-header-footer')
    if (!screen.queryByTestId('doc-edit-section-0-header-p0-r0-text')) {
      fireEvent.click(screen.getByTestId('doc-edit-section-0-header-add-paragraph'))
    }
    const input = await screen.findByTestId('doc-edit-section-0-header-p0-r0-text')
    fireEvent.change(input, { target: { value: '节页眉文字' } })
    fireEvent.click(screen.getByTestId('doc-edit-section-0-header-p0-r0-bold'))
    fireEvent.change(screen.getByTestId('doc-edit-section-0-header-p0-alignment'), {
      target: { value: 'left' },
    })
    fireEvent.click(screen.getByText('保存为 Word'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const headerFiles = Object.keys(zip.files).filter((file) => /^word\/header[^/]*\.xml$/.test(file))
    expect(headerFiles.length).toBeGreaterThanOrEqual(1)
    const texts: string[] = []
    for (const file of headerFiles) texts.push(await zip.file(file)!.async('string'))
    const combined = texts.join('\n')
    expect(combined).toContain('节页眉文字')
    expect(combined).toContain('<w:b/>')
    expect(combined).toContain('w:jc w:val="left"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
