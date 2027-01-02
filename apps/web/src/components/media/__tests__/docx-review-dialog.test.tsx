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
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  const cache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  return {
    useTranslations: (ns: string) => {
      let cached = cache.get(ns)
      if (!cached) {
        cached = (key: string, values?: Record<string, unknown>) => {
          const tpl = lookup(ns, key)
          return values
            ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
            : tpl
        }
        cache.set(ns, cached)
      }
      return cached
    },
  }
})

import { DocxReviewDialog } from '../docx-review-dialog'

function p(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`
}

async function makeDocx(body: string): Promise<Uint8Array<ArrayBuffer>> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  )
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`,
  )
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

async function docXml(blob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer())
  return zip.file('word/document.xml')!.async('string')
}

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
})

describe('DocxReviewDialog', () => {
  it('列出已有修订并支持全部接受后下载副本', async () => {
    const tracked = await makeDocx(
      `<w:p><w:r><w:t>前文</w:t></w:r><w:ins w:id="1" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>新增</w:t></w:r></w:ins><w:del w:id="2" w:author="李总"><w:r><w:delText>旧文</w:delText></w:r></w:del></w:p>`,
    )
    const file = new File([tracked], '合同.docx')
    render(<DocxReviewDialog open file={file} name="合同.docx" onClose={() => undefined} />)
    expect(await screen.findByTestId('docx-review-count')).toBeTruthy()
    expect(await screen.findByTestId('docx-review-list')).toBeTruthy()
    expect(screen.getByText('新增')).toBeTruthy()
    expect(screen.getByText('旧文')).toBeTruthy()
    fireEvent.click(screen.getByTestId('docx-review-accept-all'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('合同-已接受修订.docx')
    const xml = await docXml(blob)
    expect(xml).toContain('新增')
    expect(xml).not.toContain('旧文')
    expect(xml).not.toContain('<w:ins')
  })

  it('逐条接受修订后可保存为当前文档版本', async () => {
    const tracked = await makeDocx(
      `<w:p><w:r><w:t>前文</w:t></w:r><w:ins w:id="1" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>甲</w:t></w:r></w:ins><w:del w:id="2" w:author="李总"><w:r><w:delText>乙</w:delText></w:r></w:del></w:p>`,
    )
    const file = new File([tracked], '合同.docx')
    const onSaveProcessed = vi.fn()
    render(
      <DocxReviewDialog
        open
        file={file}
        name="合同.docx"
        onClose={() => undefined}
        onSaveProcessed={onSaveProcessed}
      />,
    )
    await screen.findByTestId('docx-review-list')
    expect(await screen.findByText('甲')).toBeTruthy()
    fireEvent.click(screen.getByTestId('docx-review-accept-ins-0'))
    await waitFor(() => expect(screen.queryByText('甲')).toBeNull())
    fireEvent.click(screen.getByTestId('docx-review-save-processed'))
    await waitFor(() => expect(onSaveProcessed).toHaveBeenCalledTimes(1))
    expect(onSaveProcessed.mock.calls[0]![1]).toBe('合同.docx')
    const xml = await docXml(onSaveProcessed.mock.calls[0]![0] as Blob)
    expect(xml).toContain('甲')
    expect(xml).toContain('乙')
    expect(xml).not.toContain('<w:ins')
    // 下载当前稿仍保持副本导出能力
    expect(screen.getByTestId('docx-review-download-processed')).toBeTruthy()
  })

  it('逐条接受第一条修订后可下载当前处理稿', async () => {
    const tracked = await makeDocx(
      `<w:p><w:r><w:t>前文</w:t></w:r><w:ins w:id="1" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>甲</w:t></w:r></w:ins><w:del w:id="2" w:author="李总"><w:r><w:delText>乙</w:delText></w:r></w:del></w:p>`,
    )
    const file = new File([tracked], '合同.docx')
    render(<DocxReviewDialog open file={file} name="合同.docx" onClose={() => undefined} />)
    await screen.findByTestId('docx-review-list')
    expect(await screen.findByText('甲')).toBeTruthy()
    expect(await screen.findByText('乙')).toBeTruthy()

    // 逐条接受第一条（插入 甲），列表中该条消失，尚未触发下载
    fireEvent.click(screen.getByTestId('docx-review-accept-ins-0'))
    await waitFor(() => expect(screen.queryByText('甲')).toBeNull())
    expect(await screen.findByText('乙')).toBeTruthy()
    expect(downloadBlobMock).not.toHaveBeenCalled()

    // 下载当前处理稿：已接受的甲保留，未处理的乙仍以修订形式留在稿中
    fireEvent.click(screen.getByTestId('docx-review-download-processed'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('合同-已处理.docx')
    const xml = await docXml(downloadBlobMock.mock.calls[0]![0] as Blob)
    expect(xml).toContain('甲')
    expect(xml).toContain('乙')
  })

  it('选择另一份修订稿进行比较并下载带修订标记的比较稿', async () => {
    const base = await makeDocx(p('第一段') + p('旧内容'))
    const revised = await makeDocx(p('第一段') + p('新内容') + p('新增段落'))
    const file = new File([base], '方案.docx')
    render(<DocxReviewDialog open file={file} name="方案.docx" onClose={() => undefined} />)
    await waitFor(() => expect(screen.queryByText('当前文档没有待处理的修订。')).toBeTruthy())
    const input = screen.getByTestId('docx-review-compare-file') as HTMLInputElement
    const revisedFile = new File([revised], '方案-修订.docx')
    Object.defineProperty(input, 'files', { value: [revisedFile], configurable: true })
    fireEvent.change(input)
    expect(await screen.findByTestId('docx-review-compare-summary')).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByTestId('docx-review-compare-summary').textContent).toContain('新增 2 段'),
    )
    fireEvent.click(screen.getByTestId('docx-review-download-compare'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('方案-比较稿.docx')
    const xml = await docXml(blob)
    expect(xml).toContain('<w:ins')
    expect(xml).toContain('<w:delText>旧内容</w:delText>')
    expect(xml).toContain('新增段落')
  })
})
