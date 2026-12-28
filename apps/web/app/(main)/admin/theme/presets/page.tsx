// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 自定义主题色板配置与实时预览(色值即主题域数据,通过 --color-line-container 映射,不是宿主 UI 描边)

'use client'

import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { AiAlert } from '@/components/ai/ai-assist'

interface Preset {
  id: string
  name: string
  baseColor: string
  accentColor: string
  bgColor: string
  textColor: string
  borderColor: string
  radius: number
}

type PresetDef = Omit<Preset, 'name'> & { nameKey: string }

const DEFAULT_PRESETS: PresetDef[] = [
  {
    id: 'default',
    nameKey: 'nameDefault',
    baseColor: '#ffffff',
    accentColor: '#456f88',
    bgColor: '#ffffff',
    textColor: '#1f2937',
    borderColor: '#e5e7eb',
    radius: 8,
  },
  {
    id: 'ocean',
    nameKey: 'nameOcean',
    baseColor: '#e0e0e0',
    accentColor: '#456f88',
    bgColor: '#ebebeb',
    textColor: '#2c4a5e',
    borderColor: '#c3dbe8',
    radius: 12,
  },
  {
    id: 'forest',
    nameKey: 'nameForest',
    baseColor: '#dcfce7',
    accentColor: '#16a34a',
    bgColor: '#f0fdf4',
    textColor: '#14532d',
    borderColor: '#bbf7d0',
    radius: 10,
  },
  {
    id: 'sunset',
    nameKey: 'nameSunset',
    baseColor: '#fed7aa',
    accentColor: '#f97316',
    bgColor: '#fff7ed',
    textColor: '#7c2d12',
    borderColor: '#fed7aa',
    radius: 14,
  },
  {
    id: 'aurora',
    nameKey: 'nameAurora',
    baseColor: '#ddd6fe',
    accentColor: '#8b5cf6',
    bgColor: '#f5f3ff',
    textColor: '#4c1d95',
    borderColor: '#ddd6fe',
    radius: 16,
  },
  {
    id: 'retro',
    nameKey: 'nameRetro',
    baseColor: '#fef3c7',
    accentColor: '#a16207',
    bgColor: '#fffbeb',
    textColor: '#451a03',
    borderColor: '#fde68a',
    radius: 4,
  },
  {
    id: 'minimal',
    nameKey: 'nameMinimal',
    baseColor: '#ffffff',
    accentColor: '#000000',
    bgColor: '#ffffff',
    textColor: '#000000',
    borderColor: '#000000',
    radius: 2,
  },
  {
    id: 'business',
    nameKey: 'nameBusiness',
    baseColor: '#e2e8f0',
    accentColor: '#475569',
    bgColor: '#f8fafc',
    textColor: '#0f172a',
    borderColor: '#cbd5e1',
    radius: 6,
  },
  {
    id: 'vibrant',
    nameKey: 'nameVibrant',
    baseColor: '#fce7f3',
    accentColor: '#ec4899',
    bgColor: '#fdf2f8',
    textColor: '#831843',
    borderColor: '#fbcfe8',
    radius: 12,
  },
  {
    id: 'elegant',
    nameKey: 'nameElegant',
    baseColor: '#f5f5f4',
    accentColor: '#78716c',
    bgColor: '#fafaf9',
    textColor: '#1c1917',
    borderColor: '#e7e5e4',
    radius: 8,
  },
]

export default function PresetsPage() {
  const t = useTranslations('admin.themePresetsPage')
  const router = useRouter()
  const defaultPresets: Preset[] = React.useMemo(
    () => DEFAULT_PRESETS.map(({ nameKey, ...p }) => ({ ...p, name: t(nameKey) })),
    [t],
  )
  const [presets, setPresets] = React.useState<Preset[]>(defaultPresets)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [appliedId, setAppliedId] = React.useState<string | null>(null)

  React.useEffect(() => {
    fetchApi<Preset[]>('/api/admin/themes/presets').then((r) => {
      if (r.success && r.data && r.data.length) setPresets(r.data)
      setLoading(false)
    })
  }, [])

  async function apply(p: Preset) {
    setError(null)
    const r = await fetchApi('/api/admin/themes/apply-preset', {
      method: 'POST',
      body: JSON.stringify({ presetId: p.id }),
    })
    if (r.success) setAppliedId(p.id)
    else setError(r.error ?? t('applyFailed'))
  }

  async function copyEdit(p: Preset) {
    const r = await fetchApi<{ id?: string }>('/api/admin/themes', {
      method: 'POST',
      body: JSON.stringify({ ...p, name: t('copyName', { name: p.name }) }),
    })
    if (r.success && r.data?.id) router.push(`/admin/theme/edit/${r.data.id}`)
    else if (r.success) router.push('/admin/theme')
    else setError(r.error ?? t('copyFailed'))
  }

  if (loading)
    return (
      <div>
        <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
      </div>
    )

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('pageTitle')} subtitle={t('subtitle')} />

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.theme.presets.error' }}
          variant="danger"
          description={error}
        />
      )}

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {presets.map((p) => (
          <Card key={p.id}>
            <div
              className="flex h-28 items-center justify-center"
              style={{
                backgroundColor: p.bgColor,
                color: p.textColor,
                borderRadius: p.radius,
              }}
            >
              <div className="text-center">
                <p className="text-base font-semibold">{p.name}</p>
                <span
                  className="mt-2 inline-block rounded-md px-3 py-1 text-label"
                  style={{ backgroundColor: p.accentColor, color: '#fff' }}
                >
                  Button
                </span>
              </div>
            </div>
            <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
              <div className="flex gap-1">
                {[p.baseColor, p.accentColor, p.borderColor].map((c, i) => (
                  <span
                    key={i}
                    className="h-4 w-4 rounded border border-line-container"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => copyEdit(p)}>
                  <Copy className="h-3.5 w-3.5" />
                  {t('copyEdit')}
                </Button>
                <Button size="sm" onClick={() => apply(p)}>
                  {appliedId === p.id ? <Check className="h-3.5 w-3.5" /> : null}
                  {appliedId === p.id ? t('applied') : t('apply')}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠