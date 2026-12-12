// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Loader2,
  List,
  ClipboardList,
  Check,
  Sun,
  SunMoon,
  Moon,
  Apple,
  BarChart3,
  ShoppingCart,
  ChefHat,
  UtensilsCrossed,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduMealApplyTemplate,
  eduMealCreate,
  eduMealDelete,
  eduMealGenerateShoppingList,
  eduMealList,
  eduMealNutritionSummary,
  eduMealTemplateCreate,
  eduMealTemplateDelete,
  eduMealTemplateList,
  eduMealTemplateNames,
  eduMealUpdate,
} from '@ihui/api-client'
import { BackButton, toast } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Label, Badge, TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { AiAlert } from '@/components/ai/ai-assist'

/* ─── Types ─── */
import {
  MealTemplate,
  MEAL_TYPES,
  WEEKDAY_KEYS,
  formatDate,
  getMonday,
  TemplateEntryForm,
} from '../meal-shared'

export function TemplateDialog({
  open,
  onOpenChange,
  templates,
  templateNames,
  onSaveTemplate,
  onDeleteTemplate,
  onApplyTemplate,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  templates: MealTemplate[]
  templateNames: string[]
  onSaveTemplate: (name: string, entries: TemplateEntryForm[]) => Promise<void>
  onDeleteTemplate: (name: string) => Promise<void>
  onApplyTemplate: (name: string, startDate: string) => Promise<void>
}) {
  const t = useTranslations('eduMeal')
  const [mode, setMode] = React.useState<'list' | 'create' | 'apply'>('list')
  const [templateName, setTemplateName] = React.useState('')
  const [selectedTemplate, setSelectedTemplate] = React.useState('')
  const [applyStartDate, setApplyStartDate] = React.useState('')
  const [templateEntries, setTemplateEntries] = React.useState<TemplateEntryForm[]>([])
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState('')
  const [applying, setApplying] = React.useState(false)

  const today = React.useMemo(() => new Date(), [])
  const defaultStartDate = formatDate(getMonday(today))

  React.useEffect(() => {
    if (open) {
      setMode('list')
      setTemplateName('')
      setSelectedTemplate('')
      setApplyStartDate(defaultStartDate)
    }
  }, [open, defaultStartDate])

  // Initialize template entries (7 days × 4 meals)
  const initEntries = React.useCallback(() => {
    const entries: TemplateEntryForm[] = []
    for (let w = 1; w <= 7; w++) {
      for (const mt of MEAL_TYPES) {
        entries.push({
          weekday: w,
          mealType: mt.value,
          dishName: '',
          ingredients: '',
          nutrition: '',
          notes: '',
        })
      }
    }
    return entries
  }, [])

  const handleStartCreate = () => {
    setTemplateName('')
    setTemplateEntries(initEntries())
    setMode('create')
  }

  const handleEditTemplate = (name: string) => {
    const nameEntries = templates.filter((tpl) => tpl.name === name)
    const entries = initEntries()
    for (const ne of nameEntries) {
      const idx = entries.findIndex((e) => e.weekday === ne.weekday && e.mealType === ne.mealType)
      if (idx >= 0) {
        entries[idx] = {
          weekday: ne.weekday,
          mealType: ne.mealType,
          dishName: ne.dishName,
          ingredients: ne.ingredients ?? '',
          nutrition: ne.nutrition ?? '',
          notes: ne.notes ?? '',
        }
      }
    }
    setTemplateName(name)
    setTemplateEntries(entries)
    setMode('create')
  }

  const updateEntry = (
    weekday: number,
    mealType: string,
    key: keyof TemplateEntryForm,
    value: string,
  ) => {
    setTemplateEntries((prev) =>
      prev.map((e) =>
        e.weekday === weekday && e.mealType === mealType ? { ...e, [key]: value } : e,
      ),
    )
  }

  const handleSave = async () => {
    if (!templateName.trim()) return
    setSaving(true)
    try {
      await onSaveTemplate(templateName.trim(), templateEntries)
      setMode('list')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (name: string) => {
    setDeleting(name)
    try {
      await onDeleteTemplate(name)
    } finally {
      setDeleting('')
    }
  }

  const handleApply = async () => {
    if (!selectedTemplate || !applyStartDate) return
    setApplying(true)
    try {
      await onApplyTemplate(selectedTemplate, applyStartDate)
      setMode('list')
    } finally {
      setApplying(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === 'create'
              ? templateName
                ? t('template.editTitle', { name: templateName })
                : t('template.newTitle')
              : mode === 'apply'
                ? t('template.applyTitle')
                : t('template.title')}
          </DialogTitle>
        </DialogHeader>

        {mode === 'list' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={handleStartCreate}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                {t('template.newTitle')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedTemplate('')
                  setApplyStartDate(defaultStartDate)
                  setMode('apply')
                }}
                disabled={templateNames.length === 0}
              >
                <ClipboardList className="mr-1 h-3.5 w-3.5" />
                {t('template.applyTitle')}
              </Button>
            </div>

            {templateNames.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">
                {t('template.empty')}
              </p>
            ) : (
              <div className="space-y-1">
                {templateNames.map((name) => {
                  const count = templates.filter((tpl) => tpl.name === name).length
                  return (
                    <div
                      key={name}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-muted-foreground" />
                        <span className="text-body font-medium">{name}</span>
                        <Badge variant="outline" className="text-size-badge">
                          {t('template.itemCount', { count })}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => handleEditTemplate(name)}>
                          {t('template.edit')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(name)}
                          disabled={deleting === name}
                        >
                          {deleting === name ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {mode === 'create' && (
          <div className="space-y-4">
            <div className="grid gap-1.5">
              <Label>{t('template.name')}</Label>
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder={t('template.namePlaceholder')}
              />
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                {/* Header row */}
                <div className="grid grid-cols-[60px_repeat(7,1fr)] gap-0">
                  <div className="p-1.5 text-label font-medium text-muted-foreground" />
                  {WEEKDAY_KEYS.map((key) => (
                    <div key={key} className="bg-muted/40 p-1.5 text-center text-label font-medium">
                      {t(key)}
                    </div>
                  ))}
                </div>

                {/* Meal type rows */}
                {MEAL_TYPES.map((mt) => (
                  <div key={mt.value} className="grid grid-cols-[60px_repeat(7,1fr)] gap-0">
                    <div className="flex items-center gap-1 bg-muted/40 p-1.5 text-label font-medium text-muted-foreground">
                      {t(mt.labelKey)}
                    </div>
                    {Array.from({ length: 7 }, (_, i) => {
                      const weekday = i + 1
                      const entry = templateEntries.find(
                        (e) => e.weekday === weekday && e.mealType === mt.value,
                      )
                      return (
                        <div
                          key={`${weekday}-${mt.value}`}
                          className="min-h-[60px] border-b border-r p-1"
                        >
                          <Input
                            className="h-7 text-label"
                            placeholder={t('template.dishPlaceholder')}
                            value={entry?.dishName ?? ''}
                            onChange={(e) =>
                              updateEntry(weekday, mt.value, 'dishName', e.target.value)
                            }
                          />
                          {entry?.dishName && (
                            <div className="mt-0.5 space-y-0.5">
                              <Input
                                className="h-6 text-size-badge"
                                placeholder={t('template.ingredientsPlaceholder')}
                                value={entry.ingredients}
                                onChange={(e) =>
                                  updateEntry(weekday, mt.value, 'ingredients', e.target.value)
                                }
                              />
                              <Input
                                className="h-6 text-size-badge"
                                placeholder={t('template.nutritionPlaceholder')}
                                value={entry.nutrition}
                                onChange={(e) =>
                                  updateEntry(weekday, mt.value, 'nutrition', e.target.value)
                                }
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('list')}>
                {t('template.cancel')}
              </Button>
              <Button onClick={handleSave} disabled={saving || !templateName.trim()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t('template.saveTemplate')}
              </Button>
            </DialogFooter>
          </div>
        )}

        {mode === 'apply' && (
          <div className="space-y-4">
            <div className="grid gap-1.5">
              <Label>{t('template.selectTemplate')}</Label>
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger>
                  <SelectValue placeholder={t('template.selectTemplate')} />
                </SelectTrigger>
                <SelectContent>
                  {templateNames.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('template.startDate')}</Label>
              <Input
                type="date"
                value={applyStartDate}
                onChange={(e) => setApplyStartDate(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode('list')}>
                {t('template.cancel')}
              </Button>
              <Button
                onClick={handleApply}
                disabled={applying || !selectedTemplate || !applyStartDate}
              >
                {applying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-1 h-4 w-4" />
                )}
                {t('template.apply')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */
