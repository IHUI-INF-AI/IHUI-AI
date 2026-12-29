import { openExternal } from '@ihui/ui-native'

/** 打开新闻外链:优先交给调用方处理(如站内 WebView),否则用系统浏览器打开。 */
export function openNewsUrl(url: string, onOpenLink?: (url: string) => void): void {
  if (!url) return
  if (onOpenLink) onOpenLink(url)
  else void openExternal(url)
}
