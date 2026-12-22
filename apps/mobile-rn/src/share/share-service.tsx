// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端统一分享服务(2026-12-20 立,全项目唯一分享出口)。
 *
 * 页面只做一件事:`const share = useShare(); share({ title, text, url })`。
 * 其余全部由这里统一处理:
 * - 缺省:弹 ShareHost 里的 ShareSheet(微信好友 / 朋友圈 / 复制 / 系统分享)
 * - 指定 channel:直达对应渠道(名片页单独的微信好友/朋友圈按钮等历史交互保留)
 * - 微信失败:诚实降级复制链接并提示;用户取消静默返回 dismissed
 * - 系统分享:统一走 ui-native 的 shareContent(Android 只认 message)
 * - 空载荷:直接 failed,不弹空面板
 *
 * 禁止页面再 import `ShareSheet` / `shareContent` / `react-native` 的 `Share`。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Platform } from 'react-native'
import {
  buildCopyValue,
  buildShareText,
  canShareToWechat,
  copyActionKind,
  isHttpShareUrl,
  normalizeSharePayload,
  shareHasContent,
  type ShareChannel,
  type ShareOptions,
  type ShareOutcome,
  type SharePayload,
} from '@ihui/shared/share'
import { shareContent } from '@ihui/ui-native'
import { showHostToast } from '@ihui/shared/utils/host-toast'
import { t as tStatic } from '../i18n'
import { copyText } from '../lib/clipboard-copy'
import { isWechatAvailable, shareWebPageToSession, shareWebPageToTimeline } from '../lib/wechat'
import { ShareSheet } from '../components/ShareSheet'

interface PendingShare {
  payload: SharePayload
  resolve: (outcome: ShareOutcome) => void
}

type ShareRequestListener = (request: PendingShare) => void

let requestListener: ShareRequestListener | null = null

function subscribeShareRequest(listener: ShareRequestListener): () => void {
  requestListener = listener
  return () => {
    if (requestListener === listener) requestListener = null
  }
}

function writeClipboard(value: string): boolean {
  try {
    if (copyText(value)) return true
  } catch {
    // 落到 web 兜底
  }
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
  return false
}

async function copyPayload(payload: SharePayload, fromWechat: boolean): Promise<ShareOutcome> {
  const value = buildCopyValue(payload)
  if (!value) {
    showHostToast(tStatic('share.fail'), { kind: 'error' })
    return 'failed'
  }
  if (!writeClipboard(value)) {
    showHostToast(tStatic('share.copyFailManual', { url: value }), { kind: 'error' })
    return 'failed'
  }
  const message = fromWechat
    ? tStatic('share.copiedWx')
    : copyActionKind(payload) === 'link'
      ? tStatic('share.linkCopied')
      : tStatic('share.textCopied')
  showHostToast(message, { kind: 'success' })
  return 'copied'
}

async function shareToWechat(
  payload: SharePayload,
  target: 'session' | 'timeline',
): Promise<ShareOutcome> {
  if (!canShareToWechat(payload) || !payload.url) {
    return copyPayload(payload, true)
  }
  if (!isWechatAvailable()) {
    return copyPayload(payload, true)
  }
  const title = payload.title || tStatic('share.brandCommunity')
  const description = payload.text || tStatic('share.defaultDesc')
  try {
    if (target === 'session') {
      await shareWebPageToSession({
        title,
        description,
        webpageUrl: payload.url,
        thumbImageUrl: payload.imageUrl,
      })
    } else {
      await shareWebPageToTimeline({
        title,
        description,
        webpageUrl: payload.url,
        thumbImageUrl: payload.imageUrl,
      })
    }
    showHostToast(
      target === 'session' ? tStatic('share.sentFriend') : tStatic('share.sentMoments'),
      { kind: 'success' },
    )
    return 'shared'
  } catch (e) {
    const message = toFriendlyOr(e, '操作失败，请稍后重试')
    if (message === 'USER_CANCEL') return 'dismissed'
    return copyPayload(payload, true)
  }
}

/** 执行单个渠道(统一面板与直达渠道共用这一份实现) */
export async function runShareChannel(
  payloadInput: SharePayload,
  channel: ShareChannel,
): Promise<ShareOutcome> {
  const payload = normalizeSharePayload(payloadInput)
  if (channel === 'copy') return copyPayload(payload, false)
  if (channel === 'wechat-session') return shareToWechat(payload, 'session')
  if (channel === 'wechat-timeline') return shareToWechat(payload, 'timeline')
  const systemUrl = payload.fileUri || (isHttpShareUrl(payload.url) ? payload.url : undefined)
  // iOS 会把 message 和 url 一起作为分享内容发出;链接/文件已单列在 url 里时,正文不再重复拼一遍。
  // Android 只认 message(忽略 url),所以仍由 buildShareText 把正文与链接合在一起。
  const systemMessage = Platform.OS === 'ios' && systemUrl ? payload.text : buildShareText(payload)
  const outcome = await shareContent({
    title: payload.title,
    message: systemMessage,
    url: systemUrl,
  })
  if (outcome === 'failed') showHostToast(tStatic('share.fail'), { kind: 'error' })
  return outcome
}

/**
 * 全项目统一分享入口。
 *
 * 有 ShareHost 挂载时(正常 App 运行):缺省弹统一分享面板;
 * 无宿主时(单测/极早调用):回落系统分享,不弹空面板。
 */
export function share(input: SharePayload, options: ShareOptions = {}): Promise<ShareOutcome> {
  const payload = normalizeSharePayload(input)
  if (!shareHasContent(payload)) {
    options.onOutcome?.('failed')
    return Promise.resolve('failed')
  }
  if (options.channel) {
    return runShareChannel(payload, options.channel).then((outcome) => {
      options.onOutcome?.(outcome)
      return outcome
    })
  }
  if (!requestListener) {
    return runShareChannel(payload, 'system').then((outcome) => {
      options.onOutcome?.(outcome)
      return outcome
    })
  }
  return new Promise<ShareOutcome>((resolve) => {
    requestListener?.({
      payload,
      resolve: (outcome) => {
        options.onOutcome?.(outcome)
        resolve(outcome)
      },
    })
  })
}

/** 页面统一使用的 hook(返回稳定函数) */
export function useShare(): (
  payload: SharePayload,
  options?: ShareOptions,
) => Promise<ShareOutcome> {
  return useCallback((payload: SharePayload, options?: ShareOptions) => share(payload, options), [])
}

/** 全局唯一分享宿主:挂在 App 根层,承载唯一一枚 ShareSheet */
export function ShareHost(): ReactNode {
  const [pending, setPending] = useState<PendingShare | null>(null)
  const pendingRef = useRef<PendingShare | null>(null)

  useEffect(() => {
    return subscribeShareRequest((request) => {
      const previous = pendingRef.current
      if (previous) previous.resolve('dismissed')
      pendingRef.current = request
      setPending(request)
    })
  }, [])

  useEffect(() => {
    return () => {
      const current = pendingRef.current
      if (current) current.resolve('dismissed')
      pendingRef.current = null
    }
  }, [])

  const close = useCallback(() => {
    const current = pendingRef.current
    pendingRef.current = null
    setPending(null)
    current?.resolve('dismissed')
  }, [])

  const handleSelect = useCallback((channel: ShareChannel) => {
    const current = pendingRef.current
    if (!current) return
    pendingRef.current = null
    setPending(null)
    void runShareChannel(current.payload, channel).then(current.resolve)
  }, [])

  return (
    <ShareSheet
      visible={pending !== null}
      onClose={close}
      payload={pending?.payload ?? {}}
      wechatAvailable={isWechatAvailable()}
      onSelect={handleSelect}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
