// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { uploadFileMultipart } from '@ihui/api-client'
import { apiOrThrow } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'
import { CirclePostScreen, type CirclePostImage } from '@ihui/rn-app/pilot'

interface CirclesData {
  list: Array<{ id: string; name: string }>
  total: number
}

/**
 * 圈子发帖承载器:圈子列表 / 上传链路 / 提交注入,渲染体走共享屏 CirclePostScreen。
 *
 * 图片链路:屏只发「点选」信号(onPickImage 无参),本承载器用隐藏 file input 接住,
 * 走跨端同源的 uploadFileMultipart()(RN 与浏览器同实现)拿 URL 后回填 images。
 * 旧 Web 页用一体式 ImageUpload 受控组件,屏没有那个槽位 —— 用「信号 + 上传 + 回填」
 * 的等价链路替代,不牺牲任何可用性(选图/预览/删除/≤9 张全在屏内)。
 */
export default function CirclePostPage() {
  const router = useRouter()
  const t = useTranslations()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()

  const fileRef = useRef<HTMLInputElement | null>(null)
  const [circleId, setCircleId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [images, setImages] = useState<CirclePostImage[]>([])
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
        const msg = t('circlePostPage.errorCircleRequired')
        setError(msg)
        throw new Error(msg)
      }
      if (!title.trim() || !content.trim()) {
        const msg = t('circlePostPage.errorTitleContentRequired')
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
          if (!r.success) throw new Error(r.error ?? t('circlePostPage.uploadFailed'))
          // 后端回 { file: { id } },公开访问前缀 /uploads/<id>(同 ImageUpload 的 resolveUrl 口径)
          const url = `/uploads/${r.data.id}`
          setImages((prev) => (prev.length >= 9 ? prev : [...prev, { key: url, uri: url }]))
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('circlePostPage.uploadFailed'))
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
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFileChange}
        data-testid="circle-post-file"
      />
      <CirclePostScreen
        t={t}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        onBack={() => router.push('/community/circles')}
        circles={(circlesQ.data?.list ?? []).map((c) => ({ id: c.id, name: c.name }))}
        circlesLoading={circlesQ.isLoading}
        selectedCircleId={circleId}
        onSelectCircle={setCircleId}
        title={title}
        onTitleChange={setTitle}
        content={content}
        onContentChange={setContent}
        images={images}
        onPickImage={onPickImage}
        onRemoveImage={onRemoveImage}
        uploading={uploading}
        error={error}
        submitting={createMut.isPending}
        onSubmit={() => createMut.mutate()}
        onCancel={() => router.push('/community/circles')}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
