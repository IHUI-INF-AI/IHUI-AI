// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, LogIn, LogOut, QrCode, Settings } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'

import type { WechatAccountView } from '@ihui/types'
import { cn } from '@/lib/utils'
import CreateAccountDialog from './CreateAccountDialog'
import DeleteAccountDialog from './DeleteAccountDialog'
import QrLoginDialog from './QrLoginDialog'
import SettingsDialog from './SettingsDialog'
import {
  BACKEND_LABELS,
  readWechatPushHealth,
  WechatPushHealthBadge,
  WechatStatusBadge,
} from './status-badge'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'
import { createDateFormatter } from '@/lib/date-format'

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

function formatTime(value: string | null): string {
  if (!value) return '从未'
  return createDateFormatter('zh-CN', 'monthDayTime').format(new Date(value))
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
    onError: (e) => setError(errorMessageOr(e, '连接失败')),
  })
  const disconnectMutation = useMutation({
    mutationFn: (id: string) => wechatHubApi.disconnect(id),
    onSuccess: invalidate,
    onError: (e) => setError(errorMessageOr(e, '断开失败')),
  })

  const busy = connectMutation.isPending || disconnectMutation.isPending

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="section-title-sm">微信账号</h2>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            一个账号一条长连接；凭据加密存储，前端只看到状态与脱敏信息。
          </p>
        </div>
        <CreateAccountDialog onCreated={invalidate} />
      </div>

      {error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
          variant="danger"
          title="操作失败"
          description={error}
        />
      ) : null}

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-body text-muted-foreground">
            还没有微信账号。先新增一个 iLink 账号扫码，或用 Mock 后端把整条链路跑通。
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-2 min-[1400px]:grid-cols-3">
          {accounts.map((account) => {
            const selected = account.id === selectedId
            const masterEnabled = isMasterEnabled(account.metadata)
            const masterBound = hasMasterNotifyChat(account.metadata)
            const pushHealth = readWechatPushHealth(account.metadata)
            return (
              <Card
                key={account.id}
                className={cn(
                  'transition-colors',
                  selected
                    ? 'border-line-container-strong bg-muted/30'
                    : 'hover:border-line-container',
                )}
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate section-title-sm">{account.label}</p>
                      <p className="font-[weight:inherit] text-label text-muted-foreground">
                        {BACKEND_LABELS[account.backend] ?? account.backend}
                        {account.externalId ? ` · ${account.externalId}` : ''}
                        {account.allowlistEnabled ? ' · 白名单' : ''}
                        {masterEnabled ? (masterBound ? ' · AI 总管' : ' · AI 总管待绑定') : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <WechatStatusBadge status={account.status} />
                      {masterEnabled ? <WechatPushHealthBadge metadata={account.metadata} /> : null}
                    </div>
                  </div>
                  <p className="font-[weight:inherit] text-label text-muted-foreground">
                    最近轮询：{formatTime(account.lastPollAt)}
                  </p>
                  {masterEnabled && pushHealth && !pushHealth.ready ? (
                    <p className="font-[weight:inherit] break-words text-label text-amber-700 dark:text-amber-300">
                      {pushHealth.reason ??
                        '主动推送暂不可用：请在微信里给总管发任意一句话刷新上下文。'}
                    </p>
                  ) : null}
                  {masterEnabled && !masterBound ? (
                    <p className="font-[weight:inherit] break-words text-label text-amber-700 dark:text-amber-300">
                      还没绑定收件会话：在微信里打开 ClawBot
                      给总管发一句「/master」才会开始主动推送。
                    </p>
                  ) : null}
                  {account.lastError ? (
                    <p className="font-[weight:inherit] line-clamp-2 break-words text-label text-red-600 dark:text-red-400">
                      {account.lastError}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => onSelect(account.id)}>
                      查看
                    </Button>
                    {account.status === 'online' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => disconnectMutation.mutate(account.id)}
                      >
                        <LogOut className="mr-1 h-3.5 w-3.5" />
                        断开
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => connectMutation.mutate(account.id)}
                      >
                        {connectMutation.isPending ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <LogIn className="mr-1 h-3.5 w-3.5" />
                        )}
                        {account.backend === 'ilink' ? '扫码登录' : '连接'}
                      </Button>
                    )}
                    {account.status === 'awaiting_scan' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setQrAccountId(account.id)}
                      >
                        <QrCode className="mr-1 h-3.5 w-3.5" />
                        二维码
                      </Button>
                    ) : null}
                    <Button size="sm" variant="ghost" onClick={() => setSettingsTarget(account)}>
                      <Settings className="mr-1 h-3.5 w-3.5" />
                      策略
                    </Button>
                    <RowDeleteButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteTarget(account)}
                      tone="default"
                      iconClassName="mr-1 h-3.5 w-3.5"
                    >
                      删除
                    </RowDeleteButton>
                  </div>
                </CardContent>
              </Card>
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
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
