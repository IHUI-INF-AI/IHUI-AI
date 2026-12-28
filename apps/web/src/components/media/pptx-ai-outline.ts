/**
 * 演示文稿 · AI 生成大纲的纯函数（2026-12-26 立）。
 *
 * 生成结果只负责换算成空白幻灯片的标题/正文与唯一键；写回 PPTX 继续复用
 * pptx-edit-panel 既有的空白页方案，保证插入后还能继续编辑文字、样式与顺序。
 */

export interface PptxAiOutlineSlide {
  title: string
  points: string[]
}

export interface PptxAiBlankSlideSpec {
  key: string
  title: string
  body: string
  lineCount: number
}

export function outlineBodyText(points: readonly string[]): string {
  return points
    .map((point) => point.trim())
    .filter(Boolean)
    .map((point) => `• ${point}`)
    .join('\n')
}

export function buildAiOutlineBlankSlides(
  slides: readonly PptxAiOutlineSlide[],
  options: { sessionId: string; startKey: number },
): PptxAiBlankSlideSpec[] {
  return slides
    .filter((slide) => slide.title.trim().length > 0)
    .map((slide, offset) => {
      const title = slide.title.trim()
      const body = outlineBodyText(slide.points)
      return {
        key: `ai-${options.sessionId}-${options.startKey + offset}`,
        title,
        body,
        lineCount: body ? body.split('\n').length : 1,
      }
    })
}
