import { toFriendlyOr } from '@ihui/shared/utils/error-messages'

/** 统一错误文案:优先共享语义转换,缺失时退回原始字符串表示。 */
export function errorMessageWithFallback(e: unknown): string {
  return toFriendlyOr(e, e ? String(e) : '')
}
