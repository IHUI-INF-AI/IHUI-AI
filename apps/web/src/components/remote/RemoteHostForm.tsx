// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 新建 / 编辑 SSH 连接的参数表单(2026-12-09 从 RemoteConsole 拆出)。
 *
 * 拆出来的理由:RemoteConsole 1150 行,守门阈值 800;表单是一段 130 行的纯展示逻辑,
 * 只依赖 draft + 三个回调,搬出去不影响任何状态机。
 *
 * 口径:密码与私钥正文只存本机浏览器,不上云端;「私钥路径」才是跨设备一键连的推荐项。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Server, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RemoteAuthMethod, RemoteHost } from './remote-hosts'
import { Button, TapTarget, Textarea } from '@ihui/ui-react'

export const INPUT_CLS =
  'h-9 w-full rounded-md border border-stroke-default bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-stroke-focus focus:outline-none'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-[weight:inherit] text-label text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

interface Props {
  draft: RemoteHost
  busy: boolean
  loading: boolean
  errorText: string | null
  onPatch: (p: Partial<RemoteHost>) => void
  onSubmit: (e: React.FormEvent) => void
  onClose: () => void
}

export function RemoteHostForm({
  draft,
  busy,
  loading,
  errorText,
  onPatch,
  onSubmit,
  onClose,
}: Props) {
  const t = useTranslations('remote')
  // 打开表单就把光标放到「主机」栏 —— 项目禁 autoFocus 属性,这里用 ref 主动聚焦
  const hostRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    hostRef.current?.focus()
  }, [])

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-[580px] flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-body font-medium text-foreground">
          <Server className="h-4 w-4 text-muted-foreground" />
          {t('newSsh')}
        </div>
        <TapTarget
          type="button"
          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={onClose}
          aria-label={t('close')}
        >
          <X className="h-4 w-4" />
        </TapTarget>
      </div>

      <Field label={t('fieldName')}>
        <input
          className={INPUT_CLS}
          value={draft.name}
          onChange={(e) => onPatch({ name: e.target.value })}
          placeholder={t('placeholderName')}
        />
      </Field>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label={t('fieldHost')}>
            <input
              ref={hostRef}
              className={INPUT_CLS}
              value={draft.host}
              onChange={(e) => onPatch({ host: e.target.value })}
              placeholder={t('placeholderHost')}
            />
          </Field>
        </div>
        <div className="w-24 shrink-0">
          <Field label={t('fieldPort')}>
            <input
              className={INPUT_CLS}
              type="number"
              min={1}
              max={65535}
              value={draft.port}
              onChange={(e) => onPatch({ port: Number(e.target.value) || 22 })}
            />
          </Field>
        </div>
      </div>

      <Field label={t('fieldUsername')}>
        <input
          className={INPUT_CLS}
          value={draft.username}
          onChange={(e) => onPatch({ username: e.target.value })}
          placeholder="Administrator"
        />
      </Field>

      {/* 远端系统:决定连上后是否自动切 UTF-8 代码页(治中文 cmd 乱码) */}
      <div className="flex gap-1 rounded-lg bg-muted/40 p-1">
        {(
          [
            ['windows', t('osWindows')],
            ['linux', t('osLinux')],
          ] as const
        ).map(([v, label]) => (
          <TapTarget
            key={v}
            type="button"
            onClick={() => onPatch({ os: v })}
            className={cn(
              'font-[weight:inherit] flex-1 rounded-md px-3 py-1.5 text-label transition-colors',
              (draft.os ?? 'windows') === v
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </TapTarget>
        ))}
      </div>

      <div className="flex gap-1 rounded-lg bg-muted/40 p-1">
        {(
          [
            ['keyPath', t('authKeyPath')],
            ['password', t('authPassword')],
            ['privateKey', t('authPrivateKey')],
          ] as const
        ).map(([m, label]) => (
          <TapTarget
            key={m}
            type="button"
            onClick={() => onPatch({ authMethod: m as RemoteAuthMethod })}
            className={cn(
              'font-[weight:inherit] flex-1 rounded-md px-3 py-1.5 text-label transition-colors',
              draft.authMethod === m
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </TapTarget>
        ))}
      </div>

      {draft.authMethod === 'keyPath' ? (
        <Field label={t('fieldKeyPath')}>
          <input
            className={INPUT_CLS}
            value={draft.privateKeyPath ?? ''}
            onChange={(e) => onPatch({ privateKeyPath: e.target.value })}
            placeholder="C:\Users\Administrator\.ssh\ihui_ssh"
          />
        </Field>
      ) : draft.authMethod === 'password' ? (
        <Field label={t('fieldPassword')}>
          <input
            className={INPUT_CLS}
            type="password"
            value={draft.password ?? ''}
            onChange={(e) => onPatch({ password: e.target.value })}
            placeholder={t('placeholderPassword')}
          />
        </Field>
      ) : (
        <>
          <Field label={t('fieldPrivateKey')}>
            <Textarea
              className="font-[weight:inherit] min-h-[96px] w-full resize-y rounded-md border border-stroke-default bg-background p-2 font-mono text-label text-foreground placeholder:text-muted-foreground focus:border-stroke-focus focus:outline-none"
              value={draft.privateKey ?? ''}
              onChange={(e) => onPatch({ privateKey: e.target.value })}
              placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
            />
          </Field>
          <Field label={t('fieldPassphrase')}>
            <input
              className={INPUT_CLS}
              type="password"
              value={draft.passphrase ?? ''}
              onChange={(e) => onPatch({ passphrase: e.target.value })}
            />
          </Field>
        </>
      )}

      <Field label={t('fieldNote')}>
        <input
          className={INPUT_CLS}
          value={draft.note ?? ''}
          onChange={(e) => onPatch({ note: e.target.value })}
          placeholder={t('placeholderNote')}
        />
      </Field>

      {errorText && (
        <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive">
          {errorText}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button
          type="submit"
          disabled={busy || loading}
          className="flex items-center gap-1.5 rounded-md bg-cta px-3.5 py-2 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy || loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {t('saveAndConnect')}
        </Button>
        <TapTarget
          type="button"
          onClick={onClose}
          className="font-[weight:inherit] rounded-md px-3 py-2 text-label text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {t('cancel')}
        </TapTarget>
      </div>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
