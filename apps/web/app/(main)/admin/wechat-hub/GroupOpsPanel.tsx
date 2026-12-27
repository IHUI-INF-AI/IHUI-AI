// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群与朋友圈 Tab 组合：群写区段（策略 + 动作卡）+ 朋友圈卡。
 */

'use client'

import { useTranslations } from 'next-intl'
import type { WechatBackend } from '@ihui/types'
import { Alert } from '@/components/feedback'
import GroupWriteSection from './GroupWriteSection'
import MomentCard from './MomentCard'

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function GroupOpsPanel({
  accountId,
  backend,
  readOnly = false,
}: {
  accountId: string
  backend: WechatBackend
  readOnly?: boolean
}) {
  const t = useTranslations('admin.wechatGroupOps') as unknown as TFn
  if (backend === 'ilink') {
    return (
      <Alert
        variant="info"
        title={t('ilinkTitle')}
        description={t('ilinkDesc')}
      />
    )
  }
  if (readOnly) {
    return (
      <div className="space-y-3">
        <Alert
          variant="info"
          title={t('readOnlyTitle')}
          description={t('readOnlyDesc')}
        />
        <MomentCard accountId={accountId} readOnly />
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <GroupWriteSection accountId={accountId} />
      <MomentCard accountId={accountId} />
    </div>
  )
}