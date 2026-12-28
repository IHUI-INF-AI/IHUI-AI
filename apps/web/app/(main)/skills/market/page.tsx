// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { useConfirm } from '@/hooks/use-confirm'
import { Star, Download, Check, Upload, Bell, BellRing, Sparkles } from 'lucide-react'
import {
  Loading,
  Card,
  CardContent,
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  TapTarget,
  Textarea,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { ListPager, PageShell } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import type { SkillMarketEntry, SkillNotification } from '@ihui/shared/skills/market'
import {
  fetchSkillsMarket,
  fetchSkillRatings,
  installSkill,
  purchaseSkill,
  rateSkill,
  publishSkill,
  subscribeSkill,
  unsubscribeSkill,
  fetchSkillSubscription,
  fetchSkillNotifications,
  markSkillNotificationsRead,
  SKILL_MARKET_PAGE_SIZE,
} from '@/lib/skills-market-api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter } from '@/lib/date-format'

const TAGS = ['code', 'content', 'devops', 'design', 'media', 'video', 'ai', 'docs']

export default function SkillsMarketPage() {
  const t = useTranslations('skills.market')
  const tn = useTranslations('nav')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const [q, setQ] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [tag, setTag] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [installed, setInstalled] = React.useState<Set<string>>(new Set())
  const [ratingFor, setRatingFor] = React.useState<SkillMarketEntry | null>(null)
  const [publishOpen, setPublishOpen] = React.useState(false)
  const [notifOpen, setNotifOpen] = React.useState(false)

  // 深链兼容：旧 /skills-market/[id] 已删除，专家包/外链统一带 ?q=名称 预筛新市场
  React.useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('q')
    if (initial) setQ(initial)
  }, [])

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(q)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [q])

  const { data, isLoading } = useQuery({
    queryKey: ['skills', 'market', debounced, tag, page],
    queryFn: () => fetchSkillsMarket({ q: debounced, tag, page }),
    enabled: allow,
  })

  const { data: notifications } = useQuery({
    queryKey: ['skills', 'notifications'],
    queryFn: fetchSkillNotifications,
    staleTime: 10_000,
    enabled: allow,
  })

  const installMut = useMutation({
    mutationFn: async (skill: SkillMarketEntry) => {
      if ((skill.priceCents ?? 0) > 0) return purchaseSkill(skill.name)
      return installSkill(skill.name)
    },
    onSuccess: (_r, skill) => {
      setInstalled((s) => new Set(s).add(skill.name))
      toast.success(t('installSuccess'))
      qc.invalidateQueries({ queryKey: ['skills', 'market'] })
    },
    onError: (e: Error) =>
      toast.error(t('installFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / (data?.pageSize ?? SKILL_MARKET_PAGE_SIZE)))
  const unreadCount = notifications?.length ?? 0

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-5">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-heading font-semibold">{t('title')}</h1>
            <p className="text-body text-muted-foreground">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* 2026-12-24 体检整改(G1):预置 AI 技能库从市场导航条撤下后,由本页次级入口进入 */}
            <Link
              href="/ai-skills"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-divider bg-background px-3 text-label font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{tn('aiSkillLibrary')}</span>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNotifOpen(true)}
              className="relative"
            >
              <Bell className="h-4 w-4" />
              <span>{t('notifications')}</span>
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            <Button onClick={() => setPublishOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>{t('publishButton')}</span>
            </Button>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-sm"
        />
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <TagChip
            active={tag === ''}
            onClick={() => {
              setTag('')
              setPage(1)
            }}
            label={t('tagAll')}
          />
          {TAGS.map((tg) => (
            <TagChip
              key={tg}
              active={tag === tg}
              onClick={() => {
                setTag(tg)
                setPage(1)
              }}
              label={tg}
            />
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-12 text-center">
          <Star className="h-10 w-10 text-muted-foreground/40" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {items.map((s) => (
            <SkillCard
              key={s.name}
              skill={s}
              installed={installed.has(s.name)}
              installing={installMut.isPending && installMut.variables?.name === s.name}
              onInstall={() => {
                const priceCents = s.priceCents ?? 0
                if (priceCents <= 0) {
                  installMut.mutate(s)
                  return
                }
                void confirm({
                  title: t('purchaseConfirm', {
                    name: s.name,
                    price: (priceCents / 100).toFixed(2),
                  }),
                }).then((ok) => {
                  if (ok) installMut.mutate(s)
                })
              }}
              onRate={() => setRatingFor(s)}
            />
          ))}
        </div>
      )}

      {!isLoading && items.length > 0 && (
        <ListPager
          summary={t('total', { total })}
          page={page}
          totalPages={totalPages}
          pageLabel={t('page', { page, total: totalPages })}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <RatingDialog skill={ratingFor} onClose={() => setRatingFor(null)} />
      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} />
      <NotificationsDialog open={notifOpen} onClose={() => setNotifOpen(false)} />
      <ConfirmDialogRenderer />
    </PageShell>
  )
}

function TagChip({
  active,
  onClick,
  label,
}: {
  active: boolean
  onClick: () => void
  label: string
}) {
  return (
    <TapTarget
      type="button"
      onClick={onClick}
      className={cn(
        'whitespace-nowrap max-w-full truncate rounded-md px-3 py-1.5 text-body font-medium transition-colors',
        active
          ? 'bg-cta text-cta-foreground'
          : 'bg-muted text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </TapTarget>
  )
}

function Stars({ value, size = 'h-3.5 w-3.5' }: { value: number; size?: string }) {
  return (
    <div className="flex">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            size,
            i < Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30',
          )}
        />
      ))}
    </div>
  )
}

function SkillCard({
  skill,
  installed,
  installing,
  onInstall,
  onRate,
}: {
  skill: SkillMarketEntry
  installed: boolean
  installing: boolean
  onInstall: () => void
  onRate: () => void
}) {
  const t = useTranslations('skills.market')
  const qc = useQueryClient()

  const { data: sub } = useQuery({
    queryKey: ['skills', 'subscription', skill.name],
    queryFn: () => fetchSkillSubscription(skill.name),
    staleTime: 30_000,
  })
  const isSubscribed = sub?.subscribed ?? false
  const subscriberCount = sub?.subscriberCount ?? 0

  const subscribeMut = useMutation({
    mutationFn: async (on: boolean) =>
      on ? subscribeSkill(skill.name) : unsubscribeSkill(skill.name),
    onSuccess: (_r, on) => {
      toast.success(on ? t('subscribeSuccess') : t('unsubscribeSuccess'))
      qc.invalidateQueries({ queryKey: ['skills', 'subscription', skill.name] })
    },
    onError: () => toast.error(t('subscribeFailed')),
  })

  return (
    <Card className="flex h-full flex-col transition-colors hover:bg-accent">
      <CardContent className="min-[640px]:p-3 flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium leading-tight">{skill.name}</h3>
          <div className="flex shrink-0 items-center gap-1">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
              v{skill.version}
            </span>
            <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-semibold text-amber-600">
              {(skill.priceCents ?? 0) > 0
                ? `¥${((skill.priceCents ?? 0) / 100).toFixed(2)}`
                : t('free')}
            </span>
          </div>
        </div>
        <p className="flex-1 text-body text-muted-foreground">{skill.description || '—'}</p>
        {skill.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {skill.tags.map((tg) => (
              <span
                key={tg}
                className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
              >
                {tg}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between text-label text-muted-foreground">
          <span>{skill.author}</span>
          <span>{t('subscribers', { count: subscriberCount })}</span>
        </div>
        <div className="flex items-center gap-1">
          <Stars value={skill.rating} />
          <span className="text-label text-muted-foreground">
            {skill.rating.toFixed(1)} ({skill.ratingCount})
          </span>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Button
            size="sm"
            className="flex-1"
            disabled={installed || installing}
            onClick={onInstall}
          >
            {installing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : installed ? (
              <Check className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {installed
                ? t('installed')
                : (skill.priceCents ?? 0) > 0
                  ? t('buy', { price: ((skill.priceCents ?? 0) / 100).toFixed(2) })
                  : t('install')}
            </span>
          </Button>
          <Button variant="outline" size="sm" onClick={onRate}>
            <Star className="h-4 w-4" />
            <span>{t('rate')}</span>
          </Button>
          <Tooltip content={isSubscribed ? t('unsubscribe') : t('subscribe')}>
            <span className="inline-flex">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={subscribeMut.isPending}
                onClick={() => subscribeMut.mutate(!isSubscribed)}
                className={cn(isSubscribed && 'bg-muted text-foreground')}
              >
                {subscribeMut.isPending ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : isSubscribed ? (
                  <BellRing className="h-4 w-4" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
              </Button>
            </span>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  )
}

function RatingDialog({ skill, onClose }: { skill: SkillMarketEntry | null; onClose: () => void }) {
  const t = useTranslations('skills.market')
  const qc = useQueryClient()
  const [score, setScore] = React.useState(5)
  const [comment, setComment] = React.useState('')

  const { data: ratings } = useQuery({
    queryKey: ['skills', 'ratings', skill?.name],
    queryFn: () => fetchSkillRatings(skill!.name),
    enabled: !!skill,
  })

  const rateMut = useMutation({
    mutationFn: () => rateSkill(skill!.name, { score, comment: comment.trim() || undefined }),
    onSuccess: () => {
      toast.success(t('rateSuccess'))
      qc.invalidateQueries({ queryKey: ['skills', 'market'] })
      qc.invalidateQueries({ queryKey: ['skills', 'ratings', skill!.name] })
      onClose()
    },
    onError: () => toast.error(t('rateFailed')),
  })

  React.useEffect(() => {
    if (skill) {
      setScore(5)
      setComment('')
    }
  }, [skill])

  return (
    <Dialog open={!!skill} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="min-[640px]:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t('rate')} — {skill?.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Button
                variant="bare"
                size="icon-3xs"
                key={i}
                type="button"
                aria-label={`评分 ${i + 1} 星`}
                aria-pressed={score === i + 1}
                onClick={() => setScore(i + 1)}
                className=""
              >
                <Star
                  className={cn(
                    'h-6 w-6',
                    i < score ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40',
                  )}
                />
              </Button>
            ))}
          </div>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('commentPlaceholder')}
            className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            rows={3}
          />
          {ratings && ratings.length > 0 && (
            <div className="space-y-2">
              {ratings.slice(0, 3).map((r) => (
                <div key={r.id} className="rounded-md bg-muted/60 p-2 text-body">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{r.userName}</span>
                    <Stars value={r.score} size="h-3 w-3" />
                  </div>
                  {r.comment && <p className="mt-1 text-muted-foreground">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            <span>{t('cancel')}</span>
          </Button>
          <Button disabled={rateMut.isPending} onClick={() => rateMut.mutate()}>
            {rateMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
            <span>{t('submit')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PublishDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('skills.market')
  const qc = useQueryClient()
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [tags, setTags] = React.useState('')
  const [author, setAuthor] = React.useState('')
  const [version, setVersion] = React.useState('1.0.0')
  const [license, setLicense] = React.useState('MIT')
  const [content, setContent] = React.useState('')
  const [priceYuan, setPriceYuan] = React.useState('0')

  React.useEffect(() => {
    if (open) {
      setName('')
      setDescription('')
      setTags('')
      setAuthor('')
      setVersion('1.0.0')
      setLicense('MIT')
      setContent('')
      setPriceYuan('0')
    }
  }, [open])

  const priceCents = Math.max(0, Math.round((Number(priceYuan) || 0) * 100))

  const publishMut = useMutation({
    mutationFn: () =>
      publishSkill({
        name: name.trim(),
        description: description.trim(),
        tags: tags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        author: author.trim() || 'anonymous',
        version: version.trim() || '1.0.0',
        license: license.trim() || 'MIT',
        content: content.trim(),
        priceCents,
      }),
    onSuccess: () => {
      toast.success(t('publishSuccess'))
      qc.invalidateQueries({ queryKey: ['skills', 'market'] })
      onClose()
    },
    onError: (e: Error) =>
      toast.error(t('publishFailed'), { description: toUserFriendlyMessage(e) }),
  })

  const canSubmit = name.trim() && description.trim() && content.trim() && !publishMut.isPending

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="min-[640px]:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('publishTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-body font-medium">{t('publishName')}</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-skill" />
          </div>
          <div className="space-y-1">
            <label className="text-body font-medium">{t('publishDescription')}</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('publishDescription')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-body font-medium">{t('publishTags')}</label>
              <Input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="code, ai"
              />
            </div>
            <div className="space-y-1">
              <label className="text-body font-medium">{t('publishAuthor')}</label>
              <Input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="your-name"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-body font-medium">{t('publishVersion')}</label>
              <Input
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.0"
              />
            </div>
            <div className="space-y-1">
              <label className="text-body font-medium">{t('publishLicense')}</label>
              <Input
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                placeholder="MIT"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-body font-medium">{t('publishPrice')}</label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={priceYuan}
              onChange={(e) => setPriceYuan(e.target.value)}
              placeholder="0"
            />
            <p className="text-label text-muted-foreground">{t('publishPriceHint')}</p>
          </div>
          <div className="space-y-1">
            <label className="text-body font-medium">{t('publishContent')}</label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('publishContentPlaceholder')}
              className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              rows={5}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            <span>{t('cancel')}</span>
          </Button>
          <Button disabled={!canSubmit} onClick={() => publishMut.mutate()}>
            {publishMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
            <span>{t('publishSubmit')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function NotificationsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('skills.market')
  const qc = useQueryClient()
  const { data: items, isLoading } = useQuery({
    queryKey: ['skills', 'notifications'],
    queryFn: fetchSkillNotifications,
    enabled: open,
  })

  const markReadMut = useMutation({
    mutationFn: markSkillNotificationsRead,
    onSuccess: () => {
      toast.success(t('markedRead'))
      qc.invalidateQueries({ queryKey: ['skills', 'notifications'] })
      onClose()
    },
    onError: () => toast.error(t('subscribeFailed')),
  })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="min-[640px]:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('notifications')}</DialogTitle>
        </DialogHeader>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {isLoading ? (
            <div className="py-8 text-center text-body text-muted-foreground">{t('loading')}</div>
          ) : !items || items.length === 0 ? (
            <div className="py-8 text-center text-body text-muted-foreground">
              {t('noNotifications')}
            </div>
          ) : (
            items.map((n: SkillNotification) => (
              <div key={n.id} className="rounded-md bg-muted/60 p-2.5 text-body">
                <div className="flex items-center gap-2">
                  <BellRing className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{n.skillName}</span>
                  <span className="ml-auto text-label text-muted-foreground">
                    {createDateFormatter('zh-CN', 'monthDayTime').format(new Date(n.timestamp))}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{n.message}</p>
              </div>
            ))
          )}
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            <span>{t('cancel')}</span>
          </Button>
          <Button
            disabled={!items?.length || markReadMut.isPending}
            onClick={() => markReadMut.mutate()}
          >
            {markReadMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
            <span>{t('markRead')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
