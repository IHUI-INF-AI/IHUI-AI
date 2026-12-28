/**
 * 从当前幻灯片的文本框内容提取 AI 演讲稿请求所需信息。
 * 第一行作为标题，其余行去除项目符号后作为要点，最多保留 12 条、每条 300 字。
 */
export interface PptxSpeakerNotesPayload {
  slideNumber: number
  slideTitle: string
  points: string[]
}

const MAX_TITLE_CHARS = 120
const MAX_POINTS = 12
const MAX_POINT_CHARS = 300

export function collectSpeakerNotesPayload(
  slideNumber: number,
  blockTexts: readonly string[],
): PptxSpeakerNotesPayload | null {
  const lines: string[] = []
  for (const text of blockTexts) {
    for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
      const cleaned = rawLine
        .replace(/^\s*(?:[-*•·]|\d+[.)、])\s*/, '')
        .replace(/\s+/g, ' ')
        .trim()
      if (cleaned) lines.push(cleaned)
    }
  }
  if (lines.length === 0) return null
  const slideTitle = lines[0]!.slice(0, MAX_TITLE_CHARS)
  const seen = new Set<string>([slideTitle])
  const points: string[] = []
  for (const line of lines.slice(1)) {
    const point = line.slice(0, MAX_POINT_CHARS)
    if (seen.has(point)) continue
    seen.add(point)
    points.push(point)
    if (points.length >= MAX_POINTS) break
  }
  return { slideNumber, slideTitle, points }
}

export const SPEAKER_NOTES_STYLES = ['natural', 'professional', 'lively'] as const
export type SpeakerNotesStyle = (typeof SPEAKER_NOTES_STYLES)[number]
export const SPEAKER_NOTES_DURATIONS = ['30', '60', '90', '120'] as const
export type SpeakerNotesDuration = (typeof SPEAKER_NOTES_DURATIONS)[number]
