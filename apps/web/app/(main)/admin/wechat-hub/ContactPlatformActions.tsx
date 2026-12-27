// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 联系人平台侧动作：从桥同步、从平台删除好友。
 * 本地备注/标签仍在详情卡里维护；这里只处理平台面动作与结果提示。
 */

'use client'

import { useTranslations } from 'next-intl'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useMutation } from '@tanstack/react-query'
import { RefreshCw, UserMinus } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { Alert, confirmDialog } from '@/components/feedback'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function ContactPlatformActions({
  accountId,
  contactId,
  contactUserId,
  onChanged,
}: {
  accountId: string
  contactId: string | null
  contactUserId: string | undefined
  onChanged: () => void
}) {
  const t = useTranslations('admin.wechatContactActions') as unknown as TFn
  const tc = useTranslations('common')
  const syncMutation = useMutation({
    mutationFn: () => wechatHubApi.syncContacts(accountId),
    onSuccess: onChanged,
  })
  const remoteDeleteMutation = useMutation({
    mutationFn: (id: string) => wechatHubApi.deleteRemoteContact(accountId, id),
    onSuccess: onChanged,
  })

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
        >
          {syncMutation.isPending ? (
            <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
          ) : (
            <RefreshCw className="mr-1 h-3.5 w-3.5" />
          )}
          {t('syncFromBridge')}
        </Button>
        {contactId && contactUserId ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void confirmDialog({
                title: t('deleteFriend'),
                content: tc('confirmIrreversibleDesc'),
                confirmText: t('deleteFriend'),
                variant: 'danger',
              }).then((ok) => {
                if (ok) remoteDeleteMutation.mutate(contactId)
              })
            }}
            disabled={remoteDeleteMutation.isPending}
          >
            {remoteDeleteMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
            ) : (
              <UserMinus className="mr-1 h-3.5 w-3.5" />
            )}
            {t('deleteFriend')}
          </Button>
        ) : null}
      </div>
      {syncMutation.data ? (
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          {syncMutation.data.result.ok
            ? t('syncDone', { inserted: syncMutation.data.inserted, updated: syncMutation.data.updated })
            : t('syncSkipped', { reason: syncMutation.data.result.reason ?? syncMutation.data.result.status })}
        </p>
      ) : null}
      {syncMutation.isError ? (
        <ErrorState
          message={t('syncFailed')}
          hint={toFriendlyOr(syncMutation.error, t('unknownError'))}
          dense
        />
      ) : null}
      {remoteDeleteMutation.data && !remoteDeleteMutation.data.ok ? (
        <Alert
          variant={remoteDeleteMutation.data.status === 'unsupported' ? 'warning' : 'danger'}
          title={remoteDeleteMutation.data.status === 'unsupported' ? t('unsupported') : t('deleteFailed')}
          description={remoteDeleteMutation.data.reason ?? t('noReason')}
        />
      ) : null}
      {remoteDeleteMutation.isError ? (
        <ErrorState
          message={t('deleteFriendFailed')}
          hint={toFriendlyOr(remoteDeleteMutation.error, t('unknownError'))}
          dense
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠