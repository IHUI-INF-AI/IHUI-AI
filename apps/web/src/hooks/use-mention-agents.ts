// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「@智能体」的候选源（2026-12-14 立）。
 *
 * 用户要的是"对话里能点名让某一只来干"，所以候选不检索文档、也不猜，
 * 就用总管那张「全部（三套）」的同一份清单：系统内置 + 团队 + 自己建的。
 * 走 /api/agent-registry/unified 的既有出口，不新开接口、不新增权限面。
 *
 * 缓存：模块级 5 分钟 + 并发去重。打字时每敲一个字都会重建候选列表，
 * 这里必须"打网络只有一次"，否则每敲一个字符就是一次往返。
 * 读不到就如实返回失败（列表显式说读不到），不拿空列表冒充"没有智能体"。
 */
'use client'

import * as React from 'react'

import { apiOrThrow } from '@ihui/api-client'

import type { UnifiedAgentPayload } from '@/components/master/master-types'

export interface MentionAgentOption {
  /** 智能体定义 id（= 往后 dispatch 时认的那个主键） */
  id: string
  /** 用户看得懂的中文名 */
  name: string
  /** 副位说明：来源 + 用途，一行内读完 */
  detail: string
}

interface CacheEntry {
  at: number
  items: MentionAgentOption[]
}

const CACHE_TTL_MS = 5 * 60 * 1000

let cache: CacheEntry | null = null

let inflight: Promise<MentionAgentOption[]> | null = null

/** 停用/归档的不给点名：点了也派不动，等于给用户挖坑。 */
const HIDDEN_STATUS = new Set(['archived', 'deleted', 'disabled'])

/** 总管自己不给点名：它就是正在跟你说话的那只，@它等于让自己派给自己。 */
const SELF_NAME = 'master'

/**
 * 注册表里的 `displayName` 长这样：`前端开发专家:React/Next.js/...`（名称:用途）。
 * 拆成人能扫的两段：名字一行、用途一行。没有冒号就整串当名字。
 */
function splitTitleDetail(text: string): { title: string; detail: string } {
  const m = /^([^:：]{1,24})[:：]\s*(.+)$/.exec(text)
  // 捕获组在 noUncheckedIndexedAccess 下都是可能 undefined，先取出来再判空，语义不变
  const title = m?.[1]
  const detail = m?.[2]
  if (!title || !detail) return { title: text, detail: '' }
  return { title: title.trim(), detail: detail.replace(/\s+/g, ' ').trim() }
}

/**
 * 只把「总管真能派得动的」端上桌：
 * - 注册表（本账号的智能体舰队）全要，除了总管自己；
 * - 工作台那 100 多个是市场模板，没接到派单面（`dispatchable !== true`），点它派不动，
 *   一律不列——否则真正的 10 只被 126 个模板淹掉，等于没有这个功能；
 * - 内置角色（`subagent-role`）本来就能派，保留。
 */
export function toMentionOptions(payload: UnifiedAgentPayload): MentionAgentOption[] {
  const seen = new Set<string>()
  const out: MentionAgentOption[] = []
  for (const item of payload.items ?? []) {
    if (HIDDEN_STATUS.has(String(item.status ?? '').toLowerCase())) continue
    const isRegistry = item.source === 'registry'
    const isDispatchableWorkspace = item.source === 'workspace' && item.dispatchable === true
    const isBuiltinRole = item.source === 'subagent-role'
    if (!isRegistry && !isDispatchableWorkspace && !isBuiltinRole) continue
    if (isRegistry && item.name === SELF_NAME) continue
    const raw = (item.displayName || item.name || '').trim()
    if (!raw) continue
    const { title, detail } = splitTitleDetail(raw)
    if (!title) continue
    // 同一只智能体可能既有注册表条目又有工作台条目，按名字去重（先到先留）。
    if (seen.has(title)) continue
    seen.add(title)
    const fallback = (item.description ?? '').replace(/\s+/g, ' ').trim()
    const use = detail || fallback
    const prefix = isDispatchableWorkspace ? '工作台 · ' : ''
    out.push({ id: item.id, name: title, detail: prefix + use })
  }
  return out
}

async function loadAgents(): Promise<MentionAgentOption[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.items
  if (inflight) return inflight
  inflight = (async () => {
    try {
      const payload = await apiOrThrow<UnifiedAgentPayload>('/api/agent-registry/unified', {
        credentials: 'include',
      })
      const items = toMentionOptions(payload)
      cache = { at: Date.now(), items }
      return items
    } finally {
      inflight = null
    }
  })()
  return inflight
}

/**
 * @param enabled 只有在 `@` 面板停在「智能体」这一维时才去取数。
 */
export function useMentionAgents(enabled: boolean): {
  agents: MentionAgentOption[]
  loading: boolean
  failed: boolean
} {
  const [agents, setAgents] = React.useState<MentionAgentOption[]>(cache?.items ?? [])
  const [loading, setLoading] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (!enabled) return
    if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
      setAgents(cache.items)
      setFailed(false)
      return
    }
    let alive = true
    setLoading(true)
    loadAgents()
      .then((items) => {
        if (!alive) return
        setAgents(items)
        setFailed(false)
      })
      .catch(() => {
        if (!alive) return
        // 失败不写缓存：下次打开面板要再试一次，不把"读不到"固化五分钟。
        setFailed(true)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [enabled])

  return { agents, loading, failed }
}

/** 测试与"刚建完智能体立刻能 @ 到"用：清缓存下次重新取。 */
export function invalidateMentionAgents(): void {
  cache = null
  inflight = null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
