// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Loader2, HelpCircle, MessageCircle } from 'lucide-react'
import { getAsks } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { pushError } from '@/stores/error-banner'
import { BackButton } from '@/components/common'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface AskItem {
  id: string
  title: string
  content?: string | null
  answersCount?: number | null
  status?: string | null
  createdAt: string
}

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  published: 'bg-green-500/10 text-green-600',
  resolved: 'bg-green-500/10 text-green-600',
  open: 'bg-blue-500/10 text-blue-600',
  closed: 'bg-muted text-muted-foreground',
}

export default function AskPage() {
  const t = useTranslations('user.ask')
  const locale = useLocale()
  const user = useAuthStore((s) => s.user)
  // 2026-10-15 登录态门:/api/asks?authorId= = 当前用户的提问,未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['user', 'ask', user?.id],
    enabled: allow && !!user?.id,
    queryFn: async (): Promise<AskItem[]> => {
      const r = await getAsks({ authorId: user!.id })
      if (!r.success) {
        if (r.status === 404) return []
        throw new Error(r.error)
      }
      return r.data.list ?? []
    },
  })

  // 2026-08-01 错误推送全局 banner(常驻 + 顶部滑下),替代 inline 英文错误显示
  React.useEffect(() => {
    if (error) pushError(error)
  }, [error])

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const items = data ?? []

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      {isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading', { default: '加载中...' })}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <HelpCircle className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty', { default: '目前还没有数据' })}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'user.ask_empty' }} />
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border bg-card p-3 transition-colors hover:bg-muted/30"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-body font-semibold">{item.title}</p>
                  {item.status ? (
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium ${
                        STATUS_STYLE[item.status] ?? STATUS_STYLE.draft
                      }`}
                    >
                      {item.status}
                    </span>
                  ) : null}
                </div>
                {item.content ? (
                  <p className="line-clamp-2 break-words text-label text-muted-foreground">
                    {item.content}
                  </p>
                ) : null}
                <div className="flex items-center gap-3 text-label text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    {item.answersCount ?? 0}
                  </span>
                  {item.createdAt ? (
                    <span className="ml-auto">{dateFmt.format(new Date(item.createdAt))}</span>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
