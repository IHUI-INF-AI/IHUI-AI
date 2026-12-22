// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 号池自助授权 —— 发起对话框(2026-11-17 立,票一第二腿)。
 *
 * 对标 qoder2api 系网关的「+ 添加账号 (OAuth)」,这里比它多做两件事:
 *  - 形态按能力表数据驱动:未实证的档**灰显并原样显示出路**(来自 /capabilities),
 *    不给用户「点了才发现等不到」的体验(对照程序把死路照原样摆出来);
 *  - 发起后立刻回显 user_code + 二维码 + 可复制的完整链接,并落到会话列表继续轮询,
 *    不在弹窗里造第二个轮询循环(两处轮询 = 上游被打两次)。
 *
 * PAT 输入:一次性凭证,提交后立即清空本地状态,不写 localStorage、不进 URL、不回显。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { PasswordInput } from '@/components/ui/password-input'

interface CapabilityItem {
  providerCode: string
  kind: string
  mapper: string
  verified: boolean
  issuanceUrl: string | null
  note: string
}

export interface CreatedSession {
  id: string
  providerCode: string
  kind: string
  status: string
  userCode: string | null
  verificationUri: string | null
  verificationUriComplete: string | null
  qrPayload: string | null
  intervalSeconds: number
}

const KIND_LABEL_KEYS: Record<string, string> = {
  device_flow: 'kindDeviceFlow',
  pat: 'kindPat',
  redirect_pkce: 'kindRedirectPkce',
  cookie_exchange: 'kindCookieExchange',
}

export function RelayAuthSessionCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: (s: CreatedSession) => void
}) {
  const t = useTranslations('relayAuthSession')
  const kindLabel = (k: string) => {
    const key = KIND_LABEL_KEYS[k]
    return key ? t(key) : k
  }
  const [caps, setCaps] = React.useState<CapabilityItem[]>([])
  const [provider, setProvider] = React.useState('qoder')
  const [kind, setKind] = React.useState('device_flow')
  const [secret, setSecret] = React.useState('')

  React.useEffect(() => {
    if (!open) return
    let cancelled = false
    void apiOrThrow<{ items: CapabilityItem[] }>('/api/relay/auth-sessions/capabilities')
      .then((r) => {
        if (!cancelled) setCaps(r.items)
      })
      .catch(() => {
        if (!cancelled) toast.error(t('capsLoadFailed'))
      })
    return () => {
      cancelled = true
    }
  }, [open, t])

  // 关窗即丢票:绝不把 PAT 留在 state 里等下次复用
  React.useEffect(() => {
    if (!open) setSecret('')
  }, [open])

  const create = useMutation({
    mutationFn: async () => {
      const body: Record<string, string> = { providerCode: provider, kind, scene: 'admin-pool' }
      if (kind === 'pat') body.secret = secret.trim()
      return apiOrThrow<CreatedSession>('/api/relay/auth-sessions', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: (s) => {
      setSecret('')
      onCreated(s)
      onOpenChange(false)
      if (s.status === 'pending') toast.success(t('sessionCreated'))
      else if (s.status === 'imported') toast.success(t('imported'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('startFailed')),
  })

  const selected = caps.find((c) => c.providerCode === provider && c.kind === kind) ?? null
  const providers = React.useMemo(() => [...new Set(caps.map((c) => c.providerCode))], [caps])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="auth-provider">{t('platform')}</Label>
            <Input
              id="auth-provider"
              list="auth-provider-list"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="qoder"
            />
            <datalist id="auth-provider-list">
              {providers.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <Label>{t('kind')}</Label>
            <div className="flex flex-wrap gap-2">
              {caps
                .filter((c) => c.providerCode === provider)
                .map((c) => (
                  <Button
                    key={c.kind}
                    type="button"
                    size="sm"
                    variant={c.kind === kind ? 'default' : 'outline'}
                    disabled={!c.verified}
                    onClick={() => setKind(c.kind)}
                  >
                    {kindLabel(c.kind)}
                  </Button>
                ))}
              {caps.filter((c) => c.providerCode === provider).length === 0 && (
                <p className="text-body text-muted-foreground">
                  {t('noCapability')}
                </p>
              )}
            </div>
          </div>

          {selected && !selected.verified && (
            <p className="text-label text-muted-foreground">{selected.note}</p>
          )}

          {kind === 'pat' && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-secret">{t('patLabel')}</Label>
              <PasswordInput
                id="auth-secret"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={t('patPlaceholder')}
                autoComplete="off"
              />
              {selected?.issuanceUrl && (
                <a
                  className="text-label underline"
                  href={selected.issuanceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('patLink')}
                </a>
              )}
              <p className="text-label text-muted-foreground">
                {t('patHint')}
              </p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button
            onClick={() => create.mutate()}
            disabled={
              create.isPending ||
              !selected ||
              !selected.verified ||
              (kind === 'pat' && !secret.trim())
            }
          >
            {create.isPending && <Loader2 className="animate-spin" />}
            {t('submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
