// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Bot, LogIn } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'
import { Loading, Card, CardContent, Button } from '@ihui/ui-react'
import { Grid } from '@/components/layout'
import { VipBadge, Avatar } from '@/components/data'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { cn } from '@/lib/utils'
import type { Agent } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { createCurrencyFormatter } from '@/lib/format'

interface Props {
  agents: Agent[]
  isLoading: boolean
  error: unknown
  onRetry?: () => void
}

function AgentCoverImage({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false)
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  if (!src || failed) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-card text-display font-semibold text-foreground">
          {initial}
        </div>
      </div>
    )
  }
  return (
    <Image
      fill
      unoptimized
      loading="eager"
      src={toMediaImageUrl(src)}
      alt=""
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform group-hover:scale-105"
    />
  )
}

export function AgentGrid({ agents, isLoading, error, onRetry }: Props) {
  const t = useTranslations('agent')
  const tc = useTranslations('common')
  const locale = useLocale()
  const priceFmt = createCurrencyFormatter(locale)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error) {
    // 401 兜底引导:正常情况下市场列表已对游客公开(API 市场公开化 2026-09-21),
    // 若仍出现 401(如鉴权回归),给出登录入口而不是裸错误文案
    if ((error as Error & { status?: number }).status === 401) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg py-12 text-center">
          <LogIn className="h-10 w-10 text-muted-foreground/40" />
          <p className="text-body text-muted-foreground">{t('loginRequired')}</p>
          <Button size="sm" onClick={() => openLoginDialogOnce('/agents')}>
            {t('loginNow')}
          </Button>
        </div>
      )
    }
    return (
      <ErrorState
        message={toFriendlyOr(error, tc('loadFailed'))}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  }

  if (agents.length === 0) {
    return <Empty icon={Bot} title={t('empty')} />
  }

  return (
    <Grid cols={1} smCols={2} lgCols={3} gap="md">
      {agents.map((a) => (
        <Link key={a.agentId} href={`/agents/${a.agentId}`} className="group">
          <Card className="flex h-full min-h-[264px] flex-col overflow-hidden transition-colors hover:bg-accent">
            <div className="relative h-32 w-full overflow-hidden bg-muted">
              {a.cover ? (
                <AgentCoverImage src={a.cover} name={a.name} />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Avatar
                    src={a.avatar ?? undefined}
                    name={a.name}
                    size="xl"
                    className="bg-card text-display font-semibold text-foreground"
                  />
                </div>
              )}
              {a.isVipExclusive && (
                <div className="absolute left-2 top-2">
                  <VipBadge />
                </div>
              )}
            </div>
            <CardContent className="flex flex-1 flex-col gap-1.5 p-3 min-[640px]:p-3">
              <span className="line-clamp-2 min-h-[2.75rem] break-words text-size-title font-semibold leading-[22px]">
                {a.name}
              </span>
              <p className="line-clamp-2 min-h-[2.25rem] flex-1 text-body-sm text-muted-foreground">
                {a.description || t('noDescription')}
              </p>
              <div className="mt-auto flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'inline-flex items-center rounded px-1.5 py-0.5 text-label font-medium',
                      a.isFree
                        ? 'bg-success-tint text-success-deep-text'
                        : 'bg-muted-soft text-primary',
                    )}
                  >
                    {a.isFree ? t('free') : priceFmt.format(a.price / 100)}
                  </span>
                </div>
                <span className="text-label text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  {t('viewDetail')}
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </Grid>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
