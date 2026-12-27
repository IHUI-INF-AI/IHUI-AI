// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, QrCode, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import {
  connectWechatAccount,
  createWechatAccount,
  fetchWechatAccounts,
  fetchWechatQrCode,
  fetchWechatStatus,
  updateWechatSettings,
} from '@ihui/api-client'
import type { WechatAccountView, WechatQrCodeView, WechatAccountStatusView } from '@ihui/types'
import { Badge } from '@/components/data'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  QrImage,
} from '@ihui/ui-react'
import { PlatformIcon } from './platform-icon'

function masterMeta(metadata: Record<string, unknown>): { enabled: boolean; notifyChatId: string } {
  const master = metadata.master
  if (typeof master !== 'object' || master === null || Array.isArray(master)) {
    return { enabled: false, notifyChatId: '' }
  }
  const record = master as Record<string, unknown>
  return {
    enabled: record.enabled === true,
    notifyChatId: typeof record.notifyChatId === 'string' ? record.notifyChatId : '',
  }
}

function WechatQrConnectDialog({
  accountId,
  onClose,
  onOnline,
}: {
  accountId: string | null
  onClose: () => void
  onOnline: () => void | Promise<void>
}) {
  const t = useTranslations('wechatMaster')
  const [qr, setQr] = useState<WechatQrCodeView | null>(null)
  const [status, setStatus] = useState<WechatAccountStatusView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!accountId) return
    let cancelled = false
    let completed = false
    const tick = async () => {
      if (completed) return
      try {
        const [nextQr, nextStatus] = await Promise.all([
          fetchWechatQrCode(accountId),
          fetchWechatStatus(accountId),
        ])
        if (cancelled) return
        setQr(nextQr)
        setStatus(nextStatus)
        setError('')
        if (nextStatus.online) {
          completed = true
          await onOnline()
        }
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? toUserFriendlyMessage(e) : t('qrStatusFetchFailed'))
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), 2500)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [accountId, onOnline, t])

  useEffect(() => {
    if (!accountId) {
      setQr(null)
      setStatus(null)
      setError('')
    }
  }, [accountId])

  return (
    <Dialog open={Boolean(accountId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('dialogTitle')}</DialogTitle>
          <DialogDescription>{t('dialogDesc')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          {qr?.imageUrl ? (
            <QrImage src={qr.imageUrl} alt={t('qrAlt')} size="2xl" />
          ) : qr?.qrcode ? (
            <code className="max-w-full break-all rounded-md bg-muted px-3 py-2 text-label">
              {qr.qrcode}
            </code>
          ) : error ? (
            <p className="text-label text-destructive">{error}</p>
          ) : (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('requestingQr')}
            </div>
          )}
          <p className="text-label text-muted-foreground">
            {t('currentStatus', { status: status?.status ?? 'connecting' })}
            {status?.lastError ? ` · ${status.lastError}` : ''}
          </p>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            {t('close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 普通用户自助把「微信总管」接上（连接器页，2026-12-21 立）。
 *
 * 管理员在 /admin/wechat-hub 才能创建 iLink 账号和扫码；普通用户被权限挡住等于开不了通。
 * 这里复用同一套用户级 API：自动建一个 iLink 账号 → 扫码 → 自动打开「接入 AI 总管」→ 提示发 /master 绑定收件会话。
 */
export function WechatMasterConnectSection() {
  const t = useTranslations('wechatMaster')
  const [accounts, setAccounts] = useState<WechatAccountView[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [qrAccountId, setQrAccountId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setAccounts(await fetchWechatAccounts())
    } catch (e) {
      setError(e instanceof Error ? toUserFriendlyMessage(e) : t('fetchAccountsFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const ilinkAccount = accounts.find((a) => a.backend === 'ilink') ?? null
  const master = ilinkAccount
    ? masterMeta(ilinkAccount.metadata)
    : { enabled: false, notifyChatId: '' }
  const online = ilinkAccount?.status === 'online'

  const enableMaster = useCallback(
    async (accountId: string) => {
      try {
        await updateWechatSettings(accountId, { masterEnabled: true })
        await refresh()
      } catch (e) {
        toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('enableMasterFailed'))
      }
    },
    [refresh, t],
  )

  const handleQrOnline = useCallback(async () => {
    const id = qrAccountId
    if (!id) return
    try {
      await updateWechatSettings(id, { masterEnabled: true })
      toast.success(t('connectedMasterEnabled'))
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('onlineMasterFailed'))
    } finally {
      setQrAccountId(null)
      await refresh()
    }
  }, [qrAccountId, refresh, t])

  const handleConnect = async () => {
    setBusy(true)
    try {
      let account = ilinkAccount
      if (!account) {
        account = await createWechatAccount({
          label: t('defaultAccountLabel'),
          backend: 'ilink',
          credentials: {},
        })
        await refresh()
      }
      if (account.status === 'online') {
        if (!master.enabled) {
          await enableMaster(account.id)
          toast.success(t('masterEnabledToast'))
        }
        return
      }
      await connectWechatAccount(account.id)
      setQrAccountId(account.id)
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('connectWechatFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-lg bg-card p-4" data-testid="wechat-master-connect-card">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
          <PlatformIcon type="wechat" size={18} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="section-title-sm">{t('sectionTitle')}</p>
            {online && master.enabled && master.notifyChatId ? (
              <Badge variant="success">{t('badgeBound')}</Badge>
            ) : online && master.enabled ? (
              <Badge variant="warning">{t('badgePending')}</Badge>
            ) : (
              <Badge variant="default">{t('badgeNone')}</Badge>
            )}
          </div>
          <p className="text-label text-muted-foreground">{t('sectionDesc')}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => void refresh()}
          aria-label={t('refreshAria')}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          {t('loadingStatus')}
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 py-2 text-label text-destructive">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {online && master.enabled ? (
            master.notifyChatId ? (
              <p className="flex items-center gap-2 rounded-md bg-emerald-500/10 px-3 py-2 text-label text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {t('boundDesc')}
              </p>
            ) : (
              <div className="space-y-2 rounded-md bg-amber-500/10 px-3 py-2 text-label text-amber-800 dark:text-amber-200">
                <p className="font-medium">{t('finalStepTitle')}</p>
                <p>{t('finalStepDesc')}</p>
              </div>
            )
          ) : online && !master.enabled ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 px-3 py-2 text-label">
              <span>{t('onlineNotEnabled', { label: ilinkAccount?.label ?? '' })}</span>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => ilinkAccount && void enableMaster(ilinkAccount.id)}
              >
                {t('enableMaster')}
              </Button>
            </div>
          ) : (
            <p className="rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
              {ilinkAccount
                ? t(ilinkAccount.status === 'error' ? 'existingError' : 'existingOffline', {
                    label: ilinkAccount.label,
                  })
                : t('noWechat')}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!(online && master.enabled) ? (
              <Button onClick={() => void handleConnect()} disabled={busy}>
                {busy ? (
                  <Loading iconOnly size="md" className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <QrCode className="mr-1.5 h-3.5 w-3.5" />
                )}
                {ilinkAccount && ilinkAccount.status === 'online'
                  ? t('enableMaster')
                  : t('scanConnect')}
              </Button>
            ) : null}
            <span className="text-size-caption text-muted-foreground">{t('scanNote')}</span>
          </div>
        </div>
      )}

      <WechatQrConnectDialog
        accountId={qrAccountId}
        onClose={() => setQrAccountId(null)}
        onOnline={handleQrOnline}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
