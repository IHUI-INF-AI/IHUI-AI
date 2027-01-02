// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 办公二进制版本正文级对比的共享文本提取器。
 *
 * 复用各格式唯一的共享解析引擎（docx-revision / pptx-text-model / xlsx-revision），
 * 不另建第二套解析器；提取结果按“一单元格/一文本块一行”的纯文本交给 hunk-diff。
 * 只用于版本对比展示，不用于修改原文件。
 */

export type OfficeVersionBinaryKind = 'docx' | 'pptx' | 'xlsx'

export function officeVersionBinaryKind(fileName: string): OfficeVersionBinaryKind | null {
  const lower = String(fileName || '').toLowerCase()
  if (lower.endsWith('.docx')) return 'docx'
  if (lower.endsWith('.pptx')) return 'pptx'
  if (lower.endsWith('.xlsx')) return 'xlsx'
  return null
}

export async function extractOfficeVersionText(
  fileName: string,
  data: Uint8Array,
): Promise<string | null> {
  const kind = officeVersionBinaryKind(fileName)
  if (!kind) return null
  if (kind === 'docx') {
    const { extractDocxEditorSeed } = await import('./docx-revision')
    const seed = await extractDocxEditorSeed(data)
    if (seed.reason) return null
    return seed.paragraphs.join('\n')
  }
  if (kind === 'pptx') {
    const { extractPptxTextSeed } = await import('./pptx-text-model')
    const seed = await extractPptxTextSeed(data)
    if (seed.reason) return null
    const lines: string[] = []
    for (const slide of seed.slides) {
      lines.push(`[幻灯片 ${slide.slideIndex + 1}]`)
      for (const block of slide.blocks) {
        const text = block.text.trim()
        if (text) lines.push(...text.split(/\r?\n/))
      }
      for (const table of slide.tables) {
        for (const cell of table.cells) {
          const text = cell.text.trim()
          if (text) lines.push(text)
        }
      }
    }
    return lines.join('\n')
  }
  const { extractXlsxEditorSeed } = await import('./xlsx-revision')
  const seed = await extractXlsxEditorSeed(data, { maxSheets: 20, maxRows: 300, maxCols: 50 })
  if (seed.reason) return null
  const lines: string[] = []
  for (const sheet of seed.sheets) {
    lines.push(`[${sheet.name}]`)
    for (const row of sheet.rows) {
      let end = row.length
      while (end > 0 && !(row[end - 1] ?? '').trim()) end -= 1
      if (end === 0) continue
      lines.push(row.slice(0, end).join('\t'))
    }
  }
  return lines.join('\n')
}
