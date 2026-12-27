// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Bot, ChevronRight, Clock3 } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { Avatar } from '@/components/data/Avatar'

export interface RecentRow {
  agentId?: string
  id?: string
  name?: string
  avatar?: string
  usedAt?: string
  useCount?: number
}

function AvatarDot({ src, name }: { src?: string | null; name: string }) {
  return <Avatar src={src ?? undefined} name={name} size="sm" />
}

export function HomeRecentSection({
  recent,
  isLoading,
}: {
  recent: RecentRow[]
  isLoading: boolean
}) {
  const t = useTranslations('community')
  const ta = useTranslations('agent')
  const tc = useTranslations('common')
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-heading font-semibold text-foreground">{t('recent')}</h2>
        <Link
          href="/agents"
          className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
        >
          {tc('more')}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {isLoading ? (
        <div className="flex items-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {ta('loading')}
        </div>
      ) : recent.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {recent.map((r, i) => {
            const id = String(r.agentId || r.id || '')
            const name = r.name || t('unknownAgent')
            return (
              <Link
                key={id || i}
                href={id ? `/agents/${id}` : '/agents'}
                className="flex w-56 shrink-0 items-center gap-2 rounded-lg border border-line-container bg-card p-2 transition-colors hover:bg-secondary/40"
              >
                <AvatarDot src={r.avatar} name={name} />
                <span className="min-w-0">
                  <span className="block truncate text-body text-foreground">{name}</span>
                  <span className="flex items-center gap-1 text-caption text-muted-foreground">
                    <Clock3 className="h-3 w-3" />
                    {t('recentHint')}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      ) : (
        <p className="text-body text-muted-foreground">{t('recentEmpty')}</p>
      )}
    </section>
  )
}

export function HomeMyAgentsSection({
  agents,
  loading,
}: {
  agents: Array<{ id: string; name: string }>
  loading: boolean
}) {
  const t = useTranslations('community')
  const ta = useTranslations('agent')
  const tc = useTranslations('common')
  if (!loading && agents.length === 0) return null
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-heading font-semibold text-foreground">{t('myAgents')}</h2>
        <Link
          href="/agents/my"
          className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
        >
          {tc('more')}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {loading ? (
        <div className="flex items-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {ta('loading')}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {agents.slice(0, 8).map((a) => (
            <Link
              key={a.id}
              href={`/agents/${a.id}`}
              className="inline-flex items-center gap-2 rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
            >
              <Bot className="h-4 w-4 text-muted-foreground" />
              {a.name}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
