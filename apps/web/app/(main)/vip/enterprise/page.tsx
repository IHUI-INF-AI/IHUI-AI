// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 企业版询价单语言交付(中文),词表补齐前不做多语言,豁免至 2027-06-30

'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Building2, Loader2, MailCheck, Server, Sparkles } from 'lucide-react'
import { Button, Card, CardContent, Input, Textarea } from '@ihui/ui-react'
import { MONETIZATION_PRODUCTS } from '@ihui/shared'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageShell } from '@/components/common'

interface LeadReceipt {
  received: boolean
  id: string
}

type LeadIntent = 'diagnosis' | 'quote' | 'delivery' | 'private' | 'content'

/** 线索来源按意图区分，台账里一眼看出是诊断线索还是直接要报价。 */
const LEAD_SOURCE: Record<LeadIntent, string> = {
  diagnosis: 'web_enterprise_diagnosis',
  quote: 'web_enterprise_quote',
  delivery: 'web_enterprise_delivery',
  private: 'web_enterprise_private_deploy',
  content: 'web_enterprise_content_pack',
}

const INTENT_LABEL: Record<LeadIntent, string> = {
  diagnosis: '先约免费诊断',
  quote: '直接要席位报价',
  delivery: '私有知识库 + 交付',
  private: '私有化部署（数据不出门）',
  content: '要结果：内容代做包',
}

const INTENT_SUBMIT: Record<LeadIntent, string> = {
  diagnosis: '预约免费企业诊断',
  quote: '提交需求，等报价',
  delivery: '提交交付需求',
  private: '咨询私有化部署授权',
  content: '提交需求，确认档期与交付清单',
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
  const [intent, setIntent] = useState<LeadIntent>(() => {
    // 2026-12-14：支持从定价页「内容代做包」入口直达对应意图（?intent=content）。
    // 只在浏览器端解析，SSR 回默认值，避开 useSearchParams 的 CSR bailout。
    if (typeof window === 'undefined') return 'diagnosis'
    const raw = new URLSearchParams(window.location.search).get('intent')
    return raw === 'content' || raw === 'private' || raw === 'quote' || raw === 'delivery'
      ? raw
      : 'diagnosis'
  })

  const mutation = useMutation({
    mutationFn: () =>
      apiOrThrow<LeadReceipt>('/api/vip/enterprise/lead', {
        method: 'POST',
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          contactWay: contactWay.trim(),
          seats: seats.trim() ? Number(seats.trim()) : undefined,
          needs: needs.trim() ? `[${INTENT_LABEL[intent]}] ${needs.trim()}` : undefined,
          source: LEAD_SOURCE[intent],
        }),
      }),
  })

  const canSubmit =
    companyName.trim().length >= 2 &&
    contactName.trim().length >= 1 &&
    contactWay.trim().length >= 3 &&
    !mutation.isPending

  // 席位估算:年费与人均成本,数字全部来自 shared 货架单源(企业版/专业年付),不在页面硬编码
  const seatsNum = Number(seats.trim())
  const enterpriseProduct = MONETIZATION_PRODUCTS.find((p) => p.id === 'enterprise_annual')
  const proAnnualProduct = MONETIZATION_PRODUCTS.find((p) => p.id === 'pro_annual')
  const privateProduct = MONETIZATION_PRODUCTS.find((p) => p.id === 'private_deploy')
  // 2026-12-14：结果型商品（内容代做包）走询价，价格/交付清单全取货架单源。
  const contentPackProduct = MONETIZATION_PRODUCTS.find((p) => p.id === 'content_pack')
  const contentPackMonthlyYuan = (contentPackProduct?.priceCents ?? 29900) / 100
  const enterpriseYearYuan = (enterpriseProduct?.priceCents ?? 1980000) / 100
  const privateYearYuan = (privateProduct?.priceCents ?? 398000) / 100
  const enterprisePoints = Number(enterpriseProduct?.pointsIncluded ?? 360000)
  const proMonthlyYuan = (proAnnualProduct?.priceCents ?? 169900) / 100 / 12
  const seatsValid = Number.isInteger(seatsNum) && seatsNum >= 1 && seatsNum <= 10000
  const enterprisePerSeatMonthly = seatsValid ? enterpriseYearYuan / 12 / seatsNum : 0
  const proAnnualTotal = seatsValid ? proMonthlyYuan * seatsNum * 12 : 0
  const enterpriseWins = seatsValid && proAnnualTotal > enterpriseYearYuan

  if (mutation.isSuccess) {
    const successTitle =
      intent === 'diagnosis'
        ? '诊断预约已收到'
        : intent === 'private'
          ? '私有化部署咨询已收到'
          : intent === 'content'
            ? '内容代做包需求已收到'
            : '已收到您的企业版需求'
    const successDesc =
      intent === 'diagnosis'
        ? '我们会在一个工作日内联系您约 30 分钟线上诊断，不收费、不签合同。'
        : intent === 'private'
          ? '我们会在一个工作日内联系您，确认服务器环境与部署方式；确认清单后再付款，不先付。'
          : intent === 'content'
            ? '我们会在一个工作日内联系您，确认这个月的档期与交付清单（30 条口播稿、50 张封面、10 条切片）；确认无误后再付款。'
            : '我们会在一个工作日内联系您，按您的团队规模给出席位方案与报价。'
    return (
      <PageShell className="mx-auto w-full max-w-2xl space-y-4">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <MailCheck className="h-10 w-10 text-success" />
            <div className="section-title">{successTitle}</div>
            <div className="font-[weight:inherit] max-w-md text-body text-text-secondary">
              {successDesc}
              如需补充信息，可直接回复受理编号 {mutation.data?.id.slice(0, 8)}。
            </div>
            <Button variant="outline" onClick={() => mutation.reset()}>
              再提交一条
            </Button>
          </CardContent>
        </Card>
      </PageShell>
    )
  }

  return (
    <PageShell className="mx-auto w-full max-w-2xl space-y-4">
      <Card>
        <CardContent className="space-y-2 py-6">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-brand" />
            <span className="section-title">企业版 · 询价与席位方案</span>
          </div>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            企业版 ¥19,800 / 年，含 360,000 点算力额度、专属交付与团队席位管理。
            先留需求，我们按人数和场景给您算一份具体报价，不先付款。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="section-title-sm">先做一次免费企业诊断（30 分钟，线上）</div>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            不签约、不付费。我们有专人跟您把现状过一遍，讲清三件事：
          </div>
          <ul className="font-[weight:inherit] space-y-1 text-body text-text-secondary">
            <li>· 现在内容产出卡在哪一步，卡在人力还是卡在流程</li>
            <li>· 按你们的人数，需要多少点数、几个席位够用</li>
            <li>· 私有知识库、专属交付群这些能力，哪些现在就该上</li>
          </ul>
          <div className="font-[weight:inherit] text-label text-text-medium">
            留下团队名称与联系方式即可排队，通常一个工作日内约时间。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="section-title-sm">企业版交付清单与服务承诺</div>
          <ul className="font-[weight:inherit] space-y-1 text-body text-text-secondary">
            <li>· 5 个席位起，可加席位；团队共享 360,000 点 / 年算力</li>
            <li>· 私有知识库 1 个：公司资料、产品手册、话术库变成 AI 可调用的知识</li>
            <li>· 专属交付群：工作日 2 小时内响应，上线首月每周 1 次陪跑</li>
            <li>· 每季度 1 次业务复盘：按数据给下季度内容与获客动作清单</li>
            <li>· 数据保障：账号数据每日备份，合同期内可随时导出</li>
            <li>· 验收标准：签约后 10 个工作日内完成知识库上线与首批 3 个场景跑通</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand" />
            <span className="section-title">
              内容代做包 · ¥{contentPackMonthlyYuan.toLocaleString('zh-CN')} /
              月（先看结果，再付款）
            </span>
          </div>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            不卖点数，直接交付成品：每月 30 条口播稿、50 张封面、10 条短视频切片，2 次修改。 每月限
            5 席，先确认档期与交付清单，确认后再付款。
          </div>
          <ul className="font-[weight:inherit] space-y-1 text-body text-text-secondary">
            {(contentPackProduct?.deliverables ?? []).map((d) => (
              <li key={d}>· {d}</li>
            ))}
          </ul>
          <div className="font-[weight:inherit] text-label text-text-medium">
            适合没时间自己写、要先看到结果的老板与商家；下面意图选「要结果：内容代做包」即可。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-brand" />
            <span className="section-title">
              私有化部署授权 · ¥{privateYearYuan.toLocaleString('zh-CN')} / 年
            </span>
          </div>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            整套系统装到您自己的服务器，数据不出门；源码可改，不被平台限流或改价。
            适合客户素材不能上传第三方、或要长期自主运营的团队。
          </div>
          <ul className="font-[weight:inherit] space-y-1 text-body text-text-secondary">
            {(privateProduct?.deliverables ?? []).map((d) => (
              <li key={d}>· {d}</li>
            ))}
          </ul>
          <div className="font-[weight:inherit] text-label text-text-medium">
            部署需要对接服务器环境，走询价人工确认，不先付款；下面意图选「私有化部署」即可。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="space-y-1">
            <label className="text-body font-medium" htmlFor="lead-company">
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
            <label className="text-body font-medium" htmlFor="lead-contact">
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
            <label className="text-body font-medium" htmlFor="lead-way">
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
            <label className="text-body font-medium" htmlFor="lead-seats">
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
          {seatsValid ? (
            <div className="space-y-1 rounded-lg border border-stroke-subtle bg-muted/30 p-3 text-body">
              <div className="font-medium">按 {seatsNum} 人估算</div>
              <div className="text-text-secondary">
                企业版 ¥{enterpriseYearYuan.toLocaleString('zh-CN')} / 年，含{' '}
                {enterprisePoints.toLocaleString('zh-CN')} 点算力，人均约 ¥
                {enterprisePerSeatMonthly.toFixed(0)} / 月。
              </div>
              <div className="text-text-secondary">
                {enterpriseWins
                  ? `专业版 ¥${proMonthlyYuan}/人/月，${seatsNum} 人一年约 ¥${proAnnualTotal.toLocaleString('zh-CN')}，企业版更划算。`
                  : `专业版 ¥${proMonthlyYuan}/人/月，${seatsNum} 人一年约 ¥${proAnnualTotal.toLocaleString('zh-CN')}，先用专业版更省。`}
              </div>
              <div className="text-label text-text-medium">
                仅为估算，最终报价按团队规模与用量核定，不先付款。
              </div>
            </div>
          ) : null}
          <div className="space-y-2">
            <div className="text-body font-medium">您想先做什么</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(INTENT_LABEL) as LeadIntent[]).map((key) => (
                <Button
                  variant="bare"
                  key={key}
                  type="button"
                  aria-pressed={intent === key}
                  onClick={() => setIntent(key)}
                  className={cn(
                    'h-auto',
                    intent === key
                      ? 'font-[weight:inherit] rounded-md border border-stroke-selected bg-brand/10 px-3 py-1.5 text-body text-brand'
                      : 'font-[weight:inherit] rounded-md border border-stroke-default px-3 py-1.5 text-body text-text-secondary transition-colors hover:border-stroke-strong',
                  )}
                >
                  {INTENT_LABEL[key]}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-body font-medium" htmlFor="lead-needs">
              最想解决的问题（选填）
            </label>
            <Textarea
              id="lead-needs"
              className="font-[weight:inherit] min-h-24 w-full rounded-md border border-stroke-default bg-transparent px-3 py-2 text-body outline-none transition-colors focus:border-stroke-focus"
              placeholder="例如：内容团队每天要出 8 条口播，希望批量生成并统一风格"
              value={needs}
              onChange={(e) => setNeeds(e.target.value)}
            />
          </div>
          {mutation.isError ? (
            <div className="font-[weight:inherit] text-body text-danger">
              {(mutation.error as Error).message || '提交失败，请稍后再试'}
            </div>
          ) : null}
          <Button disabled={!canSubmit} onClick={() => mutation.mutate()} className="w-full">
            {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {INTENT_SUBMIT[intent]}
          </Button>{' '}
          <div className="font-[weight:inherit] text-label text-text-medium">
            我们只用您留的联系方式沟通这一件事，不做群发，也不转给第三方。
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
