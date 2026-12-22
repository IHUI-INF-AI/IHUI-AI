// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, QrCode, RefreshCw } from 'lucide-react'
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
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, QrImage } from '@ihui/ui-react'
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
        if (!cancelled) setError(e instanceof Error ? toUserFriendlyMessage(e) : '获取扫码状态失败')
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), 2500)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [accountId, onOnline])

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
          <DialogTitle>用微信扫码连接 AI 总管</DialogTitle>
          <DialogDescription>
            用微信扫描下方二维码并在手机上确认。确认后点开微信里的「微信ClawBot」，给总管发一句「/master」完成收件绑定；只有完成绑定的会话能指挥总管。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          {qr?.imageUrl ? (
            <QrImage src={qr.imageUrl} alt="微信扫码接入 AI 总管二维码" size="2xl" />
          ) : qr?.qrcode ? (
            <code className="max-w-full break-all rounded-md bg-muted px-3 py-2 text-label">{qr.qrcode}</code>
          ) : error ? (
            <p className="text-label text-destructive">{error}</p>
          ) : (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在向微信申请二维码…
            </div>
          )}
          <p className="text-label text-muted-foreground">
            当前状态：{status?.status ?? 'connecting'}
            {status?.lastError ? ` · ${status.lastError}` : ''}
          </p>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            关闭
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
      setError(e instanceof Error ? toUserFriendlyMessage(e) : '获取微信账号失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const ilinkAccount = accounts.find((a) => a.backend === 'ilink') ?? null
  const master = ilinkAccount ? masterMeta(ilinkAccount.metadata) : { enabled: false, notifyChatId: '' }
  const online = ilinkAccount?.status === 'online'

  const enableMaster = useCallback(
    async (accountId: string) => {
      try {
        await updateWechatSettings(accountId, { masterEnabled: true })
        await refresh()
      } catch (e) {
        toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '开启 AI 总管失败')
      }
    },
    [refresh],
  )

  const handleQrOnline = useCallback(async () => {
    const id = qrAccountId
    if (!id) return
    try {
      await updateWechatSettings(id, { masterEnabled: true })
      toast.success('微信已连接，AI 总管已开启；请到微信「微信ClawBot」发送 /master 完成绑定')
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '微信已上线，但开启 AI 总管失败，请重试')
    } finally {
      setQrAccountId(null)
      await refresh()
    }
  }, [qrAccountId, refresh])

  const handleConnect = async () => {
    setBusy(true)
    try {
      let account = ilinkAccount
      if (!account) {
        account = await createWechatAccount({
          label: '我的微信',
          backend: 'ilink',
          credentials: {},
        })
        await refresh()
      }
      if (account.status === 'online') {
        if (!master.enabled) {
          await enableMaster(account.id)
          toast.success('已开启 AI 总管')
        }
        return
      }
      await connectWechatAccount(account.id)
      setQrAccountId(account.id)
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '连接微信失败')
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
            <p className="section-title-sm">微信总管 · 让 AI 总管在微信里找你</p>
            {online && master.enabled && master.notifyChatId ? (
              <Badge variant="success">已接入并绑定</Badge>
            ) : online && master.enabled ? (
              <Badge variant="warning">待发 /master</Badge>
            ) : (
              <Badge variant="default">未接入</Badge>
            )}
          </div>
          <p className="text-label text-muted-foreground">
            扫码把微信连到 AI 总管后，你能直接在微信里给总管派活、查进度、收交付物；项目通知、审批提醒、每日资讯也都会私聊推给你。
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void refresh()} aria-label="刷新微信总管状态">
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          正在读取微信接入状态…
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 py-2 text-label text-destructive">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            重试
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {online && master.enabled ? (
            master.notifyChatId ? (
              <p className="flex items-center gap-2 rounded-md bg-emerald-500/10 px-3 py-2 text-label text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                微信总管在线且已绑定收件会话；只有这个绑定会话能指挥总管，通知、每日资讯与秘书汇报会私聊发到这里。
              </p>
            ) : (
              <div className="space-y-2 rounded-md bg-amber-500/10 px-3 py-2 text-label text-amber-800 dark:text-amber-200">
                <p className="font-medium">还差最后一步：完成收件绑定</p>
                <p>
                  打开微信里的「微信ClawBot」，给总管发一句「/master」。绑定成功后这里会显示「已接入并绑定」，只有该会话能指挥总管；换绑请先在原会话发「/master off」，再在新会话发「/master」。
                </p>
              </div>
            )
          ) : online && !master.enabled ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 px-3 py-2 text-label">
              <span>微信「{ilinkAccount?.label}」已在线，但还没开启 AI 总管。</span>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => ilinkAccount && void enableMaster(ilinkAccount.id)}
              >
                开启 AI 总管
              </Button>
            </div>
          ) : (
            <p className="rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
              {ilinkAccount
                ? `已有微信账号「${ilinkAccount.label}」，当前${ilinkAccount.status === 'error' ? '连接异常' : '离线'}，重新扫码即可上线。`
                : '还没有连接微信。点击下方按钮会出现二维码，用微信扫码确认即可。'}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!(online && master.enabled) ? (
              <Button onClick={() => void handleConnect()} disabled={busy}>
                {busy ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <QrCode className="mr-1.5 h-3.5 w-3.5" />
                )}
                {ilinkAccount && ilinkAccount.status === 'online' ? '开启 AI 总管' : '扫码连接微信'}
              </Button>
            ) : null}
            <span className="text-size-caption text-muted-foreground">
              扫码只接入腾讯官方 iLink 私聊通道；不会读取你的聊天记录，也不会替你发消息。
            </span>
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
