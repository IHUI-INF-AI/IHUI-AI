// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { Plus } from 'lucide-react'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

import { PasswordInput } from '@/components/ui/password-input'
import type { WechatAccountCreateInput, WechatBackend } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'

export default function CreateAccountDialog({ onCreated }: { onCreated: () => void }) {
  const t = useTranslations('admin.wechatCreateAccount')
  const [open, setOpen] = React.useState(false)
  const [label, setLabel] = React.useState('')
  const [backend, setBackend] = React.useState<WechatBackend>('ilink')
  const [baseUrl, setBaseUrl] = React.useState('http://127.0.0.1:8848')
  const [token, setToken] = React.useState('')
  const [webhookSecret, setWebhookSecret] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  const reset = (): void => {
    setLabel('')
    setBackend('ilink')
    setToken('')
    setWebhookSecret('')
    setError(null)
  }

  const submit = async (): Promise<void> => {
    if (!label.trim()) {
      setError(t('labelRequired'))
      return
    }
    const credentials: Record<string, string> = {}
    if (backend === 'bridge') {
      if (!baseUrl.trim()) {
        setError(t('bridgeUrlRequired'))
        return
      }
      credentials.baseUrl = baseUrl.trim()
      if (token.trim()) credentials.token = token.trim()
      if (webhookSecret.trim()) credentials.webhookSecret = webhookSecret.trim()
    }
    const input: WechatAccountCreateInput = {
      label: label.trim(),
      backend,
      credentials,
    }
    setPending(true)
    setError(null)
    try {
      await wechatHubApi.createAccount(input)
      setOpen(false)
      reset()
      onCreated()
    } catch (e) {
      setError(toFriendlyOr(e, t('createFailed')))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="mr-1 h-4 w-4" />
        {t('addButton')}
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('desc')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {error ? <ErrorState message={t('createFailed')} hint={error} dense /> : null}
          <div className="space-y-1">
            <Label htmlFor="wechat-label">{t('labelName')}</Label>
            <Input
              id="wechat-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('labelPlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('backend')}</Label>
            <Select value={backend} onValueChange={(v) => setBackend(v as WechatBackend)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ilink">{t('ilinkOption')}</SelectItem>
                <SelectItem value="bridge">{t('bridgeOption')}</SelectItem>
                <SelectItem value="mock">{t('mockOption')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {backend === 'bridge' ? (
            <>
              <div className="space-y-1">
                <Label htmlFor="wechat-bridge-url">{t('bridgeUrl')}</Label>
                <Input
                  id="wechat-bridge-url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8848"
                />
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('bridgeProtocol')}
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="wechat-bridge-token">{t('bridgeToken')}</Label>
                <PasswordInput
                  id="wechat-bridge-token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t('bridgeTokenPlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="wechat-bridge-secret">{t('webhookSecret')}</Label>
                <PasswordInput
                  id="wechat-bridge-secret"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder={t('webhookSecretPlaceholder')}
                />
              </div>
            </>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => setOpen(false)} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button onClick={() => void submit()} disabled={pending}>
            {pending ? <Loading iconOnly size="md" className="mr-1 h-4 w-4" /> : null}
            {t('create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠