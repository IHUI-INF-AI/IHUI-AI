// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  GraduationCap,
  Image as ImageIcon,
  PenLine,
  Send,
  Sparkles,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { CAPABILITY_COUNT } from '@ihui/shared/capabilities'

import { StartCommandBar } from '@/components/start/start-command-bar'
import { StartReview } from '@/components/start/StartReview'
import { SchedulerBanner, type SchedulerSnapshot } from '@/components/publish/SchedulerBanner'
import { START_SERVICES, type StartService, type StartServiceIcon } from '@/config/start-services'
import { fetchApi } from '@/lib/api'
import {
  loadPoolAutoModel,
  OPTIMISTIC_POOL_MODEL_ID,
  rememberSelectedPoolModel,
} from '@/lib/pool-auto-model'
import { useAuthStore } from '@/stores/auth'
import { useChatStore } from '@/stores/chat'

const ICONS: Record<StartServiceIcon, LucideIcon> = {
  pen: PenLine,
  send: Send,
  chart: BarChart3,
  users: Users,
  book: BookOpen,
  image: ImageIcon,
  cap: GraduationCap,
  wrench: Wrench,
}

export default function StartClient() {
  const router = useRouter()
  const authToken = useAuthStore((s) => s.token)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [queue, setQueue] = React.useState<{
    draft: number
    scheduled: number
    failed: number
    running: number
  } | null>(null)
  const [overdue, setOverdue] = React.useState(0)
  const [nextScheduledAt, setNextScheduledAt] = React.useState<string | null>(null)
  const [scheduler, setScheduler] = React.useState<SchedulerSnapshot | undefined>()
  const [poolAutoModelId, setPoolAutoModelId] = React.useState<string | null>(null)

  // 八卡点击后要立刻进 /chat。提前预取路由数据，避免首点被 RSC 取数拖成“点了没反应”。
  React.useEffect(() => {
    router.prefetch('/chat')
  }, [router])

  React.useEffect(() => {
    if (!authToken && !isAuthenticated) return
    let cancelled = false
    void loadPoolAutoModel()
      .then((chosen) => {
        if (cancelled || !chosen) return
        setPoolAutoModelId(chosen.id)
      })
      .catch(() => {
        // 号池清单不可用不阻塞八卡:继续按原 auto 链路走。
      })
    return () => {
      cancelled = true
    }
  }, [authToken, isAuthenticated])

  const handoffToAgent = React.useCallback(
    async (service: StartService) => {
      if (!service.agentTool) return
      if (
        (!useChatStore.getState().currentModel ||
          useChatStore.getState().currentModel === 'auto') &&
        (authToken || isAuthenticated)
      ) {
        /**
         * 号池清单接口在真实号池规模下可能耗时数十秒。点击不能被它拖住：
         * 先最多等 1.2 秒拿真实选型，拿不到就乐观落到已登录态的首选模型，
         * 保证这一轮一定走号池通道而不是平台 auto。清单预取仍在后台继续。
         */
        /** 号池态用 null 表示"未取到"，而 store 的 currentModel 用 undefined 表示同一件事；
         *  这里先归一成 store 的口径，避免两套空值语义在赋值处打架（TS2322 的根因）。 */
        let chosenId: string | undefined = poolAutoModelId ?? undefined
        if (!chosenId) {
          const chosen = await Promise.race([
            loadPoolAutoModel(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
          ])
          chosenId = chosen?.id ?? OPTIMISTIC_POOL_MODEL_ID
          if (chosen) setPoolAutoModelId(chosen.id)
        }
        rememberSelectedPoolModel(chosenId)
        useChatStore.setState({ currentModel: chosenId, currentModelChannel: 'pool' })
      }
      useChatStore.setState({
        draftInput: service.agentPrompt,
        draftAutoSend: service.agentAutoSend,
        selectedTools: [service.agentTool],
      })
      router.push('/chat')
    },
    [authToken, isAuthenticated, poolAutoModelId, router],
  )

  React.useEffect(() => {
    let cancelled = false
    void fetchApi<{
      tasks?: {
        draft?: number
        scheduled?: number
        failed?: number
        running?: number
        overdue?: number
        nextScheduledAt?: string | null
      }
      scheduler?: SchedulerSnapshot
    }>('/api/publish/stats?days=30')
      .then((r) => {
        if (cancelled || !r.success || !r.data?.tasks) return
        setQueue({
          draft: r.data.tasks.draft ?? 0,
          scheduled: r.data.tasks.scheduled ?? 0,
          failed: r.data.tasks.failed ?? 0,
          running: r.data.tasks.running ?? 0,
        })
        setOverdue(r.data.tasks.overdue ?? 0)
        setNextScheduledAt(r.data.tasks.nextScheduledAt ?? null)
        setScheduler(r.data.scheduler)
      })
      .catch(() => {
        // 队列只是加速入口;统计不可用时静默隐藏,不阻塞八卡。
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <section className="max-w-2xl">
        <p className="text-caption font-medium tracking-wider text-muted-foreground">
          智汇AI · 一个入口
        </p>
        <h1 className="mt-2 text-display font-semibold tracking-tight sm:text-3xl">
          说一句话，剩下的交给 AI
        </h1>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">
          内容、发布、数据、账号，甚至定时自动化，一条链路从头做到尾。不想说，就从下面挑一件。
        </p>
        <StartCommandBar />
      </section>

      {queue && (
        <section className="mt-8" aria-labelledby="start-queue-title">
          {scheduler && (
            <div className="mb-3">
              <SchedulerBanner
                scheduler={scheduler}
                overdue={overdue}
                nextScheduledAt={nextScheduledAt}
              />
            </div>
          )}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="start-queue-title" className="text-body font-medium">
              近 30 天队列
            </h2>
            <span className="text-caption text-muted-foreground">按状态直达</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { key: 'draft', label: '待确认草稿', value: queue.draft, status: 'draft' },
              { key: 'scheduled', label: '已排期', value: queue.scheduled, status: 'scheduled' },
              { key: 'running', label: '发布中', value: queue.running, status: 'running' },
              { key: 'failed', label: '失败待处理', value: queue.failed, status: 'failed' },
            ].map((item) => (
              <Link
                key={item.key}
                href={`/publish/history?status=${item.status}`}
                className="block"
              >
                <Card className="transition-colors hover:bg-muted/40">
                  <CardContent className="p-4">
                    <div className="text-caption text-muted-foreground">{item.label}</div>
                    <div className="mt-1 text-display font-semibold tabular-nums">{item.value}</div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6" aria-label="最近 7 天复盘">
        <StartReview />
      </section>

      <section className="mt-10" aria-labelledby="start-services-title">
        <h2 id="start-services-title" className="text-body font-medium">
          或者，从一件事开始
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {START_SERVICES.map((service) => {
            const Icon = ICONS[service.icon]
            return (
              <div key={service.id} className="group h-full">
                <Card className="h-full transition-colors group-hover:bg-muted/40">
                  <CardContent className="flex h-full flex-col p-4">
                    <Link
                      href={service.href}
                      aria-label={`${service.title}：${service.desc}`}
                      className="flex flex-1 flex-col rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Icon className="h-5 w-5 text-primary" aria-hidden />
                      <h3 className="mt-3 text-body font-medium">{service.title}</h3>
                      <p className="mt-1 flex-1 text-caption leading-relaxed text-muted-foreground">
                        {service.desc}
                      </p>
                    </Link>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <Link
                        href={service.href}
                        className="inline-flex items-center gap-1 text-caption text-primary"
                      >
                        进入
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </Link>
                      {service.agentTool && (
                        <button
                          type="button"
                          data-testid={`start-agent-${service.id}`}
                          onClick={() => void handoffToAgent(service)}
                          title={
                            service.agentAutoSend
                              ? '点击后直接执行只读查询'
                              : '点击后预填指令，确认再发送'
                          }
                          aria-label={`${service.title}：交给 AI ${service.agentAutoSend ? '直接执行' : '预填后确认'}`}
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-caption font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {service.agentAutoSend ? 'AI 执行' : 'AI 预填'}
                          <Sparkles className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link
            href="/assets"
            className="inline-flex items-center gap-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
          >
            我的资产（账号·任务·素材·收益）
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
          <Link
            href="/capability-market"
            className="inline-flex items-center gap-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
          >
            查看全部能力（{CAPABILITY_COUNT} 项）
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
