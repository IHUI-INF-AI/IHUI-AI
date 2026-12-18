// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { Plus, Edit, Trash2, Loader2 } from 'lucide-react'

import { Button, Card, CardContent, Switch } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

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
  const [themes, setThemes] = React.useState<Theme[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const r = await fetchApi<Theme[]>('/api/admin/themes')
    if (r.success && r.data) setThemes(r.data)
    else if (!r.success) setError(r.error ?? '加载失败')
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
    if (!(await confirmDialog({ title: `确定删除主题"${t.name}"吗?` }))) return
    const r = await fetchApi(`/api/admin/themes/${t.id}`, { method: 'DELETE' })
    if (r.success) load()
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <div>
          <AdminPageTitle>主题列表</AdminPageTitle>
          <p className="page-subtitle">管理站点主题与外观配置</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/admin/theme/create">
            <Plus className="h-4 w-4" />
            创建主题
          </Link>
        </Button>
      </div>

      {loading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      {error && (
        <ErrorState
          message="主题列表加载失败"
          hint={error}
          onRetry={() => void load()}
          retryLabel="重试"
          dense
        />
      )}

      {!loading && !error && themes.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-body text-muted-foreground">
            暂无主题,点击右上角&quot;创建主题&quot;开始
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
                  className="h-4 w-4 rounded border border-stroke-default"
                  style={{ backgroundColor: t.baseColor }}
                />
                <span
                  className="h-4 w-4 rounded border border-stroke-default"
                  style={{ backgroundColor: t.accentColor }}
                />
                <span
                  className="h-4 w-4 rounded border border-stroke-default"
                  style={{ backgroundColor: t.borderColor }}
                />
                <div className="ml-auto flex gap-1">
                  <Button aria-label="编辑主题" variant="ghost" size="icon" asChild>
                    <Link href={`/admin/theme/edit/${t.id}`}>
                      <Edit className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    aria-label="删除"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(t)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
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
