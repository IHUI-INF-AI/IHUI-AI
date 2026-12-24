// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'

import { useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'

const LOGIN_URL = '/api/social-insurance/unit/official/login/medical/account'

async function sha256Hex(value: string, unsupportedMessage: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error(unsupportedMessage)
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * 医保国家账号密码登录（扫码不可用时使用）。
 * 密码只在浏览器本地做 SHA-256，服务端只收到摘要；成功后由后端自动写入官方会话池并同步内置浏览器。
 */
export function MedicalAccountLogin({ onSuccess }: { onSuccess: () => void | Promise<void> }) {
  const t = useTranslations('socialInsuranceAssist')
  const [open, setOpen] = React.useState(false)
  const [account, setAccount] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const acct = account.trim()
    if (!acct) {
      toast.error(t('enterAccount'))
      return
    }
    if (!password) {
      toast.error(t('enterPassword'))
      return
    }
    setBusy(true)
    try {
      const pwdHash = await sha256Hex(password, t('cryptoUnsupported'))
      await api<{ status: string; accountLabel?: string; saved?: boolean }>(LOGIN_URL, {
        method: 'POST',
        body: JSON.stringify({ acct, pwdHash }),
      })
      setPassword('')
      setOpen(false)
      toast.success(t('loginSuccess'))
      await onSuccess()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('loginFail')))
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="mt-2">
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          {t('loginMode')}
        </Button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="mt-2 space-y-2 rounded-md bg-card p-2"
    >
      <p className="text-label text-muted-foreground">
        {t('loginHint')}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label={t('accountAria')}
          placeholder={t('accountPlaceholder')}
          value={account}
          onChange={(event) => setAccount(event.target.value)}
          autoComplete="username"
          disabled={busy}
        />
        <Input
          aria-label={t('passwordAria')}
          type="password"
          placeholder={t('passwordPlaceholder')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          disabled={busy}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? t('loggingIn') : t('loginSubmit')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setPassword('')
            setOpen(false)
          }}
        >
          {t('cancel')}
        </Button>
      </div>
    </form>
  )
}