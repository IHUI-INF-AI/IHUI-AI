// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogIn, LogOut, MessageSquare, QrCode, Settings } from 'lucide-react'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'

import type { WechatAccountView } from '@ihui/types'
import { Badge } from '@/components/data'
import { cn } from '@/lib/utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import CreateAccountDialog from './CreateAccountDialog'
import DeleteAccountDialog from './DeleteAccountDialog'
import QrLoginDialog from './QrLoginDialog'
import SettingsDialog from './SettingsDialog'
import { readWechatPushHealth, WECHAT_STATUS_DOT_CLASS, WechatStatusBadge } from './status-badge'
import { wechatHubApi } from './wechat-hub-api'
import { formatWechatMonthDayTime } from './format-time'
import { AiAlert } from '@/components/ai/ai-assist'
import { Tooltip, confirmDialog } from '@/components/feedback'

/** 账号是否已接入 AI 总管（metadata.master.enabled === true）。 */
function isMasterEnabled(metadata: Record<string, unknown>): boolean {
  const master = metadata.master
  return (
    typeof master === 'object' &&
    master !== null &&
    !Array.isArray(master) &&
    (master as Record<string, unknown>).enabled === true
  )
}

/** 总管收件会话是否已经绑定（用户发过 /master 后由系统记录）。 */
function hasMasterNotifyChat(metadata: Record<string, unknown>): boolean {
  const master = metadata.master
  if (typeof master !== 'object' || master === null || Array.isArray(master)) return false
  const chatId = (master as Record<string, unknown>).notifyChatId
  return typeof chatId === 'string' && chatId.length > 0
}

export default function AccountsPanel({
  accounts,
  selectedId,
  onSelect,
  onChanged,
}: {
  accounts: WechatAccountView[]
  selectedId: string | null
  onSelect: (id: string) => void
  onChanged: () => void
}) {
  const t = useTranslations('admin.wechatAccountsPanel')
  const tCommon = useTranslations('admin.wechatCommon')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [qrAccountId, setQrAccountId] = React.useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<WechatAccountView | null>(null)
  const [settingsTarget, setSettingsTarget] = React.useState<WechatAccountView | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const invalidate = React.useCallback((): void => {
    void qc.invalidateQueries({ queryKey: ['wechat-hub'] })
    onChanged()
  }, [onChanged, qc])

  const connectMutation = useMutation({
    mutationFn: (id: string) => wechatHubApi.connect(id),
    onSuccess: (_data, id) => {
      const account = accounts.find((item) => item.id === id)
      if (account?.backend === 'ilink') setQrAccountId(id)
      invalidate()
    },
    onError: (e) => setError(toFriendlyOr(e, t('connectFailed'))),
  })
  const disconnectMutation = useMutation({
    mutationFn: (id: string) => wechatHubApi.disconnect(id),
    onSuccess: invalidate,
    onError: (e) => setError(toFriendlyOr(e, t('disconnectFailed'))),
  })

  const busy = connectMutation.isPending || disconnectMutation.isPending
  const onlineCount = accounts.filter((item) => item.status === 'online').length

  return (
    <Card>
      <CardContent className="space-y-3 p-3 min-[640px]:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title-sm">{t('title')}</h2>
              <Badge variant="default" className="shrink-0 tabular-nums">
                {t('onlineCount', { online: onlineCount, total: accounts.length })}
              </Badge>
            </div>
            <p className="mt-1 text-label text-muted-foreground">{t('desc')}</p>
          </div>
          <CreateAccountDialog onCreated={invalidate} />
        </div>

        {error ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('opFailed')}
            description={error}
          />
        ) : null}

        {accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg bg-muted/40 px-3 py-8 text-center">
            <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden />
            <p className="text-body text-muted-foreground">{t('empty')}</p>
          </div>
        ) : (
          <div className="space-y-1">
            {accounts.map((account) => {
              const selected = account.id === selectedId
              const masterEnabled = isMasterEnabled(account.metadata)
              const masterBound = hasMasterNotifyChat(account.metadata)
              const pushHealth = readWechatPushHealth(account.metadata)
              return (
                <div
                  key={account.id}
                  className={cn(
                    'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2.5 transition-colors',
                    selected ? 'bg-muted/60' : 'hover:bg-muted/40',
                  )}
                >
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(account.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus"
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground">
                      <MessageSquare className="h-5 w-5" aria-hidden />
                      <span
                        className={cn(
                          'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-line-inverse',
                          WECHAT_STATUS_DOT_CLASS[account.status],
                        )}
                        aria-hidden
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="truncate text-body font-medium">{account.label}</span>
                        <WechatStatusBadge status={account.status} />
                        {masterEnabled ? (
                          <Badge
                            variant="success"
                            className="shrink-0"
                            data-tooltip={masterBound ? t('masterBound') : t('masterPending')}
                          >
                            {t('masterBadge')}
                          </Badge>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-label text-muted-foreground">
                        {account.backend === 'ilink'
                          ? tCommon('backendIlink')
                          : account.backend === 'bridge'
                            ? tCommon('backendBridge')
                            : account.backend === 'mock'
                              ? tCommon('backendMock')
                              : account.backend}
                        {account.allowlistEnabled ? ` · ${t('allowlist')}` : ''}
                        {account.externalId ? ` · ${account.externalId}` : ''} ·{' '}
                        {t('lastPoll', {
                          time: formatWechatMonthDayTime(account.lastPollAt, t('never')),
                        })}
                      </span>
                      {account.lastError ? (
                        <span className="mt-0.5 block line-clamp-2 break-words text-label text-destructive">
                          {account.lastError}
                        </span>
                      ) : null}
                      {masterEnabled && pushHealth && !pushHealth.ready ? (
                        <span className="mt-0.5 block text-label text-amber-700 dark:text-amber-300">
                          {pushHealth.reason ?? t('pushPending')}
                        </span>
                      ) : null}
                      {masterEnabled && !masterBound ? (
                        <span className="mt-0.5 block text-label text-amber-700 dark:text-amber-300">
                          {t('notBound')}
                        </span>
                      ) : null}
                    </span>
                  </Button>

                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {account.status === 'online' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          void confirmDialog({
                            title: t('disconnect'),
                            content: tc('confirmIrreversibleDesc'),
                            confirmText: t('disconnect'),
                            variant: 'danger',
                          }).then((ok) => {
                            if (ok) disconnectMutation.mutate(account.id)
                          })
                        }}
                      >
                        {disconnectMutation.isPending ? (
                          <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                        ) : (
                          <LogOut className="mr-1 h-3.5 w-3.5" />
                        )}
                        {t('disconnect')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => connectMutation.mutate(account.id)}
                      >
                        {connectMutation.isPending ? (
                          <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                        ) : account.backend === 'ilink' ? (
                          <QrCode className="mr-1 h-3.5 w-3.5" />
                        ) : (
                          <LogIn className="mr-1 h-3.5 w-3.5" />
                        )}
                        {account.backend === 'ilink' ? t('qrLogin') : t('connect')}
                      </Button>
                    )}
                    {account.status === 'awaiting_scan' ? (
                      <Button
                        size="icon-sm"
                        variant="outline"
                        onClick={() => setQrAccountId(account.id)}
                        aria-label={t('qrAria', { label: account.label })}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    <Tooltip content={t('policyTip')}>
                      <Button
                        size="icon-sm"
                        variant="icon-muted"
                        aria-label={t('policyAria', { label: account.label })}
                        onClick={() => setSettingsTarget(account)}
                      >
                        <Settings className="h-4 w-4" />
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('deleteTip')}>
                      <span className="inline-flex">
                        <RowDeleteButton
                          size="icon-sm"
                          variant="ghost"
                          tone="default"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={t('deleteAria', { label: account.label })}
                          iconProps={{ 'aria-hidden': true }}
                          onClick={() => setDeleteTarget(account)}
                        />
                      </span>
                    </Tooltip>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <QrLoginDialog
          accountId={qrAccountId}
          onClose={() => setQrAccountId(null)}
          onOnline={invalidate}
        />
        <SettingsDialog
          account={settingsTarget}
          onClose={() => setSettingsTarget(null)}
          onSaved={invalidate}
        />
        <DeleteAccountDialog
          account={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={invalidate}
        />
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
