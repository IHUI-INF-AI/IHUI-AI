// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { Receipt, RotateCcw } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { BackButton } from '@/components/common'

/**
 * 退款与发票说明。数字商品最容易起纠纷的两件事，在这里一次讲清：
 * 什么情况能退、按什么口径折算、发票怎么开、找谁问。
 * 内容为公开承诺，改动须与订单服务实际口径一致。
 */
export default function VipRefundPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <BackButton />

      <Card>
        <CardContent className="space-y-2 py-6">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-brand" />
            <span className="text-lg font-semibold">退款与发票说明</span>
          </div>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            这份说明长期有效，适用于本站所有会员、算力包与代做服务。有争议时以本页为准。
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="text-body font-semibold">一、会员与算力包</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>
              · 付款后 7 天内、且点数一次都没用过：可申请全额退款，原路退回。
            </li>
            <li>
              · 已使用部分点数：按已消耗点数对应的零售价扣除后，退回剩余部分；扣除金额不超过实付金额。
            </li>
            <li>
              · 超过 7 天：不再支持退款，但可以申请把剩余点数折算到下一次续费。
            </li>
            <li>
              · 续费订单与首单同口径；折扣金额不单独退，按实付金额计算。
            </li>
          </ul>

          <div className="text-body font-semibold">二、内容代做与操盘手服务</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>
              · 尚未开始交付：可全额退款，不扣手续费。
            </li>
            <li>
              · 已开始交付：按已完成的交付项（脚本条数、封面张数等）折算，剩余部分可退。
            </li>
            <li>
              · 操盘手年付含 12 次周诊断：已使用的诊断按单次价格扣除，其余可退。
            </li>
          </ul>

          <div className="text-body font-semibold">三、企业版</div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>
              · 企业版按合同执行；合同未约定退款条款时，参照本页第一条与第二条。
            </li>
            <li>
              · 免费企业诊断不收费，也不产生任何退款义务。
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-6">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-brand" />
            <span className="text-body font-semibold">发票</span>
          </div>
          <ul className="font-[weight:inherit] space-y-2 text-body text-text-secondary">
            <li>· 支持开具增值税电子普通发票，金额为实付金额。</li>
            <li>· 需要提供：发票抬头、纳税人识别号、接收邮箱。</li>
            <li>· 申请后 3 个工作日内开出；跨月订单也可以补开。</li>
            <li>· 退款成功的订单，对应发票同步作废或红冲。</li>
          </ul>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            退款或发票申请，发邮件到{' '}
            <a className="text-brand underline-offset-2 hover:underline" href="mailto:502319984@qq.com">
              502319984@qq.com
            </a>
            ，写明订单号与诉求即可。我们按邮件到达时间排序处理，不要求您打电话。
          </div>
        </CardContent>
      </Card>

      <div className="font-[weight:inherit] text-label text-text-medium">
        本页与{' '}
        <Link className="text-brand hover:underline" href="/agreement?type=user">
          用户协议
        </Link>{' '}
        配套阅读；两者冲突时，以对您更有利的一条为准。
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
