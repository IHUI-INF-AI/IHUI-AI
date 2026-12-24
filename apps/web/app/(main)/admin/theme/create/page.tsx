// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 自定义主题色板配置与实时预览(色值即主题域数据,通过 --color-line-container 映射,不是宿主 UI 描边)

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Save, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { navigateBackOr } from '@/lib/browser-back'
import { AdminPageContainer } from '@/components/common/AdminPageContainer'
import { AdminPageTitle } from '@/components/common'
import { EMPTY_THEME_FORM, ThemeEditorForm, type ThemeFormData } from '../theme-form'

export default function CreateThemePage() {
  const router = useRouter()
  const [form, setForm] = React.useState<ThemeFormData>(EMPTY_THEME_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)

  const set = <K extends keyof ThemeFormData>(k: K, v: ThemeFormData[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) {
      setErr('请输入主题名称')
      return
    }
    setSaving(true)
    const r = await fetchApi('/api/admin/themes', {
      method: 'POST',
      body: JSON.stringify({ ...form, radius: Number(form.radius) || 0 }),
    })
    setSaving(false)
    if (r.success) router.push('/admin/theme')
    else setErr(r.error ?? '保存失败')
  }

  return (
    <AdminPageContainer>
      <AdminPageTitle>创建主题</AdminPageTitle>
      <ThemeEditorForm
        form={form}
        setField={set}
        error={err}
        onSubmit={submit}
        errorCode="page.theme.create.error"
        previewTitle="实时预览"
        variant="create"
        actions={
          <>
            <Button
              type="button"
              variant="tertiary"
              size="sm"
              onClick={() => navigateBackOr(router, '/admin/theme')}
              disabled={saving}
            >
              <X className="h-4 w-4" />
              取消
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="h-4 w-4" />
              保存
            </Button>
          </>
        }
      />
    </AdminPageContainer>
  )
}
