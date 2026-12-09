// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Brain, Globe2, Layers, Network, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { KnowledgeList } from '@/components/knowledge/KnowledgeList'
import { KnowledgeSubnav } from '@/components/knowledge/knowledge-subnav'
import { fetchAiServiceJson } from '@/lib/api'

interface MemorySearchResult {
  id: string
  content: string
  score?: number
  metadata?: Record<string, unknown>
}

export default function KnowledgePage() {
  const t = useTranslations('knowledgeList')
  const tCard = useTranslations('knowledgeCard')
  const tGraph = useTranslations('knowledgeGraph')
  const tPlanet = useTranslations('knowledgePlanet')
  const tTeam = useTranslations('teamKnowledge')
  const [items, setItems] = React.useState<MemorySearchResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [searched, setSearched] = React.useState(false)

  const knowledgeTools = [
    { href: '/knowledge-cards', title: tCard('title'), icon: Layers },
    { href: '/knowledge-graph', title: tGraph('title'), icon: Network },
    { href: '/knowledge-planet', title: tPlanet('title'), icon: Globe2 },
    { href: '/team-knowledge', title: tTeam('title'), icon: Users },
  ]

  const handleSearch = async (query: string) => {
    setLoading(true)
    setSearched(true)
    try {
      // 2026-09-09 0-5 迁移:该端点注册在 ai-service 8803(next dev rewrites 转发),
      // 响应为非标准格式 {query, results, count}(无 {code,data} 包装),故走
      // fetchAiServiceJson——统一鉴权(cookie/Bearer)/CSRF/设备指纹/30s 超时。
      const res = await fetchAiServiceJson<{ results?: MemorySearchResult[] }>(
        '/api/agents/memory/search',
        {
          method: 'POST',
          body: JSON.stringify({ query, top_k: 10 }),
        },
      )
      setItems(res.success ? (res.data?.results ?? []) : [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center gap-2">
        <Brain className="h-5 w-5 text-primary" />
        <h1 className="text-lg font-semibold">{t('title')}</h1>
      </div>
      <p className="text-body text-muted-foreground">{t('subtitle')}</p>

      <KnowledgeSubnav active="memory" />

      <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
        {knowledgeTools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-label font-medium transition-colors hover:bg-accent"
          >
            <tool.icon className="h-4 w-4 shrink-0 text-primary" />
            <span>{tool.title}</span>
          </Link>
        ))}
      </div>

      <KnowledgeList
        items={items}
        onSearch={handleSearch}
        loading={loading}
        hasSearched={searched}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
