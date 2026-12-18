'use client'

import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, ArrowLeft, Sparkles, Star } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatCnyCents } from '@/lib/display-currency'
import { Card, CardContent } from '@ihui/ui-react'
import { resolveAgentAvatarPath } from '@ihui/shared/constants'
import { cn } from '@/lib/utils'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Avatar } from '@/components/data/Avatar'

interface Agent {
  agentId: string
  name: string
  description: string | null
  avatar: string | null
  cover: string | null
  status: string
  price: number
  isFree: boolean
  sort: number
  createdAt: string
}

interface AgentsData {
  list: Agent[]
  total: number
}

export default function FeaturedAgentsPage() {
  const locale = useLocale()
  const tc = useTranslations('common')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['agents', 'featured'],
    // 原请求带 `featured=1`,但后端列表 schema 从未接收该参数(agents.ts 的 handleListAgents 只认
    // page/pageSize/status/categoryId/userId/keyword)⇒ 它一直是空转,页面实际展示的是运营排序
    // (asc(sort), desc(updatedAt))的前 20 条、124 枚里静默丢掉 104 枚。目录一次取全(服务端
    // limit(pageSize) 无上限钳制),排序语义不变 —— 不在这里发明"精选"的数据口径。
    queryFn: () => apiOrThrow<AgentsData>('/api/agents/list?status=published&page=1&pageSize=200'),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const fmt = (v: string) => {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const agents = data?.list ?? []

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href="/agents"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        返回
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Star className="h-6 w-6 text-primary" />
          精选智能体
        </h1>
        <p className="page-subtitle">按推荐顺序展示的公开智能体</p>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中...
        </div>
      ) : error ? (
        <ErrorState
          message={(error as Error).message || tc('loadFailed')}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : agents.length === 0 ? (
        <Empty
          icon={Star}
          title="暂无推荐智能体"
          action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'agents.featured_empty' }} />}
          className="rounded-lg border border-stroke-default border-dashed"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {agents.map((agent) => (
            <Link key={agent.agentId} href={`/agents/${agent.agentId}`}>
              <Card className="overflow-hidden transition-colors hover:bg-accent/40">
                <div className="relative h-24 w-full bg-muted">
                  {agent.cover ? (
                    <Image
                      fill
                      src={agent.cover}
                      alt={agent.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Sparkles className="h-8 w-8 text-muted-foreground/40" />
                    </div>
                  )}
                  <span className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-2 py-0.5 text-label font-medium text-white">
                    <Star className="h-3 w-3" />
                    推荐
                  </span>
                </div>
                <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                  <div className="flex items-start gap-2">
                    <Avatar
                      src={resolveAgentAvatarPath(agent.avatar)}
                      name={agent.name}
                      size="sm"
                      fallback={<Sparkles className="h-4 w-4 text-muted-foreground" />}
                    />
                    <h3 className="line-clamp-2 pt-1 text-body font-medium">{agent.name}</h3>
                  </div>
                  <p className="line-clamp-2 text-label text-muted-foreground">
                    {agent.description ?? '暂无描述'}
                  </p>
                  <div className="flex items-center justify-between text-label text-muted-foreground">
                    <span
                      className={cn(
                        'font-semibold',
                        agent.isFree ? 'text-emerald-600 dark:text-emerald-500' : 'text-primary',
                      )}
                    >
                      {agent.isFree ? '免费' : formatCnyCents(agent.price, { digits: 2 })}
                    </span>
                    <span>{fmt(agent.createdAt)}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
