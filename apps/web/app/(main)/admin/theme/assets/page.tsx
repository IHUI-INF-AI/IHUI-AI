// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import Image from 'next/image'
import { Upload, Image as ImageIcon } from 'lucide-react'

import { Input, Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'

interface Asset {
  id: string
  type: 'logo-light' | 'logo-dark' | 'favicon' | 'image'
  url: string
  name?: string
}

export default function AssetsPage() {
  const t = useTranslations('admin.themeAssetsPage')
  const UPLOAD_TYPES: { label: string; type: Asset['type'] }[] = [
    { label: t('logoLight'), type: 'logo-light' },
    { label: t('logoDark'), type: 'logo-dark' },
    { label: 'Favicon', type: 'favicon' },
  ]
  const [assets, setAssets] = React.useState<Asset[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const refs = React.useRef<Record<string, HTMLInputElement | null>>({})
  const imageRef = React.useRef<HTMLInputElement>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    const r = await fetchApi<Asset[]>('/api/admin/themes/assets')
    if (!r.success) setError(r.error ?? t('loadFailed'))
    else setAssets(r.data ?? [])
    setLoading(false)
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  async function upload(type: Asset['type'], file: File) {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('type', type)
    const r = await fetchApi('/api/admin/themes/assets', { method: 'POST', body: fd })
    if (r.success) load()
    else setError(r.error ?? t('uploadFailed'))
  }

  async function remove(id: string) {
    if (!(await confirmDialog({ title: t('confirmDelete') }))) return
    const r = await fetchApi(`/api/admin/themes/assets/${id}`, { method: 'DELETE' })
    if (r.success) load()
  }

  const findByType = (t: Asset['type']) => assets.find((a) => a.type === t)
  const images = assets.filter((a) => a.type === 'image')

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      {loading && <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />}
      {error && (
        <ErrorState
          message={t('loadFailedTitle')}
          hint={error}
          onRetry={() => void load()}
          retryLabel={t('retry')}
          dense
        />
      )}

      <Card>
        <CardContent className="min-[640px]:p-3 grid grid-cols-1 gap-4 p-3 min-[640px]:grid-cols-3">
          {UPLOAD_TYPES.map(({ label, type }) => {
            const cur = findByType(type)
            return (
              <div key={type} className="space-y-2">
                <p className="text-label font-medium text-muted-foreground">{label}</p>
                <div className="flex items-center gap-3">
                  <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-md bg-muted">
                    {cur ? (
                      <Image
                        src={cur.url}
                        alt={label}
                        fill
                        sizes="64px"
                        className="object-contain"
                        unoptimized
                      />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" onClick={() => refs.current[type]?.click()}>
                      <Upload className="h-3.5 w-3.5" />
                      {t('upload')}
                    </Button>
                    {cur && (
                      <RowDeleteButton
                        aria-label={t('del')}
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(cur.id)}
                        tone="default"
                        iconClassName="h-4 w-4"
                      />
                    )}
                  </div>
                  <Input
                    ref={(el) => {
                      refs.current[type] = el
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) upload(type, f)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="flex items-center justify-between">
            <p className="text-body font-medium">{t('brandLibrary')}</p>
            <Button variant="outline" size="sm" onClick={() => imageRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {t('uploadImage')}
            </Button>
            <Input
              ref={imageRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                Array.from(e.target.files ?? []).forEach((f) => upload('image', f))
                e.target.value = ''
              }}
            />
          </div>
          {images.length === 0 ? (
            <p className="py-6 text-center text-label text-muted-foreground">{t('noImages')}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 min-[640px]:grid-cols-4 min-[768px]:grid-cols-6">
              {images.map((a) => (
                <div
                  key={a.id}
                  className="group relative aspect-square overflow-hidden rounded-md bg-muted"
                >
                  <Image
                    src={a.url}
                    alt={a.name ?? ''}
                    fill
                    sizes="120px"
                    className="object-cover"
                    unoptimized
                  />
                  <RowDeleteButton
                    size="icon-3xs"
                    aria-label={t('delImage')}
                    onClick={() => remove(a.id)}
                    className="absolute right-1 top-1 bg-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    variant="icon-muted"
                    tone="default"
                    iconClassName={null}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
