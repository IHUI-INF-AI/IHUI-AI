// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { KeyRound } from 'lucide-react'

import { Button, Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { fetchApi } from '@/lib/api'
import { toast } from '@/components/common'

/**
 * 修改登录密码：复用既有 PUT /api/auth/profile/password 与设置页既有文案键。
 * 手册里写着「设置 → 安全 → 修改密码」，此前页面只有 MFA/Passkey/自动登录，没有改密入口。
 */
export function PasswordChangeCard() {
  const t = useTranslations('settings')
  const [oldPassword, setOldPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!oldPassword || !newPassword || !confirmPassword) {
      toast.error(t('pwdFieldsRequired'))
      return
    }
    if (newPassword.length < 6) {
      toast.error(t('pwdTooShort'))
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error(t('pwdNotMatch'))
      return
    }
    setSubmitting(true)
    try {
      const res = await fetchApi('/auth/profile/password', {
        method: 'PUT',
        body: JSON.stringify({ oldPassword, newPassword }),
      })
      if (res.success) {
        toast.success(t('pwdChanged'))
        setOldPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        toast.error(res.message || t('pwdChangeFailed'))
      }
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : t('pwdChangeFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card data-testid="password-change-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" />
          {t('changePassword')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="max-w-md space-y-3">
          <label className="block space-y-1 text-label text-muted-foreground">
            <span>{t('oldPassword')}</span>
            <PasswordInput
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              autoComplete="current-password"
              aria-label={t('oldPassword')}
            />
          </label>
          <label className="block space-y-1 text-label text-muted-foreground">
            <span>{t('newPassword')}</span>
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              aria-label={t('newPassword')}
            />
          </label>
          <label className="block space-y-1 text-label text-muted-foreground">
            <span>{t('confirmPassword')}</span>
            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              aria-label={t('confirmPassword')}
            />
          </label>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={submitting}>
              {t('changePassword')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
