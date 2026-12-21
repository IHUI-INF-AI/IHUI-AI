// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 自定义主题色板配置与实时预览(色值即主题域数据,通过 --color-line-container 映射,不是宿主 UI 描边)

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import { useRouter, useParams } from 'next/navigation'
import { Save, Copy, Loader2 } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { PageShell, AdminPageTitle } from '@/components/common'
import { EMPTY_THEME_FORM, ThemeEditorForm, type ThemeFormData } from '../../theme-form'

type Theme = ThemeFormData & { id: string; isActive: boolean }

export default function EditThemePage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id
  const [form, setForm] = React.useState<ThemeFormData>(EMPTY_THEME_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

  const set = <K extends keyof ThemeFormData>(k: K, v: ThemeFormData[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  React.useEffect(() => {
    fetchApi<Theme>(`/api/admin/themes/${id}`).then((r) => {
      if (!r.success) {
        setErr(r.error ?? '加载失败')
      } else {
        const d = r.data
        setForm({
          name: d.name,
          description: d.description,
          baseColor: d.baseColor,
          accentColor: d.accentColor,
          bgColor: d.bgColor,
          textColor: d.textColor,
          borderColor: d.borderColor,
          radius: String(d.radius ?? ''),
          font: d.font ?? 'system-ui',
        })
      }
      setLoading(false)
    })
  }, [id])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) {
      setErr('请输入主题名称')
      return
    }
    setSaving(true)
    const r = await fetchApi(`/api/admin/themes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...form, radius: Number(form.radius) || 0 }),
    })
    setSaving(false)
    if (r.success) router.push('/admin/theme')
    else setErr(r.error ?? '保存失败')
  }

  async function handleDelete() {
    if (!(await confirmDialog({ title: `确定删除主题"${form.name}"吗?` }))) return
    const r = await fetchApi(`/api/admin/themes/${id}`, { method: 'DELETE' })
    if (r.success) router.push('/admin/theme')
    else setErr(r.error ?? '删除失败')
  }

  async function copyAsNew() {
    setSaving(true)
    const r = await fetchApi('/api/admin/themes', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        name: `${form.name} (副本)`,
        radius: Number(form.radius) || 0,
      }),
    })
    setSaving(false)
    if (r.success) router.push('/admin/theme')
    else setErr(r.error ?? '复制失败')
  }

  if (loading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageTitle>编辑主题</AdminPageTitle>
      <ThemeEditorForm
        form={form}
        setField={set}
        error={err}
        onSubmit={submit}
        errorCode="page.edit.[id].error"
        previewTitle="预览"
        variant="edit"
        actions={
          <>
            <RowDeleteButton
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={saving}
              tone="default"
              iconClassName="h-4 w-4"
            >
              删除
            </RowDeleteButton>
            <Button type="button" variant="outline" size="sm" onClick={copyAsNew} disabled={saving}>
              <Copy className="h-4 w-4" />
              复制为新主题
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="h-4 w-4" />
              保存
            </Button>
          </>
        }
      />
    </PageShell>
  )
}
