// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 自定义主题色板配置与实时预览(色值即主题域数据,通过 --color-stroke-default 映射,不是宿主 UI 描边)

'use client'

import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useRouter, useParams } from 'next/navigation'
import { Save, Trash2, Copy, Loader2 } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { ErrorState } from '@/components/common/ErrorState'
import { PageShell, AdminPageTitle } from '@/components/common'

interface ThemeForm {
  name: string
  description: string
  baseColor: string
  accentColor: string
  bgColor: string
  textColor: string
  borderColor: string
  radius: string
  font: string
}

type Theme = ThemeForm & { id: string; isActive: boolean }

const EMPTY_FORM: ThemeForm = {
  name: '',
  description: '',
  baseColor: '#ffffff',
  accentColor: '#456f88',
  bgColor: '#ffffff',
  textColor: '#1f2937',
  borderColor: '#e5e7eb',
  radius: '8',
  font: 'system-ui',
}

const FONTS = ['system-ui', 'PingFang SC', 'Microsoft YaHei', 'Arial', 'Helvetica', 'Georgia']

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
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded-md border border-stroke-default bg-transparent"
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

export default function EditThemePage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id
  const [form, setForm] = React.useState<ThemeForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  // 详情取不到就不能给空色板:管理员一保存会把线上主题色洗成默认值
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  const set = <K extends keyof ThemeForm>(k: K, v: ThemeForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    void (async () => {
      try {
        const r = await fetchApi<Theme>(`/api/admin/themes/${id}`)
        if (cancelled) return
        if (!r.success || !r.data) {
          setLoadError(r.error ?? '加载失败')
          return
        }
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
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : '加载失败')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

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

  if (loadError)
    return (
      <PageShell adminSurface className="space-y-4">
        <AdminPageTitle>编辑主题</AdminPageTitle>
        <ErrorState
          message="主题加载失败"
          hint={`${loadError}（为避免用默认色板覆盖原主题，已停止加载编辑表单）`}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </PageShell>
    )

  return (
    <PageShell adminSurface className="space-y-4">
      <AdminPageTitle>编辑主题</AdminPageTitle>

      <form onSubmit={submit} className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">基础信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-label">主题名称 *</Label>
              <Input value={form.name} onChange={(e) => set('name', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-label">描述</Label>
              <Input
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <ColorField
                label="基础色"
                value={form.baseColor}
                onChange={(v) => set('baseColor', v)}
              />
              <ColorField
                label="强调色"
                value={form.accentColor}
                onChange={(v) => set('accentColor', v)}
              />
              <ColorField label="背景色" value={form.bgColor} onChange={(v) => set('bgColor', v)} />
              <ColorField
                label="文字色"
                value={form.textColor}
                onChange={(v) => set('textColor', v)}
              />
              <ColorField
                label="边框色"
                value={form.borderColor}
                onChange={(v) => set('borderColor', v)}
              />
              <div className="space-y-1.5">
                <Label className="text-label">圆角 (px)</Label>
                <Input
                  type="number"
                  value={form.radius}
                  onChange={(e) => set('radius', e.target.value)}
                  className="h-8"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-label">字体</Label>
              <NativeSelect
                value={form.font}
                onChange={(e) => set('font', e.target.value)}
                className="h-9 w-full rounded-md border border-stroke-default bg-transparent px-3 text-body"
              >
                {FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">预览</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="space-y-3 p-3"
              style={{
                backgroundColor: form.bgColor,
                color: form.textColor,
                borderRadius: Number(form.radius) || 0,
                borderColor: form.borderColor,
                borderWidth: 1,
                fontFamily: form.font,
              }}
            >
              <p className="section-title">示例标题</p>
              <p className="text-body opacity-80">这是一段示例正文,展示当前主题的视觉效果。</p>
              <span
                className="inline-block rounded-md px-3 py-1 text-label font-medium"
                style={{ backgroundColor: form.accentColor, color: '#fff' }}
              >
                主按钮
              </span>
            </div>

            {err && (
              <ErrorState message="主题保存失败" hint={err} dense className="mt-3" />
            )}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" />
                删除
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyAsNew}
                disabled={saving}
              >
                <Copy className="h-4 w-4" />
                复制为新主题
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="h-4 w-4" />
                保存
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
