// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { Modal } from '@/components/feedback'
import type { AdminUser } from './types'

interface Props {
  user: AdminUser | null
  pending: boolean
  onConfirm: (password: string) => void
  onCancel: () => void
}

export function ResetPasswordDialog({ user, pending, onConfirm, onCancel }: Props) {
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
    if (pwd.length < 6 || pwd.length > 20) return setErr('密码长度需为 6-20 位')
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) return setErr('密码需同时包含字母和数字')
    if (pwd !== confirm) return setErr('两次输入不一致')
    onConfirm(pwd)
  }

  return (
    <Modal
      open={!!user}
      onClose={onCancel}
      title="重置密码"
      description={user ? `为 "${user.nickname || user.phone || user.id}" 设置新密码` : undefined}
      size="sm"
      footer={
        <>
          <Button type="button" variant="tertiary" onClick={onCancel} disabled={pending}>
            取消
          </Button>
          <Button type="submit" form="reset-pwd-form" disabled={pending}>
            {pending ? '提交中…' : '确认重置'}
          </Button>
        </>
      }
    >
      <form id="reset-pwd-form" onSubmit={submit} className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="reset-pwd" className="text-body font-medium">
            新密码(6-20 位, 需含字母和数字)
          </label>
          <PasswordInput
            id="reset-pwd"
            ref={inputRef}
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            placeholder="请输入新密码"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="reset-pwd-confirm" className="text-body font-medium">
            确认新密码
          </label>
          <PasswordInput
            id="reset-pwd-confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="请再次输入"
          />
        </div>
        {err && <p className="text-label text-destructive">{err}</p>}
      </form>
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
