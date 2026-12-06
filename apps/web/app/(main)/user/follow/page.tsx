// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import type { FollowUserItem } from '@ihui/rn-app/pilot'
import { FollowScreen } from '@ihui/rn-app/pilot'

import { AiAssistButton } from '@/components/ai/ai-assist'
import { AuthGatePrompt } from '@/components/common'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { apiOrThrow, fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { pushError } from '@/stores/error-banner'

/**
 * 我的关注(web 承载器):渲染体复用 FollowScreen。
 * 本文件只做:取数(404 视为空)/ 取关 mutation / 日期按 locale 格式化 / 登录态门 / 全局错误横幅。
 * 共享屏 2026-12-06 补 showTabs / metaOf / renderEmptyExtra 三槽后,
 * Web 不必为了共享多出并不存在的粉丝页签,空态仍挂 AiAssistButton(带诊断与计划两条腿)。
 */

interface FollowApiItem {
  id: string
  nickname?: string | null
  username?: string | null
  avatar?: string | null
  bio?: string | null
  createdAt?: string | null
}

export default function FollowPage() {
  const t = useTranslations('user.follow')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()
  const user = useAuthStore((s) => s.user)
  // 2026-10-15 登录态门:/api/users/:id/follows(本人) = 我的关注列表,未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()

  const { data, isLoading, error, isFetching, refetch } = useQuery({
    queryKey: ['user', 'follow', user?.id],
    enabled: allow && !!user?.id,
    queryFn: async (): Promise<FollowApiItem[]> => {
      const r = await fetchApi<{ list?: FollowApiItem[] } | FollowApiItem[]>(
        `/api/users/${user!.id}/follows`,
      )
      if (!r.success) {
        if (r.status === 404) return []
        throw new Error(r.error)
      }
      const d = r.data
      return Array.isArray(d) ? d : (d.list ?? [])
    },
  })

  // 2026-08-01 错误推送全局 banner(常驻 + 顶部滑下),替代 inline 英文错误显示
  React.useEffect(() => {
    if (error) pushError(error)
  }, [error])

  const unfollowMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('unfollowSuccess', { default: '已取消关注' }))
      void qc.invalidateQueries({ queryKey: ['user', 'follow', user?.id] })
      void qc.invalidateQueries({ queryKey: ['follows', 'following'] })
    },
    onError: (e: Error) => pushError(e),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const items: FollowUserItem[] = (data ?? []).map((f) => ({
    id: f.id,
    nickname: f.nickname ?? null,
    username: f.username ?? f.nickname ?? '',
    avatar: f.avatar ?? null,
    bio: f.bio ?? null,
    followedAt: f.createdAt ?? '',
  }))

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看我的关注" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-3">
      <FollowScreen
        t={tRoot}
        items={items}
        activeTab="following"
        onSelectTab={() => {}}
        loading={isLoading}
        refreshing={isFetching && !isLoading}
        loadingMore={false}
        error=""
        onRefresh={() => void refetch()}
        onLoadMore={() => {}}
        onUnfollow={(item) => unfollowMut.mutate(item.id)}
        onBack={() => router.back()}
        onNavigate={() => {
          /* 原页无站内跳转目标;端口仍须给以满足共享屏的必填端口断言 */
        }}
        onToast={(message, options) =>
          options?.kind === 'error' ? toast.error(message) : toast.success(message)
        }
        showTabs={false}
        emptyLabel={t('empty', { default: '目前还没有数据' })}
        metaOf={(item) =>
          item.followedAt && !Number.isNaN(new Date(item.followedAt).getTime())
            ? dateFmt.format(new Date(item.followedAt))
            : ''
        }
        renderEmptyExtra={() => (
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'user.follow_empty' }} />
        )}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
