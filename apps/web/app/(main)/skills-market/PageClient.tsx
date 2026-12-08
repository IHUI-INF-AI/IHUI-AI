// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Loader2, Power, PowerOff } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import type { SkillMarketEntry } from '@ihui/shared/skills/market'
import { enableSkill, disableSkill, fetchEnabledSkills } from '@ihui/api-client/endpoints/skills-market'
import { fetchSkillsMarket, installSkill, purchaseSkill } from '@/lib/skills-market-api'
import { SkillMarketListScreen, type SkillMarketEntryView } from '@ihui/rn-app/pilot'
import { SkillDetailDialog } from './skill-detail-dialog'

/**
 * Skill 市场（2026-12-09 改为共享屏承载器）。
 *
 * 列表渲染交给 `@ihui/rn-app/pilot` 的 `SkillMarketListScreen`（与 RN/小程序同一份），
 * 本页只保留三件事：取数（market + enabled）、两个写动作（安装/购买、启停）、详情弹层。
 * 详情弹层是纯 Web 的评分表单 + 订阅 + owner 上下架，共享屏没有对应物，抽到
 * `skill-detail-dialog.tsx` 由本页自持。
 *
 * 深链 `/skills-market/[id]` 的行为不变：按 name 反查后自动打开同一份弹层。
 */
export default function SkillsMarketPageClient({ deepLinkName }: { deepLinkName?: string }) {
  const t = useTranslations()
  const tPage = useTranslations('skillMarket')
  const tGate = useTranslations('chatHistory')
  const router = useRouter()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const { allow } = useAuthGate()

  const [q, setQ] = React.useState('')
  const [debouncedQ, setDebouncedQ] = React.useState('')
  const [tag, setTag] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [detail, setDetail] = React.useState<SkillMarketEntry | null>(null)
  const [actingName, setActingName] = React.useState<string | null>(null)

  // 搜索防抖(300ms):避免每键一次请求
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [q])

  const { data, isLoading, error } = useQuery({
    queryKey: ['skills-market', 'list', { q: debouncedQ, tag, page }],
    queryFn: () => fetchSkillsMarket({ q: debouncedQ, tag, page, pageSize: 20 }),
    enabled: allow,
  })

  const deepLinkQuery = useQuery({
    queryKey: ['skills-market', 'detail', deepLinkName ?? null],
    queryFn: async (): Promise<SkillMarketEntry | null> => {
      if (!deepLinkName) return null
      const r = await fetchSkillsMarket({ q: deepLinkName, page: 1, pageSize: 100 })
      return r.items.find((it) => it.name === deepLinkName) ?? null
    },
    enabled: allow && Boolean(deepLinkName),
    retry: false,
  })

  React.useEffect(() => {
    if (deepLinkName && deepLinkQuery.data) setDetail(deepLinkQuery.data)
  }, [deepLinkName, deepLinkQuery.data])

  const { data: enabledData } = useQuery({
    queryKey: ['skills-market', 'enabled'],
    queryFn: async (): Promise<{ enabled: string[] }> => {
      const r = await fetchEnabledSkills()
      if (!r.success || !r.data) throw new Error(r.error ?? 'load failed')
      return r.data
    },
    enabled: allow,
  })
  const enabledSet = React.useMemo(() => new Set(enabledData?.enabled ?? []), [enabledData])

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['skills-market', 'list'] })
    void qc.invalidateQueries({ queryKey: ['skills-market', 'enabled'] })
  }

  const handleToggle = async (entry: SkillMarketEntry) => {
    if (actingName) return
    const wasEnabled = enabledSet.has(entry.name)
    setActingName(entry.name)
    qc.setQueryData<{ enabled: string[] }>(['skills-market', 'enabled'], (prev) => {
      const enabled = new Set(prev?.enabled ?? [])
      if (wasEnabled) enabled.delete(entry.name)
      else enabled.add(entry.name)
      return { enabled: Array.from(enabled) }
    })
    try {
      const r = wasEnabled ? await disableSkill(entry.name) : await enableSkill(entry.name)
      if (r.success) {
        toast.success(
          wasEnabled
            ? tPage('disableSuccess', { name: entry.name })
            : tPage('enableSuccess', { name: entry.name }),
        )
        refresh()
      } else {
        throw new Error(r.error ?? 'failed')
      }
    } catch {
      qc.setQueryData<{ enabled: string[] }>(['skills-market', 'enabled'], (prev) => {
        const enabled = new Set(prev?.enabled ?? [])
        if (wasEnabled) enabled.add(entry.name)
        else enabled.delete(entry.name)
        return { enabled: Array.from(enabled) }
      })
      toast.error(tPage('actionFailed'))
    } finally {
      setActingName(null)
    }
  }

  /** 一键安装(入库 + 计数自增乐观);付费条目先确认再走购买接口 */
  const handleInstall = async (entry: SkillMarketEntry) => {
    if (actingName) return
    const priceCents = entry.priceCents ?? 0
    if (priceCents > 0) {
      const priceText = (priceCents / 100).toFixed(2)
      const confirmed = await confirm({
        title: entry.name,
        description: tPage('purchaseConfirm', { name: entry.name, price: priceText }),
      })
      if (!confirmed) return
    }
    setActingName(entry.name)
    try {
      if (priceCents > 0) {
        const r = await purchaseSkill(entry.name)
        toast.success(
          r.alreadyPurchased
            ? tPage('installSuccess', { name: entry.name, count: r.installCount })
            : tPage('purchaseSuccess', { name: entry.name }),
        )
      } else {
        const r = await installSkill(entry.name)
        toast.success(tPage('installSuccess', { name: entry.name, count: r.installCount }))
      }
      refresh()
    } catch {
      toast.error(tPage('actionFailed'))
    } finally {
      setActingName(null)
    }
  }

  const items = React.useMemo(() => data?.items ?? [], [data])
  const total = data?.total ?? 0
  const pageSize = data?.pageSize ?? 20
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const tags = React.useMemo(() => {
    const s = new Set<string>()
    for (const it of items) for (const tg of it.tags ?? []) s.add(tg)
    return Array.from(s).slice(0, 12)
  }, [items])

  /** 归一成共享屏的视图形状（剔除 ownerId/source/enabled，缺省补 0/空） */
  const views: SkillMarketEntryView[] = React.useMemo(
    () =>
      items.map((it) => ({
        name: it.name,
        description: it.description,
        tags: it.tags ?? [],
        author: it.author,
        version: it.version,
        license: it.license,
        installCount: it.installCount ?? 0,
        rating: it.rating ?? 0,
        ratingCount: it.ratingCount ?? 0,
        updatedAt: it.updatedAt ?? null,
        priceCents: it.priceCents ?? 0,
      })),
    [items],
  )

  const closeDetail = () => {
    setDetail(null)
    if (deepLinkName) router.push('/skills-market')
  }

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-4">
        <BackButton />
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <BackButton />
      <SkillMarketListScreen
        t={t}
        items={views}
        tags={tags}
        keyword={q}
        tag={tag}
        total={total}
        page={page}
        totalPages={totalPages}
        loading={isLoading}
        error={error ? (error as Error).message : ''}
        onKeywordChange={setQ}
        onSearch={() => {
          setDebouncedQ(q)
          setPage(1)
        }}
        onTagChange={(next) => {
          setTag(next)
          setPage(1)
        }}
        onPageChange={setPage}
        onSelect={(v) => {
          const full = items.find((it) => it.name === v.name)
          if (full) setDetail(full)
        }}
        onOpenPurchases={() => router.push('/skills-market/purchases')}
        onBack={() => router.back()}
        onRetry={() => refresh()}
        numColumns={3}
        renderCardActions={(v) => {
          const full = items.find((it) => it.name === v.name)
          if (!full) return null
          const enabled = enabledSet.has(full.name)
          const acting = actingName === full.name
          const priceCents = full.priceCents ?? 0
          return (
            <div className="mt-2 flex items-center gap-2">
              <Button
                variant={enabled ? 'outline' : 'default'}
                onClick={() => void handleToggle(full)}
                disabled={acting}
                className="flex-1"
              >
                {acting ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : enabled ? (
                  <PowerOff className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <Power className="mr-1.5 h-3.5 w-3.5" />
                )}
                {enabled ? tPage('disable') : tPage('enable')}
              </Button>
              <Button
                variant="outline"
                onClick={() => void handleInstall(full)}
                disabled={acting}
                className="flex-1"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                {priceCents > 0
                  ? tPage('buy', { price: (priceCents / 100).toFixed(2) })
                  : tPage('install')}
              </Button>
            </div>
          )
        }}
        colorScheme="light"
      />

      {detail && <SkillDetailDialog entry={detail} onClose={closeDetail} />}
      <ConfirmDialogRenderer />
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
