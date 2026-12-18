// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 中枢去向分流器(2026-11-30 立,个人智能体批次 1b)。
//
// 四档去向不是新造的枚举,而是**现有语义的不同组合**:
//   self   自己做    = work + 执行位置 local(引擎接单派工)
//   cloud  交给云机  = work + 执行位置 cloud(批次 2 才有机;本批只识别、不放行)
//   record 只记一笔  = 不建票,落一条"已归档"的笔记工作项
//   defer  先压着    = 不建票,落一条"待办"的笔记工作项(留在 idle 档,不消失)
//
// 为什么用规则不用模型:判据要能被解释、被单测、被基准集校准。规则表几十行,
// 每条命中都返回命中的词,答不上来时能直接看出是哪个词把它带偏的。
//
// 已知边界(写在这里,不藏着):
//   - 纯问句没有单独档位。问句默认落 self,会被建成工单 —— 这是当前最大的误建单来源,
//     要修得先有"回答通道"(把一句话答回去),不是加个关键词就能解决,留给 1c。
//   - "不急"这类词可能误命中(例如"把不急的文案改掉"),先按保守方向接受,等基准集校准。

export const HUB_DESTINATIONS = ['self', 'cloud', 'record', 'defer'] as const
export type HubDestination = (typeof HUB_DESTINATIONS)[number]

/** 分流理由码。落库/日志用,不直接展示给人。 */
export type HubIntentReason = 'defer_marker' | 'record_marker' | 'cloud_marker' | 'default_self'

export interface HubIntent {
  destination: HubDestination
  reason: HubIntentReason
  /** 命中的词(最多 3 个)。用于解释"为什么这么分",也用于基准集复盘。 */
  matched: string[]
}

const DEFER_MARKERS = [
  '先压着',
  '先放着',
  '压着',
  '搁置',
  '回头再说',
  '以后再说',
  '先不管',
  '不着急',
  '不急',
  '稍后',
  '晚点',
  '过几天',
  'later',
  'defer',
]

const RECORD_MARKERS = [
  '记一下',
  '记一笔',
  '记下来',
  '记录一下',
  '记录下来',
  '备忘',
  '存一下',
  '存着',
  '留个记录',
  '提醒我',
  'note',
]

const CLOUD_MARKERS = [
  '云机',
  '云上',
  '云端',
  '服务器上',
  '容器里',
  '挂到云',
  '跑脚本',
  '批量跑',
  '长任务',
  '长跑',
  '爬取',
  '压测',
  'cloud',
]

/**
 * 把一句话分到四档之一。纯函数,零 IO,同一句话永远同一个结果。
 *
 * 优先级:先压着 > 只记一笔 > 交给云机 > 自己做。
 * 顺序有讲究:"记一下,回头在云上跑" 应当只记一笔(压着以后再办),不是当场派到云上。
 */
export function classifyHubIntent(text: string): HubIntent {
  const haystack = (text ?? '').toLowerCase()

  const hits = (markers: readonly string[]): string[] =>
    markers.filter((marker) => haystack.includes(marker))

  const defer = hits(DEFER_MARKERS)
  if (defer.length > 0) {
    return { destination: 'defer', reason: 'defer_marker', matched: defer.slice(0, 3) }
  }

  const record = hits(RECORD_MARKERS)
  if (record.length > 0) {
    return { destination: 'record', reason: 'record_marker', matched: record.slice(0, 3) }
  }

  const cloud = hits(CLOUD_MARKERS)
  if (cloud.length > 0) {
    return { destination: 'cloud', reason: 'cloud_marker', matched: cloud.slice(0, 3) }
  }

  // 没命中任何标记 = 默认"自己做"。这是有意的默认:入口是"说给中枢听"的地方,
  // 默认不接单就等于入口失效;宁可建单再由人一键停掉,也不静默吞话。
  return { destination: 'self', reason: 'default_self', matched: [] }
}
