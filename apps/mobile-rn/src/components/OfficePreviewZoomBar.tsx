import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { Minus, Plus } from 'lucide-react-native'
import { Button } from '@ihui/ui-native'

export const OFFICE_PREVIEW_ZOOM_MIN = 0.4
export const OFFICE_PREVIEW_ZOOM_MAX = 2
export const OFFICE_PREVIEW_ZOOM_STEP = 0.1

export function clampOfficePreviewZoom(value: number): number {
  return Math.min(
    OFFICE_PREVIEW_ZOOM_MAX,
    Math.max(OFFICE_PREVIEW_ZOOM_MIN, Math.round(value * 100) / 100),
  )
}

export function officePreviewZoomStorageKey(fileId: string): string {
  return `ihui:mobile:office-preview:zoom:${fileId}`
}

export interface OfficePreviewZoomBarProps {
  readonly zoom: number
  readonly onZoomChange: (next: number) => void
}

/** 移动端办公只读预览共用缩放条：与 Web 保持同一档位范围与步进。 */
export function OfficePreviewZoomBar({ zoom, onZoomChange }: OfficePreviewZoomBarProps) {
  const clamped = useMemo(() => clampOfficePreviewZoom(zoom), [zoom])
  const percent = Math.round(clamped * 100)
  return (
    <View
      testID="office-preview-zoom-bar"
      className="absolute bottom-4 right-4 z-20 flex-row items-center gap-1 rounded-md border border-border bg-background px-2 py-1"
    >
      <Button
        variant="icon-muted"
        size="icon-xs"
        testID="office-preview-zoom-out"
        disabled={clamped <= OFFICE_PREVIEW_ZOOM_MIN}
        onPress={() => onZoomChange(clampOfficePreviewZoom(clamped - OFFICE_PREVIEW_ZOOM_STEP))}
      >
        <Minus className="h-4 w-4 text-foreground" />
      </Button>
      <Button
        variant="ghost"
        size="xs"
        testID="office-preview-zoom-reset"
        onPress={() => onZoomChange(1)}
      >
        <Text className="min-w-10 text-center text-xs tabular-nums text-foreground">
          {percent}%
        </Text>
      </Button>
      <Button
        variant="icon-muted"
        size="icon-xs"
        testID="office-preview-zoom-in"
        disabled={clamped >= OFFICE_PREVIEW_ZOOM_MAX}
        onPress={() => onZoomChange(clampOfficePreviewZoom(clamped + OFFICE_PREVIEW_ZOOM_STEP))}
      >
        <Plus className="h-4 w-4 text-foreground" />
      </Button>
    </View>
  )
}
