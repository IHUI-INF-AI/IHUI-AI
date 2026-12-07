// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「自动」模型行(2026-12-07 立)。
 *
 * 背景:RN 的输入卡默认显示「自动」,但模型列表只回后端目录,目录里没有 auto 这一行
 * (web ModelSelector 是把 AUTO_OPTION 单独拼在列表顶部)。结果一旦选了具体模型,
 * 用户就再也回不到自动路由;同一状态在卡上是「自动」、在列表里找不到同名项。
 *
 * 本文件是 RN 侧唯一出口:宿主把后端目录交给 withAutoModel(),列表固定多一行「自动」。
 * 它不是一个模型档,所以不画 TOP1、不标免费/付费(自动可能落到任一档)。
 */
import { Sparkles } from 'lucide-react-native'
import type { ModelListItem } from './ModelList'

/** 与 web `AUTO_OPTION.value`、后端自动路由取值一致,禁止另造。 */
export const AUTO_MODEL_ID = 'auto'

export const AUTO_MODEL_ITEM: ModelListItem = {
  id: AUTO_MODEL_ID,
  name: '自动',
  description: '由系统按任务自动选择最合适的模型',
  icon: Sparkles,
  isFree: false,
  isTop: true,
  hideRank: true,
  hidePrice: true,
  category: 'chat',
  modelTier: 'latest',
}

/** 在目录顶部补「自动」;目录里若已有同 id 行,以本行替换,避免出现两行同 id。 */
export function withAutoModel(items: ModelListItem[]): ModelListItem[] {
  return [AUTO_MODEL_ITEM, ...items.filter((item) => item.id !== AUTO_MODEL_ID)]
}
