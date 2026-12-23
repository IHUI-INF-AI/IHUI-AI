// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-webview.tsx —— `react-native-webview` 的小程序端承载。
 *
 * 为什么必须补:该包入口同样是未编译的 `src/index.ts`(入口实测),由壳承载闭包里的
 * `ChatToolsScreen` / `LoginScreen` 带入;weapp 侧不转译 node_modules 的 .ts ⇒ ModuleParseError。
 *
 * 为什么这里**不做**内嵌网页承载:小程序的网页能力是独立组件 `<web-view>` + 业务域名白名单 +
 * 独立页面级容器,与 RN 的 in-app WebView props 不同形(不是同一层东西)。端内已有
 * `pages/webview/index` 那条真通道(带受信 URL 校验与不可信回退复制);本文件不再自己
 * 伪造 props,而是把 `source.uri` 的 http(s) 外链交给那条真通道,非 http(s) 才退回复制。
 */
import { RichText, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { JSX } from 'react'
import { onToast } from '@/host/on-toast'
import { useTt } from '@/i18n'
import { navigateToWebView } from '@/utils/webview-nav'

/** 只有 http(s) 外链交给端内 WebView 页；其他协议(如 about:blank / 自定义 scheme)仍走复制。 */
export function isNavigableWebViewUri(uri: string): boolean {
  return /^https?:\/\//i.test(uri.trim())
}

let warned = false

/**
 * XUI-012:必须同时提供**命名导出**。
 *
 * 消费方按 RN 上游包的形状写 `import { WebView } from 'react-native-webview'`
 * (`apps/mobile-rn/src/screens/{ArtifactPreview,Login,WebView}Screen.tsx` 三处),
 * 而本文件修前只有 `export default` —— 命名导入在 ESM 下拿到的是 `undefined`,
 * 小程序端共享屏一渲染就抛 "Element type is invalid",整屏白。
 *
 * 这里让 default 与 named 指向**同一个函数**:两个名字一份实现,不存在第二份行为。
 */
export default function WebView({
  source,
  style,
}: {
  source?: { uri?: string; html?: string }
  style?: unknown
  [k: string]: unknown
}): JSX.Element {
  const tt = useTt()
  const html = source?.html ?? ''
  const uri = source?.uri ?? ''
  if (html) {
    // 沙箱 HTML（AI 技能结果/产物预览）无外链可开，小程序端用原生富文本承载正文，
    // 不再落到「(无链接)」空白页；脚本与远程资源已在来源侧被沙箱剥离。
    return (
      <View style={{ ...(style as object), padding: 12, overflow: 'auto' }}>
        <RichText nodes={html} />
      </View>
    )
  }
  if (!warned) {
    warned = true
    console.warn(
      '[rn-compat] react-native-webview 在小程序端不同形(只有 <web-view> + 业务域名白名单)⇒ http(s) 外链走端内 pages/webview/index，非 http(s) 退回复制',
    )
  }
  const open = (): void => {
    if (!uri) return
    if (isNavigableWebViewUri(uri)) {
      navigateToWebView(uri)
      return
    }
    void Taro.setClipboardData({ data: uri })
      .then(() => onToast(tt('circle.detail.copied', '链接已复制'), { kind: 'info' }))
      .catch(() => {
        // 剪贴板写入被拒绝(无权限 / 用户取消):静默,不产生未处理的 Promise 拒绝
      })
  }
  return (
    <View style={{ ...(style as object), padding: 12 }}>
      <View hoverClass="opacity-60" onClick={open}>
        <Text style={{ color: 'var(--color-primary)' }}>
          {uri || tt('webview.missingUrl', '(无链接)')}
        </Text>
      </View>
    </View>
  )
}

export type WebViewNavigation = Record<string, unknown>

/** XUI-012:命名导出与 default 是同一函数引用(见文件上方 `export default function WebView`)。 */
export { WebView }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
