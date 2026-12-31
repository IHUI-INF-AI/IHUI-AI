// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Sparkles, PenLine } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, Button, Textarea, Input } from '@ihui/ui-react'

import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'
// 2026-12-24 体检整改(第 7 批):短剧已列入发布中台 12 项页签,但本页不在 /publish 布局下,
// 点进来后页签条整条消失、回不到其他发布页;在页内挂同一条页签条(PublishTabBar 共享组件)。
import { PublishTabBar } from '../publish/PublishTabBar'

interface EnhanceResult {
  consistency: unknown
  pacing: unknown
  outline: unknown
}

interface LineRewrite {
  original: string
  rewritten: string
  sceneIndex: number
  lineIndex: number
}

const inputCls =
  'flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-sm shadow-elevation-sm transition-colors hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus placeholder:text-muted-foreground'

export default function DramaPage() {
  const t = useTranslations('drama.editor')
  const [scriptId, setScriptId] = React.useState('')
  const [title, setTitle] = React.useState('')
  const [enhanceResult, setEnhanceResult] = React.useState<EnhanceResult | null>(null)
  const [enhanceLoading, setEnhanceLoading] = React.useState(false)
  const [enhanceErr, setEnhanceErr] = React.useState<string | null>(null)

  const [lineScriptId, setLineScriptId] = React.useState('')
  const [sceneIndex, setSceneIndex] = React.useState('1')
  const [lineIndex, setLineIndex] = React.useState('1')
  const [content, setContent] = React.useState('')
  const [instruction, setInstruction] = React.useState('')
  const [lineResult, setLineResult] = React.useState<LineRewrite | null>(null)
  const [lineLoading, setLineLoading] = React.useState(false)
  const [lineErr, setLineErr] = React.useState<string | null>(null)

  async function handleEnhance(e: React.FormEvent) {
    e.preventDefault()
    if (!scriptId.trim()) {
      setEnhanceErr(t('errors.scriptIdRequired'))
      return
    }
    setEnhanceLoading(true)
    setEnhanceErr(null)
    try {
      const res = await apiOrThrow<EnhanceResult>(`/api/drama/scripts/${scriptId}/enhance`, {
        method: 'POST',
        body: JSON.stringify(title ? { title } : {}),
      })
      setEnhanceResult(res)
    } catch (err) {
      setEnhanceErr(toUserFriendlyMessage(err))
    } finally {
      setEnhanceLoading(false)
    }
  }

  async function handleLine(e: React.FormEvent) {
    e.preventDefault()
    if (!lineScriptId.trim() || !content.trim()) {
      setLineErr(t('errors.scriptIdAndContentRequired'))
      return
    }
    setLineLoading(true)
    setLineErr(null)
    try {
      const res = await apiOrThrow<LineRewrite>(
        `/api/drama/scripts/${lineScriptId}/scenes/${sceneIndex}/lines/${lineIndex}/enhance`,
        {
          method: 'POST',
          body: JSON.stringify({ content, instruction: instruction || undefined }),
        },
      )
      setLineResult(res)
    } catch (err) {
      setLineErr(toUserFriendlyMessage(err))
    } finally {
      setLineLoading(false)
    }
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Sparkles className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <PublishTabBar />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" />
            {t('enhance.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleEnhance} className="space-y-3">
            <div className="flex gap-2">
              <Input
                className={inputCls}
                placeholder={t('enhance.scriptIdPlaceholder')}
                value={scriptId}
                onChange={(e) => setScriptId(e.target.value)}
              />
              <Input
                className={inputCls}
                placeholder={t('enhance.titlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={enhanceLoading}>
                {enhanceLoading ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {t('enhance.submitBtn')}
              </Button>
            </div>
          </form>
          {enhanceErr && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.drama.error' }}
              variant="danger"
              description={enhanceErr}
            />
          )}
          {enhanceResult && (
            <div className="space-y-2 rounded-lg bg-muted-soft p-3 text-body">
              <div>
                <span className="font-medium">{t('enhance.consistency')}</span>
                <pre className="mt-1 overflow-auto whitespace-pre-wrap text-label">
                  {JSON.stringify(enhanceResult.consistency, null, 2)}
                </pre>
              </div>
              <div>
                <span className="font-medium">{t('enhance.pacing')}</span>
                <pre className="mt-1 overflow-auto whitespace-pre-wrap text-label">
                  {JSON.stringify(enhanceResult.pacing, null, 2)}
                </pre>
              </div>
              <div>
                <span className="font-medium">{t('enhance.outline')}</span>
                <pre className="mt-1 overflow-auto whitespace-pre-wrap text-label">
                  {JSON.stringify(enhanceResult.outline, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PenLine className="h-4 w-4" />
            {t('lineRewrite.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleLine} className="space-y-3">
            <div className="flex gap-2">
              <Input
                className={inputCls}
                placeholder={t('lineRewrite.scriptIdPlaceholder')}
                value={lineScriptId}
                onChange={(e) => setLineScriptId(e.target.value)}
              />
              <Input
                className={`${inputCls} w-20`}
                type="number"
                min="1"
                placeholder={t('lineRewrite.scenePlaceholder')}
                value={sceneIndex}
                onChange={(e) => setSceneIndex(e.target.value)}
              />
              <Input
                className={`${inputCls} w-20`}
                type="number"
                min="1"
                placeholder={t('lineRewrite.linePlaceholder')}
                value={lineIndex}
                onChange={(e) => setLineIndex(e.target.value)}
              />
            </div>
            <Textarea
              className="flex min-h-[80px] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus placeholder:text-muted-foreground"
              placeholder={t('lineRewrite.contentPlaceholder')}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <Input
              className={inputCls}
              placeholder={t('lineRewrite.instructionPlaceholder')}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={lineLoading}>
              {lineLoading ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <PenLine className="h-4 w-4" />
              )}
              {t('lineRewrite.submitBtn')}
            </Button>
          </form>
          {lineErr && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.drama.error' }}
              variant="danger"
              description={lineErr}
            />
          )}
          {lineResult && (
            <div className="space-y-2 rounded-lg bg-muted-soft p-3 text-body">
              <div>
                <span className="font-medium text-muted-foreground">
                  {t('lineRewrite.original')}
                </span>
                <p className="mt-1">{lineResult.original}</p>
              </div>
              <div>
                <span className="font-medium text-primary">{t('lineRewrite.rewritten')}</span>
                <p className="mt-1">{lineResult.rewritten}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
