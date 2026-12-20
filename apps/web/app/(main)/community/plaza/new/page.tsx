// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loader2, Send } from 'lucide-react'

import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { Textarea } from '@/components/form'
import { toast } from '@/components/common/Toaster'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { api } from '../helpers'
import { PageShell } from '@/components/common'

interface PlazaItem {
  id: string
  title: string
}

export default function PlazaNewPage() {
  const t = useTranslations('plazaNew')
  const router = useRouter()
  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [contact, setContact] = React.useState('')
  const [lowestPrice, setLowestPrice] = React.useState('')
  const [peakPrice, setPeakPrice] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  const onSubmit = async () => {
    if (title.trim().length < 2 || description.trim().length < 10) return
    setSubmitting(true)
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
      }
      if (contact.trim()) body.contact = contact.trim()
      const low = Number(lowestPrice)
      const peak = Number(peakPrice)
      if (lowestPrice && low > 0) body.lowestPrice = low
      if (peakPrice && peak > 0) body.peakPrice = peak
      await api<PlazaItem>('/plaza', { method: 'POST', body: JSON.stringify(body) })
      toast.success(t('success'))
      router.push('/community/plaza')
    } catch (e) {
      // 守门 135 的"第二半":helpers.api() 交出的 Error 已带 status/errorCode,这里若直读
      // `(e as Error).message`,就等于把服务端原文(实测 "CSRF 令牌缺失或无效"、会话过期时
      // 是英文 "Authentication required")摊给中文用户 —— 身份档(该去登录 / 没权限)又丢一次。
      // 判序唯一出口 = toUserFriendlyMessage(与 CirclesPanel / AsksPanel / RN PlazaScreen 同一份)。
      // 刻意不写 `toUserFriendlyMessage(e) || t('failed')`:该函数恒非空,`||` 那一臂是死代码
      // (packages/shared/src/utils/error-messages.ts 头注已钉),所以先判错误是否真带了信息。
      const detail = errorMessageOr(e, typeof e === 'string' ? e : '')
      toast.error(detail.trim() ? toUserFriendlyMessage(e) : t('failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const valid = title.trim().length >= 2 && description.trim().length >= 10

  return (
    <PageShell backFallbackHref="/community/plaza" className="mx-auto w-full max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg font-medium">{t('title')}</h1>
        <div className="w-10" />
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-4 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="p-title">{t('titleLabel')}</Label>
            <Input
              id="p-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder={t('titlePlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-desc">{t('descLabel')}</Label>
            <Textarea
              id="p-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={10000}
              rows={5}
              placeholder={t('descPlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-low">{t('lowLabel')}</Label>
              <Input
                id="p-low"
                type="number"
                min={0}
                value={lowestPrice}
                onChange={(e) => setLowestPrice(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-peak">{t('peakLabel')}</Label>
              <Input
                id="p-peak"
                type="number"
                min={0}
                value={peakPrice}
                onChange={(e) => setPeakPrice(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-contact">{t('contactLabel')}</Label>
            <Input
              id="p-contact"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={200}
              placeholder={t('contactPlaceholder')}
            />
          </div>
          <Button
            className="w-full"
            disabled={submitting || !valid}
            onClick={() => void onSubmit()}
          >
            {submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            {t('submit')}
          </Button>
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
