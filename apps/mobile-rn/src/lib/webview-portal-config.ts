// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 底座配置(RN 端封装,2026-10-18 起数据下沉 @ihui/shared/constants/web-portal)
 *
 * 2026-12-15:门户存量已清零(守门 check-web-rn-sync-contract 现读 portalEntries=0),
 * 本文件只剩两样东西:EXPO_PUBLIC_WEB_BASE_URL 环境底座 + 绑定底座的 SSO 压缩函数。
 * 门户再导出、WebPortalEntry/WebPortalSection 类型与 buildWebUrl 已删 —— RN 端零消费方,
 * 留着只会诱导「再挂一条 WebView 入口」回潮(同 2026-12-14 删 buildChatWorkbenchWebUrl 的路线)。
 * 分组数据 / 类型 / 纯函数一律从 shared 单一真相源取,禁止在本文件再抄一份清单
 * (AGENTS.md §0.6:同类判据/清单全仓只许一份)。小程序端对等封装见
 * apps/miniapp-taro/src/constants/web-portal.ts。
 */

import { toWebSsoRedirectUri } from '@ihui/shared/constants'

const ENV_WEB_BASE_URL = process.env.EXPO_PUBLIC_WEB_BASE_URL

export const WEB_BASE_URL = ENV_WEB_BASE_URL || 'https://aizhs.top'

/** 绑定 RN 底座:同域 URL 压成 SSO redirectUri 合规形态(相对路径) */
export function toSsoRedirectUri(url: string): string {
  return toWebSsoRedirectUri(WEB_BASE_URL, url)
}
