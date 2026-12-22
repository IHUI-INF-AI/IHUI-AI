// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‌​‌‌​‌‍‍‌​​​‌​​‌‍‍‌‌​‌‌‌​‌‍‍‌‌​‌​​‌‍‍‌‌​‌‌‌​‌‍‌​​‌‌‌​‍‍​‌​‌​‌​‍‍‌​‌​​​‌‍‍​‌​‌​‌​‍‍‌​‌​​​‌‍‍​‌​‌‌​‌‌‍‍​​‌‌​‌‌‌‍‍​‌‌​‌​‌‍⁠

/**
 * Web 端唯一分享出口(2026-12-20 立)。
 *
 * 行为:
 * 1. 浏览器支持 `navigator.share` 且能分享当前载荷:拉起系统分享面板
 * 2. 不支持 / 被策略拒绝:自动降级复制链接(纯文本则复制文本)并 toast 提示
 * 3. 用户在系统面板取消(AbortError):静默返回 dismissed,不算失败
 * 4. 浏览器 API 不存在时,这个文件是唯一允许出现 `navigator.share` 与分享复制逻辑的位置
 *
 * 页面只传 `SharePayload`,禁止再手写 `navigator.share` / 分享用途的 `navigator.clipboard.writeText`。
 */
import {
  buildCopyValue,
  buildShareText,
  copyActionKind,
  isHttpShareUrl,
  normalizeSharePayload,
  shareHasContent,
  type ShareOutcome,
  type SharePayload,
} from '@ihui/shared/share'
import { toast } from '@/components/common/Toaster'
import { copyTextToClipboard } from './clipboard'

interface WebShareOptions {
  /** 复制成功提示;缺省按载荷类型显示"链接已复制"/"文本已复制" */
  copiedMessage?: string
  /** 分享失败提示;缺省"分享失败，请重试" */
  failedMessage?: string
}

interface WebShareData {
  title?: string
  text?: string
  url?: string
}

type NavigatorWithShare = Navigator & {
  share?: (data: WebShareData) => Promise<void>
  canShare?: (data: WebShareData) => boolean
}

/** 调起系统分享,不支持/失败时降级复制;从不抛错 */
export async function shareOnWeb(
  input: SharePayload,
  options: WebShareOptions = {},
): Promise<ShareOutcome> {
  const payload = normalizeSharePayload(input)
  if (!shareHasContent(payload)) {
    toast.error(options.failedMessage ?? '分享失败，请重试')
    return 'failed'
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithShare) : undefined
  if (nav && typeof nav.share === 'function') {
    const url = isHttpShareUrl(payload.url) ? payload.url : undefined
    const rawText = payload.text?.trim() ?? ''
    const data: WebShareData = {}
    if (payload.title) data.title = payload.title
    if (!url) {
      // 没有可用网页链接时仍按共享规则合成正文（含 fileUri/imageUrl/非 http 地址兜底）
      const fallbackText = buildShareText(payload)
      if (fallbackText) data.text = fallbackText
    } else if (!rawText || rawText === url) {
      // 只有链接：只放进 url，不再把同一链接同时写进 text，避免系统分享重复显示
      data.url = url
    } else if (rawText.includes(url)) {
      // 正文已包含链接：只发正文，避免系统分享再把 url 追加一遍
      data.text = rawText
    } else {
      data.text = rawText
      data.url = url
    }
    try {
      if (typeof nav.canShare === 'function' && !nav.canShare(data)) {
        throw new Error('CANNOT_SHARE')
      }
      await nav.share(data)
      return 'shared'
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'dismissed'
      // 其他失败(不支持该字段 / 权限策略拒绝)一律走复制兜底
    }
  }

  const copyValue = buildCopyValue(payload) || buildShareText(payload)
  const ok = await copyTextToClipboard(copyValue)
  if (!ok) {
    toast.error(options.failedMessage ?? '分享失败，请重试')
    return 'failed'
  }
  const fallbackMessage = copyActionKind(payload) === 'link' ? '链接已复制' : '文本已复制'
  toast.success(options.copiedMessage ?? fallbackMessage)
  return 'copied'
}