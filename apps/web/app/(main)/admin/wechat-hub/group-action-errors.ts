// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群写动作 errorCode → 中文结论映射（纯函数，无 React 依赖，便于单测直连）。
 *
 * 后端失败形状 { code, message, errorCode }；面板优先按稳定错误码分流中文标题，
 * 原始 message 只作副文案；未知错误码不编造结论，直接回退原始 message。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { ApiError } from '@ihui/api-client'

/** 群写动作错误码中文标题，与后端 WECHAT_GROUP_* / WECHAT_ACCOUNT_NOT_FOUND 取值一一对应。 */
const GROUP_ACTION_ERROR_KEYS: Record<string, string> = {
  WECHAT_GROUP_WRITES_DISABLED: 'groupWritesDisabled',
  WECHAT_GROUP_CONFIRM_REQUIRED: 'confirmRequired',
  WECHAT_GROUP_CONFIRM_EXPIRED: 'confirmExpired',
  WECHAT_GROUP_TARGETS_EXCEEDED: 'targetsExceeded',
  WECHAT_GROUP_RATE_LIMITED: 'rateLimited',
  WECHAT_GROUP_CONVERSATION_REQUIRED: 'conversationRequired',
  WECHAT_ACCOUNT_NOT_FOUND: 'accountNotFound',
}

export interface GroupActionErrorView {
  title: string
  detail: string
}

/** 从异常提取错误码与文案；errorCode 无对应中文时回退到原始 message。 */
export function describeGroupActionError(
  e: unknown,
  t: (key: string) => string,
): GroupActionErrorView {
  const errorCode = e instanceof ApiError ? e.errorCode : undefined
  const rawMessage = toFriendlyOr(e, '')
  const key = errorCode ? GROUP_ACTION_ERROR_KEYS[errorCode] : undefined
  const mappedTitle = key ? t(key) : undefined
  if (mappedTitle) {
    return {
      title: mappedTitle,
      detail: rawMessage && rawMessage !== mappedTitle ? rawMessage : '',
    }
  }
  return { title: rawMessage || t('unknown'), detail: '' }
}