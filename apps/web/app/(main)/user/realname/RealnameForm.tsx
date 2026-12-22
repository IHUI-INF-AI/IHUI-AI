'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@/lib/api'
import { pushError } from '@/stores/error-banner'
import {
  Button,
  Input,
  Label,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'

type RealnameValues = {
  realName: string
  idCard: string
  source: 'pc' | 'h5' | 'miniapp'
}

/**
 * 实名认证提交表单按需加载层:react-hook-form + zod 校验栈不再进入实名页入口包,
 * 已认证/审核中状态只渲染轻量结果卡,未认证或驳回时才加载表单。
 */
export function RealnameForm({ isResubmit }: { isResubmit: boolean }) {
  const t = useTranslations('user')
  const qc = useQueryClient()

  const realnameSchema = React.useMemo(
    () =>
      z.object({
        realName: z.string().min(2, t('realname.nameMin')).max(50, t('realname.nameMax')),
        idCard: z.string().min(15, t('realname.idCardMin')).max(20, t('realname.idCardMax')),
        source: z.enum(['pc', 'h5', 'miniapp']),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RealnameValues>({
    resolver: zodResolver(realnameSchema),
    defaultValues: { realName: '', idCard: '', source: 'pc' },
  })

  const source = watch('source')

  const onSubmit = async (values: RealnameValues) => {
    try {
      const r = await fetchApi('/api/auth/realname/submit', {
        method: 'POST',
        // 表单里的 source 是提交渠道；服务端只认 authSource 且只允许 pc/h5/miniapp/app，
        // 核验方式（如国家网络身份认证）不能由客户端自报。
        body: JSON.stringify({
          realName: values.realName,
          idCard: values.idCard,
          authSource: values.source,
        }),
      })
      if (r.success) {
        toast.success(t('realname.success'))
        reset()
        qc.invalidateQueries({ queryKey: ['auth', 'realname', 'my'] })
      } else {
        pushError(r.error)
      }
    } catch (err) {
      pushError(err instanceof Error ? err : t('realname.error'))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {isResubmit ? t('realname.form.resubmit') : t('realname.formTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="realName">{t('realname.form.name')}</Label>
            <Input
              id="realName"
              placeholder={t('realname.form.namePlaceholder')}
              {...register('realName')}
            />
            {errors.realName && (
              <p className="text-label text-destructive">{toUserFriendlyMessage(errors.realName)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="idCard">{t('realname.form.idCard')}</Label>
            <Input
              id="idCard"
              placeholder={t('realname.form.idCardPlaceholder')}
              {...register('idCard')}
            />
            {errors.idCard && (
              <p className="text-label text-destructive">{toUserFriendlyMessage(errors.idCard)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>{t('realname.source')}</Label>
            <Select
              value={source}
              onValueChange={(v) => setValue('source', v as 'pc' | 'h5' | 'miniapp')}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pc">{t('realname.sourcePC')}</SelectItem>
                <SelectItem value="h5">{t('realname.sourceH5')}</SelectItem>
                <SelectItem value="miniapp">{t('realname.sourceMiniapp')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('realname.form.submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
