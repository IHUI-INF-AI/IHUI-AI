// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'

import { listAiSkills } from '@ihui/api-client/endpoints/ai-skills'
import { getConnectors } from '@ihui/api-client/endpoints/connectors'
import { getCapabilities, getMcpStore } from '@ihui/api-client/endpoints/mcp'
import { fetchMarketSkills } from '@ihui/api-client/endpoints/skills-market'
import type { MarketCountMap, MarketCountState } from '@ihui/rn-app'

/**
 * 生态五个市场的计数（专家包两屏共用）。
 *
 * 计数三态与 web 端 `useEcosystemOverview` 同判据：取不到就说"统计中/暂不可用"，
 * **不得**渲染成 0 ——「取不到」与「真的是 0 项」是两件事，把前者写成后者等于伪造结论。
 *
 * 每个来源独立成败，一个挂掉不牵连其它四个（与 web 端"每个来源独立三态"一致）。
 * 数据全部经 `@ihui/api-client`（与 web 同一批端点、同一份字段），不在端内另拼 REST。
 */
export function useEcosystemCounts(): MarketCountMap {
  const [counts, setCounts] = useState<MarketCountMap>({
    aiSkills: { status: 'pending', count: null },
    mcpStore: { status: 'pending', count: null },
    capabilityMarket: { status: 'pending', count: null },
    skillsMarket: { status: 'pending', count: null },
    connectors: { status: 'pending', count: null },
  })

  useEffect(() => {
    let alive = true
    const settle = (status: MarketCountState, count: number | null) => ({
      status,
      count,
    })

    void (async () => {
      const [aiSkills, mcpStore, capabilityMarket, skillsMarket, connectors] = await Promise.all([
        listAiSkills({ category: 'all' })
          .then((r) =>
            r.success
              ? settle('ready', (r.data ?? []).filter((s) => s.available).length)
              : settle('failed', null),
          )
          .catch(() => settle('failed', null)),
        getMcpStore()
          .then((r) => (r.success ? settle('ready', r.data?.count ?? 0) : settle('failed', null)))
          .catch(() => settle('failed', null)),
        getCapabilities({ page: 1, page_size: 1 })
          .then((r) => (r.success ? settle('ready', r.data?.total ?? 0) : settle('failed', null)))
          .catch(() => settle('failed', null)),
        fetchMarketSkills({ page: 1, pageSize: 1 })
          .then((r) => (r.success ? settle('ready', r.data?.total ?? 0) : settle('failed', null)))
          .catch(() => settle('failed', null)),
        getConnectors()
          .then((r) =>
            r.success ? settle('ready', r.data?.connectors?.length ?? 0) : settle('failed', null),
          )
          .catch(() => settle('failed', null)),
      ])

      if (!alive) return
      setCounts({
        aiSkills,
        mcpStore,
        capabilityMarket,
        skillsMarket,
        connectors,
      })
    })()

    return () => {
      alive = false
    }
  }, [])

  return counts
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
