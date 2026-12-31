// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群写动作预览单展示：影响面名单、后果说明、风险警告与有效期倒计时。
 * 纯展示组件，确认动作由父组件通过 onConfirm 回调触发。
 */

'use client'

import { useTranslations } from 'next-intl'
import { AlertTriangle, Users } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatGroupActionPlan } from '@ihui/types'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface GroupActionPlanCardProps {
  plan: WechatGroupActionPlan
  remainingSeconds: number
  expired: boolean
  confirming: boolean
  writeEnabled: boolean
  onConfirm: () => void
}

export default function GroupActionPlanCard({
  plan,
  remainingSeconds,
  expired,
  confirming,
  writeEnabled,
  onConfirm,
}: GroupActionPlanCardProps) {
  const t = useTranslations('admin.wechatGroupActionPlan') as unknown as TFn
  // 角色档:外层卡按 card 角色取 lg 圆角(半径角色门 150)。
  return (
    <div className="space-y-2 rounded-lg p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-body font-medium">
          <Users className="h-4 w-4" />
          <span>{t('previewTitle', { title: plan.chatTitle || t('untitledGroup') })}</span>
        </p>
        <span className="font-[weight:inherit] text-label text-muted-foreground">
          {expired ? t('expired') : t('remaining', { seconds: remainingSeconds })}
        </span>
      </div>
      <p className="font-[weight:inherit] text-body text-foreground/90">{plan.effect}</p>
      {plan.targets.length > 0 ? (
        <ul className="font-[weight:inherit] space-y-1 rounded-md bg-muted-soft p-2 text-body">
          {plan.targets.map((target) => (
            <li key={target.memberId} className="flex items-baseline justify-between gap-2">
              <span>{target.name || target.memberId}</span>
              {target.reason ? (
                <span className="font-[weight:inherit] text-label text-muted-foreground">
                  {target.reason}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {plan.warnings.length > 0 ? (
        <div className="space-y-1">
          {plan.warnings.map((warning) => (
            <p
              key={warning}
              className="font-[weight:inherit] flex items-start gap-1.5 text-label text-amber-600 dark:text-amber-500"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{warning}</span>
            </p>
          ))}
        </div>
      ) : null}
      {expired ? (
        <Alert
          variant="warning"
          title={t('expiredTitle')}
          description={t('expiredDesc')}
        />
      ) : null}
      {!writeEnabled ? (
        <Alert
          variant="warning"
          title={t('writeOffTitle')}
          description={t('writeOffDesc')}
        />
      ) : null}
      <Button onClick={onConfirm} disabled={expired || confirming || !writeEnabled}>
        {confirming ? <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> : null}
        <span>{t('confirm')}</span>
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠