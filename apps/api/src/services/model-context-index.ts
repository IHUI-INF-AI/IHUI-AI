// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型上下文窗口索引(带库缓存,2026-12-15 立)。
 *
 * 数据源是 `ai_model_config_models.context_length`:每条接入配置自己明确上报的
 * 窗口。这里把所有全局启用配置(含 `is_relay_public=false` 的官方直连行)按模型
 * 身份取最大值 —— 非公开配置只贡献能力元数据,不会把模型本身暴露到目录。
 *
 * 缓存 60 秒:模型同步是低频动作,选择器每次打开都扫 1500 行没有必要。
 */
import { sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { buildContextIndex, type ModelContextRow } from './model-context-index-core.js'

const CACHE_TTL_MS = 60_000

let rowsCache: { at: number; rows: ModelContextRow[] } | null = null
const indexCache = new Map<string, { at: number; map: Map<string, number> }>()

function signatureOf(knownVendorCodes: ReadonlySet<string>): string {
  return [...knownVendorCodes]
    .map((code) => code.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join('|')
}

async function loadRows(): Promise<ModelContextRow[]> {
  if (rowsCache && Date.now() - rowsCache.at < CACHE_TTL_MS) return rowsCache.rows
  try {
    const rows = (await db.execute(sql`
      SELECT m.model_id, c.provider_code, m.context_length
      FROM ai_model_config_models m
      JOIN ai_model_config c ON c.id = m.config_id
      WHERE m.enabled = true
        AND c.enabled = true
        AND c.owner_uuid IS NULL
        AND m.context_length IS NOT NULL
        AND m.context_length >= ${4_096}
        AND m.context_length <= ${2_000_000}
    `)) as unknown as ModelContextRow[]
    rowsCache = { at: Date.now(), rows }
    return rows
  } catch (error) {
    // 数据库短暂不可用时宁可继续用上一轮快照,也不要把目录整条腿拖垮。
    if (rowsCache) return rowsCache.rows
    throw error
  }
}

/**
 * 取 `模型身份键 → 最大明确上报窗口`。
 *
 * 失败时向上抛,由目录路由降级为「只用各通道自己的上报值」;不能在这里吞成
 * 空 Map 后假装成功,否则排障时看不到索引腿已经坏了。
 */
export async function loadModelContextIndex(
  knownVendorCodes: ReadonlySet<string>,
): Promise<Map<string, number>> {
  const signature = signatureOf(knownVendorCodes)
  const cached = indexCache.get(signature)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.map
  const rows = await loadRows()
  const map = buildContextIndex(rows, knownVendorCodes)
  indexCache.set(signature, { at: Date.now(), map })
  return map
}

/** 测试隔离:清掉进程级缓存,避免上一个用例的行影响下一个用例。 */
export function resetModelContextIndexForTest(): void {
  rowsCache = null
  indexCache.clear()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
