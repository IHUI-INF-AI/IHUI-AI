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

import { parsePptxVisual } from '../pptx-visual-parser'
import { PptxEditPanel } from '../pptx-edit-panel'

function textShapeXml(id: number, name: string, text: string): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="2000"/><a:t>${text}</a:t></a:r></a:p></p:txBody>
  </p:sp>`
}

function slideXml(text: string): string {
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', text)}</p:spTree></p:cSld></p:sld>`
}

async function makePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
    </Types>`,
  )
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
    </Relationships>`,
  )
  zip.file('ppt/slides/slide1.xml', slideXml('第一页标题'))
  zip.file('ppt/slides/slide2.xml', slideXml('第二页标题'))
  return zip.generateAsync({ type: 'arraybuffer' })
}

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
})

describe('PptxEditPanel 幻灯片结构编辑', () => {
  it('支持复制、上移、新增空白页、删除与保存导出', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })}
        name="结构验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-slide-2'))
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-slide-3')).toBeTruthy()
    expect(screen.getByText('副本')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-move-up'))
    expect(screen.getByText('第 2 张幻灯片')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-add-slide'))
    expect(screen.getByText('第 3 张幻灯片')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-edit-textarea-3-0'), {
      target: { value: '新增页标题' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-textarea-3-1'), {
      target: { value: '正文一\n正文二' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-slide-1'))
    fireEvent.click(screen.getByTestId('pptx-edit-delete-slide'))
    expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(3)

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(downloadBlobMock).toHaveBeenCalledTimes(1)
    expect(saved[0]?.name).toBe('结构验证-编辑稿.pptx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    expect(deck.slides).toHaveLength(3)
    const first = deck.slides[0]?.shapes[0]
    expect(first?.kind === 'text' && first.paragraphs[0]?.runs[0]?.text).toBe('第二页标题')
    const title = deck.slides[1]?.shapes[0]
    expect(title?.kind === 'text' && title.paragraphs[0]?.runs[0]?.text).toBe('新增页标题')
    const body = deck.slides[1]?.shapes[1]
    expect(body?.kind).toBe('text')
    if (body?.kind === 'text') {
      expect(body.paragraphs.map((paragraph) => paragraph.runs[0]?.text)).toEqual([
        '正文一',
        '正文二',
      ])
    }
    const last = deck.slides[2]?.shapes[0]
    expect(last?.kind === 'text' && last.paragraphs[0]?.runs[0]?.text).toBe('第二页标题')
  })

  it('支持新增文本框、修改样式、删除原有文本框并写回编辑稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })}
        name="文本框验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    expect(screen.getByText('文本框 1')).toBeTruthy()

    fireEvent.change(screen.getByTestId('pptx-edit-textarea-1-1000'), {
      target: { value: '补充说明' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-bold-1-1000'))
    fireEvent.click(screen.getByTestId('pptx-edit-delete-block-1-0'))
    expect(screen.queryByTestId('pptx-edit-block-1-0')).toBeNull()
    expect(screen.getByTestId('pptx-edit-block-1-1000')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('文本框验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(2)
    expect(deck.slides[0]?.shapes).toHaveLength(1)
    const added = deck.slides[0]?.shapes[0]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.name).toBe('文本框 1')
    expect(added.paragraphs[0]?.runs[0]).toMatchObject({
      text: '补充说明',
      bold: true,
    })
    const untouched = deck.slides[1]?.shapes[0]
    expect(
      untouched?.kind === 'text' && untouched.paragraphs[0]?.runs[0]?.text,
    ).toBe('第二页标题')
  })

  it('支持调整文本框位置与尺寸，并写回新增文本框的自定义位置', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })}
        name="版式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-x-1-0'), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-y-1-0'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-w-1-0'), {
      target: { value: '50' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-h-1-0'), {
      target: { value: '30' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-x-1-1000'), {
      target: { value: '30' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-w-1-1000'), {
      target: { value: '40' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('版式验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(2)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.x).toBeCloseTo(0.2, 3)
    expect(title.y).toBeCloseTo(0.15, 3)
    expect(title.w).toBeCloseTo(0.5, 3)
    expect(title.h).toBeCloseTo(0.3, 3)
    expect(title.paragraphs[0]?.runs[0]?.text).toBe('第一页标题')

    const added = deck.slides[0]?.shapes[1]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.x).toBeCloseTo(0.3, 3)
    expect(added.w).toBeCloseTo(0.4, 3)
    expect(added.y).toBeCloseTo(0.58, 3)
    expect(added.h).toBeCloseTo(0.36, 3)

    const second = deck.slides[1]?.shapes[0]
    expect(second?.kind === 'text' ? second.x : null).toBeCloseTo(0, 3)
  })

  it('支持编辑与复制演讲备注，并写回编辑稿备注页', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })}
        name="备注验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-notes-1'), {
      target: { value: '第一页备注\n讲解重点' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect((screen.getByTestId('pptx-edit-notes-2') as HTMLTextAreaElement).value).toBe(
      '第一页备注\n讲解重点',
    )
    fireEvent.change(screen.getByTestId('pptx-edit-notes-2'), {
      target: { value: '副本备注' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('备注验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(3)
    expect(deck.slides[0]?.notes).toBe('第一页备注 讲解重点')
    expect(deck.slides[1]?.notes).toBe('副本备注')
    expect(deck.slides[2]?.notes).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
