// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { Copy, Download, FileText, FileCode, Loader2, Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { formatDate } from '@/lib/date-utils'
import { MARKDOWN_CONVERT_EXTS, previewExtOf } from '@/lib/file-preview-kind'
import { Loading, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { formatFileSize } from '@ihui/shared/utils/format'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export interface FileItem {
  id: string
  name: string
  size: number
  mimeType: string
  createdAt: string | Date
}

function isConvertibleToMarkdown(name: string): boolean {
  return MARKDOWN_CONVERT_EXTS.has(previewExtOf(name))
}

interface FileListProps {
  files: FileItem[]
  downloadingId?: string | null
  copyingId?: string | null
  onDownload: (file: FileItem) => void
  onDelete: (file: FileItem) => void
  onPreview?: (file: FileItem) => void
  onRename?: (file: FileItem) => void
  onCopy?: (file: FileItem) => void
  onConvertMarkdown?: (file: FileItem) => void
  convertingId?: string | null
}

const formatSize = formatFileSize

export function FileList({
  files,
  downloadingId,
  copyingId,
  onDownload,
  onDelete,
  onPreview,
  onRename,
  onCopy,
  onConvertMarkdown,
  convertingId,
}: FileListProps) {
  const t = useTranslations('workspace')

  if (files.length === 0) {
    return (
      <div className="font-[weight:inherit] rounded-lg p-3 text-center text-body text-muted-foreground">
        {t('emptyFiles')}
      </div>
    )
  }

  return (
    <div className="table-shell">
      <table className="font-[weight:inherit] w-full text-body">
        <thead className="bg-muted/50">
          <tr className="text-left">
            <th className="px-4 py-3 font-medium">{t('fileName')}</th>
            <th className="px-4 py-3 font-medium">{t('fileSize')}</th>
            <th className="hidden px-4 py-3 font-medium min-[768px]:table-cell">{t('fileType')}</th>
            <th className="hidden px-4 py-3 font-medium min-[640px]:table-cell">
              {t('uploadedAt')}
            </th>
            <th className="px-4 py-3 text-right font-medium">{t('actions')}</th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => {
            const isDownloading = downloadingId === file.id
            const isConverting = convertingId === file.id
            const showConvert = onConvertMarkdown && isConvertibleToMarkdown(file.name)
            return (
              <tr key={file.id} className="transition-colors hover:bg-muted/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="max-w-[12rem] break-words min-[640px]:max-w-xs">
                      {file.name}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{formatSize(file.size)}</td>
                <td className="hidden px-4 py-3 text-muted-foreground min-[768px]:table-cell">
                  {file.mimeType || '-'}
                </td>
                <td className="hidden px-4 py-3 text-muted-foreground min-[640px]:table-cell">
                  {formatDate(file.createdAt) || '-'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {showConvert && (
                      <Tooltip content={t('convertToMarkdown')}>
                        <span className="inline-flex">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => onConvertMarkdown?.(file)}
                            disabled={isConverting}
                          >
                            {isConverting ? (
                              <Loading iconOnly size="md" className="h-4 w-4" />
                            ) : (
                              <FileCode className="h-4 w-4" />
                            )}
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                    {onRename && (
                      <Tooltip content={t('renameFile')}>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          data-testid={`file-rename-${file.id}`}
                          aria-label={t('renameFile')}
                          onClick={() => onRename(file)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </Tooltip>
                    )}
                    {onCopy && (
                      <Tooltip content={t('copyFile')}>
                        <span className="inline-flex">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid={`file-copy-${file.id}`}
                            aria-label={t('copyFile')}
                            onClick={() => onCopy(file)}
                            disabled={copyingId === file.id}
                          >
                            {copyingId === file.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                    {onPreview && (
                      <Tooltip content={t('preview.title')}>
                        <Button variant="ghost" size="icon-sm" onClick={() => onPreview(file)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Tooltip>
                    )}
                    <Tooltip content={t('download')}>
                      <span className="inline-flex">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onDownload(file)}
                          disabled={isDownloading}
                        >
                          {isDownloading ? (
                            <Loading iconOnly size="md" className="h-4 w-4" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                        </Button>
                      </span>
                    </Tooltip>
                    <Tooltip content={t('deleteFile')}>
                      <RowDeleteButton size="icon-sm" onClick={() => onDelete(file)} />
                    </Tooltip>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default FileList
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠