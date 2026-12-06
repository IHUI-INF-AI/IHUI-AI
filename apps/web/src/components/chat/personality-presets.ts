// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 个性预设 — Web 侧入口（2026-12-06 起数据下沉到 `@ihui/shared/chat/personality-presets`）。
 *
 * 保留本文件是为了不打断既有 import 路径与测试；新代码应直接从 shared 引入，
 * 避免 Web/RN 各维护一份预设表。
 */
export {
  PERSONALITY_PRESET_IDS,
  PERSONALITY_PRESETS,
  type PersonalityPresetId,
} from '@ihui/shared/chat/personality-presets'
