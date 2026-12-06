// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, Plus, AlertCircle, RefreshCw, Shield } from 'lucide-react'
import Link from 'next/link'

import { fetchApi } from '@/lib/api'
import { Button, CloseButton, Input, Label } from '@ihui/ui-react'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import { ProjectCard, type ProjectCardData } from '@/components/workspace/project-card'

interface ProjectItem {
  id: string
  name: string
  description: string
  fileCount: number
  updatedAt: string
}

async function fetchProjects(): Promise<ProjectItem[]> {
  const res = await fetchApi<{ projects: ProjectItem[] }>('/api/workspace/projects')
  if (!res.success) throw new Error(res.error)
  return res.data.projects
}

async function createProject(input: { name: string; description?: string }): Promise<ProjectItem> {
  const res = await fetchApi<{ project: ProjectItem }>('/api/workspace/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!res.success) throw new Error(res.error)
  return res.data.project
}

export default function WorkspacePage() {
  const t = useTranslations('workspace')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['workspace', 'projects'],
    queryFn: fetchProjects,
    enabled: allow,
  })

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)
  const [errorDismissed, setErrorDismissed] = React.useState(false)

  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'projects'] })
      setDialogOpen(false)
      setName('')
      setDescription('')
      setFormError(null)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!name.trim()) {
      setFormError(t('nameRequired'))
      return
    }
    createMutation.mutate({ name: name.trim(), description: description.trim() || undefined })
  }

  const handleOpenChange = (open: boolean) => {
    if (!open && createMutation.isPending) return
    setDialogOpen(open)
    if (!open) {
      setName('')
      setDescription('')
      setFormError(null)
    }
  }

  return (
    <div className="flex min-h-full flex-col px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <BackButton />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('title')}
          </h1>
          <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {allow && (
            <Button variant="outline" asChild>
              <Link href="/workspace/permissions">
                <Shield className="h-4 w-4" />
                {t('permissionsPage.title')}
              </Link>
            </Button>
          )}
          <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                {t('newProject')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <DialogHeader>
                  <DialogTitle>{t('newProject')}</DialogTitle>
                  <DialogDescription>{t('createProjectDesc')}</DialogDescription>
                </DialogHeader>

                {formError && (
                  <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
                    {formError}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="project-name">{t('name')}</Label>
                  <Input
                    id="project-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('namePlaceholder')}
                    maxLength={128}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="project-description">{t('description')}</Label>
                  <textarea
                    id="project-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('descriptionPlaceholder')}
                    maxLength={2000}
                    rows={3}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleOpenChange(false)}
                    disabled={createMutation.isPending}
                  >
                    {tc('cancel')}
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {createMutation.isPending ? t('creating') : t('create')}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的项目" className="my-auto" />
      ) : isLoading ? (
        <div className="my-auto flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error && !errorDismissed ? (
        <div className="my-auto space-y-2">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-body font-medium text-destructive">{t('loadErrorTitle')}</p>
              <p className="text-label text-destructive/80">{t('loadErrorDesc')}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  // 后端原始 message 仅写入 console 供调试,不出现在 UI
                  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
                    console.error('[workspace] load projects failed:', error)
                  }
                  void refetch()
                }}
                className="gap-1 px-2 text-label text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('retry')}
              </Button>
              <CloseButton
                aria-label={t('dismiss')}
                onClick={() => setErrorDismissed(true)}
                className="text-destructive/70 hover:bg-destructive/10 hover:text-destructive"
              />
            </div>
          </div>
          <AiDiagnosisCard
            ctx={{
              channel: 'list',
              errorCode: 'workspace.load_failed',
              errorText: (error as Error).message,
            }}
            actions={[
              {
                id: 'reload',
                label: t('retry'),
                confirm: false,
                run: () => void refetch(),
              },
            ]}
          />
        </div>
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {data.map((project) => (
            <ProjectCard key={project.id} project={project as ProjectCardData} />
          ))}
        </div>
      ) : error ? (
        // 错误条被手动关掉(dismissed)不等于"加载成功且没有项目":这一分支必须仍说"加载失败",
        // 否则用户关掉横幅后看到的是"还没有项目" —— 把取不到谎报成没有数据。
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <p className="text-body text-destructive">{t('loadErrorTitle')}</p>
          <Button variant="ghost" size="xs" className="gap-1" onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <p className="text-body text-muted-foreground">{t('noProjects')}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'workspace.no_projects' }} />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
