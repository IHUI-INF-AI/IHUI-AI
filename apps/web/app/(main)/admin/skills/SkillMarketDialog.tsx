// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, Search, Download, Star, X, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useTranslations, useLocale } from 'next-intl'
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SearchInput,
} from '@ihui/ui-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { installSkill, unlistSkill } from '@ihui/api-client'

import { searchMarketSkills } from './helpers'
import type { MarketSkill } from './types'

interface Props {
  open: boolean
  onClose: () => void
}

const PAGE_SIZE = 20

export function SkillMarketDialog({ open, onClose }: Props) {
  const t = useTranslations('admin.skills')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const [searchQ, setSearchQ] = React.useState('')
  const [searchTag] = React.useState('')
  const [page, setPage] = React.useState(1)

  const marketQ = useQuery({
    queryKey: ['admin', 'skills', 'market', searchQ, searchTag, page],
    queryFn: () => searchMarketSkills(searchQ, searchTag, page, PAGE_SIZE),
    enabled: open,
  })

  const installMut = useMutation({
    mutationFn: async (name: string) => {
      const r = await installSkill(name)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'skills', 'market'] })
      qc.invalidateQueries({ queryKey: ['admin', 'skills'] })
    },
  })

  const unlistMut = useMutation({
    mutationFn: async (name: string) => {
      const r = await unlistSkill(name)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'skills', 'market'] })
    },
  })

  const marketData = marketQ.data
  // 解包键必须与后端契约一致(items);此处曾读 list ⇒ 恒空。反向对照见 __tests__ 契约测试。
  const list = marketData?.items ?? []
  const total = marketData?.total ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  function handleSearch() {
    setPage(1)
    marketQ.refetch()
  }

  function handleInstall(skill: MarketSkill) {
    installMut.mutate(skill.name)
  }

  function handleUnlist(skill: MarketSkill) {
    unlistMut.mutate(skill.name)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('marketTitle')}</DialogTitle>
          <DialogDescription>{t('marketDesc')}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <SearchInput
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t('searchMarketPlaceholder')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch()
            }}
            wrapperClassName="flex-1"
          />
          <Button variant="outline" size="sm" onClick={handleSearch}>
            <Search className="mr-1.5 h-3.5 w-3.5" />
            {t('search')}
          </Button>
        </div>

        <div className="max-h-96 space-y-2 overflow-y-auto">
          {marketQ.isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {t('loading')}
            </div>
          ) : marketQ.error ? (
            <div className="py-8 text-center text-destructive">{marketQ.error.message}</div>
          ) : list.length === 0 ? (
            <div className="py-8 text-center text-body text-muted-foreground">
              {t('noMarketData')}
            </div>
          ) : (
            list.map((skill) => (
              <div
                key={skill.id}
                className="flex items-start justify-between rounded-md border p-3 transition-colors hover:bg-muted/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{skill.name}</span>
                    <Link
                      href={`/ai-skills/${skill.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-label text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {t('viewDetail')}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    {skill.version ? (
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-label text-muted-foreground">
                        {skill.version}
                      </code>
                    ) : null}
                    {skill.rating !== null && skill.rating !== undefined ? (
                      <span className="inline-flex items-center gap-0.5 text-label text-amber-500">
                        <Star className="h-3 w-3 fill-current" />
                        {skill.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  {skill.description ? (
                    <p className="mt-0.5 text-label text-muted-foreground">{skill.description}</p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
                    {skill.author ? (
                      <span>
                        {t('author')}: {skill.author}
                      </span>
                    ) : null}
                    {skill.installCount !== null && skill.installCount !== undefined ? (
                      <span>{t('installCount', { count: skill.installCount })}</span>
                    ) : null}
                    {skill.createdAt ? (
                      <span>{dateFmt.format(new Date(skill.createdAt))}</span>
                    ) : null}
                    {Array.isArray(skill.tags) && skill.tags.length > 0
                      ? skill.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-size-badge">
                            {tag}
                          </Badge>
                        ))
                      : null}
                  </div>
                </div>
                <div className="ml-3 flex shrink-0 items-center gap-1">
                  {/*
                    安装按钮恒显:后端市场列表不产出"当前管理员是否已装"字段(旧 isInstalled
                    是随 `list` 一起臆造的、从未有数据)。install 服务端幂等(installCount++ +
                    写私有库 Hash),重复安装无副作用。
                  */}
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleInstall(skill)}
                    disabled={installMut.isPending}
                    className="text-label"
                  >
                    {installMut.isPending ? (
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    ) : (
                      <Download className="mr-1 h-3 w-3" />
                    )}
                    {t('install')}
                  </Button>
                  {/*
                    下架按钮恒显:本对话框本身就是 admin 界面(入口在 /admin/skills),
                    权限由服务端 POST /skills/:name/unlist 的 requireAdmin preHandler 兜底,
                    403 在 handler 之前落定 —— 前端不再自造 isOwner 判断。
                  */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleUnlist(skill)}
                    disabled={unlistMut.isPending}
                    className="text-label text-destructive hover:text-destructive"
                  >
                    {unlistMut.isPending ? (
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    ) : (
                      <X className="mr-1 h-3 w-3" />
                    )}
                    {t('unlist')}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between text-label text-muted-foreground">
            <span>{t('pageInfo', { page, total: totalPages })}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || marketQ.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('prevPage')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || marketQ.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('nextPage')}
              </Button>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tc('close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
