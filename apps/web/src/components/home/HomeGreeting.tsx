// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { GraduationCap } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'

type GreetingKey = 'greetingMorning' | 'greetingNoon' | 'greetingAfternoon' | 'greetingEvening'

function greetingKey(): GreetingKey {
  const h = new Date().getHours()
  if (h < 11) return 'greetingMorning'
  if (h < 13) return 'greetingNoon'
  if (h < 18) return 'greetingAfternoon'
  return 'greetingEvening'
}

/**
 * 工作台问候 — 对齐移动首页 HomeScreen 的头部:时段问候 + 昵称 + 欢迎语。
 *
 * 时段由客户端 new Date() 计算;服务端渲染时段可能不同,故对标题加
 * suppressHydrationWarning,避免跨时区部署时首屏 hydration 冲突。
 */
export function HomeGreeting() {
  const t = useTranslations('home')
  const user = useAuthStore((s) => s.user)
  const key = greetingKey()
  const greeting =
    key === 'greetingMorning'
      ? t('greetingMorning')
      : key === 'greetingNoon'
        ? t('greetingNoon')
        : key === 'greetingAfternoon'
          ? t('greetingAfternoon')
          : t('greetingEvening')

  const displayName = (user?.nickname || t('guest')).trim()

  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-elevation-sm">
        <GraduationCap className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h1
          suppressHydrationWarning
          className="truncate text-heading font-bold leading-7 text-foreground"
        >
          <span className="font-medium text-muted-foreground">{greeting}，</span>
          <span>{displayName}</span>
        </h1>
        <p className="mt-0.5 text-body-sm text-muted-foreground">{t('welcome')}</p>
      </div>
    </div>
  )
}
