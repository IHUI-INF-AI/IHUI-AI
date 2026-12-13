// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 记忆来源判定（2026-12-13 立）。
 *
 * 背景（实测）：库内 169 条语义记忆的 sessionId 全是 `task-suite-xxxx` —— 评测跑分
 * 脚本用自造 session id 打真实接口，记忆落到了真实账号里。面板若照常展示，用户看到的
 * 是测试用例编的事实（「月薪 15000、两个孩子」），而且这些内容会在真实对话里被召回。
 *
 * 三档口径：
 *  - conversation：sessionId 能在 chat_conversations 里查到 ⇒ 真对话，显示标题、可跳转；
 *  - internal：sessionId 命中评测/自检前缀、或干脆不是对话 id ⇒ 标「评测自检」，可一键清；
 *  - unknown：没有 sessionId（旧条目）⇒ 不显示来源，不臆造。
 *
 * 真相源 = apps/ai-service/app/data/internal_session_prefixes.json，与写入侧
 * （apps/ai-service/app/services/memory_provenance.py）共读一份，避免两处各写一套。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export type MemorySourceKind = 'conversation' | 'internal' | 'unknown'

export interface MemorySource {
  kind: MemorySourceKind
  /** 真对话时给，可直接拿去跳转/回查 */
  conversationId?: string
  /** 真对话时的标题（已去引号、截断由调用方定） */
  title?: string
}

const INTERNAL_FALLBACK = ['task-suite-', 'eval-run-', 'bench-suite-', 'selftest-', 'probe-', 'e2e-']

let internalPrefixesCache: string[] | null = null

/** 真相源位置：src/utils 与 dist/utils 到仓库根都是三级，apps/ai-service 由此稳定命中。 */
export function internalSessionPrefixesPath(): string {
  return join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../ai-service/app/data/internal_session_prefixes.json',
  )
}

function internalSessionPrefixes(): string[] {
  if (internalPrefixesCache) return internalPrefixesCache
  try {
    const raw = JSON.parse(readFileSync(internalSessionPrefixesPath(), 'utf8')) as {
      prefixes?: unknown
    }
    const prefixes = Array.isArray(raw.prefixes)
      ? raw.prefixes.map((item) => String(item).trim().toLowerCase()).filter(Boolean)
      : []
    if (prefixes.length > 0) {
      internalPrefixesCache = prefixes
      return internalPrefixesCache
    }
  } catch {
    // 文件缺失/损坏：走兜底，不因判据文件让接口崩掉
  }
  internalPrefixesCache = INTERNAL_FALLBACK
  return internalPrefixesCache
}

/** 当前生效的内部会话前缀（清理接口按同一份清单拼 SQL，判据不二次实现）。 */
export function listInternalSessionPrefixes(): string[] {
  return [...internalSessionPrefixes()]
}

/**
 * 拼 SQL 用的 LIKE 模式串（百分号必须落在**参数值内部**）。
 *
 * 2026-12-13 实测事故：写成 sql`${prefix}%` 会渲染成 `$1%`，PostgreSQL 只认 `$1`，
 * 紧跟的 `%` 直接报 syntax error at or near ","，接口 500。单测只覆盖纯函数时抓不到，
 * 所以把"带百分号的模式串"做成可断言的出口，SQL 侧只负责按顺序绑定。
 */
export function listInternalSessionLikePatterns(): string[] {
  return internalSessionPrefixes().map((prefix) => `${prefix}%`)
}

/** session id 是否属于评测/自检产物（这些绝不能进用户画像）。 */
export function isInternalSessionId(sessionId: string | null | undefined): boolean {
  const value = (sessionId ?? '').trim().toLowerCase()
  if (!value) return false
  return internalSessionPrefixes().some((prefix) => value.startsWith(prefix))
}

/**
 * 给一条记忆定性。
 *
 * @param sessionId 写入侧记下的会话 id（agent_memory_semantic.metadata.sessionId）
 * @param title     该会话在 chat_conversations 里的标题：
 *                  null = 查不到该会话（来源不可考）；'' = 会话在、但标题为空
 */
export function classifyMemorySource(
  sessionId: string | null | undefined,
  title: string | null | undefined,
): MemorySource {
  const sid = (sessionId ?? '').trim()
  if (!sid) return { kind: 'unknown' }
  if (isInternalSessionId(sid)) return { kind: 'internal' }
  if (title === null || title === undefined) return { kind: 'unknown' }
  const text = title.trim()
  return text
    ? { kind: 'conversation', conversationId: sid, title: text }
    : { kind: 'conversation', conversationId: sid }
}

/** 从 metadata 里取 sessionId（容忍非字符串/缺字段）。 */
export function sessionIdOfMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const value = (metadata as Record<string, unknown>).sessionId
  return typeof value === 'string' && value.trim() ? value.trim() : null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
