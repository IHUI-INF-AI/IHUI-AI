// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ShieldCheck, Clock, XCircle } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { fetchApi, apiOrThrow } from '@/lib/api'
import { pushError } from '@/stores/error-banner'
import { formatDate } from '@/lib/date-utils'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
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

interface RealnameInfo {
  authStatus?: 'unverified' | 'pending' | 'approved' | 'rejected' | null
  realName?: string
  idCard?: string
  authSource?: string
  rejectReason?: string
  authAt?: string
  createdAt?: string
}

export default function RealnamePage() {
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

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data: info, isLoading } = useQuery({
    queryKey: ['auth', 'realname', 'my'],
    queryFn: () => apiOrThrow<RealnameInfo>('/api/auth/realname/my'),
    enabled: allow,
  })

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

  const status = info?.authStatus ?? null

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看实名信息" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('realname.loading')}
        </div>
      ) : status === 'approved' ? (
        <Card className="border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20">
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
              <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-500" />
            </div>
            <div className="space-y-1">
              <p className="text-body text-muted-foreground">{t('realname.approvedTitle')}</p>
              <p className="text-lg font-semibold">{info?.realName ?? '-'}</p>
              <p className="text-label text-muted-foreground">
                {t('realname.auditTime')}：{info?.authAt ? formatDate(info.authAt) : '-'}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : status === 'pending' ? (
        <Card className="border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/20">
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10">
              <Clock className="h-6 w-6 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-semibold">{t('realname.pendingTitle')}</p>
              <p className="text-body text-muted-foreground">{t('realname.pendingHint')}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {status === 'rejected' && (
            <Card className="border-red-500/40 bg-red-50/40 dark:bg-red-950/20">
              <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10">
                  <XCircle className="h-6 w-6 text-red-600 dark:text-red-500" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-semibold">{t('realname.rejectedTitle')}</p>
                  <p className="text-body text-red-600 dark:text-red-500">
                    {t('realname.rejectedReason')}：{info?.rejectReason ?? t('realname.noReason')}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {status === 'rejected' ? t('realname.form.resubmit') : t('realname.formTitle')}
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
                    <p className="text-label text-destructive">{errors.realName.message}</p>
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
                    <p className="text-label text-destructive">{errors.idCard.message}</p>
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
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
