// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ImagePlus, Loader2, X } from 'lucide-react'

import { uploadFileMultipart } from '@ihui/api-client'
import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, Input, NativeSelect, Textarea } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

interface CirclesData {
  list: Array<{ id: string; name: string }>
  total: number
}

/** 圈子发帖（Web 原生版，2026-12-20 收口）。 */
export default function CirclePostPage() {
  const router = useRouter()
  const t = useTranslations('circlePostPage')
  const qc = useQueryClient()

  const fileRef = useRef<HTMLInputElement | null>(null)
  const [circleId, setCircleId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [images, setImages] = useState<Array<{ key: string; uri: string }>>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const circlesQ = useQuery({
    queryKey: ['circles', 'for-post'],
    queryFn: () => apiOrThrow<CirclesData>('/api/circles?page=1&pageSize=100'),
  })

  const createMut = useMutation({
    mutationFn: async () => {
      setError(null)
      if (!circleId) {
        const msg = t('errorCircleRequired')
        setError(msg)
        throw new Error(msg)
      }
      if (!title.trim() || !content.trim()) {
        const msg = t('errorTitleContentRequired')
        setError(msg)
        throw new Error(msg)
      }
      return apiOrThrow<{ post: { id: string } }>(`/api/circles/${circleId}/posts`, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          images: images.length > 0 ? images.map((i) => i.uri) : undefined,
        }),
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['circle-posts'] })
      void qc.invalidateQueries({ queryKey: ['circles'] })
      router.push(`/community/circles/${circleId}`)
    },
    onError: (e: Error) => setError(e.message),
  })

  const onPickImage = useCallback(() => {
    fileRef.current?.click()
  }, [])

  const onFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? [])
      e.target.value = ''
      if (files.length === 0) return
      setUploading(true)
      setError(null)
      try {
        for (const file of files) {
          const r = await uploadFileMultipart(file)
          if (!r.success) throw new Error(r.error ?? t('uploadFailed'))
          const url = `/uploads/${r.data.id}`
          setImages((prev) => (prev.length >= 9 ? prev : [...prev, { key: url, uri: url }]))
        }
      } catch (err) {
        setError(errorMessageOr(err, t('uploadFailed')))
      } finally {
        setUploading(false)
      }
    },
    [t],
  )

  const onRemoveImage = useCallback((key: string) => {
    setImages((prev) => prev.filter((i) => i.key !== key))
  }, [])

  return (
    <PageShell backFallbackHref="/community/circles" className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          {t('title')}
        </p>
        <h1 className="text-display font-semibold tracking-tight">{t('cardTitle')}</h1>
      </header>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-5">
          <div className="space-y-2">
            <label htmlFor="circle-select" className="text-label font-medium text-muted-foreground">
              {t('selectCircle')}
            </label>
            <NativeSelect
              id="circle-select"
              value={circleId}
              onChange={(e) => setCircleId(e.target.value)}
              disabled={circlesQ.isLoading}
            >
              <option value="">{t('selectCircle')}</option>
              {(circlesQ.data?.list ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-2">
            <label htmlFor="post-title" className="text-label font-medium text-muted-foreground">
              {t('titleLabel')}
            </label>
            <Input
              id="post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('titlePlaceholder')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="post-content" className="text-label font-medium text-muted-foreground">
              {t('contentLabel')}
            </label>
            <Textarea
              id="post-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('contentPlaceholder')}
              rows={6}
            />
          </div>

          <div className="space-y-2">
            <p className="text-label font-medium text-muted-foreground">{t('images')}</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={onFileChange}
              data-testid="circle-post-file"
            />
            <div className="grid grid-cols-3 gap-2 min-[640px]:grid-cols-5">
              {images.map((img) => (
                <div
                  key={img.key}
                  className="relative aspect-square overflow-hidden rounded-lg bg-muted bg-cover bg-center"
                  style={{ backgroundImage: `url(${img.uri})` }}
                >
                  <button
                    type="button"
                    onClick={() => onRemoveImage(img.key)}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-background/80 text-foreground"
                    aria-label={t('cancel')}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {images.length < 9 ? (
                <button
                  type="button"
                  onClick={onPickImage}
                  disabled={uploading}
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md bg-muted/50 text-label text-muted-foreground transition-colors hover:bg-muted"
                >
                  {uploading ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span>{images.length}/9</span>
                </button>
              ) : null}
            </div>
          </div>

          {error ? (
            <div className="rounded-xl bg-destructive/10 p-3 text-body text-destructive">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button disabled={createMut.isPending || uploading} onClick={() => createMut.mutate()}>
              {createMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {t('submit')}
            </Button>
            <Button variant="tertiary" onClick={() => router.push('/community/circles')}>
              {t('cancel')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
