// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'

import { SignUpScreen } from '@ihui/rn-app/pilot'
import type { SignUpRowView, SignUpStatusView } from '@ihui/rn-app/pilot'

import { fetchApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

interface SignUpItem {
  id: string
  targetTitle: string
  targetType?: string
  status?: string
  createdAt?: string
}

interface SignUpListResponse {
  list?: SignUpItem[]
  total?: number
}

const KNOWN_STATUS: readonly SignUpStatusView[] = ['draft', 'published', 'rejected', 'completed']

async function fetchSignUps(userId: string): Promise<SignUpItem[]> {
  const r = await fetchApi<SignUpListResponse>(`/api/sign-ups?userId=${userId}`)
  if (!r.success) return []
  return r.data?.list ?? []
}

/**
 * 我的报名(web 承载器):渲染体复用 SignUpScreen。
 *
 * 2026-12-06 收编:共享屏注释本来就写着「承载 web /user/sign-up」,行模型
 * (targetTitle/typeText/status/statusText/dateText)与 Web 逐字段对应。
 * 端内保留:登录门、userId 门控查询、locale 日期格式化、状态→四档映射与取词。
 * 原登记「Web 有报名表单」是把 /member/exam/sign-up 的形态错记到本页。
 */
export default function UserSignUpPage(): React.JSX.Element {
  const tRoot = useTranslations()
  const t = useTranslations('user.sign-up')
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const user = useAuthStore((s) => s.user)

  // 2026-10-15 登录态门:/api/sign-ups?userId= = 当前用户的报名记录,未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()

  const STATUS_LABEL: Record<string, string> = {
    draft: t('statusDraft'),
    published: t('statusPublished'),
    rejected: t('statusRejected'),
    completed: t('statusCompleted'),
  }

  const { data, isLoading } = useQuery({
    queryKey: ['user', 'sign-ups', user?.id],
    enabled: allow && !!user?.id,
    queryFn: () => fetchSignUps(user!.id),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const rows: SignUpRowView[] = (data ?? []).map((s) => {
    const raw = s.status ?? ''
    const status = (KNOWN_STATUS as readonly string[]).includes(raw)
      ? (raw as SignUpStatusView)
      : 'unknown'
    return {
      id: s.id,
      targetTitle: s.targetTitle,
      typeText: s.targetType ?? '',
      status,
      statusText: STATUS_LABEL[raw] ?? raw,
      dateText: s.createdAt ? dateFmt.format(new Date(s.createdAt)) : '',
    }
  })

  return (
    <div className="mx-auto w-full max-w-2xl px-2 py-2 min-[640px]:px-4 min-[640px]:py-4">
      <SignUpScreen
        t={tRoot}
        rows={rows}
        loading={isLoading}
        error={null}
        onBack={() => router.back()}
        labels={{
          title: t('title'),
          loading: t('loading', { default: '加载中…' }),
          empty: t('empty'),
        }}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
