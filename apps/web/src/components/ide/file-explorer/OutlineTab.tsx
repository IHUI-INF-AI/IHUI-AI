// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
// 2026-09-09 0-6 组件拆分:Outline 子面板从 file-explorer.tsx 抽出,自持大纲解析(parseOutline)
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FunctionSquare, Box, Variable, Type, ChevronRight } from 'lucide-react'
import { parseOutline } from './model'

const OUTLINE_ICON: Record<string, typeof FunctionSquare> = {
  function: FunctionSquare,
  method: FunctionSquare,
  class: Box,
  variable: Variable,
  interface: Type,
  type: Type,
}

interface OutlineTabProps {
  /** 当前活动编辑器文件源码(后端无按文件 symbol 端点,本地正则解析顶层符号) */
  source: string
}

export function OutlineTab({ source }: OutlineTabProps) {
  const t = useTranslations('ide')
  const outline = React.useMemo(() => parseOutline(source), [source])

  if (outline.length === 0) {
    return (
      <div className="px-3 py-2 text-label text-muted-foreground">{t('fileExplorer.noMatch')}</div>
    )
  }
  return (
    <>
      {outline.map((item) => {
        const OIcon = OUTLINE_ICON[item.type] ?? FunctionSquare
        return (
          <div key={item.id}>
            <div className="flex cursor-pointer items-center gap-1 rounded-md pl-3 pr-2 py-0.5 text-label hover:bg-muted/50">
              <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
              <OIcon className="h-3.5 w-3.5 shrink-0 text-blue-500" />
              <span className="truncate">{item.label}</span>
              <span className="ml-auto text-muted-foreground">{item.line}</span>
            </div>
            {item.children?.map((c) => {
              const CIcon = OUTLINE_ICON[c.type] ?? Variable
              return (
                <div
                  key={c.id}
                  className="flex cursor-pointer items-center gap-1 rounded-md pl-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] pr-2 py-0.5 text-label text-muted-foreground hover:bg-muted/50"
                >
                  <CIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{c.label}</span>
                  <span className="ml-auto">{c.line}</span>
                </div>
              )
            })}
          </div>
        )
      })}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
