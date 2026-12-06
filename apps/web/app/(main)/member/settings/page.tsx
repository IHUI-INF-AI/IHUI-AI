// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { MemberSettingsScreen, type MemberPrefs } from '@ihui/rn-app/pilot'

const NOTIF_DEFAULT: MemberPrefs = {
  orderUpdates: true,
  promotions: false,
  points: true,
  newsletter: false,
}
const PRIVACY_DEFAULT: MemberPrefs = {
  showProfile: true,
  showActivity: false,
  allowInvites: true,
}

/** 偏好值在库里是字符串('1'/'true'),这里统一折成布尔 */
const toBool = (v: unknown): boolean => v === true || v === '1' || v === 'true'

function foldPrefs(
  raw: Record<string, string | null> | undefined,
  fallback: MemberPrefs,
): MemberPrefs {
  const out: MemberPrefs = { ...fallback }
  for (const k of Object.keys(fallback)) {
    if (raw && k in raw) out[k] = toBool(raw[k])
  }
  return out
}

/**
 * 会员偏好设置承载器(通知 / 隐私两组开关)。
 *
 * 契约取后端权威腿(`apps/api/src/routes/user/settings-routes.ts`):
 * GET `/api/settings/{notifications,privacy}` 回 `{ settings: Record<string, string|null> }`,
 * PUT 同路径收**裸对象**并按单键 upsert。旧页读写的 `/api/member/settings` 与本形状
 * 不符(开关读不到真值、保存也不落库),本页借此一并纠正。
 *
 * 屏是"切换即保存"模式(无保存按钮),saving 由 mutation 驱动。
 */
export default function MemberSettingsPage() {
  const router = useRouter()
  const t = useTranslations()
  const { resolvedTheme } = useTheme()
  const { allow } = useAuthGate()
  const qc = useQueryClient()

  const notifQ = useQuery({
    queryKey: ['settings', 'notifications'],
    queryFn: () =>
      apiOrThrow<{ settings: Record<string, string | null> }>('/api/settings/notifications'),
    enabled: allow,
    retry: false,
  })
  const privacyQ = useQuery({
    queryKey: ['settings', 'privacy'],
    queryFn: () => apiOrThrow<{ settings: Record<string, string | null> }>('/api/settings/privacy'),
    enabled: allow,
    retry: false,
  })

  const [notifications, setNotifications] = React.useState<MemberPrefs>(NOTIF_DEFAULT)
  const [privacy, setPrivacy] = React.useState<MemberPrefs>(PRIVACY_DEFAULT)

  React.useEffect(() => {
    if (notifQ.data) setNotifications(foldPrefs(notifQ.data.settings, NOTIF_DEFAULT))
  }, [notifQ.data])
  React.useEffect(() => {
    if (privacyQ.data) setPrivacy(foldPrefs(privacyQ.data.settings, PRIVACY_DEFAULT))
  }, [privacyQ.data])

  const saveMut = useMutation({
    mutationFn: (args: { group: 'notifications' | 'privacy'; key: string; value: boolean }) =>
      apiOrThrow<{ success: boolean }>(`/api/settings/${args.group}`, {
        method: 'PUT',
        body: JSON.stringify({ [args.key]: args.value }),
      }),
    onSuccess: (_d, args) => {
      void qc.invalidateQueries({ queryKey: ['settings', args.group] })
    },
    onError: (_e, args) => {
      // 落败回滚本地开关,避免界面显示与库内相反
      if (args.group === 'notifications') {
        setNotifications((p) => ({ ...p, [args.key]: !args.value }))
      } else {
        setPrivacy((p) => ({ ...p, [args.key]: !args.value }))
      }
    },
  })

  const onToggle = React.useCallback(
    (group: 'notifications' | 'privacy', key: string, value: boolean) => {
      if (group === 'notifications') setNotifications((p) => ({ ...p, [key]: value }))
      else setPrivacy((p) => ({ ...p, [key]: value }))
      saveMut.mutate({ group, key, value })
    },
    [saveMut],
  )

  const err = notifQ.error ?? privacyQ.error

  return (
    <MemberSettingsScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      notifications={notifications}
      privacy={privacy}
      loading={allow && (notifQ.isLoading || privacyQ.isLoading)}
      saving={saveMut.isPending}
      error={err ? (err as Error).message : ''}
      onToggle={onToggle}
      onRetry={() => {
        void notifQ.refetch()
        void privacyQ.refetch()
      }}
      onBack={() => router.back()}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
