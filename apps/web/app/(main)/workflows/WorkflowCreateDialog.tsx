// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import {
  Loading,
  Button,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Textarea,
} from '@ihui/ui-react'
import { WorkflowEditor } from './editor/WorkflowEditor'
import type { TriggerType, WorkflowForm, WorkflowStep } from './types'

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  form: WorkflowForm
  setForm: React.Dispatch<React.SetStateAction<WorkflowForm>>
  formErr: string | null
  createPending: boolean
  onSubmit: (e: React.FormEvent, steps: string) => void
  onCancel: () => void
}

/** 将 steps JSON 字符串解析为 WorkflowStep[] */
function parseSteps(raw: string): WorkflowStep[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function WorkflowCreateDialog({
  open,
  onOpenChange,
  form,
  setForm,
  formErr,
  createPending,
  onSubmit,
  onCancel,
}: Props) {
  const t = useTranslations('workflows')
  const tc = useTranslations('common')
  const [editorSteps, setEditorSteps] = React.useState<WorkflowStep[]>(() => parseSteps(form.steps))

  // 对话框打开时同步 editorSteps
  React.useEffect(() => {
    if (open) {
      setEditorSteps(parseSteps(form.steps))
    }
  }, [open, form.steps])

  const handleSubmit = (e: React.FormEvent) => {
    // 直接传递编辑器序列化的 steps，避免 setForm 异步导致 form.steps 过时
    const serialized = JSON.stringify(editorSteps)
    onSubmit(e, serialized)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          {t('create.title')}
        </Button>
      </DialogTrigger>
      {/* 2026-08-28 根因修复:DialogContent(共享组件)本身无高度约束,内嵌 500px 高的
          ReactFlow 编辑器后弹窗总高超过视口(720p 下 ~800px+),footer 的取消/创建
          按钮被推出视口且无法滚动到 —— 用户无法提交/取消(E2E click 报 element is
          outside of the viewport)。约束弹窗最大高度并允许内部滚动,footer 始终可达。 */}
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('create.title')}</DialogTitle>
            <DialogDescription>{t('create.desc')}</DialogDescription>
          </DialogHeader>
          {formErr && <div className="form-error">{formErr}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="wf-name">{t('create.name')}</Label>
              <Input
                id="wf-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t('create.namePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wf-trigger">{t('create.triggerType')}</Label>
              <Select
                value={form.triggerType}
                onValueChange={(v) => setForm({ ...form, triggerType: v as TriggerType })}
              >
                <SelectTrigger className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">{t('triggers.manual')}</SelectItem>
                  <SelectItem value="schedule">{t('triggers.schedule')}</SelectItem>
                  <SelectItem value="event">{t('triggers.event')}</SelectItem>
                  <SelectItem value="webhook">{t('triggers.webhook')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {form.triggerType === 'schedule' && (
            <div className="space-y-2">
              <Label htmlFor="wf-schedule-interval">{t('create.scheduleInterval')}</Label>
              <Input
                id="wf-schedule-interval"
                type="number"
                min={1}
                max={43200}
                value={form.scheduleInterval}
                onChange={(e) => setForm({ ...form, scheduleInterval: e.target.value })}
                placeholder={t('create.scheduleIntervalPlaceholder')}
              />
              <p className="text-label text-muted-foreground">{t('create.scheduleHint')}</p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="wf-desc">{t('create.description')}</Label>
            <Textarea
              id="wf-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('create.steps')}</Label>
            <WorkflowEditor steps={editorSteps} onChange={setEditorSteps} />
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={onCancel} disabled={createPending}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={createPending}>
              {createPending && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('create.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
