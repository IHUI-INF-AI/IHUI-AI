// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

import { navigateTo } from '@tarojs/taro'

/**
 * 小程序打开 WebView 承载页的统一入口。
 * 独立 utils 模块，避免页面组件反向 import 另一个页面（tab 页 → webview 页）。
 */
export function navigateToWebView(url: string, title?: string): void {
  const titleParam = title ? `&title=${encodeURIComponent(title)}` : ''
  navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(url)}${titleParam}` })
}
