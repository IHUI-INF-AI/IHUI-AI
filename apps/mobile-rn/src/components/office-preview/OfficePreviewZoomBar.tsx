import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import {
  OFFICE_PREVIEW_ZOOM_MAX,
  OFFICE_PREVIEW_ZOOM_MIN,
  clampOfficePreviewZoom,
  officePreviewZoomPercent,
  stepOfficePreviewZoom,
  type OfficePreviewZoomPreset,
} from '@ihui/shared/utils/office-preview-zoom'

export interface OfficePreviewZoomBarProps {
  readonly zoom: number
  readonly onZoomChange: (next: number) => void
  /** 多页文档（DOCX/PPTX）页码导航；单页时不显示。 */
  readonly pageCount?: number
  readonly currentPage?: number
  readonly onPageChange?: (page: number) => void
  /** 整页 / 适应宽度 / 1:1 预设。 */
  readonly onPreset?: (preset: OfficePreviewZoomPreset) => void
  /** 底部安全区高度（避让手势条/导航栏）。 */
  readonly bottomInset?: number
}

/**
 * 移动端办公只读预览共用缩放条：页导航 + 加减/百分比复位 + 整页/适宽/1:1。
 * 档位范围、步进与复位口径全部来自 `@ihui/shared/utils/office-preview-zoom`（与 Web 同一份）。
 */
export function OfficePreviewZoomBar({
  zoom,
  onZoomChange,
  pageCount,
  currentPage,
  onPageChange,
  onPreset,
  bottomInset,
}: OfficePreviewZoomBarProps) {
  const clamped = clampOfficePreviewZoom(zoom)
  const percent = officePreviewZoomPercent(clamped)
  const page = Math.min(Math.max(1, currentPage ?? 1), Math.max(1, pageCount ?? 1))
  const showPager = Boolean(pageCount && pageCount > 1 && onPageChange)

  return (
    <View
      testID="office-preview-zoom-bar"
      pointerEvents="box-none"
      className="absolute left-2 right-2 z-20 items-center"
      style={{ bottom: (bottomInset ?? 0) + rnSpacing.md }}
    >
      <View className="rounded-md border border-line-container bg-background">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            alignItems: 'center',
            gap: rnSpacing['2xs'],
            paddingHorizontal: rnSpacing.sm,
            paddingVertical: rnSpacing.xs,
          }}
        >
          {showPager ? (
            <>
              <Button
                variant="ghost"
                size="xs"
                testID="office-preview-prev-page"
                disabled={page <= 1}
                onPress={() => onPageChange?.(Math.max(1, page - 1))}
              >
                <Text className="text-xs text-foreground">上一页</Text>
              </Button>
              <Text
                testID="office-preview-page-indicator"
                className="px-1 text-xs tabular-nums text-muted-foreground"
              >
                {`${page}/${pageCount}`}
              </Text>
              <Button
                variant="ghost"
                size="xs"
                testID="office-preview-next-page"
                disabled={page >= (pageCount ?? 1)}
                onPress={() => onPageChange?.(Math.min(pageCount ?? 1, page + 1))}
              >
                <Text className="text-xs text-foreground">下一页</Text>
              </Button>
            </>
          ) : null}
          <Button
            variant="ghost"
            size="xs"
            testID="office-preview-zoom-out"
            disabled={clamped <= OFFICE_PREVIEW_ZOOM_MIN}
            onPress={() => onZoomChange(stepOfficePreviewZoom(clamped, -1))}
          >
            <Text className="text-xs text-foreground">－</Text>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            testID="office-preview-zoom-reset"
            onPress={() => onZoomChange(1)}
          >
            <Text className="min-w-10 text-center text-xs tabular-nums text-foreground">{`${percent}%`}</Text>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            testID="office-preview-zoom-in"
            disabled={clamped >= OFFICE_PREVIEW_ZOOM_MAX}
            onPress={() => onZoomChange(stepOfficePreviewZoom(clamped, 1))}
          >
            <Text className="text-xs text-foreground">＋</Text>
          </Button>
          {onPreset ? (
            <>
              <Button
                variant="ghost"
                size="xs"
                testID="office-preview-fit-page"
                onPress={() => onPreset('page')}
              >
                <Text className="text-xs text-muted-foreground">整页</Text>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                testID="office-preview-fit-width"
                onPress={() => onPreset('width')}
              >
                <Text className="text-xs text-muted-foreground">适宽</Text>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                testID="office-preview-actual-size"
                onPress={() => onPreset('actual')}
              >
                <Text className="text-xs text-muted-foreground">1:1</Text>
              </Button>
            </>
          ) : null}
        </ScrollView>
      </View>
    </View>
  )
}
