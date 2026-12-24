// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { Modal } from '@/components/feedback'
type TFn = (key: string, values?: Record<string, string | number>) => string
import type { AdminUser } from './types'

interface Props {
  user: AdminUser | null
  pending: boolean
  onConfirm: (password: string) => void
  onCancel: () => void
}

export function ResetPasswordDialog({ user, pending, onConfirm, onCancel }: Props) {
  const t = useTranslations('admin.usersDialogs') as unknown as TFn
  const [pwd, setPwd] = React.useState('')
  const [confirm, setConfirm] = React.useState('')
  const [err, setErr] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (user) {
      setPwd('')
      setConfirm('')
      setErr(null)
      inputRef.current?.focus()
    }
  }, [user])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pwd.length < 6 || pwd.length > 20) return setErr(t('errLen'))
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) return setErr(t('errMix'))
    if (pwd !== confirm) return setErr(t('errMismatch'))
    onConfirm(pwd)
  }

  return (
    <Modal
      open={!!user}
      onClose={onCancel}
      title={t('resetTitle')}
      description={user ? t('resetDesc', { name: user.nickname || user.phone || user.id }) : undefined}
      size="sm"
      footer={
        <>
          <Button type="button" variant="tertiary" onClick={onCancel} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="reset-pwd-form" disabled={pending}>
            {pending ? t('submitting') : t('confirmReset')}
          </Button>
        </>
      }
    >
      <form id="reset-pwd-form" onSubmit={submit} className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="reset-pwd" className="text-body font-medium">
            {t('newPasswordLabel')}
          </label>
          <PasswordInput
            id="reset-pwd"
            ref={inputRef}
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            placeholder={t('newPasswordPlaceholder')}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="reset-pwd-confirm" className="text-body font-medium">
            {t('confirmNewPassword')}
          </label>
          <PasswordInput
            id="reset-pwd-confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={t('confirmPlaceholder')}
          />
        </div>
        {err && <p className="text-label text-destructive">{err}</p>}
      </form>
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠