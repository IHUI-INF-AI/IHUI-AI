// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, Check, Clock, Loader2, Moon } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input, Label, Switch } from '@ihui/ui-react'
import type { WechatMasterReportCategory, WechatMasterReportingPrefs } from '@ihui/types'
import { fetchWechatMasterReporting, updateWechatMasterReporting } from '@ihui/api-client'

const CATEGORY_KEYS: WechatMasterReportCategory[] = [
  'dailyNews',
  'approval',
  'publish',
  'keepalive',
  'scheduled',
  'automation',
  'execution',
  'siteNotice',
  'wechatTransfer',
  'wechatGroupDigest',
]

const QUERY_KEY = ['wechat-hub', 'master-reporting'] as const

function allCategories(enabled: boolean): Record<WechatMasterReportCategory, boolean> {
  return CATEGORY_KEYS.reduce(
    (acc, item) => {
      acc[item.key] = enabled
      return acc
    },
    {} as Record<WechatMasterReportCategory, boolean>,
  )
}

export default function MasterReportingCard({
  embedded = false,
}: {
  /** 嵌入弹窗等自有标题容器时去掉外层卡片与重复标题。 */
  embedded?: boolean
} = {}) {
  const t = useTranslations('wechatSecretary')
  const qc = useQueryClient()
  const categoryMeta: Array<{
    key: WechatMasterReportCategory
    label: string
    desc: string
  }> = [
    { key: 'dailyNews', label: t('reportCatDailyNewsLabel'), desc: t('reportCatDailyNewsDesc') },
    { key: 'approval', label: t('reportCatApprovalLabel'), desc: t('reportCatApprovalDesc') },
    { key: 'publish', label: t('reportCatPublishLabel'), desc: t('reportCatPublishDesc') },
    { key: 'keepalive', label: t('reportCatKeepaliveLabel'), desc: t('reportCatKeepaliveDesc') },
    { key: 'scheduled', label: t('reportCatScheduledLabel'), desc: t('reportCatScheduledDesc') },
    { key: 'automation', label: t('reportCatAutomationLabel'), desc: t('reportCatAutomationDesc') },
    { key: 'execution', label: t('reportCatExecutionLabel'), desc: t('reportCatExecutionDesc') },
    { key: 'siteNotice', label: t('reportCatSiteNoticeLabel'), desc: t('reportCatSiteNoticeDesc') },
    { key: 'wechatTransfer', label: t('reportCatWechatTransferLabel'), desc: t('reportCatWechatTransferDesc') },
    { key: 'wechatGroupDigest', label: t('reportCatWechatGroupDigestLabel'), desc: t('reportCatWechatGroupDigestDesc') },
  ]
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchWechatMasterReporting,
    staleTime: 30_000,
  })
  const [draft, setDraft] = React.useState<WechatMasterReportingPrefs | null>(null)

  const saved = query.data
  React.useEffect(() => {
    if (!query.data) return
    // 后台刷新（如微信端改完后切回页面）同步新值；本地有未保存改动时不覆盖用户正在编辑的草稿。
    setDraft((prev) => {
      const savedNow = query.data
      if (prev && saved && JSON.stringify(prev) !== JSON.stringify(saved)) return prev
      return savedNow
    })
  }, [query.data, saved])

  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved))
  const timeInvalid = Boolean(draft?.quietHoursEnabled && draft.quietStart === draft.quietEnd)
  const allEnabled = Boolean(
    draft && categoryMeta.every((item) => draft.categories[item.key] !== false),
  )

  const mutation = useMutation({
    mutationFn: (prefs: WechatMasterReportingPrefs) => updateWechatMasterReporting(prefs),
    onSuccess: (next) => {
      qc.setQueryData(QUERY_KEY, next)
      setDraft(next)
      toast.success(t('reportSavedToast'))
    },
    onError: (error) => {
      toast.error(error instanceof Error ? toUserFriendlyMessage(error) : t('reportSaveFailedToast'))
    },
  })

  const updateCategory = (key: WechatMasterReportCategory, value: boolean) => {
    setDraft((prev) =>
      prev ? { ...prev, categories: { ...prev.categories, [key]: value } } : prev,
    )
  }

  const handleSave = () => {
    if (!draft || timeInvalid) return
    mutation.mutate(draft)
  }

  const enabledCount = draft
    ? categoryMeta.filter((item) => draft.categories[item.key] !== false).length
    : 0
  const actions = (
    <div className="flex shrink-0 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!draft || allEnabled || mutation.isPending}
        onClick={() => draft && setDraft({ ...draft, categories: allCategories(true) })}
      >
        {t('reportEnableAll')}
      </Button>
      <Button
        type="button"
        size="sm"
        disabled={!dirty || !draft || timeInvalid || mutation.isPending}
        onClick={handleSave}
      >
        {mutation.isPending ? (
          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : dirty ? (
          <Check className="mr-1 h-3.5 w-3.5" aria-hidden />
        ) : null}
        {mutation.isPending ? t('reportSaving') : dirty ? t('reportSaveSettings') : t('reportSaved')}
      </Button>
    </div>
  )

  const content = (
    <CardContent className={embedded ? 'space-y-4 p-0' : 'space-y-4 p-4'}>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-label text-muted-foreground">
            {t('reportSummary', { total: categoryMeta.length, enabled: enabledCount })}
          </p>
          {actions}
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BellRing className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="section-title-sm">{t('reportTitle')}</p>
              <p className="mt-0.5 text-label text-muted-foreground">{t('reportDesc')}</p>
            </div>
          </div>
          {actions}
        </div>
      )}

      {query.isError && !draft ? (
        <div className="flex items-center gap-2 py-3 text-label text-destructive">
          <span>{query.error instanceof Error ? toUserFriendlyMessage(query.error) : t('reportLoadFailed')}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : query.isLoading || !draft ? (
        <div className="flex items-center gap-2 py-3 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('reportLoading')}
        </div>
      ) : (
        <>
          {query.isError ? (
            <div className="flex items-center gap-2 text-label text-destructive">
              <span>
                {query.error instanceof Error ? toUserFriendlyMessage(query.error) : t('reportLoadFailed')}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                {t('retry')}
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {categoryMeta.map((item) => {
              const enabled = draft.categories[item.key] !== false
              const switchId = `master-report-${item.key}`
              return (
                <div key={item.key} className="flex items-start justify-between gap-3 py-1">
                  <div className="min-w-0">
                    <Label htmlFor={switchId} className="cursor-pointer text-body font-medium">
                      {item.label}
                    </Label>
                    <p className="mt-0.5 text-label text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    id={switchId}
                    checked={enabled}
                    aria-label={t('reportSwitchAria', { label: item.label })}
                    onCheckedChange={(value) => updateCategory(item.key, value)}
                  />
                </div>
              )
            })}
          </div>

          <div className="rounded-xl bg-muted/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <Label
                    htmlFor="master-report-personal-time"
                    className="cursor-pointer text-body font-medium"
                  >
                    {t('reportPersonalTimeTitle')}
                  </Label>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {t('reportPersonalTimeDesc')}
                  </p>
                </div>
              </div>
              <Input
                id="master-report-personal-time"
                type="time"
                value={draft.personalWechatTime}
                onChange={(event) =>
                  setDraft((prev) =>
                    prev ? { ...prev, personalWechatTime: event.target.value } : prev,
                  )
                }
                className="h-8 w-[116px]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-muted/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Moon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <Label
                    htmlFor="master-report-quiet-enabled"
                    className="cursor-pointer text-body font-medium"
                  >
                    {t('reportQuietTitle')}
                  </Label>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {t('reportQuietDesc')}
                  </p>
                </div>
              </div>
              <Switch
                id="master-report-quiet-enabled"
                checked={draft.quietHoursEnabled}
                aria-label={t('reportQuietSwitchAria')}
                onCheckedChange={(value) =>
                  setDraft((prev) => (prev ? { ...prev, quietHoursEnabled: value } : prev))
                }
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Label
                htmlFor="master-report-quiet-start"
                className="text-label text-muted-foreground"
              >
                {t('reportQuietFrom')}
              </Label>
              <Input
                id="master-report-quiet-start"
                type="time"
                value={draft.quietStart}
                disabled={!draft.quietHoursEnabled}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, quietStart: event.target.value } : prev))
                }
                className="h-8 w-[116px]"
              />
              <Label htmlFor="master-report-quiet-end" className="text-label text-muted-foreground">
                {t('reportQuietUntil')}
              </Label>
              <Input
                id="master-report-quiet-end"
                type="time"
                value={draft.quietEnd}
                disabled={!draft.quietHoursEnabled}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, quietEnd: event.target.value } : prev))
                }
                className="h-8 w-[116px]"
              />
              <span className="text-label text-muted-foreground">{t('reportTimezoneNote')}</span>
            </div>
            {timeInvalid ? (
              <p className="mt-2 text-label text-destructive">{t('reportTimeInvalid')}</p>
            ) : null}
          </div>
        </>
      )}
    </CardContent>
  )

  if (embedded) {
    return (
      <div data-testid="master-reporting-card" className="space-y-4">
        {content}
      </div>
    )
  }
  return <Card data-testid="master-reporting-card">{content}</Card>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠