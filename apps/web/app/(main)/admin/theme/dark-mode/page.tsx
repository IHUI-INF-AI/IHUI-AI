// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 自定义主题色板配置与实时预览(色值即主题域数据,通过 --color-line-container 映射,不是宿主 UI 描边)

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Save, Moon } from 'lucide-react'

import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

interface DarkConfig {
  enabled: boolean
  bgColor: string
  textColor: string
  borderColor: string
  accentColor: string
}

const DEFAULT: DarkConfig = {
  enabled: false,
  bgColor: '#0f172a',
  textColor: '#f1f5f9',
  borderColor: '#1e293b',
  accentColor: '#07c160',
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-label">{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="inline-block h-8 w-10 cursor-pointer rounded-md border border-line-container bg-transparent p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 text-label"
        />
      </div>
    </div>
  )
}

export default function DarkModePage() {
  const t = useTranslations('admin.themeDarkMode')
  const [cfg, setCfg] = React.useState<DarkConfig>(DEFAULT)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const set = <K extends keyof DarkConfig>(k: K, v: DarkConfig[K]) =>
    setCfg((c) => ({ ...c, [k]: v }))

  React.useEffect(() => {
    fetchApi<DarkConfig>('/api/admin/themes/dark-mode').then((r) => {
      if (r.success && r.data) setCfg({ ...DEFAULT, ...r.data })
      else if (!r.success) setError(r.error ?? t('loadFailed'))
      setLoading(false)
    })
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const r = await fetchApi('/api/admin/themes/dark-mode', {
      method: 'PUT',
      body: JSON.stringify(cfg),
    })
    setSaving(false)
    if (!r.success) setError(r.error ?? t('saveFailed'))
  }

  if (loading)
    return (
      <PageShell adminSurface className="space-y-sm">
        <div>
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </div>
      </PageShell>
    )

  return (
    <PageShell adminSurface className="space-y-sm">
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center justify-between">
          <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
          <Button type="submit" size="sm" disabled={saving}>
            <Save className="h-4 w-4" />
            {t('save')}
          </Button>
        </div>

        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-primary" />
              <div>
                <p className="text-body font-medium">{t('globalEnable')}</p>
                <p className="text-label text-muted-foreground">{t('globalEnableDesc')}</p>
              </div>
            </div>
            <Switch checked={cfg.enabled} onCheckedChange={(v) => set('enabled', v)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('colors')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            <ColorField label={t('bg')} value={cfg.bgColor} onChange={(v) => set('bgColor', v)} />
            <ColorField
              label={t('text')}
              value={cfg.textColor}
              onChange={(v) => set('textColor', v)}
            />
            <ColorField
              label={t('border')}
              value={cfg.borderColor}
              onChange={(v) => set('borderColor', v)}
            />
            <ColorField
              label={t('accent')}
              value={cfg.accentColor}
              onChange={(v) => set('accentColor', v)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('previewTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div className="space-y-2 rounded-lg bg-white p-3 text-slate-900">
              <p className="section-title-sm">{t('light')}</p>
              <p className="text-label opacity-80">{t('sample')}</p>
              <span className="inline-block rounded-md bg-cta px-2 py-1 text-label text-cta-foreground">
                {t('primary')}
              </span>
            </div>
            <div
              className="space-y-2 rounded-lg p-3"
              style={{
                backgroundColor: cfg.bgColor,
                color: cfg.textColor,
                borderColor: cfg.borderColor,
                borderWidth: 1,
              }}
            >
              <p className="section-title-sm">{t('dark')}</p>
              <p className="text-label opacity-80">{t('sample')}</p>
              <span
                className="inline-block rounded-md px-2 py-1 text-label text-white"
                style={{ backgroundColor: cfg.accentColor }}
              >
                {t('primary')}
              </span>
            </div>
          </CardContent>
        </Card>

        {error && (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.theme.dark-mode.error' }}
            variant="danger"
            description={error}
          />
        )}
      </form>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
