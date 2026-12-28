// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw, Workflow } from 'lucide-react'

import { fetchWechatAccounts, fetchWechatCapabilities } from '@ihui/api-client'
import type { WechatAccountView, WechatBackendCapability } from '@ihui/types'
import { Badge } from '@/components/data'
import { Loading, Button } from '@ihui/ui-react'
import { useAuthStore } from '@/stores/auth'

import { PlatformIcon } from './platform-icon'

type AccountStatus = WechatAccountView['status']

const STATUS_VARIANT: Record<AccountStatus, 'success' | 'warning' | 'default' | 'danger'> = {
  online: 'success',
  connecting: 'warning',
  awaiting_scan: 'warning',
  expired: 'danger',
  error: 'danger',
  disconnected: 'default',
}

const STATUS_LABEL_KEY: Record<AccountStatus, string> = {
  online: 'wechatHubStatusOnline',
  connecting: 'wechatHubStatusConnecting',
  awaiting_scan: 'wechatHubStatusAwaitingScan',
  expired: 'wechatHubStatusExpired',
  error: 'wechatHubStatusError',
  disconnected: 'wechatHubStatusDisconnected',
}

/** 账号是否已接入 AI 总管（metadata.master.enabled === true，2026-12-20 立）。 */
function isMasterEnabled(metadata: Record<string, unknown>): boolean {
  const master = metadata.master
  return (
    typeof master === 'object' &&
    master !== null &&
    !Array.isArray(master) &&
    (master as Record<string, unknown>).enabled === true
  )
}

/**
 * 微信自动化(微信智联 wechat-hub)入口卡片。
 *
 * 微信自动化是完整独立系统(扫码登录/会话/联系人/群/朋友圈/自动回复/AI 分析/审计),
 * 已有专属管理台 /admin/wechat-hub。这里不重复造功能，只在连接器页提供:
 * - 复用 api-client 的 fetchWechatAccounts/fetchWechatCapabilities 展示真实账号与后端能力
 * - 一键跳转到完整配置台
 * 让用户能从「连接器」统一入口发现微信自动化能力。
 */
export function WechatHubSection() {
  const t = useTranslations('connectors')
  const tRef = useRef(t)
  tRef.current = t
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const [accounts, setAccounts] = useState<WechatAccountView[]>([])
  const [backends, setBackends] = useState<WechatBackendCapability[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [acc, caps] = await Promise.all([fetchWechatAccounts(), fetchWechatCapabilities()])
      setAccounts(acc)
      setBackends(caps)
    } catch {
      setError(tRef.current('wechatHubLoadFailed'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const backendLabels = new Map(backends.map((b) => [b.backend, b.label]))

  return (
    <section className="space-y-2.5 rounded-lg bg-card p-4">
      <div className="flex items-start gap-2">
        <PlatformIcon type="wechat" size={18} className="mt-0.5" />
        <div className="flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="section-title-sm">{t('wechatHubTitle')}</p>
          </div>
          <p className="text-label text-muted-foreground">{t('wechatHubHint')}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => void refresh()}
          aria-label={t('refresh')}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          {t('wechatHubLoading')}
        </div>
      ) : error ? (
        <p className="py-2 text-label text-destructive">{error}</p>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {backends.map((b) => (
              <Badge key={b.backend} variant="default">
                {b.label}
              </Badge>
            ))}
          </div>
          {accounts.length === 0 ? (
            <p className="py-1 text-label text-muted-foreground">{t('wechatHubEmpty')}</p>
          ) : (
            <ul className="space-y-1.5">
              {accounts.slice(0, 5).map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-2 rounded-md bg-muted/20 px-3 py-1.5"
                >
                  <Workflow className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-label font-medium">{a.label}</p>
                    <p className="break-words text-size-caption text-muted-foreground">
                      {backendLabels.get(a.backend) ?? a.label}
                    </p>
                  </div>
                  {isMasterEnabled(a.metadata) ? <Badge variant="success">AI 总管</Badge> : null}
                  <Badge variant={STATUS_VARIANT[a.status] ?? 'default'}>
                    {t(STATUS_LABEL_KEY[a.status] ?? 'wechatHubStatusDisconnected')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <p className="text-size-caption text-muted-foreground">{t('wechatHubNote')}</p>
        {isAdmin ? (
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/wechat-hub">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              {t('wechatHubConfigure')}
            </Link>
          </Button>
        ) : null}
      </div>
    </section>
  )
}
