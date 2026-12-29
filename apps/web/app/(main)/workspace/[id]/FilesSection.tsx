// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { FolderOpen, Plus } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ErrorBoundary } from '@/components/common'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import { CreateOfficeFileDialog, type CreatedOfficeFile } from '@/components/docs/create-office-file-dialog'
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
  /** 上传失败时保留的文件名与重试/回滚入口:AI 修复计划靠它们串「刷新→重传→刷新」 */
  failedUploadName?: string
  onRetryUpload?: () => Promise<void>
  onRollbackUpload?: () => Promise<void>
  onRefreshFiles?: () => Promise<void>
  deleteErrorMessage?: string
  downloadingId: string | null
  copyingId?: string | null
  onFiles: (files: File[]) => void
  onDownload: (file: FileItem) => void
  onDelete: (file: FileItem) => void
  onRename?: (file: FileItem) => void
  onCopy?: (file: FileItem) => void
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
  failedUploadName,
  onRetryUpload,
  onRollbackUpload,
  onRefreshFiles,
  deleteErrorMessage,
  downloadingId,
  copyingId,
  onFiles,
  onDownload,
  onDelete,
  onRename,
  onCopy,
  onPreview,
  onConvertMarkdown,
  convertingId,
  convertErrorMessage,
}: Props) {
  const t = useTranslations('workspace')
  const tc = useTranslations('officeCreate')
  const [createOpen, setCreateOpen] = React.useState(false)

  const handleCreated = async (file: CreatedOfficeFile): Promise<void> => {
    if (onRefreshFiles) await onRefreshFiles()
    onPreview(file)
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <FolderOpen className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-base font-semibold">{t('files')}</h2>
        {files && <span className="text-body text-muted-foreground">({files.length})</span>}
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          data-testid="workspace-new-file-button"
          onClick={() => setCreateOpen(true)}
          disabled={!projectId}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          {tc('button')}
        </Button>
      </div>

      <UploadZone uploading={uploading} onFiles={onFiles} />

      {uploadErrorMessage && (
        <div className="space-y-2">
          <p className="text-label text-destructive">{uploadErrorMessage}</p>
          {/* O38:上传失败不是死胡同 —— 页内 AI 诊断给「原因 + 下一步」;已登录自动发起 */}
          <AiDiagnosisCard
            ctx={{ channel: 'upload', errorCode: 'failed', errorText: uploadErrorMessage }}
            plan={
              failedUploadName && onRetryUpload && onRollbackUpload && onRefreshFiles
                ? {
                    id: 'workspace-upload-retry',
                    title: `重新上传「${failedUploadName}」`,
                    steps: [
                      {
                        id: 'reload-files',
                        label: '刷新文件列表',
                        kind: 'read',
                        run: onRefreshFiles,
                      },
                      {
                        id: 'retry-upload',
                        label: `重新上传「${failedUploadName}」`,
                        kind: 'write',
                        run: onRetryUpload,
                        // 重传成功后才写回 id;后续步失败时把这份新文件删掉,避免留下半截结果
                        rollback: onRollbackUpload,
                      },
                      {
                        id: 'reload-files-after',
                        label: '刷新文件列表',
                        kind: 'read',
                        run: onRefreshFiles,
                      },
                    ],
                  }
                : undefined
            }
          />
        </div>
      )}
      {deleteErrorMessage && <p className="text-label text-destructive">{deleteErrorMessage}</p>}
      {convertErrorMessage && <p className="text-label text-destructive">{convertErrorMessage}</p>}

      {filesError ? (
        <div className="space-y-2">
          <div className="py-8 text-center text-body text-destructive">
            {toUserFriendlyMessage(filesErr)}
          </div>
          <AiDiagnosisCard
            ctx={{
              channel: 'list',
              errorCode: 'files_load_failed',
              errorText: toUserFriendlyMessage(filesErr),
            }}
          />
        </div>
      ) : filesLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : (
        <ErrorBoundary resetKeys={[projectId]}>
          <FileList
            files={files ?? []}
            downloadingId={downloadingId}
            copyingId={copyingId}
            onDownload={onDownload}
            onDelete={onDelete}
            onRename={onRename}
            onCopy={onCopy}
            onPreview={onPreview}
            onConvertMarkdown={onConvertMarkdown}
            convertingId={convertingId}
          />
        </ErrorBoundary>
      )}

      <CreateOfficeFileDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={[]}
        fixedProjectId={projectId}
        onCreated={handleCreated}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
