// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像 packages/app/src/features/agreement/AgreementScreen.tsx
import { useCallback, useEffect, useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { getCurrentAgreement, type AgreementType } from '@ihui/api-client'
import {
  agreementTitleKey,
  normalizeAgreementType,
  type AgreementContentView,
} from '@ihui/rn-app'
import { AgreementScreen as SharedAgreementScreen } from '@ihui/rn-app/features/agreement/AgreementScreen'

import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { useI18n } from '@/i18n'

/**
 * 小程序承载「对齐 Shared AgreementScreen」的唯一按类型协议页。
 *
 * 协议统一页（用户协议 / 隐私政策 / 免责声明 / 服务条款）。
 *
 * 原小程序端有两张手写硬编码静态页 protocol.tsx / privacy.tsx，既与后台
 * `/api/agreements/current` 当前生效版本脱节，又与 Web `/agreement/[type]`、RN
 * `AgreementByType` 形成三份重复实现。现统一为同一套按类型取数 + 共享协议屏渲染：
 * 路由 `/pkg-about/about/agreement/index?type=user-agreement|privacy-policy|…`。
 */
export default function AgreementPage({ fixedType }: { fixedType?: string } = {}) {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const router = useRouter()
  const rawType = fixedType ?? (router.params?.type as string | undefined) ?? 'user-agreement'
  const apiType = normalizeAgreementType(rawType)

  const [agreement, setAgreement] = useState<AgreementContentView | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getCurrentAgreement(apiType as AgreementType)
      if (res.success && res.data) {
        setAgreement({
          title: res.data.title,
          content: res.data.content,
          version: res.data.version ?? null,
          effectiveDate: (res.data.effectiveDate as string | null | undefined) ?? null,
        })
      } else {
        setAgreement(null)
      }
    } catch {
      setAgreement(null)
    } finally {
      setLoading(false)
    }
  }, [apiType])

  useEffect(() => {
    void load()
  }, [load])

  const pageTitle = t(agreementTitleKey(apiType))
  useDidShow(() => {
    Taro.setNavigationBarTitle({ title: pageTitle })
  })

  return (
    <ThemeRoot>
      <SharedAgreementScreen
        t={t as never}
        agreement={agreement}
        loading={loading}
        fallbackTitle={pageTitle}
        onBack={() => Taro.navigateBack()}
        colorScheme={resolvedTheme}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
