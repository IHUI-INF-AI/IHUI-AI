// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// AI 健康板块（/hospital）：全身 3D 解剖点选 → 健康智能体对话 + 健康指标跟踪（手动记录 + 设备同步）。

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { HeartPulse, Stethoscope } from 'lucide-react'
import { getHealthOverview, type HealthOverviewResult } from '@ihui/api-client'
import {
  ANATOMY_LAYERS,
  type AnatomyLayerId,
  type AnatomySelection,
  type StructureBrief,
  resolveStructureBrief,
} from '@ihui/shared/health'
import { BackButton } from '@/components/common'
import { Container } from '@/components/layout'
import { HealthViewer } from '@/components/health/health-viewer'
import { HealthTracker } from '@/components/health/health-tracker'
import { StructureChat } from '@/components/health/structure-chat'
import { useLoginDialogStore } from '@/stores/login-dialog'

export default function HospitalPage() {
  const t = useTranslations('healthPage')
  const openLogin = useLoginDialogStore((s) => s.open)
  const [visibleLayers, setVisibleLayers] = React.useState<AnatomyLayerId[]>(() =>
    ANATOMY_LAYERS.filter((l) => l.defaultVisible).map((l) => l.id),
  )
  const [selection, setSelection] = React.useState<AnatomySelection | null>(null)
  const [data, setData] = React.useState<HealthOverviewResult | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [authRequired, setAuthRequired] = React.useState(false)
  const goLogin = React.useCallback(() => openLogin('login', '/hospital'), [openLogin])

  const load = React.useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getHealthOverview(30)
      if (!res.success) {
        if (res.status === 401) {
          setAuthRequired(true)
          setData(null)
          return
        }
        setAuthRequired(false)
        setError(res.error || t('loadFailed'))
        return
      }
      setAuthRequired(false)
      setData(res.data)
    } catch (e) {
      setError(errorMessageOr(e, t('loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void load()
  }, [load])

  const toggleLayer = React.useCallback((id: AnatomyLayerId) => {
    setVisibleLayers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const brief: StructureBrief | null = React.useMemo(
    () => (selection ? resolveStructureBrief(selection) : null),
    [selection],
  )

  return (
    <Container maxWidth="2xl" className="space-y-4 px-4 py-4">
      <BackButton />
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <HeartPulse className="h-6 w-6 text-primary" aria-hidden />
          {t('title')}
        </h1>
        <p className="font-[weight:inherit] text-body text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <HealthViewer
          selection={selection}
          brief={brief}
          visibleLayers={visibleLayers}
          onToggleLayer={toggleLayer}
          onSelect={setSelection}
        />
        <div className="min-h-[420px]">
          <StructureChat
            selection={selection}
            onSelect={setSelection}
            authRequired={authRequired}
            onLogin={goLogin}
            onSaved={() => void load()}
          />
        </div>
      </div>

      <HealthTracker
        data={data}
        loading={loading}
        error={error}
        authRequired={authRequired}
        onLogin={goLogin}
        onReload={() => void load()}
      />

      <p className="flex items-start gap-1.5 rounded-lg bg-muted/40 px-3 py-2 text-[11px] leading-4 text-muted-foreground">
        <Stethoscope className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        {t('disclaimer')}
      </p>
    </Container>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
