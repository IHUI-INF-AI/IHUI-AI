// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'

import { useAuthStore } from '@/stores/auth'
import { toast } from '@/components/common'
import type { FileItem } from '@/components/workspace/file-list'
import {
  copyWorkspaceFile,
  fileBaseName,
  renameWorkspaceFile,
} from '@/components/workspace/file-actions'
import { RenameFileDialog } from '@/components/workspace/rename-file-dialog'

import { ProjectHeader } from './ProjectHeader'
import { FilesSection } from './FilesSection'
import { AIWorkspaceTabs } from './AIWorkspaceTabs'
import { PreviewDialog } from './PreviewDialog'
import { MarkdownResultDialog, type MarkdownResult } from './MarkdownResultDialog'
import {
  fetchProject,
  fetchFiles,
  uploadFile,
  downloadFile,
  removeFile,
  convertFileToMarkdown,
} from './helpers'
import type { PreviewState } from './types'

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations('workspace')
  const td = useTranslations('workspace.detail')
  // 2026-10-15 登录态门(与 settings/notifications 同型):/api/workspace/* = 当前用户的项目,
  // 未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const queryClient = useQueryClient()

  const projectId = params.id

  const {
    data: project,
    isLoading: projectLoading,
    isError: projectError,
    error: projectErr,
  } = useQuery({
    queryKey: ['workspace', 'project', projectId],
    queryFn: () => fetchProject(projectId),
    enabled: allow && !!projectId,
  })

  const {
    data: files,
    isLoading: filesLoading,
    isError: filesError,
    error: filesErr,
    refetch: refetchFiles,
  } = useQuery({
    queryKey: ['workspace', 'files', projectId],
    queryFn: () => fetchFiles(projectId),
    enabled: allow && !!projectId,
  })

  const [uploading, setUploading] = React.useState(false)
  // 失败的上传文件必须留住:AI 修复计划要拿它重传,用户不该重新选一次文件
  const [failedUpload, setFailedUpload] = React.useState<File | null>(null)
  const lastRetriedFileId = React.useRef<string | null>(null)
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null)
  const [convertingId, setConvertingId] = React.useState<string | null>(null)
  const [convertError, setConvertError] = React.useState<string>()
  const [markdownResult, setMarkdownResult] = React.useState<MarkdownResult | null>(null)
  const [preview, setPreview] = React.useState<PreviewState | null>(null)
  const [renamingFile, setRenamingFile] = React.useState<FileItem | null>(null)
  const [copyingId, setCopyingId] = React.useState<string | null>(null)

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadFile(projectId, file, t('uploadFailed')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'files', projectId] })
      queryClient.invalidateQueries({ queryKey: ['workspace', 'projects'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: removeFile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'files', projectId] })
      queryClient.invalidateQueries({ queryKey: ['workspace', 'projects'] })
    },
  })

  const handleFiles = async (fileList: File[]) => {
    setUploading(true)
    setFailedUpload(null)
    let current: File | null = null
    try {
      for (const file of fileList) {
        current = file
        await uploadMutation.mutateAsync(file)
      }
      setFailedUpload(null)
    } catch {
      // 错误已通过 mutation 状态暴露;这里只记住是哪一枚文件失败,供 AI 修复计划重传
      setFailedUpload(current)
    } finally {
      setUploading(false)
    }
  }

  const retryFailedUpload = async () => {
    if (!failedUpload) throw new Error(t('uploadFailed'))
    const uploaded = await uploadMutation.mutateAsync(failedUpload)
    lastRetriedFileId.current = uploaded.id
    setFailedUpload(null)
    await refetchFiles()
  }

  const rollbackRetriedUpload = async () => {
    const id = lastRetriedFileId.current
    if (!id) return
    await removeFile(id)
    lastRetriedFileId.current = null
    await refetchFiles()
  }

  const handleDownload = async (file: FileItem) => {
    setDownloadingId(file.id)
    try {
      await downloadFile(file, t('downloadFailed'))
    } catch {
      // 忽略
    } finally {
      setDownloadingId(null)
    }
  }

  const handleDelete = (file: FileItem) => {
    void confirmDialog({ title: t('deleteConfirm', { name: file.name }) }).then((ok) => {
      if (ok) deleteMutation.mutate(file.id)
    })
  }

  const refreshWorkspaceFiles = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['workspace', 'files', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['workspace', 'projects'] })
  }

  const handleRenameSubmit = async (nextName: string): Promise<void> => {
    if (!renamingFile) return
    const updated = await renameWorkspaceFile(renamingFile.id, nextName)
    setRenamingFile(null)
    refreshWorkspaceFiles()
    toast.success(t('renameSuccess', { name: updated.name }))
  }

  const handleCopy = async (file: FileItem): Promise<void> => {
    if (copyingId) return
    setCopyingId(file.id)
    try {
      const copied = await copyWorkspaceFile(
        file.id,
        t('copyName', { name: fileBaseName(file.name) }),
      )
      refreshWorkspaceFiles()
      toast.success(t('copySuccess', { name: copied.name }))
    } catch {
      toast.error(t('copyFailed'))
    } finally {
      setCopyingId(null)
    }
  }

  // 2026-09-08:转 Markdown(anydoc 引擎)。成功弹结果窗(渲染+复制+下载 .md +
  // 提取内嵌图片),失败在文件区显示后端具体原因(扫描件需 OCR/文件加密/结构损坏等)。
  const handleConvertMarkdown = async (file: FileItem) => {
    setConvertingId(file.id)
    setConvertError(undefined)
    try {
      const { markdown, fileName } = await convertFileToMarkdown(file.id)
      setMarkdownResult({ markdown, fileName, fileId: file.id })
    } catch (e) {
      setConvertError(`${t('convertMarkdownFailed')}: ${toUserFriendlyMessage(e)}`)
    } finally {
      setConvertingId(null)
    }
  }

  // NOTE: handlePreview 保留直接 fetch,未迁移到 fetchApi:
  // fetchApi 内部 fetchOnce 固定调 `response.json()`(line 152),不支持 blob 二进制响应。
  const handlePreview = async (file: FileItem) => {
    setPreview({ file, url: null, loading: true })
    try {
      const token = useAuthStore.getState().token
      const res = await fetch(`/api/workspace/files/${file.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error(td('previewFailed'))
      const blob = await res.blob()
      setPreview({
        file,
        url: window.URL.createObjectURL(blob),
        blob,
        loading: false,
      })
    } catch {
      setPreview({ file, url: null, loading: false })
    }
  }

  const closePreview = () => {
    if (preview?.url) window.URL.revokeObjectURL(preview.url)
    setPreview(null)
  }

  // 登录态门:未登录时用最简外壳 + 登录引导
  if (!allow)
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <ProjectHeader
        onBack={() => router.push('/workspace')}
        project={project}
        projectLoading={projectLoading}
        projectError={projectError}
        projectErr={projectErr}
      />

      <FilesSection
        files={files}
        projectId={projectId}
        filesLoading={filesLoading}
        filesError={filesError}
        filesErr={filesErr}
        uploading={uploading}
        uploadErrorMessage={
          uploadMutation.isError ? toUserFriendlyMessage(uploadMutation.error) : undefined
        }
        failedUploadName={failedUpload?.name}
        onRetryUpload={retryFailedUpload}
        onRollbackUpload={rollbackRetriedUpload}
        onRefreshFiles={() => refetchFiles().then(() => undefined)}
        deleteErrorMessage={
          deleteMutation.isError ? toUserFriendlyMessage(deleteMutation.error) : undefined
        }
        downloadingId={downloadingId}
        copyingId={copyingId}
        onFiles={handleFiles}
        onDownload={handleDownload}
        onDelete={handleDelete}
        onRename={setRenamingFile}
        onCopy={handleCopy}
        onPreview={handlePreview}
        onConvertMarkdown={handleConvertMarkdown}
        convertingId={convertingId}
        convertErrorMessage={convertError}
      />

      <AIWorkspaceTabs />

      <PreviewDialog preview={preview} projectId={projectId} onClose={closePreview} />

      <RenameFileDialog
        open={!!renamingFile}
        fileName={renamingFile?.name ?? ''}
        onOpenChange={(open) => {
          if (!open) setRenamingFile(null)
        }}
        onSubmit={handleRenameSubmit}
      />

      <MarkdownResultDialog result={markdownResult} onClose={() => setMarkdownResult(null)} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
