// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { RotateCcw, Settings2 } from 'lucide-react'
import { ListTree } from '@/components/icons/lucide-safe'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import {
  NEWS_READING_FONT_SIZES,
  NEWS_READING_LINE_HEIGHTS,
  NEWS_READING_PREFERENCES_DEFAULT,
  NEWS_READING_WIDTHS,
  type NewsReadingPreferences,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import {
  READER_FONT_PX,
  READER_LINE_HEIGHT,
  READER_WIDTH_PX,
  type ReaderOutlineItem,
} from './news-reader'

export function ReaderOutlineDialog({
  open,
  onOpenChange,
  items,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: ReaderOutlineItem[]
  onSelect: (id: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-1 max-h-[80vh] max-w-lg overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListTree className="h-4 w-4" aria-hidden />
            文章大纲
          </DialogTitle>
          <DialogDescription>
            自动提取正文标题生成章节导航；没有小标题的文章按摘要、正文、事件脉络与讨论定位。
          </DialogDescription>
        </DialogHeader>
        {items.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-4 py-8 text-center text-body-sm text-muted-foreground">
            这篇文章暂时没有可跳转的章节。
          </p>
        ) : (
          <nav aria-label="文章大纲" className="space-y-1">
            {items.map((item, index) => (
              <Button
                variant="bare"
                key={`${item.id}-${index}`}
                type="button"
                onClick={() => {
                  onSelect(item.id)
                  onOpenChange(false)
                }}
                style={{ paddingLeft: `${12 + (item.level - 1) * 16}px` }}
                className="flex w-full items-center gap-2 rounded-md py-2 pr-3 text-left text-body-sm text-foreground transition-colors hover:bg-muted"
              >
                <span className="w-5 shrink-0 text-right text-badge tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <span className="min-w-0 truncate">{item.label}</span>
              </Button>
            ))}
          </nav>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PreferenceRow<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="space-y-2">
      <div>
        <p className="text-body-sm font-medium text-foreground">{label}</p>
        <p className="text-caption text-muted-foreground">{hint}</p>
      </div>
      <div
        className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1"
        role="group"
        aria-label={label}
      >
        {options.map((option) => {
          const selected = option.value === value
          return (
            <Button
              variant="bare"
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                'rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                selected
                  ? 'bg-card text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

export function ReaderSettingsDialog({
  open,
  onOpenChange,
  prefs,
  onChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prefs: NewsReadingPreferences
  onChange: (next: NewsReadingPreferences) => void
}) {
  const previewStyle = {
    fontSize: `${READER_FONT_PX[prefs.fontSize]}px`,
    lineHeight: READER_LINE_HEIGHT[prefs.lineHeight],
    maxWidth: `${Math.min(READER_WIDTH_PX[prefs.width], 560)}px`,
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-1 max-h-[86vh] max-w-xl overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-4 w-4" aria-hidden />
            阅读设置
          </DialogTitle>
          <DialogDescription>
            调整只保存在本机浏览器，下次打开任何一篇资讯都沿用同一套精读偏好。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <PreferenceRow
            label="正文字号"
            hint="长文阅读建议选大字或特大字，减少眼睛疲劳。"
            value={prefs.fontSize}
            options={[
              { value: NEWS_READING_FONT_SIZES[0], label: '小' },
              { value: NEWS_READING_FONT_SIZES[1], label: '标准' },
              { value: NEWS_READING_FONT_SIZES[2], label: '大' },
              { value: NEWS_READING_FONT_SIZES[3], label: '特大' },
            ]}
            onChange={(fontSize) => onChange({ ...prefs, fontSize })}
          />
          <PreferenceRow
            label="行距"
            hint="紧凑适合快速扫读，宽松适合沉浸式精读。"
            value={prefs.lineHeight}
            options={[
              { value: NEWS_READING_LINE_HEIGHTS[0], label: '紧凑' },
              { value: NEWS_READING_LINE_HEIGHTS[1], label: '舒适' },
              { value: NEWS_READING_LINE_HEIGHTS[2], label: '宽松' },
            ]}
            onChange={(lineHeight) => onChange({ ...prefs, lineHeight })}
          />
          <PreferenceRow
            label="版心宽度"
            hint="宽屏版心适合大屏分屏场景，标准版心更聚焦。"
            value={prefs.width}
            options={[
              { value: NEWS_READING_WIDTHS[0], label: '标准' },
              { value: NEWS_READING_WIDTHS[1], label: '宽屏' },
            ]}
            onChange={(width) => onChange({ ...prefs, width })}
          />
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="mb-2 text-badge font-medium text-muted-foreground">实时预览</p>
            <p style={previewStyle} className="mx-auto text-foreground">
              人工智能正在从工具走向协作伙伴。精读模式会记住你的字号、行距与版心偏好，
              配合大纲、文内查找与语音朗读，把一篇长资讯拆成更容易消化的信息单元。
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="tertiary"
            size="sm"
            onClick={() => onChange({ ...NEWS_READING_PREFERENCES_DEFAULT })}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            恢复默认
          </Button>
          <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
