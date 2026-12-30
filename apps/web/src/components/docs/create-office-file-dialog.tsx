// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FileText, LayoutGrid, Loader2, Presentation, Table2 } from 'lucide-react'
import { ListTree } from '@/components/icons/lucide-safe'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  NativeSelect,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { toast } from '@/components/common'
import { createBitableDoc, serializeBitable } from '@/components/media/bitable-model'
import { createMindNoteDoc, serializeMindNote } from '@/components/media/mindnote-model'
import { createBoardDoc, serializeBoard } from '@/components/media/board-model'
import { officeTemplatesForKind } from '@ihui/shared/constants/office-templates'

export type CreateOfficeKind = 'docx' | 'xlsx' | 'pptx' | 'ibase' | 'mindnote' | 'board'

export interface CreatedOfficeFile {
  id: string
  name: string
  size: number
  mimeType: string
  createdAt: string | Date
}

interface ProjectOption {
  id: string
  name: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  projects: ReadonlyArray<ProjectOption>
  /** 工作区已有固定项目时传入，隐藏项目选择器。 */
  fixedProjectId?: string
  onCreated: (file: CreatedOfficeFile, projectId: string) => void | Promise<void>
  defaultKind?: CreateOfficeKind
}

function safeBitableName(title: string): string {
  const clean = title.trim().replace(/[\\/:*?"<>|]/g, '_')
  return clean || '未命名多维表格'
}

/**
 * 统一「新建办公文件」弹窗（2026-12-27 立）。
 *
 * 工作区文件区与文档中心共用这一份入口：文档/表格/演示走服务端真实 OOXML 生成，
 * 多维表格复用客户端既有 bitable-model 序列化；避免两个页面各自维护创建逻辑。
 */
export function CreateOfficeFileDialog({
  open,
  onOpenChange,
  projects,
  fixedProjectId,
  onCreated,
  defaultKind = 'docx',
}: Props) {
  const t = useTranslations('officeCreate')
  const [kind, setKind] = React.useState<CreateOfficeKind>(defaultKind)
  const [templateId, setTemplateId] = React.useState('blank')
  const [name, setName] = React.useState('')
  const [projectId, setProjectId] = React.useState('')
  const [creating, setCreating] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setKind(defaultKind)
    setTemplateId('blank')
    setName('')
    setProjectId(fixedProjectId ?? projects[0]?.id ?? '')
  }, [open, defaultKind, fixedProjectId, projects])

  const options: Array<{
    kind: CreateOfficeKind
    icon: React.ComponentType<{ className?: string }>
    label: string
    description: string
    placeholder: string
  }> = [
    {
      kind: 'docx',
      icon: FileText,
      label: t('kindDoc'),
      description: t('kindDocDesc'),
      placeholder: t('namePlaceholderDoc'),
    },
    {
      kind: 'xlsx',
      icon: Table2,
      label: t('kindSheet'),
      description: t('kindSheetDesc'),
      placeholder: t('namePlaceholderSheet'),
    },
    {
      kind: 'pptx',
      icon: Presentation,
      label: t('kindPpt'),
      description: t('kindPptDesc'),
      placeholder: t('namePlaceholderPpt'),
    },
    {
      kind: 'ibase',
      icon: LayoutGrid,
      label: t('kindBitable'),
      description: t('kindBitableDesc'),
      placeholder: t('namePlaceholderBitable'),
    },
    {
      kind: 'mindnote',
      icon: ListTree,
      label: '思维笔记',
      description: '大纲式思维笔记（.imind）',
      placeholder: '未命名思维笔记',
    },
    {
      kind: 'board',
      icon: LayoutGrid,
      label: '画板',
      description: '自由画板（.iboard）',
      placeholder: '未命名画板',
    },
  ]

  const selected = options.find((option) => option.kind === kind) ?? options[0]!
  const kindTemplates =
    kind === 'ibase' || kind === 'mindnote' || kind === 'board' ? [] : officeTemplatesForKind(kind)
  const activeTemplate = kindTemplates.find((item) => item.id === templateId)
  const targetProjectId = fixedProjectId ?? projectId

  const selectTemplate = (nextId: string): void => {
    const previous = kindTemplates.find((item) => item.id === templateId)
    const next = kindTemplates.find((item) => item.id === nextId)
    const previousName = previous ? t(previous.defaultNameKey) : ''
    if (!name.trim() || name === previousName) {
      setName(next ? t(next.defaultNameKey) : '')
    }
    setTemplateId(nextId)
  }

  const submit = async (): Promise<void> => {
    if (creating || !targetProjectId) return
    const title = name.trim() || selected.placeholder
    const template = activeTemplate?.id
    setCreating(true)
    try {
      let created: CreatedOfficeFile
      if (kind === 'ibase' || kind === 'mindnote' || kind === 'board') {
        const form = new FormData()
        if (kind === 'ibase') {
          const doc = createBitableDoc(title)
          form.append(
            'file',
            new File([serializeBitable(doc)], `${safeBitableName(title)}.ibase`, {
              type: 'application/json',
            }),
          )
        } else if (kind === 'mindnote') {
          const doc = createMindNoteDoc(title)
          form.append(
            'file',
            new File([serializeMindNote(doc)], `${safeBitableName(title)}.imind`, {
              type: 'application/json',
            }),
          )
        } else {
          const doc = createBoardDoc(title)
          form.append(
            'file',
            new File([serializeBoard(doc)], `${safeBitableName(title)}.iboard`, {
              type: 'application/json',
            }),
          )
        }
        const res = await fetchApi<{ file: CreatedOfficeFile }>(
          `/api/workspace/projects/${encodeURIComponent(targetProjectId)}/files`,
          { method: 'POST', body: form },
        )
        if (!res.success || !res.data?.file) throw new Error(res.error || 'CREATE_FAILED')
        created = res.data.file
      } else {
        const res = await fetchApi<{ file: CreatedOfficeFile }>(
          `/api/workspace/projects/${encodeURIComponent(targetProjectId)}/files/blank`,
          {
            method: 'POST',
            body: JSON.stringify({ kind, name: title, ...(template ? { template } : {}) }),
          },
        )
        if (!res.success || !res.data?.file) throw new Error(res.error || 'CREATE_FAILED')
        created = res.data.file
      }
      toast.success(t('success', { name: created.name }))
      onOpenChange(false)
      await Promise.resolve(onCreated(created, targetProjectId)).catch(() => undefined)
    } catch {
      toast.error(t('failed'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="new-bitable-dialog">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {options.map((option) => {
              const Icon = option.icon
              const active = option.kind === kind
              return (
                <Button size="auto"
                  key={option.kind}
                  type="button"
                  variant="bare"
                  aria-pressed={active}
                  data-testid={`create-office-kind-${option.kind}`}
                  onClick={() => {
                    setKind(option.kind)
                    setTemplateId('blank')
                  }}
                  className={`justify-start gap-2 whitespace-normal rounded-md border p-3 text-left font-normal transition-colors ${
                    active
                      ? 'border-primary bg-primary/5'
                      : 'border-line-container hover:bg-muted/50'
                  }`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block text-body font-medium">{option.label}</span>
                    <span className="block text-label text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </Button>
              )
            })}
          </div>

          {kindTemplates.length > 0 && (
            <div className="grid gap-1.5" data-testid="create-office-template-picker">
              <span className="text-label font-medium">{t('templateLabel')}</span>
              <div className="grid grid-cols-2 gap-2">
                <Button size="auto"
                  type="button"
                  variant="bare"
                  aria-pressed={templateId === 'blank'}
                  data-testid="create-office-template-blank"
                  onClick={() => selectTemplate('blank')}
                  className={`justify-start whitespace-normal rounded-md border px-3 py-2 text-left font-normal transition-colors ${
                    templateId === 'blank'
                      ? 'border-primary bg-primary/5'
                      : 'border-line-container hover:bg-muted/50'
                  }`}
                >
                  <span className="block text-body font-medium">{t('templateBlank')}</span>
                </Button>
                {kindTemplates.map((item) => {
                  const active = templateId === item.id
                  return (
                    <Button size="auto"
                      key={item.id}
                      type="button"
                      variant="bare"
                      aria-pressed={active}
                      data-testid={`create-office-template-${item.id}`}
                      onClick={() => selectTemplate(item.id)}
                      className={`justify-start whitespace-normal rounded-md border px-3 py-2 text-left font-normal transition-colors ${
                        active
                          ? 'border-primary bg-primary/5'
                          : 'border-line-container hover:bg-muted/50'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-body font-medium">{t(item.labelKey)}</span>
                        <span className="block text-label text-muted-foreground">
                          {t(item.descriptionKey)}
                        </span>
                      </span>
                    </Button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="grid gap-1.5">
            <label htmlFor="new-office-name" className="text-label font-medium">
              {t('nameLabel')}
            </label>
            <Input
              id="new-office-name"
              data-testid="new-bitable-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={activeTemplate ? t(activeTemplate.defaultNameKey) : selected.placeholder}
              maxLength={80}
              autoFocus
            />
          </div>

          {!fixedProjectId && (
            <div className="grid gap-1.5">
              <label htmlFor="new-bitable-project" className="text-label font-medium">
                {t('projectLabel')}
              </label>
              {projects.length > 0 ? (
                <NativeSelect
                  id="new-bitable-project"
                  data-testid="new-bitable-project"
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <p className="rounded-md border border-dashed border-line-container px-3 py-2 text-body text-muted-foreground">
                  {t('noProjects')}
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={creating}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              data-testid="new-bitable-submit"
              disabled={creating || !targetProjectId}
            >
              {creating ? (
                <>
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  {t('creating')}
                </>
              ) : (
                t('submit')
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
