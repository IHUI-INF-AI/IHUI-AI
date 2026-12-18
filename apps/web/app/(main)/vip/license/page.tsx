// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 授权说明语言交付(中文),词表补齐前不做多语言,豁免至 2027-06-30

import Link from 'next/link'
import { BadgeCheck, Ban, Scale, ShieldCheck } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

/**
 * 授权与使用范围说明（2026-12-14 立）。
 *
 * 立因：售卖页一直写「商用授权」，但全站找不到任何授权条款——用户付了钱，
 * 不知道自己买到的是什么使用权，出了纠纷双方都没有依据。这页把三件事写清楚：
 * 免费能做什么、付费能做什么、什么绝对不能做；退款口径指向 /vip/refund。
 */
export default function VipLicensePage() {
  return (
    <PageShell className="mx-auto w-full max-w-3xl space-y-4">
      <Card>
        <CardContent className="space-y-2 py-6">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-brand" />
            <span className="section-title">授权与使用范围说明</span>
          </div>
          <p className="text-body text-text-secondary">
            这份说明回答一个具体问题：您用 IHUI AI 产出的内容，能不能拿去赚钱。
            最后更新：2026-12-14。
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-brand" />
            <span className="section-title-sm">免费版：个人学习与非商业使用</span>
          </div>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 可以：自己学习、试用、做个人账号的非营利展示。</li>
            <li>· 不可以：把产出直接卖给客户、用于收费代运营、或作为付费产品的一部分。</li>
            <li>· 需要商用：升级任意付费订阅即可，不必额外签合同。</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 text-brand" />
            <span className="section-title-sm">付费订阅：订阅期内可商用</span>
          </div>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 创作者版 / 专业版 / 企业版：订阅有效期内授予商业使用权。</li>
            <li>· 可商用范围：自己运营的账号、为客户代运营的项目、对外接单交付的内容。</li>
            <li>· 已交付的内容：订阅到期后仍可继续使用，不因停订而失效。</li>
            <li>· 内容代做包：交付成品使用权归客户，IHUI 仅保留匿名案例展示权。</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <div className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-brand" />
            <span className="section-title-sm">任何版本都禁止</span>
          </div>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 转售、出租、共享账号，或把模型能力包装成自己的产品再卖。</li>
            <li>· 批量爬取、绕过限额、攻击服务，或用于违法与侵权内容。</li>
            <li>· 用 AI 产出冒充真人经历、资质或新闻事实对外发布。</li>
          </ul>
          <p className="text-label text-text-medium">
            AI 产出需要您自行核对事实与合规；因未核对造成的损失由使用者承担。
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-5">
          <span className="section-title-sm">退款与发票</span>
          <p className="text-body text-text-secondary">
            退款规则见
            <Link href="/vip/refund" className="mx-1 text-brand underline underline-offset-2">
              退款说明
            </Link>
            ；需要发票请用下单手机号联系客服，按实付金额开具。
          </p>
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
