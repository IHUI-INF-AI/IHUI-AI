// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BrandIcon(原生实现)
 *
 * 与 `brand-icon.web.tsx` 成对：两端都消费同一套厂商代码（`@ihui/shared/model-vendor`）
 * 与同一批 LobeHub 厂商矢量资产。原生端用 react-native-svg-transformer 直接渲染 SVG，
 * 不再用“厂商首字母”冒充 logo；未知厂商统一回退 IHUI 平台纯图标 platform.png。
 */
import { View } from 'react-native'
import { AppImage } from '@ihui/ui-native'

import { currentRnTheme } from '../theme/active-tokens'
import PlatformLogo from '../../assets/model-vendors/platform.png'

import AgnesIconLight from '../../assets/model-vendors/agnes.svg'
import AgnesIconDark from '../../assets/model-vendors/agnes-dark.svg'
import AnthropicIconLight from '../../assets/model-vendors/anthropic.svg'
import AnthropicIconDark from '../../assets/model-vendors/anthropic-dark.svg'
import CursorIconLight from '../../assets/model-vendors/cursor.svg'
import CursorIconDark from '../../assets/model-vendors/cursor-dark.svg'
import DeepseekIconLight from '../../assets/model-vendors/deepseek.svg'
import DeepseekIconDark from '../../assets/model-vendors/deepseek-dark.svg'
import DoubaoIconLight from '../../assets/model-vendors/doubao.svg'
import DoubaoIconDark from '../../assets/model-vendors/doubao-dark.svg'
import GoogleIconLight from '../../assets/model-vendors/google.svg'
import GoogleIconDark from '../../assets/model-vendors/google-dark.svg'
import GrokIconLight from '../../assets/model-vendors/grok.svg'
import GrokIconDark from '../../assets/model-vendors/grok-dark.svg'
import HuaweiIconLight from '../../assets/model-vendors/huawei.svg'
import HuaweiIconDark from '../../assets/model-vendors/huawei-dark.svg'
import HunyuanIconLight from '../../assets/model-vendors/hunyuan.svg'
import HunyuanIconDark from '../../assets/model-vendors/hunyuan-dark.svg'
import MinimaxIconLight from '../../assets/model-vendors/minimax.svg'
import MinimaxIconDark from '../../assets/model-vendors/minimax-dark.svg'
import MoonshotIconLight from '../../assets/model-vendors/moonshot.svg'
import MoonshotIconDark from '../../assets/model-vendors/moonshot-dark.svg'
import OpenaiIconLight from '../../assets/model-vendors/openai.svg'
import OpenaiIconDark from '../../assets/model-vendors/openai-dark.svg'
import QwenIconLight from '../../assets/model-vendors/qwen.svg'
import QwenIconDark from '../../assets/model-vendors/qwen-dark.svg'
import SensenovaIconLight from '../../assets/model-vendors/sensenova.svg'
import SensenovaIconDark from '../../assets/model-vendors/sensenova-dark.svg'
import SparkIconLight from '../../assets/model-vendors/spark.svg'
import SparkIconDark from '../../assets/model-vendors/spark-dark.svg'
import StepfunIconLight from '../../assets/model-vendors/stepfun.svg'
import StepfunIconDark from '../../assets/model-vendors/stepfun-dark.svg'
import XiaomiMimoIconLight from '../../assets/model-vendors/xiaomi_mimo.svg'
import XiaomiMimoIconDark from '../../assets/model-vendors/xiaomi_mimo-dark.svg'
import ZhipuIconLight from '../../assets/model-vendors/zhipu.svg'
import ZhipuIconDark from '../../assets/model-vendors/zhipu-dark.svg'
import { ICON_SIZES } from '@ihui/design-tokens'

export interface BrandIconProps {
  /** 厂商代码（如 'openai'、'deepseek'） */
  vendor?: string | null
  /** 像素尺寸，默认 16 */
  size?: number
  /** 图标颜色（保留接口兼容；SVG 资产已按明暗两套预置） */
  color?: string
}

type SvgIcon = React.ComponentType<{ width?: number; height?: number }>

const VENDOR_LIGHT: Record<string, SvgIcon> = {
  agnes: AgnesIconLight,
  anthropic: AnthropicIconLight,
  cursor: CursorIconLight,
  deepseek: DeepseekIconLight,
  doubao: DoubaoIconLight,
  google: GoogleIconLight,
  grok: GrokIconLight,
  huawei: HuaweiIconLight,
  hunyuan: HunyuanIconLight,
  minimax: MinimaxIconLight,
  moonshot: MoonshotIconLight,
  openai: OpenaiIconLight,
  qwen: QwenIconLight,
  sensenova: SensenovaIconLight,
  spark: SparkIconLight,
  stepfun: StepfunIconLight,
  xiaomi_mimo: XiaomiMimoIconLight,
  zhipu: ZhipuIconLight,
}

const VENDOR_DARK: Record<string, SvgIcon> = {
  agnes: AgnesIconDark,
  anthropic: AnthropicIconDark,
  cursor: CursorIconDark,
  deepseek: DeepseekIconDark,
  doubao: DoubaoIconDark,
  google: GoogleIconDark,
  grok: GrokIconDark,
  huawei: HuaweiIconDark,
  hunyuan: HunyuanIconDark,
  minimax: MinimaxIconDark,
  moonshot: MoonshotIconDark,
  openai: OpenaiIconDark,
  qwen: QwenIconDark,
  sensenova: SensenovaIconDark,
  spark: SparkIconDark,
  stepfun: StepfunIconDark,
  xiaomi_mimo: XiaomiMimoIconDark,
  zhipu: ZhipuIconDark,
}

export function BrandIcon({
  vendor,
  size = ICON_SIZES.md,
  color: _color,
}: BrandIconProps): React.ReactElement {
  const key = (vendor ?? '').trim().toLowerCase()
  const set = currentRnTheme() === 'dark' ? VENDOR_DARK : VENDOR_LIGHT
  const Icon = key ? set[key] : undefined
  if (Icon) {
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Icon width={size} height={size} />
      </View>
    )
  }
  return (
    <AppImage
      source={PlatformLogo}
      style={{ width: size, height: size }}
      accessibilityIgnoresInvertColors
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
