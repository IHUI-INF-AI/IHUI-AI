// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Apple iWork（.pages / .numbers / .key）纯前端预览读取器（2026-12-28）。
 *
 * 新版 iWork 是 ZIP 容器，文档内通常自带 `QuickLook/Preview.pdf` 或
 * `QuickLook/Thumbnail.jpg` 供“快速查看”使用；这里按优先级读取内嵌预览，
 * 不尝试解析私有 IWA 协议，没有内嵌预览时明确返回 none，由调用方引导查看归档目录。
 */

import JSZip from 'jszip'

export interface IworkPreviewResult {
  readonly kind: 'pdf' | 'image' | 'none'
  readonly path?: string
  readonly bytes?: Uint8Array
  readonly mime?: string
  readonly note: string
}

interface Candidate {
  readonly name: string
  readonly priority: number
}

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

function previewPriority(name: string): number | null {
  const lower = name.toLowerCase()
  const base = lower.split('/').pop() ?? ''
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1) : ''
  if (!ext || (!(ext in IMAGE_MIME) && ext !== 'pdf')) return null
  const stem = ext === 'pdf' ? base.slice(0, -4) : base.slice(0, -(ext.length + 1))
  if (stem !== 'preview' && stem !== 'thumbnail') return null
  const inQuickLook = lower.includes('quicklook/')
  const inDocProps = lower.startsWith('docprops/') || lower.includes('/docprops/')
  if (ext === 'pdf' && inQuickLook) return 0
  if (ext === 'pdf' && !inDocProps) return 1
  if (IMAGE_MIME[ext] && stem === 'preview' && inQuickLook) return 2
  if (IMAGE_MIME[ext] && inQuickLook) return 3
  if (IMAGE_MIME[ext] && stem === 'preview') return 4
  if (IMAGE_MIME[ext] && inDocProps) return 6
  if (IMAGE_MIME[ext]) return 5
  return null
}

/**
 * 从 iWork ZIP 容器中取出内嵌快速查看预览（PDF 或首图）。
 */
export async function openIworkPreview(bytes: Uint8Array): Promise<IworkPreviewResult> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new Error('不是有效的 iWork 文档（ZIP 容器解析失败）')
  }
  const candidates: Candidate[] = []
  for (const file of Object.values(zip.files)) {
    if (file.dir) continue
    const priority = previewPriority(file.name)
    if (priority !== null) candidates.push({ name: file.name, priority })
  }
  candidates.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name))
  for (const candidate of candidates) {
    const file = zip.file(candidate.name)
    if (!file) continue
    const data = await file.async('uint8array')
    if (data.length === 0) continue
    const ext = candidate.name.toLowerCase().split('.').pop() ?? ''
    if (ext === 'pdf') {
      if (data.length < 5) continue
      return {
        kind: 'pdf',
        path: candidate.name,
        bytes: data,
        mime: 'application/pdf',
        note: `使用文档内嵌的快速查看预览 PDF 渲染（${candidate.name}）；完整可编辑内容请在 iWork 中打开。`,
      }
    }
    const mime = IMAGE_MIME[ext]
    if (!mime) continue
    return {
      kind: 'image',
      path: candidate.name,
      bytes: data,
      mime,
      note: `使用文档内嵌的快速查看缩略图渲染（${candidate.name}）；该文档未包含完整预览 PDF。`,
    }
  }
  return {
    kind: 'none',
    note: '该 iWork 文档未内嵌快速查看预览（QuickLook/Preview.pdf 或缩略图），可能是较新版本或保存时关闭了预览；可切换到「归档目录」查看内部文件。',
  }
}
