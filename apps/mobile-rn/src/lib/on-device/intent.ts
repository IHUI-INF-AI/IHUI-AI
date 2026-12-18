// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 意图判定:关键词为第一道,端侧小模型补漏(2026-11-28 立)。
 *
 * 为什么不让模型做第一道:
 *   - 关键词 `uiControlToolsFor` 是零延迟同步判据,且召回很稳(代码里那组词就是
 *     真实用户说法的集合);模型只负责“说法不在词表里但语义明显是操控”的长尾。
 *   - 端侧推理即便 1.7B 也要几十~几百毫秒,放在发送链路上会直接抬高首字延迟。
 *     所以模型只在输入停顿期预热,发送时读缓存(见 use-on-device-intent)。
 */

import { MOBILE_UI_CONTROL_TOOLS, API_CONTROL_TOOLS } from '../ui-control-tools'
import type { OnDeviceIntentLabel, OnDeviceIntentSignals } from './types'

/** 只判这一句;超过 600 字的长文本截断,避免 prompt 把 4k 上下文吃掉。 */
export function buildIntentPrompt(text: string): string {
  const clipped = text.trim().slice(0, 600)
  return [
    '<|im_start|>system',
    '你是 App 内的意图分类器。判断用户这句话是否要求操作本 App 的界面，或调用本站后端接口。',
    '只输出四个标签之一，不要解释：UI、API、BOTH、NONE。',
    'UI 指：打开/跳转/切到某页、点击/填写/提交页面控件、读取当前页面。',
    'API 指：查接口、列数据、统计、调用后端能力。',
    '<|im_end|>',
    '<|im_start|>user',
    clipped,
    '<|im_end|>',
    '<|im_start|>assistant',
  ].join('\n')
}

/** 容错解析:模型可能输出“标签：UI”“**UI**”或直接“UI”。取第一个命中的词。 */
export function parseIntentLabel(raw: string): OnDeviceIntentLabel {
  const text = (raw ?? '').toUpperCase()
  if (/(^|[^A-Z])BOTH([^A-Z]|$)/.test(text)) return 'both'
  if (/(^|[^A-Z])API([^A-Z]|$)/.test(text)) return 'api'
  if (/(^|[^A-Z])UI([^A-Z]|$)/.test(text)) return 'ui'
  return 'none'
}

export function labelToSignals(label: OnDeviceIntentLabel): OnDeviceIntentSignals {
  return {
    ui: label === 'ui' || label === 'both',
    api: label === 'api' || label === 'both',
  }
}

/** 关键词与模型取并集:任一道命中就带工具(模型只补漏,不推翻关键词)。 */
export function combineSignals(
  keyword: OnDeviceIntentSignals,
  model: OnDeviceIntentSignals | null,
): OnDeviceIntentSignals {
  if (!model) return keyword
  return { ui: keyword.ui || model.ui, api: keyword.api || model.api }
}

/**
 * 信号 → 本次请求的 agentTools。
 *
 * 空信号必须返回 `[]` 而不是“全量工具”:ai-service 的 tool loop 只在 agent_tools
 * 非空时进入,普通问答恒带工具会把首字延迟拖进一整轮 tool 往返。
 */
export function signalsToTools(signals: OnDeviceIntentSignals): string[] {
  const out = new Set<string>()
  if (signals.ui) for (const name of MOBILE_UI_CONTROL_TOOLS) out.add(name)
  if (signals.api) for (const name of API_CONTROL_TOOLS) out.add(name)
  return [...out]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
