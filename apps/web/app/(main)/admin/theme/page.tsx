// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { Plus, Edit } from 'lucide-react'

import { Loading, Button, Card, CardContent, Switch } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { AiAlert } from '@/components/ai/ai-assist'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface Theme {
  id: string
  name: string
  description?: string
  baseColor: string
  accentColor: string
  bgColor: string
  textColor: string
  borderColor: string
  radius: number
  font?: string
  isActive: boolean
  createdAt?: string
}

export default function ThemeListPage() {
  const tr = useTranslations('admin.themePage') as unknown as TFn
  const [themes, setThemes] = React.useState<Theme[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const r = await fetchApi<Theme[]>('/api/admin/themes')
    if (r.success && r.data) setThemes(r.data)
    else if (!r.success) setError(r.error ?? tr('loadFailed'))
    setLoading(false)
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  async function toggleActive(t: Theme) {
    const r = await fetchApi(`/api/admin/themes/${t.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !t.isActive }),
    })
    if (r.success) load()
  }

  async function handleDelete(t: Theme) {
    if (!(await confirmDialog({ title: tr('deleteConfirm', { name: t.name }) }))) return
    const r = await fetchApi(`/api/admin/themes/${t.id}`, { method: 'DELETE' })
    if (r.success) load()
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageHeading title={tr('title')} subtitle={tr('subtitle')} />
        <Button size="sm" asChild>
          <Link href="/admin/theme/create">
            <Plus className="h-4 w-4" />
            {tr('create')}
          </Link>
        </Button>
      </div>

      {loading && <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />}
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.admin.theme.error' }}
          variant="danger"
          description={error}
        />
      )}

      {!loading && !error && themes.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-body text-muted-foreground">
            {tr('empty')}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {themes.map((t) => (
          <Card key={t.id} className="overflow-hidden">
            <div
              className="flex h-24 items-center justify-center"
              style={{
                backgroundColor: t.bgColor,
                color: t.textColor,
                borderRadius: t.radius,
                fontFamily: t.font,
              }}
            >
              <span className="text-base font-semibold">{t.name}</span>
            </div>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="line-clamp-2 section-title-sm">{t.name}</p>
                  {t.description && (
                    <p className="truncate text-label text-muted-foreground">{t.description}</p>
                  )}
                </div>
                <Switch checked={t.isActive} onCheckedChange={() => toggleActive(t)} />
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded border border-line-container"
                  style={{ backgroundColor: t.baseColor }}
                />
                <span
                  className="h-4 w-4 rounded border border-line-container"
                  style={{ backgroundColor: t.accentColor }}
                />
                <span
                  className="h-4 w-4 rounded border border-line-container"
                  style={{ backgroundColor: t.borderColor }}
                />
                <div className="ml-auto flex gap-1">
                  <Button aria-label={tr('editAria')} variant="ghost" size="icon" asChild>
                    <Link href={`/admin/theme/edit/${t.id}`}>
                      <Edit className="h-4 w-4" />
                    </Link>
                  </Button>
                  <RowDeleteButton
                    aria-label={tr('deleteAria')}
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(t)}
                    tone="default"
                    iconClassName="h-4 w-4"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠