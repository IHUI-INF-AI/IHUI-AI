// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import { Plus, Edit } from 'lucide-react'

import { Loading, Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { AiAlert } from '@/components/ai/ai-assist'

interface ColorScheme {
  id: string
  name: string
  colors: string[]
}

const EMPTY_FORM = { name: '', colors: ['#ffffff', '#456f88', '#1f2937'] }

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function ColorsPage() {
  const t = useTranslations('admin.themeColorsPage') as unknown as TFn
  const [list, setList] = React.useState<ColorScheme[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [editing, setEditing] = React.useState<ColorScheme | null>(null)
  const [form, setForm] = React.useState(EMPTY_FORM)
  const [showForm, setShowForm] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    const r = await fetchApi<ColorScheme[]>('/api/admin/themes/colors')
    if (!r.success) setError(r.error ?? t('loadFailed'))
    else setList(r.data ?? [])
    setLoading(false)
  }, [t])

  React.useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(c: ColorScheme) {
    setEditing(c)
    setForm({ name: c.name, colors: c.colors.length ? c.colors : ['#ffffff'] })
    setShowForm(true)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    const body = { name: form.name, colors: form.colors }
    const r = editing
      ? await fetchApi(`/api/admin/themes/colors/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      : await fetchApi('/api/admin/themes/colors', { method: 'POST', body: JSON.stringify(body) })
    if (r.success) {
      setShowForm(false)
      load()
    }
  }

  async function remove(id: string) {
    if (!(await confirmDialog({ title: t('deleteConfirm') }))) return
    const r = await fetchApi(`/api/admin/themes/colors/${id}`, { method: 'DELETE' })
    if (r.success) load()
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageHeading title={t('pageTitle')} subtitle={t('subtitle')} />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('newScheme')}
        </Button>
      </div>

      {loading && <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />}
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.theme.colors.error' }}
          variant="danger"
          description={error}
        />
      )}

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {list.map((c) => (
          <Card key={c.id}>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <div className="flex items-center justify-between">
                <p className="truncate section-title-sm">{c.name}</p>
                <div className="flex gap-1">
                  <Button
                    aria-label={t('edit')}
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(c)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <RowDeleteButton
                    aria-label={t('delete')}
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(c.id)}
                    tone="default"
                    iconClassName="h-4 w-4"
                  />
                </div>
              </div>
              <div className="flex gap-1">
                {c.colors.map((color, i) => (
                  <Tooltip key={i} content={color}>
                    <div
                      className="h-8 flex-1 rounded border border-line-container"
                      style={{ backgroundColor: color }}
                    />
                  </Tooltip>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {showForm && (
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <form onSubmit={save} className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-label">{t('schemeName')}</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={t('namePlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-label">{t('palette')}</Label>
                <div className="flex flex-wrap gap-2">
                  {form.colors.map((color, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <Input
                        type="color"
                        value={color}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            colors: f.colors.map((c, idx) => (idx === i ? e.target.value : c)),
                          }))
                        }
                        className="inline-block h-8 w-10 cursor-pointer rounded-md border border-line-container bg-transparent p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                      <RowDeleteButton
                        aria-label={t('delete')}
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            colors: f.colors.filter((_, idx) => idx !== i),
                          }))
                        }
                        tone="default"
                        iconClassName="h-3.5 w-3.5"
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setForm((f) => ({ ...f, colors: [...f.colors, '#000000'] }))}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('add')}
                  </Button>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  onClick={() => {
                    setShowForm(false)
                    setForm(EMPTY_FORM)
                  }}
                >
                  {t('cancel')}
                </Button>
                <Button type="submit" size="sm">
                  {t('save')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
