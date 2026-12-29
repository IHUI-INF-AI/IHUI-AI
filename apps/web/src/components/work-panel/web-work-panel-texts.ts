// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * web-work-panel 的开发期说明常量。
 *
 * 这些字符串不进 UI 渲染（沙箱理由只写进审计日志，后端片段只用于错误归类），
 * 放在这里是为了把说明性文字与渲染代码分开，保持 web-work-panel.tsx 无硬编码中文。
 */

/** 代理模式 iframe 的沙箱放宽理由（WebViewFrame sandbox.reason，仅审计） */
export const PROXY_IFRAME_SANDBOX_REASON =
  '代理模式 iframe 加载的是任意第三方站点(后端同源代理 + 剥 XFO/CSP),' +
  '不给 allow-scripts 站点脚本不执行、整页空白,该功能即失效;' +
  'allow-forms 供登录/搜索表单,allow-popups 供站点开窗下载。' +
  '刻意不含 allow-same-origin ⇒ 帧内是 opaque origin,读不到本站 Cookie/存储。'

/** 直接 iframe 嵌入模式的沙箱放宽理由（WebViewFrame sandbox.reason，仅审计） */
export const DIRECT_IFRAME_SANDBOX_REASON =
  '直接 iframe 嵌入模式加载用户指定的任意第三方 URL,不给 allow-scripts 则站点脚本不执行、' +
  '整页不可交互,内嵌浏览器功能即失效;allow-forms/allow-popups 为浏览必需(表单提交、站点开窗)。' +
  '刻意不含 allow-same-origin ⇒ 帧内为 opaque origin,与本站 DOM/存储隔离。'

/** 后端返回「不支持」类错误时的中文片段，用于把原始报错换成已本地化的友好提示 */
export const BACKEND_UNSUPPORTED_FRAGMENT = '不支持'
