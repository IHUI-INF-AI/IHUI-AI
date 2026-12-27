// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { type UseFormReturn } from 'react-hook-form'
import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Input, Label, Textarea, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { ProfileForm } from './types'
import { ChangePhoneModal } from './ChangePhoneModal'

interface Props {
  form: UseFormReturn<ProfileForm>
  onSubmit: (values: ProfileForm) => void | Promise<void>
  isSubmitting: boolean
  saved: boolean
  errorMsg: string
}

const GENDER_OPTIONS = [
  { value: 0, key: 'unknown' },
  { value: 1, key: 'male' },
  { value: 2, key: 'female' },
] as const

/** i18n 静态映射表 — 用于消除 `t(`gender_${opt.key}`)` 动态拼接 */
const GENDER_LABEL_KEY: Record<(typeof GENDER_OPTIONS)[number]['key'], string> = {
  unknown: 'gender_unknown',
  male: 'gender_male',
  female: 'gender_female',
}

export function ProfileEditForm({ form, onSubmit, isSubmitting, saved, errorMsg }: Props) {
  const t = useTranslations('user.profile')
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = form
  const [phoneModalOpen, setPhoneModalOpen] = React.useState(false)

  const handlePhoneChanged = (newPhone: string) => {
    // 同步到表单字段(只读 input 的值)
    setValue('phone', newPhone, { shouldValidate: false, shouldDirty: true })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="nickname">{t('nickname')}</Label>
        <Input id="nickname" {...register('nickname')} placeholder={t('nicknamePlaceholder')} />
        {errors.nickname && <p className="text-label text-destructive">{t('nicknameError')}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="phone">{t('phone')}</Label>
        <div className="flex items-center gap-2">
          <Input
            id="phone"
            type="tel"
            readOnly
            disabled
            className="bg-muted/50 flex-1"
            {...register('phone')}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setPhoneModalOpen(true)}
            className="shrink-0 whitespace-nowrap"
          >
            {t('changePhone')}
          </Button>
        </div>
        {errors.phone && <p className="text-label text-destructive">{toUserFriendlyMessage(errors.phone)}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">{t('email')}</Label>
        <Input id="email" type="email" {...register('email')} placeholder={t('emailPlaceholder')} />
        {errors.email && <p className="text-label text-destructive">{t('emailError')}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bio">{t('bio')}</Label>
        <Textarea
          id="bio"
          {...register('bio')}
          rows={3}
          placeholder={t('bioPlaceholder')}
          className={cn(
            'w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors',
            'placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
            'disabled:cursor-not-allowed disabled:opacity-50',
          )}
        />
        {errors.bio && <p className="text-label text-destructive">{t('bioError')}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gender">{t('gender')}</Label>
        <NativeSelect
          id="gender"
          {...form.register('gender', { valueAsNumber: true })}
          className={cn(
            'h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors',
            ' focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
          )}
        >
          {GENDER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {t(GENDER_LABEL_KEY[opt.key] ?? 'gender_unknown')}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting} className="shrink-0 whitespace-nowrap">
          {isSubmitting ? (
            <>
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t('saving')}</span>
            </>
          ) : (
            <span className="whitespace-nowrap">{t('save')}</span>
          )}
        </Button>
        {saved && (
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-body text-emerald-600 dark:text-emerald-500">
            <Check className="h-4 w-4 shrink-0" />
            {t('saved')}
          </span>
        )}
        {errorMsg && (
          <p className="min-w-0 flex-1 break-words text-label text-destructive">{errorMsg}</p>
        )}
      </div>

      <ChangePhoneModal
        open={phoneModalOpen}
        onClose={() => setPhoneModalOpen(false)}
        oldPhone={getValues('phone') ?? ''}
        onSuccess={handlePhoneChanged}
      />
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
