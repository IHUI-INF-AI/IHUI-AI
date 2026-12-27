// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Play } from 'lucide-react'

import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import type { EvalRun } from './eval-shared'

interface CreateRunDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
  datasets: string[]
}

export function CreateRunDialog({ open, onOpenChange, onSuccess, datasets }: CreateRunDialogProps) {
  const t = useTranslations('models')
  const [datasetName, setDatasetName] = React.useState('')
  const [model, setModel] = React.useState('')
  const [promptName, setPromptName] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setDatasetName(datasets[0] ?? '')
    setModel('')
    setPromptName('')
  }, [open, datasets])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!datasetName.trim() || !model.trim() || !promptName.trim()) {
      toast.error(t('eval.runs.messages.createFailed'))
      return
    }

    setSubmitting(true)
    try {
      const res = await fetchApi<EvalRun>('/api/v1/ai/eval/runs', {
        method: 'POST',
        body: JSON.stringify({
          dataset_name: datasetName.trim(),
          model: model.trim(),
          prompt_name: promptName.trim(),
        }),
      })
      if (!res.success) {
        throw new Error(res.error || t('eval.runs.messages.createFailed'))
      }
      toast.success(t('eval.runs.messages.createSuccess'))
      onOpenChange(false)
      onSuccess()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('eval.runs.messages.createFailed')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="h-4 w-4 text-primary" />
            {t('eval.runs.create')}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="run-dataset" className="text-label">
              {t('eval.runs.form.datasetName')}
            </Label>
            <Input
              id="run-dataset"
              value={datasetName}
              onChange={(e) => setDatasetName(e.target.value)}
              placeholder={t('eval.runs.form.datasetNamePlaceholder')}
              className="h-9"
            />
            {datasets.length > 0 && (
              <p className="text-size-badge text-muted-foreground">
                {t('eval.runs.form.datasetName')}: {datasets.join(', ')}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="run-model" className="text-label">
              {t('eval.runs.form.model')}
            </Label>
            <Input
              id="run-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={t('eval.runs.form.modelPlaceholder')}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="run-prompt" className="text-label">
              {t('eval.runs.form.promptName')}
            </Label>
            <Input
              id="run-prompt"
              value={promptName}
              onChange={(e) => setPromptName(e.target.value)}
              placeholder={t('eval.runs.form.promptNamePlaceholder')}
              className="h-9"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {t('eval.runs.form.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? (
                <>
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  {t('eval.runs.form.running')}
                </>
              ) : (
                t('eval.runs.form.submit')
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
