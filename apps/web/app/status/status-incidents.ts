// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-07:从 app/status/page.tsx 抽出。Next 16 构建期会校验页面文件的导出集合,
// 页面里再 export 解析函数会直接判构建失败(TS2344);而回归测试又必须能 import 它,
// 所以把它挪到独立模块 —— 页面与测试都从这里取,导出面与页面约束互不打架。

export type IncidentSeverity = 'minor' | 'major' | 'critical'

export interface Incident {
  id: string
  providerCode: string
  modelId: string | null
  startedAt: string
  resolvedAt: string | null
  severity: IncidentSeverity
  description: string
}

export interface IncidentsPayload {
  incidents: Incident[]
  /**
   * 后端显式区分「确实没有事件」(false)与「查询失败所以列表为空」(true)。
   * 缺席/非布尔一律按 false 读 —— 老缓存或旧版响应不得把页面判崩。
   */
  degraded: boolean
}

const SEVERITIES = ['minor', 'major', 'critical'] as const

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

function isSeverity(v: unknown): v is IncidentSeverity {
  return typeof v === 'string' && (SEVERITIES as readonly string[]).includes(v)
}

/** 导出给回归测试:降级字段的容错读取是本端不崩的关键(旧版响应/缓存里没有 degraded)。 */
export function parseIncidents(d: unknown): IncidentsPayload | null {
  if (!isRecord(d) || !Array.isArray(d.incidents)) return null
  // degraded 是后端新增的降级标记:只认真正的 true,其余(缺失/非布尔)读成 false。
  const degraded = d.degraded === true
  const out: Incident[] = []
  for (const i of d.incidents) {
    if (!isRecord(i)) return null
    if (
      typeof i.id !== 'string' ||
      typeof i.providerCode !== 'string' ||
      typeof i.startedAt !== 'string' ||
      typeof i.description !== 'string' ||
      !isSeverity(i.severity)
    )
      return null
    if (i.modelId !== null && typeof i.modelId !== 'string') return null
    if (i.resolvedAt !== null && typeof i.resolvedAt !== 'string') return null
    out.push({
      id: i.id,
      providerCode: i.providerCode,
      modelId: i.modelId,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt,
      severity: i.severity,
      description: i.description,
    })
  }
  return { incidents: out, degraded }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
