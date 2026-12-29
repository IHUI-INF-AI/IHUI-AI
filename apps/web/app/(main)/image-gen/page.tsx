// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ImageIcon,
  Sparkles,
  Download,
  Images,
  History,
  LayoutTemplate,
  Heart,
} from 'lucide-react'

import { generateImage } from '@ihui/api-client'
import type { ImageGenResult } from '@ihui/types'
import { Loading, Button, Card, CardContent, Label, Textarea, NativeSelect } from '@ihui/ui-react'

import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell, toast } from '@/components/common'

const SIZES = ['1024x1024', '1024x1792', '1792x1024']

export default function ImageGenPage() {
  const t = useTranslations('imageGenPage')
  const [prompt, setPrompt] = React.useState('')
  const [size, setSize] = React.useState(SIZES[0])
  const [result, setResult] = React.useState<ImageGenResult | null>(null)
  const [err, setErr] = React.useState<string | null>(null)

  const genMut = useMutation({
    mutationFn: async () => {
      const res = await generateImage({ prompt: prompt.trim(), size })
      if (!res.success) throw new Error(res.error || t('generateFailed'))
      return res.data
    },
    onSuccess: (data) => {
      setResult(data)
      toast.success(t('success'))
    },
    onError: (e: Error) => {
      setErr(toUserFriendlyMessage(e))
      setResult(null)
    },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setResult(null)
    if (!prompt.trim()) {
      setErr(t('promptRequired'))
      return
    }
    genMut.mutate()
  }

  function download() {
    if (!result?.imageUrl) return
    const a = document.createElement('a')
    a.href = result.imageUrl
    a.download = `image-${Date.now()}.png`
    a.target = '_blank'
    a.click()
  }

  const inputClass =
    'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

  // 子页入口(画廊/历史/模板/收藏):此前四个 route 只有 URL 可达,主页面无任何可见入口
  const sections = [
    { href: '/image-gen/gallery', label: t('gallery'), icon: Images },
    { href: '/image-gen/history', label: t('history'), icon: History },
    { href: '/image-gen/templates', label: t('templates'), icon: LayoutTemplate },
    { href: '/favorites?tab=image', label: t('favorites'), icon: Heart },
  ]

  return (
    <PageShell className="mx-auto w-full max-w-4xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <ImageIcon className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <nav className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
        {sections.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-2 rounded-lg border border-line-container bg-card p-3 text-body font-medium transition-colors hover:bg-accent/40"
          >
            <Icon className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 truncate">{label}</span>
          </Link>
        ))}
      </nav>

      <form onSubmit={submit} className="space-y-4">
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-4 p-3">
            <div className="space-y-2">
              <Label htmlFor="ig-prompt">{t('promptLabel')}</Label>
              <Textarea
                id="ig-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={t('promptPlaceholder')}
                rows={4}
                className={inputClass}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ig-size">{t('sizeLabel')}</Label>
              <NativeSelect
                id="ig-size"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        {err && (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.image-gen.error' }}
            variant="danger"
            description={err}
          />
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={genMut.isPending}>
            {genMut.isPending ? (
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {genMut.isPending ? t('generating') : t('generate')}
          </Button>
        </div>
      </form>

      {result && (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            {/* revisedPrompt 是死字段(后端零产出通路,见 @ihui/types 的 ImageGenResult 注记)
                ⇒ 死渲染腿于 2026-10-23 撤除:alt 恒取用户原文(旧写法 `?? prompt` 的实际取值
                也恒是 prompt,行为不变),不再挂在永不返回的键上。 */}
            <div className="overflow-hidden rounded-lg bg-muted">
              <Image
                src={result.imageUrl}
                alt={prompt}
                width={1024}
                height={1024}
                className="mx-auto max-h-[60vh] w-auto object-contain"
                style={{ width: 'auto', height: 'auto' }}
              />
            </div>
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={download}>
                <Download className="mr-1.5 h-4 w-4" />
                {t('download')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
