// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import {
  RealNameAuthScreen as SharedRealNameAuthScreen,
  ErrorToast,
  type RealNameAuthItem,
  type RealNameAuthStatus,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

interface RealNameAuthMyResponse {
  authStatus?: 'unverified' | 'pending' | 'approved' | 'rejected'
  realName?: string | null
  idCard?: string | null
  rejectReason?: string | null
}

const REALNAME_STATUS_MAP: Record<string, RealNameAuthStatus> = {
  unverified: 'unverified',
  pending: 'pending',
  approved: 'verified',
  rejected: 'rejected',
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function RealNameAuthScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [status, setStatus] = useState<RealNameAuthItem | null>(null)
  const [name, setName] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [toastError, setToastError] = useState('')
  const { reloadKey, reload } = useReloadKey()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    void (async () => {
      try {
        const resp = await fetchApi<RealNameAuthMyResponse>('/auth/realname/my')
        if (cancelled) return
        if (!resp.success) {
          // 透出后端 message(未登录/服务异常),而非一律「加载失败」。
          setLoadError(resp.error || t('realNameAuth.loadFailed'))
          return
        }
        const d = resp.data
        setStatus({
          status: REALNAME_STATUS_MAP[d?.authStatus ?? 'unverified'] ?? 'unverified',
          name: d?.realName ?? undefined,
          idNumber: d?.idCard ?? undefined,
          reason: d?.rejectReason ?? undefined,
        })
      } catch {
        if (!cancelled) setLoadError(t('realNameAuth.loadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [t, reloadKey])

  const onSubmit = useCallback(async () => {
    if (!name || !idNumber) {
      setError(t('realNameAuth.fieldsRequired'))
      setToastError('')
      return
    }
    setSubmitting(true)
    setError('')
    setToastError('')
    try {
      const resp = await fetchApi<unknown>('/auth/realname/submit', {
        method: 'POST',
        // 渠道由客户端如实申报，服务端只接受 pc/h5/miniapp/app 四档（旧 manual 归一为 app），核验方式只能由服务端写。
        body: JSON.stringify({ realName: name, idCard: idNumber, authSource: 'app' }),
      })
      if (!resp.success) {
        // 提交失败要说明原因(姓名与证件号不匹配/已在审核中/次数超限),否则用户只能盲改重试。
        setToastError(resp.error || t('realNameAuth.failed'))
        return
      }
      setStatus({ status: 'pending', name, idNumber })
    } catch {
      setToastError(t('realNameAuth.failed'))
    } finally {
      setSubmitting(false)
    }
  }, [name, idNumber, t])

  return (
    <>
      <ErrorToast message={toastError} />
      <SharedRealNameAuthScreen
        t={t}
        status={status}
        name={name}
        idNumber={idNumber}
        loading={loading}
        submitting={submitting}
        error={status ? error : loadError}
        onNameChange={(value) => {
          setName(value)
          if (error) setError('')
        }}
        onIdNumberChange={(value) => {
          setIdNumber(value)
          if (error) setError('')
        }}
        onSubmit={onSubmit}
        onBack={() => navigation.goBack()}
        onRetry={() => reload()}
        colorScheme={resolvedTheme}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
