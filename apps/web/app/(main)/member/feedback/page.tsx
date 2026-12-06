// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 我的反馈页 — 承载器。
 *
 * 渲染体走共享屏:列表段 FeedbackHistoryScreen(类型/状态徽章、标题、内容、管理员回复、时间)、
 * 提交段 FeedbackScreen(类型/标题/内容/联系方式)。两屏自带 GlassPage 页头,tab 条经 topSlot
 * 插在页头下方(共享屏留的固定条位),不做嵌套容器 —— GlassScreen 是 flex:1 整屏布局,
 * 包一层 div 高度会塌。
 *
 * 取数:GET /api/feedbacks 列表;POST /api/feedbacks 新建(成功后切回列表并失效缓存)。
 * 登录门保留 Web 侧 AuthGatePrompt(平台特有)。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  FeedbackHistoryScreen,
  FeedbackScreen,
  type FeedbackHistoryItem,
  type FeedbackSubmitPayload,
} from '@ihui/rn-app/pilot'

type FeedbackType = 'bug' | 'suggestion' | 'question' | 'other'

interface FeedbackItem {
  id: string
  type: FeedbackType
  title: string
  content: string
  status: 'pending' | 'resolved' | 'closed'
  createdAt: string
  reply?: string | null
}

const TYPE_LABEL_KEYS: Record<string, string> = {
  bug: 'typeBug',
  suggestion: 'typeSuggestion',
  question: 'typeQuestion',
  other: 'typeOther',
}

const STATUS_LABEL_KEYS: Record<string, string> = {
  pending: 'statusPending',
  resolved: 'statusResolved',
  closed: 'statusClosed',
}

export default function MemberFeedbackPage() {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('member.feedback')
  const tRoot = useTranslations()
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const [tab, setTab] = React.useState<'list' | 'new'>('list')

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'feedback'],
    queryFn: () =>
      apiOrThrow<{ list: FeedbackItem[] }>('/api/feedbacks')
        .then((d) => d.list ?? [])
        .catch(() => [] as FeedbackItem[]),
    enabled: allow,
  })

  const createMut = useMutation({
    mutationFn: (input: FeedbackSubmitPayload) =>
      apiOrThrow<{ feedback: FeedbackItem }>('/api/feedbacks', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['member', 'feedback'] })
      setTab('list')
    },
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const items: FeedbackHistoryItem[] = React.useMemo(
    () =>
      (data ?? []).map((item) => ({
        id: item.id,
        type: item.type,
        status: item.status,
        title: item.title,
        content: item.content,
        reply: item.reply ?? null,
        createdAt: dateFmt.format(new Date(item.createdAt)),
      })),
    [data, dateFmt],
  )

  const labels = React.useMemo(
    () => ({
      type: Object.fromEntries(
        Object.entries(TYPE_LABEL_KEYS).map(([value, key]) => [value, t(key)]),
      ),
      status: Object.fromEntries(
        Object.entries(STATUS_LABEL_KEYS).map(([value, key]) => [value, t(key)]),
      ),
    }),
    [t],
  )

  /** tab 条经 topSlot 注入共享屏(页头下方固定条);样式用 Web 的 tailwind,不进共享层 */
  const tabsBar = (
    <div className="flex gap-1 rounded-lg border bg-muted/30 p-1">
      {(['list', 'new'] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => setTab(v)}
          className={
            'flex-1 rounded-md px-3 py-1.5 text-body font-medium transition-colors ' +
            (tab === v
              ? 'bg-background text-foreground shadow-elevation-sm'
              : 'text-muted-foreground hover:text-foreground')
          }
        >
          {v === 'list' ? t('tabList') : t('tabNew')}
        </button>
      ))}
    </div>
  )

  if (!allow) {
    return (
      <div className="px-4 py-6">
        <AuthGatePrompt message="请先登录后查看我的反馈" />
      </div>
    )
  }

  if (tab === 'list') {
    return (
      <FeedbackHistoryScreen
        t={tRoot}
        titleText={t('title')}
        items={items}
        loading={isLoading}
        refreshing={false}
        error={error ? (error as Error).message : ''}
        labels={labels}
        replyLabel={t('replyLabel', { reply: '{reply}' })}
        emptyText={t('empty')}
        topSlot={tabsBar}
        onRefresh={() => void qc.invalidateQueries({ queryKey: ['member', 'feedback'] })}
        onPressItem={() => undefined}
        onBack={() => router.back()}
      />
    )
  }

  return (
    <FeedbackScreen
      t={tRoot}
      titleText={t('title')}
      showTitleField
      titleFieldLabel={t('fieldTitle')}
      titleFieldPlaceholder={t('titlePlaceholder')}
      topSlot={tabsBar}
      onSubmit={async (payload) => {
        try {
          await createMut.mutateAsync(payload)
          return true
        } catch {
          return false
        }
      }}
      onBack={() => setTab('list')}
    />
  )
}
