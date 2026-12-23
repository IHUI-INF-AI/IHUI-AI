// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { FileText } from 'lucide-react'

import { SHARED_QUICK_ACTION_BORDER_CLASS } from '@ihui/design-tokens'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

interface Template {
  id: string
  name: string
  content: string
  category?: string
}

interface PromptTemplatesProps {
  templates: Template[]
  onSelect: (content: string) => void
  /**
   * 展示形态:
   * - `popover`(默认): 紧凑卡片网格,用于附加栏弹窗。每行 2 列,卡片含图标+名称+内容预览。
   * - `chips`: 水平胶囊按钮,用于空状态引导。仅显示图标+名称,hover 用原生 title 展示完整内容。
   */
  variant?: 'popover' | 'chips'
}

/**
 * 提示词模板展示组件。
 * - 同一数据源两种视觉:附加栏弹窗(popover)与空状态引导(chips)共用 5 个核心模板。
 * - 旧 `category` 分组逻辑已移除:模板源统一后只有一组,分组代码冗余,做减法。
 */
export function PromptTemplates({
  templates,
  onSelect,
  variant = 'popover',
}: PromptTemplatesProps) {
  const t = useTranslations('aiChat')
  if (templates.length === 0) {
    return <p className="py-6 text-center text-body text-muted-foreground">{t('promptTemplatesEmpty')}</p>
  }

  if (variant === 'chips') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        {templates.map((tpl) => (
          <Tooltip key={tpl.id} content={tpl.content}>
            <Button
              variant="bare"
              type="button"
              onClick={() => onSelect(tpl.content)}
              className={cn(
                'h-auto',
                'inline-flex items-center gap-1.5 rounded-md bg-background px-3 py-1.5',
                SHARED_QUICK_ACTION_BORDER_CLASS,
                'text-label font-medium text-foreground/80 transition-all',
                'hover:bg-accent hover:text-foreground hover:-translate-y-px',
              )}
            >
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{tpl.name}</span>
            </Button>
          </Tooltip>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
      {templates.map((tpl) => (
        <Button
          variant="bare"
          key={tpl.id}
          type="button"
          onClick={() => onSelect(tpl.content)}
          className={cn(
            'h-auto',
            'group flex items-start gap-2 rounded-md bg-card p-2.5 text-left transition-colors',
            SHARED_QUICK_ACTION_BORDER_CLASS,
            'hover:bg-accent',
          )}
        >
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-label font-medium">{tpl.name}</p>
            <p className="mt-0.5 line-clamp-2 break-words text-size-caption text-muted-foreground">
              {tpl.content}
            </p>
          </div>
        </Button>
      ))}
    </div>
  )
}

export default PromptTemplates
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠