// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 连通性提示条(四档):与 RN FloatBox、小程序 NetworkBanner 同一张脸 ——
// 覆盖层固定在顶部工作区居中(距视口顶 6px,落在顶栏空白中段)、宽度上限 80%、从顶部滑下。
// **不占文档流**:出现/消失都不推动下方页面容器(旧实现是 <main> 里的流内横条,一出现整块下移)。
//
// 材质(2026-12-14 李总叫停液态玻璃,全项目转纯色):**不透明 `--color-card` 实底**
// (暗档自动翻深)+ 同款 12px 圆角、line-container 细描边、elevation-lg 投影;
// 不再做背景模糊、不再取半透明玻璃底。差异仍落在**图标语义色**
// (断网红 / 慢网琥珀 / 未判定中性),文字统一 text-foreground,暗档由 token 自动翻转。
//
// 判据唯一真源仍是共享层 `bannerKindFor`(经 useConnectivity 透传),本组件不重判。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CircleAlert, Wifi, WifiOff } from 'lucide-react'

import { isTauri } from '@/lib/tauri-bridge'
import { useConnectivity } from '@/hooks/use-connectivity'
import { FloatingBanner } from './FloatingBanner'

/** 未确认档延迟展示宽限：短暂抖动在宽限内恢复就不弹横幅，避免误报“连不上服务器”。 */
export const UNCONFIRMED_BANNER_DELAY_MS = 8_000

/** 三档语义前景(只作用于图标):玻璃底是统一一档,差异不靠换底色。 */
const KIND_TONE = {
  offline: 'var(--color-danger)',
  slow: 'var(--color-warning-amber-text)',
  unconfirmed: 'var(--color-info-text)',
} as const

const KIND_ICON = {
  offline: WifiOff,
  slow: Wifi,
  unconfirmed: CircleAlert,
} as const

const KIND_KEY = {
  offline: 'deviceOffline',
  slow: 'slow',
} as const

export function ConnectivityBanner() {
  const t = useTranslations('connectivity')
  const { banner, reason } = useConnectivity()
  const [unconfirmedReady, setUnconfirmedReady] = React.useState(false)

  React.useEffect(() => {
    if (banner !== 'unconfirmed') {
      setUnconfirmedReady(false)
      return
    }
    const timer = window.setTimeout(
      () => setUnconfirmedReady(true),
      UNCONFIRMED_BANNER_DELAY_MS,
    )
    return () => window.clearTimeout(timer)
  }, [banner])

  if (banner === 'none') return null
  if (banner === 'unconfirmed' && !unconfirmedReady) return null

  const Icon = KIND_ICON[banner]
  // 未确认档分两句:目标不可达("连不上服务器,您的网络正常")≠ 尺子跑不动("无法确认状态")
  const messageKey =
    banner === 'unconfirmed'
      ? reason === 'probe-target-unreachable'
        ? 'serverUnreachable'
        : 'probeUnavailable'
      : KIND_KEY[banner]

  return (
    <FloatingBanner
      role="status"
      aria-live="polite"
      data-testid="connectivity-banner"
      data-kind={banner}
    >
      <Icon
        className="h-[18px] w-[18px] shrink-0"
        style={{ color: KIND_TONE[banner] }}
        aria-hidden
      />
      <span className="flex-1">
        {t(messageKey)}
        {banner === 'offline' && isTauri() && (
          <span className="ml-1 opacity-80">{t('hostLocalAvailable')}</span>
        )}
      </span>
    </FloatingBanner>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
