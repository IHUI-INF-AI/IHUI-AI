// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiOrThrow } from '@/lib/api'

/** GET /api/zhihui-value/checkin/today 与 POST /api/zhihui-value/checkin 的共享口径。 */
export interface SignInToday {
  /** 业务日 YYYY-MM-DD（Asia/Shanghai，服务端下发） */
  date?: string
  signedIn: boolean
  consecutiveDays: number
  /** 单位：智汇值（账内整数，1 单位 = 1 智汇值） */
  todayReward: number
  /** 当前 7 天循环中的第几天（1-7） */
  cycleDay?: number
  /** 每轮天数 */
  cycleLength?: number
  /** 一轮内每天的奖励档位 */
  cycleRewards?: number[]
  week?: { date: string; day: number; reward: number; signed: boolean }[]
  todaySigned?: boolean
  streak?: number
  totalDays?: number
  monthlyDays?: number
  record?: { consecutiveDays: number; rewardPoints: number; signInDate?: string } | null
}

export interface SignInResult {
  record: { consecutiveDays: number; rewardPoints: number; signInDate?: string }
  points: { balanceCents: number; dailyCents?: number; availableCents?: number }
}

export const SIGN_IN_TODAY_QUERY_KEY = ['sign-in', 'today'] as const

export function useSignInToday(enabled = true) {
  return useQuery({
    queryKey: SIGN_IN_TODAY_QUERY_KEY,
    queryFn: () => apiOrThrow<SignInToday>('/api/zhihui-value/checkin/today'),
    enabled,
    staleTime: 30_000,
  })
}

export function useSignInMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiOrThrow<SignInResult>('/api/zhihui-value/checkin', { method: 'POST' }),
    onSuccess: (data) => {
      qc.setQueryData<SignInToday>(SIGN_IN_TODAY_QUERY_KEY, (old) =>
        old
          ? {
              ...old,
              signedIn: true,
              todaySigned: true,
              consecutiveDays: data.record.consecutiveDays,
              streak: data.record.consecutiveDays,
              todayReward: data.record.rewardPoints,
            }
          : old,
      )
      void qc.invalidateQueries({ queryKey: ['sign-in'] })
      void qc.invalidateQueries({ queryKey: ['zhihui-value'] })
      void qc.invalidateQueries({ queryKey: ['levels'] })
      void qc.invalidateQueries({ queryKey: ['home', 'user-stats'] })
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
