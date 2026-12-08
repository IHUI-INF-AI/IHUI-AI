// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 企业版询价单语言交付(中文),词表补齐前不做多语言,豁免至 2027-06-30

'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Building2, Loader2, MailCheck } from 'lucide-react'
import { Button, Card, CardContent, Input } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { apiOrThrow } from '@/lib/api'

interface LeadReceipt {
  received: boolean
  id: string
}

/**
 * 企业版询价。企业版 ¥19,800 卖给的是人不是自助结账：
 * 客户留公司/人数/需求，销售按线索跟进，这里只负责把线索稳稳收进库。
 */
export default function VipEnterprisePage() {
  const [companyName, setCompanyName] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactWay, setContactWay] = useState('')
  const [seats, setSeats] = useState('')
  const [needs, setNeeds] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      apiOrThrow<LeadReceipt>('/api/vip/enterprise/lead', {
        method: 'POST',
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          contactWay: contactWay.trim(),
          seats: seats.trim() ? Number(seats.trim()) : undefined,
          needs: needs.trim() || undefined,
          source: 'web_enterprise_page',
        }),
      }),
  })

  const canSubmit =
    companyName.trim().length >= 2 &&
    contactName.trim().length >= 1 &&
    contactWay.trim().length >= 3 &&
    !mutation.isPending

  if (mutation.isSuccess) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
        <BackButton />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <MailCheck className="h-10 w-10 text-success" />
            <div className="text-lg font-semibold">已收到您的企业版需求</div>
            <div className="max-w-md text-sm text-text-secondary">
              我们会在一个工作日内联系您，按您的团队规模给出席位方案与报价。
              如需补充信息，可直接回复受理编号 {mutation.data?.id.slice(0, 8)}。
            </div>
            <Button variant="outline" onClick={() => mutation.reset()}>
              再提交一条
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <BackButton />

      <Card>
        <CardContent className="space-y-2 py-6">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-brand" />
            <span className="text-lg font-semibold">企业版 · 询价与席位方案</span>
          </div>
          <div className="text-sm text-text-secondary">
            企业版 ¥19,800 / 年，含 360,000 点算力额度、专属交付与团队席位管理。
            先留需求，我们按人数和场景给您算一份具体报价，不先付款。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="lead-company">
              公司 / 团队名称
            </label>
            <Input
              id="lead-company"
              placeholder="例如：吉林某某科技有限公司"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="lead-contact">
              联系人
            </label>
            <Input
              id="lead-contact"
              placeholder="您的称呼"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="lead-way">
              联系方式
            </label>
            <Input
              id="lead-way"
              placeholder="手机号 / 微信 / 邮箱，任选一种"
              value={contactWay}
              onChange={(e) => setContactWay(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="lead-seats">
              预计使用人数（选填）
            </label>
            <Input
              id="lead-seats"
              inputMode="numeric"
              placeholder="例如：20"
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="lead-needs">
              最想解决的问题（选填）
            </label>
            <textarea
              id="lead-needs"
              className="min-h-24 w-full rounded-lg border border-stroke-default bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-stroke-focus"
              placeholder="例如：内容团队每天要出 8 条口播，希望批量生成并统一风格"
              value={needs}
              onChange={(e) => setNeeds(e.target.value)}
            />
          </div>

          {mutation.isError ? (
            <div className="text-sm text-danger">
              {(mutation.error as Error).message || '提交失败，请稍后再试'}
            </div>
          ) : null}

          <Button disabled={!canSubmit} onClick={() => mutation.mutate()} className="w-full">
            {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            提交需求，等报价
          </Button>
          <div className="text-xs text-text-medium">
            我们只用您留的联系方式沟通这一件事，不做群发，也不转给第三方。
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
