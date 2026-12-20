// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Bell } from 'lucide-react'

import { getUnreadCount } from '@ihui/api-client'
import { TOPBAR_BTN_BASE, TOPBAR_BTN_W9 } from '@/lib/nav-styles'
import { Tooltip } from '@/components/feedback'
import { useAuthStore } from '@/stores/auth'

/**
 * 顶栏通知铃铛(2026-12-04 修报告 P1-29)。
 *
 * 此前全站顶栏/侧栏都没有通知入口,用户只能「个人中心 → 通知」绕行。
 * 登录后才查询未读数;匿名不请求,避免首页多一条注定 401 的请求。
 * 手机端(<640)隐藏:底栏五 tab 已有「我的」,顶栏图标已过密(P1-11),不在此再加一枚。
 */
export function TopBarNotificationBell() {
  const t = useTranslations('nav')
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const unreadQ = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const res = await getUnreadCount()
      if (!res.success || !res.data) throw new Error(res.error || '通知加载失败')
      return res.data
    },
    enabled: isAuthenticated,
    staleTime: 30_000,
    retry: false,
  })
  const total = unreadQ.data?.total ?? 0
  const label = unreadQ.isError ? t('notificationsLoadFailed') : t('notifications')

  if (!isAuthenticated) return null

  return (
    <Tooltip content={label}>
      <Link
        href="/notifications"
        aria-label={label}
        data-testid="topbar-notification-bell"
        className={`${TOPBAR_BTN_BASE} ${TOPBAR_BTN_W9} relative max-[639px]:hidden`}
      >
        <Bell />
        {unreadQ.isError ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-amber-500 px-1 text-size-badge font-semibold leading-none text-white"
          >
            !
          </span>
        ) : total > 0 ? (
          <span
            aria-hidden="true"
            className="bg-destructive text-destructive-foreground absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-size-badge font-semibold leading-none tabular-nums"
          >
            {total > 99 ? '99+' : total}
          </span>
        ) : null}
      </Link>
    </Tooltip>
  )
}
