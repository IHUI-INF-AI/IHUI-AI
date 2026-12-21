import { errorMessageOr } from '@ihui/shared/utils/error-messages'

/** 统一错误文案:优先共享语义提取,缺失时退回原始字符串表示。 */
export function errorMessageWithFallback(e: unknown): string {
  return errorMessageOr(e, e ? String(e) : '')
}
