// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 空记忆判定（2026-12-13 立）。
 *
 * 背景（实测）：提炼提示词要求「没有值得记住的就只输出:无」，但模型常回一整句
 * 「没有足够的对话内容可提炼出值得长期记住的用户信息。」。旧写法只挡精确等于
 * 无/没有/[] 三种形态（写入侧 memory_service 甚至只挡空串）⇒ 空话被当记忆落库
 * （实测 187 条语义记忆里有一批）。
 *
 * 真相源 = apps/ai-service/app/data/empty_memory_markers.json：
 * 写入侧（apps/ai-service/app/services/memory_noise.py）与读取侧（本模块）共读一份，
 * 避免两处判据各写一套必然漂移。文件缺失（部署裁剪）时回退内置最小集合 ——
 * 宁可多拦，不可放过空话。
 *
 * 口径：短句（≤maxCharsForMarker）出现「否定式空记忆声明」即视为空记忆；
 * 超长句可能夹带真实信息，放过交人工，不误杀。
 *
 * 抽成独立模块的原因：routes/memory.ts 会拉起 fastify/db 整条依赖链，
 * 判据本身零依赖，放这里才能被单测直接 import 钉住。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

interface EmptyMemoryRules {
  exact: Set<string>
  markers: string[]
  maxCharsForMarker: number
}

const EMPTY_MEMORY_FALLBACK: EmptyMemoryRules = {
  exact: new Set(['无', '没有', '[]', '无。', '没有。', 'none', 'null']),
  markers: ['没有足够的对话内容', '未提供可确认', '无法据此确认'],
  maxCharsForMarker: 90,
}

let emptyMemoryRulesCache: EmptyMemoryRules | null = null

/** 真相源文件位置：src/utils 与 dist/utils 到仓库根都是三级，apps/ai-service 由此稳定命中。 */
export function emptyMemoryMarkersPath(): string {
  return join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../ai-service/app/data/empty_memory_markers.json',
  )
}

function emptyMemoryRules(): EmptyMemoryRules {
  if (emptyMemoryRulesCache) return emptyMemoryRulesCache
  try {
    const raw = JSON.parse(readFileSync(emptyMemoryMarkersPath(), 'utf8')) as {
      exact?: unknown
      markers?: unknown
      maxCharsForMarker?: unknown
    }
    const exact = Array.isArray(raw.exact)
      ? raw.exact.map((item) => String(item).trim().toLowerCase()).filter(Boolean)
      : []
    const markers = Array.isArray(raw.markers)
      ? raw.markers.map((item) => String(item).trim()).filter(Boolean)
      : []
    const maxChars = Number(raw.maxCharsForMarker)
    if (exact.length > 0 && markers.length > 0) {
      emptyMemoryRulesCache = {
        exact: new Set(exact),
        markers,
        maxCharsForMarker: Number.isFinite(maxChars) && maxChars > 0 ? maxChars : 90,
      }
      return emptyMemoryRulesCache
    }
  } catch {
    // 文件缺失/损坏：走兜底，不因一个判据文件让读取侧崩掉
  }
  emptyMemoryRulesCache = EMPTY_MEMORY_FALLBACK
  return emptyMemoryRulesCache
}

export function isLikelyEmptyMemory(text: string): boolean {
  const value = (text ?? '').trim()
  if (!value) return true
  const rules = emptyMemoryRules()
  if (rules.exact.has(value.toLowerCase())) return true
  if (value.length > rules.maxCharsForMarker) return false
  return rules.markers.some((marker) => value.includes(marker))
}

/**
 * 统计一批内容里有多少条是「空话」。
 *
 * 2026-12-13 加：记忆面板的「N 条空话」原先只统计了接口本页返回的 limit 条，
 * 库里 4 条、面板只报 1 条，其余落在分页之外——用户既看不见，也点不到「清批」。
 * 计数必须按全量算，和 total 同一口径。
 */
export function countNoiseMemories(contents: readonly string[]): number {
  let count = 0
  for (const text of contents) {
    if (isLikelyEmptyMemory(text)) count += 1
  }
  return count
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
