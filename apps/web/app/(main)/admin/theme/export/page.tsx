// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Download, Upload } from 'lucide-react'

import {
  TapTarget,
  Input,
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  NativeSelect,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { AiAlert } from '@/components/ai/ai-assist'

interface Theme {
  id: string
  name: string
}

type ExportFormat = 'json' | 'css' | 'tailwind'

const FORMAT_LABELS: { value: ExportFormat; label: string }[] = [
  { value: 'json', label: 'JSON' },
  { value: 'css', label: 'CSS Variables' },
  { value: 'tailwind', label: 'Tailwind Config' },
]

export default function ExportPage() {
  const t = useTranslations('admin.themeExportPage')
  const [themes, setThemes] = React.useState<Theme[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [themeId, setThemeId] = React.useState('')
  const [format, setFormat] = React.useState<ExportFormat>('json')
  const [preview, setPreview] = React.useState('')
  const [importPreview, setImportPreview] = React.useState<string | null>(null)
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    fetchApi<Theme[]>('/api/admin/themes').then((r) => {
      if (r.success && r.data) {
        setThemes(r.data)
        if (r.data[0]) setThemeId(r.data[0].id)
      }
      setLoading(false)
    })
  }, [])

  async function genPreview() {
    if (!themeId) return
    setError(null)
    const r = await fetchApi<{ content: string }>(
      `/api/admin/themes/export?themeId=${themeId}&format=${format}`,
    )
    if (!r.success) setError(r.error ?? t('genFailed'))
    else if (r.data) setPreview(r.data.content)
  }

  async function download() {
    if (!themeId) return
    setError(null)
    const r = await fetchApi<{ content: string; filename?: string }>(
      `/api/admin/themes/export?themeId=${themeId}&format=${format}`,
    )
    if (!r.success || !r.data) {
      setError(!r.success ? (r.error ?? t('exportFailed')) : t('exportFailed'))
      return
    }
    const ext = format === 'json' ? 'json' : format === 'css' ? 'css' : 'js'
    const blob = new Blob([r.data.content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = r.data.filename ?? `theme-${themeId}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  function onImportFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? '')
      try {
        JSON.parse(text)
        setImportPreview(text)
      } catch {
        setError(t('invalidJson'))
      }
    }
    reader.readAsText(file)
  }

  async function confirmImport() {
    if (!importPreview) return
    setError(null)
    const r = await fetchApi('/api/admin/themes/import', {
      method: 'POST',
      body: JSON.stringify({ content: importPreview }),
    })
    if (r.success) {
      setImportPreview(null)
      const rr = await fetchApi<Theme[]>('/api/admin/themes')
      if (rr.success && rr.data) setThemes(rr.data)
    } else {
      setError(r.error ?? t('importFailed'))
    }
  }

  if (loading)
    return (
      <AdminPageContainer back={false}>
        <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
      </AdminPageContainer>
    )

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.theme.export.error' }}
          variant="danger"
          description={error}
        />
      )}

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('export')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-label">{t('selectTheme')}</Label>
              <NativeSelect
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 text-body"
              >
                {themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label className="text-label">{t('format')}</Label>
              <div className="flex gap-2">
                {FORMAT_LABELS.map((f) => (
                  <Button
                    key={f.value}
                    type="button"
                    variant={format === f.value ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFormat(f.value)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={genPreview}>
                {t('preview')}
              </Button>
              <Button type="button" size="sm" onClick={download}>
                <Download className="h-4 w-4" />
                {t('download')}
              </Button>
            </div>
            {preview && (
              <pre className="max-h-60 overflow-auto rounded-md bg-muted p-3 text-label">
                {preview}
              </pre>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('import')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <TapTarget asChild><div
              className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line-container border-dashed p-3 text-body text-muted-foreground"
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  fileRef.current?.click()
                }
              }}
            >
              <Upload className="h-6 w-6" />
              <span>{t('chooseJson')}</span>
              <Input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onImportFile(f)
                  e.target.value = ''
                }}
              />
            </div></TapTarget>
            {importPreview && (
              <>
                <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-label">
                  {importPreview}
                </pre>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="tertiary"
                    size="sm"
                    onClick={() => setImportPreview(null)}
                  >
                    {t('cancel')}
                  </Button>
                  <Button type="button" size="sm" onClick={confirmImport}>
                    {t('confirmImport')}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
