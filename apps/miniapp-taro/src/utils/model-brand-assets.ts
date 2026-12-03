// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型厂商品牌资产（小程序端）
 *
 * 与 Web / RN 共用同一套厂商代码（`@ihui/shared/model-vendor`）和同一批 LobeHub 矢量 SVG。
 * 未知厂商统一回退 IHUI 平台纯图标 platform.png，不再用模型名首字母冒充 logo。
 */
import AgnesLight from '@/assets/model-vendors/agnes.svg'
import AgnesDark from '@/assets/model-vendors/agnes-dark.svg'
import AnthropicLight from '@/assets/model-vendors/anthropic.svg'
import AnthropicDark from '@/assets/model-vendors/anthropic-dark.svg'
import CursorLight from '@/assets/model-vendors/cursor.svg'
import CursorDark from '@/assets/model-vendors/cursor-dark.svg'
import DeepseekLight from '@/assets/model-vendors/deepseek.svg'
import DeepseekDark from '@/assets/model-vendors/deepseek-dark.svg'
import DoubaoLight from '@/assets/model-vendors/doubao.svg'
import DoubaoDark from '@/assets/model-vendors/doubao-dark.svg'
import GoogleLight from '@/assets/model-vendors/google.svg'
import GoogleDark from '@/assets/model-vendors/google-dark.svg'
import GrokLight from '@/assets/model-vendors/grok.svg'
import GrokDark from '@/assets/model-vendors/grok-dark.svg'
import HuaweiLight from '@/assets/model-vendors/huawei.svg'
import HuaweiDark from '@/assets/model-vendors/huawei-dark.svg'
import HunyuanLight from '@/assets/model-vendors/hunyuan.svg'
import HunyuanDark from '@/assets/model-vendors/hunyuan-dark.svg'
import MinimaxLight from '@/assets/model-vendors/minimax.svg'
import MinimaxDark from '@/assets/model-vendors/minimax-dark.svg'
import MoonshotLight from '@/assets/model-vendors/moonshot.svg'
import MoonshotDark from '@/assets/model-vendors/moonshot-dark.svg'
import OpenaiLight from '@/assets/model-vendors/openai.svg'
import OpenaiDark from '@/assets/model-vendors/openai-dark.svg'
import QwenLight from '@/assets/model-vendors/qwen.svg'
import QwenDark from '@/assets/model-vendors/qwen-dark.svg'
import SensenovaLight from '@/assets/model-vendors/sensenova.svg'
import SensenovaDark from '@/assets/model-vendors/sensenova-dark.svg'
import SparkLight from '@/assets/model-vendors/spark.svg'
import SparkDark from '@/assets/model-vendors/spark-dark.svg'
import StepfunLight from '@/assets/model-vendors/stepfun.svg'
import StepfunDark from '@/assets/model-vendors/stepfun-dark.svg'
import XiaomiMimoLight from '@/assets/model-vendors/xiaomi_mimo.svg'
import XiaomiMimoDark from '@/assets/model-vendors/xiaomi_mimo-dark.svg'
import ZhipuLight from '@/assets/model-vendors/zhipu.svg'
import ZhipuDark from '@/assets/model-vendors/zhipu-dark.svg'
import platformLogo from '@/assets/model-vendors/platform.png'

const VENDOR_LIGHT: Record<string, string> = {
  agnes: AgnesLight,
  anthropic: AnthropicLight,
  cursor: CursorLight,
  deepseek: DeepseekLight,
  doubao: DoubaoLight,
  google: GoogleLight,
  grok: GrokLight,
  huawei: HuaweiLight,
  hunyuan: HunyuanLight,
  minimax: MinimaxLight,
  moonshot: MoonshotLight,
  openai: OpenaiLight,
  qwen: QwenLight,
  sensenova: SensenovaLight,
  spark: SparkLight,
  stepfun: StepfunLight,
  xiaomi_mimo: XiaomiMimoLight,
  zhipu: ZhipuLight,
}

const VENDOR_DARK: Record<string, string> = {
  agnes: AgnesDark,
  anthropic: AnthropicDark,
  cursor: CursorDark,
  deepseek: DeepseekDark,
  doubao: DoubaoDark,
  google: GoogleDark,
  grok: GrokDark,
  huawei: HuaweiDark,
  hunyuan: HunyuanDark,
  minimax: MinimaxDark,
  moonshot: MoonshotDark,
  openai: OpenaiDark,
  qwen: QwenDark,
  sensenova: SensenovaDark,
  spark: SparkDark,
  stepfun: StepfunDark,
  xiaomi_mimo: XiaomiMimoDark,
  zhipu: ZhipuDark,
}

export const MODEL_PLATFORM_LOGO = platformLogo

export function modelVendorAsset(vendor: string | undefined | null, dark: boolean): string {
  const key = (vendor ?? '').trim().toLowerCase()
  const table = dark ? VENDOR_DARK : VENDOR_LIGHT
  return table[key] ?? platformLogo
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
