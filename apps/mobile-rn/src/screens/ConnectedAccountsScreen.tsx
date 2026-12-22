// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  ConnectedAccountsScreen as SharedConnectedAccountsScreen,
  accountPlatformLabel,
  type ConnectedAccountBinding,
} from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { formatLocalDateTime } from '@ihui/shared/utils/date-utils'
import { bindConnectedAccount, type ConnectedBindPlatform } from '../lib/connected-account-bind'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 对齐 web `/settings/connected-accounts`(apps/web/app/(main)/settings/connected-accounts/page.tsx)。
 *
 * 〔门 39 六屏共享化第一批 2026-10-22〕UI 已下沉到共享层 `@ihui/rn-app` 的
 * ConnectedAccountsScreen —— 本文件只留平台侧:API 调用、解绑二次确认弹层(`appAlert`)、
 * 未绑定时的端内绑定说明、i18n/时间格式化/主题注入。
 *
 * 端点按 apps/api/src/routes/auth-extended.ts 现读:
 *  - GET    /api/auth/bindings      → { items: userThirdPartyAccounts[] }（id/platform/createdAt…）
 *  - DELETE /api/auth/bindings/:id  → { deleted: boolean }（where 带 userId 归属过滤）
 *  - POST   /api/auth/bindings/oauth/start / complete → 端内发起并完成第三方账号绑定
 *
 * 绑定入口在端内完成:系统授权页 → 回跳 ihui://oauth/callback → 绑定完成端点落库;
 * 不再把用户丢到外部网页手动操作。
 */
interface Binding {
  id: string
  platform: string
  createdAt: string
}

export default function ConnectedAccountsScreen() {
  const { t, locale } = useI18n()
  const { ready, user } = useAuth()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [bindings, setBindings] = useState<Binding[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [unbinding, setUnbinding] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user) {
      setBindings([])
      setLoadError(t('connectedAccounts.loginRequired'))
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetchApi<{ items?: Binding[] }>('/auth/bindings')
      if (!res.success) {
        setLoadError(res.error || t('connectedAccounts.loadFailed'))
        return
      }
      setBindings(Array.isArray(res.data.items) ? res.data.items : [])
    } catch {
      setLoadError(t('connectedAccounts.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t, user])

  useEffect(() => {
    if (!ready) return
    void load()
  }, [ready, load])

  /** 共享层只认 `createdAtText`(时间格式化归平台);未知平台回落原始标识由共享层处理。 */
  const items = useMemo<ConnectedAccountBinding[]>(
    () =>
      bindings.map((b) => ({
        id: b.id,
        platform: b.platform,
        createdAtText: formatLocalDateTime(b.createdAt, locale),
      })),
    [bindings, locale],
  )

  const doUnbind = useCallback(
    async (binding: ConnectedAccountBinding) => {
      setUnbinding(binding.id)
      try {
        const res = await fetchApi<{ deleted: boolean }>(
          `/auth/bindings/${encodeURIComponent(binding.id)}`,
          { method: 'DELETE' },
        )
        if (!res.success) {
          appAlert(t('common.error'), res.error || t('connectedAccounts.unbindFailed'))
          return
        }
        if (!res.data.deleted) {
          appAlert(t('common.error'), t('connectedAccounts.unbindFailed'))
          return
        }
        void load()
      } catch {
        appAlert(t('common.error'), t('connectedAccounts.unbindFailed'))
      } finally {
        setUnbinding(null)
      }
    },
    [load, t],
  )

  /** 解绑二次确认属平台能力,共享层只收 `onUnbind`;平台名走共享层同一枚取词函数。 */
  const askUnbind = useCallback(
    (binding: ConnectedAccountBinding) => {
      appAlert(
        t('connectedAccounts.unbindTitle'),
        t('connectedAccounts.unbindConfirm', {
          platform: accountPlatformLabel(t, binding.platform),
        }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('connectedAccounts.unbind'),
            style: 'destructive',
            onPress: () => {
              void doUnbind(binding)
            },
          },
        ],
      )
    },
    [doUnbind, t],
  )

  const bindInFlight = useRef(false)
  const handleBind = useCallback(
    async (platform: string) => {
      if (platform !== 'wechat' && platform !== 'github' && platform !== 'google') return
      if (bindInFlight.current) return
      bindInFlight.current = true
      try {
        const res = await bindConnectedAccount(platform as ConnectedBindPlatform)
        if (res.success) {
          appAlert(
            t('connectedAccounts.bindTitle'),
            res.alreadyBound
              ? t('connectedAccounts.bindAlready')
              : t('connectedAccounts.bindSuccess'),
          )
          void load()
        } else if (!res.cancelled) {
          appAlert(t('common.error'), res.error || t('connectedAccounts.bindFailed'))
        }
      } finally {
        bindInFlight.current = false
      }
    },
    [load, t],
  )

  return (
    <SharedConnectedAccountsScreen
      t={t}
      bindings={items}
      loading={loading}
      error={loadError}
      unbindingId={unbinding}
      onRefresh={() => void load()}
      onUnbind={askUnbind}
      onBind={(platform) => {
        void handleBind(platform)
      }}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
