// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Copy, FolderOpen, Loader2, Pencil, Plus } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'
import {
  Button,
  Card,
  CardContent,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { toast } from '@/components/common'
import {
  copyWorkspaceFile,
  fileBaseName,
  renameWorkspaceFile,
} from '@/components/workspace/file-actions'
import { RenameFileDialog } from '@/components/workspace/rename-file-dialog'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatDateOnly } from '@/lib/date-utils'
import type { FileViewerTarget } from '@/components/media/file-viewer-dialog'
import { formatFileSize } from '@ihui/shared/utils/format'
import {
  CreateOfficeFileDialog,
  type CreatedOfficeFile,
} from '@/components/docs/create-office-file-dialog'

/** 统一预览栈较重且只在点击「预览」后需要:按需异步加载,不随文档列表首屏下发。 */
const FileViewerDialog = dynamic(
  () => import('@/components/media/file-viewer-dialog').then((m) => m.FileViewerDialog),
  { loading: () => null },
)

/**
 * 文档中心的「我的项目文件」板块(2026-11-26 立)。
 *
 * 立因:文档中心此前只列仓库/数据库里的 Markdown,项目工作区里上传的 pdf / docx /
 * xlsx / pptx / 图片 / 音视频 / csv 在文档中心完全不可见 —— 用户要回到项目页才能看。
 * 本板块复用工作区既有接口(项目列表 + 项目文件),预览统一交
 * `FileViewerDialog`(内部仍走 `UniversalFilePreview`),
 * 与 AI 面板、工作区页共用同一套判型与渲染,不另起第二套。
 * 2026-12-26:新增「新建多维表格」入口,生成 .ibase 项目文件并直接进入统一查看器编辑。
 */

interface WorkspaceProject {
  id: string
  name: string
  fileCount?: number
}

interface WorkspaceFile {
  id: string
  name: string
  size: number
  mimeType?: string
  createdAt?: string
}

interface ProjectFile extends WorkspaceFile {
  projectId: string
  projectName: string
}

interface ProjectFilesData {
  files: ProjectFile[]
  projects: WorkspaceProject[]
}

async function fetchProjectFiles(): Promise<ProjectFilesData> {
  const res = await fetchApi<{ projects: WorkspaceProject[] }>('/api/workspace/projects')
  if (!res.success) return { files: [], projects: [] }
  const projects = res.data?.projects ?? []
  const groups = await Promise.all(
    projects
      .filter((project) => (project.fileCount ?? 0) > 0)
      .map(async (project) => {
        try {
          const fres = await fetchApi<{ files: WorkspaceFile[] }>(
            `/api/workspace/projects/${project.id}/files`,
          )
          if (!fres.success) return []
          return (fres.data?.files ?? []).map((file) => ({
            ...file,
            projectId: project.id,
            projectName: project.name,
          }))
        } catch {
          return []
        }
      }),
  )
  return {
    files: groups.flat().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    projects,
  }
}

const formatSize = formatFileSize

export function ProjectFilesSection() {
  const t = useTranslations('docs.projectFiles')
  const tc = useTranslations('officeCreate')
  const tw = useTranslations('workspace')
  const { allow } = useAuthGate()
  const queryClient = useQueryClient()
  // AI 修订稿保存成功后由 ai-revision-panel 派发该事件:文档中心立即重拉列表,
  // 不让用户等 staleTime 过期才发现"刚存的稿子不见了"。
  React.useEffect(() => {
    const onChanged = (): void => {
      void queryClient.invalidateQueries({ queryKey: ['docs', 'project-files'] })
    }
    window.addEventListener('ihui:project-files-changed', onChanged)
    return () => window.removeEventListener('ihui:project-files-changed', onChanged)
  }, [queryClient])
  const { data, isLoading } = useQuery({
    queryKey: ['docs', 'project-files'],
    queryFn: fetchProjectFiles,
    enabled: allow,
    staleTime: 60_000,
  })
  const [target, setTarget] = React.useState<FileViewerTarget | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [renamingFile, setRenamingFile] = React.useState<ProjectFile | null>(null)
  const [copyingId, setCopyingId] = React.useState<string | null>(null)

  const files = data?.files ?? []
  const projects = data?.projects ?? []

  const handleCreated = async (created: CreatedOfficeFile, projectId: string): Promise<void> => {
    const project = projects.find((item) => item.id === projectId)
    await queryClient.invalidateQueries({ queryKey: ['docs', 'project-files'] })
    setTarget({
      name: created.name,
      src: `/api/workspace/files/${created.id}`,
      subtitle: `${project?.name ?? ''} · ${formatSize(created.size)}`,
      projectId,
      fileId: created.id,
    })
  }

  const refreshProjectFiles = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['docs', 'project-files'] })
  }

  const handleRenameSubmit = async (nextName: string): Promise<void> => {
    if (!renamingFile) return
    const updated = await renameWorkspaceFile(renamingFile.id, nextName)
    setRenamingFile(null)
    refreshProjectFiles()
    toast.success(tw('renameSuccess', { name: updated.name }))
  }

  const handleCopy = async (file: ProjectFile): Promise<void> => {
    if (copyingId) return
    setCopyingId(file.id)
    try {
      const copied = await copyWorkspaceFile(
        file.id,
        tw('copyName', { name: fileBaseName(file.name) }),
      )
      refreshProjectFiles()
      toast.success(tw('copySuccess', { name: copied.name }))
    } catch {
      toast.error(tw('copyFailed'))
    } finally {
      setCopyingId(null)
    }
  }

  // 未登录时不占版面(文档中心主体仍可匿名阅读);登录后始终给出入口与列表。
  if (!allow) return null
  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 p-4 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('loading')}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <FolderOpen className="h-4 w-4 text-muted-foreground" />
          <h2 className="section-title">{t('title')}</h2>
          <span className="text-body text-muted-foreground">
            {t('count', { count: files.length })}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            data-testid="new-bitable-button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {tc('button')}
          </Button>
        </div>
        <p className="text-label text-muted-foreground">{t('description')}</p>
        {files.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-container px-4 py-6 text-center text-body text-muted-foreground">
            {t('bitableEmptyFiles')}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 min-[768px]:grid-cols-2">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-2 rounded-lg border border-line-container bg-background p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body">{file.name}</p>
                  <p className="truncate text-label text-muted-foreground">
                    {file.projectName} · {formatSize(file.size)}
                    {file.createdAt ? ` · ${formatDateOnly(file.createdAt)}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid={`rename-project-file-${file.id}`}
                  aria-label={tw('renameFile')}
                  onClick={() => setRenamingFile(file)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid={`copy-project-file-${file.id}`}
                  aria-label={tw('copyFile')}
                  disabled={copyingId === file.id}
                  onClick={() => void handleCopy(file)}
                >
                  {copyingId === file.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid={`preview-project-file-${file.id}`}
                  onClick={() =>
                    setTarget({
                      name: file.name,
                      src: `/api/workspace/files/${file.id}`,
                      subtitle: `${file.projectName} · ${formatSize(file.size)}`,
                      projectId: file.projectId,
                      fileId: file.id,
                    })
                  }
                >
                  <Eye className="mr-1 h-3.5 w-3.5" />
                  {t('preview')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {target ? <FileViewerDialog target={target} onClose={() => setTarget(null)} /> : null}
      <CreateOfficeFileDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projects}
        onCreated={handleCreated}
      />
      <RenameFileDialog
        open={!!renamingFile}
        fileName={renamingFile?.name ?? ''}
        onOpenChange={(open) => {
          if (!open) setRenamingFile(null)
        }}
        onSubmit={handleRenameSubmit}
      />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
