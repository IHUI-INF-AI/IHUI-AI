import { memo, useMemo } from 'react'
import { Text, View } from 'react-native'
import { COLOR_BLACK, OFFICE_PREVIEW_COLORS, rnSpacing } from '@ihui/design-tokens'
import type { PptxPreviewSlide } from './office-preview-model'
import { splitTextByHighlights, type PptxFindMatch, type TextHighlightRange } from './office-preview-find'

export interface PptxSlidePageProps {
  readonly slide: PptxPreviewSlide
  readonly width: number
  readonly matches?: readonly PptxFindMatch[]
  readonly activeMatchId?: number | null
  readonly testID?: string
}

function alignOf(align: PptxPreviewSlide['blocks'][number]['align']) {
  if (align === 'center') return 'center' as const
  if (align === 'right') return 'right' as const
  if (align === 'justify') return 'justify' as const
  return 'left' as const
}

function highlightStyle(highlight: 'none' | 'match' | 'active') {
  if (highlight === 'active') {
    // color-literal-exempt: 查找当前命中高亮底色(幻灯片只读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(245, 158, 11, 0.6)' }
  }
  if (highlight === 'match') {
    // color-literal-exempt: 查找其余命中高亮底色(幻灯片只读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(250, 204, 21, 0.35)' }
  }
  return undefined
}

/** 只读幻灯片：按页面宽高比缩放，形状与文本框按相对坐标绝对定位。 */
export const PptxSlidePage = memo(function PptxSlidePage({
  slide,
  width,
  matches,
  activeMatchId,
  testID,
}: PptxSlidePageProps) {
  const height = width * (slide.cy / slide.cx)
  const slideWidthPt = slide.cx / 12700
  const scale = width / slideWidthPt
  // 命中索引：按 blockKey 预分桶，避免每个文本块都全量扫描 matches。
  const blockRanges = useMemo(() => {
    const map = new Map<string, TextHighlightRange[]>()
    for (const match of matches ?? []) {
      const range: TextHighlightRange = {
        start: match.start,
        end: match.end,
        active: match.id === activeMatchId,
      }
      const bucket = map.get(match.blockKey)
      if (bucket) bucket.push(range)
      else map.set(match.blockKey, [range])
    }
    return map
  }, [matches, activeMatchId])
  return (
    <View
      testID={testID}
      className="self-center overflow-hidden rounded-md"
      style={{
        width,
        height,
        backgroundColor: slide.background ?? OFFICE_PREVIEW_COLORS.paper,
        // 豁免类别:幻灯片页面的悬浮投影效果(还原 PPT 页面在画布上的层级),非静息卡片层级投影
        shadowColor: COLOR_BLACK,
        shadowOpacity: 0.28,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 5,
      }}
    >
      {slide.shapes.map((shape) => (
        <View
          key={`shape-${shape.sourceIndex}`}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${shape.box.x * 100}%`,
            top: `${shape.box.y * 100}%`,
            width: `${shape.box.w * 100}%`,
            height: `${shape.box.h * 100}%`,
            ...(shape.fill ? { backgroundColor: shape.fill } : {}),
            ...(shape.line ? { borderColor: shape.line, borderWidth: 1 } : {}),
            ...(shape.rotation ? { transform: [{ rotate: `${shape.rotation}deg` }] } : {}),
          }}
        />
      ))}
      {slide.blocks.map((block) => {
        const ranges: readonly TextHighlightRange[] = blockRanges.get(block.key) ?? []
        const segments = splitTextByHighlights(block.text, ranges)
        const fontSize = Math.max(6, block.fontSizePt * scale)
        return (
          <View
            key={block.key}
            style={{
              position: 'absolute',
              left: `${block.box.x * 100}%`,
              top: `${block.box.y * 100}%`,
              width: `${block.box.w * 100}%`,
              height: `${block.box.h * 100}%`,
              padding: rnSpacing['2xs'],
              ...(block.fill ? { backgroundColor: block.fill } : {}),
              ...(block.line ? { borderColor: block.line, borderWidth: 1 } : {}),
            }}
          >
            <Text
              style={{
                fontSize,
                lineHeight: fontSize * 1.3,
                // color-literal-exempt: 幻灯片文字默认墨色(文档本色，不随应用主题)
                color: block.color ?? OFFICE_PREVIEW_COLORS.ink,
                textAlign: alignOf(block.align),
                ...(block.bold ? { fontWeight: '700' as const } : {}),
                ...(block.italic ? { fontStyle: 'italic' as const } : {}),
                ...(block.underline ? { textDecorationLine: 'underline' as const } : {}),
              }}
            >
              {segments.map((segment, segmentIndex) => (
                <Text key={`${block.key}-seg-${segmentIndex}`} style={highlightStyle(segment.highlight)}>
                  {segment.text}
                </Text>
              ))}
            </Text>
          </View>
        )
      })}
    </View>
  )
})
