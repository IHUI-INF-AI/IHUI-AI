import { formatFileSize } from '@ihui/shared/utils/format'

/** 文件大小展示:缺失/0 时显示占位横线,其余走共享格式化。 */
export function formatFileSizeOrDash(bytes?: number | null): string {
  return bytes ? formatFileSize(bytes) : '-'
}
