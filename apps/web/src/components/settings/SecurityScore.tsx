// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ShieldCheck } from 'lucide-react'

import { Loading, Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { OverviewError } from './OverviewError'

interface ScoreItem {
  id: string
  name: string
  score: number
  maxScore: number
  status: 'good' | 'warning' | 'bad'
}

const ITEM_LABEL_KEYS: Record<string, string> = {
  password: 'score.items.password',
  two_factor: 'score.items.two_factor',
  email: 'score.items.email',
  phone: 'score.items.phone',
  third_party: 'score.items.third_party',
}

/**
 * 后端 GET /api/user/security-score 契约:{ score, level } (maxScore 固定 100,无明细)。
 * items 为可选扩展位:后端将来补充明细时前端零改动渲染。
 */
interface ScoreData {
  score: number
  maxScore?: number
  level: 'excellent' | 'high' | 'medium' | 'low'
  items?: ScoreItem[]
}

const levelColor = (level: ScoreData['level']) => {
  switch (level) {
    case 'excellent':
    case 'high':
      return 'var(--chart-success)'
    case 'medium':
      return 'var(--chart-3)'
    default:
      return 'var(--chart-4)'
  }
}

/**
 * 安全评分：综合密码强度、二因素、设备风险等维度，环形展示总分与各分项。
 */
export function SecurityScore() {
  const t = useTranslations('settings')
  const [data, setData] = React.useState<ScoreData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(false)
  const { allow } = useAuthGate()

  const load = React.useCallback(() => {
    if (!allow) {
      setLoading(false)
      return
    }
    setError(false)
    setLoading(true)
    void fetchApi<ScoreData>('/api/user/security-score')
      .then((res) => {
        if (res.success && res.data) setData(res.data)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [allow])

  React.useEffect(() => {
    load()
  }, [load])

  const circumference = 2 * Math.PI * 45
  const maxScore = data?.maxScore ?? 100
  const total = data?.score ?? 0
  const items = data?.items ?? []
  const ratio = maxScore > 0 ? total / maxScore : 0
  const dashOffset = circumference * (1 - ratio)
  const color = data ? levelColor(data.level) : 'var(--chart-text)'

  const levelLabel = (level: ScoreData['level']) => {
    const map: Record<ScoreData['level'], string> = {
      excellent: t('score.excellent'),
      high: t('score.high'),
      medium: t('score.medium'),
      low: t('score.low'),
    }
    return map[level]
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" />
          {t('score.title')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
          </div>
        ) : error ? (
          <OverviewError onRetry={load} />
        ) : data ? (
          <div className="flex flex-col gap-4 min-[640px]:flex-row min-[640px]:items-center">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-muted"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  style={{ stroke: color }}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-display font-bold" style={{ color }}>
                  {total}
                </span>
                <span className="font-[weight:inherit] text-label text-muted-foreground">
                  /{maxScore}
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-1.5 text-body font-medium" style={{ color }}>
                {levelLabel(data.level)}
              </div>
              {items.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="font-[weight:inherit] flex items-center justify-between text-label">
                    <span className="text-muted-foreground">
                      {ITEM_LABEL_KEYS[item.id] ? t(ITEM_LABEL_KEYS[item.id]!) : item.name}
                    </span>
                    <span className="font-mono">
                      {item.score}/{item.maxScore}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
                    <div
                      className="h-full rounded-md transition-all"
                      style={{
                        width: `${item.maxScore > 0 ? (item.score / item.maxScore) * 100 : 0}%`,
                        backgroundColor:
                          item.status === 'good'
                            ? 'var(--chart-success)'
                            : item.status === 'warning'
                              ? 'var(--chart-3)'
                              : 'var(--chart-4)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            {t('score.empty')}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
