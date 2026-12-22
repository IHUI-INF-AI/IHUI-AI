// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Database, Plus, X } from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

interface CreateDatasetDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}

interface FormItem {
  input: string
  expectedOutput: string
}

export function CreateDatasetDialog({ open, onOpenChange, onSuccess }: CreateDatasetDialogProps) {
  const t = useTranslations('models')
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [items, setItems] = React.useState<FormItem[]>([{ input: '', expectedOutput: '' }])
  const [submitting, setSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setName('')
    setDescription('')
    setItems([{ input: '', expectedOutput: '' }])
  }, [open])

  const updateItem = (i: number, field: keyof FormItem, value: string) => {
    setItems((prev) => {
      const next = prev.map((it, idx) => (idx === i ? { ...it, [field]: value } : it))
      return next
    })
  }

  const addItem = () => {
    setItems((prev) => [...prev, { input: '', expectedOutput: '' }])
  }

  const removeItem = (i: number) => {
    if (items.length <= 1) return
    setItems((prev) => prev.filter((_, idx) => idx !== i))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error(t('eval.datasets.messages.createFailed'))
      return
    }
    const validItems = items
      .map((it) => ({
        input: it.input.trim(),
        expected_output: it.expectedOutput.trim() || undefined,
      }))
      .filter((it) => it.input)
    if (validItems.length === 0) {
      toast.error(t('eval.datasets.messages.createFailed'))
      return
    }

    setSubmitting(true)
    try {
      const res = await fetchApi<{ name: string }>('/api/v1/ai/eval/datasets', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          description: description.trim() || undefined,
          items: validItems,
        }),
      })
      if (!res.success) {
        throw new Error(res.error || t('eval.datasets.messages.createFailed'))
      }
      toast.success(t('eval.datasets.messages.createSuccess'))
      onOpenChange(false)
      onSuccess()
    } catch (err) {
      toast.error(errorMessageOr(err, t('eval.datasets.messages.createFailed')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            {t('eval.datasets.create')}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ds-name" className="text-label">
              {t('eval.datasets.form.name')}
            </Label>
            <Input
              id="ds-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('eval.datasets.form.namePlaceholder')}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ds-desc" className="text-label">
              {t('eval.datasets.form.description')}
            </Label>
            <Input
              id="ds-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('eval.datasets.form.descriptionPlaceholder')}
              className="h-9"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-label">{t('eval.datasets.form.items')}</Label>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {items.map((item, i) => (
                <div key={i} className="space-y-1.5 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-size-badge font-medium text-muted-foreground">
                      {t('eval.datasets.detail.item', { index: i + 1 })}
                    </span>
                    {items.length > 1 && (
                      <Button
                        size="icon-3xs"
                        type="button"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => removeItem(i)}
                        aria-label={t('eval.datasets.delete')}
                        variant="icon-muted"
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <Textarea
                    value={item.input}
                    onChange={(e) => updateItem(i, 'input', e.target.value)}
                    placeholder={t('eval.datasets.form.inputPlaceholder')}
                    className="w-full resize-none rounded-md border border-line-container bg-transparent px-3 py-2 text-label outline-none placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                    rows={2}
                  />
                  <Textarea
                    value={item.expectedOutput}
                    onChange={(e) => updateItem(i, 'expectedOutput', e.target.value)}
                    placeholder={t('eval.datasets.form.expectedOutputPlaceholder')}
                    className="w-full resize-none rounded-md border border-line-container bg-transparent px-3 py-2 text-label outline-none placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                    rows={2}
                  />
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-1"
              onClick={addItem}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('eval.datasets.form.addItem')}
            </Button>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {t('eval.datasets.form.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? t('eval.datasets.loading') : t('eval.datasets.form.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
