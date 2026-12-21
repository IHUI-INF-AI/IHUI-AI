import { formatDateByTemplate } from '@ihui/shared'

/** AI 历史/图片/视频列表统一时间文案(月-日 时:分)。 */
export function formatAiMessageTime(ts: number): string {
  return formatDateByTemplate(ts, 'MM-DD HH:mm')
}
