// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 群写审计卡：把「谁在什么时候动了哪个群、成没成」摊开。
 *
 * 频次窗口已经落库，卡片上直接显示本小时还能动几次；到 0 就别再点预览了，
 * 点了也会被 429 挡回来。列表只取最近 5 条，够看趋势又不占版面。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent } from '@ihui/ui-react'
import { formatWechatMonthDayTime } from './format-time'
import { wechatHubApi } from './wechat-hub-api'

type TFn = (key: string, values?: Record<string, string | number>) => string
const ACTION_KEYS: Record<string, string> = {
  kick: 'actionKick',
  invite: 'actionInvite',
  create: 'actionCreate',
  rename: 'actionRename',
  announce: 'actionAnnounce',
}

function actionLabel(action: string, t: TFn): string {
  return ACTION_KEYS[action] ? t(ACTION_KEYS[action]!) : action
}

export default function GroupWriteAuditCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatHubUi') as unknown as TFn
  const query = useQuery({
    queryKey: ['wechat-hub', 'group-write-audit', accountId],
    queryFn: () => wechatHubApi.groupAudit(accountId),
  })
  const view = query.data
  const entries = (view?.entries ?? []).slice(-5).reverse()

  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-body font-medium">{t('groupAuditTitle')}</span>
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {view
              ? t('remainingSummary', { remaining: view.remaining, limit: view.windowLimit, count: view.windowCount })
              : t('loadingShort')}
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('groupAuditEmpty')}
          </p>
        ) : (
          <ul className="font-[weight:inherit] space-y-0.5 text-label">
            {entries.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-muted-foreground">
                  {formatWechatMonthDayTime(entry.at, entry.at)}
                </span>
                <span>{actionLabel(entry.action, t)}</span>
                <span className="truncate">{entry.chatTitle || t('unnamedGroup')}</span>
                {entry.memberIds.length > 0 ? (
                  <span className="text-muted-foreground">{t('memberCount', { count: entry.memberIds.length })}</span>
                ) : null}
                {entry.ok ? (
                  <span className="text-emerald-600 dark:text-emerald-400">{t('success')}</span>
                ) : (
                  <span className="text-red-600 dark:text-red-400">{entry.status ?? t('failed')}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {query.isError ? (
          <p className="font-[weight:inherit] text-label text-red-600 dark:text-red-400">
            {toFriendlyOr(query.error, t('loadAuditFailed'))}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠