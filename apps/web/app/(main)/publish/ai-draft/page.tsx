// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 一句话出稿页：Brief → AI 出稿 → 合规自检 → 落发布草稿。
 *
 * 为什么单独一页，而不是塞进 /publish/new：
 * - /publish/new 是“已经想清楚内容、只差排版和发布”的手动编辑器；
 * - 这一页只收一句需求，产物直接进草稿箱，不在这里点“发布”；
 * - 草稿仍要人去 /publish/history 确认，人工闸门不因为 AI 自动化而消失。
 */

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, CheckCircle2, PenLine, Sparkles, TriangleAlert } from 'lucide-react'

import { Loading, Button, buttonVariants, Card, CardContent, SelectableChip, cn } from '@ihui/ui-react'
import { Textarea } from '@/components/form'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useToast } from '@/hooks/use-toast'
import { apiOrThrow } from '@/lib/api'

import {
  DEFAULT_DRAFT_TONE,
  DRAFT_TONE_OPTIONS,
  buildPrepareDraftPayload,
  collectBlockingChecks,
  type PrepareDraftResult,
} from './helpers'
import {
  PLATFORM_TIERS,
  PLATFORM_TIER_LABELS,
  getAllPlatformIds,
  getPlatformSchema,
  isScanLoginBlocked,
  sortPlatformIdsByTier,
} from '@/lib/publish/platform-schemas'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

interface Account {
  id?: number
  platform: string
  displayName?: string | null
  status?: 'active' | 'disabled' | 'expired' | string
  hasCredentials?: boolean
}

/** 平台中文名统一取 schema(与账号管理页同一份真相源),未登记的平台回落到原始 id。 */
function platformName(platform: string): string {
  return getPlatformSchema(platform)?.platformName ?? platform
}

export default function AiDraftPage() {
  const t = useTranslations('aiDraft')
  const { allow } = useAuthGate()
  const toast = useToast()
  const [accounts, setAccounts] = React.useState<Account[]>([])
  const [loadingAccounts, setLoadingAccounts] = React.useState(false)
  const [brief, setBrief] = React.useState('')
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [tone, setTone] = React.useState<string>(DEFAULT_DRAFT_TONE)
  const [generating, setGenerating] = React.useState(false)
  const [result, setResult] = React.useState<PrepareDraftResult | null>(null)

  // /start 命令栏把原话用 ?q= 带过来；只在输入框还空的时候回填，绝不覆盖用户已有草稿。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const seeded = new URLSearchParams(window.location.search).get('q')?.trim()
    if (!seeded) return
    setBrief((prev) => (prev ? prev : seeded))
  }, [])

  React.useEffect(() => {
    if (!allow) return
    let cancelled = false
    setLoadingAccounts(true)
    void apiOrThrow<{ items?: Account[]; list?: Account[] } | Account[]>('/api/publish/accounts/me')
      .then((data) => {
        if (cancelled) return
        const list = Array.isArray(data) ? data : (data.items ?? data.list ?? [])
        const usable = list.filter(
          (item) => item.status === 'active' && item.hasCredentials !== false,
        )
        setAccounts(usable)
        setSelected((prev) => {
          if (prev.size > 0) return prev
          const first = usable[0]?.platform
          return first ? new Set([first]) : prev
        })
      })
      .catch((err) => {
        if (!cancelled) toast.error(t('accountsLoadFailed'), toUserFriendlyMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoadingAccounts(false)
      })
    return () => {
      cancelled = true
    }
  }, [allow, toast, t])

  function failureTitle(result: PrepareDraftResult | null): string {
    switch (result?.errorCode) {
      case 'NO_ACCOUNT':
        return t('failing')
      case 'PREFLIGHT_BLOCKED':
        return t('blocked')
      case 'GENERATION_FAILED':
        return t('genFailedTitle')
      case 'MISSING_BRIEF':
        return t('briefTitle')
      default:
        return result?.message || t('incomplete')
    }
  }

  /** 已接入的账号平台集合:只有这些能直接勾选发布。 */
  const connectedPlatforms = React.useMemo(() => {
    const set = new Set<string>()
    accounts.forEach((item) => {
      if (item.platform) set.add(item.platform)
    })
    return set
  }, [accounts])

  /**
   * 2026-12-05:36 个平台全量上屏,按权重档位排序(只排不藏)。
   * 没接入的平台也一个不少地列出来,点一下带着平台 id 去账号池扫那一个的码——
   * 否则发布页只剩一句"还没有可用账号",用户根本不知道我们支持哪些平台。
   */
  const platforms = React.useMemo(() => sortPlatformIdsByTier(getAllPlatformIds()), [])

  const canSubmit = brief.trim().length > 0 && selected.size > 0 && !generating

  function togglePlatform(platform: string) {
    setSelected((prev) => {
      return toggleSetValue(prev, platform)
    })
  }

  async function generate() {
    if (!brief.trim()) {
      toast.error(t('briefRequired'))
      return
    }
    if (selected.size === 0) {
      toast.error(t('platformRequired'))
      return
    }
    setGenerating(true)
    setResult(null)
    try {
      const data = await apiOrThrow<PrepareDraftResult>('/api/publish/prepare-draft', {
        method: 'POST',
        body: JSON.stringify(buildPrepareDraftPayload({ brief, platforms: selected, tone })),
        headers: { 'Content-Type': 'application/json' },
        // 生成 + 合规 + 落库是一条长链路，默认 30s 会把“还在跑”误判成失败。
        timeoutMs: 120_000,
      })
      setResult(data)
      if (data.ok) {
        toast.success(t('draftReady'))
      } else {
        toast.error(failureTitle(data), toUserFriendlyMessage(data))
      }
    } catch (err) {
      const message = toFriendlyOr(err, t('requestFailed'))
      setResult({ ok: false, message })
      toast.error(t('generateFailed'), message)
    } finally {
      setGenerating(false)
    }
  }

  const blocking = collectBlockingChecks(result)
  const success = result?.ok === true && result.taskId

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <section className="space-y-2">
        <p className="text-caption font-medium tracking-wider text-muted-foreground">
          {t('eyebrow')}
        </p>
        <h2 className="text-heading font-semibold tracking-tight">{t('pageTitle')}</h2>
        <p className="text-body leading-relaxed text-muted-foreground">{t('pageDesc')}</p>
      </section>

      <Card>
        <CardContent className="space-y-4 p-4">
          <Textarea
            label={t('briefLabel')}
            placeholder={t('briefPlaceholder')}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            maxLength={2000}
            showCounter
            autoResize
            rows={4}
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-label font-medium">{t('platformsLabel')}</span>
              <Link href="/account-pool" className="text-caption text-primary hover:underline">
                {t('accountPool')}
              </Link>
            </div>
            {loadingAccounts ? (
              <p className="text-caption text-muted-foreground">{t('loadingAccounts')}</p>
            ) : (
              <div className="space-y-2">
                {connectedPlatforms.size === 0 && (
                  <p className="rounded-md bg-muted-soft px-3 py-2 text-caption text-muted-foreground">
                    {t('noAccounts', { count: platforms.length })}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {platforms.map((platform) => {
                    const tier = PLATFORM_TIERS[platform]
                    if (!connectedPlatforms.has(platform)) {
                      // 2026-12-05:扫码发布不通的平台仍完整展示,但如实标"需授权",不假装点一下扫码就行
                      const needsOauth = isScanLoginBlocked(platform)
                      return (
                        <Link
                          key={platform}
                          href={`/publish/accounts?platform=${encodeURIComponent(platform)}`}
                          aria-label={
                            needsOauth
                              ? t('oauthRequiredAria', { platform: platformName(platform) })
                              : t('goConnectAria', { platform: platformName(platform) })
                          }
                          className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'border border-dashed border-line-container text-muted-foreground hover:bg-muted/40 hover:text-foreground')}
                        >
                          <span>{platformName(platform)}</span>
                          {tier && (
                            <span className="text-size-badge opacity-60">
                              {PLATFORM_TIER_LABELS[tier]}
                            </span>
                          )}
                          <span
                            className={
                              needsOauth
                                ? 'text-size-badge text-muted-foreground'
                                : 'text-size-badge text-primary'
                            }
                          >
                            {needsOauth ? t('oauthRequired') : t('goConnect')}
                          </span>
                        </Link>
                      )
                    }
                    const active = selected.has(platform)
                    return (
                      <SelectableChip
                        key={platform}
                        className="text-caption font-medium"
                        selected={active}
                        onClick={() => togglePlatform(platform)}
                      >
                        <span>{platformName(platform)}</span>
                        {tier && (
                          <span className="ml-1 text-size-badge opacity-60">
                            {PLATFORM_TIER_LABELS[tier]}
                          </span>
                        )}
                      </SelectableChip>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label font-medium">{t('toneLabel')}</span>
            {DRAFT_TONE_OPTIONS.map((option) => (
              <SelectableChip
                key={option.value}
                size="sm"
                className="px-2.5 py-1 text-caption font-medium"
                selected={tone === option.value}
                onClick={() => setTone(option.value)}
              >
                {t(option.labelKey)}
              </SelectableChip>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted-soft px-3 py-2">
            <span className="text-caption text-muted-foreground">{t('fixedSpec')}</span>
            <Button onClick={generate} disabled={!canSubmit} >
              {generating ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden />
              )}
              {generating ? t('generating') : t('generate')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {generating && (
        <Card>
          <CardContent className="flex items-center gap-3 p-4 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-5 w-5" />
            {t('generatingHint')}
          </CardContent>
        </Card>
      )}

      {result && !success && (
        <Card className="">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center gap-2 text-body font-medium">
              <TriangleAlert className="h-5 w-5 text-amber-600" aria-hidden />
              {failureTitle(result)}
            </div>
            {result.message && <p className="text-body text-muted-foreground">{result.message}</p>}
            {result.errorCode === 'NO_ACCOUNT' && (
              <div className="space-y-2 text-caption text-muted-foreground">
                {result.missingPlatforms && result.missingPlatforms.length > 0 && (
                  <p>
                    {t('missingAccounts', {
                      list: result.missingPlatforms.map((code) => platformName(code)).join('、'),
                    })}
                  </p>
                )}
                {result.availablePlatforms && result.availablePlatforms.length > 0 && (
                  <p>
                    {t('availableAccounts', {
                      list: result.availablePlatforms.map((code) => platformName(code)).join('、'),
                    })}
                  </p>
                )}
                <Link href="/account-pool" className="inline-flex text-primary hover:underline">
                  {t('goPool')}
                  <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            )}
            {blocking.length > 0 && (
              <ul className="space-y-1 text-caption text-muted-foreground">
                {blocking.map((item, index) => (
                  <li key={`${item.code ?? 'block'}-${index}`}>
                    · {item.message ?? item.code ?? t('blockedItem')}
                    {item.detail ? `：${item.detail}` : ''}
                  </li>
                ))}
              </ul>
            )}
            {result.content && (
              <div className="space-y-2 rounded-md bg-muted-soft p-3">
                <p className="text-caption text-muted-foreground">{t('generatedUnstored')}</p>
                {result.title && <p className="text-body font-medium">{result.title}</p>}
                <p className="whitespace-pre-wrap text-body leading-relaxed">{result.content}</p>
              </div>
            )}
            <Button variant="outline" onClick={generate} disabled={generating}>
              {t('retry')}
            </Button>
          </CardContent>
        </Card>
      )}

      {success && (
        <Card className="">
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center gap-2 text-body font-medium">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />
              {t('savedTitle')}
            </div>
            <div className="flex flex-wrap gap-3 text-caption text-muted-foreground">
              <span>{t('statusLabel', { status: result.status ?? 'draft' })}</span>
              {typeof result.charCount === 'number' && (
                <span>{t('charCount', { n: result.charCount })}</span>
              )}
              {typeof result.titleLength === 'number' && (
                <span>{t('titleLength', { n: result.titleLength })}</span>
              )}
              {typeof result.hashtagCount === 'number' && (
                <span>{t('hashtagCount', { n: result.hashtagCount })}</span>
              )}
              {result.contentCheck?.score !== undefined && (
                <span>{t('selfCheckScore', { n: result.contentCheck.score })}</span>
              )}
            </div>
            {result.title && <p className="text-body font-medium">{result.title}</p>}
            {result.content && (
              <p className="line-clamp-6 whitespace-pre-wrap text-body leading-relaxed text-muted-foreground">
                {result.content}
              </p>
            )}
            {result.hashtags && result.hashtags.length > 0 && (
              <p className="text-caption text-muted-foreground">{result.hashtags.join(' ')}</p>
            )}
            {result.targets && result.targets.length > 0 && (
              <p className="text-caption text-muted-foreground">
                {t('targets', {
                  list: result.targets
                    .map((target) => platformName(target.platform ?? ''))
                    .join('、'),
                })}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link
                  href={
                    result.taskId
                      ? `/publish/history?status=draft&task=${encodeURIComponent(result.taskId)}`
                      : '/publish/history?status=draft'
                  }
                >
                  {t('goDrafts')}
                  <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null)
                  setBrief('')
                }}
              >
                <PenLine className="mr-1 h-4 w-4" aria-hidden />
                {t('writeAnother')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
