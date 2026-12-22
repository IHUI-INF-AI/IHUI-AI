// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from '@/components/common/Toaster'

import { Button, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'

const LOGIN_URL = '/api/social-insurance/unit/official/login/medical/account'

async function sha256Hex(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('当前环境不支持本地加密，请使用 HTTPS 或智汇AI桌面客户端')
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
  const [open, setOpen] = React.useState(false)
  const [account, setAccount] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const acct = account.trim()
    if (!acct) {
      toast.error('请输入国家医保账号（手机号、证件号码或邮箱）')
      return
    }
    if (!password) {
      toast.error('请输入国家医保账号密码')
      return
    }
    setBusy(true)
    try {
      const pwdHash = await sha256Hex(password)
      await api<{ status: string; accountLabel?: string; saved?: boolean }>(LOGIN_URL, {
        method: 'POST',
        body: JSON.stringify({ acct, pwdHash }),
      })
      setPassword('')
      setOpen(false)
      toast.success('医保账号登录成功，登录会话已自动入池并同步内置浏览器')
      await onSuccess()
    } catch (err) {
      toast.error(errorMessageOr(err, '医保账号登录失败，请核对账号和密码'))
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="mt-2">
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          账号密码登录（扫码不可用）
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
        使用国家医保服务平台账号密码登录；密码仅在本机加密，不会保存或发送明文。
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label="国家医保账号"
          placeholder="国家医保账号（手机号/证件号/邮箱）"
          value={account}
          onChange={(event) => setAccount(event.target.value)}
          autoComplete="username"
          disabled={busy}
        />
        <Input
          aria-label="国家医保账号密码"
          type="password"
          placeholder="国家医保账号密码"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          disabled={busy}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? '登录中…' : '登录并保存会话'}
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
          取消
        </Button>
      </div>
    </form>
  )
}
