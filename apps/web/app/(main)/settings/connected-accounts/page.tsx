// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import type { ConnectedAccountBinding } from '@ihui/rn-app/pilot'
import { ConnectedAccountsScreen } from '@ihui/rn-app/pilot'

import { AuthGatePrompt } from '@/components/common'
import { ConfirmDialog } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { fetchApi } from '@/lib/api'

/**
 * 已连接账号(web 承载器):渲染体复用 ConnectedAccountsScreen。
 * 本文件只做:GET /auth/bindings 取数、DELETE 解绑 mutation、三平台 OAuth 跳转、
 * 解绑二次确认弹窗、Toast、登录态门。
 * 共享屏 2026-12-06 补 labels / platformLabelOf 覆盖槽后,Web 词条(settings.connectedAccounts*)
 * 与移动端词条(connectedAccounts.*)各按自己那套注入,屏内不再硬取某一套。
 */

interface Binding {
  id: string
  platform: string
  platformUserId?: string
  // 契约:GET /auth/bindings 返回 userThirdPartyAccounts 原生行,时间字段为 createdAt(非 boundAt)
  createdAt: string
}

const PLATFORMS = [
  { key: 'wechat', label: '微信' },
  { key: 'github', label: 'GitHub' },
  { key: 'google', label: 'Google' },
] as const

export default function ConnectedAccountsPage() {
  const t = useTranslations('settings')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()
  const [confirmId, setConfirmId] = React.useState<string | null>(null)

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['settings', 'connected-accounts'],
    enabled: allow,
    queryFn: async () => {
      const res = await fetchApi<{ items?: Binding[] }>('/auth/bindings')
      if (!res.success) throw new Error(res.error)
      // API 契约:GET /auth/bindings 返回 { items: Binding[] }(与 scope-meta 等接口一致)
      return Array.isArray(res.data?.items) ? res.data.items : []
    },
  })

  const unbindMut = useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/auth/bindings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(t('connectedAccountsUnbindSuccess'))
        void qc.invalidateQueries({ queryKey: ['settings', 'connected-accounts'] })
      } else {
        toast.error(res.error || t('connectedAccountsUnbindFail'))
      }
    },
    onError: (e: Error) => toast.error(e.message || t('connectedAccountsUnbindFail')),
  })

  const bindings: ConnectedAccountBinding[] = (data ?? []).map((b) => ({
    id: b.id,
    platform: b.platform,
    createdAtText: dateFmt.format(new Date(b.createdAt)),
  }))

  const pendingBinding = (data ?? []).find((b) => b.id === confirmId)

  const [bindingPlatform, setBindingPlatform] = React.useState<string | null>(null)

  const onBind = async (platform: string) => {
    if (bindingPlatform) return
    setBindingPlatform(platform)
    try {
      // 走「已登录绑定」专用端点拿厂商授权地址(含签名 state),不再直跳已下线的 /api/auth/:platform
      const res = await fetchApi<{ authUrl?: string }>('/auth/bindings/oauth/start', {
        method: 'POST',
        body: JSON.stringify({
          platform,
          client: 'web',
          origin: window.location.origin,
        }),
      })
      if (!res.success || !res.data?.authUrl) {
        toast.error(res.error || '绑定失败，请重试')
        setBindingPlatform(null)
        return
      }
      window.location.href = res.data.authUrl
    } catch (e) {
      toast.error((e as Error).message || '绑定失败，请重试')
      setBindingPlatform(null)
    }
  }

  const onConfirmUnbind = () => {
    if (!confirmId) return
    unbindMut.mutate(confirmId)
    setConfirmId(null)
  }

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看账号绑定" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-3">
      <ConnectedAccountsScreen
        t={tRoot}
        bindings={bindings}
        loading={isLoading}
        error={error ? (error as Error).message : null}
        unbindingId={unbindMut.isPending ? confirmId : null}
        onRefresh={() => void refetch()}
        onUnbind={(binding) => setConfirmId(binding.id)}
        onBind={onBind}
        onBack={() => router.back()}
        platformLabelOf={(platform) =>
          PLATFORMS.find((p) => p.key === platform)?.label ?? platform
        }
        labels={{
          title: t('connectedAccountsPlatform'),
          // 原页没有副标题/刷新/重试/网页绑定提示四处,传空串由共享屏「有值才渲染」跳过,不新增块
          subtitle: '',
          refresh: '',
          retry: '',
          boundAt: t('connectedAccountsBoundAt'),
          unbound: t('connectedAccountsUnbound'),
          bind: t('connectedAccountsBind'),
          unbind: t('connectedAccountsUnbind'),
          webBindHint: '',
        }}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />

      <ConfirmDialog
        open={!!confirmId}
        title={t('connectedAccountsUnbind')}
        content={
          pendingBinding
            ? t('connectedAccountsUnbindConfirm', {
                platform:
                  PLATFORMS.find((p) => p.key === pendingBinding.platform)?.label ??
                  pendingBinding.platform,
              })
            : t('connectedAccountsUnbindConfirm', { platform: '' })
        }
        confirmText={t('connectedAccountsUnbind')}
        cancelText={t('connectedAccountsCancel')}
        variant="danger"
        loading={unbindMut.isPending}
        onConfirm={onConfirmUnbind}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
