// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@ihui/ui-react'

/**
 * 日志类列表页的页脚(2026-12-07 P2 首批)。
 *
 * 此前 6 个日志页各写一份「共 N 条 · 第 x/y 页 + 两个箭头按钮」,
 * 分页边界(<=1 / >=totalPages)在每页各判一次。收敛到一处,文案由页面注入以免动 i18n 命名空间。
 * prevLabel/nextLabel 只有带文字的版本(/admin/logs、/developer/logs)才传,纯图标版不传。
 */
export function LogPager({
  summary,
  page,
  totalPages,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  pageLabel,
  pageItems,
  onPageChange,
  pageAriaLabel,
  extraLeft,
  extraRight,
}: {
  summary: string
  page: number
  totalPages: number
  onPrev: () => void
  onNext: () => void
  prevLabel?: string
  nextLabel?: string
  /** 页码信息,如「第 3/12 页」;不传则中间留空 */
  pageLabel?: string
  /** 可选页码序列（含省略号）；传了才渲染数字页码，纯上一页/下一页的老页面不受影响 */
  pageItems?: Array<number | 'ellipsis'>
  onPageChange?: (page: number) => void
  pageAriaLabel?: (page: number) => string
  /** 总数右侧的附加控件(如每页条数) */
  extraLeft?: React.ReactNode
  /** 翻页按钮左侧的附加控件(如快速搜索) */
  extraRight?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-body">
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground">{summary}</span>
        {extraLeft}
      </div>
      <div className="flex items-center gap-2">
        {extraRight}
        {pageLabel ? <span className="text-body text-muted-foreground">{pageLabel}</span> : null}
        <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={onPrev}>
          <ChevronLeft className="h-4 w-4" />
          {prevLabel}
        </Button>
        {pageItems && onPageChange ? (
          <div className="flex items-center gap-1">
            {pageItems.map((item, index) =>
              item === 'ellipsis' ? (
                <span key={`gap-${index}`} className="px-1 text-muted-foreground">
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={item === page ? 'default' : 'outline'}
                  className="min-w-8 px-2"
                  aria-label={pageAriaLabel?.(item)}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => onPageChange(item)}
                >
                  {item}
                </Button>
              ),
            )}
          </div>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={onNext}
        >
          {nextLabel}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
