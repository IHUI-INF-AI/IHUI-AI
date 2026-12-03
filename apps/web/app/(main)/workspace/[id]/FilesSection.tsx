// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, FolderOpen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ErrorBoundary } from '@/components/common'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import { UploadZone } from '@/components/workspace/upload-zone'
import { FileList, type FileItem } from '@/components/workspace/file-list'

interface Props {
  files?: FileItem[]
  /** 当前工程 id:喂给错误边界的复位键 —— 切到另一个工程时必须自动从错误态恢复 */
  projectId?: string
  filesLoading: boolean
  filesError: boolean
  filesErr: unknown
  uploading: boolean
  uploadErrorMessage?: string
  deleteErrorMessage?: string
  downloadingId: string | null
  onFiles: (files: File[]) => void
  onDownload: (file: FileItem) => void
  onDelete: (file: FileItem) => void
  onPreview: (file: FileItem) => void
  onConvertMarkdown?: (file: FileItem) => void
  convertingId?: string | null
  convertErrorMessage?: string
}

export function FilesSection({
  files,
  projectId,
  filesLoading,
  filesError,
  filesErr,
  uploading,
  uploadErrorMessage,
  deleteErrorMessage,
  downloadingId,
  onFiles,
  onDownload,
  onDelete,
  onPreview,
  onConvertMarkdown,
  convertingId,
  convertErrorMessage,
}: Props) {
  const t = useTranslations('workspace')
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <FolderOpen className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-base font-semibold">{t('files')}</h2>
        {files && <span className="text-body text-muted-foreground">({files.length})</span>}
      </div>

      <UploadZone uploading={uploading} onFiles={onFiles} />

      {uploadErrorMessage && (
        <div className="space-y-2">
          <p className="text-label text-destructive">{uploadErrorMessage}</p>
          {/* O38:上传失败不是死胡同 —— 页内 AI 诊断给「原因 + 下一步」;已登录自动发起 */}
          <AiDiagnosisCard
            ctx={{ channel: 'upload', errorCode: 'failed', errorText: uploadErrorMessage }}
          />
        </div>
      )}
      {deleteErrorMessage && <p className="text-label text-destructive">{deleteErrorMessage}</p>}
      {convertErrorMessage && <p className="text-label text-destructive">{convertErrorMessage}</p>}

      {filesError ? (
        <div className="space-y-2">
          <div className="py-8 text-center text-body text-destructive">
            {(filesErr as Error)?.message}
          </div>
          <AiDiagnosisCard
            ctx={{ channel: 'list', errorCode: 'files_load_failed', errorText: (filesErr as Error)?.message }}
          />
        </div>
      ) : filesLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : (
        <ErrorBoundary resetKeys={[projectId]}>
          <FileList
            files={files ?? []}
            downloadingId={downloadingId}
            onDownload={onDownload}
            onDelete={onDelete}
            onPreview={onPreview}
            onConvertMarkdown={onConvertMarkdown}
            convertingId={convertingId}
          />
        </ErrorBoundary>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
