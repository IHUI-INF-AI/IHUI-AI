// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端连通性浮层(2026-12-06 立)—— 与 RN FloatBox、Web ConnectivityBanner 同一张脸。
 *
 * 形态:覆盖层固定在页面顶部(原生导航栏下沿再留 8px)居中、宽度上限 80%、
 * 内衬 16/10、图标 18px、从上方滑入 250ms。
 * **不占文档流**:出现/消失都不推动页面内容(旧实现是微信原生 toast,2 秒消失且无慢网档)。
 *
 * 材质(2026-12-06 用户二次定档):**与顶部标签栏同一套液态玻璃** —— 玻璃底/描边/圆角/模糊/投影
 * 全部取自 `constants/glass-bar-surface.ts` 的 `glassChipSurface`(它从 `glassBarSurface` 派生,
 * 顶栏底栏共用同一枚面)。浮层不再吃 toast 实底,端内不出现第二套玻璃字面量。
 * 三档差异改落在**图标语义色**上:断网红、慢网琥珀、未判定中性;文字统一主文字色(玻璃上半透明底
 * 上,白字不可读)。暗档自动跟随 `getRnTokens(resolved)`。
 *
 * 判据与排期全在 `@/lib/network-status`(它再转发给 `@ihui/shared/utils/connectivity`
 * 的唯一真源),本组件只负责呈现。
 */
import { Text, View } from '@tarojs/components'
import { useEffect, useState, type CSSProperties } from 'react'
import { getRnTokens, rnRadius, TARO_RPX_PER_PX } from '@ihui/design-tokens'
import {
  FLOAT_BOX_FONT_SIZE_PX,
  FLOAT_BOX_ICON_SIZE_PX,
  FLOAT_BOX_TEXT_LINE_HEIGHT_PX,
} from '@ihui/shared/ui/float-box-spec'

import { glassChipSurface, type GlassBarTheme } from '@/constants/glass-bar-surface'
import LineIcon from '@/components/LineIcon'
import { useI18n } from '@/i18n'
import { useAppTheme } from '@/lib/theme'
import { getNetworkStatus, subscribeNetworkStatus } from '@/lib/network-status'
import { rpx } from '@/utils/rpx'
import type { ConnectivityBannerKind } from '@ihui/shared/utils/connectivity'

const SLIDE_MS = 250
const unit = (px: number) => rpx(px * TARO_RPX_PER_PX)

/** 三档语义前景(图标色):玻璃底是统一一档,差异只在图标与文案。 */
export function networkBannerTone(resolved: GlassBarTheme, banner: ConnectivityBannerKind): string {
  const tk = getRnTokens(resolved)
  if (banner === 'offline') return tk.danger.DEFAULT
  if (banner === 'slow') return tk.warning.amberText
  return tk.text.secondary
}

const KIND_ICON = {
  offline: 'wifi-off',
  slow: 'wifi',
  unconfirmed: 'circle-help',
} as const

export const NETWORK_BANNER_HOST_STYLE: CSSProperties = {
  position: 'fixed',
  top: unit(8),
  left: 0,
  right: 0,
  zIndex: 9999,
  display: 'flex',
  flexDirection: 'row',
  justifyContent: 'center',
  paddingLeft: unit(16),
  paddingRight: unit(16),
  pointerEvents: 'none',
}

export function networkBannerPillStyle(resolved: GlassBarTheme, entered: boolean): CSSProperties {
  const tk = getRnTokens(resolved)
  return {
    // 玻璃面(顶栏/底栏同一枚):底 + 描边 + 圆角 + 模糊 + 投影,此处只叠几何与进场
    ...glassChipSurface(resolved),
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: unit(8),
    maxWidth: '80%',
    paddingTop: unit(10),
    paddingBottom: unit(10),
    paddingLeft: unit(16),
    paddingRight: unit(16),
    borderRadius: unit(rnRadius.xl),
    color: tk.text.primary,
    transform: entered ? 'translateY(0)' : 'translateY(-110%)',
    opacity: entered ? 1 : 0,
    transition: `transform ${SLIDE_MS}ms ease, opacity ${SLIDE_MS}ms ease`,
    pointerEvents: 'none',
  }
}

const TEXT_STYLE: CSSProperties = {
  // 字号走 rpx() 换算,不用 taroType 的 '28rpx' 字面量:inline style 里的 rpx 在 H5 不生效
  // (utils/rpx 头注的既发事故),weapp 原生端仍按 rpx 输出,两端视觉同档。
  fontSize: unit(FLOAT_BOX_FONT_SIZE_PX),
  lineHeight: unit(FLOAT_BOX_TEXT_LINE_HEIGHT_PX),
}

export default function NetworkBanner() {
  const { t } = useI18n()
  const { resolved } = useAppTheme()
  const [state, setState] = useState(getNetworkStatus())
  const [entered, setEntered] = useState(false)

  useEffect(() => subscribeNetworkStatus(() => setState(getNetworkStatus())), [])

  const visible = state.banner !== 'none'

  // 每次从无到有都重播入场(与 RN 的滑入一致);退场直接卸载,不拦内容
  useEffect(() => {
    if (!visible) {
      setEntered(false)
      return undefined
    }
    const id = setTimeout(() => setEntered(true), 16)
    return () => clearTimeout(id)
  }, [visible])

  if (!visible) return null

  const messageKey =
    state.banner === 'unconfirmed'
      ? state.reason === 'probe-target-unreachable'
        ? 'network.serverUnreachable'
        : 'network.probeUnavailable'
      : state.banner === 'offline'
        ? 'network.offline'
        : 'network.slow'

  return (
    <View style={NETWORK_BANNER_HOST_STYLE} data-kind={state.banner}>
      <View style={networkBannerPillStyle(resolved, entered)}>
        <LineIcon
          name={KIND_ICON[state.banner]}
          size={FLOAT_BOX_ICON_SIZE_PX * TARO_RPX_PER_PX}
          color={networkBannerTone(resolved, state.banner)}
        />
        <Text style={{ ...TEXT_STYLE, color: getRnTokens(resolved).text.primary }}>
          {t(messageKey)}
        </Text>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
