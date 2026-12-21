// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, RefreshCw } from 'lucide-react'
import { PageShell } from '@/components/common'
import { useNewsResets } from '@ihui/shared/hooks/use-news-resets'
import { normalizeNewsResetProviderId, type NewsResetProviderId } from '@ihui/shared/news'
import { NewsDeskNav } from '../NewsDeskNav'
import { NewsResetProviderTabs } from '../NewsResetProviderTabs'
import { NewsResetSummary } from '../NewsResetSummary'
import { NewsResetCalendar } from '../NewsResetCalendar'
import { NewsResetEventCard } from '../NewsResetEventCard'
import { NewsResetActivityList } from '../NewsResetActivityList'
import { NewsResetCrossTimeline } from '../NewsResetCrossTimeline'
import { NewsResetRules } from '../NewsResetRules'

export function NewsResetDesk() {
  const [provider, setProvider] = useState<NewsResetProviderId>('codex')
  const { overview, detail, isLoading, error, refresh } = useNewsResets(provider)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  // 支持 /news/reset?provider=claude 直达某一家（Atom 订阅源与跨服务时间线都按这个参数跳转）
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const id = normalizeNewsResetProviderId(sp.get('provider') ?? '')
    if (id) setProvider(id)
  }, [])

  useEffect(() => {
    setSelectedDay(null)
  }, [provider])

  const events = detail.snapshot.events
  const visibleEvents = useMemo(
    () => (selectedDay ? events.filter((event) => event.day === selectedDay) : events),
    [events, selectedDay],
  )

  return (
    <PageShell
      back={false}
      padded={false}
      className="@container mx-auto w-full max-w-[1040px] space-y-4 px-4 py-4 @md:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
            <CalendarClock className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">AI 额度重置监控</h1>
            <p className="text-caption text-muted-foreground">
              Codex / Antigravity / Claude / Grok Bot / MiniMax 五家额度重置与重置卡：月历、90 天统计、待生效预告与下次窗口推算
            </p>
          </div>
        </div>
        <NewsDeskNav />
      </div>

      <NewsResetProviderTabs
        providers={overview.providers}
        activeId={provider}
        onChange={setProvider}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-caption text-muted-foreground">
          {detail.provider.service} · {detail.provider.description}
        </p>
        <button
          type="button"
          onClick={refresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-caption font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          <RefreshCw className={isLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden />
          {isLoading ? '加载中…' : '刷新'}
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl bg-orange-500/10 px-4 py-3 text-body-sm text-orange-700 dark:text-orange-300">
          {error}（保留上一次成功加载的数据；可点「刷新」重试）
        </div>
      ) : null}

      <NewsResetSummary detail={detail} />

      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="space-y-3">
          <NewsResetCalendar events={events} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
          <NewsResetActivityList activities={detail.snapshot.activities} />
        </div>

        <section className="space-y-2.5" aria-label="重置事件列表">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <h2 className="text-title font-semibold tracking-tight text-foreground">
                {selectedDay ? `${selectedDay} 的重置记录` : '全部重置记录'}
              </h2>
              <p className="mt-0.5 text-caption text-muted-foreground">
                共 {visibleEvents.length} 条 · 按归属日倒序，含官方原帖、中文译文、确认状态与适用范围
              </p>
            </div>
            {selectedDay ? (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="rounded-md bg-muted px-2 py-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
              >
                清空日期筛选
              </button>
            ) : null}
          </div>

          {isLoading && events.length === 0 ? (
            <div className="space-y-2.5" role="status" aria-label="加载中">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : visibleEvents.length === 0 ? (
            <div className="rounded-2xl bg-card px-4 py-8 text-center text-body-sm text-muted-foreground">
              {selectedDay
                ? '这一天没有重置记录，可清空日期筛选查看全部。'
                : '该服务的重置快照尚未同步，或近 90 天暂无记录；稍后点「刷新」再试。'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleEvents.map((event) => (
                <NewsResetEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </section>
      </div>

      <NewsResetCrossTimeline overview={overview} onSwitchProvider={setProvider} />
      <NewsResetRules provider={detail.provider} />
    </PageShell>
  )
}