// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ChangeEvent, RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'

export interface PostImage {
  key: string
  uri: string
}

export function CirclePostImagePicker({
  images,
  uploading,
  fileRef,
  onFileChange,
  onPickImage,
  onRemoveImage,
}: {
  images: PostImage[]
  uploading: boolean
  fileRef: RefObject<HTMLInputElement | null>
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onPickImage: () => void
  onRemoveImage: (key: string) => void
}) {
  const t = useTranslations('circlePostPage')
  return (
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
            <Button
              variant="bare"
              type="button"
              onClick={() => onRemoveImage(img.key)}
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-background/80 text-foreground"
              aria-label={t('cancel')}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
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
  )
}
