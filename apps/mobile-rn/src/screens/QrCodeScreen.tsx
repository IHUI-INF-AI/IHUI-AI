// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'
import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { SvgXml } from 'react-native-svg'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { QrCodeScreen as SharedQrCodeScreen, type QrCodeItem } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useHostPorts } from '../host/use-host-ports'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { copyText } from '../lib/clipboard-copy'
import { SITE_ORIGIN } from '@ihui/shared'
import { useShare } from '../share/share-service'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function QrCodeScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const { onToast } = useHostPorts()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  const [info, setInfo] = useState<QrCodeItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { reloadKey, reload } = useReloadKey()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const resp = await fetchApi<QrCodeItem>('/user/qr-code')
        if (cancelled) return
        if (!resp.success) {
          // 透出后端 message,而非一律「加载失败」。
          setError(resp.error || t('qrCode.loadFailed'))
          return
        }
        setInfo(resp.data ?? null)
      } catch {
        if (!cancelled) setError(t('qrCode.loadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [t, reloadKey])

  const onShare = async () => {
    if (!info) return
    const url = /^https?:\/\//i.test(info.url)
      ? info.url
      : `${SITE_ORIGIN}${info.url.startsWith('/') ? '' : '/'}${info.url}`
    await share({ title: t('qrCode.share'), url })
  }

  const onCopyCode = () => {
    if (!info) return
    if (copyText(info.inviteCode)) onToast(t('qrCode.codeCopied'))
    else onToast(t('qrCode.copyFailed'))
  }

  return (
    <SharedQrCodeScreen
      t={t}
      info={info}
      loading={loading}
      error={error}
      onShare={onShare}
      onCopyCode={onCopyCode}
      onBack={() => navigation.goBack()}
      onRetry={reload}
      codeLabel={t('qrCode.inviteCode')}
      colorScheme={resolvedTheme}
      renderQrSvg={(xml) => <SvgXml xml={xml} style={{ width: rnSpacing['2xs'] * 88, height: rnSpacing['2xs'] * 88}} />}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
