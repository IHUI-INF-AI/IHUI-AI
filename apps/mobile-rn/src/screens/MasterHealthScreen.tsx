// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
 /**
 * AI 总管 ·「全员体检」(mobile-rn 宿主,2026-12-16 立)。
 *
 * 屏体在 `@ihui/rn-app`（与小程序同一份），本文件只做宿主该做的事：
 * 走与 Web 同一条接口 `/api/agent-registry/runs/health?days=7` 取体检结果，
 * 收窄成 `MasterHealthPayload` 交给共享屏。形状不对就按「读不到」显示，不画 0。
 */
import { useCallback, useState } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'

import { fetchApi } from '@ihui/api-client'
import {
  MasterHealthScreen as SharedMasterHealthScreen,
  parseMasterHealthPayload,
  type MasterHealthPayload,
} from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'

export function MasterHealthScreen() {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [data, setData] = useState<MasterHealthPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<unknown>(`${WEB_BASE_URL}/api/agent-registry/runs/health`, {
        params: { days: 7 },
      })
      if (!res.success) throw new Error('load-failed')
      const parsed = parseMasterHealthPayload(res.data)
      if (!parsed) throw new Error('load-failed')
      setData(parsed)
    } catch {
      setError('load-failed')
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  return (
    <SharedMasterHealthScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      data={data}
      loading={loading}
      error={error}
      onRefresh={() => void load()}
      onBack={() => navigation.goBack()}
      testID="master-health-screen"
    />
  )
}

export default MasterHealthScreen