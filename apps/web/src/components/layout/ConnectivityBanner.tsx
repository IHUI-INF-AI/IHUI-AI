// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 连通性提示条(四档):与 RN FloatBox、小程序 NetworkBanner 同一张脸 ——
// 覆盖层固定在顶部居中(80px)、宽度上限 80%、从顶部滑下。
// **不占文档流**:出现/消失都不推动下方页面容器(旧实现是 <main> 里的流内横条,一出现整块下移)。
//
// 材质(2026-12-06 用户二次定档):**与顶部标签栏同一套液态玻璃** —— 取 tokens 的
// `--color-glass-bg`(亮 0.6 白 / 暗 0.6 深灰)+ 24px 背景模糊(小程序顶栏/底栏同档
// `TAB_BAR_GLASS_BLUR_PX`)+ 同款 12px 圆角、stroke-default 细描边、elevation-lg 投影。
// 半透明玻璃底上原来的「语义实底 + 白字」不可读,故差异改落在**图标语义色**
// (断网红 / 慢网琥珀 / 未判定中性),文字统一 text-foreground,暗档由 token 自动翻转。
//
// 判据唯一真源仍是共享层 `bannerKindFor`(经 useConnectivity 透传),本组件不重判。

import { useTranslations } from 'next-intl'
import { CircleAlert, Wifi, WifiOff } from 'lucide-react'

import { isTauri } from '@/lib/tauri-bridge'
import { useConnectivity } from '@/hooks/use-connectivity'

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

  if (banner === 'none') return null

  const Icon = KIND_ICON[banner]
  // 未确认档分两句:目标不可达("连不上服务器,您的网络正常")≠ 尺子跑不动("无法确认状态")
  const messageKey =
    banner === 'unconfirmed'
      ? reason === 'probe-target-unreachable'
        ? 'serverUnreachable'
        : 'probeUnavailable'
      : KIND_KEY[banner]

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[9999] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        data-testid="connectivity-banner"
        data-kind={banner}
        className="animate-error-slide-down flex max-w-[80%] items-center gap-2 rounded-xl border border-stroke-default px-4 py-2.5 text-body text-foreground shadow-elevation-lg backdrop-blur-xl"
        style={{ backgroundColor: 'var(--color-glass-bg)' }}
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
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
