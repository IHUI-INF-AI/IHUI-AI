// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 内容脚本注入到第三方页面的浮动工具栏 / 查词弹层 / 划词译文,和扩展侧栏共用同一套
 * HarmonyOS Sans SC 字体(文件由 wxt.config.ts 从 apps/web/public/fonts 复制到 /fonts/)。
 *
 * 为什么不能只写 var(--font-brand):
 * 注入样式挂在宿主页面文档上,拿不到扩展侧栏的 :root 变量和 @font-face;
 * 且 --font-brand 首位是阿里妈妈方圆体,不是全站统一字体。这里显式给字体栈,
 * 并把 @font-face 一起注入当前文档,shadow DOM 内的译文也能命中同一字族。
 */
export const IHUI_CONTENT_FONT_STACK =
  "'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"

const CONTENT_FONT_FACES = [
  { weight: '400', file: 'HarmonyOS_SansSC_Regular.gb2312-l12.woff2' },
  { weight: '500', file: 'HarmonyOS_SansSC_Medium.gb2312-l1.woff2' },
  { weight: '600 800', file: 'HarmonyOS_SansSC_Bold.gb2312-l1.woff2' },
] as const

/** 生成注入文档的 @font-face 规则;拿不到扩展运行时(例如单测)时返回空串。 */
export function ihuiContentFontFaceCss(): string {
  if (typeof chrome === 'undefined' || !chrome.runtime?.getURL) return ''
  const getUrl = chrome.runtime.getURL.bind(chrome.runtime)
  return CONTENT_FONT_FACES.map(
    ({ weight, file }) =>
      `@font-face { font-family: 'HarmonyOS Sans SC'; font-style: normal; font-weight: ${weight}; font-display: swap; src: url('${getUrl(`fonts/${file}`)}') format('woff2'); }`,
  ).join('\n')
}
