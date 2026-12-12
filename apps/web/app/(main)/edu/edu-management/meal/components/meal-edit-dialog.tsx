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
  MealRecipe,
  MEAL_TYPES,
  MealFormData,
  emptyMealForm,
} from '../meal-shared'

export function MealEditDialog({
  open,
  onOpenChange,
  initial,
  defaultDate,
  defaultMealType,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  initial: MealRecipe | null
  defaultDate?: string
  defaultMealType?: string
  onSave: (data: MealFormData) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const t = useTranslations('eduMeal')
  const [form, setForm] = React.useState<MealFormData>(emptyMealForm)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        date: initial.date,
        mealType: initial.mealType,
        dishName: initial.dishName,
        ingredients: initial.ingredients ?? '',
        nutrition: initial.nutrition ?? '',
        imageUrl: initial.imageUrl ?? '',
        notes: initial.notes ?? '',
      })
    } else {
      setForm({
        ...emptyMealForm,
        date: defaultDate ?? '',
        mealType: defaultMealType ?? 'breakfast',
      })
    }
  }, [initial, defaultDate, defaultMealType, open])

  const update = (key: keyof MealFormData, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.dishName.trim() || !form.date) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    try {
      await onDelete()
      onOpenChange(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initial ? t('mealDialog.editTitle') : t('mealDialog.addTitle')}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('mealDialog.date')}</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => update('date', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('mealDialog.mealType')}</Label>
              <Select value={form.mealType} onValueChange={(v) => update('mealType', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEAL_TYPES.map((mt) => (
                    <SelectItem key={mt.value} value={mt.value}>
                      {t(mt.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('mealDialog.dishName')}</Label>
            <Input
              value={form.dishName}
              onChange={(e) => update('dishName', e.target.value)}
              placeholder={t('mealDialog.dishNamePlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('mealDialog.ingredients')}</Label>
            <Input
              value={form.ingredients}
              onChange={(e) => update('ingredients', e.target.value)}
              placeholder={t('mealDialog.ingredientsPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('mealDialog.nutrition')}</Label>
            <Input
              value={form.nutrition}
              onChange={(e) => update('nutrition', e.target.value)}
              placeholder={t('mealDialog.nutritionPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('mealDialog.imageUrl')}</Label>
            <Input
              value={form.imageUrl}
              onChange={(e) => update('imageUrl', e.target.value)}
              placeholder={t('mealDialog.imageUrlPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('mealDialog.notes')}</Label>
            <Input
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
              placeholder={t('mealDialog.notesPlaceholder')}
            />
          </div>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {t('mealDialog.delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.dishName.trim() || !form.date}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? t('mealDialog.save') : t('mealDialog.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Template Dialog ─── */
