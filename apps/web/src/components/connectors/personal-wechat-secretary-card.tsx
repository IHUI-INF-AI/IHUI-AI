// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Bot, Check, ClipboardCopy, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import {
  createPersonalWechatBinding,
  fetchPersonalWechatSecretary,
  getBaseUrl,
  revokePersonalWechatBinding,
} from '@ihui/api-client'
import type { PersonalWechatSecretaryStatus } from '@ihui/types'
import { Badge } from '@/components/data'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Loading, Button, Input, Label } from '@ihui/ui-react'
import { PlatformIcon } from './platform-icon'

function formatHelperTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * 个人微信秘书自助开通卡片（连接器页，2026-12-21 立）。
 *
 * 流程：生成一次性绑定码 → 在已登录个人微信的 Windows 电脑运行只读小助手 →
 * 小助手每 10 分钟上传当天摘要（转账统计 + 群聊候选）→ 平台按汇报设置时间用微信总管推送。
 * 这里只负责开通/撤销/展示状态，推送开关与时间由下方共享的「总管汇报设置」卡片维护。
 */
export function PersonalWechatSecretaryCard() {
  const t = useTranslations('wechatSecretary')
  const [status, setStatus] = useState<PersonalWechatSecretaryStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState<'generate' | 'revoke' | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const next = await fetchPersonalWechatSecretary()
      setStatus(next)
      setOwnerName((prev) => prev || next.ownerName || '')
    } catch (e) {
      setError(e instanceof Error ? toUserFriendlyMessage(e) : t('fetchFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // 小助手每 90 秒上报一次心跳；卡片每 30 秒静默刷新，让在线/离线与版本状态及时更新。
  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetchPersonalWechatSecretary()
        .then((next) => setStatus(next))
        .catch(() => {})
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const apiBase = useMemo(() => {
    const configured = getBaseUrl().replace(/\/$/, '')
    if (configured) return configured
    if (typeof window !== 'undefined') return window.location.origin
    return 'https://www.aizhs.top'
  }, [])

  const installUrl = `${apiBase}/api/wechat-hub/personal-secretary/helper/install.ps1?api=${encodeURIComponent(apiBase)}`
  const installCommand = useMemo(() => {
    if (!token) return ''
    const safeUrl = installUrl.replace(/'/g, "''")
    const safeToken = token.replace(/'/g, "''")
    const safeOwner = ownerName.trim().replace(/'/g, "''")
    const ownerArg = safeOwner ? ` -OwnerName '${safeOwner}'` : ''
    return `$s = Join-Path $env:TEMP 'ihui-pw-install.ps1'; Invoke-WebRequest -UseBasicParsing -Uri '${safeUrl}' -OutFile $s; & $s -Token '${safeToken}'${ownerArg}`
  }, [installUrl, token, ownerName])

  const handleGenerate = async () => {
    setBusy('generate')
    try {
      const next = await createPersonalWechatBinding(ownerName.trim() || undefined)
      const { token: issued, ...rest } = next
      setStatus(rest)
      setToken(issued)
      setCopied(false)
      toast.success(t('generated'))
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('generateFailed'))
    } finally {
      setBusy(null)
    }
  }

  const handleCopy = async () => {
    if (!installCommand) return
    try {
      await navigator.clipboard.writeText(installCommand)
      setCopied(true)
      toast.success(t('copied'))
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  const handleRevoke = async () => {
    setBusy('revoke')
    try {
      const next = await revokePersonalWechatBinding()
      setStatus(next)
      setToken('')
      setConfirmRevoke(false)
      toast.success(t('revokeSuccess'))
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('revokeFailed'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      className="space-y-3 rounded-lg bg-card p-4"
      data-testid="personal-wechat-secretary-card"
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
          <PlatformIcon type="wechat" size={18} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="section-title-sm">{t('title')}</p>
            {status ? (
              <>
                <Badge variant={status.bound ? 'success' : 'default'}>
                  {status.bound ? t('badgeBound') : t('badgeUnbound')}
                </Badge>
                {status.bound && status.helperOnline !== undefined ? (
                  <Badge variant={status.helperOnline ? 'success' : 'warning'}>
                    {status.helperOnline ? t('helperOnline') : t('helperOffline')}
                  </Badge>
                ) : null}
              </>
            ) : null}
          </div>
          <p className="text-label text-muted-foreground">{t('desc')}</p>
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
          {t('loading')}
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
          {status?.bound ? (
            <div className="space-y-2 rounded-md bg-muted/30 px-3 py-2 text-label">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {t('tokenPreview', { preview: status.tokenPreview ?? '' })}
                </span>
                <span className="text-muted-foreground">
                  {t('pushTime', { time: status.pushTime })}
                </span>
                <span className="text-muted-foreground">
                  {t('lastUpload', { date: status.lastUploadDate ?? t('neverUploaded') })}
                </span>
                {status.reportDates.length > 0 ? (
                  <span className="text-muted-foreground">
                    {t('reportDays', { count: status.reportCount })}
                  </span>
                ) : null}
              </div>
              {status.helperOnline !== undefined ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-size-caption text-muted-foreground">
                  <span
                    className={
                      status.helperOnline
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }
                  >
                    {status.helperOnline ? t('helperOnline') : t('helperOfflineLong')}
                    {status.helperSeenAt
                      ? ` · ${t('lastHeartbeat', { time: formatHelperTime(status.helperSeenAt) })}`
                      : ''}
                  </span>
                  {status.helperVersion ? (
                    <span>
                      {t('version', { version: status.helperVersion })}
                      {status.helperOutdated
                        ? t('versionOutdated', { latest: status.helperLatestVersion ?? '' })
                        : t('versionLatest')}
                    </span>
                  ) : (
                    <span>{t('noVersion')}</span>
                  )}
                  {status.helperHost ? <span>{t('host', { host: status.helperHost })}</span> : null}
                  {status.helperLastKeepaliveAt ? (
                    <span>
                      {t('keepalive', {
                        status: status.helperLastKeepaliveOk ? t('success') : t('failed'),
                      })}
                      {status.helperLastKeepaliveError
                        ? `（${status.helperLastKeepaliveError}）`
                        : ''}
                      {' · '}
                      {formatHelperTime(status.helperLastKeepaliveAt)}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {status.helperLastError ? (
                <p className="text-size-caption text-destructive">
                  {t('lastError', {
                    time: status.helperLastErrorAt
                      ? `（${formatHelperTime(status.helperLastErrorAt)}）`
                      : '',
                    error: status.helperLastError,
                  })}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
              {t('noBinding')}
            </p>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[200px] flex-1 space-y-1">
              <Label
                htmlFor="personal-wechat-owner-name"
                className="text-label text-muted-foreground"
              >
                {t('ownerLabel')}
              </Label>
              <Input
                id="personal-wechat-owner-name"
                value={ownerName}
                maxLength={24}
                placeholder={t('ownerPlaceholder')}
                onChange={(event) => setOwnerName(event.target.value)}
              />
            </div>
            <Button type="button" onClick={() => void handleGenerate()} disabled={busy !== null}>
              {busy === 'generate' ? (
                <Loading iconOnly size="md" className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Bot className="mr-1.5 h-3.5 w-3.5" />
              )}
              {status?.bound ? t('regenerate') : t('generate')}
            </Button>
            {status?.bound ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmRevoke(true)}
                disabled={busy !== null}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {t('revoke')}
              </Button>
            ) : null}
          </div>

          {token ? (
            <div className="space-y-3 rounded-lg bg-muted/30 p-3">
              <div className="flex flex-wrap items-center gap-2 text-label">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span className="font-medium">{t('onlyOnce')}</span>
              </div>
              <div className="space-y-1">
                <p className="text-label text-muted-foreground">{t('oneTimeHint')}</p>
                <code className="block break-all rounded-md bg-background/70 px-3 py-2 text-label">
                  {token}
                </code>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-label text-muted-foreground">{t('runHint')}</p>
                  <Button type="button" size="sm" onClick={() => void handleCopy()}>
                    {copied ? (
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                    ) : (
                      <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {copied ? t('copiedLabel') : t('copyCommand')}
                  </Button>
                </div>
                <pre className="whitespace-pre-wrap break-all rounded-md bg-background/70 px-3 py-2 text-label leading-relaxed">
                  {installCommand}
                </pre>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
                <li>{t('step1')}</li>
                <li>{t('step2')}</li>
                <li>{t('step3')}</li>
                <li>{t('step4')}</li>
              </ol>
            </div>
          ) : null}

          {status?.bound && status.reportDates.length > 0 ? (
            <p className="text-size-caption text-muted-foreground">
              {t('recentDates', { dates: status.reportDates.slice(0, 7).join('、') })}
            </p>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={confirmRevoke}
        title={t('revokeTitle')}
        description={t('revokeDesc')}
        confirmText={t('revokeConfirm')}
        cancelText={t('cancel')}
        variant="destructive"
        loading={busy === 'revoke'}
        onConfirm={() => void handleRevoke()}
        onCancel={() => setConfirmRevoke(false)}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
