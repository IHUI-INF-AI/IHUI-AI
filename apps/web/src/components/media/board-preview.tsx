// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'
import { boardConnectorEndpoints, parseBoard, type BoardDoc } from './board-model'

interface BoardPreviewProps {
  readonly src: string
  readonly className?: string
}

/** .iboard 画板只读预览：按元素坐标/尺寸绝对定位渲染便签/文本/矩形。 */
export function BoardPreview({ src, className }: BoardPreviewProps) {
  const t = useTranslations('docs.projectFiles')
  const [doc, setDoc] = React.useState<BoardDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setDoc(null)
    setError(null)
    void (async () => {
      try {
        const response = await fetch(src, { credentials: 'include' })
        if (!response.ok) {
          if (!cancelled) setError('load')
          return
        }
        const text = await response.text()
        let parsed: ReturnType<typeof parseBoard>
        try {
          parsed = parseBoard(text)
        } catch {
          if (!cancelled) setError('invalid')
          return
        }
        if (!cancelled) setDoc(parsed)
      } catch {
        if (!cancelled) setError('load')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [src])

  if (error) {
    return (
      <div
        data-testid="board-preview-error"
        className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-center text-body text-muted-foreground"
      >
        <p>{error === 'invalid' ? t('boardInvalidFile') : t('boardLoadFailed')}</p>
      </div>
    )
  }

  if (!doc) {
    return (
      <div
        data-testid="board-preview-loading"
        className="flex items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-body text-muted-foreground"
      >
        <Loading iconOnly size="md" className="h-4 w-4" />
        {t('loading')}
      </div>
    )
  }

  const width = Math.max(960, ...doc.elements.map((el) => el.x + el.w + 40), 0)
  const height = Math.max(600, ...doc.elements.map((el) => el.y + el.h + 40), 0)
  return (
    <div
      data-testid="board-preview"
      className={`overflow-auto rounded-lg border border-line-container bg-background ${className ?? ''}`}
    >
      <div className="relative" style={{ width, height }}>
        {(doc.connectors ?? []).map((connector) => {
          const points = boardConnectorEndpoints(doc, connector)
          if (!points) return null
          return (
            <svg
              key={connector.id}
              className="pointer-events-none absolute inset-0 text-muted-foreground"
              width={width}
              height={height}
            >
              <line
                x1={points.x1}
                y1={points.y1}
                x2={points.x2}
                y2={points.y2}
                stroke="currentColor"
                strokeWidth={2}
              />
              {connector.label ? (
                <text
                  x={(points.x1 + points.x2) / 2}
                  y={(points.y1 + points.y2) / 2 - 4}
                  textAnchor="middle"
                  className="fill-muted-foreground text-size-badge"
                >
                  {connector.label}
                </text>
              ) : null}
            </svg>
          )
        })}
        {doc.elements.length === 0 ? (
          <p className="p-4 text-body text-muted-foreground">{t('boardEmpty')}</p>
        ) : null}
        {doc.elements.map((el) => (
          <div
            key={el.id}
            className="absolute flex items-center justify-center overflow-hidden whitespace-pre-wrap break-words rounded-md border border-line-container bg-muted p-2 text-body text-foreground"
            style={{
              left: el.x,
              top: el.y,
              width: el.w,
              height: el.h,
              ...(el.color ? { backgroundColor: el.color } : {}),
            }}
          >
            {el.text ||
              (el.type === 'rect' ? '' : el.type === 'note' ? t('boardTypeNote') : t('boardTypeText'))}
          </div>
        ))}
      </div>
    </div>
  )
}
